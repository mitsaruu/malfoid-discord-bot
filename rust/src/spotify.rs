//! Ссылки Spotify: бот узнаёт названия песен, а сами песни ищет на YouTube.
//! Треки и альбомы — через Spotify API (если заданы SPOTIFY_CLIENT_ID и SPOTIFY_CLIENT_SECRET),
//! Команды бота используют страницу плеера для плейлистов. Libertify импортирует через Web API.

use reqwest::StatusCode;
use serde_json::Value;
use std::sync::LazyLock;
use std::time::{Duration, Instant};
use tokio::sync::Semaphore;

pub const MAX_ALBUM_TRACKS: usize = 20; // сколько треков максимум брать из одного альбома
pub const MAX_PLAYLIST_TRACKS: usize = 100; // и из одного плейлиста
pub(crate) const MAX_IMPORT_ITEMS: usize = 500;
const PLAYLIST_PAGE_SIZE: usize = 100;

static PREVIEW_CLIENT: LazyLock<Result<reqwest::Client, reqwest::Error>> = LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(4))
        .redirect(reqwest::redirect::Policy::none())
        .build()
});
static PREVIEW_REQUESTS: Semaphore = Semaphore::const_new(12);
static SEARCH_TOKEN: tokio::sync::Mutex<Option<(String, Instant)>> = tokio::sync::Mutex::const_new(None);
static SEARCH_REQUESTS: Semaphore = Semaphore::const_new(4);

#[derive(Debug)]
pub(crate) enum ApiError {
    Credentials,
    Forbidden,
    NotFound,
    RateLimited(Option<u64>),
    Busy,
    Unavailable,
    PlaylistTooLarge,
    NoMusicTracks,
}

impl std::fmt::Display for ApiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Spotify Web API: {self:?}")
    }
}

impl std::error::Error for ApiError {}

fn rate_limited(response: &reqwest::Response) -> ApiError {
    ApiError::RateLimited(
        response
            .headers()
            .get(reqwest::header::RETRY_AFTER)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.parse().ok()),
    )
}

async fn api_json(response: reqwest::Response, limit: usize) -> Result<Value, ApiError> {
    let bytes = preview_body(response, limit)
        .await
        .map_err(|_| ApiError::Unavailable)?;
    serde_json::from_slice(&bytes).map_err(|_| ApiError::Unavailable)
}

async fn search_token(client: &reqwest::Client) -> Result<String, ApiError> {
    let mut cached = SEARCH_TOKEN.lock().await;
    if let Some((token, _)) = cached.as_ref().filter(|(_, until)| Instant::now() < *until) {
        return Ok(token.clone());
    }
    let credential = |key| {
        std::env::var(key)
            .ok()
            .filter(|value| !value.trim().is_empty())
            .ok_or(ApiError::Credentials)
    };
    let (id, secret) = (
        credential("SPOTIFY_CLIENT_ID")?,
        credential("SPOTIFY_CLIENT_SECRET")?,
    );
    let response = client
        .post("https://accounts.spotify.com/api/token")
        .basic_auth(id, Some(secret))
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body("grant_type=client_credentials")
        .send()
        .await
        .map_err(|_| ApiError::Unavailable)?;
    match response.status() {
        StatusCode::TOO_MANY_REQUESTS => return Err(rate_limited(&response)),
        StatusCode::BAD_REQUEST | StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => {
            return Err(ApiError::Credentials);
        }
        _ => {}
    }
    let data = api_json(response, 8192).await?;
    let token = data["access_token"]
        .as_str()
        .filter(|token| !token.is_empty())
        .ok_or(ApiError::Unavailable)?
        .to_owned();
    let valid_for = data["expires_in"]
        .as_u64()
        .unwrap_or(0)
        .min(3600)
        .saturating_sub(30);
    *cached = Some((
        token.clone(),
        Instant::now() + Duration::from_secs(valid_for),
    ));
    Ok(token)
}

