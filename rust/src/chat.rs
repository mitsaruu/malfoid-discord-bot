//! Бот в чате: ответы ИИ на упоминания и ответы на его сообщения, автоответы (config/auto_replies.txt),
//! анти-спам, ответы другим ботам и случайные реплики по теме разговора.

use crate::admin::report_error;
use crate::ai::{self, is_letter};
use crate::moderation;
use crate::reply::user_name;
use crate::{db, Data, Shared};
use poise::serenity_prelude as serenity;
use rand::Rng;
use std::collections::{HashMap, HashSet};
use std::sync::Mutex;

const CONTEXT_MESSAGES: u8 = 10; // сколько последних сообщений чата показывать ИИ, чтобы он понимал разговор
const CHATTER_HISTORY: u8 = 15; // сколько сообщений показывать ИИ для случайной реплики

const CHATTER_TASK: &str = "Ниже последние сообщения из чата Discord. Ты — участник этого чата, тебя никто не звал.
Вставь от себя ОДНУ короткую реплику в тему разговора: шутку, мнение, вопрос или интересный факт по теме.
Не здоровайся, не говори, что тебя не звали, не пересказывай чат и не упоминай, что ты бот.
Если тема неприличная, грубая или сказать нечего — напиши только [ИГНОР].

";

fn on(text: &str) -> bool {
    !["off", "нет", "no", "0"].contains(&text.trim().to_lowercase().as_str())
}

/// Настройки из settings.ini: разделы [names], [ai], [chatter], [antispam].
pub struct ChatSettings {
    pub bot_names: Vec<String>,  // как ещё зовут бота (на эти имена он отвечает в приветствиях)
    pub chatter_chance: i64,     // шанс случайной реплики, в процентах
    pub chatter_interval: u64,   // как часто бросать «кубик», минуты
    pub antispam: bool,
    pub spam_repeats: usize,     // столько одинаковых сообщений подряд — спам
    pub spam_links: usize,       // столько сообщений со ссылками подряд — спам
    pub spam_window: f64,        // за сколько секунд их считать
}

impl ChatSettings {
    pub fn load(settings: &crate::config::Settings) -> Self {
        Self {
            bot_names: settings
                .text("names", "bot_names", "малфоид, malfoid, maldoid, hallaan, халлаан")
                .split(',')
                .map(|name| name.trim().to_lowercase().replace('ё', "е"))
                .filter(|name| !name.is_empty())
                .collect(),
            chatter_chance: settings.int("chatter", "chance_percent", 5).clamp(0, 100),
            chatter_interval: settings.int("chatter", "interval_minutes", 20).clamp(1, 1440) as u64,
            antispam: on(&settings.text("antispam", "enabled", "on")),
            spam_repeats: settings.int("antispam", "same_messages", 4).clamp(2, 64) as usize,
            spam_links: settings.int("antispam", "link_messages", 4).clamp(2, 64) as usize,
            spam_window: settings.int("antispam", "window_seconds", 20).clamp(5, 3600) as f64,
        }
    }
}

type RecentStyles = (f64, [std::collections::VecDeque<usize>; 5]);

/// Всё, что бот помнит о чате между сообщениями (после перезапуска — с нуля).
pub struct ChatState {
    pub settings: ChatSettings,
    /// Сервер → имена и ники тех, кто писал в чат (чтобы узнавать их в приветствиях)
    known_names: Mutex<HashMap<u64, HashMap<String, f64>>>,
    /// Сервер → (канал, время): где последний раз писали люди (для случайных реплик)
    last_activity: Mutex<HashMap<u64, (u64, f64)>>,
    spam: Mutex<SpamTracker>,
    auto_replies: ai::ConfigCache<Vec<Rule>>,
    reply_styles: Mutex<HashMap<u64, RecentStyles>>,
}

impl ChatState {
    pub fn new(settings: &crate::config::Settings) -> Self {
        Self {
            settings: ChatSettings::load(settings),
            known_names: Default::default(),
            last_activity: Default::default(),
            spam: Default::default(),
            auto_replies: Default::default(),
            reply_styles: Default::default(),
        }
    }
}

fn locked<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Нижний регистр и ё → е, чтобы «Привет», «ПРИВЕТ» и «Санёк»/«Санек» срабатывали одинаково.
pub fn normalize(text: &str) -> String {
    text.to_lowercase().replace('ё', "е")
}

// ---------- Анти-спам ----------

struct SpamEntry {
    time: f64,
    text: String,
    link: bool,
    message: (u64, u64), // (канал, сообщение) — чтобы удалить
}

