//! Экономика: /work, /daily, /give_money. Тексты и правила — как в bot.py.

use crate::db::Wallet;
use crate::reply::{display_name, insufficient_money, say, user_name, whisper};
use crate::text::{hours_text, money_text, time_left_text};
use crate::{db, Context, Error};
use chrono::{Duration, NaiveDate, TimeZone};
use poise::serenity_prelude as serenity;
use rand::seq::IndexedRandom;
use rand::Rng;
use rusqlite::{params, OptionalExtension, Transaction};

pub const MAX_BET: i64 = 1_000_000;
const INCOME_DAYS: i64 = 7;
const WORK_BONUS_CAP: i64 = 100;
const DAILY_BONUS_CAP: i64 = 200;
// This much qualified income is enough to reach either cap.
const INCOME_CAP: i64 = INCOME_DAYS * 2_000;
const ALL_IN_WORDS: [&str; 7] = ["all", "все", "всё", "ва-банк", "вабанк", "allin", "all-in"];
const WORK_TEXTS: [&str; 10] = [
    "Ремонт осциллографа в лаборатории",
    "Пайка усилителя для соседа",
    "Репетиторство по физике",
    "Настройка роутера для бабушки",
    "Ночная отладка чужого кода",
    "Доставка пиццы по общаге",
    "Сборка компьютера на заказ",
    "Перемотка трансформатора",
    "Смена в серверной",
    "Лабораторная работа за двоих",
];

/// Настройки экономики из settings.ini, раздел [economy].
pub struct EconomySettings {
    pub start_balance: i64,
    pub work_cooldown: i64, // секунды
    pub work_min: i64,
    pub work_max: i64,
    pub min_bet: i64,
    pub daily_bonus: i64,
    pub daily_streak_bonus: i64,
    pub daily_streak_max: i64,
    pub timezone: chrono_tz::Tz,
}

impl EconomySettings {
    pub fn load(settings: &crate::config::Settings) -> Self {
        let (a, b) = (settings.int("economy", "work_min", 250), settings.int("economy", "work_max", 500));
        let zone = settings.text("economy", "timezone", "Europe/Moscow");
        Self {
            start_balance: settings.int("economy", "start_balance", 500),
            work_cooldown: settings.int("economy", "work_cooldown_hours", 8).max(0).saturating_mul(3600),
            work_min: a.min(b).max(0),
            work_max: a.max(b).max(0),
            min_bet: settings.int("economy", "min_bet", 10).max(1),
            daily_bonus: settings.int("economy", "daily_bonus", 350).max(0),
            daily_streak_bonus: settings.int("economy", "daily_streak_bonus", 50).max(0),
            daily_streak_max: settings.int("economy", "daily_streak_max", 7).max(1),
            timezone: zone.parse().unwrap_or_else(|_| {
                println!("settings.ini: часовой пояс «{zone}» не найден, беру Europe/Moscow");
                chrono_tz::Europe::Moscow
            }),
        }
    }

    /// Сколько монет даёт бонус на таком-то дне серии.
    pub fn daily_reward(&self, streak: i64) -> i64 {
        self.daily_bonus.saturating_add(
            self.daily_streak_bonus.saturating_mul(streak.clamp(1, self.daily_streak_max) - 1),
        )
    }
}

/// Какой станет серия дней, если забрать бонус сегодня. None — сегодня бонус уже забран.
pub fn next_streak(last: Option<(&str, i64)>, today: NaiveDate) -> Option<i64> {
    let Some((last_day, streak)) = last else { return Some(1) };
    if last_day == today.to_string() {
        return None;
    }
    let yesterday = (today - Duration::days(1)).to_string();
    Some(if last_day == yesterday { streak.max(0).saturating_add(1) } else { 1 })
}

