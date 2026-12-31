//! Мини-приложение для игр (Discord Activity). Discord показывает страницу miniapp/index.html внутри
//! себя; страницу и ответы на ходы отдаёт этот веб-сервер. Снаружи до него Discord достучится через туннель
//! (например, cloudflared) — см. README.

use crate::pets::{self, Case};
use crate::wordboard::{self, Player};
use crate::words::{self, Lang};
use crate::{ai_activity, ai_math, libertify, rocket, spotify, weather, Shared};
use axum::extract::rejection::QueryRejection;
use axum::extract::{DefaultBodyLimit, FromRequest, Path, Query, Request, State};
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::Json;
use base64::Engine;
use poise::serenity_prelude as serenity;
use rand::distr::{Alphanumeric, SampleString};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

const SESSION_LIFETIME: Duration = Duration::from_secs(12 * 3600);
const SESSION_LIMIT: usize = 2048;
const AUTH_TTL: Duration = Duration::from_secs(15);
const DISCORD_TIMEOUT: Duration = Duration::from_secs(5);

/// Кто играет: выдаётся после входа через Discord, страница присылает «пропуск» с каждым запросом.
#[derive(Clone)]
struct Session {
    guild: u64,
    user: u64,
    name: String,
    face: String, // ссылка на аватарку
    channel: u64,
    parent: Option<u64>,
    created: Instant,
    checked: Instant,
    lang: Lang,
    playing: Option<(String, Instant)>,
}

impl Session {
    fn wallet(&self, data: &crate::Data) -> crate::db::Wallet<'_> {
        crate::db::Wallet {
            guild: self.guild, user: self.user, name: &self.name, start: data.economy.start_balance,
        }
    }
}

pub struct Miniapp {
    data: Shared,
    ctx: serenity::Context,
    client_secret: String,
    sessions: Mutex<HashMap<String, Session>>,
    libertify_audio: libertify::AudioStore,
}

type App = Arc<Miniapp>;
type Reply = Result<Response, Response>;

fn locked<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn json_error(text: &str, status: StatusCode) -> Response {
    (status, Json(json!({ "error": text }))).into_response()
}

/// Ошибка в мини-приложении не роняет бота: пишем её в консоль и отвечаем странице.
fn failed(error: impl std::fmt::Display) -> Response {
    println!("Мини-приложение: {error}");
    json_error("Что-то пошло не так. Ошибка записана в логи.", StatusCode::INTERNAL_SERVER_ERROR)
}

fn authorization_error() -> Response {
    json_error("Discord не подтвердил доступ к этому каналу. Открой игру заново в доступном канале.", StatusCode::FORBIDDEN)
}

fn discord_id(value: &str) -> Option<u64> {
    value.parse().ok().filter(|id| *id != 0)
}

impl Miniapp {
    /// Кто делает запрос: ищем пропуск из заголовка Authorization: Bearer <пропуск>.
    fn session(&self, headers: &HeaderMap) -> Result<(String, Session), Response> {
        let token = headers
            .get(header::AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.strip_prefix("Bearer "))
            .map(str::to_string)
            .unwrap_or_default();
        match locked(&self.sessions).get(&token) {
            Some(session) if session.created.elapsed() < SESSION_LIFETIME => Ok((token, session.clone())),
            _ => Err(json_error("Сессия устарела — открой игру заново.", StatusCode::UNAUTHORIZED)),
        }
    }

    async fn authorized(&self, headers: &HeaderMap, command: Option<&str>, fresh: bool) -> Result<(String, Session), Response> {
        let (pass, mut session) = self.session(headers)?;
        if fresh || session.checked.elapsed() >= AUTH_TTL {
            let (member, parent) = authorize_channel(&self.ctx, session.guild, session.user, session.channel).await?;
            session.name = member.display_name().to_string();
            session.face = member.face();
            session.parent = parent;
            session.checked = Instant::now();
            let mut sessions = locked(&self.sessions);
            let stored = sessions.get_mut(&pass).ok_or_else(authorization_error)?;
            stored.checked = session.checked;
            stored.parent = parent;
            stored.name.clone_from(&session.name);
            stored.face.clone_from(&session.face);
            session.lang = stored.lang;
        }
        if let Some(command) = command {
            check_game_channel(&self.data, &session, command)?;
        }
        Ok((pass, session))
    }

    fn state_of(&self, session: &Session, game: &words::Game) -> Result<Value, Response> {
        let balance = words::balance(&self.data, session.guild, session.user).map_err(failed)?;
        Ok(words::game_state(&self.data, game, balance))
    }

    /// Обновляет картинку в чате, не задерживая ответ странице.
    fn refresh_board(self: &Arc<Self>, session: &Session, lang: Lang) {
        let (app, player) = (self.clone(), Player { id: session.user, name: session.name.clone(), face: session.face.clone() });
        let guild = session.guild;
        let channel = session.channel;
        tokio::spawn(async move {
            wordboard::update(&app.ctx, &app.data, guild, serenity::ChannelId::new(channel), player, lang).await;
        });
    }

}

async fn index(State(app): State<App>) -> Response {
    file(&app, "index.html", "text/html; charset=utf-8").await
}

/// Разрешённые файлы интерфейса.
async fn static_file(State(app): State<App>, Path(name): Path<String>) -> Response {
    if let Some(content_type) = libertify::ui_asset_type(&name) {
        return file(&app, &name, content_type).await;
    }
    match name.as_str() {
        "lightweight-charts-LICENSE.txt" => file(&app,&name,"text/plain; charset=utf-8").await,
        "relic46.js" | "bank-extra46.js" | "terminal46.js" | "lightweight-charts-5.0.9.js" | "winter46.js" | "edition46.js" | "recap46.js" | "v44.js" => file(&app,&name,"application/javascript; charset=utf-8").await,
        "drop46-legendary.wav" | "premium-success46.wav" => file(&app,&name,"audio/wav").await,
        "relic46.css" | "winter46.css" | "edition46.css" | "recap46.css" | "v44.css" => file(&app,&name,"text/css; charset=utf-8").await,
        "stills.webp" => file(&app,&name,"image/webp").await,
        "v40.html" => file(&app,&name,"text/html; charset=utf-8").await,
        "v40-banner.png" | "v40-medals.png" => file(&app,&name,"image/png").await,
        "v38.html" => file(&app, &name, "text/html; charset=utf-8").await,
        "v38.js" | "v38-wheel.js" => file(&app, &name, "application/javascript").await,
        "v38.css" | "v38-win.css" | "library.css" | "forecasts.css" | "exchange.css" | "style.css" | "ai-chat.css" | "weather.css" | "cases.css" | "cases-trades.css" | "word-rating.css" | "rocket.css" | "casino.css" | "poker.css" | "roulette.css" | "coinflip.css" | "durak.css" | "durak_online.css" =>
            file(&app, &name, "text/css; charset=utf-8").await,
        "announcements.js" | "profile.js" | "library.js" | "dealer.js" | "dealer-scene.js" | "forecasts.js" | "exchange.js" | "app.js" | "ai-chat.js" | "weather.js" | "audio.js" | "game_avatars.js" | "cases.js" | "cases-inventory.js" | "cases-upgrade.js" | "cases-contract.js" | "cases-leaderboard.js" | "cases-trades.js" | "word-rating.js" | "rocket.js" | "mines.js" | "casino_slots.js" | "poker.js" | "table_blackjack.js" | "roulette.js" | "coinflip.js" | "durak.js" | "durak_online.js" =>
            file(&app, &name, "text/javascript; charset=utf-8").await,
        "malfoid-dealer.glb" => file(&app, &name, "model/gltf-binary").await,
        "archive.svg" | "durak46.svg" => file(&app,&name,"image/svg+xml").await,
        "malfoid46.png" | "thorn46.png" | "wandphone46.png" | "summon-onyx46.png" | "shadow21.png" | "shadow22.png" => file(&app,&name,"image/png").await,
        "summon-unicorn46.webp" | "summon-dragon46.webp" | "town46.webp" | "smirk46.webp" | "lunar46.webp" | "campus46.webp" | "emblem21.webp" | "emblem22.webp" | "library46.webp" | "night46.webp" |
        "forest.webp" | "events.webp" | "kitay-avatar.webp" | "dealer-hall.webp" | "lobby-games.webp" | "lobby-classic.webp" | "pet-cases.webp" | "secret-pet-silhouette.webp" => file(&app, &name, "image/webp").await,
        "starship16.png" | "slots-portrait.png" | "malfoid-portrait.png" => file(&app, &name, "image/png").await,
        "drop46-legendary.mp3" | "drop46-mythic.mp3" | "drop46-arcane.mp3" | "drop46-beyond.mp3" | "drop46-summonGold.mp3" | "drop46-summonWand.mp3" | "drop46-summonPurple.mp3" | "drop46-summonBlue.mp3" | "drop46-summonPet.mp3" | "drop46-summonStar.mp3" | "drop46-summonBook.mp3" |
        "menu-ambient.mp3" | "case-opening.mp3" | "case-secret.mp3" =>
            file(&app, &name, "audio/mpeg").await,
        "case-secret-explosion.mp4" | "snow-motion46.mp4" => file(&app, &name, "video/mp4").await,
        _ => StatusCode::NOT_FOUND.into_response(),
    }
}

