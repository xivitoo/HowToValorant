use crate::cache::DiskCache;
use crate::riot::client::RiotClient;
use reqwest::{Client, Method};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;

#[derive(Debug, Clone)]
pub struct AgentAsset {
    pub uuid: String,
    pub display_name: String,
    pub display_icon: String,
    pub role_name: Option<String>,
}

#[derive(Debug, Clone)]
pub struct MapAsset {
    pub map_url: String,
    pub display_name: String,
    pub splash: String,
}

#[derive(Debug, Clone)]
pub struct SkinMeta {
    pub uuid: String,
    pub display_name: String,
    pub tier_uuid: Option<String>,
    pub display_icon: Option<String>,
    pub chromas: HashMap<String, (Option<String>, Option<String>)>,
}

#[derive(Debug, Clone)]
pub struct WeaponMeta {
    pub uuid: String,
    pub display_name: String,
    pub default_icon: Option<String>,
    pub skins: HashMap<String, SkinMeta>,
}

#[derive(Debug, Clone)]
pub struct SeasonEntry {
    pub id: String,
    pub name: String,
    pub season_type: String,
    pub start_time: String,
    pub end_time: String,
    pub is_active: bool,
}

#[derive(Clone)]
pub struct ContentRegistry {
    http: Client,
    cache: Arc<DiskCache>,
    pub agents: HashMap<String, AgentAsset>,
    pub maps_by_url: HashMap<String, MapAsset>,
    pub rank_icons: HashMap<u32, String>,
    pub weapons: HashMap<String, WeaponMeta>,
    pub buddies: HashMap<String, String>,
    pub player_cards: HashMap<String, String>,
    pub titles: HashMap<String, String>,
    pub seasons: Vec<SeasonEntry>,
}

impl ContentRegistry {
    pub fn new(cache: Arc<DiskCache>) -> Self {
        let http = Client::builder()
            .user_agent("HowToValorant/1.0")
            .build()
            .unwrap_or_else(|_| Client::new());

        Self {
            http,
            cache,
            agents: HashMap::new(),
            maps_by_url: HashMap::new(),
            rank_icons: HashMap::new(),
            weapons: HashMap::new(),
            buddies: HashMap::new(),
            player_cards: HashMap::new(),
            titles: HashMap::new(),
            seasons: Vec::new(),
        }
    }

    async fn fetch_cached_api(&self, cache_key: &str, url: &str) -> Option<Value> {
        if let Some(cached) = self.cache.read_json_cache(cache_key, 86_400).await {
            return Some(cached);
        }
        let resp = self.http.get(url).send().await.ok()?;
        let val = resp.json::<Value>().await.ok()?;
        self.cache.write_json_cache(cache_key, &val).await;
        Some(val)
    }

    pub async fn sync_valorant_api(&mut self) {
        let (agents_v, maps_v, tiers_v, weapons_v, buddies_v, cards_v, titles_v) = tokio::join!(
            self.fetch_cached_api(
                "agents",
                "https://valorant-api.com/v1/agents?isPlayableCharacter=true"
            ),
            self.fetch_cached_api("maps", "https://valorant-api.com/v1/maps"),
            self.fetch_cached_api(
                "competitivetiers",
                "https://valorant-api.com/v1/competitivetiers"
            ),
            self.fetch_cached_api("weapons", "https://valorant-api.com/v1/weapons"),
            self.fetch_cached_api("buddies", "https://valorant-api.com/v1/buddies"),
            self.fetch_cached_api("playercards", "https://valorant-api.com/v1/playercards"),
            self.fetch_cached_api("playertitles", "https://valorant-api.com/v1/playertitles"),
        );

        if let Some(v) = agents_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            for a in v {
                let uuid = a.get("uuid").and_then(|x| x.as_str()).unwrap_or("").to_lowercase();
                if uuid.is_empty() {
                    continue;
                }
                let display_name = a.get("displayName").and_then(|x| x.as_str()).unwrap_or("Unknown").to_string();
                let display_icon = a.get("displayIcon").and_then(|x| x.as_str()).unwrap_or("").to_string();
                let role_name = a
                    .get("role")
                    .and_then(|r| r.get("displayName"))
                    .and_then(|x| x.as_str())
                    .map(|s| s.to_string());
                self.agents.insert(
                    uuid.clone(),
                    AgentAsset {
                        uuid,
                        display_name,
                        display_icon,
                        role_name,
                    },
                );
            }
        }

