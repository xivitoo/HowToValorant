use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum GameState {
    Disconnected,
    Menus,
    Pregame,
    Ingame,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WeaponSkinInfo {
    pub weapon_uuid: String,
    pub weapon_name: String,
    pub skin_uuid: String,
    pub skin_name: String,
    pub tier_uuid: Option<String>,
    pub tier_color: Option<String>,
    pub display_icon: Option<String>,
    pub buddy_icon: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviouslyPlayedInfo {
    pub times: u32,
    pub last_agent: String,
    pub seconds_ago: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerRow {
    pub puuid: String,
    pub name: String,
    pub display_name: String,
    pub incognito: bool,
    pub hide_level: bool,
    pub is_self: bool,
    pub is_ally_party: bool,
    pub party_group: u8,
    pub team_id: String,
    pub agent_id: String,
    pub agent_name: String,
    pub agent_role: Option<String>,
    pub agent_icon: Option<String>,
    pub selection_state: String,
    pub rank_tier: u32,
    pub rank_name: String,
    pub rank_icon: Option<String>,
    pub rr: u32,
    pub leaderboard: u32,
    pub peak_rank_tier: u32,
    pub peak_rank_name: String,
    pub peak_rank_icon: Option<String>,
    pub peak_rank_act: String,
    pub previous_rank_tier: u32,
    pub previous_rank_name: String,
    pub previous_rank_icon: Option<String>,
    pub win_rate: Option<u32>,
    pub games_count: u32,
    pub hs_percent: Option<u32>,
    pub kd: Option<f64>,
    pub earned_rr: Option<i32>,
    pub afk_penalty: Option<i32>,
    pub level: Option<u32>,
    pub player_card_url: Option<String>,
    pub title_text: Option<String>,
    pub featured_skin: Option<WeaponSkinInfo>,
    pub loadout_weapons: Vec<WeaponSkinInfo>,
    pub previously_played: Option<PreviouslyPlayedInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchStatePayload {
    pub state: GameState,
    pub match_id: Option<String>,
    pub map_name: Option<String>,
    pub map_splash: Option<String>,
    pub gamemode: String,
    pub queue_id: Option<String>,
    pub party_state: Option<String>,
    pub side: Option<String>,
    pub ally_score: Option<i64>,
    pub enemy_score: Option<i64>,
    pub server_id: Option<String>,
    pub ally_team_id: String,
    pub self_puuid: Option<String>,
    pub region: Option<String>,
    pub players: Vec<PlayerRow>,
    pub updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GameChatMessage {
    pub id: String,
    pub time: String,
    pub puuid: String,
    pub is_self: bool,
    pub channel: String,
    pub sender_name: String,
    pub agent_name: Option<String>,
    pub team_id: Option<String>,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionStatus {
    pub connected: bool,
    pub riot_client_running: bool,
    pub valorant_running: bool,
    pub state: GameState,
    pub region: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableColumnsConfig {
    pub skin: bool,
    pub rr: bool,
    pub earned_rr: bool,
    pub peak_rank: bool,
    pub previous_rank: bool,
    pub leaderboard: bool,
    pub headshot_percent: bool,
    pub winrate: bool,
    pub kd: bool,
    pub level: bool,
}

impl Default for TableColumnsConfig {
    fn default() -> Self {
        Self {
            skin: true,
            rr: true,
            earned_rr: true,
            peak_rank: true,
            previous_rank: false,
            leaderboard: true,
            headshot_percent: true,
            winrate: true,
            kd: true,
            level: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub featured_weapon: String,
    pub shortcut: String,
    pub overlay_opacity: f64,
    pub discord_rpc: bool,
    pub streamer_mode_protection: bool,
    pub hide_account_levels: bool,
    pub peak_rank_act: bool,
    pub short_ranks: bool,
    pub auto_hide_leaderboard: bool,
    pub last_played: bool,
    pub game_chat: bool,
    pub columns: TableColumnsConfig,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            featured_weapon: "Vandal".to_string(),
            shortcut: "Alt+V".to_string(),
            overlay_opacity: 0.88,
            discord_rpc: true,
            streamer_mode_protection: true,
            hide_account_levels: true,
            peak_rank_act: true,
            short_ranks: false,
            auto_hide_leaderboard: true,
            last_played: true,
            game_chat: true,
            columns: TableColumnsConfig::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SavedEncounter {
    pub name: String,
    pub agent: String,
    pub map: String,
    pub rank: u32,
    pub rr: u32,
    pub match_id: String,
    pub epoch: u64,
}

pub type EncounterHistory = HashMap<String, Vec<SavedEncounter>>;
