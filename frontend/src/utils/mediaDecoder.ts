import { BOARD_HEIGHT_U, BOARD_WIDTH_U, KeyDef } from '../data/monka3098Layout';
import { FitMode, RgbColor } from '../types/studio';
import { applyVisualAdjust } from './color';

export interface DecodedFrame {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

export const TFT_WIDTH = 160;
export const TFT_HEIGHT = 96;

interface ImageDecoderFrameResult {
  image: CanvasImageSource & { duration?: number | null; close?: () => void };
}

interface ImageDecoderInstance {
  tracks: { selectedTrack?: { frameCount: number } | null; ready: Promise<void> };
  decode(options?: { frameIndex: number }): Promise<ImageDecoderFrameResult>;
  close(): void;
}

interface ImageDecoderConstructor {
  new (init: { data: BufferSource | ReadableStream; type: string }): ImageDecoderInstance;
  isTypeSupported(type: string): Promise<boolean>;
}

function getImageDecoder(): ImageDecoderConstructor | undefined {
  return (window as unknown as { ImageDecoder?: ImageDecoderConstructor }).ImageDecoder;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = url;
  });
}

export function drawWithFit(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
  fitMode: FitMode,
  zoom = 1,
  panX = 0,
  panY = 0,
  sourceCrop?: [number, number, number, number]
): void {
  ctx.clearRect(0, 0, destW, destH);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, destW, destH);

  const sx = sourceCrop ? Math.max(0, Math.min(srcW - 1, sourceCrop[0] * srcW)) : 0;
  const sy = sourceCrop ? Math.max(0, Math.min(srcH - 1, sourceCrop[1] * srcH)) : 0;
  const sw = sourceCrop ? Math.max(1, Math.min(srcW - sx, sourceCrop[2] * srcW)) : srcW;
  const sh = sourceCrop ? Math.max(1, Math.min(srcH - sy, sourceCrop[3] * srcH)) : srcH;

  let drawW = destW;
  let drawH = destH;

  if (fitMode === 'cover') {
    const scale = Math.max(destW / sw, destH / sh);
    drawW = sw * scale;
    drawH = sh * scale;
  } else if (fitMode === 'contain') {
    const scale = Math.min(destW / sw, destH / sh);
    drawW = sw * scale;
    drawH = sh * scale;
  }

  drawW *= zoom;
  drawH *= zoom;

  const offsetX = (destW - drawW) / 2 + panX * destW;
  const offsetY = (destH - drawH) / 2 + panY * destH;

  ctx.drawImage(source, sx, sy, sw, sh, offsetX, offsetY, drawW, drawH);
}

