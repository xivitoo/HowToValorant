import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type ConnectionStatus,
  type GameChatMessage,
  type MatchStatePayload,
} from '../types/valorant';

const SETTINGS_STORAGE_KEY = 'howtovalorant_settings_v1';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function loadAppSettings(): Promise<AppSettings> {
  if (isTauriRuntime()) {
    try {
      return await invoke<AppSettings>('get_settings');
    } catch {
      return DEFAULT_SETTINGS;
    }
  }
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<AppSettings> {
  if (isTauriRuntime()) {
    return await invoke<AppSettings>('update_settings', { newSettings: settings });
  }
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  return settings;
}

export async function fetchMatchState(): Promise<MatchStatePayload | null> {
  if (!isTauriRuntime()) return null;
  return await invoke<MatchStatePayload>('get_match_state');
}

export async function triggerManualRefresh(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('refresh_match');
}

export async function toggleDesktopOverlayMode(enabled: boolean): Promise<boolean> {
  if (!isTauriRuntime()) return enabled;
  return await invoke<boolean>('set_overlay_mode', { enabled });
}

export async function clearDesktopImageCache(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke('clear_image_cache');
}

const memoryImageCache = new Map<string, string>();

export async function resolveCachedImageUrl(url: string): Promise<string> {
  if (!url) return '';
  const hit = memoryImageCache.get(url);
  if (hit) return hit;

  if (isTauriRuntime()) {
    try {
      const dataUri = await invoke<string>('get_cached_image', { url });
      memoryImageCache.set(url, dataUri);
      return dataUri;
    } catch {
      return url;
    }
  }

  return url;
}

export async function subscribeTauriEvents(handlers: {
  onMatchState: (payload: MatchStatePayload) => void;
  onConnectionStatus: (status: ConnectionStatus) => void;
  onChatMessage: (msg: GameChatMessage) => void;
}): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => {};
  }

  const unlisteners: UnlistenFn[] = [];
  unlisteners.push(
    await listen<MatchStatePayload>('match-state-updated', (e) => {
      handlers.onMatchState(e.payload);
    })
  );
  unlisteners.push(
    await listen<ConnectionStatus>('connection-status', (e) => {
      handlers.onConnectionStatus(e.payload);
    })
  );
  unlisteners.push(
    await listen<GameChatMessage>('game-chat-message', (e) => {
      handlers.onChatMessage(e.payload);
    })
  );

  return () => {
    for (const unlisten of unlisteners) {
      unlisten();
    }
  };
}
