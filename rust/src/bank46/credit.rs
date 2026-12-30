use super::{
    schedule::{limit, WEEK},
    *,
};

const MSK: i64 = 10800;

pub(super) fn day(now: i64) -> i64 {
    (now + MSK).div_euclid(DAY)
}

pub(super) fn monday(now: i64) -> i64 {
    let d = day(now);
    (d - (d + 3).rem_euclid(7)) * DAY - MSK
}

pub(super) struct Funds {
    pub free: i64,
    pub lendable: i64,
    pub for_interest: i64,
}

pub(super) fn funds(c: &Connection, g: i64) -> Result<Funds> {
    // Paid interest replenishes cash. Principal repayments are already reflected in rest.
    // Keep at least half the uncommitted fund liquid across ALL open loans.
    let (fund, debt) = c.query_row(
        "SELECT (SELECT coalesce(sum(n),0)/20 FROM b46_fees WHERE g=?1)
          + (SELECT coalesce(sum(p.interest),0) FROM b46_loans l JOIN b46_payments p ON l.id=p.loan WHERE l.g=?1)
          - (SELECT coalesce(sum(n),0) FROM b46_expenses WHERE g=?1 AND fund='bank')
          - (SELECT coalesce(sum(CASE WHEN closed IS NULL THEN interest ELSE paid END),0) FROM b46_savings WHERE g=?1),
          (SELECT coalesce(sum(rest),0) FROM b46_loans WHERE g=?1 AND closed IS NULL)",
        [g], |r| Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?)))?;
    Ok(Funds {
        free: fund - debt,
        lendable: (fund / 2 - debt).max(0),
        for_interest: (fund - 2 * debt).max(0),
    })
}

fn rating(c: &Connection, w: Wallet) -> Result<i64> {
    Ok(c.query_row(
        "SELECT total FROM b46_score WHERE g=? AND u=? ORDER BY id DESC LIMIT 1",
        [w.guild as i64, w.user as i64],
        |r| r.get(0),
    )
    .optional()?
    .unwrap_or(600))
}

pub(super) fn band(score: i64) -> (i64, i64) {
    match score {
        ..=499 => (0, 0),
        500..=599 => (50_000, 300),
        600..=699 => (300_000, 200),
        700..=799 => (1_000_000, 150),
        _ => (3_000_000, 100),
    }
}

pub(super) fn change(
    tx: &Transaction,
    w: Wallet,
    now: i64,
    mut delta: i64,
    reason: &str,
    weekly: bool,
) -> Result<i64> {
    let (g, u) = (w.guild as i64, w.user as i64);
    if delta > 0 && !weekly {
        let used: i64 = tx.query_row(
            "SELECT coalesce(sum(n),0) FROM b46_score
            WHERE g=? AND u=? AND weekly=0 AND n>0 AND at>? AND at<=?",
            [g, u, now - 30 * DAY, now],
            |r| r.get(0),
        )?;
        delta = delta.min((30 - used).max(0));
    }
    let old = rating(tx, w)?;
    let total = (old + delta).clamp(300, 900);
    let actual = total - old;
    tx.execute(
        "INSERT INTO b46_score(g,u,at,reason,n,total,weekly) VALUES(?,?,?,?,?,?,?)",
        params![g, u, now, reason, actual, total, weekly],
    )?;
    Ok(actual)
}

