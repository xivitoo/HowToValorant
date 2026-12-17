import { useState } from 'react';
import { ChevronDown, ChevronRight, History } from 'lucide-react';
import { getTranslations, translateRankName } from '../i18n/translations';
import {
  PARTY_COLORS,
  type AppSettings,
  type GameState,
  type PlayerRow,
} from '../types/valorant';
import { CachedImg } from './CachedImg';
import { LoadoutDrawer } from './LoadoutDrawer';
import { RoleIcon } from './ValorantIcons';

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
  if (hs === null) return 'text-[#8B97A4]/60';
  if (hs >= 30) return 'text-[#38E4AE]';
  if (hs >= 22) return 'text-amber-300';
  return 'text-[#ECE8E1]/80';
}

function wrColorClass(wr: number | null): string {
  if (wr === null) return 'text-[#8B97A4]/60';
  if (wr >= 55) return 'text-[#38E4AE]';
  if (wr >= 48) return 'text-amber-300';
  return 'text-[#FF4655]';
}

function levelColorClass(level: number | null): string {
  if (level === null) return 'text-[#8B97A4]/50';
  if (level >= 400) return 'text-cyan-300';
  if (level >= 300) return 'text-yellow-300';
  if (level >= 200) return 'text-indigo-300';
  if (level >= 100) return 'text-orange-300';
  return 'text-[#ECE8E1]/80';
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
  const t = getTranslations(settings.language);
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
    <section className="border border-[#ECE8E1]/12 rounded-[2px] overflow-hidden bg-[#162230]/90">
      <div className="flex items-center justify-between gap-4 border-b border-[#ECE8E1]/10 bg-[#0F1923]/60 px-4 py-1.5">
        <div className="flex items-center gap-3">
          <h2 className={`font-display text-sm font-bold tracking-wider uppercase ${accentClass}`}>
            {title}
          </h2>
          <span className="text-xs text-[#8B97A4] font-mono-tabular">
            {players.length}
          </span>
        </div>

        {avgSample && (
          <div className="flex items-center gap-2 text-xs text-[#8B97A4]">
            <span>{t.table.avgRank}</span>
            <span className="font-medium text-[#ECE8E1]">
              {translateRankName(avgSample.rankName, settings.language)}
            </span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#ECE8E1]/8 text-[11px] font-medium text-[#8B97A4] whitespace-nowrap">
              <th className="py-2 pl-3 pr-2 w-12">{t.table.group}</th>
              <th className="py-2 px-2 min-w-[205px]">
                {showAgentCol ? t.table.agent : t.table.player}
              </th>
              <th className="py-2 px-2 min-w-[130px]">{t.table.rank}</th>
              {cols.peakRank && <th className="py-2 px-2 min-w-[130px]">{t.table.peakRank}</th>}
              {cols.previousRank && (
                <th className="py-2 px-2 min-w-[115px]">{t.table.previousRank}</th>
              )}
              {showLeaderboard && <th className="py-2 px-2 text-right w-14">{t.table.leaderboard}</th>}
              {cols.headshotPercent && (
                <th className="py-2 px-2 text-right">{t.table.hsPercent}</th>
              )}
              {cols.winrate && <th className="py-2 px-2 text-right">{t.table.winrate}</th>}
              {cols.kd && <th className="py-2 px-2 text-right">{t.table.kd}</th>}
              {cols.earnedRr && <th className="py-2 px-2 text-right">{t.table.earnedRr}</th>}
              {cols.level && <th className="py-2 px-2 text-right w-14">{t.table.level}</th>}
              {showSkinCol && (
                <th className="py-2 pl-2 pr-4 min-w-[175px]">{settings.featuredWeapon}</th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#ECE8E1]/6 text-[13px]">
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
  const t = getTranslations(settings.language);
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

  const rankDisplay = translateRankName(player.rankName, settings.language);
  const peakRankDisplay = translateRankName(player.peakRankName, settings.language);
  const prevRankDisplay = translateRankName(player.previousRankName, settings.language);

  return (
    <>
      <tr
        onClick={onToggleExpand}
        className={`h-[44px] transition-colors ${
          canExpand ? 'cursor-pointer hover:bg-[#ECE8E1]/[0.05]' : 'hover:bg-[#ECE8E1]/[0.025]'
        } ${player.isSelf ? 'bg-amber-300/[0.05]' : ''}`}
      >
        <td className="py-1.5 pl-3 pr-2">
          {partyColor ? (
            <div
              className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold"
              style={{ color: partyColor }}
              title={t.table.partyTitle(player.partyGroup)}
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-[1px]"
                style={{ backgroundColor: partyColor }}
              />
              <span>P{player.partyGroup}</span>
            </div>
          ) : (
            <span className="text-[#8B97A4]/40 text-xs">—</span>
          )}
        </td>

        <td className="py-1.5 px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {showAgentCol && (
              <CachedImg
                src={player.agentIcon}
                alt={player.agentName || t.table.agent}
                fallbackText={player.agentName || '?'}
                className={`h-8 w-8 rounded-[2px] object-cover border border-[#ECE8E1]/15 bg-[#0F1923] shrink-0 ${
                  player.selectionState === 'selected' ? 'opacity-60' : ''
                }`}
              />
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`font-medium truncate max-w-[165px] ${
                    player.isSelf
                      ? 'text-amber-300'
                      : player.isAllyParty
                        ? 'text-[#38E4AE]'
                        : 'text-[#ECE8E1]'
                  }`}
                  title={player.displayName}
                >
                  {player.displayName}
                </span>

                {player.previouslyPlayed && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[11px] text-amber-300 shrink-0"
                    title={`${player.previouslyPlayed.lastAgent} · ${formatAgo(player.previouslyPlayed.secondsAgo)}`}
                  >
                    <History className="h-3 w-3" />
                    <span className="font-mono-tabular">{player.previouslyPlayed.times}x</span>
                  </span>
                )}
              </div>

              {showAgentCol && (
                <div className="flex items-center gap-1.5 text-[11px] text-[#8B97A4]">
                  {player.agentRole && (
                    <RoleIcon role={player.agentRole} className="h-3 w-3 text-[#8B97A4] shrink-0" />
                  )}
                  <span className="truncate">{player.agentName || '—'}</span>
                  {player.selectionState === 'selected' && (
                    <span className="text-amber-300">· {t.table.pick}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </td>

        <td className="py-1.5 px-2">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <CachedImg
              src={player.rankIcon}
              alt={rankDisplay}
              fallbackText={rankDisplay}
              className="h-6 w-6 object-contain shrink-0"
            />
            <div className="leading-tight">
              <div className="text-xs font-medium text-[#ECE8E1]">{rankDisplay}</div>
              {cols.rr && player.rankTier > 2 && (
                <div className="font-mono-tabular text-[11px] text-[#8B97A4]">
                  {player.rr} RR
                </div>
              )}
            </div>
          </div>
        </td>

        {cols.peakRank && (
          <td className="py-1.5 px-2">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <CachedImg
                src={player.peakRankIcon}
                alt={peakRankDisplay}
                fallbackText={peakRankDisplay}
                className="h-5 w-5 object-contain shrink-0"
              />
              <div className="leading-tight">
                <span className="text-xs text-[#ECE8E1]/90">{peakRankDisplay}</span>
                {player.peakRankAct && (
                  <span className="ml-1 font-mono-tabular text-[11px] text-[#8B97A4]">
                    ({player.peakRankAct})
                  </span>
                )}
              </div>
            </div>
          </td>
        )}

        {cols.previousRank && (
          <td className="py-1.5 px-2">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <CachedImg
                src={player.previousRankIcon}
                alt={prevRankDisplay}
                fallbackText={prevRankDisplay}
                className="h-5 w-5 object-contain shrink-0"
              />
              <span className="text-xs text-[#ECE8E1]/80">{prevRankDisplay}</span>
            </div>
          </td>
        )}

        {showLeaderboard && (
          <td className="py-1.5 px-2 text-right font-mono-tabular text-xs text-amber-300">
            {player.leaderboard > 0 ? `#${player.leaderboard}` : '—'}
          </td>
        )}

        {cols.headshotPercent && (
          <td
            className={`py-1.5 px-2 text-right font-mono-tabular text-xs font-semibold ${hsColorClass(
              player.hsPercent
            )}`}
          >
            {player.hsPercent !== null ? `${player.hsPercent}%` : '—'}
          </td>
        )}

        {cols.winrate && (
          <td className="py-1.5 px-2 text-right font-mono-tabular text-xs whitespace-nowrap">
            {player.winRate !== null ? (
              <span>
                <span className={`font-semibold ${wrColorClass(player.winRate)}`}>
                  {player.winRate}%
                </span>
                <span className="text-[#8B97A4] ml-1">({player.gamesCount})</span>
              </span>
            ) : (
              <span className="text-[#8B97A4]/60">—</span>
            )}
          </td>
        )}

        {cols.kd && (
          <td
            className={`py-1.5 px-2 text-right font-mono-tabular text-xs font-medium ${
              player.kd === null
                ? 'text-[#8B97A4]/60'
                : player.kd >= 1.15
                  ? 'text-[#38E4AE]'
                  : player.kd < 0.85
                    ? 'text-[#FF4655]'
                    : 'text-[#ECE8E1]'
            }`}
          >
            {player.kd !== null ? player.kd.toFixed(2) : '—'}
          </td>
        )}

        {cols.earnedRr && (
          <td className="py-1.5 px-2 text-right font-mono-tabular text-xs whitespace-nowrap">
            {player.earnedRr !== null ? (
              <span>
                <span
                  className={
                    player.earnedRr > 0
                      ? 'text-[#38E4AE]'
                      : player.earnedRr < 0
                        ? 'text-[#FF4655]'
                        : 'text-[#ECE8E1]'
                  }
                >
                  {player.earnedRr > 0 ? `+${player.earnedRr}` : player.earnedRr}
                </span>
                {player.afkPenalty !== null && player.afkPenalty > 0 && (
                  <span className="text-orange-400 ml-1">(-{player.afkPenalty})</span>
                )}
              </span>
            ) : (
              <span className="text-[#8B97A4]/60">—</span>
            )}
          </td>
        )}

        {cols.level && (
          <td
            className={`py-1.5 px-2 text-right font-mono-tabular text-xs ${levelColorClass(
              player.level
            )}`}
          >
            {player.level !== null ? player.level : '—'}
          </td>
        )}

        {showSkinCol && (
          <td className="py-1.5 pl-2 pr-4">
            <div className="flex items-center justify-between gap-2 min-w-0">
              {player.featuredSkin ? (
                <div
                  className="flex items-center gap-2 min-w-0"
                  title={`${player.featuredSkin.skinName} ${player.featuredSkin.weaponName}`}
                >
                  <CachedImg
                    src={player.featuredSkin.displayIcon}
                    alt={player.featuredSkin.skinName}
                    fallbackText={player.featuredSkin.weaponName}
                    className="h-6 w-14 object-contain shrink-0"
                  />
                  <span
                    className="text-xs font-medium truncate max-w-[110px]"
                    style={{ color: player.featuredSkin.tierColor ?? '#ECE8E1' }}
                  >
                    {player.featuredSkin.skinName}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-[#8B97A4]/60">—</span>
              )}

              {canExpand && (
                <span className="text-[#8B97A4] shrink-0">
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
            <LoadoutDrawer player={player} language={settings.language} onClose={onToggleExpand} />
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
  const t = getTranslations(settings.language);

  const allies = players.filter((p) => p.teamId === allyTeamId);
  const enemies = players.filter((p) => p.teamId !== allyTeamId);

  const hasLeaderboard = players.some((p) => p.leaderboard > 0);
  const showLeaderboard =
    settings.columns.leaderboard && (!settings.autoHideLeaderboard || hasLeaderboard);

  const handleToggle = (puuid: string) => {
    setExpandedPuuid((prev) => (prev === puuid ? null : puuid));
  };

  return (
    <div className="space-y-3.5">
      {allies.length > 0 && (
        <TeamSection
          title={gameState === 'MENUS' ? t.table.squad : t.table.allies}
          accentClass="text-[#38E4AE]"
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
          title={t.table.enemies}
          accentClass="text-[#FF4655]"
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
