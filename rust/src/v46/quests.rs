//! Progress is derived from distinct server actions, never from a client-supplied count.
//! Day and week slots keep the same key even after a replacement.
use super::{add_xp, change_sparks, coins, error, grant, premium};
use crate::{db::Wallet, economy::EconomySettings};
use rand::Rng;
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};

pub(super) fn prepare(c: &Connection) -> Result<()> {
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS v46_entry(g INTEGER,u INTEGER,day INTEGER,PRIMARY KEY(g,u));
    CREATE TABLE IF NOT EXISTS v46_events(g INTEGER,u INTEGER,day INTEGER,kind TEXT,item TEXT,PRIMARY KEY(g,u,day,kind,item));
    CREATE TABLE IF NOT EXISTS v46_prizes(g INTEGER,u INTEGER,kind TEXT,seq INTEGER,at INTEGER,PRIMARY KEY(g,u,kind,seq));
    CREATE TABLE IF NOT EXISTS v46_notifications(id INTEGER PRIMARY KEY,g INTEGER,u INTEGER,text TEXT,at INTEGER);
    CREATE INDEX IF NOT EXISTS notice46 ON v46_notifications(g,u,id);")
}
const DAY: i64 = 86400;
const MSK: i64 = 10800;
const MILESTONES: [(i64, i64, &str); 7] = [
    (3, 1000, ""),
    (7, 5000, ""),
    (14, 15000, ""),
    (21, 25000, ""),
    (30, 50000, "Рассвет"),
    (60, 100000, "Полярная ночь"),
    (100, 250000, "Безупречный"),
];
fn day(now: i64) -> i64 {
    (now + MSK).div_euclid(DAY)
}
fn monday(d: i64) -> i64 {
    d - (d + 3).rem_euclid(7)
}
/// Read-only sidebar indicator; never settles quests, pays rewards or creates entries.
pub(crate) fn sidebar_pending(c: &Connection, g: i64, u: i64, now: i64) -> Result<bool> {
    let d = day(now);
    let mon = monday(d);
    let done: i64 = c.query_row(
        "SELECT count(*) FROM v46_claims WHERE g=?1 AND u=?2 AND period IN (?3,?4) AND slot BETWEEN 0 AND 2",
        params![g,u,d*2,mon*2+1], |r| r.get(0))?;
    if done < 6 { return Ok(true); }
    let first = c.query_row("SELECT day FROM v46_entry WHERE g=? AND u=?", params![g,u], |r| r.get::<_,i64>(0)).optional()?;
    let Some(first) = first else { return Ok(false); };
    let begin = monday(first)+14*(mon-monday(first)).div_euclid(14);
    if begin != mon { return Ok(false); }
    c.query_row("SELECT NOT EXISTS(SELECT 1 FROM v46_prizes WHERE g=? AND u=? AND kind='assignment' AND seq=?)",params![g,u,begin], |r|r.get(0))
}
fn notify(tx: &Transaction, w: Wallet, text: String, now: i64) -> Result<()> {
    tx.execute(
        "INSERT INTO v46_notifications(g,u,text,at) VALUES(?,?,?,?)",
        params![w.guild as i64, w.user as i64, text, now],
    )?;
    Ok(())
}
pub(super) fn notices(tx: &Transaction, w: Wallet) -> Result<Vec<String>> {
    let q = [w.guild as i64, w.user as i64];
    let out = tx
        .prepare("SELECT text FROM v46_notifications WHERE g=? AND u=? ORDER BY id")?
        .query_map(q, |r| r.get(0))?
        .collect::<Result<Vec<_>>>()?;
    if !out.is_empty() {
        tx.execute("DELETE FROM v46_notifications WHERE g=? AND u=?", q)?;
    }
    Ok(out)
}