export async function decodeImageOrGifFile(file: File, maxFrames = 180): Promise<DecodedFrame[]> {
  const mime = file.type || (file.name.toLowerCase().endsWith('.gif') ? 'image/gif' : 'image/png');
  const ImageDecoderCtor = getImageDecoder();

  if (ImageDecoderCtor) {
    try {
      const supported = await ImageDecoderCtor.isTypeSupported(mime);
      if (supported) {
        const buffer = await file.arrayBuffer();
        const decoder = new ImageDecoderCtor({ data: buffer, type: mime });
        await decoder.tracks.ready;
        const rawCount = decoder.tracks.selectedTrack?.frameCount ?? 1;
        const count = Math.max(1, Math.min(rawCount, maxFrames));
        const frames: DecodedFrame[] = [];

        for (let i = 0; i < count; i++) {
          const res = await decoder.decode({ frameIndex: i });
          const frameImg = res.image;
          const w = (frameImg as unknown as { displayWidth?: number; codedWidth?: number }).displayWidth ||
            (frameImg as unknown as { codedWidth?: number }).codedWidth ||
            TFT_WIDTH;
          const h = (frameImg as unknown as { displayHeight?: number; codedHeight?: number }).displayHeight ||
            (frameImg as unknown as { codedHeight?: number }).codedHeight ||
            TFT_HEIGHT;

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(frameImg, 0, 0, w, h);
          }
          const durationUs = typeof frameImg.duration === 'number' && frameImg.duration > 0 ? frameImg.duration : 100_000;
          frameImg.close?.();
          frames.push({
            canvas,
            delayMs: Math.max(20, Math.min(500, Math.round(durationUs / 1000))),
          });
        }
        decoder.close();
        if (frames.length > 0) return frames;
      }
    } catch {
      // Fallback below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || TFT_WIDTH;
    canvas.height = img.naturalHeight || TFT_HEIGHT;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(img, 0, 0);
    return [{ canvas, delayMs: 100 }];
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function decodeDataUrlToFrame(dataUrl: string): Promise<DecodedFrame[]> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const ext = blob.type.includes('gif') ? 'preset.gif' : 'preset.png';
  const file = new File([blob], ext, { type: blob.type || 'image/png' });
  return decodeImageOrGifFile(file, 180);
}

export async function getVideoMetadata(file: File): Promise<{ duration: number; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Unsupported video format'));
      video.src = url;
    });
    return {
      duration: isFinite(video.duration) && video.duration > 0 ? video.duration : 5,
      width: video.videoWidth || TFT_WIDTH,
      height: video.videoHeight || TFT_HEIGHT,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoFrames(
  file: File,
  options: {
    startSec: number;
    endSec: number;
    fps: number;
    maxFrames: number;
    targetWidth?: number;
    targetHeight?: number;
  }
): Promise<DecodedFrame[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Failed to decode video'));
      video.src = url;
    });

    const duration = isFinite(video.duration) && video.duration > 0 ? video.duration : 5;
    const start = Math.max(0, Math.min(options.startSec, duration));
    const end = Math.max(start + 0.1, Math.min(options.endSec, duration));
    const fps = Math.max(2, Math.min(30, options.fps));
    const step = 1 / fps;
    const totalWanted = Math.min(options.maxFrames, Math.max(1, Math.floor((end - start) * fps)));
    const delayMs = Math.max(30, Math.min(500, Math.round(1000 / fps)));

    const outW = options.targetWidth ?? (video.videoWidth || TFT_WIDTH);
    const outH = options.targetHeight ?? (video.videoHeight || TFT_HEIGHT);
    const frames: DecodedFrame[] = [];

    for (let i = 0; i < totalWanted; i++) {
      const targetTime = Math.min(end, start + i * step);
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked, { once: true });
        video.currentTime = targetTime;
      });

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, outW, outH);
      frames.push({ canvas, delayMs });
    }

    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function buildTftPayloadFrames(
  sourceFrames: DecodedFrame[],
  options: {
    fitMode: FitMode;
    overlayText?: string;
    showClock?: boolean;
  }
): {
  framesRgbaBase64: string[];
  delaysMs: number[];
  previewDataUrls: string[];
} {
  const workCanvas = document.createElement('canvas');
  workCanvas.width = TFT_WIDTH;
  workCanvas.height = TFT_HEIGHT;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });

  const framesRgbaBase64: string[] = [];
  const delaysMs: number[] = [];
  const previewDataUrls: string[] = [];

  const now = new Date();
  const clockStr = now.toLocaleTimeString('vi-VN', { hour12: false, hour: '2-digit', minute: '2-digit' });

  for (const frame of sourceFrames) {
    if (!ctx) continue;
    drawWithFit(
      ctx,
      frame.canvas,
      frame.canvas.width,
      frame.canvas.height,
      TFT_WIDTH,
      TFT_HEIGHT,
      options.fitMode
    );

    const textLines: string[] = [];
    if (options.showClock) textLines.push(clockStr);
    if (options.overlayText && options.overlayText.trim()) textLines.push(options.overlayText.trim());

    if (textLines.length > 0) {
      ctx.save();
      ctx.font = 'bold 13px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const label = textLines.join(' · ');
      const metrics = ctx.measureText(label);
      const boxW = Math.min(TFT_WIDTH - 8, metrics.width + 14);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.fillRect((TFT_WIDTH - boxW) / 2, TFT_HEIGHT - 22, boxW, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, TFT_WIDTH / 2, TFT_HEIGHT - 6, TFT_WIDTH - 12);
      ctx.restore();
    }

    const imageData = ctx.getImageData(0, 0, TFT_WIDTH, TFT_HEIGHT);
    const rgbaBytes = new Uint8Array(imageData.data.buffer);
    framesRgbaBase64.push(uint8ToBase64(rgbaBytes));
    delaysMs.push(frame.delayMs);
    previewDataUrls.push(workCanvas.toDataURL('image/png'));
  }

  return { framesRgbaBase64, delaysMs, previewDataUrls };
}

