use crate::models::{EncounterHistory, SavedEncounter};
use base64::Engine;
use reqwest::Client;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};
use tokio::fs;

pub struct DiskCache {
    cache_dir: PathBuf,
    data_dir: PathBuf,
    http: Client,
}

impl DiskCache {
    pub fn new(app: &AppHandle) -> Self {
        let cache_dir = app
            .path()
            .app_cache_dir()
            .unwrap_or_else(|_| PathBuf::from(".cache"));
        let data_dir = app
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| PathBuf::from(".data"));

        let http = Client::builder()
            .user_agent("HowToValorant/1.0")
            .build()
            .unwrap_or_else(|_| Client::new());

        Self {
            cache_dir,
            data_dir,
            http,
        }
    }

    pub async fn ensure_dirs(&self) {
        let _ = fs::create_dir_all(self.cache_dir.join("json")).await;
        let _ = fs::create_dir_all(self.cache_dir.join("images")).await;
        let _ = fs::create_dir_all(&self.data_dir).await;
    }

    pub async fn read_json_cache(&self, name: &str, max_age_secs: u64) -> Option<serde_json::Value> {
        let path = self.cache_dir.join("json").join(format!("{name}.json"));
        let meta = fs::metadata(&path).await.ok()?;
        let modified = meta.modified().ok()?;
        let age = modified.elapsed().ok()?.as_secs();
        if age > max_age_secs {
            return None;
        }
        let raw = fs::read_to_string(&path).await.ok()?;
        serde_json::from_str(&raw).ok()
    }

    pub async fn write_json_cache(&self, name: &str, value: &serde_json::Value) {
        self.ensure_dirs().await;
        let path = self.cache_dir.join("json").join(format!("{name}.json"));
        if let Ok(raw) = serde_json::to_string(value) {
            let _ = fs::write(path, raw).await;
        }
    }

    /// Downloads an image from valorant-api.com into app_cache_dir/images and returns a data URI
    /// so WebView renders cached assets instantaneously offline without bundling images in the binary.
    pub async fn get_or_fetch_image_data_uri(&self, url: &str) -> Result<String, String> {
        if url.is_empty() || !url.starts_with("https://") {
            return Err("Invalid asset URL".to_string());
        }
        self.ensure_dirs().await;
        let key = sanitize_filename(url);
        let path = self.cache_dir.join("images").join(format!("{key}.png"));

        if Path::new(&path).exists() {
            if let Ok(bytes) = fs::read(&path).await {
                if !bytes.is_empty() {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
                    return Ok(format!("data:image/png;base64,{b64}"));
                }
            }
        }

        let resp = self
            .http
            .get(url)
            .send()
            .await
            .map_err(|e| e.to_string())?;

        if !resp.status().is_success() {
            return Err(format!("HTTP {}", resp.status()));
        }

        let bytes = resp.bytes().await.map_err(|e| e.to_string())?;
        let _ = fs::write(&path, &bytes).await;
        let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
        Ok(format!("data:image/png;base64,{b64}"))
    }

    pub async fn clear_image_cache(&self) -> Result<(), String> {
        let img_dir = self.cache_dir.join("images");
        if img_dir.exists() {
            fs::remove_dir_all(&img_dir)
                .await
                .map_err(|e| e.to_string())?;
            fs::create_dir_all(&img_dir)
                .await
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub async fn read_encounters(&self) -> EncounterHistory {
        let path = self.data_dir.join("encounters.json");
        let Ok(raw) = fs::read_to_string(path).await else {
            return EncounterHistory::new();
        };
        serde_json::from_str(&raw).unwrap_or_default()
    }

    pub async fn append_encounters(&self, updates: Vec<(String, SavedEncounter)>) {
        self.ensure_dirs().await;
        let mut history = self.read_encounters().await;
        for (puuid, item) in updates {
            let entry = history.entry(puuid).or_default();
            if !entry.iter().any(|e| e.match_id == item.match_id) {
                entry.push(item);
            }
        }
        let path = self.data_dir.join("encounters.json");
        if let Ok(raw) = serde_json::to_string(&history) {
            let _ = fs::write(path, raw).await;
        }
    }
}

fn sanitize_filename(input: &str) -> String {
    let mut hash: u64 = 14695981039346656037;
    for b in input.as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(1099511628211);
    }
    format!("{hash:016x}")
}
