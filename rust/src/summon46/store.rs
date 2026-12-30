use rusqlite::{params, Connection, OptionalExtension, Result, Row};
use serde_json::{json, Value};

use super::rules::{stars, Line, Player, LINES};

// All tables are local to the module. Preparing them never starts the event.
pub fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS summon46_xp(g INTEGER,u INTEGER,rem INTEGER NOT NULL CHECK(rem BETWEEN 0 AND 99),PRIMARY KEY(g,u));
        CREATE TABLE IF NOT EXISTS summon46_players (
            guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
            keys INTEGER NOT NULL CHECK(keys>=0),
            last INTEGER NOT NULL, elapsed INTEGER NOT NULL CHECK(elapsed BETWEEN 0 AND 604800),
            coin_units INTEGER NOT NULL CHECK(coin_units>=0),
            spark_units INTEGER NOT NULL CHECK(spark_units>=0),
            batch INTEGER NOT NULL, cursor INTEGER NOT NULL CHECK(cursor BETWEEN 0 AND 10),
            skipping INTEGER NOT NULL CHECK(skipping IN (0,1)),
            PRIMARY KEY(guild_id,user_id)
        );
        CREATE TABLE IF NOT EXISTS summon46_lines (
            guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL, banner INTEGER NOT NULL CHECK(banner IN (0,1)),
            five INTEGER NOT NULL CHECK(five BETWEEN 0 AND 89),
            four INTEGER NOT NULL CHECK(four BETWEEN 0 AND 9),
            guaranteed INTEGER NOT NULL CHECK(guaranteed IN (0,1)),
            copies INTEGER NOT NULL CHECK(copies BETWEEN 0 AND 6),
            level INTEGER NOT NULL CHECK((copies=0 AND level=0) OR (copies>0 AND level BETWEEN 1 AND 10)),
            PRIMARY KEY(guild_id,user_id,banner)
        );
        CREATE TABLE IF NOT EXISTS summon46_draws (
            guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL, batch INTEGER NOT NULL,
            pos INTEGER NOT NULL CHECK(pos BETWEEN 0 AND 9), banner INTEGER NOT NULL CHECK(banner IN (0,1)),
            at INTEGER NOT NULL, reward INTEGER NOT NULL CHECK(reward BETWEEN 0 AND 15),
            refund INTEGER NOT NULL, got_key INTEGER NOT NULL, queued INTEGER NOT NULL,
            PRIMARY KEY(guild_id,user_id,batch,pos)
        );
        CREATE INDEX IF NOT EXISTS summon46_history ON summon46_draws(guild_id,user_id,banner,batch,pos);
        CREATE INDEX IF NOT EXISTS summon46_seen ON summon46_draws(guild_id,user_id,reward);
        CREATE TABLE IF NOT EXISTS summon46_queue (
            id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
            reward INTEGER NOT NULL CHECK(reward IN (2,3,4,7)), at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS summon46_pending ON summon46_queue(guild_id,user_id,id);"
    )
}

pub(super) struct Store<'a> {
    pub c: &'a Connection,
    pub g: i64,
    pub u: i64,
}

fn drop_json(row: &Row<'_>) -> Result<Value> {
    let banner = row.get::<_, u16>(0)? as usize;
    let id = row.get::<_, u16>(1)? as usize;
    Ok(json!({
        "banner":LINES[banner], "id":id, "stars":stars(id), "at":row.get::<_,i64>(2)?,
        "refund":row.get::<_,i64>(3)?, "key":row.get::<_,bool>(4)?, "queued":row.get::<_,bool>(5)?,
        "batch":row.get::<_,i64>(6)?, "pos":row.get::<_,u16>(7)? as usize
    }))
}

