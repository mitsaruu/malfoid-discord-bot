//! Утренние и вечерние сообщения (/daily_setup, /daily_off, /daily_test): пожелание и интересный факт.
//! Факты из подборки идут по кругу, общему для обоих сообщений сервера.

use crate::admin::{bot_permissions, report_error};
use crate::db::{self, DailySettings, Database};
use crate::reminders::{delivery_message, destination_gone, retry_delay};
use crate::reply::whisper;
use crate::{Context, Data, Error, Shared};
use chrono::{DateTime, NaiveDate, NaiveTime, TimeZone, Utc};
use poise::serenity_prelude as serenity;
use rusqlite::{params, Connection, OptionalExtension};
use tokio::sync::Mutex;

const WINDOW_MINUTES: i64 = 30; // если бот был выключен в нужную минуту, сообщение ещё отправится в течение 30 минут
const DELIVERY_BATCH: usize = 16;
const DELIVERY_CONCURRENCY: usize = 4;
const DAILY_FACTS: &str = include_str!("daily_facts.tsv");
const FACT_COUNT: i64 = 365;
static SCHEDULE_LOCKS: [Mutex<()>; 64] = [const { Mutex::const_new(()) }; 64];

/// Часовые пояса для /daily_setup.
#[derive(poise::ChoiceParameter, Clone, Copy)]
pub enum Zone {
    #[name = "Израиль"]
    Israel,
    #[name = "Москва"]
    Moscow,
    #[name = "Киев"]
    Kyiv,
    #[name = "Минск"]
    Minsk,
    #[name = "Казахстан (Алматы)"]
    Almaty,
    #[name = "Ташкент"]
    Tashkent,
    #[name = "Центральная Европа (Берлин)"]
    Berlin,
    #[name = "Лондон"]
    London,
    #[name = "Нью-Йорк"]
    NewYork,
}

impl Zone {
    /// Код пояса.
    fn code(self) -> &'static str {
        match self {
            Zone::Israel => "Asia/Jerusalem",
            Zone::Moscow => "Europe/Moscow",
            Zone::Kyiv => "Europe/Kyiv",
            Zone::Minsk => "Europe/Minsk",
            Zone::Almaty => "Asia/Almaty",
            Zone::Tashkent => "Asia/Tashkent",
            Zone::Berlin => "Europe/Berlin",
            Zone::London => "Europe/London",
            Zone::NewYork => "America/New_York",
        }
    }
}

#[derive(poise::ChoiceParameter, Clone, Copy, PartialEq, Debug)]
pub enum Kind {
    #[name = "Утреннее"]
    Morning,
    #[name = "Вечернее"]
    Evening,
}

/// Текущее время (без пояса) в часовом поясе сервера. Неизвестный пояс — UTC.
pub fn local_now(zone: &str) -> chrono::NaiveDateTime {
    match zone.parse::<chrono_tz::Tz>() {
        Ok(zone) => chrono::Utc::now().with_timezone(&zone).naive_local(),
        Err(_) => chrono::Utc::now().naive_utc(),
    }
}

/// «8:00», «08.00» → «08:00». None — не время.
pub fn parse_time(text: &str) -> Option<String> {
    let (hours, minutes) = text.trim().split_once([':', '.'])?;
    if hours.is_empty() || hours.len() > 2 || minutes.len() != 2 || !(hours.chars().chain(minutes.chars())).all(|c| c.is_ascii_digit()) {
        return None;
    }
    let (hours, minutes): (u32, u32) = (hours.parse().ok()?, minutes.parse().ok()?);
    (hours <= 23 && minutes <= 59).then(|| format!("{hours:02}:{minutes:02}"))
}

/// Наступило ли уже время at («08:00») в момент now.
fn passed(now: chrono::NaiveDateTime, at: &str) -> bool {
    scheduled(now, at).is_some_and(|scheduled| now >= scheduled)
}

fn scheduled(now: chrono::NaiveDateTime, at: &str) -> Option<chrono::NaiveDateTime> {
    let (hours, minutes) = at.split_once(':')?;
    now.date().and_hms_opt(hours.parse().ok()?, minutes.parse().ok()?, 0)
}

/// Find the dated occurrence before midnight as well as today's. For a DST
/// overlap use the first occurrence; a skipped wall-clock time has no slot.
fn due_day(now: DateTime<Utc>, zone: chrono_tz::Tz, at: &str, last: &str) -> Option<NaiveDate> {
    let time = NaiveTime::parse_from_str(at, "%H:%M").ok()?;
    let today = now.with_timezone(&zone).date_naive();
    [Some(today), today.pred_opt()].into_iter().flatten().find(|day| {
        let Some(scheduled) = zone.from_local_datetime(&day.and_time(time)).earliest() else {
            return false;
        };
        day.to_string().as_str() > last
            && (0..WINDOW_MINUTES * 60).contains(&(now - scheduled.with_timezone(&Utc)).num_seconds())
    })
}

