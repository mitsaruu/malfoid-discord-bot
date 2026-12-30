use super::*;
fn tick(price: i64) -> Tick {
    Tick {
        price,
        ms: (db::now() * 1000.) as i64,
        seq: 1,
    }
}
fn w() -> Wallet<'static> {
    Wallet {
        guild: 1,
        user: 1,
        name: "guest",
        start: 10000,
    }
}
fn setup() -> (Database, Market) {
    let db = Database::in_memory().unwrap();
    let m = Market::default();
    *m.tick.lock().unwrap() = (tick(5000000), true);
    (db, m)
}
fn order(n: i64) -> Value {
    json!({"amount":1000,"leverage":5,"sl":4800000,"tp":5200000,"quote":5000000,"request":format!("exchange-example-{n}")})
}
#[test]
fn premium_is_server_scoped_and_expiry_keeps_positions_accessible() {
    let (db, m) = setup();
    let state = |wallet| {
        handle(&db, &m, wallet, "state", &json!({"premium":true}))
            .unwrap()
            .unwrap()
    };
    assert_eq!(state(w())["premium"], false);
    db.lock()
        .execute("INSERT INTO receipts44(g,u,item,end) VALUES(1,1,50,(unixepoch()+60)*1000)", [])
        .unwrap();
    assert_eq!(state(w())["premium"], true);
    assert_eq!(state(w())["chartScope"], "1:1");
    assert_eq!(state(Wallet { guild: 2, ..w() })["premium"], false);
    assert_eq!(state(Wallet { user: 2, ..w() })["premium"], false);
    handle(&db, &m, w(), "open", &order(1)).unwrap().unwrap();
    db.lock()
        .execute("UPDATE receipts44 SET end=unixepoch()*1000 WHERE g=1 AND u=1 AND item=50", [])
        .unwrap();
    let expired = state(w());
    assert_eq!(expired["premium"], false);
    let mut body = order(2);
    body["id"] = expired["position"]["id"].clone();
    handle(&db, &m, w(), "close", &body).unwrap().unwrap();
    assert!(state(w())["position"].is_null());
    let history = handle(&db, &m, w(), "history", &Value::Null).unwrap().unwrap();
    assert_eq!(history[0][1], "close");
    assert_eq!(history[1][1], "long");
}
#[test]
fn spot_and_repeat() {
    let (db, m) = setup();
    let go = |action: &str, v: Value| handle(&db, &m, w(), action, &v).unwrap().unwrap();
    go("buy", order(1));
    assert_eq!(go("buy", order(1))["repeat"], true);
    let s = go("state", Value::Null);
    assert_eq!(s["balance"], 9000);
    assert_eq!(s["sats"], 1998000);
    let mut b = order(2);
    b["sats"] = json!(999000);
    go("sell", b);
    let s = go("state", Value::Null);
    assert_eq!(s["balance"], 9499);
    assert_eq!(s["cost"], 500);
    assert_eq!(
        handle(&db, &m, Wallet { guild: 2, ..w() }, "state", &Value::Null)
            .unwrap()
            .unwrap()["sats"],
        0
    );
    assert_eq!(go("top", Value::Null)[0][1], -1);
}
#[test]
fn first_crossing_and_replay() {
    let (db, m) = setup();
    handle(&db, &m, w(), "open", &order(1)).unwrap().unwrap();
    assert!(handle(&db, &m, w(), "open", &order(2)).unwrap().is_err());
    for _ in 0..2 {
        db.transaction(|tx| process(tx, &[tick(5250000), tick(4000000)], true))
            .unwrap();
    }
    let s = handle(&db, &m, w(), "state", &Value::Null)
        .unwrap()
        .unwrap();
    assert!(s["position"].is_null());
    assert_eq!(s["notice"][1], "take");
    assert_eq!(s["balance"], 10238.56);
    assert_eq!(
        handle(&db, &m, w(), "history", &Value::Null)
            .unwrap()
            .unwrap()
            .as_array()
            .unwrap()
            .len(),
        2
    );
}
#[test]
fn isolated_short_and_stale_price() {
    let (db, m) = setup();
    let mut b = order(1);
    b["leverage"] = json!(-10);
    b["sl"] = json!(0);
    b["tp"] = json!(0);
    m.tick.lock().unwrap().1 = false;
    assert!(handle(&db, &m, w(), "open", &b).unwrap().is_err());
    m.tick.lock().unwrap().1 = true;
    handle(&db, &m, w(), "open", &b).unwrap().unwrap();
    db.transaction(|tx| process(tx, &[tick(9000000)], true))
        .unwrap();
    let s = handle(&db, &m, w(), "state", &Value::Null)
        .unwrap()
        .unwrap();
    assert_eq!(s["balance"], 9000);
    assert_eq!(s["notice"][1], "liquidation");
}
#[test]
fn liquidation_boundary_and_direction() {
    for lev in [-20, -10, -5, -3, -2, -1, 1, 2, 3, 5, 10, 20] {
        let pos = Position {
            id: 1,
            lev,
            stake: 100000,
            entry_fee: 500,
            entry: 5000000,
            sl: 0,
            tp: 0,
        };
        assert_eq!(pos.settle(pos.liquid()).0, 0);
        assert!(pos.settle(pos.liquid() + lev.signum()).0 > 0);
        assert!(pos.settle(5000000 + lev.signum() * 100000).0 > pos.settle(5000000).0);
    }
}

