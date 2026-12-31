//! Styles are permanent account rewards. The closet holds numeric ids, the grant ledger holds names.
use crate::{db::Wallet, v46};
use rusqlite::{Connection, Result, Transaction};
use serde_json::{json, Value};

const CATALOG: &[(i64, &str, &str)] = &[
    (100, "Рассвет", "#ffae79"),
    (101, "Орбита", "#91bafa"),
    (102, "Следы", "#ffba84"),
    (103, "Бриллиант", "#9ee8ff"),
    (104, "Свечи", "#7ee7b6"),
    (105, "Куранты", "#ffc769"),
    (106, "Двойное пламя", "#9ff477"),
    (107, "Бестиарий", "#f9d793"),
    (108, "Терновник", "#ccb3f6"),
    (109, "Старое серебро", "#d5e0eb"),
    (110, "Оникс", "#9e97b5"),
    (111, "Наследница", "#f5da99"),
    (112, "Полевые записи", "#8cdaa7"),
    (113, "Янтарь", "#ffb456"),
    // The summon grants a frame in the reference; retain the historical banner ID 207.
    (122, "Лунная галерея", "#abb8ff"),
    (200, "Планета", "#8bcdff"),
    (201, "Зверушник", "#ffac73"),
    (202, "Пентхаус", "#f8cf95"),
    (203, "Финансовый центр", "#b9e8fc"),
    (204, "Забытое время", "#ffc285"),
    (205, "Сверхчастота", "#a8fa73"),
    (206, "Заповедник", "#a0d4b8"),
    (207, "Лунная галерея", "#9ec4ff"),
    (208, "Читальный зал", "#e8af72"),
    (209, "Сумерки", "#d79fcc"),
    (210, "Мастерская", "#ebc583"),
    (211, "Закрытая библиотека", "#a5e3db"),
    (212, "Запретный архив", "#daa9fb"),
    (213, "Оранжерея", "#8cdaa7"),
    (300, "Спутники", "#9fcdf8"),
    (301, "Золотой дождь", "#ffc355"),
    (302, "Золотая пыль", "#ffe7a4"),
    (303, "Живые чернила", "#aa83df"),
    (304, "Лунная пыль", "#c4deff"),
    (305, "Серебряные змеи", "#cddfdc"),
    (400, "Безупречный", "#f6d375"),
    (401, "Поверенный Малфоид", "#a8dbb5"),
    (402, "Владычица академии", "#dcbbff"),
    (403, "Меценат академии", "#b8b2f6"),
    (114, "Аметистовая корона", "#cf9aff"),
    (214, "Лунный дворец", "#bbcfff"),
    (306, "Космическая пыль", "#dbbdff"),
    (404, "Легенда Malfoid", "#ffe4a8"),
    (115, "Звёздная диадема", "#ffe4a8"),
    (215, "Небесный свод", "#9281ef"),
    (307, "Звёздная вуаль", "#cca6ff"), // legacy annual grant key mapped below
    (310, "Звездопад", "#cca6ff"), // separate coin purchase, never annual grant
    (500, "Полуулыбка", "#94d7a4"),
    (116, "Спектр", "#bba0ff"),
    (117, "Венец", "#ffe589"),
    (118, "Малахит", "#60e1ad"),
    (119, "Филигрань", "#97ebd5"),
    (120, "Лунный камень", "#b0d7ff"),
    (121, "Гранат", "#fa6c7d"),
    (216, "Туманность", "#b3dcff"),
    (217, "Северный порт", "#95dbbf"),
    (218, "Тишина архива", "#d9a5ff"),
    (219, "Академия ночью", "#8cdacb"),
    (220, "Дальний маяк", "#efc278"),
    (221, "Сумерки над городом", "#faadca"),
    (308, "Кометы", "#c4deff"),
    (309, "Свет страниц", "#ffe7a4"),
    (405, "Архивариус", "#ffe4a8"),
    (501, "Лунный портрет", "#b3dcff"),
];
const SHOP: &[(i64, i64)] = &[(112, 20), (113, 45), (213, 75), (21, 120), (27, 240), (501, 75), (116, 150), (216, 225), (117, 300), (308, 375), (217, 450), (405, 750)];
pub fn slot(id: i64) -> Option<usize> {
    if (0..50).contains(&id) {
        return Some((id as usize / 10).min(3));
    }
    CATALOG
        .iter()
        .find(|r| r.0 == id)
        .map(|r| r.0 as usize / 100 - 1)
}
// Each successful manual purchase pays for 30 days, including early renewals.
pub fn loyalty(tx: &Transaction, w: Wallet) -> Result<i64> {
    let months: i64 = tx.query_row(
        "SELECT count(*) FROM receipts44 WHERE g=? AND u=? AND item=50 AND price>0",
        [w.guild as i64, w.user as i64], |r| r.get(0),
    )?;
    for (threshold, name) in [
        (1, "Премиум"), (3, "Аметистовая корона"), (6, "Лунный дворец"),
        (9, "Космическая пыль"), (12, "Легенда Malfoid"),
        (12, "Звёздная диадема"), (12, "Небесный свод"), (12, "Звездопад"),
    ] {
        if months >= threshold {
            v46::grant(tx, w, name)?;
        }
    }
    Ok(months)
}

