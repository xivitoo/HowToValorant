import type { AppLanguage, AppSettings, TableColumnsConfig } from '../types/valorant';

export interface Translations {
  status: {
    noLocalClient: string;
    clientClosed: string;
    gameClosed: string;
    ingame: string;
    pregame: string;
    matchmaking: string;
    lobby: string;
    connecting: string;
  };
  header: {
    attacking: string;
    defending: string;
    refresh: string;
    settings: string;
    overlay: string;
    closeOverlay: string;
  };
  emptyStates: {
    noLocalClientTitle: string;
    noLocalClientSub: string;
    clientClosedTitle: string;
    clientClosedSub: string;
    waitingGameTitle: string;
    waitingGameSub: string;
    loadingLobby: string;
  };
  banner: {
    ingame: string;
    pregame: string;
    attacking: string;
    defending: string;
  };
  table: {
    squad: string;
    allies: string;
    enemies: string;
    avgRank: string;
    group: string;
    agent: string;
    player: string;
    rank: string;
    peakRank: string;
    previousRank: string;
    leaderboard: string;
    hsPercent: string;
    winrate: string;
    kd: string;
    earnedRr: string;
    level: string;
    pick: string;
    partyTitle: (n: number) => string;
  };
  loadout: {
    close: string;
    buddy: string;
  };
  settings: {
    title: string;
    close: string;
    language: string;
    languageEs: string;
    languageEn: string;
    featuredWeapon: string;
    shortcut: string;
    overlayOpacity: string;
    columnsHeading: string;
    optionsHeading: string;
    localCacheLabel: string;
    clearCache: string;
    cacheCleared: string;
    cancel: string;
    save: string;
    saving: string;
    columns: Record<keyof TableColumnsConfig, string>;
    options: Record<
      keyof Pick<
        AppSettings,
        | 'peakRankAct'
        | 'shortRanks'
        | 'autoHideLeaderboard'
        | 'lastPlayed'
        | 'discordRpc'
      >,
      string
    >;
  };
}

const ES: Translations = {
  status: {
    noLocalClient: 'Sin cliente local',
    clientClosed: 'Cliente cerrado',
    gameClosed: 'Juego cerrado',
    ingame: 'En partida',
    pregame: 'Selección',
    matchmaking: 'Buscando partida',
    lobby: 'Lobby',
    connecting: 'Conectando',
  },
  header: {
    attacking: 'Atacando',
    defending: 'Defendiendo',
    refresh: 'Actualizar',
    settings: 'Ajustes',
    overlay: 'Overlay',
    closeOverlay: 'Cerrar Overlay',
  },
  emptyStates: {
    noLocalClientTitle: 'SIN CLIENTE LOCAL',
    noLocalClientSub: 'Ejecuta HowToValorant.exe',
    clientClosedTitle: 'RIOT CLIENT CERRADO',
    clientClosedSub: 'Abre VALORANT',
    waitingGameTitle: 'ESPERANDO A VALORANT',
    waitingGameSub: 'Iniciando sesión',
    loadingLobby: 'CARGANDO SALA...',
  },
  banner: {
    ingame: 'EN PARTIDA',
    pregame: 'SELECCIÓN',
    attacking: 'ATACANDO',
    defending: 'DEFENDIENDO',
  },
  table: {
    squad: 'Escuadra',
    allies: 'Aliados',
    enemies: 'Enemigos',
    avgRank: 'Media:',
    group: 'Grupo',
    agent: 'Agente',
    player: 'Jugador',
    rank: 'Rango',
    peakRank: 'Rango más alto',
    previousRank: 'Anterior',
    leaderboard: 'Pos.',
    hsPercent: '% de Headshot',
    winrate: 'WinRate %',
    kd: 'Eliminaciones/Muertes',
    earnedRr: 'Rango Medio',
    level: 'Nivel',
    pick: 'Pick',
    partyTitle: (n: number) => `Grupo ${n}`,
  },
  loadout: {
    close: 'Cerrar',
    buddy: 'Amuleto',
  },
  settings: {
    title: 'AJUSTES',
    close: 'Cerrar',
    language: 'Idioma',
    languageEs: 'Español',
    languageEn: 'English',
    featuredWeapon: 'Arma destacada',
    shortcut: 'Atajo global',
    overlayOpacity: 'Opacidad Overlay',
    columnsHeading: 'Columnas',
    optionsHeading: 'Opciones',
    localCacheLabel: 'Caché local de imágenes',
    clearCache: 'Limpiar caché',
    cacheCleared: 'Limpiada',
    cancel: 'Cancelar',
    save: 'Guardar',
    saving: 'Guardando...',
    columns: {
      skin: 'Skin',
      rr: 'Rango',
      earnedRr: 'Rango Medio',
      peakRank: 'Rango más alto',
      previousRank: 'Acto anterior',
      leaderboard: 'Posición',
      headshotPercent: '% de Headshot',
      winrate: 'WinRate %',
      kd: 'Eliminaciones/Muertes',
      level: 'Nivel',
    },
    options: {
      peakRankAct: 'Acto en Rango más alto',
      shortRanks: 'Rangos cortos',
      autoHideLeaderboard: 'Auto-ocultar Posición',
      lastPlayed: 'Historial jugadores',
      discordRpc: 'Discord RPC',
    },
  },
};