/// Последние сообщения по каналам и время последней записи о спаме по участникам.
#[derive(Default)]
pub struct SpamTracker {
    recent: HashMap<(u64, u64, u64), Vec<SpamEntry>>,
    last_cleanup: f64,
    last_logged: HashMap<(u64, u64), f64>,
}

/// Какие сообщения удалить, почему и нужна ли запись в журнале.
#[derive(Debug, PartialEq)]
pub struct Spam {
    pub messages: Vec<(u64, u64)>,
    pub reason: &'static str,
    pub log: bool,
}

pub fn has_link(text: &str) -> bool {
    let text = text.to_lowercase();
    text.contains("http://") || text.contains("https://") || text.contains("discord.gg/")
}

impl SpamTracker {
    /// key — (сервер, участник). Возвращает Some, если это спам.
    pub fn check(&mut self, settings: &ChatSettings, key: (u64, u64), now: f64, content: &str, message: (u64, u64)) -> Option<Spam> {
        let text = content.to_lowercase().split_whitespace().collect::<Vec<_>>().join(" ");
        if now - self.last_cleanup >= 60.0 {
            self.recent.retain(|_, entries| entries.last().is_some_and(|entry| now - entry.time <= settings.spam_window));
            self.last_logged.retain(|_, last| now - *last < 60.0);
            self.last_cleanup = now;
        }
        let recent = self.recent.entry((key.0, key.1, message.0)).or_default();
        recent.retain(|entry| now - entry.time <= settings.spam_window);
        recent.push(SpamEntry { time: now, link: has_link(&text), text: text.clone(), message });
        let capacity = settings.spam_repeats.max(settings.spam_links);
        if recent.len() > capacity {
            recent.drain(..recent.len() - capacity);
        }
        let same = recent.iter().rev().take_while(|entry| !text.is_empty() && entry.text == text).count();
        let links = recent.iter().rev().take_while(|entry| entry.link).count();
        let (length, reason) = if same >= settings.spam_repeats {
            (same, "спам одинаковыми сообщениями")
        } else if links >= settings.spam_links {
            (links, "спам ссылками")
        } else {
            return None;
        };
        let messages = recent[recent.len() - length..].iter().map(|entry| entry.message).collect();
        recent.clear();
        // Не чаще одной записи в минуту на участника сервера.
        let log = self.last_logged.get(&key).is_none_or(|last| now - last >= 60.0);
        if log {
            self.last_logged.insert(key, now);
        }
        Some(Spam { messages, reason, log })
    }
}

/// Обнаруживает спам, пытается удалить сообщения и пишет в журнал сервера.
async fn check_spam(ctx: &serenity::Context, data: &Data, guild: serenity::GuildId, message: &serenity::Message) -> bool {
    if !data.chat.settings.antispam || ctx.cache.guild(guild).is_none() {
        return false;
    }
    let Ok(member) = guild.member(ctx, message.author.id).await else { return false };
    if moderation::is_moderator(ctx, guild, &member) {
        return false; // модераторов не трогаем
    }
    let key = (guild.get(), message.author.id.get());
    let ids = (message.channel_id.get(), message.id.get());
    let Some(spam) = locked(&data.chat.spam).check(&data.chat.settings, key, db::now(), &message.content, ids) else { return false };
    let mut deleted = 0;
    for (channel, id) in &spam.messages {
        if serenity::ChannelId::new(*channel)
            .delete_message(ctx, serenity::MessageId::new(*id))
            .await
            .is_ok()
        {
            deleted += 1;
        }
    }
    if spam.log {
        let log = format!(
            "🚫 {} от <@{}> в <#{}>. Удалено сообщений: {deleted}/{}.",
            spam.reason, message.author.id, message.channel_id, spam.messages.len(),
        );
        moderation::send_log(ctx, data, guild, &log).await;
    }
    true
}

fn no_pings(text: &str) -> serenity::CreateMessage {
    serenity::CreateMessage::new().content(text).allowed_mentions(serenity::CreateAllowedMentions::new())
}

// ---------- Автоответы ----------

/// Строка из config/auto_replies.txt.
#[derive(Debug, Clone, PartialEq)]
pub struct Rule {
    words: Vec<(Vec<char>, bool)>, // слово и есть ли * на конце («любые буквы»)
    pub options: Vec<String>,
    pub greeting: bool,                    // строка с ~: не отвечаем, если приветствие адресовано другому
}

