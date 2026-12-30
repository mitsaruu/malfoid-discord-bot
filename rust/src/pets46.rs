use crate::{
    db::Wallet,
    pets::{self, Case, Species},
    v46::{self, error},
};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};

pub(crate) fn locked(c: &Connection, g: u64, u: u64, id: i64) -> Result<bool> {
    if crate::profile::protected(c, g, u, id)? || crate::studio::busy(c, id)? {
        return Ok(true);
    }
    c.query_row("SELECT EXISTS(SELECT 1 FROM v46_bound WHERE g=?1 AND u=?2 AND pet=?3
        UNION ALL SELECT 1 FROM pet_trade_offers WHERE guild=?1 AND status='pending' AND (offered=?3 OR requested=?3)
        UNION ALL SELECT 1 FROM b46_loans WHERE g=?1 AND u=?2 AND closed IS NULL AND product='pet:'||?3)",
        params![g as i64,u as i64,id],|row|row.get(0))
}
static STORAGE_BASE: std::sync::atomic::AtomicI64 = std::sync::atomic::AtomicI64::new(40);
pub fn set_storage_base(n: i64) {
    STORAGE_BASE.store(n, std::sync::atomic::Ordering::Relaxed);
}
pub(crate) fn storage_expandable() -> bool {
    STORAGE_BASE.load(std::sync::atomic::Ordering::Relaxed) == 40
}
pub fn configured_capacity(c: &Connection, g: u64, u: u64) -> Result<i64> {
    capacity(
        c,
        g,
        u,
        STORAGE_BASE.load(std::sync::atomic::Ordering::Relaxed),
    )
}
pub fn capacity(c: &Connection, g: u64, u: u64, base: i64) -> Result<i64> {
    if base != 40 {
        return Ok(base);
    }
    let extra: i64 = c.query_row(
        "SELECT 5*EXISTS(SELECT 1 FROM honors WHERE g=? AND u=? AND i=4 AND claimed IS NOT NULL)",
        [g as i64, u as i64],
        |r| r.get(0),
    )?;
    Ok(base
        + if v46::premium(c, g, u)? { 20 } else { 0 }
        + extra
        + crate::bank46::extra_slots(c, g, u)?)
}
pub fn active(c: &Connection, g: u64, u: u64, key: &str, except: i64) -> Result<bool> {
    if !matches!(key, "stellochka" | "onyx" | "huang") {
        return Ok(true);
    }
    let (secret,onyx,huang)=c.query_row("SELECT count(*) FILTER(WHERE species IN ('stellochka','onyx')),count(*) FILTER(WHERE species='onyx'),count(*) FILTER(WHERE species='huang') FROM pets WHERE guild_id=? AND user_id=? AND inactive_since IS NULL AND id<>?",
        params![g as i64,u as i64,except],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?)))?;
    Ok(if key == "huang" {
        huang == 0
    } else {
        secret < 3 && (key != "onyx" || onyx < 2)
    })
}
const THRESHOLD: [i64; 5] = [20, 12, 30, 150, 70];
const FLOOR: [usize; 5] = [2, 3, 4, 5, 5];
fn counters(c: &Connection, g: u64, u: u64, kind: Case) -> Result<(i64, i64)> {
    Ok(c.query_row(
        "SELECT miss,high FROM v46_pity WHERE g=? AND u=? AND kind=?",
        params![g as i64, u as i64, kind.key()],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )
    .optional()?
    .unwrap_or((0, 0)))
}
pub fn progress(c: &Connection, g: u64, u: u64, kind: Case) -> Result<Value> {
    let (miss, high) = counters(c, g, u, kind)?;
    Ok(
        json!({"left":THRESHOLD[kind as usize]-miss,"rarity":pets::RARITIES[FLOOR[kind as usize]].name,"beyond":(kind==Case::Archive).then_some(500-high)}),
    )
}
pub fn roll(
    tx: &Transaction,
    w: Wallet,
    kind: Case,
    roll: f64,
    pick: usize,
) -> Result<&'static Species> {
    let (miss, high) = counters(tx, w.guild, w.user, kind)?;
    let min = if kind == Case::Archive && high >= 499 {
        6
    } else if miss + 1 >= THRESHOLD[kind as usize] {
        FLOOR[kind as usize]
    } else {
        0
    };
    let rolled = pets::roll_pet(kind, roll, pick);
    if rolled.tier() >= min {
        return Ok(rolled);
    }
    let pool = pets::SPECIES
        .iter()
        .filter(|s| s.tier() == min)
        .collect::<Vec<_>>();
    Ok(pool[pick % pool.len()])
}
pub fn record(tx: &Transaction, w: Wallet, kind: Case, pet: &Species) -> Result<()> {
    let (miss, high) = counters(tx, w.guild, w.user, kind)?;
    let next = if pet.tier() >= FLOOR[kind as usize] {
        0
    } else {
        miss + 1
    };
    let rare = if kind != Case::Archive || pet.tier() == 6 {
        0
    } else {
        high + 1
    };
    tx.execute("INSERT INTO v46_pity VALUES(?,?,?,?,?) ON CONFLICT(g,u,kind) DO UPDATE SET miss=excluded.miss,high=excluded.high",params![w.guild as i64,w.user as i64,kind.key(),next,rare])?;
    Ok(())
}
pub fn recycle(tx: &Transaction, w: Wallet, action: &str, b: &Value, now: i64) -> Result<Value> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let week = ((now + 10800) / 86400 + 3) / 7;
    let (mut meter, mut used) = tx.query_row(
        "SELECT meter,CASE WHEN week=? THEN recycled ELSE 0 END FROM v46_players WHERE g=? AND u=?",
        [week, g, u],
        |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
    )?;
    let mut list = vec![];
    let mut q=tx.prepare("SELECT p.id,p.species,p.level FROM pets p WHERE guild_id=? AND user_id=? AND inactive_since IS NOT NULL AND EXISTS(SELECT 1 FROM pets o WHERE o.user_id=p.user_id AND o.guild_id=p.guild_id AND o.species=p.species AND o.id<>p.id) ORDER BY level,id")?;
    let mut done = false;
    for row in q.query_map([g, u], |r| {
        Ok((
            r.get::<_, i64>(0)?,
            r.get::<_, String>(1)?,
            r.get::<_, i64>(2)?,
        ))
    })? {
        let (id, key, lvl) = row?;
        let Some(pet) = pets::find_species(&key) else {
            continue;
        };
        if locked(tx, w.guild, w.user, id)? {
            continue;
        }
        let gain = [1, 3, 8, 25, 100, 1000, 5000][pet.tier()];
        if action == "recycle" && b["id"] == id.to_string() {
            if b["level"] != lvl || b["key"] != key || used + (meter + gain) / 100 > 60 {
                return Ok(error("Проверь уровень и недельный лимит."));
            }
            if tx.execute("DELETE FROM pets WHERE id=? AND guild_id=? AND user_id=? AND inactive_since IS NOT NULL",[id,g,u])?!=1{return Ok(error("Копия недоступна."))}
            tx.execute("INSERT INTO recycle46_stats VALUES(?,?,1,?) ON CONFLICT(g,u) DO UPDATE SET items=items+1,charge=charge+excluded.charge",[g,u,gain])?;
            let payout = (meter + gain) / 100;
            meter = (meter + gain) % 100;
            used += payout;
            v46::change_sparks(tx, w, payout, "Разбор питомца")?;
            tx.execute(
                "UPDATE v46_players SET meter=?,week=?,recycled=? WHERE g=? AND u=?",
                [meter, week, used, g, u],
            )?;
            done = true;
            break;
        }
        list.push(json!({"id":id.to_string(),"key":key,"title":pet.name,"level":lvl,"gain":gain}));
    }
    if action == "recycle" && !done {
        return Ok(error("Эта копия защищена или уже недоступна."));
    }
    if done {
        return recycle(tx, w, "state", b, now);
    }
    if action != "state" {
        return Ok(error("Действие недоступно."));
    }
    Ok(json!({"list":list,"used":used,"meter":meter}))
}

