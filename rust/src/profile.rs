//! Persistent Mini App journal. All monetary operations share the wallet transaction.
use crate::db::Database;
use rusqlite::{params, Connection, Result, Transaction};
use serde_json::{json, Value};

pub fn prepare(c: &Connection) -> Result<()> {
    crate::rewards::prepare(c)?;
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS miniapp_feedback(
      guild INTEGER NOT NULL,user INTEGER NOT NULL,created INTEGER NOT NULL DEFAULT(unixepoch()),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),comment TEXT NOT NULL,compact INTEGER NOT NULL,
      PRIMARY KEY(guild,user,created));
    CREATE TABLE IF NOT EXISTS profile_epoch(start INTEGER NOT NULL);
    INSERT INTO profile_epoch SELECT unixepoch() WHERE NOT EXISTS(SELECT 1 FROM profile_epoch);
    CREATE TABLE IF NOT EXISTS game_profiles(
      guild INTEGER,user INTEGER,budget INTEGER DEFAULT 0,threshold INTEGER DEFAULT 0,
      collection INTEGER DEFAULT 0,PRIMARY KEY(guild,user));
    CREATE TABLE IF NOT EXISTS game_favorites(
      guild INTEGER,user INTEGER,kind TEXT,item TEXT, UNIQUE(guild,user,kind,item));
    CREATE TABLE IF NOT EXISTS poker_private(g INTEGER,u INTEGER,hand TEXT,net INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS poker_review46(g INTEGER NOT NULL,u INTEGER NOT NULL,hand_id TEXT NOT NULL,at INTEGER NOT NULL,detail TEXT NOT NULL,PRIMARY KEY(g,u,hand_id));
    CREATE INDEX IF NOT EXISTS poker_review46_time ON poker_review46(g,u,at);
    CREATE TABLE IF NOT EXISTS game_journal(
      id INTEGER PRIMARY KEY,guild INTEGER NOT NULL,user INTEGER NOT NULL,game TEXT NOT NULL,
      round_key TEXT NOT NULL,ticket INTEGER,stake INTEGER NOT NULL,paid INTEGER,
      opened INTEGER DEFAULT(unixepoch()), closed INTEGER, kind INTEGER DEFAULT 0, outcome INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS game_receipts ON game_journal(guild,user,game,round_key) WHERE ticket IS NULL;
    CREATE INDEX IF NOT EXISTS game_history ON game_journal(guild,user,closed);
    CREATE INDEX IF NOT EXISTS game_today ON game_journal(guild,user,opened);
    CREATE UNIQUE INDEX IF NOT EXISTS game_pending ON game_journal(ticket) WHERE closed IS NULL;
    CREATE TRIGGER IF NOT EXISTS clear_pet_star AFTER UPDATE OF user_id ON pets WHEN OLD.user_id<>NEW.user_id
      BEGIN DELETE FROM game_favorites WHERE guild=OLD.guild_id AND user=OLD.user_id AND kind='pets' AND item=CAST(OLD.id AS TEXT); END;
    CREATE TRIGGER IF NOT EXISTS remove_pet_star AFTER DELETE ON pets
      BEGIN DELETE FROM game_favorites WHERE guild=OLD.guild_id AND user=OLD.user_id AND kind='pets' AND item=CAST(OLD.id AS TEXT); END;
    ")
}

fn day() -> i64 {
    (crate::db::now() as i64 + 10800) / 86400
}
fn limits(c: &Connection, g: u64, u: u64) -> Result<(i64, i64, i64)> {
    c.query_row("SELECT COALESCE(budget,0),COALESCE(threshold,0),
    (SELECT COALESCE(SUM(stake),0) FROM game_journal WHERE guild=?1 AND user=?2 AND opened>=?3 AND kind<>2)
    FROM (SELECT 1) LEFT JOIN game_profiles ON guild=?1 AND user=?2",
    params![g as i64,u as i64,day()*86400-10800],|r| Ok((r.get(0)?,r.get(1)?,r.get(2)?)))
}

pub fn check(
    c: &Connection,
    g: u64,
    u: u64,
    amount: i64,
    confirmed: Option<i64>,
) -> Result<Option<String>> {
    let (budget, threshold, spent) = limits(c, g, u)?;
    if budget > 0 && amount > budget - spent {
        return Ok(Some(format!(
            "Лимит ставок на сегодня исчерпан или недостаточен. Осталось {} монет до 00:00 МСК.",
            (budget - spent).max(0)
        )));
    }
    Ok(
        (threshold > 0 && amount >= threshold && confirmed != Some(amount))
            .then(|| format!("Подтвердите ставку: {amount}")),
    )
}

pub fn open(
    tx: &Transaction<'_>,
    g: u64,
    u: u64,
    game: &str,
    round: u64,
    ticket: u64,
    amount: i64,
) -> Result<()> {
    tx.execute(
        "INSERT INTO game_journal(guild,user,game,round_key,ticket,stake) VALUES(?,?,?,?,?,?)",
        params![
            g as i64,
            u as i64,
            game,
            round.to_string(),
            ticket as i64,
            amount
        ],
    )?;
    Ok(())
}

// Tickets from before the rollout can still be refunded without inventing a game.
pub fn close(tx: &Transaction<'_>, ticket: u64, paid: i64, refund: bool) -> Result<()> {
    tx.execute("UPDATE game_journal SET closed=unixepoch(),paid=?,kind=? WHERE ticket=? AND closed IS NULL",
        params![paid,refund as i64,ticket as i64])?;
    Ok(())
}

pub struct ResultRow<'a> {
    pub game: &'a str,
    pub key: &'a str,
    pub stake: i64,
    pub paid: i64,
    pub score: i32,
}
pub fn record(c: &Connection, g: u64, u: u64, r: ResultRow<'_>) -> Result<()> {
    c.execute("INSERT INTO game_journal(guild,user,game,round_key,ticket,stake,paid,closed,kind,outcome)
        VALUES(?,?,?,?,NULL,?,?,unixepoch(),?,?) ON CONFLICT DO NOTHING",
        params![g as i64,u as i64,r.game,r.key,r.stake,r.paid,if r.game=="words"{0}else{2},r.score])?;
    Ok(())
}

