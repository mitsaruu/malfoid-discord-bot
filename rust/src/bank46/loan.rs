//! A loan pays the chosen product directly. Only repayments touch the wallet.
use super::{
    schedule::{self, Due, UNIT, WEEK},
    *,
};

struct Loan {
    id: i64,
    title: String,
    rest: i64,
    rate: i64,
    last: i64,
    carry: i64,
    late: bool,
    changed: bool,
    auto: bool,
    rows: Vec<Due>,
}
fn current(tx: &Transaction, w: Wallet) -> Result<Option<Loan>> {
    let Some(mut loan)=tx.query_row("SELECT id,title,rest,rate,last,carry,late,changed,auto FROM b46_loans WHERE g=? AND u=? AND closed IS NULL",
        [w.guild as i64,w.user as i64],|r|Ok(Loan{id:r.get(0)?,title:r.get(1)?,rest:r.get(2)?,rate:r.get(3)?,last:r.get(4)?,carry:r.get(5)?,late:r.get(6)?,changed:r.get(7)?,auto:r.get(8)?,rows:vec![]})).optional()? else{return Ok(None)};
    loan.rows = tx
        .prepare("SELECT due,principal,penalty FROM b46_due WHERE loan=? ORDER BY due")?
        .query_map([loan.id], |r| {
            Ok(Due {
                due: r.get(0)?,
                principal: r.get(1)?,
                penalty: r.get(2)?,
                ..Due::default()
            })
        })?
        .collect::<Result<Vec<_>>>()?;
    if loan.rows.is_empty() || loan.rows.iter().map(|r| r.principal).sum::<i64>() != loan.rest {
        return Err(rusqlite::Error::InvalidQuery);
    }
    Ok(Some(loan))
}
fn write(tx: &Transaction, loan: i64, rows: &[Due]) -> Result<()> {
    tx.execute("DELETE FROM b46_due WHERE loan=?", [loan])?;
    for r in rows {
        tx.execute(
            "INSERT INTO b46_due(loan,due,principal,interest,penalty,carry) VALUES(?,?,?,?,?,?)",
            [loan, r.due, r.principal, r.interest, r.penalty, r.carry],
        )?;
    }
    Ok(())
}
fn penalty(delay: i64) -> i64 {
    if delay >= 30 * DAY {
        80
    } else if delay >= 7 * DAY {
        40
    } else if delay > DAY {
        15
    } else {
        0
    }
}
impl Loan {
    fn interest(&self, now: i64) -> i64 {
        self.carry + self.rest * self.rate * ((now - self.last).max(0) / DAY) * DAY
    }
    fn total(&self, now: i64) -> i64 {
        self.rest + schedule::rounded(self.interest(now))
    }
    fn projection(&self, now: i64) -> Vec<Due> {
        let mut plan = self.rows.clone();
        let boundary = self.last + (now - self.last).max(0) / DAY * DAY;
        let mut carry = self.interest(now);
        let mut rest = self.rest;
        for due in &mut plan {
            if due.due > boundary {
                break;
            }
            due.interest = schedule::rounded(carry);
            carry -= due.interest * UNIT;
            rest -= due.principal;
        }
        schedule::project(&mut plan, rest, self.rate, boundary, carry);
        plan
    }
    fn view(&self, now: i64) -> Value {
        let plan = self.projection(now);
        json!({"title":self.title,"id":self.id,"rate":self.rate,"rest":self.rest,"auto":self.auto,
          "payoff":self.total(now),"late":now>plan[0].due,"can_extend":!self.changed&&now>=plan[0].due+14*DAY,
          "plan":plan.iter().map(Due::view).collect::<Vec<_>>()})
    }
    fn inspect(&mut self, tx: &Transaction, w: Wallet, now: i64) -> Result<()> {
        for r in &mut self.rows {
            if now >= r.due - DAY {
                let kind = i64::from(now >= r.due);
                if tx.execute(
                    "INSERT OR IGNORE INTO b46_reminded VALUES(?,?,?)",
                    [self.id, r.due, kind],
                )? == 1
                {
                    let when = if kind == 1 {
                        "Наступил срок платежа"
                    } else {
                        "Платёж в течение суток"
                    };
                    let text = format!("{when} · {}. Проверь график в банке.", self.title);
                    tx.execute(
                        "INSERT INTO v46_notifications(g,u,text,at) VALUES(?,?,?,?)",
                        params![w.guild as i64, w.user as i64, text, now],
                    )?;
                }
            }
            if now <= r.due {
                continue;
            }
            self.late = true;
            tx.execute(
                "INSERT OR IGNORE INTO b46_delinquency(loan,due) VALUES(?,?)",
                [self.id, r.due],
            )?;
            let n = penalty(now - r.due);
            if n > r.penalty {
                credit::change(tx, w, now, r.penalty - n, "Просрочка платежа", false)?;
                tx.execute(
                    "UPDATE b46_due SET penalty=? WHERE loan=? AND due=?",
                    [n, self.id, r.due],
                )?;
                r.penalty = n;
            }
        }
        if self.late {
            tx.execute(
                "UPDATE b46_loans SET late=1 WHERE id=? AND late=0",
                [self.id],
            )?;
        }
        Ok(())
    }
    fn pay(&mut self, tx: &Transaction, w: Wallet, now: i64, n: i64, lower: bool) -> Result<bool> {
        if n <= 0 || n > self.total(now) || !coins(tx, w, -n, "Погашение кредита")?
        {
            return Ok(false);
        }
        let raw = self.interest(now);
        let interest = n.min(schedule::rounded(raw));
        let base = n - interest;
        self.carry = raw - interest * UNIT;
        self.last += (now - self.last).max(0) / DAY * DAY;
        self.rest -= base;
        let due = self.rows[0].due;
        let mut remain = base;
        let mut score = 0;
        for r in &mut self.rows {
            // A complete upcoming installment can be met early. Smaller
            // prepayments shorten the tail unless a lower installment was selected.
            let early = !lower && r.due == due && now > due - WEEK && remain >= r.principal;
            if remain == 0 || (r.due > now && !early) {
                break;
            }
            let part = remain.min(r.principal);
            r.principal -= part;
            remain -= part;
            if r.principal == 0 {
                tx.execute(
                    "UPDATE b46_delinquency SET ended=? WHERE loan=? AND due=? AND ended IS NULL",
                    [now, self.id, r.due],
                )?;
                if now <= r.due && now > r.due - WEEK {
                    score += credit::change(tx, w, now, 5, "Платёж в срок", false)?;
                }
            }
        }
        self.rows.retain(|r| r.principal > 0);
        if lower && remain > 0 && self.rest > 0 {
            let parts = schedule::split(self.rest, self.rows.len() as i64);
            self.rows.truncate(parts.len());
            for (p, r) in parts.into_iter().zip(&mut self.rows) {
                r.principal = p;
            }
        } else {
            // Extra payments reduce the last installments before moving any future date.
            for r in self.rows.iter_mut().rev() {
                let part = remain.min(r.principal);
                r.principal -= part;
                remain -= part;
            }
            self.rows.retain(|r| r.principal > 0);
        }
        if self.rows.iter().map(|r| r.principal).sum::<i64>() != self.rest {
            return Err(rusqlite::Error::InvalidQuery);
        }
        if self.rest == 0 && !self.late {
            score += credit::change(tx, w, now, 10, "Кредит закрыт без просрочек", false)?;
        }
        let status = if self.rest == 0 {
            "Погашено"
        } else if now > due {
            "После срока"
        } else if now < due {
            "Досрочно"
        } else {
            "В срок"
        };
        tx.execute(
            "UPDATE b46_loans SET rest=?,last=?,carry=?,closed=? WHERE id=?",
            params![
                self.rest,
                self.last,
                self.carry,
                (self.rest == 0).then_some(now),
                self.id
            ],
        )?;
        tx.execute("INSERT INTO b46_payments(loan,due,at,principal,interest,rest,status,score) VALUES(?,?,?,?,?,?,?,?)",
            params![self.id,due,now,base,interest,self.rest,status,score])?;
        write(tx, self.id, &self.rows)?;
        Ok(true)
    }
}

