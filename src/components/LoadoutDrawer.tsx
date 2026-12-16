import { X } from 'lucide-react';
import type { PlayerRow } from '../types/valorant';
import { CachedImg } from './CachedImg';

interface LoadoutDrawerProps {
  player: PlayerRow;
  onClose: () => void;
}

export function LoadoutDrawer({ player, onClose }: LoadoutDrawerProps) {
  return (
    <div className="border-t border-white/[0.08] bg-[#101520]/95 px-5 py-4">
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <CachedImg
            src={player.agentIcon}
            alt={player.agentName || 'Agent'}
            fallbackText={player.agentName}
            className="h-8 w-8 rounded object-cover border border-white/10 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-white truncate">
              <span>{player.displayName}</span>
              {player.titleText && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-normal text-slate-400 truncate">
                    {player.titleText}
                  </span>
                </>
              )}
            </div>
            <div className="text-xs text-slate-400">
              Inventario equipado ({player.loadoutWeapons.length} armas)
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF4655]"
          aria-label="Cerrar inventario"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {player.loadoutWeapons.length === 0 ? (
        <p className="text-xs text-slate-400 py-3">
          Los cosméticos completos solo están disponibles durante la partida activa.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {player.loadoutWeapons.map((weapon) => (
            <div
              key={weapon.weaponUuid}
              className="flex flex-col justify-between rounded-md border border-white/[0.07] bg-white/[0.025] p-2.5 hover:border-white/[0.16] transition-colors"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400">
                <span className="font-medium text-slate-300">{weapon.weaponName}</span>
                {weapon.buddyIcon && (
                  <CachedImg
                    src={weapon.buddyIcon}
                    alt="Gun buddy"
                    className="h-4 w-4 object-contain shrink-0"
                  />
                )}
              </div>

              <div className="my-2 flex h-11 items-center justify-center">
                <CachedImg
                  src={weapon.displayIcon}
                  alt={`${weapon.skinName} ${weapon.weaponName}`}
                  fallbackText={weapon.weaponName}
                  className="max-h-10 w-auto object-contain"
                />
              </div>

              <div
                className="text-[11px] font-medium truncate"
                style={{ color: weapon.tierColor ?? '#CBD5E1' }}
                title={`${weapon.skinName} ${weapon.weaponName}`}
              >
                {weapon.skinName}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