/// Ставка из поля bet: число или all. Ok(ставка) или Err(текст, что не так).
pub fn parse_bet(text: &str, balance: i64, min_bet: i64) -> Result<i64, String> {
    let text = text.trim().to_lowercase().replace(' ', "");
    if ALL_IN_WORDS.contains(&text.as_str()) {
        if balance < min_bet {
            return Err(format!(
                "Ставить нечего: у тебя {}, а минимальная ставка — {}. Заработать можно через /work.",
                money_text(balance), money_text(min_bet)));
        }
        return Ok(balance.min(MAX_BET));
    }
    let Ok(bet) = text.parse::<i64>() else {
        return Err("Ставка — это число монет (например, 100) или **all**, чтобы поставить всё.".into());
    };
    if !text.chars().all(|c| c.is_ascii_digit()) || !(min_bet..=MAX_BET).contains(&bet) {
        return Err(format!("Ставка — от {} до {}.", money_text(min_bet), money_text(MAX_BET)));
    }
    Ok(bet)
}

fn income_day(now: f64) -> i64 {
    (now / 86_400.0).floor() as i64
}

/// Credits only renewable income sources. Transfers, claims and adjustments use change_balance.
pub(crate) fn credit_regular_income(
    tx: &Transaction<'_>, wallet: Wallet<'_>, amount: i64, now: f64,
) -> rusqlite::Result<i64> {
    wallet.open(tx)?;
    let balance = db::change_balance(tx, wallet.guild, wallet.user, amount)?;
    if amount > 0 {
        tx.execute("INSERT INTO progress44(g,u,earned) VALUES(?,?,?) ON CONFLICT(g,u) DO UPDATE SET earned=earned+excluded.earned",[wallet.guild as i64,wallet.user as i64,amount])?;
        let day = income_day(now);
        tx.execute(
            "INSERT INTO recent_income (guild_id, user_id, day, amount) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (guild_id, user_id, day) DO UPDATE SET amount = MIN(?5, recent_income.amount + excluded.amount)",
            params![wallet.guild as i64, wallet.user as i64, day, amount.min(INCOME_CAP), INCOME_CAP],
        )?;
        tx.execute(
            "DELETE FROM recent_income WHERE guild_id = ?1 AND user_id = ?2 AND day < ?3",
            params![wallet.guild as i64, wallet.user as i64, day - INCOME_DAYS + 1],
        )?;
    }
    Ok(balance)
}

fn recent_income(tx: &Transaction<'_>, wallet: Wallet<'_>, now: f64) -> rusqlite::Result<i64> {
    let day = income_day(now);
    tx.query_row(
        "SELECT COALESCE(SUM(amount), 0) FROM recent_income
         WHERE guild_id = ?1 AND user_id = ?2 AND day BETWEEN ?3 AND ?4",
        params![wallet.guild as i64, wallet.user as i64, day - INCOME_DAYS + 1, day],
        |row| row.get(0),
    )
}

pub(crate) struct Claim {
    base: i64,
    bonus: i64,
    balance: i64,
    job: Option<&'static str>,
}

impl Claim {
    pub(crate) fn total(&self) -> i64 {
        self.base + self.bonus
    }
}

fn credit_claim(tx: &Transaction<'_>, wallet: Wallet<'_>, base: i64, bonus: i64) -> rusqlite::Result<Claim> {
    let total = base.checked_add(bonus).ok_or(rusqlite::Error::IntegralValueOutOfRange(0, base))?;
    let balance = db::change_balance(tx, wallet.guild, wallet.user, total)?;
    Ok(Claim { base, bonus, balance, job: None })
}

fn claim_work(
    database: &db::Database,
    wallet: Wallet<'_>,
    earned: i64,
    time: f64,
    cooldown: i64,
) -> rusqlite::Result<Result<Claim, (i64, f64)>> {
    database.transaction(|tx| work_on(tx,wallet,earned,time,cooldown))
}

pub(crate) fn work_bonus(tx:&Transaction<'_>,wallet:Wallet<'_>,time:f64) -> rusqlite::Result<i64> {
    Ok((recent_income(tx, wallet, time)? / (INCOME_DAYS * 20)).min(WORK_BONUS_CAP))
}

