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

export type ProceduralEffectId =
  // Universal
  | 'rainbowWave'
  | 'cyberpunk'
  | 'matrix'
  | 'fire'
  | 'ocean'
  | 'starlight'
  | 'breatheAurora'
  | 'knightRider'
  | 'candyPop'
  | 'thunderStorm'
  // 60% Layout (Aula WIN 60 HE / Pro / Max / SE)
  | 'rubyHeartbeat'
  | 'ecgToHeart'
  | 'sakuraRuby'
  | 'crystalFrostHeart'
  | 'heartSpiral'
  | 'rapidTrigger60'
  | 'cyberPulse60'
  | 'galaxyOrbit60'
  | 'lavaLamp60'
  // 75% / 82-Key Layout (Attack Shark X82 Pro HE, Aula F75 / S75)
  | 'esportsWasd75'
  | 'aurora75'
  | 'synthwave75'
  | 'plasmaCore75'
  // 98% Layout (Monka 3098 Pro v2)
  | 'numpadPulse98'
  | 'tftSpotlight98'
  | 'dualZone98'
  | 'radarSweep98'
  // 65% Layout
  | 'arrowCluster65'
  | 'neonHorizon65'
  | 'sunsetDrift65'
  | 'vaporGrid65'
  | 'atkApex65'
  | 'rapidTrigger65'
  | 'iceBlade65'
  | 'carbonEmber65'
  | 'prismSplit65';

// Exact 20 ruby-red translucent keycaps forming the pixel heart on the user's Aula WIN 60 HE
export const WIN60_RUBY_HEART_KEY_IDS = new Set([
  '8', '9', 'minus', 'equal',
  'u', 'i', 'o', 'p', 'lbracket', 'rbracket',
  'j', 'k', 'l', 'semicolon', 'quote',
  'm', 'comma', 'period', 'slash',
  'ralt',
]);

// Heart center in normalized 15U x 5U coordinates (around 'k'/'l' and 'i'/'o')
const HEART_CX = 10.2 / 15.0;
const HEART_CY = 1.9 / 5.0;