pub fn load(c: &Connection, g: i64, u: i64, d: &mut Value) -> Result<Value> {
    let keys = c
        .prepare("SELECT key FROM v46_styles WHERE g=? AND u=?")?
        .query_map([g, u], |r| r.get::<_, String>(0))?
        .collect::<Result<std::collections::BTreeSet<_>>>()?;
    let ids = d["owned"]
        .as_array_mut()
        .ok_or(rusqlite::Error::InvalidQuery)?;
    let mut list = vec![];
    for &(id, name, hue) in CATALOG
        .iter()
        .chain([(12, "Полярная ночь", ""), (21, "Светлячки", "")].iter())
    {
        // Historical "Звездопад" ledger entries mean the annual reward, not the new purchasable effect.
        if id != 310 && keys.contains(if id == 307 { "Звездопад" } else { name }) {
            if !ids.contains(&json!(id)) {
                ids.push(json!(id))
            }
            if id >= 100 {
                list.push(json!([id, name, hue]));
            }
        }
    }
    let shops=SHOP.iter().map(|&(id,price)|{
        let title=match id{21=>"Светлячки",27=>"Хранитель бестиария",_=>CATALOG.iter().find(|r|r.0==id).unwrap().1};
        json!({"id":id,"price":price,"name":title,"owned":keys.contains(title)||ids.contains(&json!(id))})
    }).collect::<Vec<_>>();
    Ok(json!({"items":list,"catalog":CATALOG,"shop":shops}))
}
pub fn buy(tx: &Transaction, w: Wallet, id: i64, price: i64, d: &Value) -> Result<bool> {
    if !SHOP.contains(&(id, price)) || d["owned"].as_array().is_none_or(|a| a.contains(&json!(id)))
    {
        return Ok(false);
    }
    let names: Vec<&str> = match id {
        27 => vec![
            "Хранитель бестиария",
            "Полевые записи",
            "Янтарь",
            "Оранжерея",
            "Светлячки",
        ],
        405 => vec!["Архивариус", "Малахит", "Тишина архива", "Свет страниц"],
        21 => vec!["Светлячки"],
        _ => vec![CATALOG.iter().find(|r| r.0 == id).unwrap().1],
    };
    if tx.query_row(
        "SELECT EXISTS(SELECT 1 FROM v46_styles WHERE g=? AND u=? AND key=?)",
        rusqlite::params![w.guild as i64, w.user as i64, names[0]],
        |r| r.get::<_, bool>(0),
    )? {
        return Ok(false);
    }
    if !v46::change_sparks(tx, w, -price, names[0])? {
        return Ok(false);
    }
    for name in names {
        v46::grant(tx, w, name)?;
    }
    Ok(true)
}

pub fn visible(look: &Value) -> Value {
    json!(CATALOG
        .iter()
        .filter(|(id, _, _)| look.as_array().is_some_and(|a| a.contains(&json!(id))))
        .collect::<Vec<_>>())
}

// Studio/workshop46.js. Week starts on Monday in Moscow, monthly stock uses UTC.
const SUPPLIES: [(&str, i64, i64); 5] = [
    ("Купон 2 000", 2, 3),
    ("Купон 10 000", 8, 2),
    ("Эпический", 12, 2),
    ("Легендарный", 30, 1),
    ("Мифический", 90, 1),
];

pub(crate) fn prepare_supplies(c: &Connection) -> Result<()> {
    c.execute_batch("
        CREATE TABLE IF NOT EXISTS supplies46(
          id INTEGER PRIMARY KEY,g INTEGER NOT NULL,u INTEGER NOT NULL,item INTEGER NOT NULL,
          period INTEGER NOT NULL,price INTEGER NOT NULL,stamp INTEGER NOT NULL,
          pet INTEGER,voucher INTEGER,redeemed INTEGER);
        CREATE INDEX IF NOT EXISTS supply_limits46 ON supplies46(g,u,item,period);
        CREATE INDEX IF NOT EXISTS bound_pet46 ON v46_bound(pet);
        CREATE TRIGGER IF NOT EXISTS bound_transfer46 BEFORE UPDATE OF user_id,guild_id ON pets
          WHEN (NEW.user_id IS NOT OLD.user_id OR NEW.guild_id IS NOT OLD.guild_id)
          AND EXISTS(SELECT 1 FROM v46_bound WHERE pet=OLD.id)
          BEGIN SELECT RAISE(ABORT,'bound pet'); END;
        CREATE TRIGGER IF NOT EXISTS bound_sale46 BEFORE DELETE ON pets
          WHEN EXISTS(SELECT 1 FROM v46_bound WHERE pet=OLD.id)
          BEGIN SELECT RAISE(ABORT,'bound pet'); END;")
}

pub(crate) fn vouchers(c: &Connection, g: u64, u: u64) -> Result<Vec<i64>> {
    c.prepare("SELECT voucher FROM supplies46 WHERE g=? AND u=? AND voucher IS NOT NULL AND redeemed IS NULL ORDER BY id")?
        .query_map([g as i64, u as i64], |r| r.get(0))?.collect()
}

// Only after validating feed ownership, level, species and balance, in the same transaction.
pub(crate) fn redeem_voucher(tx: &Transaction, w: Wallet, value: i64) -> Result<bool> {
    Ok(matches!(value, 2000 | 10000) && tx.execute(
        "UPDATE supplies46 SET redeemed=unixepoch() WHERE id=(
           SELECT id FROM supplies46 WHERE g=? AND u=? AND voucher=? AND redeemed IS NULL ORDER BY id LIMIT 1)",
        [w.guild as i64, w.user as i64, value])? == 1)
}

