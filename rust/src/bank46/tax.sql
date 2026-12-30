-- Rates are incremental percentage points, shared with the calculator.
CREATE VIEW IF NOT EXISTS b46_rates(threshold,wealth,income) AS VALUES
 (50000,0,2),(100000,1,2),(250000,0,2),(500000,1,2),
 (1000000,2,2),(2500000,0,2),(5000000,2,3),(10000000,2,5),
 (25000000,2,5),(50000000,2,0),(100000000,3,0),
 (250000000,3,0),(500000000,2,0);

-- Exchange values are cents. Mark holdings at the last executed price in this guild.
CREATE VIEW IF NOT EXISTS b46_assets AS
SELECT guild_id g,user_id u,name,coalesce(balance,0) cash,
 coalesce((SELECT sum(saved) FROM b46_goals WHERE g=guild_id AND u=user_id),0) goals,
 coalesce((SELECT sum(n) FROM b46_savings WHERE g=guild_id AND u=user_id AND closed IS NULL),0) deposits,
 coalesce((SELECT rest FROM b46_loans WHERE g=guild_id AND u=user_id AND closed IS NULL),0) debt,
 CAST((coalesce((SELECT sats*1.0*coalesce((SELECT price FROM btc_log WHERE g=guild_id ORDER BY id DESC LIMIT 1),0)/100000000 FROM btc_spot WHERE g=guild_id AND u=user_id),0)
 +coalesce((SELECT max(0,(stake-coalesce((SELECT fee FROM btc_log WHERE id=pos),0))*
 (1.0+leverage*(coalesce((SELECT price FROM btc_log WHERE g=guild_id ORDER BY id DESC LIMIT 1),entry)*1.0/entry-1))) FROM btc_position WHERE g=guild_id AND u=user_id),0))/100 AS INTEGER) portfolio
FROM economy;
CREATE VIEW IF NOT EXISTS b46_wealth AS SELECT *,cash+goals+deposits+portfolio assets FROM b46_assets;
CREATE INDEX IF NOT EXISTS b46_last_trade ON btc_log(g,id);

-- Internal posting interface. Gross has already been credited, after any commission.
CREATE VIEW IF NOT EXISTS b46_post(g,u,at,reason,gross,base,commission,regular,prior) AS
 SELECT NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL WHERE 0;
DROP TRIGGER IF EXISTS b46_income;
CREATE TRIGGER b46_income AFTER INSERT ON v46_ledger
WHEN NEW.kind='coins' AND NEW.delta>0 AND NEW.reason IN ('Подработка','Доход питомцев','Доход Малфоид')
BEGIN
 INSERT INTO b46_post VALUES(NEW.g,NEW.u,NEW.at,NEW.reason,NEW.delta,NEW.delta,0,NEW.reason<>'Доход Малфоид',NULL);
END;
CREATE TRIGGER IF NOT EXISTS b46_settle INSTEAD OF INSERT ON b46_post
BEGIN
 SELECT CASE WHEN NEW.base<0 OR NEW.base>NEW.gross OR NEW.gross<0 OR NEW.commission<0
 OR NOT EXISTS(SELECT 1 FROM economy WHERE guild_id=NEW.g AND user_id=NEW.u)
 THEN RAISE(ABORT,'Invalid income') END;
 INSERT INTO b46_receipts(g,u,at,reason,gross,base,wealth,income,commission,regular,net,saved,bank)
 SELECT NEW.g,NEW.u,NEW.at,NEW.reason,NEW.gross,NEW.base,w,i,NEW.commission,NEW.regular,
 NEW.gross-w-i,0,0 FROM (
 SELECT NEW.base*sum(wealth*(assets>=threshold))/100 w,
 sum(income*min(NEW.base,max(0,earned+NEW.base-threshold)))/100 i
 FROM b46_rates CROSS JOIN (
 SELECT coalesce(NEW.prior,assets-NEW.gross) assets,
 (SELECT coalesce(sum(base),0) FROM b46_receipts WHERE g=NEW.g AND u=NEW.u
 AND at>NEW.at-86400 AND at<=NEW.at) earned FROM b46_wealth WHERE g=NEW.g AND u=NEW.u));
 UPDATE b46_receipts SET saved=(SELECT coalesce(sum(min(target-saved,net*pct/100)),0)
 FROM b46_goals WHERE g=NEW.g AND u=NEW.u AND pct>0) WHERE id=last_insert_rowid();
 UPDATE b46_goals SET saved=min(target,saved+pct*(SELECT net FROM b46_receipts WHERE id=last_insert_rowid())/100)
 WHERE g=NEW.g AND u=NEW.u AND pct>0;
 UPDATE economy SET balance=balance-(SELECT wealth+income+saved FROM b46_receipts WHERE id=last_insert_rowid())
 WHERE guild_id=NEW.g AND user_id=NEW.u;
 SELECT CASE WHEN (SELECT balance FROM economy WHERE guild_id=NEW.g AND user_id=NEW.u)<0
 THEN RAISE(ABORT,'Insufficient balance') END;
 INSERT INTO b46_fees(g,u,at,kind,n)
 WITH receipt AS MATERIALIZED (SELECT * FROM b46_receipts WHERE id=last_insert_rowid())
 SELECT g,u,at,'wealth',wealth FROM receipt WHERE wealth>0
 UNION ALL SELECT g,u,at,'income',income FROM receipt WHERE income>0;
END;

CREATE TRIGGER IF NOT EXISTS b46_exchange AFTER INSERT ON btc_log
BEGIN
 -- Spot is updated after booking. A closed leveraged position has already been removed.
 INSERT INTO b46_post SELECT NEW.g,NEW.u,NEW.at,'Биржа',NEW.amount/100,max(0,NEW.pnl/100),NEW.fee/100,0,
 assets-NEW.amount/100+CASE WHEN NEW.kind='sell' THEN 0 ELSE (NEW.amount-NEW.pnl)/100 END
 FROM b46_wealth WHERE g=NEW.g AND u=NEW.u AND NEW.kind IN ('sell','close','liquidation','take','stop');
END;