pub(crate) fn last_work_receipt(tx:&Transaction<'_>,wallet:Wallet<'_>) -> rusqlite::Result<Option<(String,i64)>> {
    let ids=[wallet.guild as i64,wallet.user as i64];
    let saved=tx.query_row("SELECT job,total FROM v46_work_receipt WHERE g=?1 AND u=?2",ids,|r|Ok((r.get(0)?,r.get(1)?))).optional()?;
    if saved.is_some() {return Ok(saved)}
    tx.query_row("SELECT reason,delta FROM v46_ledger WHERE g=?1 AND u=?2 AND kind='coins' AND reason=?3 AND delta>0 ORDER BY id DESC LIMIT 1",params![ids[0],ids[1],"Подработка"],|r|Ok((r.get(0)?,r.get(1)?))).optional()
}

pub(crate) fn work_on(tx:&Transaction<'_>,wallet:Wallet<'_>,earned:i64,time:f64,cooldown:i64) -> rusqlite::Result<Result<Claim,(i64,f64)>> {
        let (balance, last_work) = wallet.open(tx)?;
        let remaining = last_work + cooldown as f64 - time;
        if remaining > 0.0 {
            return Ok(Err((balance, remaining)));
        }
        let bonus = work_bonus(tx,wallet,time)?;
        let mut claim = credit_claim(tx, wallet, earned, bonus)?;
        tx.execute(
            "UPDATE economy SET last_work = ?3 WHERE guild_id = ?1 AND user_id = ?2",
            params![wallet.guild as i64, wallet.user as i64, time],
        )?;
        crate::v46::log(tx, wallet, "coins", claim.total(), "Подработка")?;
        let job=*WORK_TEXTS.choose(&mut rand::rng()).unwrap();
        tx.execute("INSERT INTO v46_work_receipt(g,u,job,total,at) VALUES(?,?,?,?,?) ON CONFLICT(g,u) DO UPDATE SET job=excluded.job,total=excluded.total,at=excluded.at",
            params![wallet.guild as i64,wallet.user as i64,job,claim.total(),time])?;
        claim.job=Some(job);
        claim.balance=wallet.open(tx)?.0;
        Ok(Ok(claim))
}

fn claim_daily(
    database: &db::Database,
    wallet: Wallet<'_>,
    economy: &EconomySettings,
    today: NaiveDate,
    time: f64,
) -> rusqlite::Result<Result<(i64, Claim), i64>> {
    database.transaction(|tx| daily_on(tx,wallet,economy,today,time))
}

pub(crate) fn daily_on(tx:&Transaction<'_>, wallet:Wallet<'_>, economy:&EconomySettings, today:NaiveDate, time:f64)
    -> rusqlite::Result<Result<(i64, Claim), i64>> {
        let last = tx.query_row(
            "SELECT last_day, streak FROM daily_bonus WHERE guild_id = ?1 AND user_id = ?2",
            params![wallet.guild as i64, wallet.user as i64],
            |row| Ok((row.get::<_, Option<String>>(0)?.unwrap_or_default(), row.get::<_, Option<i64>>(1)?.unwrap_or(0))),
        ).optional()?;
        let Some(streak) = next_streak(last.as_ref().map(|(day, streak)| (day.as_str(), *streak)), today) else {
            return Ok(Err(last.map_or(0, |(_, streak)| streak)));
        };
        wallet.open(tx)?;
        let bonus = (recent_income(tx, wallet, time)? / (INCOME_DAYS * 10)).min(DAILY_BONUS_CAP);
        let perks=crate::summon46::benefits(tx,wallet.guild,wallet.user)?;
        let claim = credit_claim(tx, wallet, perks.daily(economy.daily_reward(streak)), perks.daily(bonus))?;
        tx.execute(
            "INSERT INTO daily_bonus (guild_id, user_id, last_day, streak) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (guild_id, user_id) DO UPDATE SET last_day = excluded.last_day, streak = excluded.streak",
            params![wallet.guild as i64, wallet.user as i64, today.to_string(), streak],
        )?;
        crate::v46::log(tx,wallet,"coins",claim.total(),"Ежедневный бонус")?;
        crate::v46::quests::record(tx,wallet,time as i64,"bonus","day")?;
        Ok(Ok((streak, claim)))
}

