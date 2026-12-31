use super::*;

pub(super) fn skins(c: &Connection, g: i64, u: i64, premium: bool) -> Result<Vec<i64>> {
    let mut v = vec![0, 1, 2];
    if premium {
        v.push(3)
    }
    if table(c, "honors")? {
        for (i, id) in [(10, 4), (8, 5)] {
            if c.query_row("SELECT EXISTS(SELECT 1 FROM honors WHERE g=? AND u=? AND i=? AND claimed IS NOT NULL)",[g,u,i],|r|r.get::<_,bool>(0))? {v.push(id)}
        }
    }
    Ok(v)
}

pub(super) fn operations(tx: &Transaction, g: i64, u: i64, premium: bool) -> Result<Value> {
    let limit = if premium { 500 } else { 100 };
    let mut q = tx.prepare(
        "SELECT c.stamp,c.delta,c.total,l.category,l.reason FROM coins40 c
         LEFT JOIN b46_wallet_labels l ON l.id=c.id
         WHERE c.g=? AND c.u=? ORDER BY c.id DESC LIMIT ?",
    )?;
    let history = q.query_map(params![g, u, limit], |r| {
        Ok(json!([r.get::<_, i64>(0)?, r.get::<_, i64>(1)?, r.get::<_, i64>(2)?,
            r.get::<_, Option<String>>(3)?, r.get::<_, Option<String>>(4)?]))
    })?.collect::<Result<Vec<_>>>()?;
    Ok(json!({"history":history,"limit":limit}))
}

