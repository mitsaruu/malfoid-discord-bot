use super::SCALE;
use crate::{db, Error};
use reqwest::Client;
use serde_json::{json, Value};
use std::{collections::HashMap, sync::Mutex, time::Duration};
const TAGS: [(&str, i32); 5] = [
    ("Политика", 2),
    ("Спорт", 1),
    ("Криптовалюты", 21),
    ("Технологии", 1401),
    ("Культура", 596),
];
static SLOTS: tokio::sync::Semaphore = tokio::sync::Semaphore::const_new(8);

#[derive(Clone, Copy, Default)]
pub(super) struct Quote {
    pub open: bool,
    pub ask: [i64; 2],
    pub bid: [i64; 2],
    pub at: f64,
}
#[derive(Default)]
pub(crate) struct Catalog {
    categories: Mutex<HashMap<i32, Vec<Value>>>,
    charts: Mutex<HashMap<String, (f64, Value)>>,
    quotes: Mutex<HashMap<String, Quote>>,
}
async fn fetch(builder: reqwest::RequestBuilder) -> Result<Value, Error> {
    let s = builder
        .timeout(Duration::from_secs(8))
        .send()
        .await?
        .error_for_status()?
        .text()
        .await?;
    Ok(serde_json::from_str(&s)?)
}
fn number(v: &Value) -> Option<f64> {
    v.as_f64()
        .or_else(|| v.as_str()?.parse().ok())
        .filter(|n| n.is_finite())
}
fn price(v: &Value) -> Option<i64> {
    let n = number(v)?;
    (0.0..=1.0)
        .contains(&n)
        .then(|| (n * SCALE as f64).round() as i64)
}
fn pair(v: &Value) -> Option<[String; 2]> {
    serde_json::from_str(v.as_str()?).ok()
}
fn parse(v: &Value, category: &str) -> Option<Value> {
    let id = v["conditionId"].as_str()?;
    let end = chrono::DateTime::parse_from_rfc3339(v["endDate"].as_str()?)
        .ok()?
        .timestamp();
    let tokens = pair(&v["clobTokenIds"])?;
    let labels = pair(&v["outcomes"])?;
    let prices = pair(&v["outcomePrices"])?;
    let p = price(&Value::String(prices[0].clone()))?;
    if !id.starts_with("0x")
        || id.len() != 66
        || !id[2..].bytes().all(|c| c.is_ascii_hexdigit())
        || tokens
            .iter()
            .any(|t| t.is_empty() || t.len() > 80 || !t.bytes().all(|c| c.is_ascii_digit()))
        || tokens[0] == tokens[1]
        || v["acceptingOrders"] != true
        || v["closed"] != false
        || end <= db::now() as i64
        || !(10_000..=990_000).contains(&p)
        || number(&v["bestBid"])? <= 0.
        || number(&v["bestAsk"])? >= 1.
    {
        return None;
    }
    Some(
        json!({"id":id,"question":v["question"].as_str()?,"category":category,"end":end,
   "labels":labels,"tokens":tokens,"price":p,"volume":number(&v["volume24hr"]).unwrap_or(0.).round() as i64,
   "slug":v["events"][0]["slug"],"updated":db::now() as i64}),
    )
}