async fn api_get(
    client: &reqwest::Client,
    path: &str,
    query: &[(&str, &str)],
    limit: usize,
) -> Result<Value, ApiError> {
    for retry in [false, true] {
        let token = search_token(client).await?;
        let response = client
            .get(format!("https://api.spotify.com/v1/{path}"))
            .query(query)
            .bearer_auth(&token)
            .send()
            .await
            .map_err(|_| ApiError::Unavailable)?;
        match response.status() {
            StatusCode::UNAUTHORIZED => {
                let mut cached = SEARCH_TOKEN.lock().await;
                if cached
                    .as_ref()
                    .is_some_and(|(current, _)| *current == token)
                {
                    *cached = None;
                }
                if retry {
                    return Err(ApiError::Credentials);
                }
            }
            StatusCode::FORBIDDEN => return Err(ApiError::Forbidden),
            StatusCode::NOT_FOUND => return Err(ApiError::NotFound),
            StatusCode::TOO_MANY_REQUESTS => return Err(rate_limited(&response)),
            _ => return api_json(response, limit).await,
        }
    }
    Err(ApiError::Credentials)
}

pub(crate) async fn search_tracks(query: &str) -> Result<Vec<Value>, crate::Error> {
    let _permit = SEARCH_REQUESTS.try_acquire().map_err(|_| "Spotify search is busy")?;
    let client = PREVIEW_CLIENT.as_ref().map_err(|error| error.to_string())?;
    let token = search_token(client).await?;
    let market = std::env::var("SPOTIFY_MARKET").unwrap_or_else(|_| "DE".into());
    let response = client.get("https://api.spotify.com/v1/search")
        .query(&[("q", query), ("type", "track"), ("market", &market), ("limit", "8")])
        .bearer_auth(token).send().await?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        *SEARCH_TOKEN.lock().await = None;
    }
    let data: Value = serde_json::from_slice(&preview_body(response, 256 * 1024).await?)?;
    let items = data["tracks"]["items"].as_array().ok_or("Spotify did not return track results")?;
    Ok(items.iter().filter_map(|item| {
        let id = item["id"].as_str().filter(|id| valid_track_id(id))?;
        let title = item["name"].as_str()?;
        let artists = item["artists"].as_array()?.iter()
            .filter_map(|artist| artist["name"].as_str()).collect::<Vec<_>>().join(", ");
        Some(serde_json::json!({
            "id": id, "title": title, "artist": artists,
            "hasCover": item["album"]["images"].as_array().is_some_and(|images| !images.is_empty()),
        }))
    }).collect())
}

#[cfg(feature = "voice")]
pub(crate) async fn playback_query(id: &str) -> Result<(String, Option<f64>), crate::Error> {
    let data = track_data(id).await?;
    let title = data["name"]
        .as_str()
        .ok_or("Spotify did not return a track title")?;
    let artist = data["artists"][0]["name"]
        .as_str()
        .ok_or("Spotify did not return a track artist")?;
    Ok((
        format!("{artist} - {title}"),
        data["duration_ms"].as_f64().map(|ms| ms / 1000.0),
    ))
}

pub(crate) fn valid_track_id(id: &str) -> bool {
    id.len() == 22 && id.bytes().all(|byte| byte.is_ascii_alphanumeric())
}

pub(crate) fn exact_track_id(link: &str) -> Option<String> {
    exact_link_id(link, Kind::Track)
}

pub(crate) fn playlist_link_id(link: &str) -> Option<String> {
    exact_link_id(link, Kind::Playlist)
}

fn exact_link_id(link: &str, expected: Kind) -> Option<String> {
    let url = reqwest::Url::parse(link.trim()).ok()?;
    if url.scheme() != "https"
        || url.host_str() != Some("open.spotify.com")
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
    {
        return None;
    }
    let mut segments = url
        .path()
        .trim_end_matches('/')
        .strip_prefix('/')?
        .split('/');
    let mut kind = segments.next()?;
    if kind.starts_with("intl-") {
        kind = segments.next()?;
    }
    let id = segments.next()?;
    (kind == expected.path() && valid_track_id(id) && segments.next().is_none())
        .then(|| id.to_owned())
}