const EN: Translations = {
  status: {
    noLocalClient: 'No local client',
    clientClosed: 'Client closed',
    gameClosed: 'Game closed',
    ingame: 'In match',
    pregame: 'Agent select',
    matchmaking: 'Matchmaking',
    lobby: 'Lobby',
    connecting: 'Connecting',
  },
  header: {
    attacking: 'Attacking',
    defending: 'Defending',
    refresh: 'Refresh',
    settings: 'Settings',
    overlay: 'Overlay',
    closeOverlay: 'Close Overlay',
  },
  emptyStates: {
    noLocalClientTitle: 'NO LOCAL CLIENT',
    noLocalClientSub: 'Run HowToValorant.exe',
    clientClosedTitle: 'RIOT CLIENT CLOSED',
    clientClosedSub: 'Launch VALORANT',
    waitingGameTitle: 'WAITING FOR VALORANT',
    waitingGameSub: 'Signing in',
    loadingLobby: 'LOADING LOBBY...',
  },
  banner: {
    ingame: 'IN MATCH',
    pregame: 'AGENT SELECT',
    attacking: 'ATTACKING',
    defending: 'DEFENDING',
  },
  table: {
    squad: 'Party',
    allies: 'Allies',
    enemies: 'Enemies',
    avgRank: 'Avg:',
    group: 'Party',
    agent: 'Agent',
    player: 'Player',
    rank: 'Rank',
    peakRank: 'Peak Rank',
    previousRank: 'Previous',
    leaderboard: 'Pos.',
    hsPercent: 'Headshot %',
    winrate: 'WinRate %',
    kd: 'Kills/Deaths',
    earnedRr: 'ΔRR',
    level: 'Level',
    pick: 'Pick',
    partyTitle: (n: number) => `Party ${n}`,
  },
  loadout: {
    close: 'Close',
    buddy: 'Buddy',
  },
  settings: {
    title: 'SETTINGS',
    close: 'Close',
    language: 'Language',
    languageEs: 'Español',
    languageEn: 'English',
    featuredWeapon: 'Featured weapon',
    shortcut: 'Global shortcut',
    overlayOpacity: 'Overlay opacity',
    columnsHeading: 'Columns',
    optionsHeading: 'Options',
    localCacheLabel: 'Local image cache',
    clearCache: 'Clear cache',
    cacheCleared: 'Cleared',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    columns: {
      skin: 'Skin',
      rr: 'RR',
      earnedRr: 'ΔRR',
      peakRank: 'Peak Rank',
      previousRank: 'Previous Act',
      leaderboard: 'Leaderboard',
      headshotPercent: 'Headshot %',
      winrate: 'WinRate %',
      kd: 'Kills/Deaths',
      level: 'Level',
    },
    options: {
      peakRankAct: 'Peak Rank Act',
      shortRanks: 'Short ranks',
      autoHideLeaderboard: 'Auto-hide Leaderboard',
      lastPlayed: 'Player history',
      discordRpc: 'Discord RPC',
    },
  },
};

export function getTranslations(lang: AppLanguage): Translations {
  return lang === 'en' ? EN : ES;
}

const GAMEMODE_ES: Record<string, string> = {
  'Custom Game': 'Partida personalizada',
  'New Map': 'Mapa nuevo',
  Competitive: 'Competitivo',
  Unrated: 'Normal',
  Swiftplay: 'Partida rápida',
  'Spike Rush': 'Fiebre de la Spike',
  Deathmatch: 'Combate a muerte',
  Escalation: 'Carrera armamentística',
  Replication: 'Réplica',
  'Team Deathmatch': 'Combate a muerte por equipos',
  Custom: 'Personalizada',
  'Snowball Fight': 'Pelea de bolas de nieve',
  'All Random One Site': 'Aleatorio un sitio',
  Matchmaking: 'Emparejamiento',
};

export function translateGamemode(mode: string, lang: AppLanguage): string {
  if (lang === 'en') return mode;
  return GAMEMODE_ES[mode] ?? mode;
}

const RANK_ES_PREFIX: Array<[string, string]> = [
  ['Unranked', 'Sin rango'],
  ['UnR', 'S/R'],
  ['Iron', 'Hierro'],
  ['Bronze', 'Bronce'],
  ['Silver', 'Plata'],
  ['Gold', 'Oro'],
  ['Platinum', 'Platino'],
  ['Diamond', 'Diamante'],
  ['Ascendant', 'Ascendente'],
  ['Immortal', 'Inmortal'],
  ['Radiant', 'Radiante'],
];

export function translateRankName(rankName: string, lang: AppLanguage): string {
  if (lang === 'en' || !rankName) return rankName;
  for (const [en, es] of RANK_ES_PREFIX) {
    if (rankName === en) return es;
    if (rankName.startsWith(`${en} `)) {
      return `${es}${rankName.slice(en.length)}`;
    }
  }
  return rankName;
}