async fn libertify_asset(State(app): State<App>, Path(name): Path<String>, headers: HeaderMap) -> Response {
    if let Some(content_type) = libertify::ui_asset_type(&name) {
        return file(&app, &name, content_type).await;
    }
    if !libertify::is_demo(&name) {
        return StatusCode::NOT_FOUND.into_response();
    }
    let path = app.data.dir.join("miniapp").join("libertify").join(name);
    match tokio::fs::read(path).await {
        Ok(bytes) => libertify::audio_response(bytes.into(), "audio/mpeg", "no-cache", byte_range(&headers)),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

fn byte_range(headers: &HeaderMap) -> Option<&str> {
    if headers.contains_key(header::IF_RANGE) {
        return None;
    }
    headers.get(header::RANGE)?.to_str().ok()
}

async fn pet_art(State(app): State<App>, Path(name): Path<String>) -> Response {
    let Some(pet) = name.strip_suffix(".webp").and_then(pets::find_species).filter(|pet| pet.key != "stellochka") else {
        return StatusCode::NOT_FOUND.into_response();
    };
    file(&app, &format!("pets/{}.webp", pet.key), "image/webp").await
}

async fn file(app: &Miniapp, name: &str, content_type: &'static str) -> Response {
    match tokio::fs::read(app.data.dir.join("miniapp").join(name)).await {
        Ok(bytes) => ([(header::CONTENT_TYPE, content_type), (header::CACHE_CONTROL, "no-cache")], bytes).into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

fn application_id(app: &Miniapp) -> String {
    app.ctx.http.application_id().map(|id| id.to_string()).unwrap_or_default()
}

async fn config(State(app): State<App>) -> Response {
    Json(json!({ "client_id": application_id(&app) })).into_response()
}

fn text_field(body: &Value, key: &str) -> String {
    match body.get(key) {
        Some(Value::String(text)) => text.clone(),
        Some(Value::Number(number)) => number.to_string(),
        _ => String::new(),
    }
}

// The URL's guild/channel fields are client input. Check the authenticated
// player's current roles and channel access before binding them to a session.
async fn authorize_channel(ctx: &serenity::Context, guild: u64, user: u64, channel: u64) -> Result<(serenity::Member, Option<u64>), Response> {
    async fn access(ctx: &serenity::Context, guild: u64, user: u64, channel: u64) -> Option<(serenity::Member, Option<u64>)> {
        let guild = serenity::GuildId::new(guild);
        let user = serenity::UserId::new(user);
        let id = serenity::ChannelId::new(channel);
        let (member, found) = tokio::try_join!(ctx.http.get_member(guild, user), ctx.http.get_channel(id)).ok()?;
        let found = found.guild().filter(|channel| channel.guild_id == guild)?;
        let thread = matches!(found.kind, serenity::ChannelType::PublicThread | serenity::ChannelType::PrivateThread | serenity::ChannelType::NewsThread);
        let permissions_channel = if thread {
            ctx.http.get_channel(found.parent_id?).await.ok()?.guild().filter(|channel| channel.guild_id == guild)?
        } else {
            found.clone()
        };
        let permissions = ctx.cache.guild(guild)?.user_permissions_in(&permissions_channel, &member);
        if !permissions.view_channel() {
            return None;
        }
        if found.kind == serenity::ChannelType::PrivateThread && !permissions.manage_threads() {
            id.get_thread_member(&ctx.http, user, false).await.ok()?;
        }
        Some((member, found.parent_id.filter(|_| thread).map(|id| id.get())))
    }
    match tokio::time::timeout(DISCORD_TIMEOUT, access(ctx, guild, user, channel)).await {
        Ok(Some(authorized)) => Ok(authorized),
        _ => Err(authorization_error()),
    }
}

fn check_game_channel(data: &crate::Data, session: &Session, command: &str) -> Result<(), Response> {
    let required = data.db.games_channel(session.guild).map_err(failed)?;
    if crate::admin::allowed_here(&data.games_commands, command, required, session.channel, session.parent) {
        return Ok(());
    }
    Err(json_error("Эта игра доступна только в игровом канале сервера.", StatusCode::FORBIDDEN))
}

async fn feedback(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (_, s) = app.authorized(&headers, Some("games"), false).await?;
    let Some(rating @ 1..=5) = body["rating"].as_i64() else {
        return Err(json_error("Выберите оценку от 1 до 5.", StatusCode::BAD_REQUEST));
    };
    let comment = body["comment"].as_str().unwrap_or("").trim();
    if comment.chars().count()>800 {
        return Err(json_error("Максимум 800 символов.", StatusCode::BAD_REQUEST));
    }
    let compact = body["compact"].as_bool().unwrap_or(false);
    if !crate::profile::review(&app.data.db,s.guild,s.user,rating,comment,compact).map_err(failed)? {
        return Err(json_error("Можно оставить один отзыв за 10 минут.", StatusCode::TOO_MANY_REQUESTS));
    }
    // Never forward feedback to a public channel or a different guild.
    if let Some(id) = std::env::var("MALFOID_FEEDBACK_CHANNEL").ok().and_then(|v|v.parse::<u64>().ok()).filter(|id|*id>0) {
        let http = app.ctx.http.clone();
        let text = format!("Оценка {rating}/5 · {} вид\n{comment}", if compact {"Компактный"} else {"Обычный"});
        tokio::spawn(async move {
            let channel = serenity::ChannelId::new(id);
            let Some(ch) = http.get_channel(channel).await.ok().and_then(|c|c.guild()) else {return};
            if ch.guild_id.get()!=s.guild || ch.kind!=serenity::ChannelType::Text { return; }
            let private = ch.permission_overwrites.iter().any(|rule|
                matches!(rule.kind,serenity::PermissionOverwriteType::Role(role) if role.get()==s.guild)
                && rule.deny.contains(serenity::Permissions::VIEW_CHANNEL));
            if private {
                let message=serenity::CreateMessage::new().content(text).allowed_mentions(serenity::CreateAllowedMentions::new());
                if channel.send_message(&http,message).await.is_err(){eprintln!("Не удалось доставить отзыв Mini App");}
            }
        });
    }
    Ok(Json(json!({"saved":true})).into_response())
}

async fn rewards(State(app):State<App>, headers:HeaderMap, Json(body):Json<Value>)->Reply {
 let (_,s)=app.authorized(&headers,Some("games"),body["studio"]=="spark_buy"||body["claim"].is_number()).await?;
 let w=s.wallet(&app.data);
 let out=if body["studio"].is_string(){crate::studio::run(&app.data.db,w,&body)}else{crate::rewards::read(&app.data.db,w,&body)}.map_err(failed)?;
 Ok(private_json(out))
}

async fn edition46(State(app):State<App>,headers:HeaderMap,Json(body):Json<Value>)->Reply {
    let action=body["action"].as_str().unwrap_or("state");
    let (_,s)=app.authorized(&headers,Some("games"),action!="state").await?;
    if matches!(action,"work"|"daily"){check_game_channel(&app.data,&s,action)?;}
    let mut v=crate::v46::request(&app.data.db,s.wallet(&app.data),&app.data.economy,&body).map_err(failed)?;
    if let Some(reason)=v["error"].as_str(){return Err(json_error(reason,StatusCode::CONFLICT));}
    if v["discovered_pets"].as_array().is_some_and(|items|items.iter().any(|d|d=="stellochka"))
        || v["draws"].as_array().is_some_and(|items|items.iter().any(|d|d["id"]==2)) {
        if let Some(art)=pets::secret_pet_art(&app.data).await {
            v["sprite"]=json!(base64::engine::general_purpose::STANDARD.encode(art));
        }
    }
    Ok(private_json(v))
}

async fn recap46(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_,s)=app.authorized(&headers,Some("games"),false).await?;
    let result=crate::recap46::summary(&app.data.db.lock(),s.guild,s.user).map_err(failed)?;
    Ok(private_json(result))
}

async fn player_profile(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (_, s) = app.authorized(&headers, Some("games"), false).await?;
    let profile = crate::profile::sync(&app.data.db, s.guild, s.user, &body).map_err(failed)?;
    Ok(Json(profile).into_response())
}

// Only count recently visible game screens, once per member in the same guild.
async fn library(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (pass, session) = app.authorized(&headers, Some("games"), false).await?;
    let game = text_field(&body, "game");
    let mut counts = BTreeMap::<String, usize>::new();
    {
        let mut sessions = locked(&app.sessions);
        let current = sessions.get_mut(&pass).ok_or_else(authorization_error)?;
        current.playing = match game.as_str() {
            "poker" | "blackjack" | "rocket" | "words" | "cases" | "durak" | "mines" |
            "roulette" | "slots" | "coinflip" => Some((game.clone(), Instant::now())),
            _ => None,
        };
        if game != "lobby" { return Ok(Json(json!({})).into_response()); }
        let mut active = HashMap::new();
        for entry in sessions.values().filter(|s| s.guild == session.guild && s.created.elapsed() < SESSION_LIFETIME) {
            if let Some((name, seen)) = &entry.playing {
                if seen.elapsed() < Duration::from_secs(50) {
                    let latest = active.entry(entry.user).or_insert((*seen, name));
                    if latest.0 < *seen { *latest = (*seen, name); }
                }
            }
        }
        for (_, name) in active.values() { *counts.entry((*name).clone()).or_default() += 1; }
    }
    let balance = words::balance(&app.data, session.guild, session.user).map_err(failed)?;
    let xp = app.data.db.xp(session.guild, session.user).map_err(failed)?;
    Ok(Json(json!({"counts":counts, "level":crate::levels::level_info(xp).0, "balance":balance})).into_response())
}

/// Вход: страница получила от Discord одноразовый код — меняем его на токен и узнаём, кто это.
async fn token(State(app): State<App>, Json(body): Json<Value>) -> Reply {
    let (code, guild_id) = (text_field(&body, "code"), text_field(&body, "guild_id"));
    let client_id = application_id(&app);
    let exchange = app
        .data
        .web
        .post("https://discord.com/api/v10/oauth2/token")
        .form(&[("client_id", client_id.as_str()), ("client_secret", app.client_secret.as_str()),
                ("grant_type", "authorization_code"), ("code", code.as_str())])
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await
        .map_err(failed)?;
    if !exchange.status().is_success() {
        println!("Мини-приложение: Discord не принял код входа: {}", exchange.status());
        return Err(json_error("Discord не подтвердил вход. Проверь DISCORD_CLIENT_SECRET.", StatusCode::UNAUTHORIZED));
    }
    let tokens: Value = serde_json::from_str(&exchange.text().await.map_err(failed)?).map_err(failed)?;
    let access_token = text_field(&tokens, "access_token");
    let who = app
        .data
        .web
        .get("https://discord.com/api/v10/users/@me")
        .bearer_auth(&access_token)
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await
        .map_err(failed)?;
    if !who.status().is_success() {
        return Err(json_error("Не получилось узнать, кто ты.", StatusCode::UNAUTHORIZED));
    }
    let who: Value = serde_json::from_str(&who.text().await.map_err(failed)?).map_err(failed)?;
    let user = discord_id(&text_field(&who, "id")).ok_or_else(authorization_error)?;

    let guild = discord_id(&guild_id).filter(|id| app.ctx.cache.guild(serenity::GuildId::new(*id)).is_some());
    let Some(guild) = guild else {
        return Err(json_error("Открой игру на сервере, где есть бот (не в личке).", StatusCode::FORBIDDEN));
    };
    let channel = discord_id(&text_field(&body, "channel_id")).ok_or_else(authorization_error)?;
    let (member, parent) = authorize_channel(&app.ctx, guild, user, channel).await?;
    let name = member.display_name().to_string();
    let now = Instant::now();
    let lang = crate::wordsummary::preferred_lang(&app.data, guild, user);
    let mut session = Session {
        guild, user, name: name.clone(), face: member.face(), channel, parent, created: now, checked: now, lang, playing: None,
    };
    let patch = app.data.boards.take_patch(guild,user,channel).await;
    if let Err(denied)=check_game_channel(&app.data,&session,"games") {
        // Only the static release notes may open from a non-game channel.
        if patch {
            return Ok(private_json(json!({"access_token":access_token,"game":"patch46","read_only":true})));
        }
        return Err(denied)
    }
    let game = if patch {Some("patch46")} else {app.data.boards.take_word_link(guild, user, channel).await.map(|lang| {
        session.lang = lang;
        "words"
    })};
    let pass = Alphanumeric.sample_string(&mut rand::rng(), 32);
    {
        let mut sessions = locked(&app.sessions);
        sessions.retain(|_, old| old.created.elapsed() < SESSION_LIFETIME);
        if sessions.len() >= SESSION_LIMIT {
            if let Some(oldest) = sessions.iter().min_by_key(|(_, old)| old.created).map(|(pass, _)| pass.clone()) {
                sessions.remove(&oldest);
            }
        }
        sessions.insert(pass.clone(), session);
    }
    Ok(Json(json!({
        "access_token": access_token, "session": pass, "name": name, "user_id": user.to_string(), "game": game,
    })).into_response())
}

fn case_pet(pet: &pets::Species) -> Value {
    json!({
        "key": pet.key, "name": pet.name, "emoji": pet.emoji,
        "rarity": pet.rarity, "rarity_name": pets::rarity_of(pet).name, "stars":pet.tier()+1,
    })
}

fn public_case_pet(pet: &pets::Species) -> Value {
    if pet.special() {
        json!({ "name": format!("{} питомец",pets::rarity_of(pet).name), "rarity": pet.rarity, "mask":crate::pets46::mask(pet),"emoji": "?" })
    } else {
        case_pet(pet)
    }
}

fn inventory_usage(data: &crate::Data, session: &Session) -> Result<(i64,i64), Response> {
    let count = crate::db::Database::pet_count_on(&data.db.lock(), session.guild, session.user).map_err(failed)?;
    let cap = crate::pets46::capacity(&data.db.lock(),session.guild,session.user,data.pets.max_pets).map_err(failed)?;
    Ok((count,cap))
}
fn inventory_full(data: &crate::Data, session: &Session) -> Result<bool, Response> {
    let (count,cap)=inventory_usage(data,session)?;
    Ok(count>=cap)
}

async fn cases_catalogue(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let balance = words::balance(&app.data, session.guild, session.user).map_err(failed)?;
    let secret_unlocked = pets::has_opened_stellochka(&app.data.db, session.guild, session.user).map_err(failed)?;
    let secret_sprite = if secret_unlocked {
        pets::secret_pet_art(&app.data).await.map(|art| base64::engine::general_purpose::STANDARD.encode(art))
    } else {
        None
    };
    let premium=crate::v46::premium(&app.data.db.lock(),session.guild,session.user).map_err(failed)?;
    let cases = Case::ALL.into_iter().map(|case| ->rusqlite::Result<Value>{
        let price = app.data.pets.case_prices[case as usize];
        let c=app.data.db.lock();
        let pity=crate::pets46::progress(&c,session.guild,session.user,case)?;
        let pets=case.species().map(|pet| {
            let mut item=case_pet(pet);
            let count=pets::SPECIES.iter().filter(|s|s.rarity==pet.rarity).count();
            item["chance"]=json!(pets::rarity_of(pet).chances[case as usize]/count as f64);
            item["income_per_hour"]=json!(pets::income(pet,1));
            let unlocked:bool=c.query_row("SELECT EXISTS(SELECT 1 FROM pet_album WHERE guild_id=? AND user_id=? AND species=?)",rusqlite::params![session.guild as i64,session.user as i64,pet.key],|r|r.get(0))?;
            item["hidden"]=json!(pet.special() && !unlocked);
            Ok(item)
        }).collect::<rusqlite::Result<Vec<Value>>>()?;
        Ok(json!({
            "id": case.key(),"pity":pity,"premium":premium,
            "name": case.title(),
            "price": crate::text::number(price),
            "cost": price.to_string(),
            "species_count": pets.len(),
            "pets": pets,
        }))
    }).collect::<rusqlite::Result<Vec<_>>>().map_err(failed)?;
    let (count,cap)=inventory_usage(&app.data,&session)?;
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(json!({
        "name": session.name, "balance": crate::text::number(balance), "cases": cases,
        "secret_unlocked": secret_unlocked, "secret_sprite": secret_sprite,
        "inventory_full": count>=cap, "inventory_count":count,"inventory_capacity":cap,
    }))).into_response())
}

async fn cases_open(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let bad = || json_error("Некорректный запрос открытия кейса.", StatusCode::BAD_REQUEST);
    let kind = body.get("case").and_then(Value::as_str)
        .and_then(Case::from_key).ok_or_else(bad)?;
    let id = body.get("request_id").and_then(Value::as_str)
        .filter(|id| id.len() == 36 && id.bytes().all(|byte| byte.is_ascii_hexdigit() || byte == b'-'))
        .ok_or_else(bad)?;
    let price = body.get("expected_price").and_then(Value::as_str).and_then(|price| price.parse::<i64>().ok())
        .filter(|price| *price > 0).ok_or_else(bad)?;

    let options = pets::BatchOptions {
        count: body.get("count").map_or(Some(1), Value::as_i64).filter(|n|(1..=10).contains(n)).ok_or_else(bad)?,
        fast: body.get("fast").map_or(Some(false), Value::as_bool).ok_or_else(bad)?,
        finish: body.get("finish").map_or(Some(false), Value::as_bool).ok_or_else(bad)?,
    };
    let (_, session) = app.authorized(&headers, Some("case"), true).await?;
    let wallet = session.wallet(&app.data);
    let batch = pets::buy_cases(&app.data.db, wallet, &session.face, &app.data.pets, kind,
        Some(pets::CaseRequest { id, price }),options).map_err(failed)?
        .map_err(|message| json_error(&message,StatusCode::CONFLICT))?;
    let (count,cap)=inventory_usage(&app.data,&session)?;
    let results=batch.items.iter().map(|&(pet,recycled)| json!({
        "pet": case_pet(pet), "recycled":recycled,
        "income": format!("{}/ч", crate::text::money_text(pets::income(pet, 1))),
        "sale_price": crate::text::money_text(pets::value(pet, 1)),
    })).collect::<Vec<_>>();
    let mut response=results[0].clone();
    response["results"]=json!(results);
    response["auto_pending"]=json!(batch.pending);
    response["balance"]=json!(crate::text::number(batch.balance));
    response["pity"]=crate::pets46::progress(&app.data.db.lock(),session.guild,session.user,kind).map_err(failed)?;
    response["inventory_full"]=json!(count>=cap);
    response["inventory_count"]=json!(count);
    response["inventory_capacity"]=json!(cap);
    if batch.items.iter().any(|(pet,_)|pet.key=="stellochka") {
        if let Some(art) = pets::secret_pet_art(&app.data).await {
            response["sprite"] = json!(base64::engine::general_purpose::STANDARD.encode(art));
        }
    }
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(response)).into_response())
}

