//! Fixed decisions use closed Moscow weeks only. Existing contracts keep their
//! own rate even after the next policy decision.
use super::{schedule::WEEK, *};

fn decision(history: &[Value], prior: i64) -> (i64, &'static str) {
    if history.len() < 3
        || history.iter().any(|w| {
            w["basket"].as_i64().unwrap_or(0) <= 0
                || ["mint", "spent", "demand", "end"]
                    .iter()
                    .any(|k| !w[*k].is_i64())
        })
    {
        return (
            prior,
            "Пока недостаточно сделок для сравнения двух полных недель.",
        );
    }
    let all = |f: fn(i128, i128, &Value, &Value) -> bool| {
        history.windows(2).all(|p| {
            let (a, b) = (&p[0], &p[1]);
            b["end"].as_i64().unwrap() - a["end"].as_i64().unwrap() == WEEK
                && f(
                    a["basket"].as_i64().unwrap() as i128,
                    b["basket"].as_i64().unwrap() as i128,
                    a,
                    b,
                )
        })
    };
    if all(|a, b, _, w| b * 100 > a * 103 && w["mint"].as_i64() > w["spent"].as_i64()) {
        if prior >= 200 {
            return (200, "Ставка уже на верхней границе.");
        }
        return (
            (prior + 25).min(200),
            "Две недели подряд корзина дорожала более чем на 3%, а выпуск монет превышал вывод.",
        );
    }
    if all(|a, b, last, w| b * 100 < a * 98 && w["demand"].as_i64() < last["demand"].as_i64()) {
        if prior <= 50 {
            return (50, "Ставка уже на нижней границе.");
        }
        return (
            (prior - 25).max(50),
            "Две недели подряд корзина дешевела более чем на 2%, а покупок становилось меньше.",
        );
    }
    (
        prior,
        "За две недели не выполнились условия для изменения ставки.",
    )
}
pub(super) fn review(tx: &Transaction, g: i64, now: i64) -> Result<(i64, Value)> {
    let end = credit::monday(now);
    let mut last: Option<(i64, i64)> = tx
        .query_row(
            "SELECT ends,rate FROM b46_weeks WHERE g=? AND ends<=? ORDER BY ends DESC LIMIT 1",
            [g, end],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()?;
    if last.is_none_or(|(t, _)| t < end) {
        let mut history = crate::studio::weekly(tx, g, now)?;
        history.reverse();
        for (i, w) in history.iter().enumerate() {
            let stamp = w["end"].as_i64().ok_or(rusqlite::Error::InvalidQuery)?;
            if last.map_or(stamp != end, |(t, _)| t >= stamp) {
                continue;
            }
            let prior = last.map_or(100, |(_, n)| n);
            let (rate, why) = if last.is_none() {
                (100, "Стартовая ставка Центрального банка.")
            } else {
                decision(&history[i.saturating_sub(2)..=i], prior)
            };
            tx.execute(
                "INSERT INTO b46_weeks(g,ends,rate,adjustment,data) VALUES(?,?,?,?,?)",
                params![g, stamp, rate, rate - prior, json!({"why":why}).to_string()],
            )?;
            last = Some((stamp, rate));
        }
    }
    let mut q=tx.prepare("SELECT ends,rate,adjustment,data FROM b46_weeks WHERE g=? AND ends<=? ORDER BY ends DESC LIMIT 12")?;
    let rows=q.query_map([g,end],|r|{
        let data=serde_json::from_str::<Value>(&r.get::<_,String>(3)?).unwrap_or_default();
        Ok(json!({"at":r.get::<_,i64>(0)?,"rate":r.get::<_,i64>(1)?,"change":r.get::<_,i64>(2)?,"why":data["why"]}))
    })?.collect::<Result<Vec<_>>>()?;
    let rate = last.ok_or(rusqlite::Error::InvalidQuery)?.1;
    Ok((rate, json!({"next":end+WEEK,"history":rows})))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn both_weeks_and_strict_thresholds() {
        let mut h = vec![
            json!({"end":0,"basket":100,"demand":3,"mint":0,"spent":1}),
            json!({"end":WEEK,"basket":104,"demand":2,"mint":4,"spent":1}),
            json!({"end":2*WEEK,"basket":108,"demand":1,"mint":2,"spent":1}),
        ];
        assert_eq!(decision(&h, 100).0, 125);
        assert_eq!(decision(&h, 200).0, 200);
        h[1]["basket"] = json!(103);
        assert_eq!(decision(&h, 100).0, 100);
        h[1]["basket"] = json!(97);
        h[2]["basket"] = json!(94);
        assert_eq!(decision(&h, 100).0, 75);
        assert_eq!(decision(&h, 50).0, 50);
        h[2]["demand"] = json!(2);
        assert_eq!(decision(&h, 100).0, 100);
        h[2]["basket"] = json!(0);
        assert_eq!(decision(&h, 125).0, 125);
    }
}