export function sampleFramesForKeyboard(
  sourceFrames: DecodedFrame[],
  keys: KeyDef[],
  keyMap: Record<string, number>,
  options: {
    fitMode: FitMode;
    zoom: number;
    panX: number;
    panY: number;
    brightness: number;
    saturation: number;
    blackCutoff: number;
    sourceCrop?: [number, number, number, number];
    boardWidthU?: number;
    boardHeightU?: number;
  }
): { frames: Array<Record<string, RgbColor>>; delaysMs: number[] } {
  const boardW = options.boardWidthU ?? BOARD_WIDTH_U;
  const boardH = options.boardHeightU ?? BOARD_HEIGHT_U;
  // 10px per 1u matching the active board dimensions for accurate per-key area sampling
  const sampleW = Math.max(16, Math.round(boardW * 10));
  const sampleH = Math.max(12, Math.round(boardH * 10));
  const workCanvas = document.createElement('canvas');
  workCanvas.width = sampleW;
  workCanvas.height = sampleH;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });

  // Precompute pixel bounding box for every key on the active layout
  const keyBoxes = keys.map((k) => {
    const slot = keyMap[k.id] ?? k.defaultSlot;
    const x0 = Math.max(0, Math.floor((k.x / boardW) * sampleW));
    const x1 = Math.min(sampleW - 1, Math.max(x0, Math.ceil(((k.x + k.width) / boardW) * sampleW) - 1));
    const y0 = Math.max(0, Math.floor((k.y / boardH) * sampleH));
    const y1 = Math.min(sampleH - 1, Math.max(y0, Math.ceil(((k.y + k.height) / boardH) * sampleH) - 1));
    return { slot: String(slot), x0, x1, y0, y1 };
  });

  const frames: Array<Record<string, RgbColor>> = [];
  const delaysMs: number[] = [];

  for (const frame of sourceFrames) {
    if (!ctx) continue;
    drawWithFit(
      ctx,
      frame.canvas,
      frame.canvas.width,
      frame.canvas.height,
      sampleW,
      sampleH,
      options.fitMode,
      options.zoom,
      options.panX,
      options.panY,
      options.sourceCrop
    );

    const img = ctx.getImageData(0, 0, sampleW, sampleH).data;
    const frameMap: Record<string, RgbColor> = {};

    for (const box of keyBoxes) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let total = 0;
      let litR = 0;
      let litG = 0;
      let litB = 0;
      let litCount = 0;

      for (let py = box.y0; py <= box.y1; py++) {
        const rowOffset = py * sampleW;
        for (let px = box.x0; px <= box.x1; px++) {
          const idx = (rowOffset + px) * 4;
          const r = img[idx];
          const g = img[idx + 1];
          const b = img[idx + 2];
          sumR += r;
          sumG += g;
          sumB += b;
          total++;
          if (r > 18 || g > 18 || b > 18) {
            litR += r;
            litG += g;
            litB += b;
            litCount++;
          }
        }
      }

      // Ignore dark keycap-gap borders from 60%/75% source GIFs when >=22% of key area is lit
      const raw: RgbColor =
        litCount > 0 && litCount / total >= 0.22
          ? [Math.round(litR / litCount), Math.round(litG / litCount), Math.round(litB / litCount)]
          : total > 0
          ? [Math.round(sumR / total), Math.round(sumG / total), Math.round(sumB / total)]
          : [0, 0, 0];

      frameMap[box.slot] = applyVisualAdjust(raw, options.brightness, options.saturation, options.blackCutoff);
    }

    frames.push(frameMap);
    delaysMs.push(frame.delayMs);
  }

  return { frames, delaysMs };
}

