import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  Flame,
  Image as ImageIcon,
  Paintbrush,
  Pause,
  Pencil,
  Pipette,
  Play,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Square,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  detectGifLayout,
  getLayoutLedEffects,
  getStudioGifsForLayout,
  LAYOUT_BADGE_LABELS,
} from '../data/layoutLedEffects';
import { STUDIO_GIF_CATALOG, StudioGifItem } from '../data/studioGifCatalog';
import { TRANSLATIONS } from '../i18n/translations';
import { FitMode, KeyboardLayoutId, Language, RgbColor } from '../types/studio';
import { hexToRgb, ProceduralEffectId, rgbToHex } from '../utils/color';

export type LiveEditTool = 'paint' | 'erase' | 'eyedropper';

const QUICK_EDIT_SWATCHES: RgbColor[] = [
  [255, 0, 40],
  [255, 70, 170],
  [255, 130, 0],
  [255, 225, 0],
  [0, 255, 110],
  [0, 225, 255],
  [60, 120, 255],
  [255, 255, 255],
];

interface LiveGifTabProps {
  lang: Language;
  activeLayoutId: KeyboardLayoutId;
  isX82?: boolean;
  streamingActive: boolean;
  fitMode: FitMode;
  zoom: number;
  brightness: number;
  saturation: number;
  speed: number;
  blackCutoff: number;
  pausePreview: boolean;
  showOverlay: boolean;
  decoding: boolean;
  mediaName: string | null;
  frameCount: number;
  currentFrameIdx: number;
  editedFrameCount: number;
  editMode: boolean;
  editTool: LiveEditTool;
  editColor: RgbColor;
  editAllFrames: boolean;
  activeProcedural: ProceduralEffectId | null;
  onUploadFile: (file: File) => void;
  onSelectStudioGif: (item: StudioGifItem) => void;
  onSelectProcedural: (effect: ProceduralEffectId) => void;
  onChangeFitMode: (mode: FitMode) => void;
  onChangeZoom: (zoom: number) => void;
  onResetCrop: () => void;
  onChangeBrightness: (v: number) => void;
  onChangeSaturation: (v: number) => void;
  onChangeSpeed: (v: number) => void;
  onChangeBlackCutoff: (v: number) => void;
  onTogglePausePreview: (paused: boolean) => void;
  onToggleShowOverlay: (show: boolean) => void;
  onToggleEditMode: (enabled: boolean) => void;
  onChangeEditTool: (tool: LiveEditTool) => void;
  onChangeEditColor: (color: RgbColor) => void;
  onToggleEditAllFrames: (all: boolean) => void;
  onChangeFrameIdx: (idx: number) => void;
  onNudgeFrames: (dxU: number, dyU: number) => void;
  onCopyPrevFrame: () => void;
  onResetEdits: () => void;
  onStartLive: () => void;
  onStopLive: () => void;
  onApplyCurrentFramePerKey?: () => void;
  applyingPerKeyFrame?: boolean;
  x82StreamMode?: '5slot' | '20frame' | '60frame';
  onChangeX82StreamMode?: (mode: '5slot' | '20frame' | '60frame') => void;
}

