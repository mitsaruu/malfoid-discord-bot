-- Only real, settled wagers enter a session. No private hands, refunds or online poker.
CREATE TABLE IF NOT EXISTS b46_pending_session(
 id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,at INTEGER,net INTEGER,initial INTEGER);
CREATE INDEX IF NOT EXISTS b46_next_session ON b46_pending_session(g,u,id);
CREATE TRIGGER IF NOT EXISTS b46_session_expired BEFORE DELETE ON b46_sessions
WHEN OLD.net>0 BEGIN
 INSERT INTO b46_pending_session(g,u,at,net,initial) VALUES(OLD.g,OLD.u,OLD.at,OLD.net,OLD.initial);
END;
CREATE TRIGGER IF NOT EXISTS b46_wager_session AFTER UPDATE OF closed ON game_journal
WHEN OLD.closed IS NULL AND NEW.closed IS NOT NULL AND NEW.kind=0 AND NEW.ticket IS NOT NULL
 AND NEW.game IN ('rocket','blackjack','slots','mines','coinflip','roulette','casino')
BEGIN
 DELETE FROM b46_sessions WHERE g=NEW.guild AND u=NEW.user AND at<=NEW.closed-1800;
 INSERT INTO b46_sessions(g,u,at,net,fees,initial)
 SELECT NEW.guild,NEW.user,NEW.closed,NEW.paid-NEW.stake,0,
 assets+NEW.stake-CASE WHEN NEW.game='coinflip' THEN NEW.paid ELSE 0 END
 FROM b46_wealth WHERE g=NEW.guild AND u=NEW.user
 ON CONFLICT(g,u) DO UPDATE SET net=net+excluded.net,at=excluded.at;
END;
