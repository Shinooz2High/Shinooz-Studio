/**
 * TypeScript port of SONiX (Monka 3098 Pro v2) & RongYuan RY5088 (Attack Shark X82 Pro HE)
 * USB HID protocols for browser WebHID API (`navigator.hid`).
 *
 * Note: WebHID takes the Report ID (`0`) as a separate parameter to
 * `sendFeatureReport(0, payload64)` / `sendReport(0, chunk4096)`, so all builders
 * here return the 64-byte logical payload (without the leading 0x00 wire prefix).
 */

import type { ChannelOrder, KeyCalibration, RgbColor } from '../types/studio';

// ---- Monka 3098 Pro v2 (SONiX / HFD) ----
export const MONKA_VID = 0x05ac;
export const MONKA_PID = 0x024f;
export const MONKA_MI03_USAGE_PAGE = 0xff13;
export const MONKA_MI03_USAGE = 0x0001;
export const MONKA_MI02_USAGE_PAGE = 0xff68;
export const MONKA_MI02_USAGE = 0x0061;

export const PAYLOAD_LEN = 64;
export const MAX_SLOTS = 142;
export const CUSTOM_RGB_BUF_LEN = 576; // 9 * 64
export const STREAM_RGB_BUF_LEN = 512; // 8 * 64

export const TFT_WIDTH = 160;
export const TFT_HEIGHT = 96;
export const TFT_PIXELS = TFT_WIDTH * TFT_HEIGHT; // 15,360
export const TFT_FRAME_BYTES = TFT_PIXELS * 2; // 30,720
export const TFT_MAX_FRAMES = 255;
export const TFT_HEADER_LEN = 256;
export const TFT_BLOCK_SIZE = 4096;

// ---- Attack Shark X82 Pro HE (RY5088) ----
export const RY5088_VID = 0x3151;
export const RY5088_PIDS = [0x5030, 0x502f] as const;
export const RY5088_USAGE_PAGE = 0xffff;
export const RY5088_USAGE = 0x0002;

export const FEA_CMD_SET_REPORT = 3;
export const FEA_CMD_SET_PROFILE = 4;
export const FEA_CMD_SET_LEDPARAM = 7;
export const FEA_CMD_SET_USERPIC = 12;
export const FEA_CMD_SET_SCREEN_COLOR = 14;
export const FEA_CMD_SET_MULTI_MAGNETISM = 101;
export const FEA_CMD_GET_USERPIC = 140;
export const FEA_CMD_GET_USB_VERSION = 143;

export const RY_MAX_SPEED = 4;
export const RY_DAZZLE = 8;
export const RY_NORMAL = 7;
export const RY_USER_PICTURE_MODE = 13;
export const RY_USER_PICTURE_SLOTS = 5;
export const RY_SCREEN_COLOR_MODE = 21;
export const RY_MATRIX_KEYS = 126;
export const RY_USERPIC_BYTES = RY_MATRIX_KEYS * 3; // 378

const VALID_CHANNEL_ORDERS: readonly ChannelOrder[] = ['RGB', 'GRB', 'RBG', 'BGR', 'BRG', 'GBR'];

const POLLING_RATE_TO_CODE: Record<number, number> = {
  8000: 0,
  4000: 1,
  2000: 2,
  1000: 3,
  500: 4,
  250: 5,
  125: 6,
};

const MAGNETISM_MODE_TO_NUM: Record<string, number> = {
  normal: 0,
  dks: 2,
  mt: 3,
  tgl_hold: 4,
  tgl_dots: 5,
  snap: 7,
};

export function clampInt(val: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, Math.round(val)));
}

export function clampByte(val: number): number {
  return clampInt(val, 0, 255);
}

// ============================================================================
// Monka 3098 Pro v2 Packet Builders (64-byte logical payloads)
// ============================================================================

export function buildMonkaCmdPacket(
  cmdHi: number,
  cmdLo: number,
  arg2 = 0,
  arg8 = 0,
  arg9 = 0,
): Uint8Array<ArrayBuffer> {
  const pkt = new Uint8Array(PAYLOAD_LEN);
  pkt[0] = cmdHi & 0xff;
  pkt[1] = cmdLo & 0xff;
  pkt[2] = arg2 & 0xff;
  pkt[8] = arg8 & 0xff;
  pkt[9] = arg9 & 0xff;
  return pkt;
}

