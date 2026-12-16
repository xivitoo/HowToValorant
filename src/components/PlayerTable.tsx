import { useState } from 'react';
import { ChevronDown, ChevronRight, EyeOff, History } from 'lucide-react';
import {
  PARTY_COLORS,
  type AppSettings,
  type GameState,
  type PlayerRow,
} from '../types/valorant';
import { CachedImg } from './CachedImg';
import { LoadoutDrawer } from './LoadoutDrawer';

interface PlayerTableProps {
  players: PlayerRow[];
  allyTeamId: string;
  gameState: GameState;
  settings: AppSettings;
}

function formatAgo(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

function hsColorClass(hs: number | null): string {
  if (hs === null) return 'text-slate-500';
  if (hs >= 30) return 'text-emerald-400';
  if (hs >= 22) return 'text-amber-300';
  return 'text-slate-300';
}

function wrColorClass(wr: number | null): string {
  if (wr === null) return 'text-slate-500';
  if (wr >= 55) return 'text-emerald-400';
  if (wr >= 48) return 'text-amber-300';
  return 'text-rose-400';
}

function levelColorClass(level: number | null): string {
  if (level === null) return 'text-slate-600';
  if (level >= 400) return 'text-cyan-300';
  if (level >= 300) return 'text-yellow-300';
  if (level >= 200) return 'text-indigo-300';
  if (level >= 100) return 'text-orange-300';
  return 'text-slate-300';
}

function TeamSection({
  title,
  accentClass,
  players,
  gameState,
  settings,
  showLeaderboard,
  expandedPuuid,
  onToggleExpand,
}: {
  title: string;
  accentClass: string;
  players: PlayerRow[];
  gameState: GameState;
  settings: AppSettings;
  showLeaderboard: boolean;
  expandedPuuid: string | null;
  onToggleExpand: (puuid: string) => void;
}) {
  const cols = settings.columns;
  const showSkinCol = cols.skin && gameState === 'INGAME';
  const showAgentCol = gameState !== 'MENUS';

  const rankedPlayers = players.filter((p) => p.rankTier > 2);
  const avgTier =
    rankedPlayers.length > 0
      ? Math.round(
          rankedPlayers.reduce((sum, p) => sum + p.rankTier, 0) / rankedPlayers.length
        )
      : 0;
  const avgSample = rankedPlayers.find((p) => p.rankTier === avgTier) ?? rankedPlayers[0];

  return (
    <section className="border border-white/[0.08] rounded-lg overflow-hidden bg-[#111622]/85">
      {/* Team Section Header */}
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.07] bg-white/[0.02] px-4 py-2">
        <div className="flex items-center gap-3">
          <h2 className={`font-display text-xs font-bold tracking-wide uppercase ${accentClass}`}>
            {title}
          </h2>
          <span className="text-xs text-slate-400 font-mono-tabular">
            {players.length} {players.length === 1 ? 'jugador' : 'jugadores'}
          </span>
        </div>

        {avgSample && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Media del equipo:</span>
            <span className="font-medium text-slate-200">{avgSample.rankName}</span>
          </div>
        )}
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400">
              <th className="py-2 pl-3 pr-2 w-12">Grupo</th>
              <th className="py-2 px-2 min-w-[200px]">
                {showAgentCol ? 'Agente y Jugador' : 'Jugador'}
              </th>
              <th className="py-2 px-2 min-w-[140px]">Rango Actual</th>
              {cols.peakRank && <th className="py-2 px-2 min-w-[130px]">Peak Rank</th>}
              {cols.previousRank && <th className="py-2 px-2 min-w-[115px]">Acto Ant.</th>}
              {showLeaderboard && <th className="py-2 px-2 text-right w-14">Pos.</th>}
              {cols.headshotPercent && <th className="py-2 px-2 text-right w-14">HS %</th>}
              {cols.winrate && <th className="py-2 px-2 text-right w-24">WR %</th>}
              {cols.kd && <th className="py-2 px-2 text-right w-14">K/D</th>}
              {cols.earnedRr && <th className="py-2 px-2 text-right w-20">ΔRR</th>}
              {cols.level && <th className="py-2 px-2 text-right w-14">Nivel</th>}
              {showSkinCol && (
                <th className="py-2 pl-2 pr-4 min-w-[180px]">{settings.featuredWeapon}</th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-white/[0.05] text-[13px]">
            {players.map((player) => {
              const isExpanded = expandedPuuid === player.puuid;
              const partyColor = player.partyGroup > 0 ? PARTY_COLORS[player.partyGroup] : null;
              const canExpand = gameState === 'INGAME' && player.loadoutWeapons.length > 0;

              return (
                <PlayerRowGroup
                  key={player.puuid}
                  player={player}
                  isExpanded={isExpanded}
                  canExpand={canExpand}
                  partyColor={partyColor}
                  showAgentCol={showAgentCol}
                  showSkinCol={showSkinCol}
                  showLeaderboard={showLeaderboard}
                  settings={settings}
                  onToggleExpand={() => canExpand && onToggleExpand(player.puuid)}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PlayerRowGroup({
  player,
  isExpanded,
  canExpand,
  partyColor,
  showAgentCol,
  showSkinCol,
  showLeaderboard,
  settings,
  onToggleExpand,
}: {
  player: PlayerRow;
  isExpanded: boolean;
  canExpand: boolean;
  partyColor: string | null;
  showAgentCol: boolean;
  showSkinCol: boolean;
  showLeaderboard: boolean;
  settings: AppSettings;
  onToggleExpand: () => void;
}) {
  const cols = settings.columns;

  const colCount =
    3 +
    (cols.peakRank ? 1 : 0) +
    (cols.previousRank ? 1 : 0) +
    (showLeaderboard ? 1 : 0) +
    (cols.headshotPercent ? 1 : 0) +
    (cols.winrate ? 1 : 0) +
    (cols.kd ? 1 : 0) +
    (cols.earnedRr ? 1 : 0) +
    (cols.level ? 1 : 0) +
    (showSkinCol ? 1 : 0);

  return (
    <>
      <tr
        onClick={onToggleExpand}
        className={`h-[44px] transition-colors ${
          canExpand ? 'cursor-pointer hover:bg-white/[0.04]' : 'hover:bg-white/[0.02]'
        } ${player.isSelf ? 'bg-amber-400/[0.045]' : ''}`}
      >
        {/* Party Group Indicator */}
        <td className="py-1.5 pl-3 pr-2">
          {partyColor ? (
            <div
              className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold"
              style={{ color: partyColor }}
              title={`Escuadra ${player.partyGroup}`}
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-[2px]"
                style={{ backgroundColor: partyColor }}
              />
              <span>P{player.partyGroup}</span>
            </div>
          ) : (
            <span className="text-slate-600 text-xs">—</span>
          )}
        </td>

        {/* Agent + Player Name */}
        <td className="py-1.5 px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {showAgentCol && (
              <div className="relative shrink-0">
                <CachedImg
                  src={player.agentIcon}
                  alt={player.agentName || 'Agente'}
                  fallbackText={player.agentName || '?'}
                  className={`h-8 w-8 rounded object-cover border border-white/10 ${
                    player.selectionState === 'selected' ? 'opacity-65' : ''
                  }`}
                />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`font-medium truncate max-w-[165px] ${
                    player.isSelf
                      ? 'text-amber-300'
                      : player.isAllyParty
                        ? 'text-sky-300'
                        : 'text-slate-100'
                  }`}
                  title={player.displayName}
                >
                  {player.displayName}
                </span>

                {player.incognito && (
                  <span title="Streamer Mode activo" className="text-slate-500 shrink-0">
                    <EyeOff className="h-3 w-3" />
                  </span>
                )}

                {player.previouslyPlayed && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[11px] text-amber-300 shrink-0"
                    title={`Ya jugaste con ${player.displayName} (${player.previouslyPlayed.lastAgent}) hace ${formatAgo(player.previouslyPlayed.secondsAgo)} · ${player.previouslyPlayed.times}x`}
                  >
                    <History className="h-3 w-3" />
                    <span className="font-mono-tabular">{player.previouslyPlayed.times}x</span>
                  </span>
                )}
              </div>

              {showAgentCol && (
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <span className="truncate">
                    {player.agentName || 'Sin elegir'}
                  </span>
                  {player.selectionState === 'selected' && (
                    <span className="text-amber-400/90">· Preselección</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </td>

        {/* Current Rank + RR */}
        <td className="py-1.5 px-2">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <CachedImg
              src={player.rankIcon}
              alt={player.rankName}
              fallbackText={player.rankName}
              className="h-6 w-6 object-contain shrink-0"
            />
            <div className="leading-tight">
              <div className="text-xs font-medium text-slate-100">{player.rankName}</div>
              {cols.rr && player.rankTier > 2 && (
                <div className="font-mono-tabular text-[11px] text-slate-400">
                  {player.rr} RR
                </div>
              )}
            </div>
          </div>
        </td>

        {/* Peak Rank + Act */}
        {cols.peakRank && (
          <td className="py-1.5 px-2">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <CachedImg
                src={player.peakRankIcon}
                alt={player.peakRankName}
                fallbackText={player.peakRankName}
                className="h-5 w-5 object-contain shrink-0"
              />
              <div className="leading-tight">
                <span className="text-xs text-slate-200">{player.peakRankName}</span>
                {player.peakRankAct && (
                  <span className="ml-1 font-mono-tabular text-[11px] text-slate-400">
                    ({player.peakRankAct})
                  </span>
                )}
              </div>
            </div>
          </td>
        )}

        {/* Previous Act Rank */}
        {cols.previousRank && (
          <td className="py-1.5 px-2">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <CachedImg
                src={player.previousRankIcon}
                alt={player.previousRankName}
                fallbackText={player.previousRankName}
                className="h-5 w-5 object-contain shrink-0"
              />
              <span className="text-xs text-slate-300">{player.previousRankName}</span>
            </div>
          </td>
        )}

        {/* Leaderboard Position */}
        {showLeaderboard && (
          <td className="py-1.5 px-2 text-right font-mono-tabular text-xs text-amber-300">
            {player.leaderboard > 0 ? `#${player.leaderboard}` : '—'}
          </td>
        )}

        {/* HS % */}
        {cols.headshotPercent && (
          <td
            className={`py-1.5 px-2 text-right font-mono-tabular text-xs font-semibold ${hsColorClass(
              player.hsPercent
            )}`}
          >
            {player.hsPercent !== null ? `${player.hsPercent}%` : 'N/A'}
          </td>
        )}

        {/* Winrate % */}
        {cols.winrate && (
          <td className="py-1.5 px-2 text-right font-mono-tabular text-xs whitespace-nowrap">
            {player.winRate !== null ? (
              <span>
                <span className={`font-semibold ${wrColorClass(player.winRate)}`}>
                  {player.winRate}%
                </span>
                <span className="text-slate-500 ml-1">({player.gamesCount})</span>
              </span>
            ) : (
              <span className="text-slate-500">N/A</span>
            )}
          </td>
        )}

        {/* K/D */}
        {cols.kd && (
          <td
            className={`py-1.5 px-2 text-right font-mono-tabular text-xs font-medium ${
              player.kd === null
                ? 'text-slate-500'
                : player.kd >= 1.15
                  ? 'text-emerald-400'
                  : player.kd < 0.85
                    ? 'text-rose-400'
                    : 'text-slate-200'
            }`}
          >
            {player.kd !== null ? player.kd.toFixed(2) : 'N/A'}
          </td>
        )}

        {/* Earned RR & AFK */}
        {cols.earnedRr && (
          <td className="py-1.5 px-2 text-right font-mono-tabular text-xs whitespace-nowrap">
            {player.earnedRr !== null ? (
              <span>
                <span
                  className={
                    player.earnedRr > 0
                      ? 'text-emerald-400'
                      : player.earnedRr < 0
                        ? 'text-rose-400'
                        : 'text-slate-300'
                  }
                >
                  {player.earnedRr > 0 ? `+${player.earnedRr}` : player.earnedRr}
                </span>
                {player.afkPenalty !== null && player.afkPenalty > 0 && (
                  <span className="text-orange-400 ml-1">(-{player.afkPenalty})</span>
                )}
              </span>
            ) : (
              <span className="text-slate-500">N/A</span>
            )}
          </td>
        )}

        {/* Level */}
        {cols.level && (
          <td
            className={`py-1.5 px-2 text-right font-mono-tabular text-xs ${levelColorClass(
              player.level
            )}`}
          >
            {player.level !== null ? player.level : 'Oculto'}
          </td>
        )}

        {/* Featured Skin Preview + Expand Cue */}
        {showSkinCol && (
          <td className="py-1.5 pl-2 pr-4">
            <div className="flex items-center justify-between gap-2 min-w-0">
              {player.featuredSkin ? (
                <div
                  className="group relative flex items-center gap-2 min-w-0"
                  title={`${player.featuredSkin.skinName} ${player.featuredSkin.weaponName} — Clic para ver todo el inventario`}
                >
                  <CachedImg
                    src={player.featuredSkin.displayIcon}
                    alt={player.featuredSkin.skinName}
                    fallbackText={player.featuredSkin.weaponName}
                    className="h-6 w-14 object-contain shrink-0"
                  />
                  <span
                    className="text-xs font-medium truncate max-w-[110px]"
                    style={{ color: player.featuredSkin.tierColor ?? '#CBD5E1' }}
                  >
                    {player.featuredSkin.skinName}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-slate-500">—</span>
              )}

              {canExpand && (
                <span className="text-slate-500 shrink-0">
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </span>
              )}
            </div>
          </td>
        )}
      </tr>

      {isExpanded && (
        <tr>
          <td colSpan={colCount} className="p-0">
            <LoadoutDrawer player={player} onClose={onToggleExpand} />
          </td>
        </tr>
      )}
    </>
  );
}

export function PlayerTable({
  players,
  allyTeamId,
  gameState,
  settings,
}: PlayerTableProps) {
  const [expandedPuuid, setExpandedPuuid] = useState<string | null>(null);

  const allies = players.filter((p) => p.teamId === allyTeamId);
  const enemies = players.filter((p) => p.teamId !== allyTeamId);

  const hasLeaderboard = players.some((p) => p.leaderboard > 0);
  const showLeaderboard =
    settings.columns.leaderboard && (!settings.autoHideLeaderboard || hasLeaderboard);

  const handleToggle = (puuid: string) => {
    setExpandedPuuid((prev) => (prev === puuid ? null : puuid));
  };

  return (
    <div className="space-y-4">
      {allies.length > 0 && (
        <TeamSection
          title={gameState === 'MENUS' ? 'Tu Escuadra' : 'Equipo Aliado'}
          accentClass="text-sky-400"
          players={allies}
          gameState={gameState}
          settings={settings}
          showLeaderboard={showLeaderboard}
          expandedPuuid={expandedPuuid}
          onToggleExpand={handleToggle}
        />
      )}

      {enemies.length > 0 && (
        <TeamSection
          title="Equipo Enemigo"
          accentClass="text-rose-400"
          players={enemies}
          gameState={gameState}
          settings={settings}
          showLeaderboard={showLeaderboard}
          expandedPuuid={expandedPuuid}
          onToggleExpand={handleToggle}
        />
      )}
    </div>
  );
}