impl Store<'_> {
    pub fn lines(&self) -> Result<[Line; 2]> {
        let mut lines = [Line::default(); 2];
        let mut stmt = self.c.prepare_cached(
            "SELECT banner,five,four,guaranteed,copies,level FROM summon46_lines
             WHERE guild_id=?1 AND user_id=?2",
        )?;
        let mut rows = stmt.query([self.g, self.u])?;
        while let Some(row) = rows.next()? {
            lines[row.get::<_, u16>(0)? as usize] = Line {
                five: row.get(1)?,
                four: row.get(2)?,
                guaranteed: row.get(3)?,
                copies: row.get(4)?,
                level: row.get(5)?,
            };
        }
        Ok(lines)
    }

    pub fn load(&self) -> Result<Player> {
        let mut p = self.c.query_row(
            "SELECT keys,last,elapsed,coin_units,spark_units,batch,cursor,skipping FROM summon46_players
             WHERE guild_id=?1 AND user_id=?2", [self.g, self.u], |r| Ok(Player {
                keys:r.get(0)?, last:r.get(1)?, elapsed:r.get(2)?, coin_units:r.get(3)?,
                spark_units:r.get(4)?, batch:r.get(5)?, cursor:r.get::<_,u16>(6)? as usize, skipping:r.get(7)?,
                ..Player::default()
            })).optional()?.unwrap_or_default();
        p.lines = self.lines()?;
        Ok(p)
    }

    pub fn save(&self, p: &Player) -> Result<()> {
        self.c.execute(
            "INSERT INTO summon46_players (guild_id,user_id,keys,last,elapsed,coin_units,spark_units,batch,cursor,skipping)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)
             ON CONFLICT(guild_id,user_id) DO UPDATE SET keys=?3,last=?4,elapsed=?5,coin_units=?6,
             spark_units=?7,batch=?8,cursor=?9,skipping=?10",
            params![self.g,self.u,p.keys,p.last,p.elapsed,p.coin_units,p.spark_units,p.batch,p.cursor as i64,p.skipping])?;
        for (k, line) in p.lines.iter().enumerate() {
            self.c.execute(
                "INSERT INTO summon46_lines (guild_id,user_id,banner,five,four,guaranteed,copies,level)
                 VALUES (?1,?2,?3,?4,?5,?6,?7,?8) ON CONFLICT(guild_id,user_id,banner) DO UPDATE SET
                 five=?4,four=?5,guaranteed=?6,copies=?7,level=?8",
                params![self.g,self.u,k as i64,line.five,line.four,line.guaranteed,line.copies,line.level])?;
        }
        Ok(())
    }

    pub fn seen(&self, id: usize) -> Result<bool> {
        self.c.query_row("SELECT EXISTS(SELECT 1 FROM summon46_draws WHERE guild_id=?1 AND user_id=?2 AND reward=?3)",
            params![self.g,self.u,id as i64], |r| r.get(0))
    }

    pub fn record(
        &self,
        p: &Player,
        banner: usize,
        pos: usize,
        id: usize,
        refund: i64,
        key: bool,
        queued: bool,
    ) -> Result<()> {
        self.c.execute(
            "INSERT INTO summon46_draws (guild_id,user_id,batch,pos,banner,at,reward,refund,got_key,queued)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
            params![self.g,self.u,p.batch,pos as i64,banner as i64,p.last,id as i64,refund,key,queued])?;
        Ok(())
    }

    pub fn batch(&self, batch: i64) -> Result<Vec<Value>> {
        let mut stmt = self.c.prepare_cached(
            "SELECT banner,reward,at,refund,got_key,queued,batch,pos FROM summon46_draws
             WHERE guild_id=?1 AND user_id=?2 AND batch=?3 ORDER BY pos",
        )?;
        let rows = stmt.query_map([self.g, self.u, batch], drop_json)?;
        rows.collect()
    }

    pub fn history(&self, k: usize, before: (i64, i64)) -> Result<Value> {
        let mut stmt = self.c.prepare_cached(
            "SELECT banner,reward,at,refund,got_key,queued,batch,pos FROM summon46_draws
             WHERE guild_id=?1 AND user_id=?2 AND banner=?3 AND (batch,pos)<(?4,?5)
             ORDER BY batch DESC,pos DESC LIMIT 31",
        )?;
        let rows = stmt.query_map(
            params![self.g, self.u, k as i64, before.0, before.1],
            drop_json,
        )?;
        let mut items = rows.collect::<Result<Vec<_>>>()?;
        let more = items.len() > 30;
        items.truncate(30);
        Ok(json!({"items":items, "more":more}))
    }

    pub fn enqueue(&self, id: usize, now: i64) -> Result<()> {
        self.c.execute(
            "INSERT INTO summon46_queue(guild_id,user_id,reward,at) VALUES (?1,?2,?3,?4)",
            params![self.g, self.u, id as i64, now],
        )?;
        Ok(())
    }

    pub fn queued(&self, token: i64) -> Result<Option<usize>> {
        self.c
            .query_row(
                "SELECT reward FROM summon46_queue WHERE guild_id=?1 AND user_id=?2 AND id=?3",
                [self.g, self.u, token],
                |row| row.get::<_, u16>(0).map(usize::from),
            )
            .optional()
    }

    pub fn dequeue(&self, token: i64) -> Result<()> {
        self.c.execute(
            "DELETE FROM summon46_queue WHERE guild_id=?1 AND user_id=?2 AND id=?3",
            [self.g, self.u, token],
        )?;
        Ok(())
    }

    pub fn queue(&self) -> Result<Vec<Value>> {
        let mut stmt = self.c.prepare_cached(
            "SELECT reward,MIN(id),COUNT(*) FROM summon46_queue WHERE guild_id=?1 AND user_id=?2 GROUP BY reward")?;
        let rows = stmt.query_map([self.g, self.u], |r| {
            Ok(json!({
                "id":r.get::<_,u16>(0)? as usize, "token":r.get::<_,i64>(1)?, "count":r.get::<_,i64>(2)?
            }))
        })?;
        rows.collect()
    }
}
