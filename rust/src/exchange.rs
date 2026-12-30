//! Virtual BTC/USD. Prices in cents, holdings in satoshis, wallet in whole game coins.
use crate::db::{self, change_balance, Database, Wallet};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};
mod feed;
use feed::Tick;
pub(crate) use feed::{start, Market};

const SCALE: i128 = 100_000_000;
const LIMIT: i64 = 10_000_000;
const MAX_PRICE: i64 = 1_000_000_000;
type Reply = Result<std::result::Result<Value, String>>;

pub fn schema(c: &Connection) -> Result<()> {
    let tx = c.unchecked_transaction()?;
    tx.execute_batch("
    CREATE TABLE IF NOT EXISTS btc_spot(g INTEGER,u INTEGER,sats INTEGER NOT NULL,cost INTEGER NOT NULL,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS btc_position(g INTEGER,u INTEGER, pos INTEGER NOT NULL, entry INTEGER NOT NULL,
      stake INTEGER NOT NULL, leverage INTEGER NOT NULL, sl INTEGER NOT NULL,tp INTEGER NOT NULL, PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS btc_log(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,request TEXT,kind TEXT,
      price INTEGER,amount INTEGER,fee INTEGER,pnl INTEGER,at INTEGER,seen INTEGER, UNIQUE(g,u,request));
    CREATE INDEX IF NOT EXISTS btc_history ON btc_log(g,u,id);
    CREATE INDEX IF NOT EXISTS btc_filtered ON btc_log(g,u,kind,id);
    CREATE INDEX IF NOT EXISTS btc_recent ON btc_log(g,u,at);
    CREATE TABLE IF NOT EXISTS btc_fee_tail(g INTEGER PRIMARY KEY,cents INTEGER NOT NULL CHECK(cents BETWEEN 0 AND 99));
    CREATE TABLE IF NOT EXISTS btc_alert(g INTEGER,u INTEGER,target INTEGER,up INTEGER,hit INTEGER,stamp INTEGER,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS btc_cursor(id INTEGER PRIMARY KEY,seq INTEGER,ms INTEGER);
    CREATE TABLE IF NOT EXISTS btc_dust(g INTEGER,u INTEGER,cents INTEGER NOT NULL CHECK(cents BETWEEN 0 AND 99),PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS btc_precision(version INTEGER PRIMARY KEY);
    ")?;
    // Convert monetary columns once. Keep the actual entry fee of legacy positions.
    if tx.execute("INSERT OR IGNORE INTO btc_precision VALUES(1)", [])? == 1 {
        tx.execute_batch(
            "UPDATE btc_spot SET cost=cost*100;
            UPDATE btc_position SET stake=stake*100;
            UPDATE btc_log SET amount=amount*100,fee=fee*100,pnl=pnl*100;",
        )?;
    }
    tx.commit()
}

#[derive(Clone, Copy, Debug)]
struct Position {
    id: i64,
    entry: i64,
    stake: i64,
    entry_fee: i64,
    lev: i64,
    sl: i64,
    tp: i64,
}
impl Position {
    fn row(r: &rusqlite::Row) -> Result<Self> {
        Ok(Self {
            id: r.get(0)?,
            entry: r.get(1)?,
            stake: r.get(2)?,
            entry_fee: r.get(6)?,
            lev: r.get(3)?,
            sl: r.get(4)?,
            tp: r.get(5)?,
        })
    }
    fn margin(self) -> i64 {
        self.stake - self.entry_fee
    }
    fn fee(self) -> i64 {
        self.stake - self.margin()
    }
    // Settle in hundredths, with a symmetric nearest-cent rule. No debt outside this position.
    fn settle(self, p: i64) -> (i64, i64) {
        let signed = self.margin() * self.lev;
        let fee = round(signed.abs() as i128 * p as i128, 1000 * self.entry as i128);
        let payout = self.margin()
            + round(
                signed as i128 * (p - self.entry) as i128,
                self.entry as i128,
            )
            - fee;
        (payout.max(0), fee.min((payout + fee).max(0)))
    }
    fn liquid(self) -> i64 {
        let (mut lo, mut hi) = (0, MAX_PRICE);
        while hi - lo > 1 {
            let mid = (lo + hi) / 2;
            if (self.settle(mid).0 == 0) == (self.lev > 0) {
                lo = mid
            } else {
                hi = mid
            }
        }
        if self.lev > 0 {
            lo
        } else {
            hi
        }
    }
    fn reason(self, p: i64) -> Option<&'static str> {
        if self.settle(p).0 == 0 {
            Some("liquidation")
        } else if self.sl > 0 && (p - self.sl) * self.lev <= 0 {
            Some("stop")
        } else if self.tp > 0 && (p - self.tp) * self.lev >= 0 {
            Some("take")
        } else {
            None
        }
    }
    fn valid(self, p: i64) -> bool {
        self.reason(p).is_none() && (self.sl == 0 || self.settle(self.sl).0 > 0)
    }
}
fn round(n: i128, d: i128) -> i64 {
    ((n + n.signum() * (d / 2)) / d) as i64
}
fn coins(c: i64) -> Value {
    if c % 100 == 0 {
        json!(c / 100)
    } else {
        json!(c as f64 / 100.)
    }
}
fn value(q: i64, p: i64) -> i64 {
    round(q as i128 * p as i128, SCALE)
}
fn dust(tx: &Transaction, g: i64, u: i64) -> Result<i64> {
    Ok(tx
        .query_row(
            "SELECT cents FROM btc_dust WHERE g=? AND u=?",
            (g, u),
            |r| r.get(0),
        )
        .optional()?
        .unwrap_or(0))
}
fn spot(tx: &Transaction, w: Wallet) -> Result<(i64, i64)> {
    Ok(tx
        .query_row(
            "SELECT sats,cost FROM btc_spot WHERE g=? AND u=?",
            (w.guild as i64, w.user as i64),
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?
        .unwrap_or_default())
}
fn position(tx: &Transaction, w: Wallet) -> Result<Option<Position>> {
    tx.query_row(
        "SELECT pos,entry,stake,leverage,sl,tp,(SELECT fee FROM btc_log WHERE id=pos) FROM btc_position WHERE g=? AND u=?",
        (w.guild as i64, w.user as i64),
        Position::row,
    )
    .optional()
}

struct Entry<'a> {
    kind: &'a str,
    amount: i64,
    fee: i64,
    pnl: i64,
}
impl Entry<'_> {
    fn book(self, tx: &Transaction, g: i64, u: i64, t: Tick, key: Option<&str>) -> Result<i64> {
        if self.amount != 0 {
            let total = dust(tx, g, u)? + self.amount;
            change_balance(tx, g as u64, u as u64, total.div_euclid(100))?;
            tx.execute(
                "INSERT OR REPLACE INTO btc_dust VALUES(?,?,?)",
                (g, u, total.rem_euclid(100)),
            )?;
        }
        tx.execute("INSERT INTO btc_log(g,u,request,kind,price,amount,fee,pnl,at,seen) VALUES(?,?,?,?,?,?,?,?,?,?)",
        params![g,u,key,self.kind,t.price,self.amount,self.fee,self.pnl,t.ms/1000,key.is_some()])?;
        let id = tx.last_insert_rowid();
        // Treasury entries are whole coins. Carry fractions forward per guild.
        if self.fee > 0 {
            let tail: i64 = tx.query_row("SELECT cents FROM btc_fee_tail WHERE g=?", [g], |r| r.get(0)).optional()?.unwrap_or(0);
            let total = tail + self.fee;
            tx.execute("INSERT OR REPLACE INTO btc_fee_tail VALUES(?,?)", (g,total % 100))?;
            if total >= 100 {
                tx.execute("INSERT INTO b46_fees(g,u,at,kind,n) VALUES(?,?,?,'exchange',?)", (g,u,t.ms/1000,total/100))?;
            }
        }
        Ok(id)
    }
}
fn close(
    tx: &Transaction,
    g: i64,
    u: i64,
    pos: Position,
    t: Tick,
    reason: &str,
    key: Option<&str>,
) -> Result<()> {
    if tx.execute(
        "DELETE FROM btc_position WHERE g=? AND u=? AND pos=?",
        (g, u, pos.id),
    )? != 1
    {
        return Err(rusqlite::Error::InvalidQuery);
    }
    let (amount, fee) = pos.settle(t.price);
    Entry {
        kind: reason,
        amount,
        fee,
        pnl: amount - pos.stake,
    }
    .book(tx, g, u, t, key)?;
    Ok(())
}
fn checkpoint(tx: &Transaction, t: Tick) -> Result<()> {
    tx.execute(
        "INSERT OR REPLACE INTO btc_cursor VALUES(1,?,?)",
        (t.seq, t.ms),
    )?;
    Ok(())
}
// Process every trade in order, even a brief crossing between two UI refreshes.
fn process(tx: &Transaction, ticks: &[Tick], save: bool) -> Result<()> {
    let mut stmt = tx.prepare("SELECT pos,entry,stake,leverage,sl,tp,(SELECT fee FROM btc_log WHERE id=pos),g,u FROM btc_position")?;
    let positions = stmt
        .query_map([], |r| {
            Ok((Position::row(r)?, r.get::<_, i64>(7)?, r.get::<_, i64>(8)?))
        })?
        .collect::<Result<Vec<_>>>()?;
    let mut watch = tx.prepare("SELECT g,u,target,up FROM btc_alert WHERE hit IS NULL")?;
    let alerts = watch.query_map([], |r| Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?,r.get::<_,bool>(3)?)))?.collect::<Result<Vec<_>>>()?;
    if (!positions.is_empty() || !alerts.is_empty()) && save && !ticks.is_empty() {
        checkpoint(tx, *ticks.last().unwrap())?;
    }
    for (g,u,target,up) in alerts {
        if let Some(t) = ticks.iter().find(|t| if up { t.price >= target } else { t.price <= target }) {
            if crate::v46::premium(tx,g as u64,u as u64)? {
                tx.execute("UPDATE btc_alert SET hit=?,stamp=? WHERE g=? AND u=?", (t.price,t.ms,g,u))?;
            } else {
                tx.execute("DELETE FROM btc_alert WHERE g=? AND u=?", (g,u))?;
            }
        }
    }
    for (pos, g, u) in positions {
        for &t in ticks {
            if let Some(reason) = pos.reason(t.price) {
                close(tx, g, u, pos, t, reason, None)?;
                break;
            }
        }
    }
    Ok(())
}

pub(crate) fn snapshot(db: &Database, market: &Market, w: Wallet) -> Result<Value> {
    db.transaction(|tx|{
        let (q,cost)=spot(tx,w)?;
        let (tick,live)=market.quote();
        let pos=position(tx,w)?.map(|a|json!({"signedLeverage":a.lev,"entryUSD":coins(a.entry),"deposit":coins(a.stake),"entryFee":coins(a.fee()),"exitFee":live.then(||coins(a.settle(tick.price).1)),"netPnl":live.then(||coins(a.settle(tick.price).0-a.stake))}));
        Ok(json!({"game":true,"btcUSD":live.then(||coins(tick.price)),"spotSats":q,"spotCost":coins(cost),"position":pos}))
    })
}

pub(crate) fn handle(db: &Database, market: &Market, w: Wallet, action: &str, b: &Value) -> Reply {
    let num = |key: &str| b[key].as_i64().unwrap_or(-1);
    if action == "chart" {
        return Ok(market.chart(num("interval")));
    }
    db.transaction(|tx| trade(tx, market, w, action, b))
}
fn trade(tx: &Transaction, market: &Market, w: Wallet, action: &str, b: &Value) -> Reply {
    let num = |key: &str| b[key].as_i64().unwrap_or(-1);
    macro_rules! check {
        ($ok:expr,$msg:expr) => {
            if !($ok) {
                return Ok(Err($msg.into()));
            }
        };
    }
    check!(b.get("symbol").is_none_or(|v| v == "BTC"), "Торги доступны только для BTC/USD.");
    let balance = w.open(tx)?.0;
    let (q, cost) = spot(tx, w)?;
    let position = position(tx, w)?;
    let (t, live) = market.quote();
    let p = t.price;
    let owner = (w.guild as i64, w.user as i64);
    if action == "alert" {
        let target = num("target");
        if target == 0 {
            tx.execute("DELETE FROM btc_alert WHERE g=? AND u=?",owner)?;
        } else {
            check!(crate::v46::premium(tx,w.guild,w.user)?, "Для оповещений нужен Premium.");
            check!(live && (1..=MAX_PRICE).contains(&target) && target != p, "Нужны свежая котировка и уровень, отличный от текущей цены.");
            tx.execute("INSERT OR REPLACE INTO btc_alert(g,u,target,up) VALUES(?,?,?,?)",(owner.0,owner.1,target,target>p))?;
            checkpoint(tx,t)?;
        }
        return Ok(Ok(json!({})));
    }
    if action == "state" {
        let premium = crate::v46::premium(tx, w.guild, w.user)?;
        let alert = tx.query_row("SELECT target,up,hit,stamp FROM btc_alert WHERE g=? AND u=?", owner, |r| Ok(json!({
            "target":r.get::<_,i64>(0)?, "up":r.get::<_,bool>(1)?, "hit":r.get::<_,Option<i64>>(2)?, "time":r.get::<_,Option<i64>>(3)?
        }))).optional()?;
        let scope = format!("{}:{}", w.guild, w.user);
        let pos=position.map(|a|json!({"id":a.id,"entry":a.entry,"stake":coins(a.stake),"margin":coins(a.margin()),"entryFee":coins(a.fee()),"exitFee":coins(a.settle(p).1),"leverage":a.lev,"sl":a.sl,"tp":a.tp,"liq":a.liquid(),"pnl":coins(a.settle(p).0-a.stake)}));
        let notice=tx.query_row("SELECT id,kind,pnl,price FROM btc_log WHERE g=? AND u=? AND seen=0 ORDER BY id LIMIT 1",(w.guild as i64,w.user as i64),
            |r|Ok(json!([r.get::<_,i64>(0)?,r.get::<_,String>(1)?,coins(r.get::<_,i64>(2)?),r.get::<_,i64>(3)?]))).optional()?;
        let (realized,closed):(i64,i64)=tx.query_row(
            "SELECT coalesce(sum(pnl),0),count(*) FROM btc_log WHERE g=? AND u=? AND at>unixepoch()-86400 AND at<=unixepoch() AND kind IN ('sell','close','liquidation','take','stop')",
            owner, |r| Ok((r.get(0)?,r.get(1)?)))?;
        let gross = value(q, p);
        let rest = dust(tx, w.guild as i64, w.user as i64)?;
        return Ok(Ok(
            json!({"realizedDay":coins(realized),"closedDay":closed,"alert":alert,"premium":premium,"chartScope":scope,"live":live,"price":p,"time":t.ms,"balance":coins(balance.checked_mul(100).and_then(|b|b.checked_add(rest)).ok_or(rusqlite::Error::InvalidQuery)?),"sats":q,"cost":coins(cost),"net":coins(gross-round(gross as i128,1000)),"position":pos,"notice":notice}),
        ));
    }
    if action == "ack" {
        tx.execute(
            "UPDATE btc_log SET seen=1 WHERE g=? AND u=? AND id=?",
            (w.guild as i64, w.user as i64, num("id")),
        )?;
        return Ok(Ok(json!({})));
    }
    if action == "report" {
        check!(crate::v46::premium(tx,w.guild,w.user)?, "Для отчёта нужен Premium.");
        let before = b.get("before").and_then(Value::as_i64).unwrap_or(i64::MAX);
        let mut stmt = tx.prepare("SELECT at,kind,price,amount,fee,pnl,id FROM btc_log WHERE g=? AND u=? AND id<? ORDER BY id DESC LIMIT 500")?;
        let rows = stmt.query_map((owner.0,owner.1,before), |r| Ok(json!([
            r.get::<_,i64>(0)?,r.get::<_,String>(1)?,r.get::<_,i64>(2)?,
            coins(r.get(3)?),coins(r.get(4)?),coins(r.get(5)?),r.get::<_,i64>(6)?
        ])))?.collect::<Result<Vec<_>>>()?;
        return Ok(Ok(json!(rows)));
    }
    if action == "history" {
        let before=b.get("before").and_then(Value::as_i64).unwrap_or(i64::MAX);
        let kind=b.get("kind").and_then(Value::as_str).unwrap_or("");
        let mut stmt=tx.prepare(if kind.is_empty() {
            "SELECT at,kind,price,amount,fee,pnl,id FROM btc_log WHERE g=?1 AND u=?2 AND id<?3 AND ?4='' ORDER BY id DESC LIMIT 51"
        } else {
            "SELECT at,kind,price,amount,fee,pnl,id FROM btc_log WHERE g=?1 AND u=?2 AND id<?3 AND kind=?4 ORDER BY id DESC LIMIT 51"
        })?;
        let entries = stmt
            .query_map((owner.0,owner.1,before,kind), |r| {
                Ok(json!([
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                    coins(r.get::<_, i64>(3)?),
                    coins(r.get::<_, i64>(4)?),
                    coins(r.get::<_, i64>(5)?),
                    r.get::<_, i64>(6)?
                ]))
            })?
            .collect::<Result<Vec<_>>>()?;
        return Ok(Ok(json!(entries)));
    }
    if action == "top" {
        let mut stmt=tx.prepare("SELECT e.name,SUM(l.pnl),l.u FROM btc_log l JOIN economy e ON e.guild_id=l.g AND e.user_id=l.u WHERE l.g=? AND kind IN ('sell','close','liquidation','take','stop') GROUP BY l.u ORDER BY 2 DESC,l.u LIMIT 20")?;
        let entries = stmt
            .query_map([w.guild as i64], |r| {
                Ok(json!([
                    r.get::<_, String>(0)?,
                    coins(r.get::<_, i64>(1)?),
                    r.get::<_, i64>(2)? == w.user as i64
                ]))
            })?
            .collect::<Result<Vec<_>>>()?;
        return Ok(Ok(json!(entries)));
    }
    let key = b["request"].as_str().unwrap_or("");
    check!((16..=64).contains(&key.len()), "Нужен номер заявки.");
    if tx
        .prepare("SELECT 1 FROM btc_log WHERE g=? AND u=? AND request=?")?
        .exists((w.guild as i64, w.user as i64, key))?
    {
        return Ok(Ok(json!({"repeat":true})));
    }
    check!(live, "Ждём свежую цену Kraken. Сделка не проведена.");
    check!(
        (1..=MAX_PRICE).contains(&num("quote")) && (num("quote") - p).abs() * 200 <= p,
        "Цена изменилась больше чем на 0,5 %. Проверьте сумму."
    );
    let amount = num("amount");
    let book = |kind: &str, amount, fee, pnl| {
        Entry {
            kind,
            amount,
            fee,
            pnl,
        }
        .book(tx, w.guild as i64, w.user as i64, t, Some(key))
    };
    if matches!(action, "buy" | "open") {
        check!(
            (100..=LIMIT).contains(&amount) && amount <= balance,
            "Нужно от 100 до 10 000 000 свободных монет."
        );
    }
    let amount = amount.saturating_mul(100);
    match action {
        "buy" | "sell" => {
            let (new_q, new_cost) = if action == "buy" {
                let fee = round(amount as i128, 1000);
                let add = ((amount - fee) as i128 * SCALE / p as i128) as i64;
                check!(
                    cost <= LIMIT * 1000 - amount,
                    "Лимит портфеля — 100 млн монет."
                );
                book("buy", -amount, fee, 0)?;
                (q + add, cost + amount)
            } else {
                let sell = num("sats");
                check!(sell > 0 && sell <= q, "Недостаточно BTC.");
                let gross = value(sell, p);
                check!(
                    gross >= 10000 || sell == q,
                    "Продайте минимум на 100 монет или весь остаток."
                );
                let fee = round(gross as i128, 1000);
                let basis = round(cost as i128 * sell as i128, q as i128);
                book("sell", gross - fee, fee, gross - fee - basis)?;
                (q - sell, cost - basis)
            };
            tx.execute(
                "INSERT OR REPLACE INTO btc_spot VALUES(?,?,?,?)",
                (w.guild as i64, w.user as i64, new_q, new_cost),
            )?;
        }
        "open" | "edit" => {
            let mut a = if action == "open" {
                check!(position.is_none(), "Сначала закройте текущую позицию.");
                let lev = num("leverage");
                check!(
                    b["leverage"].as_i64().is_some()
                        && matches!(lev.unsigned_abs(), 1 | 2 | 3 | 5 | 10),
                    "Недоступное плечо."
                );
                Position {
                    id: 0,
                    entry: p,
                    stake: amount,
                    entry_fee: round(amount as i128 * lev.abs() as i128, 1000 + lev.abs() as i128),
                    lev,
                    sl: 0,
                    tp: 0,
                }
            } else {
                let Some(a) = position.filter(|a| a.id == num("id")) else {
                    return Ok(Err("Позиция уже изменилась.".into()));
                };
                a
            };
            a.sl = num("sl");
            a.tp = num("tp");
            check!(
                (0..=MAX_PRICE).contains(&a.sl) && (0..=MAX_PRICE).contains(&a.tp) && a.valid(p),
                "Проверьте уровни стопа и цели относительно текущей цены и ликвидации."
            );
            if action == "open" {
                a.id = book(
                    if a.lev > 0 { "long" } else { "short" },
                    -amount,
                    a.fee(),
                    0,
                )?;
            } else {
                book("edit", 0, 0, 0)?;
            }
            tx.execute(
                "INSERT OR REPLACE INTO btc_position VALUES(?,?,?,?,?,?,?,?)",
                params![
                    w.guild as i64,
                    w.user as i64,
                    a.id,
                    a.entry,
                    a.stake,
                    a.lev,
                    a.sl,
                    a.tp
                ],
            )?;
            checkpoint(tx, t)?;
        }
        "close" => {
            let Some(a) = position.filter(|a| a.id == num("id")) else {
                return Ok(Err("Позиция уже закрыта.".into()));
            };
            close(tx, w.guild as i64, w.user as i64, a, t, "close", Some(key))?;
        }
        _ => return Ok(Err("Неизвестная операция.".into())),
    }
    Ok(Ok(json!({"price":p})))
}
#[cfg(test)]
mod tests;
