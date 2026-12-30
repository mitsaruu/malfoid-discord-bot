use super::{process, MAX_PRICE};
use crate::{db, Error, Shared};
use futures_util::{SinkExt, StreamExt};
use rusqlite::OptionalExtension;
use serde_json::{json, Value};
use std::{sync::Mutex, time::Duration};
use tokio::time::{sleep, timeout};
use tokio_tungstenite::{connect_async, tungstenite::Message};

#[derive(Default, Debug, Clone, Copy)]
pub(super) struct Tick {
    pub seq: i64,
    pub ms: i64,
    pub price: i64,
}
#[derive(Default)]
pub(crate) struct Market {
    pub(super) tick: Mutex<(Tick, bool)>,
    charts: Mutex<Vec<(i64, Value)>>,
}
impl Market {
    pub(super) fn quote(&self) -> (Tick, bool) {
        let (t, connected) = *self.tick.lock().unwrap();
        let age = (db::now() * 1000.) as i64 - t.ms;
        (
            t,
            connected && t.price > 0 && (-1500..=15000).contains(&age),
        )
    }
    pub(super) fn chart(&self, n: i64) -> Result<Value, String> {
        self.charts
            .lock()
            .unwrap()
            .iter()
            .find(|(i, _)| *i == n)
            .map(|(_, v)| v.clone())
            .ok_or_else(|| "Свечи пока загружаются.".to_string())
    }
}
fn price(v: &Value) -> Option<i64> {
    let f = v.as_f64().or_else(|| v.as_str()?.parse().ok())?;
    let cents = (f * 100.).round() as i64;
    (1..=MAX_PRICE).contains(&cents).then_some(cents)
}
async fn public(web: &reqwest::Client, query: &str) -> Result<Value, Error> {
    let text = web
        .get(format!("https://api.kraken.com/0/public/{query}"))
        .timeout(Duration::from_secs(8))
        .send()
        .await?
        .error_for_status()?
        .text()
        .await?;
    let mut v: Value = serde_json::from_str(&text)?;
    if !v["result"]["XXBTZUSD"].is_array() {
        return Err(format!("Kraken {}", v["error"]).into());
    }
    Ok(v["result"].take())
}
// Preserve the original time + OHLC tuple. Append BTC volume and VWAP in cents
// from the same Kraken response. A missing volume is distinct from a quiet bar.
fn chart_row(r: &Value) -> Option<Value> {
    let volume = r[6]
        .as_f64()
        .or_else(|| r[6].as_str()?.parse().ok())
        .filter(|v| v.is_finite() && *v >= 0.);
    Some(json!([
        r[0].as_i64()?,
        price(&r[1])?,
        price(&r[2])?,
        price(&r[3])?,
        price(&r[4])?,
        volume,
        price(&r[5])
    ]))
}
async fn candles(web: &reqwest::Client, n: i64) -> Result<Value, Error> {
    let v = public(web, &format!("OHLC?pair=XBTUSD&interval={n}")).await?;
    let rows = v["XXBTZUSD"]
        .as_array()
        .unwrap()
        .iter()
        .filter_map(chart_row)
        .collect::<Vec<_>>();
    if rows.is_empty() {
        return Err("Нет свечей BTC/USD".into());
    }
    Ok(json!(rows))
}
fn parse_rest(r: &Value) -> Option<Tick> {
    Some(Tick {
        seq: r[6].as_i64()?,
        ms: (r[2].as_f64()? * 1000.) as i64,
        price: price(&r[0])?,
    })
}
fn parse_ws(r: &Value) -> Option<Tick> {
    if r["symbol"] != "BTC/USD" {
        return None;
    }
    Some(Tick {
        seq: r["trade_id"].as_i64()?,
        ms: chrono::DateTime::parse_from_rfc3339(r["timestamp"].as_str()?)
            .ok()?
            .timestamp_millis(),
        price: price(&r["price"])?,
    })
}
fn cursor(db: &db::Database) -> rusqlite::Result<Option<Tick>> {
    db.lock()
        .query_row(
            "SELECT seq,ms FROM btc_cursor WHERE EXISTS (SELECT 1 FROM btc_position) OR EXISTS (SELECT 1 FROM btc_alert WHERE hit IS NULL)",
            [],
            |r| {
                Ok(Tick {
                    seq: r.get(0)?,
                    ms: r.get(1)?,
                    price: 0,
                })
            },
        )
        .optional()
}
async fn apply(data: &Shared, mut ticks: Vec<Tick>, live: bool, save: bool) -> Result<(), Error> {
    let data = data.clone();
    tokio::task::spawn_blocking(move || -> Result<(), Error> {
        let mut conn = data.db.lock();
        let tx = conn.transaction()?;
        let old = data.market.tick.lock().unwrap().0;
        ticks.retain(|t| t.seq > old.seq);
        if !ticks.is_empty() {
            process(&tx, &ticks, save)?;
        }
        tx.commit()?;
        let mut current = data.market.tick.lock().unwrap();
        *current = (ticks.last().copied().unwrap_or(current.0), live);
        Ok(())
    })
    .await?
}

