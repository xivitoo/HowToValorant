pub const CLIENT_PLATFORM_B64: &str =
    "ew0KCSJwbGF0Zm9ybVR5cGUiOiAiUEMiLA0KCSJwbGF0Zm9ybU9TIjogIldpbmRvd3MiLA0KCSJwbGF0Zm9ybU9TVmVyc2lvbiI6ICIxMC4wLjE5MDQyLjEuMjU2LjY0Yml0IiwNCgkicGxhdGZvcm1DaGlwc2V0IjogIlVua25vd24iDQp9";

pub const USER_AGENT: &str = "ShooterGame/13 Windows/10.0.19043.1.256.64bit";

pub const SOCKET_SKIN: &str = "bcef87d6-209b-46c6-8b19-fbe40bd95abc";
pub const SOCKET_SKIN_LEVEL: &str = "e7c63390-eda7-46e0-bb7a-a6abdacd2433";
pub const SOCKET_SKIN_CHROMA: &str = "3ad1b2b2-acdb-4524-852f-954a76ddae0a";
pub const SOCKET_SKIN_BUDDY: &str = "77258665-71d1-4623-bc72-44db9bd5b3b3";

pub const SPRAY_TYPE_ID: &str = "d5f120f8-ff8c-4aac-92ea-f2b5acbe9475";

pub const BEFORE_ASCENDANT_SEASONS: &[&str] = &[
    "0df5adb9-4dcb-6899-1306-3e9860661dd3",
    "3f61c772-4560-cd3f-5d3f-a7ab5abda6b3",
    "0530b9c4-4980-f2ee-df5d-09864cd00542",
    "46ea6166-4573-1128-9cea-60a15640059b",
    "fcf2c8f4-4324-e50b-2e23-718e4a3ab046",
    "97b6e739-44cc-ffa7-49ad-398ba502ceb0",
    "ab57ef51-4e59-da91-cc8d-51a5a2b9b8ff",
    "52e9749a-429b-7060-99fe-4595426a0cf7",
    "71c81c67-4fae-ceb1-844c-aab2bb8710fa",
    "2a27e5d2-4d30-c9e2-b15a-93b8909a442c",
    "4cb622e1-4244-6da3-7276-8daaf1c01be2",
    "a16955a5-4ad0-f761-5e9e-389df1c892fb",
    "97b39124-46ce-8b55-8fd1-7cbf7ffe173f",
    "573f53ac-41a5-3a7d-d9ce-d6a6298e5704",
    "d929bc38-4ab6-7da4-94f0-ee84f8ac141e",
    "3e47230a-463c-a301-eb7d-67bb60357d4f",
    "808202d6-4f2b-a8ff-1feb-b3a0590ad79f",
];

pub fn gamemode_name(queue_id: &str, is_custom: bool) -> &'static str {
    if is_custom {
        return "Custom Game";
    }
    match queue_id {
        "newmap" => "New Map",
        "competitive" => "Competitive",
        "unrated" => "Unrated",
        "swiftplay" => "Swiftplay",
        "spikerush" => "Spike Rush",
        "deathmatch" => "Deathmatch",
        "ggteam" => "Escalation",
        "onefa" => "Replication",
        "hurm" => "Team Deathmatch",
        "custom" => "Custom",
        "snowball" => "Snowball Fight",
        "valaram" => "All Random One Site",
        "" => "Custom",
        _ => "Matchmaking",
    }
}

pub fn rank_name(tier: u32, short: bool) -> &'static str {
    if short {
        match tier {
            0..=2 => "UnR",
            3 => "Iron 1",
            4 => "Iron 2",
            5 => "Iron 3",
            6 => "Bron 1",
            7 => "Bron 2",
            8 => "Bron 3",
            9 => "Silv 1",
            10 => "Silv 2",
            11 => "Silv 3",
            12 => "Gold 1",
            13 => "Gold 2",
            14 => "Gold 3",
            15 => "Plat 1",
            16 => "Plat 2",
            17 => "Plat 3",
            18 => "Dia 1",
            19 => "Dia 2",
            20 => "Dia 3",
            21 => "Asc 1",
            22 => "Asc 2",
            23 => "Asc 3",
            24 => "Imm 1",
            25 => "Imm 2",
            26 => "Imm 3",
            27 => "Rad",
            _ => "UnR",
        }
    } else {
        match tier {
            0..=2 => "Unranked",
            3 => "Iron 1",
            4 => "Iron 2",
            5 => "Iron 3",
            6 => "Bronze 1",
            7 => "Bronze 2",
            8 => "Bronze 3",
            9 => "Silver 1",
            10 => "Silver 2",
            11 => "Silver 3",
            12 => "Gold 1",
            13 => "Gold 2",
            14 => "Gold 3",
            15 => "Platinum 1",
            16 => "Platinum 2",
            17 => "Platinum 3",
            18 => "Diamond 1",
            19 => "Diamond 2",
            20 => "Diamond 3",
            21 => "Ascendant 1",
            22 => "Ascendant 2",
            23 => "Ascendant 3",
            24 => "Immortal 1",
            25 => "Immortal 2",
            26 => "Immortal 3",
            27 => "Radiant",
            _ => "Unranked",
        }
    }
}

pub fn content_tier_color(tier_uuid: Option<&str>) -> Option<&'static str> {
    match tier_uuid? {
        "0cebb8be-46d7-c12a-d306-e9907bfc5a25" => Some("#009587"), // Deluxe
        "e046854e-406c-37f4-6607-19a9ba8426fc" => Some("#F1B82D"), // Exclusive
        "60bca009-4182-7998-dee7-b8a2558dc369" => Some("#D1548D"), // Premium
        "12683d76-48d7-84a3-4e09-6985794f0445" => Some("#5A9FE2"), // Select
        "411e4a55-4e59-7757-41f0-86a53f101bb5" => Some("#EFEB65"), // Ultra
        _ => None,
    }
}
