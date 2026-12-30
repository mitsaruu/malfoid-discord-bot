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
