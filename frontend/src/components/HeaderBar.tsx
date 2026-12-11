import React from 'react';
import { Clock, Globe, Keyboard, Plug, Plus, Radio, RefreshCw, Settings } from 'lucide-react';
import { isWebHidSupported, isWebMode } from '../api/client';
import { TRANSLATIONS } from '../i18n/translations';
import { KeyboardModelProfile, Language, StatusResponse } from '../types/studio';

interface HeaderBarProps {
  lang: Language;
  status: StatusResponse;
  models: KeyboardModelProfile[];
  activeModel: KeyboardModelProfile;
  connecting: boolean;
  syncingTime: boolean;
  onSelectModel: (modelId: string) => void;
  onOpenModels: () => void;
  onConnect: () => void;
  onSyncTime: () => void;
  onOpenSettings: () => void;
}

function formatHexId(val: number | string | undefined): string {
  if (val === undefined || val === null) return '----';
  if (typeof val === 'number') return val.toString(16).toUpperCase().padStart(4, '0');
  return val.replace(/^0x/i, '').toUpperCase().padStart(4, '0');
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  lang,
  status,
  models,
  activeModel,
  connecting,
  syncingTime,
  onSelectModel,
  onOpenModels,
  onConnect,
  onSyncTime,
  onOpenSettings,
}) => {
  const t = TRANSLATIONS[lang];
  const vid = formatHexId(status.device?.vid);
  const pid = formatHexId(status.device?.pid);
  const mfg = status.device?.manufacturer || 'SONiX';

  return (
    <header className="sticky top-0 z-30 border-b border-[#27272a] bg-[#111113]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 via-cyan-500/15 to-violet-500/20 ring-1 ring-emerald-500/30">
            <Keyboard className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-zinc-100 sm:text-lg">
                Shinooz Studio
              </h1>
              {isWebMode() && (
                <span
                  title={
                    isWebHidSupported()
                      ? 'Đang chạy trực tiếp trên trình duyệt qua WebHID'
                      : 'Trình duyệt không hỗ trợ WebHID — hãy dùng Chrome/Edge'
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    isWebHidSupported()
                      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  <Globe className="h-3 w-3" />
                  {isWebHidSupported() ? 'WebHID' : 'Cần Chrome/Edge'}
                </span>
              )}
              {/* Model Selector + Add Model Button */}
              <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#27272a] bg-[#18181c]">
                <select
                  value={activeModel.id}
                  onChange={(e) => onSelectModel(e.target.value)}
                  aria-label={lang === 'vi' ? 'Chọn model bàn phím' : 'Select keyboard model'}
                  className="bg-transparent py-1 pl-2.5 pr-1.5 text-xs font-medium text-emerald-300 focus:outline-none"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id} className="bg-[#18181c] text-zinc-100">
                      {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onOpenModels}
                  title={lang === 'vi' ? 'Thêm / Quản lý Model bàn phím' : 'Add / Manage Keyboard Models'}
                  className="flex items-center gap-1 border-l border-[#27272a] px-2 py-1 text-[11px] font-medium text-cyan-300 transition hover:bg-cyan-500/15"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{lang === 'vi' ? 'Thêm phím' : 'Add'}</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-zinc-500">
              v{status.appVersion || '1.0.0'} · {activeModel.brand}{' '}
              {activeModel.vid && activeModel.pid ? `(${activeModel.vid}:${activeModel.pid})` : '(Chưa gắn VID/PID)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* USB Connection Status Pill */}
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              status.connected
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-zinc-700 bg-[#18181c] text-zinc-400'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                status.connected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-zinc-500'
              }`}
            />
            {status.connected ? `${t.connectedUsb} · ${mfg} ${vid}:${pid}` : t.disconnectedUsb}
          </div>

          {status.streaming.active && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              {t.streamingBadge}
              {status.streaming.fps ? ` · ${status.streaming.fps} FPS` : ''}
            </div>
          )}

          {/* Quick Connect */}
          <button
            type="button"
            onClick={onConnect}
            disabled={connecting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#18181c] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:bg-zinc-800 disabled:opacity-50"
          >
            {connecting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-400" />
            ) : (
              <Plug className="h-3.5 w-3.5 text-emerald-400" />
            )}
            {status.connected ? t.reconnectBtn : t.connectBtn}
          </button>

          {/* Quick Sync Time */}
          <button
            type="button"
            onClick={onSyncTime}
            disabled={syncingTime}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-50"
          >
            <Clock className={`h-3.5 w-3.5 ${syncingTime ? 'animate-spin' : ''}`} />
            {t.syncTimeQuick}
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settingsTitle}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#27272a] bg-[#18181c] text-zinc-300 transition hover:border-violet-500/40 hover:text-white"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