pub(super) fn service(tx: &Transaction, w: Wallet, now: i64) -> Result<()> {
    if let Some(mut loan) = current(tx, w)? {
        let due = loan.rows[0].due;
        // The periodic timer may run just past the deadline. Account for that jitter
        // only for automatic payments, never backdate a missed payment after downtime.
        let when = if loan.auto && (due..due + 60).contains(&now) {
            due
        } else {
            now
        };
        loan.inspect(tx, w, when)?;
        if loan.auto && now >= due {
            let mut scheduled = 0;
            for r in loan.projection(when).iter().filter(|r| r.due <= when) {
                if tx.execute(
                    "INSERT OR IGNORE INTO b46_debits(loan,due,at) VALUES (?,?,?)",
                    [loan.id, r.due, now],
                )? > 0
                {
                    scheduled += r.amount();
                }
            }
            if scheduled > 0 {
                let n = scheduled.min(w.open(tx)?.0.max(0));
                if n > 0 && !loan.pay(tx, w, when, n, false)? {
                    return Err(rusqlite::Error::InvalidQuery);
                }
                let text = if n < scheduled {
                    format!("Автоплатёж · {n} из {scheduled} монет. Внеси остаток в банке.")
                } else {
                    format!("Автоплатёж по кредиту · {n} монет.")
                };
                tx.execute(
                    "INSERT INTO v46_notifications(g,u,text,at) VALUES(?,?,?,?)",
                    params![w.guild as i64, w.user as i64, text, now],
                )?;
            }
        }
    }
    credit::weeks(tx, w, now)
}

