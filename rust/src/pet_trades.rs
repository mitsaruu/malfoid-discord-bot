use crate::db::{Database, Wallet};
use crate::pets::{find_species, rarity_of, Species};
use rusqlite::{params, OptionalExtension};
use serde_json::{json, Value};

pub fn prepare(db: &Database) -> rusqlite::Result<()> {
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

fn pet(species: &Species, level: i64) -> Value {
    if species.rarity == "secret" {
        return json!({"name":"Секретный питомец","emoji":"?","rarity":"secret","rarity_name":"Секретный","level":level});
    }
    json!({"key":species.key,"name":species.name,"emoji":species.emoji,"rarity":species.rarity,
        "rarity_name":rarity_of(species).name,"level":level})
}

pub fn list(db: &Database, wallet: Wallet<'_>) -> rusqlite::Result<Value> {
    let connection = db.lock();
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
            "offered": find_species(&offered).map(|s| pet(s, r.get(7).unwrap_or(1))),
            "requested": find_species(&requested).map(|s| pet(s, r.get(8).unwrap_or(1))),
            "status": r.get::<_,String>(9)?,
        }))
    })?.collect::<rusqlite::Result<Vec<_>>>()?;
    let mut inventory = connection.prepare(
        "SELECT p.id,p.user_id,p.species,p.level,e.name FROM pets p
         LEFT JOIN economy e ON e.guild_id=p.guild_id AND e.user_id=p.user_id
         WHERE p.guild_id=?1 ORDER BY p.user_id,p.id",
    )?;
    let pets = inventory.query_map([wallet.guild as i64], |r| {
        let level = r.get(3)?;
        let Some(species) = find_species(&r.get::<_, String>(2)?) else { return Ok(None); };
        Ok(Some(json!({"id":r.get::<_,i64>(0)?.to_string(),"owner":(r.get::<_,i64>(1)? as u64).to_string(),
            "name":r.get::<_,Option<String>>(4)?.unwrap_or_else(|| "Участник".into()),"pet":pet(species, level)})))
    })?.collect::<rusqlite::Result<Vec<_>>>()?;
    Ok(json!({"viewer":wallet.user.to_string(),"offers":rows,"pets":pets.into_iter().flatten().collect::<Vec<_>>()}))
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