        if let Some(v) = maps_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            for m in v {
                let map_url = m.get("mapUrl").and_then(|x| x.as_str()).unwrap_or("").to_lowercase();
                if map_url.is_empty() {
                    continue;
                }
                let display_name = m.get("displayName").and_then(|x| x.as_str()).unwrap_or("").to_string();
                let splash = m.get("splash").and_then(|x| x.as_str()).unwrap_or("").to_string();
                self.maps_by_url.insert(
                    map_url.clone(),
                    MapAsset {
                        map_url,
                        display_name,
                        splash,
                    },
                );
            }
        }

        if let Some(episodes) = tiers_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            if let Some(latest) = episodes.last() {
                if let Some(tiers) = latest.get("tiers").and_then(|t| t.as_array()) {
                    for t in tiers {
                        if let (Some(tier), Some(icon)) = (
                            t.get("tier").and_then(|x| x.as_u64()),
                            t.get("smallIcon").and_then(|x| x.as_str()),
                        ) {
                            self.rank_icons.insert(tier as u32, icon.to_string());
                        }
                    }
                }
            }
        }

        if let Some(v) = weapons_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            for w in v {
                let uuid = w.get("uuid").and_then(|x| x.as_str()).unwrap_or("").to_lowercase();
                if uuid.is_empty() {
                    continue;
                }
                let display_name = w.get("displayName").and_then(|x| x.as_str()).unwrap_or("").to_string();
                let default_icon = w.get("displayIcon").and_then(|x| x.as_str()).map(|s| s.to_string());
                let mut skins_map = HashMap::new();

                if let Some(skins) = w.get("skins").and_then(|s| s.as_array()) {
                    for s in skins {
                        let s_uuid = s.get("uuid").and_then(|x| x.as_str()).unwrap_or("").to_lowercase();
                        let s_name = s.get("displayName").and_then(|x| x.as_str()).unwrap_or("").to_string();
                        let tier_uuid = s.get("contentTierUuid").and_then(|x| x.as_str()).map(|x| x.to_string());
                        let s_icon = s
                            .get("displayIcon")
                            .and_then(|x| x.as_str())
                            .or_else(|| {
                                s.get("levels")
                                    .and_then(|l| l.as_array())
                                    .and_then(|arr| arr.first())
                                    .and_then(|f| f.get("displayIcon"))
                                    .and_then(|x| x.as_str())
                            })
                            .map(|x| x.to_string());

                        let mut chromas = HashMap::new();
                        if let Some(ch_arr) = s.get("chromas").and_then(|c| c.as_array()) {
                            for c in ch_arr {
                                let c_uuid = c.get("uuid").and_then(|x| x.as_str()).unwrap_or("").to_lowercase();
                                let c_icon = c.get("displayIcon").and_then(|x| x.as_str()).map(|x| x.to_string());
                                let c_full = c.get("fullRender").and_then(|x| x.as_str()).map(|x| x.to_string());
                                chromas.insert(c_uuid, (c_icon, c_full));
                            }
                        }

                        skins_map.insert(
                            s_uuid.clone(),
                            SkinMeta {
                                uuid: s_uuid,
                                display_name: s_name,
                                tier_uuid,
                                display_icon: s_icon,
                                chromas,
                            },
                        );
                    }
                }

                self.weapons.insert(
                    uuid.clone(),
                    WeaponMeta {
                        uuid,
                        display_name,
                        default_icon,
                        skins: skins_map,
                    },
                );
            }
        }

        if let Some(v) = buddies_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            for b in v {
                if let (Some(u), Some(icon)) = (
                    b.get("uuid").and_then(|x| x.as_str()),
                    b.get("displayIcon").and_then(|x| x.as_str()),
                ) {
                    self.buddies.insert(u.to_lowercase(), icon.to_string());
                }
            }
        }

        if let Some(v) = cards_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            for c in v {
                if let (Some(u), Some(art)) = (
                    c.get("uuid").and_then(|x| x.as_str()),
                    c.get("largeArt").and_then(|x| x.as_str()),
                ) {
                    self.player_cards.insert(u.to_lowercase(), art.to_string());
                }
            }
        }

        if let Some(v) = titles_v.and_then(|j| j.get("data").and_then(|d| d.as_array()).cloned()) {
            for t in v {
                if let (Some(u), Some(text)) = (
                    t.get("uuid").and_then(|x| x.as_str()),
                    t.get("titleText").and_then(|x| x.as_str()),
                ) {
                    self.titles.insert(u.to_lowercase(), text.to_string());
                }
            }
        }
    }

    pub async fn fetch_riot_seasons(&mut self, riot: &RiotClient) -> Result<(), String> {
        let (_status, val) = riot
            .fetch_remote("shared", "/content-service/v3/content", Method::GET, None)
            .await?;

        let Some(seasons) = val.get("Seasons").and_then(|s| s.as_array()) else {
            return Err("Missing Seasons array".to_string());
        };

        self.seasons = seasons
            .iter()
            .map(|s| SeasonEntry {
                id: s.get("ID").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                name: s.get("Name").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                season_type: s.get("Type").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                start_time: s.get("StartTime").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                end_time: s.get("EndTime").and_then(|x| x.as_str()).unwrap_or("").to_string(),
                is_active: s.get("IsActive").and_then(|x| x.as_bool()).unwrap_or(false),
            })
            .collect();

        Ok(())
    }

    pub fn latest_season_id(&self) -> Option<String> {
        self.seasons
            .iter()
            .find(|s| s.is_active && s.season_type == "act")
            .map(|s| s.id.clone())
    }

    pub fn previous_season_id(&self) -> Option<String> {
        let current = self
            .seasons
            .iter()
            .find(|s| s.is_active && s.season_type == "act")?;
        self.seasons
            .iter()
            .find(|s| s.season_type == "act" && s.end_time == current.start_time)
            .map(|s| s.id.clone())
    }

    pub fn format_peak_act_label(&self, act_id: &str) -> String {
        if self.seasons.is_empty() || act_id.is_empty() {
            return String::new();
        }
        let mut current_episode: Option<&SeasonEntry> = self.seasons.first();
        let mut act_token: Option<String> = None;
        let mut ep_token: Option<String> = None;
        let mut found_act = false;

        for s in &self.seasons {
            if s.id.eq_ignore_ascii_case(act_id) {
                act_token = parse_season_number(&s.name);
                found_act = true;
            }
            if found_act && s.season_type == "episode" {
                if let Some(ep) = current_episode {
                    ep_token = parse_season_number(&ep.name);
                }
                break;
            }
            if s.season_type == "episode" {
                current_episode = Some(s);
            }
        }

        match (ep_token, act_token) {
            (Some(ep), Some(act)) => {
                if ep.chars().any(|c| c.is_alphabetic()) {
                    format!("{ep}a{act}")
                } else {
                    format!("e{ep}a{act}")
                }
            }
            _ => String::new(),
        }
    }
}

