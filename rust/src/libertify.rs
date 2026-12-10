//! Miniapp catalog, personal and guild playlists, and bounded browser audio.

use crate::{db::Database, spotify, ytdlp};
use axum::body::Bytes;
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap, HashSet, VecDeque};
use std::process::Stdio;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tokio::io::{AsyncRead, AsyncReadExt};
use tokio::sync::Semaphore;

const MAX_PLAYLIST_ROWS: i64 = 2500;
const MAX_FAVORITES: i64 = 200;
const MAX_HISTORY: i64 = 100;
const MAX_AUDIO_BYTES: u64 = 16 * 1024 * 1024;
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(45);
const CACHED_TRACKS: usize = 4;
const CACHE_TTL: Duration = Duration::from_secs(15 * 60);

#[derive(Clone)]
pub(super) enum Source {
    YouTube(String),
    SoundCloud(String),
}

impl Source {
    fn parse(page: &str) -> Option<Self> {
        let url = ytdlp::provider_url(page)?;
        if let Some(id) = ytdlp::youtube_id(&url) {
            return Some(Self::YouTube(id));
        }
        if !matches!(
            url.host_str()?,
            "soundcloud.com" | "www.soundcloud.com" | "m.soundcloud.com"
        ) {
            return None;
        }
        // Rebuild public track pages from two plain slugs. Discard query parameters
        // and exclude redirect links, playlists, embeds, and private share tokens.
        let path = url.path().strip_prefix('/')?.trim_end_matches('/');
        let (creator, track) = path.split_once('/')?;
        let slug = |part: &str| {
            !part.is_empty()
                && part.len() <= 128
                && part
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || b"_-".contains(&c))
        };
        (slug(creator) && slug(track)).then(|| Self::SoundCloud(path.to_owned()))
    }

    fn url(&self) -> String {
        match self {
            Self::YouTube(id) => format!("https://www.youtube.com/watch?v={id}"),
            Self::SoundCloud(path) => format!("https://soundcloud.com/{path}"),
        }
    }

    fn id(&self) -> String {
        match self {
            Self::YouTube(id) => format!("yt-{id}"),
            Self::SoundCloud(path) => format!("sc-{}", URL_SAFE_NO_PAD.encode(path)),
        }
    }
}

struct Track {
    source: Source,
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    duration: Option<f64>,
    cover: Option<String>,
    spotify_id: Option<String>,
}

fn first_text<'a>(values: impl IntoIterator<Item = Option<&'a str>>) -> Option<&'a str> {
    values
        .into_iter()
        .flatten()
        .map(str::trim)
        .find(|s| !s.is_empty())
}

fn cover_url(details: &Value) -> Option<String> {
    let url = reqwest::Url::parse(details["thumbnail"].as_str()?).ok()?;
    (url.scheme() == "https"
        && url.username().is_empty()
        && url.password().is_none()
        && url.port().is_none()
        && matches!(
            url.host_str()?,
            "i.ytimg.com"
                | "img.youtube.com"
                | "i1.sndcdn.com"
                | "i2.sndcdn.com"
                | "i3.sndcdn.com"
                | "i4.sndcdn.com"
                | "i.scdn.co"
        ))
    .then(|| url.to_string())
}

impl Track {
    fn merge(&mut self, title: Option<&str>, details: &Value) {
        self.title = self
            .title
            .take()
            .or_else(|| first_text([title, details["title"].as_str()]).map(str::to_owned));
        self.artist = self.artist.take().or_else(|| {
            first_text([
                details["artist"].as_str(),
                details["uploader"].as_str(),
                details["channel"].as_str(),
            ])
            .map(str::to_owned)
        });
        self.album = self
            .album
            .take()
            .or_else(|| first_text([details["album"].as_str()]).map(str::to_owned));
        self.duration = self.duration.or_else(|| {
            [
                details["duration"].as_f64(),
                details["expected_duration"].as_f64(),
            ]
            .into_iter()
            .flatten()
            .find(|seconds| *seconds > 0.0)
        });
        self.cover = self.cover.take().or_else(|| cover_url(details));
        if self.spotify_id.is_none() {
            self.spotify_id = details["original"].as_str().and_then(crate::spotify::exact_track_id);
        }
    }

    fn json(&self, id: &str) -> Value {
        let mut track = json!({
            "id": id,
            "title": self.title.as_deref().unwrap_or("Трек без названия"),
            "artist": self.artist.as_deref().unwrap_or("Неизвестный исполнитель"),
            "album": self.album.as_deref().unwrap_or("Неизвестный альбом"),
        });
        if let Some(duration) = self.duration {
            track["duration"] = json!(duration);
        }
        if let Some(cover) = &self.cover {
            track["cover"] = json!(cover);
        }
        if let Some(id) = &self.spotify_id {
            track["spotifyId"] = json!(id);
        }
        track
    }
}

#[derive(Default)]
pub(super) struct Catalog {
    tracks: HashMap<String, Track>,
    track_order: Vec<String>,
    playlists: Vec<Value>,
}

