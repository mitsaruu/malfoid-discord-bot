use super::{capacity, Error, ENERGY};
use crate::{db::Wallet, pets, words, Data};
use rusqlite::{params, Connection};
use serde_json::{json, Value};

pub(super) struct Limits {
    pub sources: usize,
    pub days: i64,
    pub hands: i64,
    pub messages: i64,
}
impl Limits {
    pub fn new(cap: i64) -> Self {
        if cap > ENERGY {
            Self {
                sources: 5,
                days: 90,
                hands: 500,
                messages: 30,
            }
        } else {
            Self {
                sources: 1,
                days: 7,
                hands: 20,
                messages: 10,
            }
        }
    }
}

pub(super) fn parse(body: &Value) -> Result<Vec<String>, Error> {
    let invalid =
        Error::Invalid("Выберите от одного до пяти разных игровых источников без веб-поиска.");
    let items = match body.get("context") {
        None => return Ok(vec![]),
        Some(Value::String(s)) if s.is_empty() => return Ok(vec![]),
        Some(Value::Array(a)) if a.len() <= 5 => a.as_slice(),
        Some(v @ Value::String(_)) => std::slice::from_ref(v),
        _ => return Err(invalid),
    };
    if !items.is_empty() && body["web"] == true {
        return Err(invalid);
    }
    let mut keys = Vec::new();
    for item in items {
        let Some(key) = item.as_str() else {
            return Err(invalid);
        };
        if !matches!(
            key,
            "pets"
                | "exchange"
                | "forecasts"
                | "music"
                | "profile"
                | "market"
                | "bank"
                | "summon"
                | "tasks"
                | "trades"
                | "economy"
                | "words"
                | "poker"
                | "blackjack"
                | "durak"
                | "rocket"
                | "roulette"
                | "slots"
                | "mines"
                | "coinflip"
        ) || keys.iter().any(|k| k == key)
        {
            return Err(invalid);
        }
        keys.push(key.to_owned());
    }
    Ok(keys)
}

pub(super) fn snapshot(
    data: &Data,
    w: Wallet<'_>,
    keys: &[String],
    period_days: Option<i64>,
) -> Result<Value, Error> {
    let mut limits = Limits::new(capacity(&data.db.lock(), w.user)?);
    if keys.len() > limits.sources {
        return Err(Error::Invalid(
            "Доступен один источник, с Premium — до пяти.",
        ));
    }
    if let Some(days) = period_days {
        if !matches!(days, 7 | 30 | 90) || days > limits.days {
            return Err(Error::Invalid("Периоды 30 и 90 дней доступны с Premium."));
        }
        limits.days = days;
    }
    if keys.is_empty() {
        return Ok(Value::Null);
    }
    let mut result = json!({"days":limits.days});
    for key in keys {
        // Exchange acquires its own database lock.
        let position = if key == "exchange" {
            crate::exchange::snapshot(&data.db, &data.market, w)?
        } else {
            Value::Null
        };
        let c = data.db.lock();
        result[key] = source(&c, data, w, key, &limits, position)?;
    }
    Ok(result)
}