function buildMonkaLedModePayload(
  mode: number,
  color: RgbColor,
  rainbow: boolean,
  brightness: number,
  speed: number,
  direction: number,
): Uint8Array<ArrayBuffer> {
  const pkt = new Uint8Array(PAYLOAD_LEN);
  pkt[0] = mode & 0xff;
  pkt[1] = clampByte(color[0] ?? 0);
  pkt[2] = clampByte(color[1] ?? 0);
  pkt[3] = clampByte(color[2] ?? 0);
  pkt[8] = rainbow ? 1 : 0;
  pkt[9] = clampInt(brightness, 0, 5);
  pkt[10] = clampInt(speed, 0, 5);
  pkt[11] = clampInt(direction, 0, 3);
  pkt[14] = 0xaa;
  pkt[15] = 0x55;
  return pkt;
}

export function applyCalibration(
  slot: number,
  color: RgbColor,
  calibration?: Record<string, KeyCalibration>,
): RgbColor {
  const rIn = clampByte(color[0] ?? 0);
  const gIn = clampByte(color[1] ?? 0);
  const bIn = clampByte(color[2] ?? 0);
  if (!calibration) return [rIn, gIn, bIn];
  const entry = calibration[String(slot)];
  if (!entry) return [rIn, gIn, bIn];

  const gainR = Math.max(0, Math.min(1, Number(entry.gainR ?? 1)));
  const gainG = Math.max(0, Math.min(1, Number(entry.gainG ?? 1)));
  const gainB = Math.max(0, Math.min(1, Number(entry.gainB ?? 1)));
  const rVal = clampByte(rIn * gainR);
  const gVal = clampByte(gIn * gainG);
  const bVal = clampByte(bIn * gainB);

  const order: ChannelOrder = VALID_CHANNEL_ORDERS.includes(entry.channelOrder)
    ? entry.channelOrder
    : 'RGB';
  const ch: Record<string, number> = { R: rVal, G: gVal, B: bVal };
  return [ch[order[0]], ch[order[1]], ch[order[2]]];
}

export function invertCalibration(
  slot: number,
  color: RgbColor,
  calibration?: Record<string, KeyCalibration>,
): RgbColor {
  const entry = calibration?.[String(slot)];
  if (!entry) return [...color];
  const order: ChannelOrder = VALID_CHANNEL_ORDERS.includes(entry.channelOrder)
    ? entry.channelOrder
    : 'RGB';
  const unperm: Record<string, number> = {
    [order[0]]: color[0],
    [order[1]]: color[1],
    [order[2]]: color[2],
  };
  const inv = (val: number, gain: number) =>
    gain > 0.01 ? clampByte(val / Math.max(0, Math.min(1, gain))) : val;
  return [
    inv(unperm.R ?? color[0], Number(entry.gainR ?? 1)),
    inv(unperm.G ?? color[1], Number(entry.gainG ?? 1)),
    inv(unperm.B ?? color[2], Number(entry.gainB ?? 1)),
  ];
}

export function buildRtcPackets(dt: Date, slotId = 1): Uint8Array<ArrayBuffer>[] {
  const effectiveSlot = clampInt(slotId, 1, 255);
  const payload = new Uint8Array(PAYLOAD_LEN);
  payload[0] = 0x00;
  payload[1] = effectiveSlot;
  payload[2] = 0x5a;
  payload[3] = (dt.getFullYear() % 2000) & 0xff;
  payload[4] = (dt.getMonth() + 1) & 0xff;
  payload[5] = dt.getDate() & 0xff;
  payload[6] = dt.getHours() & 0xff;
  payload[7] = dt.getMinutes() & 0xff;
  payload[8] = dt.getSeconds() & 0xff;
  payload[62] = 0xaa;
  payload[63] = 0x55;
  return [
    buildMonkaCmdPacket(0x04, 0x18),
    buildMonkaCmdPacket(0x04, 0x28, 0, 0x01),
    payload,
    buildMonkaCmdPacket(0x04, 0x02),
  ];
}

export function buildCustomRgbPackets(
  colors: Record<string, RgbColor>,
  calibration?: Record<string, KeyCalibration>,
  brightness = 5,
): Uint8Array<ArrayBuffer>[] {
  const rgbBuf = new Uint8Array(CUSTOM_RGB_BUF_LEN);
  for (let slot = 1; slot <= MAX_SLOTS; slot++) {
    const raw: RgbColor = colors[String(slot)] ?? [0, 0, 0];
    const [r, g, b] = applyCalibration(slot, raw, calibration);
    const off = slot * 4;
    rgbBuf[off] = slot;
    rgbBuf[off + 1] = r;
    rgbBuf[off + 2] = g;
    rgbBuf[off + 3] = b;
  }
  rgbBuf[574] = 0xaa;
  rgbBuf[575] = 0x55;

  const packets: Uint8Array<ArrayBuffer>[] = [
    buildMonkaCmdPacket(0x04, 0x18),
    buildMonkaCmdPacket(0x04, 0x23, 0, 9),
  ];
  for (let i = 0; i < 9; i++) {
    packets.push(new Uint8Array(rgbBuf.subarray(i * PAYLOAD_LEN, (i + 1) * PAYLOAD_LEN)));
  }
  packets.push(
    buildMonkaCmdPacket(0x04, 0x02),
    buildMonkaCmdPacket(0x04, 0xf0),
    buildMonkaCmdPacket(0x04, 0x18),
    buildMonkaCmdPacket(0x04, 0x13, 0, 1),
    buildMonkaLedModePayload(0x80, [255, 255, 255], false, brightness, 3, 0),
    buildMonkaCmdPacket(0x04, 0x02),
    buildMonkaCmdPacket(0x04, 0xf0),
  );
  return packets;
}

