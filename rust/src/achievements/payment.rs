use super::catalog::{AWARDS, FAVORITE};
use super::mastered;
use crate::db::{Database, Wallet};
use crate::{levels::level_info, rewards, v46};
use rusqlite::{params, Connection, Error, Result, Transaction};

// Prices actually paid by rewards v44, indexed by the immutable honors.i.
const CASH44: [i64; 16] = [
    150000, 25000, 30000, 50000, 100000, 5000, 25000, 15000, 1000000, 1000, 500000, 50000, 20000,
    100000, 100000, 150000,
];
const XP44: [i64; 16] = [
    1500, 300, 500, 1200, 1000, 100, 350, 500, 2500, 100, 5000, 1200, 300, 1000, 1000, 1500,
];

#[derive(Default, Debug, PartialEq, Eq, Clone, Copy)]
pub(crate) struct Amount {
    pub coins: i64,
    pub xp: i64,
    pub sparks: i64,
    pub level_bonus: i64,
}

fn add(a: i64, b: i64) -> Result<i64> {
    a.checked_add(b).ok_or(Error::IntegralValueOutOfRange(0, a))
}

impl Amount {
    fn for_award(i: usize, legacy: bool) -> Self {
        let a = &AWARDS[i];
        let (coins, xp) = if legacy { (CASH44[i], XP44[i]) } else { (0, 0) };
        Self {
            coins: (a.coins - coins).max(0),
            xp: (a.xp - xp).max(0),
            sparks: a.sparks(),
            level_bonus: 0,
        }
    }

    fn accumulate(&mut self, other: Self) -> Result<()> {
        self.coins = add(self.coins, other.coins)?;
        self.xp = add(self.xp, other.xp)?;
        self.sparks = add(self.sparks, other.sparks)?;
        self.level_bonus = add(self.level_bonus, other.level_bonus)?;
        Ok(())
    }
}

#[derive(Debug, PartialEq, Eq)]
struct Recipient {
    key: [i64; 2],
    name: String,
    old_xp: i64,
    ids: Vec<usize>,
    amount: Amount,
}

#[derive(Default, Debug, PartialEq, Eq)]
pub(crate) struct Preview {
    pub recipients: usize,
    pub awards: usize,
    pub total: Amount,
    pub excluded: Vec<(i64, i64, usize)>,
    players: Vec<Recipient>,
}

// No wallet creation, migration, or award mutation during the dry run.
fn plan(c: &Connection) -> Result<Preview> {
    let mut out = Preview::default();
    let mut s = c.prepare(
        "SELECT h.g,h.u,h.i,h.claimed,e.name,coalesce(l.xp,0)
         FROM honors h LEFT JOIN economy e ON e.guild_id=h.g AND e.user_id=h.u
         LEFT JOIN levels l ON l.guild_id=h.g AND l.user_id=h.u
         WHERE h.claimed IS NOT NULL AND h.i BETWEEN 0 AND 15
           AND NOT EXISTS(SELECT 1 FROM achievement_payments p WHERE p.g=h.g AND p.u=h.u AND p.i=h.i)
         ORDER BY h.g,h.u,h.i",
    )?;
    let mut rows = s.query([])?;
    while let Some(row) = rows.next()? {
        let key = [row.get(0)?, row.get(1)?];
        let i = row.get::<_, i64>(2)? as usize;
        let at: i64 = row.get(3)?;
        let name: Option<String> = row.get(4)?;
        let old_xp: i64 = row.get(5)?;
        if name.is_none() || at <= 0 || (i == FAVORITE && !mastered(c, key, old_xp, at)?) {
            out.excluded.push((key[0], key[1], i));
            continue;
        }
        if out.players.last().is_none_or(|p| p.key != key) {
            out.players.push(Recipient {
                key,
                name: name.unwrap(),
                old_xp,
                ids: vec![],
                amount: Amount::default(),
            });
        }
        let p = out.players.last_mut().unwrap();
        p.ids.push(i);
        p.amount.accumulate(Amount::for_award(i, true))?;
        out.awards += 1;
    }
    out.recipients = out.players.len();
    for p in &mut out.players {
        let before = level_info(p.old_xp).0;
        let after = level_info(add(p.old_xp, p.amount.xp)?).0;
        let paid: i64 = c.query_row(
            "SELECT count(*) FROM honors WHERE g=? AND u=? AND i>=? AND i<?",
            [p.key[0], p.key[1], -after, -before],
            |r| r.get(0),
        )?;
        p.amount.level_bonus = (after - before - paid) * 500;
        out.total.accumulate(p.amount)?;
    }
    Ok(out)
}