#[derive(Default)]
struct Activity {
    events: BTreeMap<&'static str, BTreeSet<String>>,
    completed: BTreeSet<i64>,
}
impl Activity {
    fn count(&self, k: &str) -> i64 {
        self.events.get(k).map_or(0, |v| v.len() as i64)
    }
    fn practice(&self) -> i64 {
        self.count("practice").min(2)
    }
    fn played(&self) -> bool {
        self.count("word") > 0 || self.practice() >= 2
    }
}
#[derive(Clone, Copy)]
struct Goal(&'static str, &'static str, i64, i64);
impl Goal {
    fn preview(self) -> Value {
        json!({"title":self.0,"route":self.1,"n":self.2.min(self.3),"target":self.3})
    }
}
fn daily(a: &Activity) -> [Vec<Goal>; 3] {
    let played = a.played();
    [
        vec![
            Goal(
                "Забрать бонус дня или собрать доход питомцев",
                "bonus",
                a.count("bonus") + a.count("income"),
                1,
            ),
            Goal("Примерить два оформления", "look", a.count("look"), 2),
        ],
        vec![
            Goal(
                "Завершить слово дня или две тренировки по покеру",
                "words",
                if played { 2 } else { a.practice() },
                2,
            ),
            Goal(
                "Ввести три слова, угадать раньше или пройти две тренировки",
                "words",
                if played { 3 } else { a.count("attempt") },
                3,
            ),
        ],
        vec![
            Goal(
                "Изучить три вида питомцев в каталоге",
                "species",
                a.count("species"),
                3,
            ),
            Goal(
                "Сравнить расходы за два периода",
                "period",
                a.count("period"),
                2,
            ),
        ],
    ]
}
fn weekly(a: &[Activity; 7], days: i64) -> [Vec<Goal>; 3] {
    let total = a.iter().map(|d| d.completed.len() as i64).sum();
    let count = |f: fn(&Activity) -> bool| a.iter().filter(|d| f(d)).count() as i64;
    let mut regularity = vec![
        Goal(
            "Выполнять ежедневные задания",
            "today",
            total,
            8.min(days * 2),
        ),
        Goal(
            "Закрывать все три задания дня",
            "today",
            count(|d| d.completed.len() == 3),
            days.min(3),
        ),
    ];
    if days >= 4 {
        regularity.push(Goal(
            "Забирать бонус в разные дни",
            "bonus",
            count(|d| d.count("bonus") > 0),
            4,
        ));
    }
    let mut play = vec![
        Goal(
            "Завершать слово дня в разные дни",
            "words",
            count(|d| d.count("word") > 0),
            days.min(3),
        ),
        Goal(
            "В разные дни проходить слово или две тренировки",
            "words",
            count(Activity::played),
            days.min(3),
        ),
    ];
    if days >= 2 {
        play.push(Goal(
            "Завершить слово на двух языках",
            "words",
            languages(a),
            2,
        ));
    }
    let unique = a
        .iter()
        .flat_map(|d| d.events.get("section").into_iter().flatten())
        .collect::<BTreeSet<_>>()
        .len() as i64;
    [
        regularity,
        play,
        vec![
            Goal(
                "Завершать исследования дня",
                "today",
                count(|d| d.completed.contains(&2)),
                days.min(3),
            ),
            Goal(
                "Выполнить задания в разных разделах",
                "today",
                unique,
                4.min(days * 2),
            ),
        ],
    ]
}
fn languages(a: &[Activity; 7]) -> i64 {
    a.iter()
        .flat_map(|d| d.events.get("word").into_iter().flatten())
        .collect::<BTreeSet<_>>()
        .len() as i64
}