export function buildBuiltinModePackets(
  mode: number,
  color: RgbColor = [255, 255, 255],
  rainbow = false,
  brightness = 5,
  speed = 3,
  direction = 0,
): Uint8Array<ArrayBuffer>[] {
  return [
    buildMonkaCmdPacket(0x04, 0x18),
    buildMonkaCmdPacket(0x04, 0x13, 0, 1),
    buildMonkaLedModePayload(clampInt(mode, 0, 19), color, rainbow, brightness, speed, direction),
    buildMonkaCmdPacket(0x04, 0x02),
    buildMonkaCmdPacket(0x04, 0xf0),
  ];
}

function adjustStreamColor(
  color: RgbColor,
  brightnessScale: number,
  saturation: number,
  blackCutoff: number,
): RgbColor {
  let r = clampByte(color[0] ?? 0);
  let g = clampByte(color[1] ?? 0);
  let b = clampByte(color[2] ?? 0);
  const sat = Math.max(0, saturation);
  if (sat !== 1) {
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    r = clampByte(luma + (r - luma) * sat);
    g = clampByte(luma + (g - luma) * sat);
    b = clampByte(luma + (b - luma) * sat);
  }
  const bScale = Math.max(0, Math.min(1, brightnessScale));
  if (bScale !== 1) {
    r = clampByte(r * bScale);
    g = clampByte(g * bScale);
    b = clampByte(b * bScale);
  }
  if (blackCutoff > 0 && Math.max(r, g, b) < blackCutoff) {
    return [0, 0, 0];
  }
  return [r, g, b];
}

export function buildStreamPackets(
  colors: Record<string, RgbColor>,
  calibration?: Record<string, KeyCalibration>,
  brightnessScale = 1,
  saturation = 1,
  blackCutoff = 0,
): Uint8Array<ArrayBuffer>[] {
  const entries: Array<[number, RgbColor]> = [];
  for (const [k, rgb] of Object.entries(colors || {})) {
    const slot = Number.parseInt(k, 10);
    if (Number.isFinite(slot) && slot >= 1 && slot <= 255) {
      entries.push([slot, rgb]);
    }
  }
  entries.sort((a, b) => a[0] - b[0]);
  const limited = entries.slice(0, 128);

  const streamBuf = new Uint8Array(STREAM_RGB_BUF_LEN);
  for (let idx = 0; idx < limited.length; idx++) {
    const [slot, rawRgb] = limited[idx];
    const adj = adjustStreamColor(rawRgb, brightnessScale, saturation, blackCutoff);
    const [r, g, b] = applyCalibration(slot, adj, calibration);
    const off = idx * 4;
    streamBuf[off] = slot & 0xff;
    streamBuf[off + 1] = r;
    streamBuf[off + 2] = g;
    streamBuf[off + 3] = b;
  }

  const packets: Uint8Array<ArrayBuffer>[] = [buildMonkaCmdPacket(0x04, 0x20, 0, 8)];
  for (let i = 0; i < 8; i++) {
    packets.push(new Uint8Array(streamBuf.subarray(i * PAYLOAD_LEN, (i + 1) * PAYLOAD_LEN)));
  }
  packets.push(buildMonkaCmdPacket(0x04, 0x02));
  return packets;
}

export function parseReadbackBuffer(raw576: Uint8Array): Record<string, RgbColor> {
  const result: Record<string, RgbColor> = {};
  if (raw576.length < 8) return result;
  const maxSlot = Math.min(MAX_SLOTS, Math.floor(raw576.length / 4) - 1);
  for (let slot = 1; slot <= maxSlot; slot++) {
    const off = slot * 4;
    if (raw576[off] === slot) {
      result[String(slot)] = [raw576[off + 1], raw576[off + 2], raw576[off + 3]];
    }
  }
  return result;
}