#[cfg(test)]
fn is_due(now: chrono::NaiveDateTime, at: &str, last: &str) -> bool {
    due_day(now.and_utc(), chrono_tz::UTC, at, last).is_some()
}

fn schema(connection: &Connection) -> rusqlite::Result<()> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS daily_schedule_revision (
             guild_id INTEGER PRIMARY KEY, revision INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS daily_delivery (
             guild_id INTEGER NOT NULL, kind INTEGER NOT NULL, revision INTEGER NOT NULL,
             day TEXT NOT NULL, channel_id INTEGER NOT NULL, nonce TEXT NOT NULL,
             text TEXT, failures INTEGER NOT NULL DEFAULT 0, retry_at REAL NOT NULL,
             PRIMARY KEY (guild_id, kind)
         );
         CREATE INDEX IF NOT EXISTS daily_delivery_due ON daily_delivery (retry_at);",
    )
}

struct Delivery {
    guild: u64,
    kind: Kind,
    revision: i64,
    day: String,
    channel: u64,
    nonce: String,
    failures: i64,
}

impl Kind {
    fn code(self) -> i64 {
        i64::from(self == Self::Evening)
    }

    fn last_column(self) -> &'static str {
        match self {
            Self::Morning => "last_morning",
            Self::Evening => "last_evening",
        }
    }
}

fn schedule(db: &Database, now: DateTime<Utc>) -> rusqlite::Result<()> {
    let mut connection = db.lock();
    schema(&connection)?;
    let transaction = connection.transaction()?;
    let mut rows = transaction.prepare(
        "SELECT s.guild_id, s.channel_id, s.timezone, s.morning, s.evening,
                s.last_morning, s.last_evening, COALESCE(r.revision, 0)
         FROM daily_settings s LEFT JOIN daily_schedule_revision r USING (guild_id)
         WHERE s.guild_id > 0 AND s.channel_id > 0",
    )?;
    let mut jobs = rows.query([])?;
    while let Some(row) = jobs.next()? {
        let guild = row.get::<_, i64>(0)? as u64;
        let channel = row.get::<_, i64>(1)? as u64;
        let zone = row.get::<_, Option<String>>(2)?.as_deref()
            .and_then(|zone| zone.parse().ok()).unwrap_or(chrono_tz::UTC);
        let revision: i64 = row.get(7)?;
        for (kind, at, last) in [(Kind::Morning, 3, 5), (Kind::Evening, 4, 6)] {
            let at = row.get::<_, Option<String>>(at)?.unwrap_or_default();
            let last = row.get::<_, Option<String>>(last)?.unwrap_or_default();
            if let Some(day) = due_day(now, zone, &at, &last) {
                transaction.execute(
                    "INSERT INTO daily_delivery (guild_id, kind, revision, day, channel_id, nonce, retry_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                     ON CONFLICT(guild_id, kind) DO UPDATE SET revision=excluded.revision,
                         day=excluded.day, channel_id=excluded.channel_id, nonce=excluded.nonce,
                         text=NULL, failures=0, retry_at=excluded.retry_at
                     WHERE daily_delivery.revision != excluded.revision OR daily_delivery.day < excluded.day",
                    params![guild as i64, kind.code(), revision, day.to_string(), channel as i64,
                            format!("daily-{:016x}", rand::random::<u64>()), now.timestamp() as f64],
                )?;
            }
        }
    }
    drop(jobs);
    drop(rows);
    transaction.commit()
}

fn pending(db: &Database, now: f64) -> rusqlite::Result<Vec<Delivery>> {
    let connection = db.lock();
    let mut statement = connection.prepare(
        "SELECT guild_id, kind, revision, day, channel_id, nonce, failures
         FROM daily_delivery WHERE retry_at <= ?1 ORDER BY retry_at, guild_id, kind LIMIT ?2",
    )?;
    let rows = statement.query_map(params![now, DELIVERY_BATCH as i64], |row| {
        Ok(Delivery {
            guild: row.get::<_, i64>(0)? as u64,
            kind: if row.get::<_, i64>(1)? == 0 { Kind::Morning } else { Kind::Evening },
            revision: row.get(2)?,
            day: row.get(3)?,
            channel: row.get::<_, i64>(4)? as u64,
            nonce: row.get(5)?,
            failures: row.get(6)?,
        })
    })?;
    rows.collect()
}

