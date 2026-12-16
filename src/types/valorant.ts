export type GameState = 'DISCONNECTED' | 'MENUS' | 'PREGAME' | 'INGAME';

export interface WeaponSkinInfo {
  weaponUuid: string;
  weaponName: string;
  skinUuid: string;
  skinName: string;
  tierUuid: string | null;
  tierColor: string | null;
  displayIcon: string | null;
  buddyIcon: string | null;
}

export interface PreviouslyPlayedInfo {
  times: number;
  lastAgent: string;
  secondsAgo: number;
}

export interface PlayerRow {
  puuid: string;
  name: string;
  displayName: string;
  incognito: boolean;
  hideLevel: boolean;
  isSelf: boolean;
  isAllyParty: boolean;
  partyGroup: number;
  teamId: string;
  agentId: string;
  agentName: string;
  agentRole: string | null;
  agentIcon: string | null;
  selectionState: string;
  rankTier: number;
  rankName: string;
  rankIcon: string | null;
  rr: number;
  leaderboard: number;
  peakRankTier: number;
  peakRankName: string;
  peakRankIcon: string | null;
  peakRankAct: string;
  previousRankTier: number;
  previousRankName: string;
  previousRankIcon: string | null;
  winRate: number | null;
  gamesCount: number;
  hsPercent: number | null;
  kd: number | null;
  earnedRr: number | null;
  afkPenalty: number | null;
  level: number | null;
  playerCardUrl: string | null;
  titleText: string | null;
  featuredSkin: WeaponSkinInfo | null;
  loadoutWeapons: WeaponSkinInfo[];
  previouslyPlayed: PreviouslyPlayedInfo | null;
}

export interface MatchStatePayload {
  state: GameState;
  matchId: string | null;
  mapName: string | null;
  mapSplash: string | null;
  gamemode: string;
  queueId: string | null;
  partyState: string | null;
  side: 'ATTACK' | 'DEFENSE' | null;
  allyScore: number | null;
  enemyScore: number | null;
  serverId: string | null;
  allyTeamId: string;
  selfPuuid: string | null;
  region: string | null;
  players: PlayerRow[];
  updatedAt: number;
}

export interface GameChatMessage {
  id: string;
  time: string;
  puuid: string;
  isSelf: boolean;
  channel: string;
  senderName: string;
  agentName: string | null;
  teamId: string | null;
  text: string;
}

export interface ConnectionStatus {
  connected: boolean;
  riotClientRunning: boolean;
  valorantRunning: boolean;
  state: GameState;
  region: string | null;
  message: string;
}

export interface TableColumnsConfig {
  skin: boolean;
  rr: boolean;
  earnedRr: boolean;
  peakRank: boolean;
  previousRank: boolean;
  leaderboard: boolean;
  headshotPercent: boolean;
  winrate: boolean;
  kd: boolean;
  level: boolean;
}

export interface AppSettings {
  featuredWeapon: string;
  shortcut: string;
  overlayOpacity: number;
  discordRpc: boolean;
  streamerModeProtection: boolean;
  hideAccountLevels: boolean;
  peakRankAct: boolean;
  shortRanks: boolean;
  autoHideLeaderboard: boolean;
  lastPlayed: boolean;
  gameChat: boolean;
  columns: TableColumnsConfig;
}

export const DEFAULT_SETTINGS: AppSettings = {
  featuredWeapon: 'Vandal',
  shortcut: 'Alt+V',
  overlayOpacity: 0.88,
  discordRpc: true,
  streamerModeProtection: true,
  hideAccountLevels: true,
  peakRankAct: true,
  shortRanks: false,
  autoHideLeaderboard: true,
  lastPlayed: true,
  gameChat: true,
  columns: {
    skin: true,
    rr: true,
    earnedRr: true,
    peakRank: true,
    previousRank: false,
    leaderboard: true,
    headshotPercent: true,
    winrate: true,
    kd: true,
    level: true,
  },
};

export const WEAPON_LIST = [
  'Vandal',
  'Phantom',
  'Operator',
  'Sheriff',
  'Ghost',
  'Classic',
  'Melee',
  'Spectre',
  'Marshal',
  'Outlaw',
  'Guardian',
  'Bulldog',
  'Judge',
  'Odin',
  'Ares',
  'Shorty',
  'Frenzy',
  'Stinger',
  'Bucky',
];

export const PARTY_COLORS: Record<number, string> = {
  1: '#E34343',
  2: '#D843E3',
  3: '#4346E3',
  4: '#43E3D0',
  5: '#5EE343',
  6: '#E2ED39',
};

export const SHORTCUT_OPTIONS = ['Alt+V', 'Alt+X', 'F9', 'Ctrl+Shift+V', 'Alt+Tab'];