async fn track_data(id: &str) -> Result<Value, ApiError> {
    if !valid_track_id(id) {
        return Err(ApiError::NotFound);
    }
    let _permit = SEARCH_REQUESTS.try_acquire().map_err(|_| ApiError::Busy)?;
    let client = PREVIEW_CLIENT.as_ref().map_err(|_| ApiError::Unavailable)?;
    let market = std::env::var("SPOTIFY_MARKET").unwrap_or_else(|_| "DE".into());
    api_get(
        client,
        &format!("tracks/{id}"),
        &[("market", &market)],
        64 * 1024,
    )
    .await
}

pub(crate) struct TrackMetadata {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub album: Option<String>,
    pub duration: Option<f64>,
    pub cover: Option<String>,
}

fn metadata_text(value: &Value, limit: usize) -> Option<String> {
    let text = value.as_str()?.trim();
    (!text.is_empty()).then(|| text.chars().take(limit).collect())
}

fn artwork(images: &Value) -> Option<String> {
    images
        .as_array()?
        .iter()
        .filter_map(|image| {
            let url = reqwest::Url::parse(image["url"].as_str()?).ok()?;
            (url.scheme() == "https"
                && url.username().is_empty()
                && url.password().is_none()
                && url.port().is_none()
                && url.as_str().len() <= 2048
                && matches!(
                    url.host_str(),
                    Some(
                        "i.scdn.co"
                            | "mosaic.scdn.co"
                            | "pl.scdn.co"
                            | "image-cdn-ak.spotifycdn.com"
                            | "image-cdn-fa.spotifycdn.com"
                    )
                ))
            .then(|| url.to_string())
        })
        .next()
}

fn track_metadata(data: &Value) -> Option<TrackMetadata> {
    if data["type"].as_str()? != "track"
        || data["is_local"].as_bool() == Some(true)
        || data["is_playable"].as_bool() == Some(false)
    {
        return None;
    }
    let artists = data["artists"]
        .as_array()?
        .iter()
        .filter_map(|artist| metadata_text(&artist["name"], 200))
        .collect::<Vec<_>>()
        .join(", ");
    Some(TrackMetadata {
        id: data["id"].as_str().filter(|id| valid_track_id(id))?.into(),
        title: metadata_text(&data["name"], 300)?,
        artist: artists.chars().take(400).collect(),
        album: metadata_text(&data["album"]["name"], 300),
        duration: data["duration_ms"].as_u64().map(|ms| ms as f64 / 1000.0),
        cover: artwork(&data["album"]["images"]),
    })
}

pub(crate) async fn lookup_track(id: &str) -> Result<TrackMetadata, ApiError> {
    let mut track = track_metadata(&track_data(id).await?).ok_or(ApiError::NotFound)?;
    // A market-specific relink may return another release of the requested track.
    track.id = id.to_owned();
    Ok(track)
}

pub(crate) struct PlaylistMetadata {
    pub title: String,
    pub description: Option<String>,
    pub cover: Option<String>,
    pub tracks: Vec<TrackMetadata>,
}

fn playlist_item_tracks(items: &[Value]) -> impl Iterator<Item = TrackMetadata> + '_ {
    items.iter().filter_map(|entry| {
        if entry["is_local"].as_bool() == Some(true) {
            return None;
        }
        track_metadata(entry.get("item").unwrap_or(&entry["track"]))
    })
}