fn next_fact_position(connection: &Connection, guild: u64) -> rusqlite::Result<i64> {
    let position = connection
        .query_row(
            "SELECT next_position FROM daily_guild_fact_cursor WHERE guild_id = ?1",
            [guild as i64],
            |row| row.get(0),
        )
        .optional()?;
    Ok(position.unwrap_or(0))
}

fn prepare_delivery_text(db: &Database, job: &Delivery) -> rusqlite::Result<Option<String>> {
    db.transaction(|tx| {
        let Some(staged) = tx
            .query_row(
                "SELECT text FROM daily_delivery WHERE guild_id = ?1 AND kind = ?2 AND nonce = ?3",
                params![job.guild as i64, job.kind.code(), job.nonce],
                |row| row.get::<_, Option<String>>(0),
            )
            .optional()?
        else {
            return Ok(None);
        };
        if staged.is_some() {
            return Ok(staged);
        }

        let position = next_fact_position(tx, job.guild)?;
        let text = make_text(job.kind, position);
        // Reserve once before sending. Even a failed request may already have reached Discord.
        tx.execute(
            "UPDATE daily_delivery SET text = ?4 WHERE guild_id = ?1 AND kind = ?2 AND nonce = ?3",
            params![job.guild as i64, job.kind.code(), job.nonce, text],
        )?;
        tx.execute(
            "INSERT INTO daily_guild_fact_cursor (guild_id, next_position) VALUES (?1, ?2)
             ON CONFLICT(guild_id) DO UPDATE SET next_position = excluded.next_position",
            params![job.guild as i64, (position + 1) % FACT_COUNT],
        )?;
        Ok(Some(text))
    })
}