/// Строки «слова = ответы» → правила.
pub fn parse_auto_replies(text: &str) -> Vec<Rule> {
    let split = |text: &str| -> Vec<String> { text.split('|').map(str::trim).filter(|answer| !answer.is_empty()).map(String::from).collect() };
    let mut rules = Vec::new();
    for line in text.lines().map(str::trim) {
        if line.is_empty() || line.starts_with('#') || !line.contains('=') {
            continue;
        }
        let greeting = line.starts_with('~');
        let (words, answers) = line.trim_start_matches('~').split_once('=').unwrap_or_default();
        // Старые файлы могли хранить отдельные ответы после `||`.
        let answers = answers.split_once("||").map_or(answers, |(normal, _)| normal);
        let options = split(answers);
        let words: Vec<(Vec<char>, bool)> = words
            .split(',')
            .map(normalize)
            .map(|word| word.trim().to_string())
            .filter(|word| !word.is_empty())
            .map(|word| (word.trim_end_matches('*').chars().collect(), word.ends_with('*')))
            .collect();
        if !words.is_empty() && !options.is_empty() {
            rules.push(Rule { words, options, greeting });
        }
    }
    rules
}

/// Есть ли слово в тексте: граница слова с обеих сторон — «привет» сработает в «привет всем», но не в «приветствую».
fn has_word(text: &[char], word: &[char], any_ending: bool) -> bool {
    (0..text.len()).any(|start| {
        if start > 0 && is_letter(text[start - 1]) || !text[start..].starts_with(word) {
            return false;
        }
        let mut end = start + word.len();
        if any_ending {
            while end < text.len() && is_letter(text[end]) {
                end += 1;
            }
        }
        end >= text.len() || !is_letter(text[end])
    })
}

impl Rule {
    pub fn matches(&self, text: &[char]) -> bool {
        self.words.iter().any(|(word, any_ending)| has_word(text, word, *any_ending))
    }
}

/// «Kirill_228 (Кирюха)» → {"kirill", "кирюха"}: слова из имени длиной от 3 букв.
pub fn name_words(name: &str) -> HashSet<String> {
    words(&normalize(name)).into_iter().filter(|word| word.chars().count() >= 3).collect()
}

/// Слова текста (только буквы и цифры).
fn words(text: &str) -> Vec<String> {
    text.split(|c: char| !is_letter(c)).filter(|word| !word.is_empty()).map(String::from).collect()
}

/// Похоже ли слово на одно из имён, с учётом окончаний: «саню», «кириллу», «малфоиду».
pub fn word_is_name(word: &str, names: &HashSet<String>) -> bool {
    let length = word.chars().count();
    names.iter().any(|name| {
        let name: Vec<char> = name.chars().collect();
        let stem: String = if name.len() < 4 { name.iter().collect() } else { name[..name.len() - 1].iter().collect() }; // «кирилл» → «кирил»
        word.starts_with(&stem) && length.saturating_sub(stem.chars().count()) <= 3
    })
}

/// Что известно о сообщении с приветствием.
pub struct Greeting<'a> {
    pub text: &'a str,                  // текст в нижнем регистре, ё → е
    pub bot_names: &'a [String],        // имена бота из settings.ini
    pub bot_words: HashSet<String>,     // имена бота: из настроек и из Discord
    pub mentions_others: bool,          // упомянули кого-то, кроме бота (или роль)
    pub replies_to_other: bool,         // это ответ на чужое сообщение
    pub other_names: HashSet<String>,   // имена других участников
}

/// Приветствие адресовано кому-то другому, а не боту? «привет» — боту; «привет саня» — не боту; «привет малфоид» — боту.
pub fn greeting_for_someone_else(greeting: &Greeting, rules: &[Rule]) -> bool {
    let words = words(greeting.text);
    if words.iter().any(|word| word_is_name(word, &greeting.bot_words))
        || greeting.bot_names.iter().any(|name| name.contains(' ') && greeting.text.contains(name.as_str()))
    {
        return false; // позвали бота по имени — отвечаем
    }
    if greeting.mentions_others || greeting.replies_to_other {
        return true; // «привет @Саня» или «привет» в ответ на чужое сообщение
    }
    // Чьё-то имя: слова из других автоответов (саня, даня…) или имя/ник кого-то с сервера
    let chars: Vec<char> = greeting.text.chars().collect();
    if rules.iter().any(|rule| !rule.greeting && rule.matches(&chars)) {
        return true;
    }
    let others: HashSet<String> = greeting.other_names.difference(&greeting.bot_words).cloned().collect();
    words.iter().any(|word| word_is_name(word, &others))
}

/// Имя на сервере (ник), а если ника нет — обычное имя.
fn message_author_name(message: &serenity::Message) -> String {
    message.member.as_ref().and_then(|member| member.nick.clone()).unwrap_or_else(|| user_name(&message.author))
}

/// Имя автора старого сообщения: ник из памяти бота или обычное имя.
fn author_name(ctx: &serenity::Context, guild: serenity::GuildId, user: &serenity::User) -> String {
    cached_name(ctx, guild, user.id).unwrap_or_else(|| user_name(user))
}