fn transfer_money(
    database: &db::Database,
    sender: Wallet<'_>,
    recipient: Wallet<'_>,
    amount: i64,
) -> rusqlite::Result<Result<i64, i64>> {
    if amount <= 0 || sender.guild != recipient.guild || sender.user == recipient.user {
        return Err(rusqlite::Error::InvalidQuery);
    }
    database.transaction(|tx| {
        let (balance, _) = sender.open(tx)?;
        if balance < amount {
            return Ok(Err(balance));
        }
        recipient.open(tx)?;
        let left = db::change_balance(tx, sender.guild, sender.user, -amount)?;
        db::change_balance(tx, recipient.guild, recipient.user, amount)?;
        Ok(Ok(left))
    })
}

/// Результат мгновенной игры: множитель выплаты 0 проигрывает ставку, 1 возвращает её.
pub(crate) fn settle_bet_on(
    tx: &rusqlite::Transaction<'_>,
    wallet: Wallet<'_>,
    input: &str,
    minimum: i64,
    multiplier: i64,
) -> rusqlite::Result<Result<(i64, i64), String>> {
    let (balance, _) = wallet.open(tx)?;
    let bet = match parse_bet(input, balance, minimum) {
        Ok(bet) => bet,
        Err(reason) => return Ok(Err(reason)),
    };
    if balance < bet {
        return Ok(Err(insufficient_money(balance, bet, "ставка")));
    }
    let net = (multiplier - 1) * bet; // ограниченные таблицей игры множители и MAX_BET
    let new_balance = db::change_balance(tx, wallet.guild, wallet.user, net)?;
    Ok(Ok((bet, new_balance)))
}

/// Поработать и заработать монеты
#[poise::command(slash_command, guild_only)]
pub async fn work(ctx: Context<'_>) -> Result<(), Error> {
    let (data, guild, user) = (ctx.data(), ctx.guild_id().unwrap().get(), ctx.author().id.get());
    let economy = &data.economy;
    let name = display_name(ctx).await;
    let earned = rand::rng().random_range(economy.work_min..=economy.work_max);
    let wallet = Wallet { guild, user, name: &name, start: economy.start_balance };
    let claim = match claim_work(&data.db, wallet, earned, db::now(), economy.work_cooldown)? {
        Ok(claim) => claim,
        Err((balance, remaining)) => return whisper(ctx, format!(
            "⏳ Рано! Следующая смена через **{}**. Баланс: {}.",
            time_left_text(remaining), money_text(balance))).await,
    };
    let job=claim.job.unwrap_or("Подработка");
    say(ctx, format!(
        "💼 {job} — <@{user}> получает **+{}**.\nБаза: {} · Бонус за активность: {}\nБаланс: **{}**. Следующая смена — через {}.",
        money_text(claim.total()), money_text(claim.base), money_text(claim.bonus),
        money_text(claim.balance), hours_text(economy.work_cooldown))).await
}