pub(crate) const FIRST: [(i64, i64); 7] = [
    (100, 10),
    (300, 25),
    (750, 50),
    (2500, 100),
    (10000, 250),
    (50000, 1000),
    (250000, 5000),
];

// Catch up on discoveries from trades and other routes too. The claim and both
// credits commit together. Existing album entries were marked during migration.
pub(crate) fn settle_discoveries(tx: &Transaction, w: Wallet) -> Result<Value> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let mut stmt = tx.prepare(
        "SELECT species FROM pet_album a WHERE guild_id=?1 AND user_id=?2
        AND NOT EXISTS(SELECT 1 FROM v46_discovery d WHERE d.g=?1 AND d.u=?2 AND d.pet=a.species)",
    )?;
    let keys = stmt
        .query_map([g, u], |r| r.get::<_, String>(0))?
        .collect::<Result<Vec<_>>>()?;
    let mut entries = Vec::new();
    for key in keys {
        let Some(pet) = pets::find_species(&key) else {
            continue;
        };
        if tx.execute(
            "INSERT OR IGNORE INTO v46_discovery VALUES(?,?,?,unixepoch())",
            params![g, u, key],
        )? == 0
        {
            continue;
        }
        let (coins, xp) = FIRST[pet.tier()];
        w.open(tx)?;
        v46::coins(tx, w, coins, &format!("Первая находка · {}", pet.name))?;
        v46::add_xp(tx, w, xp)?;
        entries.push(json!({"key":key,"name":pet.name,"coins":coins,"xp":xp}));
    }
    if !entries.is_empty() && tx.query_row("SELECT count(*) FROM pet_album WHERE guild_id=? AND user_id=? AND species IN ('green','shorts','onyx','huang')",[g,u],|r|r.get::<_,i64>(0))?==4 {
        v46::grant(tx,w,"Запретный архив")?;
    }
    Ok(json!(entries))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn first_find_survives_sales_and_never_credits_a_second_time() {
        let db = crate::db::Database::in_memory().unwrap();
        let w = Wallet {
            guild: 7,
            user: 42,
            name: "Alex",
            start: 0,
        };
        let id = db.add_pet(7, 42, "valera", 100.0, 0).unwrap();
        db.add_pet(8, 42, "huang", 100.0, 0).unwrap();
        let claim = || db.transaction(|tx| settle_discoveries(tx, w)).unwrap();
        assert_eq!(claim()[0]["coins"], 100);
        db.delete_pet(id).unwrap();
        db.add_pet(7, 42, "valera", 101.0, 0).unwrap();
        assert_eq!(claim(), json!([]));
        assert_eq!(w.open(&db.lock()).unwrap().0, 100);
        let xp = db
            .lock()
            .query_row(
                "SELECT xp FROM levels WHERE guild_id=7 AND user_id=42",
                [],
                |row| row.get::<_, i64>(0),
            )
            .unwrap();
        assert_eq!(xp, 10);
    }
}