/// Имя участника на сервере из памяти бота (None — бот его ещё не видел).
fn cached_name(ctx: &serenity::Context, guild: serenity::GuildId, user: serenity::UserId) -> Option<String> {
    ctx.cache.guild(guild)?.members.get(&user).map(|member| member.display_name().to_string())
}

/// Запоминаем имя, ник и глобальное имя автора сообщения — чтобы узнавать их в приветствиях.
fn remember_names(data: &Data, guild: u64, message: &serenity::Message) {
    let mut names = locked(&data.chat.known_names);
    let words = names.entry(guild).or_default();
    let now = db::now();
    for name in [Some(message.author.name.clone()), message.author.global_name.clone(), Some(message_author_name(message))].into_iter().flatten() {
        for word in name_words(&name) {
            words.insert(word, now);
        }
    }
    if words.len() > 1024 {
        // Оставляем недавние имена и освобождаем место для будущих сообщений.
        let mut by_age = words.iter().map(|(word, time)| (word.clone(), *time)).collect::<Vec<_>>();
        by_age.sort_unstable_by(|a, b| a.1.total_cmp(&b.1));
        for (word, _) in by_age.into_iter().take(words.len() - 896) { words.remove(&word); }
    }
}

/// Если в сообщении есть слово из config/auto_replies.txt — отвечает на него.
async fn auto_reply(ctx: &serenity::Context, data: &Data, guild: serenity::GuildId, message: &serenity::Message) {
    let rules = data.chat.auto_replies.read(&data.dir.join("config").join("auto_replies.txt"), parse_auto_replies);
    let text = normalize(&message.content);
    let chars: Vec<char> = text.chars().collect();
    let bot = ctx.cache.current_user().clone();
    for rule in rules.iter() {
        if !rule.matches(&chars) {
            continue;
        }
        if rule.greeting {
            let mut bot_words: HashSet<String> = data.chat.settings.bot_names.iter().cloned().collect();
            bot_words.extend(name_words(&bot.name));
            bot_words.extend(bot.global_name.as_deref().map(name_words).unwrap_or_default());
            if let Some(name) = cached_name(ctx, guild, bot.id) {
                bot_words.extend(name_words(&name));
            }
            let mut other_names: HashSet<_> = locked(&data.chat.known_names).get(&guild.get())
                .map(|known| known.keys().cloned().collect()).unwrap_or_default();
            if let Some(cached) = ctx.cache.guild(guild) {
                for member in cached.members.values().filter(|member| !member.user.bot) {
                    other_names.extend(name_words(&member.user.name));
                    other_names.extend(name_words(member.display_name()));
                }
            }
            // своё имя не в счёт
            for own in name_words(&message.author.name).union(&name_words(&message_author_name(message))) {
                other_names.remove(own);
            }
            let replied = message.referenced_message.as_ref();
            let greeting = Greeting {
                text: &text,
                bot_names: &data.chat.settings.bot_names,
                bot_words,
                mentions_others: message.mentions.iter().any(|user| user.id != bot.id) || !message.mention_roles.is_empty(),
                replies_to_other: replied.is_some_and(|replied| replied.author.id != bot.id),
                other_names,
            };
            if greeting_for_someone_else(&greeting, &rules) {
                continue; // «привет саня» — здороваются не с ботом, приветствие пропускаем
            }
        }
        let options = &rule.options;
        let answer = options[rand::rng().random_range(0..options.len())].clone();
        // отвечаем цитатой, без пинга автора и без пингов вообще (даже если в ответе написать @everyone)
        let reply = no_pings(&answer).reference_message(message);
        let _ = message.channel_id.send_message(ctx, reply).await;
        return; // отвечаем только один раз, даже если в сообщении несколько слов
    }
}

// ---------- Ответы ИИ на сообщения ----------

/// Адресаты определяются по полям Discord, включая автора сообщения в ответе.
fn addressed(
    bot: serenity::UserId,
    mentions: impl IntoIterator<Item = (serenity::UserId, bool)>,
    reply: Option<(serenity::UserId, bool)>,
) -> (bool, bool) {
    let mut own = false;
    let mut foreign = false;
    for (id, is_bot) in mentions.into_iter().chain(reply) {
        own |= id == bot;
        foreign |= is_bot && id != bot;
    }
    (own, foreign)
}

