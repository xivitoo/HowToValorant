use crate::riot::constants::{CLIENT_PLATFORM_B64, USER_AGENT};
use base64::Engine;
use reqwest::{header::HeaderMap, header::HeaderValue, Client, Method, StatusCode};
use serde_json::Value;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::fs;
use tokio::sync::RwLock;

#[derive(Debug, Clone)]
pub struct LockfileData {
    pub name: String,
    pub pid: String,
    pub port: u16,
    pub password: String,
    pub protocol: String,
}

#[derive(Debug, Clone)]
pub struct RiotHeaders {
    pub authorization: String,
    pub entitlements_jwt: String,
    pub client_version: String,
    pub puuid: String,
}

#[derive(Debug, Clone)]
pub struct RegionEndpoints {
    pub region: String,
    pub pd_url: String,
    pub glz_url: String,
}

#[derive(Clone)]
pub struct RiotClient {
    http: Client,
    pub lockfile: Arc<RwLock<Option<LockfileData>>>,
    pub endpoints: Arc<RwLock<Option<RegionEndpoints>>>,
    pub auth: Arc<RwLock<Option<RiotHeaders>>>,
}

impl RiotClient {
    pub fn new() -> Self {
        let http = Client::builder()
            .danger_accept_invalid_certs(true)
            .timeout(Duration::from_secs(12))
            .build()
            .expect("Failed to construct reqwest client");

        Self {
            http,
            lockfile: Arc::new(RwLock::new(None)),
            endpoints: Arc::new(RwLock::new(None)),
            auth: Arc::new(RwLock::new(None)),
        }
    }

    pub fn lockfile_path() -> Option<PathBuf> {
        let local_app_data = std::env::var_os("LOCALAPPDATA")?;
        Some(
            PathBuf::from(local_app_data)
                .join("Riot Games")
                .join("Riot Client")
                .join("Config")
                .join("lockfile"),
        )
    }

    pub fn shooter_log_path() -> Option<PathBuf> {
        let local_app_data = std::env::var_os("LOCALAPPDATA")?;
        Some(
            PathBuf::from(local_app_data)
                .join("VALORANT")
                .join("Saved")
                .join("Logs")
                .join("ShooterGame.log"),
        )
    }

    pub async fn read_lockfile(&self) -> Option<LockfileData> {
        let path = Self::lockfile_path()?;
        let raw = fs::read_to_string(path).await.ok()?;
        let parts: Vec<&str> = raw.trim().split(':').collect();
        if parts.len() < 5 {
            return None;
        }
        let port = parts[2].parse::<u16>().ok()?;
        let data = LockfileData {
            name: parts[0].to_string(),
            pid: parts[1].to_string(),
            port,
            password: parts[3].to_string(),
            protocol: parts[4].to_string(),
        };
        *self.lockfile.write().await = Some(data.clone());
        Some(data)
    }

    pub async fn read_region_and_version(&self) -> Option<(RegionEndpoints, String)> {
        let path = Self::shooter_log_path()?;
        let content = fs::read_to_string(path).await.ok()?;

        let mut pd_region: Option<String> = None;
        let mut glz_pair: Option<(String, String)> = None;
        let mut client_version: Option<String> = None;

        for line in content.lines() {
            if pd_region.is_none() {
                if let Some(idx) = line.find(".a.pvp.net/account-xp/v1/") {
                    let before = &line[..idx];
                    if let Some(dot) = before.rfind('.') {
                        pd_region = Some(before[dot + 1..].to_string());
                    }
                }
            }
            if glz_pair.is_none() {
                if let Some(idx) = line.find("https://glz-") {
                    let rest = &line[idx + "https://glz-".len()..];
                    let parts: Vec<&str> = rest.split('.').collect();
                    if parts.len() >= 2 {
                        glz_pair = Some((parts[0].to_string(), parts[1].to_string()));
                    }
                }
            }
            if client_version.is_none() {
                if let Some(idx) = line.find("CI server version: ") {
                    let ver = line[idx + "CI server version: ".len()..].trim();
                    if !ver.is_empty() {
                        client_version = Some(ver.to_string());
                    }
                }
            }
            if pd_region.is_some() && glz_pair.is_some() && client_version.is_some() {
                break;
            }
        }

        let raw_region = pd_region?;
        let (glz_shard, glz_region) = glz_pair?;

        let (region, pd_url, glz_url) = if raw_region == "pbe" {
            (
                "na".to_string(),
                "https://pd.na.a.pvp.net".to_string(),
                "https://glz-na-1.na.a.pvp.net".to_string(),
            )
        } else {
            (
                raw_region.clone(),
                format!("https://pd.{raw_region}.a.pvp.net"),
                format!("https://glz-{glz_shard}.{glz_region}.a.pvp.net"),
            )
        };

        let ver = match client_version {
            Some(v) => v,
            None => self.fetch_fallback_version().await.unwrap_or_default(),
        };

        let endpoints = RegionEndpoints {
            region,
            pd_url,
            glz_url,
        };
        *self.endpoints.write().await = Some(endpoints.clone());
        Some((endpoints, ver))
    }