/// Забрать ежедневный бонус (каждый день подряд — больше)
#[poise::command(slash_command, guild_only)]
pub async fn daily(ctx: Context<'_>) -> Result<(), Error> {
    let (data, guild, user) = (ctx.data(), ctx.guild_id().unwrap().get(), ctx.author().id.get());
    let economy = &data.economy;
    let name = display_name(ctx).await;
    let today = chrono::Utc::now().with_timezone(&economy.timezone).date_naive();
    let wallet = Wallet { guild, user, name: &name, start: economy.start_balance };
    let (streak, claim) = match claim_daily(&data.db, wallet, economy, today, db::now())? {
        Ok(grant) => grant,
        Err(streak) => {
            let midnight = (today + Duration::days(1)).and_hms_opt(0, 0, 0).unwrap();
            let tomorrow = economy.timezone.from_local_datetime(&midnight).earliest().map(|time| time.timestamp()).unwrap_or(0);
            return whisper(ctx, format!(
                "🎁 Сегодняшний бонус уже забран. Следующий — <t:{tomorrow}:R> (база {}).",
                money_text(economy.daily_reward(streak.saturating_add(1))))).await;
        }
    };
    let mut text = format!(
        "🎁 <@{user}> получает **+{}**.\nБаза с учётом серии: {} · Бонус за активность: {}\nБаланс: **{}**. 🔥 Дней подряд: **{streak}**",
        money_text(claim.total()), money_text(claim.base), money_text(claim.bonus), money_text(claim.balance));
    if streak < economy.daily_streak_max {
        text += &format!(" — база завтра {}.", money_text(economy.daily_reward(streak + 1)));
    } else {
        text += " — база достигла максимума серии.";
    }
    say(ctx, text).await
}

