use super::*;
use crate::db::{change_balance, Wallet};
use rusqlite::{params, Error as SqlError};

const BLINDS: [i64; 7] = [10, 20, 100, 500, 2000, 10000, 50000];
const NAMES: [&str; 9] = [
    "Мира", "Ник", "Лада", "Лев", "Ева", "Ян", "Ася", "Марк", "Соня",
];

// Only this player's cards and the public board enter the simulation.
fn equity(hand: [Card; 2], board: &[Card], others: usize, trials: usize) -> f64 {
    let mut pool: Vec<_> = (0..52)
        .map(Card)
        .filter(|c| !hand.iter().chain(board).any(|x| x.0 == c.0))
        .collect();
    let mut score = 0.;
    let mut rng = rand::rng();
    for _ in 0..trials {
        pool.shuffle(&mut rng);
        let mut run = board.to_vec();
        run.extend_from_slice(&pool[..5 - board.len()]);
        let hero = best_rank(hand, &run);
        let mut ties = 1;
        for pair in pool[5 - board.len()..].chunks_exact(2).take(others) {
            let villain = best_rank([pair[0], pair[1]], &run);
            if villain > hero {
                ties = 0;
                break;
            }
            if villain == hero {
                ties += 1
            }
        }
        if ties > 0 {
            score += 1. / ties as f64
        }
    }
    score / trials as f64
}

pub(super) fn choose(t: &Table, i: usize, o: &Options) -> Move {
    let level = t.session["level"].as_u64().unwrap_or(0) as usize;
    let style = t.session["styles"][i].as_u64().unwrap_or(0) as usize;
    // Shark, cautious, bluffer, adventurer, analyst, provocateur, rock, amateur.
    let (bias, bluff) = [
        (0.04, 0.08),
        (-0.08, 0.01),
        (0., 0.22),
        (0.1, 0.14),
        (0., 0.04),
        (0.05, 0.16),
        (-0.12, 0.01),
        (0.12, 0.03),
    ][style];
    let others = t.seats.iter().filter(|s| !s.folded).count() - 1;
    let pot: i64 = t.seats.iter().map(|s| s.committed).sum();
    let odds = o.call as f64 / (pot + o.call) as f64;
    let late = t.clockwise(t.dealer).filter(|&j| !t.seats[j].folded).last() == Some(i);
    let mut rng = rand::rng();
    let mut chance = equity(
        t.seats[i].hole.unwrap(),
        &t.board,
        others,
        [4, 10, 24, 48][level],
    ) + bias;
    let mut bluff_rate = bluff;
    if level > 0 && late {
        chance += 0.05
    }
    if level >= 2 {
        let memory = &t.session["memory"];
        let total = memory[0].as_f64().unwrap() + 4.;
        chance += 0.13 * memory[1].as_f64().unwrap() / total;
        if level == 3 {
            bluff_rate *= (0.25 + 3. * memory[2].as_f64().unwrap() / total) / others as f64;
        }
    }
    let price = match level {
        0 => 0.24,
        1 => 0.1 + odds * 0.6,
        _ => odds,
    };
    if o.may_raise
        && o.min_to <= o.max_to
        && (chance > 0.56 && rng.random_bool(0.55)
            || t.target <= t.bb && rng.random_bool(if level == 0 { 0.015 } else { bluff_rate }))
    {
        return Move::Raise((t.target + pot / 2).clamp(o.min_to, o.max_to));
    }
    if o.owed == 0 {
        Move::Check
    } else if chance >= price || o.call <= t.bb {
        Move::Call
    } else {
        Move::Fold
    }
}

// Replaying the original shuffle plus accepted actions restores side pots and raise rights.
fn restore(mut s: Value, w: Wallet, now: Instant) -> rusqlite::Result<Table> {
    let bad = SqlError::InvalidQuery;
    let seats = s["stacks"]
        .as_array()
        .ok_or(bad)?
        .iter()
        .enumerate()
        .map(|(i, n)| {
            Seat::new(
                (i == 0).then_some(w.user),
                if i == 0 {
                    w.name.into()
                } else {
                    s["names"][i].as_str().unwrap().into()
                },
                n.as_i64().unwrap(),
                None,
            )
        })
        .collect();
    let mut t = Table::new(s["id"].as_u64().unwrap(), seats, now);
    t.bb = s["bb"].as_i64().unwrap();
    t.deck = s["deck"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| Card(v.as_u64().unwrap() as u8))
        .collect();
    let dealer = s["dealer"].as_u64().unwrap() as usize;
    let moves = std::mem::replace(&mut s["moves"], json!([]));
    t.session = s;
    t.deal_cards(dealer, now);
    for m in moves.as_array().unwrap() {
        let a = match m[1].as_str() {
            Some("fold") => Move::Fold,
            Some("call") => Move::Call,
            Some("check") => Move::Check,
            Some("all_in") => Move::AllIn,
            _ => Move::Raise(m[2].as_i64().unwrap()),
        };
        t.play(m[0].as_u64().unwrap() as usize, a, now)
            .map_err(|_| SqlError::InvalidQuery)?;
    }
    Ok(t)
}