// Rewind one millisecond so overlapping REST pages cannot skip same-time trades.
// Persist the cursor in the same transaction as settlement. No trading during replay.
async fn recover(data: &Shared) -> Result<(), Error> {
    let db = data.db.clone();
    let cursor = tokio::task::spawn_blocking(move || cursor(&db)).await??;
    let last = data.market.tick.lock().unwrap().0;
    let after = cursor.map(|c| if last.seq >= c.seq { last } else { c });
    let mut since = after.map(|t| (t.ms - 1) * 1_000_000);
    if let Some(t) = after {
        *data.market.tick.lock().unwrap() = (t, false);
    }
    loop {
        let query = since
            .map(|s| format!("Trades?pair=XBTUSD&since={s}"))
            .unwrap_or_else(|| "Trades?pair=XBTUSD&count=1".to_string());
        let v = public(&data.web, &query).await?;
        let ticks = v["XXBTZUSD"]
            .as_array()
            .unwrap()
            .iter()
            .map(parse_rest)
            .collect::<Option<Vec<_>>>()
            .ok_or("Некорректная сделка Kraken")?;
        let done = ticks.len() < 1000;
        apply(data, ticks, done, true).await?;
        if done {
            return Ok(());
        }
        let next = v["last"]
            .as_str()
            .ok_or("Нет курсора Kraken")?
            .parse::<i64>()?;
        if Some(next) <= since {
            return Err("Курсор не изменился".into());
        }
        since = Some(next);
        sleep(Duration::from_millis(1500)).await;
    }
}
async fn stream(data: &Shared) -> Result<(), Error> {
    let (mut socket, _) = timeout(
        Duration::from_secs(7),
        connect_async("wss://ws.kraken.com/v2"),
    )
    .await??;
    socket.send(Message::Text(json!({"method":"subscribe","params":{"channel":"trade","symbol":["BTC/USD"],"snapshot":true}}).to_string().into())).await?;
    let mut saved = 0;
    let mut synced = false;
    loop {
        let msg = timeout(Duration::from_secs(8), socket.next())
            .await?
            .ok_or("Kraken отключён")??;
        if msg.is_close() {
            return Err("Kraken закрыл соединение".into());
        }
        if !msg.is_text() {
            continue;
        }
        let v: Value = serde_json::from_str(msg.to_text()?)?;
        if v["success"] == false {
            return Err("Kraken отклонил подписку".into());
        }
        if v["channel"] != "trade" {
            continue;
        }
        let ticks = v["data"]
            .as_array()
            .ok_or("Нет данных")?
            .iter()
            .map(parse_ws)
            .collect::<Option<Vec<_>>>()
            .ok_or("Неверная цена")?;
        if !synced {
            recover(data).await?;
            synced = true;
        }
        let now = db::now() as i64;
        let save = now - saved >= 30;
        apply(data, ticks, true, save).await?;
        if save {
            saved = now;
        }
    }
}
pub(crate) fn start(data: Shared) {
    let charts = data.clone();
    tokio::spawn(async move {
        loop {
            for n in [5, 1, 15, 60, 240, 1440] {
                if let Ok(rows) = candles(&charts.web, n).await {
                    let mut cache = charts.market.charts.lock().unwrap();
                    cache.retain(|(i, _)| *i != n);
                    cache.push((n, rows));
                }
                sleep(Duration::from_secs(2)).await;
            }
            sleep(Duration::from_secs(30)).await;
        }
    });
    tokio::spawn(async move {
        loop {
            data.market.tick.lock().unwrap().1 = false;
            if let Err(e) = stream(&data).await {
                eprintln!("BTC/USD WebSocket: {e}");
            }
            data.market.tick.lock().unwrap().1 = false;
            for _ in 0..10 {
                if let Err(e) = recover(&data).await {
                    data.market.tick.lock().unwrap().1 = false;
                    eprintln!("BTC/USD REST: {e}");
                }
                sleep(Duration::from_secs(3)).await;
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn chart_metadata_preserves_prices_and_missing_volume() {
        let mut row = json!([60, "100", "106", "99", "103", "101.27", "0.025", 8]);
        assert_eq!(
            chart_row(&row).unwrap(),
            json!([60, 10000, 10600, 9900, 10300, 0.025, 10127])
        );
        row[6] = json!("NaN");
        assert!(chart_row(&row).unwrap()[5].is_null());
        row[6] = json!("0");
        row[5] = json!("0");
        assert_eq!(chart_row(&row).unwrap()[5], 0.0);
        assert!(chart_row(&row).unwrap()[6].is_null());
        row[4] = Value::Null;
        assert!(chart_row(&row).is_none());
    }
    #[tokio::test]
    #[ignore = "live public market data"]
    async fn kraken() {
        let web = reqwest::Client::new();
        for n in [1, 5, 15, 60, 240, 1440] {
            assert!(candles(&web, n).await.unwrap().as_array().unwrap().len() > 100);
            sleep(Duration::from_millis(1200)).await;
        }
        let v = public(&web, "Trades?pair=XBTUSD&count=1").await.unwrap();
        let a = parse_rest(&v["XXBTZUSD"][0]).unwrap();
        let (mut s, _) = connect_async("wss://ws.kraken.com/v2").await.unwrap();
        s.send(Message::Text(json!({"method":"subscribe","params":{"channel":"trade","symbol":["BTC/USD"],"snapshot":true}}).to_string().into())).await.unwrap();
        while let Some(Ok(m)) = s.next().await {
            let v: Value = serde_json::from_str(m.to_text().unwrap()).unwrap();
            if v["channel"] == "trade" {
                let b = parse_ws(v["data"].as_array().unwrap().last().unwrap()).unwrap();
                assert!(b.seq >= a.seq && (b.ms - a.ms).abs() < 60000);
                return;
            }
        }
        panic!("no snapshot")
    }
}