fn finish_delivery(db: &Database, job: &Delivery) -> rusqlite::Result<()> {
    let mut connection = db.lock();
    let transaction = connection.transaction()?;
    let removed = transaction.execute(
        "DELETE FROM daily_delivery WHERE guild_id = ?1 AND kind = ?2 AND nonce = ?3",
        params![job.guild as i64, job.kind.code(), job.nonce],
    )?;
    if removed == 1 {
        let last = job.kind.last_column();
        transaction.execute(
            &format!("UPDATE daily_settings SET {last} = ?1 WHERE guild_id = ?2
             AND COALESCE((SELECT revision FROM daily_schedule_revision WHERE guild_id = ?2), 0) = ?3
             AND COALESCE({last}, '') < ?1"),
            params![job.day, job.guild as i64, job.revision],
        )?;
    }
    transaction.commit()
}

fn change_schedule(db: &Database, guild: u64, settings: Option<&DailySettings>) -> rusqlite::Result<bool> {
    let mut connection = db.lock();
    schema(&connection)?;
    let transaction = connection.transaction()?;
    let changed = match settings {
        Some(row) => transaction.execute(
            "INSERT INTO daily_settings (guild_id, channel_id, timezone, morning, evening, last_morning, last_evening)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT (guild_id) DO UPDATE SET channel_id = excluded.channel_id,
                 timezone = excluded.timezone, morning = excluded.morning, evening = excluded.evening,
                 last_morning = excluded.last_morning, last_evening = excluded.last_evening",
            params![guild as i64, row.channel as i64, row.timezone, row.morning, row.evening, row.last_morning, row.last_evening],
        )?,
        None => transaction.execute("DELETE FROM daily_settings WHERE guild_id = ?1", [guild as i64])?,
    };
    transaction.execute(
        "INSERT INTO daily_schedule_revision (guild_id, revision) VALUES (?1, 1)
         ON CONFLICT(guild_id) DO UPDATE SET revision = revision + 1",
        [guild as i64],
    )?;
    transaction.execute("DELETE FROM daily_delivery WHERE guild_id = ?1", [guild as i64])?;
    transaction.commit()?;
    Ok(changed == 1)
}

// Каждая строка хранит наблюдение, его источник и отдельную реплику Малфоид.
// Нечётные размеры списков дают разные обращения и при чередовании через один слот.
const MORNING: &[&str] = &[
    "Доброе утро. У меня до первой встречи пара минут, а у вас ровно одна попытка меня удивить.",
    "Проснулись? Тогда начнём с вопроса поинтереснее, чем «кто опять выключил будильник».",
    "Утро. Пока вы собирались с мыслями, я уже нашла, чем их занять.",
    "Отложите на минуту список дел. Да, я сама это сказала.",
    "Я собиралась спокойно допить кофе, но кое-что всё-таки заслуживает вашего внимания.",
    "Доброе утро, сони. Сегодня от вас потребуется только любопытство.",
    "Сначала завтрак. Пока вы едите, я вам кое-что расскажу.",
    "Кто уже успел заявить, что видел в этой жизни всё? Есть у меня одно возражение.",
    "У меня для вас маленькая разминка. Кофе можете взять с собой.",
    "С добрым утром. Дайте мне полминуты, прежде чем окончательно проснётесь.",
    "Я тут отвлеклась от дел. По исключительно уважительной причине, между прочим.",
    "Вставайте. У мира за пределами одеяла нашёлся один весомый аргумент.",
    "Я обещала себе до обеда ни во что не вмешиваться. Продержалась до завтрака.",
    "Доброе утро. Попробуем сегодня обойтись без разговора о том, как мало мы спали.",
    "Смотрите, что я нашла, пока чай остывал.",
    "За окном уже утро. А теперь кое-что менее предсказуемое.",
    "Кому там нечего почитать за завтраком? Пользуйтесь, пока я добрая.",
    "Так, глаза открыли. Теперь давайте проверим, работает ли воображение.",
    "На сегодня у меня плотное расписание. Эту историю я всё же в него втиснула.",
    "Доброе утро. Подвиньтесь, я на минуту к вам с чаем.",
    "Удивительное дело, я встала раньше будильника. И вот на что потратила выигранное время.",
    "Сонные головы, внимание. Пересказывать потом не буду.",
    "Я почти уверена, что об этом вы за завтраком ещё не спорили.",
    "Есть повод проснуться хотя бы из любопытства.",
    "Доброе утро. Держите мою находку, пока я не ушла разбирать почту.",
    "Если вы всё ещё в постели, читайте лёжа. На этот раз разрешаю.",
    "Пока все заняты поисками чистой кружки, я успею рассказать одну вещь.",
    "Я нашла вам тему для первого умного разговора за день. Не растратьте её зря.",
    "Утреннюю тишину я ценю высоко. Ради этого готова сделать исключение.",
    "Ну что, кто тут ждал знака, что пора вставать? Считайте, дождались.",
    "С утра я особенно придирчива к тому, на что трачу время. Это стоило прочесть.",
];

const EVENING: &[&str] = &[
    "А теперь закройте глаза. Остальные вопросы вполне переживут одну ночь.",
    "Я, пожалуй, ещё немного об этом подумаю. А вы спите.",
    "Оставлю вас с этой мыслью. Спокойной ночи.",
    "Тише, уже поздно. Договорим за завтраком.",
    "Если вы ждали, пока я закончу работу, можете ложиться. Осталось совсем немного.",
    "Можно и не искать ответ прямо сейчас. Иногда мне самой полезно об этом напоминать.",
    "Всё, я убираю записи. И вам пора отдохнуть.",
    "Хорошо, что вы ещё не спали. Мне хотелось кому-нибудь об этом рассказать.",
    "Ложитесь поудобнее. Сегодня я больше не стану вас отвлекать.",
    "На этом я закрываю последнюю вкладку. Попробуйте как-нибудь, удивительно приятное чувство.",
    "Спокойной ночи. И да, я заметила, как вы устали.",
    "Мне хватит этой истории до самого утра.",
    "Убавьте яркость экрана. Я тоже скоро уйду.",
    "Остальное расскажу в другой раз. Не хочу красть у вас ещё и сон.",
    "Больше всего я люблю такие минуты перед сном, когда уже никуда не нужно спешить.",
    "Вы ещё здесь? Ладно, посижу с вами минутку.",
    "За окном уже ночь. Пожалуй, самое время свернуть мои бумаги.",
    "Теперь можно выдохнуть. Я сегодня больше ничего от вас не требую.",
    "Пусть это будет последним, что вы сегодня прочтёте. Спокойной ночи.",
    "Странно, как тихо становится в комнате, когда отрываешься от чтения.",
    "Я бы продолжила, но вы ведь потом снова будете зевать за завтраком.",
    "Завтра напомните мне, на чём мы остановились. А сейчас пора спать.",
    "Не буду спрашивать, почему вы всё ещё онлайн. Сама такая.",
    "Надеюсь, вы укрылись. Да, я иногда об этом думаю.",
    "На моих часах уже давно пора отложить телефон. На ваших, подозреваю, тоже.",
    "Спите. Эти несколько тихих часов я за вас никому не отдам.",
    "Мне понравилось заканчивать день в вашей компании. Только не зазнавайтесь.",
    "Что ж, я всё-таки рада, что заглянула сюда перед сном.",
    "На сегодня с меня хватит загадок. Гашу свет.",
    "Пойду поставлю чашку в раковину и тоже лягу. Честное слово.",
    "Иногда на ночь достаточно и одной хорошей истории.",
    "Закрываю блокнот. Не сидите тут до рассвета, мне потом с вами разговаривать.",
    "Спокойной ночи. Побудем хоть немного в тишине.",
    "Я оставлю эту страницу открытой до утра. Вдруг захочется перечитать.",
    "Ладно, ещё пять минут тишины вместе. Потом спать.",
    "Я закончила. Теперь ваша очередь отложить дела.",
    "Если сон пока не идёт, просто полежите в темноте. Я вас торопить не стану.",
];

fn make_text(kind: Kind, position: i64) -> String {
    let index = position.rem_euclid(FACT_COUNT) as usize;
    let mut fields = DAILY_FACTS.lines().nth(index).expect("daily fact").split('\t');
    let _topic = fields.next();
    let note = fields.next().expect("observation");
    let source = fields.next().expect("source");
    let comment = fields.next().expect("Malfoid's comment");
    let body = match kind {
        Kind::Morning => {
            let start = MORNING[index % MORNING.len()];
            match index % 3 {
                0 => format!("{start}\n\n{note}\n\n{comment}"),
                1 => format!("{start}\n\n{note} {comment}"),
                _ => format!("{start} {note}\n\n{comment}"),
            }
        }
        Kind::Evening => {
            let end = EVENING[index % EVENING.len()];
            match index % 3 {
                0 => format!("{note}\n\n{comment} {end}"),
                1 => format!("{note} {comment}\n\n{end}"),
                _ => format!("{note}\n\n{comment}\n\n{end}"),
            }
        }
    };
    format!("{body}\n\n[Источник](<{source}>)")
}

fn preview_text(connection: &Connection, guild: u64, kind: Kind) -> rusqlite::Result<String> {
    Ok(make_text(kind, next_fact_position(connection, guild)?))
}

fn message(kind: Kind, text: String) -> serenity::CreateMessage {
    let color = match kind {
        Kind::Morning => 0xF59E0B,
        Kind::Evening => 0x6366F1,
    };
    serenity::CreateMessage::new()
        .embed(serenity::CreateEmbed::new().description(text).color(color))
        .allowed_mentions(serenity::CreateAllowedMentions::new())
}

async fn send_scheduled(http: &serenity::Http, data: &Data, job: Delivery) -> Result<(), Error> {
    let _update = SCHEDULE_LOCKS[job.guild as usize % SCHEDULE_LOCKS.len()].lock().await;
    let Some(text) = prepare_delivery_text(&data.db, &job)? else {
        return Ok(());
    };
    let message = delivery_message(message(job.kind, text), job.nonce.clone());
    match serenity::ChannelId::new(job.channel).send_message(http, message).await {
        Ok(_) => finish_delivery(&data.db, &job)?,
        Err(error) if destination_gone(&error) => {
            eprintln!("Ежедневное сообщение для сервера {}: канал удалён: {error}", job.guild);
            finish_delivery(&data.db, &job)?;
        }
        Err(error) => {
            let failures = job.failures.saturating_add(1).min(8);
            data.db.lock().execute(
                "UPDATE daily_delivery SET failures = ?1, retry_at = ?2
                 WHERE guild_id = ?3 AND kind = ?4 AND nonce = ?5",
                params![failures, db::now() + retry_delay(failures), job.guild as i64, job.kind.code(), job.nonce],
            )?;
            eprintln!("Ежедневное сообщение для сервера {}: будет повтор: {error}", job.guild);
        }
    }
    Ok(())
}

/// Schedule catch-up slots independently of Discord delivery.
pub fn start_loop(http: std::sync::Arc<serenity::Http>, data: Shared) {
    let state = data.clone();
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(std::time::Duration::from_secs(60));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            timer.tick().await;
            if let Err(error) = schedule(&state.db, Utc::now()) {
                eprintln!("Ежедневные сообщения: {error}");
            }
        }
    });
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(std::time::Duration::from_secs(10));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            timer.tick().await;
            let jobs = match pending(&data.db, db::now()) {
                Ok(jobs) => jobs,
                Err(error) => {
                    eprintln!("Ежедневные сообщения: {error}");
                    continue;
                }
            };
            let mut workers = tokio::task::JoinSet::new();
            for job in jobs {
                let http = http.clone();
                let data = data.clone();
                workers.spawn(async move { send_scheduled(&http, &data, job).await });
                if workers.len() == DELIVERY_CONCURRENCY {
                    log_worker_result(workers.join_next().await);
                }
            }
            while let Some(result) = workers.join_next().await {
                log_worker_result(Some(result));
            }
        }
    });
}