struct Supply {
    name: &'static str,
    base: i64,
    price: i64,
    period: i64,
    left: i64,
}
fn supply(c: &Connection, w: Wallet, id: usize, now: i64) -> Result<Supply> {
    let (name, base, limit) = SUPPLIES[id];
    let week = ((now + 10800) / 86400 + 3) / 7;
    let period = if id == 4 {
        c.query_row("SELECT CAST(strftime('%Y%m',?,'unixepoch') AS INTEGER)", [now], |r| r.get(0))?
    } else {
        week
    };
    let price = if id as i64 == 1 + week % 4 { (base * 85 + 50) / 100 } else { base };
    let used: i64 = c.query_row(
        "SELECT count(*) FROM supplies46 WHERE g=? AND u=? AND item=? AND period=?",
        [w.guild as i64,w.user as i64,id as i64,period], |r| r.get(0))?;
    Ok(Supply { name, base, price, period, left: (limit-used).max(0) })
}

fn full(c: &Connection, w: Wallet) -> Result<bool> {
    Ok(crate::db::Database::pet_count_on(c, w.guild, w.user)?
        >= crate::pets46::configured_capacity(c, w.guild, w.user)?)
}

pub(crate) fn supplies(c: &Connection, w: Wallet, now: i64, album: &std::collections::BTreeSet<String>) -> Result<Vec<Value>> {
    let full = full(c, w)?;
    (0..SUPPLIES.len()).map(|id| {
        let v = supply(c,w,id,now)?;
        let pets: Vec<_> = crate::pets::SPECIES.iter()
            .filter(|sp| id >= 2 && sp.tier() == id && album.contains(sp.key))
            .map(|sp| json!({"key":sp.key,"name":sp.name})).collect();
        Ok(json!({"id":id,"name":v.name,"base":v.base,"price":v.price,"left":v.left,
            "monthly":id==4,"pets":pets,"full":id>=2 && full}))
    }).collect()
}

pub(crate) fn buy_supply(tx: &Transaction, w: Wallet, b: &Value, now: i64) -> Result<bool> {
    let Some(id) = b["id"].as_u64().filter(|&i| i < SUPPLIES.len() as u64) else { return Ok(false) };
    let v = supply(tx, w, id as usize, now)?;
    if v.left == 0 || b["price"].as_i64() != Some(v.price) {
        return Ok(false);
    }
    let (g,u) = (w.guild as i64, w.user as i64);
    let species = if id >= 2 {
        let Some(sp) = b["species"].as_str().and_then(crate::pets::find_species)
            .filter(|s| s.tier() == id as usize) else {return Ok(false)};
        if full(tx,w)? || !tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM pet_album WHERE guild_id=? AND user_id=? AND species=?)",
            rusqlite::params![g,u,sp.key], |r| r.get::<_,bool>(0))? { return Ok(false); }
        Some(sp)
    } else {
        if !b["species"].is_null() { return Ok(false); }
        None
    };
    let reason = species.map_or(v.name, |s| s.name);
    if !v46::change_sparks(tx, w, -v.price, reason)? { return Ok(false); }
    // From here on any failure must propagate as Err to roll back the debit.
    let mut pet = None;
    if let Some(sp) = species {
        tx.execute("INSERT INTO pets(guild_id,user_id,species,level,last_collect,spent,inactive_since)
            VALUES(?1,?2,?3,1,?4,0,?4)",rusqlite::params![g,u,sp.key,now])?;
        let copy = tx.last_insert_rowid();
        tx.execute("INSERT INTO v46_bound(g,u,pet) VALUES(?,?,?)",[g,u,copy])?;
        pet = Some(copy);
    }
    let voucher = [2000, 10000].get(id as usize).copied();
    tx.execute("INSERT INTO supplies46(g,u,item,period,price,stamp,pet,voucher) VALUES(?,?,?,?,?,?,?,?)",
        rusqlite::params![g,u,id as i64,v.period,v.price,now,pet,voucher])?;
    Ok(true)
}
