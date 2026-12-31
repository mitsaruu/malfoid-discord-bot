use crate::{
    db::Wallet,
    v46::{add_xp, change_sparks, error, grant, premium},
};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};
mod credit;
mod loan;
mod policy;
mod products;
mod report;
mod schedule;
mod schema;
pub(crate) mod session;
pub use loan::tick;
pub use products::{extra_slots, set_collect_cap_hours};
pub use schema::prepare;
const DAY: i64 = 86400;
// coins40_log runs synchronously on the wallet update. Label that exact posting
// inside the same transaction, including automatic repayments in loan::tick.
fn coins(tx: &Transaction, w: Wallet, n: i64, reason: &str) -> Result<bool> {
    if !crate::v46::coins(tx, w, n, reason)? {
        return Ok(false);
    }
    if n != 0 {
        label_posting(tx, w.guild as i64, w.user as i64, reason)?;
    }
    Ok(true)
}

fn label_posting(tx: &Transaction, g: i64, u: i64, reason: &str) -> Result<()> {
    tx.execute(
        "INSERT INTO b46_wallet_labels(id,category,reason)
         SELECT id,'bank',?3 FROM coins40 WHERE g=?1 AND u=?2 ORDER BY id DESC LIMIT 1",
        params![g, u, reason],
    )?;
    Ok(())
}

