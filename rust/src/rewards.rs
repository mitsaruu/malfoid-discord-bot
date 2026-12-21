use crate::{
    db::{self, Database, Wallet},
    levels::level_info,
};

use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};

const NAMES: [&str; 16] = [
    "Магнат",
    "Миллионер",
    "Космонавт",
    "Покерфейс",
    "Коллекционер",
    "Постоянный гость",
    "Полиглот",
    "Завсегдатай",
    "Любимчик Малфоид",
    "Первые шаги",
    "Олигарх",
    "Считаю карты",
    "Сапёр",
    "Волк с Уолл-стрит",
    "Невероятная удача",
    "Старожил",
];
const CASH: [i64; 16] = [
    150000, 25000, 30000, 50000, 100000, 5000, 25000, 15000, 1000000, 1000, 500000, 50000, 20000,
    100000, 100000, 150000,
];
const XP: [i64; 16] = [
    1500, 300, 500, 1200, 1000, 100, 350, 500, 2500, 100, 5000, 1200, 300, 1000, 1000, 1500,
];

use poise::serenity_prelude as discord;
pub const TITLES: [&str; 16] = [
    "Магнат",
    "Миллионер",
    "Космонавт",
    "Покерфейс",
    "Коллекционер",
    "Постоянный гость",
    "Полиглот",
    "Завсегдатай",
    "Любимчик Малфоид",
    "",
    "Олигарх",
    "Картёжник",
    "Сапёр",
    "Трейдер",
    "Избранный",
    "Ветеран",
];
pub fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS honors(g INTEGER,u INTEGER,i INTEGER,claimed INTEGER,assigned INTEGER DEFAULT 0,PRIMARY KEY(g,u,i));
 CREATE TABLE IF NOT EXISTS honor_roles(g INTEGER,i INTEGER,r INTEGER,PRIMARY KEY(g,i));
 CREATE TABLE IF NOT EXISTS display40(g INTEGER,u INTEGER,data TEXT,PRIMARY KEY(g,u));
 CREATE TABLE IF NOT EXISTS coins40(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,stamp INTEGER,delta INTEGER,total INTEGER);
 CREATE INDEX IF NOT EXISTS coins40_user ON coins40(g,u,id);
 CREATE TRIGGER IF NOT EXISTS coins40_log AFTER UPDATE OF balance ON economy WHEN NEW.balance<>OLD.balance BEGIN
 INSERT INTO coins40(g,u,stamp,delta,total) VALUES(NEW.guild_id,NEW.user_id,unixepoch(),NEW.balance-OLD.balance,NEW.balance);
 END;
 CREATE TABLE IF NOT EXISTS roles44(g INTEGER,u INTEGER,i INTEGER,expiry INTEGER,assigned INTEGER DEFAULT 0,PRIMARY KEY(g,u,i));
 CREATE TABLE IF NOT EXISTS clue44(g INTEGER,u INTEGER,PRIMARY KEY(g,u));
 SAVEPOINT migrate_role;
 CREATE TABLE IF NOT EXISTS migration44(done INTEGER PRIMARY KEY);
 INSERT OR IGNORE INTO roles44 SELECT g,u,i,CASE WHEN i=8 THEN 1 ELSE 0 END,CASE WHEN i=7 THEN 0 ELSE assigned END FROM honors WHERE claimed IS NOT NULL AND i BETWEEN 0 AND 8 AND (i<>8 OR NOT EXISTS(SELECT 1 FROM migration44));

 DELETE FROM honors WHERE i=8 AND NOT EXISTS(SELECT 1 FROM migration44);
 INSERT OR IGNORE INTO migration44 VALUES(1);
 RELEASE migrate_role;")?;
    crate::studio::prepare(c)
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
pub fn visit(tx: &Transaction, g: i64, u: i64) -> Result<()> {
    tx.execute("INSERT INTO progress44(g,u,last,days) VALUES(?1,?2,?3,1) ON CONFLICT(g,u) DO UPDATE SET days=CASE WHEN last=excluded.last THEN days WHEN last=excluded.last-1 THEN days+1 ELSE 1 END,last=excluded.last",params![g,u,(db::now() as i64+10800)/86400])?;
    Ok(())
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
 visit(tx,g as i64,u as i64)?;
 let (mines,visits):(i64,i64)=tx.query_row("SELECT mines,days FROM progress44 WHERE g=? AND u=?",k,|r|Ok((r.get(0)?,r.get(1)?)))?;
 let secret:i64=tx.query_row("SELECT count(*) FROM case_openings WHERE guild_id=? AND user_id=? AND species='stellochka' AND upgrade IS NULL",k,|r|r.get(0))?;
 let profit:i64=if tx.table_exists(None,"btc_log")?{tx.query_row("SELECT coalesce(sum(pnl),0)/100 FROM btc_log WHERE g=? AND u=? AND kind IN ('sell','close','liquidation','take','stop')",k,|r|r.get(0))?}else{0};
 let blackjack:i64=games.iter().filter(|x|x[0]=="blackjack"||x[0]=="table_blackjack").filter_map(|x|x[1].as_i64()).sum();
 if b["discover"]==true{tx.execute("INSERT OR IGNORE INTO clue44 VALUES(?,?)",k)?;}
 let clue:bool=tx.query_row("SELECT EXISTS(SELECT 1 FROM clue44 WHERE g=? AND u=?)",k,|r|r.get(0))?;
 let mastered=clue && level_info(total).0>=50 && tx.query_row("SELECT count(*) FROM honors WHERE g=? AND u=? AND i BETWEEN 0 AND 15 AND i<>8 AND claimed IS NOT NULL",k,|r|r.get::<_,i64>(0))?==15;
 let goals=[10000000,1000000,100,100,crate::pets::SPECIES.len() as i64,7,7,100,1,10,100000000,100,1000,1000000,1,100];
 let progress=[peak.max(money),peak.max(money),rocket,poker,pets,streak,crate::wordstats::win_streaks(&days.iter().filter(|(_,n)|**n==3).map(|(d,_)|d.clone()).collect::<Vec<_>>(),"").1,count,i64::from(mastered),count,peak.max(money),blackjack,mines,profit.max(0),secret,visits];
 let mut bonus=0;
 let mut claimed=vec![];let mut pending=vec![];
 for i in 0..NAMES.len(){
 if progress[i]>=goals[i]{tx.execute("INSERT OR IGNORE INTO honors(g,u,i) VALUES(?,?,?)",params![g as i64,u as i64,i as i64])?;}
 if b["claim"].as_u64()==Some(i as u64)&&tx.execute("UPDATE honors SET claimed=unixepoch() WHERE g=? AND u=? AND i=? AND claimed IS NULL",params![g as i64,u as i64,i as i64])?==1{
 tx.execute("INSERT INTO levels(guild_id,user_id,name,xp) VALUES(?,?,?,?) ON CONFLICT(guild_id,user_id) DO UPDATE SET xp=excluded.xp",params![g as i64,u as i64,w.name,total+XP[i]])?;
 bonus=levels(tx,w,total,total+XP[i])?;
 if !TITLES[i].is_empty(){tx.execute("INSERT OR REPLACE INTO roles44 VALUES(?,?,?,0,0)",[k[0],k[1],i as i64])?;}
 total+=XP[i];money=db::change_balance(tx,g,u,CASH[i])?;
 }
 }
 let mut unlocked=vec![];
 let mut q=tx.prepare("SELECT i,claimed,assigned FROM honors WHERE g=? AND u=? AND i>=0 ORDER BY i")?;
 for a in q.query_map(k,|r|Ok((r.get::<_,i64>(0)? as usize,r.get::<_,Option<i64>>(1)?,r.get::<_,bool>(2)?)))?{
 let (i,t,ok)=a?;unlocked.push(i);if t.is_some(){claimed.push(i);if !ok&&i!=9{pending.push(i)}}
 }
 let valid=|id:&Value|id.as_u64().is_some_and(|x|claimed.contains(&(x as usize)));
 if let Some(pins)=b["pins"].as_array().filter(|v|v.len()<=3&&v.iter().all(valid)&&v.iter().enumerate().all(|(i,x)|!v[..i].contains(x))){
 if b["role"].is_null()||valid(&b["role"]){
 tx.execute("INSERT OR REPLACE INTO display40 VALUES(?,?,?)",params![g as i64,u as i64,json!({"pins":pins,"role":b["role"]}).to_string()])?;
 }}
 let mut style=tx.query_row("SELECT data FROM display40 WHERE g=? AND u=?",k,|r|r.get::<_,String>(0)).optional()?.and_then(|v|serde_json::from_str::<Value>(&v).ok());
 if let Some(v)=style.as_mut(){if !valid(&v["role"])||v["role"]==9{v["role"]=Value::Null;}if let Some(a)=v["pins"].as_array_mut(){a.retain(valid);}}
 let mut q=tx.prepare("SELECT stamp,delta,total FROM coins40 WHERE g=? AND u=? ORDER BY id DESC LIMIT 500")?;
 let history=q.query_map(k,|r|Ok([r.get::<_,i64>(0)?,r.get(1)?,r.get(2)?]))?.collect::<Result<Vec<_>>>()?;
 let mut q=tx.prepare("SELECT name,xp FROM levels WHERE guild_id=? AND user_id<>? AND xp>0 ORDER BY xp DESC LIMIT 10")?;
 let peers=q.query_map(k,|r|Ok((r.get::<_,String>(0)?,level_info(r.get(1)?).0)))?.collect::<Result<Vec<_>>>()?;
 Ok(json!({"level":level_info(total),"money":money,"bonus":bonus,"claimed":claimed,"unlocked":unlocked,"pending":pending,"style":style,"peers":peers,"games":games,"progress":progress,"goals":goals,"history":history,"titles":TITLES,"clue":if clue{Some("Достигни 50-го уровня и забери все остальные награды.")}else{None},"names":NAMES,"cash":CASH,"xp":XP}))
 })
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
fn tasks(db: &Database) -> Result<Vec<(i64, i64, i64, bool)>> {
    let c = db.lock();
    let mut q=c.prepare("SELECT g,u,i,assigned FROM roles44 WHERE assigned!=(expiry=0 OR expiry>unixepoch()*1000) ORDER BY assigned DESC")?;
    let list = q
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?
        .collect::<Result<Vec<_>>>()?;
    Ok(list)
}
fn role_name(i: usize) -> Option<&'static str> {
    Some(match i {
        31 => "Хранитель ключей",
        32 => "Лунный странник",
        33 => "Первая скрипка",
        34 => "Звезда вечера",
        40 => "Фантом",
        41 => "Алхимик",
        42 => "Грандмастер",
        43 => "Виртуоз",
        44 => "Астроном",
        _ => *TITLES.get(i).filter(|n| !n.is_empty())?,
    })
}
async fn grant(
    db: &Database,
    http: &discord::Http,
    (g, u, i, remove): (i64, i64, i64, bool),
) -> std::result::Result<(), crate::Error> {
    let guild = discord::GuildId::new(g as u64);
    let name = format!(
        "Malfoid · {}",
        role_name(i as usize).ok_or("Unknown title")?
    );
    let saved = db
        .lock()
        .query_row("SELECT r FROM honor_roles WHERE g=? AND i=?", (g, i), |r| {
            r.get::<_, i64>(0)
        })
        .optional()?;
    let roles = guild.roles(http).await?;
    let id = if let Some(role) = saved.and_then(|id| roles.get(&discord::RoleId::new(id as u64))) {
        if !role.permissions.is_empty() || role.managed {
            return Err("Modified role".into());
        }
        if i == 7 && role.name == "Malfoid · Ветеран" {
            guild
                .edit_role(http, role.id, discord::EditRole::new().name(name.clone()))
                .await?;
        } else if role.name != name {
            return Err("Modified role".into());
        }
        Some(role.id)
    } else if remove {
        None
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
            "INSERT OR REPLACE INTO honor_roles VALUES(?,?,?)",
            (g, i, role.id.get() as i64),
        )?;
        Some(role.id)
    };
    if let Some(id) = id {
        let user = discord::UserId::new(u as u64);
        if remove {
            http.remove_member_role(guild, user, id, Some("Malfoid: retired or expired title"))
                .await?;
        } else {
            http.add_member_role(guild, user, id, Some("Malfoid: title reward"))
                .await?;
        }
    }
    db.lock().execute(
        "UPDATE roles44 SET assigned=? WHERE g=? AND u=? AND i=?",
        (!remove, g, u, i),
    )?;
    if i < 16 && !remove {
        db.lock().execute(
            "UPDATE honors SET assigned=1 WHERE g=? AND u=? AND i=?",
            (g, u, i),
        )?;
    }
    Ok(())
}
pub fn start_loop(http: std::sync::Arc<discord::Http>, data: crate::Shared) {
    tokio::spawn(async move {
        loop {
            let mut retry = false;
            match tasks(&data.db) {
                Ok(list) => {
                    for task in list {
                        if let Err(err) = grant(&data.db, &http, task).await {
                            eprintln!("Title sync: {err}");
                            retry = true;
                        }
                    }
                }
                Err(err) => eprintln!("Title queue: {err}"),
            }
            tokio::time::sleep(std::time::Duration::from_secs(if retry { 90 } else { 6 })).await;
        }
    });
}

