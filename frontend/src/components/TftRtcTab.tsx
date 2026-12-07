import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Film,
  HardDriveUpload,
  Monitor,
  RefreshCw,
  Scissors,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { FitMode, Language, TftPreset, TftProgressResponse } from '../types/studio';
import {
  buildTftPayloadFrames,
  DecodedFrame,
  decodeDataUrlToFrame,
  decodeImageOrGifFile,
  extractVideoFrames,
  getVideoMetadata,
} from '../utils/mediaDecoder';

interface TftRtcTabProps {
  lang: Language;
  lastTimeSync: string | null;
  autoSyncOnConnect: boolean;
  tftPresets: TftPreset[];
  tftProgress: TftProgressResponse;
  syncingTime: boolean;
  onSyncRtc: (customIso?: string, slotId?: number) => void;
  onToggleAutoSync: (val: boolean) => void;
  onUploadTft: (payload: {
    framesRgbaBase64: string[];
    delaysMs: number[];
    slotId: number;
    byteOrder: 'LE' | 'BE';
    invertRB: boolean;
  }) => void;
  onUpdateStagePreview: (dataUrl: string | null) => void;
}

function toLocalDatetimeInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}:${pad(d.getSeconds())}`;
}

export const TftRtcTab: React.FC<TftRtcTabProps> = ({
  lang,
  lastTimeSync,
  autoSyncOnConnect,
  tftPresets,
  tftProgress,
  syncingTime,
  onSyncRtc,
  onToggleAutoSync,
  onUploadTft,
  onUpdateStagePreview,
}) => {
  const t = TRANSLATIONS[lang];

  // Live PC clock
  const [now, setNow] = useState<Date>(() => new Date());
  const [manualIso, setManualIso] = useState<string>(() => toLocalDatetimeInputValue(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Media / Video Trimmer state
  const [rawFrames, setRawFrames] = useState<DecodedFrame[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(5);
  const [sampleFps, setSampleFps] = useState<number>(12);
  const [maxFrames, setMaxFrames] = useState<number>(60);
  const [decoding, setDecoding] = useState<boolean>(false);

  const [fitMode, setFitMode] = useState<FitMode>('cover');
  const [overlayText, setOverlayText] = useState<string>('');
  const [showClockOverlay, setShowClockOverlay] = useState<boolean>(false);
  const [slotId, setSlotId] = useState<number>(1);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [byteOrder, setByteOrder] = useState<'LE' | 'BE'>('LE');
  const [invertRB, setInvertRB] = useState<boolean>(false);
  const [selectedName, setSelectedName] = useState<string | null>(null);

  const compiled = useMemo(() => {
    if (rawFrames.length === 0) {
      return { framesRgbaBase64: [], delaysMs: [], previewDataUrls: [] };
    }
    const capped = rawFrames.slice(0, maxFrames);
    return buildTftPayloadFrames(capped, {
      fitMode,
      overlayText,
      showClock: showClockOverlay,
    });
  }, [rawFrames, maxFrames, fitMode, overlayText, showClockOverlay]);

  // Animate 160x96 preview player
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  useEffect(() => {
    if (compiled.previewDataUrls.length === 0) {
      onUpdateStagePreview(null);
      return;
    }
    setPreviewIdx(0);
  }, [compiled.previewDataUrls.length]);

  useEffect(() => {
    if (compiled.previewDataUrls.length === 0) return;
    const safeIdx = previewIdx % compiled.previewDataUrls.length;
    onUpdateStagePreview(compiled.previewDataUrls[safeIdx]);
    if (compiled.previewDataUrls.length <= 1) return;
    const delay = compiled.delaysMs[safeIdx] ?? 100;
    const timer = window.setTimeout(() => {
      setPreviewIdx((i) => (i + 1) % compiled.previewDataUrls.length);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [previewIdx, compiled.previewDataUrls, compiled.delaysMs]);

  const estimatedBytes = compiled.framesRgbaBase64.length * 30720 + 256;
  const estimatedBlocks = Math.ceil(estimatedBytes / 4096);
  const estimatedSizeLabel =
    estimatedBytes > 1024 * 1024
      ? `${(estimatedBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(estimatedBytes / 1024).toFixed(1)} KB`;

  const handleSelectFile = async (file: File) => {
    setDecoding(true);
    setSelectedName(file.name);
    try {
      const lower = file.name.toLowerCase();
      const isVideo =
        file.type.startsWith('video/') ||
        lower.endsWith('.mp4') ||
        lower.endsWith('.webm') ||
        lower.endsWith('.mov');

      if (isVideo) {
        setVideoFile(file);
        const meta = await getVideoMetadata(file);
        setVideoDuration(meta.duration);
        const initialEnd = Math.min(meta.duration, 5);
        setTrimStart(0);
        setTrimEnd(Number(initialEnd.toFixed(1)));
        const frames = await extractVideoFrames(file, {
          startSec: 0,
          endSec: initialEnd,
          fps: sampleFps,
          maxFrames,
          targetWidth: 160,
          targetHeight: 96,
        });
        setRawFrames(frames);
      } else {
        setVideoFile(null);
        const frames = await decodeImageOrGifFile(file, 180);
        setRawFrames(frames);
      }
    } finally {
      setDecoding(false);
    }
  };

  const handleReExtractVideo = async () => {
    if (!videoFile) return;
    setDecoding(true);
    try {
      const frames = await extractVideoFrames(videoFile, {
        startSec: trimStart,
        endSec: trimEnd,
        fps: sampleFps,
        maxFrames,
        targetWidth: 160,
        targetHeight: 96,
      });
      setRawFrames(frames);
    } finally {
      setDecoding(false);
    }
  };

  const handleSelectPreset = async (preset: TftPreset) => {
    setDecoding(true);
    setVideoFile(null);
    setSelectedName(preset.name);
    try {
      const frames = await decodeDataUrlToFrame(preset.dataUrl);
      setRawFrames(frames);
    } finally {
      setDecoding(false);
    }
  };

  const currentPreviewUrl =
    compiled.previewDataUrls.length > 0
      ? compiled.previewDataUrls[previewIdx % compiled.previewDataUrls.length]
      : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Column: RTC Clock & Sync (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <CalendarClock className="h-4 w-4 text-cyan-400" />
            {t.rtcSectionTitle}
          </h3>

          <div className="mb-4 rounded-xl border border-cyan-500/20 bg-[#111113] p-4 text-center">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500">{t.pcClockLabel}</p>
            <div className="mt-1 font-mono text-3xl font-bold tracking-tight text-cyan-300">
              {now.toLocaleTimeString('vi-VN', { hour12: false })}
            </div>
            <div className="mt-0.5 text-xs text-zinc-400">
              {now.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
                weekday: 'long',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
              })}
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between text-xs text-zinc-400">
            <span>{t.lastSyncLabel}:</span>
            <span className="font-mono text-zinc-200">{lastTimeSync || t.neverSynced}</span>
          </div>

          <button
            type="button"
            disabled={syncingTime}
            onClick={() => onSyncRtc(undefined, slotId)}
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${syncingTime ? 'animate-spin' : ''}`} />
            {t.syncNowBtn}
          </button>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={autoSyncOnConnect}
              onChange={(e) => onToggleAutoSync(e.target.checked)}
              className="h-4 w-4 rounded accent-cyan-500"
            />
            {t.autoSyncOnConnectLabel}
          </label>
        </div>

        {/* Manual Date/Time Tester */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h4 className="mb-2 text-xs font-semibold text-zinc-200">{t.manualRtcTitle}</h4>
          <div className="space-y-2">
            <input
              type="datetime-local"
              step={1}
              value={manualIso}
              onChange={(e) => setManualIso(e.target.value)}
              className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-2 text-xs font-mono text-zinc-100 focus:border-cyan-500/50 focus:outline-none"
            />
            <button
              type="button"
              disabled={syncingTime || !manualIso}
              onClick={() => onSyncRtc(manualIso, slotId)}
              className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-cyan-500/40"
            >
              {t.applyManualRtcBtn}
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: TFT 160x96 Media Studio (8 cols) */}
      <div className="space-y-4 lg:col-span-8">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Monitor className="h-4 w-4 text-emerald-400" />
              {t.tftStudioTitle}
            </h3>
            {selectedName && (
              <span className="rounded-md bg-emerald-500/10 px-2.5 py-0.5 text-xs font-mono text-emerald-300">
                {selectedName} · {compiled.framesRgbaBase64.length}f
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {/* Dropzone + Presets + Trimmer (7 cols) */}
            <div className="space-y-3 md:col-span-7">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#27272a] bg-[#111113] px-4 py-5 text-center transition hover:border-emerald-500/40">
                <Upload className="mb-1.5 h-5 w-5 text-emerald-400" />
                <span className="text-xs font-medium text-zinc-200">
                  {decoding ? t.decodingMedia : t.tftUploadLabel}
                </span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.bmp,.gif,.mp4,.webm,.mov"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleSelectFile(e.target.files[0]);
                  }}
                />
              </label>

              {/* Built-in Presets */}
              {tftPresets.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-medium text-zinc-400">{t.tftPresetsTitle}</p>
                  <div className="flex flex-wrap gap-2">
                    {tftPresets.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p)}
                        className="flex items-center gap-2 rounded-lg border border-[#27272a] bg-[#111113] p-1.5 pr-2.5 text-xs text-zinc-200 transition hover:border-cyan-500/40"
                      >
                        <img
                          src={p.dataUrl}
                          alt={p.name}
                          className="h-7 w-11 rounded object-cover"
                        />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Video Trimmer (visible when a video is loaded) */}
              {videoFile && (
                <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                    <Scissors className="h-3.5 w-3.5" />
                    {t.tftVideoTrimmer} ({videoDuration.toFixed(1)}s)
                  </h4>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] text-zinc-400">
                      {t.trimStart}
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, videoDuration - 0.2)}
                        step={0.1}
                        value={trimStart}
                        onChange={(e) => setTrimStart(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-[#27272a] bg-[#111113] px-2 py-1 text-xs text-zinc-100"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-400">
                      {t.trimEnd}
                      <input
                        type="number"
                        min={0.2}
                        max={videoDuration}
                        step={0.1}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-[#27272a] bg-[#111113] px-2 py-1 text-xs text-zinc-100"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-400">
                      {t.sampleFps} ({sampleFps})
                      <input
                        type="range"
                        min={5}
                        max={20}
                        value={sampleFps}
                        onChange={(e) => setSampleFps(Number(e.target.value))}
                        className="studio-range mt-2.5 w-full"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleReExtractVideo}
                    disabled={decoding}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    <Film className="h-3.5 w-3.5" />
                    {t.extractVideoBtn}
                  </button>
                </div>
              )}

              {/* Max Frames + Fit Mode + Overlay */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex justify-between text-xs text-zinc-400">
                    <span>{t.maxFramesLabel}</span>
                    <span className="font-mono text-zinc-200">{maxFrames}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={180}
                    value={maxFrames}
                    onChange={(e) => setMaxFrames(Number(e.target.value))}
                    className="studio-range w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">{t.fitModeLabel}</label>
                  <select
                    value={fitMode}
                    onChange={(e) => setFitMode(e.target.value as FitMode)}
                    className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-100"
                  >
                    <option value="cover">{t.fitCover}</option>
                    <option value="contain">{t.fitContain}</option>
                    <option value="stretch">{t.fitStretch}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  placeholder={t.overlayPlaceholder}
                  className="rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500"
                />
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={showClockOverlay}
                    onChange={(e) => setShowClockOverlay(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  {t.showClockOverlay}
                </label>
              </div>
            </div>

            {/* Live 160x96 Player + Target Slot + Upload Button (5 cols) */}
            <div className="flex flex-col justify-between space-y-3 md:col-span-5">
              <div className="rounded-xl border border-[#27272a] bg-[#111113] p-3">
                <p className="mb-2 text-xs font-medium text-zinc-400">{t.previewPlayerTitle}</p>
                <div className="mx-auto flex aspect-[160/96] w-full max-w-[260px] items-center justify-center overflow-hidden rounded-lg border border-cyan-500/30 bg-black">
                  {currentPreviewUrl ? (
                    <img
                      src={currentPreviewUrl}
                      alt="160x96 preview"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs font-mono text-zinc-600">160 × 96 px</span>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>{t.estimatedFlashSize}:</span>
                  <span className="text-emerald-300">
                    {compiled.framesRgbaBase64.length > 0
                      ? `${estimatedSizeLabel} (${estimatedBlocks}×4KB)`
                      : '0 KB'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-zinc-400">{t.targetSlotLabel}</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlotId(1)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                      slotId === 1
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-[#27272a] bg-[#111113] text-zinc-300'
                    }`}
                  >
                    {t.slotMain}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotId(0)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                      slotId === 0
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                        : 'border-[#27272a] bg-[#111113] text-zinc-300'
                    }`}
                  >
                    {t.slotBoot}
                  </button>
                </div>
              </div>

              {/* Advanced ByteOrder / Invert RB */}
              <div className="rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-medium text-zinc-300"
                >
                  <span>{t.advancedTftOptions}</span>
                  {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>
                {showAdvanced && (
                  <div className="mt-2.5 space-y-2 border-t border-[#27272a] pt-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">{t.byteOrderLabel}</span>
                      <div className="flex gap-1">
                        {(['LE', 'BE'] as const).map((ord) => (
                          <button
                            key={ord}
                            type="button"
                            onClick={() => setByteOrder(ord)}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                              byteOrder === ord
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                                : 'border-[#27272a] text-zinc-400'
                            }`}
                          >
                            {ord}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                      <input
                        type="checkbox"
                        checked={invertRB}
                        onChange={(e) => setInvertRB(e.target.checked)}
                        className="h-4 w-4 rounded accent-cyan-500"
                      />
                      {t.invertRbLabel}
                    </label>
                  </div>
                )}
              </div>

              {/* Upload Progress */}
              {tftProgress.uploading && (
                <div className="space-y-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                  <div className="flex justify-between text-xs font-mono text-emerald-200">
                    <span>{t.uploadingTft}</span>
                    <span>
                      {tftProgress.currentBlock}/{tftProgress.totalBlocks} ({Math.round(tftProgress.progress)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-150"
                      style={{ width: `${Math.min(100, Math.max(2, tftProgress.progress))}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={compiled.framesRgbaBase64.length === 0 || tftProgress.uploading || decoding}
                onClick={() =>
                  onUploadTft({
                    framesRgbaBase64: compiled.framesRgbaBase64,
                    delaysMs: compiled.delaysMs,
                    slotId,
                    byteOrder,
                    invertRB,
                  })
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                <HardDriveUpload className="h-4 w-4" />
                {tftProgress.uploading ? t.uploadingTft : t.uploadTftBtn}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
