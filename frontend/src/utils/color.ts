import { BOARD_HEIGHT_U, BOARD_WIDTH_U, KeyDef } from '../data/monka3098Layout';
import { RgbColor } from '../types/studio';

export function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function rgbToHex([r, g, b]: RgbColor): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b];
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b];
}

export function lerpColor(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const k = Math.max(0, Math.min(1, t));
  return [
    clampByte(a[0] + (b[0] - a[0]) * k),
    clampByte(a[1] + (b[1] - a[1]) * k),
    clampByte(a[2] + (b[2] - a[2]) * k),
  ];
}

export function hslToRgb(hDeg: number, sPct: number, lPct: number): RgbColor {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(1, sPct / 100));
  const l = Math.max(0, Math.min(1, lPct / 100));
  if (s === 0) {
    const v = clampByte(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
    clampByte(hue2rgb(p, q, h) * 255),
    clampByte(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

export function applyVisualAdjust(
  [r, g, b]: RgbColor,
  brightnessPct: number,
  saturationPct: number,
  blackCutoff: number
): RgbColor {
  if (r <= blackCutoff && g <= blackCutoff && b <= blackCutoff) {
    return [0, 0, 0];
  }
  const gray = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = saturationPct / 100;
  const bri = brightnessPct / 100;
  const sr = clampByte((gray + (r - gray) * sat) * bri);
  const sg = clampByte((gray + (g - gray) * sat) * bri);
  const sb = clampByte((gray + (b - gray) * sat) * bri);
  return [sr, sg, sb];
}

export function buildGradientMap(
  keys: KeyDef[],
  keyMap: Record<string, number>,
  start: RgbColor,
  mid: RgbColor,
  end: RgbColor,
  angleDeg: number,
  boardWidthU = BOARD_WIDTH_U,
  boardHeightU = BOARD_HEIGHT_U
): Record<string, RgbColor> {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);

  const projections = keys.map((k) => {
    const cx = (k.x + k.width / 2) / boardWidthU - 0.5;
    const cy = (k.y + k.height / 2) / boardHeightU - 0.5;
    return cx * dx + cy * dy;
  });

  const minP = Math.min(...projections);
  const maxP = Math.max(...projections);
  const span = Math.max(0.0001, maxP - minP);

  const result: Record<string, RgbColor> = {};
  keys.forEach((k, idx) => {
    const slot = keyMap[k.id] ?? k.defaultSlot;
    const t = (projections[idx] - minP) / span;
    const color = t < 0.5 ? lerpColor(start, mid, t * 2) : lerpColor(mid, end, (t - 0.5) * 2);
    result[String(slot)] = color;
  });
  return result;
}

export type ProceduralEffectId = 'rainbowWave' | 'cyberpunk' | 'matrix' | 'fire' | 'ocean';

export function generateProceduralAnimation(
  effect: ProceduralEffectId,
  keys: KeyDef[],
  keyMap: Record<string, number>,
  boardWidthU = BOARD_WIDTH_U,
  boardHeightU = BOARD_HEIGHT_U
): { frames: Array<Record<string, RgbColor>>; delaysMs: number[] } {
  const frameCount = 24;
  const frames: Array<Record<string, RgbColor>> = [];
  const delaysMs = Array(frameCount).fill(45);

  for (let f = 0; f < frameCount; f++) {
    const phase = f / frameCount;
    const frame: Record<string, RgbColor> = {};

    for (const k of keys) {
      const slot = keyMap[k.id] ?? k.defaultSlot;
      const nx = (k.x + k.width / 2) / boardWidthU;
      const ny = (k.y + k.height / 2) / boardHeightU;
      let rgb: RgbColor = [0, 0, 0];

      if (effect === 'rainbowWave') {
        const hue = (nx * 360 + ny * 60 - phase * 360) % 360;
        rgb = hslToRgb(hue, 100, 52);
      } else if (effect === 'cyberpunk') {
        const wave = Math.sin((nx * 2.2 + ny * 0.7 - phase) * Math.PI * 2) * 0.5 + 0.5;
        rgb = lerpColor([236, 36, 150], [18, 224, 245], wave);
      } else if (effect === 'matrix') {
        const colSeed = Math.sin(Math.floor(nx * 22) * 12.9898) * 43758.5453;
        const offset = colSeed - Math.floor(colSeed);
        const dropPos = (phase + offset) % 1;
        let dist = ny - dropPos;
        if (dist < 0) dist += 1;
        const head = dist > 0.84 ? (dist - 0.84) / 0.16 : 0;
        const tail = Math.max(0, 1 - dist * 1.8);
        rgb = [clampByte(head * 190), clampByte(Math.max(tail * 245, head * 255)), clampByte(head * 140)];
      } else if (effect === 'fire') {
        const flicker = Math.sin((nx * 11 + phase * 6) * Math.PI) * 0.15 + Math.cos((ny * 8 + phase * 4) * Math.PI) * 0.15;
        const heat = Math.max(0, Math.min(1, (1 - ny * 0.78) + flicker));
        if (heat > 0.72) {
          rgb = lerpColor([255, 140, 10], [255, 235, 140], (heat - 0.72) / 0.28);
        } else {
          rgb = lerpColor([45, 5, 0], [255, 115, 0], heat / 0.72);
        }
      } else if (effect === 'ocean') {
        const w1 = Math.sin((nx * 2 + phase) * Math.PI * 2) * 0.5 + 0.5;
        const w2 = Math.cos((ny * 1.5 - phase) * Math.PI * 2) * 0.5 + 0.5;
        const mix = w1 * 0.65 + w2 * 0.35;
        rgb = lerpColor([4, 48, 128], [24, 230, 215], mix);
      }

      frame[String(slot)] = rgb;
    }
    frames.push(frame);
  }

  return { frames, delaysMs };
}
