import { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { MatchHeader } from './components/MatchHeader';
import { PlayerTable } from './components/PlayerTable';
import { SettingsModal } from './components/SettingsModal';
import { SpikeIcon, ValorantMark } from './components/ValorantIcons';
import { getTranslations } from './i18n/translations';
import {
  clearDesktopImageCache,
  fetchMatchState,
  isTauriRuntime,
  loadAppSettings,
  saveAppSettings,
  subscribeTauriEvents,
  toggleDesktopOverlayMode,
  triggerManualRefresh,
} from './services/tauriBridge';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type ConnectionStatus,
  type MatchStatePayload,
} from './types/valorant';

const EMPTY_MATCH: MatchStatePayload = {
  state: 'DISCONNECTED',
  matchId: null,
  mapName: null,
  mapSplash: null,
  gamemode: '',
  queueId: null,
  partyState: null,
  side: null,
  allyScore: null,
  enemyScore: null,
  serverId: null,
  allyTeamId: 'Blue',
  selfPuuid: null,
  region: null,
  players: [],
  updatedAt: 0,
};

export default function App() {
  const inTauri = isTauriRuntime();

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [match, setMatch] = useState<MatchStatePayload>(EMPTY_MATCH);
  const [connection, setConnection] = useState<ConnectionStatus>({
    connected: false,
    riotClientRunning: false,
    valorantRunning: false,
    state: 'DISCONNECTED',
    region: null,
    message: '',
  });
  const [loading, setLoading] = useState(true);
  const [overlayMode, setOverlayMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const t = getTranslations(settings.language);

  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  useEffect(() => {
    let cleanup = () => {};
    let active = true;

    (async () => {
      const loadedSettings = await loadAppSettings();
      if (!active) return;
      setSettings(loadedSettings);

      if (inTauri) {
        const initialMatch = await fetchMatchState();
        if (active && initialMatch) {
          setMatch(initialMatch);
        }
        setLoading(false);

        cleanup = await subscribeTauriEvents({
          onMatchState: (payload) => {
            setMatch(payload);
            setLoading(false);
          },
          onConnectionStatus: (status) => {
            setConnection(status);
          },
        });
      } else {
        setLoading(false);
      }
    })();

    return () => {
      active = false;
      cleanup();
    };
  }, [inTauri]);

  const handleToggleOverlay = async () => {
    const next = !overlayMode;
    await toggleDesktopOverlayMode(next);
    setOverlayMode(next);
  };

  const handleRefresh = async () => {
    await triggerManualRefresh();
  };

  const handleSaveSettings = async (nextSettings: AppSettings) => {
    const saved = await saveAppSettings(nextSettings);
    setSettings(saved);
  };

  const clampedOpacity = Math.min(1, Math.max(0.5, settings.overlayOpacity));
  const bgAlpha = overlayMode ? clampedOpacity : 0.98;

  return (
    <div
      className={`min-h-screen flex flex-col text-[#ECE8E1] transition-colors ${
        overlayMode ? 'border border-[#ECE8E1]/20' : ''
      }`}
      style={{
        backgroundColor: `rgba(15, 25, 35, ${bgAlpha})`,
      }}
    >
      <MatchHeader
        match={match}
        connection={connection}
        language={settings.language}
        overlayMode={overlayMode}
        shortcut={settings.shortcut}
        inTauri={inTauri}
        onToggleOverlay={handleToggleOverlay}
        onRefresh={handleRefresh}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="flex-1 px-5 py-4 space-y-3.5 overflow-y-auto">
        {loading ? (
          <div className="space-y-2.5">
            <div className="h-9 rounded-[2px] bg-[#ECE8E1]/[0.05] animate-pulse" />
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[44px] rounded-[2px] bg-[#162230]/60 border border-[#ECE8E1]/[0.05] animate-pulse"
              />
            ))}
          </div>
        ) : !inTauri ? (
          <div className="mx-auto max-w-md my-16 rounded-[2px] border border-[#ECE8E1]/15 bg-[#162230] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <ValorantMark className="h-7 w-7 shrink-0" />
              <div>
                <h1 className="font-display text-lg font-bold tracking-wider uppercase text-[#ECE8E1]">
                  {t.emptyStates.noLocalClientTitle}
                </h1>
                <p className="text-xs text-[#8B97A4]">{t.emptyStates.noLocalClientSub}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-[2px] border border-[#ECE8E1]/10 bg-[#0F1923] px-3 py-2">
                <div className="text-[#8B97A4]">Riot Client</div>
                <div className="mt-0.5 font-mono-tabular font-semibold text-[#FF4655]">
                  OFF
                </div>
              </div>
              <div className="rounded-[2px] border border-[#ECE8E1]/10 bg-[#0F1923] px-3 py-2">
                <div className="text-[#8B97A4]">VALORANT</div>
                <div className="mt-0.5 font-mono-tabular font-semibold text-[#8B97A4]">
                  OFF
                </div>
              </div>
            </div>
          </div>
        ) : match.state === 'DISCONNECTED' ? (
          <div className="mx-auto max-w-md my-16 rounded-[2px] border border-[#ECE8E1]/15 bg-[#162230] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <ValorantMark className="h-7 w-7 shrink-0" />
              <div>
                <h1 className="font-display text-lg font-bold tracking-wider uppercase text-[#ECE8E1]">
                  {!connection.riotClientRunning
                    ? t.emptyStates.clientClosedTitle
                    : t.emptyStates.waitingGameTitle}
                </h1>
                <p className="text-xs text-[#8B97A4]">
                  {!connection.riotClientRunning
                    ? t.emptyStates.clientClosedSub
                    : t.emptyStates.waitingGameSub}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-[2px] border border-[#ECE8E1]/10 bg-[#0F1923] px-3 py-2">
                <div className="text-[#8B97A4]">Riot Client</div>
                <div
                  className={`mt-0.5 font-mono-tabular font-semibold ${
                    connection.riotClientRunning ? 'text-[#38E4AE]' : 'text-[#FF4655]'
                  }`}
                >
                  {connection.riotClientRunning ? 'ON' : 'OFF'}
                </div>
              </div>
              <div className="rounded-[2px] border border-[#ECE8E1]/10 bg-[#0F1923] px-3 py-2">
                <div className="text-[#8B97A4]">VALORANT</div>
                <div
                  className={`mt-0.5 font-mono-tabular font-semibold ${
                    connection.valorantRunning ? 'text-[#38E4AE]' : 'text-[#8B97A4]'
                  }`}
                >
                  {connection.valorantRunning ? 'ON' : 'OFF'}
                </div>
              </div>
            </div>
          </div>
        ) : match.players.length === 0 ? (
          <div className="mx-auto max-w-sm my-16 rounded-[2px] border border-[#ECE8E1]/15 bg-[#162230] p-5 text-center">
            <h2 className="font-display text-base font-bold tracking-wider uppercase text-[#ECE8E1]">
              {t.emptyStates.loadingLobby}
            </h2>
          </div>
        ) : (
          <>
            {(match.state === 'PREGAME' || match.state === 'INGAME') && (
              <div className="relative overflow-hidden rounded-[2px] border border-[#ECE8E1]/12 bg-[#162230] px-4 py-2.5">
                {match.mapSplash && (
                  <img
                    src={match.mapSplash}
                    alt={match.mapName ?? 'Map'}
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
                  />
                )}
                <div className="relative flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span
                      className={`font-display text-sm font-bold tracking-wider uppercase ${
                        match.state === 'INGAME' ? 'text-[#38E4AE]' : 'text-amber-300'
                      }`}
                    >
                      {match.state === 'INGAME' ? t.banner.ingame : t.banner.pregame}
                    </span>

                    {match.mapName && (
                      <span className="font-display text-sm font-bold tracking-wider uppercase text-[#ECE8E1]">
                        {match.mapName}
                      </span>
                    )}

                    {match.side && (
                      <span
                        className={`inline-flex items-center gap-1 font-display text-sm font-bold tracking-wider uppercase ${
                          match.side === 'ATTACK' ? 'text-[#FF4655]' : 'text-[#38E4AE]'
                        }`}
                      >
                        {match.side === 'ATTACK' ? (
                          <>
                            <SpikeIcon className="h-3.5 w-3.5" />
                            <span>{t.banner.attacking}</span>
                          </>
                        ) : (
                          <>
                            <Shield className="h-3.5 w-3.5" />
                            <span>{t.banner.defending}</span>
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {match.state === 'INGAME' &&
                    match.allyScore !== null &&
                    match.enemyScore !== null && (
                      <div className="font-mono-tabular text-sm font-bold text-[#ECE8E1]">
                        <span className="text-[#38E4AE]">{match.allyScore}</span>
                        <span className="mx-1.5 text-[#8B97A4]">-</span>
                        <span className="text-[#FF4655]">{match.enemyScore}</span>
                      </div>
                    )}
                </div>
              </div>
            )}

            <PlayerTable
              players={match.players}
              allyTeamId={match.allyTeamId}
              gameState={match.state}
              settings={settings}
            />
          </>
        )}
      </main>

      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClearCache={clearDesktopImageCache}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