fn parse_season_number(name: &str) -> Option<String> {
    let number_part = name.split_whitespace().last()?;
    let has_alpha = number_part.chars().any(|c| c.is_alphabetic());
    let has_digit = number_part.chars().any(|c| c.is_ascii_digit());
    if has_alpha && has_digit {
        return Some(number_part.to_lowercase());
    }
    if name.starts_with("EPISODE") {
        if let Ok(n) = number_part.parse::<u32>() {
            return Some(n.to_string());
        }
        return roman_to_int(number_part).map(|n| n.to_string());
    }
    if name.starts_with("ACT") {
        if let Some(n) = roman_to_int(number_part) {
            return Some(n.to_string());
        }
        if let Ok(n) = number_part.parse::<u32>() {
            return Some(n.to_string());
        }
    }
    None
}

fn roman_to_int(roman: &str) -> Option<u32> {
    let mut total: i32 = 0;
    let mut prev: i32 = 0;
    for ch in roman.to_uppercase().chars().rev() {
        let val = match ch {
            'I' => 1,
            'V' => 5,
            'X' => 10,
            'L' => 50,
            'C' => 100,
            _ => return None,
        };
        if val < prev {
            total -= val;
        } else {
            total += val;
        }
        prev = val;
    }
    Some(total.max(0) as u32)
}
