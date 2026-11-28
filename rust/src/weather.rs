//! Open-Meteo и фоны для мини-приложения «Погода».

use crate::Error;
use reqwest::{header, Client, RequestBuilder, Response};
use serde_json::{json, Value};
use std::sync::LazyLock;
use std::time::Duration;

const GEOCODING_URL: &str = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL: &str = "https://api.open-meteo.com/v1/forecast";
const JSON_LIMIT: usize = 256 * 1024;
const SCENE_LIMIT: usize = 8 * 1024 * 1024;

// Идентификаторы из интерфейса и пути к тем же снимкам в CDN Unsplash.
const SCENE_PHOTOS: &[(&str, &str)] = &[
    ("r6AEiIVTSQk", "photo-1760132562597-dd9c467cd9cf"),
    ("LcP4sM9SjpI", "photo-1789523381481-aee0be1c92fb"),
    ("cyuCLOp2LWo", "photo-1696875583266-db2e667292f6"),
    ("L95xDkSSuWw", "photo-1488866022504-f2584929ca5f"),
    ("2rKu-Bs9JnE", "photo-1780795353482-f66e1a8ee9ef"),
    ("krqX8F0voAE", "photo-1783061962529-9a32309007ff"),
    ("wItftxG98s8", "photo-1737239157662-c7f7e604d835"),
    ("R9wiKs0USP8", "photo-1761856900970-035cb12fa374"),
    ("98mac9dxVfM", "photo-1750600862513-3b2cd722e296"),
    ("P9buz4Nq2uM", "photo-1757189970185-f63cc1ecff10"),
    ("VNhb6ecuMZc", "photo-1777477831994-b9618dba41b8"),
    ("L8p9qMMiCWs", "photo-1770287691979-6b8ec41f5331"),
    ("y40yp7zfK1Q", "photo-1762564048357-ff646222964e"),
    ("n6ENxJilEK8", "photo-1759478439124-c63f4f2ddbb5"),
];

static SCENE_CLIENT: LazyLock<Result<Client, reqwest::Error>> = LazyLock::new(|| {
    Client::builder()
        .timeout(Duration::from_secs(8))
        .redirect(reqwest::redirect::Policy::none())
        .build()
});

async fn read_body(mut response: Response, limit: usize) -> Result<Vec<u8>, Error> {
    if response
        .content_length()
        .is_some_and(|size| size > limit as u64)
    {
        return Err("Weather response exceeds size limit".into());
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        if chunk.len() > limit - bytes.len() {
            return Err("Weather response exceeds size limit".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

async fn get_json(request: RequestBuilder) -> Result<Value, Error> {
    let response = request
        .timeout(Duration::from_secs(10))
        .send()
        .await?
        .error_for_status()?;
    Ok(serde_json::from_slice(
        &read_body(response, JSON_LIMIT).await?,
    )?)
}

pub async fn search(client: &Client, name: &str) -> Result<Value, Error> {
    let name = name.trim();
    if name.chars().take(2).count() < 2 {
        return Ok(json!({}));
    }
    let query = [
        ("name", name),
        ("count", "6"),
        ("language", "ru"),
        ("format", "json"),
    ];
    let result = get_json(client.get(GEOCODING_URL).query(&query)).await?;
    Ok(normalize_search_result(result))
}

fn normalize_search_result(result: Value) -> Value {
    // Open-Meteo может вернуть только время выполнения запроса.
    match result["results"].as_array() {
        Some(places) if !places.is_empty() => result,
        _ => json!({}),
    }
}

pub async fn forecast(client: &Client, latitude: f64, longitude: f64) -> Result<Value, Error> {
    let latitude = latitude.to_string();
    let longitude = longitude.to_string();
    let query = [
        ("latitude", latitude.as_str()),
        ("longitude", longitude.as_str()),
        ("current", "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m"),
        ("hourly", "temperature_2m,precipitation_probability,weather_code,is_day"),
        ("daily", "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset"),
        ("timezone", "auto"),
        ("forecast_days", "7"),
    ];
    get_json(client.get(FORECAST_URL).query(&query)).await
}

fn scene_url(id: &str, width: u16) -> Option<String> {
    let (_, photo) = SCENE_PHOTOS.iter().find(|(scene_id, _)| *scene_id == id)?;
    Some(format!(
        "https://images.unsplash.com/{photo}?w={width}&q=85&fm=jpg&crop=entropy&cs=srgb"
    ))
}

pub async fn scene(id: &str, width: u16) -> Result<Option<Vec<u8>>, Error> {
    let Some(url) = scene_url(id, width) else {
        return Ok(None);
    };
    let client = SCENE_CLIENT.as_ref().map_err(|error| error.to_string())?;
    let response = client.get(url).send().await?;
    if !response.status().is_success() {
        return Err(format!("Unsplash returned {}", response.status()).into());
    }
    let content_type = response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok());
    if content_type.and_then(|value| value.split(';').next()) != Some("image/jpeg") {
        return Err("Unsplash did not return a JPEG image".into());
    }
    Ok(Some(read_body(response, SCENE_LIMIT).await?))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn geocoding_keeps_raw_matches_and_uses_an_empty_object_for_no_matches() {
        let found = json!({
            "results": [{"name": "Москва", "latitude": 55.75, "longitude": 37.62, "country": "Россия"}],
            "generationtime_ms": 0.2,
        });
        assert_eq!(normalize_search_result(found.clone()), found);
        assert_eq!(
            normalize_search_result(json!({"generationtime_ms": 0.1})),
            json!({})
        );
        assert_eq!(normalize_search_result(json!({"results": []})), json!({}));
    }

    #[test]
    fn scene_urls_map_prototype_ids_to_fixed_cdn_photos() {
        assert_eq!(
            scene_url("LcP4sM9SjpI", 1400).as_deref(),
            Some("https://images.unsplash.com/photo-1789523381481-aee0be1c92fb?w=1400&q=85&fm=jpg&crop=entropy&cs=srgb"),
        );
        for id in [
            "https://images.unsplash.com/photo-123",
            "../LcP4sM9SjpI",
            "LcP4sM9SjpI?x=1",
            "xxxxxxxxxxx",
        ] {
            assert!(scene_url(id, 2200).is_none(), "Accepted {id}");
        }
    }

    #[tokio::test]
    #[ignore = "requires Open-Meteo and the Unsplash CDN"]
    async fn weather_live() {
        let client = Client::new();
        let results = search(&client, "Berlin, Germany").await.unwrap();
        let city = &results["results"][0];
        let data = forecast(
            &client,
            city["latitude"].as_f64().unwrap(),
            city["longitude"].as_f64().unwrap(),
        ).await.unwrap();
        assert_eq!(data["timezone"], "Europe/Berlin");
        assert_eq!(data["daily"]["time"].as_array().unwrap().len(), 7);
        assert_eq!(data["hourly"]["time"].as_array().unwrap().len(), 168);
        assert!(data["current"]["temperature_2m"].is_number());
        let picture = scene("LcP4sM9SjpI", 1400).await.unwrap().unwrap();
        assert!(picture.starts_with(&[0xff, 0xd8, 0xff]));
    }
}
