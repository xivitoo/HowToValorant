use crate::models::WeaponSkinInfo;
use crate::riot::constants::{
    content_tier_color, SOCKET_SKIN, SOCKET_SKIN_BUDDY, SOCKET_SKIN_CHROMA,
};
use crate::riot::content::ContentRegistry;
use serde_json::Value;
use std::collections::HashMap;

const WEAPON_DISPLAY_ORDER: &[&str] = &[
    "Vandal",
    "Phantom",
    "Operator",
    "Sheriff",
    "Ghost",
    "Classic",
    "Melee",
    "Spectre",
    "Marshal",
    "Outlaw",
    "Guardian",
    "Bulldog",
    "Judge",
    "Odin",
    "Ares",
    "Shorty",
    "Frenzy",
    "Stinger",
    "Bucky",
    "Bandit",
];

pub fn parse_loadouts_by_subject(
    loadouts_resp: &Value,
    content: &ContentRegistry,
    featured_weapon: &str,
    is_coregame: bool,
) -> HashMap<String, (Option<WeaponSkinInfo>, Vec<WeaponSkinInfo>)> {
    let mut result = HashMap::new();
    let Some(entries) = loadouts_resp.get("Loadouts").and_then(|l| l.as_array()) else {
        return result;
    };

    for entry in entries {
        let Some(subject) = entry.get("Subject").and_then(|s| s.as_str()) else {
            continue;
        };
        let char_id = entry
            .get("CharacterID")
            .and_then(|c| c.as_str())
            .unwrap_or("");
        if is_coregame && char_id.is_empty() {
            continue;
        }

        let loadout_obj = if is_coregame {
            entry.get("Loadout")
        } else {
            Some(entry)
        };

        let Some(items) = loadout_obj
            .and_then(|l| l.get("Items"))
            .and_then(|i| i.as_object())
        else {
            continue;
        };

        let mut weapons_vec: Vec<WeaponSkinInfo> = Vec::new();
        let mut featured: Option<WeaponSkinInfo> = None;

        for (weapon_uuid_raw, item_val) in items {
            let weapon_uuid = weapon_uuid_raw.to_lowercase();
            let Some(weapon_meta) = content.weapons.get(&weapon_uuid) else {
                continue;
            };

            let Some(sockets) = item_val.get("Sockets").and_then(|s| s.as_object()) else {
                continue;
            };

            let skin_uuid = sockets
                .get(SOCKET_SKIN)
                .and_then(|s| s.get("Item"))
                .and_then(|i| i.get("ID"))
                .and_then(|id| id.as_str())
                .unwrap_or("")
                .to_lowercase();

            let chroma_uuid = sockets
                .get(SOCKET_SKIN_CHROMA)
                .and_then(|s| s.get("Item"))
                .and_then(|i| i.get("ID"))
                .and_then(|id| id.as_str())
                .unwrap_or("")
                .to_lowercase();

            let buddy_uuid = sockets
                .get(SOCKET_SKIN_BUDDY)
                .and_then(|s| s.get("Item"))
                .and_then(|i| i.get("ID"))
                .and_then(|id| id.as_str())
                .unwrap_or("")
                .to_lowercase();

            let buddy_icon = content.buddies.get(&buddy_uuid).cloned();

            let (skin_name, tier_uuid, mut display_icon) =
                if let Some(skin_meta) = weapon_meta.skins.get(&skin_uuid) {
                    let chroma_icon = skin_meta
                        .chromas
                        .get(&chroma_uuid)
                        .and_then(|(d, f)| d.clone().or_else(|| f.clone()));
                    let icon = chroma_icon.or_else(|| skin_meta.display_icon.clone());
                    (
                        skin_meta.display_name.clone(),
                        skin_meta.tier_uuid.clone(),
                        icon,
                    )
                } else {
                    (
                        format!("Standard {}", weapon_meta.display_name),
                        None,
                        weapon_meta.default_icon.clone(),
                    )
                };

            if skin_name.starts_with("Standard") || skin_name == "Melee" {
                display_icon = weapon_meta.default_icon.clone().or(display_icon);
            }

            let tier_color = content_tier_color(tier_uuid.as_deref()).map(|s| s.to_string());
            let clean_skin_name = skin_name
                .replace(&format!(" {}", weapon_meta.display_name), "")
                .trim()
                .to_string();

            let info = WeaponSkinInfo {
                weapon_uuid,
                weapon_name: weapon_meta.display_name.clone(),
                skin_uuid,
                skin_name: if clean_skin_name.is_empty() {
                    skin_name
                } else {
                    clean_skin_name
                },
                tier_uuid,
                tier_color,
                display_icon,
                buddy_icon,
            };

            if weapon_meta
                .display_name
                .eq_ignore_ascii_case(featured_weapon)
            {
                featured = Some(info.clone());
            }

            weapons_vec.push(info);
        }

        weapons_vec.sort_by_key(|w| {
            WEAPON_DISPLAY_ORDER
                .iter()
                .position(|name| name.eq_ignore_ascii_case(&w.weapon_name))
                .unwrap_or(99)
        });

        result.insert(subject.to_lowercase(), (featured, weapons_vec));
    }

    result
}