async fn cases_inventory(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let balance = words::balance(&app.data, session.guild, session.user).map_err(failed)?;
    let owned = app.data.db.user_pets(session.guild, session.user).map_err(failed)?;
    let capacity=crate::pets46::capacity(&app.data.db.lock(),session.guild,session.user,app.data.pets.max_pets).map_err(failed)?;
    let full = owned.len() as i64 >= capacity;
    let premium=crate::v46::premium(&app.data.db.lock(),session.guild,session.user).map_err(failed)?;
    let owned = pets::sorted_pets(owned);
    let (perks,cap_hours)=crate::summon46::pet_terms(&app.data.db.lock(),session.guild,session.user,app.data.pets.collect_cap_hours).map_err(failed)?;
    let pending_payout=perks.income(pets::pending_total(&owned,crate::db::now(),cap_hours).map_err(failed)?);
    let vouchers=crate::styles46::vouchers(&app.data.db.lock(),session.guild,session.user).map_err(failed)?;
    let hourly_income: i128 = owned.iter().filter(|(pet, _)| pet.inactive_since.is_none())
        .map(|(pet, species)| i128::from(perks.income(pets::income(species, pet.level)))).sum();
    let album: Vec<Value> = {
        let db = app.data.db.lock();
        let mut query = db.prepare("SELECT species FROM pet_album WHERE guild_id=?1 AND user_id=?2").map_err(failed)?;
        let rows = query.query_map([session.guild as i64, session.user as i64], |r| r.get::<_,String>(0)).map_err(failed)?;
        rows.collect::<rusqlite::Result<Vec<_>>>().map_err(failed)?.iter()
            .filter_map(|key| pets::find_species(key)).map(case_pet).collect()
    };
    let secret_sprite = if album.iter().any(|pet| pet["key"] == "stellochka") {
        pets::secret_pet_art(&app.data).await.map(|art| base64::engine::general_purpose::STANDARD.encode(art))
    } else {
        None
    };
    let db=app.data.db.lock();
    let animals = owned.iter().map(|(pet, species)| ->rusqlite::Result<Value> {
        let bound:bool=db.query_row("SELECT EXISTS(SELECT 1 FROM v46_bound WHERE g=? AND u=? AND pet=?)",
            [session.guild as i64,session.user as i64,pet.id],|r|r.get(0))?;
        let locked=crate::pets46::locked(&db,session.guild,session.user,pet.id)?;
        let level = pet.level.max(1);
        let active = pet.inactive_since.is_none();
        let income_rate = perks.income(pets::income(species, level));
        let upgrade_price = (level < pets::MAX_PET_LEVEL)
            .then(|| crate::text::money_text(perks.feed(pets::feed_cost(species, level))));
        Ok(json!({
            "id": pet.id.to_string(),"bound":bound,"locked":locked,
            "feed_cost":(level<pets::MAX_PET_LEVEL).then(||perks.feed(pets::feed_cost(species,level))),
            "pet": case_pet(species),
            "level": level.to_string(),
            "active": active,
            "income": format!("{}/ч", crate::text::money_text(if active { income_rate } else { 0 })),
            "income_rate": format!("{}/ч", crate::text::money_text(income_rate)),
            "upgrade_price": upgrade_price,
            "sale_price": pets::value(species, level).to_string(),
        }))
    }).collect::<rusqlite::Result<Vec<_>>>().map_err(failed)?;
    drop(db);
    let targets: Vec<_> = pets::SPECIES.iter().filter(|species| !species.special()).map(|species| json!({
        "pet": case_pet(species), "sale_price": pets::value(species, 1).to_string(),
        "income": format!("{}/ч", crate::text::money_text(pets::income(species, 1))),
    })).collect();
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(json!({
        "album": album, "pets": animals, "balance": crate::text::number(balance), "secret_sprite": secret_sprite,
        "hourly_income": hourly_income.to_string(),"pending_payout":pending_payout.to_string(),"cap_hours":cap_hours,"vouchers":vouchers,
        "inventory_full": full, "capacity": capacity, "active_limit": pets::ACTIVE_PET_LIMIT, "premium":premium,
        "upgrade_targets": targets,
    }))).into_response())
}

