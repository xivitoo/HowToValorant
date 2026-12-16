import {
  Layers,
  MessageSquare,
  RefreshCw,
  Settings,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import type { ConnectionStatus, MatchStatePayload } from '../types/valorant';

interface MatchHeaderProps {
  match: MatchStatePayload;
  connection: ConnectionStatus;
  overlayMode: boolean;
  shortcut: string;
  inTauri: boolean;
  showChat: boolean;
  chatUnread: number;
  onToggleOverlay: () => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onToggleChat: () => void;
}

function getStatusDisplay(
  match: MatchStatePayload,
  connection: ConnectionStatus,
  inTauri: boolean
): { label: string; colorClass: string } {
  if (!inTauri) {
    return { label: 'Entorno Web (Sin cliente local)', colorClass: 'text-slate-400' };
  }
  if (!connection.riotClientRunning) {
    return { label: 'Cliente cerrado', colorClass: 'text-slate-400' };
  }
  if (!connection.valorantRunning) {
    return { label: 'Riot Client abierto · Juego cerrado', colorClass: 'text-amber-300' };
  }
  if (match.state === 'INGAME') {
    return { label: 'En partida', colorClass: 'text-emerald-400' };
  }
  if (match.state === 'PREGAME') {
    return { label: 'Entrando a partida · Selección', colorClass: 'text-amber-400' };
  }
  if (match.state === 'MENUS') {
    if (match.partyState === 'MATCHMAKING') {
      return { label: 'En Lobby · Buscando partida', colorClass: 'text-sky-300' };
    }
    return { label: 'En Lobby', colorClass: 'text-sky-400' };
  }
  return { label: 'Conectando...', colorClass: 'text-slate-400' };
}

export function MatchHeader({
  match,
  connection,
  overlayMode,
  shortcut,
  inTauri,
  showChat,
  chatUnread,
  onToggleOverlay,
  onRefresh,
  onOpenSettings,
  onToggleChat,
}: MatchHeaderProps) {
  const shortServer = match.serverId
    ? match.serverId.split('.').slice(2).join('.') || match.serverId
    : null;

  const statusInfo = getStatusDisplay(match, connection, inTauri);

  return (
    <header
      data-tauri-drag-region={overlayMode ? true : undefined}
      className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-3 select-none"
    >
      {/* Left: Brand & Real-Time Game State */}
      <div className="flex items-center gap-6 min-w-0">
        <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          HowToValorant
        </span>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 min-w-0">
          <span className={`font-semibold whitespace-nowrap ${statusInfo.colorClass}`}>
            {statusInfo.label}
          </span>

          {match.mapName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-100 whitespace-nowrap">
                {match.mapName}
              </span>
            </>
          )}

          {match.side && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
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
            </>
          )}

          {match.state === 'INGAME' &&
            match.allyScore !== null &&
            match.enemyScore !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular font-semibold text-slate-100 whitespace-nowrap">
                  {match.allyScore} - {match.enemyScore}
                </span>
              </>
            )}

          {match.state !== 'DISCONNECTED' && match.gamemode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{match.gamemode}</span>
            </>
          )}

          {shortServer && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-slate-400 whitespace-nowrap">
                {shortServer}
              </span>
            </>
          )}

          {connection.region && (
            <>
              <span aria-hidden="true">·</span>
              <span className="uppercase font-mono-tabular text-slate-500 whitespace-nowrap">
                {connection.region}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {match.state === 'INGAME' && (
          <button
            type="button"
            onClick={onToggleChat}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655] ${
              showChat
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-200'
                : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07] hover:text-white'
            }`}
            title="Chat de partida"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat</span>
            {chatUnread > 0 && (
              <span className="font-mono-tabular text-[11px] text-sky-300">
                ({chatUnread})
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 hover:bg-white/[0.08] hover:text-white transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655]"
          title="Actualizar estado real"
          aria-label="Actualizar estado real"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center justify-center rounded-md border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 hover:bg-white/[0.08] hover:text-white transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655]"
          title="Configuración"
          aria-label="Configuración"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleOverlay}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655] ${
            overlayMode
              ? 'bg-[#FF4655] text-white hover:bg-[#E13847]'
              : 'border border-white/[0.12] bg-white/[0.06] text-white hover:bg-white/[0.11]'
          }`}
          title={`Alternar Overlay (${shortcut})`}
        >
          {overlayMode ? <X className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
          <span>{overlayMode ? 'Salir Overlay' : 'Modo Overlay'}</span>
          <span className="hidden md:inline font-mono-tabular text-[10px] opacity-75">
            {shortcut}
          </span>
        </button>
      </div>
    </header>
  );
}