pub fn protected(c: &Connection, g: u64, u: u64, id: i64) -> Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM game_favorites WHERE guild=? AND user=? AND kind='pets' AND item=?)",
    params![g as i64,u as i64,id.to_string()],|r|r.get(0))
}

fn favorite(c: &Connection, g: u64, u: u64, kind: &str, item: &str, on: bool) -> Result<()> {
    match kind {
        "stars" if matches!(item,"cases"|"words"|"poker"|"blackjack"|"durak"|"rocket"|"roulette"|"slots"|"coinflip"|"mines")=>{},
        "pets" if item.parse::<i64>().is_ok() && (!on || c.query_row("SELECT EXISTS(SELECT 1 FROM pets WHERE guild_id=? AND user_id=? AND CAST(id AS TEXT)=?)",params![g as i64,u as i64,item],|r|r.get::<_,bool>(0))?)=>{},
        _=>return Ok(())
    }
    c.execute(
        if on {
            "INSERT OR IGNORE INTO game_favorites VALUES(?,?,?,?)"
        } else {
            "DELETE FROM game_favorites WHERE guild=? AND user=? AND kind=? AND item=?"
        },
        params![g as i64, u as i64, kind, item],
    )?;
    Ok(())
}

pub fn sync(db: &Database, g: u64, u: u64, b: &Value) -> Result<Value> {
    db.transaction(|tx|{
        let first=tx.execute("INSERT OR IGNORE INTO game_profiles(guild,user) VALUES(?,?)",params![g as i64,u as i64])?>0;
        if first {
            for kind in ["stars","pets"]{
                if let Some(items)=b["initial"][kind].as_array(){
                    for item in items.iter().rev().take(100).filter_map(Value::as_str){favorite(tx,g,u,kind,item,true)?;}
                }
            }
        }
        let edit=&b["edit"];
        if let (Some(kind),Some(item),Some(on))=(edit["kind"].as_str(),edit["item"].as_str(),edit["on"].as_bool()){
            favorite(tx,g,u,kind,item,on)?;
        }
        if let (Some(budget @ 0..=9999999),Some(threshold @ 0..=9999999))=(edit["budget"].as_i64(),edit["threshold"].as_i64()){
            tx.execute("UPDATE game_profiles SET budget=?,threshold=? WHERE guild=? AND user=?",params![budget,threshold,g as i64,u as i64])?;
        }
        let list=|kind:&str|->Result<Vec<String>>{
            let mut s=tx.prepare("SELECT item FROM game_favorites WHERE guild=? AND user=? AND kind=? ORDER BY rowid DESC")?;
            let a=s.query_map(params![g as i64,u as i64,kind],|r|r.get(0))?.collect();a
        };
        let (budget,threshold,spent)=limits(tx,g,u)?;
        let today=day();
        let mut query=tx.prepare("SELECT MAX(id),game,kind,SUM(stake),SUM(paid)-SUM(stake),MAX(closed),MAX(outcome)
        FROM game_journal WHERE guild=? AND user=? AND closed>=? GROUP BY game,round_key,kind ORDER BY MAX(closed) DESC,MAX(id) DESC")?;
        let rows=query.query_map(params![g as i64,u as i64,(today-29)*86400-10800],|r|{
            let at=r.get::<_,i64>(5)?+10800;
            let net:i64=r.get(4)?;
            Ok(json!({"id":r.get::<_,i64>(0)?.to_string(),"k":r.get::<_,String>(1)?,"kind":r.get::<_,i64>(2)?,"stake":r.get::<_,i64>(3)?,
            "net":net,"score":r.get::<_,Option<i64>>(6)?.unwrap_or(net.signum()),"age":today-at/86400,
            "time":format!("{:02}:{:02}",at/3600%24,at/60%60)}))
        })?.collect::<Result<Vec<_>>>()?;
        let since:String=tx.query_row("SELECT strftime('%d.%m.%Y %H:%M',start,'unixepoch','+3 hours') FROM profile_epoch",[],|r|r.get(0))?;
        let (count,wins,flight):(i64,i64,bool)=tx.query_row("SELECT COUNT(*),COUNT(CASE WHEN game IN ('poker','blackjack','durak') AND net>0 THEN 1 END),
        COUNT(CASE WHEN game='rocket' AND net>=4*cost THEN 1 END)>0 FROM
        (SELECT game,SUM(paid-stake) net,SUM(stake) cost FROM game_journal WHERE guild=? AND user=? AND closed IS NOT NULL AND kind=0 GROUP BY game,round_key)",
        params![g as i64,u as i64],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?)))?;
        tx.execute("UPDATE game_profiles SET collection=MAX(collection,(SELECT COUNT(DISTINCT species) FROM pets WHERE guild_id=?1 AND user_id=?2)) WHERE guild=?1 AND user=?2",params![g as i64,u as i64])?;
        let pets:i64=tx.query_row("SELECT collection FROM game_profiles WHERE guild=? AND user=?",params![g as i64,u as i64],|r|r.get(0))?;
        Ok(json!({"budget":budget,"threshold":threshold,"spent":spent,"since":since,"rows":rows,"stars":list("stars")?,"pets":list("pets")?,
           "medals":[wins>=10,pets>=8,flight,count>=50]}))
    })
}