export function generateProceduralAnimation(
  effect: ProceduralEffectId,
  keys: KeyDef[],
  keyMap: Record<string, number>,
  boardWidthU = BOARD_WIDTH_U,
  boardHeightU = BOARD_HEIGHT_U
): { frames: Array<Record<string, RgbColor>>; delaysMs: number[] } {
  const isWin60HeartEffect =
    effect === 'rubyHeartbeat' ||
    effect === 'ecgToHeart' ||
    effect === 'sakuraRuby' ||
    effect === 'crystalFrostHeart' ||
    effect === 'heartSpiral';
  const frameCount = isWin60HeartEffect ? 36 : 24;
  const frames: Array<Record<string, RgbColor>> = [];
  const delaysMs = Array(frameCount).fill(isWin60HeartEffect ? 42 : 45);

  for (let f = 0; f < frameCount; f++) {
    const phase = f / frameCount;
    const frame: Record<string, RgbColor> = {};

    // Lub-dub heartbeat envelope (peaks around phase 0.14 and 0.30)
    const lub = Math.exp(-Math.pow((phase - 0.14) / 0.055, 2));
    const dub = Math.exp(-Math.pow((phase - 0.30) / 0.065, 2)) * 1.15;
    const beat = Math.min(1, lub * 0.85 + dub);

    for (const k of keys) {
      const slot = keyMap[k.id] ?? k.defaultSlot;
      const nx = (k.x + k.width / 2) / boardWidthU;
      const ny = (k.y + k.height / 2) / boardHeightU;
      const isHeart = WIN60_RUBY_HEART_KEY_IDS.has(k.id);
      const dxH = (nx - HEART_CX) * 1.6;
      const dyH = ny - HEART_CY;
      const distH = Math.sqrt(dxH * dxH + dyH * dyH);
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
      } else if (effect === 'rubyHeartbeat') {
        if (isHeart) {
          // Deep ruby resting -> scarlet -> white-hot crimson core on double beat
          const coreBoost = Math.max(0, 1 - distH * 2.2) * beat;
          const base = lerpColor([95, 0, 12], [255, 12, 32], beat);
          rgb = lerpColor(base, [255, 195, 205], coreBoost * 0.75);
        } else {
          // Crystal ice-cyan shockwave radiating from heart on each beat
          const ringR = ((phase - 0.24 + 1) % 1) * 1.45;
          const ring = Math.exp(-Math.pow((distH - ringR) / 0.14, 2)) * (1 - ringR * 0.55);
          const ambient = lerpColor([14, 28, 48], [45, 95, 140], 0.35 + 0.25 * Math.sin((nx * 2 - phase) * Math.PI * 2));
          if (k.id === 'esc') {
            rgb = lerpColor([255, 130, 175], [255, 235, 245], 0.4 + 0.6 * beat);
          } else if (k.id === '0') {
            // Diamond sparkle in the center notch of the heart
            rgb = lerpColor([140, 220, 255], [255, 255, 255], beat);
          } else {
            rgb = lerpColor(ambient, [175, 245, 255], Math.min(1, ring * 1.15));
          }
        }
      } else if (effect === 'ecgToHeart') {
        // ECG pulse sweeps across left clear half (phase 0..0.55), then triggers ruby heart flash (phase 0.52..0.95)
        const headX = phase * 1.35;
        const hitHeart = Math.exp(-Math.pow((phase - 0.58) / 0.08, 2)) + 0.75 * Math.exp(-Math.pow((phase - 0.72) / 0.10, 2));
        const heartGlow = Math.min(1, hitHeart);
        if (isHeart) {
          const base = lerpColor([75, 0, 10], [255, 15, 35], heartGlow);
          rgb = lerpColor(base, [255, 210, 215], Math.pow(heartGlow, 2) * 0.7);
        } else {
          // ECG waveform path y(x) across left clear region
          let targetY = 0.50;
          if (nx > 0.16 && nx < 0.25) targetY = 0.35;
          else if (nx >= 0.25 && nx < 0.33) targetY = 0.10; // sharp R-peak up!
          else if (nx >= 0.33 && nx < 0.41) targetY = 0.82; // S-dip down!
          else if (nx >= 0.41 && nx < 0.52) targetY = 0.45;
          const distTrail = headX - nx;
          const onWave = distTrail >= 0 && distTrail < 0.32 ? Math.exp(-distTrail * 8.5) : 0;
          const yMatch = Math.exp(-Math.pow((ny - targetY) / 0.24, 2));
          const trace = onWave * yMatch;
          const bg: RgbColor = k.id === 'esc' ? [90, 35, 60] : [8, 18, 32];
          const beam = lerpColor([0, 215, 255], [240, 252, 255], Math.min(1, onWave * 1.4));
          rgb = lerpColor(bg, beam, Math.min(1, trace * 1.4));
        }
      } else if (effect === 'sakuraRuby') {
        const breathe = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
        if (isHeart) {
          const shimmer = 0.5 + 0.5 * Math.sin((nx * 6 + ny * 4 - phase * 2) * Math.PI * 2);
          const ruby = lerpColor([135, 0, 22], [255, 28, 60], 0.45 + 0.55 * breathe);
          rgb = lerpColor(ruby, [255, 170, 195], shimmer * 0.35);
        } else if (k.id === 'esc') {
          rgb = lerpColor([255, 105, 165], [255, 235, 245], breathe);
        } else {
          // Soft drifting sakura petals over crystal ice-white base
          const drift = Math.sin((nx * 3.0 + ny * 2.2 - phase * 2.0) * Math.PI * 2) * 0.5 + 0.5;
          const sparkle = Math.pow(Math.max(0, Math.sin((nx * 13.7 + ny * 9.3 + phase * 6.0) * Math.PI)), 8);
          const base = lerpColor([38, 22, 46], [255, 155, 200], drift * 0.72);
          rgb = lerpColor(base, [255, 248, 255], sparkle * 0.9);
        }
      } else if (effect === 'crystalFrostHeart') {
        if (isHeart) {
          // Molten ruby embers inside the heart
          const ember = Math.sin((nx * 9 - phase * 4) * Math.PI) * 0.5 + 0.5;
          const core = Math.max(0, 1 - distH * 2.0);
          rgb = lerpColor([155, 0, 15], [255, 45, 30], 0.4 + 0.6 * ember);
          rgb = lerpColor(rgb, [255, 185, 120], core * ember * 0.45);
        } else {
          // Glacial ice-blue & frost-white aurora across clear crystal keys
          const aurora = Math.sin((nx * 2.4 - ny * 1.1 + phase * 2) * Math.PI * 2) * 0.5 + 0.5;
          const glint = Math.pow(Math.max(0, Math.cos((nx * 11 - ny * 7 - phase * 4) * Math.PI)), 10);
          if (k.id === '0') {
            rgb = lerpColor([180, 245, 255], [255, 255, 255], 0.5 + 0.5 * aurora);
          } else {
            const ice = lerpColor([12, 72, 165], [140, 235, 255], aurora);
            rgb = lerpColor(ice, [255, 255, 255], glint * 0.85);
          }
        }
      } else if (effect === 'heartSpiral') {
        const angle = Math.atan2(dyH, dxH); // -PI..PI
        const normAngle = (angle + Math.PI) / (Math.PI * 2); // 0..1
        const spiral = (normAngle - phase + distH * 0.55 + 2) % 1;
        const beam = Math.pow(Math.max(0, 1 - Math.min(spiral, 1 - spiral) * 4.5), 2);
        if (isHeart) {
          const base = lerpColor([110, 0, 18], [255, 18, 42], 0.35 + 0.65 * beam);
          rgb = lerpColor(base, [255, 210, 220], Math.pow(beam, 2) * 0.65);
        } else {
          const base = lerpColor([10, 16, 30], [70, 195, 255], beam * 0.75);
          rgb = lerpColor(base, [255, 255, 255], Math.pow(beam, 2) * 0.9);
        }
      } else if (effect === 'starlight') {
        const seed = Math.sin(k.defaultSlot * 78.233 + Math.floor(nx * 31) * 12.9898) * 43758.5453;
        const offset = seed - Math.floor(seed);
        const twinkle = Math.pow(Math.max(0, Math.sin((phase + offset) * Math.PI * 2)), 10);
        const starTint: RgbColor = offset < 0.33 ? [140, 225, 255] : offset < 0.66 ? [255, 220, 140] : [255, 255, 255];
        rgb = lerpColor([6, 10, 28], starTint, twinkle);
      } else if (effect === 'breatheAurora') {
        const breath = 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(phase * Math.PI * 2));
        const hue = (phase * 360 + nx * 90) % 360;
        const [r, g, b] = hslToRgb(hue, 90, 52);
        rgb = [clampByte(r * breath), clampByte(g * breath), clampByte(b * breath)];
      } else if (effect === 'knightRider') {
        const sweep = Math.abs((phase * 2) % 2 - 1); // 0 -> 1 -> 0
        const dist = Math.abs(nx - sweep);
        const beam = Math.exp(-Math.pow(dist / 0.11, 2));
        const core = Math.exp(-Math.pow(dist / 0.04, 2));
        rgb = lerpColor(lerpColor([14, 4, 12], [255, 20, 55], beam), [255, 230, 235], core * 0.8);
      } else if (effect === 'candyPop') {
        const wave = Math.sin((nx * 2.0 + ny * 0.9 - phase * 2) * Math.PI * 2) * 0.5 + 0.5;
        const wave2 = Math.cos((nx * 1.3 - ny * 1.4 + phase * 2) * Math.PI * 2) * 0.5 + 0.5;
        const c1 = lerpColor([255, 130, 210], [115, 245, 215], wave);
        rgb = lerpColor(c1, [175, 155, 255], wave2 * 0.55);
      } else if (effect === 'thunderStorm') {
        const cloud = 0.5 + 0.5 * Math.sin((nx * 3 - phase * 2) * Math.PI * 2);
        const base = lerpColor([8, 16, 42], [28, 52, 105], cloud);
        const bolt1 = Math.exp(-Math.pow((phase - 0.22) / 0.03, 2)) * Math.exp(-Math.pow((nx - 0.30) / 0.14, 2));
        const bolt2 = Math.exp(-Math.pow((phase - 0.71) / 0.035, 2)) * Math.exp(-Math.pow((nx - 0.72) / 0.16, 2));
        const flash = Math.min(1, (bolt1 + bolt2) * 1.3);
        rgb = lerpColor(base, [225, 245, 255], flash);
      } else if (effect === 'rapidTrigger60') {
        const isWasd = k.id === 'w' || k.id === 'a' || k.id === 's' || k.id === 'd';
        const isSpace = k.id === 'space';
        const dxW = nx - 0.22;
        const dyW = ny - 0.52;
        const distW = Math.sqrt(dxW * dxW + dyW * dyW);
        const ring = Math.exp(-Math.pow((distW - phase * 1.2) / 0.12, 2)) * (1 - phase * 0.5);
        if (isWasd) {
          rgb = lerpColor([0, 210, 255], [255, 255, 255], 0.4 + 0.6 * Math.sin(phase * Math.PI * 2));
        } else if (isSpace) {
          rgb = lerpColor([16, 185, 129], [0, 245, 255], 0.5 + 0.5 * Math.sin(phase * Math.PI * 4));
        } else {
          rgb = lerpColor([10, 14, 26], [0, 225, 255], Math.min(1, ring * 1.2));
        }
      } else if (effect === 'cyberPulse60') {
        const diag = (nx + ny * 0.85 - phase * 2 + 4) % 1;
        const band = Math.pow(Math.max(0, 1 - Math.min(diag, 1 - diag) * 5.2), 2);
        const accent = Math.sin((nx * 4 + phase * 2) * Math.PI) * 0.5 + 0.5;
        const c = lerpColor([255, 0, 128], [0, 230, 255], accent);
        rgb = lerpColor([14, 8, 28], c, 0.2 + 0.8 * band);
      } else if (effect === 'galaxyOrbit60') {
        const dx = (nx - 0.5) * 1.8;
        const dy = ny - 0.5;
        const r = Math.sqrt(dx * dx + dy * dy);
        const ang = Math.atan2(dy, dx);
        const swirl = 0.5 + 0.5 * Math.sin(ang * 2 + r * 7 - phase * Math.PI * 2);
        const star = Math.pow(Math.max(0, Math.sin(k.defaultSlot * 17.3 + phase * Math.PI * 4)), 12);
        const nebula = lerpColor([18, 8, 52], lerpColor([130, 50, 255], [40, 210, 255], r), swirl);
        rgb = lerpColor(nebula, [255, 255, 255], star * 0.9);
      } else if (effect === 'lavaLamp60') {
        const b1 = Math.sin((nx * 3.1 + phase * 2) * Math.PI) * Math.cos((ny * 2.5 - phase * 2) * Math.PI);
        const b2 = Math.cos((nx * 2.2 - ny * 2.8 + phase * 2) * Math.PI);
        const blob = Math.max(0, Math.min(1, (b1 + b2) * 0.5 + 0.5));
        rgb = blob > 0.6
          ? lerpColor([255, 50, 10], [255, 210, 40], (blob - 0.6) / 0.4)
          : lerpColor([45, 4, 16], [235, 35, 20], blob / 0.6);
      } else if (effect === 'esportsWasd75') {
        const isWasd = k.id === 'w' || k.id === 'a' || k.id === 's' || k.id === 'd';
        const isArrow = k.group === 'arrow';
        const isFunc = k.group === 'func';
        const pulse = 0.55 + 0.45 * Math.sin(phase * Math.PI * 2);
        if (isWasd) {
          rgb = lerpColor([255, 20, 60], [255, 160, 175], pulse * 0.6);
        } else if (isArrow) {
          rgb = lerpColor([0, 195, 255], [190, 248, 255], pulse * 0.6);
        } else if (isFunc) {
          const bar = Math.exp(-Math.pow((nx - phase) / 0.16, 2));
          rgb = lerpColor([20, 26, 40], [16, 240, 165], bar);
        } else {
          const wave = 0.5 + 0.5 * Math.sin((nx * 2 - phase * 2) * Math.PI);
          rgb = lerpColor([10, 14, 24], [26, 42, 72], wave);
        }
      } else if (effect === 'aurora75') {
        const ribbon = Math.sin((nx * 2.6 + Math.sin(ny * 3.2) * 0.5 - phase * 2) * Math.PI) * 0.5 + 0.5;
        const topMix = lerpColor([10, 245, 160], [140, 75, 255], ny);
        rgb = lerpColor([8, 24, 42], topMix, 0.25 + 0.75 * ribbon);
      } else if (effect === 'synthwave75') {
        const scan = 0.5 + 0.5 * Math.sin((nx * 3 - phase * 2) * Math.PI * 2);
        if (ny < 0.45) {
          rgb = lerpColor([255, 40, 140], [255, 190, 40], (0.45 - ny) / 0.45);
        } else {
          rgb = lerpColor([32, 12, 78], [0, 235, 255], scan * (ny - 0.35));
        }
      } else if (effect === 'plasmaCore75') {
        const v1 = Math.sin(nx * 8 + phase * Math.PI * 2);
        const v2 = Math.sin((ny * 6 - phase * Math.PI * 2));
        const v3 = Math.sin(Math.sqrt(Math.pow((nx - 0.5) * 8, 2) + Math.pow((ny - 0.5) * 6, 2)) - phase * Math.PI * 2);
        const hue = (((v1 + v2 + v3 + 3) / 6) * 280 + 180) % 360;
        rgb = hslToRgb(hue, 95, 52);
      } else if (effect === 'numpadPulse98') {
        const isNumpad = k.group === 'numpad';
        const distFromNum = Math.abs(nx - 0.88);
        const shock = Math.exp(-Math.pow((distFromNum - phase * 1.1) / 0.11, 2)) * (1 - phase * 0.4);
        if (isNumpad) {
          const glow = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
          rgb = lerpColor([180, 35, 255], [0, 240, 255], glow);
        } else {
          rgb = lerpColor([12, 16, 30], [0, 235, 210], Math.min(1, shock * 1.25));
        }
      } else if (effect === 'tftSpotlight98') {
        const dxT = (nx - 0.77) * 1.7;
        const dyT = ny - 0.08;
        const distT = Math.sqrt(dxT * dxT + dyT * dyT);
        const wave = 0.5 + 0.5 * Math.sin((distT * 5 - phase * 2) * Math.PI * 2);
        if (k.group === 'func') {
          rgb = lerpColor([255, 190, 40], [0, 240, 255], wave);
        } else {
          rgb = lerpColor([12, 22, 46], [30, 215, 255], Math.max(0, 1 - distT * 0.85) * (0.35 + 0.65 * wave));
        }
      } else if (effect === 'dualZone98') {
        const wave = 0.5 + 0.5 * Math.sin((ny * 2.2 - phase * 2) * Math.PI * 2);
        if (k.group === 'numpad' || k.group === 'arrow') {
          rgb = lerpColor([255, 70, 150], [255, 185, 35], wave);
        } else {
          rgb = lerpColor([10, 200, 145], [20, 165, 255], wave);
        }
      } else if (effect === 'radarSweep98') {
        const dx = (nx - 0.5) * 2.0;
        const dy = ny - 0.5;
        const ang = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
        const diff = (phase - ang + 1) % 1;
        const trail = diff < 0.35 ? Math.pow(1 - diff / 0.35, 2.2) : 0;
        rgb = lerpColor([4, 24, 16], [40, 255, 155], trail);
      } else if (effect === 'arrowCluster65') {
        const isArrow = k.group === 'arrow';
        const isRightNav = nx > 0.90;
        const wave = Math.exp(-Math.pow(((1 - nx) - phase * 1.15) / 0.13, 2));
        if (isArrow || isRightNav) {
          rgb = lerpColor([255, 90, 0], [255, 230, 70], 0.5 + 0.5 * Math.sin(phase * Math.PI * 2));
        } else {
          rgb = lerpColor([16, 12, 32], [255, 145, 30], wave);
        }
      } else if (effect === 'neonHorizon65') {
        const sweep = Math.sin((nx * 2.2 - phase * 2) * Math.PI * 2) * 0.5 + 0.5;
        const top = lerpColor([155, 55, 255], [0, 235, 255], sweep);
        const bot = lerpColor([15, 20, 48], [235, 55, 175], 1 - sweep);
        rgb = lerpColor(top, bot, ny);
      } else if (effect === 'sunsetDrift65') {
        const drift = 0.5 + 0.5 * Math.sin((nx * 1.8 - phase * 2) * Math.PI * 2);
        const cTop = lerpColor([255, 95, 65], [255, 195, 75], drift);
        const cBot = lerpColor([95, 25, 140], [235, 65, 145], drift);
        rgb = lerpColor(cTop, cBot, ny);
      } else if (effect === 'vaporGrid65') {
        const rowPulse = 0.5 + 0.5 * Math.sin((ny * 5 - phase * 4) * Math.PI);
        const colPulse = 0.5 + 0.5 * Math.cos((nx * 6 + phase * 2) * Math.PI);
        rgb = lerpColor([255, 65, 185], [35, 235, 230], (rowPulse + colPulse) * 0.5);
      } else if (effect === 'atkApex65') {
        // Signature ATK crimson racing slash sweeping diagonally with crisp white flash
        const diag = nx * 0.8 + ny * 0.45;
        const slash1 = Math.exp(-Math.pow(((diag - (phase * 1.6 - 0.25)) / 0.10), 2));
        const slash2 = Math.exp(-Math.pow(((diag - (((phase + 0.5) % 1) * 1.6 - 0.25)) / 0.14), 2));
        const base = lerpColor([18, 4, 8], [220, 20, 48], Math.min(1, slash2 * 0.9));
        rgb = lerpColor(base, [255, 240, 245], Math.min(1, slash1 * 0.95));
      } else if (effect === 'rapidTrigger65') {
        // High-speed 8K Hall Effect pulse radiating from WASD with highlighted arrow cluster
        const isWasd = ['w', 'a', 's', 'd'].includes(k.id);
        const isArrow = k.group === 'arrow';
        const dist = Math.hypot((nx - 0.22) * 1.4, ny - 0.52);
        const ring = Math.max(0, Math.sin((dist * 7 - phase * 8) * Math.PI));
        if (isWasd) {
          rgb = lerpColor([0, 235, 255], [255, 255, 255], 0.35 + 0.65 * Math.sin(phase * Math.PI * 2) ** 2);
        } else if (isArrow) {
          rgb = lerpColor([16, 185, 129], [0, 245, 212], 0.5 + 0.5 * Math.cos(phase * Math.PI * 2));
        } else {
          rgb = lerpColor([6, 22, 30], [0, 225, 190], Math.pow(ring, 2.4));
        }
      } else if (effect === 'iceBlade65') {
        // Crystalline arctic white-blue shimmer inspired by Ice Blade magnetic switches
        const glint = 0.5 + 0.5 * Math.sin((nx * 5 - ny * 2.5 + phase * 2) * Math.PI * 2);
        const frost = 0.5 + 0.5 * Math.cos((nx * 3.2 + phase * 2) * Math.PI * 2);
        const edgeBoost = k.group === 'mod' || k.group === 'arrow' ? 0.25 : 0;
        const base = lerpColor([12, 48, 105], [70, 210, 255], frost);
        rgb = lerpColor(base, [235, 250, 255], Math.min(1, Math.pow(glint, 3) * 0.85 + edgeBoost));
      } else if (effect === 'carbonEmber65') {
        // Stealth carbon base with drifting amber-orange embers rising from bottom & nav column
        const rise = 0.5 + 0.5 * Math.sin((ny * 2.6 + phase * 3 + Math.sin(nx * 9)) * Math.PI);
        const spark = Math.pow(Math.max(0, Math.sin((nx * 11 - ny * 4 - phase * 6) * Math.PI)), 5);
        const heat = Math.min(1, (1 - ny * 0.35) * rise * 0.75 + (nx > 0.90 ? 0.35 : 0));
        const base = lerpColor([14, 12, 16], [235, 72, 12], heat);
        rgb = lerpColor(base, [255, 215, 80], spark * 0.9);
      } else if (effect === 'prismSplit65') {
        // Symmetrical mirrored rainbow prism expanding from center out to both edges
        const dist = Math.abs(nx - 0.5) * 2;
        const hue = (dist * 180 + ny * 45 - phase * 360) % 360;
        rgb = hslToRgb(hue, 95, 56);
      }

      frame[String(slot)] = rgb;
    }
    frames.push(frame);
  }

  return { frames, delaysMs };
}