#[test]
fn legacy_title_revoked_once() {
    let db = Database::in_memory().unwrap();
    let w = Wallet {
        guild: 1,
        user: 2,
        name: "A",
        start: 500,
    };
    {
        let c = db.lock();
        c.execute_batch("DELETE FROM migration44; INSERT INTO honors VALUES(1,2,8,1,1);")
            .unwrap();
        prepare(&c).unwrap();
    }
    assert_eq!(tasks(&db).unwrap(), vec![(1, 2, 8, true)]);
    assert_eq!(read(&db, w, &json!({"claim":8})).unwrap()["money"], 500);
    {
        let c = db.lock();
        c.execute_batch("INSERT INTO levels(guild_id,user_id,name,xp) VALUES(1,2,'A',100000000);")
            .unwrap();
        for i in 0..16 {
            if i != 8 {
                c.execute("INSERT OR REPLACE INTO honors VALUES(1,2,?,1,1)", [i])
                    .unwrap();
            }
        }
    }
    let a = read(&db, w, &json!({"discover":true,"claim":8})).unwrap();
    assert!(a["money"].as_i64().unwrap() >= 1000500);
    prepare(&db.lock()).unwrap();
    assert_eq!(
        read(&db, w, &json!({"claim":8})).unwrap()["money"],
        a["money"]
    );
    let profile = crate::studio::run(&db, w, &json!({})).unwrap();
    assert!(profile["closet"]["owned"]
        .as_array()
        .unwrap()
        .contains(&json!(25)));
    let guest = crate::studio::run(
        &db,
        Wallet { user: 3, ..w },
        &json!({"studio":"visit","target":"2"}),
    )
    .unwrap();
    assert!(
        guest["cash"].is_null()
            && guest["receipts"].is_null()
            && guest["level"].as_i64().unwrap() >= 50
    );
}

