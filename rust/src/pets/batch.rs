use super::*;
use crate::pets46;

pub(crate) struct BatchOptions {
    pub count: i64,
    pub fast: bool,
    pub finish: bool,
}
impl Default for BatchOptions {
    fn default() -> Self {
        Self {
            count: 1,
            fast: false,
            finish: false,
        }
    }
}
pub(crate) struct Batch {
    pub items: Vec<(&'static Species, bool)>,
    pub balance: i64,
    pub pending: bool,
}

// Requests point to the first opening. Each line records its own draw, price and
// newly minted pet, even if the pet has since left the inventory.
pub(crate) fn buy_cases(
    database: &Database,
    wallet: Wallet<'_>,
    face: &str,
    settings: &PetSettings,
    kind: Case,
    request: Option<CaseRequest<'_>>,
    options: BatchOptions,
) -> rusqlite::Result<Result<Batch, String>> {
    let BatchOptions {
        count,
        fast,
        finish,
    } = options;
    if !(1..=10).contains(&count) {
        return Ok(Err("Выбери от 1 до 10 кейсов.".into()));
    }
    let (g, u) = (wallet.guild as i64, wallet.user as i64);
    database.transaction(|tx| {
        if let Some(req)=request {
            let previous:Option<(String,i64,String)>=tx.query_row(
                "SELECT r.case_key,r.opening_id,o.species FROM case_opening_requests r
                JOIN case_openings o ON o.id=r.opening_id
                WHERE r.guild_id=? AND r.user_id=? AND r.request_id=?",
                params![g,u,req.id],|r|Ok((r.get(0)?,r.get(1)?,r.get(2)?))).optional()?;
            if let Some((key,first,legacy))=previous {
                let mut stmt=tx.prepare("SELECT o.species,b.opening,b.pet,b.price,b.fast,b.keep,b.done,
                    coalesce(t.at,0)>=unixepoch()-900 FROM case_items46 b
                    JOIN case_openings o ON o.id=b.opening LEFT JOIN v46_case_time t ON t.opening=b.opening
                    WHERE b.first_id=? AND o.guild_id=? AND o.user_id=? ORDER BY b.opening")?;
                let rows=stmt.query_map([first,g,u],|r|Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?,
                    r.get::<_,i64>(2)?,r.get::<_,i64>(3)?,r.get::<_,bool>(4)?,r.get::<_,i64>(5)?,
                    r.get::<_,i64>(6)?,r.get::<_,bool>(7)?)))?.collect::<rusqlite::Result<Vec<_>>>()?;
                if key!=kind.key() || count!=rows.len().max(1) as i64 || (rows.is_empty() && fast) ||
                    rows.iter().any(|r|r.3!=req.price||r.4!=fast) {
                    return Ok(Err("Номер операции уже использован для другого заказа.".into()));
                }
                let mut items=Vec::new();
                let mut pending=false;
                if rows.is_empty() {
                    items.push((find_species(&legacy).ok_or(rusqlite::Error::InvalidQuery)?,false));
                }
                for (key,opening,id,_,_,keep,done,fresh) in rows {
                    let pet=find_species(&key).ok_or(rusqlite::Error::InvalidQuery)?;
                    let mut recycled=done==2;
                    if keep>0 && done==0 {
                        if finish {
                            recycled=fresh && pets46::auto_copy(tx,wallet,pet,id,keep)?;
                            tx.execute("UPDATE case_items46 SET done=? WHERE opening=?",
                                [if recycled {2} else {1},opening])?;
                        } else {pending|=fresh;}
                    }
                    items.push((pet,recycled));
                }
                return Ok(Ok(Batch{items,balance:wallet.open(tx)?.0,pending}));
            }
        }
        if finish {return Ok(Err("Открытие не найдено.".into()));}
        let price=settings.case_prices[kind as usize];
        if price<=0 || request.is_some_and(|r|r.price!=price) {
            return Ok(Err("Цена кейса изменилась. Проверь новую цену.".into()));
        }
        if (count>1 || fast) && !crate::v46::premium(tx,wallet.guild,wallet.user)? {
            return Ok(Err("Для этой операции нужен Premium.".into()));
        }
        let Some(cost)=price.checked_mul(count) else {return Ok(Err("Проверь цену.".into()));};
        let cap=pets46::capacity(tx,wallet.guild,wallet.user,settings.max_pets)?;
        if Database::pet_count_on(tx,wallet.guild,wallet.user)?>cap-count {
            return Ok(Err("Освободи места на складе.".into()));
        }
        let balance=wallet.open(tx)?.0;
        if balance<cost {return Ok(Err(insufficient_money(balance,cost,"стоимость открытия")));}
        let auto=pets46::auto_settings(tx,wallet)?;
        let mut items=Vec::new();
        let mut first=0;
        let mut pending=false;
        let mut rng=rand::rng();
        tx.execute_batch("SAVEPOINT case_batch")?;
        for _ in 0..count {
            let species=pets46::roll(tx,wallet,kind,rng.random_range(0.0..100.0),rng.random_range(0..usize::MAX))?;
            let (opening,_,pet)=match buy_pet(tx,wallet,face,kind,species,price,settings.max_pets)? {
                Ok(v)=>v, Err(e)=>{
                    tx.execute_batch("ROLLBACK TO case_batch; RELEASE case_batch")?;
                    return Ok(Err(e));
                }
            };
            pets46::record(tx,wallet,kind,species)?;
            if first==0 {first=opening;}
            let keep=pets46::keep_count(&auto,species);
            pending|=keep>0;
            tx.execute("INSERT INTO case_items46(opening,first_id,pet,price,fast,keep) VALUES(?,?,?,?,?,?)",
                params![opening,first,pet,price,fast,keep])?;
            items.push((species,false));
        }
        if let Some(req)=request {
            tx.execute("INSERT INTO case_opening_requests(guild_id,user_id,request_id,case_key,opening_id)
                VALUES(?,?,?,?,?)",params![g,u,req.id,kind.key(),first])?;
        }
        pets46::settle_discoveries(tx,wallet)?;
        tx.execute_batch("RELEASE case_batch")?;
        Ok(Ok(Batch{items,balance:wallet.open(tx)?.0,pending}))
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn premium_batch_is_atomic_and_replays_after_expiry() -> rusqlite::Result<()> {
        let db = Database::in_memory()?;
        let w = Wallet {
            guild: 7,
            user: 42,
            name: "Alex",
            start: 15000,
        };
        let mut settings = PetSettings::load(&crate::config::Settings::default());
        let open = |settings: &PetSettings, count| {
            buy_cases(
                &db,
                w,
                "",
                settings,
                Case::Cheap,
                Some(CaseRequest {
                    id: "batch",
                    price: 1500,
                }),
                BatchOptions {
                    count,
                    fast: true,
                    finish: false,
                },
            )
        };
        assert!(open(&settings, 10)?.is_err());
        db.lock().execute(
            "INSERT INTO receipts44(g,u,item,end) VALUES(7,42,50,unixepoch()*1000+60000)",
            [],
        )?;
        settings.max_pets = 9;
        assert!(open(&settings, 10)?.is_err());
        assert_eq!(w.open(&db.lock())?.0, 15000);
        assert!(db.user_pets(7, 42)?.is_empty());
        settings.max_pets = 10;
        db.lock()
            .execute("INSERT INTO v46_pity VALUES(7,42,'cheap',19,0)", [])?;
        let result = open(&settings, 10)?.ok().unwrap();
        assert!(result.items[0].0.tier() >= 2);
        db.lock().execute("DELETE FROM receipts44", [])?;
        assert!(open(&settings, 1)?.is_err());
        let replay = open(&settings, 10)?.ok().unwrap();
        assert_eq!(replay.balance, result.balance);
        let keys = |b: &Batch| b.items.iter().map(|p| p.0.key).collect::<Vec<_>>();
        assert_eq!(keys(&replay), keys(&result));
        assert_eq!(db.user_pets(7, 42)?.len(), 10);
        Ok(())
    }
}