fn start(body: &Value) -> Result<Value, String> {
    let number = |key: &str, default: usize| {
        body.get(key).map_or(Ok(default), |v| {
            v.as_u64()
                .map(|n| n as usize)
                .ok_or("Проверьте настройки стола.")
        })
    };
    let bots = number("bots", 5)?;
    let level = number("level", 1)?;
    let tier = number("tier", 0)?;
    if !(1..=9).contains(&bots) || level > 3 || tier > [0, 3, 5, 6][level] {
        return Err("Проверьте количество ботов и доступность стола для этой сложности.".into());
    }
    let mut rng = rand::rng();
    let bb = BLINDS[tier];
    let styles: Vec<_> = (0..=bots).map(|_| rng.random_range(0..8)).collect();
    let mut names = NAMES;
    names.shuffle(&mut rng);
    let mut players = vec![""];
    players.extend_from_slice(&names[..bots]);
    Ok(
        json!({"level":level,"bb":bb,"fast":body["fast"]==true,"styles":styles,"names":players,"stacks":vec![100*bb;bots+1],"dealer":rng.random_range(0..=bots),"memory":[0,0,0]}),
    )
}

fn next(t: &Table) -> Option<Value> {
    let mut s = t.session.clone();
    let chips = t.cashouts();
    let live: Vec<_> = (0..chips.len()).filter(|&i| chips[i] > 0).collect();
    if chips[0] == 0 || live.len() < 2 {
        return None;
    }
    let button = t.clockwise(t.dealer).find(|&i| chips[i] > 0)?;
    s["dealer"] = json!(live.iter().position(|&i| i == button)?);
    s["stacks"] = json!(chips);
    for key in ["stacks", "styles", "names"] {
        s[key] = Value::Array(live.iter().map(|&i| s[key][i].clone()).collect());
    }
    for m in s["moves"].as_array()?.clone() {
        if m[0] == 0 {
            for (idx, add) in [
                true,
                m[1] == "raise" || m[1] == "bet" || m[1] == "all_in",
                m[1] == "fold",
            ]
            .into_iter()
            .enumerate()
            {
                if add {
                    s["memory"][idx] = json!(s["memory"][idx].as_u64()? + 1)
                }
            }
        }
    }
    Some(s)
}

