//! Ссылки Spotify: бот узнаёт названия песен, а сами песни ищет на YouTube.
//! Треки и альбомы — через Spotify API (если заданы SPOTIFY_CLIENT_ID и SPOTIFY_CLIENT_SECRET),
//! плейлисты и всё остальное — через публичную страницу плеера Spotify (embed): API чужие плейлисты не отдаёт.

use serde_json::Value;
use std::sync::LazyLock;
use std::time::{Duration, Instant};
use tokio::sync::Semaphore;

pub const MAX_ALBUM_TRACKS: usize = 20; // сколько треков максимум брать из одного альбома
pub const MAX_PLAYLIST_TRACKS: usize = 100; // и из одного плейлиста

static PREVIEW_CLIENT: LazyLock<Result<reqwest::Client, reqwest::Error>> = LazyLock::new(|| {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(4))
        .redirect(reqwest::redirect::Policy::none())
        .build()
});
static PREVIEW_REQUESTS: Semaphore = Semaphore::const_new(12);
static SEARCH_TOKEN: tokio::sync::Mutex<Option<(String, Instant)>> = tokio::sync::Mutex::const_new(None);
static SEARCH_REQUESTS: Semaphore = Semaphore::const_new(4);

async fn search_token(client: &reqwest::Client) -> Result<String, crate::Error> {
    let mut cached = SEARCH_TOKEN.lock().await;
    if let Some((token, _)) = cached.as_ref().filter(|(_, until)| Instant::now() < *until) {
        return Ok(token.clone());
    }
    let (id, secret) = (std::env::var("SPOTIFY_CLIENT_ID")?, std::env::var("SPOTIFY_CLIENT_SECRET")?);
    let response = client.post("https://accounts.spotify.com/api/token")
        .basic_auth(id, Some(secret))
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body("grant_type=client_credentials").send().await?;
    let data: Value = serde_json::from_slice(&preview_body(response, 8192).await?)?;
    let token = data["access_token"].as_str().ok_or("Spotify did not return an access token")?.to_owned();
    let valid_for = data["expires_in"].as_u64().unwrap_or(0).min(3600).saturating_sub(30);
    *cached = Some((token.clone(), Instant::now() + Duration::from_secs(valid_for)));
    Ok(token)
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
    let _permit = SEARCH_REQUESTS.try_acquire().map_err(|_| "Spotify is busy")?;
    let client = PREVIEW_CLIENT.as_ref().map_err(|error| error.to_string())?;
    let token = search_token(client).await?;
    let market = std::env::var("SPOTIFY_MARKET").unwrap_or_else(|_| "DE".into());
    let response = client.get(format!("https://api.spotify.com/v1/tracks/{id}"))
        .query(&[("market", market)]).bearer_auth(token).send().await?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        *SEARCH_TOKEN.lock().await = None;
    }
    let data: Value = serde_json::from_slice(&preview_body(response, 64 * 1024).await?)?;
    let title = data["name"].as_str().ok_or("Spotify did not return a track title")?;
    let artist = data["artists"][0]["name"].as_str().ok_or("Spotify did not return a track artist")?;
    Ok((format!("{artist} - {title}"), data["duration_ms"].as_f64().map(|ms| ms / 1000.0)))
}

pub(crate) fn valid_track_id(id: &str) -> bool {
    id.len() == 22 && id.bytes().all(|byte| byte.is_ascii_alphanumeric())
}

pub(crate) fn exact_track_id(link: &str) -> Option<String> {
    let url = reqwest::Url::parse(link.trim()).ok()?;
    if url.scheme() != "https" || url.host_str() != Some("open.spotify.com")
        || !url.username().is_empty() || url.password().is_some() || url.port().is_some()
    {
        return None;
    }
    let mut segments = url.path().trim_end_matches('/').strip_prefix('/')?.split('/');
    let mut kind = segments.next()?;
    if kind.starts_with("intl-") {
        kind = segments.next()?;
    }
    let id = segments.next()?;
    (kind == "track" && valid_track_id(id) && segments.next().is_none()).then(|| id.to_owned())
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
