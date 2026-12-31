use crate::db::{Database, Wallet};
use crate::pets::{find_species, rarity_of, Species};
use rusqlite::{params, OptionalExtension};
use serde_json::{json, Value};

pub fn prepare(db: &Database) -> rusqlite::Result<()> {
    crate::pets46::prepare_cases(&db.lock())?;
    db.lock().execute_batch(
        "CREATE TABLE IF NOT EXISTS pet_trade_offers (
            id INTEGER PRIMARY KEY AUTOINCREMENT, guild INTEGER NOT NULL,
            sender INTEGER NOT NULL, recipient INTEGER NOT NULL,
            offered INTEGER NOT NULL, requested INTEGER NOT NULL,
            offered_species TEXT NOT NULL, requested_species TEXT NOT NULL,
            offered_level INTEGER NOT NULL, requested_level INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending'
         );
         CREATE INDEX IF NOT EXISTS pet_trade_guild_recent ON pet_trade_offers(guild, id DESC);",
    )
}

fn pet(species: &Species, level: i64, album: &std::collections::HashSet<String>) -> Value {
    if species.special() && !album.contains(species.key) {
        let rarity=rarity_of(species).name;
        return json!({"name":format!("{rarity} питомец"),"emoji":"?","rarity":species.rarity,
            "mask":crate::pets46::mask(species),"hidden":true,"rarity_name":rarity,"level":level});
    }
    json!({"key":species.key,"name":species.name,"emoji":species.emoji,"rarity":species.rarity,
        "rarity_name":rarity_of(species).name,"level":level})
}

// Only the public, currently worn nickname appearance is returned. No private closet fields
// or stale Premium nickname colour escape to the trade participant list.
pub(crate) fn member_style(closet: &Value, role: Option<i64>, premium: bool, now_ms: i64) -> (String, bool) {
    const ROLE_HUES: [&str; 28] = [
        "#8cdebb","#8dc4ff","#c6a4ff","#ff9d99","#8cdebb","#ecc37a","#8dc4ff","#8cdebb","#ff9ed6",
        "#a6e6c6","#ffe2a4","#ffa3bb","#ffd788","#a6e6c6","#b193ff","#ffdf84",
        "#6bd9a7","#728cef","#d79741","#e49632","#50bd56","#a4ed6c","#6cabb5","#b78dda","#5ab5ce","#63ba94","#ae7ee0","#d39b55"
    ];
    let chosen=closet["style"][3].as_i64().unwrap_or(30);
    let entitled=chosen==30 || (chosen==34 && premium) || (chosen!=34 && (
        closet["owned"].as_array().is_some_and(|a|a.contains(&json!(chosen))) ||
        closet["until"][chosen.to_string()].as_i64().is_some_and(|end|end>now_ms)
    ));
    let title=if entitled && crate::styles46::slot(chosen)==Some(3){chosen}else{30};
    let glow=premium||matches!(title,34|402|404)||(title==30&&matches!(role,Some(5|8|10|21)));
    let custom=closet["color"].as_str().filter(|color|premium && color.len()==7 && color.starts_with('#')&&color.as_bytes()[1..].iter().all(|b|b.is_ascii_hexdigit()));
    let title_hue=match title {
        30=>role.and_then(|n|usize::try_from(n).ok()).and_then(|n|ROLE_HUES.get(n).copied()).map(str::to_owned),
        31=>Some("#8deaca".into()),32=>Some("#cdbaff".into()),33=>Some("#ffcb8a".into()),34=>Some("#f2b1ff".into()),
        _=>crate::styles46::visible(&json!([title]))[0][2].as_str().map(str::to_owned),
    };
    (custom.map(str::to_owned).or(title_hue).unwrap_or_else(||if premium{"#bfb0ff".into()}else{"#e2efe9".into()}),glow)
}