const STYLES: [[&str; 4]; 5] = [
    ["Привет. Как ты держишься?", "О, ты здесь. У меня есть минутка.", "Здравствуй. Что сегодня обсуждаем?", "Рада видеть. У тебя что-то случилось?"],
    ["Погоди. Вот это поворот.", "Хм, такого я не ожидала.", "Ладно, это заслуживает внимания.", "М-м. Вот это уже интересно."],
    ["Давай разберёмся по одному шагу.", "Тебе не обязательно решать всё сразу.", "Сейчас важнее всего немного выдохнуть.", "С этим можно разобраться. Начнём с самого простого."],
    ["Смешно. Но повторять я не советовала.", "Ладно, за это полбалла за остроумие.", "Осторожно, я почти улыбнулась.", "Я сделаю вид, что этого не слышала. Почти."],
    ["Я слушаю. Что случилось дальше?", "Ты на чём остановился?", "Любопытно. А как ты сам это понял?", "Постой, расскажи подробнее про этот момент."],
];

fn reply_category(question: &str) -> usize {
    let text = normalize(question);
    let words: Vec<_> = text.split(|c: char| !c.is_alphabetic()).filter(|s| !s.is_empty()).collect();
    if ["грустно", "тяжело", "устал", "плохо", "переживаю", "завалил"].iter().any(|word| words.contains(word)) { 2 }
    else if ["шутка", "анекдот", "хаха", "лол"].iter().any(|word| words.contains(word)) { 3 }
    else if matches!(words.first(), Some(&("привет" | "здравствуй" | "здравствуйте" | "hello" | "hi"))) { 0 }
    else if words.len() <= 4 && !text.contains('?') { 1 }
    else { 4 }
}

fn reply_style(state: &ChatState, channel: u64, question: &str) -> &'static str {
    let category = reply_category(question);
    let now = db::now();
    let mut used = locked(&state.reply_styles);
    used.retain(|_, (last, _)| now - *last < 6.0 * 3600.0);
    if used.len() >= 512 && !used.contains_key(&channel) {
        if let Some(oldest) = used.iter().min_by(|a, b| a.1.0.total_cmp(&b.1.0)).map(|(&id, _)| id) {
            used.remove(&oldest);
        }
    }
    let (last, history) = used.entry(channel).or_default();
    *last = now;
    let recently = &mut history[category];
    let candidates: Vec<_> = (0..STYLES[category].len()).filter(|i| !recently.contains(i)).collect();
    let selected = candidates[rand::rng().random_range(0..candidates.len())];
    recently.push_back(selected);
    if recently.len() >= STYLES[category].len() {
        recently.pop_front();
    }
    STYLES[category][selected]
}

/// Несколько последних сообщений чата одной строкой — чтобы ИИ понимал, о чём разговор.
async fn chat_context(ctx: &serenity::Context, guild: serenity::GuildId, message: &serenity::Message) -> String {
    let request = serenity::GetMessages::new().before(message.id).limit(CONTEXT_MESSAGES);
    let Ok(history) = message.channel_id.messages(ctx, request).await else { return String::new() }; // нет права читать историю
    let bot = ctx.cache.current_user().id;
    let mut lines: Vec<String> = history
        .iter()
        .filter(|old| old.author.id != bot) // свои ответы бот и так помнит
        .filter_map(|old| {
            let mut text: String = old.content_safe(&ctx.cache).chars().take(300).collect();
            if !old.attachments.is_empty() {
                text = format!("{text} [вложение]").trim().to_string();
            }
            (!text.is_empty()).then(|| format!("{}: {text}", author_name(ctx, guild, &old.author)))
        })
        .collect();
    lines.reverse(); // история идёт от новых к старым
    lines.join("\n")
}

