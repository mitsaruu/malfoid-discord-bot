use super::*;
use crate::db::Database;
use schedule::{limit, schedule, WEEK};

const NOW: i64 = (4 + 7 * 2950) * DAY - 10800;
fn owner() -> Wallet<'static> {
    Wallet {
        guild: 1,
        user: 2,
        name: "Игрок",
        start: 350000,
    }
}
fn prepare_history(tx: &Transaction, w: Wallet) -> Result<()> {
    w.open(tx)?;
    add_xp(tx, w, 20000)?;
    tx.execute(
        "INSERT INTO b46_fees(g,u,at,kind,n) VALUES (1,2,?,'shop',20000000)",
        [NOW],
    )?;
    for day in [15, 1, 2, 3, 4, 5, 6, 7] {
        tx.execute("INSERT INTO v46_ledger(g,u,kind,delta,reason,at) VALUES (1,2,'coins',100000,'Подработка',?)",[NOW-day*DAY])?;
    }
    Ok(())
}
fn issue(tx: &Transaction, n: i64, auto: bool) -> Result<()> {
    let w = owner();
    w.open(tx)?;
    tx.execute("INSERT INTO b46_loans(g,u,product,title,n,rest,rate,base,start,last,auto) VALUES(1,2,'storage','Склад',?1,?1,300,100,?2,?2,?3)",[n,NOW,auto as i64])?;
    for d in schedule(n, 300, NOW, 4) {
        tx.execute(
            "INSERT INTO b46_due(loan,due,principal,interest) VALUES(1,?,?,?)",
            [d.due, d.principal, d.interest],
        )?;
    }
    Ok(())
}
#[test]
fn approved_loan_example_and_margins() {
    let p = schedule(280000, 300, NOW, 4);
    assert_eq!(
        p.iter().map(|r| r.amount()).collect::<Vec<_>>(),
        [71960, 71470, 70980, 70490]
    );
    assert_eq!(p.iter().map(|r| r.amount()).sum::<i64>(), 284900);
    assert_eq!(limit(280000, 300, 4, 287840 / 4), 280000);
    assert!(limit(280000, 300, 4, 287839 / 4) < 280000);
    for rate in [150, 300, 500] {
        for n in [1, 2, 3, 17, 10001, 2999999] {
            for weeks in [1, 2, 4] {
                let plan = schedule(n, rate, NOW, weeks);
                assert_eq!(plan.iter().map(|r| r.principal).sum::<i64>(), n);
                assert!(plan
                    .iter()
                    .all(|r| r.amount() > 0 && r.carry.abs() <= schedule::UNIT / 2));
            }
        }
    }
}
#[test]
fn quote_is_personal_time_limited_and_does_not_credit_cash() -> Result<()> {
    let db = Database::in_memory()?;
    db.transaction(|tx|{
        let w=owner();prepare_history(tx,w)?;
        let b=json!({"product":"storage","days":28,"request_id":"quote-000000000001","token":"quote-000000000001"});
        let before=w.open(tx)?.0;
        let q=apply(tx,w,"quote",&b,NOW)?;
        assert_eq!(q["credit"]["income_days"],7);
        assert_eq!(q["quote"]["n"],50000);
        assert_eq!(q["quote"]["plan"].as_array().unwrap().len(),4);
        assert!(loan::action(tx,w,NOW+301,100,"borrow",&b)?["error"].is_string());
        assert!(loan::action(tx,w,NOW+10,125,"borrow",&b)?["error"].is_string());
        let res=apply(tx,w,"borrow",&b,NOW+11)?;
        assert_eq!(res["credit"]["loan"]["rest"],50000);
        assert_eq!(res["credit"]["loan"]["auto"],false);
        assert_eq!(extra_slots(tx,1,2)?,5);
        assert_eq!(extra_slots(tx,1,3)?,0);
        assert_eq!(w.open(tx)?.0,before);
        assert!(apply(tx,w,"borrow",&b,NOW+12)?["error"].is_string());
        assert_eq!(credit::funds(tx,1)?.lendable,450400);
        Ok(())
    })
}
#[test]
fn timer_runs_once_per_installment_and_never_uses_another_account() -> Result<()> {
    let db = Database::in_memory()?;
    db.transaction(|tx| issue(tx, 280000, true))?;
    for i in 1..=4 {
        tick(&db, NOW + i * WEEK - DAY)?;
        tick(&db, NOW + i * WEEK + 15)?;
        tick(&db, NOW + i * WEEK + 16)?;
    }
    db.transaction(|tx| {
        let w = owner();
        assert_eq!(w.open(tx)?.0, w.start - 284900);
        let c = loan::view(tx, w, NOW + 5 * WEEK, 100)?;
        assert!(c["loan"].is_null());
        assert_eq!(c["payments"].as_array().unwrap().len(), 4);
        assert_eq!(c["rating"], 630);
        assert_eq!(
            loan::view(tx, Wallet { user: 9, ..w }, NOW + 5 * WEEK, 100)?["payments"],
            json!([])
        );
        Ok(())
    })
}
#[test]
fn partial_autopay_and_overdue_penalty_use_the_worst_tier_only() -> Result<()> {
    let db = Database::in_memory()?;
    db.transaction(|tx| {
        issue(tx, 280000, true)?;
        tx.execute("UPDATE economy SET balance=2000", [])?;
        Ok(())
    })?;
    tick(&db, NOW + WEEK)?;
    tick(&db, NOW + WEEK + DAY + 1)?;
    tick(&db, NOW + WEEK + DAY + 2)?;
    tick(&db, NOW + 2 * WEEK)?;
    db.transaction(|tx| {
        let w = owner();
        assert_eq!(w.open(tx)?.0, 0);
        let c = loan::view(tx, w, NOW + 2 * WEEK, 100)?;
        assert_eq!(c["loan"]["rest"], 279960);
        assert_eq!(c["rating"], 560);
        assert_eq!(c["payments"].as_array().unwrap().len(), 1);
        Ok(())
    })
}
#[test]
fn no_auto_without_consent_restructure_keeps_interest_out_of_principal() -> Result<()> {
    let db = Database::in_memory()?;
    db.transaction(|tx| issue(tx, 280000, false))?;
    tick(&db, NOW + 3 * WEEK)?;
    db.transaction(|tx| {
        let w = owner();
        assert_eq!(w.open(tx)?.0, w.start);
        let b = json!({"days":28,"id":1});
        let c = apply(tx, w, "extend", &b, NOW + 3 * WEEK)?;
        assert_eq!(c["credit"]["loan"]["rest"], 280000);
        assert_eq!(c["credit"]["loan"]["payoff"], 285880);
        assert_eq!(c["credit"]["loan"]["plan"][0]["int"], 7840);
        assert!(apply(tx, w, "extend", &b, NOW + 3 * WEEK)?["error"].is_string());
        Ok(())
    })
}

