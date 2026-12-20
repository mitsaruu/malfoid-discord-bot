use crate::{
    db::{self, Database, Wallet},
    levels::level_info,
};
use poise::serenity_prelude as discord;
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};

const NAMES: [&str; 9] = [
    "Магнат",
    "Миллионер",
    "Космонавт",
    "Покерфейс",
    "Коллекционер",
    "Постоянный гость",
    "Полиглот",
    "Ветеран",
    "Любимчик Малфоид",
];
const CASH: [i64; 9] = [
    150000, 25000, 30000, 50000, 100000, 5000, 25000, 15000, 50000,
];
const XP: [i64; 9] = [1500, 300, 500, 1200, 1000, 100, 350, 500, 1500];

pub fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS honors(g INTEGER,u INTEGER,i INTEGER,claimed INTEGER,assigned INTEGER DEFAULT 0,PRIMARY KEY(g,u,i));
 CREATE TABLE IF NOT EXISTS honor_roles(g INTEGER,i INTEGER,r INTEGER,PRIMARY KEY(g,i));
 CREATE TABLE IF NOT EXISTS display40(g INTEGER,u INTEGER,data TEXT,PRIMARY KEY(g,u));
 CREATE TABLE IF NOT EXISTS coins40(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,stamp INTEGER,delta INTEGER,total INTEGER);
 CREATE INDEX IF NOT EXISTS coins40_user ON coins40(g,u,id);
 CREATE TRIGGER IF NOT EXISTS coins40_log AFTER UPDATE OF balance ON economy WHEN NEW.balance<>OLD.balance BEGIN
 INSERT INTO coins40(g,u,stamp,delta,total) VALUES(NEW.guild_id,NEW.user_id,unixepoch(),NEW.balance-OLD.balance,NEW.balance);
 END;")
}
pub fn levels(tx: &Transaction, w: Wallet, old: i64, new: i64) -> Result<i64> {
    let mut reward = 0;
    for level in level_info(old).0 + 1..=level_info(new).0 {
        if tx.execute(
            "INSERT OR IGNORE INTO honors(g,u,i,claimed) VALUES(?,?,?,unixepoch())",
            params![w.guild as i64, w.user as i64, -level],
        )? == 1
        {
            reward += 500;
        }
    }
    if reward > 0 {
        w.open(tx)?;
        db::change_balance(tx, w.guild, w.user, reward)?;
    }
    Ok(reward)
}
pub fn read(db: &Database, w: Wallet, b: &Value) -> Result<Value> {
    let (g, u) = (w.guild, w.user);
    db.transaction(|tx|{
 let (mut money,_)=w.open(tx)?;
 let k=[g as i64,u as i64];
 let mut total:i64=tx.query_row("SELECT COALESCE(xp,0) FROM levels WHERE guild_id=? AND user_id=?",k,|r|r.get(0)).optional()?.unwrap_or(0);
 let mut games=Vec::new();
 let (mut count,mut poker,mut rocket)=(0i64,0i64,0i64);
 let mut q=tx.prepare("SELECT game,count(*),sum(net>0),max(CASE WHEN cost>0 THEN net/cost+1 ELSE 0 END) FROM (SELECT game,sum(paid-stake) net,sum(stake) cost FROM game_journal WHERE guild=? AND user=? AND closed IS NOT NULL AND kind=0 GROUP BY game,round_key) GROUP BY game")?;
 for row in q.query_map(k,|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?,r.get::<_,i64>(3)?)))?{
 let (name,n,wins,x)=row?; count+=n;if name=="poker"{poker=wins}if name=="rocket"{rocket=x}
 games.push(json!([name,wins,n]));
 }
 let mut days=std::collections::BTreeMap::new();
 for lang in crate::words::Lang::ALL{
 let mut stmt=tx.prepare(&format!("SELECT day,answer,guesses FROM {} WHERE guild_id=? AND user_id=? AND guesses<>''",lang.table()))?;
 let rows=stmt.query_map(k,|r|Ok((u,r.get(0)?,r.get(1)?,r.get(2)?)))?.collect::<Result<Vec<_>>>()?;
 let results=crate::wordstats::results(lang,&rows);
 let mut wins=0;
 for (_,day,out) in &results{if out.is_some(){wins+=1;*days.entry(day.clone()).or_insert(0)+=1;}}
 games.push(json!([lang.name(),wins,results.len()]));
 }
 let pets:i64=tx.query_row("SELECT count(*) FROM pet_album WHERE guild_id=? AND user_id=?",k,|r|r.get(0))?;
 let streak:i64=tx.query_row("SELECT COALESCE(streak,0) FROM daily_bonus WHERE guild_id=? AND user_id=?",k,|r|r.get(0)).optional()?.unwrap_or(0);
 let peak:i64=tx.query_row("SELECT COALESCE(max(total),0) FROM coins40 WHERE g=? AND u=?",k,|r|r.get(0))?;
 let goals=[10000000,1000000,100,100,crate::pets::SPECIES.len() as i64,7,7,100,30];
 let progress=[peak.max(money),peak.max(money),rocket,poker,pets,streak,days.values().filter(|x|**x==3).count() as i64,count,level_info(total).0];
 let mut bonus=0;
 let mut claimed=vec![];let mut pending=vec![];
 for i in 0..9{
 if progress[i]>=goals[i]{tx.execute("INSERT OR IGNORE INTO honors(g,u,i) VALUES(?,?,?)",params![g as i64,u as i64,i as i64])?;}
 if b["claim"].as_u64()==Some(i as u64)&&tx.execute("UPDATE honors SET claimed=unixepoch() WHERE g=? AND u=? AND i=? AND claimed IS NULL",params![g as i64,u as i64,i as i64])?==1{
 tx.execute("INSERT INTO levels(guild_id,user_id,name,xp) VALUES(?,?,?,?) ON CONFLICT(guild_id,user_id) DO UPDATE SET xp=excluded.xp",params![g as i64,u as i64,w.name,total+XP[i]])?;
 bonus=levels(tx,w,total,total+XP[i])?;
 total+=XP[i];money=db::change_balance(tx,g,u,CASH[i])?;
 }
 }
 let mut unlocked=vec![];
 let mut q=tx.prepare("SELECT i,claimed,assigned FROM honors WHERE g=? AND u=? AND i>=0 ORDER BY i")?;
 for a in q.query_map(k,|r|Ok((r.get::<_,i64>(0)? as usize,r.get::<_,Option<i64>>(1)?,r.get::<_,bool>(2)?)))?{
 let (i,t,ok)=a?;unlocked.push(i);if t.is_some(){claimed.push(i);if !ok{pending.push(i)}}
 }
 let valid=|id:&Value|id.as_u64().is_some_and(|x|claimed.contains(&(x as usize)));
 if let Some(pins)=b["pins"].as_array().filter(|v|v.len()<=3&&v.iter().all(valid)&&v.iter().enumerate().all(|(i,x)|!v[..i].contains(x))){
 if b["role"].is_null()||valid(&b["role"]){
 tx.execute("INSERT OR REPLACE INTO display40 VALUES(?,?,?)",params![g as i64,u as i64,json!({"pins":pins,"role":b["role"]}).to_string()])?;
 }}
 let style=tx.query_row("SELECT data FROM display40 WHERE g=? AND u=?",k,|r|r.get::<_,String>(0)).optional()?.and_then(|v|serde_json::from_str::<Value>(&v).ok());
 let mut q=tx.prepare("SELECT stamp,delta,total FROM coins40 WHERE g=? AND u=? ORDER BY id DESC LIMIT 100")?;
 let history=q.query_map(k,|r|Ok([r.get::<_,i64>(0)?,r.get(1)?,r.get(2)?]))?.collect::<Result<Vec<_>>>()?;
 let mut q=tx.prepare("SELECT name,xp FROM levels WHERE guild_id=? AND user_id<>? AND xp>0 ORDER BY xp DESC LIMIT 10")?;
 let peers=q.query_map(k,|r|Ok((r.get::<_,String>(0)?,level_info(r.get(1)?).0)))?.collect::<Result<Vec<_>>>()?;
 Ok(json!({"level":level_info(total),"money":money,"bonus":bonus,"claimed":claimed,"unlocked":unlocked,"pending":pending,"style":style,"peers":peers,"games":games,"progress":progress,"goals":goals,"history":history,"names":NAMES,"cash":CASH,"xp":XP}))
 })
}
pub async fn role(
    db: &Database,
    http: &discord::Http,
    g: u64,
    u: u64,
    i: usize,
) -> std::result::Result<(), crate::Error> {
    static LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _guard = LOCK.lock().await;
    let pending: bool = db.lock().query_row(
        "SELECT assigned=0 FROM honors WHERE g=? AND u=? AND i=? AND claimed IS NOT NULL",
        params![g as i64, u as i64, i as i64],
        |r| r.get(0),
    )?;
    if !pending {
        return Ok(());
    }
    let guild = discord::GuildId::new(g);
    let saved = db
        .lock()
        .query_row(
            "SELECT r FROM honor_roles WHERE g=? AND i=?",
            params![g as i64, i as i64],
            |r| r.get::<_, i64>(0),
        )
        .optional()?;
    let name = format!("Malfoid · {}", NAMES[i]);
    let id = if let Some(r) = saved {
        let existing = guild.roles(http).await?;
        let role = existing
            .get(&discord::RoleId::new(r as u64))
            .ok_or("Missing role")?;
        if !role.permissions.is_empty() || role.name != name {
            return Err("Modified role".into());
        }
        role.id
    } else {
        let role = guild
            .create_role(
                http,
                discord::EditRole::new()
                    .name(name)
                    .permissions(discord::Permissions::empty()),
            )
            .await?;
        db.lock().execute(
            "INSERT INTO honor_roles VALUES(?,?,?)",
            params![g as i64, i as i64, role.id.get() as i64],
        )?;
        role.id
    };
    http.add_member_role(
        guild,
        discord::UserId::new(u),
        id,
        Some("Malfoid achievement"),
    )
    .await?;
    db.lock().execute(
        "UPDATE honors SET assigned=1 WHERE g=? AND u=? AND i=?",
        params![g as i64, u as i64, i as i64],
    )?;
    Ok(())
}
#[cfg(test)]
#[test]
fn once() {
    let db = Database::in_memory().unwrap();
    let w = Wallet {
        guild: 1,
        user: 2,
        name: "A",
        start: 500,
    };
    assert_eq!(read(&db, w, &json!({"claim":1})).unwrap()["money"], 500);
    db.add_money(1, 2, "A", 500, 999500).unwrap();
    let a = read(&db, w, &json!({"claim":1})).unwrap();
    assert_eq!(a["money"], 1025000 + a["bonus"].as_i64().unwrap());
    assert_eq!(
        read(&db, w, &json!({"claim":1})).unwrap()["money"],
        a["money"]
    );
}