#[test]
fn concurrent_close_and_restart() {
    let path = std::env::temp_dir().join(format!("exchange-{}.sqlite", rand::random::<u128>()));
    let m = Market::default();
    *m.tick.lock().unwrap() = (tick(5000000), true);
    {
        let db = Database::open(&path).unwrap();
        handle(&db, &m, w(), "open", &order(1)).unwrap().unwrap();
    }
    {
        let db = Database::open(&path).unwrap();
        let state = handle(&db, &m, w(), "state", &Value::Null)
            .unwrap()
            .unwrap();
        assert_eq!(state["balance"], 9000);
        let id = state["position"]["id"].as_i64().unwrap();
        let close = |n| {
            let mut b = order(n);
            b["id"] = json!(id);
            handle(&db, &m, w(), "close", &b).unwrap().is_ok()
        };
        std::thread::scope(|scope| {
            let c1 = scope.spawn(|| close(2));
            let c2 = scope.spawn(|| close(3));
            assert_ne!(c1.join().unwrap(), c2.join().unwrap());
        });
        let state = handle(&db, &m, w(), "state", &Value::Null)
            .unwrap()
            .unwrap();
        assert_eq!(state["balance"], 9990.04);
        assert!(state["position"].is_null());
    }
    std::fs::remove_file(path).unwrap();
}

#[test]
fn reject_tampering_and_apply_edited_stop() {
    let (db, m) = setup();
    for (field, val) in [
        ("amount", 99),
        ("amount", 10001),
        ("quote", 4900000),
        ("sl", 5100000),
        ("tp", 4900000),
        ("leverage", 20),
        ("leverage", -20),
        ("leverage", 100),
    ] {
        let mut b = order(1);
        b[field] = json!(val);
        assert!(handle(&db, &m, w(), "open", &b).unwrap().is_err());
    }
    handle(&db, &m, w(), "open", &order(1)).unwrap().unwrap();
    let id = handle(&db, &m, w(), "state", &Value::Null)
        .unwrap()
        .unwrap()["position"]["id"]
        .clone();
    let mut b = order(2);
    b["id"] = id;
    b["sl"] = json!(4900000);
    assert!(handle(&db, &m, Wallet { user: 2, ..w() }, "edit", &b)
        .unwrap()
        .is_err());
    handle(&db, &m, w(), "edit", &b).unwrap().unwrap();
    db.transaction(|tx| process(tx, &[tick(4899990)], true))
        .unwrap();
    let s = handle(&db, &m, w(), "state", &Value::Null)
        .unwrap()
        .unwrap();
    assert_eq!(s["notice"][1], "stop");
    assert_eq!(s["balance"], 9890.63);
    handle(&db, &m, w(), "ack", &json!({"id":s["notice"][0]}))
        .unwrap()
        .unwrap();
    assert!(handle(&db, &m, w(), "state", &Value::Null)
        .unwrap()
        .unwrap()["notice"]
        .is_null());
}

#[test]
#[ignore = "live exchange, isolated wallet"]
fn live_market_and_restart() {
    let path =
        std::env::temp_dir().join(format!("exchange-live-{}.sqlite", rand::random::<u128>()));
    for pass in 0..2 {
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap()
            .block_on(async {
                let data = std::sync::Arc::new(crate::Data::new(
                    Database::open(&path).unwrap(),
                    &Default::default(),
                    std::env::temp_dir(),
                    true,
                ));
                start(data.clone());
                let act = |op: &str, v: Value| {
                    handle(&data.db, &data.market, w(), op, &v)
                        .unwrap()
                        .unwrap()
                };
                let mut ready = false;
                for _ in 0..90 {
                    tokio::time::sleep(std::time::Duration::from_millis(500)).await;
                    if data.market.quote().1 && data.market.chart(5).is_ok() {
                        ready = true;
                        break;
                    }
                }
                assert!(ready);
                let s = act("state", Value::Null);
                let mut b = order(1 + pass);
                b["quote"] = s["price"].clone();
                b["sl"] = json!(0);
                b["tp"] = json!(0);
                b["leverage"] = json!(1);
                if pass == 0 {
                    act("open", b);
                    assert_eq!(act("state", Value::Null)["balance"], 9000);
                } else {
                    assert_eq!(s["balance"], 9000);
                    b["id"] = s["position"]["id"].clone();
                    act("close", b);
                    assert!(act("state", Value::Null)["position"].is_null());
                }
            });
    }
    std::fs::remove_file(path).unwrap();
}

