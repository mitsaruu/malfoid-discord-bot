use crate::db::{self, Database, Wallet};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};
pub fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS progress44(g INTEGER,u INTEGER,mines INTEGER DEFAULT 0,days INTEGER DEFAULT 0,last INTEGER,earned INTEGER DEFAULT 0,PRIMARY KEY(g,u));
 CREATE TABLE IF NOT EXISTS closet44(g INTEGER,u INTEGER,data TEXT,PRIMARY KEY(g,u));
 CREATE TABLE IF NOT EXISTS receipts44(g INTEGER,u INTEGER,item INTEGER,price INTEGER,tax INTEGER,stamp INTEGER,end INTEGER);
 CREATE INDEX IF NOT EXISTS receipts44_time ON receipts44(g,stamp);
 CREATE TABLE IF NOT EXISTS lots44(id INTEGER PRIMARY KEY AUTOINCREMENT,g INTEGER,seller INTEGER,pet INTEGER,species TEXT,lvl INTEGER,price INTEGER,target INTEGER,buyer INTEGER,stamp INTEGER,status TEXT DEFAULT 'open',fee INTEGER DEFAULT 0);
 CREATE UNIQUE INDEX IF NOT EXISTS active44 ON lots44(pet) WHERE status='open';
 CREATE INDEX IF NOT EXISTS market44 ON lots44(g,status,stamp);
 CREATE TRIGGER IF NOT EXISTS clear44 AFTER DELETE ON pets BEGIN UPDATE lots44 SET status='void' WHERE pet=OLD.id AND status='open'; END;
 CREATE TRIGGER IF NOT EXISTS change44 AFTER UPDATE OF user_id,level ON pets WHEN OLD.user_id<>NEW.user_id OR OLD.level<>NEW.level BEGIN UPDATE lots44 SET status='void' WHERE pet=OLD.id AND status='open'; END;
 CREATE TABLE IF NOT EXISTS weekly44(g INTEGER,week INTEGER,data TEXT,PRIMARY KEY(g,week));
 CREATE INDEX IF NOT EXISTS weeklycoins44 ON coins40(g,stamp);
 CREATE TABLE IF NOT EXISTS visits46(g INTEGER,u INTEGER,total INTEGER NOT NULL,PRIMARY KEY(g,u));
 CREATE TABLE IF NOT EXISTS online44(g INTEGER,u INTEGER,page TEXT,stamp INTEGER,PRIMARY KEY(g,u));")
}
pub fn eligible(c: &Connection, g: i64, u: i64) -> Result<bool> {
    let xp = c
        .query_row(
            "SELECT xp FROM levels WHERE guild_id=? AND user_id=?",
            [g, u],
            |r| r.get(0),
        )
        .optional()?
        .unwrap_or(0);
    if crate::levels::level_info(xp).0 >= 10 {
        return Ok(true);
    }
    c.query_row("SELECT COALESCE((SELECT earned FROM progress44 WHERE g=?1 AND u=?2),0)+COALESCE((SELECT SUM(max(net,0)) FROM (SELECT sum(paid-stake) net FROM game_journal WHERE guild=?1 AND user=?2 AND closed IS NOT NULL AND kind=0 GROUP BY game,round_key)),0)>=50000",[g,u],|r|r.get(0))
}
pub fn busy(c: &Connection, id: i64) -> Result<bool> {
    c.query_row(
        "SELECT EXISTS(SELECT 1 FROM lots44 WHERE pet=? AND status='open')",
        [id],
        |r| r.get(0),
    )
}
fn base(i: i64) -> i64 {
    match i {
        1 => 18000,
        2 => 24000,
        3 => 45000,
        4 => 16000,
        5 => 22000,
        6 => 32000,
        11 => 30000,
        12 => 35000,
        13 => 27000,
        21 => 9000,
        22 => 8500,
        23 => 12000,
        31 => 12000,
        32 => 15000,
        33 => 18000,
        40 => 8500,
        41 => 25000,
        42 => 110000,
        43 => 14000,
        44 => 10000,
        50 => 49990,
        _ => 0,
    }
}
fn owned(d: &Value, i: i64, t: i64) -> bool {
    matches!(i, 0 | 10 | 20 | 30)
        || d["owned"].as_array().is_some_and(|a| a.contains(&json!(i)))
        || d["until"][if matches!(i, 7 | 14 | 24 | 34) { 50 } else { i }.to_string()]
            .as_i64()
            .unwrap_or(0)
            > t
}
fn err(msg: &str) -> Result<Value> {
    Ok(json!({"error":msg}))
}
fn rows(c: &Connection, sql: &str, g: i64, u: i64) -> Result<Vec<Value>> {
    let mut q = c.prepare(sql)?;
    let a = q
        .query_map([g, u], |r| r.get::<_, String>(0))?
        .collect::<Result<Vec<_>>>()?;
    Ok(a.iter()
        .map(|x| serde_json::from_str(x).unwrap_or_default())
        .collect())
}
fn profile(c: &Connection, g: i64, u: i64, d: &Value, ms: i64) -> Result<Value> {
    if !owned(d, 50, ms) {
        return Ok(Value::Null);
    }
    let mut profile = json!({"bio":d["bio"], "color":d["color"], "until":d["until"]["50"]});
    if let Some(id) = d["favorite"].as_i64().filter(|id| *id > 0) {
        if let Some(pet) = Database::own_pet_on(c, id, g as u64, u as u64)? {
            if let Some(sp) = crate::pets::find_species(&pet.species) {
                profile["pet"] = json!(sp.name);
            }
        }
    }
    Ok(profile)
}

