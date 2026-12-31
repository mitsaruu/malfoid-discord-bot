//! A loan can deliver only one server-priced, non-transferable purchase.
use super::*;
use crate::{
    db::{Database, Pet},
    pets,
};
use std::sync::atomic::{AtomicI64, Ordering};

// edition46 currently receives EconomySettings only. Match PetSettings::load's
// default until the caller supplies the configured collection window at startup.
static CAP_HOURS: AtomicI64 = AtomicI64::new(24);

pub fn set_collect_cap_hours(hours: i64) {
    CAP_HOURS.store(hours.max(1), Ordering::Relaxed);
}

// The contract itself is the durable entitlement, including after payoff.
pub fn extra_slots(c: &Connection, guild: u64, user: u64) -> Result<i64> {
    c.query_row(
        "SELECT 5*count(*) FROM b46_loans WHERE g=? AND u=? AND product='storage'",
        [guild as i64, user as i64],
        |r| r.get(0),
    )
}

// Permanent items from studio::base and miniapp/v44.js. Timed roles,
// subscription, rewards, tokens and speculative assets are never eligible.
const STYLES: &[(i64, &str, i64)] = &[
    (1, "Лунный сад", 18000),
    (2, "Звёздная пыль", 24000),
    (3, "Солнечная корона", 45000),
    (4, "Ледяное сердце", 16000),
    (5, "Цветение", 22000),
    (6, "Затмение", 32000),
    (11, "Лавандовый перевал", 30000),
    (12, "Полярная ночь", 35000),
    (13, "Золотой час", 27000),
    (21, "Светлячки", 9000),
    (22, "Снегопад", 8500),
    (23, "Лепестки", 12000),
    (31, "Хранитель ключей", 12000),
    (32, "Лунный странник", 15000),
    (33, "Первая скрипка", 18000),
    (42, "Грандмастер", 110000),
    (119, "Филигрань", 5800),
    (120, "Лунный камень", 9200),
    (121, "Гранат", 15000),
    (219, "Академия ночью", 13500),
    (220, "Дальний маяк", 20000),
    (221, "Сумерки над городом", 32000),
    (310, "Звездопад", 8900),
];

enum Purchase {
    Storage,
    Feed(Pet),
    Style(i64),
}

pub(super) struct Product {
    pub key: String,
    pub title: String,
    pub n: i64,
    buy: Purchase,
}

fn closet(c: &Connection, g: i64, u: i64) -> Result<Value> {
    let data: Option<String> = c
        .query_row("SELECT data FROM closet44 WHERE g=? AND u=?", [g, u], |r| {
            r.get(0)
        })
        .optional()?;
    match data {
        Some(s) => serde_json::from_str(&s).map_err(|_| rusqlite::Error::InvalidQuery),
        None => {
            Ok(json!({"owned":[0,10,20,30],"style":[0,10,20,30],"until":{},"presets":[],"rev":0}))
        }
    }
}

