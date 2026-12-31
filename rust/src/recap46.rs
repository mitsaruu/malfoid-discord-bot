//! Only the signed-in member's totals leave the database.
use rusqlite::{Connection, OptionalExtension, Result};
use serde_json::{json, Value};

pub(crate) fn summary(c: &Connection, guild: u64, user: u64) -> Result<Value> {
    let k = [guild as i64, user as i64];
    // Multiple stakes in one round share a key. Refunded tickets aren't games.
    let mut stmt=c.prepare("WITH rounds AS (
        SELECT game,round_key,sum(paid-stake) AS net FROM game_journal
        WHERE guild=? AND user=? AND kind=0 AND closed>=unixepoch('2026-01-01','-3 hours')
        AND closed<unixepoch('2027-01-01','-3 hours') GROUP BY game,round_key)
        SELECT game,count(*),sum(net>0),sum(net) FROM rounds GROUP BY game ORDER BY count(*) DESC,game")?;
    let rows = stmt
        .query_map(k, |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, i64>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, i64>(3)?,
            ))
        })?
        .collect::<Result<Vec<_>>>()?;
    let xp: i64 = c
        .query_row(
            "SELECT COALESCE(xp,0) FROM levels WHERE guild_id=? AND user_id=?",
            k,
            |r| r.get(0),
        )
        .optional()?
        .unwrap_or(0);
    let awards: i64 = c.query_row(
        "SELECT count(*) FROM honors WHERE g=? AND u=? AND claimed IS NOT NULL",
        k,
        |r| r.get(0),
    )?;
    // Same lifetime counter as the milestones in v46::quests.
    let days: i64 = c.query_row(
        "SELECT count(*) FROM v46_prizes WHERE g=? AND u=? AND kind='day'",
        k,
        |r| r.get(0),
    )?;
    // Count only realized transactions, as in the exchange's closedDay total.
    let trades: i64 = c.query_row(
        "SELECT count(*) FROM btc_log WHERE g=? AND u=?
         AND at>=unixepoch('2026-01-01','-3 hours') AND at<unixepoch('2027-01-01','-3 hours')
         AND kind IN ('sell','close','liquidation','take','stop')",
        k,
        |r| r.get(0),
    )?;
    let mut album = c.prepare("SELECT species FROM pet_album WHERE guild_id=? AND user_id=?")?;
    let mut found = album
        .query_map(k, |r| r.get::<_, String>(0))?
        .collect::<Result<Vec<_>>>()?;
    found.sort_by_key(|s| std::cmp::Reverse(crate::pets::find_species(s).map(|p| p.tier())));
    let pets = found
        .iter()
        .filter_map(|s| crate::pets::find_species(s))
        .map(|p| json!([p.key, p.name, p.emoji]))
        .collect::<Vec<_>>();
    // Legacy case_openings lacks a timestamp. Don't attribute lifetime totals to 2026.
    let cases: i64 = c.query_row(
        "SELECT count(*) FROM case_openings WHERE guild_id=? AND user_id=? AND upgrade IS NULL",
        k,
        |r| r.get(0),
    )?;
    Ok(json!({
        "rows":rows, "found":pets, "total":crate::pets::SPECIES.len(), "cases":cases,
        "xp":xp, "level":crate::levels::level_info(xp).0, "awards":awards,
        "days":days, "trades":trades,
    }))
}

#[cfg(test)]
mod tests {
    #[test]
    fn member_scope_dates_and_rounds() {
        let db = crate::db::Database::in_memory().unwrap();
        let c = db.lock();
        c.execute_batch("INSERT INTO game_journal(guild,user,game,round_key,ticket,stake,paid,closed,kind) VALUES
          (1,2,'poker','a',91,4,0,unixepoch('2026-01-01'),0),
          (1,2,'poker','a',92,2,10,unixepoch('2026-01-01'),0),
          (1,2,'poker','b',93,1,1,unixepoch('2026-01-01'),2),
          (1,2,'poker','c',94,1,1,unixepoch('2026-12-31 21:00:00'),0),
          (1,3,'poker','d',95,1,1,unixepoch('2026-01-01'),0),
          (2,2,'poker','e',96,1,1,unixepoch('2026-01-01'),0);").unwrap();
        c.execute_batch(
            "INSERT INTO v46_prizes(g,u,kind,seq,at) VALUES
               (1,2,'day',1,0),(1,2,'threshold',3,0),(1,3,'day',1,0),(2,2,'day',1,0);
             INSERT INTO btc_log(g,u,kind,at) VALUES
               (1,2,'buy',unixepoch('2026-01-01')),
               (1,2,'sell',unixepoch('2025-12-31 21:00:00')),
               (1,2,'stop',unixepoch('2026-12-31 20:59:59')),
               (1,2,'close',unixepoch('2026-12-31 21:00:00')),
               (2,2,'sell',unixepoch('2026-01-01')),
               (1,3,'sell',unixepoch('2026-01-01'));",
        )
        .unwrap();
        let s = super::summary(&c, 1, 2).unwrap();
        assert_eq!(s["days"], 1);
        assert_eq!(s["trades"], 2);
        assert_eq!(s["rows"], serde_json::json!([["poker", 1, 1, 4]]));
    }
}