export function buildGameModePackets(opts: {
  gameMode: boolean;
  disableAltTab: boolean;
  disableAltF4: boolean;
  disableWin: boolean;
  fnToggle?: boolean;
  sleepMinutes: number;
  debounce: number;
  profile?: number;
}): Uint8Array<ArrayBuffer>[] {
  const payload = new Uint8Array(PAYLOAD_LEN);
  payload[1] = opts.gameMode ? 1 : 0;
  payload[2] = opts.disableAltTab ? 1 : 0;
  payload[3] = opts.disableAltF4 ? 1 : 0;
  payload[4] = opts.disableWin ? 1 : 0;
  payload[5] = opts.fnToggle ? 1 : 0;
  payload[6] = clampByte(opts.sleepMinutes);
  payload[8] = clampByte(opts.debounce);
  payload[62] = 0xaa;
  payload[63] = 0x55;
  return [
    buildMonkaCmdPacket(0x04, 0x18),
    buildMonkaCmdPacket(0x04, 0x17, (opts.profile ?? 0) & 0xff, 1),
    payload,
    buildMonkaCmdPacket(0x04, 0x02),
    buildMonkaCmdPacket(0x04, 0xf0),
  ];
}

export function encodeTftBufferFromRgba(
  framesRgba: Uint8Array[],
  delaysMs: number[],
  byteOrder: 'LE' | 'BE' = 'LE',
  invertRB = false,
): { buffer: Uint8Array<ArrayBuffer>; blocks: number } {
  const numFrames = framesRgba.length;
  if (numFrames < 1 || numFrames > TFT_MAX_FRAMES) {
    throw new Error(`Số frame phải từ 1 đến ${TFT_MAX_FRAMES}`);
  }
  const rawLen = TFT_HEADER_LEN + numFrames * TFT_FRAME_BYTES;
  const blocks = Math.ceil(rawLen / TFT_BLOCK_SIZE);
  const buf = new Uint8Array(blocks * TFT_BLOCK_SIZE);
  buf.fill(0xff);
  buf[0] = numFrames;

  for (let i = 0; i < numFrames; i++) {
    const delay = delaysMs[i] ?? 100;
    buf[1 + i] = clampInt(delay / 2, 1, 255);
  }

  const littleEndian = byteOrder === 'LE';
  for (let f = 0; f < numFrames; f++) {
    const rgba = framesRgba[f];
    if (rgba.length !== TFT_PIXELS * 4) {
      throw new Error(`Frame ${f} phải có kích thước 160x96 RGBA (${TFT_PIXELS * 4} bytes).`);
    }
    let outIdx = TFT_HEADER_LEN + f * TFT_FRAME_BYTES;
    for (let p = 0; p < TFT_PIXELS; p++) {
      const p4 = p * 4;
      let r = rgba[p4];
      const g = rgba[p4 + 1];
      let b = rgba[p4 + 2];
      if (invertRB) {
        const tmp = r;
        r = b;
        b = tmp;
      }
      const hi = (r & 0xf8) | (g >> 5);
      const lo = ((g & 0x1c) << 3) | (b >> 3);
      if (littleEndian) {
        buf[outIdx++] = lo;
        buf[outIdx++] = hi;
      } else {
        buf[outIdx++] = hi;
        buf[outIdx++] = lo;
      }
    }
  }
  return { buffer: buf, blocks };
}

export function buildTftStartPacket(slotId: number, blocks: number): Uint8Array<ArrayBuffer> {
  return buildMonkaCmdPacket(0x04, 0x72, slotId & 0xff, blocks & 0xff, (blocks >> 8) & 0xff);
}

// ============================================================================
// Attack Shark X82 Pro HE (RY5088) Packet Builders (64-byte logical payloads)
// ============================================================================

export function encodeRyPacket(
  payload: ArrayLike<number>,
  checksum: 'bit7' | 'bit8' = 'bit7',
): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(PAYLOAD_LEN);
  const n = Math.min(payload.length, PAYLOAD_LEN);
  for (let i = 0; i < n; i++) buf[i] = payload[i] & 0xff;
  if (checksum === 'bit7') {
    let s = 0;
    for (let i = 0; i < 7; i++) s += buf[i];
    buf[7] = (255 - (s & 0xff)) & 0xff;
  } else {
    let s = 0;
    for (let i = 0; i < 8; i++) s += buf[i];
    buf[8] = (255 - (s & 0xff)) & 0xff;
  }
  return buf;
}

export function travelScaleFromVersion(usbVersion: number | null): number {
  if (usbVersion === null) return 100;
  if (usbVersion >= 1280) return 200;
  if (usbVersion >= 768) return 100;
  return 10;
}

export function buildRyGetVersionPacket(): Uint8Array<ArrayBuffer> {
  return encodeRyPacket([FEA_CMD_GET_USB_VERSION], 'bit7');
}

