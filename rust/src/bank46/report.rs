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
        ranks[key]=json!(rows(&format!("SELECT json_array(name,n) FROM (SELECT name,u,{expr} n FROM b46_wealth w WHERE g=?1 AND ?2 IS NOT NULL) WHERE n>0 ORDER BY n DESC,u LIMIT 10"))?);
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
    let expenses=rows("SELECT json_array(at,fund,reason,n) FROM b46_expenses WHERE g=?1 AND ?2 IS NOT NULL ORDER BY at DESC LIMIT 30")?;
    let rates=rows("SELECT json_array(threshold,wealth,income) FROM b46_rates WHERE ?1 IS NOT NULL AND ?2 IS NOT NULL ORDER BY threshold")?;
    Ok(
        json!({"skins":skins,"skin":skin,"assets":assets,"net":net,"portfolio":portfolio,"earned":earned,"rates":rates,"mass":mass,"treasury":treasury,"ranks":ranks,"receipts":receipts,"archive":archive,"fees":fees,"expenses":expenses,"weeks":crate::studio::weekly(tx,g,now)?}),
    )
}
