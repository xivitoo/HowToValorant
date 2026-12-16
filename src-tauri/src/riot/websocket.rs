use crate::cache::DiskCache;
use crate::models::{
    AppSettings, ConnectionStatus, GameChatMessage, GameState, MatchStatePayload, PlayerRow,
    PreviouslyPlayedInfo, SavedEncounter, WeaponSkinInfo,
};
use crate::riot::client::RiotClient;
use crate::riot::constants::{gamemode_name, rank_name};
use crate::riot::content::ContentRegistry;
use crate::riot::loadouts::parse_loadouts_by_subject;
use crate::riot::presences::{
    compute_party_groups, decode_private_presence, extract_self_presence, get_self_party_members,
};
use crate::riot::rank::{PlayerRankData, RankService};
use crate::riot::rpc::DiscordRpcManager;
use crate::riot::stats::{PlayerRecentStats, StatsService};
use base64::Engine;
use futures_util::{future::join_all, SinkExt, StreamExt};
use reqwest::Method;
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::pki_types::{CertificateDer, ServerName, UnixTime};
use rustls::{ClientConfig, DigitallySignedStruct, SignatureScheme};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tokio::sync::{Notify, RwLock};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{connect_async_tls_with_config, Connector};

#[derive(Debug)]
struct LocalSelfSignedVerifier;

impl ServerCertVerifier for LocalSelfSignedVerifier {
    fn verify_server_cert(
        &self,
        _end_entity: &CertificateDer<'_>,
        _intermediates: &[CertificateDer<'_>],
        _server_name: &ServerName<'_>,
        _ocsp_response: &[u8],
        _now: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        Ok(ServerCertVerified::assertion())
    }

    fn verify_tls12_signature(
        &self,
        _message: &[u8],
        _cert: &CertificateDer<'_>,
        _dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        Ok(HandshakeSignatureValid::assertion())
    }

    fn verify_tls13_signature(
        &self,
        _message: &[u8],
        _cert: &CertificateDer<'_>,
        _dss: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        Ok(HandshakeSignatureValid::assertion())
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        vec![
            SignatureScheme::RSA_PKCS1_SHA256,
            SignatureScheme::ECDSA_NISTP256_SHA256,
            SignatureScheme::RSA_PKCS1_SHA384,
            SignatureScheme::ECDSA_NISTP384_SHA384,
            SignatureScheme::RSA_PSS_SHA256,
            SignatureScheme::RSA_PSS_SHA384,
            SignatureScheme::ED25519,
        ]
    }
}

#[derive(Clone)]
struct CachedPlayerExtract {
    rank: PlayerRankData,
    stats: PlayerRecentStats,
}

fn compute_current_side(
    state: &GameState,
    ally_team_id: &str,
    queue_id: &str,
    ally_score: i64,
    enemy_score: i64,
) -> Option<String> {
    match state {
        GameState::Pregame => {
            if ally_team_id.eq_ignore_ascii_case("Red") {
                Some("ATTACK".to_string())
            } else if ally_team_id.eq_ignore_ascii_case("Blue") {
                Some("DEFENSE".to_string())
            } else {
                None
            }
        }
        GameState::Ingame => {
            if matches!(
                queue_id,
                "deathmatch" | "ggteam" | "hurm" | "snowball" | "onefa" | "valaram"
            ) {
                return None;
            }
            let total_rounds = (ally_score + enemy_score).max(0);
            let swapped = match queue_id {
                "swiftplay" => total_rounds >= 4,
                "spikerush" => total_rounds >= 3,
                _ => {
                    if total_rounds < 12 {
                        false
                    } else if total_rounds < 24 {
                        true
                    } else {
                        ((total_rounds - 24) % 2) == 1
                    }
                }
            };
            let starts_attack = ally_team_id.eq_ignore_ascii_case("Red");
            let currently_attack = if swapped { !starts_attack } else { starts_attack };
            Some(if currently_attack {
                "ATTACK".to_string()
            } else {
                "DEFENSE".to_string()
            })
        }
        _ => None,
    }
}

pub struct MatchEngine {
    app: AppHandle,
    riot: RiotClient,
    cache: Arc<DiskCache>,
    content: Arc<RwLock<ContentRegistry>>,
    rank_service: Arc<RankService>,
    stats_service: Arc<StatsService>,
    rpc: DiscordRpcManager,
    settings: Arc<RwLock<AppSettings>>,
    latest_state: Arc<RwLock<MatchStatePayload>>,
    refresh_notify: Arc<Notify>,
    match_player_cache: Arc<RwLock<(Option<String>, HashMap<String, CachedPlayerExtract>)>>,
}

impl MatchEngine {
    pub fn new(
        app: AppHandle,
        cache: Arc<DiskCache>,
        settings: Arc<RwLock<AppSettings>>,
        rpc: DiscordRpcManager,
        latest_state: Arc<RwLock<MatchStatePayload>>,
        refresh_notify: Arc<Notify>,
    ) -> Self {
        let content = Arc::new(RwLock::new(ContentRegistry::new(cache.clone())));
        Self {
            app,
            riot: RiotClient::new(),
            cache,
            content,
            rank_service: Arc::new(RankService::new()),
            stats_service: Arc::new(StatsService::new()),
            rpc,
            settings,
            latest_state,
            refresh_notify,
            match_player_cache: Arc::new(RwLock::new((None, HashMap::new()))),
        }
    }