#[test]
fn renewal_reprices_only_principal_and_settles_once() -> Result<()> {
    let db = Database::in_memory()?;
    db.transaction(|tx| {
        let w = owner();
        w.open(tx)?;
        tx.execute(
            "INSERT INTO b46_fees(g,u,at,kind,n) VALUES(1,2,0,'shop',10000000)",
            [],
        )?;
        let state = apply(
            tx,
            w,
            "deposit",
            &json!({"days":7,"amount":100000,"rate":100}),
            NOW,
        )?;
        assert_eq!(state["extra"]["treasury"]["bank"], 500000);
        let id = &state["accounts"][0]["id"];
        apply(tx, w, "renew", &json!({"id":id,"enabled":true}), NOW)?;
        savings(tx, w, NOW + WEEK, 125)?;
        savings(tx, w, NOW + WEEK, 125)?;
        assert_eq!(w.open(tx)?.0, w.start - 100000 + 99);
        assert_eq!(
            tx.query_row(
                "SELECT interest FROM b46_savings WHERE closed IS NULL",
                [],
                |r| r.get::<_, i64>(0)
            )?,
            125
        );
        Ok(())
    })
}


#[test]
fn participant_rank_public_style_and_true_place() -> Result<()> {
    let db=Database::in_memory()?;
    db.transaction(|tx|{
        let w=owner();
        w.open(tx)?;
        for user in 3..=13 {
            Wallet{user,name:"Same",start:900000,..w}.open(tx)?;
        }
        tx.execute("INSERT INTO closet44(g,u,data) VALUES(1,2,?),(1,3,?)",
            params![json!({"style":[0,10,20,34],"color":"#d7aaff","bio":"private"}).to_string(),
            json!({"style":[0,10,20,31],"owned":[31],"color":"#ff0000"}).to_string()])?;
        tx.execute("INSERT INTO receipts44(g,u,item,end) VALUES(1,2,50,?1)",[(NOW+DAY)*1000])?;
        let ranks=report::view(tx,1,2,NOW,true)?;
        let wealth=ranks["ranks"]["wealth"].as_array().unwrap();
        let me=wealth.iter().find(|row|row[3].as_bool()==Some(true)).unwrap();
        assert_eq!(me[2],"2");
        assert_eq!(me[4],12);
        assert_eq!(me[6],true);
        assert_eq!(me[7],"#d7aaff");
        assert_eq!(me[8],true);
        assert_eq!(me[9],12);
        assert!(!me.to_string().contains("private"));
        let other=wealth.iter().find(|row|row[2]=="3").unwrap();
        assert_eq!(other[7],"#8deaca");
        assert_eq!(other[6],false);
        let ranks=report::view(tx,1,2,NOW+2*DAY,false)?;
        let wealth=ranks["ranks"]["wealth"].as_array().unwrap();
        let me=wealth.iter().find(|row|row[3].as_bool()==Some(true)).unwrap();
        assert_eq!(me[6],false);
        assert_eq!(me[7],"#e2efe9");
        assert_eq!(me[8],false);
        Ok(())
    })
}

#[test]
fn treasury_public_daily_aggregates_are_anonymous_and_own_fees_personal() -> Result<()> {
    let db=Database::in_memory()?;
    db.transaction(|tx| {
        let w=owner();w.open(tx)?;
        for (guild,user,at,kind,n) in [(1,2,NOW+1,"shop",101),(1,3,NOW+2,"shop",99),(1,3,NOW+3,"market",20),(2,2,NOW+3,"shop",999)] {
            tx.execute("INSERT INTO b46_fees(g,u,at,kind,n) VALUES(?,?,?,?,?)",params![guild,user,at,kind,n])?;
        }
        let view=report::view(tx,w.guild as i64,w.user as i64,NOW+100,false)?;
        let rows=view["fee_entries"].as_array().unwrap();
        assert!(rows.contains(&json!([NOW,"shop",200])));
        assert!(rows.contains(&json!([NOW,"market",20])));
        assert_eq!(rows.len(),2);
        assert!(rows.iter().all(|x|x.as_array().unwrap().len()==3));
        assert_eq!(view["personal_fees"],101);
        assert_eq!(view["treasury"]["total"],220);
        Ok(())
    })
}
