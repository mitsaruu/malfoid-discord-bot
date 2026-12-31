use super::*;

pub fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS b46_wallet_labels(
      id INTEGER PRIMARY KEY, category TEXT NOT NULL, reason TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS b46_goals(
      id INTEGER PRIMARY KEY AUTOINCREMENT, g INTEGER NOT NULL,u INTEGER NOT NULL,
      name TEXT NOT NULL,target INTEGER NOT NULL CHECK(target>0),
      saved INTEGER NOT NULL DEFAULT 0 CHECK(saved BETWEEN 0 AND target),
      pct INTEGER NOT NULL CHECK(pct BETWEEN 0 AND 100), color INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS b46_goal_owner ON b46_goals(g,u);
    CREATE TABLE IF NOT EXISTS b46_savings(
      id INTEGER PRIMARY KEY,g INTEGER NOT NULL,u INTEGER NOT NULL,
      bond INTEGER NOT NULL,n INTEGER NOT NULL CHECK(n>=10000),days INTEGER NOT NULL,
      rate INTEGER NOT NULL,interest INTEGER NOT NULL CHECK(interest>=0),
      start INTEGER NOT NULL,due INTEGER NOT NULL,renew INTEGER NOT NULL DEFAULT 0,
      closed INTEGER,paid INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS b46_open_savings ON b46_savings(g,u,closed,due);
    CREATE TABLE IF NOT EXISTS b46_skins(g INTEGER,u INTEGER,skin INTEGER NOT NULL,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS b46_library(
      g INTEGER PRIMARY KEY,start INTEGER NOT NULL,opened INTEGER);
    CREATE TABLE IF NOT EXISTS b46_pledges(
      g INTEGER,u INTEGER,start INTEGER,n INTEGER NOT NULL CHECK(n BETWEEN 1 AND 100000),
      refunded INTEGER,claimed INTEGER, PRIMARY KEY(g,start,u));
    CREATE TABLE IF NOT EXISTS b46_receipts(
      id INTEGER PRIMARY KEY,g INTEGER NOT NULL,u INTEGER NOT NULL,at INTEGER NOT NULL,
      reason TEXT NOT NULL,gross INTEGER NOT NULL,base INTEGER NOT NULL,
      wealth INTEGER NOT NULL,income INTEGER NOT NULL,commission INTEGER NOT NULL,
      regular INTEGER NOT NULL,net INTEGER NOT NULL,saved INTEGER NOT NULL,bank INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS b46_receipt_user ON b46_receipts(g,u,at);
    CREATE INDEX IF NOT EXISTS b46_receipt_date ON b46_receipts(g,at);
    CREATE TABLE IF NOT EXISTS b46_fees(
      id INTEGER PRIMARY KEY,g INTEGER NOT NULL,u INTEGER NOT NULL,at INTEGER NOT NULL,
      kind TEXT NOT NULL,n INTEGER NOT NULL CHECK(n>0));
    CREATE INDEX IF NOT EXISTS b46_fee_date ON b46_fees(g,at);
    CREATE TABLE IF NOT EXISTS b46_expenses(
      id INTEGER PRIMARY KEY,g INTEGER NOT NULL,at INTEGER NOT NULL,
      fund TEXT NOT NULL,reason TEXT NOT NULL,n INTEGER NOT NULL CHECK(n>0));
    CREATE INDEX IF NOT EXISTS b46_expense_date ON b46_expenses(g,at);
    CREATE TABLE IF NOT EXISTS b46_sessions(
      g INTEGER,u INTEGER,at INTEGER NOT NULL,net INTEGER NOT NULL,fees INTEGER NOT NULL,
      initial INTEGER NOT NULL,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS b46_market(
      g INTEGER,id TEXT,pet INTEGER NOT NULL,seller INTEGER NOT NULL,buyer INTEGER NOT NULL,
      species TEXT NOT NULL,lvl INTEGER NOT NULL,price INTEGER NOT NULL,at INTEGER NOT NULL,
      PRIMARY KEY(g,id));
    CREATE INDEX IF NOT EXISTS b46_market_date ON b46_market(g,at);
    CREATE TABLE IF NOT EXISTS b46_weeks(
      g INTEGER,ends INTEGER,rate INTEGER NOT NULL,adjustment INTEGER NOT NULL,
      data TEXT NOT NULL,PRIMARY KEY(g,ends));
    CREATE TABLE IF NOT EXISTS b46_loans(
      id INTEGER PRIMARY KEY,g INTEGER NOT NULL,u INTEGER NOT NULL,product TEXT NOT NULL,
      title TEXT NOT NULL,n INTEGER NOT NULL,rest INTEGER NOT NULL CHECK(rest>=0),
      rate INTEGER NOT NULL,base INTEGER NOT NULL,start INTEGER NOT NULL,
      last INTEGER NOT NULL,carry INTEGER NOT NULL DEFAULT 0,auto INTEGER NOT NULL DEFAULT 0,
      late INTEGER NOT NULL DEFAULT 0,changed INTEGER NOT NULL DEFAULT 0,closed INTEGER);
    CREATE UNIQUE INDEX IF NOT EXISTS b46_single ON b46_loans(g,u) WHERE closed IS NULL;
    CREATE INDEX IF NOT EXISTS b46_contracts ON b46_loans(g,u,id);
    CREATE TABLE IF NOT EXISTS b46_due(
      loan INTEGER,due INTEGER,principal INTEGER NOT NULL CHECK(principal>=0),
      interest INTEGER NOT NULL CHECK(interest>=0),penalty INTEGER NOT NULL DEFAULT 0,
      carry INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(loan,due));
    CREATE TABLE IF NOT EXISTS b46_payments(
      id INTEGER PRIMARY KEY,loan INTEGER NOT NULL,due INTEGER NOT NULL,at INTEGER NOT NULL,
      principal INTEGER NOT NULL,interest INTEGER NOT NULL,rest INTEGER NOT NULL,
      status TEXT NOT NULL,score INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS b46_payment_loan ON b46_payments(loan);
    CREATE TABLE IF NOT EXISTS b46_score(
      id INTEGER PRIMARY KEY,g INTEGER NOT NULL,u INTEGER NOT NULL,at INTEGER NOT NULL,
      reason TEXT NOT NULL,n INTEGER NOT NULL,total INTEGER NOT NULL,weekly INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS b46_rating ON b46_score(g,u,at);
    CREATE UNIQUE INDEX IF NOT EXISTS b46_week_bonus ON b46_score(g,u,at) WHERE weekly=1;
    CREATE TABLE IF NOT EXISTS b46_quotes(
      g INTEGER,u INTEGER,token TEXT NOT NULL,product TEXT NOT NULL,title TEXT NOT NULL,
      n INTEGER NOT NULL,days INTEGER NOT NULL,rate INTEGER NOT NULL,at INTEGER NOT NULL,
      PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS b46_delinquency(
      loan INTEGER,due INTEGER,ended INTEGER,PRIMARY KEY(loan,due));
    CREATE TABLE IF NOT EXISTS b46_debits(
      loan INTEGER,due INTEGER,at INTEGER NOT NULL,PRIMARY KEY(loan,due));
    CREATE TABLE IF NOT EXISTS b46_reminded(
      loan INTEGER,due INTEGER,kind TEXT,PRIMARY KEY(loan,due,kind));
    CREATE INDEX IF NOT EXISTS b46_open_loan_product ON b46_loans(g,product) WHERE closed IS NULL;
    ")?;
    if table(c, "v46_ledger")? {
        c.execute_batch(include_str!("tax.sql"))?;
        c.execute_batch(include_str!("session.sql"))?;
    }
    if table(c, "receipts44")? {
        c.execute_batch(
            "CREATE TRIGGER IF NOT EXISTS b46_shop_fees AFTER INSERT ON receipts44
          WHEN NEW.tax>0 BEGIN
          INSERT INTO b46_fees(g,u,at,kind,n) VALUES(NEW.g,NEW.u,NEW.stamp,'shop',NEW.tax);
          END;",
        )?;
    }
    if table(c, "lots44")? {
        if table(c, "coins40")? && table(c, "pets")? {
            c.execute_batch(include_str!("market_labels.sql"))?;
        }
        c.execute_batch(
            "CREATE TRIGGER IF NOT EXISTS b46_market_fees AFTER UPDATE OF status ON lots44
          WHEN NEW.status='sold' AND OLD.status!='sold' AND NEW.fee>0 BEGIN
          INSERT INTO b46_fees(g,u,at,kind,n) VALUES(NEW.g,NEW.seller,unixepoch(),'market',NEW.fee);
          END;",
        )?;
        protect_offer(
            c,
            "lots44",
            "NEW.g",
            "NEW.status='open'",
            "product='pet:'||NEW.pet",
        )?;
    }
    if table(c, "pet_trade_offers")? {
        protect_offer(
            c,
            "pet_trade_offers",
            "NEW.guild",
            "NEW.status='pending'",
            "product IN ('pet:'||NEW.offered,'pet:'||NEW.requested)",
        )?;
    }
    if table(c, "closet44")? {
        // Studio uses INSERT OR REPLACE. Wearing a different style is allowed.
        c.execute_batch(
            "
        CREATE TRIGGER IF NOT EXISTS b46_style_remove BEFORE DELETE ON closet44
        WHEN EXISTS(SELECT 1 FROM b46_loans WHERE g=OLD.g AND u=OLD.u
          AND closed IS NULL AND product LIKE 'style:%')
        BEGIN SELECT RAISE(ABORT,'Сначала погаси кредит на оформление'); END;",
        )?;
        for op in ["INSERT", "UPDATE"] {
            c.execute_batch(&format!("
            CREATE TRIGGER IF NOT EXISTS b46_style_{op} BEFORE {op} ON closet44
            WHEN EXISTS(SELECT 1 FROM b46_loans WHERE g=NEW.g AND u=NEW.u
                AND closed IS NULL AND product LIKE 'style:%'
                AND NOT EXISTS(SELECT 1 FROM json_each(NEW.data,'$.owned') WHERE 'style:'||value=product))
            BEGIN SELECT RAISE(ABORT,'Сначала погаси кредит на оформление'); END;"))?;
        }
    }
    // Also protect old sell / trade / upgrade endpoints when a financed pet is collateral.
    if table(c, "pets")? {
        c.execute_batch("
        CREATE TRIGGER IF NOT EXISTS b46_pet_remove BEFORE DELETE ON pets
        WHEN EXISTS(SELECT 1 FROM b46_loans WHERE g=OLD.guild_id AND u=OLD.user_id
         AND closed IS NULL AND product='pet:'||OLD.id)
        BEGIN SELECT RAISE(ABORT,'Сначала погаси кредит на питомца'); END;
        CREATE TRIGGER IF NOT EXISTS b46_pet_replace BEFORE INSERT ON pets
        WHEN NEW.id>0 AND EXISTS(SELECT 1 FROM b46_loans
          WHERE closed IS NULL AND product='pet:'||NEW.id)
        BEGIN SELECT RAISE(ABORT,'Сначала погаси кредит на питомца'); END;
        CREATE TRIGGER IF NOT EXISTS b46_pet_transfer BEFORE UPDATE OF user_id,guild_id,species,id ON pets
        WHEN (OLD.user_id IS NOT NEW.user_id OR OLD.guild_id IS NOT NEW.guild_id
          OR OLD.species IS NOT NEW.species OR OLD.id IS NOT NEW.id)
        AND EXISTS(SELECT 1 FROM b46_loans WHERE g=OLD.guild_id AND u=OLD.user_id
         AND closed IS NULL AND product='pet:'||OLD.id)
        BEGIN SELECT RAISE(ABORT,'Сначала погаси кредит на питомца'); END;")?;
    }
    Ok(())
}

// All identifiers and SQL fragments below are fixed by prepare(), never by the client.
fn protect_offer(
    c: &Connection,
    table: &str,
    guild: &str,
    active: &str,
    product: &str,
) -> Result<()> {
    for op in ["INSERT", "UPDATE"] {
        c.execute_batch(&format!(
            "
          CREATE TRIGGER IF NOT EXISTS b46_{table}_{op} BEFORE {op} ON {table}
          WHEN {active} AND EXISTS(SELECT 1 FROM b46_loans
            WHERE g={guild} AND closed IS NULL AND {product})
          BEGIN SELECT RAISE(ABORT,'Сначала погаси кредит на питомца'); END;"
        ))?;
    }
    Ok(())
}