export function buildRyLedModePacket(
  mode: number,
  color: RgbColor = [0, 225, 255],
  rainbow = false,
  brightness = 4,
  speed = 3,
  direction = 0,
): Uint8Array<ArrayBuffer> {
  const pkt = new Uint8Array(PAYLOAD_LEN);
  const clampedMode = clampInt(mode, 0, 25);
  const clampedSpeed = clampInt(speed, 0, RY_MAX_SPEED);
  const clampedBright = clampInt(brightness, 0, 4);
  const opt = clampInt(direction, 0, 15);

  let r = clampByte(color[0] ?? 0);
  let g = clampByte(color[1] ?? 0);
  let b = clampByte(color[2] ?? 0);
  if (r === 255 && g === 255 && b === 255) {
    r = 250;
    g = 254;
    b = 250;
  }

  let modeFlags: number;
  if (clampedMode === RY_USER_PICTURE_MODE) {
    modeFlags = (opt << 4) & 0xff;
    r = 0;
    g = 200;
    b = 200;
  } else if (clampedMode === RY_SCREEN_COLOR_MODE) {
    modeFlags = 0;
  } else {
    modeFlags = ((opt << 4) | (rainbow ? RY_DAZZLE : RY_NORMAL)) & 0xff;
  }

  pkt[0] = FEA_CMD_SET_LEDPARAM;
  pkt[1] = clampedMode;
  pkt[2] = RY_MAX_SPEED - clampedSpeed;
  pkt[3] = clampedBright;
  pkt[4] = modeFlags;
  pkt[5] = r;
  pkt[6] = g;
  pkt[7] = b;
  return encodeRyPacket(pkt, 'bit8');
}

export function buildRyUserPicPackets(
  colors: Record<string, RgbColor>,
  layer = 0,
  brightness = 4,
  switchToUserPic = true,
): Uint8Array<ArrayBuffer>[] {
  const rgbBuf = new Uint8Array(RY_USERPIC_BYTES);
  for (const [k, rgb] of Object.entries(colors || {})) {
    const idx = Number.parseInt(k, 10);
    if (Number.isFinite(idx) && idx >= 0 && idx < RY_MATRIX_KEYS) {
      rgbBuf[idx * 3] = clampByte(rgb[0] ?? 0);
      rgbBuf[idx * 3 + 1] = clampByte(rgb[1] ?? 0);
      rgbBuf[idx * 3 + 2] = clampByte(rgb[2] ?? 0);
    }
  }
  const safeLayer = clampInt(layer, 0, RY_USER_PICTURE_SLOTS - 1);
  const packets: Uint8Array<ArrayBuffer>[] = [];
  for (let chunkIdx = 0; chunkIdx < 7; chunkIdx++) {
    const payload = new Uint8Array(PAYLOAD_LEN);
    payload[0] = FEA_CMD_SET_USERPIC;
    payload[1] = safeLayer & 0xff;
    payload[2] = 0xff;
    payload[3] = chunkIdx;
    payload[4] = chunkIdx === 6 ? RY_USERPIC_BYTES - 56 * 6 : 56;
    payload[5] = chunkIdx === 6 ? 1 : 0;
    const chunk = rgbBuf.subarray(chunkIdx * 56, (chunkIdx + 1) * 56);
    payload.set(chunk, 8);
    packets.push(encodeRyPacket(payload, 'bit7'));
  }
  if (switchToUserPic) {
    packets.push(
      buildRyLedModePacket(RY_USER_PICTURE_MODE, [0, 200, 200], false, brightness, 3, safeLayer),
    );
  }
  return packets;
}

export function buildRyScreenColorPacket(color: RgbColor): Uint8Array<ArrayBuffer> {
  return encodeRyPacket(
    [FEA_CMD_SET_SCREEN_COLOR, clampByte(color[0] ?? 0), clampByte(color[1] ?? 0), clampByte(color[2] ?? 0)],
    'bit7',
  );
}

function buildRyMagCmd(subCmd: number, matrixIdx: number, commit: boolean, data: number[]): Uint8Array<ArrayBuffer> {
  const pkt = new Uint8Array(PAYLOAD_LEN);
  pkt[0] = FEA_CMD_SET_MULTI_MAGNETISM;
  pkt[1] = subCmd & 0xff;
  pkt[2] = 0;
  pkt[3] = matrixIdx & 0xff;
  pkt[4] = commit ? 1 : 0;
  for (let i = 0; i < Math.min(data.length, 56); i++) {
    pkt[8 + i] = data[i] & 0xff;
  }
  return encodeRyPacket(pkt, 'bit7');
}