impl Catalog {
    pub(super) fn load(db: &Database, guild: u64, user: u64) -> rusqlite::Result<Self> {
        let (playlist_rows, favorite_rows, history_rows) = {
            let conn = db.lock();
            let mut playlists = conn.prepare(
                "SELECT name,url,title,details FROM playlists
                 WHERE guild_id=?1 AND name IS NOT NULL AND url IS NOT NULL
                 ORDER BY name,position LIMIT ?2",
            )?;
            let playlist_rows = playlists
                .query_map(params![guild as i64, MAX_PLAYLIST_ROWS], |row| {
                    Ok((row.get::<_, String>(0)?, read_track(row, 1)?))
                })?
                .collect::<rusqlite::Result<Vec<_>>>()?;

            let mut favorites = conn.prepare(
                "SELECT t.url,t.title,t.details FROM music_favorites f
                 JOIN music_library_tracks t ON t.guild_id=f.guild_id AND t.id=f.snapshot_id
                 WHERE f.guild_id=?1 AND f.user_id=?2 ORDER BY t.id DESC LIMIT ?3",
            )?;
            let favorite_rows = favorites
                .query_map(params![guild as i64, user as i64, MAX_FAVORITES], |row| {
                    read_track(row, 0)
                })?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            let mut history = conn.prepare(
                "SELECT t.url,t.title,t.details FROM music_history h
                 JOIN music_library_tracks t ON t.guild_id=h.guild_id AND t.id=h.snapshot_id
                 WHERE h.guild_id=?1 ORDER BY h.id DESC LIMIT ?2",
            )?;
            let history_rows = history
                .query_map(params![guild as i64, MAX_HISTORY], |row| read_track(row, 0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            (playlist_rows, favorite_rows, history_rows)
        };

        let mut catalog = Self::default();
        let mut playlists = BTreeMap::<String, Vec<String>>::new();
        for (name, row) in playlist_rows {
            if let Some(id) = catalog.add(row) {
                playlists.entry(name).or_default().push(id);
            }
        }
        for (name, ids) in playlists {
            catalog.playlists.push(json!({
                "id": format!("guild-{guild}-{}", URL_SAFE_NO_PAD.encode(&name)),
                "title": name,
                "trackIds": ids,
            }));
        }
        let mut seen = HashSet::new();
        let favorite_ids: Vec<_> = favorite_rows
            .into_iter()
            .filter_map(|row| catalog.add(row))
            .filter(|id| seen.insert(id.clone()))
            .collect();
        if !favorite_ids.is_empty() {
            catalog.playlists.push(json!({
                "id": format!("favorites-{guild}"),
                "title": "Избранное Discord",
                "trackIds": favorite_ids,
            }));
        }
        let mut seen = HashSet::new();
        let history_ids: Vec<_> = history_rows
            .into_iter()
            .filter_map(|row| catalog.add(row))
            .filter(|id| seen.insert(id.clone()))
            .collect();
        if !history_ids.is_empty() {
            catalog.playlists.push(json!({
                "id": format!("voice-history-{guild}"),
                "title": "Недавнее в Discord",
                "description": "Треки, которые недавно звучали в голосовых каналах сервера.",
                "trackIds": history_ids,
            }));
        }
        Ok(catalog)
    }

    fn add(&mut self, row: StoredTrack) -> Option<String> {
        let source = Source::parse(&row.url)?;
        let id = source.id();
        let details = row
            .details
            .as_deref()
            .and_then(|raw| serde_json::from_str(raw).ok())
            .unwrap_or(Value::Null);
        let track = self.tracks.entry(id.clone()).or_insert_with(|| {
            self.track_order.push(id.clone());
            Track {
                source,
                title: None,
                artist: None,
                album: None,
                duration: None,
                cover: None,
                spotify_id: None,
            }
        });
        track.merge(row.title.as_deref(), &details);
        Some(id)
    }

    pub(super) fn json(&self) -> Value {
        let tracks: Vec<_> = self
            .track_order
            .iter()
            .map(|id| self.tracks[id].json(id))
            .collect();
        json!({ "tracks": tracks, "playlists": self.playlists })
    }

    pub(super) fn source(&self, id: &str) -> Option<&Source> {
        self.tracks.get(id).map(|track| &track.source)
    }

    pub(super) fn source_for_spotify(&self, id: &str) -> Option<&Source> {
        self.track_for_spotify(id).map(|track| &track.source)
    }

    fn track_for_spotify(&self, id: &str) -> Option<&Track> {
        self.track_order
            .iter()
            .map(|key| &self.tracks[key])
            .find(|track| track.spotify_id.as_deref() == Some(id))
    }

    pub(super) fn playlist_track(&self, id: &str) -> Option<PlaylistTrack> {
        let track = self
            .tracks
            .get(id)
            .or_else(|| self.track_for_spotify(id.strip_prefix("sp-")?))?;
        Some(PlaylistTrack {
            id: id.into(),
            metadata: track.json(id),
            source: Some(track.source.clone()),
        })
    }
}

const MAX_SAVED_PLAYLISTS: i64 = 50;
const MAX_SAVED_TRACKS: i64 = spotify::MAX_IMPORT_ITEMS as i64;
const PLAYLIST_ACCESS: &str = "(p.guild_id = ?1 OR (p.guild_id IS NULL AND p.owner_id = ?2))";

#[derive(Debug)]
pub(super) enum PlaylistError {
    Database(rusqlite::Error),
    Metadata(serde_json::Error),
    NotFound,
    PlaylistLimit,
    TrackLimit,
}

impl From<rusqlite::Error> for PlaylistError {
    fn from(error: rusqlite::Error) -> Self {
        Self::Database(error)
    }
}

impl From<serde_json::Error> for PlaylistError {
    fn from(error: serde_json::Error) -> Self {
        Self::Metadata(error)
    }
}

pub(super) struct PlaylistTrack {
    id: String,
    metadata: Value,
    pub(super) source: Option<Source>,
}

impl From<spotify::TrackMetadata> for PlaylistTrack {
    fn from(track: spotify::TrackMetadata) -> Self {
        let id = format!("sp-{}", track.id);
        let mut metadata = json!({
            "id": id, "spotifyId": track.id, "title": track.title, "artist": track.artist,
        });
        if let Some(album) = track.album {
            metadata["album"] = json!(album);
        }
        if let Some(duration) = track.duration {
            metadata["duration"] = json!(duration);
        }
        if let Some(cover) = track.cover {
            metadata["cover"] = json!(cover);
        }
        Self {
            id,
            metadata,
            source: None,
        }
    }
}

pub(super) struct Playlists<'a> {
    db: &'a Database,
    guild: i64,
    user: i64,
}

impl<'a> Playlists<'a> {
    pub(super) fn open(db: &'a Database, guild: u64, user: u64) -> rusqlite::Result<Self> {
        db.lock().execute_batch(
            "CREATE TABLE IF NOT EXISTS libertify_playlists (
                 id INTEGER PRIMARY KEY,
                 owner_id INTEGER NOT NULL,
                 guild_id INTEGER,
                 title TEXT NOT NULL,
                 cover TEXT,
                 description TEXT,
                 spotify_id TEXT,
                 UNIQUE(owner_id, spotify_id)
             );
             CREATE INDEX IF NOT EXISTS libertify_playlist_scope
                 ON libertify_playlists(guild_id, owner_id);
             CREATE TABLE IF NOT EXISTS libertify_playlist_tracks (
                 playlist_id INTEGER NOT NULL REFERENCES libertify_playlists(id) ON DELETE CASCADE,
                 position INTEGER NOT NULL,
                 track_id TEXT NOT NULL,
                 metadata TEXT NOT NULL,
                 source_url TEXT,
                 PRIMARY KEY(playlist_id, position)
             );",
        )?;
        Ok(Self {
            db,
            guild: guild as i64,
            user: user as i64,
        })
    }

