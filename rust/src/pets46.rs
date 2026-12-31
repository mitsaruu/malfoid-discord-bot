use crate::{
    db::Wallet,
    pets::{self, Case, Species},
    v46::{self, error},
};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};

pub(crate) fn mask(pet: &Species) -> &'static str {
    match pet.key { "onyx"=>"secret2", "huang"=>"beyond", _=>"secret1" }
}

pub(crate) fn personal_history(c:&Connection,w:Wallet)->Result<Value>{
    let owner=[w.guild as i64,w.user as i64];
    let mut stmt=c.prepare("SELECT o.case_key,o.species,t.at FROM case_openings o
        LEFT JOIN v46_case_time t ON t.opening=o.id WHERE o.guild_id=? AND o.user_id=?
        AND o.upgrade IS NULL ORDER BY o.id DESC LIMIT 60")?;
    let entries=stmt.query_map(owner,|r|{
        let key=r.get::<_,String>(1)?;
        let case=r.get::<_,Option<String>>(0)?.as_deref().and_then(Case::from_key);
        Ok(json!({"case_name":case.map(Case::title),"at":r.get::<_,Option<i64>>(2)?,
            "pet":pets::find_species(&key).map(|p|json!({"key":p.key,"rarity":p.rarity,"name":p.name,"emoji":p.emoji}))}))
    })?.collect::<Result<Vec<_>>>()?;
    let total:i64=c.query_row("SELECT count(*) FROM case_openings WHERE guild_id=? AND user_id=? AND upgrade IS NULL",owner,|r|r.get(0))?;
    let mut out=json!({"total":total,"entries":entries});
    if v46::premium(c,w.guild,w.user)? {
        let mut stmt=c.prepare("SELECT o.case_key,count(*),count(b.price),sum(b.price),
            count(*) FILTER(WHERE o.species IN ('stellochka','onyx','huang')) FROM case_openings o
            LEFT JOIN case_items46 b ON b.opening=o.id WHERE o.guild_id=? AND o.user_id=?
            AND o.upgrade IS NULL GROUP BY o.case_key")?;
        let mut spent=0_i128;
        let mut known=0_i64;
        let mut rare=0_i64;
        let mut counts=json!({});
        for row in stmt.query_map(owner,|r|Ok((r.get::<_,Option<String>>(0)?,r.get::<_,i64>(1)?,
            r.get::<_,i64>(2)?,r.get::<_,Option<i64>>(3)?,r.get::<_,i64>(4)?)))? {
            let (key,n,priced,amount,special)=row?;
            counts[key.unwrap_or_else(||"unknown".into())]=json!(n);
            known+=priced;spent+=amount.unwrap_or(0) as i128;rare+=special;
        }
        out["stats"]=json!({"counts":counts,"rare":rare,"spent":spent.to_string(),"priced":known});
    }
    Ok(out)
}

pub(crate) fn prepare_cases(c: &Connection) -> Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS auto_recycle46(
        g INTEGER,u INTEGER,settings TEXT NOT NULL,PRIMARY KEY(g,u));
        CREATE TABLE IF NOT EXISTS case_items46(
        opening INTEGER PRIMARY KEY,first_id INTEGER NOT NULL,pet INTEGER NOT NULL,
        price INTEGER NOT NULL,fast INTEGER NOT NULL,keep INTEGER NOT NULL,done INTEGER DEFAULT 0);
        CREATE INDEX IF NOT EXISTS case_batch46 ON case_items46(first_id,opening);")
}

pub(crate) fn auto_settings(c: &Connection, w: Wallet) -> Result<Value> {
    let raw: Option<String> = c.query_row("SELECT settings FROM auto_recycle46 WHERE g=? AND u=?",
        [w.guild as i64,w.user as i64], |r|r.get(0)).optional()?;
    Ok(raw.and_then(|v|serde_json::from_str(&v).ok())
        .unwrap_or_else(||json!({"rarities":[],"keep":1,"keeps":{}})))
}

pub(crate) fn keep_count(settings: &Value, pet: &Species) -> i64 {
    if pet.tier()>2 || !settings["rarities"].as_array().is_some_and(|a|a.iter().any(|r|r==pet.rarity)) {
        return 0;
    }
    settings["keeps"][pet.key].as_i64().or_else(||settings["keep"].as_i64()).unwrap_or(1).clamp(1,10)
}

// Only the opening receipt supplies the pet ID. Recheck ownership and locks at reveal time.
pub(crate) fn auto_copy(tx: &Transaction, w: Wallet, pet: &Species, id: i64, keep: i64) -> Result<bool> {
    let (g,u)=(w.guild as i64,w.user as i64);
    let current=keep_count(&auto_settings(tx,w)?,pet);
    if keep==0 || current==0 || locked(tx,w.guild,w.user,id)? { return Ok(false); }
    let count:i64=tx.query_row("SELECT count(*) FROM pets p WHERE guild_id=? AND user_id=? AND species=?
        AND NOT EXISTS(SELECT 1 FROM v46_bound WHERE g=p.guild_id AND u=p.user_id AND pet=p.id)",
        params![g,u,pet.key],|r|r.get(0))?;
    if count<=keep.max(current) {return Ok(false);}
    let now=crate::db::now() as i64;
    let week=((now+10800)/86400+3)/7;
    let budget:i64=tx.query_row("SELECT 6000-(CASE WHEN week=? THEN recycled ELSE 0 END)*100-meter
        FROM v46_players WHERE g=? AND u=?",[week,g,u],|r|r.get(0))?;
    if budget < [1,3,8][pet.tier()] {return Ok(false);}
    let result=recycle(tx,w,"recycle",&json!({"id":id.to_string(),"key":pet.key,"level":1}),now)?;
    Ok(!result["error"].is_string())
}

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
        json!({"left":THRESHOLD[kind as usize]-miss,"max":THRESHOLD[kind as usize],"rarity":pets::RARITIES[FLOOR[kind as usize]].name,"beyond":(kind==Case::Archive).then_some(500-high),"beyond_max":(kind==Case::Archive).then_some(500)}),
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
    if action=="auto" {
        let cfg=&b["auto"];
        let valid_count=|v:&Value| v.as_i64().is_some_and(|n|(1..=10).contains(&n));
        let valid_rarities=cfg["rarities"].as_array().is_some_and(|a|a.len()<=3 &&
            a.iter().all(|v|matches!(v.as_str(),Some("common"|"rare"|"epic"))));
        let valid_keeps=cfg.get("keeps").is_none_or(|v|v.as_object().is_some_and(|m|
            m.iter().all(|(k,n)|pets::find_species(k).is_some_and(|p|p.tier()<3)&&valid_count(n))));
        if !valid_rarities || !valid_keeps || !valid_count(&cfg["keep"]) {
            return Ok(error("Выбери редкости до эпической и от 1 до 10 копий каждого вида."));
        }
        let settings=json!({"rarities":cfg["rarities"],"keep":cfg["keep"],
            "keeps":cfg.get("keeps").cloned().unwrap_or_else(||json!({}))});
        tx.execute("INSERT OR REPLACE INTO auto_recycle46 VALUES(?,?,?)",
            params![w.guild as i64,w.user as i64,settings.to_string()])?;
        return recycle(tx,w,"state",b,now);
    }
    // One idempotent edition46 request and savepoint wraps the full batch.
    // Re-use the single-copy authoritative validation; any error rolls back all copies.
    if action == "recycle_batch" {
        let Some(items)=b["items"].as_array().filter(|a| !a.is_empty() && a.len()<=100) else {
            return Ok(error("Выбери от 1 до 100 копий."));
        };
        let mut ids=std::collections::HashSet::new();
        for item in items {
            let Some(id)=item["id"].as_str() else { return Ok(error("Копия недоступна.")); };
            if !ids.insert(id) { return Ok(error("Копия уже выбрана.")); }
            let Some(pet)=item["key"].as_str().and_then(pets::find_species) else {return Ok(error("Копия недоступна."));};
            if items.len()>1 && pet.tier()>=5 {return Ok(error("Секретные и выше — строго по одному."));}
        }
        for item in items {
            let result=recycle(tx,w,"recycle",item,now)?;
            if result["error"].is_string() { return Ok(result); }
        }
        return recycle(tx,w,"state",b,now);
    }
    let (g, u) = (w.guild as i64, w.user as i64);
    let week = ((now + 10800) / 86400 + 3) / 7;
    let (mut meter, mut used) = tx.query_row(
        "SELECT meter,CASE WHEN week=? THEN recycled ELSE 0 END FROM v46_players WHERE g=? AND u=?",
        [week, g, u],
        |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
    )?;
    let mut list = vec![];
    let mut offered=std::collections::HashMap::<String,i64>::new();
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
            tx.execute(
                "INSERT INTO recycle46_log(g,u,at,title,level,gain,prior,paid) VALUES(?,?,?,?,?,?,?,?)",
                params![g, u, now, pet.name, lvl, gain, meter, payout],
            )?;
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
        // The list itself never offers the last copy, including when every copy is inactive.
        let count:i64=tx.query_row("SELECT count(*) FROM pets WHERE guild_id=? AND user_id=? AND species=?",params![g,u,key],|r|r.get(0))?;
        let seen=offered.entry(key.clone()).or_default();
        if *seen<count-1 {
            *seen+=1;
            list.push(json!({"id":id.to_string(),"key":key,"title":pet.name,"level":lvl,"gain":gain,"rarity":pet.rarity,"income":pets::income(pet,lvl),"value":pets::value(pet,lvl)}));
        }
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
    let mut log = tx.prepare(
        "SELECT at,title,level,gain,prior,paid FROM recycle46_log
         WHERE g=? AND u=? ORDER BY id DESC LIMIT 100",
    )?;
    let history = log.query_map([g, u], |r| {
        Ok(json!({
            "at": r.get::<_, i64>(0)?, "title": r.get::<_, String>(1)?,
            "level": r.get::<_, i64>(2)?, "gain": r.get::<_, i64>(3)?,
            "prior": r.get::<_, i64>(4)?, "paid": r.get::<_, i64>(5)?
        }))
    })?.collect::<Result<Vec<_>>>()?;
    let owned:i64=tx.query_row("SELECT count(*) FROM pets WHERE guild_id=? AND user_id=?",[g,u],|r|r.get(0))?;
    Ok(json!({"list":list,"used":used,"meter":meter,"history":history,"owned":owned,"auto":auto_settings(tx,w)?}))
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
    fn workshop_batch_is_atomic_and_uses_authoritative_rewards() -> Result<()> {
        let db=crate::db::Database::in_memory()?;
        let w=Wallet{guild:7,user:42,name:"Alex",start:0};
        let settings=crate::economy::EconomySettings::load(&crate::config::Settings::default());
        let _keep=db.add_pet(7,42,"vasily",100.0,0)?;
        let a=db.add_pet(7,42,"vasily",100.0,0)?;
        let b=db.add_pet(7,42,"vasily",100.0,0)?;
        db.transaction(|tx| {tx.execute("UPDATE pets SET inactive_since=100 WHERE id IN (?,?)",[a,b])?;Ok(())})?;
        let state=v46::request(&db,w,&settings,&json!({"section":"workshop","action":"state"}))?;
        assert_eq!(state["owned"],3);
        assert_eq!(state["list"].as_array().unwrap().len(),2);
        assert_eq!(state["list"][0]["rarity"],"legendary");
        let item=|id:i64|json!({"id":id.to_string(),"key":"vasily","level":1});
        let bad=json!({"section":"workshop","action":"recycle_batch","request_id":"test-recycle-bad-01","items":[item(a),item(99999)]});
        assert!(v46::request(&db,w,&settings,&bad)?["error"].is_string());
        assert_eq!(v46::request(&db,w,&settings,&json!({"section":"workshop","action":"state"}))?["owned"],3);
        let good=json!({"section":"workshop","action":"recycle_batch","request_id":"test-recycle-good-1","items":[item(a),item(b)]});
        let done=v46::request(&db,w,&settings,&good)?;
        assert_eq!(done["owned"],1);assert_eq!(done["meter"],50);
        assert_eq!(done["history"].as_array().unwrap().len(),2);
        assert_eq!(v46::request(&db,w,&settings,&good)?["meter"],50);
        let c=db.add_pet(7,42,"vasily",100.0,0)?;
        let d=db.add_pet(7,42,"vasily",100.0,0)?;
        db.transaction(|tx| {tx.execute("UPDATE pets SET inactive_since=100 WHERE id IN (?,?)",[c,d])?;tx.execute("INSERT INTO game_favorites(guild,user,kind,item) VALUES(7,42,'pets',?)",[d.to_string()])?;Ok(())})?;
        let active=json!({"section":"workshop","action":"recycle_batch","request_id":"test-recycle-active","items":[item(c),item(_keep)]});
        assert!(v46::request(&db,w,&settings,&active)?["error"].is_string());
        let protected=json!({"section":"workshop","action":"recycle_batch","request_id":"test-recycle-protected","items":[item(c),item(d)]});
        assert!(v46::request(&db,w,&settings,&protected)?["error"].is_string());
        // Weekly cap must reject the entire batch, not spend any preceding copy.
        let now=crate::db::now() as i64;let week=((now+10800)/86400+3)/7;
        db.transaction(|tx| {tx.execute("UPDATE v46_players SET meter=90,week=?,recycled=60 WHERE g=7 AND u=42",[week])?;Ok(())})?;
        let cap=json!({"section":"workshop","action":"recycle_batch","request_id":"test-recycle-cap-001","items":[item(c)]});
        assert!(v46::request(&db,w,&settings,&cap)?["error"].is_string());
        let state=v46::request(&db,w,&settings,&json!({"section":"workshop","action":"state"}))?;
        assert_eq!(state["owned"],3);assert_eq!(state["meter"],90);assert_eq!(state["used"],60);
        db.transaction(|tx| {tx.execute("UPDATE v46_players SET meter=0,recycled=0 WHERE g=7 AND u=42",[])?;Ok(())})?;
        let legacy=json!({"section":"workshop","action":"recycle","request_id":"test-recycle-single-01","id":c.to_string(),"key":"vasily","level":1});
        assert_eq!(v46::request(&db,w,&settings,&legacy)?["meter"],25);
        db.transaction(|tx| {tx.execute("DELETE FROM game_favorites WHERE guild=7 AND user=42",[])?; tx.execute("UPDATE pets SET inactive_since=100 WHERE id=?",[_keep])?;Ok(())})?;
        // Both remaining copies are inactive; at most one is offered and selecting both rolls back.
        let state=v46::request(&db,w,&settings,&json!({"section":"workshop","action":"state"}))?;
        assert_eq!(state["list"].as_array().unwrap().len(),1);
        let last=json!({"section":"workshop","action":"recycle_batch","request_id":"test-recycle-last-01","items":[item(_keep),item(d)]});
        assert!(v46::request(&db,w,&settings,&last)?["error"].is_string());
        assert_eq!(v46::request(&db,w,&settings,&json!({"section":"workshop","action":"state"}))?["owned"],2);
        Ok(())
    }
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
