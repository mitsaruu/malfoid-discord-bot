//! Европейская рулетка с одним общим раундом на сервер.

use crate::{
    db::{Database, Wallet},
    economy::MAX_BET,
    wagers, Data,
};
use poise::serenity_prelude as s;
use rand::Rng;
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::Mutex;
use std::time::{Duration, Instant};

const BET_WINDOW: Duration = Duration::from_secs(15);
const SPIN_TIME: Duration = Duration::from_secs(5);
const RESULT_TIME: Duration = Duration::from_secs(3);
const MIN_BET: i64 = 10;
const MAX_BETS: usize = 50;
const HISTORY_LIMIT: i64 = 10;
const HELP_BUTTON: &str = "roulette:help";
const RED: [u8; 18] = [
    1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
];
const GROUPS: &[(&str, &str, Space)] = &[
    ("red", "Красное", Space::Color(true)),
    ("black", "Чёрное", Space::Color(false)),
    ("even", "Чётное", Space::Parity(true)),
    ("odd", "Нечётное", Space::Parity(false)),
    ("1-18", "1–18", Space::Range(1, 18)),
    ("19-36", "19–36", Space::Range(19, 36)),
    ("1st", "1-я колонка", Space::Column(1)),
    ("2nd", "2-я колонка", Space::Column(2)),
    ("3rd", "3-я колонка", Space::Column(3)),
    ("1-12", "1–12", Space::Range(1, 12)),
    ("13-24", "13–24", Space::Range(13, 24)),
    ("25-36", "25–36", Space::Range(25, 36)),
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Space {
    Color(bool),
    Parity(bool),
    Range(u8, u8),
    Column(u8),
    Number(u8),
}

impl Space {
    fn parse(text: &str) -> Option<(Self, String)> {
        let text = text.trim().to_lowercase().replace('–', "-");
        if let Some(&(key, _, space)) = GROUPS
            .iter()
            .find(|(key, label, _)| *key == text || label.to_lowercase().replace('–', "-") == text)
        {
            return Some((space, key.into()));
        }
        let number = text.parse::<u8>().ok()?;
        (number <= 36 && number.to_string() == text).then_some((Self::Number(number), text))
    }

    /// Множитель полной выплаты, включая поставленные монеты.
    fn multiplier(self, number: u8) -> i64 {
        if let Self::Number(wanted) = self {
            return if number == wanted { 36 } else { 0 };
        }
        if number == 0 {
            return 0;
        }
        match self {
            Self::Color(red) if RED.contains(&number) == red => 2,
            Self::Parity(even) if (number % 2 == 0) == even => 2,
            Self::Range(first, last) if (first..=last).contains(&number) => {
                if last - first == 11 {
                    3
                } else {
                    2
                }
            }
            Self::Column(column) if (number - 1) % 3 + 1 == column => 3,
            _ => 0,
        }
    }
}

struct Bet {
    ticket: u64,
    user: u64,
    name: String,
    amount: i64,
    key: String,
    space: Space,
    request_id: String,
}

impl Bet {
    fn payout(&self, number: Option<u8>) -> i64 {
        number.map_or(self.amount, |number| {
            self.amount * self.space.multiplier(number)
        })
    }

    fn public_snapshot(&self, payout: Option<i64>) -> Value {
        let mut row = json!({
            "user_id": self.user.to_string(),
            "name": self.name,
            "amount": self.amount,
            "space": self.key,
        });
        if let Some(payout) = payout {
            row["payout"] = json!(payout);
        }
        row
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Phase {
    Betting,
    Spinning(u8),
    Refunding,
    Results,
}

struct Round {
    id: u64,
    phase: Phase,
    deadline: Instant,
    bets: Vec<Bet>,
    cancelled: HashSet<(u64, String)>,
}

impl Round {
    fn new(now: Instant) -> Self {
        Self {
            id: new_id(),
            phase: Phase::Betting,
            deadline: now + BET_WINDOW,
            bets: Vec::new(),
            cancelled: HashSet::new(),
        }
    }
}

struct Completed {
    id: u64,
    number: Option<u8>,
    bets: Vec<Bet>,
}

struct Table {
    round: Round,
    last_result: Option<Completed>,
    // Keep retry receipts from the latest wagered round through any number of empty spins.
    last_wagered_round: Option<Completed>,
}

fn new_id() -> u64 {
    rand::random::<u64>() | (1 << 63)
}

fn read_history(connection: &Connection, guild: u64) -> rusqlite::Result<Vec<Value>> {
    let mut query = connection.prepare(
        "SELECT round_id, number FROM miniapp_roulette_history
         WHERE guild_id = ?1 ORDER BY id DESC LIMIT ?2",
    )?;
    let rows = query.query_map(params![guild as i64, HISTORY_LIMIT], |row| {
        let round_id = row.get::<_, i64>(0)? as u64;
        let number = row.get::<_, u8>(1)?;
        Ok(json!({"id": round_id.to_string(), "number": number}))
    })?;
    rows.collect()
}

fn own_bets(bets: &[Bet], user: u64) -> Vec<Value> {
    bets.iter()
        .filter(|bet| bet.user == user)
        .map(|bet| json!({"request_id": bet.request_id, "space": bet.key, "amount": bet.amount}))
        .collect()
}

impl Completed {
    fn snapshot(&self, user: u64) -> Value {
        let mut totals = BTreeMap::new();
        let mut bets = Vec::with_capacity(self.bets.len());
        for bet in &self.bets {
            let payout = bet.payout(self.number);
            bets.push(bet.public_snapshot(Some(payout)));
            let (name, total) = totals.entry(bet.user).or_insert((bet.name.as_str(), 0));
            *name = &bet.name;
            *total += payout - bet.amount;
        }
        let mut players: Vec<_> = totals.into_iter().collect();
        players.sort_by_key(|&(user, (_, net))| (std::cmp::Reverse(net), user));
        json!({
            "id": self.id.to_string(),
            "number": self.number,
            "refunded": self.number.is_none(),
            "bets": bets,
            "your_bets": own_bets(&self.bets, user),
            "players": players.into_iter().map(|(id, (name, net))| json!({
                "id": id.to_string(), "name": name, "net": net,
            })).collect::<Vec<_>>(),
        })
    }
}

impl Table {
    fn new(now: Instant) -> Self {
        Self {
            round: Round::new(now),
            last_result: None,
            last_wagered_round: None,
        }
    }

    fn maintain(&mut self, db: &Database, guild: u64, clock: &impl Fn() -> Instant) {
        let now = clock();
        let round = &mut self.round;
        if now < round.deadline {
            return;
        }
        if round.phase == Phase::Betting {
            // Choose the number once under the same lock as wager placement.
            round.phase = Phase::Spinning(rand::rng().random_range(0..=36));
            round.deadline += SPIN_TIME;
            if now < round.deadline {
                return;
            }
        }
        if round.phase == Phase::Results {
            self.round = Round::new(now);
            return;
        }
        let mut number = None;
        if let Phase::Spinning(drawn) = round.phase {
            let payouts: Vec<_> = round
                .bets
                .iter()
                .map(|bet| (bet.ticket, bet.payout(Some(drawn))))
                .collect();
            let settled = db.transaction(|tx| {
                if !payouts.is_empty() {
                    wagers::settle_on(tx, round.id, &payouts)?;
                }
                tx.execute(
                    "INSERT INTO miniapp_roulette_history (guild_id, round_id, number) VALUES (?1, ?2, ?3)",
                    params![guild as i64, round.id as i64, drawn],
                )?;
                tx.execute(
                    "DELETE FROM miniapp_roulette_history WHERE id IN (
                         SELECT id FROM miniapp_roulette_history
                         WHERE guild_id = ?1 ORDER BY id DESC LIMIT -1 OFFSET ?2
                     )",
                    params![guild as i64, HISTORY_LIMIT],
                )?;
                Ok(())
            });
            match settled {
                Ok(()) => number = Some(drawn),
                Err(error) => {
                    eprintln!("Mini App roulette {}: settlement failed: {error}", round.id);
                    // Empty spins have no escrow to refund. Retry history with the same draw.
                    if round.bets.is_empty() {
                        return;
                    }
                    round.phase = Phase::Refunding;
                }
            }
        }
        if round.phase == Phase::Refunding {
            if let Err(error) = wagers::refund(db, Some(round.id)) {
                eprintln!("Mini App roulette {}: refund failed: {error}", round.id);
                return;
            }
        }
        let completed = Completed {
            id: round.id,
            number,
            bets: std::mem::take(&mut round.bets),
        };
        let has_wagers = !completed.bets.is_empty();
        let previous = self.last_result.replace(completed);
        if has_wagers {
            self.last_wagered_round = None;
        } else if let Some(wagered) = previous.filter(|result| !result.bets.is_empty()) {
            self.last_wagered_round = Some(wagered);
        }
        round.phase = Phase::Results;
        round.deadline = clock() + RESULT_TIME;
    }

    fn snapshot(
        &self,
        user: u64,
        balance: i64,
        now: Instant,
        bet_error: Option<String>,
        history: Vec<Value>,
    ) -> Value {
        let (phase, duration) = match self.round.phase {
            Phase::Betting => ("betting", BET_WINDOW),
            Phase::Spinning(_) => ("spinning", SPIN_TIME),
            Phase::Refunding => ("refunding", Duration::ZERO),
            Phase::Results => ("results", RESULT_TIME),
        };
        let bets = if self.round.phase == Phase::Results {
            &self.last_result.as_ref().unwrap().bets
        } else {
            &self.round.bets
        };
        let mut round = json!({
            "id": self.round.id.to_string(),
            "phase": phase,
            "duration_ms": duration.as_millis() as u64,
            "remaining_ms": self.round.deadline.saturating_duration_since(now).as_millis() as u64,
            "bet_count": bets.len(),
            "player_count": bets.iter().map(|bet| bet.user).collect::<HashSet<_>>().len(),
            "bets": bets.iter().map(|bet| bet.public_snapshot(None)).collect::<Vec<_>>(),
            "your_bets": own_bets(bets, user),
        });
        if let Phase::Spinning(number) = self.round.phase {
            round["number"] = json!(number);
        }
        let last_wagered_round = self.last_wagered_round.as_ref().map(|result| {
            json!({
                "id": result.id.to_string(),
                "refunded": result.number.is_none(),
                "your_bets": own_bets(&result.bets, user),
            })
        });
        json!({
            "user_id": user.to_string(),
            "balance": balance,
            "min_bet": MIN_BET,
            "max_bet": MAX_BET,
            "max_bets": MAX_BETS,
            "round_id": self.round.id.to_string(),
            "round": round,
            "last_result": self.last_result.as_ref().map(|last| last.snapshot(user)),
            "last_wagered_round": last_wagered_round,
            "history": history,
            "bet_error": bet_error,
        })
    }

    fn accepted(&self, wager: &Wager<'_>, user: u64) -> bool {
        let matches = |bets: &[Bet]| {
            bets.iter()
                .any(|bet| bet.user == user && bet.request_id == wager.request_id)
        };
        (wager.round_id == self.round.id && matches(&self.round.bets))
            || self
                .last_result
                .iter()
                .chain(&self.last_wagered_round)
                .any(|result| result.id == wager.round_id && matches(&result.bets))
    }
}

struct Wager<'a> {
    confirmed: Option<i64>,
    round_id: u64,
    request_id: &'a str,
    bet: &'a str,
    key: String,
    space: Space,
}

impl<'a> Wager<'a> {
    fn parse(body: &'a Value) -> Result<Self, String> {
        let round_id = body["round_id"]
            .as_str()
            .and_then(|id| id.parse().ok())
            .ok_or("Нужен номер раунда.")?;
        let request_id = body["request_id"]
            .as_str()
            .filter(|id| {
                (1..=64).contains(&id.len())
                    && id
                        .bytes()
                        .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
            })
            .ok_or("Неверный номер ставки.")?;
        let bet = body["bet"]
            .as_str()
            .filter(|bet| !bet.is_empty() && bet.len() <= 64)
            .ok_or("Укажите сумму ставки.")?;
        let (space, key) = body["space"]
            .as_str()
            .filter(|space| space.len() <= 64)
            .and_then(Space::parse)
            .ok_or("Выберите клетку на столе.")?;
        Ok(Self {
            confirmed: body["confirmed"].as_i64(),
            round_id,
            request_id,
            bet,
            key,
            space,
        })
    }
}

#[derive(Default)]
pub struct State(Mutex<HashMap<u64, Table>>);

impl State {
    fn register_guilds(&self, guilds: impl IntoIterator<Item = u64>, clock: impl Fn() -> Instant) {
        let mut tables = self.0.lock().unwrap_or_else(|error| error.into_inner());
        let now = clock();
        for guild in guilds {
            tables.entry(guild).or_insert_with(|| Table::new(now));
        }
    }

    fn act(
        &self,
        db: &Database,
        wallet: Wallet<'_>,
        action: &str,
        body: &Value,
        clock: impl Fn() -> Instant,
    ) -> rusqlite::Result<Result<Value, String>> {
        let wager = match action {
            "state" | "cancel" => None,
            "bet" => match Wager::parse(body) {
                Ok(wager) => Some(wager),
                Err(error) => return Ok(Err(error)),
            },
            _ => return Ok(Err("Неизвестное действие рулетки.".into())),
        };
        let mut tables = self.0.lock().unwrap_or_else(|error| error.into_inner());
        let table = tables
            .entry(wallet.guild)
            .or_insert_with(|| Table::new(clock()));
        table.maintain(db, wallet.guild, &clock);

        let mut bet_error = None;
        if action == "cancel" {
            let round = &mut table.round;
            let id = body["request_id"].as_str().unwrap_or_default();
            if round.phase != Phase::Betting || body["round_id"] != round.id.to_string() {
                bet_error = Some("Раунд уже закрыт.".into());
            } else if let Some(index) = round.bets.iter().position(|b| b.user == wallet.user && b.request_id == id) {
                let b = &round.bets[index];
                let removed = db.transaction(|tx| {
                    if clock() >= round.deadline { return Ok(false); }
                    let n = tx.execute(
                        "DELETE FROM game_wagers WHERE ticket=? AND round_id=? AND guild_id=? AND user_id=? AND amount=?",
                        params![b.ticket as i64,round.id as i64,wallet.guild as i64,b.user as i64,b.amount],
                    )?;
                    if n != 1 { return Err(rusqlite::Error::InvalidQuery); }
                    crate::profile::close(tx, b.ticket, b.amount, true)?;
                    crate::db::change_balance(tx, wallet.guild, b.user, b.amount)?;
                    Ok(true)
                })?;
                if removed {
                    let bet = round.bets.remove(index);
                    round.cancelled.insert((bet.user, bet.request_id));
                } else {
                    bet_error = Some("Раунд уже закрыт.".into());
                }
            } else if !round.cancelled.contains(&(wallet.user, id.to_owned())) {
                bet_error = Some("Ставка не найдена.".into());
            }
        }
        if let Some(wager) = wager.filter(|wager| !table.accepted(wager, wallet.user)) {
            let round = &mut table.round;
            if round.cancelled.contains(&(wallet.user, wager.request_id.to_owned())) {
                bet_error = Some("Ставка уже отменена.".into());
            } else if wager.round_id != round.id || round.phase != Phase::Betting {
                bet_error = Some("Раунд уже закрыт.".into());
            } else {
                let placed = db.transaction(|tx| {
                    wallet.open(tx)?;
                    // SQLite can block behind other games. Check the deadline with the lock held.
                    if clock() >= round.deadline {
                        return Ok(Err("Раунд уже закрыт.".into()));
                    }
                    if round.bets.len() >= MAX_BETS {
                        return Ok(Err("В этом раунде уже 50 ставок.".into()));
                    }
                    let ticket = if round.bets.is_empty() {
                        let in_use = tx.query_row(
                            "SELECT EXISTS(SELECT 1 FROM game_wagers WHERE round_id = ?1 OR ticket = ?1)",
                            [round.id as i64],
                            |row| row.get::<_, bool>(0),
                        )?;
                        if in_use {
                            return Ok(Err("Не удалось принять ставку. Дождитесь следующего раунда.".into()));
                        }
                        round.id
                    } else {
                        new_id()
                    };
                    Ok(wagers::place_game(tx, round.id, ticket, wallet.guild, wallet.user, wager.bet, MIN_BET, "roulette", wager.confirmed)?
                        .map(|amount| Bet {
                            ticket,
                            user: wallet.user,
                            name: wallet.name.to_owned(),
                            amount,
                            key: wager.key,
                            space: wager.space,
                            request_id: wager.request_id.to_owned(),
                        }))
                })?;
                match placed {
                    Ok(bet) => round.bets.push(bet),
                    Err(error) => bet_error = Some(error),
                }
                table.maintain(db, wallet.guild, &clock);
            }
        }
        let (balance, history) = {
            let connection = db.lock();
            (
                wallet.open(&connection)?.0,
                read_history(&connection, wallet.guild)?,
            )
        };

        // A wager rejection carries an authoritative snapshot. Transport failures can
        // then be retried with the same request ID without guessing whether it was debited.
        Ok(Ok(table.snapshot(
            wallet.user,
            balance,
            clock(),
            bet_error,
            history,
        )))
    }

    fn sweep(&self, db: &Database, clock: impl Fn() -> Instant) {
        let mut tables = self.0.lock().unwrap_or_else(|error| error.into_inner());
        for (&guild, table) in tables.iter_mut() {
            table.maintain(db, guild, &clock);
        }
    }
}

pub fn handle(
    data: &Data,
    guild: u64,
    user: u64,
    name: &str,
    action: &str,
    body: &Value,
) -> rusqlite::Result<Result<Value, String>> {
    data.roulette.act(
        &data.db,
        Wallet {
            guild,
            user,
            name,
            start: data.economy.start_balance,
        },
        action,
        body,
        Instant::now,
    )
}

/// Start tables for guilds announced by the gateway, before anyone opens the Activity.
pub fn register_guilds(data: &Data, guilds: impl IntoIterator<Item = u64>) {
    if data.miniapp_ready() {
        data.roulette.register_guilds(guilds, Instant::now);
    }
}

pub fn sweep(data: &Data) {
    data.roulette.sweep(&data.db, Instant::now);
}

/// Route the rules button on historical Discord messages to the Activity.
pub async fn pressed(ctx: &s::Context, press: &s::ComponentInteraction) -> Result<bool, s::Error> {
    if press.data.custom_id != HELP_BUTTON {
        return Ok(false);
    }
    press
        .create_response(
            ctx,
            s::CreateInteractionResponse::Message(
                s::CreateInteractionResponseMessage::new()
                    .content(
                        "Рулетка теперь в мини-приложении. Откройте /games и выберите «Рулетка».",
                    )
                    .ephemeral(true),
            ),
        )
        .await?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Fixture {
        state: State,
        db: crate::db::Database,
        now: Instant,
    }

    impl Fixture {
        fn new() -> Self {
            Self {
                state: State::default(),
                db: crate::db::Database::in_memory().unwrap(),
                now: Instant::now(),
            }
        }

        fn call(&self, user: u64, seconds: u64, action: &str, body: Value) -> Value {
            self.call_in(10, user, seconds, action, body)
        }

        fn call_in(&self, guild: u64, user: u64, seconds: u64, action: &str, body: Value) -> Value {
            self.state
                .act(
                    &self.db,
                    crate::db::Wallet {
                        guild,
                        user,
                        name: "Игрок",
                        start: 500,
                    },
                    action,
                    &body,
                    || self.now + Duration::from_secs(seconds),
                )
                .unwrap()
                .unwrap()
        }
    }

    #[test]
    fn registered_guilds_run_before_their_first_visitor() {
        let f = Fixture::new();
        f.state.register_guilds([10], || f.now);
        f.state
            .register_guilds([10, 11], || f.now + Duration::from_secs(10));
        for seconds in [15, 20, 20, 23] {
            f.state
                .sweep(&f.db, || f.now + Duration::from_secs(seconds));
        }

        let next = f.call(1, 23, "state", json!({}));
        assert_eq!(next["round"]["phase"], "betting");
        assert_eq!(next["round"]["remaining_ms"], 15000);
        assert_eq!(next["round"]["bet_count"], 0);
        let previous = &next["last_result"];
        assert!(previous["number"].as_u64().unwrap() <= 36);
        assert_ne!(next["round_id"], previous["id"]);
        assert_eq!(
            next["history"],
            json!([{"id": previous["id"], "number": previous["number"]}])
        );

        let other = f.call_in(11, 1, 23, "state", json!({}));
        assert_eq!(other["round"]["phase"], "betting");
        assert_eq!(other["round"]["remaining_ms"], 2000);
        assert_eq!(other["history"], json!([]));
    }

    #[test]
    fn an_empty_spin_keeps_its_number_when_history_temporarily_fails() {
        let f = Fixture::new();
        f.call(1, 0, "state", json!({}));
        let spinning = f.call(1, 15, "state", json!({}));
        f.db.lock()
            .execute_batch(
                "CREATE TRIGGER reject_roulette_history BEFORE INSERT ON miniapp_roulette_history
             BEGIN SELECT RAISE(ABORT, 'history unavailable'); END;",
            )
            .unwrap();
        let pending = f.call(1, 20, "state", json!({}));
        assert_eq!(pending["round"]["phase"], "spinning");
        assert_eq!(pending["round"]["number"], spinning["round"]["number"]);
        assert!(pending["last_result"].is_null());

        f.db.lock()
            .execute_batch("DROP TRIGGER reject_roulette_history")
            .unwrap();
        let settled = f.call(1, 21, "state", json!({}));
        assert_eq!(settled["round"]["phase"], "results");
        assert_eq!(
            settled["last_result"]["number"],
            spinning["round"]["number"]
        );
        assert_eq!(settled["history"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn cancel_only_own_before_deadline_once() {
        let f = Fixture::new();
        let open = f.call(1, 0, "state", json!({}));
        let body = json!({"round_id":open["round_id"],"request_id":"a","bet":"10","space":"0"});
        assert_eq!(f.call(1, 1, "bet", body.clone())["balance"],490);
        assert_eq!(f.call(2, 2, "cancel", body.clone())["round"]["bet_count"],1);
        for t in [3,4] {
            assert_eq!(f.call(1,t,"cancel",body.clone())["balance"],500);
        }
        assert_eq!(f.call(1,5,"bet",body.clone())["balance"],500);
        let mut next = body;
        next["request_id"] = json!("b");
        assert_eq!(f.call(1,6,"bet",next.clone())["balance"],490);
        assert_eq!(f.call(1,15,"cancel",next)["balance"],490);
    }

    #[test]
    fn minimum_bet_uses_the_open_window_and_settles_once() {
        let f = Fixture::new();
        let open = f.call(1, 0, "state", json!({}));
        assert_eq!(open["min_bet"], 10);
        assert_eq!(open["round"]["phase"], "betting");
        assert_eq!(open["round"]["bet_count"], 0);
        assert_eq!(open["round"]["remaining_ms"], 15000);
        let body = json!({
            "round_id": open["round_id"], "request_id": "minimum", "bet": "10", "space": "0",
        });
        let placed = f.call(1, 10, "bet", body.clone());
        assert!(placed["bet_error"].is_null());
        assert_eq!(placed["min_bet"], 10);
        assert_eq!(placed["balance"], 490);
        assert_eq!(placed["round"]["remaining_ms"], 5000);
        assert_eq!(placed["round"]["your_bets"][0]["amount"], 10);
        let retry = f.call(1, 11, "bet", body.clone());
        assert_eq!(retry["round"]["bet_count"], 1);
        assert_eq!(retry["balance"], 490);
        assert_eq!(retry["round"]["remaining_ms"], 4000);

        let spinning = f.call(1, 15, "bet", body.clone());
        assert_eq!(spinning["round"]["phase"], "spinning");
        assert_eq!(spinning["round"]["remaining_ms"], 5000);
        assert_eq!(spinning["balance"], 490);
        assert!(spinning["bet_error"].is_null());
        assert!(spinning["last_result"].is_null());
        assert_eq!(spinning["history"], json!([]));
        let joined = f.call(2, 18, "state", json!({}));
        assert_eq!(joined["round"]["remaining_ms"], 2000);
        assert_eq!(joined["round"]["id"], spinning["round"]["id"]);
        assert_eq!(joined["round"]["number"], spinning["round"]["number"]);

        let settled = f.call(1, 20, "bet", body);
        let number = settled["last_result"]["number"].as_u64().unwrap();
        assert!(settled["bet_error"].is_null());
        assert_eq!(settled["round"]["phase"], "results");
        assert_eq!(settled["round"]["remaining_ms"], 3000);
        assert_eq!(settled["round"]["id"], open["round_id"]);
        assert_eq!(number, spinning["round"]["number"]);
        assert_eq!(settled["balance"], if number == 0 { 850 } else { 490 });
        assert_eq!(
            settled["last_result"]["players"][0]["net"],
            if number == 0 { 350 } else { -10 },
        );
    }

    #[test]
    fn public_bets_keep_each_stake_and_report_exact_round_payouts() {
        let f = Fixture::new();
        let idle = f.call(3, 0, "state", json!({}));
        let stakes = [
            (1, "red", 10),
            (1, "red", 13),
            (2, "black", 17),
            (2, "0", 19),
        ];
        for (i, (user, space, amount)) in stakes.into_iter().enumerate() {
            let placed = f.call(
                user,
                0,
                "bet",
                json!({
                    "round_id": idle["round_id"], "request_id": format!("private-{i}"),
                    "bet": amount.to_string(), "space": space,
                }),
            );
            assert!(placed["bet_error"].is_null());
        }
        let open = f.call(3, 0, "state", json!({}));
        assert_eq!(open["round"]["your_bets"], json!([]));
        let public = open["round"]["bets"].as_array().unwrap();
        assert_eq!(public.len(), stakes.len());
        for (row, (user, space, amount)) in public.iter().zip(stakes) {
            assert_eq!(
                row,
                &json!({
                    "user_id": user.to_string(), "name": "Игрок", "space": space, "amount": amount,
                })
            );
        }

        let settled = f.call(3, 20, "state", json!({}));
        let result = &settled["last_result"];
        assert_eq!(result["id"], open["round"]["id"]);
        assert_eq!(settled["round"]["phase"], "results");
        let number = result["number"].as_u64().unwrap() as u8;
        let mut totals = [0; 2];
        let paid = result["bets"].as_array().unwrap();
        assert_eq!(paid.len(), public.len());
        for ((row, before), (user, space, amount)) in paid.iter().zip(public).zip(stakes) {
            let multiplier = match space {
                "red" if RED.contains(&number) => 2,
                "black" if number != 0 && !RED.contains(&number) => 2,
                "0" if number == 0 => 36,
                _ => 0,
            };
            let mut expected = before.clone();
            expected["payout"] = json!(amount * multiplier);
            assert_eq!(row, &expected);
            totals[user as usize - 1] += amount * (multiplier - 1);
        }
        for (index, net) in totals.into_iter().enumerate() {
            let player = f.call(index as u64 + 1, 21, "state", json!({}));
            assert_eq!(player["balance"], 500 + net);
            assert_eq!(player["last_result"]["bets"], result["bets"]);
        }
        let next_open = f.call(3, 23, "state", json!({}));
        let next = f.call(3, 23, "bet", json!({
            "round_id": next_open["round_id"], "request_id": "next", "bet": "20", "space": "even",
        }));
        assert_ne!(next["round"]["id"], result["id"]);
        assert_eq!(
            next["round"]["bets"],
            json!([
                {"user_id": "3", "name": "Игрок", "space": "even", "amount": 20}
            ])
        );
        assert_eq!(next["last_result"]["bets"], result["bets"]);
    }

    #[test]
    fn spin_history_keeps_only_the_latest_ten_results_for_each_server() {
        let f = Fixture::new();
        let mut expected = Vec::new();
        for step in 0..12_u64 {
            let now = step * 23;
            let open = f.call(1, now, "state", json!({}));
            assert_eq!(open["history"], json!(expected));
            assert_eq!(open["round"]["bet_count"], 0);
            f.state
                .sweep(&f.db, || f.now + Duration::from_secs(now + 15));
            f.state
                .sweep(&f.db, || f.now + Duration::from_secs(now + 20));
            let settled = f.call(1, now + 20, "state", json!({}));
            let number = settled["last_result"]["number"].as_u64().unwrap();
            assert!(number <= 36);
            expected.insert(
                0,
                json!({
                    "id": open["round_id"], "number": number,
                }),
            );
            expected.truncate(HISTORY_LIMIT as usize);
            assert_eq!(settled["history"], json!(expected));
        }
        let restarted = State::default();
        let after_restart = |guild| {
            restarted
                .act(
                    &f.db,
                    Wallet {
                        guild,
                        user: 1,
                        name: "Игрок",
                        start: 500,
                    },
                    "state",
                    &json!({}),
                    Instant::now,
                )
                .unwrap()
                .unwrap()
        };
        assert_eq!(after_restart(10)["history"], json!(expected));
        assert_eq!(after_restart(11)["history"], json!([]));
        let stored: i64 =
            f.db.lock()
                .query_row("SELECT COUNT(*) FROM miniapp_roulette_history", [], |row| {
                    row.get(0)
                })
                .unwrap();
        assert_eq!(stored, HISTORY_LIMIT);
    }

    #[test]
    fn wagers_below_ten_leave_the_open_round_empty() {
        let f = Fixture::new();
        let idle = f.call(1, 0, "state", json!({}));
        for bet in ["0", "-1", "1", "9"] {
            let rejected = f.call(
                1,
                0,
                "bet",
                json!({
                    "round_id": idle["round_id"], "request_id": bet, "bet": bet, "space": "red",
                }),
            );
            assert!(rejected["bet_error"].is_string());
            assert_eq!(rejected["balance"], 500);
            assert_eq!(rejected["round_id"], idle["round_id"]);
            assert_eq!(rejected["round"]["bet_count"], 0);
        }
    }

    #[test]
    fn rejects_new_bets_at_the_deadline_in_results_and_on_stale_rounds() {
        let f = Fixture::new();
        let open = f.call(1, 0, "state", json!({}));
        let wager = |request_id| {
            json!({
                "round_id": open["round_id"], "request_id": request_id, "bet": "10", "space": "red",
            })
        };
        let placed = f.call(1, 14, "bet", wager("before"));
        assert!(placed["bet_error"].is_null());
        assert!(placed["round"].get("number").is_none());
        assert_eq!(placed["round"]["remaining_ms"], 1000);
        for (second, phase) in [(15, "spinning"), (20, "results"), (23, "betting")] {
            let late = f.call(2, second, "bet", wager("late"));
            assert!(late["bet_error"].is_string());
            assert_eq!(late["balance"], 500);
            assert_eq!(late["round"]["phase"], phase);
        }
        assert_eq!(wagers::refund(&f.db, None).unwrap(), 0);
    }

    #[test]
    fn concurrent_retry_debits_once_and_replays_after_settlement() {
        let f = Fixture::new();
        let idle = f.call(1, 0, "state", serde_json::json!({}));
        let body = serde_json::json!({
            "round_id": idle["round_id"], "request_id": "retry", "bet": "all", "space": "0",
        });
        std::thread::scope(|scope| {
            let first = scope.spawn(|| f.call(1, 0, "bet", body.clone()));
            let second = f.call(1, 0, "bet", body.clone());
            for state in [first.join().unwrap(), second] {
                assert_eq!(state["balance"], 0);
                assert_eq!(state["round"]["bet_count"], 1);
                assert_eq!(state["round"]["your_bets"][0]["request_id"], "retry");
            }
        });
        f.state.sweep(&f.db, || f.now + Duration::from_secs(20));
        let settled = f.call(1, 20, "bet", body.clone());
        let number = settled["last_result"]["number"].as_u64().unwrap();
        let balance = if number == 0 { 18000 } else { 0 };
        assert!(settled["bet_error"].is_null());
        assert_eq!(settled["balance"], balance);
        assert_eq!(settled["last_result"]["players"][0]["net"], balance - 500);
        assert_eq!(
            settled["last_result"]["your_bets"][0]["request_id"],
            "retry"
        );
        assert_eq!(settled["round"]["phase"], "results");
        f.state.sweep(&f.db, || f.now + Duration::from_secs(23));
        f.state.sweep(&f.db, || f.now + Duration::from_secs(43));
        let retry = f.call(1, 44, "bet", body);
        assert!(retry["bet_error"].is_null());
        assert_eq!(retry["balance"], balance);
        assert_eq!(
            retry["last_wagered_round"]["your_bets"][0]["request_id"],
            "retry"
        );
        assert_eq!(wagers::refund(&f.db, None).unwrap(), 0);
    }

    #[test]
    fn failed_settlement_locks_the_round_until_every_wager_is_refunded() {
        let f = Fixture::new();
        let idle = f.call(1, 0, "state", json!({}));
        for space in ["0", "red", "black"] {
            let state = f.call(
                1,
                0,
                "bet",
                json!({"round_id": idle["round_id"], "request_id": space, "bet": "10", "space": space}),
            );
            assert!(state["bet_error"].is_null());
        }
        let set_balance = |balance: i64| {
            f.db.lock()
                .execute(
                    "UPDATE economy SET balance = ?1 WHERE guild_id = 10 AND user_id = 1",
                    [balance],
                )
                .unwrap();
        };
        // Every possible outcome owes this wallet a payout, which cannot fit.
        set_balance(i64::MAX);
        let pending = f.call(1, 20, "state", json!({}));
        assert_eq!(pending["round"]["phase"], "refunding");
        assert_eq!(pending["round"]["remaining_ms"], 0);
        assert!(pending["last_result"].is_null());
        let rejected = f.call(
            2,
            21,
            "bet",
            json!({"round_id": idle["round_id"], "request_id": "closed", "bet": "10", "space": "0"}),
        );
        assert!(rejected["bet_error"].is_string());
        assert_eq!(rejected["balance"], 500);

        set_balance(470);
        let now = f.now + Duration::from_secs(22);
        f.state.sweep(&f.db, || now);
        f.state.sweep(&f.db, || now);
        let settled = f.call(1, 22, "state", json!({}));
        assert_eq!(settled["balance"], 500);
        assert_eq!(settled["round"]["phase"], "results");
        assert_eq!(settled["last_result"]["refunded"], true);
        assert!(settled["last_result"]["number"].is_null());
        assert_eq!(settled["history"], json!([]));
        assert_eq!(settled["last_result"]["players"][0]["net"], 0);
        for bet in settled["last_result"]["bets"].as_array().unwrap() {
            assert_eq!(bet["payout"], bet["amount"]);
        }
        assert_eq!(wagers::refund(&f.db, None).unwrap(), 0);
    }

    #[test]
    fn rejected_wagers_do_not_extend_the_window() {
        let f = Fixture::new();
        let idle = f.call(1, 0, "state", json!({}));
        let wager = |request_id: &str, bet: &str| json!({"round_id": idle["round_id"], "request_id": request_id, "bet": bet, "space": "0"});
        let opened = f.call(1, 0, "bet", wager("first", "10"));
        assert_eq!(opened["round"]["remaining_ms"], 15000);
        let failed = f.call(2, 14, "bet", wager("insufficient", "510"));
        assert!(failed["bet_error"].is_string());
        assert_eq!(failed["balance"], 500);
        assert_eq!(failed["round"]["your_bets"], json!([]));
        assert_eq!(failed["round"]["bet_count"], 1);
        assert_eq!(failed["round"]["remaining_ms"], 1000);
    }

    #[test]
    fn european_wheel_payouts_and_zero() {
        for &(key, _, space) in GROUPS {
            assert_eq!(space.multiplier(0), 0, "{key}");
            let payouts: i64 = (0..=36).map(|number| space.multiplier(number)).sum();
            assert_eq!(payouts, 36, "{key}");
        }
        assert_eq!(Space::parse("0").unwrap().0.multiplier(0), 36);
        assert_eq!(Space::parse("black").unwrap().0.multiplier(22), 2);
        assert_eq!(Space::parse("1–18").unwrap().0.multiplier(22), 0);
        assert!(Space::parse("00").is_none());
        assert!(Space::parse("37").is_none());
    }
}