export function buildRyMagnetismPackets(opts: {
  matrixIndex: number;
  actuationMm: number;
  rtEnabled: boolean;
  rtPressMm: number;
  rtReleaseMm: number;
  topDeadzoneMm: number;
  bottomDeadzoneMm: number;
  mode?: string;
  scale?: number;
}): Uint8Array<ArrayBuffer>[] {
  const scale = opts.scale ?? 200;
  let modeNum = MAGNETISM_MODE_TO_NUM[opts.mode ?? 'normal'] ?? 0;
  if (opts.rtEnabled) modeNum |= 0x80;

  const u16 = (mm: number): number[] => {
    const val = clampInt(Math.max(0, mm) * scale, 0, 65535);
    return [val & 0xff, (val >> 8) & 0xff];
  };

  const subCmds: Array<[number, number[]]> = [
    [7, [modeNum]],
    [0, u16(Math.max(0.1, Math.min(3.3, opts.actuationMm)))],
    [6, u16(Math.max(0, Math.min(1, opts.bottomDeadzoneMm)))],
    [251, [clampInt(Math.max(0, Math.min(1, opts.topDeadzoneMm)) * scale, 0, 255)]],
  ];
  if (opts.rtEnabled) {
    subCmds.push([2, u16(Math.max(0.02, Math.min(2.5, opts.rtPressMm)))]);
    subCmds.push([3, u16(Math.max(0.02, Math.min(2.5, opts.rtReleaseMm)))]);
  }
  return subCmds.map(([sc, data], idx) =>
    buildRyMagCmd(sc, opts.matrixIndex, idx === subCmds.length - 1, data),
  );
}

export function buildRySocdPackets(opts: {
  matrixIndexA: number;
  matrixIndexB: number;
  enable: boolean;
  rtA?: boolean;
  rtB?: boolean;
}): Uint8Array<ArrayBuffer>[] {
  if (opts.enable) {
    const modeA = MAGNETISM_MODE_TO_NUM.snap | (opts.rtA ? 0x80 : 0);
    const modeB = MAGNETISM_MODE_TO_NUM.snap | (opts.rtB ? 0x80 : 0);
    return [
      buildRyMagCmd(7, opts.matrixIndexA, false, [modeA]),
      buildRyMagCmd(7, opts.matrixIndexB, false, [modeB]),
      buildRyMagCmd(9, opts.matrixIndexA, false, [opts.matrixIndexB]),
      buildRyMagCmd(9, opts.matrixIndexB, true, [opts.matrixIndexA]),
    ];
  }
  const modeA = MAGNETISM_MODE_TO_NUM.normal | (opts.rtA ? 0x80 : 0);
  const modeB = MAGNETISM_MODE_TO_NUM.normal | (opts.rtB ? 0x80 : 0);
  return [
    buildRyMagCmd(7, opts.matrixIndexA, false, [modeA]),
    buildRyMagCmd(7, opts.matrixIndexB, true, [modeB]),
  ];
}

export function buildRyPollingRatePacket(hz: number): Uint8Array<ArrayBuffer> {
  const code = POLLING_RATE_TO_CODE[hz] ?? 3;
  return encodeRyPacket([FEA_CMD_SET_REPORT, 0, code], 'bit7');
}

export function buildRyProfilePacket(profileIdx: number): Uint8Array<ArrayBuffer> {
  return encodeRyPacket([FEA_CMD_SET_PROFILE, clampInt(profileIdx, 0, 3)], 'bit7');
}

// ============================================================================
// Aula WIN 60 HE / SE / Pro / Max (HED Output Report ID 0x01, 63-byte body)
// ============================================================================

export const AULA_HED_VID = 0x2e3c;
export const AULA_HED_PID = 0xc365;
export const AULA_HED_USAGE_PAGE = 0xff1b;
export const AULA_HED_REPORT_ID = 0x01;
export const AULA_HED_BODY_LEN = 63;

export const AULA_SAYO_VID = 0x8089;
export const AULA_SAYO_PID = 0x0009;
export const AULA_SAYO_USAGE_PAGE_HS = 0xff12;
export const AULA_SAYO_USAGE_PAGE_FS = 0xff11;

export const AULA_MAGNET_VID = 0x1ca2;
export const AULA_MAGNET_PIDS = [0x1902, 0x1901] as const;
export const AULA_MAGNET_USAGE_PAGE = 0xffa0;

export const AULA_SE_ALT_VID = 0x38a6;
export const AULA_SE_ALT_PID = 0x291a;

export const HED_CMD_LIGHT = 7;
export const HED_CMD_CUSTOM_LIGHT = 9;
export const HED_CMD_TRIGGER = 33;
export const HED_CMD_PRCS_SOCD = 36;
export const HED_CMD_DEADBAND = 38;
export const HED_LIGHT_MODE_CUSTOM = 10;
export const HED_CUSTOM_TABLE_BYTES = 396;
export const HED_CUSTOM_CHUNK_SIZE = 54;
export const HED_DEADBAND_TABLE_BYTES = 264;