pub fn review(db:&Database,g:u64,u:u64,rating:i64,comment:&str,compact:bool)->Result<bool>{
    let changed = db.lock().execute(
        "INSERT INTO miniapp_feedback(guild,user,rating,comment,compact)
         SELECT ?1,?2,?3,?4,?5 WHERE NOT EXISTS(
           SELECT 1 FROM miniapp_feedback WHERE guild=?1 AND user=?2 AND created>unixepoch()-600)",
        params![g as i64,u as i64,rating,comment,compact])?;
    Ok(changed==1)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::wagers::{place_game, refund, settle};

    #[test]
    fn feedback_is_rate_limited_per_guild_and_player(){
        let db=Database::in_memory().unwrap();
        assert!(review(&db,7,9,3,"test",true).unwrap());
        assert!(!review(&db,7,9,4,"again",false).unwrap());
        assert!(review(&db,8,9,4,"other",false).unwrap());
        assert!(review(&db,7,10,6,"invalid",false).is_err());
    }

    #[test]
    fn player_and_guild_isolation() {
        let db = Database::in_memory().unwrap();
        db.lock()
            .execute(
                "INSERT INTO pets(id,guild_id,user_id,species) VALUES(99,1,2,'arkady')",
                [],
            )
            .unwrap();
        let main = sync(
            &db,
            1,
            2,
            &json!({"initial":{"stars":["poker","invalid"],"pets":["99","101"]}}),
        )
        .unwrap();
        assert_eq!(main["pets"], json!(["99"]));
        assert_eq!(main["stars"], json!(["poker"]));
        assert_eq!(
            sync(&db, 1, 2, &json!({"initial":{"stars":[]}})).unwrap(),
            main
        );
        for (g, u) in [(1, 3), (2, 2)] {
            let other = sync(&db, g, u, &Value::Null).unwrap();
            assert_eq!(other["stars"], json!([]));
            assert_eq!(other["pets"], json!([]));
        }
        db.lock()
            .execute("UPDATE pets SET user_id=3 WHERE id=99", [])
            .unwrap();
        assert!(!protected(&db.lock(), 1, 2, 99).unwrap());
    }
    #[test]
    fn offline_settlement_and_moscow_boundary() {
        let db = Database::in_memory().unwrap();
        db.wallet(7, 8, "test", 1000).unwrap();
        sync(&db, 7, 8, &json!({"edit":{"budget":250,"threshold":100}})).unwrap();
        let place = |round, ticket, ok| {
            db.transaction(|tx| place_game(tx, round, ticket, 7, 8, "100", 1, "blackjack", ok))
                .unwrap()
        };
        assert!(place(10, 11, None).is_err());
        assert!(place(10, 11, Some(99)).is_err());
        assert!(place(10, 11, Some(100)).is_ok());
        assert!(place(10, 12, Some(100)).is_ok());
        assert!(place(10, 13, Some(100)).is_err());
        assert!(settle(&db, 10, &[(11, 250)]).is_err());
        assert_eq!(sync(&db, 7, 8, &Value::Null).unwrap()["rows"], json!([]));
        settle(&db, 10, &[(11, 250), (12, 0)]).unwrap();
        assert!(settle(&db, 10, &[(11, 250), (12, 0)]).is_err());
        let p = sync(&db, 7, 8, &Value::Null).unwrap();
        assert_eq!(p["spent"], 200);
        assert_eq!(p["rows"].as_array().unwrap().len(), 1);
        assert_eq!(p["rows"][0]["net"], 50);
        assert_eq!(p, sync(&db, 7, 8, &Value::Null).unwrap());
        assert_eq!(sync(&db, 77, 8, &Value::Null).unwrap()["rows"], json!([]));
        db.lock()
            .execute("UPDATE game_journal SET opened=?", [day() * 86400 - 10801])
            .unwrap();
        assert!(place(20, 21, Some(100)).is_ok());
        assert_eq!(refund(&db, None).unwrap(), 1);
        assert_eq!(refund(&db, None).unwrap(), 0);
        let p = sync(&db, 7, 8, &Value::Null).unwrap();
        assert_eq!(p["spent"], 100);
        assert_eq!(p["rows"][0]["kind"], 1);
        assert_eq!(db.wallet(7, 8, "test", 0).unwrap().0, 1050);
    }
}
