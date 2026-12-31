//! One-time New Year 2027 event, using the existing game wallets.
//! Never broadcasts to the patchnotes channel or grants a second gift on restart.
use crate::{db::{self, Database, Wallet}, reminders, v46, Shared};
use poise::serenity_prelude as serenity;
use rusqlite::{params, OptionalExtension, Result};
use std::time::Duration;

// 2027-01-01 00:00 Europe/Moscow (2026-12-31 21:00 UTC).
const START: i64 = 1_798_750_800;
const END: i64 = START + 86_400;
const COINS: i64 = 100_000;
const SPARKS: i64 = 150;
const REASON: &str = "Новогодний подарок 2027";
const JOB: &str = "newyear2027";
const GREETING: &str = "🎄 С Новым 2027 годом, друзья! Спасибо, что провели этот год с Малфоид. Пусть в новом году будет больше радости, тёплых встреч и удачных призывов! ✨\n\n🎁 Каждому зарегистрированному игроку уже начислено **150 Искр и 100 000 монет**. Счастливого Нового года!";

fn due(now: i64) -> bool { (START..END).contains(&now) }

/// Snapshot each active guild's registered accounts exactly once. The receipt,
/// both balances, and their ledgers commit together; gifts are not taxable income.
fn credit(db: &Database, guild: u64, now: i64, starting_balance: i64) -> Result<Option<usize>> {
    if !due(now) || guild == 0 { return Ok(None); }
    db.transaction(|tx| {
        tx.execute_batch("CREATE TABLE IF NOT EXISTS newyear27(g INTEGER PRIMARY KEY, recipients INTEGER NOT NULL, granted_at INTEGER NOT NULL, greeted_at INTEGER, attempted_at INTEGER, greeting_channel INTEGER, scan_before INTEGER);")?;
        if tx.query_row("SELECT EXISTS(SELECT 1 FROM newyear27 WHERE g=?1)", [guild as i64], |r|r.get::<_,bool>(0))? { return Ok(None); }
        let people = {
            let mut query = tx.prepare("WITH registered(u) AS (SELECT user_id FROM economy WHERE guild_id=?1 UNION SELECT user_id FROM levels WHERE guild_id=?1)
                SELECT r.u, COALESCE(e.name,l.name,'Игрок') FROM registered r
                LEFT JOIN economy e ON e.guild_id=?1 AND e.user_id=r.u
                LEFT JOIN levels l ON l.guild_id=?1 AND l.user_id=r.u
                WHERE r.u>0 ORDER BY r.u")?;
            let rows = query.query_map([guild as i64], |r|Ok((r.get::<_,i64>(0)?,r.get::<_,String>(1)?)))?;
            rows.collect::<Result<Vec<_>>>()?
        };
        for (user,name) in &people {
            let wallet=Wallet { guild, user:*user as u64, name, start:starting_balance };
            wallet.open(tx)?;
            tx.execute("INSERT OR IGNORE INTO v46_players(g,u) VALUES(?1,?2)", params![guild as i64,user])?;
            v46::sparks(tx,wallet)?.checked_add(SPARKS).ok_or(rusqlite::Error::IntegralValueOutOfRange(0,SPARKS))?;
            if !v46::coins(tx,wallet,COINS,REASON)? || !v46::change_sparks(tx,wallet,SPARKS,REASON)? {
                return Err(rusqlite::Error::InvalidQuery);
            }
        }
        tx.execute("INSERT INTO newyear27(g,recipients,granted_at) VALUES(?1,?2,?3)", params![guild as i64, people.len() as i64, now])?;
        Ok(Some(people.len()))
    })
}

/// Use the guild's explicitly configured ordinary daily-chat channel, never
/// a guessed Discord channel or the news channel. No global mention/ping.
fn ordinary_channel(db: &Database, guild: u64, now: i64) -> Result<Option<u64>> {
    let c=db.lock();
    reminders::delivery_schema(&c)?;
    c.query_row("SELECT d.channel_id FROM newyear27 n JOIN daily_settings d ON d.guild_id=n.g
        LEFT JOIN patchnotes_channel p ON p.guild_id=n.g
        LEFT JOIN delivery_retry r ON r.job=?2 AND r.id=n.g
        WHERE n.g=?1 AND n.greeted_at IS NULL AND d.channel_id>0
        AND d.channel_id IS NOT p.channel_id AND (n.greeting_channel IS NULL OR n.greeting_channel=d.channel_id) AND COALESCE(r.retry_at,0)<=?3",
        params![guild as i64,JOB,now], |r|r.get::<_,i64>(0).map(|id|id as u64)).optional()
}

fn finish_greeting(db:&Database,guild:u64,now:i64) -> Result<()> {
    db.transaction(|tx| {
        tx.execute("UPDATE newyear27 SET greeted_at=?2,scan_before=NULL WHERE g=?1 AND greeted_at IS NULL",params![guild as i64,now])?;
        reminders::clear_delivery_retry(tx,JOB,guild as i64)
    })
}

/// The HTTP success/receipt crash window must never cause a duplicate post.
/// If an attempt was recorded, check the bot's own exact message in the
/// intended channel back to the attempt time before sending again. A bounded
/// scan saves a cursor; a read failure or incomplete scan never permits a resend.
async fn greet(ctx:&serenity::Context, db:&Database, guild:u64, now:i64) -> std::result::Result<(),crate::Error> {
    if !due(now) { return Ok(()); }
    let Some(channel)=ordinary_channel(db,guild,now)? else {return Ok(());};
    let (attempted,mut before):(Option<i64>,Option<i64>)=db.lock().query_row(
        "SELECT attempted_at,scan_before FROM newyear27 WHERE g=?1",[guild as i64],|r|Ok((r.get(0)?,r.get(1)?)))?;
    let channel_id=serenity::ChannelId::new(channel);
    if let Some(at)=attempted {
        let bot=ctx.cache.current_user().id;
        let mut exhausted=false;
        for _ in 0..5 {
            let mut query=serenity::GetMessages::new().limit(100);
            if let Some(cursor)=before {query=query.before(serenity::MessageId::new(cursor as u64));}
            let messages=tokio::time::timeout(Duration::from_secs(10),channel_id.messages(&ctx.http,query)).await??;
            if messages.iter().any(|m|m.author.id==bot && m.content==GREETING && m.timestamp.unix_timestamp()>=at-2) {
                finish_greeting(db,guild,now)?;
                return Ok(());
            }
            let oldest=messages.iter().min_by_key(|m|m.id);
            if messages.len()<100 || oldest.is_some_and(|m|m.timestamp.unix_timestamp()<=at-2) {
                exhausted=true;
                break;
            }
            before=oldest.map(|m|m.id.get() as i64);
            db.lock().execute("UPDATE newyear27 SET scan_before=?2 WHERE g=?1",params![guild as i64,before])?;
        }
        if !exhausted {return Ok(());}
    }
    let now=db::now() as i64;
    if !due(now) || ordinary_channel(db,guild,now)?!=Some(channel) {return Ok(());}
    db.lock().execute("UPDATE newyear27 SET attempted_at=?2,greeting_channel=?3,scan_before=NULL WHERE g=?1 AND greeted_at IS NULL",params![guild as i64,now,channel as i64])?;
    let message=serenity::CreateMessage::new().content(GREETING)
        .allowed_mentions(serenity::CreateAllowedMentions::new());
    let message=reminders::delivery_message(message,format!("ny27-{guild:016x}"));
    match channel_id.send_message(&ctx.http,message).await {
        Ok(_) => finish_greeting(db,guild,now)?,
        Err(error) => {
            eprintln!("Новогоднее поздравление {guild}: будет проверка и повтор: {error}");
            reminders::retry_delivery(&db.lock(),JOB,guild as i64,db::now())?;
        }
    }
    Ok(())
}

/// Setup calls this once. Sleep towards the real UTC boundary to align with
/// Moscow midnight; catch up only on January 1 if the bot was briefly offline.
pub fn start_loop(ctx:serenity::Context, data:Shared, test_guild:Option<u64>) {
    tokio::spawn(async move {
        loop {
            let now=db::now();
            if now>=END as f64 {break;}
            if now<START as f64 {
                tokio::time::sleep(Duration::from_secs_f64((START as f64-now).min(60.0))).await;
                continue;
            }
            // Commit the rewards in every guild before doing potentially slow HTTP calls.
            let mut ready=Vec::new();
            for guild in ctx.cache.guilds().into_iter().map(|g|g.get()).filter(|g|test_guild.is_none_or(|test|*g==test)) {
                match credit(&data.db,guild,now as i64,data.economy.start_balance) {
                    Ok(result) => {
                        if let Some(count)=result {println!("Новогодний подарок 2027: сервер {guild}, начислено {count} игрокам");}
                        ready.push(guild);
                    }
                    Err(error) => eprintln!("Новогодний подарок 2027: сервер {guild}: {error}"),
                }
            }
            for guild in ready {
                if let Err(error)=greet(&ctx,&data.db,guild,db::now() as i64).await {
                    eprintln!("Новогоднее поздравление {guild}: {error}");
                }
            }
            tokio::time::sleep(Duration::from_secs(30)).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Database;
    use chrono::{TimeZone, Utc};

    #[test]
    fn midnight_is_moscow_and_window_is_one_day() {
        let t = Utc.with_ymd_and_hms(2026, 12, 31, 21, 0, 0).unwrap().timestamp();
        assert_eq!(t, START);
        assert!(!due(t - 1));
        assert!(due(t));
        assert!(due(t + 86399));
        assert!(!due(t + 86400));
    }

    #[test]
    fn all_registered_players_once_per_guild_without_regular_income() {
        let db = Database::in_memory().unwrap();
        db.wallet(7, 11, "A", 500).unwrap();
        db.wallet(8, 11, "B", 800).unwrap();
        db.transaction(|tx| {
            tx.execute("INSERT INTO levels(guild_id,user_id,name,xp) VALUES(7,11,'A',4),(7,12,'C',3)", [])?;
            tx.execute("INSERT INTO v46_players(g,u,sparks) VALUES(7,11,23)", [])?;
            Ok(())
        }).unwrap();
        assert_eq!(credit(&db, 7, START - 1, 500).unwrap(), None);
        assert_eq!(credit(&db, 7, START, 500).unwrap(), Some(2));
        assert_eq!(db.wallet(7, 11, "A", 0).unwrap().0, 100500);
        assert_eq!(db.wallet(7, 12, "C", 0).unwrap().0, 100500);
        assert_eq!(db.wallet(8, 11, "B", 0).unwrap().0, 800);
        assert_eq!(db.lock().query_row("SELECT sparks FROM v46_players WHERE g=7 AND u=11", [], |r|r.get::<_,i64>(0)).unwrap(), 173);
        assert_eq!(db.lock().query_row("SELECT sparks FROM v46_players WHERE g=7 AND u=12", [], |r|r.get::<_,i64>(0)).unwrap(), 150);
        assert_eq!(db.lock().query_row("SELECT count(*) FROM v46_ledger WHERE g=7 AND reason=?1", [REASON], |r|r.get::<_,i64>(0)).unwrap(), 4);
        assert_eq!(db.lock().query_row("SELECT count(*) FROM recent_income", [], |r|r.get::<_,i64>(0)).unwrap(), 0);
        db.wallet(7, 13, "Late", 500).unwrap();
        assert_eq!(credit(&db, 7, START + 10, 500).unwrap(), None);
        assert_eq!(db.wallet(7, 13, "Late", 0).unwrap().0, 500);
        assert_eq!(credit(&db, 8, START + 10, 500).unwrap(), Some(1));
    }

    #[test]
    fn greeting_only_uses_ordinary_chat_and_stays_sent() {
        let db = Database::in_memory().unwrap();
        db.wallet(7, 1, "A", 500).unwrap();
        credit(&db, 7, START, 500).unwrap();
        assert_eq!(ordinary_channel(&db,7,START).unwrap(),None);
        db.lock().execute("INSERT INTO daily_settings(guild_id,channel_id) VALUES(7,70)",[]).unwrap();
        db.lock().execute("INSERT INTO patchnotes_channel(guild_id,channel_id) VALUES(7,70)",[]).unwrap();
        assert_eq!(ordinary_channel(&db,7,START).unwrap(),None);
        db.lock().execute("UPDATE daily_settings SET channel_id=71 WHERE guild_id=7",[]).unwrap();
        assert_eq!(ordinary_channel(&db,7,START).unwrap(),Some(71));
        db.lock().execute("UPDATE newyear27 SET greeted_at=?1 WHERE g=7",[START]).unwrap();
        assert_eq!(ordinary_channel(&db,7,START+30).unwrap(),None);
    }

    #[test]
    fn failed_grant_rolls_back_both_currencies_and_receipt() {
        let db = Database::in_memory().unwrap();
        db.wallet(7, 1, "A", 500).unwrap();
        db.wallet(7, 2, "B", i64::MAX).unwrap();
        assert!(credit(&db, 7, START, 500).is_err());
        assert_eq!(db.wallet(7, 1, "A", 0).unwrap().0, 500);
        db.lock().execute("UPDATE economy SET balance=100 WHERE guild_id=7 AND user_id=2", []).unwrap();
        assert_eq!(credit(&db, 7, START, 500).unwrap(), Some(2));
        assert_eq!(db.wallet(7, 1, "A", 0).unwrap().0, 100500);
    }
}