export const WIN60_MATRIX_TO_HID: Record<number, number> = {
  22: 0x29, 23: 0x1e, 24: 0x1f, 25: 0x20, 26: 0x21, 27: 0x22, 28: 0x23,
  29: 0x24, 30: 0x25, 31: 0x26, 32: 0x27, 33: 0x2d, 34: 0x2e, 36: 0x2a,
  44: 0x2b, 45: 0x14, 46: 0x1a, 47: 0x08, 48: 0x15, 49: 0x17, 50: 0x1c,
  51: 0x18, 52: 0x0c, 53: 0x12, 54: 0x13, 55: 0x2f, 56: 0x30, 58: 0x31,
  66: 0x39, 68: 0x04, 69: 0x16, 70: 0x07, 71: 0x09, 72: 0x0a, 73: 0x0b,
  74: 0x0d, 75: 0x0e, 76: 0x0f, 77: 0x33, 78: 0x34, 80: 0x28,
  88: 0xe1, 90: 0x1d, 91: 0x1b, 92: 0x06, 93: 0x19, 94: 0x05, 95: 0x11,
  96: 0x10, 97: 0x36, 98: 0x37, 99: 0x38, 100: 0xe5,
  110: 0xe0, 111: 0xe3, 112: 0xe2, 116: 0x2c, 119: 0xe6, 120: 0x65, 121: 0xe4, 122: 0xfa,
};

const HED_POLL_CODES: Record<number, number> = {
  125: 1,
  250: 2,
  500: 3,
  1000: 4,
  2000: 5,
  4000: 6,
  8000: 7,
};

/** Build 63-byte HED body (WebHID passes Report ID 0x01 separately to sendReport). */
function hedBody(cmd: number): Uint8Array<ArrayBuffer> {
  const body = new Uint8Array(AULA_HED_BODY_LEN);
  body[0] = cmd & 0xff; // buf[1] in 64-byte wire packet
  return body;
}

function hedKeymask(indices: number[]): Uint8Array {
  const mask = new Uint8Array(22);
  for (const rawIdx of indices) {
    const idx = Math.trunc(rawIdx);
    if (idx >= 0 && idx < 176) {
      mask[idx % 22] |= 1 << Math.floor(idx / 22);
    }
  }
  return mask;
}

export function buildHedLightPacket(
  mode: number,
  color: RgbColor = [0, 225, 255],
  brightness = 4,
  speed = 3,
  direction = 0,
  rainbow = false,
  powerOn = true,
): Uint8Array<ArrayBuffer> {
  const b = hedBody(HED_CMD_LIGHT);
  b[4] = 14;
  b[5] = clampByte(mode);
  b[6] = clampInt(brightness, 0, 4);
  b[7] = clampInt(speed, 0, 4);
  b[8] = clampByte(color[0] ?? 0);
  b[9] = clampByte(color[1] ?? 0);
  b[10] = clampByte(color[2] ?? 0);
  b[14] = clampInt(direction, 0, 3);
  b[15] = rainbow ? 1 : 0;
  b[16] = powerOn ? 0 : 1;
  return b;
}

export function buildHedCustomRgbPackets(
  colors: Record<string, RgbColor>,
  slot = 0,
  brightness = 4,
  switchToCustom = true,
): Uint8Array<ArrayBuffer>[] {
  const table = new Uint8Array(HED_CUSTOM_TABLE_BYTES);
  for (const [k, rgb] of Object.entries(colors || {})) {
    const idx = Number.parseInt(k, 10);
    const off = idx * 3;
    if (Number.isFinite(idx) && off >= 0 && off + 2 < HED_CUSTOM_TABLE_BYTES) {
      table[off] = clampByte(rgb[0] ?? 0);
      table[off + 1] = clampByte(rgb[1] ?? 0);
      table[off + 2] = clampByte(rgb[2] ?? 0);
    }
  }

  const packets: Uint8Array<ArrayBuffer>[] = [];
  for (let page = 0, start = 0; start < HED_CUSTOM_TABLE_BYTES; page++, start += HED_CUSTOM_CHUNK_SIZE) {
    const part = table.subarray(start, Math.min(start + HED_CUSTOM_CHUNK_SIZE, HED_CUSTOM_TABLE_BYTES));
    const b = hedBody(HED_CMD_CUSTOM_LIGHT);
    b[1] = slot & 0x01;
    b[2] = (page >> 8) & 0xff;
    b[3] = page & 0xff;
    b[4] = part.length;
    b.set(part, 5);
    packets.push(b);
  }
  if (switchToCustom) {
    packets.push(buildHedLightPacket(HED_LIGHT_MODE_CUSTOM, [255, 255, 255], brightness, 3, 0));
  }
  return packets;
}

