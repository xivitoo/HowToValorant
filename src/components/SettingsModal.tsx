import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import {
  SHORTCUT_OPTIONS,
  WEAPON_LIST,
  type AppSettings,
  type TableColumnsConfig,
} from '../types/valorant';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => Promise<void>;
  onClearCache: () => Promise<void>;
  onClose: () => void;
}

const COLUMN_LABELS: Array<{ key: keyof TableColumnsConfig; label: string }> = [
  { key: 'skin', label: 'Skin Equipada' },
  { key: 'rr', label: 'Rank Rating (RR)' },
  { key: 'earnedRr', label: 'ΔRR Última Partida' },
  { key: 'peakRank', label: 'Peak Rank' },
  { key: 'previousRank', label: 'Rango Acto Anterior' },
  { key: 'leaderboard', label: 'Posición Leaderboard' },
  { key: 'headshotPercent', label: 'Headshot %' },
  { key: 'winrate', label: 'Winrate %' },
  { key: 'kd', label: 'K/D Ratio' },
  { key: 'level', label: 'Nivel de Cuenta' },
];

export function SettingsModal({
  settings,
  onSave,
  onClearCache,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  const toggleColumn = (key: keyof TableColumnsConfig) => {
    setDraft((prev) => ({
      ...prev,
      columns: {
        ...prev.columns,
        [key]: !prev.columns[key],
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClearCache = async () => {
    await onClearCache();
    setCacheCleared(true);
    setTimeout(() => setCacheCleared(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-2xl rounded-lg border border-white/[0.1] bg-[#111622] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <h2 id="settings-title" className="font-display text-base font-bold text-white">
            Configuración de HowToValorant
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white transition-colors"
            aria-label="Cerrar configuración"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] overflow-y-auto px-5 py-4 space-y-6">
          {/* Weapon & Overlay Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                Arma destacada en tabla
              </span>
              <select
                value={draft.featuredWeapon}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, featuredWeapon: e.target.value }))
                }
                className="w-full rounded-md border border-white/[0.1] bg-[#0B0E14] px-3 py-2 text-sm text-white focus:border-[#FF4655] focus:outline-none"
              >
                {WEAPON_LIST.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                Atajo global (Mostrar / Ocultar)
              </span>
              <select
                value={draft.shortcut}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, shortcut: e.target.value }))
                }
                className="w-full rounded-md border border-white/[0.1] bg-[#0B0E14] px-3 py-2 text-sm text-white font-mono-tabular focus:border-[#FF4655] focus:outline-none"
              >
                {SHORTCUT_OPTIONS.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Overlay Opacity */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Opacidad en Modo Overlay</span>
              <span className="font-mono-tabular text-slate-200">
                {Math.round(draft.overlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.65}
              max={0.98}
              step={0.02}
              value={draft.overlayOpacity}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  overlayOpacity: parseFloat(e.target.value),
                }))
              }
              className="w-full accent-[#FF4655] cursor-pointer"
            />
          </div>

          {/* Table Columns */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Columnas visibles
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COLUMN_LABELS.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs text-slate-200 cursor-pointer hover:bg-white/[0.05]"
                >
                  <input
                    type="checkbox"
                    checked={draft.columns[key]}
                    onChange={() => toggleColumn(key)}
                    className="accent-[#FF4655] rounded"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Feature Flags */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Comportamiento e Integraciones
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  ['streamerModeProtection', 'Respetar Streamer Mode (Incognito)'],
                  ['hideAccountLevels', 'Ocultar niveles privados'],
                  ['peakRankAct', 'Mostrar episodio/acto en Peak Rank'],
                  ['shortRanks', 'Nombres de rango abreviados'],
                  ['autoHideLeaderboard', 'Auto-ocultar Posición si no hay Radiant/Inmortal'],
                  ['lastPlayed', 'Avisar si ya jugaste antes con alguien'],
                  ['gameChat', 'Mostrar feed de chat en partida'],
                  ['discordRpc', 'Discord Rich Presence'],
                ] as const
              ).map(([flagKey, label]) => (
                <label
                  key={flagKey}
                  className="flex items-center gap-2 rounded border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs text-slate-200 cursor-pointer hover:bg-white/[0.05]"
                >
                  <input
                    type="checkbox"
                    checked={draft[flagKey]}
                    onChange={() =>
                      setDraft((prev) => ({ ...prev, [flagKey]: !prev[flagKey] }))
                    }
                    className="accent-[#FF4655] rounded"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Disk Cache Management */}
          <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
            <div className="text-xs text-slate-400">
              Las imágenes de agentes, rangos y skins se cachean localmente en disco.
            </div>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{cacheCleared ? 'Caché limpiada' : 'Limpiar caché'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] bg-white/[0.02] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-md bg-[#FF4655] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E13847] disabled:opacity-50 transition-colors"
          >
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </div>
    </div>
  );
}