/// Перевести монеты другому участнику
#[poise::command(slash_command, guild_only)]
pub async fn give_money(
    ctx: Context<'_>,
    #[description = "Кому перевести"] member: serenity::User,
    #[description = "Сколько монет"]
    #[min = 1]
    #[max = 1_000_000_000]
    amount: i64,
) -> Result<(), Error> {
    let (data, guild, user) = (ctx.data(), ctx.guild_id().unwrap().get(), ctx.author().id.get());
    let start = data.economy.start_balance;
    if member.bot {
        return whisper(ctx, "Ботам монеты ни к чему 🙂").await;
    }
    if member.id == ctx.author().id {
        return whisper(ctx, "Самому себе перевести нельзя.").await;
    }
    let sender_name = display_name(ctx).await;
    let recipient_name = user_name(&member);
    let sender = Wallet { guild, user, name: &sender_name, start };
    let recipient = Wallet { guild, user: member.id.get(), name: &recipient_name, start };
    let new_balance = match transfer_money(&data.db, sender, recipient, amount)? {
        Ok(balance) => balance,
        Err(balance) => return whisper(ctx, format!("Не хватает монет: у тебя {}.", money_text(balance))).await,
    };
    // Получателя упоминаем с пингом — пусть узнает о переводе
    ctx.say(format!(
        "💸 <@{user}> переводит <@{}> **{}**.\nОстаток у отправителя: {}.",
        member.id, money_text(amount), money_text(new_balance))).await?;
    Ok(())
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum CoinSide {
    Heads,
    Tails,
}

impl CoinSide {
    pub(crate) fn roll() -> Self {
        if rand::random() { Self::Heads } else { Self::Tails }
    }

    pub(crate) fn key(self) -> &'static str {
        match self { Self::Heads => "heads", Self::Tails => "tails" }
    }

    pub(crate) fn from_key(key: &str) -> Option<Self> {
        match key { "heads" => Some(Self::Heads), "tails" => Some(Self::Tails), _ => None }
    }

    pub(crate) fn payout_multiplier(self, result: Self) -> i64 {
        if self == result { 2 } else { 0 }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn settings() -> EconomySettings {
        EconomySettings::load(&crate::config::Settings::default())
    }

    #[test]
    fn daily_rewards_grow_and_stop() {
        let economy = settings();
        let rewards: Vec<i64> = (1..=9).map(|streak| economy.daily_reward(streak)).collect();
        assert_eq!(rewards, [350, 400, 450, 500, 550, 600, 650, 650, 650]);
    }

    #[test]
    fn streak_rules() {
        let today = NaiveDate::from_ymd_opt(2026, 11, 11).unwrap();
        assert_eq!(next_streak(None, today), Some(1));
        assert_eq!(next_streak(Some(("2026-11-11", 3)), today), None); // сегодня уже забирал
        assert_eq!(next_streak(Some(("2026-11-10", 3)), today), Some(4)); // вчера — серия растёт
        assert_eq!(next_streak(Some(("2026-11-09", 3)), today), Some(1)); // пропустил день
    }

    #[test]
    fn bets() {
        assert_eq!(parse_bet("100", 500, 10), Ok(100));
        assert_eq!(parse_bet(" 1 000 ", 5000, 10), Ok(1000));
        assert_eq!(parse_bet("ALL", 500, 10), Ok(500));
        assert_eq!(parse_bet("всё", 5_000_000, 10), Ok(MAX_BET));
        assert!(parse_bet("all", 5, 10).unwrap_err().starts_with("Ставить нечего"));
        assert!(parse_bet("abc", 500, 10).unwrap_err().starts_with("Ставка — это число"));
        assert!(parse_bet("5", 500, 10).unwrap_err().starts_with("Ставка — от"));
        assert!(parse_bet("-50", 500, 10).is_err());
        assert!(parse_bet("2000000", 500, 10).is_err());
    }

    #[test]
    fn default_settings() {
        let economy = settings();
        assert_eq!((economy.start_balance, economy.work_cooldown, economy.work_min, economy.work_max, economy.min_bet),
                   (500, 8 * 3600, 250, 500, 10));
    }

    #[test]
    fn activity_bonus_uses_qualified_recent_earnings_without_compounding() {
        let database = db::Database::in_memory().unwrap();
        let economy = settings();
        let wallet = Wallet { guild: 7, user: 1, name: "Alice", start: 500 };
        let other_guild = Wallet { guild: 8, ..wallet };
        let recipient = Wallet { user: 2, ..wallet };
        let time = 10.0 * 86_400.0;
        let today = NaiveDate::from_ymd_opt(2026, 12, 10).unwrap();

        let new_work = claim_work(&database, wallet, 250, time, 0).unwrap().unwrap();
        let (_, new_daily) = claim_daily(&database, wallet, &economy, today, time).unwrap().unwrap();
        assert_eq!((new_work.bonus, new_daily.bonus), (0, 0));
        transfer_money(&database, wallet, recipient, 100).unwrap().unwrap();
        database.add_money(7, 1, "Alice", 500, 50_000).unwrap();
        database.transaction(|tx| {
            credit_regular_income(tx, wallet, 70_000, time - 7.0 * 86_400.0)?;
            credit_regular_income(tx, other_guild, 70_000, time)?;
            credit_regular_income(tx, wallet, 7_000, time)?;
            Ok(())
        }).unwrap();
        let work = claim_work(&database, wallet, 250, time, 0).unwrap().unwrap();
        let (_, daily) = claim_daily(&database, wallet, &economy, today.succ_opt().unwrap(), time + 86_400.0)
            .unwrap().unwrap();
        assert_eq!((work.base, work.bonus, daily.base, daily.bonus), (250, 50, 400, 100));
        database.transaction(|tx| credit_regular_income(tx, wallet, 70_000, time)).unwrap();
        let work = claim_work(&database, wallet, 250, time, 0).unwrap().unwrap();
        let (_, daily) = claim_daily(&database, wallet, &economy, today + Duration::days(2), time + 2.0 * 86_400.0)
            .unwrap().unwrap();
        assert_eq!((work.bonus, daily.bonus), (100, 200));
    }

    #[test]
    fn daily_claim_only_credits_once_per_day() {
        let database = db::Database::in_memory().unwrap();
        let economy = settings();
        let wallet = Wallet { guild: 7, user: 1, name: "Alice", start: 500 };
        let today = NaiveDate::from_ymd_opt(2026, 12, 10).unwrap();
        let (streak, claim) = claim_daily(&database, wallet, &economy, today, 0.0).unwrap().unwrap();
        assert_eq!((streak, claim.balance), (1, 850));
        assert_eq!(claim_daily(&database, wallet, &economy, today, 0.0).unwrap().err(), Some(1));
        assert_eq!(database.wallet(wallet.guild, wallet.user, wallet.name, wallet.start).unwrap().0, 850);
    }
}
