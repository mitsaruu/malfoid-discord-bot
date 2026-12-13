use super::*;
fn wallet(user: u64) -> Wallet<'static> {
    Wallet {
        guild: 1,
        user,
        name: "test",
        start: 10000,
    }
}
fn info() -> Value {
    json!({"id":"example","question":"Test?","labels":["Да","Нет"],"end":db::now() as i64+999})
}
fn quote() -> Quote {
    Quote {
        open: true,
        at: db::now(),
        ask: [400000, 620000],
        bid: [380000, 600000],
    }
}
fn order(n: i64) -> Value {
    json!({"request":format!("malfoid-market-request-{n}"),"side":0,"price":400000,"amount":1000})
}
fn state(db: &Database, u: u64) -> Value {
    account(db, wallet(u), "state", &Value::Null)
        .unwrap()
        .unwrap()
}
fn go(db: &Database, u: u64, b: &Value, buy: bool) -> Value {
    db.transaction(|tx| trade(tx, wallet(u), &info(), quote(), b, buy))
        .unwrap()
        .unwrap()
}
fn resolve(db: &Database, a: i64, b: i64) {
    let row = json!({"status":"resolved","condition_id":"example","payouts":[a,b]});
    db.transaction(|tx| settle(tx, "example", &row)).unwrap();
}
#[test]
fn buy_sell_and_resolve_once() {
    let db = Database::in_memory().unwrap();
    go(&db, 1, &order(1), true);
    assert_eq!(go(&db, 1, &order(1), true)["repeat"], true);
    assert_eq!(state(&db, 1)["balance"], 9000);
    assert_eq!(state(&db, 1)["positions"][0]["shares"], 2500);
    let mut b = order(2);
    b["price"] = json!(380000);
    go(&db, 1, &b, false);
    assert_eq!(state(&db, 1)["balance"], 9380);
    b["price"] = json!(620000);
    b["side"] = json!(1);
    go(&db, 2, &b, true);
    resolve(&db, 0, 0);
    assert_eq!(state(&db, 2)["balance"], 9000);
    resolve(&db, SCALE, 0);
    resolve(&db, SCALE, 0);
    assert_eq!(state(&db, 1)["balance"], 10880);
    assert_eq!(state(&db, 2)["balance"], 9000);
    let s = state(&db, 1);
    assert_eq!(s["notices"][0]["coins"], 1500);
    account(&db, wallet(1), "ack", &json!({"id":s["notices"][0]["id"]}))
        .unwrap()
        .unwrap();
    assert_eq!(state(&db, 1)["notices"], json!([]));
    let rank = account(&db, wallet(1), "top", &Value::Null)
        .unwrap()
        .unwrap();
    assert_eq!(rank[0]["pnl"], 880);
    assert_eq!(rank[1]["pnl"], -1000);
}
#[test]
fn no_invalid_or_late_orders() {
    let db = Database::in_memory().unwrap();
    for field in ["side", "amount", "price"] {
        let mut b = order(1);
        b[field] = json!(-1);
        assert!(db
            .transaction(|tx| trade(tx, wallet(1), &info(), quote(), &b, true))
            .unwrap()
            .is_err());
    }
    for q in [
        Quote {
            open: false,
            ..quote()
        },
        Quote { at: 0., ..quote() },
    ] {
        assert!(db
            .transaction(|tx| trade(tx, wallet(1), &info(), q, &order(1), true))
            .unwrap()
            .is_err());
    }
    go(&db, 1, &order(1), true);
    assert!(db
        .transaction(|tx| trade(
            tx,
            wallet(2),
            &info(),
            quote(),
            &json!({"request":"cannot-sell-others","amount":100,"side":0,"price":380000}),
            false
        ))
        .unwrap()
        .is_err());
    assert_eq!(
        account(
            &db,
            Wallet {
                guild: 2,
                ..wallet(1)
            },
            "state",
            &Value::Null
        )
        .unwrap()
        .unwrap()["positions"],
        json!([])
    );
    resolve(&db, 500000, 500000);
    assert_eq!(state(&db, 1)["balance"], 10250);
    assert!(db
        .transaction(|tx| trade(tx, wallet(1), &info(), quote(), &order(2), true))
        .unwrap()
        .is_err());
}
#[test]
fn simultaneous_orders_and_resolution() {
    let db = Database::in_memory().unwrap();
    std::thread::scope(|s| {
        for _ in 0..5 {
            s.spawn(|| go(&db, 1, &order(1), true));
        }
    });
    std::thread::scope(|s| {
        for _ in 0..5 {
            s.spawn(|| resolve(&db, SCALE, 0));
        }
    });
    assert_eq!(state(&db, 1)["balance"], 11500);
    assert_eq!(state(&db, 1)["notices"].as_array().unwrap().len(), 1);
}
#[tokio::test]
#[ignore = "uses public market data and in-memory coins"]
async fn live() {
    let data = std::sync::Arc::new(crate::Data::new(
        Database::in_memory().unwrap(),
        &Default::default(),
        std::env::temp_dir(),
        true,
    ));
    data.forecasts.reload(&data.web).await;
    let list = data.forecasts.list();
    let rows = list.as_array().unwrap();
    let cats: std::collections::HashSet<_> = rows
        .iter()
        .map(|r| r["category"].as_str().unwrap())
        .collect();
    println!("{} markets / {} categories", rows.len(), cats.len());
    assert_eq!(cats.len(), 5);
    let mut ok = false;
    for r in rows.iter().take(12) {
        let Ok(q) = data.forecasts.quote(&data.web, r, true).await else {
            continue;
        };
        if !q.open || q.ask[0] < 100000 || q.bid[0] < 50000 {
            continue;
        }
        let mut b = order(1);
        b["market"] = r["id"].clone();
        b["price"] = json!(q.ask[0]);
        let points = data.forecasts.chart(&data.web, r).await.unwrap();
        if points.as_array().unwrap().len() < 2 {
            continue;
        }
        let Ok(result) = handle(&data, wallet(1), "buy", &b).await.unwrap() else {
            continue;
        };
        b["request"] = json!("test-market-sale-001");
        b["price"] = json!(q.bid[0]);
        b["amount"] = result["shares"].clone();
        if handle(&data, wallet(1), "sell", &b).await.unwrap().is_err() {
            continue;
        }
        println!(
            "{} chart points. Bought and sold {}",
            points.as_array().unwrap().len(),
            r["question"]
        );
        ok = true;
        break;
    }
    assert!(ok);
    let conditions = rows
        .iter()
        .take(3)
        .map(|v| v["id"].as_str().unwrap().to_owned())
        .collect::<Vec<_>>();
    assert!(!market::resolutions(&data.web, &conditions)
        .await
        .unwrap()
        .is_empty());
}

#[test]
fn legacy_requires_final_winner_and_matching_tokens() {
    let db = Database::in_memory().unwrap();
    let mut m = info();
    m["tokens"] = json!(["A", "B"]);
    db.transaction(|tx| trade(tx, wallet(1), &m, quote(), &order(1), true))
        .unwrap()
        .unwrap();
    let mut row =
        json!({"status":"proposed","condition_id":"example","price":"1000000000000000000"});
    let mut clob = json!({"closed":true,"accepting_orders":false,"condition_id":"example","tokens":[{"token_id":"X","winner":true},{"token_id":"B","winner":false}]});
    assert!(market::verified_legacy(&row, &clob).is_none());
    row["status"] = json!("resolved");
    let wrong = market::verified_legacy(&row, &clob).unwrap();
    assert!(db.transaction(|tx| settle(tx, "example", &wrong)).is_err());
    assert_eq!(state(&db, 1)["balance"], 9000);
    clob["tokens"][0]["token_id"] = json!("A");
    let valid = market::verified_legacy(&row, &clob).unwrap();
    db.transaction(|tx| settle(tx, "example", &valid)).unwrap();
    assert_eq!(state(&db, 1)["balance"], 11500);
}