/// Отвечает с помощью ИИ на сообщение, в котором обратились к боту.
async fn ai_reply(ctx: &serenity::Context, data: &Data, guild: serenity::GuildId, message: &serenity::Message) {
    let bot = ctx.cache.current_user().id;
    let question = message.content.replace(&format!("<@{bot}>"), "").replace(&format!("<@!{bot}>"), "").trim().to_string();
    // Картинки: из самого сообщения и из сообщения, на которое ответили (например, «@бот что тут?» на чужое фото)
    let replied = message.referenced_message.as_deref();
    let attachments: Vec<&serenity::Attachment> = message
        .attachments
        .iter()
        .chain(replied.map(|replied| replied.attachments.iter()).into_iter().flatten())
        .filter(|attachment| ai::is_supported_image(attachment.content_type.as_deref(), attachment.size as u64))
        .take(ai::MAX_IMAGES)
        .collect();
    let question = match (question.is_empty(), attachments.is_empty()) {
        (false, _) => question,
        (true, false) => "(прислал картинку без текста)".to_string(),
        (true, true) => "(просто позвал тебя, ничего не написав)".to_string(),
    };

    let Ok(_slot) = data.ai.ask_slots.try_acquire() else {
        if !message.author.bot {
            let error = ai::error_text(&ai::AiError::Busy);
            let _ = message.channel_id.send_message(ctx, no_pings(error).reference_message(message)).await;
        }
        return;
    };
    if let Some(refusal) = data.ai.limit_check(&data.db, message.author.id.get()) {
        if !message.author.bot {
            let _ = message.channel_id.send_message(ctx, no_pings(&refusal).reference_message(message)).await;
        }
        return;
    }
    let typing = message.channel_id.start_typing(&ctx.http); // «бот печатает…», пока ИИ думает
    let mut images = Vec::new();
    for attachment in attachments {
        match ai::download_image(data, attachment).await {
            Ok(bytes) => images.push((bytes, ai::image_type(attachment.content_type.as_deref()))),
            Err(error) => report_error(&ctx.http, data, Some(guild), "Скачивание картинки для ИИ", &error.to_string()).await,
        }
    }
    let chat = chat_context(ctx, guild, message).await;
    let name = message_author_name(message);
    let style = reply_style(&data.chat, message.channel_id.get(), &question);
    let mut answer = match ai::ask(data, &question, &name, message.channel_id.get(), images, &chat, style).await {
        Ok(answer) => answer,
        Err(error) => {
            report_error(&ctx.http, data, Some(guild), "ИИ (ответ на сообщение)", &error.to_string()).await;
            ai::error_text(&error).to_string()
        }
    };
    typing.stop();
    if let Some(math) = crate::ai_math::render_for_discord(&answer).await {
        let reply = no_pings(crate::ai_math::FILE_MESSAGE).reference_message(message).add_file(math.attachment());
        match message.channel_id.send_message(ctx, reply).await {
            Ok(_) => return,
            Err(error) if crate::ai_math::attachment_denied(&error) => answer = math.discord,
            Err(error) => {
                report_error(&ctx.http, data, Some(guild), "Ответ ИИ с формулами", &error.to_string()).await;
                return;
            }
        }
    }
    for (index, part) in ai::split_message(&answer, 1900).into_iter().enumerate() {
        let reply = if index == 0 { no_pings(&part).reference_message(message) } else { no_pings(&part) };
        if let Err(error) = message.channel_id.send_message(ctx, reply).await {
            report_error(&ctx.http, data, Some(guild), "Доставка ответа ИИ", &error.to_string()).await;
            return;
        }
    }
}

/// Каждое новое сообщение в канале, который видит бот.
pub async fn on_message(ctx: &serenity::Context, data: &Data, message: &serenity::Message) {
    let Some(guild) = message.guild_id else { return }; // личные сообщения пропускаем
    let bot = ctx.cache.current_user().id;
    if message.author.id == bot || message.author.bot || message.webhook_id.is_some() {
        return;
    }
    let reply_author = message.referenced_message.as_ref().map(|reply| (reply.author.id, reply.author.bot || reply.webhook_id.is_some()));
    let (own, foreign) = addressed(
        bot,
        message.mentions.iter().map(|user| (user.id, user.bot)),
        reply_author,
    );
    let unknown_reply = message.kind == serenity::MessageType::InlineReply && reply_author.is_none();
    if foreign || unknown_reply {
        let _ = crate::levels::message_xp(ctx, data, message).await;
        return;
    }
    remember_names(data, guild.get(), message);
    locked(&data.chat.last_activity).insert(guild.get(), (message.channel_id.get(), db::now())); // здесь общаются
    if check_spam(ctx, data, guild, message).await {
        return; // спам не обрабатываем дальше
    }
    if data.ai.discord_ready() && own {
        ai_reply(ctx, data, guild, message).await;
    } else {
        auto_reply(ctx, data, guild, message).await;
    }
    if let Err(error) = crate::levels::message_xp(ctx, data, message).await {
        println!("Опыт за сообщение: {error}");
    }
}

// ---------- Случайные реплики ----------

/// Придумывает реплику по теме последних сообщений канала. None — если писать не стоит.
async fn chatter_text(ctx: &serenity::Context, data: &Data, guild: serenity::GuildId, channel: serenity::ChannelId) -> Result<Option<String>, crate::Error> {
    let history = channel.messages(ctx, serenity::GetMessages::new().limit(CHATTER_HISTORY)).await?;
    let bot = ctx.cache.current_user().id;
    let mut lines = Vec::new();
    for old in &history {
        if lines.is_empty() && old.author.id == bot {
            return Ok(None); // последнее сообщение в канале — наше: не разговариваем сами с собой
        }
        let text: String = old.content_safe(&ctx.cache).chars().take(300).collect();
        if !text.is_empty() {
            let name = if old.author.id == bot { "ты (бот)".to_string() } else { author_name(ctx, guild, &old.author) };
            lines.push(format!("{name}: {text}"));
        }
    }
    if lines.len() < 3 {
        return Ok(None); // слишком мало сообщений — тему не понять
    }
    lines.reverse();
    let task = format!("{CHATTER_TASK}{}", lines.join("\n"));
    let answer = ai::generate_discord_chat(data, &ai::system_prompt(data), &[ai::Turn::user(task)]).await?;
    if answer.text.is_empty() || ai::has_ignore_tag(&answer.text) {
        return Ok(None);
    }
    let text = ai::without_tags(&answer.text);
    Ok(Some(if data.ai.settings.one_line { ai::to_one_line(&text) } else { text }).filter(|text| !text.is_empty()))
}