pub fn list(db: &Database, wallet: Wallet<'_>) -> rusqlite::Result<Value> {
    let connection = db.lock();
    let mut query=connection.prepare("SELECT species FROM pet_album WHERE guild_id=? AND user_id=?")?;
    let album=query.query_map([wallet.guild as i64,wallet.user as i64],|r|r.get::<_,String>(0))?
        .collect::<rusqlite::Result<std::collections::HashSet<_>>>()?;
    let now_ms=(crate::db::now() as i64)*1000;
    let mut query=connection.prepare("SELECT e.user_id,e.name,l.xp,EXISTS(SELECT 1 FROM receipts44
        WHERE g=e.guild_id AND u=e.user_id AND item=50 AND end>?2),c.data,h.i
        FROM economy e LEFT JOIN levels l ON l.guild_id=e.guild_id AND l.user_id=e.user_id
        LEFT JOIN closet44 c ON c.g=e.guild_id AND c.u=e.user_id
        LEFT JOIN display40 d ON d.g=e.guild_id AND d.u=e.user_id
        LEFT JOIN honors h ON h.g=e.guild_id AND h.u=e.user_id AND h.claimed IS NOT NULL
          AND h.i=CASE WHEN json_valid(d.data) THEN json_extract(d.data,'$.role') ELSE NULL END
        WHERE e.guild_id=?1 ORDER BY e.name")?;
    let members=query.query_map([wallet.guild as i64,now_ms],|r|{
        let premium=r.get::<_,bool>(3)?;
        let closet=r.get::<_,Option<String>>(4)?.and_then(|raw|serde_json::from_str::<Value>(&raw).ok()).unwrap_or_default();
        let (color,glow)=member_style(&closet,r.get::<_,Option<i64>>(5)?,premium,now_ms);
        Ok(json!({"id":(r.get::<_,i64>(0)? as u64).to_string(),"name":r.get::<_,Option<String>>(1)?,
          "level":crate::levels::level_info(r.get::<_,Option<i64>>(2)?.unwrap_or(0)).0,
          "premium":premium,"display_color":color,"glow":glow}))
    })?.collect::<rusqlite::Result<Vec<_>>>()?;
    let mut offers = connection.prepare(
        "SELECT t.id, t.sender, t.recipient, a.name, b.name, t.offered_species, t.requested_species,
                t.offered_level, t.requested_level, t.status
         FROM pet_trade_offers t
         LEFT JOIN economy a ON a.guild_id=t.guild AND a.user_id=t.sender
         LEFT JOIN economy b ON b.guild_id=t.guild AND b.user_id=t.recipient
         WHERE t.guild=?1 AND (t.status='pending' OR t.sender=?2 OR t.recipient=?2)
         ORDER BY (t.status='pending') DESC, t.id DESC LIMIT 200",
    )?;
    let rows = offers.query_map(params![wallet.guild as i64, wallet.user as i64], |r| {
        let offered = r.get::<_, String>(5)?;
        let requested = r.get::<_, String>(6)?;
        Ok(json!({
            "id": r.get::<_,i64>(0)?.to_string(),
            "sender": (r.get::<_,i64>(1)? as u64).to_string(),
            "recipient": (r.get::<_,i64>(2)? as u64).to_string(),
            "sender_name": r.get::<_,Option<String>>(3)?.unwrap_or_else(|| "Участник".into()),
            "recipient_name": r.get::<_,Option<String>>(4)?.unwrap_or_else(|| "Участник".into()),
            "offered": find_species(&offered).map(|s| pet(s, r.get(7).unwrap_or(1),&album)),
            "requested": find_species(&requested).map(|s| pet(s, r.get(8).unwrap_or(1),&album)),
            "status": r.get::<_,String>(9)?,
        }))
    })?.collect::<rusqlite::Result<Vec<_>>>()?;
    let mut inventory = connection.prepare(
        "SELECT p.id,p.user_id,p.species,p.level,e.name FROM pets p
         LEFT JOIN economy e ON e.guild_id=p.guild_id AND e.user_id=p.user_id
         WHERE p.guild_id=?1 AND NOT EXISTS(SELECT 1 FROM v46_bound WHERE pet=p.id)
         AND NOT EXISTS(SELECT 1 FROM lots44 WHERE pet=p.id AND status='open')
         AND NOT EXISTS(SELECT 1 FROM b46_loans WHERE g=p.guild_id AND u=p.user_id AND product='pet:'||p.id AND closed IS NULL)
         AND NOT EXISTS(SELECT 1 FROM game_favorites WHERE guild=p.guild_id AND user=p.user_id AND kind='pets' AND item=CAST(p.id AS TEXT))
         ORDER BY p.user_id,p.id",
    )?;
    let pets = inventory.query_map([wallet.guild as i64], |r| {
        let level = r.get(3)?;
        let Some(species) = find_species(&r.get::<_, String>(2)?) else { return Ok(None); };
        Ok(Some(json!({"id":r.get::<_,i64>(0)?.to_string(),"owner":(r.get::<_,i64>(1)? as u64).to_string(),
            "name":r.get::<_,Option<String>>(4)?.unwrap_or_else(|| "Участник".into()),"pet":pet(species, level,&album)})))
    })?.collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(json!({"viewer":wallet.user.to_string(),"members":members,"offers":rows,"pets":pets.into_iter().flatten().collect::<Vec<_>>()}))
}

fn unavailable(c:&rusqlite::Connection,g:u64,u:u64,id:i64)->rusqlite::Result<bool>{
    if crate::profile::protected(c,g,u,id)? { return Ok(true); }
    c.query_row("SELECT EXISTS(SELECT 1 FROM v46_bound WHERE g=?1 AND u=?2 AND pet=?3
        UNION ALL SELECT 1 FROM b46_loans WHERE g=?1 AND u=?2 AND product='pet:'||?3 AND closed IS NULL)",
        params![g as i64,u as i64,id],|r|r.get(0))
}

