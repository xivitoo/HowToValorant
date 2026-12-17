import {
  Layers,
  RefreshCw,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { getTranslations, translateGamemode } from '../i18n/translations';
import type { AppLanguage, ConnectionStatus, MatchStatePayload } from '../types/valorant';
import { SpikeIcon, ValorantMark } from './ValorantIcons';

interface MatchHeaderProps {
  match: MatchStatePayload;
  connection: ConnectionStatus;
  language: AppLanguage;
  overlayMode: boolean;
  shortcut: string;
  inTauri: boolean;
  onToggleOverlay: () => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
}

function getStatusDisplay(
  match: MatchStatePayload,
  connection: ConnectionStatus,
  inTauri: boolean,
  language: AppLanguage
): { label: string; colorClass: string } {
  const t = getTranslations(language);
  if (!inTauri) {
    return { label: t.status.noLocalClient, colorClass: 'text-[#8B97A4]' };
  }
  if (!connection.riotClientRunning) {
    return { label: t.status.clientClosed, colorClass: 'text-[#8B97A4]' };
  }
  if (!connection.valorantRunning) {
    return { label: t.status.gameClosed, colorClass: 'text-amber-300' };
  }
  if (match.state === 'INGAME') {
    return { label: t.status.ingame, colorClass: 'text-emerald-400' };
  }
  if (match.state === 'PREGAME') {
    return { label: t.status.pregame, colorClass: 'text-amber-300' };
  }
  if (match.state === 'MENUS') {
    if (match.partyState === 'MATCHMAKING') {
      return { label: t.status.matchmaking, colorClass: 'text-sky-300' };
    }
    return { label: t.status.lobby, colorClass: 'text-sky-400' };
  }
  return { label: t.status.connecting, colorClass: 'text-[#8B97A4]' };
}

export function MatchHeader({
  match,
  connection,
  language,
  overlayMode,
  shortcut,
  inTauri,
  onToggleOverlay,
  onRefresh,
  onOpenSettings,
}: MatchHeaderProps) {
  const t = getTranslations(language);
  const shortServer = match.serverId
    ? match.serverId.split('.').slice(2).join('.') || match.serverId
    : null;

  const statusInfo = getStatusDisplay(match, connection, inTauri, language);
  const translatedMode = match.gamemode ? translateGamemode(match.gamemode, language) : '';

  return (
    <header
      data-tauri-drag-region={overlayMode ? true : undefined}
      className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ECE8E1]/12 bg-[#0F1923]/95 px-5 py-2.5 select-none"
    >
      <div className="flex items-center gap-5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <ValorantMark className="h-5 w-5" />
          <span className="font-display text-lg font-bold tracking-wider text-[#ECE8E1] whitespace-nowrap">
            HOWTOVALORANT
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8B97A4] min-w-0">
          <span className={`font-semibold whitespace-nowrap ${statusInfo.colorClass}`}>
            {statusInfo.label}
          </span>

          {match.mapName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-display text-sm font-bold tracking-wide text-[#ECE8E1] whitespace-nowrap">
                {match.mapName.toUpperCase()}
              </span>
            </>
          )}

          {match.side && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                  match.side === 'ATTACK' ? 'text-[#FF4655]' : 'text-[#38E4AE]'
                }`}
              >
                {match.side === 'ATTACK' ? (
                  <>
                    <SpikeIcon className="h-3.5 w-3.5" />
                    <span>{t.header.attacking}</span>
                  </>
                ) : (
                  <>
                    <Shield className="h-3.5 w-3.5" />
                    <span>{t.header.defending}</span>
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
                <span className="font-mono-tabular font-bold text-[#ECE8E1] whitespace-nowrap">
                  {match.allyScore} - {match.enemyScore}
                </span>
              </>
            )}

          {match.state !== 'DISCONNECTED' && translatedMode && (
            <>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{translatedMode}</span>
            </>
          )}

          {shortServer && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[#8B97A4] whitespace-nowrap">
                {shortServer}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center justify-center rounded-[2px] border border-[#ECE8E1]/14 bg-[#162230] p-1.5 text-[#ECE8E1]/80 hover:border-[#ECE8E1]/30 hover:text-white transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655]"
          title={t.header.refresh}
          aria-label={t.header.refresh}
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center justify-center rounded-[2px] border border-[#ECE8E1]/14 bg-[#162230] p-1.5 text-[#ECE8E1]/80 hover:border-[#ECE8E1]/30 hover:text-white transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655]"
          title={t.header.settings}
          aria-label={t.header.settings}
        >
          <Settings className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleOverlay}
          className={`inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF4655] ${
            overlayMode
              ? 'bg-[#FF4655] text-white hover:bg-[#E13847]'
              : 'border border-[#FF4655]/60 bg-[#FF4655]/15 text-[#ECE8E1] hover:bg-[#FF4655] hover:text-white'
          }`}
          title={shortcut}
        >
          {overlayMode ? <X className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
          <span>{overlayMode ? t.header.closeOverlay : t.header.overlay}</span>
          <span className="hidden md:inline font-mono-tabular text-[10px] opacity-80">
            {shortcut}
          </span>
        </button>
      </div>
    </header>
  );
}