#[test]
fn title_lease_and_gift() {
    let db = Database::in_memory().unwrap();
    let a = Wallet {
        guild: 1,
        user: 1,
        name: "A",
        start: 100000,
    };
    let b = Wallet {
        user: 2,
        name: "B",
        ..a
    };
    let buy = json!({"studio":"buy","id":40,"price":8500,"rev":0});
    assert_eq!(crate::studio::run(&db, a, &buy).unwrap()["cash"], 91500);
    assert_eq!(tasks(&db).unwrap(), vec![(1, 1, 40, false)]);
    db.lock()
        .execute("UPDATE roles44 SET expiry=1,assigned=1", [])
        .unwrap();
    assert_eq!(tasks(&db).unwrap(), vec![(1, 1, 40, true)]);
    let p = db.add_pet(1, 1, "valera", 0., 0).unwrap();
    let gift = json!({"studio":"gift","id":p,"target":"2","price":0});
    assert!(crate::studio::run(&db, a, &gift).unwrap()["error"].is_string());
    db.lock().execute_batch("INSERT INTO levels(guild_id,user_id,name,xp) VALUES(1,1,'A',1000000),(1,2,'B',1000000);").unwrap();
    let r = crate::studio::run(&db, a, &gift).unwrap();
    let accept = json!({"studio":"take","id":r["lots"][0]["id"],"price":0});
    assert!(
        crate::studio::run(&db, Wallet { user: 3, ..a }, &accept).unwrap()["error"].is_string()
    );
    assert_eq!(crate::studio::run(&db, b, &accept).unwrap()["cash"], 100000);
    assert!(db.own_pet(p, 1, 2).unwrap().is_some());
}
