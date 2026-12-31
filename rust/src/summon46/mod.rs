mod benefits;
pub(crate) use benefits::{benefits, boosted_xp, pet_terms};
mod rules;
mod store;
use crate::{
    db::{Database, Wallet},
    pets,
    v46::{change_sparks, coins, error, grant},
};
use rand::Rng;
use rules::{pet, DAY, LINES, NAMES, SET};
use rusqlite::{Result, Transaction};
use serde_json::{json, Value};
pub use store::prepare;
use store::Store;

fn award(tx: &Transaction, w: Wallet, id: usize, now: i64) -> Result<bool> {
    let Some(key) = pet(id) else {
        if id > 1 {
            grant(tx, w, NAMES[id])?;
        }
        return Ok(true);
    };
    let capacity = crate::pets46::configured_capacity(tx, w.guild, w.user)?;
    if Database::pet_count_on(tx, w.guild, w.user)? >= capacity {
        return Ok(false);
    }
    let species = pets::find_species(key).ok_or(rusqlite::Error::InvalidQuery)?;
    // Gifts from banners always enter storage. The player chooses the active team.
    pets::insert_owned_pet(tx, w, (species, 1), now as f64, 0, false)?;
    Ok(true)
}
fn unlock(tx: &Transaction, w: Wallet, p: &rules::Player) -> Result<()> {
    if p.lines[0].copies == 6 {
        tx.execute("INSERT OR IGNORE INTO roles44(g,u,i,expiry) VALUES(?,?,402,0)", [w.guild as i64,w.user as i64])?;
        for item in SET {
            grant(tx, w, item)?;
        }
    }
    Ok(())
}
pub fn apply(tx: &Transaction, w: Wallet, action: &str, b: &Value, now: i64) -> Result<Value> {
    let db = Store {
        c: tx,
        g: w.guild as i64,
        u: w.user as i64,
    };
    let mut p = db.load()?;
    p.settle(now);
    let Some(k) = LINES.iter().position(|v| b["banner"] == *v) else {
        return Ok(error("Выбери баннер."));
    };
    // This date is supplied by the release configuration. Preparing a database never starts the timer.
    let start = std::env::var("MALFOID_46_START")
        .ok()
        .and_then(|v| v.parse::<i64>().ok())
        .filter(|v| *v > 0 && *v < i64::MAX - 60 * DAY);
    let active = start.is_some_and(|t| (t..t + 60 * DAY).contains(&now));
    let mut draws = vec![];
    match action {
        "draw" => {
            if !active {
                return Ok(error("Событие сейчас закрыто."));
            }
            let Some(n @ (1 | 10)) = b["count"].as_i64() else {
                return Ok(error("Выбери 1 или 10 призывов."));
            };
            if !change_sparks(tx, w, -15 * n, "Призыв")? {
                return Ok(error("Не хватает Искр."));
            }
            p.batch += 1;
            p.cursor = 0;
            p.skipping = false;
            for pos in 0..n as usize {
                let id = p.lines[k].draw(
                    k,
                    rand::rng().random_range(0..1000),
                    rand::rng().random_range(0..2820),
                );
                let (refund, key) = p.compensate(id, db.seen(id)?);
                let queued = !award(tx, w, id, now)?;
                if queued {
                    db.enqueue(id, now)?;
                }
                change_sparks(tx, w, refund, "Повтор в призыве")?;
                db.record(&p, k, pos, id, refund, key, queued)?;
            }
            unlock(tx, w, &p)?;
            draws = db.batch(p.batch)?;
        }
        "collect" => {
            let (n, s) = p.collect();
            if n == 0 && s == 0 {
                return Ok(error("Доход ещё копится."));
            }
            coins(tx, w, n, "Доход Малфоид")?;
            change_sparks(tx, w, s, "Доход Малфоид")?;
        }
        "level" => {
            let cost = p.lines[k].cost(k);
            if cost == 0 || b["price"] != cost || !coins(tx, w, -cost, "Повышение уровня")?
            {
                return Ok(error("Проверь уровень и баланс."));
            }
            p.lines[k].level += 1;
        }
        "key" => {
            if p.keys == 0 {
                return Ok(error("Нужен Ключ архива."));
            }
            match b["reward"].as_str() {
                Some("sparks") => {
                    change_sparks(tx, w, 450, "Ключ архива")?;
                }
                Some("copy") if (1..6).contains(&p.lines[k].copies) => {
                    p.lines[k].add_copy();
                    unlock(tx, w, &p)?;
                }
                Some("stellochka" | "onyx") => {
                    let id = if b["reward"] == "onyx" { 3 } else { 2 };
                    if !award(tx, w, id, now)? {
                        db.enqueue(id, now)?;
                    }
                }
                _ => return Ok(error("Эта награда недоступна.")),
            }
            p.keys -= 1;
        }
        "claim" => {
            let token = b["token"].as_i64().unwrap_or(-1);
            let Some(id) = db.queued(token)? else {
                return Ok(error("Уже получено."));
            };
            if !award(tx, w, id, now)? {
                return Ok(error("Освободи место на складе."));
            }
            db.dequeue(token)?;
        }
        "state" => (),
        _ => return Ok(error("Нет такого действия.")),
    }
    if action != "state" {
        db.save(&p)?;
    }
    let before = (
        b["before"].as_i64().unwrap_or(i64::MAX),
        b["pos"].as_i64().unwrap_or(0),
    );
    // The album, not the current banner or another secret, is the source of discovery.
    let mut discovered_pets = Vec::new();
    for key in ["stellochka", "onyx", "huang"] {
        let discovered: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM pet_album WHERE guild_id=? AND user_id=? AND species=?)",
            rusqlite::params![w.guild as i64, w.user as i64, key], |row| row.get(0),
        )?;
        if discovered { discovered_pets.push(key); }
    }
    Ok(
        json!({"names":NAMES,"start":start,"end":start.map(|t|t+60*DAY),"active":active,
        "lines":[p.lines[0].view(0),p.lines[1].view(1)],"keys":p.keys,"rates":p.rates(),"due":p.due(),
        "reading_room":crate::bank46::reading_room(tx,w.guild as i64)?,"discovered_pets":discovered_pets,"draws":draws,"queue":db.queue()?,"history":db.history(k,before)?}),
    )
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pity_loss_and_copies() {
        let mut p = rules::Player::default();
        for _ in 0..89 {
            assert!(rules::stars(p.lines[0].draw(0, 999, 14)) < 5);
        }
        assert_eq!(p.lines[0].draw(0, 999, 14), 2);
        assert!(p.lines[0].guaranteed);
        assert_eq!(p.lines[0].draw(0, 0, 19), 0);
        assert_eq!(p.lines[1], rules::Line::default());
        for _ in 0..6 {
            p.compensate(1, true);
        }
        assert_eq!(p.compensate(1, true), (30, true));
        assert_eq!(p.keys, 1);
    }
}