pub(super) fn weeks(tx: &Transaction, w: Wallet, now: i64) -> Result<()> {
    // Catch up even when the player was offline. Delinquency intervals survive
    // both payoff and restructuring, including delays shorter than 24 hours.
    let (g, u) = (w.guild as i64, w.user as i64);
    let mut q = tx.prepare(
        "WITH weeks AS (
          SELECT DISTINCT ((at+270000)/604800+1)*604800-270000 AS finish
          FROM b46_receipts WHERE g=?1 AND u=?2 AND regular=1 AND net>0 AND at<?3
            AND at>=coalesce((SELECT max(at) FROM b46_score WHERE g=?1 AND u=?2 AND weekly=1),0)
         ) SELECT finish FROM weeks WHERE NOT EXISTS(
           SELECT 1 FROM b46_loans l JOIN b46_delinquency d ON d.loan=l.id
           WHERE l.g=?1 AND l.u=?2 AND d.due<finish AND (d.ended IS NULL OR d.ended>finish-604800))
         ORDER BY finish",
    )?;
    let ends = q
        .query_map([g, u, monday(now)], |r| r.get::<_, i64>(0))?
        .collect::<Result<Vec<_>>>()?;
    for end in ends {
        change(
            tx,
            w,
            end,
            2,
            "Неделя с регулярным доходом без просрочек",
            true,
        )?;
    }
    Ok(())
}

pub(super) struct Credit {
    pub rate: i64,
    pub reasons: Vec<&'static str>,
    pub limits: [i64; 3],
    pub view: Value,
}

pub(super) const TERMS: [i64; 3] = [7, 14, 28];

pub(super) fn terms(c: &Connection, w: Wallet, now: i64, key: i64, active: bool) -> Result<Credit> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let xp = c
        .query_row(
            "SELECT coalesce(xp,0) FROM levels WHERE guild_id=? AND user_id=?",
            [g, u],
            |r| r.get(0),
        )
        .optional()?
        .unwrap_or(0);
    let level = crate::levels::level_info(xp).0;
    let first = c
        .query_row(
            "SELECT min(t) FROM (SELECT min(at) t FROM b46_receipts WHERE g=?1 AND u=?2
         UNION ALL SELECT min(stamp) FROM coins40 WHERE g=?1 AND u=?2)",
            [g, u],
            |r| r.get::<_, Option<i64>>(0),
        )?
        .unwrap_or(now);
    let history_days = (now - first).max(0) / DAY;
    // The wallet marks work and pet collections only. Net includes the portion
    // moved to goals. Never infer eligible income from raw balance changes.
    let (income_days, sum) = c.query_row(
        "SELECT count(DISTINCT (at+10800)/86400),coalesce(sum(net),0) FROM b46_receipts
         WHERE g=? AND u=? AND regular=1 AND net>0 AND at>=? AND at<=?",
        [g, u, (day(now) - 13) * DAY - MSK, now],
        |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
    )?;
    let weekly_income = sum / 2;
    let max_payment = weekly_income / 4;
    let rating = rating(c, w)?;
    let (max, margin) = band(rating);
    let rate = if max == 0 { 0 } else { key + margin };
    let available = funds(c, g)?.lendable;
    let mut reasons = vec![];
    if active {
        reasons.push("Сначала погаси действующий кредит.");
    }
    if level < 10 {
        reasons.push("Нужен уровень 10.");
    }
    if history_days < 14 {
        reasons.push("Нужно 14 дней истории на сервере.");
    }
    if income_days < 7 {
        reasons.push("Нужны сборы питомцев или работа в 7 из последних 14 дней.");
    }
    if max == 0 {
        reasons.push("Для кредита нужен рейтинг от 500.");
    }
    if available == 0 {
        reasons.push("В банке пока нет свободного резерва для выдачи.");
    }
    if max_payment == 0 {
        reasons.push("Пока недостаточно чистого дохода для платежа.");
    }
    let limits = TERMS.map(|days| {
        if reasons.is_empty() {
            limit(max.min(available), rate, days * DAY / WEEK, max_payment)
        } else {
            0
        }
    });
    let view = json!({"level":level,"history_days":history_days,"income_days":income_days,
        "weekly_income":weekly_income,"max_payment":max_payment,"rating":rating,"max":max,
        "rate":rate,"margin":margin,"available":available,"reasons":reasons,
        "limits":{"7":limits[0],"14":limits[1],"28":limits[2]}});
    Ok(Credit {
        rate,
        reasons,
        limits,
        view,
    })
}
