import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  HardDriveDownload,
  Paintbrush,
  Palette,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { getLayoutLedEffects, LAYOUT_BADGE_LABELS } from '../data/layoutLedEffects';
import { BUILTIN_LED_MODES, KeyDef, resolveKeySlot } from '../data/monka3098Layout';
import { X82_BUILTIN_LED_MODES } from '../data/x82ProHeLayout';
import { TRANSLATIONS } from '../i18n/translations';
import { KeyboardLayoutId, Language, RgbColor, SavedPreset } from '../types/studio';
import { buildGradientMap, hexToRgb, ProceduralEffectId, rgbToHex } from '../utils/color';

interface CustomLedTabProps {
  lang: Language;
  activeLayoutId: KeyboardLayoutId;
  isX82: boolean;
  layoutKeys: KeyDef[];
  boardWidthU: number;
  boardHeightU: number;
  keyMap: Record<string, number>;
  keyColors: Record<string, RgbColor>;
  selectedKeyIds: Set<string>;
  activeColor: RgbColor;
  savedPresets: SavedPreset[];
  savingFlash: boolean;
  applyingBuiltin: boolean;
  onChangeActiveColor: (color: RgbColor) => void;
  onSelectGroup: (group: 'all' | 'wasd' | 'numpad' | 'frow' | 'arrows' | 'repaired' | 'clear') => void;
  onPaintSelected: (color: RgbColor) => void;
  onPaintAll: (color: RgbColor) => void;
  onApplyGradient: (colors: Record<string, RgbColor>) => void;
  onSavePreset: (name: string) => void;
  onLoadPreset: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
  onSaveFlash: (brightness: number) => void;
  onApplyBuiltinMode: (payload: {
    mode: number;
    color: RgbColor;
    rainbow: boolean;
    brightness: number;
    speed: number;
    direction: number;
  }) => void;
  onLaunchLayoutEffect?: (effectId: ProceduralEffectId) => void;
}

const SWATCHES: RgbColor[] = [
  [255, 0, 0],
  [255, 110, 0],
  [255, 220, 0],
  [0, 255, 110],
  [0, 225, 255],
  [59, 130, 246],
  [168, 85, 247],
  [236, 72, 153],
  [255, 255, 255],
  [0, 0, 0],
];