pub(crate) fn record(tx: &Transaction, w: Wallet, now: i64, kind: &str, item: &str) -> Result<()> {
    if tx.execute(
        "INSERT OR IGNORE INTO v46_events VALUES(?,?,?,?,?)",
        params![w.guild as i64, w.user as i64, day(now), kind, item],
    )? > 0
    {
        tx.execute(
            "INSERT OR IGNORE INTO v46_players(g,u) VALUES(?,?)",
            [w.guild as i64, w.user as i64],
        )?;
        settle(tx, w, now, None)?;
    }
    Ok(())
}
fn history(tx: &Transaction, w: Wallet, mon: i64) -> Result<[Activity; 7]> {
    let q = [w.guild as i64, w.user as i64, mon, mon + 6];
    let mut a: [Activity; 7] = Default::default();
    let mut stmt = tx.prepare(
        "SELECT day,kind,item FROM v46_events WHERE g=? AND u=? AND day BETWEEN ? AND ?",
    )?;
    let mut rows = stmt.query(q)?;
    while let Some(row) = rows.next()? {
        let kind = row.get::<_, String>(1)?;
        if let Some(k) = [
            "bonus", "income", "look", "attempt", "word", "practice", "species", "period",
            "section",
        ]
        .into_iter()
        .find(|k| *k == kind)
        {
            a[(row.get::<_, i64>(0)? - mon) as usize]
                .events
                .entry(k)
                .or_default()
                .insert(row.get(2)?);
        }
    }
    let mut stmt=tx.prepare("SELECT period,slot FROM v46_claims WHERE g=? AND u=? AND period BETWEEN ? AND ? AND period%2=0")?;
    let mut rows = stmt.query(params![
        w.guild as i64,
        w.user as i64,
        mon * 2,
        (mon + 6) * 2
    ])?;
    while let Some(row) = rows.next()? {
        a[(row.get::<_, i64>(0)? / 2 - mon) as usize]
            .completed
            .insert(row.get(1)?);
    }
    Ok(a)
}
fn settle(tx: &Transaction, w: Wallet, now: i64, swap: Option<&Value>) -> Result<Value> {
    let d = day(now);
    let mon = monday(d);
    let today = (d - mon) as usize;
    let (g, u) = (w.guild as i64, w.user as i64);
    tx.execute("INSERT OR IGNORE INTO v46_entry VALUES(?,?,?)", [g, u, d])?;
    let first = tx.query_row("SELECT day FROM v46_entry WHERE g=? AND u=?", [g, u], |r| {
        r.get::<_, i64>(0)
    })?;
    let days = (mon + 7 - first).clamp(1, 7);
    let mut a = history(tx, w, mon)?;
    let limit = if premium(tx, w.guild, w.user)? { 2 } else { 1 };
    let mut list = vec![];
    let mut weekly_done = 0;
    let mut accepted = false;
    for week in [false, true] {
        let start = if week { mon } else { d };
        let period = start * 2 + week as i64;
        let reward = if week { 40 } else { 10 };
        let until = (start + if week { 7 } else { 1 }) * DAY - MSK;
        let rotation = if week { (mon + 3).div_euclid(7) } else { d };
        let options = if week {
            weekly(&a, days)
        } else {
            daily(&a[today])
        };
        let used = tx.query_row(
            "SELECT count(*) FROM v46_swaps WHERE g=? AND u=? AND period=?",
            [g, u, period],
            |r| r.get::<_, i64>(0),
        )?;
        for (i, pool) in options.iter().enumerate() {
            let slot = i as i64;
            let q = [g, u, period, slot];
            let mut swapped: bool = tx.query_row(
                "SELECT EXISTS(SELECT 1 FROM v46_swaps WHERE g=? AND u=? AND period=? AND slot=?)",
                q,
                |r| r.get(0),
            )?;
            let mut done: bool = tx.query_row(
                "SELECT EXISTS(SELECT 1 FROM v46_claims WHERE g=? AND u=? AND period=? AND slot=?)",
                q,
                |r| r.get(0),
            )?;
            let mut ix = (rotation + slot + swapped as i64).rem_euclid(pool.len() as i64) as usize;
            if let Some(b) = swap.filter(|b| b["period"] == period && b["slot"] == slot) {
                if swapped || done || used >= limit || b["task"] != ix || pool[ix].2 >= pool[ix].3 {
                    return Ok(error("Замена уже недоступна. Обнови задания."));
                }
                tx.execute("INSERT INTO v46_swaps VALUES(?,?,?,?)", q)?;
                ix = (ix + 1) % pool.len();
                swapped = true;
                accepted = true;
            }
            let goal = pool[ix];
            if !done && goal.2 >= goal.3 {
                tx.execute(
                    "INSERT INTO v46_claims VALUES(?,?,?,?,?,?)",
                    [g, u, period, slot, reward, now],
                )?;
                if !change_sparks(tx, w, reward, goal.0)? {
                    return Err(rusqlite::Error::InvalidQuery);
                }
                notify(tx, w, format!("{} · +{} Искр", goal.0, reward), now)?;
                done = true;
                if !week {
                    a[today].completed.insert(slot);
                    let route = if goal.1 == "bonus" && a[today].count("bonus") == 0 {
                        "pets"
                    } else {
                        goal.1
                    };
                    tx.execute(
                        "INSERT OR IGNORE INTO v46_events VALUES(?,?,?,'section',?)",
                        params![g, u, d, route],
                    )?;
                    a[today]
                        .events
                        .entry("section")
                        .or_default()
                        .insert(route.to_string());
                }
            }
            if week && done {
                weekly_done += 1
            }
            let mut v = goal.preview();
            if done {
                v["n"] = json!(goal.3)
            }
            v["weekly"] = json!(week);
            v["period"] = json!(period);
            v["slot"] = json!(slot);
            v["task"] = json!(ix);
            v["until"] = json!(until);
            v["swapped"] = json!(swapped);
            v["reward"] = json!(reward);
            v["done"] = json!(done);
            v["next"] = pool[(ix + 1) % pool.len()].preview();
            list.push(v)
        }
    }
    if swap.is_some() && !accepted {
        return Ok(error("Период уже сменился. Обнови задания."));
    }
    if a[today].completed.len() == 3 {
        tx.execute(
            "INSERT OR IGNORE INTO v46_prizes VALUES(?,?,'day',?,?)",
            [g, u, d, now],
        )?;
    }
    let full: i64 = tx.query_row(
        "SELECT count(*) FROM v46_prizes WHERE g=? AND u=? AND kind='day'",
        [g, u],
        |r| r.get(0),
    )?;
    for (days, n, style) in MILESTONES {
        if full >= days
            && tx.execute(
                "INSERT OR IGNORE INTO v46_prizes VALUES(?,?,'threshold',?,?)",
                [g, u, days, now],
            )? > 0
        {
            // A full day always includes an action with an opened wallet.
            coins(tx, w, n, "Полностью закрытые дни")?;
            if !style.is_empty() {
                grant(tx, w, style)?;
            }
            notify(
                tx,
                w,
                format!("Закрыто дней · {}. Начислено {} монет {}", days, n, style),
                now,
            )?;
        }
    }
    let cycle = (mon - monday(first)).div_euclid(14);
    let begin = monday(first) + 14 * cycle;
    let active = mon == begin;
    let assignments = [
        (
            "Выполни 15 ежедневных заданий",
            "daily",
            a.iter().map(|d| d.completed.len() as i64).sum::<i64>(),
            15,
            30000,
        ),
        ("Заверши слово на трёх языках", "words", languages(&a), 3, 25000),
        (
            "Проведи пять исследований",
            "daily",
            a.iter().filter(|d| d.completed.contains(&2)).count() as i64,
            5,
            20000,
        ),
        ("Заверши три задания недели", "weekly", weekly_done, 3, 35000),
    ];
    // A newcomer on a short week can finish the adapted weekly set.
    let index = if cycle == 0 && first > begin + 2 {
        3
    } else {
        cycle.rem_euclid(4) as usize
    };
    let (title, route, n, target, cash) = assignments[index];
    if active
        && n >= target
        && tx.execute(
            "INSERT OR IGNORE INTO v46_prizes VALUES(?,?,'assignment',?,?)",
            [g, u, begin, now],
        )? > 0
    {
        coins(tx, w, cash, "Поручение Малфоид")?;
        let xp=crate::summon46::boosted_xp(tx,w.guild,w.user,cash/100)?;
        add_xp(tx, w, xp)?;
        notify(
            tx,
            w,
            format!("Поручение Малфоид · +{} монет и {} XP", cash, xp),
            now,
        )?;
    }
    let (total,paid):(i64,bool)=tx.query_row("SELECT count(*),coalesce(max(seq=?),0) FROM v46_prizes WHERE g=? AND u=? AND kind='assignment'",[begin,g,u],|r|Ok((r.get(0)?,r.get(1)?)))?;
    if total >= 4 {
        grant(tx, w, "Поверенный Малфоид")?;
    }
    Ok(
        json!({"list":list,"limit":limit,"full":full,"milestones":MILESTONES,
        "special":{"active":active,"route":route,"title":title,"n":if paid{target}else if active{n}else{0},
        "target":target,"coins":cash,"xp":cash/100,"until":(begin+7)*DAY-MSK,"next":(begin+14)*DAY-MSK,"total":total,"done":paid},
        "seen":a[today].events}),
    )
}

