use crate::models::AppSettings;
use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

const STORE_PATH: &str = "settings.json";
const SETTINGS_KEY: &str = "app_settings";

pub fn load_settings(app: &AppHandle) -> AppSettings {
    let Ok(store) = app.store(STORE_PATH) else {
        return AppSettings::default();
    };

    if let Some(value) = store.get(SETTINGS_KEY) {
        if let Ok(parsed) = serde_json::from_value::<AppSettings>(value) {
            return parsed;
        }
    }

    let defaults = AppSettings::default();
    let _ = save_settings(app, &defaults);
    defaults
}

pub fn save_settings(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let store = app.store(STORE_PATH).map_err(|e| e.to_string())?;
    let val = serde_json::to_value(settings).map_err(|e| e.to_string())?;
    store.set(SETTINGS_KEY, val);
    store.save().map_err(|e| e.to_string())?;
    Ok(())
}