fn valid_color(color: &str) -> bool {
    color.is_empty() || (color.len() == 7 && color.starts_with('#')
        && color[1..].bytes().all(|b| b.is_ascii_hexdigit()))
}

fn showcase(tx: &Transaction, g: i64, u: i64, b: &Value, limit: usize) -> Result<bool> {
    let Some(pins) = b["pins"].as_array() else { return Ok(false) };
    if pins.len() > limit || pins.iter().enumerate().any(|(i, v)| pins[..i].contains(v)) {
        return Ok(false);
    }
    for value in pins.iter().chain(Some(&b["role"]).filter(|v| !v.is_null())) {
        let Some(id) = value.as_i64().filter(|n| (0..28).contains(n)) else { return Ok(false) };
        if !tx.query_row("SELECT EXISTS(SELECT 1 FROM honors WHERE g=? AND u=? AND i=? AND claimed IS NOT NULL)",
            [g,u,id], |r| r.get::<_,bool>(0))? {
            return Ok(false);
        }
    }
    tx.execute("INSERT OR REPLACE INTO display40 VALUES(?,?,?)",
        params![g,u,json!({"pins":pins,"role":b["role"]}).to_string()])?;
    Ok(true)
}

pub fn run(db: &Database, w: Wallet, b: &Value) -> Result<Value> {
    db.transaction(|tx|{
 let (g,u,t)=(w.guild as i64,w.user as i64,db::now() as i64);
 let (mut cash,_)=w.open(tx)?;
 let action=b["studio"].as_str().unwrap_or("");
 let id=b["id"].as_i64().unwrap_or(-1);
 let price=b["price"].as_i64().unwrap_or(-1);
 let mut d=tx.query_row("SELECT data FROM closet44 WHERE g=? AND u=?",[g,u],|r|r.get::<_,String>(0)).optional()?.and_then(|v|serde_json::from_str::<Value>(&v).ok()).unwrap_or(json!({"owned":[0,10,20,30],"style":[0,10,20,30],"until":{},"presets":[],"rev":0}));
 if action=="ping"{
 crate::rewards::visit(tx,g,u)?;
 let page=b["page"].as_str().unwrap_or("");
 if page.len()<=32&&page.bytes().all(|c|c.is_ascii_alphanumeric()||b"_-".contains(&c)){
 tx.execute("INSERT OR REPLACE INTO online44 VALUES(?,?,?,?)",params![g,u,page,t])?;
 }
 return Ok(json!({"online":rows(tx,"SELECT json_array(page,count(*)) FROM online44 WHERE g=? AND u<>? AND stamp>unixepoch()-55 GROUP BY page",g,u)?}))
 }
 if action=="visit"{
 let v=b["target"].as_str().and_then(|x|x.parse::<i64>().ok()).unwrap_or_default();
 let Some((name,xp))=tx.query_row("SELECT e.name,coalesce(l.xp,0) FROM economy e LEFT JOIN levels l USING(guild_id,user_id) WHERE e.guild_id=? AND e.user_id=?",[g,v],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?))).optional()? else{return err("Профиль недоступен")};
 let obj=|sql:&str|->Result<Value>{Ok(tx.query_row(sql,[g,v],|r|r.get::<_,String>(0)).optional()?.and_then(|s|serde_json::from_str(&s).ok()).unwrap_or_default())};
 let closet=obj("SELECT data FROM closet44 WHERE g=? AND u=?")?;
 let mut display=obj("SELECT data FROM display40 WHERE g=? AND u=?")?;
 let details=profile(tx,g,v,&closet,t*1000)?;
 if let Some(pins)=display["pins"].as_array_mut(){pins.truncate(if details.is_null(){3}else{6});}
 if u!=v && !details.is_null(){
 tx.execute("INSERT INTO visits46 VALUES(?,?,1) ON CONFLICT(g,u) DO UPDATE SET total=total+1",[g,v])?;
 }
 let souvenir=tx.query_row("SELECT EXISTS(SELECT 1 FROM receipts44 WHERE g=? AND u=? AND item=50 AND price>0)",[g,v],|r|r.get::<_,bool>(0))?;
 let mut look=closet["style"].clone();
 if let Some(arr)=look.as_array_mut(){for (j,n) in arr.iter_mut().enumerate(){if !owned(&closet,n.as_i64().unwrap_or(-1),t*1000){*n=json!(10*j)}}}
 return Ok(json!({"profile":details,"souvenir":souvenir,"portrait":closet["portrait"],"name":name,"level":crate::levels::level_info(xp).0,"look":look,"visible":crate::styles46::visible(&look),"role":display["role"],"pins":display["pins"],"awards":rows(tx,"SELECT json(i) FROM honors WHERE g=? AND u=? AND claimed IS NOT NULL AND i>=0",g,v)?,"games":rows(tx,"SELECT json_array(game,count(*),sum(net>0)) FROM (SELECT game,sum(paid-stake) net FROM game_journal WHERE guild=? AND user=? AND closed IS NOT NULL AND kind=0 GROUP BY game,round_key) GROUP BY game ORDER BY count(*) DESC",g,v)?}))
 }
 for (award,extras) in [(8,&[8i64,15,25][..]),(2,&[21][..]),(10,&[3][..]),(6,&[22][..])]{
 if tx.query_row("SELECT EXISTS(SELECT 1 FROM honors WHERE g=? AND u=? AND i=? AND claimed IS NOT NULL)",[g,u,award],|r|r.get::<_,bool>(0))?{
 for &extra in extras{if !owned(&d,extra,t*1000){d["owned"].as_array_mut().unwrap().push(json!(extra))}}
 }}
 tx.execute("INSERT OR IGNORE INTO v46_players(g,u) VALUES(?,?)",[g,u])?;
 let mut months=crate::styles46::loyalty(tx,w)?;
 let mut cosmetics=crate::styles46::load(tx,g,u,&mut d)?;
 let weeks=weekly(tx,g,t)?;
 let prices=&weeks[0]["prices"];
 let ms=t*1000;
 if matches!(action,"buy"|"wear"|"save"|"remove"|"spark_buy"|"portrait"|"profile"|"showcase"){
 if b["rev"]!=d["rev"]{return err("Профиль изменился. Обнови страницу.")}
 if action=="showcase"{
 if !showcase(tx,g,u,b,if owned(&d,50,ms){6}else{3})?{return err("Проверь награды и размер витрины.")}
 if b["chooseTitle"]==true {d["style"][3]=json!(30);}
 }else if action=="profile"{
 if !owned(&d,50,ms){return err("Подписка истекла.")}
 let bio=b["bio"].as_str().unwrap_or("").trim();
 let color=b["color"].as_str().unwrap_or("");
 let pet=b["favorite"].as_i64().unwrap_or(0);
 if bio.chars().count()>160||!valid_color(color){return err("Проверь описание и цвет ника.")}
 if pet!=0 && Database::own_pet_on(tx,pet,w.guild,w.user)?.is_none(){return err("Питомец недоступен.")}
 d["bio"]=json!(bio);d["color"]=json!(color);d["favorite"]=json!(pet);
 }else if action=="spark_buy"{
 if !crate::styles46::buy(tx,w,id,price,&d)?{return err("Проверь цену, баланс Искр и наличие оформления.")}
 cosmetics=crate::styles46::load(tx,g,u,&mut d)?;
 }else if action=="portrait" {
 if id!=0 && (crate::styles46::slot(id)!=Some(4)||!owned(&d,id,ms)){return err("Аватар недоступен.")}
 d["portrait"]=json!(id);
 }else if action=="buy" {
 let days=match id{40=>7,41|50=>30,43=>14,44=>7,_=>0};
 if base(id)==0||price!=prices[id.to_string()].as_i64().unwrap_or(base(id))||price>cash||days==0&&owned(&d,id,ms){return err("Проверь цену, баланс и наличие предмета.")}
 let end=if days==0{d["owned"].as_array_mut().unwrap().push(json!(id));0}else{let e=d["until"][id.to_string()].as_i64().unwrap_or(0).max(ms)+days*86400000i64;d["until"][id.to_string()]=json!(e);e};
 let tax=if id<50{(price+10)/21}else{0};
 cash=db::change_balance(tx,w.guild,w.user,-price)?;
 tx.execute("INSERT INTO receipts44 VALUES(?,?,?,?,?,?,?)",[g,u,id,price,tax,t,end])?;
 if id==50{
 months=crate::styles46::loyalty(tx,w)?;
 cosmetics=crate::styles46::load(tx,g,u,&mut d)?;
 }
 if matches!(id,31..=33|40..=44|50){tx.execute("INSERT INTO roles44(g,u,i,expiry) VALUES(?,?,?,?) ON CONFLICT(g,u,i) DO UPDATE SET expiry=excluded.expiry",[g,u,if id==50{34}else{id},end])?;}
 if id<50{d["style"][(id/10).min(3) as usize]=json!(id)}
 } else if action=="wear"{
 let Some(a)=b["style"].as_array() else{return err("Нет стиля")};
 if a.len()!=4||!a.iter().enumerate().all(|(j,x)|x.as_i64().is_some_and(|n|crate::styles46::slot(n)==Some(j)&&owned(&d,n,ms))){return err("Оформление недоступно")}
 d["style"]=b["style"].clone();
 }else if action=="save"{
 let limit=if owned(&d,50,ms){5}else{1};
 let style=d["style"].clone();let a=d["presets"].as_array_mut().unwrap();
 if a.len()>=limit{return err("Все слоты заняты")}a.push(style)
 }else{let a=d["presets"].as_array_mut().unwrap();if (id as usize)<a.len(){a.remove(id as usize);}}
 d["rev"]=json!(d["rev"].as_i64().unwrap_or(0)+1);
 tx.execute("INSERT OR REPLACE INTO closet44 VALUES(?,?,?)",params![g,u,d.to_string()])?;
 }
 if matches!(action,"list"|"gift"){
 let Some(p)=Database::own_pet_on(tx,id,w.guild,w.user)? else{return err("Питомец недоступен")};
 if busy(tx,id)?||tx.query_row("SELECT EXISTS(SELECT 1 FROM pet_trade_offers WHERE guild=?1 AND status='pending' AND (offered=?2 OR requested=?2))",[g,id],|r|r.get::<_,bool>(0))?{return err("Питомец уже участвует в сделке")}
 let mut target=0;
 if action=="gift"{
 target=b["target"].as_str().and_then(|s|s.parse::<i64>().ok()).unwrap_or(0);
 if target<=0||target==u||price!=0||!eligible(tx,g,u)?||!eligible(tx,g,target)?{return err("Обоим нужен уровень 10 или 50 000 заработанных монет")}
 if tx.query_row("SELECT count(*) FROM lots44 WHERE g=? AND seller=? AND target>0 AND status IN ('open','sold') AND stamp>=?",[g,u,(t+10800)/86400*86400-10800],|r|r.get::<_,i64>(0))?>=3{return err("Лимит три подарка в сутки")}
 }else if !(1..=999999999).contains(&price){return err("Некорректная цена")}
 tx.execute("INSERT INTO lots44(g,seller,pet,species,lvl,price,target,stamp) VALUES(?,?,?,?,?,?,?,?)",params![g,u,id,p.species,p.level,price,target,t])?;
 }
 if action=="cancel"{tx.execute("UPDATE lots44 SET status='closed' WHERE g=? AND id=? AND (seller=? OR target=?) AND status='open'",[g,id,u,u])?;}
 if action=="take"{
 let Some((seller,pet,target,cost,lvl))=tx.query_row("SELECT seller,pet,target,price,lvl FROM lots44 WHERE g=? AND id=? AND status='open'",[g,id],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?,r.get::<_,i64>(3)?,r.get::<_,i64>(4)?))).optional()? else{return err("Лот закрыт")};
 if seller==u||price!=cost||cash<cost||target!=0&&(target!=u||!eligible(tx,g,u)?||!eligible(tx,g,seller)?){return err("Сделка недоступна или не хватает монет")}
 if Database::pet_count_on(tx,w.guild,w.user)?>=crate::pets46::configured_capacity(tx,w.guild,w.user)?{return err("На складе нет места")}
 let Some(p)=Database::own_pet_on(tx,pet,w.guild,seller as u64)? else{return err("Питомец недоступен")};
 if p.level!=lvl{return err("Уровень изменился")}
 let fee=(cost*3+50)/100;
 tx.execute("UPDATE lots44 SET buyer=?,fee=?,status='sold',stamp=? WHERE id=?",[u,fee,t,id])?;
 if cost>0{cash=db::change_balance(tx,w.guild,w.user,-cost)?;db::change_balance(tx,w.guild,seller as u64,cost-fee)?;}
 let active=Database::active_pet_count_on(tx,w.guild,w.user)?<crate::pets::ACTIVE_PET_LIMIT && crate::pets46::active(tx,w.guild,w.user,&p.species,-1)?;
 tx.execute("UPDATE pets SET user_id=?,last_collect=?,inactive_since=? WHERE id=?",params![u,t,if active{None}else{Some(t)},pet])?;
 }