async fn cases_leaderboard(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let players = pets::player_leaderboard(&app.data.db, session.wallet(&app.data)).map_err(failed)?;
    let players: Vec<_> = players.into_iter().map(|player| {
        let best_pets: Vec<_> = player.best_pets.into_iter().map(|pet| {
            let mut entry = public_case_pet(pet.species);
            entry["level"] = json!(pet.level);
            entry
        }).collect();
        let (chat_level, _, _) = crate::levels::level_info(player.xp);
        json!({
            "id": player.user.to_string(), "name": player.name, "me": player.user == session.user,
            "xp": player.xp.to_string(), "chat_level": chat_level,
            "premium":player.premium,"display_color":player.display_color,"glow":player.glow,
            "income": player.hourly_income.to_string(), "balance": player.balance.to_string(), "pets": best_pets,
        })
    }).collect();
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(json!({ "players": players }))).into_response())
}

async fn cases_trades(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let result = crate::pet_trades::list(&app.data.db, session.wallet(&app.data)).map_err(failed)?;
    Ok(private_json(result))
}

async fn cases_trade_action(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let wallet = session.wallet(&app.data);
    let field = |key| body.get(key).and_then(positive_integer)
        .ok_or_else(|| json_error("Выбери питомцев или предложение.", StatusCode::BAD_REQUEST));
    let action = body["action"].as_str().unwrap_or_default();
    let result = if action == "create" {
        crate::pet_trades::create(&app.data.db, wallet, field("offered")?, field("requested")?)
    } else {
        crate::pet_trades::resolve(&app.data.db, wallet, field("id")?, action)
    };
    result.map_err(failed)?.map_err(|message| json_error(message, StatusCode::CONFLICT))?;
    Ok(private_json(crate::pet_trades::list(&app.data.db, wallet).map_err(failed)?))
}

async fn cases_inventory_move(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let bad = || json_error("Выбери питомца и группу.", StatusCode::BAD_REQUEST);
    let id = body.get("id").and_then(positive_integer).ok_or_else(bad)?;
    let active = body.get("active").and_then(Value::as_bool).ok_or_else(bad)?;
    let replace = body.get("replace").map(|value| positive_integer(value).ok_or_else(bad)).transpose()?;
    let (_, session) = app.authorized(&headers, Some("pets"), true).await?;
    pets::move_pet(&app.data.db, session.wallet(&app.data), id, active, replace, crate::db::now())
        .map_err(failed)?.map_err(|message| json_error(message, StatusCode::CONFLICT))?;
    Ok(Json(json!({ "moved": true })).into_response())
}

async fn cases_pet_upgrade(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let bad = || json_error("Выбери питомцев для ставки и цель.", StatusCode::BAD_REQUEST);
    let entries = match body.get("stakes") {
        Some(stakes) => stakes.as_array().ok_or_else(bad)?.as_slice(),
        None => std::slice::from_ref(&body),
    };
    let stakes = pet_stake_selection(entries).ok_or_else(bad)?;
    let target = body.get("target").and_then(Value::as_str).and_then(pets::find_species).ok_or_else(bad)?;
    let fast=match body.get("fast"){None=>false,Some(value)=>value.as_bool().ok_or_else(bad)?};
    let (_, session) = app.authorized(&headers, Some("case"), true).await?;
    if fast && !crate::v46::premium(&app.data.db.lock(),session.guild,session.user).map_err(failed)? {
        return Err(json_error("Быстрый апгрейд доступен с Premium.", StatusCode::FORBIDDEN));
    }

    let result = pets::upgrade_pet(&app.data.db, session.wallet(&app.data), &session.face, &stakes, target,
        app.data.pets.collect_cap_hours, || rand::random_range(0..pets::UPGRADE_SCALE))
        .map_err(failed)?.map_err(|message| json_error(message, StatusCode::CONFLICT))?;
    Ok(Json(json!({
        "won": result.won, "chance": result.chance, "roll": result.roll, "pet": case_pet(result.target),
        "balance": crate::text::number(result.balance), "inventory_full": inventory_full(&app.data, &session)?,
    })).into_response())
}

fn pet_stake_selection(entries: &[Value]) -> Option<BTreeMap<i64, i64>> {
    if entries.is_empty() || entries.len() > pets::MAX_PET_LIMIT {
        return None;
    }
    let stakes = entries.iter().map(|entry| Some((
        positive_integer(entry.get("id")?)?, positive_integer(entry.get("level")?)?,
    ))).collect::<Option<BTreeMap<_, _>>>()?;
    (stakes.len() == entries.len()).then_some(stakes)
}

fn contract_selection(body: &Value) -> Result<BTreeMap<i64, i64>, Response> {
    body.get("stakes").and_then(Value::as_array).and_then(|entries| pet_stake_selection(entries))
        .ok_or_else(|| json_error("Выбери питомцев для контракта.", StatusCode::BAD_REQUEST))
}

fn contract_terms(quote: pets::ContractQuote) -> Value {
    let (min, max) = quote.range;
    json!({
        "stake": quote.stake.to_string(), "range": [min.to_string(), max.to_string()],
    })
}

async fn cases_contract_quote(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let stakes = contract_selection(&body)?;
    let (_, session) = app.authorized(&headers, Some("case"), false).await?;
    let quote = pets::contract_quote(&app.data.db, session.wallet(&app.data), &stakes)
        .map_err(failed)?.map_err(|message| json_error(&message, StatusCode::CONFLICT))?;
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(contract_terms(quote))).into_response())
}

async fn cases_contract_sign(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let stakes = contract_selection(&body)?;
    let bad = || json_error("Обнови расчёт контракта.", StatusCode::BAD_REQUEST);
    let expected = body.get("expected").ok_or_else(bad)?;
    let stake = expected.get("stake").and_then(positive_integer).ok_or_else(bad)?;
    let range = expected.get("range").and_then(Value::as_array)
        .filter(|range| range.len() == 2).ok_or_else(bad)?;
    let min = positive_integer(&range[0]).ok_or_else(bad)?;
    let max = positive_integer(&range[1]).ok_or_else(bad)?;
    let expected = pets::ContractQuote { stake, range: (min, max) };
    let (_, session) = app.authorized(&headers, Some("case"), true).await?;
    let result = pets::sign_contract(&app.data.db, session.wallet(&app.data), &stakes, &expected, &app.data.pets,
        |limit| rand::random_range(0..limit))
        .map_err(failed)?.map_err(|message| json_error(&message, StatusCode::CONFLICT))?;
    let prize = result.prize;
    Ok(Json(json!({
        "pet": case_pet(prize.species), "level": prize.level.to_string(),
        "income": format!("{}/ч", crate::text::money_text(pets::income(prize.species, prize.level))),
        "price": prize.price().to_string(), "stake": result.stake.to_string(), "dearer": result.dearer,
        "balance": crate::text::number(result.balance), "inventory_full": inventory_full(&app.data, &session)?,
    })).into_response())
}

fn positive_integer(value: &Value) -> Option<i64> {
    value.as_str()?.parse::<i64>().ok().filter(|number| *number > 0)
}

async fn cases_inventory_collect(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, Some("pets_collect"), true).await?;
    let (total, balance) = pets::collect_pets(
        &app.data.db, session.wallet(&app.data), app.data.pets.collect_cap_hours, crate::db::now(),
    ).map_err(failed)?.map_err(|message| json_error(message, StatusCode::CONFLICT))?;
    Ok(Json(json!({
        "payout": crate::text::money_text(total),
        "balance": crate::text::number(balance),
    })).into_response())
}

async fn cases_inventory_upgrade(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let bad = || json_error("Выбери питомца и актуальный уровень.", StatusCode::BAD_REQUEST);
    let id = body.get("id").and_then(positive_integer).ok_or_else(bad)?;
    let level = body.get("level").and_then(positive_integer).ok_or_else(bad)?;
    let (_, session) = app.authorized(&headers, Some("pet_feed"), true).await?;
    let voucher=body.get("voucher").map(|v|v.as_i64().filter(|n|matches!(n,2000|10000)).ok_or_else(bad)).transpose()?;
    let result = pets::feed_with_voucher(&app.data.db, session.wallet(&app.data), id, &app.data.pets, Some(level),voucher)
        .map_err(failed)?.map_err(|message| json_error(&message, StatusCode::CONFLICT))?;
    Ok(Json(json!({
        "name": result.species.name,
        "level": result.pet.level.to_string(),
        "balance": crate::text::number(result.balance),
    })).into_response())
}