pub(crate) async fn lookup_playlist(id: &str) -> Result<PlaylistMetadata, ApiError> {
    if !valid_track_id(id) {
        return Err(ApiError::NotFound);
    }
    let _permit = SEARCH_REQUESTS.try_acquire().map_err(|_| ApiError::Busy)?;
    let client = PREVIEW_CLIENT.as_ref().map_err(|_| ApiError::Unavailable)?;
    let market = std::env::var("SPOTIFY_MARKET").unwrap_or_else(|_| "DE".into());
    let path = format!("playlists/{id}");
    let body = api_get(
        client,
        &path,
        &[("fields", "name,description,images")],
        32 * 1024,
    )
    .await?;
    let title = metadata_text(&body["name"], 200).ok_or(ApiError::Unavailable)?;
    let items_path = format!("{path}/items");
    let limit = PLAYLIST_PAGE_SIZE.to_string();
    let mut offset = 0;
    let mut tracks = Vec::new();
    loop {
        let page = api_get(
            client,
            &items_path,
            &[
                ("market", &market),
                ("limit", &limit),
                ("offset", &offset.to_string()),
            ],
            2 * 1024 * 1024,
        )
        .await?;
        let items = page["items"].as_array().ok_or(ApiError::Unavailable)?;
        let total = page["total"].as_u64().ok_or(ApiError::Unavailable)?;
        offset += items.len();
        if total > MAX_IMPORT_ITEMS as u64 || offset > MAX_IMPORT_ITEMS {
            return Err(ApiError::PlaylistTooLarge);
        }
        tracks.extend(playlist_item_tracks(items));
        match page.get("next") {
            Some(Value::Null) if offset as u64 == total => break,
            // Generate offsets locally. The API's next URL is never fetched directly.
            Some(Value::String(_)) if !items.is_empty() && offset < MAX_IMPORT_ITEMS => {}
            _ => return Err(ApiError::Unavailable),
        }
    }
    if tracks.is_empty() && offset != 0 {
        return Err(ApiError::NoMusicTracks);
    }
    Ok(PlaylistMetadata {
        title,
        description: metadata_text(&body["description"], 1000),
        cover: artwork(&body["images"]),
        tracks,
    })
}

pub(crate) struct TrackPreview {
    pub title: String,
    pub artist: Option<String>,
    cover: Option<reqwest::Url>,
}

impl TrackPreview {
    pub(crate) fn has_cover(&self) -> bool {
        self.cover.is_some()
    }
}

fn preview_info(info: &Value) -> Option<TrackPreview> {
    let title = info["title"].as_str()?.trim();
    if title.is_empty() {
        return None;
    }
    let cover = info["thumbnail_url"].as_str()
        .and_then(|raw| reqwest::Url::parse(raw).ok())
        .filter(|url| {
            url.scheme() == "https"
                && matches!(url.host_str(), Some("i.scdn.co" | "image-cdn-ak.spotifycdn.com" | "image-cdn-fa.spotifycdn.com"))
                && url.username().is_empty()
                && url.password().is_none()
                && url.port().is_none()
                && url.path().strip_prefix("/image/").is_some_and(|digest| {
                    digest.len() == 40 && digest.bytes().all(|byte| byte.is_ascii_hexdigit())
                })
        });
    Some(TrackPreview { title: title.into(), artist: None, cover })
}

