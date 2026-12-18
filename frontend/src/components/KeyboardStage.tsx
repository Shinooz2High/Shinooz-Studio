import React, { useRef, useState } from 'react';
import { Monitor } from 'lucide-react';
import { LAYOUT_TEMPLATES, LayoutTemplate } from '../data/keyboardModels';
import { KeyDef, resolveKeySlot } from '../data/monka3098Layout';
import { TRANSLATIONS } from '../i18n/translations';
import { FitMode, Language, RgbColor, StudioTabId, X82HallEffectConfig } from '../types/studio';

interface KeyboardStageProps {
  lang: Language;
  activeTab: StudioTabId;
  modelName?: string;
  layout?: LayoutTemplate;
  keyMap: Record<string, number>;
  keyColors: Record<string, RgbColor>;
  selectedKeyIds: Set<string>;
  activeProbeKeyId?: string | null;
  activeProbeSlot?: number | null;
  activeMacroKeyId?: string | null;
  macroBoundKeyIds?: Set<string>;
  heConfig?: X82HallEffectConfig;
  useDirectMatrixSlot?: boolean;
  tftPreviewDataUrl?: string | null;
  liveOverlayImageUrl?: string | null;
  showLiveOverlay?: boolean;
  liveEditMode?: boolean;
  liveFitMode?: FitMode;
  liveZoom?: number;
  livePanX?: number;
  livePanY?: number;
  onChangeLivePan?: (panX: number, panY: number) => void;
  onChangeLiveZoom?: (zoom: number) => void;
  onKeyClick: (key: KeyDef, event: React.MouseEvent) => void;
  onKeyDragEnter?: (key: KeyDef) => void;
  onTftClick?: () => void;
}