pub(super) fn view(tx: &Transaction, g: i64, u: i64, now: i64, premium: bool) -> Result<Value> {
    let rows = |sql: &str| -> Result<Vec<Value>> {
        let mut q = tx.prepare(sql)?;
        let list = q
            .query_map([g, u], |r| {
                let s = r.get::<_, String>(0)?;
                serde_json::from_str(&s).map_err(|_| rusqlite::Error::InvalidQuery)
            })?
            .collect::<Result<Vec<Value>>>()?;
        Ok(list)
    };
    let skins = skins(tx, g, u, premium)?;
    let skin = tx
        .query_row(
            "SELECT skin FROM b46_skins WHERE g=? AND u=?",
            [g, u],
            |r| r.get::<_, i64>(0),
        )
        .optional()?
        .filter(|i| skins.contains(i))
        .unwrap_or(0);
    let (assets, net, portfolio) = tx.query_row(
        "SELECT assets,assets-debt,portfolio FROM b46_wealth WHERE g=? AND u=?",
        [g, u],
        |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, i64>(1)?,
                r.get::<_, i64>(2)?,
            ))
        },
    )?;
    let earned: i64 = tx.query_row(
        "SELECT coalesce(sum(base),0) FROM b46_receipts WHERE g=? AND u=? AND at>? AND at<=?",
        [g, u, now - DAY, now],
        |r| r.get(0),
    )?;
    let total: i64 = tx.query_row(
        "SELECT coalesce(sum(n),0) FROM b46_fees WHERE g=?",
        [g],
        |r| r.get(0),
    )?;
    let rem = |fund: &str, n: i64| {
        tx.query_row(
            "SELECT ?1-coalesce(sum(n),0) FROM b46_expenses WHERE g=?2 AND fund=?3",
            params![n, g, fund],
            |r| r.get::<_, i64>(0),
        )
    };
    let funds = credit::funds(tx, g)?;
    let treasury = json!({"total":total,"burn":total/2,"tournament":rem("tournament",total/4)?,"events":rem("events",total/10)?,"help":rem("help",total/10)?,"bank":total/20,"free":funds.free,"lendable":funds.lendable,"pending":total-total/2-total/4-total/10*2-total/20});
    let mut ranks = json!({});
    for (key, expr) in [
        ("wealth", "assets-debt"),
        ("investors", "deposits+portfolio"),
        (
            "pets",
            "(SELECT count(*) FROM pets p WHERE p.guild_id=w.g AND p.user_id=w.u)",
        ),
        (
            "traders",
            "(SELECT sum(pnl)/100 FROM btc_log l WHERE l.g=w.g AND l.u=w.u)",
        ),
        (
            "tax",
            "(SELECT sum(wealth+income) FROM b46_receipts r WHERE r.g=w.g AND r.u=w.u)",
        ),
    ] {
        // Keep the first two fields compatible with older clients. Return the
        // owner's actual position even outside the first ten. IDs stay strings.
        let mut q = tx.prepare(&format!(
            "WITH scores AS (SELECT name,u,{expr} n FROM b46_wealth w WHERE g=?1),
             ranked AS (SELECT *,row_number() OVER (ORDER BY n DESC,u) pos,count(*) OVER () total FROM scores WHERE n>0)
             SELECT r.name,r.n,r.u,r.pos,coalesce(l.xp,0),
               EXISTS(SELECT 1 FROM receipts44 WHERE g=?1 AND u=r.u AND item=50 AND end>?3),
               c.data,h.i,r.total
             FROM ranked r LEFT JOIN levels l ON l.guild_id=?1 AND l.user_id=r.u
             LEFT JOIN closet44 c ON c.g=?1 AND c.u=r.u
             LEFT JOIN display40 d ON d.g=?1 AND d.u=r.u
             LEFT JOIN honors h ON h.g=?1 AND h.u=r.u AND h.claimed IS NOT NULL
               AND h.i=CASE WHEN json_valid(d.data) THEN json_extract(d.data,'$.role') ELSE NULL END
             WHERE r.pos<=10 OR r.u=?2 ORDER BY r.pos"
        ))?;
        let now_ms = now*1000;
        let entries = q.query_map(params![g,u,now_ms], |r| {
            let id: i64 = r.get(2)?;
            let premium: bool = r.get(5)?;
            let closet=r.get::<_,Option<String>>(6)?.and_then(|raw|serde_json::from_str::<Value>(&raw).ok()).unwrap_or_default();
            let (color,glow)=crate::pet_trades::member_style(&closet,r.get(7)?,premium,now_ms);
            Ok(json!([r.get::<_,String>(0)?, r.get::<_,i64>(1)?, (id as u64).to_string(),
                id == u, r.get::<_,i64>(3)?, crate::levels::level_info(r.get(4)?).0,
                premium,color,glow,r.get::<_,i64>(8)?]))
        })?.collect::<Result<Vec<_>>>()?;
        ranks[key] = Value::Array(entries);
    }
    let mass: i64 = tx.query_row(
        "SELECT coalesce(sum(cash+goals+deposits),0) FROM b46_wealth WHERE g=?",
        [g],
        |r| r.get(0),
    )?;
    let receipts=rows("SELECT json_object('at',at,'reason',reason,'gross',gross,'base',base,'wealth',wealth,'income',income,'commission',commission,'net',net,'saved',saved) FROM b46_receipts WHERE g=? AND u=? ORDER BY at DESC,id DESC LIMIT 50")?;
    let archive=rows("SELECT json_array(closed,n,paid,bond) FROM b46_savings WHERE g=? AND u=? AND closed IS NOT NULL ORDER BY closed DESC LIMIT 30")?;
    let fees = rows(
        "SELECT json_array(kind,sum(n)) FROM b46_fees WHERE g=?1 AND ?2 IS NOT NULL GROUP BY kind",
    )?;
    // Public treasury ledger: anonymized daily totals by fee kind, not player operations.
    // Day boundaries are Moscow time, and no user identifier leaves this aggregate.
    let fee_entries=rows("SELECT json_array((at+10800)/86400*86400-10800,kind,sum(n)) FROM b46_fees WHERE g=?1 AND ?2 IS NOT NULL GROUP BY (at+10800)/86400,kind ORDER BY (at+10800)/86400 DESC,kind LIMIT 30")?;
    let personal_fees:i64=tx.query_row("SELECT coalesce(sum(n),0) FROM b46_fees WHERE g=?1 AND u=?2",[g,u],|r|r.get(0))?;
    let expenses=rows("SELECT json_array(at,fund,reason,n) FROM b46_expenses WHERE g=?1 AND ?2 IS NOT NULL ORDER BY at DESC LIMIT 30")?;
    let rates=rows("SELECT json_array(threshold,wealth,income) FROM b46_rates WHERE ?1 IS NOT NULL AND ?2 IS NOT NULL ORDER BY threshold")?;
    // Preserve the six-week policy input. Read older snapshots only for the price chart.
    let weeks = crate::studio::weekly(tx, g, now)?;
    let end = weeks.first().and_then(|w| w["end"].as_i64()).unwrap_or(now);
    let mut history = tx.prepare(
        "SELECT week,json_extract(data,'$.basket') FROM weekly44 WHERE g=?1 AND week BETWEEN ?2-52*604800 AND ?2 ORDER BY week DESC LIMIT 53",
    )?;
    let basket_history = history
        .query_map([g, end], |r| {
            Ok(json!({"end":r.get::<_,i64>(0)?,"basket":r.get::<_,Option<i64>>(1)?}))
        })?
        .collect::<Result<Vec<_>>>()?;
    Ok(
        json!({"skins":skins,"skin":skin,"assets":assets,"net":net,"portfolio":portfolio,"earned":earned,"rates":rates,"mass":mass,"treasury":treasury,"ranks":ranks,"receipts":receipts,"archive":archive,"fees":fees,"fee_entries":fee_entries,"personal_fees":personal_fees,"expenses":expenses,"weeks":weeks,"basket_history":basket_history}),
    )
}