export const LiveGifTab: React.FC<LiveGifTabProps> = ({
  lang,
  activeLayoutId,
  isX82 = false,
  streamingActive,
  fitMode,
  zoom,
  brightness,
  saturation,
  speed,
  blackCutoff,
  pausePreview,
  showOverlay,
  decoding,
  mediaName,
  frameCount,
  currentFrameIdx,
  editedFrameCount,
  editMode,
  editTool,
  editColor,
  editAllFrames,
  activeProcedural,
  onUploadFile,
  onSelectStudioGif,
  onSelectProcedural,
  onChangeFitMode,
  onChangeZoom,
  onResetCrop,
  onChangeBrightness,
  onChangeSaturation,
  onChangeSpeed,
  onChangeBlackCutoff,
  onTogglePausePreview,
  onToggleShowOverlay,
  onToggleEditMode,
  onChangeEditTool,
  onChangeEditColor,
  onToggleEditAllFrames,
  onChangeFrameIdx,
  onNudgeFrames,
  onCopyPrevFrame,
  onResetEdits,
  onStartLive,
  onStopLive,
  onApplyCurrentFramePerKey,
  applyingPerKeyFrame = false,
  x82StreamMode = '5slot',
  onChangeX82StreamMode,
}) => {
  const t = TRANSLATIONS[lang];
  const [dragging, setDragging] = useState(false);
  const [gifQuery, setGifQuery] = useState('');
  const [onlyLayoutGifs, setOnlyLayoutGifs] = useState(true);

  const layoutBadge = LAYOUT_BADGE_LABELS[activeLayoutId][lang];
  const { exclusive: layoutEffects, universal: universalEffects } = useMemo(
    () => getLayoutLedEffects(activeLayoutId),
    [activeLayoutId]
  );

  const layoutScopedGifs = useMemo(
    () => getStudioGifsForLayout(STUDIO_GIF_CATALOG, activeLayoutId, onlyLayoutGifs),
    [activeLayoutId, onlyLayoutGifs]
  );

  const filteredStudioGifs = useMemo(() => {
    const q = gifQuery.trim().toLowerCase();
    if (!q) return layoutScopedGifs;
    return layoutScopedGifs.filter(
      (item) => item.name.toLowerCase().includes(q) || item.file.toLowerCase().includes(q)
    );
  }, [gifQuery, layoutScopedGifs]);

  const handleFileInput = (files: FileList | null) => {
    if (files && files[0]) {
      onUploadFile(files[0]);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Col 1: Media Upload + Procedural Effects (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <ImageIcon className="h-4 w-4 text-cyan-400" />
            {t.liveUploadTitle}
          </h3>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFileInput(e.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
              dragging
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-[#27272a] bg-[#111113] hover:border-cyan-500/40'
            }`}
          >
            <Upload className="mb-2 h-6 w-6 text-cyan-400" />
            <span className="text-xs font-medium text-zinc-200">
              {decoding ? t.decodingMedia : t.dropMediaLive}
            </span>
            {mediaName && (
              <span className="mt-2 rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-mono text-emerald-300">
                {mediaName} · {frameCount} frames
              </span>
            )}
            <input
              type="file"
              accept=".gif,.png,.jpg,.jpeg,.webp,.bmp,.mp4,.webm,.mov"
              className="hidden"
              onChange={(e) => handleFileInput(e.target.files)}
            />
          </label>
        </div>

        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Flame className="h-4 w-4 text-amber-400" />
              {lang === 'vi' ? 'Hiệu ứng riêng cho Layout' : 'Layout-Exclusive Effects'}
            </h3>
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              {layoutBadge}
            </span>
          </div>
          <div className="mb-4 grid grid-cols-2 gap-2">
            {layoutEffects.map((item) => {
              const active = activeProcedural === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProcedural(item.id)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition ${
                    active
                      ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30'
                      : 'border-[#27272a] bg-[#111113] text-zinc-200 hover:border-emerald-500/40'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                    style={{
                      background: `linear-gradient(135deg, ${item.accent[0]}, ${item.accent[1]})`,
                    }}
                  />
                  <span className="truncate">{lang === 'vi' ? item.nameVi : item.nameEn}</span>
                </button>
              );
            })}
          </div>

          <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {lang === 'vi'
              ? `Hiệu ứng đa Layout (${universalEffects.length})`
              : `Universal Effects (${universalEffects.length})`}
          </h4>
          <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
            {universalEffects.map((item) => {
              const active = activeProcedural === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProcedural(item.id)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/15"
                    style={{
                      background: `linear-gradient(135deg, ${item.accent[0]}, ${item.accent[1]})`,
                    }}
                  />
                  <span className="truncate">{lang === 'vi' ? item.nameVi : item.nameEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Col 2: Placement & Crop Controls (4 cols) */}
      <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4 lg:col-span-4">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Sliders className="h-4 w-4 text-emerald-400" />
          {t.placementTitle}
        </h3>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">{t.fitModeLabel}</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['cover', t.fitCover],
                  ['contain', t.fitContain],
                  ['stretch', t.fitStretch],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeFitMode(mode)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                    fitMode === mode
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{t.zoomLabel}</span>
              <span className="font-mono text-zinc-200">{zoom.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={3.0}
              step={0.05}
              value={zoom}
              onChange={(e) => onChangeZoom(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <button
            type="button"
            onClick={onResetCrop}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-500"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t.resetCrop}
          </button>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200">
            <input
              type="checkbox"
              checked={showOverlay}
              onChange={(e) => onToggleShowOverlay(e.target.checked)}
              className="h-4 w-4 rounded accent-cyan-500"
            />
            {t.showOverlayLabel}
          </label>

          <button
            type="button"
            disabled={frameCount === 0}
            onClick={() => onToggleEditMode(!editMode)}
            className={`flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
              editMode
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            {lang === 'vi'
              ? editMode
                ? 'Đang mở: Sửa LED hiệu ứng GIF (Bấm để đóng)'
                : 'Sửa LED hiệu ứng GIF (Chỉnh từng phím)'
              : editMode
              ? 'Editing GIF LED Frames (Click to close)'
              : 'Edit GIF LED Frames (Per-Key)'}
          </button>

          <p
            className={`rounded-lg border px-3 py-2 text-[11px] ${
              isX82
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200/90'
                : 'border-cyan-500/20 bg-cyan-500/5 text-cyan-200/80'
            }`}
          >
            {isX82
              ? lang === 'vi'
                ? 'X82 Pro HE nạp 1 lần tối đa 5 khung hình vào 5 khe ảnh tĩnh (UserPicture 1–5) rồi chuyển vòng lặp — hiện đúng hình từng phím và không ghi Flash khi đang chạy.'
                : 'X82 Pro HE uploads up to 5 keyframes once to onboard static slots (UserPicture 1–5) and loops cleanly — exact per-key RGB with zero flash wear during playback.'
              : t.liveFpsInfo}
          </p>
        </div>
      </div>

      {/* Col 3: Live RGB Properties + Start/Stop Stream (4 cols) */}
      <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4 lg:col-span-4">
        <h3 className="mb-3 text-sm font-semibold text-zinc-100">{t.liveParamsTitle}</h3>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{t.hardwareBrightness}</span>
              <span className="font-mono text-zinc-200">{brightness}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={brightness}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{t.saturationLabel}</span>
              <span className="font-mono text-zinc-200">{saturation}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={saturation}
              onChange={(e) => onChangeSaturation(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{t.speedLabel}</span>
              <span className="font-mono text-zinc-200">{speed.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={3.0}
              step={0.05}
              value={speed}
              onChange={(e) => onChangeSpeed(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{t.blackCutoffLabel}</span>
              <span className="font-mono text-zinc-200">{blackCutoff}</span>
            </div>
            <input
              type="range"
              min={0}
              max={96}
              value={blackCutoff}
              onChange={(e) => onChangeBlackCutoff(Number(e.target.value))}
              className="studio-range w-full"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={pausePreview}
              onChange={(e) => onTogglePausePreview(e.target.checked)}
              className="h-4 w-4 rounded accent-cyan-500"
            />
            {t.pausePreviewLabel}
          </label>

          <div className="grid grid-cols-1 gap-2 pt-2">
            {isX82 && onChangeX82StreamMode && (
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#27272a] bg-[#111113] p-1">
                <button
                  type="button"
                  onClick={() => onChangeX82StreamMode('5slot')}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    x82StreamMode === '5slot'
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lang === 'vi' ? '5 khung' : '5 Frames'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeX82StreamMode('20frame')}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    x82StreamMode === '20frame'
                      ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lang === 'vi' ? '20 khung' : '20 Frames'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeX82StreamMode('60frame')}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    x82StreamMode === '60frame'
                      ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lang === 'vi' ? '60 khung' : '60 Frames'}
                </button>
              </div>
            )}

            {isX82 && onApplyCurrentFramePerKey && (
              <button
                type="button"
                onClick={onApplyCurrentFramePerKey}
                disabled={frameCount === 0 || decoding || applyingPerKeyFrame}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                <Paintbrush className="h-4 w-4" />
                {applyingPerKeyFrame
                  ? lang === 'vi'
                    ? 'Đang nạp từng phím...'
                    : 'Applying per-key...'
                  : lang === 'vi'
                  ? 'Nạp khung này từng phím (Tĩnh)'
                  : 'Apply Frame Per-Key (Static)'}
              </button>
            )}

            <button
              type="button"
              onClick={onStartLive}
              disabled={frameCount === 0 || decoding}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-cyan-400 disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              {isX82
                ? x82StreamMode === '60frame'
                  ? lang === 'vi'
                    ? 'Phát 60 khung xoay vòng từng phím'
                    : 'Play 60-Frame Per-Key Rotation'
                  : x82StreamMode === '20frame'
                  ? lang === 'vi'
                    ? 'Phát 20 khung xoay vòng từng phím'
                    : 'Play 20-Frame Per-Key Rotation'
                  : lang === 'vi'
                  ? 'Phát ghép 5 khung tĩnh từng phím'
                  : 'Play 5-Slot Per-Key Loop'
                : t.startLiveBtn}
            </button>

            {streamingActive && (
              <button
                type="button"
                onClick={onStopLive}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25"
              >
                <Square className="h-3.5 w-3.5" />
                {t.stopLiveBtn}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-width: Interactive GIF LED Frame Editor */}
      {editMode && frameCount > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-[#18181c] p-4 shadow-[0_0_24px_rgba(245,158,11,0.08)] lg:col-span-12">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-200">
              <Pencil className="h-4 w-4 text-amber-400" />
              {lang === 'vi'
                ? 'Trình sửa LED hiệu ứng GIF (Nhấp hoặc kéo chuột trực tiếp trên bàn phím phía trên)'
                : 'GIF LED Frame Editor (Click or drag directly on keys above)'}
            </h3>
            <div className="flex items-center gap-2">
              {editedFrameCount > 0 && (
                <span className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-mono text-emerald-300">
                  {lang === 'vi' ? `Đã sửa ${editedFrameCount} khung` : `${editedFrameCount} edited`}
                </span>
              )}
              <button
                type="button"
                disabled={editedFrameCount === 0}
                onClick={onResetEdits}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                {lang === 'vi' ? 'Về GIF gốc' : 'Reset Edits'}
              </button>
            </div>
          </div>

          {/* Row 1: Frame Scrubber */}
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-[#27272a] bg-[#111113] p-2.5">
            <button
              type="button"
              onClick={() => onTogglePausePreview(!pausePreview)}
              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              {pausePreview ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {pausePreview
                ? lang === 'vi'
                  ? 'Phát thử'
                  : 'Play'
                : lang === 'vi'
                ? 'Tạm dừng'
                : 'Pause'}
            </button>
            <button
              type="button"
              onClick={() => onChangeFrameIdx((currentFrameIdx - 1 + frameCount) % frameCount)}
              className="rounded-md border border-[#27272a] bg-[#18181c] p-1.5 text-zinc-300 hover:border-zinc-500 hover:text-white"
              title={lang === 'vi' ? 'Khung trước' : 'Previous frame'}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(0, frameCount - 1)}
              value={Math.min(currentFrameIdx, Math.max(0, frameCount - 1))}
              onChange={(e) => onChangeFrameIdx(Number(e.target.value))}
              className="studio-range flex-1"
            />
            <button
              type="button"
              onClick={() => onChangeFrameIdx((currentFrameIdx + 1) % frameCount)}
              className="rounded-md border border-[#27272a] bg-[#18181c] p-1.5 text-zinc-300 hover:border-zinc-500 hover:text-white"
              title={lang === 'vi' ? 'Khung sau' : 'Next frame'}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="min-w-[84px] text-right font-mono text-xs text-zinc-200">
              {Math.min(currentFrameIdx + 1, frameCount)} / {frameCount}
            </span>
          </div>

          {/* Row 2: Tools + Color + Scope + Nudge */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            {/* Paint / Erase / Eyedropper + Color */}
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#27272a] bg-[#111113] p-2.5 md:col-span-5">
              {(
                [
                  ['paint', lang === 'vi' ? 'Tô màu' : 'Paint', <Paintbrush className="h-3.5 w-3.5" />],
                  ['erase', lang === 'vi' ? 'Tắt LED' : 'Erase', <Eraser className="h-3.5 w-3.5" />],
                  ['eyedropper', lang === 'vi' ? 'Hút màu' : 'Pick', <Pipette className="h-3.5 w-3.5" />],
                ] as const
              ).map(([toolId, label, icon]) => (
                <button
                  key={toolId}
                  type="button"
                  onClick={() => onChangeEditTool(toolId)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                    editTool === toolId
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-[#27272a] bg-[#18181c] text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  {icon}
                  {label}
                </button>
              ))}

              <input
                type="color"
                value={rgbToHex(editColor)}
                onChange={(e) => {
                  onChangeEditColor(hexToRgb(e.target.value));
                  onChangeEditTool('paint');
                }}
                className="h-7 w-9 cursor-pointer rounded border border-[#27272a] bg-[#18181c] p-0.5"
                title={lang === 'vi' ? 'Chọn màu tô' : 'Pick brush color'}
              />

              <div className="flex items-center gap-1">
                {QUICK_EDIT_SWATCHES.map((sw, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onChangeEditColor(sw);
                      onChangeEditTool('paint');
                    }}
                    style={{ backgroundColor: `rgb(${sw[0]}, ${sw[1]}, ${sw[2]})` }}
                    className="h-5 w-5 rounded border border-white/20 transition hover:scale-110"
                    title={`RGB(${sw.join(', ')})`}
                  />
                ))}
              </div>
            </div>

            {/* Scope + Copy Prev Frame */}
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#27272a] bg-[#111113] p-2.5 md:col-span-4">
              <div className="flex overflow-hidden rounded-md border border-[#27272a]">
                <button
                  type="button"
                  onClick={() => onToggleEditAllFrames(false)}
                  className={`px-2.5 py-1.5 text-xs font-medium transition ${
                    !editAllFrames
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-[#18181c] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lang === 'vi' ? 'Chỉ khung này' : 'This frame'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleEditAllFrames(true)}
                  className={`border-l border-[#27272a] px-2.5 py-1.5 text-xs font-medium transition ${
                    editAllFrames
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-[#18181c] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {lang === 'vi' ? 'Tất cả khung' : 'All frames'}
                </button>
              </div>

              <button
                type="button"
                disabled={frameCount <= 1}
                onClick={onCopyPrevFrame}
                className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-cyan-500/40 hover:text-white disabled:opacity-40"
              >
                <Copy className="h-3.5 w-3.5" />
                {lang === 'vi' ? 'Chép khung trước' : 'Copy prev'}
              </button>
            </div>

            {/* Quick Nudge (Shift pattern 1 key L/R/U/D) */}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#27272a] bg-[#111113] p-2.5 md:col-span-3">
              <span className="text-xs text-zinc-400">
                {lang === 'vi' ? 'Dịch vị trí:' : 'Shift:'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onNudgeFrames(-1, 0)}
                  className="rounded-md border border-[#27272a] bg-[#18181c] p-1.5 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                  title={lang === 'vi' ? 'Dịch sang trái 1 phím' : 'Shift left 1 key'}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNudgeFrames(1, 0)}
                  className="rounded-md border border-[#27272a] bg-[#18181c] p-1.5 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                  title={lang === 'vi' ? 'Dịch sang phải 1 phím' : 'Shift right 1 key'}
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNudgeFrames(0, -1)}
                  className="rounded-md border border-[#27272a] bg-[#18181c] p-1.5 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                  title={lang === 'vi' ? 'Dịch lên 1 hàng' : 'Shift up 1 row'}
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNudgeFrames(0, 1)}
                  className="rounded-md border border-[#27272a] bg-[#18181c] p-1.5 text-zinc-300 hover:border-cyan-400/50 hover:text-white"
                  title={lang === 'vi' ? 'Dịch xuống 1 hàng' : 'Shift down 1 row'}
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-width: Built-in GIF Effects filtered by active layout */}
      <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4 lg:col-span-12">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              {lang === 'vi'
                ? `Thư viện GIF (${filteredStudioGifs.length})`
                : `GIF Library (${filteredStudioGifs.length})`}
            </h3>
            <div className="inline-flex overflow-hidden rounded-lg border border-[#27272a] bg-[#111113] text-[11px]">
              <button
                type="button"
                onClick={() => setOnlyLayoutGifs(true)}
                className={`px-2.5 py-1 font-medium transition ${
                  onlyLayoutGifs
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {layoutBadge}
              </button>
              <button
                type="button"
                onClick={() => setOnlyLayoutGifs(false)}
                className={`border-l border-[#27272a] px-2.5 py-1 font-medium transition ${
                  !onlyLayoutGifs
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {lang === 'vi' ? `Tất cả (${STUDIO_GIF_CATALOG.length})` : `All (${STUDIO_GIF_CATALOG.length})`}
              </button>
            </div>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={gifQuery}
              onChange={(e) => setGifQuery(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm hiệu ứng (Aurora, Sakura, Tetris...)' : 'Search effects...'}
              className="w-full rounded-lg border border-[#27272a] bg-[#111113] py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-500/50 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid max-h-80 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {filteredStudioGifs.map((item) => {
            const isSelected = !activeProcedural && mediaName === item.file;
            const gifLayout = detectGifLayout(item);
            const normalizedActive =
              activeLayoutId === '75_80_knob' || activeLayoutId === '75_80_tft'
                ? '75_82'
                : activeLayoutId;
            const isExactLayout = gifLayout === normalizedActive;
            return (
              <button
                key={item.id}
                type="button"
                disabled={decoding}
                onClick={() => onSelectStudioGif(item)}
                className={`group flex flex-col overflow-hidden rounded-lg border text-left transition ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/50'
                    : 'border-[#27272a] bg-[#111113] hover:border-cyan-500/50'
                }`}
              >
                <div className="relative aspect-[3/1] w-full overflow-hidden bg-black">
                  <img
                    src={item.posterUrl}
                    alt={item.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                  />
                  {isExactLayout && (
                    <span className="absolute right-1 top-1 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950">
                      {normalizedActive === '75_82' ? '75%' : `${normalizedActive}%`}
                    </span>
                  )}
                </div>
                <div className="truncate px-2 py-1.5 text-[11px] font-medium text-zinc-200" title={item.name}>
                  {item.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
