//! Mirror public Polymarket data. All trades and payouts use the guild wallet only.
use crate::{
    db::{self, change_balance, Database, Wallet},
    Error, Shared,
};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};
use std::time::Duration;
mod market;
pub(crate) use market::Catalog;
use market::Quote;
#[cfg(test)]
mod tests;

pub fn schema(c: &Connection) -> Result<()> {
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS pm_positions(
      guild INTEGER NOT NULL,user INTEGER NOT NULL,market TEXT NOT NULL,side INTEGER NOT NULL,
      shares INTEGER NOT NULL CHECK(shares>0),cost INTEGER NOT NULL,info TEXT NOT NULL,
      PRIMARY KEY(guild,user,market,side));
    CREATE INDEX IF NOT EXISTS pm_pending ON pm_positions(market);
    CREATE TABLE IF NOT EXISTS pm_log(
      id INTEGER PRIMARY KEY,guild INTEGER NOT NULL,user INTEGER NOT NULL,market TEXT NOT NULL,
      question TEXT NOT NULL,outcome TEXT NOT NULL,kind TEXT NOT NULL,shares INTEGER NOT NULL,
      coins INTEGER NOT NULL,pnl INTEGER NOT NULL,stamp INTEGER NOT NULL,request TEXT,seen INTEGER,
      UNIQUE(guild,user,request));
    CREATE INDEX IF NOT EXISTS pm_activity ON pm_log(guild,user,id);
    CREATE TABLE IF NOT EXISTS pm_final(market TEXT PRIMARY KEY,first INTEGER NOT NULL,second INTEGER NOT NULL);
    ")
}

type Reply = Result<std::result::Result<Value, String>>;
const SCALE: i64 = 1_000_000;
const LIMIT: i64 = 100_000;