    async fn fetch_fallback_version(&self) -> Option<String> {
        let resp = self
            .http
            .get("https://valorant-api.com/v1/version")
            .send()
            .await
            .ok()?
            .json::<Value>()
            .await
            .ok()?;
        resp.get("data")?
            .get("riotClientVersion")?
            .as_str()
            .map(|s| s.to_string())
    }

    pub async fn initialize_session(&self) -> Result<RiotHeaders, String> {
        let lockfile = self
            .read_lockfile()
            .await
            .ok_or_else(|| "Riot lockfile not found".to_string())?;
        let (_endpoints, client_version) = self
            .read_region_and_version()
            .await
            .ok_or_else(|| "Valorant ShooterGame.log not ready".to_string())?;

        self.refresh_entitlements(&lockfile, &client_version).await
    }

    pub async fn refresh_entitlements(
        &self,
        lockfile: &LockfileData,
        client_version: &str,
    ) -> Result<RiotHeaders, String> {
        let basic = base64::engine::general_purpose::STANDARD
            .encode(format!("riot:{}", lockfile.password));
        let url = format!("https://127.0.0.1:{}/entitlements/v1/token", lockfile.port);

        for _ in 0..8 {
            let resp = self
                .http
                .get(&url)
                .header("Authorization", format!("Basic {basic}"))
                .send()
                .await;

            match resp {
                Ok(r) => {
                    if let Ok(json) = r.json::<Value>().await {
                        if let Some(msg) = json.get("message").and_then(|v| v.as_str()) {
                            if msg == "Entitlements token is not ready yet"
                                || msg == "Invalid URI format"
                            {
                                tokio::time::sleep(Duration::from_secs(1)).await;
                                continue;
                            }
                        }

                        let access_token = json
                            .get("accessToken")
                            .and_then(|v| v.as_str())
                            .ok_or_else(|| "Missing accessToken".to_string())?;
                        let token = json
                            .get("token")
                            .and_then(|v| v.as_str())
                            .ok_or_else(|| "Missing entitlements token".to_string())?;
                        let puuid = json
                            .get("subject")
                            .and_then(|v| v.as_str())
                            .ok_or_else(|| "Missing subject puuid".to_string())?;

                        let headers = RiotHeaders {
                            authorization: format!("Bearer {access_token}"),
                            entitlements_jwt: token.to_string(),
                            client_version: client_version.to_string(),
                            puuid: puuid.to_string(),
                        };
                        *self.auth.write().await = Some(headers.clone());
                        return Ok(headers);
                    }
                }
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(1)).await;
                }
            }
        }

        Err("Failed to retrieve Riot entitlements token".to_string())
    }

    pub async fn invalidate_auth(&self) {
        *self.auth.write().await = None;
    }

    async fn build_riot_headers(&self) -> Result<HeaderMap, String> {
        let existing = self.auth.read().await.clone();
        let auth = match existing {
            Some(a) => a,
            None => self.initialize_session().await?,
        };

        let mut map = HeaderMap::new();
        map.insert(
            "Authorization",
            HeaderValue::from_str(&auth.authorization).map_err(|e| e.to_string())?,
        );
        map.insert(
            "X-Riot-Entitlements-JWT",
            HeaderValue::from_str(&auth.entitlements_jwt).map_err(|e| e.to_string())?,
        );
        map.insert(
            "X-Riot-ClientPlatform",
            HeaderValue::from_static(CLIENT_PLATFORM_B64),
        );
        map.insert(
            "X-Riot-ClientVersion",
            HeaderValue::from_str(&auth.client_version).map_err(|e| e.to_string())?,
        );
        map.insert("User-Agent", HeaderValue::from_static(USER_AGENT));
        Ok(map)
    }

    pub async fn fetch_local(&self, endpoint: &str) -> Result<Value, String> {
        let lockfile = self
            .lockfile
            .read()
            .await
            .clone()
            .or(self.read_lockfile().await)
            .ok_or_else(|| "Lockfile missing".to_string())?;

        let basic = base64::engine::general_purpose::STANDARD
            .encode(format!("riot:{}", lockfile.password));
        let url = format!("https://127.0.0.1:{}{}", lockfile.port, endpoint);

        for _ in 0..3 {
            let resp = self
                .http
                .get(&url)
                .header("Authorization", format!("Basic {basic}"))
                .send()
                .await;

            if let Ok(r) = resp {
                if r.status() == StatusCode::OK {
                    if let Ok(json) = r.json::<Value>().await {
                        if json.get("errorCode").and_then(|v| v.as_str()) != Some("RPC_ERROR") {
                            return Ok(json);
                        }
                    }
                }
            }
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
        Err(format!("Failed local request: {endpoint}"))
    }

    pub async fn fetch_remote(
        &self,
        url_type: &str,
        endpoint: &str,
        method: Method,
        body: Option<Value>,
    ) -> Result<(StatusCode, Value), String> {
        let mut backoff_secs = 5u64;

        for attempt in 0..4 {
            let endpoints = self
                .endpoints
                .read()
                .await
                .clone()
                .ok_or_else(|| "Region endpoints not initialized".to_string())?;

            let url = match url_type {
                "pd" => format!("{}{}", endpoints.pd_url, endpoint),
                "glz" => format!("{}{}", endpoints.glz_url, endpoint),
                "shared" => format!("https://shared.{}.a.pvp.net{}", endpoints.region, endpoint),
                "custom" => endpoint.to_string(),
                _ => return Err(format!("Unsupported url_type: {url_type}")),
            };

            let headers = self.build_riot_headers().await?;
            let mut req = self.http.request(method.clone(), &url).headers(headers);
            if let Some(ref payload) = body {
                req = req.json(payload);
            }

            let resp = req.send().await.map_err(|e| e.to_string())?;
            let status = resp.status();

            if status == StatusCode::NOT_FOUND {
                let val = resp.json::<Value>().await.unwrap_or(Value::Null);
                return Ok((status, val));
            }

            let val = resp.json::<Value>().await.unwrap_or(Value::Null);

            if val.get("errorCode").and_then(|v| v.as_str()) == Some("BAD_CLAIMS") {
                self.invalidate_auth().await;
                continue;
            }

            if status.is_success() {
                return Ok((status, val));
            }

            if status == StatusCode::TOO_MANY_REQUESTS || attempt < 2 {
                tokio::time::sleep(Duration::from_secs(backoff_secs)).await;
                backoff_secs += 5;
                self.invalidate_auth().await;
                continue;
            }

            return Ok((status, val));
        }

        Err(format!("Max retries reached for {endpoint}"))
    }

    pub async fn self_puuid(&self) -> Option<String> {
        self.auth.read().await.as_ref().map(|a| a.puuid.clone())
    }

    pub async fn region_name(&self) -> Option<String> {
        self.endpoints.read().await.as_ref().map(|e| e.region.clone())
    }
}
