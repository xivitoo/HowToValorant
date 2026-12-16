use base64::Engine;
use serde_json::Value;
use std::collections::HashMap;

#[derive(Debug, Clone)]
pub struct DecodedPresence {
    pub is_valid: bool,
    pub session_loop_state: Option<String>,
    pub match_map: String,
    pub queue_id: String,
    pub provisioning_flow: String,
    pub party_id: String,
    pub party_size: u32,
    pub max_party_size: u32,
    pub party_accessibility: String,
    pub party_state: String,
    pub account_level: u32,
    pub is_idle: bool,
    pub ally_score: i64,
    pub enemy_score: i64,
}

pub fn decode_private_presence(private_b64: &str) -> Option<DecodedPresence> {
    if private_b64.is_empty() || private_b64.contains('{') {
        return None;
    }
    let decoded_bytes = base64::engine::general_purpose::STANDARD
        .decode(private_b64)
        .ok()?;
    let json: Value = serde_json::from_slice(&decoded_bytes).ok()?;

    let is_valid = json.get("isValid").and_then(|v| v.as_bool()).unwrap_or(false);

    let (session_loop_state, match_map) = if let Some(mpd) = json.get("matchPresenceData") {
        (
            mpd.get("sessionLoopState")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string()),
            mpd.get("matchMap")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
        )
    } else {
        (
            json.get("sessionLoopState")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string()),
            json.get("matchMap")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
        )
    };

    let (party_id, party_size, max_party_size, party_accessibility, party_state) =
        if let Some(ppd) = json.get("partyPresenceData") {
            (
                ppd.get("partyId")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
                ppd.get("partySize")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32,
                ppd.get("maxPartySize")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32,
                ppd.get("partyAccessibility")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
                ppd.get("partyState")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
            )
        } else {
            (
                json.get("partyId")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
                json.get("partySize")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32,
                json.get("maxPartySize")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0) as u32,
                json.get("partyAccessibility")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
                json.get("partyState")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
            )
        };

    let account_level = if let Some(pld) = json.get("playerPresenceData") {
        pld.get("accountLevel")
            .and_then(|v| v.as_u64())
            .unwrap_or(0) as u32
    } else {
        json.get("accountLevel")
            .and_then(|v| v.as_u64())
            .unwrap_or(0) as u32
    };

    Some(DecodedPresence {
        is_valid,
        session_loop_state,
        match_map,
        queue_id: json
            .get("queueId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        provisioning_flow: json
            .get("provisioningFlow")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        party_id,
        party_size,
        max_party_size,
        party_accessibility,
        party_state,
        account_level,
        is_idle: json.get("isIdle").and_then(|v| v.as_bool()).unwrap_or(false),
        ally_score: json
            .get("partyOwnerMatchScoreAllyTeam")
            .and_then(|v| v.as_i64())
            .unwrap_or(0),
        enemy_score: json
            .get("partyOwnerMatchScoreEnemyTeam")
            .and_then(|v| v.as_i64())
            .unwrap_or(0),
    })
}

pub fn extract_self_presence(presences: &[Value], self_puuid: &str) -> Option<DecodedPresence> {
    for p in presences {
        if p.get("puuid").and_then(|v| v.as_str()) == Some(self_puuid) {
            if p.get("championId").is_some()
                || p.get("product").and_then(|v| v.as_str()) == Some("league_of_legends")
            {
                return None;
            }
            let priv_str = p.get("private").and_then(|v| v.as_str()).unwrap_or("");
            if priv_str.is_empty() {
                return None;
            }
            return decode_private_presence(priv_str);
        }
    }
    None
}

/// Groups match players by partyId (only parties with >= 2 players in the current lobby).
/// Returns map of puuid -> party_group (1..N).
pub fn compute_party_groups(presences: &[Value], game_puuids: &[String]) -> HashMap<String, u8> {
    let mut by_party: HashMap<String, Vec<String>> = HashMap::new();

    for p in presences {
        let Some(puuid) = p.get("puuid").and_then(|v| v.as_str()) else {
            continue;
        };
        if !game_puuids.iter().any(|id| id == puuid) {
            continue;
        }
        let Some(priv_str) = p.get("private").and_then(|v| v.as_str()) else {
            continue;
        };
        if let Some(decoded) = decode_private_presence(priv_str) {
            if decoded.is_valid && decoded.party_size > 1 && !decoded.party_id.is_empty() {
                by_party
                    .entry(decoded.party_id)
                    .or_default()
                    .push(puuid.to_string());
            }
        }
    }

    let mut result = HashMap::new();
    let mut group_idx = 1u8;
    for (_party_id, members) in by_party {
        if members.len() > 1 {
            for m in members {
                result.insert(m, group_idx);
            }
            group_idx = group_idx.saturating_add(1);
        }
    }
    result
}

pub fn get_self_party_members(presences: &[Value], self_puuid: &str) -> Vec<(String, u32)> {
    let Some(self_decoded) = extract_self_presence(presences, self_puuid) else {
        return Vec::new();
    };
    let mut members = vec![(self_puuid.to_string(), self_decoded.account_level)];
    if self_decoded.party_id.is_empty() {
        return members;
    }

    for p in presences {
        let Some(puuid) = p.get("puuid").and_then(|v| v.as_str()) else {
            continue;
        };
        if puuid == self_puuid {
            continue;
        }
        if let Some(priv_str) = p.get("private").and_then(|v| v.as_str()) {
            if let Some(decoded) = decode_private_presence(priv_str) {
                if decoded.is_valid && decoded.party_id == self_decoded.party_id {
                    members.push((puuid.to_string(), decoded.account_level));
                }
            }
        }
    }
    members
}