pub(super) fn tasks(
    tx: &Transaction,
    w: Wallet,
    e: &EconomySettings,
    action: &str,
    b: &Value,
    now: i64,
) -> Result<Value> {
    use crate::economy;
    let mut earned = 0;
    let date = chrono::DateTime::from_timestamp(now, 0)
        .ok_or(rusqlite::Error::InvalidQuery)?
        .with_timezone(&e.timezone)
        .date_naive();
    match action {
        "work" => {
            let n = rand::rng().random_range(e.work_min..=e.work_max);
            let Ok(claim) = economy::work_on(tx, w, n, now as f64, e.work_cooldown)? else {
                return Ok(error("Подработка пока недоступна."));
            };
            earned = claim.total();
        }
        "daily" => {
            let Ok((_, claim)) = economy::daily_on(tx, w, e, date, now as f64)? else {
                return Ok(error("Бонус уже получен."));
            };
            earned = claim.total();
        }
        "view" => {
            let kind = b["kind"].as_str().unwrap_or("");
            let item = b["item"].as_str().unwrap_or("");
            let valid = match kind {
                "species" => crate::pets::SPECIES
                    .iter()
                    .any(|p| p.key == item && !matches!(p.rarity, "secret" | "beyond")),
                "look" => matches!(item, "library" | "night" | "campus"),
                "period" => matches!(item, "7" | "30"),
                _ => false,
            };
            if !valid || b["period"] != day(now) * 2 {
                return Ok(error("Обнови список заданий."));
            }
            tx.execute(
                "INSERT OR IGNORE INTO v46_events VALUES(?,?,?,?,?)",
                params![w.guild as i64, w.user as i64, day(now), kind, item],
            )?;
        }
        "swap" | "state" => {}
        _ => return Ok(error("Нет такого действия.")),
    }
    let mut out = settle(tx, w, now, (action == "swap").then_some(b))?;
    if out["error"].is_string() {
        return Ok(out);
    }
    out["earned"] = json!(earned);
    // Slash commands use fractional seconds, so round the shared cooldown up, never early.
    out["server_now"] = json!(now);
    out["work"] = json!((w.open(tx)?.1 + e.work_cooldown as f64).ceil() as i64);
    out["work_range"] = json!([e.work_min,e.work_max]);
    out["work_cooldown"] = json!(e.work_cooldown);
    out["work_bonus"] = json!(economy::work_bonus(tx,w,now as f64)?);
    out["work_last"] = json!(economy::last_work_receipt(tx,w)?.map(|(job,total)|json!({"job":job,"total":total})));
    out["daily_base"] = json!(e.daily_bonus);
    out["bonus"] = json!(tx.query_row(
        "SELECT EXISTS(SELECT 1 FROM daily_bonus WHERE guild_id=? AND user_id=? AND last_day=?)",
        params![w.guild as i64, w.user as i64, date.to_string()],
        |r| r.get::<_, bool>(0)
    )?);
    out["catalog"] = json!(crate::pets::SPECIES
        .iter()
        .filter(|p| !matches!(p.rarity, "secret" | "beyond"))
        .map(|p| json!({"key":p.key,"name":p.name,"income":p.income}))
        .collect::<Vec<_>>());
    let mut periods = vec![];
    for span in [7, 30] {
        let start = (day(now) + 1 - span) * DAY - MSK;
        let (plus,minus):(i64,i64)=tx.query_row("SELECT coalesce(sum(max(delta,0)),0),coalesce(sum(max(-delta,0)),0) FROM v46_ledger WHERE g=? AND u=? AND kind='coins' AND at>=?",params![w.guild as i64,w.user as i64,start],|r|Ok((r.get(0)?,r.get(1)?)))?;
        periods.push(json!({"days":span,"plus":plus,"minus":minus}));
    }
    out["periods"] = json!(periods);
    Ok(out)
}