pub(super) fn handle(
    data: &Data,
    tables: &mut Tables,
    guild: u64,
    user: u64,
    name: &str,
    action: &str,
    body: &Value,
    now: Instant,
) -> Result<Result<Value, String>, Error> {
    let w = Wallet {
        guild,
        user,
        name,
        start: data.economy.start_balance,
    };
    let key = [guild as i64, user as i64];
    let mut current = tables.solo.get(&(guild, user)).cloned();
    let run = |tx: &rusqlite::Transaction| -> rusqlite::Result<Result<Value, String>> {

        let (raw, mut net): (Option<String>, i64) = tx
            .query_row(
                "SELECT hand,net FROM poker_private WHERE g=? AND u=?",
                key,
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?
            .unwrap_or_default();
        if current.is_none() {
            if let Some(raw) = raw {
                current = Some(restore(
                    serde_json::from_str(&raw).map_err(|_| SqlError::InvalidQuery)?,
                    w,
                    now,
                )?);
            }
        }
        let mut changed = false;
        let mut returned = 0;
        if matches!(action, "solo_start" | "solo_leave") {
            if let Some(t) = &current {
                if !is_current(t, body) || t.outcome.is_none() {
                    return Ok(Err("Сначала завершите текущую раздачу.".into()));
                }
            } else if !body["table_id"].is_null() || action == "solo_leave" {
                return Ok(Err("Стол уже закрыт.".into()));
            }
            if action == "solo_leave" {
                let t = current.take().unwrap();
                if t.bb > BIG_BLIND {
                    returned = t.cashouts()[0];
                    change_balance(tx, guild, user, returned)?;
                    let delta=returned-100*t.bb;
                    if delta>0 {
                        tx.execute("INSERT INTO b46_post VALUES(?1,?2,unixepoch(),'Покер с ботами',?3,?3,0,0,NULL)",params![key[0],key[1],delta])?;
                    }
                }
            } else {
                let mut s = if let Some(t) = &current {
                    let Some(next) = next(t) else {
                        return Ok(Err("Стол завершён. Выйдите, чтобы выбрать новый.".into()));
                    };
                    next
                } else {
                    let s = match start(body) {
                        Ok(s) => s,
                        Err(e) => return Ok(Err(e)),
                    };
                    if s["bb"] != BIG_BLIND {
                        let cost = s["stacks"][0].as_i64().unwrap();
                        if let Some(e) = crate::profile::check(
                            tx,
                            guild,
                            user,
                            cost,
                            body["confirmed"].as_i64(),
                        )? {
                            return Ok(Err(e));
                        }
                        if w.open(tx)?.0 < cost {
                            return Ok(Err("Не хватает монет для взноса.".into()));
                        }
                        change_balance(tx, guild, user, -cost)?;
                    }
                    s
                };
                let mut deck: Vec<_> = (0..52).collect();
                deck.shuffle(&mut rand::rng());
                s["deck"] = json!(deck);
                s["id"] = json!(rand::random::<u64>());
                s["moves"] = json!([]);
                s["review"] = json!([]);
                current = Some(restore(s, w, now)?);
            }
            changed = true;
        } else if action != "state" {
            let Some(t) = &mut current else {
                return Ok(Err("Стол уже закрыт.".into()));
            };
            if t.outcome.is_some() || t.actor != Some(0) || t.street.is_none()
                || t.seats.first().and_then(|seat| seat.hole).is_none()
            {
                return Ok(Err("Сейчас нельзя сделать ход.".into()));
            }
            let board = t.board.clone();
            let others = t
                .seats
                .iter()
                .filter(|s| !s.folded)
                .count()
                .saturating_sub(1);
            let pot = t.seats.iter().map(|s| s.committed).sum::<i64>();
            let price = t.options(0).call;
            let street = t.street.unwrap().label();
            if let Err(e) = player_move(t, user, action, body, now) {
                return Ok(Err(e));
            }
            let hand = t.seats[0].hole.unwrap();
            let strength = (!board.is_empty()).then(|| best_rank(hand, &board).0[0]);
            let chance = (100. * equity(hand, &board, others, 64)).round() as i64;
            t.session["review"].as_array_mut().unwrap().push(json!({"street":street,"visible":board.iter().map(|card|card.label()).collect::<Vec<_>>(),"opponents":others,"rank":strength,"action":action,"chance":chance,"price":price,"pot":pot,"amount":t.last_action.unwrap().amount}));
            changed = true;
        }
        if let Some(t) = &mut current {
            while let Some(i) = t.actor.filter(|&i| i != 0 && now >= t.deadline) {
                let a = choose(t, i, &t.options(i));
                t.play(i, a, t.deadline)
                    .map_err(|_| SqlError::InvalidQuery)?;
                changed = true;
            }
            if changed && t.outcome.is_some() {
                let stake = t.seats[0].committed;
                let paid = t.cashouts()[0] - t.seats[0].stack;
                let id = t.id.to_string();
                // Only the player's cards and information visible at each decision.
                let detail = json!({
                    "hand":id, "training":t.bb==BIG_BLIND, "bb":t.bb, "level":t.session["level"],
                    "cards":t.seats[0].hole.map(|cards|cards.map(Card::label)),
                    "decisions":t.session["review"], "net":paid-stake, "estimated_trials":64
                });
                tx.execute("INSERT INTO poker_review46(g,u,hand_id,at,detail) VALUES(?,?,?,unixepoch(),?)",
                    params![key[0],key[1],id,detail.to_string()])?;
                tx.execute("DELETE FROM poker_review46 WHERE g=?1 AND u=?2 AND (at<unixepoch()-7776000 OR rowid IN
                    (SELECT rowid FROM poker_review46 WHERE g=?1 AND u=?2 ORDER BY at DESC,rowid DESC LIMIT -1 OFFSET 500))",key)?;
                if t.bb == BIG_BLIND {
                    crate::profile::record(
                        tx,
                        guild,
                        user,
                        crate::profile::ResultRow {
                            game: "poker",
                            key: &id,
                            stake,
                            paid,
                            score: (paid - stake).signum() as i32,
                        },
                    )?;
                    if tx.changes() == 1 {
                        crate::v46::quests::record(
                            tx,
                            w,
                            crate::db::now() as i64,
                            "practice",
                            &id,
                        )?;
                    }
                } else {
                    net += paid - stake;
                    let game = if t.session["level"].as_u64().unwrap() >= 2 {
                        "poker"
                    } else {
                        "poker_bots"
                    };
                    tx.execute("INSERT INTO game_journal(guild,user,game,round_key,stake,paid,closed,kind) VALUES(?,?,?,?,?,?,unixepoch(),0)",params![key[0],key[1],game,format!("bot-{id}"),stake,paid])?;
                    if t.fee > 0 {
                        tx.execute(
                            "INSERT INTO b46_fees(g,u,at,kind,n) VALUES(?,?,unixepoch(),'poker',?)",
                            params![key[0], key[1], t.fee],
                        )?;
                    }
                }
            }
        }
        if changed {
            tx.execute("INSERT INTO poker_private(g,u,hand,net) VALUES(?,?,?,?) ON CONFLICT(g,u) DO UPDATE SET hand=excluded.hand,net=excluded.net",params![key[0],key[1],current.as_ref().map(|t|t.session.to_string()),net])?;
        }
        let bb = current.as_ref().map_or(BIG_BLIND, |t| t.bb);
        let table = current.as_ref().map(|t| {
            let mut v = t.snapshot(user, now);
            if t.actor == Some(0) {
                v["remaining_ms"] = Value::Null
            }
            v["can_continue"] = json!(t.outcome.is_some() && next(t).is_some());
            if t.outcome.is_some() {
                v["review"] = t.session["review"].clone();
            }
            v["fast"] = t.session["fast"].clone();
            v["level"] = t.session["level"].clone();
            v
        });
        let balance: i64 = tx
            .query_row(
                "SELECT balance FROM economy WHERE guild_id=? AND user_id=?",
                key,
                |r| r.get(0),
            )
            .optional()?
            .unwrap_or(w.start);
        Ok(Ok(
            json!({"mode":"solo","table":table,"net":net,"returned":returned,"balance":balance,"big_blind":bb,"small_blind":bb/2}),
        ))
    };
    let result = data.db.transaction(run)?;
    if result.is_ok() {
        if let Some(t) = current {
            tables.solo.insert((guild, user), t);
        } else {
            tables.solo.remove(&(guild, user));
        }
    }
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replay_keeps_chips_turn_and_private_cards_across_table_sizes() {
        let w = Wallet { guild: 7, user: 11, name: "Player", start: 0 };
        let now = Instant::now();
        for bots in [1, 5, 9] {
            for tier in 0..BLINDS.len() {
                for seed in 0..12usize {
                    let mut s = start(&json!({"bots":bots,"tier":tier,"level":3})).unwrap();
                    s["dealer"] = json!(seed % (bots + 1));
                    s["deck"] = json!((0..52).map(|i| (17*i+seed)%52).collect::<Vec<_>>());
                    s["moves"] = json!([]);
                    s["id"] = json!(seed);
                    let mut t = restore(s, w, now).unwrap();
                    let initial = 100*t.bb*(bots+1) as i64;
                    let mut step = 0;
                    while let Some(i) = t.actor {
                        let o = t.options(i);
                        let a = match (seed + step + i) % 9 {
                            0 if o.all_in => Move::AllIn,
                            1 if o.may_raise && o.min_to <= o.max_to => Move::Raise(o.min_to),
                            2 if o.owed > 0 => Move::Fold,
                            _ if o.owed > 0 => Move::Call,
                            _ => Move::Check,
                        };
                        t.play(i,a,now).unwrap();
                        step += 1;
                        assert!(step < 512);
                        if step == 1 {
                            let restored = restore(t.session.clone(),w,now).unwrap();
                            assert_eq!(restored.snapshot(w.user,now),t.snapshot(w.user,now));
                        }
                    }
                    assert!(t.outcome.is_some());
                    assert_eq!(initial, t.cashouts().iter().sum::<i64>() + t.fee);
                    assert!((0..=3*t.bb).contains(&t.fee));
                    if tier==0 || t.board.is_empty() { assert_eq!(t.fee,0); }
                    let restored = restore(t.session.clone(),w,now).unwrap();
                    assert_eq!(restored.snapshot(w.user,now),t.snapshot(w.user,now));
                    let snap=restored.snapshot(w.user,now);
                    for i in 1..=bots {
                        if t.seats[i].folded { assert!(snap["seats"][i]["cards"].is_null()); }
                    }
                }
            }
        }
    }
}