fn log_worker_result(result: Option<Result<Result<(), Error>, tokio::task::JoinError>>) {
    match result {
        Some(Ok(Err(error))) => eprintln!("Ежедневные сообщения: {error}"),
        Some(Err(error)) => eprintln!("Ежедневные сообщения: {error}"),
        _ => (),
    }
}

/// Включить утренние и вечерние сообщения
#[poise::command(slash_command, guild_only, required_permissions = "MANAGE_GUILD", default_member_permissions = "MANAGE_GUILD")]
pub async fn daily_setup(
    ctx: Context<'_>,
    #[description = "В какой канал писать"]
    #[channel_types("Text")]
    channel: serenity::GuildChannel,
    #[description = "Часовой пояс сервера"] timezone: Zone,
    #[description = "Время утреннего сообщения, например 08:00"] morning: Option<String>,
    #[description = "Время вечернего сообщения, например 22:00"] evening: Option<String>,
) -> Result<(), Error> {
    let mut times = Vec::new();
    for value in [morning.unwrap_or_else(|| "08:00".into()), evening.unwrap_or_else(|| "22:00".into())] {
        match parse_time(&value) {
            Some(time) => times.push(time),
            None => return whisper(ctx, format!("Не понял время «{value}». Пиши так: 08:00")).await,
        }
    }
    let allowed = bot_permissions(ctx, &channel).is_some_and(|p| p.send_messages() && p.embed_links());
    if !allowed {
        return whisper(ctx, format!("Мне нельзя писать в <#{}>: нужны права «Отправлять сообщения» и «Встраивать ссылки».", channel.id)).await;
    }
    // Если сегодня это время уже прошло — первое сообщение будет завтра (отмечаем как будто уже отправили)
    let code = timezone.code();
    let now = local_now(code);
    let today = now.date();
    let yesterday = today.pred_opt().unwrap_or(today);
    let mark = |at: &str| if passed(now, at) { today } else { yesterday }.to_string();
    let settings = DailySettings {
        guild: ctx.guild_id().unwrap().get(),
        channel: channel.id.get(),
        timezone: code.to_string(),
        last_morning: mark(&times[0]),
        last_evening: mark(&times[1]),
        morning: times[0].clone(),
        evening: times[1].clone(),
    };
    {
        let _update = SCHEDULE_LOCKS[settings.guild as usize % SCHEDULE_LOCKS.len()].lock().await;
        change_schedule(&ctx.data().db, settings.guild, Some(&settings))?;
    }
    ctx.say(format!(
        "✅ Готово! Буду писать в <#{}>: утром в **{}** и вечером в **{}** ({}).\nПроверить прямо сейчас: /daily_test",
        channel.id, settings.morning, settings.evening, poise::ChoiceParameter::name(&timezone))).await?;
    Ok(())
}