async fn cases_inventory_sell(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let bad = || json_error("Выбери питомцев для продажи.", StatusCode::BAD_REQUEST);
    if body.get("release").is_some() {
        let id=body.get("release").and_then(positive_integer).ok_or_else(bad)?;
        if body.get("ids").is_some() {return Err(bad());}
        let (_,session)=app.authorized(&headers,Some("pet_sell"),true).await?;
        if !pets::release_bound(&app.data.db,session.wallet(&app.data),id).map_err(failed)? {
            return Err(json_error("Можно освободить только неактивную привязанную копию без защиты.",StatusCode::CONFLICT));
        }
        return Ok(private_json(json!({"released":true})));
    }
    let list = body.get("ids").and_then(Value::as_array).filter(|list| !list.is_empty()).ok_or_else(bad)?;
    let ids = list.iter().map(positive_integer).collect::<Option<BTreeSet<_>>>().ok_or_else(bad)?;
    if ids.len() != list.len() {
        return Err(bad());
    }
    let (_, session) = app.authorized(&headers, Some("pet_sell"), true).await?;
    let sale = pets::sell_inventory_pets(&app.data.db, session.wallet(&app.data), &ids,
        app.data.pets.collect_cap_hours, crate::db::now)
        .map_err(failed)?.map_err(|message| json_error(message, StatusCode::CONFLICT))?;
    Ok(Json(json!({
        "payout": crate::text::money_text(sale.payout), "balance": crate::text::number(sale.balance),
        "inventory_full": inventory_full(&app.data, &session)?,
    })).into_response())
}

async fn cases_avatar(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    case_avatar_image(&app, &session.face).await
}

async fn cases_leaderboard_avatar(State(app): State<App>, Path(file): Path<String>, headers: HeaderMap) -> Reply {
    let missing = || StatusCode::NOT_FOUND.into_response();
    let user = file.strip_suffix(".png").and_then(discord_id).ok_or_else(missing)?;
    let (_, session) = app.authorized(&headers, None, false).await?;
    let face = if user == session.user {
        session.face
    } else {
        let guild = serenity::GuildId::new(session.guild);
        let member = tokio::time::timeout(DISCORD_TIMEOUT, guild.member(&app.ctx, serenity::UserId::new(user)))
            .await.ok().and_then(Result::ok).ok_or_else(missing)?;
        member.face()
    };
    case_avatar_image(&app, &face).await
}

async fn cases_history(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let openings = pets::case_history(&app.data.db, session.guild).map_err(failed)?;
    let openings: Vec<_> = openings.into_iter().filter_map(|opening| {
        let pet = pets::find_species(&opening.species)?;
        let mut event = json!({
            "id": opening.id.to_string(),
            "name": opening.name,
            "me": opening.user == session.user,
            "case_key": opening.kind.map(Case::key),
            "case_name": opening.kind.map(Case::title),
            "pet": public_case_pet(pet),
        });
        if let Some(upgrade) = opening.upgrade {
            let source = upgrade.most_expensive_stake().map(|(species, level)| {
                let mut pet = public_case_pet(species);
                pet["level"] = json!(level);
                pet
            });
            event["upgrade"] = json!({ "source": source, "won": upgrade.won });
        }
        Some(event)
    }).collect();
    let personal=crate::pets46::personal_history(&app.data.db.lock(),session.wallet(&app.data)).map_err(failed)?;
    Ok(private_json(json!({"openings":openings,"personal":personal})))
}

async fn cases_history_avatar(State(app): State<App>, Path(file): Path<String>, headers: HeaderMap) -> Reply {
    let missing = || StatusCode::NOT_FOUND.into_response();
    let id = file.strip_suffix(".png").and_then(|id| id.parse::<i64>().ok())
        .filter(|id| *id > 0).ok_or_else(missing)?;
    let (_, session) = app.authorized(&headers, None, false).await?;
    let face = pets::case_opening_avatar(&app.data.db, session.guild, id)
        .map_err(failed)?.ok_or_else(missing)?;
    case_avatar_image(&app, &face).await
}

async fn case_avatar_image(app: &Miniapp, face: &str) -> Reply {
    let bytes = wordboard::cached_avatar(&app.data, face).await
        .ok_or_else(|| StatusCode::NOT_FOUND.into_response())?;
    Ok(([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, no-store")], bytes).into_response())
}

async fn rocket_state(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    Ok(Json(rocket::read(&app.data, (session.guild, session.user)).map_err(failed)?).into_response())
}

async fn rocket_start(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let bad = || json_error("Проверь ставку и коэффициент автовывода.", StatusCode::BAD_REQUEST);
    let bet = body.get("bet").and_then(Value::as_str).filter(|text| text.len() <= 32).ok_or_else(bad)?;
    let auto = match body.get("auto") {
        None | Some(Value::Null) => None,
        Some(Value::String(value)) if value.len() <= 12 => Some(value.as_str()),
        _ => return Err(bad()),
    };
    let expected = match body.get("expected_id") {
        Some(Value::Null) => None,
        Some(Value::String(id)) => Some(id.parse::<u64>().map_err(|_| bad())?),
        _ => return Err(bad()),
    };
    let (_, session) = app.authorized(&headers, Some("rocket"), true).await?;
    let state = rocket::start_confirmed(&app.data, (session.guild, session.user), &session.name, &session.face, bet, auto, expected, body["confirmed"].as_i64())
        .map_err(failed)?.map_err(|error| json_error(&error, StatusCode::CONFLICT))?;
    Ok(Json(state).into_response())
}

async fn rocket_cashout(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let id = body.get("id").and_then(Value::as_str).and_then(|id| id.parse::<u64>().ok())
        .ok_or_else(|| json_error("Нужен номер раунда.", StatusCode::BAD_REQUEST))?;
    let state = rocket::cash_out(&app.data, (session.guild, session.user), id)
        .map_err(failed)?.map_err(|error| json_error(&error, StatusCode::CONFLICT))?;
    Ok(Json(state).into_response())
}

async fn rocket_avatar(State(app): State<App>, Path(file): Path<String>, headers: HeaderMap) -> Reply {
    let missing = || StatusCode::NOT_FOUND.into_response();
    let user = file.strip_suffix(".png").and_then(discord_id).ok_or_else(missing)?;
    let (_, session) = app.authorized(&headers, None, false).await?;
    let face = rocket::history_avatar(&app.data.db, session.guild, user)
        .map_err(failed)?.ok_or_else(missing)?;
    let bytes = wordboard::cached_avatar(&app.data, &face).await.ok_or_else(missing)?;
    Ok(([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, no-store")], bytes).into_response())
}

async fn casino_action(
    State(app): State<App>,
    headers: HeaderMap,
    Path((game, action)): Path<(String, String)>,
    Json(body): Json<Value>,
) -> Reply {
    let rule = match game.as_str() {
        "forecasts" | "exchange" | "mines" | "poker" | "slots" | "blackjack" | "roulette" | "coinflip" | "durak" => game.as_str(),
        _ => return Err(StatusCode::NOT_FOUND.into_response()),
    };
    if action.len() > 24 || !body.is_object() {
        return Err(json_error("Некорректное действие.", StatusCode::BAD_REQUEST));
    }
    let (_, session) = app.authorized(&headers, None, false).await?;
    // Новые игры появились после настройки части серверов, поэтому применяем
    // игровой канал к ним и при отсутствии их имён в старом конфиге.
    if matches!(rule, "forecasts" | "exchange" | "poker" | "mines" | "durak") {
        let channel = app.data.db.games_channel(session.guild).map_err(failed)?;
        if channel.is_some_and(|id| id != session.channel && Some(id) != session.parent) {
            return Err(json_error("Эта игра доступна только в игровом канале сервера.", StatusCode::FORBIDDEN));
        }
    } else {
        check_game_channel(&app.data, &session, rule)?;
    }
    if game == "forecasts" {
        let state = crate::forecasts::handle(&app.data, session.wallet(&app.data), &action, &body)
            .await.map_err(failed)?.map_err(|error| json_error(&error, StatusCode::CONFLICT))?;
        return Ok(Json(state).into_response());
    }
    let data = app.data.clone();
    let result = tokio::task::spawn_blocking(move || {
        let (guild, user, name) = (session.guild, session.user, session.name.as_str());
        match game.as_str() {
            "exchange" => Ok(crate::exchange::handle(&data.db, &data.market, session.wallet(&data), &action, &body)?),
            "durak" if action.starts_with("online_") => Ok(data.durak_online.handle_with_bank(data.as_ref(), guild, user, name, &action, &body)),
            "durak" => {
                let state = data.durak.handle(guild, user, &action, &body);
                if let Ok(value) = &state {
                    let hand = &value["game"];
                    if let Some(status @ ("won" | "lost" | "draw")) = hand["status"].as_str() {
                        crate::profile::record(&data.db.lock(), guild, user, crate::profile::ResultRow {
                            game: "durak", key: hand["revision"].as_str().unwrap_or_default(),
                            stake: 0, paid: 0, score: match status { "won" => 1, "lost" => -1, _ => 0 }
                        })?;
                    }
                }
                Ok(state)
            },
            "poker" => crate::poker::handle(&data, guild, user, name, &action, &body),
            "blackjack" => crate::table_blackjack::handle(&data, guild, user, name, &action, &body),
            "roulette" => Ok(crate::roulette::handle(&data, guild, user, name, &action, &body)?),
            _ => crate::casino_solo::handle(&data, guild, user, name, &game, &action, &body),
        }
    }).await.map_err(failed)?.map_err(failed)?;
    let state = result.map_err(|error| json_error(&error, StatusCode::CONFLICT))?;
    Ok(Json(state).into_response())
}

fn start_game_cleanup(data: Shared) {
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_secs(1));
        timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            timer.tick().await;
            let data = data.clone();
            if let Err(error) = tokio::task::spawn_blocking(move || {
                crate::poker::sweep(&data);
                crate::table_blackjack::sweep(&data);
                crate::casino_solo::sweep(&data);
                crate::roulette::sweep(&data);
                if let Err(error) = data.durak_online.sweep(data.as_ref()) {
                    eprintln!("Дурак: {error}");
                }
            }).await {
                eprintln!("Mini App: {error}");
            }
        }
    });
}

async fn state(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, Some("words"), false).await?;
    let game = words::daily_game(&app.data, session.guild, session.user, session.lang).map_err(failed)?;
    if !game.finished() {
        app.refresh_board(&session, session.lang);
    }
    Ok(Json(json!({ "state": app.state_of(&session, &game)? })).into_response())
}

async fn guess(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (_, session) = app.authorized(&headers, Some("words"), true).await?;
    let word = text_field(&body, "word");
    let expected_day = text_field(&body, "day");
    let expected_day = (!expected_day.is_empty()).then_some(expected_day.as_str());
    let (game, problem) = words::make_guess_for_day(&app.data, session.guild, session.user, &session.name, &word, session.lang, expected_day)
        .await
        .map_err(failed)?;
    if problem.is_none() {
        app.refresh_board(&session, game.lang); // обновляем картинку в чате
        if game.finished() {
            // слово дня доиграно — вдруг у него дуэль на это слово
            let app = app.clone();
            tokio::spawn(async move {
                if let Err(error) = crate::wordstats::resolve_duels(&app.ctx.http, &app.data).await {
                    println!("Дуэли в словах: {error}");
                }
            });
        }
    }
    Ok(Json(json!({ "state": app.state_of(&session, &game)?, "error": problem })).into_response())
}

/// Открыть слово дня; с полем lang — переключиться на другую игру прямо в мини-приложении.
async fn new_game(State(app): State<App>, headers: HeaderMap, Json(body): Json<Value>) -> Reply {
    let (pass, mut session) = app.authorized(&headers, Some("words"), true).await?;
    let switched = Lang::from_key(&text_field(&body, "lang"));
    if let Some(lang) = switched {
        session.lang = lang;
        if let Some(stored) = locked(&app.sessions).get_mut(&pass) {
            stored.lang = lang;
        }
        crate::wordsummary::set_lang(&app.data, session.guild, session.user, lang).map_err(failed)?;
    }
    let game = words::daily_game(&app.data, session.guild, session.user, session.lang).map_err(failed)?;
    if switched.is_some() && !game.finished() {
        app.refresh_board(&session, game.lang);
    }
    Ok(Json(json!({ "state": app.state_of(&session, &game)? })).into_response())
}

/// Кто сегодня играет в слово дня этой игры на сервере: имя и цвета догадок (без букв) — для панели слева
/// сверху. Страница спрашивает раз в пару секунд, так что видно, как другие подбирают слова.
async fn players(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, Some("words"), false).await?;
    let lang = session.lang;
    let day = words::today(&app.data, lang);
    let games = words::player_games(&app.data, session.guild, session.user, lang, &day).map_err(failed)?;
    let mut players = Vec::new();
    for (user, game) in games {
        let me = user == session.user;
        let name = if me {
            session.name.clone()
        } else {
            crate::wordsummary::profile(&app.data.db, session.guild, user).map_err(failed)?
                .map(|(name, _)| name).unwrap_or_else(|| "Игрок".to_string())
        };
        let marks: Vec<Vec<&str>> = game.rows().iter().map(|row| row.iter().map(|mark| mark.as_str()).collect()).collect();
        players.push(json!({
            "id": user.to_string(), "name": name, "me": me, "marks": marks,
            "won": game.won(), "finished": game.finished(),
        }));
    }
    Ok(Json(json!({ "players": players, "guild": session.guild.to_string(), "day": day, "lang": lang.key() })).into_response())
}