pub(super) fn catalog(c: &Connection, w: Wallet, now: i64) -> Result<Vec<Product>> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let mut list = vec![];
    for pet in Database::pets_on(c, w.guild, w.user)? {
        let Some(sp) = pets::find_species(&pet.species) else {
            continue;
        };
        if !(1..pets::MAX_PET_LEVEL).contains(&pet.level)
            || crate::pets46::locked(c, w.guild, w.user, pet.id)?
        {
            continue;
        }
        let n = crate::summon46::benefits(c, w.guild, w.user)?.feed(pets::feed_cost(sp, pet.level));
        if n > 0 {
            list.push(Product {
                key: format!("pet:{}", pet.id),
                title: format!("{} #{} · уровень {}", sp.name, pet.id, pet.level + 1),
                n,
                buy: Purchase::Feed(pet),
            });
        }
    }
    let data = closet(c, g, u)?;
    let owned = data["owned"]
        .as_array()
        .ok_or(rusqlite::Error::InvalidQuery)?;
    let prices: Option<String> = c
        .query_row(
            "SELECT data FROM weekly44 WHERE g=? AND week<=? ORDER BY week DESC LIMIT 1",
            [g, credit::monday(now)],
            |r| r.get(0),
        )
        .optional()?;
    let prices = prices
        .map(|s| serde_json::from_str::<Value>(&s))
        .transpose()
        .map_err(|_| rusqlite::Error::InvalidQuery)?
        .unwrap_or_default();
    for &(id, title, base) in STYLES {
        if owned.contains(&json!(id)) {
            continue;
        }
        let reward = match id {
            3 => 10,
            21 => 2,
            22 => 6,
            _ => -1,
        };
        if reward>=0 && c.query_row("SELECT EXISTS(SELECT 1 FROM honors WHERE g=? AND u=? AND i=? AND claimed IS NOT NULL)",
            [g,u,reward],|r|r.get::<_,bool>(0))? {continue;}
        let n = prices["prices"][id.to_string()].as_i64().unwrap_or(base);
        if n > 0 {
            list.push(Product {
                key: format!("style:{id}"),
                title: title.into(),
                n,
                buy: Purchase::Style(id),
            });
        }
    }
    // Custom fixed-capacity servers cannot use a storage entitlement.
    if crate::pets46::storage_expandable() {
        list.push(Product {
            key: "storage".into(),
            title: "Склад · +5 мест".into(),
            n: 50_000,
            buy: Purchase::Storage,
        });
    }
    Ok(list)
}

impl Product {
    pub fn view(&self) -> Value {
        json!({"product":self.key,"title":self.title,"n":self.n})
    }

    // Only called on a fresh catalog entry inside the issuing transaction.
    pub fn deliver(&self, tx: &Transaction, w: Wallet, now: i64) -> Result<()> {
        let (g, u) = (w.guild as i64, w.user as i64);
        match &self.buy {
            Purchase::Storage => (),
            Purchase::Feed(pet) => {
                let sp = pets::find_species(&pet.species).ok_or(rusqlite::Error::InvalidQuery)?;
                let cap = CAP_HOURS.load(Ordering::Relaxed);
                let cap = crate::summon46::pet_terms(tx, w.guild, w.user, cap)?.1;
                let clock = pets::income_clock(pet, now as f64);
                let saved = pets::owned_pending(pet, sp, now as f64, cap);
                let level = pet.level + 1;
                // Preserve pending coins at the old rate, including inactive pets.
                let mut last = clock - saved as f64 / pets::income(sp, level) as f64 * 3600.0;
                if pets::pending(sp, level, last, clock, cap) < saved {
                    last = last.next_down();
                }
                let spent = pet
                    .spent
                    .checked_add(self.n)
                    .ok_or(rusqlite::Error::InvalidQuery)?;
                if tx.execute(
                    "UPDATE pets SET level=?,spent=?,last_collect=?
                    WHERE guild_id=? AND user_id=? AND id=? AND level=?",
                    params![level, spent, last, g, u, pet.id, pet.level],
                )? != 1
                {
                    return Err(rusqlite::Error::InvalidQuery);
                }
            }
            Purchase::Style(id) => {
                let mut d = closet(tx, g, u)?;
                d["owned"]
                    .as_array_mut()
                    .ok_or(rusqlite::Error::InvalidQuery)?
                    .push(json!(id));
                d["rev"] = json!(d["rev"].as_i64().unwrap_or(0) + 1);
                tx.execute(
                    "INSERT INTO closet44(g,u,data) VALUES(?,?,?)
                    ON CONFLICT(g,u) DO UPDATE SET data=excluded.data",
                    params![g, u, d.to_string()],
                )?;
                // This is a shop purchase. The loan itself is never taxable.
                tx.execute(
                    "INSERT INTO receipts44(g,u,item,price,tax,stamp,end) VALUES(?,?,?,?,?,?,0)",
                    [g, u, *id, self.n, (self.n + 10) / 21, now],
                )?;
                if matches!(*id, 31..=33 | 42) {
                    tx.execute(
                        "INSERT INTO roles44(g,u,i,expiry) VALUES(?,?,?,0)
                        ON CONFLICT(g,u,i) DO UPDATE SET expiry=0",
                        [g, u, *id],
                    )?;
                }
            }
        }
        Ok(())
    }
}