let mut inventory=rows(tx,"SELECT json_array(id,species,level,null) FROM pets WHERE guild_id=? AND user_id=?",g,u)?;
 for p in &mut inventory{if let Some(sp)=crate::pets::find_species(p[1].as_str().unwrap_or("")){p[3]=json!(sp.name)}}
 let mut lots=rows(tx,"SELECT json_object('id',l.id,'key',l.species,'level',l.lvl,'price',l.price,'mine',seller=?2,'seller',e.name,'buyer',b.name,'time',stamp,'fee',fee,'gift',target>0,'sold',status='sold','pet',CAST(l.pet AS TEXT)) FROM lots44 l LEFT JOIN economy e ON e.guild_id=g AND e.user_id=seller LEFT JOIN economy b ON b.guild_id=g AND b.user_id=coalesce(l.buyer,target) WHERE g=?1 AND ((status='open' AND (target=0 OR seller=?2 OR target=?2)) OR (status='sold' AND (seller=?2 OR buyer=?2))) ORDER BY l.id DESC",g,u)?;
 for l in &mut lots{if let Some(sp)=crate::pets::find_species(l["key"].as_str().unwrap_or("")){l["name"]=json!(if sp.rarity=="secret"{"Секретный питомец"}else{sp.name});l["rarity"]=json!(crate::pets::rarity_of(sp).name);}}
 let receipts=rows(tx,"SELECT json_object('id',item,'price',price,'vat',tax,'time',stamp*1000,'end',end) FROM receipts44 WHERE g=? AND u=? ORDER BY rowid DESC LIMIT 500",g,u)?;
 let people=rows(tx,"SELECT json_array(CAST(user_id AS TEXT),name) FROM economy WHERE guild_id=? AND user_id<>? ORDER BY name",g,u)?;
 let recent=rows(tx,"SELECT json_array(species,lvl,stamp,price) FROM lots44 WHERE g=?1 AND status='sold' AND price>0 AND stamp>=unixepoch()-604800 AND ?2 IS NOT NULL ORDER BY stamp",g,u)?;
 let totals=tx.query_row("SELECT COALESCE(sum(price),0),COALESCE(sum(fee),0),(SELECT COALESCE(sum(tax),0) FROM receipts44 WHERE g=?1) FROM lots44 WHERE g=?1 AND status='sold'",[g],|r|Ok([r.get::<_,i64>(0)?,r.get(1)?,r.get(2)?]))?;
 let details=profile(tx,g,u,&d,ms)?;
 let visits=if details.is_null(){None}else{Some(tx.query_row("SELECT coalesce((SELECT total FROM visits46 WHERE g=? AND u=?),0)",[g,u],|r|r.get::<_,i64>(0))?)};
 Ok(json!({"profile":details,"visits":visits,"months":months,"cosmetics":cosmetics,"sparks":crate::v46::sparks(tx,w)?,"inventory":inventory,"closet":d,"cash":cash,"now":ms,"lots":lots,"recent":recent,"people":people,"receipts":receipts,"weeks":weeks,"totals":totals}))
 })
}
pub(crate) fn weekly(tx: &Transaction, g: i64, t: i64) -> Result<Vec<Value>> {
    let start = (t + 3 * 86400 + 10800) / 604800 * 604800 - 3 * 86400 - 10800;
    let mut out = vec![];
    for i in (0..6).rev() {
        let end = start - i * 604800;
        let data = tx
            .query_row(
                "SELECT data FROM weekly44 WHERE g=? AND week=?",
                [g, end],
                |r| r.get::<_, String>(0),
            )
            .optional()?;
        if let Some(data) = data {
            out.push(serde_json::from_str::<Value>(&data).map_err(|_|rusqlite::Error::InvalidQuery)?);
            continue;
        }
        let k = [g, end - 604800, end];
        let (users,mint,spent,median)=tx.query_row("WITH a AS (SELECT u,sum(max(delta,0)) pos,sum(max(-delta,0)) neg FROM coins40 WHERE g=? AND stamp>=? AND stamp<? GROUP BY u) SELECT count(*),coalesce(sum(pos),0),coalesce(sum(neg),0),coalesce((SELECT pos FROM a ORDER BY pos LIMIT 1 OFFSET (SELECT count(*)/2 FROM a)),0) FROM a",k,|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?,r.get::<_,i64>(3)?)))?;
        let (turn,fee)=tx.query_row("SELECT coalesce(sum(price),0),coalesce(sum(fee),0) FROM lots44 WHERE g=? AND stamp>=? AND stamp<? AND status='sold'",k,|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?)))?;
        let (tax,demand)=tx.query_row("SELECT coalesce(sum(tax),0),count(*) FROM receipts44 WHERE g=? AND stamp>=? AND stamp<? AND item<50",k,|r|Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?)))?;
        let mut basket = 0;
        for key in ["valera", "gena", "boris", "edik", "lyudmila"] {
            let mut q=tx.prepare("WITH trades AS (SELECT price,pet,min(seller,buyer) a,max(seller,buyer) b FROM lots44 WHERE g=? AND stamp>=? AND stamp<? AND status='sold' AND price>0 AND species=? AND lvl=1) SELECT price FROM trades x WHERE (SELECT count(*) FROM trades y WHERE y.pet=x.pet OR (x.a=y.a AND x.b=y.b))=1 ORDER BY price")?;
            let p = q
                .query_map(params![g, k[1], end, key], |r| r.get::<_, i64>(0))?
                .collect::<Result<Vec<_>>>()?;
            if p.len() < 5 {
                basket = 0;
                break;
            }
            basket += (p[p.len() / 2] + p[(p.len() - 1) / 2]) / 2;
        }
        let mut prices = out.last().map(|x| x["prices"].clone()).unwrap_or(json!({}));
        let mut rate = 0;
        let n = out.len();
        if n >= 3
            && basket > 0
            && out[n - 3..]
                .iter()
                .all(|w| w["basket"].as_i64().unwrap_or(0) > 0)
        {
            let last = &out[n - 1];
            let prev = last["basket"].as_i64().unwrap();
            if demand > last["demand"].as_i64().unwrap()
                && median > last["income"].as_i64().unwrap()
                && mint > spent
                && basket * 100 > prev * 103
                && prev * 100 > out[n - 2]["basket"].as_i64().unwrap() * 103
            {
                rate = 2
            }
            if demand < last["demand"].as_i64().unwrap() && basket < prev {
                rate = -2
            }
        }
        let mut forecast = prices.clone();
        let mut q=tx.prepare("SELECT item FROM receipts44 WHERE g=? AND stamp>=? AND stamp<? AND item<50 GROUP BY item HAVING count(*)>=5 ORDER BY count(*) DESC,item LIMIT 3")?;
        for id in q.query_map(k, |r| r.get::<_, i64>(0))? {
            let id = id?;
            let v = base(id);
            let old = prices[id.to_string()].as_i64().unwrap_or(v);
            forecast[id.to_string()] =
                json!((old + old * rate / 100).clamp(v * 85 / 100, v * 115 / 100));
        }
        if std::env::var("MALFOID_AUTO_PRICES").as_deref() != Ok("0") {
            prices = forecast.clone();
        }
        let w = json!({"end":end,"users":users,"income":median,"mint":mint-turn+fee,"spent":spent-turn,"tax":tax+fee,"turn":turn,"demand":demand,"basket":basket,"prices":prices,"forecast":forecast,"rate":rate});
        tx.execute(
            "INSERT INTO weekly44 VALUES(?,?,?)",
            params![g, end, w.to_string()],
        )?;
        out.push(w);
    }
    out.reverse();
    Ok(out)
}
#[cfg(test)]
#[test]
fn studio_transactions() {
    let db = Database::in_memory().unwrap();
    let a = Wallet {
        guild: 7,
        user: 1,
        name: "A",
        start: 100000,
    };
    let b = Wallet { user: 2, ..a };
    let p = db.add_pet(7, 1, "valera", 0., 0).unwrap();
    let buy = json!({"studio":"buy","id":50,"rev":0,"price":49990});
    assert_eq!(run(&db, a, &buy).unwrap()["cash"], 50010);
    assert!(run(&db, a, &buy).unwrap()["error"].is_string());
    let l = run(&db, a, &json!({"studio":"list","id":p,"price":10000})).unwrap();
    let take = json!({"studio":"take","id":l["lots"][0]["id"],"price":10000});
    assert!(run(&db, a, &take).unwrap()["error"].is_string());
    assert_eq!(run(&db, b, &take).unwrap()["cash"], 90000);
    assert!(run(&db, b, &take).unwrap()["error"].is_string());
    assert_eq!(run(&db, a, &json!({})).unwrap()["cash"], 59710);
    assert!(db.own_pet(p, 7, 2).unwrap().is_some());
}

