import React, { useState } from 'react';
import { Cpu, Gauge, Layers, Shield, Sparkles, Zap } from 'lucide-react';
import { KeyDef } from '../data/monka3098Layout';
import { HallEffectKeyConfig, Language, X82HallEffectConfig } from '../types/studio';

interface HallEffectTabProps {
  lang: Language;
  deviceName: string;
  layoutKeys: KeyDef[];
  minActuationMm?: number;
  maxActuationMm?: number;
  stepMm?: number;
  selectedKeyIds: Set<string>;
  heConfig: X82HallEffectConfig;
  applying: boolean;
  onSelectGroup: (group: 'all' | 'wasd' | 'gaming' | 'numrow' | 'arrows' | 'clear') => void;
  onApplyToSelected: (settings: HallEffectKeyConfig) => void;
  onToggleSocdPair: (keyA: string, keyB: string, enable: boolean) => void;
  onChangePollingRate: (hz: number) => void;
  onChangeProfile: (profile: number) => void;
}

const POLLING_RATES = [8000, 4000, 2000, 1000, 500, 250, 125] as const;

const HE_PRESETS: Array<{
  id: string;
  labelVi: string;
  labelEn: string;
  cfg: HallEffectKeyConfig;
}> = [
  {
    id: 'fps-ultra',
    labelVi: 'FPS Siêu nhạy (0.1mm + RT)',
    labelEn: 'FPS Ultra (0.1mm + RT)',
    cfg: { actuationMm: 0.1, rtEnabled: true, rtPressMm: 0.1, rtReleaseMm: 0.1, topDeadzoneMm: 0.05, bottomDeadzoneMm: 0.05 },
  },
  {
    id: 'valorant',
    labelVi: 'Valorant / CS2 (0.4mm + RT)',
    labelEn: 'Valorant / CS2 (0.4mm + RT)',
    cfg: { actuationMm: 0.4, rtEnabled: true, rtPressMm: 0.15, rtReleaseMm: 0.15, topDeadzoneMm: 0.1, bottomDeadzoneMm: 0.1 },
  },
  {
    id: 'gaming',
    labelVi: 'Gaming cân bằng (1.2mm)',
    labelEn: 'Balanced Gaming (1.2mm)',
    cfg: { actuationMm: 1.2, rtEnabled: false, rtPressMm: 0.2, rtReleaseMm: 0.2, topDeadzoneMm: 0.1, bottomDeadzoneMm: 0.1 },
  },
  {
    id: 'typing',
    labelVi: 'Gõ văn bản (2.0mm)',
    labelEn: 'Typing (2.0mm)',
    cfg: { actuationMm: 2.0, rtEnabled: false, rtPressMm: 0.3, rtReleaseMm: 0.3, topDeadzoneMm: 0.15, bottomDeadzoneMm: 0.15 },
  },
];

