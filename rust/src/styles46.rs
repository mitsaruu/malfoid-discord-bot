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
    (307, "Звездопад", "#ffcf8a"),
    (500, "Полуулыбка", "#94d7a4"),
];
const SHOP: &[(i64, i64)] = &[(112, 20), (113, 45), (213, 75), (21, 120), (27, 240)];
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
        if keys.contains(name) {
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
    Ok(json!({"items":list,"shop":shops}))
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