#[cfg(test)]
#[test]
fn premium_profile_and_rewards() {
    let db = Database::in_memory().unwrap();
    let w = Wallet { guild: 7, user: 1, name: "A", start: 700000 };
    let other = Wallet { user: 2, ..w };
    let edit = json!({"studio":"profile","rev":0,"bio":"Привет","color":"#abcdEF"});
    assert!(run(&db,w,&edit).unwrap()["error"].is_string());
    let buy = |rev| run(&db,w,&json!({"studio":"buy","id":50,"rev":rev,"price":49990})).unwrap();
    let first = buy(0);
    assert_eq!(first["months"],1);
    let mut edit = edit;
    edit["rev"] = json!(1);
    edit["favorite"] = json!(db.add_pet(7,2,"valera",0.,0).unwrap());
    assert!(run(&db,w,&edit).unwrap()["error"].is_string());
    edit["favorite"] = json!(0);
    assert_eq!(run(&db,w,&edit).unwrap()["profile"]["bio"],"Привет");
    let visit = json!({"studio":"visit","target":"1"});
    let guest = run(&db,other,&visit).unwrap();
    assert_eq!(guest["profile"]["color"],"#abcdEF");
    assert!(guest.get("visits").is_none());
    assert_eq!(run(&db,w,&json!({})).unwrap()["visits"],1);
    let second = buy(2);
    assert_eq!(second["closet"]["until"]["50"].as_i64().unwrap(),
        first["closet"]["until"]["50"].as_i64().unwrap()+2_592_000_000);
    for rev in 3..=12 {
        let view = buy(rev);
        for (threshold,id) in [(3,114),(6,214),(9,306),(12,404),(12,115),(12,215),(12,307)] {
            assert_eq!(view["closet"]["owned"].as_array().unwrap().contains(&json!(id)),rev>=threshold);
        }
    }
    db.lock().execute_batch("UPDATE closet44 SET data=json_set(data,'$.until.\"50\"',0); UPDATE receipts44 SET end=0 WHERE item=50;").unwrap();
    let expired = run(&db,other,&visit).unwrap();
    assert!(expired["profile"].is_null());
    assert_eq!(expired["souvenir"],true);
    assert_eq!(buy(13)["months"],13);
}

#[cfg(test)]
#[test]
fn showcase_rejects_duplicate_unearned_and_excess_pins() {
    let mut c = Connection::open_in_memory().unwrap();
    c.execute_batch("CREATE TABLE honors(g,u,i,claimed); CREATE TABLE display40(g,u,data);
        INSERT INTO honors VALUES(1,2,1,1),(1,2,2,1),(1,2,3,1),(1,2,4,1),(1,2,5,1),(1,2,6,1),(1,2,7,NULL);").unwrap();
    let tx = c.transaction().unwrap();
    let full = json!({"pins":[1,2,3,4,5,6],"role":2});
    assert!(showcase(&tx,1,2,&full,6).unwrap());
    assert!(!showcase(&tx,1,2,&full,3).unwrap());
    assert!(!showcase(&tx,1,2,&json!({"pins":[1,1]}),6).unwrap());
    assert!(!showcase(&tx,1,2,&json!({"pins":[7]}),6).unwrap());
    assert!(!valid_color("#123456;"));
}
