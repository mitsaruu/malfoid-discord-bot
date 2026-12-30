use super::Store;
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
#[derive(Clone, Copy, Debug, Default)]
pub(crate) struct Benefits {
    hero: i64,
    wand: i64,
}

pub(crate) fn benefits(c: &Connection, g: u64, u: u64) -> Result<Benefits> {
    let [hero, wand] = Store {
        c,
        g: g as i64,
        u: u as i64,
    }
    .lines()?;
    Ok(Benefits {
        hero: hero.copies,
        wand: if hero.copies > 0 { wand.copies } else { 0 },
    })
}
fn percent(n: i64, p: i64) -> i64 {
    ((n as i128 * p as i128) / 100).clamp(0, i64::MAX as i128) as i64
}
impl Benefits {
    pub fn income(self, n: i64) -> i64 {
        percent(
            n,
            100 + 5 * (self.hero >= 2) as i64 + 5 * (self.hero >= 6) as i64,
        )
    }
    pub fn feed(self, n: i64) -> i64 {
        n - percent(n, 5 * (self.hero >= 4) as i64 + 3 * (self.wand >= 4) as i64)
    }
    pub fn daily(self, n: i64) -> i64 {
        if self.hero >= 5 {
            percent(n, 105)
        } else {
            n
        }
    }
    pub fn hours(self, n: i64) -> i64 {
        n.saturating_add(2 * (self.hero >= 5) as i64 + (self.wand >= 5) as i64)
    }
}
pub(crate) fn pet_terms(c: &Connection, g: u64, u: u64, hours: i64) -> Result<(Benefits, i64)> {
    let b = benefits(c, g, u)?;
    let base = if hours == 24 && crate::v46::premium(c, g, u)? {
        48
    } else {
        hours
    };
    Ok((b, b.hours(base)))
}
// Keep fractional XP on small voice and message awards. Updates roll back with the award.
pub(crate) fn boosted_xp(tx: &Transaction, g: u64, u: u64, n: i64) -> Result<i64> {
    if n <= 0 {
        return Ok(n);
    }
    let b = benefits(tx, g, u)?;
    let p = 10 * (b.hero >= 3) as i64 + 5 * (b.wand >= 3) as i64;
    if p == 0 {
        return Ok(n);
    }
    let prev = tx
        .query_row(
            "SELECT rem FROM summon46_xp WHERE g=? AND u=?",
            params![g as i64, u as i64],
            |r| r.get::<_, i64>(0),
        )
        .optional()?
        .unwrap_or(0);
    let bonus = n as i128 * p as i128 + prev as i128;
    tx.execute("INSERT INTO summon46_xp(g,u,rem) VALUES(?,?,?) ON CONFLICT(g,u) DO UPDATE SET rem=excluded.rem",params![g as i64,u as i64,(bonus%100)as i64])?;
    n.checked_add((bonus / 100) as i64)
        .ok_or(rusqlite::Error::IntegralValueOutOfRange(0, n))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cumulative_and_dormant() -> Result<()> {
        let mut db = Connection::open_in_memory()?;
        super::super::prepare(&db)?;
        let tx = db.transaction()?;
        let owner = Store { c: &tx, g: 1, u: 2 };
        let mut state = owner.load()?;
        for _ in 0..6 {
            state.lines[1].add_copy()
        }
        owner.save(&state)?;
        assert_eq!(benefits(&tx, 1, 2)?.feed(100), 100);
        for _ in 0..6 {
            state.lines[0].add_copy()
        }
        owner.save(&state)?;
        let b = benefits(&tx, 1, 2)?;
        assert_eq!(
            (b.feed(100), b.income(100), b.daily(100), b.hours(24)),
            (92, 110, 105, 27)
        );
        assert_eq!(boosted_xp(&tx, 1, 2, 10)?, 11);
        assert_eq!(boosted_xp(&tx, 2, 2, 10)?, 10);
        assert_eq!(boosted_xp(&tx, 1, 2, 10)?, 12);
        Ok(())
    }
}