/// Раз в interval_minutes бот с шансом chance_percent сам пишет что-нибудь по теме разговора —
/// в тот канал сервера, где недавно общались люди.
pub fn start_chatter_loop(ctx: serenity::Context, data: Shared) {
    tokio::spawn(async move {
        let interval = data.chat.settings.chatter_interval * 60;
        let mut timer = tokio::time::interval(std::time::Duration::from_secs(interval));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        timer.tick().await; // первый «тик» срабатывает сразу — пропускаем его
        loop {
            timer.tick().await;
            if !data.ai.discord_ready() || data.chat.settings.chatter_chance <= 0 {
                continue;
            }
            let now = db::now();
            let active: Vec<(u64, u64)> = {
                let mut activity = locked(&data.chat.last_activity);
                activity.retain(|_, (_, at)| now - *at <= interval as f64);
                activity.iter().map(|(guild, (channel, _))| (*guild, *channel)).collect()
            };
            let mut jobs = tokio::task::JoinSet::new();
            for (guild, channel) in active {
                if rand::rng().random_range(0..100) >= data.chat.settings.chatter_chance {
                    continue;
                }
                if jobs.len() >= 3 {
                    let _ = jobs.join_next().await;
                }
                let (ctx, data) = (ctx.clone(), data.clone());
                jobs.spawn(async move {
                    let (guild, channel) = (serenity::GuildId::new(guild), serenity::ChannelId::new(channel));
                    match chatter_text(&ctx, &data, guild, channel).await {
                        Ok(Some(text)) => {
                            let text: String = text.chars().take(950).collect();
                            if channel.send_message(&ctx, no_pings(&text)).await.is_ok() {
                                println!("Случайная реплика: сервер={guild} канал={channel}");
                            }
                        }
                        Ok(None) => {}
                        Err(error) => report_error(&ctx.http, &data, Some(guild), "Случайная реплика в чат", &error.to_string()).await,
                    }
                });
            }
            while jobs.join_next().await.is_some() {}
        }
    });
}

#[cfg(test)]
mod tests {
    #[test]
    fn address_uses_discord_ids_and_gives_foreign_bots_precedence() {
        let malfoid = serenity::UserId::new(1);
        let other = serenity::UserId::new(2);
        let human = serenity::UserId::new(3);
        assert_eq!(addressed(malfoid, [(malfoid, true)], None), (true, false));
        assert_eq!(addressed(malfoid, [], Some((malfoid, true))), (true, false));
        assert_eq!(addressed(malfoid, [(malfoid, true)], Some((other, true))), (true, true));
        assert_eq!(addressed(malfoid, [(other, true)], None), (false, true));
        assert_eq!(addressed(malfoid, [(human, false)], None), (false, false));
    }

    #[test]
    fn style_examples_cycle_without_repeating_recently() {
        let state = ChatState::new(&crate::config::Settings::default());
        let styles: std::collections::HashSet<_> = (0..4).map(|_| reply_style(&state, 8, "Привет!")).collect();
        assert_eq!(styles.len(), 4);
        assert_eq!(reply_category("Мне тяжело, я завалил зачёт"), 2);
    }

    use super::*;

    fn settings() -> ChatSettings {
        ChatSettings::load(&crate::config::Settings::default())
    }

    #[test]
    fn settings_like_python() {
        let chat = settings();
        assert_eq!(chat.bot_names, ["малфоид", "malfoid", "maldoid", "hallaan", "халлаан"]);
        assert!(chat.antispam);
        assert_eq!((chat.chatter_chance, chat.chatter_interval), (5, 20));
        assert_eq!((chat.spam_repeats, chat.spam_links, chat.spam_window), (4, 4, 20.0));
        let chat = ChatSettings::load(&crate::config::Settings::parse("[antispam]\nsame_messages = 1\nwindow_seconds = 1\n[chatter]\nchance_percent = 500\n"));
        assert_eq!((chat.spam_repeats, chat.spam_window, chat.chatter_chance), (2, 5.0, 100));
    }