async fn preview_body(mut response: reqwest::Response, limit: usize) -> Result<Vec<u8>, crate::Error> {
    if !response.status().is_success() || response.content_length().is_some_and(|n| n > limit as u64) {
        return Err("Invalid Spotify preview response".into());
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        if chunk.len() > limit - bytes.len() {
            return Err("Spotify preview response is too large".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

async fn request_preview(client: &reqwest::Client, id: &str) -> Result<TrackPreview, crate::Error> {
    if !valid_track_id(id) {
        return Err("Invalid Spotify track ID".into());
    }
    let url = format!("https://open.spotify.com/track/{id}");
    let response = client.get("https://open.spotify.com/oembed").query(&[("url", url)]).send().await?;
    let info = serde_json::from_slice(&preview_body(response, 32 * 1024).await?)?;
    preview_info(&info).ok_or_else(|| "Invalid Spotify preview metadata".into())
}

pub(crate) async fn track_preview(id: &str) -> Result<TrackPreview, crate::Error> {
    if !valid_track_id(id) {
        return Err("Invalid Spotify track ID".into());
    }
    let client = PREVIEW_CLIENT.as_ref().map_err(|error| error.to_string())?;
    let _permit = tokio::time::timeout(Duration::from_secs(2), PREVIEW_REQUESTS.acquire()).await??;
    let (preview, track) = tokio::join!(
        request_preview(client, id),
        tokio::time::timeout(Duration::from_secs(3), embed_lookup(client, Kind::Track, id))
    );
    let mut preview = preview?;
    if let Ok(Ok((queries, title))) = track {
        preview.artist = queries.first()
            .and_then(|query| query.strip_suffix(&title))
            .and_then(|artist| artist.strip_suffix(" - "))
            .filter(|artist| !artist.is_empty())
            .map(str::to_owned);
    }
    Ok(preview)
}

pub(crate) async fn track_preview_image(id: &str) -> Result<Option<(&'static str, Vec<u8>)>, crate::Error> {
    let client = PREVIEW_CLIENT.as_ref().map_err(|error| error.to_string())?;
    let _permit = tokio::time::timeout(Duration::from_secs(2), PREVIEW_REQUESTS.acquire()).await??;
    let Some(cover) = request_preview(client, id).await?.cover else {
        return Ok(None);
    };
    let response = client.get(cover).send().await?;
    let content_type = match response.headers().get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok()).and_then(|value| value.split(';').next())
    {
        Some("image/jpeg") => "image/jpeg",
        Some("image/png") => "image/png",
        Some("image/webp") => "image/webp",
        _ => return Err("Spotify did not return a supported cover image".into()),
    };
    Ok(Some((content_type, preview_body(response, 1024 * 1024).await?)))
}

/// Что за ссылка Spotify.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Kind {
    Track,
    Album,
    Playlist,
}

impl Kind {
    fn path(self) -> &'static str {
        match self {
            Kind::Track => "track",
            Kind::Album => "album",
            Kind::Playlist => "playlist",
        }
    }
}

/// «https://open.spotify.com/intl-ru/track/4cOd…?si=…» → (Track, "4cOd…"). Не ссылка Spotify — None.
pub fn parse_link(text: &str) -> Option<(Kind, String)> {
    let rest = &text[text.find("open.spotify.com/")? + "open.spotify.com/".len()..];
    let rest = match rest.strip_prefix("intl-") {
        Some(after) => after.split_once('/')?.1, // «intl-ru/» — язык страницы, пропускаем
        None => rest,
    };
    let (kind, rest) = rest.split_once('/')?;
    let kind = match kind {
        "track" => Kind::Track,
        "album" => Kind::Album,
        "playlist" => Kind::Playlist,
        _ => return None,
    };
    let id: String = rest.chars().take_while(char::is_ascii_alphanumeric).collect();
    (!id.is_empty()).then_some((kind, id))
}

/// Ответ: строки «Исполнитель - Название» для поиска на YouTube и название трека/альбома/плейлиста.
pub type Found = (Vec<String>, String);

/// Дополнительные данные для сопоставления и ссылки на оригинал. Не требуют Spotify Premium.
pub async fn metadata(web:&reqwest::Client,kind:Kind,id:&str)->std::collections::HashMap<String,Value>{
    let result=async {
        let html=web.get(format!("https://open.spotify.com/embed/{}/{id}",kind.path())).header("User-Agent","Mozilla/5.0").timeout(std::time::Duration::from_secs(15)).send().await?.error_for_status()?.text().await?;
        let marker=r#"<script id="__NEXT_DATA__" type="application/json">"#;
        let start=html.find(marker).ok_or("нет данных Spotify")?+marker.len();
        let end=start+html[start..].find("</script>").ok_or("нет данных Spotify")?;
        let json:Value=serde_json::from_str(&html[start..end])?;
        let entity=&json["props"]["pageProps"]["state"]["data"]["entity"];
        let tracks=if kind==Kind::Track{vec![entity.clone()]}else{entity["trackList"].as_array().cloned().unwrap_or_default()};
        let mut out=std::collections::HashMap::new();
        for track in tracks{
            let title=track["title"].as_str().or(track["name"].as_str()).unwrap_or("");
            let artist=track["subtitle"].as_str().map(str::to_owned).unwrap_or_else(||track["artists"].as_array().map(|a|a.iter().filter_map(|v|v["name"].as_str()).collect::<Vec<_>>().join(", ")).unwrap_or_default());
            let query=format!("{artist} - {title}").replace('\u{a0}'," ").trim_matches([' ','-']).to_string();
            let milliseconds=track["duration"].as_f64().or(track["duration_ms"].as_f64()).or(track["durationMs"].as_f64());
            let uri=track["uri"].as_str().unwrap_or("");
            let original=uri.strip_prefix("spotify:track:").map(|id|format!("https://open.spotify.com/track/{id}")).unwrap_or_else(||format!("https://open.spotify.com/{}/{id}",kind.path()));
            out.insert(query,serde_json::json!({"expected_duration":milliseconds.map(|n|n/1000.),"original":original}));
        }
        Ok::<_,crate::Error>(out)
    }.await;
    result.unwrap_or_default()
}

/// Через Spotify API (только треки и альбомы).
pub async fn api_lookup(web: &reqwest::Client, client_id: &str, secret: &str, kind: Kind, id: &str) -> Result<Found, crate::Error> {
    let token: Value = web
        .post("https://accounts.spotify.com/api/token")
        .basic_auth(client_id, Some(secret))
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body("grant_type=client_credentials")
        .send()
        .await?
        .error_for_status()?
        .json_value()
        .await?;
    let token = token["access_token"].as_str().ok_or("Spotify не дал токен")?;
    let info: Value = web
        .get(format!("https://api.spotify.com/v1/{}s/{id}", kind.path()))
        .bearer_auth(token)
        .send()
        .await?
        .error_for_status()?
        .json_value()
        .await?;
    api_tracks(kind, &info).ok_or_else(|| "непонятный ответ Spotify API".into())
}

/// Разбирает ответ Spotify API.
pub fn api_tracks(kind: Kind, info: &Value) -> Option<Found> {
    let name = info["name"].as_str()?.to_string();
    let line = |track: &Value| Some(format!("{} - {}", track["artists"][0]["name"].as_str()?, track["name"].as_str()?));
    match kind {
        Kind::Track => Some((vec![line(info)?], name)),
        _ => {
            let tracks = info["tracks"]["items"].as_array()?;
            Some((tracks.iter().take(MAX_ALBUM_TRACKS).filter_map(line).collect(), name))
        }
    }
}

/// Через страницу плеера Spotify — без ключей. Так работают и плейлисты.
pub async fn embed_lookup(web: &reqwest::Client, kind: Kind, id: &str) -> Result<Found, crate::Error> {
    let html = web
        .get(format!("https://open.spotify.com/embed/{}/{id}", kind.path()))
        .header("User-Agent", "Mozilla/5.0") // без этого Spotify может отдать пустую страницу
        .timeout(std::time::Duration::from_secs(15))
        .send()
        .await?
        .error_for_status()?
        .text()
        .await?;
    embed_tracks(kind, &html)
}

/// Достаёт треки из страницы плеера: данные лежат в <script id="__NEXT_DATA__"> в виде JSON.
pub fn embed_tracks(kind: Kind, html: &str) -> Result<Found, crate::Error> {
    let marker = r#"<script id="__NEXT_DATA__" type="application/json">"#;
    let start = html.find(marker).ok_or("на странице Spotify нет данных плеера")? + marker.len();
    let end = start + html[start..].find("</script>").ok_or("на странице Spotify нет данных плеера")?;
    let data: Value = serde_json::from_str(&html[start..end])?;
    let entity = &data["props"]["pageProps"]["state"]["data"]["entity"];
    let name = entity["name"].as_str().or(entity["title"].as_str()).unwrap_or("Spotify").to_string();
    let tidy = |text: String| text.replace('\u{a0}', " ").trim_matches([' ', '-']).to_string(); // Spotify разделяет исполнителей неразрывным пробелом
    if kind == Kind::Track {
        let artist = match entity["subtitle"].as_str() {
            Some(artist) => artist.to_string(),
            None => entity["artists"].as_array().map_or(vec![], |artists| artists.iter().filter_map(|a| a["name"].as_str()).collect()).join(", "),
        };
        return Ok((vec![tidy(format!("{artist} - {name}"))], name));
    }
    let limit = if kind == Kind::Playlist { MAX_PLAYLIST_TRACKS } else { MAX_ALBUM_TRACKS };
    let queries: Vec<String> = entity["trackList"]
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or_default()
        .iter()
        .filter(|track| track["isPlayable"].as_bool() != Some(false))
        .take(limit)
        .filter_map(|track| {
            let title = track["title"].as_str().filter(|title| !title.is_empty())?;
            Some(tidy(format!("{} - {title}", track["subtitle"].as_str().unwrap_or(""))))
        })
        .collect();
    if queries.is_empty() {
        return Err("в плейлисте/альбоме нет доступных треков".into());
    }
    Ok((queries, name))
}

/// Небольшое удобство: ответ сервера → JSON.
trait JsonValue {
    async fn json_value(self) -> Result<Value, crate::Error>;
}

impl JsonValue for reqwest::Response {
    async fn json_value(self) -> Result<Value, crate::Error> {
        Ok(serde_json::from_str(&self.text().await?)?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn playlist_import_links_are_exact_spotify_playlist_urls() {
        let id = "37i9dQZF1DXcBWIGoYBM5M";
        assert_eq!(
            playlist_link_id(&format!(
                " https://open.spotify.com/intl-ru/playlist/{id}/?si=abc "
            )),
            Some(id.into()),
        );
        for link in [
            format!("https://open.spotify.com.evil.example/playlist/{id}"),
            format!("https://user@open.spotify.com/playlist/{id}"),
            format!("https://open.spotify.com:444/playlist/{id}"),
            format!("https://open.spotify.com/playlist/{id}/extra"),
            format!("http://open.spotify.com/playlist/{id}"),
            format!("https://open.spotify.com/track/{id}"),
        ] {
            assert_eq!(playlist_link_id(&link), None, "{link}");
        }
    }

    #[test]
    fn playlist_items_keep_music_in_order_and_skip_unsupported_entries() {
        let song = json!({
            "id": "4cOdK2wGLETKBW3PvgPWqT", "type": "track", "name": "Song",
            "artists": [{"name": "Artist"}], "duration_ms": 180000,
        });
        let items = [
            json!({"item": song}),
            json!({"track": song}),
            json!({"item": null}),
            json!({"is_local": true, "item": song}),
            json!({"item": {"type": "episode", "id": song["id"], "name": "Episode"}}),
        ];
        let tracks = playlist_item_tracks(&items).collect::<Vec<_>>();
        assert_eq!(tracks.len(), 2);
        assert_eq!(tracks[0].id, "4cOdK2wGLETKBW3PvgPWqT");
        assert_eq!(tracks[1].title, "Song");
        assert_eq!(tracks[1].duration, Some(180.0));
    }

    #[test]
    fn oembed_uses_only_spotify_artwork() {
        let cover = "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02baf89eb11ec7c657805d2da0";
        let info = json!({"title": "Never Gonna Give You Up", "thumbnail_url": cover, "html": "<iframe></iframe>"});
        let preview = preview_info(&info).unwrap();
        assert_eq!(preview.title, "Never Gonna Give You Up");
        assert_eq!(preview.cover.unwrap().as_str(), cover);
        let info = json!({"title": "Title", "thumbnail_url": "https://example.com/image/ab67616d00001e02baf89eb11ec7c657805d2da0"});
        assert!(!preview_info(&info).unwrap().has_cover());
    }

    #[tokio::test]
    #[ignore = "requires a live request to Spotify"]
    async fn real_libertify_spotify_preview() {
        let id = "4cOdK2wGLETKBW3PvgPWqT";
        let preview = track_preview(id).await.unwrap();
        assert!(preview.title.contains("Never Gonna Give You Up"));
        let (mime, bytes) = track_preview_image(id).await.unwrap().unwrap();
        assert_eq!(mime, "image/jpeg");
        assert!(bytes.starts_with(&[0xff, 0xd8, 0xff]));
    }

    /// Настоящая страница плеера Spotify (нужен интернет): cargo test -- --ignored
    #[tokio::test]
    #[ignore]
    async fn real_embed_page() {
        let (queries, name) = embed_lookup(&reqwest::Client::new(), Kind::Track, "4cOdK2wGLETKBW3PvgPWqT").await.unwrap();
        println!("{name}: {queries:?}");
        assert!(queries[0].to_lowercase().contains("never gonna"), "{queries:?}");
    }

    #[test]
    fn links() {
        assert_eq!(parse_link("https://open.spotify.com/intl-ru/track/4cOdK2wGLETKBW3PvgPWqT?si=abc"),
                   Some((Kind::Track, "4cOdK2wGLETKBW3PvgPWqT".into())));
        assert_eq!(parse_link("open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"), Some((Kind::Playlist, "37i9dQZF1DXcBWIGoYBM5M".into())));
        assert_eq!(parse_link("https://open.spotify.com/album/1A2b"), Some((Kind::Album, "1A2b".into())));
        assert_eq!(parse_link("https://open.spotify.com/artist/1A2b"), None);
        assert_eq!(parse_link("dark days"), None);
    }

    #[test]
    fn api_answer() {
        let track = json!({"name": "Song", "artists": [{"name": "Band"}, {"name": "Other"}]});
        assert_eq!(api_tracks(Kind::Track, &track), Some((vec!["Band - Song".into()], "Song".into())));
        let items: Vec<Value> = (0..30).map(|i| json!({"name": format!("T{i}"), "artists": [{"name": "A"}]})).collect();
        let album = json!({"name": "Album", "tracks": {"items": items}});
        let (queries, name) = api_tracks(Kind::Album, &album).unwrap();
        assert_eq!((queries.len(), queries[0].as_str(), name.as_str()), (MAX_ALBUM_TRACKS, "A - T0", "Album"));
    }

    #[test]
    fn embed_page() {
        let entity = json!({"name": "Мой плейлист", "trackList": [
            {"title": "Песня", "subtitle": "Исполнитель\u{a0}Один, Два"},
            {"title": "Скрытая", "subtitle": "X", "isPlayable": false},
            {"title": "", "subtitle": "Без названия"},
            {"title": "Вторая"}
        ]});
        let page = format!(r#"<html><script id="__NEXT_DATA__" type="application/json">{}</script></html>"#,
                           json!({"props": {"pageProps": {"state": {"data": {"entity": entity}}}}}));
        let (queries, name) = embed_tracks(Kind::Playlist, &page).unwrap();
        assert_eq!(name, "Мой плейлист");
        assert_eq!(queries, ["Исполнитель Один, Два - Песня", "Вторая"]);
        let track = json!({"props": {"pageProps": {"state": {"data": {"entity": {"name": "Hit", "subtitle": "Star"}}}}}});
        let page = format!(r#"<script id="__NEXT_DATA__" type="application/json">{track}</script>"#);
        assert_eq!(embed_tracks(Kind::Track, &page).unwrap(), (vec!["Star - Hit".to_string()], "Hit".to_string()));
        assert!(embed_tracks(Kind::Album, "<html></html>").is_err());
    }
}