pub(super) fn action(
    tx: &Transaction,
    w: Wallet,
    now: i64,
    key: i64,
    action: &str,
    b: &Value,
) -> Result<Value> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let active = current(tx, w)?;
    if matches!(action, "quote" | "borrow") {
        let terms = credit::terms(tx, w, now, key, active.is_some())?;
        if let Some(s) = terms.reasons.first() {
            return Ok(error(s));
        }
        let days = b["days"].as_i64().unwrap_or(0);
        let Some(i) = credit::TERMS.iter().position(|&x| x == days) else {
            return Ok(error("Выбери срок кредита."));
        };
        let Some(item) = products::catalog(tx, w, now)?
            .into_iter()
            .find(|p| b["product"] == p.key)
        else {
            return Ok(error("Покупка больше недоступна. Обнови список."));
        };
        let plan = schedule::schedule(item.n, terms.rate, now, days / 7);
        if item.n > terms.limits[i]
            || plan
                .iter()
                .any(|r| r.amount() > terms.view["max_payment"].as_i64().unwrap_or(0))
        {
            return Ok(error("Превышен лимит на этот срок. Обнови расчёт."));
        }
        if action == "quote" {
            let token = b["request_id"]
                .as_str()
                .ok_or(rusqlite::Error::InvalidQuery)?;
            tx.execute("INSERT OR REPLACE INTO b46_quotes(g,u,token,product,title,n,days,rate,at) VALUES(?,?,?,?,?,?,?,?,?)",
                params![g,u,token,item.key,item.title,item.n,days,terms.rate,now])?;
            return Ok(
                json!({"token":token,"product":item.key,"title":item.title,"days":days,"n":item.n,"rate":terms.rate,
                "until":now+300,"total":plan.iter().map(Due::amount).sum::<i64>(),"plan":plan.iter().map(Due::view).collect::<Vec<_>>()}),
            );
        }
        let token = b["token"].as_str().unwrap_or("");
        if tx.execute("DELETE FROM b46_quotes WHERE g=? AND u=? AND token=? AND product=? AND title=? AND n=? AND days=? AND rate=? AND at BETWEEN ? AND ?",
            params![g,u,token,item.key,item.title,item.n,days,terms.rate,now-300,now])?!=1 {
            return Ok(error("Расчёт устарел или условия изменились. Запроси новый график."));
        }
        item.deliver(tx, w, now)?;
        tx.execute("INSERT INTO b46_loans(g,u,product,title,n,rest,rate,base,start,last) VALUES(?,?,?,?,?,?,?,?,?,?)",
            params![g,u,item.key,item.title,item.n,item.n,terms.rate,key,now,now])?;
        write(tx, tx.last_insert_rowid(), &plan)?;
    } else {
        let Some(mut loan) = active.filter(|l| b["id"] == l.id) else {
            return Ok(error("Кредит уже закрыт или изменился."));
        };
        match action {
            "auto" => {
                let Some(auto) = b["enabled"].as_bool() else {
                    return Ok(error("Проверь настройку автоплатежа."));
                };
                tx.execute(
                    "UPDATE b46_loans SET auto=? WHERE id=?",
                    [auto as i64, loan.id],
                )?;
            }
            "pay" => {
                let n = b["amount"].as_i64().unwrap_or(0);
                if b["remaining"] != loan.total(now) || b["base"] != loan.rest {
                    return Ok(error("Сумма долга изменилась. Обнови график."));
                }
                if !loan.pay(tx, w, now, n, b["lower"] == true)? {
                    return Ok(error("Проверь сумму и доступные монеты."));
                }
            }
            "extend" => {
                let delay = now - loan.rows[0].due;
                let days = b["days"].as_i64().unwrap_or_default();
                if loan.changed
                    || delay < 14 * DAY
                    || !matches!(days, 7 | 14 | 28)
                    || delay < 30 * DAY && days != 28
                {
                    return Ok(error("Перенос платежей недоступен."));
                }
                loan.carry = loan.interest(now);
                // Keep the original day boundary, preserving unfinished days and
                // accrued interest separately. Never charge interest on interest.
                loan.last += (now - loan.last).max(0) / DAY * DAY;
                let mut next = schedule::dates(loan.last, &schedule::split(loan.rest, days / 7));
                schedule::project(&mut next, loan.rest, loan.rate, loan.last, loan.carry);
                tx.execute(
                    "UPDATE b46_loans SET changed=1,last=?,carry=? WHERE id=?",
                    [loan.last, loan.carry, loan.id],
                )?;
                tx.execute(
                    "UPDATE b46_delinquency SET ended=? WHERE loan=? AND ended IS NULL",
                    [now, loan.id],
                )?;
                write(tx, loan.id, &next)?;
            }
            _ => return Ok(error("Операция недоступна.")),
        }
    }
    Ok(Value::Null)
}

