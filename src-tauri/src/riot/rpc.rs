use crate::riot::presences::DecodedPresence;
use discord_rich_presence::{activity, DiscordIpc, DiscordIpcClient};
use std::sync::{Arc, Mutex};

const DISCORD_CLIENT_ID: &str = "1012402211134910546";

#[derive(Clone)]
pub struct DiscordRpcManager {
    client: Arc<Mutex<Option<DiscordIpcClient>>>,
    enabled: Arc<Mutex<bool>>,
}

impl DiscordRpcManager {
    pub fn new(enabled: bool) -> Self {
        Self {
            client: Arc::new(Mutex::new(None)),
            enabled: Arc::new(Mutex::new(enabled)),
        }
    }

    pub fn set_enabled(&self, enabled: bool) {
        if let Ok(mut flag) = self.enabled.lock() {
            *flag = enabled;
        }
        if !enabled {
            if let Ok(mut guard) = self.client.lock() {
                if let Some(mut c) = guard.take() {
                    let _ = c.close();
                }
            }
        }
    }

    pub fn update_presence(
        &self,
        presence: &DecodedPresence,
        map_name: Option<&str>,
        gamemode: &str,
        agent_name: Option<&str>,
        rank_tier: Option<u32>,
        rank_label: Option<&str>,
    ) {
        let is_enabled = self.enabled.lock().map(|g| *g).unwrap_or(false);
        if !is_enabled || !presence.is_valid {
            return;
        }

        let Some(state_str) = presence.session_loop_state.as_deref() else {
            return;
        };

        let mut guard = match self.client.lock() {
            Ok(g) => g,
            Err(_) => return,
        };

        if guard.is_none() {
            if let Ok(mut c) = DiscordIpcClient::new(DISCORD_CLIENT_ID) {
                if c.connect().is_ok() {
                    *guard = Some(c);
                }
            }
        }

        let Some(client) = guard.as_mut() else {
            return;
        };

        let party_line = format!(
            "In a Party ({} of {})",
            presence.party_size.max(1),
            presence.max_party_size.max(1)
        );

        let (details, large_image, large_text, small_image, small_text) = match state_str {
            "INGAME" => {
                let details = format!(
                    "{gamemode} // {} - {}",
                    presence.ally_score, presence.enemy_score
                );
                let map_img = map_name.map(|m| format!("splash_{}_square", m.to_lowercase()));
                let agent_img = agent_name.map(|a| a.to_lowercase().replace('/', ""));
                (
                    details,
                    map_img,
                    map_name.map(|s| s.to_string()),
                    agent_img,
                    agent_name.map(|s| s.to_string()),
                )
            }
            "PREGAME" => {
                let details = format!("Agent Select - {gamemode}");
                let map_img = map_name.map(|m| format!("splash_{}_square", m.to_lowercase()));
                (
                    details,
                    map_img,
                    map_name.map(|s| s.to_string()),
                    rank_tier.map(|t| t.to_string()),
                    rank_label.map(|s| s.to_string()),
                )
            }
            _ => {
                let access = if presence.party_accessibility == "OPEN" {
                    "Open Party"
                } else {
                    "Closed Party"
                };
                let details = format!("Lobby - {gamemode} ({access})");
                (
                    details,
                    Some(if presence.is_idle {
                        "game_icon_yellow".to_string()
                    } else {
                        "game_icon".to_string()
                    }),
                    Some("VALORANT".to_string()),
                    rank_tier.map(|t| t.to_string()),
                    rank_label.map(|s| s.to_string()),
                )
            }
        };

        let mut assets = activity::Assets::new();
        if let Some(ref li) = large_image {
            assets = assets.large_image(li);
        }
        if let Some(ref lt) = large_text {
            assets = assets.large_text(lt);
        }
        if let Some(ref si) = small_image {
            assets = assets.small_image(si);
        }
        if let Some(ref st) = small_text {
            assets = assets.small_text(st);
        }

        let payload = activity::Activity::new()
            .state(&party_line)
            .details(&details)
            .assets(assets);

        if client.set_activity(payload).is_err() {
            let _ = client.close();
            *guard = None;
        }
    }
}
