//! Virtual BTC/USD. Prices in cents, holdings in satoshis, wallet in whole game coins.
use crate::db::{self, change_balance, Database, Wallet};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};
mod feed;
use feed::Tick;
pub(crate) use feed::{start, Market};

const SCALE: i128 = 10_000_000_000;
const LIMIT: i64 = 10_000_000;
const MAX_PRICE: i64 = 1_000_000_000;
type Reply = Result<std::result::Result<Value, String>>;

pub fn schema(c: &Connection) -> Result<()> {
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS btc_spot(g INTEGER,u INTEGER,sats INTEGER NOT NULL,cost INTEGER NOT NULL,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS btc_position(g INTEGER,u INTEGER, pos INTEGER NOT NULL, entry INTEGER NOT NULL,
      stake INTEGER NOT NULL, leverage INTEGER NOT NULL, sl INTEGER NOT NULL,tp INTEGER NOT NULL, PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS btc_log(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,request TEXT,kind TEXT,
      price INTEGER,amount INTEGER,fee INTEGER,pnl INTEGER,at INTEGER,seen INTEGER, UNIQUE(g,u,request));
    CREATE INDEX IF NOT EXISTS btc_history ON btc_log(g,u,id);
    CREATE TABLE IF NOT EXISTS btc_cursor(id INTEGER PRIMARY KEY,seq INTEGER,ms INTEGER);
    ")
}

#[derive(Clone, Copy, Debug)]
struct Position {
    id: i64,
    entry: i64,
    stake: i64,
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
            lev: r.get(3)?,
            sl: r.get(4)?,
            tp: r.get(5)?,
        })
    }
    fn margin(self) -> i64 {
        self.stake * 1000 / (1000 + self.lev.abs())
    }
    fn fee(self) -> i64 {
        self.stake - self.margin()
    }
    // Round exit commission up and account value down. No debt outside this position.
    fn settle(self, p: i64) -> (i64, i64) {
        let signed = self.margin() * self.lev;
        let fee = ceil(signed.abs() * p, 1000 * self.entry);
        let payout = self.margin() + (signed * (p - self.entry)).div_euclid(self.entry) - fee;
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
fn ceil(n: i64, d: i64) -> i64 {
    (n + d - 1) / d
}
fn value(q: i64, p: i64) -> i64 {
    (q as i128 * p as i128 / SCALE) as i64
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
        "SELECT pos,entry,stake,leverage,sl,tp FROM btc_position WHERE g=? AND u=?",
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
            change_balance(tx, g as u64, u as u64, self.amount)?;
        }
        tx.execute("INSERT INTO btc_log(g,u,request,kind,price,amount,fee,pnl,at,seen) VALUES(?,?,?,?,?,?,?,?,?,?)",
        params![g,u,key,self.kind,t.price,self.amount,self.fee,self.pnl,t.ms/1000,key.is_some()])?;
        Ok(tx.last_insert_rowid())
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
    let mut stmt = tx.prepare("SELECT pos,entry,stake,leverage,sl,tp,g,u FROM btc_position")?;
    let positions = stmt
        .query_map([], |r| {
            Ok((Position::row(r)?, r.get::<_, i64>(6)?, r.get::<_, i64>(7)?))
        })?
        .collect::<Result<Vec<_>>>()?;
    if !positions.is_empty() && save {
        checkpoint(tx, *ticks.last().unwrap())?;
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
    let balance = w.open(tx)?.0;
    let (q, cost) = spot(tx, w)?;
    let position = position(tx, w)?;
    let (t, live) = market.quote();
    let p = t.price;
    if action == "state" {
        let pos=position.map(|a|json!({"id":a.id,"entry":a.entry,"stake":a.stake,"margin":a.margin(),"leverage":a.lev,"sl":a.sl,"tp":a.tp,"liq":a.liquid(),"pnl":a.settle(p).0-a.stake}));
        let notice=tx.query_row("SELECT id,kind,pnl,price FROM btc_log WHERE g=? AND u=? AND seen=0 ORDER BY id LIMIT 1",(w.guild as i64,w.user as i64),
            |r|Ok(json!([r.get::<_,i64>(0)?,r.get::<_,String>(1)?,r.get::<_,i64>(2)?,r.get::<_,i64>(3)?]))).optional()?;
        let gross = value(q, p);
        return Ok(Ok(
            json!({"live":live,"price":p,"time":t.ms,"balance":balance,"sats":q,"cost":cost,"net":gross-ceil(gross,1000),"position":pos,"notice":notice}),
        ));
    }
    if action == "ack" {
        tx.execute(
            "UPDATE btc_log SET seen=1 WHERE g=? AND u=? AND id=?",
            (w.guild as i64, w.user as i64, num("id")),
        )?;
        return Ok(Ok(json!({})));
    }
    if action == "history" {
        let mut stmt=tx.prepare("SELECT at,kind,price,amount,fee,pnl FROM btc_log WHERE g=? AND u=? ORDER BY id DESC LIMIT 50")?;
        let entries = stmt
            .query_map((w.guild as i64, w.user as i64), |r| {
                Ok(json!([
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                    r.get::<_, i64>(3)?,
                    r.get::<_, i64>(4)?,
                    r.get::<_, i64>(5)?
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
                    r.get::<_, i64>(1)?,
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
    match action {
        "buy" | "sell" => {
            let (new_q, new_cost) = if action == "buy" {
                let fee = ceil(amount, 1000);
                let add = ((amount - fee) as i128 * SCALE / p as i128) as i64;
                check!(
                    cost <= LIMIT * 10 - amount,
                    "Лимит портфеля — 100 млн монет."
                );
                book("buy", -amount, fee, 0)?;
                (q + add, cost + amount)
            } else {
                let sell = num("sats");
                check!(sell > 0 && sell <= q, "Недостаточно BTC.");
                let gross = value(sell, p);
                check!(
                    gross >= 100 || sell == q,
                    "Продайте минимум на 100 монет или весь остаток."
                );
                let fee = ceil(gross, 1000);
                let basis = (cost as i128 * sell as i128 / q as i128) as i64;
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
                        && matches!(lev.unsigned_abs(), 1 | 2 | 3 | 5 | 10 | 20),
                    "Недоступное плечо."
                );
                Position {
                    id: 0,
                    entry: p,
                    stake: amount,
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
