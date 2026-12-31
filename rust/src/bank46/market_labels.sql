-- studio::buy settles a lot, posts both wallet entries, then transfers the pet
-- in one transaction. Only label the two postings inside that exact sale.
CREATE TABLE IF NOT EXISTS b46_sale_window(
  pet INTEGER PRIMARY KEY, lot INTEGER NOT NULL, after_id INTEGER NOT NULL
);
CREATE TRIGGER IF NOT EXISTS b46_begin_sale AFTER UPDATE OF status ON lots44
WHEN NEW.status='sold' AND OLD.status='open' AND NEW.price>0
BEGIN
  INSERT OR REPLACE INTO b46_sale_window
  VALUES(NEW.pet,NEW.id,(SELECT coalesce(max(id),0) FROM coins40));
END;
CREATE TRIGGER IF NOT EXISTS b46_finish_sale AFTER UPDATE OF user_id ON pets
WHEN NEW.user_id<>OLD.user_id AND EXISTS(SELECT 1 FROM b46_sale_window WHERE pet=NEW.id)
BEGIN
  INSERT OR IGNORE INTO b46_wallet_labels(id,category,reason)
  SELECT c.id,'market',CASE WHEN c.u=l.buyer THEN 'Покупка на рынке' ELSE 'Продажа на рынке' END
  FROM b46_sale_window w JOIN lots44 l ON l.id=w.lot
  JOIN coins40 c ON c.g=l.g AND c.id>w.after_id
  WHERE w.pet=NEW.id AND l.pet=NEW.id AND l.g=NEW.guild_id AND l.seller=OLD.user_id AND l.buyer=NEW.user_id
    AND ((c.u=l.buyer AND c.delta=-l.price) OR (c.u=l.seller AND c.delta=l.price-l.fee));
  DELETE FROM b46_sale_window WHERE pet=NEW.id;
END;
