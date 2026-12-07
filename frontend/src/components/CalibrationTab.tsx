import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gamepad2,
  Lightbulb,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { MONKA_3098_KEYS, resolveKeySlot } from '../data/monka3098Layout';
import { TRANSLATIONS } from '../i18n/translations';
import {
  ChannelOrder,
  GameModeSettings,
  KeyCalibration,
  Language,
  RgbColor,
} from '../types/studio';

interface CalibrationTabProps {
  lang: Language;
  keyMap: Record<string, number>;
  calibration: Record<string, KeyCalibration>;
  probeKeyId: string | null;
  probeSlot: number;
  onChangeProbeSlot: (slot: number) => void;
  onAssignSlotToKey: (keyId: string, slot: number) => void;
  onUpdateCalibration: (slotKey: string, calib: KeyCalibration) => void;
  onBatchUpdateCalibration: (updates: Record<string, KeyCalibration>, autoTestWhite?: boolean) => void;
  onRemoveCalibration: (slotKey: string) => void;
  onSaveConfig: () => void;
  onTestSlot: (slot: number | null, color: RgbColor, bypassCalibration: boolean) => void;
  onReadbackLeds: () => void;
  onApplyGameMode: (settings: GameModeSettings) => void;
}

const CHANNEL_ORDERS: ChannelOrder[] = ['RGB', 'GRB', 'RBG', 'BGR', 'BRG', 'GBR'];

