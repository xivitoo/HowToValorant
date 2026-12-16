use crate::riot::client::RiotClient;
use reqwest::Method;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone, Default)]
pub struct PlayerRecentStats {
    pub kd: Option<f64>,
    pub hs_percent: Option<u32>,
    pub earned_rr: Option<i32>,
    pub afk_penalty: Option<i32>,
}

pub struct StatsService {
    match_details_cache: Arc<RwLock<HashMap<String, Value>>>,
}

impl StatsService {
    pub fn new() -> Self {
        Self {
            match_details_cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub async fn clear_cache(&self) {
        self.match_details_cache.write().await.clear();
    }

    async fn get_match_details_cached(&self, riot: &RiotClient, match_id: &str) -> Option<Value> {
        if let Some(cached) = self.match_details_cache.read().await.get(match_id).cloned() {
            return Some(cached);
        }
        let endpoint = format!("/match-details/v1/matches/{match_id}");
        let (status, val) = riot.fetch_remote("pd", &endpoint, Method::GET, None).await.ok()?;
        if !status.is_success() {
            return None;
        }
        self.match_details_cache
            .write()
            .await
            .insert(match_id.to_string(), val.clone());
        Some(val)
    }

    pub async fn get_player_stats(&self, riot: &RiotClient, puuid: &str) -> PlayerRecentStats {
        let endpoint = format!(
            "/mmr/v1/players/{puuid}/competitiveupdates?startIndex=0&endIndex=1&queue=competitive"
        );
        let Ok((status, updates_val)) = riot.fetch_remote("pd", &endpoint, Method::GET, None).await else {
            return PlayerRecentStats::default();
        };
        if !status.is_success() {
            return PlayerRecentStats::default();
        }

        let Some(first_match) = updates_val
            .get("Matches")
            .and_then(|m| m.as_array())
            .and_then(|arr| arr.first())
        else {
            return PlayerRecentStats::default();
        };

        let earned_rr = first_match
            .get("RankedRatingEarned")
            .and_then(|v| v.as_i64())
            .map(|n| n as i32);
        let afk_penalty = first_match
            .get("AFKPenalty")
            .and_then(|v| v.as_i64())
            .map(|n| n as i32);

        let Some(match_id) = first_match.get("MatchID").and_then(|v| v.as_str()) else {
            return PlayerRecentStats {
                earned_rr,
                afk_penalty,
                ..Default::default()
            };
        };

        let Some(match_data) = self.get_match_details_cached(riot, match_id).await else {
            return PlayerRecentStats {
                earned_rr,
                afk_penalty,
                ..Default::default()
            };
        };

        let mut total_hits: u64 = 0;
        let mut total_headshots: u64 = 0;

        if let Some(rounds) = match_data.get("roundResults").and_then(|r| r.as_array()) {
            for round in rounds {
                if let Some(p_stats) = round.get("playerStats").and_then(|p| p.as_array()) {
                    for ps in p_stats {
                        if ps.get("subject").and_then(|s| s.as_str()) == Some(puuid) {
                            if let Some(damages) = ps.get("damage").and_then(|d| d.as_array()) {
                                for d in damages {
                                    let leg = d.get("legshots").and_then(|v| v.as_u64()).unwrap_or(0);
                                    let body = d.get("bodyshots").and_then(|v| v.as_u64()).unwrap_or(0);
                                    let head = d.get("headshots").and_then(|v| v.as_u64()).unwrap_or(0);
                                    total_hits += leg + body + head;
                                    total_headshots += head;
                                }
                            }
                        }
                    }
                }
            }
        }

        let mut kills: f64 = 0.0;
        let mut deaths: f64 = 0.0;
        if let Some(players) = match_data.get("players").and_then(|p| p.as_array()) {
            for p in players {
                if p.get("subject").and_then(|s| s.as_str()) == Some(puuid) {
                    if let Some(st) = p.get("stats") {
                        kills = st.get("kills").and_then(|v| v.as_f64()).unwrap_or(0.0);
                        deaths = st.get("deaths").and_then(|v| v.as_f64()).unwrap_or(0.0);
                    }
                    break;
                }
            }
        }

        let kd = if deaths > 0.0 {
            Some(((kills / deaths) * 100.0).round() / 100.0)
        } else {
            Some(kills)
        };

        let hs_percent = if total_hits > 0 {
            Some(((total_headshots as f64 / total_hits as f64) * 100.0).round() as u32)
        } else {
            None
        };

        PlayerRecentStats {
            kd,
            hs_percent,
            earned_rr,
            afk_penalty,
        }
    }
}
