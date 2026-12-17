import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { getTranslations } from '../i18n/translations';
import {
  SHORTCUT_OPTIONS,
  WEAPON_LIST,
  type AppLanguage,
  type AppSettings,
  type TableColumnsConfig,
} from '../types/valorant';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => Promise<void>;
  onClearCache: () => Promise<void>;
  onClose: () => void;
}

const COLUMN_KEYS: Array<keyof TableColumnsConfig> = [
  'skin',
  'rr',
  'earnedRr',
  'peakRank',
  'previousRank',
  'leaderboard',
  'headshotPercent',
  'winrate',
  'kd',
  'level',
];

const OPTION_KEYS = [
  'peakRankAct',
  'shortRanks',
  'autoHideLeaderboard',
  'lastPlayed',
  'discordRpc',
] as const;

export function SettingsModal({
  settings,
  onSave,
  onClearCache,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>({
    ...settings,
    overlayOpacity: Math.min(1, Math.max(0.5, settings.overlayOpacity)),
  });
  const [saving, setSaving] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  const t = getTranslations(draft.language);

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
    setTimeout(() => setCacheCleared(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080E14]/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-xl rounded-[2px] border border-[#ECE8E1]/15 bg-[#162230] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#ECE8E1]/10 bg-[#0F1923] px-5 py-3">
          <h2 id="settings-title" className="font-display text-base font-bold tracking-wider uppercase text-[#ECE8E1]">
            {t.settings.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] p-1 text-[#8B97A4] hover:bg-[#ECE8E1]/10 hover:text-white transition-colors"
            aria-label={t.settings.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] overflow-y-auto px-5 py-4 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#8B97A4]">{t.settings.language}</span>
              <select
                value={draft.language}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    language: e.target.value as AppLanguage,
                  }))
                }
                className="w-full rounded-[2px] border border-[#ECE8E1]/15 bg-[#0F1923] px-3 py-2 text-sm text-[#ECE8E1] focus:border-[#FF4655] focus:outline-none"
              >
                <option value="es">{t.settings.languageEs}</option>
                <option value="en">{t.settings.languageEn}</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#8B97A4]">{t.settings.featuredWeapon}</span>
              <select
                value={draft.featuredWeapon}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, featuredWeapon: e.target.value }))
                }
                className="w-full rounded-[2px] border border-[#ECE8E1]/15 bg-[#0F1923] px-3 py-2 text-sm text-[#ECE8E1] focus:border-[#FF4655] focus:outline-none"
              >
                {WEAPON_LIST.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#8B97A4]">{t.settings.shortcut}</span>
              <select
                value={draft.shortcut}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, shortcut: e.target.value }))
                }
                className="w-full rounded-[2px] border border-[#ECE8E1]/15 bg-[#0F1923] px-3 py-2 text-sm text-[#ECE8E1] font-mono-tabular focus:border-[#FF4655] focus:outline-none"
              >
                {SHORTCUT_OPTIONS.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#8B97A4]">{t.settings.overlayOpacity}</span>
              <span className="font-mono-tabular text-[#ECE8E1]">
                {Math.round(draft.overlayOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={1}
              step={0.01}
              value={draft.overlayOpacity}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  overlayOpacity: parseFloat(e.target.value),
                }))
              }
              className="w-full accent-[#FF4655] cursor-pointer"
            />
            <div className="flex justify-between font-mono-tabular text-[10px] text-[#8B97A4]">
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#8B97A4]">
              {t.settings.columnsHeading}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COLUMN_KEYS.map((key) => (
                <label
                  key={key}
                  className="flex items-center gap-2 rounded-[2px] border border-[#ECE8E1]/10 bg-[#0F1923]/60 px-2.5 py-2 text-xs text-[#ECE8E1] cursor-pointer hover:border-[#ECE8E1]/25"
                >
                  <input
                    type="checkbox"
                    checked={draft.columns[key]}
                    onChange={() => toggleColumn(key)}
                    className="accent-[#FF4655] shrink-0"
                  />
                  <span className="truncate">{t.settings.columns[key]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#8B97A4]">
              {t.settings.optionsHeading}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {OPTION_KEYS.map((flagKey) => (
                <label
                  key={flagKey}
                  className="flex items-center gap-2 rounded-[2px] border border-[#ECE8E1]/10 bg-[#0F1923]/60 px-3 py-2 text-xs text-[#ECE8E1] cursor-pointer hover:border-[#ECE8E1]/25"
                >
                  <input
                    type="checkbox"
                    checked={draft[flagKey]}
                    onChange={() =>
                      setDraft((prev) => ({ ...prev, [flagKey]: !prev[flagKey] }))
                    }
                    className="accent-[#FF4655] shrink-0"
                  />
                  <span>{t.settings.options[flagKey]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#ECE8E1]/10 pt-4">
            <span className="text-xs text-[#8B97A4]">{t.settings.localCacheLabel}</span>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#ECE8E1]/15 bg-[#0F1923] px-3 py-1.5 text-xs font-medium text-[#ECE8E1] hover:border-[#ECE8E1]/30 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{cacheCleared ? t.settings.cacheCleared : t.settings.clearCache}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#ECE8E1]/10 bg-[#0F1923] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[2px] px-4 py-2 text-xs font-medium text-[#8B97A4] hover:text-white transition-colors"
          >
            {t.settings.cancel}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-[2px] bg-[#FF4655] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E13847] disabled:opacity-50 transition-colors"
          >
            {saving ? t.settings.saving : t.settings.save}
          </button>
        </div>
      </div>
    </div>
  );
}
