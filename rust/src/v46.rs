//! All v46 mutations use the existing guild wallet and a single SQLite transaction.
use crate::{
    db::{self, Database, Wallet},
    economy::EconomySettings,
};
pub(crate) mod quests;
#[cfg(test)]
mod tests;
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};

pub fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("
    CREATE INDEX IF NOT EXISTS premium46 ON receipts44(u,item,end);
    CREATE TABLE IF NOT EXISTS v46_request(g INTEGER,u INTEGER,token TEXT,body TEXT,result TEXT,at INTEGER,PRIMARY KEY(g,u,token));
    CREATE TABLE IF NOT EXISTS v46_ledger(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,kind TEXT,delta INTEGER,reason TEXT,at INTEGER);
    CREATE INDEX IF NOT EXISTS ledger46 ON v46_ledger(g,u,at);
    CREATE TABLE IF NOT EXISTS v46_work_receipt(g INTEGER,u INTEGER,job TEXT NOT NULL,total INTEGER NOT NULL,at REAL NOT NULL,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS v46_styles(g INTEGER,u INTEGER,key TEXT,at INTEGER, PRIMARY KEY(g,u,key));
    CREATE TABLE IF NOT EXISTS v46_pity(g INTEGER,u INTEGER,kind TEXT,miss INTEGER DEFAULT 0,high INTEGER DEFAULT 0,PRIMARY KEY(g,u,kind));
    CREATE TABLE IF NOT EXISTS v46_claims(g INTEGER,u INTEGER,period INTEGER,slot INTEGER,amount INTEGER,at INTEGER,PRIMARY KEY(g,u,period,slot));
    CREATE TABLE IF NOT EXISTS v46_swaps(g INTEGER,u INTEGER,period INTEGER,slot INTEGER,PRIMARY KEY(g,u,period,slot));
    CREATE TABLE IF NOT EXISTS v46_discovery(g INTEGER,u INTEGER,pet TEXT,at INTEGER,PRIMARY KEY(g,u,pet));
    CREATE TABLE IF NOT EXISTS v46_migrations(step TEXT PRIMARY KEY);
    INSERT OR IGNORE INTO v46_discovery SELECT guild_id,user_id,species,0 FROM pet_album
      WHERE NOT EXISTS(SELECT 1 FROM v46_migrations WHERE step='initial_album');
    INSERT OR IGNORE INTO v46_migrations VALUES('initial_album');
    CREATE TABLE IF NOT EXISTS v46_case_time(opening INTEGER PRIMARY KEY,at INTEGER);
    CREATE TRIGGER IF NOT EXISTS time46 AFTER INSERT ON case_openings BEGIN
        INSERT INTO v46_case_time VALUES(NEW.id,unixepoch());
    END;")?;
    quests::prepare(c)?;
    crate::bank46::prepare(c)?;
    crate::summon46::prepare(c)
}
pub fn premium(c: &Connection, g: u64, u: u64) -> Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM receipts44 WHERE g=? AND u=? AND item=50 AND end>unixepoch()*1000)",[g as i64,u as i64],|r|r.get(0))
}
pub fn sparks(c: &Connection, w: Wallet) -> Result<i64> {
    c.query_row(
        "SELECT sparks FROM v46_players WHERE g=? AND u=?",
        [w.guild as i64, w.user as i64],
        |r| r.get(0),
    )
}
pub fn change_sparks(tx: &Transaction, w: Wallet, n: i64, reason: &str) -> Result<bool> {
    if n == 0 {
        return Ok(true);
    }
    if tx.execute(
        "UPDATE v46_players SET sparks=sparks+?3 WHERE g=?1 AND u=?2 AND sparks+?3>=0",
        params![w.guild as i64, w.user as i64, n],
    )? != 1
    {
        return Ok(false);
    }
    log(tx, w, "sparks", n, reason)?;
    Ok(true)
}
pub(crate) fn log(tx: &Transaction, w: Wallet, kind: &str, n: i64, reason: &str) -> Result<()> {
    tx.execute(
        "INSERT INTO v46_ledger(g,u,kind,delta,reason,at) VALUES(?,?,?,?,?,unixepoch())",
        params![w.guild as i64, w.user as i64, kind, n, reason],
    )?;
    Ok(())
}
pub fn coins(tx: &Transaction, w: Wallet, n: i64, reason: &str) -> Result<bool> {
    if n < 0 && w.open(tx)?.0 < -n {
        return Ok(false);
    }
    db::change_balance(tx, w.guild, w.user, n)?;
    log(tx, w, "coins", n, reason)?;
    Ok(true)
}
pub fn grant(tx: &Transaction, w: Wallet, key: &str) -> Result<()> {
    tx.execute(
        "INSERT OR IGNORE INTO v46_styles VALUES(?,?,?,unixepoch())",
        params![w.guild as i64, w.user as i64, key],
    )?;
    Ok(())
}
pub fn add_xp(tx: &Transaction, w: Wallet, n: i64) -> Result<()> {
    tx.execute("INSERT INTO levels(guild_id,user_id,name,xp) VALUES(?,?,?,?) ON CONFLICT(guild_id,user_id) DO UPDATE SET xp=COALESCE(xp,0)+excluded.xp",params![w.guild as i64,w.user as i64,w.name,n])?;
    Ok(())
}
pub fn error(msg: &str) -> Value {
    json!({"error":msg})
}
pub fn request(db: &Database, w: Wallet, e: &EconomySettings, b: &Value) -> Result<Value> {
    let action = b["action"].as_str().unwrap_or("state");
    let section = b["section"].as_str().unwrap_or("");
    let token = b["request_id"].as_str().unwrap_or("");
    let write = action != "state";
    if write
        && (!(16..=64).contains(&token.len())
            || !token
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || c == b'-'))
    {
        return Ok(error("Не указан номер операции."));
    }
    let g = w.guild as i64;
    let u = w.user as i64;
    let now = db::now() as i64;
    db.transaction(|tx| {
        w.open(tx)?;
        tx.execute("INSERT OR IGNORE INTO v46_players(g,u) VALUES(?,?)", [g, u])?;
        let body = b.to_string();
        let past: Option<(String, String)> = if write {
            tx.query_row(
                "SELECT body,result FROM v46_request WHERE g=? AND u=? AND token=?",
                params![g, u, token],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?
        } else {
            None
        };
        let result = if let Some((old, response)) = past {
            if old != body {
                return Ok(error("Номер операции уже занят."));
            }
            serde_json::from_str::<Value>(&response).map_err(|_| rusqlite::Error::InvalidQuery)?
        } else {
            tx.execute_batch("SAVEPOINT edition46")?;
            let result = match section {
                "session" if action=="leave" => {
                    crate::bank46::session::settle(tx,g,u,now,true)?;
                    json!({"closed":true})
                }
                "summon" => crate::summon46::apply(tx, w, action, b, now)?,
                "bank" => crate::bank46::apply(tx, w, action, b, now)?,
                "tasks" => quests::tasks(tx, w, e, action, b, now)?,
                "workshop" => crate::pets46::recycle(tx, w, action, b, now)?,
                _ => error("Раздел не найден."),
            };
            if result["error"].is_string() {
                tx.execute_batch("ROLLBACK TO edition46; RELEASE edition46")?;
                return Ok(result);
            }
            tx.execute_batch("RELEASE edition46")?;
            if write {
                tx.execute(
                    "INSERT INTO v46_request VALUES(?,?,?,?,?,?)",
                    params![g, u, token, body, result.to_string(), now],
                )?;
            }
            result
        };
        let mut v = result;
        if section=="session"{return Ok(v);}
        v["notices"] = json!(quests::notices(tx, w)?);
        v["discoveries"] = crate::pets46::settle_discoveries(tx, w)?;
        v["coins"] = json!(w.open(tx)?.0);
        v["sparks"] = json!(sparks(tx, w)?);
        v["premium"] = json!(premium(tx, w.guild, w.user)?);
        Ok(v)
    })
}