// Explicit administrative operations only. Never called by prepare, read or a web action.
pub(crate) fn preview_compensation(db: &Database) -> Result<Preview> {
    plan(&db.lock())
}

pub(crate) fn apply_compensation(db: &Database, reviewed: &Preview) -> Result<Amount> {
    db.transaction(|tx| {
        let current = plan(tx)?;
        if current.players.is_empty() {
            return Ok(Amount::default());
        }
        if &current != reviewed {
            return Err(Error::InvalidQuery);
        }
        for p in &current.players {
            let w = Wallet {
                guild: p.key[0] as u64,
                user: p.key[1] as u64,
                name: &p.name,
                start: 0,
            };
            let mut actual = Amount::default();
            let mut xp = p.old_xp;
            for &i in &p.ids {
                let credited = pay(tx, w, i, xp, true)?;
                xp = add(xp, credited.xp)?;
                actual.accumulate(credited)?;
            }
            if actual != p.amount {
                return Err(Error::InvalidQuery);
            }
        }
        Ok(current.total)
    })
}

pub(crate) fn pay(
    tx: &Transaction,
    w: Wallet,
    i: usize,
    old_xp: i64,
    legacy: bool,
) -> Result<Amount> {
    let [g, u] = [w.guild as i64, w.user as i64];
    let mut amount = Amount::for_award(i, legacy);
    if !legacy {amount.xp = crate::summon46::boosted_xp(tx,w.guild,w.user,amount.xp)?;}
    let next = add(old_xp, amount.xp)?;
    // A conflicting receipt aborts the transaction, even if an old honors row was lost.
    tx.execute(
        "INSERT INTO achievement_payments(g,u,i,legacy,coins,xp,sparks,at)
         VALUES(?,?,?,?,?,?,?,unixepoch())",
        params![
            g,
            u,
            i as i64,
            legacy,
            amount.coins,
            amount.xp,
            amount.sparks
        ],
    )?;
    tx.execute("INSERT OR IGNORE INTO v46_players(g,u) VALUES(?,?)", [g, u])?;
    add(v46::sparks(tx, w)?, amount.sparks)?;
    let reason = format!(
        "{} · {}",
        if legacy {
            "Доплата v45"
        } else {
            "Достижение"
        },
        AWARDS[i].name
    );
    if !v46::change_sparks(tx, w, amount.sparks, &reason)?
        || (amount.coins > 0 && !v46::coins(tx, w, amount.coins, &reason)?)
    {
        return Err(Error::InvalidQuery);
    }
    if amount.xp > 0 {
        v46::add_xp(tx, w, amount.xp)?;
        amount.level_bonus = rewards::levels(tx, w, old_xp, next)?;
    }
    let award = &AWARDS[i];
    if !award.title().is_empty() {
        v46::grant(tx, w, award.title())?;
    }
    for key in award.styles {
        v46::grant(tx, w, key)?;
    }
    if !award.title().is_empty() {
        tx.execute(
            "INSERT INTO roles44(g,u,i,expiry) VALUES(?,?,?,0)
        ON CONFLICT(g,u,i) DO UPDATE SET expiry=0 WHERE expiry<>0",
            params![g, u, i as i64],
        )?;
    }
    Ok(amount)
}