#[test]
fn short_carries_fractional_fees_across_reopens() {
    let (db, m) = setup();
    let go = |action: &str, v: Value| handle(&db, &m, w(), action, &v).unwrap().unwrap();
    for i in 0..2 {
        *m.tick.lock().unwrap() = (tick(4764610), true);
        go(
            "open",
            json!({"amount":100,"quote":4764610,"leverage":-1,"sl":0,"tp":0,"request":format!("fractional-open-{i}")}),
        );
        *m.tick.lock().unwrap() = (tick(4761870), true);
        schema(&db.lock()).unwrap();
        let pos = go("state", Value::Null)["position"].clone();
        assert_eq!(pos["margin"], 99.9);
        assert_eq!(pos["pnl"], -0.14);
        go(
            "close",
            json!({"quote":4761870,"id":pos["id"],"request":format!("fractional-close-{i}")}),
        );
    }
    assert_eq!(go("state", Value::Null)["balance"], 9999.72);
    assert_eq!(go("history", Value::Null)[0][4], 0.1);
    assert_eq!(go("top", Value::Null)[0][1], -0.28);
}

#[test]
fn legacy_positions_keep_their_paid_entry_fee_and_spot_basis() {
    let (db, m) = setup();
    {
        let c = db.lock();
        c.execute_batch(
            "DELETE FROM btc_precision;
 INSERT INTO btc_log(id,g,u,kind,amount,fee,pnl) VALUES(7,1,1,'short',-100,1,0);
 INSERT INTO btc_position VALUES(1,1,7,5000000,100,-1,0,0);
 INSERT INTO btc_spot VALUES(1,1,500,40);",
        )
        .unwrap();
        schema(&c).unwrap();
        schema(&c).unwrap();
    }
    let state = handle(&db, &m, w(), "state", &Value::Null)
        .unwrap()
        .unwrap();
    assert_eq!(state["position"]["margin"], 99);
    assert_eq!(state["position"]["entryFee"], 1);
    assert_eq!(state["position"]["pnl"], -1.10);
    assert_eq!(state["cost"], 40);
}

#[test]
fn report_alert_and_treasury_are_scoped() {
    let (db, m) = setup();
    let go = |action: &str, body: Value| handle(&db, &m, w(), action, &body).unwrap();
    let alert = json!({"target":5100000,"premium":true});
    assert!(go("alert", alert.clone()).is_err());
    assert!(go("report", Value::Null).is_err());
    let mut invalid = order(1);
    invalid["symbol"] = json!("ETH");
    assert!(go("buy", invalid).is_err());
    db.lock().execute("INSERT INTO receipts44(g,u,item,end) VALUES(1,1,50,(unixepoch()+60)*1000)", []).unwrap();
    go("alert", alert).unwrap();
    db.transaction(|tx| process(tx, &[tick(5120000),tick(5030000),tick(5200000)],true)).unwrap();
    assert_eq!(go("state",Value::Null).unwrap()["alert"]["hit"],5120000);
    go("alert",json!({"target":0})).unwrap();
    assert!(go("state",Value::Null).unwrap()["alert"].is_null());
    for n in [1,1,2] {
        let mut b = order(n);
        b["amount"] = json!(550);
        go("buy",b).unwrap();
    }
    let rows = go("report", Value::Null).unwrap();
    assert_eq!(rows.as_array().unwrap().len(),2);
    assert_eq!(go("report",json!({"before":rows[0][6]})).unwrap(),json!([rows[1]]));
    assert_eq!(db.lock().query_row("SELECT SUM(n) FROM b46_fees WHERE g=1 AND kind='exchange'",[],|r|r.get::<_,i64>(0)).unwrap(),1);
    assert_eq!(db.lock().query_row("SELECT cents FROM btc_fee_tail WHERE g=1",[],|r|r.get::<_,i64>(0)).unwrap(),10);
}