export const CalibrationTab: React.FC<CalibrationTabProps> = ({
  lang,
  keyMap,
  calibration,
  probeKeyId,
  probeSlot,
  onChangeProbeSlot,
  onAssignSlotToKey,
  onUpdateCalibration,
  onBatchUpdateCalibration,
  onRemoveCalibration,
  onSaveConfig,
  onTestSlot,
  onReadbackLeds,
  onApplyGameMode,
}) => {
  const t = TRANSLATIONS[lang];
  const [bypassCalib, setBypassCalib] = useState<boolean>(false);
  const [rowGains, setRowGains] = useState<Array<{ labelVi: string; labelEn: string; y: number; r: number; g: number; b: number }>>([
    { labelVi: 'Hàng 1 (F1–F12 · giảm Hồng)', labelEn: 'Row 1 (F-Row)', y: 0, r: 0.82, g: 1.0, b: 0.88 },
    { labelVi: 'Hàng 2 (Số 1–0 · giảm Xanh lơ)', labelEn: 'Row 2 (Numbers)', y: 1.25, r: 1.0, g: 0.72, b: 0.78 },
    { labelVi: 'Hàng 3 (Q–P · giảm Vàng nhạt)', labelEn: 'Row 3 (QWERTY)', y: 2.25, r: 0.88, g: 0.86, b: 1.0 },
    { labelVi: 'Hàng 4 (A–L)', labelEn: 'Row 4 (ASDF)', y: 3.25, r: 1.0, g: 1.0, b: 1.0 },
    { labelVi: 'Hàng 5 (Z–M)', labelEn: 'Row 5 (ZXCV)', y: 4.25, r: 1.0, g: 1.0, b: 1.0 },
    { labelVi: 'Hàng 6 (Space)', labelEn: 'Row 6 (Bottom)', y: 5.25, r: 1.0, g: 1.0, b: 1.0 },
  ]);

  const applyRowGain = (rowIdx: number, autoTestWhite = false) => {
    const row = rowGains[rowIdx];
    const updates: Record<string, KeyCalibration> = {};
    for (const k of MONKA_3098_KEYS) {
      if (k.y === row.y && !k.repairedHint) {
        const sk = String(resolveKeySlot(k, keyMap));
        updates[sk] = {
          channelOrder: calibration[sk]?.channelOrder ?? 'RGB',
          gainR: row.r,
          gainG: row.g,
          gainB: row.b,
        };
      }
    }
    onBatchUpdateCalibration(updates, autoTestWhite);
  };

  const applyRecommendedWhiteBalance = () => {
    const updates: Record<string, KeyCalibration> = {};
    for (const row of rowGains) {
      if (row.r === 1 && row.g === 1 && row.b === 1) continue;
      for (const k of MONKA_3098_KEYS) {
        if (k.y === row.y && !k.repairedHint) {
          const sk = String(resolveKeySlot(k, keyMap));
          updates[sk] = {
            channelOrder: calibration[sk]?.channelOrder ?? 'RGB',
            gainR: row.r,
            gainG: row.g,
            gainB: row.b,
          };
        }
      }
    }
    // 4 repaired keys with weak Red die: F1(2), T(42), [(48), H(61)
    for (const k of MONKA_3098_KEYS) {
      if (k.repairedHint) {
        const sk = String(resolveKeySlot(k, keyMap));
        updates[sk] = {
          channelOrder: 'RGB',
          gainR: 1.0,
          gainG: 0.4,
          gainB: 0.4,
        };
      }
    }
    onBatchUpdateCalibration(updates, true);
  };

  // Game mode state
  const [gameMode, setGameMode] = useState<boolean>(false);
  const [disableWin, setDisableWin] = useState<boolean>(true);
  const [disableAltTab, setDisableAltTab] = useState<boolean>(false);
  const [disableAltF4, setDisableAltF4] = useState<boolean>(false);
  const [sleepMinutes, setSleepMinutes] = useState<number>(5);
  const [debounce, setDebounce] = useState<number>(5);

  const slotToKeyLabel = useMemo(() => {
    const map: Record<string, string> = {};
    for (const k of MONKA_3098_KEYS) {
      map[String(resolveKeySlot(k, keyMap))] = k.label;
    }
    return map;
  }, [keyMap]);

  const probeKey = MONKA_3098_KEYS.find((k) => k.id === probeKeyId) ?? MONKA_3098_KEYS[1];
  const currentMappedSlot = resolveKeySlot(probeKey, keyMap);

  const calibratedEntries = Object.entries(calibration).sort(([a], [b]) => Number(a) - Number(b));

  const handleAddCurrentKeyCalib = () => {
    const sk = String(currentMappedSlot);
    if (!calibration[sk]) {
      onUpdateCalibration(sk, { channelOrder: 'GRB', gainR: 1, gainG: 1, gainB: 1 });
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left 7 cols: Repaired PCB Channel Calibration + Hardware Color Tests */}
      <div className="space-y-4 lg:col-span-7">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Wrench className="h-4 w-4 text-amber-400" />
              {t.calibSectionTitle}
            </h3>
            <button
              type="button"
              onClick={onReadbackLeds}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t.readbackBtn}
            </button>
          </div>
          <p className="mb-3 text-xs leading-relaxed text-zinc-400">{t.calibDesc}</p>

          {/* 1-click Hardware Test Buttons */}
          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onTestSlot(-1, [255, 0, 0], bypassCalib)}
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
            >
              {t.testRedAll}
            </button>
            <button
              type="button"
              onClick={() => onTestSlot(-1, [0, 255, 0], bypassCalib)}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
            >
              {t.testGreenAll}
            </button>
            <button
              type="button"
              onClick={() => onTestSlot(-1, [0, 0, 255], bypassCalib)}
              className="rounded-lg border border-blue-500/40 bg-blue-500/15 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-500/25"
            >
              {t.testBlueAll}
            </button>
            <button
              type="button"
              onClick={() => onTestSlot(-1, [255, 255, 255], bypassCalib)}
              className="rounded-lg border border-zinc-600 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
            >
              {t.testWhiteAll}
            </button>
            <button
              type="button"
              onClick={() => onTestSlot(null, [0, 0, 0], bypassCalib)}
              className="rounded-lg border border-[#27272a] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
            >
              {t.turnOffAllTest}
            </button>
          </div>

          <label className="mb-4 flex cursor-pointer items-center gap-2 text-xs text-amber-300/90">
            <input
              type="checkbox"
              checked={bypassCalib}
              onChange={(e) => setBypassCalib(e.target.checked)}
              className="h-4 w-4 rounded accent-amber-500"
            />
            <ShieldAlert className="h-3.5 w-3.5" />
            {t.bypassCalibToggle}
          </label>

          {/* Per-Row White Balance Quick Tuner */}
          <div className="mb-4 rounded-xl border border-cyan-500/25 bg-[#111113] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cyan-300">
                {lang === 'vi'
                  ? 'Cân bằng Trắng theo Hàng (sửa lệch màu từng dãy)'
                  : 'Per-Row White Balance'}
              </span>
              <button
                type="button"
                onClick={applyRecommendedWhiteBalance}
                className="rounded-lg bg-cyan-500 px-3 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-cyan-400"
              >
                {lang === 'vi'
                  ? 'Áp dụng Gợi ý Cân Trắng (Hàng 1–3 + 4 phím lỗi) & Thử Trắng'
                  : 'Apply White Balance Preset & Test White'}
              </button>
            </div>
            <div className="space-y-1.5">
              {rowGains.map((row, idx) => (
                <div key={row.y} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="min-w-[165px] text-zinc-300">
                    {lang === 'vi' ? row.labelVi : row.labelEn}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['r', 'g', 'b'] as const).map((ch) => (
                      <label key={ch} className="flex items-center gap-1 font-mono text-zinc-400">
                        <span className="uppercase">{ch}</span>
                        <input
                          type="number"
                          min={0.1}
                          max={1.0}
                          step={0.05}
                          value={row[ch]}
                          onChange={(e) => {
                            const val = Math.max(0.1, Math.min(1.0, Number(e.target.value)));
                            setRowGains((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, [ch]: val } : item))
                            );
                          }}
                          className="w-14 rounded border border-[#27272a] bg-[#18181c] px-1 py-0.5 text-zinc-100"
                        />
                      </label>
                    ))}
                    <button
                      type="button"
                      onClick={() => applyRowGain(idx, true)}
                      className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                    >
                      {lang === 'vi' ? 'Áp dụng & Thử' : 'Apply'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Calibration Table */}
          <div className="max-h-64 overflow-y-auto overflow-x-auto rounded-xl border border-[#27272a] bg-[#111113]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#27272a] bg-[#16161a] text-zinc-400">
                <tr>
                  <th className="px-3 py-2">{t.tableKey}</th>
                  <th className="px-3 py-2">{t.tableSlot}</th>
                  <th className="px-3 py-2">{t.tableChannelOrder}</th>
                  <th className="px-2 py-2">{t.tableGainR}</th>
                  <th className="px-2 py-2">{t.tableGainG}</th>
                  <th className="px-2 py-2">{t.tableGainB}</th>
                  <th className="px-3 py-2 text-right">{t.tableActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a]">
                {calibratedEntries.map(([slotKey, cal]) => (
                  <tr key={slotKey} className="text-zinc-200">
                    <td className="px-3 py-2 font-semibold text-amber-300">
                      {slotToKeyLabel[slotKey] || `Key #${slotKey}`}
                    </td>
                    <td className="px-3 py-2 font-mono text-zinc-400">{slotKey}</td>
                    <td className="px-3 py-2">
                      <select
                        value={cal.channelOrder}
                        onChange={(e) =>
                          onUpdateCalibration(slotKey, {
                            ...cal,
                            channelOrder: e.target.value as ChannelOrder,
                          })
                        }
                        className="rounded border border-[#27272a] bg-[#18181c] px-2 py-1 font-mono text-xs text-emerald-300"
                      >
                        {CHANNEL_ORDERS.map((ord) => (
                          <option key={ord} value={ord}>
                            {ord}
                          </option>
                        ))}
                      </select>
                    </td>
                    {(['gainR', 'gainG', 'gainB'] as const).map((field) => (
                      <td key={field} className="px-2 py-2">
                        <input
                          type="number"
                          min={0}
                          max={1.0}
                          step={0.05}
                          value={cal[field]}
                          onChange={(e) =>
                            onUpdateCalibration(slotKey, {
                              ...cal,
                              [field]: Math.max(0, Math.min(1.0, Number(e.target.value))),
                            })
                          }
                          className="w-16 rounded border border-[#27272a] bg-[#18181c] px-1.5 py-1 font-mono text-xs text-zinc-100"
                        />
                      </td>
                    ))}
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveCalibration(slotKey)}
                        className="rounded border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400 hover:border-rose-500/40 hover:text-rose-300"
                      >
                        {t.resetCalibKey}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleAddCurrentKeyCalib}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-amber-500/40"
            >
              <Plus className="h-3.5 w-3.5 text-amber-400" />
              {t.addKeyToCalib} ({probeKey.label} · #{currentMappedSlot})
            </button>

            <button
              type="button"
              onClick={onSaveConfig}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <Save className="h-3.5 w-3.5" />
              {t.saveConfigBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Right 5 cols: Slot Prober & Mapper + Game Mode */}
      <div className="space-y-4 lg:col-span-5">
        {/* Slot Prober & Mapper */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Cpu className="h-4 w-4 text-cyan-400" />
            {t.slotMapperTitle}
          </h3>
          <p className="mb-3 text-xs text-zinc-400">{t.slotMapperDesc}</p>

          <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-[#27272a] bg-[#111113] p-3 text-xs">
            <div>
              <span className="text-zinc-500">{t.selectedKeyLabel}</span>
              <p className="mt-0.5 text-sm font-bold text-cyan-300">{probeKey.label}</p>
            </div>
            <div>
              <span className="text-zinc-500">{t.currentMappedSlot}</span>
              <p className="mt-0.5 font-mono text-sm font-bold text-emerald-300">#{currentMappedSlot}</p>
            </div>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = probeSlot <= 1 ? 142 : probeSlot - 1;
                onChangeProbeSlot(next);
                onTestSlot(next, [0, 255, 255], bypassCalib);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {t.prevSlotBtn}
            </button>

            <div className="flex-1 text-center">
              <span className="block text-[10px] text-zinc-500">{t.probeSlotLabel}</span>
              <input
                type="number"
                min={1}
                max={142}
                value={probeSlot}
                onChange={(e) => onChangeProbeSlot(Math.max(1, Math.min(142, Number(e.target.value))))}
                className="w-20 rounded border border-[#27272a] bg-[#111113] py-1 text-center font-mono text-sm font-bold text-cyan-300"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const next = probeSlot >= 142 ? 1 : probeSlot + 1;
                onChangeProbeSlot(next);
                onTestSlot(next, [0, 255, 255], bypassCalib);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-cyan-500/40"
            >
              {t.nextSlotBtn}
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onTestSlot(probeSlot, [0, 255, 255], bypassCalib)}
              className="flex items-center justify-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {t.testSingleSlotBtn}
            </button>
            <button
              type="button"
              onClick={() => onAssignSlotToKey(probeKey.id, probeSlot)}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
            >
              {t.assignSlotBtn}
            </button>
            <button
              type="button"
              onClick={onSaveConfig}
              className="rounded-lg bg-emerald-500 px-2.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              {t.saveKeymapBtn}
            </button>
          </div>
        </div>

        {/* Game Mode & Hardware Settings */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Gamepad2 className="h-4 w-4 text-violet-400" />
            {t.gameModeTitle}
          </h3>

          <div className="space-y-2.5 text-xs text-zinc-200">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2">
              <span>{t.enableGameMode}</span>
              <input
                type="checkbox"
                checked={gameMode}
                onChange={(e) => setGameMode(e.target.checked)}
                className="h-4 w-4 accent-violet-500"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-2">
                <input
                  type="checkbox"
                  checked={disableWin}
                  onChange={(e) => setDisableWin(e.target.checked)}
                  className="h-3.5 w-3.5 accent-violet-500"
                />
                <span className="truncate">{t.disableWinKey}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-2">
                <input
                  type="checkbox"
                  checked={disableAltTab}
                  onChange={(e) => setDisableAltTab(e.target.checked)}
                  className="h-3.5 w-3.5 accent-violet-500"
                />
                <span className="truncate">{t.disableAltTab}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-2">
                <input
                  type="checkbox"
                  checked={disableAltF4}
                  onChange={(e) => setDisableAltF4(e.target.checked)}
                  className="h-3.5 w-3.5 accent-violet-500"
                />
                <span className="truncate">{t.disableAltF4}</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-zinc-400">{t.sleepTimerLabel}</label>
                <select
                  value={sleepMinutes}
                  onChange={(e) => setSleepMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-100"
                >
                  <option value={0}>{t.sleepNever}</option>
                  <option value={1}>{t.sleep1Min}</option>
                  <option value={5}>{t.sleep5Min}</option>
                  <option value={30}>{t.sleep30Min}</option>
                </select>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-zinc-400">
                  <span>{t.debounceLabel}</span>
                  <span className="font-mono text-zinc-200">{debounce} ms</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  value={debounce}
                  onChange={(e) => setDebounce(Number(e.target.value))}
                  className="studio-range mt-2 w-full"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onApplyGameMode({
                  gameMode,
                  disableWin,
                  disableAltTab,
                  disableAltF4,
                  sleepMinutes,
                  debounce,
                })
              }
              className="mt-1 w-full rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-500"
            >
              {t.applyGameModeBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