/**
 * Automatically detect the active content bounding box [x, y, w, h] (normalized 0..1)
 * across decoded frames of any uploaded GIF / image / video so it auto-fits the 98% layout.
 */
export function detectFramesContentCrop(
  sourceFrames: DecodedFrame[]
): [number, number, number, number] | undefined {
  if (sourceFrames.length === 0) return undefined;
  const srcW = sourceFrames[0].canvas.width;
  const srcH = sourceFrames[0].canvas.height;
  if (srcW < 4 || srcH < 4) return undefined;

  const probeW = Math.min(srcW, 240);
  const probeH = Math.min(srcH, 120);
  const workCanvas = document.createElement('canvas');
  workCanvas.width = probeW;
  workCanvas.height = probeH;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return undefined;

  const step = Math.max(1, Math.floor(sourceFrames.length / 20));
  let minX = probeW;
  let minY = probeH;
  let maxX = -1;
  let maxY = -1;

  for (let i = 0; i < sourceFrames.length; i += step) {
    const f = sourceFrames[i];
    ctx.clearRect(0, 0, probeW, probeH);
    ctx.drawImage(f.canvas, 0, 0, probeW, probeH);
    const data = ctx.getImageData(0, 0, probeW, probeH).data;
    for (let y = 0; y < probeH; y++) {
      const row = y * probeW;
      for (let x = 0; x < probeW; x++) {
        const idx = (row + x) * 4;
        if (data[idx] > 14 || data[idx + 1] > 14 || data[idx + 2] > 14) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return undefined;

  let left = minX / probeW;
  let top = minY / probeH;
  const right = (maxX + 1) / probeW;
  const bottom = (maxY + 1) / probeH;

  // Preserve intentional top sky on bottom-rising animations (e.g., Ocean / Fire)
  if (top > 0.15 && bottom > 0.96) {
    top = 0;
  }

  const w = right - left;
  const h = bottom - top;

  // Safety guard: ignore degenerate/tiny detections or full-frame images with no real margins
  if (w < 0.25 || h < 0.25) return undefined;
  if (left < 0.004 && top < 0.004 && w > 0.992 && h > 0.992) return undefined;

  // Keep slight symmetric breathing room if a centered sprite has large horizontal margins
  if (left > 0.14 && 1 - right > 0.14) {
    const pad = Math.min(left, 1 - right) * 0.45;
    left = Math.max(0, left - pad);
    const newRight = Math.min(1, right + pad);
    return [
      Number(left.toFixed(4)),
      Number(top.toFixed(4)),
      Number((newRight - left).toFixed(4)),
      Number(h.toFixed(4)),
    ];
  }

  return [
    Number(left.toFixed(4)),
    Number(top.toFixed(4)),
    Number(w.toFixed(4)),
    Number(h.toFixed(4)),
  ];
}

/**
 * Shift a frame's per-key colors by (dxU, dyU) in keyboard units (e.g. ±1u left/right/up/down).
 */
export function nudgeFrameColors(
  frame: Record<string, RgbColor>,
  keys: KeyDef[],
  keyMap: Record<string, number>,
  dxU: number,
  dyU: number
): Record<string, RgbColor> {
  const centers = keys.map((k) => ({
    slot: String(keyMap[k.id] ?? k.defaultSlot),
    cx: k.x + k.width / 2,
    cy: k.y + k.height / 2,
  }));

  const next: Record<string, RgbColor> = {};
  for (const target of centers) {
    const srcX = target.cx - dxU;
    const srcY = target.cy - dyU;
    let bestSlot: string | null = null;
    let bestDist = Infinity;
    for (const cand of centers) {
      const dist = Math.hypot(cand.cx - srcX, cand.cy - srcY);
      if (dist < bestDist) {
        bestDist = dist;
        bestSlot = cand.slot;
      }
    }
    if (bestSlot && bestDist <= 0.85) {
      const col = frame[bestSlot];
      next[target.slot] = col ? [col[0], col[1], col[2]] : [0, 0, 0];
    } else {
      next[target.slot] = [0, 0, 0];
    }
  }
  return next;
}