/// Выключить утренние и вечерние сообщения
#[poise::command(slash_command, guild_only, required_permissions = "MANAGE_GUILD", default_member_permissions = "MANAGE_GUILD")]
pub async fn daily_off(ctx: Context<'_>) -> Result<(), Error> {
    let guild = ctx.guild_id().unwrap().get();
    let changed = {
        let _update = SCHEDULE_LOCKS[guild as usize % SCHEDULE_LOCKS.len()].lock().await;
        change_schedule(&ctx.data().db, guild, None)?
    };
    if changed {
        ctx.say("🔕 Утренние и вечерние сообщения выключены.").await?;
        Ok(())
    } else {
        whisper(ctx, "Они и так выключены.").await
    }
}

/// Прислать утреннее или вечернее сообщение прямо сейчас
#[poise::command(slash_command, guild_only, required_permissions = "MANAGE_GUILD", default_member_permissions = "MANAGE_GUILD")]
pub async fn daily_test(ctx: Context<'_>, #[description = "Какое сообщение прислать"] kind: Kind) -> Result<(), Error> {
    let data = ctx.data();
    let guild = ctx.guild_id().unwrap();
    let (channel, preview) = {
        let connection = data.db.lock();
        let channel = connection.query_row(
            "SELECT channel_id FROM daily_settings WHERE guild_id = ?1",
            [guild.get() as i64],
            |row| row.get::<_, Option<i64>>(0),
        ).optional()?.flatten().map(|id| id as u64);
        (channel, preview_text(&connection, guild.get(), kind)?)
    };
    let channel = channel.filter(|channel| *channel > 0).map_or(ctx.channel_id(), serenity::ChannelId::new);
    ctx.defer_ephemeral().await?;
    let text = match channel.send_message(ctx.http(), message(kind, preview)).await {
        Ok(_) => "Отправила.",
        Err(error) => {
            report_error(ctx.http(), data, Some(guild), "Отправка ежедневного сообщения", &error.to_string()).await;
            "Не получилось отправить — подробности в канале логов."
        }
    };
    whisper(ctx, text).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::NaiveDate;

    fn at(hours: u32, minutes: u32) -> chrono::NaiveDateTime {
        NaiveDate::from_ymd_opt(2026, 11, 12).unwrap().and_hms_opt(hours, minutes, 0).unwrap()
    }

    #[test]
    fn times() {
        assert_eq!(parse_time("8:00").as_deref(), Some("08:00"));
        assert_eq!(parse_time(" 22.30 ").as_deref(), Some("22:30"));
        assert_eq!([parse_time("24:00"), parse_time("8:60"), parse_time("8"), parse_time("8:0"), parse_time("ab:cd"), parse_time("123:00")],
                   [None, None, None, None, None, None]);
        assert!(passed(at(8, 0), "08:00") && !passed(at(7, 59), "08:00"));
    }

    #[test]
    fn schedule() {
        assert!(is_due(at(8, 0), "08:00", ""));
        assert!(is_due(at(8, 29), "08:00", "2026-11-11")); // бот был выключен — ещё успеваем
        assert!(!is_due(at(8, 30), "08:00", "")); // окно прошло
        assert!(!is_due(at(7, 59), "08:00", ""));
        assert!(!is_due(at(8, 5), "08:00", "2026-11-12")); // сегодня уже отправили
        assert!(!is_due(at(8, 5), "чушь", ""));
    }


    #[test]
    fn catch_up_before_midnight_slot_expires() {
        assert!(is_due(at(0, 5), "23:50", "2026-11-10"));
        assert!(!is_due(at(0, 5), "23:50", "2026-11-11"));
        assert!(!is_due(at(0, 20), "23:50", ""));
    }

    #[test]
    fn persisted_job_cannot_mark_replaced_settings_sent() {
        let db = Database::open(std::path::Path::new(":memory:")).unwrap();
        let mut settings = DailySettings {
            guild: 1, channel: 2, timezone: "UTC".into(), morning: "08:00".into(),
            evening: "23:50".into(), last_morning: String::new(), last_evening: String::new(),
        };
        change_schedule(&db, 1, Some(&settings)).unwrap();
        let current = at(0, 5).and_utc();
        super::schedule(&db, current).unwrap();
        let old = pending(&db, current.timestamp() as f64).unwrap().pop().unwrap();
        assert_eq!(old.day, "2026-11-11");
        assert_eq!(prepare_delivery_text(&db, &old).unwrap(), Some(make_text(Kind::Evening, 0)));
        settings.channel = 3;
        change_schedule(&db, 1, Some(&settings)).unwrap();
        assert_eq!(prepare_delivery_text(&db, &old).unwrap(), None);
        super::schedule(&db, current).unwrap();
        finish_delivery(&db, &old).unwrap();
        let replacement = pending(&db, current.timestamp() as f64).unwrap().pop().unwrap();
        assert_ne!(replacement.revision, old.revision);
        assert_eq!(replacement.channel, 3);
        assert_eq!(prepare_delivery_text(&db, &replacement).unwrap(), Some(make_text(Kind::Evening, 1)));
        finish_delivery(&db, &replacement).unwrap();
        super::schedule(&db, current).unwrap();
        assert!(pending(&db, current.timestamp() as f64).unwrap().is_empty());
    }

    fn configure(db: &Database, guild: u64) {
        change_schedule(db, guild, Some(&DailySettings {
            guild,
            channel: 2,
            timezone: "UTC".into(),
            morning: "08:00".into(),
            evening: "22:00".into(),
            ..DailySettings::default()
        })).unwrap();
    }

    #[test]
    fn embedded_facts_have_unique_notes_and_sources() {
        let rows: Vec<_> = DAILY_FACTS.lines().collect();
        assert_eq!(rows.len(), 365);
        let mut notes = std::collections::HashSet::new();
        let mut comments = std::collections::HashSet::new();
        let mut messages = std::collections::HashSet::new();
        for (index, row) in rows.into_iter().enumerate() {
            let fields: Vec<_> = row.split('\t').collect();
            let [topic, note, source, comment] = fields.as_slice() else {
                panic!("Invalid fact row {}", index + 1);
            };
            assert!(!topic.trim().is_empty() && !note.trim().is_empty());
            assert!(!comment.is_empty() && comments.insert(*comment), "Bad remark in row {}", index + 1);
            assert!(source.starts_with("https://") && source.len() > "https://".len());
            assert!(notes.insert(*note), "Duplicate note in row {}", index + 1);
            for kind in [Kind::Morning, Kind::Evening] {
                let text = make_text(kind, index as i64);
                assert!(text.contains(note) && text.contains(comment));
                assert!(text.ends_with(&format!("[Источник](<{source}>)")));
                assert!(!text.contains(['☀', '🌙', '📚', '💪', '🧠', '☺', '⭐', '✨']));
                assert!(messages.insert(text.clone()));
                match kind {
                    Kind::Morning => assert!(text.starts_with(MORNING[index % MORNING.len()])),
                    Kind::Evening => assert!(text.contains(EVENING[index % EVENING.len()])),
                }
                assert!(text.encode_utf16().count() <= 2000);
            }
        }
    }

    #[test]
    fn scheduled_morning_and_evening_share_one_cycle() {
        let db = Database::in_memory().unwrap();
        configure(&db, 1);
        for slot in 0..=365 {
            let (kind, hours) = if slot % 2 == 0 {
                (Kind::Morning, 0)
            } else {
                (Kind::Evening, 14)
            };
            let now = at(8, 0).and_utc()
                + chrono::Duration::days(slot / 2)
                + chrono::Duration::hours(hours);
            super::schedule(&db, now).unwrap();
            let job = pending(&db, now.timestamp() as f64).unwrap().pop().unwrap();
            assert_eq!(job.kind, kind);
            assert_eq!(prepare_delivery_text(&db, &job).unwrap(), Some(make_text(kind, slot % 365)));
            finish_delivery(&db, &job).unwrap();
        }
    }

    #[test]
    fn preview_leaves_the_guild_cursor_for_scheduled_delivery() {
        let db = Database::in_memory().unwrap();
        configure(&db, 1);
        configure(&db, 3);
        let now = at(8, 0).and_utc();
        super::schedule(&db, now).unwrap();
        let jobs = pending(&db, now.timestamp() as f64).unwrap();
        for kind in [Kind::Evening, Kind::Morning] {
            assert_eq!(preview_text(&db.lock(), 1, kind).unwrap(), make_text(kind, 0));
        }
        let cursors: i64 = db.lock().query_row(
            "SELECT COUNT(*) FROM daily_guild_fact_cursor", [], |row| row.get(0),
        ).unwrap();
        assert_eq!(cursors, 0);
        assert_eq!(prepare_delivery_text(&db, &jobs[0]).unwrap(), Some(make_text(Kind::Morning, 0)));
        assert_eq!(preview_text(&db.lock(), 1, Kind::Evening).unwrap(), make_text(Kind::Evening, 1));
        assert_eq!(prepare_delivery_text(&db, &jobs[1]).unwrap(), Some(make_text(Kind::Morning, 0)));
    }

    #[test]
    fn pending_retry_reuses_text_and_nonce_after_restart() {
        struct TestFile(std::path::PathBuf);
        impl Drop for TestFile {
            fn drop(&mut self) {
                let _ = std::fs::remove_file(&self.0);
            }
        }
        let file = TestFile(
            std::env::temp_dir().join(format!("daily-retry-{:016x}.db", rand::random::<u64>())),
        );
        let db = Database::open(&file.0).unwrap();
        configure(&db, 1);
        let morning = at(8, 0).and_utc();
        super::schedule(&db, morning).unwrap();
        let job = pending(&db, morning.timestamp() as f64).unwrap().pop().unwrap();
        let original = prepare_delivery_text(&db, &job).unwrap();
        assert_eq!(original, Some(make_text(Kind::Morning, 0)));
        assert_eq!(prepare_delivery_text(&db, &job).unwrap(), original);
        drop(db);

        let db = Database::open(&file.0).unwrap();
        let evening = at(22, 0).and_utc();
        super::schedule(&db, evening).unwrap();
        let due = pending(&db, evening.timestamp() as f64).unwrap();
        assert_eq!(due[0].nonce, job.nonce);
        assert_eq!(prepare_delivery_text(&db, &due[1]).unwrap(), Some(make_text(Kind::Evening, 1)));
        assert_eq!(prepare_delivery_text(&db, &due[0]).unwrap(), original);
        assert_eq!(preview_text(&db.lock(), 1, Kind::Morning).unwrap(), make_text(Kind::Morning, 2));
    }

    #[test]
    fn daylight_saving_uses_first_occurrence_and_ignores_nonexistent_slot() {
        let berlin = chrono_tz::Europe::Berlin;
        let date = |value: &str| value.parse::<DateTime<Utc>>().unwrap();
        assert!(due_day(date("2026-03-29T01:10:00Z"), berlin, "02:00", "").is_none());
        assert!(due_day(date("2026-10-25T00:10:00Z"), berlin, "02:00", "").is_some());
        assert!(due_day(date("2026-10-25T01:10:00Z"), berlin, "02:00", "").is_none());
    }

    #[test]
    fn zones_known() {
        for zone in [Zone::Israel, Zone::Moscow, Zone::Kyiv, Zone::Minsk, Zone::Almaty, Zone::Tashkent, Zone::Berlin, Zone::London, Zone::NewYork] {
            assert!(zone.code().parse::<chrono_tz::Tz>().is_ok(), "{}", zone.code());
        }
    }
}