    #[test]
    fn antispam() {
        let chat = settings();
        let mut tracker = SpamTracker::default();
        let key = (1, 2);
        for i in 0..3 {
            assert_eq!(tracker.check(&chat, key, i as f64, "Купи  СЛОНА", (9, i)), None);
        }
        let spam = tracker.check(&chat, key, 3.0, "купи слона", (9, 3)).unwrap();
        assert_eq!(spam.messages, [(9, 0), (9, 1), (9, 2), (9, 3)]);
        assert_eq!(spam.reason, "спам одинаковыми сообщениями");
        assert!(spam.log);
        // Следующая серия в ту же минуту тоже удаляется.
        for i in 4..7 {
            tracker.check(&chat, key, i as f64, "купи слона", (9, i));
        }
        let spam = tracker.check(&chat, key, 7.0, "купи слона", (9, 7)).unwrap();
        assert_eq!(spam.messages, [(9, 4), (9, 5), (9, 6), (9, 7)]);
        assert!(!spam.log);
        for id in 8..11 {
            assert_eq!(tracker.check(&chat, key, 60.0, "купи слона", (9, id)), None);
        }
        let spam = tracker.check(&chat, key, 63.0, "купи слона", (9, 11)).unwrap();
        assert!(spam.log);
        // старые сообщения за окном не считаются
        let mut tracker = SpamTracker::default();
        for i in 0..3 {
            tracker.check(&chat, key, i as f64 * 30.0, "одно и то же", (9, i));
        }
        assert_eq!(tracker.check(&chat, key, 90.0, "одно и то же", (9, 3)), None);
        // ссылки — разные сообщения, но со ссылками
        let mut tracker = SpamTracker::default();
        let links = ["https://a.ru", "заходи discord.gg/xyz", "HTTP://b.com", "смотри https://c.org"];
        let results: Vec<bool> = links.iter().enumerate().map(|(i, text)| tracker.check(&chat, key, i as f64, text, (9, i as u64)).is_some()).collect();
        assert_eq!(results, [false, false, false, true]);
        assert!(!has_link("просто текст"));
    }

    #[test]
    fn auto_replies() {
        let rules = parse_auto_replies("# пояснение\n~привет, ку = привет милый | хай || иди отсюда\nдот* = иди со своей дотой\nсаня = 200\nбез ответа =\nмусор\n");
        assert_eq!(rules.len(), 3);
        assert!(rules[0].greeting && !rules[1].greeting);
        assert_eq!(rules[0].options, ["привет милый", "хай"]);
        let check = |rule: &Rule, text: &str| rule.matches(&normalize(text).chars().collect::<Vec<_>>());
        assert!(check(&rules[0], "Привет всем!"));
        assert!(!check(&rules[0], "приветствую")); // граница слова
        assert!(check(&rules[0], "ну ку"));
        assert!(check(&rules[1], "опять дотой занят"));
        assert!(check(&rules[1], "дот"));
        assert!(!check(&rules[1], "анекдот"));
        assert!(check(&rules[2], "где САНЯ?"));
    }

    #[test]
    fn greetings() {
        let rules = parse_auto_replies("~привет = привет милый\nсаня, саню = 200\n");
        let names: Vec<String> = vec!["малфоид".into(), "мой бот".into()];
        let bot_words: HashSet<String> = ["малфоид".to_string(), "hallaan".to_string()].into();
        let others: HashSet<String> = ["кирилл".to_string(), "вова".to_string()].into();
        let check = |text: &str, mentions: bool, reply: bool| {
            let text = normalize(text);
            greeting_for_someone_else(&Greeting { text: &text, bot_names: &names, bot_words: bot_words.clone(),
                                                  mentions_others: mentions, replies_to_other: reply, other_names: others.clone() }, &rules)
        };
        assert!(!check("привет", false, false)); // просто привет — боту
        assert!(!check("привет малфоиду", true, false)); // по имени бота — боту, даже с упоминанием
        assert!(!check("привет, мой бот", false, false)); // имя из нескольких слов
        assert!(check("привет саня", false, false)); // имя из другого автоответа
        assert!(check("привет кириллу", false, false)); // имя участника с окончанием
        assert!(check("привет вове", false, false));
        assert!(check("привет", true, false)); // «привет @кто-то»
        assert!(check("привет", false, true)); // в ответ на чужое сообщение
        assert_eq!(name_words("Kirill_228 (Кирюха) Ёж"), ["kirill".to_string(), "228".to_string(), "кирюха".to_string()].into());
        assert!(!word_is_name("кириллович", &others)); // слишком длинное окончание
    }
}