    pub async fn run(self: Arc<Self>) {
        // Preload valorant-api.com content into disk cache immediately
        {
            let mut reg = self.content.write().await;
            reg.sync_valorant_api().await;
        }

        loop {
            self.emit_disconnected_payload().await;

            // 1. Wait for lockfile + ShooterGame.log + entitlements
            loop {
                let lockfile_exists = RiotClient::lockfile_path()
                    .map(|p| p.exists())
                    .unwrap_or(false);

                if !lockfile_exists {
                    self.emit_status(ConnectionStatus {
                        connected: false,
                        riot_client_running: false,
                        valorant_running: false,
                        state: GameState::Disconnected,
                        region: None,
                        message: "Cliente de Riot cerrado. Abre VALORANT para comenzar.".to_string(),
                    });
                    tokio::time::sleep(Duration::from_secs(2)).await;
                    continue;
                }

                if self.riot.initialize_session().await.is_ok() {
                    if self.has_active_valorant_presence().await {
                        break;
                    }
                    self.emit_status(ConnectionStatus {
                        connected: false,
                        riot_client_running: true,
                        valorant_running: false,
                        state: GameState::Disconnected,
                        region: self.riot.region_name().await,
                        message: "Riot Client abierto. Esperando a que inicie VALORANT...".to_string(),
                    });
                } else {
                    self.emit_status(ConnectionStatus {
                        connected: false,
                        riot_client_running: true,
                        valorant_running: false,
                        state: GameState::Disconnected,
                        region: None,
                        message: "Riot Client detectado. Esperando sesión de VALORANT...".to_string(),
                    });
                }

                tokio::time::sleep(Duration::from_secs(2)).await;
            }

            {
                let mut reg = self.content.write().await;
                let _ = reg.fetch_riot_seasons(&self.riot).await;
            }

            let region = self.riot.region_name().await;
            self.emit_status(ConnectionStatus {
                connected: true,
                riot_client_running: true,
                valorant_running: true,
                state: GameState::Menus,
                region: region.clone(),
                message: "Conectado a VALORANT".to_string(),
            });

            // 2. Fetch initial presence & emit initial state
            let mut current_state = self.poll_initial_state().await;
            self.refresh_current_state(&current_state).await;

            // 3. Connect WebSocket to wss://127.0.0.1:<port>
            if let Err(err) = self.listen_websocket(&mut current_state).await {
                let _ = err;
            }

            // WebSocket lost or client closed -> clear transient caches & emit disconnected
            self.rank_service.clear_cache().await;
            self.stats_service.clear_cache().await;
            *self.match_player_cache.write().await = (None, HashMap::new());
            self.riot.invalidate_auth().await;
            self.emit_disconnected_payload().await;
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
    }

    async fn has_active_valorant_presence(&self) -> bool {
        let Ok(presences_val) = self.riot.fetch_local("/chat/v4/presences").await else {
            return false;
        };
        let Some(arr) = presences_val.get("presences").and_then(|p| p.as_array()) else {
            return false;
        };
        let Some(self_puuid) = self.riot.self_puuid().await else {
            return false;
        };
        extract_self_presence(arr, &self_puuid).is_some()
    }

    async fn emit_disconnected_payload(&self) {
        let payload = MatchStatePayload {
            state: GameState::Disconnected,
            match_id: None,
            map_name: None,
            map_splash: None,
            gamemode: "Desconectado".to_string(),
            queue_id: None,
            party_state: None,
            side: None,
            ally_score: None,
            enemy_score: None,
            server_id: None,
            ally_team_id: "Blue".to_string(),
            self_puuid: None,
            region: None,
            players: Vec::new(),
            updated_at: SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs(),
        };
        *self.latest_state.write().await = payload.clone();
        let _ = self.app.emit("match-state-updated", &payload);
    }

    async fn poll_initial_state(&self) -> GameState {
        for _ in 0..8 {
            if let Ok(presences_val) = self.riot.fetch_local("/chat/v4/presences").await {
                if let (Some(arr), Some(self_puuid)) = (
                    presences_val.get("presences").and_then(|p| p.as_array()),
                    self.riot.self_puuid().await,
                ) {
                    if let Some(decoded) = extract_self_presence(arr, &self_puuid) {
                        return match decoded.session_loop_state.as_deref() {
                            Some("INGAME") => GameState::Ingame,
                            Some("PREGAME") => GameState::Pregame,
                            Some("MENUS") => GameState::Menus,
                            _ => GameState::Menus,
                        };
                    }
                }
            }
            tokio::time::sleep(Duration::from_secs(1)).await;
        }
        GameState::Menus
    }

    async fn listen_websocket(&self, current_state: &mut GameState) -> Result<(), String> {
        let lockfile = self
            .riot
            .lockfile
            .read()
            .await
            .clone()
            .ok_or_else(|| "Missing lockfile".to_string())?;
        let self_puuid = self
            .riot
            .self_puuid()
            .await
            .ok_or_else(|| "Missing puuid".to_string())?;

        let tls_config = ClientConfig::builder()
            .dangerous()
            .with_custom_certificate_verifier(Arc::new(LocalSelfSignedVerifier))
            .with_no_client_auth();

        let connector = Connector::Rustls(Arc::new(tls_config));
        let url = format!("wss://127.0.0.1:{}", lockfile.port);
        let basic = base64::engine::general_purpose::STANDARD
            .encode(format!("riot:{}", lockfile.password));

        let mut request = url.into_client_request().map_err(|e| e.to_string())?;
        request.headers_mut().insert(
            "Authorization",
            format!("Basic {basic}").parse().map_err(|_| "Bad auth header")?,
        );

        let (mut ws_stream, _) =
            connect_async_tls_with_config(request, None, false, Some(connector))
                .await
                .map_err(|e| e.to_string())?;

        ws_stream
            .send(Message::Text(
                "[5, \"OnJsonApiEvent_chat_v4_presences\"]".to_string(),
            ))
            .await
            .map_err(|e| e.to_string())?;

        ws_stream
            .send(Message::Text(
                "[5, \"OnJsonApiEvent_chat_v6_messages\"]".to_string(),
            ))
            .await
            .map_err(|e| e.to_string())?;

        let mut seen_chat_ids: HashSet<String> = HashSet::new();
        let mut active_players_chat_meta: HashMap<String, (String, String, bool)> = HashMap::new();
        let mut ally_party_puuids: HashSet<String> = HashSet::new();
        let mut last_score: (i64, i64) = (-1, -1);
        let mut last_party_state = String::new();
        let mut last_party_size: u32 = 0;

        let mut watchdog = tokio::time::interval(Duration::from_secs(3));
        watchdog.tick().await;

        loop {
            tokio::select! {
                _ = watchdog.tick() => {
                    let lockfile_alive = RiotClient::lockfile_path().map(|p| p.exists()).unwrap_or(false);
                    if !lockfile_alive {
                        return Err("Riot lockfile removed".to_string());
                    }
                    if !self.has_active_valorant_presence().await {
                        return Err("Valorant session closed".to_string());
                    }
                    if *current_state == GameState::Pregame {
                        // Refresh pregame picks/locks live
                        self.refresh_current_state(current_state).await;
                    }
                }
                _ = self.refresh_notify.notified() => {
                    self.refresh_current_state(current_state).await;
                    let latest = self.latest_state.read().await;
                    active_players_chat_meta.clear();
                    ally_party_puuids.clear();
                    for p in &latest.players {
                        active_players_chat_meta.insert(
                            p.puuid.clone(),
                            (p.team_id.clone(), p.agent_name.clone(), p.incognito),
                        );
                        if p.is_ally_party {
                            ally_party_puuids.insert(p.puuid.clone());
                        }
                    }
                }
                msg_opt = ws_stream.next() => {
                    let Some(msg_res) = msg_opt else {
                        return Err("WebSocket stream closed".to_string());
                    };
                    let msg = msg_res.map_err(|e| e.to_string())?;
                    let Message::Text(text) = msg else {
                        continue;
                    };
                    if text.len() <= 10 {
                        continue;
                    }
                    let Ok(parsed) = serde_json::from_str::<Value>(&text) else {
                        continue;
                    };
                    let Some(payload) = parsed.get(2) else {
                        continue;
                    };
                    let uri = payload.get("uri").and_then(|u| u.as_str()).unwrap_or("");

                    if uri == "/chat/v4/presences" {
                        if let Some(presences) = payload
                            .get("data")
                            .and_then(|d| d.get("presences"))
                            .and_then(|p| p.as_array())
                        {
                            for p in presences {
                                if p.get("puuid").and_then(|v| v.as_str()) != Some(self_puuid.as_str()) {
                                    continue;
                                }
                                if p.get("product").and_then(|v| v.as_str()) == Some("league_of_legends") {
                                    continue;
                                }
                                let priv_b64 = p.get("private").and_then(|v| v.as_str()).unwrap_or("");
                                if priv_b64.is_empty() {
                                    // Valorant closed while Riot Client stayed open
                                    return Err("Valorant presence cleared".to_string());
                                }
                                if let Some(decoded) = decode_private_presence(priv_b64) {
                                    let next_state = match decoded.session_loop_state.as_deref() {
                                        Some("INGAME") => GameState::Ingame,
                                        Some("PREGAME") => GameState::Pregame,
                                        Some("MENUS") => GameState::Menus,
                                        _ => continue,
                                    };
                                    let score_pair = (decoded.ally_score, decoded.enemy_score);
                                    let state_changed = next_state != *current_state;
                                    let menu_changed = next_state == GameState::Menus
                                        && (decoded.party_state != last_party_state
                                            || decoded.party_size != last_party_size);
                                    let score_changed = next_state == GameState::Ingame && score_pair != last_score;

                                    if state_changed || menu_changed {
                                        if state_changed && next_state == GameState::Menus {
                                            self.rank_service.clear_cache().await;
                                            self.stats_service.clear_cache().await;
                                            *self.match_player_cache.write().await = (None, HashMap::new());
                                            seen_chat_ids.clear();
                                        }
                                        *current_state = next_state.clone();
                                        last_score = score_pair;
                                        last_party_state = decoded.party_state.clone();
                                        last_party_size = decoded.party_size;
                                        self.refresh_current_state(current_state).await;

                                        let latest = self.latest_state.read().await;
                                        active_players_chat_meta.clear();
                                        ally_party_puuids.clear();
                                        for pl in &latest.players {
                                            active_players_chat_meta.insert(
                                                pl.puuid.clone(),
                                                (pl.team_id.clone(), pl.agent_name.clone(), pl.incognito),
                                            );
                                            if pl.is_ally_party {
                                                ally_party_puuids.insert(pl.puuid.clone());
                                            }
                                        }
                                    } else if score_changed {
                                        last_score = score_pair;
                                        let mut latest = self.latest_state.write().await;
                                        latest.ally_score = Some(decoded.ally_score);
                                        latest.enemy_score = Some(decoded.enemy_score);
                                        latest.side = compute_current_side(
                                            &latest.state,
                                            &latest.ally_team_id,
                                            latest.queue_id.as_deref().unwrap_or(""),
                                            decoded.ally_score,
                                            decoded.enemy_score,
                                        );
                                        latest.updated_at = SystemTime::now()
                                            .duration_since(UNIX_EPOCH)
                                            .unwrap_or_default()
                                            .as_secs();
                                        let snapshot = latest.clone();
                                        drop(latest);
                                        let _ = self.app.emit("match-state-updated", &snapshot);
                                    }
                                }
                            }
                        }
                    } else if uri == "/chat/v6/messages" {
                        let settings = self.settings.read().await.clone();
                        if !settings.game_chat {
                            continue;
                        }
                        if let Some(messages) = payload
                            .get("data")
                            .and_then(|d| d.get("messages"))
                            .and_then(|m| m.as_array())
                        {
                            for msg_obj in messages {
                                let cid = msg_obj.get("cid").and_then(|c| c.as_str()).unwrap_or("");
                                let id = msg_obj.get("id").and_then(|i| i.as_str()).unwrap_or("");
                                if !cid.contains("ares-coregame") || id.is_empty() || seen_chat_ids.contains(id) {
                                    continue;
                                }
                                seen_chat_ids.insert(id.to_string());

                                let puuid = msg_obj.get("puuid").and_then(|v| v.as_str()).unwrap_or("").to_string();
                                let game_name = msg_obj.get("game_name").and_then(|v| v.as_str()).unwrap_or("");
                                let game_tag = msg_obj.get("game_tag").and_then(|v| v.as_str()).unwrap_or("");
                                let body = msg_obj.get("body").and_then(|v| v.as_str()).unwrap_or("").to_string();
                                let time_str = msg_obj.get("time").and_then(|v| v.as_str()).unwrap_or("").to_string();

                                let channel_token = cid.split('@').next().unwrap_or("").rsplit('-').next().unwrap_or("");
                                let channel = if channel_token == "blue" { "Team" } else { "All" }.to_string();

                                let meta = active_players_chat_meta.get(&puuid);
                                let team_id = meta.map(|m| m.0.clone());
                                let agent_name = meta.map(|m| m.1.clone());
                                let is_incognito = meta.map(|m| m.2).unwrap_or(false);
                                let is_self = puuid == self_puuid;
                                let is_ally_party = ally_party_puuids.contains(&puuid);

                                let sender_name = if is_incognito
                                    && settings.streamer_mode_protection
                                    && !is_self
                                    && !is_ally_party
                                {
                                    agent_name.clone().unwrap_or_else(|| "Player".to_string())
                                } else {
                                    format!("{game_name}#{game_tag}")
                                };

                                let _ = self.app.emit(
                                    "game-chat-message",
                                    GameChatMessage {
                                        id: id.to_string(),
                                        time: time_str,
                                        puuid,
                                        is_self,
                                        channel,
                                        sender_name,
                                        agent_name,
                                        team_id,
                                        text: body,
                                    },
                                );
                            }
                        }
                    }
                }
            }
        }
    }

    async fn refresh_current_state(&self, state: &GameState) {
        let Some(self_puuid) = self.riot.self_puuid().await else {
            return;
        };
        let settings = self.settings.read().await.clone();
        let region = self.riot.region_name().await;

        let presences_val = match self.riot.fetch_local("/chat/v4/presences").await {
            Ok(v) => v,
            Err(_) => return,
        };
        let presences = presences_val
            .get("presences")
            .and_then(|p| p.as_array())
            .cloned()
            .unwrap_or_default();

        let self_presence = extract_self_presence(&presences, &self_puuid);
        let queue_id = self_presence
            .as_ref()
            .map(|p| p.queue_id.clone())
            .unwrap_or_default();
        let party_state = self_presence
            .as_ref()
            .map(|p| p.party_state.clone())
            .filter(|s| !s.is_empty());
        let ally_score_val = self_presence.as_ref().map(|p| p.ally_score);
        let enemy_score_val = self_presence.as_ref().map(|p| p.enemy_score);

        let gamemode = self_presence
            .as_ref()
            .map(|p| {
                let is_custom =
                    p.provisioning_flow == "CustomGame" || p.party_state == "CUSTOM_GAME_SETUP";
                gamemode_name(&p.queue_id, is_custom).to_string()
            })
            .unwrap_or_else(|| "Matchmaking".to_string());

        let party_members = get_self_party_members(&presences, &self_puuid);
        let party_member_set: HashSet<String> =
            party_members.iter().map(|(id, _)| id.clone()).collect();

        let (match_id, map_url_raw, server_id, raw_players, is_coregame, is_pregame) = match state {
            GameState::Ingame => {
                let Ok((_, id_resp)) = self
                    .riot
                    .fetch_remote(
                        "glz",
                        &format!("/core-game/v1/players/{self_puuid}"),
                        Method::GET,
                        None,
                    )
                    .await
                else {
                    return;
                };
                let Some(mid) = id_resp.get("MatchID").and_then(|v| v.as_str()) else {
                    return;
                };
                let Ok((_, match_resp)) = self
                    .riot
                    .fetch_remote(
                        "glz",
                        &format!("/core-game/v1/matches/{mid}"),
                        Method::GET,
                        None,
                    )
                    .await
                else {
                    return;
                };
                let players = match_resp
                    .get("Players")
                    .and_then(|p| p.as_array())
                    .cloned()
                    .unwrap_or_default();
                let map_id = match_resp
                    .get("MapID")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase();
                let server = match_resp
                    .get("GamePodID")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());
                (Some(mid.to_string()), Some(map_id), server, players, true, false)
            }
            GameState::Pregame => {
                let Ok((_, id_resp)) = self
                    .riot
                    .fetch_remote(
                        "glz",
                        &format!("/pregame/v1/players/{self_puuid}"),
                        Method::GET,
                        None,
                    )
                    .await
                else {
                    return;
                };
                let Some(mid) = id_resp.get("MatchID").and_then(|v| v.as_str()) else {
                    return;
                };
                let Ok((_, match_resp)) = self
                    .riot
                    .fetch_remote(
                        "glz",
                        &format!("/pregame/v1/matches/{mid}"),
                        Method::GET,
                        None,
                    )
                    .await
                else {
                    return;
                };
                let team_id = match_resp
                    .get("Teams")
                    .and_then(|t| t.as_array())
                    .and_then(|arr| arr.first())
                    .and_then(|t| t.get("TeamID"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("Blue")
                    .to_string();
                let mut players = match_resp
                    .get("AllyTeam")
                    .and_then(|t| t.get("Players"))
                    .and_then(|p| p.as_array())
                    .cloned()
                    .unwrap_or_default();
                for p in &mut players {
                    if let Some(obj) = p.as_object_mut() {
                        obj.insert("TeamID".to_string(), Value::String(team_id.clone()));
                    }
                }
                let map_id = match_resp
                    .get("MapID")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_lowercase();
                let server = match_resp
                    .get("GamePodID")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());
                (Some(mid.to_string()), Some(map_id), server, players, false, true)
            }
            GameState::Menus => {
                let players: Vec<Value> = party_members
                    .iter()
                    .map(|(puuid, lvl)| {
                        serde_json::json!({
                            "Subject": puuid,
                            "TeamID": "Blue",
                            "CharacterID": "",
                            "PlayerIdentity": {
                                "AccountLevel": lvl,
                                "Incognito": false,
                                "HideAccountLevel": false,
                                "PlayerCardID": "",
                                "PlayerTitleID": ""
                            }
                        })
                    })
                    .collect();
                (None, None, None, players, false, false)
            }
            GameState::Disconnected => return,
        };

        let puuids: Vec<String> = raw_players
            .iter()
            .filter_map(|p| p.get("Subject").and_then(|s| s.as_str()).map(|s| s.to_string()))
            .collect();

        // Batch fetch names + loadouts concurrently
        let names_fut = async {
            if puuids.is_empty() {
                return HashMap::new();
            }
            let body = serde_json::json!(puuids);
            if let Ok((status, val)) = self
                .riot
                .fetch_remote("pd", "/name-service/v2/players", Method::PUT, Some(body))
                .await
            {
                if status.is_success() {
                    if let Some(arr) = val.as_array() {
                        let mut map = HashMap::new();
                        for entry in arr {
                            if let (Some(subj), Some(gn), Some(tl)) = (
                                entry.get("Subject").and_then(|v| v.as_str()),
                                entry.get("GameName").and_then(|v| v.as_str()),
                                entry.get("TagLine").and_then(|v| v.as_str()),
                            ) {
                                map.insert(subj.to_string(), format!("{gn}#{tl}"));
                            }
                        }
                        return map;
                    }
                }
            }
            HashMap::new()
        };

        let loadouts_fut = async {
            let Some(ref mid) = match_id else {
                return HashMap::new();
            };
            let endpoint = if is_coregame {
                format!("/core-game/v1/matches/{mid}/loadouts")
            } else if is_pregame {
                format!("/pregame/v1/matches/{mid}/loadouts")
            } else {
                return HashMap::new();
            };
            if let Ok((status, val)) = self.riot.fetch_remote("glz", &endpoint, Method::GET, None).await {
                if status.is_success() {
                    let reg = self.content.read().await;
                    return parse_loadouts_by_subject(
                        &val,
                        &reg,
                        &settings.featured_weapon,
                        is_coregame,
                    );
                }
            }
            HashMap::new()
        };

        let (names_map, loadouts_map) = tokio::join!(names_fut, loadouts_fut);
        let party_groups = compute_party_groups(&presences, &puuids);

        let (season_id, prev_season_id) = {
            let reg = self.content.read().await;
            (reg.latest_season_id(), reg.previous_season_id())
        };

        // Ensure match player cache matches current match_id
        {
            let mut cache_guard = self.match_player_cache.write().await;
            if cache_guard.0 != match_id {
                *cache_guard = (match_id.clone(), HashMap::new());
            }
        }

        // Concurrent fan-out across all players using futures::future::join_all
        let player_tasks = puuids.iter().map(|puuid| {
            let puuid = puuid.clone();
            let mid_ref = match_id.clone();
            let sid = season_id.clone();
            let psid = prev_season_id.clone();
            async move {
                if let Some(ref mid) = mid_ref {
                    let cache_guard = self.match_player_cache.read().await;
                    if cache_guard.0.as_ref() == Some(mid) {
                        if let Some(hit) = cache_guard.1.get(&puuid) {
                            return (puuid, hit.clone());
                        }
                    }
                }

                let reg = self.content.read().await;
                let (rank, stats) = tokio::join!(
                    self.rank_service.get_player_rank(
                        &self.riot,
                        &reg,
                        &puuid,
                        sid.as_deref(),
                        psid.as_deref()
                    ),
                    self.stats_service.get_player_stats(&self.riot, &puuid)
                );
                drop(reg);

                let extracted = CachedPlayerExtract { rank, stats };
                if let Some(ref mid) = mid_ref {
                    let mut cache_guard = self.match_player_cache.write().await;
                    if cache_guard.0.as_ref() == Some(mid) {
                        cache_guard.1.insert(puuid.clone(), extracted.clone());
                    }
                }
                (puuid, extracted)
            }
        });

        let extracted_map: HashMap<String, CachedPlayerExtract> =
            join_all(player_tasks).await.into_iter().collect();

        let encounters = self.cache.read_encounters().await;
        let reg = self.content.read().await;

        let effective_map_url = map_url_raw
            .as_deref()
            .filter(|u| !u.is_empty())
            .map(|u| u.to_lowercase())
            .or_else(|| {
                self_presence
                    .as_ref()
                    .map(|p| p.match_map.to_lowercase())
                    .filter(|m| !m.is_empty())
            });

        let map_asset = effective_map_url
            .as_deref()
            .and_then(|u| reg.maps_by_url.get(u))
            .cloned();
        let map_name = map_asset.as_ref().map(|m| m.display_name.clone());
        let map_splash = map_asset.as_ref().map(|m| m.splash.clone());

        let mut ally_team_id = "Blue".to_string();
        for p in &raw_players {
            if p.get("Subject").and_then(|s| s.as_str()) == Some(self_puuid.as_str()) {
                if let Some(t) = p.get("TeamID").and_then(|v| v.as_str()) {
                    ally_team_id = t.to_string();
                }
            }
        }

        let side = compute_current_side(
            state,
            &ally_team_id,
            &queue_id,
            ally_score_val.unwrap_or(0),
            enemy_score_val.unwrap_or(0),
        );

        let now_epoch = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        let mut rows: Vec<PlayerRow> = Vec::with_capacity(raw_players.len());
        let mut new_encounters: Vec<(String, SavedEncounter)> = Vec::new();
        let mut self_agent_name: Option<String> = None;
        let mut self_rank_tier: Option<u32> = None;
        let mut self_rank_label: Option<String> = None;

        for p in &raw_players {
            let puuid = p
                .get("Subject")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let team_id = p
                .get("TeamID")
                .and_then(|v| v.as_str())
                .unwrap_or("Blue")
                .to_string();
            let agent_id = p
                .get("CharacterID")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            let selection_state = p
                .get("CharacterSelectionState")
                .and_then(|v| v.as_str())
                .unwrap_or(if is_coregame { "locked" } else { "" })
                .to_string();

            let identity = p.get("PlayerIdentity");
            let incognito = identity
                .and_then(|i| i.get("Incognito"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let hide_level = identity
                .and_then(|i| i.get("HideAccountLevel"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let raw_level = identity
                .and_then(|i| i.get("AccountLevel"))
                .and_then(|v| v.as_u64())
                .map(|n| n as u32);
            let card_id = identity
                .and_then(|i| i.get("PlayerCardID"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            let title_id = identity
                .and_then(|i| i.get("PlayerTitleID"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();

            let is_self = puuid == self_puuid;
            let is_ally_party = party_member_set.contains(&puuid);
            let party_group = party_groups.get(&puuid).copied().unwrap_or(0);

            let agent_asset = reg.agents.get(&agent_id);
            let agent_name = agent_asset
                .map(|a| a.display_name.clone())
                .unwrap_or_else(|| if agent_id.is_empty() { String::new() } else { "Unknown".to_string() });
            let agent_role = agent_asset.and_then(|a| a.role_name.clone());
            let agent_icon = agent_asset.map(|a| a.display_icon.clone());

            let raw_name = names_map
                .get(&puuid)
                .cloned()
                .unwrap_or_else(|| "Player#0000".to_string());
            let display_name = if incognito
                && settings.streamer_mode_protection
                && !is_self
                && !is_ally_party
            {
                if !agent_name.is_empty() {
                    agent_name.clone()
                } else {
                    "Streamer".to_string()
                }
            } else {
                raw_name.clone()
            };

            let level = if hide_level && settings.hide_account_levels && !is_self && !is_ally_party {
                None
            } else {
                raw_level
            };

            let extracted = extracted_map.get(&puuid);
            let rdata = extracted.map(|e| e.rank.clone()).unwrap_or_default();
            let sdata = extracted.map(|e| e.stats.clone()).unwrap_or_default();

            let r_name = rank_name(rdata.rank_tier, settings.short_ranks).to_string();
            let p_name = rank_name(rdata.peak_rank_tier, settings.short_ranks).to_string();
            let prev_name = rank_name(rdata.previous_rank_tier, settings.short_ranks).to_string();

            if is_self {
                self_agent_name = if agent_name.is_empty() {
                    None
                } else {
                    Some(agent_name.clone())
                };
                self_rank_tier = Some(rdata.rank_tier);
                self_rank_label = Some(format!(
                    "{} | {}rr",
                    rank_name(rdata.rank_tier, false),
                    rdata.rr
                ));
            }

            let (featured_skin, loadout_weapons): (Option<WeaponSkinInfo>, Vec<WeaponSkinInfo>) =
                loadouts_map
                    .get(&puuid.to_lowercase())
                    .cloned()
                    .unwrap_or((None, Vec::new()));

            let previously_played = if settings.last_played && !is_self && !is_ally_party {
                if let Some(history) = encounters.get(&puuid) {
                    let prev_matches: Vec<&SavedEncounter> = history
                        .iter()
                        .filter(|e| Some(&e.match_id) != match_id.as_ref())
                        .collect();
                    if let Some(last) = prev_matches.last() {
                        Some(PreviouslyPlayedInfo {
                            times: prev_matches.len() as u32,
                            last_agent: last.agent.clone(),
                            seconds_ago: now_epoch.saturating_sub(last.epoch),
                        })
                    } else {
                        None
                    }
                } else {
                    None
                }
            } else {
                None
            };

            if is_coregame {
                if let Some(ref mid) = match_id {
                    new_encounters.push((
                        puuid.clone(),
                        SavedEncounter {
                            name: raw_name.clone(),
                            agent: agent_name.clone(),
                            map: map_name.clone().unwrap_or_default(),
                            rank: rdata.rank_tier,
                            rr: rdata.rr,
                            match_id: mid.clone(),
                            epoch: now_epoch,
                        },
                    ));
                }
            }

            rows.push(PlayerRow {
                puuid,
                name: raw_name,
                display_name,
                incognito,
                hide_level,
                is_self,
                is_ally_party,
                party_group,
                team_id,
                agent_id,
                agent_name,
                agent_role,
                agent_icon,
                selection_state,
                rank_tier: rdata.rank_tier,
                rank_name: r_name,
                rank_icon: reg.rank_icons.get(&rdata.rank_tier).cloned(),
                rr: rdata.rr,
                leaderboard: rdata.leaderboard,
                peak_rank_tier: rdata.peak_rank_tier,
                peak_rank_name: p_name,
                peak_rank_icon: reg.rank_icons.get(&rdata.peak_rank_tier).cloned(),
                peak_rank_act: if settings.peak_rank_act {
                    rdata.peak_rank_act
                } else {
                    String::new()
                },
                previous_rank_tier: rdata.previous_rank_tier,
                previous_rank_name: prev_name,
                previous_rank_icon: reg.rank_icons.get(&rdata.previous_rank_tier).cloned(),
                win_rate: rdata.win_rate,
                games_count: rdata.games_count,
                hs_percent: sdata.hs_percent,
                kd: sdata.kd,
                earned_rr: sdata.earned_rr,
                afk_penalty: sdata.afk_penalty,
                level,
                player_card_url: reg.player_cards.get(&card_id).cloned(),
                title_text: reg.titles.get(&title_id).cloned(),
                featured_skin,
                loadout_weapons,
                previously_played,
            });
        }

        // Sort: Ally team first, then descending by level
        rows.sort_by(|a, b| {
            let a_ally = a.team_id == ally_team_id;
            let b_ally = b.team_id == ally_team_id;
            b_ally
                .cmp(&a_ally)
                .then_with(|| b.level.unwrap_or(0).cmp(&a.level.unwrap_or(0)))
        });

        if !new_encounters.is_empty() {
            self.cache.append_encounters(new_encounters).await;
        }

        if let Some(ref sp) = self_presence {
            self.rpc.update_presence(
                sp,
                map_name.as_deref(),
                &gamemode,
                self_agent_name.as_deref(),
                self_rank_tier,
                self_rank_label.as_deref(),
            );
        }

        let payload = MatchStatePayload {
            state: state.clone(),
            match_id,
            map_name,
            map_splash,
            gamemode,
            queue_id: if queue_id.is_empty() { None } else { Some(queue_id) },
            party_state,
            side,
            ally_score: if is_coregame { ally_score_val } else { None },
            enemy_score: if is_coregame { enemy_score_val } else { None },
            server_id,
            ally_team_id,
            self_puuid: Some(self_puuid),
            region: region.clone(),
            players: rows,
            updated_at: now_epoch,
        };

        *self.latest_state.write().await = payload.clone();
        let _ = self.app.emit("match-state-updated", &payload);

        self.emit_status(ConnectionStatus {
            connected: true,
            riot_client_running: true,
            valorant_running: true,
            state: state.clone(),
            region,
            message: "Conectado en tiempo real".to_string(),
        });
    }

    fn emit_status(&self, status: ConnectionStatus) {
        let _ = self.app.emit("connection-status", status);
    }
}