export function buildHedTriggerPacket(opts: {
  keyIndices: number[];
  actuationMm: number;
  rtEnabled: boolean;
  rtPressMm: number;
  rtReleaseMm: number;
}): Uint8Array<ArrayBuffer> {
  const travelRaw = clampInt(Math.max(0.01, Math.min(4.0, opts.actuationMm)) * 100, 1, 400);
  const i1Raw = clampInt(Math.max(0.01, Math.min(2.5, opts.rtPressMm)) * 100, 1, 250);
  const i2Raw = clampInt(Math.max(0.01, Math.min(2.5, opts.rtReleaseMm)) * 100, 1, 250);
  const mode = opts.rtEnabled ? 13 : 0;
  const mask = hedKeymask(opts.keyIndices);

  const b = hedBody(HED_CMD_TRIGGER);
  b[4] = 24;
  b[5] = mode & 0xff;
  b.set(mask, 6);
  b[28] = travelRaw & 0xff;
  b[29] = travelRaw & 0xff;
  b[30] = i1Raw & 0xff;
  b[31] = i2Raw & 0xff;
  b[32] = (travelRaw >> 8) & 0xff;
  b[33] = (travelRaw >> 8) & 0xff;
  b[34] = (i1Raw >> 8) & 0xff;
  b[35] = (i2Raw >> 8) & 0xff;
  return b;
}

export function buildHedDeadbandPackets(
  deadbandByIndex: Record<number, [number, number]>,
  defaultTopMm = 0.02,
  defaultBottomMm = 0.02,
): Uint8Array<ArrayBuffer>[] {
  const toByte = (mm: number) => clampInt(Math.max(0, Math.min(2.55, mm)) * 100, 0, 255);
  const values = new Uint8Array(HED_DEADBAND_TABLE_BYTES);
  const defTop = toByte(defaultTopMm);
  const defBot = toByte(defaultBottomMm);
  for (const idxStr of Object.keys(WIN60_MATRIX_TO_HID)) {
    const idx = Number(idxStr);
    values[idx * 2] = defTop;
    values[idx * 2 + 1] = defBot;
  }
  for (const [idxStr, [topMm, botMm]] of Object.entries(deadbandByIndex)) {
    const idx = Number(idxStr);
    if (idx >= 0 && idx < 132) {
      values[idx * 2] = toByte(topMm);
      values[idx * 2 + 1] = toByte(botMm);
    }
  }

  const packets: Uint8Array<ArrayBuffer>[] = [];
  const chunkSize = 58;
  for (let page = 0, start = 0; start < values.length; page++, start += chunkSize) {
    const part = values.subarray(start, Math.min(start + chunkSize, values.length));
    const b = hedBody(HED_CMD_DEADBAND);
    b[1] = 1;
    b[2] = (page >> 8) & 0xff;
    b[3] = page & 0xff;
    b[4] = part.length;
    b.set(part, 5);
    packets.push(b);
  }
  return packets;
}

export function buildHedSocdPackets(
  pairs: Array<[number, number]>,
  enable = true,
  model = 0,
): Uint8Array<ArrayBuffer>[] {
  const wireModel = clampInt(model, 0, 3);
  const packets: Uint8Array<ArrayBuffer>[] = [];
  const pwr = hedBody(HED_CMD_PRCS_SOCD);
  pwr[1] = 3;
  pwr[4] = 1;
  pwr[5] = enable && pairs.length > 0 ? 1 : 0;
  packets.push(pwr);

  if (!enable || pairs.length === 0) return packets;

  const entries = pairs.slice(0, 20).map(([idxA, idxB]) => [
    1,
    wireModel,
    (WIN60_MATRIX_TO_HID[idxA] ?? idxA) & 0xff,
    (WIN60_MATRIX_TO_HID[idxB] ?? idxB) & 0xff,
  ]);
  for (let page = 0; page < 2; page++) {
    const chunk = entries.slice(page * 10, (page + 1) * 10);
    if (page > 0 && chunk.length === 0) break;
    const b = hedBody(HED_CMD_PRCS_SOCD);
    b[1] = 1;
    b[3] = page;
    b[4] = chunk.length * 4;
    let pos = 5;
    for (const [e0, e1, e2, e3] of chunk) {
      b[pos++] = e0;
      b[pos++] = e1;
      b[pos++] = e2;
      b[pos++] = e3;
    }
    packets.push(b);
  }
  return packets;
}

export function buildHedPollingRatePacket(hz: number): Uint8Array<ArrayBuffer> {
  const code = HED_POLL_CODES[hz] ?? HED_POLL_CODES[8000];
  const b = hedBody(HED_CMD_TRIGGER);
  b[5] = 9;
  b[6] = 1;
  b[7] = code & 0xff;
  return b;
}
