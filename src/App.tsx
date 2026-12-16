import { useEffect, useState } from 'react';
import { Monitor, Shield, ShieldCheck, Swords, WifiOff } from 'lucide-react';
import { ChatPanel } from './components/ChatPanel';
import { MatchHeader } from './components/MatchHeader';
import { PlayerTable } from './components/PlayerTable';
import { SettingsModal } from './components/SettingsModal';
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
  type GameChatMessage,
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
    message: inTauri
      ? 'Comprobando estado de Riot Client y lockfile...'
      : 'Ejecutándose en navegador web sin acceso al lockfile local de Riot Client.',
  });
  const [loading, setLoading] = useState(true);
  const [overlayMode, setOverlayMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<GameChatMessage[]>([]);
  const [chatUnread, setChatUnread] = useState(0);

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
            if (payload.state !== 'INGAME') {
              setChatMessages([]);
              setChatUnread(0);
              setShowChat(false);
            }
            setLoading(false);
          },
          onConnectionStatus: (status) => {
            setConnection(status);
          },
          onChatMessage: (msg) => {
            setChatMessages((prev) => [...prev.slice(-49), msg]);
            setChatUnread((u) => u + 1);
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

  const handleToggleChat = () => {
    setShowChat((prev) => {
      if (!prev) setChatUnread(0);
      return !prev;
    });
  };

  const bgAlpha = overlayMode ? settings.overlayOpacity : 0.98;

  return (
    <div
      className={`min-h-screen flex flex-col text-slate-100 transition-colors ${
        overlayMode ? 'border border-white/[0.14]' : ''
      }`}
      style={{
        backgroundColor: `rgba(11, 14, 20, ${bgAlpha})`,
      }}
    >
      <MatchHeader
        match={match}
        connection={connection}
        overlayMode={overlayMode}
        shortcut={settings.shortcut}
        inTauri={inTauri}
        showChat={showChat}
        chatUnread={chatUnread}
        onToggleOverlay={handleToggleOverlay}
        onRefresh={handleRefresh}
        onOpenSettings={() => setShowSettings(true)}
        onToggleChat={handleToggleChat}
      />

      <main className="flex-1 px-5 py-4 space-y-4 overflow-y-auto">
        {loading ? (
          <div className="space-y-3">
            <div className="h-9 rounded-lg bg-white/[0.04] animate-pulse" />
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-[44px] rounded-md bg-white/[0.03] border border-white/[0.04] animate-pulse"
              />
            ))}
          </div>
        ) : !inTauri ? (
          <div className="mx-auto max-w-xl my-12 rounded-lg border border-white/[0.08] bg-[#111622] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white/[0.05] border border-white/[0.08]">
                <WifiOff className="h-5 w-5 text-slate-300" />
              </div>
              <div>
                <h1 className="font-display text-base font-bold text-white">
                  Ejecuta la aplicación de escritorio en Windows
                </h1>
                <p className="text-xs text-slate-400">
                  Sin cliente local conectado en este navegador
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              HowToValorant no muestra datos simulados ni inventados. Para detectar en tiempo
              real si Riot Client está cerrado o abierto, tu estado en lobby, entrada a partida,
              mapa, bando (atacando o defendiendo) y estadísticas reales de los jugadores,
              ejecuta el instalador nativo de Windows generado por Tauri.
            </p>

            <div className="flex items-start gap-2.5 rounded-md border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs text-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Lectura 100 % pasiva del <span className="font-mono-tabular">lockfile</span> y
                WebSocket local de Riot Client, compatible con Riot Vanguard.
              </span>
            </div>
          </div>
        ) : match.state === 'DISCONNECTED' ? (
          <div className="mx-auto max-w-xl my-12 rounded-lg border border-white/[0.08] bg-[#111622] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white/[0.05] border border-white/[0.08]">
                <Monitor className="h-5 w-5 text-slate-300" />
              </div>
              <div>
                <h1 className="font-display text-base font-bold text-white">
                  {!connection.riotClientRunning
                    ? 'Cliente de Riot cerrado'
                    : 'Riot Client abierto — Esperando a VALORANT'}
                </h1>
                <p className="text-xs text-slate-400">{connection.message}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                <div className="text-slate-400">Riot Client (lockfile)</div>
                <div
                  className={`mt-0.5 font-semibold ${
                    connection.riotClientRunning ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {connection.riotClientRunning ? 'Abierto' : 'Cerrado'}
                </div>
              </div>
              <div className="rounded-md border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                <div className="text-slate-400">Proceso VALORANT</div>
                <div
                  className={`mt-0.5 font-semibold ${
                    connection.valorantRunning ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {connection.valorantRunning ? 'En ejecución' : 'Cerrado'}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-md border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs text-emerald-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                En cuanto inicies VALORANT, HowToValorant detectará automáticamente si estás
                en lobby, entrando a partida, el mapa, si atacas o defiendes y los datos reales
                de la sala. Pulsa{' '}
                <span className="font-mono-tabular font-semibold">{settings.shortcut}</span>{' '}
                para mostrar u ocultar el overlay.
              </span>
            </div>
          </div>
        ) : match.players.length === 0 ? (
          <div className="mx-auto max-w-lg my-12 rounded-lg border border-white/[0.08] bg-[#111622] p-6 text-center space-y-2">
            <h2 className="font-display text-sm font-semibold text-white">
              Sincronizando datos reales de Riot
            </h2>
            <p className="text-xs text-slate-400">
              Leyendo presencia y datos de la sala actual...
            </p>
          </div>
        ) : (
          <>
            {/* Live Match Summary Strip (Pregame / Ingame) */}
            {(match.state === 'PREGAME' || match.state === 'INGAME') && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#111622]/90 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <span className="text-slate-400 mr-1.5">Estado:</span>
                    <span
                      className={`font-semibold ${
                        match.state === 'INGAME' ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {match.state === 'INGAME'
                        ? 'En partida'
                        : 'Entrando a partida (Selección de agente)'}
                    </span>
                  </div>

                  {match.mapName && (
                    <div>
                      <span className="text-slate-400 mr-1.5">Mapa:</span>
                      <span className="font-semibold text-white">{match.mapName}</span>
                    </div>
                  )}

                  {match.side && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">Bando:</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          match.side === 'ATTACK' ? 'text-rose-400' : 'text-sky-400'
                        }`}
                      >
                        {match.side === 'ATTACK' ? (
                          <>
                            <Swords className="h-3.5 w-3.5" />
                            <span>Atacando</span>
                          </>
                        ) : (
                          <>
                            <Shield className="h-3.5 w-3.5" />
                            <span>Defendiendo</span>
                          </>
                        )}
                      </span>
                    </div>
                  )}
                </div>

                {match.state === 'INGAME' &&
                  match.allyScore !== null &&
                  match.enemyScore !== null && (
                    <div className="font-mono-tabular text-xs font-semibold text-slate-100">
                      Marcador: <span className="text-sky-400">{match.allyScore}</span>
                      <span className="mx-1 text-slate-500">-</span>
                      <span className="text-rose-400">{match.enemyScore}</span>
                    </div>
                  )}
              </div>
            )}

            {showChat && match.state === 'INGAME' && (
              <ChatPanel
                messages={chatMessages}
                allyTeamId={match.allyTeamId}
                onClose={() => setShowChat(false)}
              />
            )}

            <PlayerTable
              players={match.players}
              allyTeamId={match.allyTeamId}
              gameState={match.state}
              settings={settings}
            />

            {match.state === 'INGAME' && (
              <p className="text-[11px] text-slate-500">
                Haz clic en cualquier jugador para ver todas sus skins equipadas y gun buddies.
                Pulsa{' '}
                <span className="font-mono-tabular text-slate-400">{settings.shortcut}</span>{' '}
                para mostrar u ocultar la ventana al instante.
              </p>
            )}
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
