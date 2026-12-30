use super::*;

// Leave an unpaid receipt queued if a simultaneous purchase consumed the wallet.
// A delayed settlement never cancels a payout, nor does it push a wallet below zero.
pub(crate) fn settle(tx: &Transaction, g: i64, u: i64, now: i64, exit: bool) -> Result<()> {
    tx.execute(
        "DELETE FROM b46_sessions WHERE g=? AND u=? AND at<=?",
        [g, u, if exit { now } else { now - 1800 }],
    )?;
    for _ in 0..32 {
        let row=tx.query_row("SELECT id,net,initial FROM b46_pending_session WHERE g=? AND u=? ORDER BY id LIMIT 1",[g,u],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?))).optional()?;
        let Some((id, net, initial)) = row else { break };
        tx.execute_batch("SAVEPOINT session_charge")?;
        let post = tx.execute(
            "INSERT INTO b46_post VALUES(?1,?2,?3,'Игровая сессия',?4,?4,0,0,?5)",
            params![g, u, now, net, initial],
        );
        if let Err(err) = post {
            tx.execute_batch("ROLLBACK TO session_charge; RELEASE session_charge")?;
            if matches!(&err,rusqlite::Error::SqliteFailure(_,Some(msg)) if msg=="Insufficient balance")
            {
                break;
            }
            return Err(err);
        }
        tx.execute("DELETE FROM b46_pending_session WHERE id=?", [id])?;
        tx.execute_batch("RELEASE session_charge")?;
    }
    Ok(())
}
pub(super) fn sweep(tx: &Transaction, now: i64) -> Result<()> {
    let mut q = tx.prepare(
        "SELECT g,u FROM b46_sessions WHERE at<=? UNION SELECT g,u FROM b46_pending_session",
    )?;
    let players = q
        .query_map([now - 1800], |r| {
            Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?))
        })?
        .collect::<Result<Vec<_>>>()?;
    for (g, u) in players {
        settle(tx, g, u, now, false)?;
    }
    Ok(())
}
