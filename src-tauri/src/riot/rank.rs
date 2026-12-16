use crate::riot::client::RiotClient;
use crate::riot::constants::BEFORE_ASCENDANT_SEASONS;
use crate::riot::content::ContentRegistry;
use reqwest::Method;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone)]
pub struct PlayerRankData {
    pub rank_tier: u32,
    pub rr: u32,
    pub leaderboard: u32,
    pub peak_rank_tier: u32,
    pub peak_rank_act: String,
    pub previous_rank_tier: u32,
    pub win_rate: Option<u32>,
    pub games_count: u32,
}

impl Default for PlayerRankData {
    fn default() -> Self {
        Self {
            rank_tier: 0,
            rr: 0,
            leaderboard: 0,
            peak_rank_tier: 0,
            peak_rank_act: String::new(),
            previous_rank_tier: 0,
            win_rate: None,
            games_count: 0,
        }
    }
}

pub struct RankService {
    cache: Arc<RwLock<HashMap<String, Value>>>,
}

impl RankService {
    pub fn new() -> Self {
        Self {
            cache: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub async fn clear_cache(&self) {
        self.cache.write().await.clear();
    }

    async fn fetch_mmr(&self, riot: &RiotClient, puuid: &str) -> Option<Value> {
        if let Some(cached) = self.cache.read().await.get(puuid).cloned() {
            return Some(cached);
        }
        let endpoint = format!("/mmr/v1/players/{puuid}");
        let (status, val) = riot.fetch_remote("pd", &endpoint, Method::GET, None).await.ok()?;
        if !status.is_success() {
            return None;
        }
        self.cache.write().await.insert(puuid.to_string(), val.clone());
        Some(val)
    }

    pub async fn get_player_rank(
        &self,
        riot: &RiotClient,
        content: &ContentRegistry,
        puuid: &str,
        season_id: Option<&str>,
        previous_season_id: Option<&str>,
    ) -> PlayerRankData {
        let Some(mmr) = self.fetch_mmr(riot, puuid).await else {
            return PlayerRankData::default();
        };

        let Some(seasons_map) = mmr
            .get("QueueSkills")
            .and_then(|q| q.get("competitive"))
            .and_then(|c| c.get("SeasonalInfoBySeasonID"))
            .and_then(|s| s.as_object())
        else {
            return PlayerRankData::default();
        };

        let mut out = PlayerRankData::default();

        if let Some(sid) = season_id {
            if let Some(cur) = seasons_map.get(sid) {
                let raw_tier = cur
                    .get("CompetitiveTier")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32;
                let rr = cur
                    .get("RankedRating")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32;
                let lb = cur
                    .get("LeaderboardRank")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32;

                if raw_tier >= 21 {
                    out.rank_tier = raw_tier;
                    out.rr = rr;
                    out.leaderboard = lb;
                } else if raw_tier > 2 {
                    out.rank_tier = raw_tier;
                    out.rr = rr;
                }

                let wins = cur
                    .get("NumberOfWinsWithPlacements")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32;
                let games = cur
                    .get("NumberOfGames")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32;
                out.games_count = games;
                if games > 0 {
                    out.win_rate = Some((wins * 100) / games);
                }
            }
        }

        if let Some(prev_sid) = previous_season_id {
            if let Some(prev) = seasons_map.get(prev_sid) {
                let raw_prev = prev
                    .get("CompetitiveTier")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32;
                if raw_prev > 2 {
                    out.previous_rank_tier = raw_prev;
                }
            }
        }

        let mut max_rank = out.rank_tier;
        let mut max_rank_season = season_id.unwrap_or("").to_string();

        for (sid, sdata) in seasons_map {
            if let Some(wins_by_tier) = sdata.get("WinsByTier").and_then(|w| w.as_object()) {
                let is_before_ascendant = BEFORE_ASCENDANT_SEASONS
                    .iter()
                    .any(|s| s.eq_ignore_ascii_case(sid));
                for tier_key in wins_by_tier.keys() {
                    if let Ok(mut tier_val) = tier_key.parse::<u32>() {
                        if is_before_ascendant && tier_val > 20 {
                            tier_val += 3;
                        }
                        if tier_val > max_rank {
                            max_rank = tier_val;
                            max_rank_season = sid.clone();
                        }
                    }
                }
            }
        }

        out.peak_rank_tier = max_rank;
        out.peak_rank_act = content.format_peak_act_label(&max_rank_season);
        out
    }
}
