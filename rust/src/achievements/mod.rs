//! Durable award ids from v44. A receipt and its entire payout share the wallet transaction.
pub(crate) mod catalog;
pub(crate) mod payment;
use crate::{
    db::{Database, Wallet},
    pets,
};
use rusqlite::{Connection, Result};

pub(crate) fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS achievement_payments(
        g INTEGER,u INTEGER,i INTEGER,legacy INTEGER,coins INTEGER,xp INTEGER,sparks INTEGER,at INTEGER,PRIMARY KEY(g,u,i));
        CREATE TABLE IF NOT EXISTS recycle46_log(
            id INTEGER PRIMARY KEY, g INTEGER NOT NULL, u INTEGER NOT NULL, at INTEGER NOT NULL,
            title TEXT NOT NULL, level INTEGER NOT NULL, gain INTEGER NOT NULL,
            prior INTEGER NOT NULL, paid INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS recycle46_owner ON recycle46_log(g,u,id DESC);
        CREATE TABLE IF NOT EXISTS recycle46_stats(g INTEGER,u INTEGER,items INTEGER,charge INTEGER,PRIMARY KEY(g,u));")
}
pub(crate) fn mastered(c: &Connection, key: [i64; 2], xp: i64, at: i64) -> Result<bool> {
    if crate::levels::level_info(xp).0 < 50 {
        return Ok(false);
    }
    c.query_row("SELECT EXISTS(SELECT 1 FROM clue44 WHERE g=?1 AND u=?2) AND
       (SELECT count(*) FROM honors WHERE g=?1 AND u=?2 AND i BETWEEN 0 AND 15 AND i<>8 AND claimed<=?3)=15",
       [key[0],key[1],at],|r|r.get(0))
}
pub(crate) fn pet_progress(c: &Connection, w: Wallet) -> Result<(i64, [i64; 12])> {
    use rusqlite::OptionalExtension;
    let key = [w.guild as i64, w.user as i64];
    let (items, charge): (i64, i64) = c
        .query_row(
            "SELECT items,charge FROM recycle46_stats WHERE g=? AND u=?",
            key,
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?
        .unwrap_or((0, 0));
    let opens=c.query_row("SELECT count(*) FROM case_openings WHERE guild_id=? AND user_id=? AND upgrade IS NULL AND case_key IS NOT NULL",key,|r|r.get::<_,i64>(0))?;
    let album = c
        .prepare("SELECT species FROM pet_album WHERE guild_id=? AND user_id=?")?
        .query_map(key, |r| r.get::<_, String>(0))?
        .collect::<Result<std::collections::BTreeSet<_>>>()?;
    let original = pets::SPECIES[..19]
        .iter()
        .filter(|p| album.contains(p.key))
        .count() as i64;
    let full = pets::SPECIES
        .iter()
        .filter(|p| album.contains(p.key))
        .count() as i64;
    let legend = pets::SPECIES
        .iter()
        .any(|p| p.rarity == "legendary" && album.contains(p.key));
    let skulls = i64::from(album.contains("green")) + i64::from(album.contains("onyx"));
    let rate = pets::sorted_pets(Database::pets_on(c, w.guild, w.user)?)
        .iter()
        .filter(|(p, _)| p.inactive_since.is_none())
        .map(|(p, s)| pets::income(s, p.level))
        .sum();
    let bundle = c.query_row(
        "SELECT EXISTS(SELECT 1 FROM v46_styles WHERE g=? AND u=? AND key='Хранитель бестиария')",
        key,
        |r| r.get(0),
    )?;
    Ok((
        original,
        [
            opens,
            opens,
            opens,
            i64::from(legend),
            skulls,
            i64::from(album.contains("huang")),
            full,
            rate,
            items,
            items,
            charge / 100,
            bundle,
        ],
    ))
}
#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn compensation_is_previewed_and_applied_once() {
        let db = Database::in_memory().unwrap();
        let w = Wallet {
            guild: 3,
            user: 5,
            start: 500,
            name: "Player",
        };
        w.open(&db.lock()).unwrap();
        db.lock()
            .execute(
                "INSERT INTO honors(g,u,i,claimed) VALUES(3,5,10,1),(3,5,8,2)",
                [],
            )
            .unwrap();
        let p = payment::preview_compensation(&db).unwrap();
        assert_eq!(p.recipients, 1);
        assert_eq!(p.total.coins, 4500000);
        assert_eq!(p.total.xp, 0);
        assert_eq!(p.excluded, vec![(3, 5, 8)]);
        assert_eq!(w.open(&db.lock()).unwrap().0, 500);
        assert_eq!(payment::apply_compensation(&db, &p).unwrap(), p.total);
        assert_eq!(payment::apply_compensation(&db, &p).unwrap().coins, 0);
        assert_eq!(crate::v46::sparks(&db.lock(), w).unwrap(), 120);
    }
    #[test]
    fn new_species_dont_substitute_for_originals() {
        let db = Database::in_memory().unwrap();
        let w = Wallet {
            guild: 3,
            user: 5,
            start: 500,
            name: "Player",
        };
        for item in &pets::SPECIES[1..] {
            db.lock()
                .execute(
                    "INSERT INTO pet_album(guild_id,user_id,species) VALUES(3,5,?)",
                    [item.key],
                )
                .unwrap();
        }
        let state = crate::rewards::read(&db, w, &json!({})).unwrap();
        assert_eq!(state["progress"][4], 18);
        assert_eq!(state["progress"][22], 22);
        assert_eq!(state["progress"][14], 0);
        assert_eq!(state["names"].as_array().unwrap().len(), 28);
    }
}
