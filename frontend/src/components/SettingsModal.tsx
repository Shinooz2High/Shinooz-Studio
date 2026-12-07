import React, { useRef } from 'react';
import { Download, FileJson, Globe, Stethoscope, Upload, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { AppConfig, Language } from '../types/studio';

interface SettingsModalProps {
  open: boolean;
  config: AppConfig;
  onClose: () => void;
  onChangeConfig: (next: AppConfig) => void;
  onSaveConfig: (next: AppConfig) => void;
  onExportDiagnostics: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  onClose,
  onChangeConfig,
  onSaveConfig,
  onExportDiagnostics,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;

  const lang = config.language;
  const t = TRANSLATIONS[lang];

  const handleExportConfig = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monka-3098-pro-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AppConfig>;
      const merged: AppConfig = {
        ...config,
        ...parsed,
        language: parsed.language === 'en' ? 'en' : 'vi',
        keyMap: parsed.keyMap ?? config.keyMap,
        calibration: parsed.calibration ?? config.calibration,
        savedPresets: Array.isArray(parsed.savedPresets) ? parsed.savedPresets : config.savedPresets,
      };
      onChangeConfig(merged);
      onSaveConfig(merged);
    } catch {
      // Ignore invalid JSON
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-[#27272a] bg-[#18181c] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#27272a] pb-3">
          <h2 className="text-base font-semibold text-zinc-100">{t.settingsTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Language */}
          <div className="flex items-center justify-between rounded-xl border border-[#27272a] bg-[#111113] px-3.5 py-2.5">
            <span className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <Globe className="h-4 w-4 text-cyan-400" />
              {t.languageLabel}
            </span>
            <div className="flex gap-1.5">
              {(['vi', 'en'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeConfig({ ...config, language: code })}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    config.language === code
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'border border-[#27272a] bg-[#18181c] text-zinc-300 hover:text-white'
                  }`}
                >
                  {code === 'vi' ? 'Tiếng Việt' : 'English'}
                </button>
              ))}
            </div>
          </div>

          {/* Behavior Toggles */}
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#27272a] bg-[#111113] px-3.5 py-2.5 text-xs text-zinc-200">
              <span>{t.minimizeToTrayLabel}</span>
              <input
                type="checkbox"
                checked={config.minimizeToTray}
                onChange={(e) => onChangeConfig({ ...config, minimizeToTray: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#27272a] bg-[#111113] px-3.5 py-2.5 text-xs text-zinc-200">
              <span>{t.startWithWindowsLabel}</span>
              <input
                type="checkbox"
                checked={config.startWithWindows}
                onChange={(e) => onChangeConfig({ ...config, startWithWindows: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#27272a] bg-[#111113] px-3.5 py-2.5 text-xs text-zinc-200">
              <span>{t.autoSyncOnConnectLabel}</span>
              <input
                type="checkbox"
                checked={config.autoSyncTimeOnConnect}
                onChange={(e) =>
                  onChangeConfig({ ...config, autoSyncTimeOnConnect: e.target.checked })
                }
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
          </div>

          {/* Backup & Diagnostics */}
          <div className="rounded-xl border border-[#27272a] bg-[#111113] p-3.5">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <FileJson className="h-3.5 w-3.5 text-violet-400" />
              {t.configBackupTitle}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleExportConfig}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:border-emerald-500/40"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                {t.exportConfigBtn}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/40"
              >
                <Upload className="h-3.5 w-3.5 text-cyan-400" />
                {t.importConfigBtn}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportFile}
              />

              <button
                type="button"
                onClick={onExportDiagnostics}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-2 text-xs font-medium text-zinc-200 hover:border-amber-500/40"
              >
                <Stethoscope className="h-3.5 w-3.5 text-amber-400" />
                {t.diagnosticsBtn}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-[#27272a] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#27272a] bg-[#111113] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white"
          >
            {t.closeModal}
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveConfig(config);
              onClose();
            }}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            {t.saveSettingsBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