export const CustomLedTab: React.FC<CustomLedTabProps> = ({
  lang,
  activeLayoutId,
  isX82,
  layoutKeys,
  boardWidthU,
  boardHeightU,
  keyMap,
  selectedKeyIds,
  activeColor,
  savedPresets,
  savingFlash,
  applyingBuiltin,
  onChangeActiveColor,
  onSelectGroup,
  onPaintSelected,
  onPaintAll,
  onApplyGradient,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onSaveFlash,
  onApplyBuiltinMode,
  onLaunchLayoutEffect,
}) => {
  const t = TRANSLATIONS[lang];
  const layoutEffects = getLayoutLedEffects(activeLayoutId).exclusive;
  const layoutBadge = LAYOUT_BADGE_LABELS[activeLayoutId][lang];
  const maxBrightness = isX82 ? 4 : 5;
  const maxSpeed = isX82 ? 4 : 5;
  const builtinModes = isX82 ? X82_BUILTIN_LED_MODES : BUILTIN_LED_MODES;
  const effectiveKeyMap = isX82 ? {} : keyMap;

  const [brightness, setBrightness] = useState<number>(maxBrightness);
  const [presetName, setPresetName] = useState<string>('');

  // Gradient state
  const [gradStart, setGradStart] = useState<RgbColor>([16, 185, 129]);
  const [gradMid, setGradMid] = useState<RgbColor>([6, 182, 212]);
  const [gradEnd, setGradEnd] = useState<RgbColor>([168, 85, 247]);
  const [gradAngle, setGradAngle] = useState<number>(0);

  // Built-in mode state
  const [builtinMode, setBuiltinMode] = useState<number>(isX82 ? 1 : 0);
  const [builtinColor, setBuiltinColor] = useState<RgbColor>([0, 225, 255]);
  const [builtinRainbow, setBuiltinRainbow] = useState<boolean>(true);
  const [builtinBrightness, setBuiltinBrightness] = useState<number>(maxBrightness);
  const [builtinSpeed, setBuiltinSpeed] = useState<number>(3);
  const [builtinDirection, setBuiltinDirection] = useState<number>(0);

  useEffect(() => {
    setBrightness(isX82 ? 4 : 5);
    setBuiltinBrightness(isX82 ? 4 : 5);
    setBuiltinSpeed((s) => Math.min(isX82 ? 4 : 5, s));
    setBuiltinMode(isX82 ? 1 : 0);
  }, [isX82]);

  const handleSavePreset = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Full-width Layout-Specific LED Effects Quick Strip */}
      {onLaunchLayoutEffect && layoutEffects.length > 0 && (
        <div className="rounded-xl border border-emerald-500/25 bg-[#18181c] p-3.5 lg:col-span-12">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              {lang === 'vi'
                ? `Hiệu ứng LED thiết kế riêng cho ${layoutBadge}`
                : `LED Effects for ${layoutBadge}`}
            </h3>
            <span className="text-[11px] text-zinc-400">
              {lang === 'vi'
                ? 'Tự động đổi theo layout bàn phím đang kết nối · Nhấn để xem trước & chạy'
                : 'Auto-matched to connected keyboard layout · Click to preview & run'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {layoutEffects.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onLaunchLayoutEffect(item.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/10 hover:text-emerald-200"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                  style={{
                    background: `linear-gradient(135deg, ${item.accent[0]}, ${item.accent[1]})`,
                  }}
                />
                <span>{lang === 'vi' ? item.nameVi : item.nameEn}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Column 1: Quick Select + Paint Color + Presets (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        {/* Quick Select */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Paintbrush className="h-4 w-4 text-emerald-400" />
            {t.quickSelectTitle}
            <span className="ml-auto rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-mono text-zinc-300">
              {selectedKeyIds.size}/{layoutKeys.length}
            </span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', t.groupAll],
                ['wasd', t.groupWasd],
                ...(!isX82 ? ([['numpad', t.groupNumpad]] as const) : []),
                ['frow', t.groupFRow],
                ['arrows', t.groupArrows],
                ...(!isX82 ? ([['repaired', t.groupRepaired]] as const) : []),
                ['clear', t.clearSelection],
              ] as const
            ).map(([grp, label]) => (
              <button
                key={grp}
                type="button"
                onClick={() => onSelectGroup(grp)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  grp === 'repaired'
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                    : grp === 'clear'
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                    : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-emerald-500/40 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Color Wheel & Swatches */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Palette className="h-4 w-4 text-cyan-400" />
            {t.paintColorTitle}
          </h3>

          <div className="mb-3 flex items-center gap-3">
            <input
              type="color"
              value={rgbToHex(activeColor)}
              onChange={(e) => onChangeActiveColor(hexToRgb(e.target.value))}
              className="h-11 w-14 cursor-pointer rounded-lg border border-[#27272a] bg-[#111113] p-0.5"
            />
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-300">
                <span>{rgbToHex(activeColor).toUpperCase()}</span>
                <span className="text-zinc-500">
                  RGB({activeColor[0]}, {activeColor[1]}, {activeColor[2]})
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {SWATCHES.map((sw, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onChangeActiveColor(sw)}
                    style={{ backgroundColor: `rgb(${sw[0]}, ${sw[1]}, ${sw[2]})` }}
                    className="h-5 rounded border border-white/15 transition hover:scale-105"
                    title={`RGB(${sw.join(', ')})`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onPaintSelected(activeColor)}
              disabled={selectedKeyIds.size === 0}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
            >
              {t.applyToSelected}
            </button>
            <button
              type="button"
              onClick={() => onPaintAll(activeColor)}
              className="rounded-lg border border-[#27272a] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-cyan-500/40"
            >
              {t.applyToAll}
            </button>
            <button
              type="button"
              onClick={() => onPaintSelected([0, 0, 0])}
              disabled={selectedKeyIds.size === 0}
              className="col-span-2 rounded-lg border border-zinc-800 bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:text-zinc-200 disabled:opacity-40"
            >
              {t.turnOffSelected}
            </button>
          </div>
        </div>

        {/* Saved Presets */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <BookmarkPlus className="h-4 w-4 text-violet-400" />
            {t.presetsTitle}
          </h3>
          <div className="mb-3 flex gap-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder={t.presetNamePlaceholder}
              className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-violet-500/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              disabled={!presetName.trim()}
              className="shrink-0 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-violet-500 disabled:opacity-40"
            >
              {t.savePresetBtn}
            </button>
          </div>

          {savedPresets.length === 0 ? (
            <p className="text-xs text-zinc-500">{t.noPresets}</p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
              {savedPresets.map((p) => {
                const firstKey = layoutKeys[0];
                const sampleSlot = firstKey
                  ? String(isX82 ? firstKey.defaultSlot : resolveKeySlot(firstKey, keyMap))
                  : '0';
                const dot = p.colors[sampleSlot] ?? Object.values(p.colors)[0] ?? [16, 185, 129];
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadPreset(p)}
                      className="flex flex-1 items-center gap-2 text-left text-xs font-medium text-zinc-200 hover:text-emerald-300"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/20"
                        style={{ backgroundColor: `rgb(${dot[0]}, ${dot[1]}, ${dot[2]})` }}
                      />
                      <span className="truncate">{p.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(p.id)}
                      className="ml-2 text-zinc-500 transition hover:text-rose-400"
                      title={t.deletePreset}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Column 2: Gradient Generator + Persistent Save to Flash (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Wand2 className="h-4 w-4 text-emerald-400" />
            {t.gradientTitle}
          </h3>

          <div
            className="mb-4 h-7 w-full rounded-lg border border-white/10"
            style={{
              background: `linear-gradient(${gradAngle + 90}deg, ${rgbToHex(gradStart)}, ${rgbToHex(
                gradMid
              )}, ${rgbToHex(gradEnd)})`,
            }}
          />

          <div className="mb-3 grid grid-cols-3 gap-2">
            <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
              <span>{t.gradientStart}</span>
              <input
                type="color"
                value={rgbToHex(gradStart)}
                onChange={(e) => setGradStart(hexToRgb(e.target.value))}
                className="h-9 w-full cursor-pointer rounded border border-[#27272a] bg-[#111113] p-0.5"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
              <span>{t.gradientMid}</span>
              <input
                type="color"
                value={rgbToHex(gradMid)}
                onChange={(e) => setGradMid(hexToRgb(e.target.value))}
                className="h-9 w-full cursor-pointer rounded border border-[#27272a] bg-[#111113] p-0.5"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-zinc-400">
              <span>{t.gradientEnd}</span>
              <input
                type="color"
                value={rgbToHex(gradEnd)}
                onChange={(e) => setGradEnd(hexToRgb(e.target.value))}
                className="h-9 w-full cursor-pointer rounded border border-[#27272a] bg-[#111113] p-0.5"
              />
            </label>
          </div>

          <div className="mb-4">
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{t.gradientAngle}</span>
              <span className="font-mono text-zinc-200">{gradAngle}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={gradAngle}
              onChange={(e) => setGradAngle(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              onApplyGradient(
                buildGradientMap(
                  layoutKeys,
                  effectiveKeyMap,
                  gradStart,
                  gradMid,
                  gradEnd,
                  gradAngle,
                  boardWidthU,
                  boardHeightU
                )
              )
            }
            className="w-full rounded-lg border border-cyan-500/30 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
          >
            {t.applyGradient}
          </button>
        </div>

        {/* Save to Keyboard Onboard Flash */}
        <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 to-[#18181c] p-4">
          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-300">
              <span>{t.hardwareBrightness}</span>
              <span className="font-mono font-semibold text-emerald-300">
                {brightness} / {maxBrightness}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxBrightness}
              step={1}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => onSaveFlash(brightness)}
            disabled={savingFlash}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <HardDriveDownload className="h-4 w-4" />
            {savingFlash ? t.savingFlash : t.saveFlashBtn}
          </button>
        </div>
      </div>

      {/* Column 3: Built-in Hardware Effects (4 cols) */}
      <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4 lg:col-span-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Sparkles className="h-4 w-4 text-violet-400" />
          {t.builtinEffectsTitle}
        </h3>

        <div className="mb-3 grid max-h-52 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
          {builtinModes.map((m) => {
            const active = builtinMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setBuiltinMode(m.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                  active
                    ? 'border-violet-500/60 bg-violet-500/20 text-violet-200'
                    : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-600'
                }`}
              >
                {lang === 'vi' ? m.nameVi : m.nameEn}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 border-t border-[#27272a] pt-3">
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <span>{t.builtinColorLabel}</span>
              <input
                type="color"
                value={rgbToHex(builtinColor)}
                disabled={builtinRainbow}
                onChange={(e) => setBuiltinColor(hexToRgb(e.target.value))}
                className="h-7 w-10 cursor-pointer rounded border border-[#27272a] bg-[#111113] p-0.5 disabled:opacity-40"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={builtinRainbow}
                onChange={(e) => setBuiltinRainbow(e.target.checked)}
                className="h-4 w-4 rounded accent-violet-500"
              />
              {t.builtinRainbow}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1 flex justify-between text-xs text-zinc-400">
                <span>{t.hardwareBrightness}</span>
                <span className="font-mono text-zinc-200">
                  {builtinBrightness}/{maxBrightness}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxBrightness}
                value={builtinBrightness}
                onChange={(e) => setBuiltinBrightness(Number(e.target.value))}
                className="studio-range w-full"
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-zinc-400">
                <span>{t.builtinSpeed}</span>
                <span className="font-mono text-zinc-200">
                  {builtinSpeed}/{maxSpeed}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxSpeed}
                value={builtinSpeed}
                onChange={(e) => setBuiltinSpeed(Number(e.target.value))}
                className="studio-range w-full"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">{t.builtinDirection}</label>
            <select
              value={builtinDirection}
              onChange={(e) => setBuiltinDirection(Number(e.target.value))}
              className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-violet-500/50 focus:outline-none"
            >
              <option value={0}>{t.dirLeftRight}</option>
              <option value={1}>{t.dirRightLeft}</option>
              <option value={2}>{t.dirUpDown}</option>
              <option value={3}>{t.dirDownUp}</option>
            </select>
          </div>

          <button
            type="button"
            disabled={applyingBuiltin}
            onClick={() =>
              onApplyBuiltinMode({
                mode: builtinMode,
                color: builtinColor,
                rainbow: builtinRainbow,
                brightness: builtinBrightness,
                speed: builtinSpeed,
                direction: builtinDirection,
              })
            }
            className="w-full rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-50"
          >
            {t.applyBuiltinBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
