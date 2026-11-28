use reqwest::Url;
use std::process::{Command, Stdio};

/// Only page URLs for the supported playback providers may cross the downloader boundary.
pub(crate) fn provider_url(text: &str) -> Option<Url> {
    let url = Url::parse(text.trim()).ok()?;
    if !matches!(url.scheme(), "http" | "https")
        || !url.username().is_empty()
        || url.password().is_some()
        || url.port().is_some()
    {
        return None;
    }
    let host = url.host_str()?;
    matches!(
        host,
        "youtube.com"
            | "www.youtube.com"
            | "m.youtube.com"
            | "music.youtube.com"
            | "youtu.be"
            | "www.youtube-nocookie.com"
            | "soundcloud.com"
            | "www.soundcloud.com"
            | "m.soundcloud.com"
            | "on.soundcloud.com"
            | "snd.sc"
    )
    .then_some(url)
}

pub(crate) fn youtube_id(url: &Url) -> Option<String> {
    let id = match url.host_str()? {
        "youtu.be" => url.path_segments()?.next()?.to_owned(),
        "youtube.com"
        | "www.youtube.com"
        | "m.youtube.com"
        | "music.youtube.com"
        | "www.youtube-nocookie.com" => {
            if url.path() == "/watch" {
                url.query_pairs()
                    .find(|(key, _)| key == "v")?
                    .1
                    .into_owned()
            } else {
                let mut parts = url.path_segments()?;
                if !matches!(parts.next()?, "shorts" | "live" | "embed" | "v") {
                    return None;
                }
                parts.next()?.to_owned()
            }
        }
        _ => return None,
    };
    (id.len() == 11
        && id
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"_-".contains(&c)))
    .then_some(id)
}

/// The executable is operator-configured. Subprocesses receive only runtime environment variables.
pub(crate) fn command(configured: &str, extractors: &str) -> Command {
    let (program, args) = crate::ytdlp_parts(configured);
    let mut command = Command::new(program);
    command
        .args(args.split_whitespace())
        .env_clear()
        .envs(std::env::vars_os().filter(|(key, _)| {
            matches!(
                key.to_string_lossy().to_ascii_uppercase().as_str(),
                "PATH"
                    | "PATHEXT"
                    | "HOME"
                    | "USERPROFILE"
                    | "APPDATA"
                    | "LOCALAPPDATA"
                    | "SYSTEMROOT"
                    | "WINDIR"
                    | "TEMP"
                    | "TMP"
                    | "TMPDIR"
                    | "LANG"
                    | "LC_ALL"
                    | "LC_CTYPE"
                    | "XDG_CONFIG_HOME"
                    | "XDG_CACHE_HOME"
                    | "SSL_CERT_FILE"
                    | "SSL_CERT_DIR"
                    | "DENO_DIR"
                    | "VIRTUAL_ENV"
            )
        }))
        .stdin(Stdio::null())
        .args(["--use-extractors", extractors, "--socket-timeout", "15"]);
    command
}
