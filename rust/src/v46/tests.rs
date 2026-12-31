use super::*;
fn wallet() -> Wallet<'static> {
    Wallet {
        guild: 12,
        user: 31,
        name: "Игрок",
        start: 500,
    }
}
const MON: i64 = (4 + 7 * 2950) * 86400 - 10800;
fn all(tx: &Transaction, w: Wallet, now: i64) -> Result<()> {
    for (kind, item) in [
        ("look", "night"),
        ("look", "library"),
        ("bonus", "day"),
        ("word", "ru"),
        ("word", "de"),
        ("period", "7"),
        ("period", "30"),
        ("species", "frog"),
        ("species", "gena"),
        ("species", "tolik"),
    ] {
        quests::record(tx, w, now, kind, item)?;
    }
    Ok(())
}
#[test]
fn full_week_does_not_require_spending_or_an_open_tasks_tab() {
    let db = Database::in_memory().unwrap();
    db.transaction(|tx| {
        let w = wallet();
        w.open(tx)?;
        for d in 0..7 {
            all(tx, w, MON + d * 86400)?;
            all(tx, w, MON + d * 86400 + 60)?;
        }
        assert_eq!(sparks(tx, w)?, 330);
        assert_eq!(w.open(tx)?.0, 500 + 1000 + 5000 + 30000);
        assert_eq!(
            tx.query_row("SELECT count(*) FROM v46_claims", [], |r| r
                .get::<_, i64>(0))?,
            24
        );
        assert_eq!(
            tx.query_row(
                "SELECT count(*) FROM v46_prizes WHERE kind='day'",
                [],
                |r| r.get::<_, i64>(0)
            )?,
            7
        );
        let other = Wallet { guild: 33, ..w };
        other.open(tx)?;
        all(tx, other, MON + 7 * 86400 - 1)?;
        assert_eq!(sparks(tx, other)?, 150);
        all(tx, other, MON + 7 * 86400)?;
        assert_eq!(sparks(tx, other)?, 180);
        Ok(())
    })
    .unwrap()
}
#[test]
fn neither_duplicates_nor_client_counters_generate_rewards() {
    let db = Database::in_memory().unwrap();
    db.transaction(|tx| {
        let w = wallet();
        for _ in 0..5 {
            quests::record(tx, w, MON, "practice", "only-one")?;
        }
        assert_eq!(sparks(tx, w)?, 0);
        quests::record(tx, w, MON, "practice", "second")?;
        assert_eq!(sparks(tx, w)?, 10);
        assert_eq!(
            tx.query_row("SELECT count(*) FROM economy", [], |r| r.get::<_, i64>(0))?,
            0
        );
        Ok(())
    })
    .unwrap()
}

#[test]
fn tasks_claims_share_slash_cooldowns_and_request_idempotency() -> Result<()> {
    let db = Database::in_memory()?;
    let settings=crate::economy::EconomySettings::load(&crate::config::Settings::default());
    let w=wallet();
    let now=crate::db::now();
    let date=chrono::DateTime::from_timestamp(now as i64,0).unwrap().with_timezone(&settings.timezone).date_naive();
    let state=|w|request(&db,w,&settings,&json!({"section":"tasks","action":"state"}));
    let initial=state(w)?;
    assert_eq!(initial["bonus"],false);
    assert_eq!(initial["work_bonus"],0);
    assert!(initial["work_last"].is_null());
    assert!(initial["work"].as_i64().unwrap()<=initial["server_now"].as_i64().unwrap());
    let daily=json!({"section":"tasks","action":"daily","request_id":"test-daily-claim-0001"});
    let claimed=request(&db,w,&settings,&daily)?;
    assert_eq!(claimed["bonus"],true);
    assert_eq!(claimed["earned"],settings.daily_reward(1));
    assert_eq!(claimed["coins"],w.start+settings.daily_reward(1));
    assert_eq!(request(&db,w,&settings,&daily)?["coins"],claimed["coins"]);
    // Same shared helper used by /daily, not a second grant.
    db.transaction(|tx|{assert!(crate::economy::daily_on(tx,w,&settings,date,now)?.is_err());Ok(())})?;
    db.transaction(|tx|{crate::economy::credit_regular_income(tx,w,1400,now)?;Ok(())})?;
    assert_eq!(state(w)?["work_bonus"],10);
    let work=json!({"section":"tasks","action":"work","request_id":"test-work-claim-0001"});
    let earned=request(&db,w,&settings,&work)?;
    assert!(earned["earned"].as_i64().unwrap()>=settings.work_min+10);
    assert_eq!(earned["work_last"]["total"],earned["earned"]);
    assert!(earned["work_last"]["job"].as_str().is_some_and(|job|!job.is_empty()));
    assert_eq!(state(w)?["work_last"],earned["work_last"]);
    {let c=db.lock();prepare(&c)?;} // idempotent migration/startup preserves the receipt.
    assert_eq!(state(w)?["work_last"],earned["work_last"]);
    assert!(earned["work"].as_i64().unwrap()>earned["server_now"].as_i64().unwrap());
    assert_eq!(request(&db,w,&settings,&work)?["coins"],earned["coins"]);
    db.transaction(|tx|{assert!(crate::economy::work_on(tx,w,settings.work_min,now,settings.work_cooldown)?.is_err());Ok(())})?;
    assert_eq!(state(w)?["coins"],earned["coins"]);
    // Reverse direction: slash helper claimed first; miniapp state must now be locked.
    let other=Wallet{user:w.user+1,..w};
    db.transaction(|tx|{
        let _=crate::economy::daily_on(tx,other,&settings,date,now)?.unwrap();
        let _=crate::economy::work_on(tx,other,settings.work_min,now,settings.work_cooldown)?.unwrap();
        Ok(())
    })?;
    let slash=state(other)?;
    assert_eq!(slash["bonus"],true);
    assert_eq!(slash["work_last"]["total"],settings.work_min);
    assert!(slash["work_last"]["job"].as_str().is_some());
    assert!(slash["work"].as_i64().unwrap()>=now.ceil() as i64+settings.work_cooldown);
    assert!(request(&db,other,&settings,&daily)?["error"].is_string());
    assert!(request(&db,other,&settings,&work)?["error"].is_string());
    assert_eq!(state(other)?["coins"],slash["coins"]);
    let legacy=Wallet{user:w.user+2,..w};
    assert!(state(legacy)?["work_last"].is_null());
    db.transaction(|tx|{log(tx,legacy,"coins",380,"Подработка")?;Ok(())})?;
    assert_eq!(state(legacy)?["work_last"],json!({"job":"Подработка","total":380}));
    Ok(())
}