    pub(super) fn list(&self) -> Result<Value, PlaylistError> {
        let conn = self.db.lock();
        let mut playlist_query = conn.prepare(&format!(
            "SELECT p.id, p.title, p.guild_id IS NOT NULL, p.owner_id = ?2,
                    p.cover, p.description, p.spotify_id
             FROM libertify_playlists p WHERE {PLAYLIST_ACCESS} ORDER BY p.id DESC"
        ))?;
        let mut track_query = conn.prepare(
            "SELECT track_id, metadata FROM libertify_playlist_tracks WHERE playlist_id = ?1 ORDER BY position"
        )?;
        let mut rows = playlist_query.query(params![self.guild, self.user])?;
        let (mut playlists, mut tracks, mut seen) = (Vec::new(), Vec::new(), HashSet::new());
        while let Some(row) = rows.next()? {
            let id: i64 = row.get(0)?;
            let mut ids = Vec::new();
            let mut entries = track_query.query([id])?;
            while let Some(entry) = entries.next()? {
                let id: String = entry.get(0)?;
                if seen.insert(id.clone()) {
                    let metadata: String = entry.get(1)?;
                    tracks.push(serde_json::from_str::<Value>(&metadata)?);
                }
                ids.push(id);
            }
            let mut playlist = json!({
                "id": id.to_string(), "title": row.get::<_, String>(1)?,
                "collaborative": row.get::<_, bool>(2)?, "owned": row.get::<_, bool>(3)?,
                "trackIds": ids,
            });
            if let Some(cover) = row.get::<_, Option<String>>(4)? {
                playlist["cover"] = json!(cover);
            }
            if let Some(description) = row.get::<_, Option<String>>(5)? {
                playlist["description"] = json!(description);
            }
            if let Some(spotify_id) = row.get::<_, Option<String>>(6)? {
                playlist["spotifyPlaylistId"] = json!(spotify_id);
            }
            playlists.push(playlist);
        }
        Ok(json!({ "playlists": playlists, "tracks": tracks }))
    }

    pub(super) fn create(&self, title: &str, collaborative: bool) -> Result<(), PlaylistError> {
        let guild = collaborative.then_some(self.guild);
        let mut conn = self.db.lock();
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        self.check_playlist_limit(&tx, guild)?;
        tx.execute(
            "INSERT INTO libertify_playlists (owner_id, guild_id, title) VALUES (?1, ?2, ?3)",
            params![self.user, guild, title],
        )?;
        Ok(tx.commit()?)
    }

    pub(super) fn imported(&self, spotify_id: &str) -> rusqlite::Result<bool> {
        self.has_import(&self.db.lock(), spotify_id)
    }

