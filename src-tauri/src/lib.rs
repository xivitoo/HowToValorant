pub mod cache;
pub mod config;
pub mod models;
pub mod riot;

use crate::cache::DiskCache;
use crate::config::{load_settings, save_settings};
use crate::models::{AppSettings, GameState, MatchStatePayload};
use crate::riot::rpc::DiscordRpcManager;
use crate::riot::websocket::MatchEngine;
use std::sync::Arc;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tokio::sync::{Notify, RwLock};

pub struct AppState {
    pub cache: Arc<DiskCache>,
    pub settings: Arc<RwLock<AppSettings>>,
    pub rpc: DiscordRpcManager,
    pub latest_state: Arc<RwLock<MatchStatePayload>>,
    pub refresh_notify: Arc<Notify>,
}

#[tauri::command]
async fn get_match_state(state: State<'_, AppState>) -> Result<MatchStatePayload, String> {
    Ok(state.latest_state.read().await.clone())
}

#[tauri::command]
async fn refresh_match(state: State<'_, AppState>) -> Result<(), String> {
    state.refresh_notify.notify_one();
    Ok(())
}

#[tauri::command]
async fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    Ok(state.settings.read().await.clone())
}

#[tauri::command]
async fn update_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    mut new_settings: AppSettings,
) -> Result<AppSettings, String> {
    new_settings.overlay_opacity = new_settings.overlay_opacity.clamp(0.5, 1.0);
    if new_settings.language != "en" && new_settings.language != "es" {
        new_settings.language = "es".to_string();
    }

    let old_shortcut = state.settings.read().await.shortcut.clone();
    if old_shortcut != new_settings.shortcut {
        let _ = app.global_shortcut().unregister(old_shortcut.as_str());
        let _ = register_toggle_shortcut(&app, &new_settings.shortcut);
    }

    state.rpc.set_enabled(new_settings.discord_rpc);
    save_settings(&app, &new_settings)?;
    *state.settings.write().await = new_settings.clone();
    state.refresh_notify.notify_one();
    Ok(new_settings)
}

#[tauri::command]
async fn set_overlay_mode(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;

    window
        .set_always_on_top(enabled)
        .map_err(|e| e.to_string())?;
    window
        .set_decorations(!enabled)
        .map_err(|e| e.to_string())?;

    Ok(enabled)
}

#[tauri::command]
async fn toggle_window_visibility(app: AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;
    let visible = window.is_visible().unwrap_or(true);
    if visible {
        let _ = window.hide();
    } else {
        let _ = window.show();
        let _ = window.set_focus();
    }
    Ok(())
}

#[tauri::command]
async fn get_cached_image(state: State<'_, AppState>, url: String) -> Result<String, String> {
    state.cache.get_or_fetch_image_data_uri(&url).await
}

#[tauri::command]
async fn clear_image_cache(state: State<'_, AppState>) -> Result<(), String> {
    state.cache.clear_image_cache().await
}

fn register_toggle_shortcut(app: &AppHandle, shortcut_str: &str) -> Result<(), String> {
    let handle = app.clone();
    app.global_shortcut()
        .on_shortcut(shortcut_str, move |_app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                if let Some(window) = handle.get_webview_window("main") {
                    let visible = window.is_visible().unwrap_or(true);
                    if visible {
                        let _ = window.hide();
                    } else {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            }
        })
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let handle = app.handle().clone();
            let cache = Arc::new(DiskCache::new(&handle));
            let initial_settings = load_settings(&handle);
            let shortcut = initial_settings.shortcut.clone();
            let rpc = DiscordRpcManager::new(initial_settings.discord_rpc);
            let settings = Arc::new(RwLock::new(initial_settings));

            let latest_state = Arc::new(RwLock::new(MatchStatePayload {
                state: GameState::Disconnected,
                match_id: None,
                map_name: None,
                map_splash: None,
                gamemode: "Waiting".to_string(),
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
                updated_at: 0,
            }));

            let refresh_notify = Arc::new(Notify::new());

            let app_state = AppState {
                cache: cache.clone(),
                settings: settings.clone(),
                rpc: rpc.clone(),
                latest_state: latest_state.clone(),
                refresh_notify: refresh_notify.clone(),
            };

            app.manage(app_state);

            let _ = register_toggle_shortcut(&handle, &shortcut);

            let engine = Arc::new(MatchEngine::new(
                handle,
                cache,
                settings,
                rpc,
                latest_state,
                refresh_notify,
            ));

            tauri::async_runtime::spawn(async move {
                engine.run().await;
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_match_state,
            refresh_match,
            get_settings,
            update_settings,
            set_overlay_mode,
            toggle_window_visibility,
            get_cached_image,
            clear_image_cache
        ])
        .run(tauri::generate_context!())
        .expect("error while running HowToValorant");
}