pub(super) fn view(tx: &Transaction, w: Wallet, now: i64, key: i64) -> Result<Value> {
    let active = current(tx, w)?;
    let mut terms = credit::terms(tx, w, now, key, active.is_some())?.view;
    if let Some(loan) = active {
        terms["loan"] = loan.view(now);
        terms["loan"]["custom"] = json!(now >= loan.rows[0].due + 30 * DAY);
    } else if terms["limits"]["28"].as_i64().unwrap_or(0) > 0 {
        terms["products"] = json!(products::catalog(tx, w, now)?
            .iter()
            .map(products::Product::view)
            .collect::<Vec<_>>());
    }
    let ids = [w.guild as i64, w.user as i64];
    terms["payments"]=json!(tx.prepare("SELECT l.title,p.due,p.at,p.principal,p.interest,p.rest,p.status,p.score FROM b46_payments p
        JOIN b46_loans l ON p.loan=l.id WHERE l.g=? AND l.u=? ORDER BY p.id DESC LIMIT 50")?
        .query_map(ids,|r|Ok(json!({"title":r.get::<_,String>(0)?,"due":r.get::<_,i64>(1)?,"at":r.get::<_,i64>(2)?,"base":r.get::<_,i64>(3)?,
          "int":r.get::<_,i64>(4)?,"rest":r.get::<_,i64>(5)?,"status":r.get::<_,String>(6)?,"score":r.get::<_,i64>(7)?})))?
        .collect::<Result<Vec<_>>>()?);
    terms["events"]=json!(tx.prepare("SELECT at,reason,n,total FROM b46_score WHERE g=? AND u=? ORDER BY id DESC LIMIT 50")?
        .query_map(ids,|r|Ok(json!({"at":r.get::<_,i64>(0)?,"reason":r.get::<_,String>(1)?,"n":r.get::<_,i64>(2)?,"total":r.get::<_,i64>(3)?})))?
        .collect::<Result<Vec<_>>>()?);
    Ok(terms)
}

// Select only contracts needing action, and isolate unrelated accounts.
pub fn tick(db: &crate::db::Database, now: i64) -> Result<()> {
    db.transaction(|tx|super::session::sweep(tx,now))?;
    let ids=db.transaction(|tx|{
        let mut q=tx.prepare("SELECT DISTINCT l.g,l.u,coalesce(e.name,'') FROM b46_loans l JOIN b46_due d ON l.id=d.loan
            JOIN economy e ON e.guild_id=l.g AND e.user_id=l.u
            WHERE l.closed IS NULL AND d.due<=?1+86400 AND (
             NOT EXISTS(SELECT 1 FROM b46_reminded r WHERE r.loan=l.id AND r.due=d.due AND r.kind=CAST((d.due<=?1) AS TEXT))
             OR (l.auto=1 AND d.due<=?1 AND NOT EXISTS(SELECT 1 FROM b46_debits b WHERE b.loan=l.id AND b.due=d.due))
             OR (d.due<?1 AND l.late=0) OR (d.due<?1-86400 AND d.penalty<15)
             OR (d.due<=?1-604800 AND d.penalty<40) OR (d.due<=?1-2592000 AND d.penalty<80))
            UNION SELECT s.g,s.u,coalesce(e.name,'') FROM b46_savings s JOIN economy e ON e.guild_id=s.g AND e.user_id=s.u
            WHERE s.closed IS NULL AND s.due<=?1")?;
        let ids=q.query_map([now],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,String>(2)?)))?.collect::<Result<Vec<_>>>()?;
        Ok(ids)
    })?;
    let mut failed = None;
    for (g, u, name) in ids {
        if let Err(e) = db.transaction(|tx| {
            let w = Wallet {
                guild: g as u64,
                user: u as u64,
                name: &name,
                start: 0,
            };
            savings(tx, w, now, policy::review(tx, g, now)?.0)?;
            service(tx, w, now)
        }) {
            failed = Some(e);
        }
    }
    failed.map_or(Ok(()), Err)
}