impl Catalog {
    pub(super) fn list(&self) -> Value {
        let now = db::now() as i64;
        let mut rows: Vec<Value> = self
            .categories
            .lock()
            .unwrap()
            .values()
            .flatten()
            .filter(|v| {
                v["end"].as_i64().unwrap_or(0) > now
                    && v["updated"].as_i64().unwrap_or(0) > now - 600
            })
            .cloned()
            .collect();
        rows.sort_by_key(|v| std::cmp::Reverse(v["volume"].as_i64().unwrap_or(0)));
        json!(rows)
    }
    pub(super) fn get(&self, id: &str) -> Option<Value> {
        self.categories
            .lock()
            .unwrap()
            .values()
            .flatten()
            .find(|r| r["id"] == id)
            .cloned()
    }
    pub(super) async fn reload(&self, web: &Client) {
        for (name, tag) in TAGS {
            let url=format!("https://gamma-api.polymarket.com/markets?tag_id={tag}&locale=ru&active=true&closed=false&order=volume24hr&ascending=false&limit=64");
            let Ok(page) = fetch(web.get(url)).await else {
                eprintln!("Malfoid Market: category {tag} unavailable");
                continue;
            };
            let Some(list) = page.as_array() else {
                continue;
            };
            let rows = list
                .iter()
                .filter_map(|v| parse(v, name))
                .take(20)
                .collect();
            self.categories.lock().unwrap().insert(tag, rows);
        }
        let now = db::now();
        self.charts
            .lock()
            .unwrap()
            .retain(|_, (stamp, _)| now - *stamp < 300.);
        self.quotes.lock().unwrap().retain(|_, q| now - q.at < 10.);
    }
    pub(super) async fn chart(&self, web: &Client, info: &Value) -> Result<Value, String> {
        let id = info["id"].as_str().unwrap_or_default();
        if let Some((t, rows)) = self.charts.lock().unwrap().get(id) {
            if db::now() - t < 180. {
                return Ok(rows.clone());
            }
        }
        let _slot = SLOTS.try_acquire().map_err(|_| "Слишком много запросов.")?;
        let token = info["tokens"][0].as_str().ok_or("Недоступный исход")?;
        let url=format!("https://data-api.polymarket.com/v2/prices-history?interval=1w&bucket_seconds=3600&token_id={token}");
        let v = fetch(web.get(url))
            .await
            .map_err(|_| "График временно недоступен.")?;
        let rows: Vec<[i64; 2]> = v["data"]
            .as_array()
            .ok_or("Нет истории цен.")?
            .iter()
            .filter_map(|p| Some([p["timestamp"].as_i64()?, price(&p["price"])?]))
            .collect();
        let data = json!(rows);
        self.charts
            .lock()
            .unwrap()
            .insert(id.to_owned(), (db::now(), data.clone()));
        Ok(data)
    }
    pub(super) async fn quote(
        &self,
        web: &Client,
        info: &Value,
        force: bool,
    ) -> Result<Quote, Error> {
        let id = info["id"].as_str().ok_or("missing id")?;
        let at = db::now();
        let mut q = Quote {
            at,
            ..Default::default()
        };
        if info["end"].as_i64().unwrap_or(0) <= at as i64 {
            return Ok(q);
        }
        if !force {
            if let Some(&cached) = self.quotes.lock().unwrap().get(id) {
                if at - cached.at < 4. {
                    return Ok(cached);
                }
            }
        }
        let _slot = SLOTS.try_acquire()?;
        let body = json!([{"token_id":info["tokens"][0]},{"token_id":info["tokens"][1]}]);
        let book = web
            .post("https://clob.polymarket.com/books")
            .header("Content-Type", "application/json")
            .body(body.to_string());
        let meta = web.get(format!("https://clob.polymarket.com/markets/{id}"));
        let (market, books) = tokio::try_join!(fetch(meta), fetch(book))?;
        if market["condition_id"] != id
            || market["closed"] != false
            || market["accepting_orders"] != true
            || market["active"] != true
        {
            return Ok(q);
        }
        for i in 0..2 {
            let token = &info["tokens"][i];
            if &market["tokens"][i]["token_id"] != token || market["tokens"][i]["winner"] == true {
                return Ok(q);
            }
            // /books may return the two sides in reverse order.
            let orderbook = books
                .as_array()
                .ok_or("missing book")?
                .iter()
                .find(|b| b["market"] == id && &b["asset_id"] == token)
                .ok_or("unmatched token")?;
            q.ask[i] = best(&orderbook["asks"], true);
            q.bid[i] = best(&orderbook["bids"], false);
            if q.ask[i] > 0 && q.bid[i] > q.ask[i] {
                return Err("crossed book".into());
            }
        }
        q.open = true;
        self.quotes.lock().unwrap().insert(id.to_owned(), q);
        Ok(q)
    }
}
fn best(levels: &Value, ask: bool) -> i64 {
    let values = levels
        .as_array()
        .into_iter()
        .flatten()
        .filter(|r| number(&r["size"]).unwrap_or(0.) > 0.)
        .filter_map(|r| price(&r["price"]))
        .filter(|n| *n > 0 && *n < SCALE);
    if ask { values.min() } else { values.max() }.unwrap_or(0)
}
pub(super) async fn resolutions(web: &Client, ids: &[String]) -> Result<Vec<Value>, Error> {
    let url = format!(
        "https://data-api.polymarket.com/v2/resolutions?condition={}",
        ids.join(",")
    );
    let v = fetch(web.get(url)).await?;
    Ok(v["data"].as_array().ok_or("no data")?.clone())
}

// Legacy UMA results can be final but have no payouts array. Never infer
// the winner from a near-100% market price or from the translated labels.
pub(super) fn verified_legacy(row: &Value, book: &Value) -> Option<Value> {
    if row["status"] != "resolved"
        || !row["payouts"].is_null()
        || book["condition_id"] != row["condition_id"]
        || book["closed"] != true
        || book["accepting_orders"] != false
        || book["tokens"].as_array()?.len() != 2
    {
        return None;
    }
    let tokens = &book["tokens"];
    let awards = match (
        tokens[0]["winner"].as_bool()?,
        tokens[1]["winner"].as_bool()?,
    ) {
        (true, false) => [SCALE, 0],
        (false, true) => [0, SCALE],
        _ if row["price"] == "500000000000000000"
            && price(&tokens[0]["price"])? == SCALE / 2
            && price(&tokens[1]["price"])? == SCALE / 2 =>
        {
            [SCALE / 2, SCALE / 2]
        }
        _ => return None,
    };
    Some(
        json!({"condition_id":row["condition_id"],"status":"resolved","payouts":awards,
        "verified_tokens":[tokens[0]["token_id"].as_str()?,tokens[1]["token_id"].as_str()?]}),
    )
}
pub(super) async fn legacy(web: &Client, id: &str, row: &Value) -> Option<Value> {
    let book = fetch(web.get(format!("https://clob.polymarket.com/markets/{id}")))
        .await
        .ok()?;
    verified_legacy(row, &book)
}