#[derive(Clone, Copy)]
struct Holding {
    guild: i64,
    user: i64,
    side: i64,
    shares: i64,
    cost: i64,
}
impl Holding {
    fn record(
        self,
        tx: &Transaction,
        info: &Value,
        kind: &str,
        coins: i64,
        pnl: i64,
        request: Option<&str>,
    ) -> Result<()> {
        if coins != 0 {
            change_balance(tx, self.guild as u64, self.user as u64, coins)?;
        }
        tx.execute("INSERT INTO pm_log(guild,user,market,question,outcome,kind,shares,coins,pnl,stamp,request,seen)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",params![self.guild,self.user,info["id"].as_str(),info["question"].as_str(),info["labels"][self.side as usize].as_str(),kind,self.shares,coins,pnl,db::now() as i64,request,request.is_some()])?;
        Ok(())
    }
}
fn positions(tx: &Transaction, w: Wallet) -> Result<Value> {
    let mut stmt=tx.prepare("SELECT info,side,shares,cost FROM pm_positions WHERE guild=? AND user=? ORDER BY rowid DESC")?;
    let list=stmt.query_map((w.guild as i64,w.user as i64),|r| {
        let info: Value=serde_json::from_str(&r.get::<_,String>(0)?).map_err(|_|rusqlite::Error::InvalidQuery)?;
        Ok(json!({"info":info,"side":r.get::<_,i64>(1)?,"shares":r.get::<_,i64>(2)?,"cost":r.get::<_,i64>(3)?}))
    })?.collect::<Result<Vec<_>>>()?;
    Ok(json!(list))
}
fn activity(tx: &Transaction, w: Wallet, unread: bool) -> Result<Value> {
    let mut stmt=tx.prepare("SELECT id,question,outcome,kind,shares,coins,pnl,stamp FROM pm_log WHERE guild=? AND user=? AND (?=0 OR seen=0) ORDER BY id DESC LIMIT 50")?;
    let list=stmt.query_map((w.guild as i64,w.user as i64,unread),|r|Ok(json!({
        "id":r.get::<_,i64>(0)?,"question":r.get::<_,String>(1)?,"label":r.get::<_,String>(2)?,"kind":r.get::<_,String>(3)?,
        "shares":r.get::<_,i64>(4)?,"coins":r.get::<_,i64>(5)?,"pnl":r.get::<_,i64>(6)?,"time":r.get::<_,i64>(7)?
    })))?.collect::<Result<Vec<_>>>()?;
    Ok(json!(list))
}
fn account(db: &Database, w: Wallet, action: &str, b: &Value) -> Reply {
    db.transaction(|tx|{
        let balance=w.open(tx)?.0;
        let result=match action{
            "state"=>json!({"balance":balance,"positions":positions(tx,w)?,"notices":activity(tx,w,true)?}),
            "ack"=>{
                tx.execute("UPDATE pm_log SET seen=1 WHERE guild=? AND user=? AND id=?",(w.guild as i64,w.user as i64,b["id"].as_i64()))?;
                json!({})
            }
            "history"=>activity(tx,w,false)?,
            "top"=>{
                let mut stmt=tx.prepare("SELECT e.name,sum(p.pnl),p.user FROM pm_log p JOIN economy e ON e.guild_id=p.guild AND e.user_id=p.user
                  WHERE p.guild=? AND p.kind!='buy' GROUP BY p.user ORDER BY 2 DESC,p.user LIMIT 20")?;
                let list=stmt.query_map([w.guild as i64],|r|Ok(json!({"name":r.get::<_,String>(0)?,"pnl":r.get::<_,i64>(1)?,"me":r.get::<_,i64>(2)?==w.user as i64})))?.collect::<Result<Vec<_>>>()?;
                json!(list)
            }
            _=>return Ok(Err("Неизвестная операция.".into()))
        };
        Ok(Ok(result))
    })
}
fn duplicate(c: &Connection, w: Wallet, key: &str) -> Result<bool> {
    c.prepare("SELECT 1 FROM pm_log WHERE guild=? AND user=? AND request=?")?
        .exists((w.guild as i64, w.user as i64, key))
}

// One share pays one coin for a win. Always round debits up and credits down.
fn trade(tx: &Transaction, w: Wallet, info: &Value, q: Quote, b: &Value, buy: bool) -> Reply {
    let id = info["id"].as_str().ok_or(rusqlite::Error::InvalidQuery)?;
    let (guild, user) = (w.guild as i64, w.user as i64);
    let key = b["request"].as_str().unwrap_or("");
    if !(16..=64).contains(&key.len()) {
        return Ok(Err("Нет номера заявки.".into()));
    }
    if duplicate(tx, w, key)? {
        return Ok(Ok(json!({"repeat":true})));
    }
    let Some(side @ 0..=1) = b["side"].as_i64() else {
        return Ok(Err("Выберите исход.".into()));
    };
    if !q.open
        || db::now() - q.at > 8.
        || info["end"].as_i64().unwrap_or(0) <= db::now() as i64
        || tx
            .prepare("SELECT 1 FROM pm_final WHERE market=?")?
            .exists([id])?
    {
        return Ok(Err("Торги приостановлены или событие завершено.".into()));
    }
    let price = if buy { q.ask } else { q.bid }[side as usize];
    if !(1..SCALE).contains(&price) || Some(price) != b["price"].as_i64() {
        return Ok(Err(
            "Цена изменилась или нет предложений. Проверьте новую котировку.".into(),
        ));
    }
    let balance = w.open(tx)?.0;
    let (held, cost): (i64, i64) = tx
        .query_row(
            "SELECT shares,cost FROM pm_positions WHERE guild=? AND user=? AND market=? AND side=?",
            (guild, user, id, side),
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?
        .unwrap_or_default();
    let amount = b["amount"].as_i64().unwrap_or(0);
    if !(1..=LIMIT).contains(&amount) {
        return Ok(Err("Некорректная сумма.".into()));
    }
    let (shares, coins, pnl, next, remaining) = if buy {
        let shares = amount * SCALE / price;
        let debit = (shares * price + SCALE - 1) / SCALE;
        if amount < 10 || debit > balance {
            return Ok(Err("Минимум 10 монет в пределах баланса.".into()));
        }
        let total:i64=tx.query_row("SELECT COALESCE(sum(shares),0) FROM pm_positions WHERE guild=? AND user=? AND market=?",(guild,user,id),|r|r.get(0))?;
        if total + shares > LIMIT {
            return Ok(Err(
                "На одно событие можно держать до 100 000 долей. Уменьшите сумму.".into(),
            ));
        }
        (shares, -debit, 0, held + shares, cost + debit)
    } else {
        if amount > held {
            return Ok(Err("Недостаточно долей для продажи.".into()));
        }
        let credit = amount * price / SCALE;
        if credit == 0 {
            return Ok(Err("Продажа должна принести хотя бы одну монету.".into()));
        }
        let basis = cost * amount / held;
        (amount, credit, credit - basis, held - amount, cost - basis)
    };
    Holding {
        guild,
        user,
        side,
        shares,
        cost,
    }
    .record(
        tx,
        info,
        if buy { "buy" } else { "sell" },
        coins,
        pnl,
        Some(key),
    )?;
    if next == 0 {
        tx.execute(
            "DELETE FROM pm_positions WHERE guild=? AND user=? AND market=? AND side=?",
            (guild, user, id, side),
        )?;
    } else {
        tx.execute(
            "INSERT OR REPLACE INTO pm_positions VALUES(?,?,?,?,?,?,?)",
            params![guild, user, id, side, next, remaining, info.to_string()],
        )?;
    }
    Ok(Ok(json!({"shares":shares,"coins":coins})))
}

pub(crate) async fn handle(data: &Shared, w: Wallet<'_>, action: &str, b: &Value) -> Reply {
    if matches!(action, "state" | "history" | "top" | "ack") {
        return account(&data.db, w, action, b);
    }
    if action == "catalog" {
        return Ok(Ok(data.forecasts.list()));
    }
    if !matches!(action, "buy" | "sell" | "quote" | "chart") {
        return Ok(Err("Нет такой операции.".into()));
    }
    let id = b["market"].as_str().unwrap_or("");
    let trading = matches!(action, "buy" | "sell");
    if trading && duplicate(&data.db.lock(), w, b["request"].as_str().unwrap_or(""))? {
        return Ok(Ok(json!({"repeat":true})));
    }
    // A user may still own a market that left the popular list.
    let info = if let Some(row) = data.forecasts.get(id) {
        row
    } else {
        let row: Option<String> = data
            .db
            .lock()
            .query_row(
                "SELECT info FROM pm_positions WHERE guild=? AND user=? AND market=? LIMIT 1",
                (w.guild as i64, w.user as i64, id),
                |r| r.get(0),
            )
            .optional()?;
        let Some(info) = row.and_then(|s| serde_json::from_str(&s).ok()) else {
            return Ok(Err("Обновите список событий.".into()));
        };
        info
    };
    if action == "chart" {
        return Ok(data.forecasts.chart(&data.web, &info).await);
    }
    let Ok(q) = data.forecasts.quote(&data.web, &info, trading).await else {
        return Ok(Err(
            "Polymarket временно не отдаёт цену. Попробуйте позже.".into()
        ));
    };
    if !trading {
        return Ok(Ok(
            json!({"open":q.open,"ask":q.ask,"bid":q.bid,"time":q.at}),
        ));
    }
    data.db
        .transaction(|tx| trade(tx, w, &info, q, b, action == "buy"))
}

// Only final reported payouts are authoritative. Closed trading alone is insufficient.
fn settle(tx: &Transaction, id: &str, row: &Value) -> Result<()> {
    if row["condition_id"] != id || row["status"] != "resolved" {
        return Ok(());
    }
    let (Some(a), Some(b)) = (row["payouts"][0].as_i64(), row["payouts"][1].as_i64()) else {
        return Ok(());
    };
    if !(0..=SCALE).contains(&a)
        || b != SCALE - a
        || row["payouts"].as_array().map(Vec::len) != Some(2)
    {
        return Ok(());
    }
    if tx.execute("INSERT OR IGNORE INTO pm_final VALUES(?,?,?)", (id, a, b))? == 0 {
        return Ok(());
    }
    let mut stmt =
        tx.prepare("SELECT guild,user,side,shares,cost,info FROM pm_positions WHERE market=?")?;
    let all = stmt
        .query_map([id], |r| {
            Ok((
                Holding {
                    guild: r.get(0)?,
                    user: r.get(1)?,
                    side: r.get(2)?,
                    shares: r.get(3)?,
                    cost: r.get(4)?,
                },
                r.get::<_, String>(5)?,
            ))
        })?
        .collect::<Result<Vec<_>>>()?;
    for (h, meta) in all {
        let info: Value = serde_json::from_str(&meta).map_err(|_| rusqlite::Error::InvalidQuery)?;
        if !row["verified_tokens"].is_null() && info["tokens"] != row["verified_tokens"] {
            // Roll back the entire settlement if identifiers ever disagree.
            return Err(rusqlite::Error::InvalidQuery);
        }
        let credit = h.shares * [a, b][h.side as usize] / SCALE;
        h.record(tx, &info, "settled", credit, credit - h.cost, None)?;
    }
    tx.execute("DELETE FROM pm_positions WHERE market=?", [id])?;
    Ok(())
}
async fn reconcile(data: &Shared) -> std::result::Result<(), Error> {
    let ids = {
        let conn = data.db.lock();
        let mut stmt = conn.prepare("SELECT DISTINCT market FROM pm_positions")?;
        let ids = stmt
            .query_map([], |r| r.get::<_, String>(0))?
            .collect::<Result<Vec<_>>>()?;
        ids
    };
    for batch in ids.chunks(15) {
        let response = market::resolutions(&data.web, batch).await;
        if let Ok(rows) = response {
            for id in batch {
                if let Some(row) = rows.iter().find(|r| r["condition_id"] == id.as_str()) {
                    if row["status"] != "resolved" {
                        continue;
                    }
                    let fallback;
                    let result = if row["payouts"].is_null() {
                        let Some(verified) = market::legacy(&data.web, id, row).await else {
                            continue;
                        };
                        fallback = verified;
                        &fallback
                    } else {
                        row
                    };
                    if let Err(error) = data.db.transaction(|tx| settle(tx, id, result)) {
                        eprintln!("Malfoid Market: settlement {id} failed: {error}");
                    }
                }
            }
        } else {
            eprintln!("Malfoid Market: resolution unavailable");
        }
        tokio::time::sleep(Duration::from_millis(500)).await;
    }
    Ok(())
}

pub fn start(data: Shared) {
    let sync = data.clone();
    tokio::spawn(async move {
        loop {
            if let Err(e) = reconcile(&sync).await {
                eprintln!("Malfoid Market: {e}");
            }
            tokio::time::sleep(Duration::from_secs(60)).await;
        }
    });
    tokio::spawn(async move {
        loop {
            data.forecasts.reload(&data.web).await;
            tokio::time::sleep(Duration::from_secs(60)).await;
        }
    });
}