pub(crate) fn reading_room(c: &Connection, g: i64) -> Result<bool> {
    c.query_row(
        "SELECT EXISTS(SELECT 1 FROM b46_library WHERE g=? AND opened IS NOT NULL)",
        [g],
        |r| r.get(0),
    )
}
fn table(c: &Connection, name: &str) -> Result<bool> {
    c.query_row(
        "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name=?)",
        [name],
        |r| r.get(0),
    )
}
fn savings(tx: &Transaction, w: Wallet, now: i64, rate: i64) -> Result<()> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let mut q = tx.prepare(
        "SELECT id,n,interest,days,renew AND NOT bond,bond FROM b46_savings WHERE g=? AND u=? AND closed IS NULL AND due<=? ORDER BY due,id",
    )?;
    let due = q
        .query_map([g, u, now], |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, i64>(1)?,
                r.get::<_, i64>(2)?,
                r.get::<_, i64>(3)?,
                r.get::<_, bool>(4)?,
                r.get::<_, bool>(5)?,
            ))
        })?
        .collect::<Result<Vec<_>>>()?;
    for (id, n, interest, days, renew, bond) in due {
        tx.execute(
            "UPDATE b46_savings SET closed=?,paid=interest WHERE id=? AND closed IS NULL",
            [now, id],
        )?;
        coins(tx, w, n, if bond { "Погашение облигаций" } else { "Возврат вклада" })?;
        let reason = if bond {
            "Купон облигации"
        } else {
            "Проценты банка"
        };
        coins(tx, w, interest, reason)?;
        tx.execute(
            "INSERT INTO b46_post VALUES(?1,?2,?3,?4,?5,?5,0,0,NULL)",
            params![g, u, now, reason, interest],
        )?;
        if renew {
            let next = yield_amount(n, days, false, rate);
            if next <= credit::funds(tx, g)?.for_interest && coins(tx, w, -n, "Продление вклада")?
            {
                tx.execute("INSERT INTO b46_savings(g,u,bond,n,days,rate,interest,start,due,renew) VALUES(?,?,0,?,?,?,?,?,?,1)",[g,u,n,days,rate,next,now,now+days*DAY])?;
            }
        }
    }
    Ok(())
}
fn yield_amount(n: i64, days: i64, bond: bool, rate: i64) -> i64 {
    let factor = if bond {
        80
    } else {
        match days {
            7 => 10,
            14 => 25,
            _ => 60,
        }
    };
    n * factor * rate / 1000000
}
pub fn apply(tx: &Transaction, w: Wallet, action: &str, b: &Value, now: i64) -> Result<Value> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let (rate, policy) = policy::review(tx, g, now)?;
    savings(tx, w, now, rate)?;
    loan::service(tx, w, now)?;
    let mut quoted = Value::Null;

    let n = b["amount"].as_i64().unwrap_or(0);
    let id = b["id"].as_i64().unwrap_or(-1);
    let cap = if premium(tx, w.guild, w.user)? { 10 } else { 3 };
    if action == "state" && b["operations"] == true {
        return report::operations(tx, g, u, cap == 10);
    }
    // Only funded treasuries can promise interest. No synthetic deposits or project sponsors.
    let reserve = credit::funds(tx, g)?.for_interest;
    let (start, opened) = tx
        .query_row("SELECT start,opened FROM b46_library WHERE g=?", [g], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, Option<i64>>(1)?))
        })
        .optional()?
        .unwrap_or((now, None));
    if opened.is_none() && now >= start + 7 * DAY {
        let mut q =
            tx.prepare("SELECT u,n FROM b46_pledges WHERE g=? AND start=? AND refunded IS NULL")?;
        let refunds = q
            .query_map([g, start], |r| {
                Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?))
            })?
            .collect::<Result<Vec<_>>>()?;
        for (uid, amount) in refunds {
            crate::db::change_balance(tx, w.guild, uid as u64, amount)?;
            label_posting(tx, g, uid, "Возврат взноса в библиотеку")?;
        }
        tx.execute(
            "UPDATE b46_pledges SET refunded=? WHERE g=? AND start=? AND refunded IS NULL",
            [now, g, start],
        )?;
        tx.execute("DELETE FROM b46_library WHERE g=?", [g])?;
    }
    let start = if opened.is_none() && now >= start + 7 * DAY {
        now
    } else {
        start
    };
    let mut total = tx.query_row(
        "SELECT coalesce(sum(n),0) FROM b46_pledges WHERE g=? AND start=? AND refunded IS NULL",
        [g, start],
        |r| r.get::<_, i64>(0),
    )?;
    match action {
        "deposit" | "bond" => {
            let bond = action == "bond";
            let days = b["days"].as_i64().unwrap_or(0);
            let ceiling = if bond { 500000 } else { 5000000 };
            if !(10000..=ceiling).contains(&n)
                || !matches!(days, 7 | 14 | 30)
                || bond && (days != 30 || n % 10000 != 0)
            {
                return Ok(error("Проверь сумму и срок."));
            }
            let (count,used)=tx.query_row("SELECT count(*),coalesce(sum(n),0) FROM b46_savings WHERE g=? AND u=? AND bond=? AND closed IS NULL",[g,u,bond as i64],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?)))?;
            if !bond && count >= 3 || used + n > ceiling {
                return Ok(error("Достигнут лимит вкладов."));
            }
            let interest = yield_amount(n, days, bond, rate);
            if bond
                && tx.query_row(
                    "SELECT EXISTS(SELECT 1 FROM b46_loans WHERE g=? AND u=? AND closed IS NULL)",
                    [g, u],
                    |r| r.get::<_, bool>(0),
                )?
            {
                return Ok(error("Сначала погаси кредит."));
            }
            if b["rate"] != rate {
                return Ok(error("Обнови ставку."));
            }
            if interest > reserve {
                return Ok(error(
                    "В казне пока не хватает резерва для выплаты процентов.",
                ));
            }
            if !coins(tx, w, -n, if bond { "Покупка облигаций" } else { "Открытие вклада" })? {
                return Ok(error("Не хватает монет."));
            }

            tx.execute("INSERT INTO b46_savings(g,u,bond,n,days,rate,interest,start,due) VALUES(?,?,?,?,?,?,?,?,?)",[g,u,bond as i64,n,days,rate,interest,now,now+days*DAY])?;
        }
        "renew" => {
            let Some(on) = b["enabled"].as_bool() else {
                return Ok(error("Укажи режим продления."));
            };
            if tx.execute("UPDATE b46_savings SET renew=? WHERE g=? AND u=? AND id=? AND bond=0 AND closed IS NULL",[on as i64,g,u,id])?!=1{return Ok(error("Вклад недоступен."))}
        }
        "card" => {
            if !report::skins(tx, g, u, cap == 10)?.contains(&id) {
                return Ok(error("Дизайн недоступен."));
            }
            tx.execute("INSERT OR REPLACE INTO b46_skins VALUES(?,?,?)", [g, u, id])?;
        }
        "allocate" => {
            let pct = b["pct"].as_i64().unwrap_or(-1);
            let color = b["color"].as_i64().unwrap_or(0);
            if !(0..=100).contains(&pct)||!(0..=if cap==10{5}else{0}).contains(&color)
            ||tx.execute("UPDATE b46_goals SET pct=?1,color=?2 WHERE g=?3 AND u=?4 AND id=?5 AND ?1+(SELECT coalesce(sum(pct),0) FROM b46_goals WHERE g=?3 AND u=?4 AND id<>?5)<=100",[pct,color,g,u,id])?!=1{return Ok(error("Проверь цель, цвет и сумму долей до 100%."))}
        }
        "close" => {
            let sum=tx.query_row("SELECT n FROM b46_savings WHERE g=? AND u=? AND id=? AND bond=0 AND closed IS NULL",[g,u,id],|r|r.get::<_,i64>(0)).optional()?;
            let Some(sum) = sum else {
                return Ok(error("Вклад не найден или уже закрыт."));
            };
            tx.execute("UPDATE b46_savings SET closed=? WHERE id=?", [now, id])?;
            coins(tx, w, sum, "Досрочное закрытие")?;
        }
        "goal" => {
            let name = b["name"].as_str().unwrap_or("").trim();
            let pct = b.get("pct").map_or(0, |v| v.as_i64().unwrap_or(-1));
            let (count, allocated): (i64, i64) = tx.query_row(
                "SELECT count(*),coalesce(sum(pct),0) FROM b46_goals WHERE g=? AND u=?",
                [g, u],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )?;
            if !(0..=100 - allocated).contains(&pct) {
                return Ok(error("Сумма долей автопополнения не может превышать 100%."));
            }
            if count >= cap
                || name.is_empty()
                || name.chars().count() > 40
                || !(1..=1000000000).contains(&n)
            {
                return Ok(error("Проверь название, сумму и количество целей."));
            }
            tx.execute(
                "INSERT INTO b46_goals(g,u,name,target,pct) VALUES(?,?,?,?,?)",
                params![g, u, name, n, pct],
            )?;
        }
        "withdraw_partial" => {
            if n <= 0 || tx.execute(
                "UPDATE b46_goals SET saved=saved-?1 WHERE g=?2 AND u=?3 AND id=?4 AND saved>=?1",
                [n, g, u, id],
            )? != 1 {
                return Ok(error("Проверь цель и доступную сумму снятия."));
            }
            coins(tx, w, n, "Снятие с цели")?;
        }
        "save" | "withdraw" => {
            let Some((saved, target)) = tx
                .query_row(
                    "SELECT saved,target FROM b46_goals WHERE g=? AND u=? AND id=?",
                    [g, u, id],
                    |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
                )
                .optional()?
            else {
                return Ok(error("Цель не найдена."));
            };
            if action == "withdraw" {
                coins(tx, w, saved, "Закрытие цели")?;
                tx.execute("DELETE FROM b46_goals WHERE id=?", [id])?;
            } else {
                if n <= 0 || n > target - saved || !coins(tx, w, -n, "Накопительная цель")?
                {
                    return Ok(error("Проверь сумму пополнения."));
                }
                tx.execute("UPDATE b46_goals SET saved=saved+? WHERE id=?", [n, id])?;
            }
        }
        "donate" => {
            if total >= 100000 || opened.is_some() || !coins(tx, w, -5000, "Библиотека")?
            {
                return Ok(error("Сбор закрыт или не хватает средств."));
            }
            tx.execute(
                "INSERT OR IGNORE INTO b46_library(g,start) VALUES(?,?)",
                [g, start],
            )?;
            tx.execute("INSERT INTO b46_pledges(g,u,start,n) VALUES(?,?,?,5000) ON CONFLICT(g,start,u) DO UPDATE SET n=n+5000",[g,u,start])?;
            total += 5000;
            if total >= 100000 {
                tx.execute("UPDATE b46_library SET opened=? WHERE g=?", [now, g])?;
            }
        }
        "patron" => {
            if total<100000||tx.execute("UPDATE b46_pledges SET claimed=? WHERE g=? AND u=? AND start=? AND claimed IS NULL AND refunded IS NULL",[now,g,u,start])?!=1{return Ok(error("Награда недоступна."))}
            grant(tx, w, "Меценат академии")?;
            coins(tx, w, 1000, "Меценат академии")?;
            add_xp(tx, w, crate::summon46::boosted_xp(tx,w.guild,w.user,500)?)?;
            change_sparks(tx, w, 15, "Меценат академии")?;
        }
        "quote" | "borrow" | "pay" | "auto" | "extend" => {
            quoted = loan::action(tx, w, now, rate, action, b)?;
            if quoted["error"].is_string() {
                return Ok(quoted);
            }
        }
        "state" => (),
        _ => return Ok(error("Операция недоступна.")),
    }
    let mut q = tx.prepare(
        "SELECT id,name,target,saved,pct,color FROM b46_goals WHERE g=? AND u=? ORDER BY id",
    )?;
    let goals=q.query_map([g,u],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"name":r.get::<_,String>(1)?,"target":r.get::<_,i64>(2)?,"saved":r.get::<_,i64>(3)?,"pct":r.get::<_,i64>(4)?,"color":r.get::<_,i64>(5)?})))?.collect::<Result<Vec<_>>>()?;
    let mut q=tx.prepare("SELECT id,n,bond,interest,due,renew,days,rate FROM b46_savings WHERE g=? AND u=? AND closed IS NULL ORDER BY due")?;
    let accounts=q.query_map([g,u],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"n":r.get::<_,i64>(1)?,"bond":r.get::<_,bool>(2)?,"interest":r.get::<_,i64>(3)?,"due":r.get::<_,i64>(4)?,"renew":r.get::<_,bool>(5)?,"days":r.get::<_,i64>(6)?,"rate":r.get::<_,i64>(7)?})))?.collect::<Result<Vec<_>>>()?;
    let (pledge, unclaimed): (i64, bool) = tx.query_row(
        "SELECT n,claimed IS NULL FROM b46_pledges WHERE g=? AND u=? AND start=? AND refunded IS NULL",
        [g, u, start],
        |r| Ok((r.get(0)?, r.get(1)?)),
    ).optional()?.unwrap_or((0, false));
    let room = reading_room(tx, g)?;
    Ok(
        json!({"extra":report::view(tx,g,u,now,cap==10)?,"accounts":accounts,"goals":goals,"cap":cap,"rate":rate,"policy":policy,"free":credit::funds(tx,g)?.free,"credit":loan::view(tx,w,now,rate)?,"quote":quoted,"reserve":credit::funds(tx,g)?.for_interest,"raised":total,"until":start+7*DAY,"can_claim":unclaimed&&room,"pledge":pledge,"reading_room":room,"server_now":now}),
    )
}

#[cfg(test)]
mod tests;