#[cfg(test)]
mod sidebar_tests {
    use super::*;
    #[test]
    fn attention_tracks_only_current_player_and_period_without_settling() -> Result<()> {
        let c=Connection::open_in_memory()?;
        prepare(&c)?;
        c.execute_batch("CREATE TABLE v46_claims(g INTEGER,u INTEGER,period INTEGER,slot INTEGER,amount INTEGER,at INTEGER,PRIMARY KEY(g,u,period,slot));")?;
        let now=1_798_640_000; let d=day(now); let mon=monday(d);
        assert!(sidebar_pending(&c,1,2,now)?);
        for period in [d*2,mon*2+1] { for slot in 0..3 {
            c.execute("INSERT INTO v46_claims VALUES(?,?,?,?,0,0)",params![1,2,period,slot])?;
        }}
        assert!(!sidebar_pending(&c,1,2,now)?);
        assert!(sidebar_pending(&c,2,2,now)?);
        assert!(sidebar_pending(&c,1,3,now)?);
        assert!(sidebar_pending(&c,1,2,now+86_400)?);
        c.execute("INSERT INTO v46_entry VALUES(1,2,?)",[mon])?;
        assert!(sidebar_pending(&c,1,2,now)?);
        c.execute("INSERT INTO v46_prizes VALUES(1,2,'assignment',?,0)",[mon])?;
        assert!(!sidebar_pending(&c,1,2,now)?);
        assert_eq!(c.query_row("SELECT count(*) FROM v46_claims",[],|r|r.get::<_,i64>(0))?,6);
        Ok(())
    }
}