fn source(
    c: &Connection,
    data: &Data,
    w: Wallet<'_>,
    key: &str,
    l: &Limits,
    mut position: Value,
) -> Result<Value, Error> {
    let (g, u) = (w.guild as i64, w.user as i64);
    let premium = l.sources > 1;
    let since = crate::db::now() as i64 - l.days * 86400;
    let rows = |sql: &str| -> rusqlite::Result<Value> {
        let mut stmt = c.prepare(sql)?;
        let rows = stmt
            .query_map(
                rusqlite::params_from_iter([g, u, since].into_iter().take(stmt.parameter_count())),
                |r| {
                    serde_json::from_str::<Value>(&r.get::<_, String>(0)?)
                        .map_err(|_| rusqlite::Error::InvalidQuery)
                },
            )?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        Ok(Value::Array(rows))
    };
    Ok(match key {
        "exchange"=>{
            if premium {position["trades"]=rows("SELECT json_object('kind',kind,'at',at,'priceCents',price,'feeCents',fee,'pnlCents',pnl) FROM btc_log WHERE g=? AND u=? AND at>=? ORDER BY id DESC LIMIT 100")?}
            position
        }
        "music"=>rows("SELECT json_quote(substr(t.title,1,160)) FROM music_favorites f JOIN music_library_tracks t ON t.id=f.snapshot_id AND t.guild_id=f.guild_id WHERE f.guild_id=? AND f.user_id=? ORDER BY f.id DESC LIMIT 20")?,
        "forecasts"=>{
            let mut v=json!({"positions":rows("SELECT json_object('question',substr(json_extract(info,'$.question'),1,240),'outcome',substr(json_extract(info,'$.labels['||side||']'),1,120),'cost',cost,'shares',shares) FROM pm_positions WHERE guild=? AND user=? AND json_valid(info) AND side>=0 ORDER BY cost DESC LIMIT 20")?});
            if premium {v["history"]=rows("SELECT json_object('question',substr(question,1,200),'result',outcome,'coins',coins,'pnl',pnl,'at',stamp) FROM pm_log WHERE guild=? AND user=? AND stamp>=? ORDER BY id DESC LIMIT 50")?}
            v
        }
        "pets"=>{
            let b=crate::summon46::benefits(c,w.guild,w.user)?;
            let mut list=rows("SELECT json_object('species',species,'level',level,'active',inactive_since IS NULL,'count',count(*)) FROM pets WHERE guild_id=? AND user_id=? GROUP BY species,level,inactive_since IS NULL ORDER BY level DESC LIMIT 60")?;
            for pet in list.as_array_mut().unwrap(){
                if let Some(sp)=pet["species"].as_str().and_then(pets::find_species){
                    let level=pet["level"].as_i64().unwrap_or(1);
                    pet["species"]=json!(sp.name);
                    pet["rarity"]=json!(pets::rarity_of(sp).name);
                    pet["hourlyIfActive"]=json!(b.income(pets::income(sp,level)));
                    pet["feed"]=json!(b.feed(pets::feed_cost(sp,level)));
                }
            }
            list
        }
        "economy"=>{
            let mut v=json!({"wallet":rows("SELECT json_object('balance',balance) FROM economy WHERE guild_id=? AND user_id=?")?});
            if premium {v["daily"]=rows("SELECT json_array(date(stamp,'unixepoch','+3 hours'),sum(delta)) FROM coins40 WHERE g=? AND u=? AND stamp>=? GROUP BY date(stamp,'unixepoch','+3 hours') ORDER BY stamp DESC LIMIT 91")?}
            v
        }
        // Never call the mutating bank/quest screens to prepare an AI snapshot.
        // Include current holdings even if opened before the selected history window.
        "bank" => json!({
            "rating":c.query_row("SELECT coalesce((SELECT total FROM b46_score WHERE g=? AND u=? ORDER BY id DESC LIMIT 1),600)",[g,u],|r|r.get::<_,i64>(0))?,
            "lastPublishedRate":rows("SELECT json_object('at',ends,'basisPoints',rate) FROM b46_weeks
                WHERE g=? AND ends<=unixepoch() ORDER BY ends DESC LIMIT 1")?,
            "loans":rows("SELECT json_object('principal',n,'remainingPrincipal',rest,'rateBps',rate,'closed',closed)
                FROM b46_loans WHERE g=? AND u=? AND (closed IS NULL OR closed>=?) ORDER BY id DESC LIMIT 20")?,
            "savings":rows("SELECT json_object('bond',bond,'principal',n,'due',due,'interest',interest,'closed',closed,'paid',paid)
                FROM b46_savings WHERE g=? AND u=? AND (closed IS NULL OR closed>=?) ORDER BY id DESC LIMIT 30")?,
            "goals":rows("SELECT json_object('target',target,'saved',saved) FROM b46_goals WHERE g=? AND u=? ORDER BY id LIMIT 20")?
        }),
        "summon" => json!({
            "sparks":rows("SELECT json_quote(sparks) FROM v46_players WHERE g=? AND u=?")?,
            "banners":rows("SELECT json_object('banner',CASE banner WHEN 0 THEN 'character' ELSE 'wand' END,
                'untilFiveMax',90-five,'untilFourOrBetterMax',10-four,'guaranteed',guaranteed,'copies',copies,'level',level)
                FROM summon46_lines WHERE guild_id=? AND user_id=? ORDER BY banner")?,
            "draws":rows("SELECT json_object('banner',CASE banner WHEN 0 THEN 'character' ELSE 'wand' END,
                'count',count(*),'fiveStars',sum(reward<=3),'refunded',sum(refund))
                FROM summon46_draws WHERE guild_id=? AND user_id=? AND at>=? GROUP BY banner")?
        }),
        "tasks" => json!({
            "sparks":rows("SELECT json_quote(sparks) FROM v46_players WHERE g=? AND u=?")?,
            "completed":rows("SELECT json_object('weekly',period%2,'periodStartMSK',date((period/2)*86400,'unixepoch'),
                'count',count(*),'sparks',sum(amount)) FROM v46_claims WHERE g=? AND u=? AND at>=?
                GROUP BY period ORDER BY period DESC LIMIT 105")?,
            "prizes":rows("SELECT json_object('kind',kind,'count',count(*)) FROM v46_prizes
                WHERE g=? AND u=? AND at>=? GROUP BY kind")?
        }),
        // pet_trade_offers has no timestamp. Only report current offers to/from this user.
        "trades" => json!({
            "gifts":rows("SELECT json_object('incoming',target=?2,'level',lvl,'status',status,'at',stamp)
                FROM lots44 WHERE g=?1 AND target>0 AND (seller=?2 OR target=?2)
                AND (status='open' OR (status='sold' AND stamp>=?3)) ORDER BY stamp DESC LIMIT 50")?,
            "pending":rows("SELECT json_object('incoming',recipient=?2,'count',count(*))
                FROM pet_trade_offers WHERE guild=?1 AND (sender=?2 OR recipient=?2) AND status='pending'
                GROUP BY recipient=?2")?,
            "offers":rows("SELECT json_object('incoming',recipient=?2,'offeredLevel',offered_level,
                'requestedLevel',requested_level) FROM pet_trade_offers
                WHERE guild=?1 AND (sender=?2 OR recipient=?2) AND status='pending' ORDER BY id DESC LIMIT 30")?
        }),
        "market"=>json!({"sellerFeePercent":3,"myLots":rows("SELECT json_object('level',lvl,'price',price,'status',status,'fee',fee,'selling',seller=?2) FROM lots44 WHERE g=?1 AND target=0 AND (seller=?2 OR buyer=?2) AND (status='open' OR (status='sold' AND stamp>=?3)) ORDER BY stamp DESC LIMIT 50")?}),
        "profile"=>{
            let xp:i64=c.query_row("SELECT coalesce((SELECT xp FROM levels WHERE guild_id=? AND user_id=?),0)",[g,u],|r|r.get(0))?;
            let (level,done,total)=crate::levels::level_info(xp);
            json!({"xp":xp,"level":level,"untilNext":total-done,"claimed":rows("SELECT json_quote(i) FROM honors WHERE g=? AND u=? AND claimed IS NOT NULL AND i>=0")?})
        }
        "words"=>{
            let mut games=Vec::new();
            for lang in words::Lang::ALL {
                let today=words::today(data,lang);
                let mut stmt=c.prepare(&format!("SELECT day,answer,guesses FROM {} WHERE guild_id=?1 AND user_id=?2 AND day>=date(?3,'-'||?4||' days') AND day<?3 AND guesses<>'' ORDER BY day DESC",lang.table()))?;
                for game in stmt.query_map(params![g,u,today,l.days],|r|Ok(words::Game::from_row(lang,&r.get::<_,String>(0)?,r.get(1)?,&r.get::<_,String>(2)?)))? {
                    let game=game?;
                    if game.finished(){
                        games.push(json!({"language":lang.name(),"day":game.day,"answer":game.answer,"attempts":game.guesses.len(),"won":game.won()}));
                        if !premium {break}
                    }
                }
            }
            json!(games)
        }
        game=>{
            if c.query_row("SELECT EXISTS(SELECT 1 FROM game_journal WHERE guild=? AND user=? AND game=? AND closed IS NULL)",params![g,u,game],|r|r.get::<_,bool>(0))?{
                return Err(Error::Invalid("Дождитесь завершения активной партии."));
            }
            if game=="poker" && c.query_row("SELECT EXISTS(SELECT 1 FROM poker_private p WHERE g=? AND u=? AND hand IS NOT NULL
                AND NOT EXISTS(SELECT 1 FROM poker_review46 r WHERE r.g=p.g AND r.u=p.u AND r.hand_id=CAST(hand->'id' AS TEXT)))",
                params![g,u],|r|r.get::<_,bool>(0))? {
                return Err(Error::Invalid("Сначала завершите раздачу с ботами."));
            }
            let limit=if game=="poker"{l.hands}else if premium{100}else{1};
            let mut stmt=c.prepare("SELECT max(closed),sum(stake),sum(paid),kind,max(outcome),sum(CASE WHEN kind=0 THEN sum(stake) ELSE 0 END) OVER () FROM game_journal WHERE guild=? AND user=? AND (game=?3 OR (?3='poker' AND game='poker_bots')) AND closed>=?4 AND kind IN (0,2) GROUP BY game,round_key,kind ORDER BY max(closed) DESC,max(id) DESC LIMIT ?5")?;
            let mut history=Vec::new();
            let mut spent=0i64;
            let mut q=stmt.query(params![g,u,game,since,limit])?;
            while let Some(r)=q.next()?{
                spent=r.get(5)?;
                history.push(json!([r.get::<_,i64>(0)?,r.get::<_,i64>(1)?,r.get::<_,i64>(2)?,r.get::<_,i64>(3)?==2,r.get::<_,Option<i64>>(4)?]));
            }
            let mut value=json!({"spent":spent,"columns":["closed","stake","paid","practice","score"],"rounds":history});
            if game=="poker" {
                let count=if premium { 5 } else { 1 };
                value["recent_bot_reviews"]=rows(&format!("SELECT detail FROM poker_review46 WHERE g=? AND u=? AND at>=? ORDER BY at DESC,rowid DESC LIMIT {count}"))?;
            }
            value
        }
    })
}