pub fn create(db: &Database, wallet: Wallet<'_>, offered: i64, requested: i64) -> rusqlite::Result<Result<(), &'static str>> {
    db.transaction(|tx| {
        let Some(give) = Database::own_pet_on(tx, offered, wallet.guild, wallet.user)? else {
            return Ok(Err("Предложить можно только своего питомца."));
        };
        let recipient: Option<i64> = tx.query_row("SELECT user_id FROM pets WHERE id=?1 AND guild_id=?2",
            params![requested, wallet.guild as i64], |r| r.get(0)).optional()?;
        let Some(recipient) = recipient.filter(|id| *id != wallet.user as i64) else {
            return Ok(Err("Выбери питомца другого участника сервера."));
        };
        let Some(want) = Database::own_pet_on(tx, requested, wallet.guild, recipient as u64)? else {
            return Ok(Err("Питомец больше недоступен."));
        };
        if !crate::studio::eligible(tx,wallet.guild as i64,wallet.user as i64)?||!crate::studio::eligible(tx,wallet.guild as i64,recipient)? {return Ok(Err("Обоим нужен уровень 10 или 50 000 заработанных монет."))}
        if crate::studio::busy(tx,offered)?||crate::studio::busy(tx,requested)?{return Ok(Err("Сначала сними лот с рынка."))}
        if unavailable(tx,wallet.guild,wallet.user,offered)? || unavailable(tx,wallet.guild,recipient as u64,requested)? {
            return Ok(Err("Питомец привязан, защищён или находится в залоге."));
        }
        let (open, duplicate): (i64, bool) = tx.query_row(
            "SELECT COUNT(*), COALESCE(MAX(offered=?3 AND requested=?4 AND recipient=?5),0)
             FROM pet_trade_offers WHERE guild=?1 AND sender=?2 AND status='pending'",
            params![wallet.guild as i64, wallet.user as i64, offered, requested, recipient],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )?;
        if duplicate { return Ok(Ok(())); }
        if open >= 10 { return Ok(Err("Сначала закрой одно из десяти открытых предложений.")); }
        wallet.open(tx)?;
        tx.execute(
            "INSERT INTO pet_trade_offers(guild,sender,recipient,offered,requested,offered_species,requested_species,offered_level,requested_level)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)",
            params![wallet.guild as i64,wallet.user as i64,recipient,offered,requested,give.species,want.species,give.level,want.level],
        )?;
        Ok(Ok(()))
    })
}

pub fn resolve(db: &Database, wallet: Wallet<'_>, id: i64, action: &str) -> rusqlite::Result<Result<(), &'static str>> {
    db.transaction(|tx| {
        let offer = tx.query_row(
            "SELECT sender,recipient,offered,requested,offered_level,requested_level,status
             FROM pet_trade_offers WHERE id=?1 AND guild=?2",
            params![id,wallet.guild as i64],
            |r| Ok((r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?,r.get::<_,i64>(3)?,
                r.get::<_,i64>(4)?,r.get::<_,i64>(5)?,r.get::<_,String>(6)?)),
        ).optional()?;
        let Some((sender, recipient, give, want, give_level, want_level, status)) = offer else {
            return Ok(Err("Предложение не найдено."));
        };
        let mut next = match action {
            "accept" if wallet.user as i64 == recipient => "accepted",
            "reject" if wallet.user as i64 == recipient => "rejected",
            "cancel" if wallet.user as i64 == sender => "cancelled",
            _ => return Ok(Err("Это действие недоступно.")),
        };
        if status == next { return Ok(Ok(())); }
        if status != "pending" { return Ok(Err("Предложение уже закрыто.")); }
        if next == "accepted" {
            if crate::studio::busy(tx,give)?||crate::studio::busy(tx,want)?||!crate::studio::eligible(tx,wallet.guild as i64,sender)?||!crate::studio::eligible(tx,wallet.guild as i64,recipient)?{return Ok(Err("Проверь доступ к трейдам и активные лоты."))}
            if unavailable(tx,wallet.guild,sender as u64,give)? || unavailable(tx,wallet.guild,recipient as u64,want)? {
                return Ok(Err("Питомец привязан, защищён или находится в залоге."));
            }
            let first = Database::own_pet_on(tx, give, wallet.guild, sender as u64)?;
            let second = Database::own_pet_on(tx, want, wallet.guild, recipient as u64)?;
            if first.is_none_or(|pet| pet.level != give_level)
                || second.is_none_or(|pet| pet.level != want_level)
                || !Database::swap_pets_on(tx, wallet.guild, (give,sender as u64), (want,recipient as u64))? {
                next = "expired";
            }
        }
        tx.execute("UPDATE pet_trade_offers SET status=?2 WHERE id=?1", params![id,next])?;
        if next == "expired" { return Ok(Err("Владелец или уровень питомца изменился.")); }
        Ok(Ok(()))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trade_member_appearance_uses_only_worn_and_current_entitlements() {
        let premium=json!({"style":[0,10,20,34],"color":"#d7aaff","until":{"50":2000}});
        assert_eq!(member_style(&premium,None,true,1000),("#d7aaff".into(),true));
        assert_eq!(member_style(&premium,None,false,2001),("#e2efe9".into(),false));
        let legacy=json!({"style":[0,10,20,31],"owned":[31],"color":"url(evil)"});
        assert_eq!(member_style(&legacy,None,false,1000),("#8deaca".into(),false));
        let earned=json!({"style":[0,10,20,402],"owned":[402]});
        assert_eq!(member_style(&earned,None,false,1000),("#dcbbff".into(),true));
        assert_eq!(member_style(&json!({"style":[0,10,20,402]}),Some(8),false,1000),("#ff9ed6".into(),true));
    }
    #[test]
    fn trade_member_metadata_respects_receipt_expiry_and_guild() {
        let db=Database::in_memory().unwrap();let now=(crate::db::now() as i64)*1000;
        {
            let c=db.lock();c.execute("INSERT INTO economy(guild_id,user_id,name,balance,last_work) VALUES(7,1,'Dots',100,0),(7,2,'Vega',100,0),(8,3,'Other guild',100,0)",[]).unwrap();
            c.execute("INSERT INTO closet44 VALUES(7,1,?),(7,2,?)",params![json!({"style":[0,10,20,34],"color":"#d7aaff","bio":"private"}).to_string(),json!({"style":[0,10,20,31],"owned":[31],"color":"#ff0000"}).to_string()]).unwrap();
            c.execute("INSERT INTO receipts44 VALUES(7,1,50,1,0,0,?),(7,2,50,1,0,0,?)",params![now+86400000,now-1000]).unwrap();
        }
        let data=list(&db,Wallet{guild:7,user:1,name:"Dots",start:0}).unwrap();let members=data["members"].as_array().unwrap();
        assert_eq!(members.len(),2);assert_eq!(members[0]["premium"],true);assert_eq!(members[0]["display_color"],"#d7aaff");assert!(members[0]["bio"].is_null());
        assert_eq!(members[1]["premium"],false);assert_eq!(members[1]["display_color"],"#8deaca");
    }

    #[test]
    fn hidden_species_have_distinct_masks_per_viewer() {
        let db=Database::in_memory().unwrap();
        let viewer=Wallet{guild:7,user:1,name:"А",start:0};
        for key in ["stellochka","onyx","huang"] {db.add_pet(7,2,key,1.0,0).unwrap();}
        let rows=list(&db,viewer).unwrap();
        for (i,key) in ["secret1","secret2","beyond"].iter().enumerate(){
            let p=&rows["pets"][i]["pet"];
            assert!(p["key"].is_null());
            assert_eq!(p["mask"],*key);
        }
        let owner=list(&db,Wallet{user:2,..viewer}).unwrap();
        assert_eq!(owner["pets"][1]["pet"]["key"],"onyx");
    }

    #[test]
    fn two_players_swap_once_and_others_cannot_accept() {
        let db = Database::in_memory().unwrap();
        let a = Wallet { guild: 7, user: 1, name: "Оля", start: 500 };
        let b = Wallet { user: 2, name: "Иван", ..a };
        db.lock().execute("INSERT INTO progress44(g,u,earned) VALUES(7,1,50000),(7,2,50000)",[]).unwrap();
        let give = db.add_pet(7, 1, "valera", 0.0, 0).unwrap();
        let want = db.add_pet(7, 2, "vasily", 0.0, 0).unwrap();
        create(&db, a, give, want).unwrap().unwrap();
        create(&db, a, give, want).unwrap().unwrap();
        let data = list(&db, b).unwrap();
        assert_eq!(data["offers"].as_array().unwrap().len(), 1);
        let id = data["offers"][0]["id"].as_str().unwrap().parse().unwrap();
        assert!(resolve(&db, a, id, "accept").unwrap().is_err());
        assert!(resolve(&db, Wallet { guild: 8, ..b }, id, "accept").unwrap().is_err());
        std::thread::scope(|s| {
            let first = s.spawn(|| resolve(&db, b, id, "accept").unwrap().unwrap());
            resolve(&db, b, id, "accept").unwrap().unwrap();
            first.join().unwrap();
        });
        assert!(db.own_pet(give, 7, 2).unwrap().is_some());
        assert!(db.own_pet(want, 7, 1).unwrap().is_some());
        assert_eq!(list(&db, a).unwrap()["offers"][0]["status"], "accepted");
    }
}