/// Аватарка участника из Discord (картинки с чужих сайтов внутри Discord-приложения не грузятся,
/// поэтому отдаём их со своего сервера). Адрес: /api/avatar/<сервер>/<участник>.png
async fn avatar(State(app): State<App>, Path((guild, file)): Path<(u64, String)>, headers: HeaderMap) -> Reply {
    let missing = || StatusCode::NOT_FOUND.into_response();
    let user = file.strip_suffix(".png").and_then(discord_id).ok_or_else(missing)?;
    let (_, session) = app.authorized(&headers, Some("words"), false).await?;
    if guild != session.guild {
        return Err(missing());
    }
    let day = words::today(&app.data, session.lang);
    if app.data.db.word_row(session.lang.table(), guild, user, &day).map_err(failed)?.is_none() {
        return Err(missing());
    }
    let face = if user == session.user {
        session.face
    } else {
        crate::wordsummary::profile(&app.data.db, guild, user).map_err(failed)?.ok_or_else(missing)?.1
    };
    let bytes = wordboard::cached_avatar(&app.data, &face).await.ok_or_else(missing)?;
    Ok(([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, no-store")], bytes).into_response())
}

async fn word_rating(State(app): State<App>, headers: HeaderMap, Query(query): Query<HashMap<String, String>>) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let lang = query.get("lang").and_then(|key| Lang::from_key(key)).unwrap_or(session.lang);
    let today = words::today(&app.data, lang);
    let month = query.get("month").map(String::as_str).unwrap_or(&today[..7]);
    if month.len() != 7 || format!("{month}-01").parse::<chrono::NaiveDate>().is_err() {
        return Err(json_error("Выбери месяц.", StatusCode::BAD_REQUEST));
    }
    let rows = app.data.db.word_results(lang.table(), session.guild, None, Some(month)).map_err(failed)?;
    let finished = crate::wordstats::results(lang, &rows);
    let ranks = crate::wordstats::ranks(&finished);
    // Only the signed-in player's calendar. Null means a finished loss, absent days are unplayed.
    let days: Vec<_> = finished.iter().filter(|(id, _, _)| *id == session.user)
        .map(|(_, day, tries)| json!({"day":day,"tries":tries})).collect();
    let history = app.data.db.word_results(lang.table(), session.guild, Some(session.user), None).map_err(failed)?;
    let wins: Vec<_> = crate::wordstats::results(lang, &history).into_iter()
        .filter_map(|(_, day, tries)| tries.map(|_| day)).collect();
    let (streak, best) = crate::wordstats::win_streaks(&wins, &today);
    let display = |index: usize, rank: &crate::wordstats::Rank| -> Result<Value, Response> {
        let name = if rank.user == session.user {
            session.name.clone()
        } else {
            crate::wordsummary::profile(&app.data.db, session.guild, rank.user).map_err(failed)?
                .map(|(name, _)| name)
                .or_else(|| {
                    let guild = app.ctx.cache.guild(serenity::GuildId::new(session.guild))?;
                    guild.members.get(&serenity::UserId::new(rank.user)).map(|member| member.display_name().to_owned())
                })
                .unwrap_or_else(|| "Игрок".into())
        };
        Ok(json!({
            "id":rank.user.to_string(), "name":name, "rank":index + 1,
            "wins":rank.wins, "played":rank.total, "distribution":rank.distribution,
            "average": (rank.wins > 0).then(|| rank.attempts as f64 / rank.wins as f64),
        }))
    };
    let top = ranks.iter().take(10).enumerate().map(|(i, rank)| display(i, rank)).collect::<Result<Vec<_>, _>>()?;
    let me = ranks.iter().enumerate().find(|(_, rank)| rank.user == session.user)
        .map(|(i, rank)| display(i, rank)).transpose()?
        .unwrap_or_else(|| json!({"id":session.user.to_string(), "name":session.name, "wins":0,
            "played":0,"distribution":[0,0,0,0,0,0],"rank":null,"average":null}));
    Ok(private_json(json!({"month":month,"lang":lang.key(),"top":top,"me":me,
        "today":today,"days":days,"streak":streak,"best":best})))
}

/// Аватар участника того же стола. Подлинная сессия нужна даже для загрузки своего аватара.
async fn durak_avatar(State(app): State<App>, Path((room, file)): Path<(String, String)>, headers: HeaderMap) -> Reply {
    let missing = || StatusCode::NOT_FOUND.into_response();
    let user = file.strip_suffix(".png").and_then(discord_id).ok_or_else(missing)?;
    let (_, session) = app.authorized(&headers, None, false).await?;
    if !app.data.durak_online.shared_room(session.guild, session.user, user, &room) {
        return Err(missing());
    }
    session_avatar(&app, session.guild, user).await
}

async fn game_avatar(State(app): State<App>, Path(file): Path<String>, headers: HeaderMap) -> Reply {
    let user = file.strip_suffix(".png").and_then(discord_id).ok_or_else(|| StatusCode::NOT_FOUND.into_response())?;
    let (_, session) = app.authorized(&headers, None, false).await?;
    session_avatar(&app, session.guild, user).await
}

async fn session_avatar(app: &Miniapp, guild: u64, user: u64) -> Reply {
    let missing = || StatusCode::NOT_FOUND.into_response();
    let face = locked(&app.sessions).values()
        .filter(|player| player.guild == guild && player.user == user && player.created.elapsed() < SESSION_LIFETIME)
        .max_by_key(|player| player.checked)
        .map(|player| player.face.clone()).ok_or_else(missing)?;
    let bytes = wordboard::cached_avatar(&app.data, &face).await.ok_or_else(missing)?;
    Ok(([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, no-store")], bytes).into_response())
}

fn ai_activity_error(error: ai_activity::Error) -> Response {
    if let ai_activity::Error::Storage(source) = &error {
        eprintln!("Не удалось обработать чат Mini App: {source}");
    }
    ([(header::CACHE_CONTROL, "private, no-store")], json_error(error.message(), error.status())).into_response()
}

fn private_json(body: Value) -> Response {
    ([(header::CACHE_CONTROL, "private, no-store")], Json(body)).into_response()
}

async fn ai_overview(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let overview = ai_activity::overview(&app.data, session.user).map_err(ai_activity_error)?;
    Ok(private_json(overview))
}

async fn ai_chat(State(app): State<App>, Path(chat): Path<String>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let history = ai_activity::chat(&app.data, session.user, &chat).map_err(ai_activity_error)?;
    Ok(private_json(ai_math::render_activity_turns(history).await.map_err(failed)?))
}

async fn ai_memory(State(app):State<App>,headers:HeaderMap,Json(body):Json<Value>)->Reply {
    let (_,session)=app.authorized(&headers,None,false).await?;
    Ok(private_json(ai_activity::set_memory(&app.data,session.user,&body).map_err(ai_activity_error)?))
}

async fn ai_send(State(app): State<App>, incoming: Request) -> Reply {
    let (_, session) = app.authorized(incoming.headers(), None, false).await?;
    let Json(body) = Json::<Value>::from_request(incoming, &app).await.map_err(|error| {
        let status = error.status();
        let message = if status == StatusCode::PAYLOAD_TOO_LARGE {
            "Запрос слишком большой. Прикрепи файл до 4 МБ."
        } else {
            "Не удалось прочитать сообщение. Попробуй отправить его ещё раз."
        };
        json_error(message, status)
    })?;
    let request = ai_activity::Request::from_json(&body).map_err(ai_activity_error)?;
    let stream=body["stream"]==true;
    drop(body);
    if stream {
        let (tx,rx)=tokio::sync::mpsc::channel::<Value>(16);
        tokio::spawn(async move{
            let result=tokio::select!{
                _=tx.closed()=>return,
                result=ai_activity::send(&app.data,session.wallet(&app.data),request,Some(tx.clone()))=>result,
            };
            let last=match result{
                Ok(history)=>match ai_math::render_activity_turns(history).await{
                    Ok(saved)=>json!({"saved":saved}),
                    Err(_)=>json!({"error":"Не удалось отобразить ответ. Повторите отправку."})
                },
                Err(e)=>json!({"error":e.message(),"status":e.status().as_u16()}),
            };
            let _=tx.send(last).await;
        });
        let lines=futures_util::stream::unfold(rx,|mut rx|async move{
            rx.recv().await.map(|frame|(Ok::<_,std::convert::Infallible>(format!("{frame}\n")),rx))
        });
        return Ok(([(header::CONTENT_TYPE,"application/x-ndjson"),(header::CACHE_CONTROL,"private, no-store, no-transform"),(header::HeaderName::from_static("x-accel-buffering"),"no")],axum::body::Body::from_stream(lines)).into_response());
    }
    let history = ai_activity::send(&app.data, session.wallet(&app.data), request,None).await.map_err(ai_activity_error)?;
    Ok(private_json(ai_math::render_activity_turns(history).await.map_err(failed)?))
}

async fn ai_image(State(app): State<App>, Path(turn): Path<String>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let (mime, bytes) = ai_activity::image(&app.data, session.user, &turn).map_err(ai_activity_error)?;
    Ok(([
        (header::CONTENT_TYPE, mime.as_str()),
        (header::CACHE_CONTROL, "private, no-store"),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
    ], bytes).into_response())
}

type WeatherQuery = Result<Query<HashMap<String, String>>, QueryRejection>;

fn weather_query_error(_: QueryRejection) -> Response {
    json_error("Не удалось прочитать параметры запроса.", StatusCode::BAD_REQUEST)
}

async fn weather_search(State(app): State<App>, headers: HeaderMap, query: WeatherQuery) -> Reply {
    app.authorized(&headers, None, false).await?;
    let Query(query) = query.map_err(weather_query_error)?;
    let name = query.get("name").ok_or_else(|| json_error("Укажите название города.", StatusCode::BAD_REQUEST))?;
    if name.chars().take(121).count() > 120 {
        return Err(json_error("Название города слишком длинное.", StatusCode::BAD_REQUEST));
    }
    let result = weather::search(&app.data.web, name).await
        .map_err(|_| json_error("Поиск городов временно недоступен.", StatusCode::BAD_GATEWAY))?;
    Ok(private_json(result))
}

async fn weather_forecast(State(app): State<App>, headers: HeaderMap, query: WeatherQuery) -> Reply {
    app.authorized(&headers, None, false).await?;
    let Query(query) = query.map_err(weather_query_error)?;
    let coordinate = |key: &str, limit: f64| {
        query.get(key)?.parse::<f64>().ok().filter(|value| (-limit..=limit).contains(value))
    };
    let (Some(latitude), Some(longitude)) = (coordinate("latitude", 90.0), coordinate("longitude", 180.0)) else {
        return Err(json_error("Укажите допустимые широту и долготу.", StatusCode::BAD_REQUEST));
    };
    let result = weather::forecast(&app.data.web, latitude, longitude).await
        .map_err(|_| json_error("Прогноз погоды временно недоступен.", StatusCode::BAD_GATEWAY))?;
    Ok(private_json(result))
}

async fn weather_scene(State(app): State<App>, Path(id): Path<String>, headers: HeaderMap, query: WeatherQuery) -> Reply {
    app.authorized(&headers, None, false).await?;
    let Query(query) = query.map_err(weather_query_error)?;
    let width = match query.get("w").map(String::as_str) {
        Some("1400") => 1400,
        None | Some("2200") => 2200,
        Some(_) => return Err(json_error("Допустимая ширина фона — 1400 или 2200.", StatusCode::BAD_REQUEST)),
    };
    let image = weather::scene(&id, width).await
        .map_err(|_| json_error("Не удалось загрузить фон.", StatusCode::BAD_GATEWAY))?
        .ok_or_else(|| json_error("Фон не найден.", StatusCode::NOT_FOUND))?;
    Ok(([
        (header::CONTENT_TYPE, "image/jpeg"),
        (header::CACHE_CONTROL, "private, no-store"),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
    ], image).into_response())
}

async fn load_libertify_catalog(app: &Miniapp, session: Session) -> Result<libertify::Catalog, Response> {
    let db = app.data.db.clone();
    tokio::task::spawn_blocking(move || libertify::Catalog::load(&db, session.guild, session.user))
        .await
        .map_err(failed)?
        .map_err(failed)
}

async fn libertify_catalog(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let catalog = load_libertify_catalog(&app, session).await?;
    Ok(private_json(catalog.json()))
}

fn playlist_error(error: libertify::PlaylistError) -> Response {
    use libertify::PlaylistError;
    match error {
        PlaylistError::Database(error) => failed(error),
        PlaylistError::Metadata(error) => failed(error),
        PlaylistError::NotFound => json_error("Плейлист не найден.", StatusCode::NOT_FOUND),
        PlaylistError::PlaylistLimit => {
            json_error("Достигнут лимит в 50 плейлистов.", StatusCode::CONFLICT)
        }
        PlaylistError::TrackLimit => {
            json_error("Достигнут лимит треков в плейлисте.", StatusCode::CONFLICT)
        }
    }
}

fn playlist_spotify_error(error: spotify::ApiError, playlist: bool) -> Response {
    use spotify::ApiError;
    let (message, status) = match error {
        ApiError::Credentials => (
            "Серверу нужны действующие ключи Spotify API.",
            StatusCode::SERVICE_UNAVAILABLE,
        ),
        ApiError::Forbidden | ApiError::NotFound if playlist => (
            "Плейлист не найден или Spotify API не даёт приложению доступ к его трекам.",
            StatusCode::NOT_FOUND,
        ),
        ApiError::NotFound => (
            "Трек Spotify не найден или недоступен.",
            StatusCode::NOT_FOUND,
        ),
        ApiError::Forbidden => (
            "Spotify API ограничил доступ к треку.",
            StatusCode::BAD_GATEWAY,
        ),
        ApiError::RateLimited(_) => (
            "Spotify ограничил частоту запросов. Попробуй позже.",
            StatusCode::TOO_MANY_REQUESTS,
        ),
        ApiError::Busy => (
            "Сервис Spotify занят. Попробуй позже.",
            StatusCode::SERVICE_UNAVAILABLE,
        ),
        ApiError::Unavailable => ("Spotify сейчас недоступен.", StatusCode::BAD_GATEWAY),
        ApiError::PlaylistTooLarge => (
            "Можно импортировать плейлисты Spotify до 500 позиций.",
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
        ApiError::NoMusicTracks => (
            "В плейлисте Spotify нет доступных музыкальных треков.",
            StatusCode::UNPROCESSABLE_ENTITY,
        ),
    };
    let mut response = json_error(message, status);
    if let ApiError::RateLimited(Some(seconds)) = error {
        response
            .headers_mut()
            .insert(header::RETRY_AFTER, axum::http::HeaderValue::from(seconds));
    }
    response
}

async fn with_libertify_playlists<T: Send + 'static>(
    app: &Miniapp,
    session: &Session,
    work: impl FnOnce(libertify::Playlists<'_>) -> Result<T, libertify::PlaylistError> + Send + 'static,
) -> Result<T, Response> {
    let (db, guild, user) = (app.data.db.clone(), session.guild, session.user);
    tokio::task::spawn_blocking(move || work(libertify::Playlists::open(&db, guild, user)?))
        .await
        .map_err(failed)?
        .map_err(playlist_error)
}

async fn libertify_playlists(State(app): State<App>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let payload = with_libertify_playlists(&app, &session, |store| store.list()).await?;
    Ok(private_json(payload))
}

async fn libertify_playlist_action(State(app): State<App>, incoming: Request) -> Reply {
    let (_, session) = app.authorized(incoming.headers(), None, true).await?;
    let Json(body) = Json::<Value>::from_request(incoming, &app)
        .await
        .map_err(|rejection| {
            json_error(
                "Требуется корректный JSON для действия с плейлистом.",
                rejection.status(),
            )
        })?;
    let field = |key: &str| body[key].as_str().map(str::trim).unwrap_or_default();
    match field("action") {
        "create" => {
            let title = field("title");
            if !(1..=120).contains(&title.chars().count()) || title.chars().any(char::is_control) {
                return Err(json_error(
                    "Введите название плейлиста от 1 до 120 символов.",
                    StatusCode::BAD_REQUEST,
                ));
            }
            let title = title.to_owned();
            let collaborative = body["collaborative"].as_bool().ok_or_else(|| {
                json_error(
                    "Поле collaborative должно быть true или false.",
                    StatusCode::BAD_REQUEST,
                )
            })?;
            with_libertify_playlists(&app, &session, move |store| {
                store.create(&title, collaborative)
            })
            .await?;
        }
        "import" => {
            let url = field("url");
            let id = (url.len() <= 2048)
                .then(|| spotify::playlist_link_id(url))
                .flatten()
                .ok_or_else(|| {
                    json_error(
                        "Введите ссылку https://open.spotify.com/playlist/…",
                        StatusCode::BAD_REQUEST,
                    )
                })?;
            let import_id = id.clone();
            let imported = with_libertify_playlists(&app, &session, move |store| {
                Ok(store.imported(&import_id)?)
            })
            .await?;
            if !imported {
                let playlist =
                    tokio::time::timeout(Duration::from_secs(24), spotify::lookup_playlist(&id))
                        .await
                        .map_err(|_| playlist_spotify_error(spotify::ApiError::Unavailable, true))?
                        .map_err(|error| playlist_spotify_error(error, true))?;
                with_libertify_playlists(&app, &session, move |store| store.import(&id, playlist))
                    .await?;
            }
        }
        "add" => {
            let id = field("id")
                .parse::<i64>()
                .ok()
                .filter(|id| *id > 0)
                .ok_or_else(|| json_error("Некорректный ID плейлиста.", StatusCode::BAD_REQUEST))?;
            let track_id = field("trackId");
            if track_id.is_empty() || track_id.len() > 400 {
                return Err(json_error(
                    "Некорректный ID трека.",
                    StatusCode::BAD_REQUEST,
                ));
            }
            let track_id = if spotify::valid_track_id(track_id) {
                format!("sp-{track_id}")
            } else {
                track_id.to_owned()
            };
            let saved_id = track_id.clone();
            let saved = with_libertify_playlists(&app, &session, move |store| {
                store.check_access(id)?;
                store.saved_track(&saved_id)
            })
            .await?;
            let catalog = load_libertify_catalog(&app, session.clone()).await?;
            let track = match catalog.playlist_track(&track_id).or(saved) {
                Some(track) => track,
                None => {
                    let spotify_id = track_id
                        .strip_prefix("sp-")
                        .filter(|id| spotify::valid_track_id(id))
                        .ok_or_else(|| {
                            json_error("Трек не найден в каталоге.", StatusCode::NOT_FOUND)
                        })?;
                    spotify::lookup_track(spotify_id)
                        .await
                        .map_err(|error| playlist_spotify_error(error, false))?
                        .into()
                }
            };
            with_libertify_playlists(&app, &session, move |store| store.add(id, &track)).await?;
        }
        _ => {
            return Err(json_error(
                "Неизвестное действие с плейлистом.",
                StatusCode::BAD_REQUEST,
            ))
        }
    }
    let payload = with_libertify_playlists(&app, &session, |store| store.list()).await?;
    Ok(private_json(payload))
}

async fn libertify_spotify_preview(State(app): State<App>, Path(id): Path<String>, headers: HeaderMap) -> Reply {
    app.authorized(&headers, None, false).await?;
    if !crate::spotify::valid_track_id(&id) {
        return Err(json_error("Некорректная ссылка на трек Spotify.", StatusCode::BAD_REQUEST));
    }
    let preview = crate::spotify::track_preview(&id).await
        .map_err(|_| json_error("Карточка Spotify сейчас недоступна.", StatusCode::BAD_GATEWAY))?;
    let has_cover = preview.has_cover();
    Ok(private_json(json!({ "title": preview.title, "artist": preview.artist, "hasCover": has_cover })))
}

async fn libertify_spotify_search(State(app): State<App>, headers: HeaderMap, Query(query): Query<HashMap<String, String>>) -> Reply {
    app.authorized(&headers, None, false).await?;
    let term = query.get("q").map_or("", |q| q.trim());
    if !(2..=120).contains(&term.chars().take(121).count()) {
        return Err(json_error("Введите от 2 до 120 символов для поиска.", StatusCode::BAD_REQUEST));
    }
    let tracks = crate::spotify::search_tracks(term).await
        .map_err(|_| json_error("Поиск Spotify сейчас недоступен.", StatusCode::BAD_GATEWAY))?;
    Ok(private_json(json!({ "tracks": tracks })))
}

async fn libertify_spotify_cover(Path(id): Path<String>) -> Reply {
    if !crate::spotify::valid_track_id(&id) {
        return Err(StatusCode::NOT_FOUND.into_response());
    }
    let (mime, bytes) = crate::spotify::track_preview_image(&id).await
        .map_err(|_| StatusCode::BAD_GATEWAY.into_response())?
        .ok_or_else(|| StatusCode::NOT_FOUND.into_response())?;
    Ok(([
        (header::CONTENT_TYPE, mime),
        (header::CACHE_CONTROL, "public, max-age=3600"),
        (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
    ], bytes).into_response())
}

async fn libertify_track_audio(State(app): State<App>, Path(id): Path<String>, headers: HeaderMap) -> Reply {
    let (_, session) = app.authorized(&headers, None, false).await?;
    let catalog = load_libertify_catalog(&app, session.clone()).await?;
    let spotify_id = id.strip_prefix("sp-").filter(|id| crate::spotify::valid_track_id(id));
    let source = catalog.source(&id).or_else(|| catalog.source_for_spotify(spotify_id?)).cloned();
    drop(catalog);
    let source = match source {
        Some(source) => Some(source),
        None => {
            let track_id = id.clone();
            with_libertify_playlists(&app, &session, move |store| store.saved_track(&track_id))
                .await.ok().flatten().and_then(|track| track.source)
        }
    };
    #[cfg(feature = "voice")]
    let source = match (source, spotify_id) {
        (None, Some(spotify_id)) => libertify::resolve_spotify(&app.data, spotify_id).await
            .map_err(|_| json_error("Поиск источника аудио временно недоступен.", StatusCode::BAD_GATEWAY))?
            .ok_or_else(|| json_error("Не удалось найти совпадающую версию трека для воспроизведения.", StatusCode::NOT_FOUND))?,
        (source, _) => source.ok_or_else(|| json_error("Трек не найден.", StatusCode::NOT_FOUND))?,
    };
    #[cfg(not(feature = "voice"))]
    let source = source.ok_or_else(|| json_error("Трек не найден.", StatusCode::NOT_FOUND))?;
    let audio = app.libertify_audio.get(&app.data.ytdlp, &source).await.map_err(|error| match error {
        libertify::AudioError::Busy => json_error("Загрузка аудио занята.", StatusCode::SERVICE_UNAVAILABLE),
        libertify::AudioError::Unavailable => json_error("Источник аудио недоступен.", StatusCode::BAD_GATEWAY),
    })?;
    Ok(libertify::audio_response(
        audio.bytes, audio.content_type, "private, no-store", byte_range(&headers),
    ))
}

pub fn router(app: App) -> axum::Router {
    axum::Router::new()
        .route("/", get(index))
        .route("/static/{name}", get(static_file))
        .route("/static/libertify/{name}", get(libertify_asset))
        .route("/static/pets/{name}", get(pet_art))
        .route("/api/config", get(config))
        .route("/api/token", post(token))
        .route("/api/library", post(library))
        .route("/api/rewards", post(rewards))
        .route("/api/profile", post(player_profile))
        .route("/api/recap46", get(recap46))
        .route("/api/edition46",post(edition46).layer(DefaultBodyLimit::max(4096)))
        .route("/api/feedback", post(feedback).layer(DefaultBodyLimit::max(8192)))
        .route("/api/ai", get(ai_overview))
        .route("/api/ai/chats/{chat}", get(ai_chat))
        .route("/api/ai/memory", post(ai_memory))
        .route("/api/ai/send", post(ai_send).layer(DefaultBodyLimit::max(6 * 1024 * 1024)))
        .route("/api/ai/image/{turn}", get(ai_image))
        .route("/api/libertify/catalog", get(libertify_catalog))
        .route("/api/libertify/playlists", get(libertify_playlists).post(libertify_playlist_action).layer(DefaultBodyLimit::max(4096)))
        .route("/api/libertify/spotify/{id}", get(libertify_spotify_preview))
        .route("/api/libertify/spotify/search", get(libertify_spotify_search))
        .route("/api/libertify/spotify-cover/{id}", get(libertify_spotify_cover))
        .route("/api/libertify/audio/{id}", get(libertify_track_audio))
        .route("/api/weather/search", get(weather_search))
        .route("/api/weather/forecast", get(weather_forecast))
        .route("/api/weather/scene/{id}", get(weather_scene))
        .route("/api/state", get(state))
        .route("/api/guess", post(guess))
        .route("/api/new", post(new_game))
        .route("/api/players", get(players))
        .route("/api/cases", get(cases_catalogue))
        .route("/api/cases/open", post(cases_open).layer(DefaultBodyLimit::max(1024)))
        .route("/api/cases/inventory", get(cases_inventory))
        .route("/api/cases/leaderboard", get(cases_leaderboard))
        .route("/api/cases/trades", get(cases_trades).post(cases_trade_action).layer(DefaultBodyLimit::max(1024)))
        .route("/api/words/rating", get(word_rating))
        .route("/api/cases/leaderboard/avatar/{file}", get(cases_leaderboard_avatar))
        .route("/api/cases/inventory/collect", post(cases_inventory_collect))
        .route("/api/cases/inventory/move", post(cases_inventory_move).layer(DefaultBodyLimit::max(1024)))
        .route("/api/cases/inventory/transform", post(cases_pet_upgrade).layer(DefaultBodyLimit::max(4096)))
        .route("/api/cases/inventory/contract/quote", post(cases_contract_quote).layer(DefaultBodyLimit::max(4096)))
        .route("/api/cases/inventory/contract/sign", post(cases_contract_sign).layer(DefaultBodyLimit::max(4096)))
        .route("/api/cases/inventory/upgrade", post(cases_inventory_upgrade).layer(DefaultBodyLimit::max(1024)))
        .route("/api/cases/inventory/sell", post(cases_inventory_sell))
        .route("/api/cases/avatar.png", get(cases_avatar))
        .route("/api/cases/history", get(cases_history))
        .route("/api/cases/history/{file}", get(cases_history_avatar))
        .route("/api/rocket/state", get(rocket_state))
        .route("/api/rocket/start", post(rocket_start))
        .route("/api/rocket/cashout", post(rocket_cashout))
        .route("/api/rocket/avatar/{file}", get(rocket_avatar))
        .route("/api/games/{game}/{action}", post(casino_action).layer(DefaultBodyLimit::max(2048)))
        .route("/api/avatar/{guild}/{file}", get(avatar))
        .route("/api/durak/avatar/{room}/{file}", get(durak_avatar))
        .route("/api/game-avatar/{file}", get(game_avatar))
        .with_state(app)
}

/// Запускает веб-сервер мини-приложения в фоне.
pub fn start(ctx: serenity::Context, data: Shared, client_secret: String, listener: tokio::net::TcpListener) {
    start_game_cleanup(data.clone());
    crate::exchange::start(data.clone());
    crate::forecasts::start(data.clone());
    let app = Arc::new(Miniapp {
        data: data.clone(), ctx, client_secret, sessions: Default::default(), libertify_audio: Default::default(),
    });
    tokio::spawn(async move {
        if let Ok(address) = listener.local_addr() {
            println!("Мини-приложение работает на http://{address} — пробрось его туннелем (см. README)");
        }
        if let Err(error) = axum::serve(listener, router(app)).await {
            println!("Мини-приложение остановилось: {error}");
        }
        data.miniapp_ready.store(false, std::sync::atomic::Ordering::Relaxed);
    });
}