export const KeyboardStage: React.FC<KeyboardStageProps> = ({
  lang,
  activeTab,
  modelName = 'Monka 3098 Pro v2',
  layout = LAYOUT_TEMPLATES['98'],
  keyMap,
  keyColors,
  selectedKeyIds,
  activeProbeKeyId,
  activeProbeSlot,
  activeMacroKeyId,
  macroBoundKeyIds,
  heConfig,
  useDirectMatrixSlot = false,
  tftPreviewDataUrl,
  liveOverlayImageUrl,
  showLiveOverlay = false,
  liveEditMode = false,
  liveFitMode = 'stretch',
  liveZoom = 1,
  livePanX = 0,
  livePanY = 0,
  onChangeLivePan,
  onChangeLiveZoom,
  onKeyClick,
  onKeyDragEnter,
  onTftClick,
}) => {
  const t = TRANSLATIONS[lang];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingPaint, setIsDraggingPaint] = useState(false);
  const dragPanRef = useRef<{ startX: number; startY: number; initPanX: number; initPanY: number } | null>(null);

  const stageHint =
    activeTab === 'live-gif'
      ? liveEditMode
        ? t.stageHintLiveEdit
        : showLiveOverlay
        ? t.stageHintLive
        : t.stageHintLiveClean
      : activeTab === 'hall-effect'
      ? lang === 'vi'
        ? 'Nhấp hoặc giữ Ctrl/Shift để chọn phím chỉnh Điểm kích hoạt (0.1–3.3mm), Rapid Trigger & SOCD'
        : 'Click keys to configure Hall Effect Actuation Point (0.1–3.3mm), Rapid Trigger & SOCD'
      : activeTab === 'macro'
      ? t.stageHintMacro
      : activeTab === 'calibration'
      ? t.stageHintSlot
      : t.stageHintPaint;

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTab !== 'live-gif' || !onChangeLivePan) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragPanRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initPanX: livePanX,
      initPanY: livePanY,
    };
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragPanRef.current || !stageRef.current || !onChangeLivePan) return;
    const rect = stageRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragPanRef.current.startX) / Math.max(1, rect.width);
    const dy = (e.clientY - dragPanRef.current.startY) / Math.max(1, rect.height);
    onChangeLivePan(
      Math.max(-0.6, Math.min(0.6, dragPanRef.current.initPanX + dx)),
      Math.max(-0.6, Math.min(0.6, dragPanRef.current.initPanY + dy))
    );
  };

  const handleOverlayPointerUp = () => {
    dragPanRef.current = null;
  };

  const handleOverlayWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (activeTab !== 'live-gif' || !onChangeLiveZoom) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    onChangeLiveZoom(Math.max(0.4, Math.min(3.0, Number((liveZoom + delta).toFixed(2)))));
  };

  const objectFitClass =
    liveFitMode === 'contain'
      ? 'object-contain'
      : liveFitMode === 'stretch'
      ? 'object-fill'
      : 'object-cover';

  return (
    <section
      className="rounded-2xl border border-[#27272a] bg-[#18181c] p-3 shadow-2xl sm:p-5"
      onMouseUp={() => setIsDraggingPaint(false)}
      onMouseLeave={() => setIsDraggingPaint(false)}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
          <span>{stageHint}</span>
        </div>
        <span className="rounded-md border border-[#27272a] bg-[#111113] px-2 py-0.5 text-[11px] font-mono text-zinc-400">
          {modelName} · {lang === 'vi' ? layout.labelVi : layout.labelEn}
        </span>
      </div>

      {/* Outer Keyboard Chassis */}
      <div className="mx-auto w-full max-w-[1140px] rounded-2xl border border-zinc-800 bg-gradient-to-b from-[#1e1e24] to-[#131317] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-4">
        <div
          ref={stageRef}
          className="relative w-full select-none overflow-hidden rounded-xl bg-[#0e0e11] p-1"
          style={{ aspectRatio: `${layout.widthU} / ${layout.heightU}` }}
        >
          {/* Optional Live Media Visual Overlay in Tab 2 (hidden by default for crisp LED view) */}
          {activeTab === 'live-gif' && showLiveOverlay && liveOverlayImageUrl && (
            <div
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={handleOverlayPointerUp}
              onWheel={handleOverlayWheel}
              className="absolute inset-0 z-20 cursor-grab overflow-hidden rounded-xl border-2 border-dashed border-cyan-400/50 bg-cyan-500/5 active:cursor-grabbing"
              title={t.stageHintLive}
            >
              <img
                src={liveOverlayImageUrl}
                alt="Live overlay"
                draggable={false}
                className={`h-full w-full opacity-35 pointer-events-none ${objectFitClass}`}
                style={{
                  transform: `translate(${livePanX * 100}%, ${livePanY * 100}%) scale(${liveZoom})`,
                  transformOrigin: 'center center',
                }}
              />
            </div>
          )}

          {/* Optional 160x96 TFT Screen Tile */}
          {layout.tftRect && (
            <button
              type="button"
              onClick={onTftClick}
              style={{
                left: `${(layout.tftRect.x / layout.widthU) * 100}%`,
                top: `${(layout.tftRect.y / layout.heightU) * 100}%`,
                width: `${(layout.tftRect.width / layout.widthU) * 100}%`,
                height: `${(layout.tftRect.height / layout.heightU) * 100}%`,
              }}
              className="group absolute z-10 p-[2px]"
              title={t.tftWidgetLabel}
            >
              <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-md border border-cyan-500/40 bg-black shadow-[0_0_16px_rgba(6,182,212,0.18)] transition group-hover:border-cyan-400">
                {tftPreviewDataUrl ? (
                  <img
                    src={tftPreviewDataUrl}
                    alt="TFT 160x96 preview"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-cyan-300/80">
                    <Monitor className="h-3.5 w-3.5 text-cyan-400" />
                    <span className="leading-none">{t.tftWidgetLabel}</span>
                  </div>
                )}
                <span className="pointer-events-none absolute right-1 top-0.5 rounded bg-black/70 px-1 text-[8px] font-mono text-cyan-300">
                  TFT
                </span>
              </div>
            </button>
          )}

          {/* Optional Rotary Media/RGB Knob (Aula F75 / S75 Series) */}
          {layout.knobRect && (
            <div
              style={{
                left: `${(layout.knobRect.x / layout.widthU) * 100}%`,
                top: `${(layout.knobRect.y / layout.heightU) * 100}%`,
                width: `${(layout.knobRect.width / layout.widthU) * 100}%`,
                height: `${(layout.knobRect.height / layout.heightU) * 100}%`,
              }}
              className="pointer-events-none absolute z-10 flex items-center justify-center p-[3px]"
              title={lang === 'vi' ? 'Núm xoay đa chức năng (Âm lượng / RGB)' : 'Multi-function Rotary Knob'}
            >
              <div className="flex aspect-square h-full max-h-full items-center justify-center rounded-full border border-zinc-600/80 bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-950 shadow-[inset_0_1px_2px_rgba(255,255,255,0.2),0_2px_6px_rgba(0,0,0,0.6)]">
                <div className="flex h-[68%] w-[68%] items-center justify-center rounded-full border border-zinc-500/40 bg-zinc-900/90">
                  <span className="text-[7px] font-mono font-semibold uppercase tracking-tighter text-zinc-400">
                    VOL
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Optional Status Indicator Strip (Num / Caps / Scr / Win) */}
          {layout.indicatorRect && (
            <div
              style={{
                left: `${(layout.indicatorRect.x / layout.widthU) * 100}%`,
                top: `${(layout.indicatorRect.y / layout.heightU) * 100}%`,
                width: `${(layout.indicatorRect.width / layout.widthU) * 100}%`,
                height: `${(layout.indicatorRect.height / layout.heightU) * 100}%`,
              }}
              className="pointer-events-none absolute flex flex-col items-center justify-around py-1.5"
            >
              {(['Num', 'Caps', 'Scr', 'Win'] as const).map((ind) => (
                <div key={ind} className="flex flex-col items-center gap-0.5">
                  <span className="h-1 w-1 rounded-full bg-zinc-700" />
                  <span className="text-[7px] font-mono uppercase tracking-tight text-zinc-500 sm:text-[8px]">
                    {ind}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Dynamic Layout Keys */}
          {layout.keys.map((key) => {
            const slot = useDirectMatrixSlot ? key.defaultSlot : resolveKeySlot(key, keyMap);
            const [r, g, b] = keyColors[String(slot)] ?? [16, 185, 129];
            const isSelected = selectedKeyIds.has(key.id);
            const isProbeTarget = activeProbeKeyId === key.id;
            const isProbeSlotMatch = activeProbeSlot != null && slot === activeProbeSlot;
            const isMacroTarget = activeTab === 'macro' && activeMacroKeyId === key.id;
            const hasMacroBound = Boolean(macroBoundKeyIds?.has(key.id));
            const heKey = activeTab === 'hall-effect' ? heConfig?.keys?.[key.id] : undefined;
            const isSocdKey =
              activeTab === 'hall-effect' &&
              Boolean(heConfig?.socdPairs?.some(([a, b]) => a === key.id || b === key.id));
            const isLit = r + g + b > 12;

            return (
              <div
                key={key.id}
                style={{
                  left: `${(key.x / layout.widthU) * 100}%`,
                  top: `${(key.y / layout.heightU) * 100}%`,
                  width: `${(key.width / layout.widthU) * 100}%`,
                  height: `${(key.height / layout.heightU) * 100}%`,
                }}
                className="absolute p-[2px]"
              >
                <button
                  type="button"
                  onMouseDown={(e) => {
                    if (e.shiftKey || (activeTab === 'live-gif' && liveEditMode)) {
                      setIsDraggingPaint(true);
                    }
                    onKeyClick(key, e);
                  }}
                  onMouseEnter={() => {
                    if (isDraggingPaint && onKeyDragEnter) {
                      onKeyDragEnter(key);
                    }
                  }}
                  style={{
                    boxShadow: isLit
                      ? `0 0 12px rgba(${r}, ${g}, ${b}, 0.45), inset 0 -2px 0 rgba(${r}, ${g}, ${b}, 0.9)`
                      : 'inset 0 -2px 0 rgba(39, 39, 42, 0.9)',
                    borderColor: isProbeTarget
                      ? '#22d3ee'
                      : isMacroTarget
                      ? '#a78bfa'
                      : isSelected
                      ? '#10b981'
                      : hasMacroBound && activeTab === 'macro'
                      ? 'rgba(167, 139, 250, 0.7)'
                      : key.repairedHint
                      ? 'rgba(245, 158, 11, 0.55)'
                      : isLit
                      ? `rgba(${r}, ${g}, ${b}, 0.65)`
                      : '#27272a',
                  }}
                  className={`relative flex h-full w-full flex-col items-start justify-between rounded-[6px] border bg-[#1b1b20] px-1.5 py-1 text-left transition-transform duration-75 hover:brightness-125 active:scale-[0.97] ${
                    isSelected ? 'ring-2 ring-emerald-400/80 bg-[#222229]' : ''
                  } ${isProbeTarget ? 'ring-2 ring-cyan-400' : ''} ${
                    isMacroTarget ? 'ring-2 ring-violet-400 bg-[#231f2e]' : ''
                  } ${
                    isProbeSlotMatch && !isProbeTarget ? 'ring-1 ring-amber-400/80' : ''
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-0.5 leading-none">
                    <span className="truncate text-[9px] font-semibold text-zinc-200 sm:text-[10px]">
                      {key.label}
                    </span>
                    {key.subLabel && (
                      <span className="hidden text-[8px] text-zinc-500 lg:inline">{key.subLabel}</span>
                    )}
                  </div>

                  <div className="flex w-full items-center justify-between">
                    {activeTab === 'hall-effect' ? (
                      <span className="font-mono text-[8px] font-semibold text-cyan-300">
                        {heKey ? `${heKey.actuationMm.toFixed(1)}` : '1.2'}
                      </span>
                    ) : (
                      <span
                        className="h-1.5 w-3.5 rounded-full"
                        style={{
                          backgroundColor: isLit ? `rgb(${r}, ${g}, ${b})` : '#27272a',
                        }}
                      />
                    )}
                    <span className="hidden text-[8px] font-mono text-zinc-500 xl:inline">
                      {activeTab === 'hall-effect'
                        ? isSocdKey
                          ? 'SOCD'
                          : heKey?.rtEnabled
                          ? 'RT'
                          : ''
                        : slot}
                    </span>
                  </div>

                  {activeTab === 'hall-effect' && isSocdKey ? (
                    <span
                      className="pointer-events-none absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-orange-400 shadow-[0_0_6px_#fb923c]"
                      title="SOCD / Snap Key"
                    />
                  ) : activeTab === 'hall-effect' && heKey?.rtEnabled ? (
                    <span
                      className="pointer-events-none absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#22d3ee]"
                      title="Rapid Trigger ON"
                    />
                  ) : hasMacroBound && activeTab === 'macro' ? (
                    <span
                      className="pointer-events-none absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-violet-400 shadow-[0_0_6px_#a78bfa]"
                      title="Macro Bound"
                    />
                  ) : key.repairedHint ? (
                    <span
                      className="pointer-events-none absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]"
                      title="GRB PCB Repaired Key"
                    />
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