export const HallEffectTab: React.FC<HallEffectTabProps> = ({
  lang,
  deviceName,
  layoutKeys,
  minActuationMm = 0.1,
  maxActuationMm = 3.3,
  stepMm = 0.05,
  selectedKeyIds,
  heConfig,
  applying,
  onSelectGroup,
  onApplyToSelected,
  onToggleSocdPair,
  onChangePollingRate,
  onChangeProfile,
}) => {
  const isVi = lang === 'vi';
  const hasArrows = layoutKeys.some((k) => k.group === 'arrow');
  const [actuationMm, setActuationMm] = useState<number>(0.4);
  const [rtEnabled, setRtEnabled] = useState<boolean>(true);
  const [rtPressMm, setRtPressMm] = useState<number>(0.15);
  const [rtReleaseMm, setRtReleaseMm] = useState<number>(0.15);
  const [topDeadzoneMm, setTopDeadzoneMm] = useState<number>(0.1);
  const [bottomDeadzoneMm, setBottomDeadzoneMm] = useState<number>(0.1);

  const hasSocdPair = (a: string, b: string) =>
    heConfig.socdPairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

  const applyPreset = (cfg: HallEffectKeyConfig) => {
    setActuationMm(cfg.actuationMm);
    setRtEnabled(cfg.rtEnabled);
    setRtPressMm(cfg.rtPressMm);
    setRtReleaseMm(cfg.rtReleaseMm);
    setTopDeadzoneMm(cfg.topDeadzoneMm);
    setBottomDeadzoneMm(cfg.bottomDeadzoneMm);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Column 1: Quick Select & Presets (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-zinc-100">
            <span className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-cyan-400" />
              {isVi ? 'Chọn cụm phím áp dụng' : 'Select Target Keys'}
            </span>
            <span className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
              {selectedKeyIds.size}/{layoutKeys.length}
            </span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', isVi ? `Toàn phím (${layoutKeys.length})` : `All Keys (${layoutKeys.length})`],
                ['wasd', 'WASD'],
                ['gaming', 'QWER · ASDF · Shift · Space'],
                ['numrow', isVi ? 'Hàng số 1–0' : 'Number Row'],
                ...(hasArrows ? ([['arrows', isVi ? 'Mũi tên' : 'Arrows']] as const) : []),
                ['clear', isVi ? 'Bỏ chọn' : 'Clear'],
              ] as ReadonlyArray<readonly ['all' | 'wasd' | 'gaming' | 'numrow' | 'arrows' | 'clear', string]>
            ).map(([grp, lbl]) => (
              <button
                key={grp}
                type="button"
                onClick={() => onSelectGroup(grp)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  grp === 'clear'
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-cyan-500/50 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Sparkles className="h-4 w-4 text-amber-400" />
            {isVi ? 'Cấu hình nhanh (Esports Presets)' : 'Quick Esports Presets'}
          </h3>
          <div className="grid grid-cols-1 gap-2">
            {HE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.cfg)}
                className="flex items-center justify-between rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-left text-xs text-zinc-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/10"
              >
                <span className="font-medium">{isVi ? p.labelVi : p.labelEn}</span>
                <span className="font-mono text-[10px] text-cyan-300">
                  {p.cfg.actuationMm.toFixed(1)}mm{p.cfg.rtEnabled ? ' · RT' : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Column 2: Actuation, Rapid Trigger & Deadzone (4 cols) */}
      <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4 lg:col-span-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Gauge className="h-4 w-4 text-emerald-400" />
          {isVi ? 'Hành trình phím & Rapid Trigger' : 'Actuation & Rapid Trigger'}
        </h3>

        <div className="space-y-3.5">
          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{isVi ? 'Điểm kích hoạt (Actuation Point)' : 'Actuation Point'}</span>
              <span className="font-mono font-semibold text-emerald-300">
                {actuationMm.toFixed(2)} mm
              </span>
            </div>
            <input
              type="range"
              min={minActuationMm}
              max={maxActuationMm}
              step={stepMm}
              value={actuationMm}
              onChange={(e) => setActuationMm(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200">
            <span>{isVi ? 'Bật Rapid Trigger (RT)' : 'Enable Rapid Trigger (RT)'}</span>
            <input
              type="checkbox"
              checked={rtEnabled}
              onChange={(e) => setRtEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-cyan-400"
            />
          </label>

          {rtEnabled && (
            <div className="space-y-2.5 rounded-lg border border-[#27272a] bg-[#111113] p-3">
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-400">
                  <span>{isVi ? 'Độ nhạy nhấn xuống (RT Press)' : 'RT Press Sensitivity'}</span>
                  <span className="font-mono text-cyan-300">{rtPressMm.toFixed(2)} mm</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={2.0}
                  step={0.05}
                  value={rtPressMm}
                  onChange={(e) => setRtPressMm(Number(e.target.value))}
                  className="studio-range w-full"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-400">
                  <span>{isVi ? 'Độ nhạy nhả lên (RT Release)' : 'RT Release Sensitivity'}</span>
                  <span className="font-mono text-cyan-300">{rtReleaseMm.toFixed(2)} mm</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={2.0}
                  step={0.05}
                  value={rtReleaseMm}
                  onChange={(e) => setRtReleaseMm(Number(e.target.value))}
                  className="studio-range w-full"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
                <span>{isVi ? 'Vùng chết trên' : 'Top Deadzone'}</span>
                <span className="font-mono text-zinc-200">{topDeadzoneMm.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.05}
                value={topDeadzoneMm}
                onChange={(e) => setTopDeadzoneMm(Number(e.target.value))}
                className="studio-range w-full"
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-zinc-400">
                <span>{isVi ? 'Vùng chết dưới' : 'Bottom Deadzone'}</span>
                <span className="font-mono text-zinc-200">{bottomDeadzoneMm.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.5}
                step={0.05}
                value={bottomDeadzoneMm}
                onChange={(e) => setBottomDeadzoneMm(Number(e.target.value))}
                className="studio-range w-full"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={selectedKeyIds.size === 0 || applying}
            onClick={() =>
              onApplyToSelected({
                actuationMm,
                rtEnabled,
                rtPressMm,
                rtReleaseMm,
                topDeadzoneMm,
                bottomDeadzoneMm,
              })
            }
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-cyan-400 disabled:opacity-40"
          >
            <Zap className="h-4 w-4" />
            {applying
              ? isVi
                ? `Đang ghi xuống mạch ${deviceName}...`
                : `Writing to ${deviceName}...`
              : isVi
              ? `Áp dụng cho ${selectedKeyIds.size} phím đang chọn`
              : `Apply to ${selectedKeyIds.size} selected keys`}
          </button>
        </div>
      </div>

      {/* Column 3: SOCD (Snap Key), 8000Hz Polling Rate & Profiles (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Shield className="h-4 w-4 text-orange-400" />
            {isVi ? 'SOCD / Snap Key (Counter-Strafe)' : 'SOCD / Snap Key'}
          </h3>
          <p className="mb-3 text-xs text-zinc-400">
            {isVi
              ? 'Ưu tiên phím bấm sau cùng khi giữ 2 phím đối ngược nhau (giúp dừng tâm cực nhanh trong Valorant / CS2).'
              : 'Prioritizes the last pressed key when holding opposing movement keys.'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['a', 'd', 'A ↔ D'],
                ['w', 's', 'W ↔ S'],
              ] as const
            ).map(([kA, kB, label]) => {
              const active = hasSocdPair(kA, kB);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => onToggleSocdPair(kA, kB, !active)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-orange-400 bg-orange-500/20 text-orange-200 ring-1 ring-orange-400/40'
                      : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-orange-500/40'
                  }`}
                >
                  {label} · {active ? 'ON' : 'OFF'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Cpu className="h-4 w-4 text-violet-400" />
            {isVi ? 'Tần số quét USB (Polling Rate)' : 'USB Polling Rate'}
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            {POLLING_RATES.map((hz) => (
              <button
                key={hz}
                type="button"
                onClick={() => onChangePollingRate(hz)}
                className={`rounded-lg border px-2 py-1.5 font-mono text-xs font-medium transition ${
                  heConfig.pollingRate === hz
                    ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                    : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-500'
                }`}
              >
                {hz >= 1000 ? `${hz / 1000}K` : `${hz}`}Hz
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Layers className="h-4 w-4 text-emerald-400" />
            {isVi ? 'Profile bộ nhớ trên mạch' : 'Onboard Profile'}
          </h3>
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangeProfile(p)}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                  heConfig.profile === p
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-500'
                }`}
              >
                P{p + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