    fn has_import(&self, conn: &Connection, spotify_id: &str) -> rusqlite::Result<bool> {
        conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM libertify_playlists
             WHERE owner_id = ?1 AND spotify_id = ?2 AND guild_id IS NULL)",
            params![self.user, spotify_id],
            |row| row.get(0),
        )
    }

    pub(super) fn import(
        &self,
        spotify_id: &str,
        playlist: spotify::PlaylistMetadata,
    ) -> Result<(), PlaylistError> {
        let mut conn = self.db.lock();
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        if self.has_import(&tx, spotify_id)? {
            return Ok(());
        }
        self.check_playlist_limit(&tx, None)?;
        tx.execute(
            "INSERT INTO libertify_playlists (owner_id, title, cover, description, spotify_id)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                self.user,
                playlist.title,
                playlist.cover,
                playlist.description,
                spotify_id
            ],
        )?;
        let id = tx.last_insert_rowid();
        for (position, track) in playlist.tracks.into_iter().enumerate() {
            Self::insert_track(&tx, id, position as i64, &track.into())?;
        }
        Ok(tx.commit()?)
    }

    fn check_playlist_limit(
        &self,
        conn: &Connection,
        guild: Option<i64>,
    ) -> Result<(), PlaylistError> {
        let count: i64 = conn.query_row(
            "SELECT COUNT(*) FROM libertify_playlists
             WHERE guild_id IS ?1 AND (?1 IS NOT NULL OR owner_id = ?2)",
            params![guild, self.user],
            |row| row.get(0),
        )?;
        if count >= MAX_SAVED_PLAYLISTS {
            return Err(PlaylistError::PlaylistLimit);
        }
        Ok(())
    }

    pub(super) fn check_access(&self, id: i64) -> Result<(), PlaylistError> {
        self.require_access(&self.db.lock(), id)
    }

    fn require_access(&self, conn: &Connection, id: i64) -> Result<(), PlaylistError> {
        let accessible: bool = conn.query_row(&format!(
            "SELECT EXISTS(SELECT 1 FROM libertify_playlists p WHERE {PLAYLIST_ACCESS} AND p.id = ?3)"
        ), params![self.guild, self.user, id], |row| row.get(0))?;
        if !accessible {
            return Err(PlaylistError::NotFound);
        }
        Ok(())
    }

    pub(super) fn saved_track(&self, id: &str) -> Result<Option<PlaylistTrack>, PlaylistError> {
        let row: Option<(String, Option<String>)> = self
            .db
            .lock()
            .query_row(
                &format!(
                    "SELECT t.metadata, t.source_url FROM libertify_playlists p
             JOIN libertify_playlist_tracks t ON t.playlist_id = p.id
             WHERE {PLAYLIST_ACCESS} AND t.track_id = ?3
             ORDER BY t.source_url IS NULL, p.id, t.position LIMIT 1"
                ),
                params![self.guild, self.user, id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?;
        row.map(|(metadata, source)| {
            Ok(PlaylistTrack {
                id: id.into(),
                metadata: serde_json::from_str(&metadata)?,
                source: source.as_deref().and_then(Source::parse),
            })
        })
        .transpose()
    }

    pub(super) fn add(&self, id: i64, track: &PlaylistTrack) -> Result<(), PlaylistError> {
        let mut conn = self.db.lock();
        let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
        self.require_access(&tx, id)?;
        let (position, present): (i64, bool) = tx.query_row(
            "SELECT COALESCE(MAX(position) + 1, 0), COALESCE(MAX(track_id = ?2), 0)
             FROM libertify_playlist_tracks WHERE playlist_id = ?1",
            params![id, track.id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        if present {
            return Ok(());
        }
        if position >= MAX_SAVED_TRACKS {
            return Err(PlaylistError::TrackLimit);
        }
        Self::insert_track(&tx, id, position, track)?;
        Ok(tx.commit()?)
    }

    fn insert_track(
        conn: &Connection,
        id: i64,
        position: i64,
        track: &PlaylistTrack,
    ) -> rusqlite::Result<()> {
        conn.execute(
            "INSERT INTO libertify_playlist_tracks (playlist_id, position, track_id, metadata, source_url)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![id, position, track.id, track.metadata.to_string(), track.source.as_ref().map(Source::url)],
        )?;
        Ok(())
    }
}

#[cfg(feature = "voice")]
pub(super) async fn resolve_spotify(data: &crate::Data, id: &str) -> Result<Option<Source>, crate::Error> {
    let (query, duration) = crate::spotify::playback_query(id).await?;
    let candidates = crate::music_qol::candidates(data, &query, 5).await?;
    Ok(match_playback_source(&query, duration, candidates))
}

#[cfg(feature = "voice")]
fn match_playback_source(query: &str, duration: Option<f64>, mut candidates: Vec<Value>) -> Option<Source> {
    const VERSIONS: &[&str] = &["live", "remix", "cover", "karaoke", "sped", "slowed", "ultra", "nightcore", "instrumental", "acoustic"];
    let version_flags = |title: &str| {
        let title = title.to_lowercase();
        let tokens: HashSet<_> = title.split(|ch: char| !ch.is_alphanumeric()).collect();
        VERSIONS.iter().filter(|variant| tokens.contains(**variant)).copied().collect::<Vec<_>>()
    };
    let wanted = version_flags(query);
    candidates.retain(|item| {
        item["webpage_url"].as_str().and_then(Source::parse).is_some()
            && item["title"].as_str().is_some_and(|title| version_flags(title) == wanted)
    });
    let ranked = crate::music_qol::ranked(query, duration, candidates);
    if !crate::music_qol::confident(query, duration, &ranked) {
        return None;
    }
    Source::parse(ranked.first()?["webpage_url"].as_str()?)
}

struct StoredTrack {
    url: String,
    title: Option<String>,
    details: Option<String>,
}

fn read_track(row: &rusqlite::Row<'_>, start: usize) -> rusqlite::Result<StoredTrack> {
    Ok(StoredTrack {
        url: row.get(start)?,
        title: row.get(start + 1)?,
        details: row.get(start + 2)?,
    })
}

#[derive(Clone)]
pub(super) struct Audio {
    pub(super) bytes: Bytes,
    pub(super) content_type: &'static str,
}

#[derive(Debug)]
pub(super) enum AudioError {
    Busy,
    Unavailable,
}

struct CachedAudio {
    id: String,
    audio: Audio,
    created: Instant,
}

pub(super) struct AudioStore {
    downloads: Semaphore,
    cache: Mutex<VecDeque<CachedAudio>>,
}

impl Default for AudioStore {
    fn default() -> Self {
        Self {
            downloads: Semaphore::new(2),
            cache: Mutex::default(),
        }
    }
}

impl AudioStore {
    pub(super) async fn get(&self, configured: &str, source: &Source) -> Result<Audio, AudioError> {
        let id = source.id();
        {
            let mut cache = self.cache.lock().unwrap_or_else(|error| error.into_inner());
            cache.retain(|entry| entry.created.elapsed() < CACHE_TTL);
            if let Some(position) = cache.iter().position(|entry| entry.id == id) {
                let entry = cache.remove(position).expect("cached position");
                let audio = entry.audio.clone();
                cache.push_back(entry);
                return Ok(audio);
            }
        }

        let _slot = self.downloads.try_acquire().map_err(|_| AudioError::Busy)?;
        let audio = tokio::time::timeout(DOWNLOAD_TIMEOUT, download(configured, source))
            .await
            .map_err(|_| AudioError::Unavailable)?
            .map_err(|_| AudioError::Unavailable)?;
        let mut cache = self.cache.lock().unwrap_or_else(|error| error.into_inner());
        cache.retain(|entry| entry.id != id);
        if cache.len() >= CACHED_TRACKS {
            cache.pop_front();
        }
        cache.push_back(CachedAudio {
            id,
            audio: audio.clone(),
            created: Instant::now(),
        });
        Ok(audio)
    }
}

async fn download(configured: &str, source: &Source) -> Result<Audio, crate::Error> {
    let command = ytdlp::command(configured, "youtube$,soundcloud$");
    let mut child = tokio::process::Command::from(command)
        .kill_on_drop(true)
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .args([
            "--ignore-config",
            "--no-plugin-dirs",
            "--quiet",
            "--no-playlist",
            "--playlist-items",
            "1",
            "--match-filters",
            "!is_live & duration <= 1800",
            "--max-filesize",
            "16M",
            "--format",
            "bestaudio[ext=m4a][protocol=https]/bestaudio[ext=mp3][protocol=https]/bestaudio[ext=m4a][protocol^=m3u8]",
            "--output",
            "-",
            "--",
        ])
        .arg(source.url())
        .spawn()?;
    let stdout = child.stdout.take().ok_or("missing audio output")?;
    let bytes = read_bounded(stdout, MAX_AUDIO_BYTES).await?;
    if !child.wait().await?.success() {
        return Err("audio download failed".into());
    }
    let content_type = match bytes.as_slice() {
        [_, _, _, _, b'f', b't', b'y', b'p', ..] => "audio/mp4",
        [b'I', b'D', b'3', ..] => "audio/mpeg",
        [0xff, second, ..] if second & 0xe0 == 0xe0 => "audio/mpeg",
        _ => return Err("unsupported audio container".into()),
    };
    Ok(Audio {
        bytes: Bytes::from(bytes),
        content_type,
    })
}

async fn read_bounded(reader: impl AsyncRead + Unpin, limit: u64) -> std::io::Result<Vec<u8>> {
    let mut bytes = Vec::new();
    reader.take(limit + 1).read_to_end(&mut bytes).await?;
    if bytes.len() as u64 > limit {
        return Err(std::io::Error::other("audio exceeds byte limit"));
    }
    Ok(bytes)
}

pub(super) fn ui_asset_type(name: &str) -> Option<&'static str> {
    match name {
        "libertify-spotify.svg" => Some("image/svg+xml"),
        "libertify.js" | "libertify-player.js" => Some("text/javascript; charset=utf-8"),
        "libertify.css" => Some("text/css; charset=utf-8"),
        "libertify-art.webp" | "libertify-hero.webp" => Some("image/webp"),
        _ => None,
    }
}

pub(super) fn is_demo(name: &str) -> bool {
    matches!(name, "tide.mp3" | "dawn.mp3" | "city.mp3" | "cloud.mp3")
}

fn single_byte_range(value: &str, len: usize) -> Option<Result<(usize, usize), ()>> {
    let (start, end) = value.strip_prefix("bytes=")?.split_once('-')?;
    if end.contains(',') {
        return None;
    }
    if start.is_empty() {
        let suffix = end.parse::<usize>().ok()?;
        return Some(if suffix == 0 || len == 0 {
            Err(())
        } else {
            Ok((len.saturating_sub(suffix), len - 1))
        });
    }
    let start = start.parse::<usize>().ok()?;
    let end = if end.is_empty() {
        len.saturating_sub(1)
    } else {
        end.parse().ok()?
    };
    Some(if start >= len || start > end {
        Err(())
    } else {
        Ok((start, end.min(len - 1)))
    })
}

pub(super) fn audio_response(
    bytes: Bytes,
    content_type: &'static str,
    cache_control: &'static str,
    range: Option<&str>,
) -> Response {
    let len = bytes.len();
    let mut response = match range.and_then(|value| single_byte_range(value, len)) {
        Some(Ok((start, end))) => (
            StatusCode::PARTIAL_CONTENT,
            [(header::CONTENT_RANGE, format!("bytes {start}-{end}/{len}"))],
            bytes.slice(start..=end),
        )
            .into_response(),
        Some(Err(())) => (
            StatusCode::RANGE_NOT_SATISFIABLE,
            [(header::CONTENT_RANGE, format!("bytes */{len}"))],
        )
            .into_response(),
        None => bytes.into_response(),
    };
    for (name, value) in [
        (header::CONTENT_TYPE, HeaderValue::from_static(content_type)),
        (
            header::CACHE_CONTROL,
            HeaderValue::from_static(cache_control),
        ),
        (header::ACCEPT_RANGES, HeaderValue::from_static("bytes")),
        (
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ),
    ] {
        response.headers_mut().insert(name, value);
    }
    response
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Database;
    use axum::body::Bytes;
    use axum::http::{header, StatusCode};
    use rusqlite::params;
    use serde_json::{json, Value};

    #[test]
    fn playlist_permissions_apply_to_listing_mutations_and_saved_sources() {
        let db = Database::in_memory().unwrap();
        let owner = Playlists::open(&db, 1, 10).unwrap();
        let member = Playlists::open(&db, 1, 11).unwrap();
        let same_owner_elsewhere = Playlists::open(&db, 2, 10).unwrap();
        let outsider = Playlists::open(&db, 2, 11).unwrap();
        owner.create("Private", false).unwrap();
        owner.create("Shared", true).unwrap();
        let listed = owner.list().unwrap();
        let playlists = listed["playlists"].as_array().unwrap();
        let id_for = |title: &str| {
            playlists.iter().find(|p| p["title"] == title).unwrap()["id"]
                .as_str()
                .unwrap()
                .parse::<i64>()
                .unwrap()
        };
        let private = id_for("Private");
        let shared = id_for("Shared");

        let mut catalog = Catalog::default();
        let track_id = catalog
            .add(StoredTrack {
                url: "https://youtu.be/AbCdEf123_0".into(),
                title: Some("Catalog track".into()),
                details: None,
            })
            .unwrap();
        let track = catalog.playlist_track(&track_id).unwrap();
        owner.add(private, &track).unwrap();
        assert!(member.saved_track(&track_id).unwrap().is_none());
        assert!(matches!(
            member.add(private, &track),
            Err(PlaylistError::NotFound)
        ));
        assert!(matches!(
            outsider.add(shared, &track),
            Err(PlaylistError::NotFound)
        ));
        assert!(matches!(
            same_owner_elsewhere.add(shared, &track),
            Err(PlaylistError::NotFound)
        ));

        member.add(shared, &track).unwrap();
        member.add(shared, &track).unwrap();
        let listed = member.list().unwrap();
        assert_eq!(listed["playlists"].as_array().unwrap().len(), 1);
        assert_eq!(listed["playlists"][0]["collaborative"], true);
        assert_eq!(listed["playlists"][0]["owned"], false);
        assert_eq!(listed["playlists"][0]["trackIds"], json!([track_id]));
        assert_eq!(listed["tracks"][0]["title"], "Catalog track");
        assert!(listed["tracks"][0].get("url").is_none());
        assert!(member
            .saved_track(&track_id)
            .unwrap()
            .unwrap()
            .source
            .is_some());
        assert!(outsider.saved_track(&track_id).unwrap().is_none());
        assert_eq!(
            same_owner_elsewhere.list().unwrap()["playlists"]
                .as_array()
                .unwrap()
                .len(),
            1
        );
    }

    #[test]
    fn imported_playlist_lists_spotify_id_and_preserves_track_positions() {
        let db = Database::in_memory().unwrap();
        let owner = Playlists::open(&db, 1, 10).unwrap();
        owner.create("Earlier playlist", false).unwrap();
        let id = "37i9dQZF1DXcBWIGoYBM5M";
        let track_id = "4cOdK2wGLETKBW3PvgPWqT";
        let playlist = || spotify::PlaylistMetadata {
            title: "Spotify copy".into(),
            description: Some("A description".into()),
            cover: Some("https://i.scdn.co/image/cover".into()),
            tracks: ["First", "Second"]
                .into_iter()
                .map(|title| spotify::TrackMetadata {
                    id: if title == "First" { track_id } else { id }.into(),
                    title: title.into(),
                    artist: "Artist".into(),
                    album: None,
                    duration: None,
                    cover: None,
                })
                .collect(),
        };
        owner.import(id, playlist()).unwrap();
        owner.import(id, playlist()).unwrap();
        let result = owner.list().unwrap();
        let playlists = result["playlists"].as_array().unwrap();
        assert_eq!(playlists.len(), 2);
        assert_eq!(playlists[0]["spotifyPlaylistId"], id);
        assert_eq!(
            playlists[0]["trackIds"],
            json!([format!("sp-{track_id}"), format!("sp-{id}")])
        );
        assert_eq!(playlists[0]["description"], "A description");
        assert_eq!(playlists[1]["title"], "Earlier playlist");
        assert!(playlists[1].get("spotifyPlaylistId").is_none());
    }

    #[test]
    fn spotify_origin_is_kept_separate_from_the_playback_source() {
        let mut catalog = Catalog::default();
        let id = catalog.add(StoredTrack {
            url: "https://youtu.be/AbCdEf123_0".into(),
            title: Some("Playable upload".into()),
            details: Some(json!({
                "original": "https://open.spotify.com/intl-ru/track/4cOdK2wGLETKBW3PvgPWqT?si=x",
                "spotify_query": "Rick Astley - Never Gonna Give You Up"
            }).to_string()),
        }).unwrap();
        assert_eq!(catalog.json()["tracks"][0]["spotifyId"], "4cOdK2wGLETKBW3PvgPWqT");
        assert_eq!(catalog.json()["tracks"][0]["title"], "Playable upload");
        assert_eq!(catalog.source(&id).unwrap().url(), "https://www.youtube.com/watch?v=AbCdEf123_0");
    }

    #[cfg(feature = "voice")]
    #[test]
    fn spotify_playback_uses_an_exact_version_of_the_recording() {
        let original = json!({
            "title": "Txmy - Solace", "duration": 214,
            "webpage_url": "https://youtu.be/AbCdEf123_0",
        });
        let slowed = json!({
            "title": "Txmy - Solace (Slowed)", "duration": 220,
            "webpage_url": "https://youtu.be/ZZZZZZZZZZZ",
        });
        assert!(match_playback_source("Txmy - Solace (Slowed)", Some(220.0), vec![original.clone()]).is_none());
        assert_eq!(
            match_playback_source("Txmy - Solace (Slowed)", Some(220.0), vec![original, slowed]).unwrap().id(),
            "yt-ZZZZZZZZZZZ",
        );
    }

    #[test]
    fn catalog_scopes_tracks_and_deduplicates_provider_aliases() {
        let db = Database::in_memory().unwrap();
        let shared = "https://youtu.be/AbCdEf123_0?t=30";
        let own = "https://soundcloud.com/creator/own-song";
        let private = "https://soundcloud.com/creator/private-song";
        let other_guild = "https://youtu.be/ZZZZZZZZZZZ";
        {
            let conn = db.lock();
            for (guild, position, url, title) in [
                (1, 0, shared, "Shared"),
                (1, 1, "https://example.com/other.mp3", "Unsupported"),
                (1, 2, "ytsearch1:Unresolved", "Unresolved"),
                (2, 0, other_guild, "Other guild"),
            ] {
                conn.execute(
                    "INSERT INTO playlists (guild_id,name,position,url,title) VALUES (?1,'Mix',?2,?3,?4)",
                    params![guild, position, url, title],
                ).unwrap();
            }
            for (guild, user, url, title) in [
                (
                    1,
                    10,
                    "https://www.youtube.com/watch?v=AbCdEf123_0",
                    "Shared",
                ),
                (1, 10, own, "Own"),
                (1, 11, private, "Other user"),
                (2, 10, other_guild, "Other guild"),
            ] {
                conn.execute(
                    "INSERT INTO music_library_tracks (guild_id,url,title,details,dedupe) VALUES (?1,?2,?3,?4,?2)",
                    params![guild, url, title, json!({"artist":"Artist","album":"Album","duration":121}).to_string()],
                ).unwrap();
                conn.execute(
                    "INSERT INTO music_favorites (guild_id,user_id,snapshot_id,dedupe) VALUES (?1,?2,?3,?4)",
                    params![guild, user, conn.last_insert_rowid(), url],
                ).unwrap();
            }
        }

        let catalog = Catalog::load(&db, 1, 10).unwrap();
        let payload = catalog.json();
        let tracks = payload["tracks"].as_array().unwrap();
        let playlists = payload["playlists"].as_array().unwrap();
        assert_eq!(tracks.len(), 2);
        assert_eq!(playlists.len(), 2);
        let shared = tracks
            .iter()
            .find(|track| track["title"] == "Shared")
            .unwrap();
        let own = tracks.iter().find(|track| track["title"] == "Own").unwrap();
        let shared_id = shared["id"].as_str().unwrap();
        let own_id = own["id"].as_str().unwrap();
        assert_eq!(own["album"], "Album");
        assert_eq!(shared["duration"], 121.0);
        assert_eq!(shared["url"], Value::Null);
        assert_eq!(playlists[0]["trackIds"], json!([shared_id]));
        assert_eq!(playlists[1]["trackIds"], json!([own_id, shared_id]));
        assert!(catalog.source(shared_id).is_some());
        assert!(Catalog::load(&db, 1, 11).unwrap().source(own_id).is_none());
        assert!(Catalog::load(&db, 2, 10)
            .unwrap()
            .source(shared_id)
            .is_none());
    }

    #[test]
    fn sources_are_canonical_public_track_pages() {
        let youtube =
            Source::parse("http://music.youtube.com/watch?v=AbCdEf123_0&list=PL123").unwrap();
        assert_eq!(youtube.url(), "https://www.youtube.com/watch?v=AbCdEf123_0");
        let soundcloud =
            Source::parse("https://www.soundcloud.com/creator/track?utm_source=x").unwrap();
        assert_eq!(soundcloud.url(), "https://soundcloud.com/creator/track");
        for url in [
            "https://www.youtube.com/redirect?q=http://127.0.0.1/",
            "https://www.youtube.com.evil.test/watch?v=AbCdEf123_0",
            "https://www.youtube.com:8080/watch?v=AbCdEf123_0",
            "https://user@www.youtube.com/watch?v=AbCdEf123_0",
            "https://soundcloud.com/creator/sets/my-album",
            "https://soundcloud.com/creator/track/s-secret",
            "https://soundcloud.com/creator/%2ftrack",
            "https://on.soundcloud.com/a-short-link",
            "ytsearch1:test",
        ] {
            assert!(Source::parse(url).is_none(), "{url}");
        }
    }

    #[test]
    fn guild_history_supplies_a_catalog_without_saved_playlists() {
        let db = Database::in_memory().unwrap();
        let url = "https://youtu.be/AbCdEf123_0";
        {
            let conn = db.lock();
            conn.execute(
                "INSERT INTO music_library_tracks (guild_id,url,title,details,dedupe) VALUES (1,?1,'Played','{}',?1)",
                [url],
            ).unwrap();
            let snapshot = conn.last_insert_rowid();
            for instance in ["first", "second"] {
                conn.execute(
                    "INSERT INTO music_history (guild_id,snapshot_id,instance,played_at) VALUES (1,?1,?2,0)",
                    params![snapshot, instance],
                ).unwrap();
            }
        }
        let result = Catalog::load(&db, 1, 40).unwrap().json();
        assert_eq!(result["tracks"].as_array().unwrap().len(), 1);
        assert_eq!(result["playlists"][0]["trackIds"], json!(["yt-AbCdEf123_0"]));
        assert_eq!(Catalog::load(&db, 2, 40).unwrap().json()["tracks"], json!([]));
    }

    #[tokio::test]
    async fn audio_responds_with_complete_blob_or_requested_bytes() {
        use axum::body::to_bytes;

        let bytes = Bytes::from_static(b"0123456789");
        let response = audio_response(bytes.clone(), "audio/mpeg", "private, no-store", None);
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(response.headers()[header::CONTENT_TYPE], "audio/mpeg");
        assert_eq!(
            response.headers()[header::CACHE_CONTROL],
            "private, no-store"
        );
        assert_eq!(to_bytes(response.into_body(), 10).await.unwrap(), bytes);

        for (range, content_range, body) in [
            ("bytes=2-4", "bytes 2-4/10", "234"),
            ("bytes=-2", "bytes 8-9/10", "89"),
            ("bytes=8-", "bytes 8-9/10", "89"),
        ] {
            let response = audio_response(bytes.clone(), "audio/mpeg", "no-cache", Some(range));
            assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
            assert_eq!(response.headers()[header::CONTENT_RANGE], content_range);
            assert_eq!(to_bytes(response.into_body(), 10).await.unwrap(), body);
        }

        let response = audio_response(bytes, "audio/mpeg", "no-cache", Some("bytes=10-20"));
        assert_eq!(response.status(), StatusCode::RANGE_NOT_SATISFIABLE);
        assert_eq!(response.headers()[header::CONTENT_RANGE], "bytes */10");
    }

    #[test]
    fn only_named_libertify_assets_are_served() {
        assert_eq!(
            ui_asset_type("libertify.js"),
            Some("text/javascript; charset=utf-8")
        );
        assert!(is_demo("tide.mp3"));
        assert_eq!(ui_asset_type("libertify-hero.webp"), Some("image/webp"));
        assert!(!is_demo("unlisted.mp3"));
        assert!(!is_demo("../tide.mp3"));
        assert_eq!(ui_asset_type("../libertify.js"), None);
    }

    #[tokio::test]
    async fn audio_reader_rejects_oversized_downloads() {
        assert_eq!(read_bounded(&b"1234"[..], 4).await.unwrap(), b"1234");
        assert!(read_bounded(&b"12345"[..], 4).await.is_err());
    }
}
