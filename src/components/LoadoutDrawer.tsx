import { X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import type { AppLanguage, PlayerRow } from '../types/valorant';
import { CachedImg } from './CachedImg';

interface LoadoutDrawerProps {
  player: PlayerRow;
  language: AppLanguage;
  onClose: () => void;
}

export function LoadoutDrawer({ player, language, onClose }: LoadoutDrawerProps) {
  const t = getTranslations(language);

  return (
    <div className="border-t border-[#ECE8E1]/10 bg-[#0F1923]/95 px-5 py-3.5">
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CachedImg
            src={player.agentIcon}
            alt={player.agentName || 'Agent'}
            fallbackText={player.agentName}
            className="h-7 w-7 rounded-[2px] object-cover border border-[#ECE8E1]/15 shrink-0"
          />
          <div className="flex items-center gap-2 text-sm font-semibold text-[#ECE8E1] truncate">
            <span>{player.displayName}</span>
            {player.titleText && (
              <>
                <span className="text-[#8B97A4]/60" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-normal text-[#8B97A4] truncate">
                  {player.titleText}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-[2px] p-1 text-[#8B97A4] hover:bg-[#ECE8E1]/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF4655]"
          aria-label={t.loadout.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
        {player.loadoutWeapons.map((weapon) => (
          <div
            key={weapon.weaponUuid}
            className="flex flex-col justify-between rounded-[2px] border border-[#ECE8E1]/10 bg-[#162230]/80 p-2.5 hover:border-[#ECE8E1]/25 transition-colors"
          >
            <div className="flex items-center justify-between gap-1 text-[11px] text-[#8B97A4]">
              <span className="font-medium text-[#ECE8E1]/85">{weapon.weaponName}</span>
              {weapon.buddyIcon && (
                <CachedImg
                  src={weapon.buddyIcon}
                  alt={t.loadout.buddy}
                  className="h-4 w-4 object-contain shrink-0"
                />
              )}
            </div>

            <div className="my-2 flex h-10 items-center justify-center">
              <CachedImg
                src={weapon.displayIcon}
                alt={`${weapon.skinName} ${weapon.weaponName}`}
                fallbackText={weapon.weaponName}
                className="max-h-9 w-auto object-contain"
              />
            </div>

            <div
              className="text-[11px] font-medium truncate"
              style={{ color: weapon.tierColor ?? '#ECE8E1' }}
              title={`${weapon.skinName} ${weapon.weaponName}`}
            >
              {weapon.skinName}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
