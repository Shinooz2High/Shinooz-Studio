/**
 * Zero-backend WebHID runtime for Shinooz Studio.
 * Allows the entire React Studio UI to run directly on the web (GitHub Pages, etc.)
 * and communicate with Monka 3098 Pro v2 & Attack Shark X82 Pro HE over Chrome/Edge WebHID.
 */

import { DEFAULT_KEYBOARD_MODELS } from '../data/keyboardModels';
import { MONKA_3098_KEYS } from '../data/monka3098Layout';
import type {
  AppConfig,
  DeviceEntry,
  DeviceId,
  GameModeSettings,
  MacroBindMode,
  MacroEngineStatus,
  RgbColor,
  ScannedUsbDevice,
  StatusResponse,
  TftPreset,
  TftProgressResponse,
} from '../types/studio';
import {
  ATK_RS6_LED_MODE_CUSTOM,
  ATK_RS6_LED_MODE_STATIC,
  ATK_RS6_PID_AIR,
  ATK_RS6_USAGE_PAGE,
  ATK_VID_COMPX,
  ATK_VID_PRIMARY,
  AULA_75_DONGLE_PIDS,
  AULA_75_DONGLE_VID,
  AULA_75_SINO_PID,
  AULA_75_SINO_REPORT_ID,
  AULA_75_SINO_VID,
  AULA_75_SONIX_PID,
  AULA_75_SONIX_VID,
  AULA_HED_PID,
  AULA_HED_REPORT_ID,
  AULA_HED_USAGE_PAGE,
  AULA_HED_VID,
  AULA_MAGNET_PIDS,
  AULA_MAGNET_USAGE_PAGE,
  AULA_MAGNET_VID,
  AULA_SAYO_PID,
  AULA_SAYO_USAGE_PAGE_FS,
  AULA_SAYO_USAGE_PAGE_HS,
  AULA_SAYO_VID,
  AULA_SE_ALT_PID,
  AULA_SE_ALT_VID,
  FEA_CMD_GET_USERPIC,
  MONKA_MI02_USAGE,
  MONKA_MI02_USAGE_PAGE,
  MONKA_MI03_USAGE,
  MONKA_MI03_USAGE_PAGE,
  MONKA_PID,
  MONKA_VID,
  PAYLOAD_LEN,
  RY5088_PIDS,
  RY5088_USAGE,
  RY5088_USAGE_PAGE,
  RY5088_VID,
  RY_SCREEN_COLOR_MODE,
  TFT_BLOCK_SIZE,
  buildAtkRs6CustomRgbPackets,
  buildAtkRs6ModePacket,
  buildAula75CustomRgbBodies,
  buildAula75LightBody,
  buildAula75ReadCustomRgbBody,
  buildAula75RtcBody,
  buildAula75StreamBody,
  buildAula75TftBodies,
  buildBuiltinModePackets,
  buildCustomRgbPackets,
  buildGameModePackets,
  buildHedCustomRgbPackets,
  buildHedDeadbandPackets,
  buildHedLightPacket,
  buildHedPollingRatePacket,
  buildHedSocdPackets,
  buildHedTriggerPacket,
  buildMonkaCmdPacket,
  buildRtcPackets,
  buildRyGetVersionPacket,
  buildRyLedModePacket,
  buildRyMagnetismPackets,
  buildRyPollingRatePacket,
  buildRyProfilePacket,
  buildRyScreenColorPacket,
  buildRySocdPackets,
  buildRyUserPicPackets,
  buildStreamPackets,
  buildTftStartPacket,
  encodeRyPacket,
  encodeTftBufferFromRgba,
  invertCalibration,
  parseAula75CustomRgbResponse,
  parseReadbackBuffer,
  travelScaleFromVersion,
} from './protocols';

const AULA_DEVICE_IDS: readonly DeviceId[] = [
  'aula-win60-he',
  'aula-win60-he-pro',
  'aula-win60-he-max',
  'aula-win60-he-se',
];

const AULA_75_DEVICE_IDS: readonly DeviceId[] = [
  'aula-f75',
  'aula-f75-pro',
  'aula-f75-max',
  'aula-s75',
  'aula-s75-pro',
];

const AULA_75_TFT_DEVICE_IDS: readonly DeviceId[] = ['aula-f75-max', 'aula-s75-pro'];

function isAulaDevice(id: DeviceId): boolean {
  return AULA_DEVICE_IDS.includes(id);
}

function isAula75Device(id: DeviceId): boolean {
  return AULA_75_DEVICE_IDS.includes(id);
}

function isAula75TftDevice(id: DeviceId): boolean {
  return AULA_75_TFT_DEVICE_IDS.includes(id);
}

const ALL_KEYBOARD_FILTERS: Array<{
  vendorId?: number;
  productId?: number;
  usagePage?: number;
  usage?: number;
}> = [
  // ATK RS6 / RS6 Air (VID 0x373B, PID 0x11D0, Usage Page 0xFF60)
  { vendorId: ATK_VID_PRIMARY, productId: ATK_RS6_PID_AIR, usagePage: ATK_RS6_USAGE_PAGE },
  { vendorId: ATK_VID_PRIMARY, usagePage: ATK_RS6_USAGE_PAGE },
  { vendorId: ATK_VID_PRIMARY },
  { vendorId: ATK_VID_COMPX },
  // Aula S75 / F75 Series (SinoWealth Wired, 2.4G Dongle, SONiX alt)
  { vendorId: AULA_75_SINO_VID, productId: AULA_75_SINO_PID },
  { vendorId: AULA_75_DONGLE_VID, productId: AULA_75_DONGLE_PIDS[0] },
  { vendorId: AULA_75_DONGLE_VID, productId: AULA_75_DONGLE_PIDS[1] },
  { vendorId: AULA_75_SONIX_VID, productId: AULA_75_SONIX_PID },
  // Aula WIN 60 HE / SE (HED)
  { vendorId: AULA_HED_VID, productId: AULA_HED_PID, usagePage: AULA_HED_USAGE_PAGE },
  // Aula WIN 60 HE Pro (Sayo)
  { vendorId: AULA_SAYO_VID, productId: AULA_SAYO_PID, usagePage: AULA_SAYO_USAGE_PAGE_HS },
  { vendorId: AULA_SAYO_VID, productId: AULA_SAYO_PID, usagePage: AULA_SAYO_USAGE_PAGE_FS },
  // Aula WIN 60 HE Max (Magnet)
  { vendorId: AULA_MAGNET_VID, productId: AULA_MAGNET_PIDS[0], usagePage: AULA_MAGNET_USAGE_PAGE },
  { vendorId: AULA_MAGNET_VID, productId: AULA_MAGNET_PIDS[1], usagePage: AULA_MAGNET_USAGE_PAGE },
  // Aula WIN 60 HE SE alt
  { vendorId: AULA_SE_ALT_VID, productId: AULA_SE_ALT_PID },
  // Monka 3098 Pro v2
  { vendorId: MONKA_VID, productId: MONKA_PID, usagePage: MONKA_MI03_USAGE_PAGE },
  { vendorId: MONKA_VID, productId: MONKA_PID, usagePage: MONKA_MI02_USAGE_PAGE },
  // Attack Shark X82 Pro HE
  { vendorId: RY5088_VID, productId: RY5088_PIDS[0], usagePage: RY5088_USAGE_PAGE, usage: RY5088_USAGE },
  { vendorId: RY5088_VID, productId: RY5088_PIDS[1], usagePage: RY5088_USAGE_PAGE, usage: RY5088_USAGE },
];

// Minimal WebHID DOM type declarations (avoids requiring @types/w3c-web-hid)
interface WebHidCollectionInfo {
  usagePage: number;
  usage: number;
}

interface WebHidDevice {
  opened: boolean;
  vendorId: number;
  productId: number;
  productName: string;
  collections: WebHidCollectionInfo[];
  open(): Promise<void>;
  close(): Promise<void>;
  sendReport(reportId: number, data: BufferSource): Promise<void>;
  sendFeatureReport(reportId: number, data: BufferSource): Promise<void>;
  receiveFeatureReport(reportId: number): Promise<DataView>;
}

interface WebHidNavigator {
  hid?: {
    getDevices(): Promise<WebHidDevice[]>;
    requestDevice(options: {
      filters: Array<{ vendorId?: number; productId?: number; usagePage?: number; usage?: number }>;
    }): Promise<WebHidDevice[]>;
  };
}

const CONFIG_STORAGE_KEY = 'shinooz_studio_config_v1';
const APP_VERSION = '1.0.1-web';

function getHid(): WebHidNavigator['hid'] {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as unknown as WebHidNavigator).hid;
}

export function isWebHidSupported(): boolean {
  return Boolean(getHid());
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function hasCollection(dev: WebHidDevice, usagePage: number, usage?: number): boolean {
  return (dev.collections || []).some(
    (c) => c.usagePage === usagePage && (usage === undefined || c.usage === usage),
  );
}

function normalizeFeatureView(view: DataView): Uint8Array {
  const raw = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  if (raw.length === PAYLOAD_LEN + 1) {
    return raw.subarray(1);
  }
  if (raw.length >= PAYLOAD_LEN) {
    return raw.subarray(0, PAYLOAD_LEN);
  }
  const padded = new Uint8Array(PAYLOAD_LEN);
  padded.set(raw);
  return padded;
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function defaultKeyMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const k of MONKA_3098_KEYS) {
    map[k.id] = k.defaultSlot;
  }
  return map;
}

function solidColors(rgb: RgbColor): Record<string, RgbColor> {
  const out: Record<string, RgbColor> = {};
  for (const k of MONKA_3098_KEYS) {
    out[String(k.defaultSlot)] = [...rgb];
  }
  return out;
}

function buildDefaultConfig(): AppConfig {
  return {
    language: 'vi',
    minimizeToTray: true,
    startWithWindows: false,
    autoSyncTimeOnConnect: true,
    activeModelId: 'monka-3098-pro-v2',
    models: DEFAULT_KEYBOARD_MODELS.map((m) => ({ ...m })),
    keyMap: defaultKeyMap(),
    calibration: {
      '2': { channelOrder: 'RGB', gainR: 1, gainG: 1, gainB: 1 },
      '42': { channelOrder: 'RGB', gainR: 1, gainG: 1, gainB: 1 },
      '48': { channelOrder: 'RGB', gainR: 1, gainG: 1, gainB: 1 },
      '61': { channelOrder: 'RGB', gainR: 1, gainG: 1, gainB: 1 },
    },
    savedPresets: [
      { id: 'preset-white', name: 'Trắng / White', colors: solidColors([255, 255, 255]) },
      { id: 'preset-cyan', name: 'Cyan', colors: solidColors([0, 220, 255]) },
      { id: 'preset-magenta', name: 'Magenta', colors: solidColors([255, 0, 200]) },
    ],
    macroEngineEnabled: true,
    macros: [],
    macroBindings: {},
    activeDevice: 'monka-3098',
    x82HallEffect: {
      pollingRate: 8000,
      profile: 0,
      socdPairs: [],
      keys: {},
    },
  };
}

class WebHidStudioBackend {
  private config: AppConfig;
  private activeDevice: DeviceId = 'monka-3098';
  private monkaMi03: WebHidDevice | null = null;
  private monkaMi02: WebHidDevice | null = null;
  private x82Dev: WebHidDevice | null = null;
  private aulaDev: WebHidDevice | null = null;
  private aula75Dev: WebHidDevice | null = null;
  private atkRs6Dev: WebHidDevice | null = null;
  private x82TravelScale = 200;
  private lastTimeSync: string | null = null;
  private lastError: string | null = null;

  private streamingActive = false;
  private streamMode: string | null = null;
  private streamFps = 0;
  private streamToken = 0;

  private tftProgress: TftProgressResponse = {
    uploading: false,
    progress: 0,
    totalBlocks: 0,
    currentBlock: 0,
    error: null,
    done: false,
  };

  private macroRecording = false;
  private ioQueue: Promise<unknown> = Promise.resolve();

  constructor() {
    this.config = this.loadConfig();
    if (this.config.activeDevice) {
      this.activeDevice = this.config.activeDevice;
    }
    void this.tryAutoAttachGrantedDevices();
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.ioQueue.then(fn, fn);
    this.ioQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private loadConfig(): AppConfig {
    const fallback = buildDefaultConfig();
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<AppConfig>;
      let mergedModels = fallback.models || [];
      if (parsed.models?.length) {
        const seen = new Set(parsed.models.map((m) => m.id));
        mergedModels = [
          ...parsed.models,
          ...(fallback.models || []).filter((dm) => !seen.has(dm.id)),
        ];
      }
      return {
        ...fallback,
        ...parsed,
        models: mergedModels,
        keyMap: { ...fallback.keyMap, ...(parsed.keyMap || {}) },
        calibration: parsed.calibration || fallback.calibration,
        savedPresets: parsed.savedPresets || fallback.savedPresets,
        x82HallEffect: {
          ...fallback.x82HallEffect!,
          ...(parsed.x82HallEffect || {}),
        },
      };
    } catch {
      return fallback;
    }
  }

  private persistConfig(cfg: AppConfig): AppConfig {
    this.config = cfg;
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      // Ignore storage quota errors
    }
    return cfg;
  }

  private async tryAutoAttachGrantedDevices(): Promise<void> {
    const hid = getHid();
    if (!hid) return;
    try {
      const devices = await hid.getDevices();
      await this.bindDevicesFromList(devices);
    } catch {
      // Silent best-effort auto-attach
    }
  }

  private async bindDevicesFromList(devices: WebHidDevice[]): Promise<DeviceId | null> {
    let matchedDevice: DeviceId | null = null;
    for (const dev of devices) {
      if (dev.vendorId === MONKA_VID && dev.productId === MONKA_PID) {
        if (hasCollection(dev, MONKA_MI03_USAGE_PAGE, MONKA_MI03_USAGE)) {
          if (!dev.opened) await dev.open();
          this.monkaMi03 = dev;
          matchedDevice = 'monka-3098';
        } else if (hasCollection(dev, MONKA_MI02_USAGE_PAGE, MONKA_MI02_USAGE)) {
          if (!dev.opened) await dev.open();
          this.monkaMi02 = dev;
        }
      } else if (
        dev.vendorId === RY5088_VID &&
        (RY5088_PIDS as readonly number[]).includes(dev.productId) &&
        hasCollection(dev, RY5088_USAGE_PAGE, RY5088_USAGE)
      ) {
        if (!dev.opened) await dev.open();
        this.x82Dev = dev;
        matchedDevice = 'x82-pro-he';
        await this.probeX82Version();
      } else if (
        (dev.vendorId === AULA_HED_VID &&
          dev.productId === AULA_HED_PID &&
          hasCollection(dev, AULA_HED_USAGE_PAGE)) ||
        (dev.vendorId === AULA_SAYO_VID &&
          dev.productId === AULA_SAYO_PID &&
          (hasCollection(dev, AULA_SAYO_USAGE_PAGE_HS) || hasCollection(dev, AULA_SAYO_USAGE_PAGE_FS))) ||
        (dev.vendorId === AULA_MAGNET_VID &&
          (AULA_MAGNET_PIDS as readonly number[]).includes(dev.productId) &&
          hasCollection(dev, AULA_MAGNET_USAGE_PAGE)) ||
        (dev.vendorId === AULA_SE_ALT_VID && dev.productId === AULA_SE_ALT_PID)
      ) {
        if (!dev.opened) await dev.open();
        this.aulaDev = dev;
        if (dev.vendorId === AULA_SAYO_VID) matchedDevice = 'aula-win60-he-pro';
        else if (dev.vendorId === AULA_MAGNET_VID) matchedDevice = 'aula-win60-he-max';
        else if (dev.vendorId === AULA_SE_ALT_VID) matchedDevice = 'aula-win60-he-se';
        else matchedDevice = isAulaDevice(this.activeDevice) ? this.activeDevice : 'aula-win60-he';
      } else if (
        (dev.vendorId === AULA_75_SINO_VID && dev.productId === AULA_75_SINO_PID) ||
        (dev.vendorId === AULA_75_DONGLE_VID &&
          (AULA_75_DONGLE_PIDS as readonly number[]).includes(dev.productId)) ||
        (dev.vendorId === AULA_75_SONIX_VID && dev.productId === AULA_75_SONIX_PID)
      ) {
        const hasVendor = (dev.collections || []).some((c) => c.usagePage >= 0xff00);
        if (hasVendor || !this.aula75Dev) {
          if (!dev.opened) await dev.open();
          this.aula75Dev = dev;
          matchedDevice = isAula75Device(this.activeDevice) ? this.activeDevice : 'aula-s75-pro';
        }
      } else if (
        (dev.vendorId === ATK_VID_PRIMARY && !/mouse/i.test(dev.productName || '')) ||
        (dev.vendorId === ATK_VID_COMPX && /rs6|atk/i.test(dev.productName || '') && !/mouse/i.test(dev.productName || ''))
      ) {
        const hasFf60 = hasCollection(dev, ATK_RS6_USAGE_PAGE);
        const hasVendor = (dev.collections || []).some((c) => c.usagePage >= 0xff00);
        if (hasFf60 || (!this.atkRs6Dev && hasVendor)) {
          if (!dev.opened) await dev.open();
          this.atkRs6Dev = dev;
          matchedDevice = 'atk-rs6';
        }
      }
    }
    return matchedDevice;
  }

  private isConnected(): boolean {
    if (this.activeDevice === 'atk-rs6') {
      return Boolean(this.atkRs6Dev?.opened);
    }
    if (this.activeDevice === 'x82-pro-he') {
      return Boolean(this.x82Dev?.opened);
    }
    if (isAulaDevice(this.activeDevice)) {
      return Boolean(this.aulaDev?.opened);
    }
    if (isAula75Device(this.activeDevice)) {
      return Boolean(this.aula75Dev?.opened);
    }
    return Boolean(this.monkaMi03?.opened);
  }

  private async sendAula75Feature(body: Uint8Array<ArrayBuffer>, delayMs = 10): Promise<void> {
    const dev = this.aula75Dev;
    if (!dev?.opened) {
      throw new Error('Bàn phím Aula S75 / F75 chưa được kết nối WebHID. Hãy bấm "Kết nối".');
    }
    try {
      await dev.sendFeatureReport(AULA_75_SINO_REPORT_ID, body);
    } catch {
      await dev.sendReport(AULA_75_SINO_REPORT_ID, body);
    }
    if (delayMs > 0) await sleep(delayMs);
  }

  private async sendAulaHedReport(body63: Uint8Array<ArrayBuffer>, delayMs = 8): Promise<void> {
    const dev = this.aulaDev;
    if (!dev?.opened) {
      throw new Error('Bàn phím Aula WIN 60 HE chưa được kết nối WebHID. Hãy bấm "Kết nối".');
    }
    await dev.sendReport(AULA_HED_REPORT_ID, body63);
    if (delayMs > 0) await sleep(delayMs);
  }

  private buildStatus(): StatusResponse {
    if (this.activeDevice === 'atk-rs6') {
      const connected = Boolean(this.atkRs6Dev?.opened);
      return {
        connected,
        activeDevice: this.activeDevice,
        device: connected && this.atkRs6Dev
          ? {
              vid: `0x${this.atkRs6Dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
              pid: `0x${this.atkRs6Dev.productId.toString(16).toUpperCase().padStart(4, '0')}`,
              manufacturer: 'ATK (WebHID)',
              product: this.atkRs6Dev.productName || 'ATK RS6',
            }
          : null,
        streaming: { active: false, mode: null, fps: 0 },
        lastTimeSync: this.lastTimeSync,
        appVersion: APP_VERSION,
        error: this.lastError,
      };
    }
    if (isAula75Device(this.activeDevice)) {
      const connected = Boolean(this.aula75Dev?.opened);
      return {
        connected,
        activeDevice: this.activeDevice,
        device: connected && this.aula75Dev
          ? {
              vid: `0x${this.aula75Dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
              pid: `0x${this.aula75Dev.productId.toString(16).toUpperCase().padStart(4, '0')}`,
              manufacturer: 'Aula (WebHID)',
              product: this.aula75Dev.productName || 'Aula S75 / F75 Series',
            }
          : null,
        streaming: { active: this.streamingActive, mode: this.streamMode, fps: this.streamFps },
        lastTimeSync: this.lastTimeSync,
        appVersion: APP_VERSION,
        error: this.lastError,
      };
    }
    if (isAulaDevice(this.activeDevice)) {
      const connected = Boolean(this.aulaDev?.opened);
      return {
        connected,
        activeDevice: this.activeDevice,
        device: connected && this.aulaDev
          ? {
              vid: `0x${this.aulaDev.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
              pid: `0x${this.aulaDev.productId.toString(16).toUpperCase().padStart(4, '0')}`,
              manufacturer: 'Aula (WebHID)',
              product: this.aulaDev.productName || 'Aula WIN 60 HE',
            }
          : null,
        streaming: { active: this.streamingActive, mode: this.streamMode, fps: this.streamFps },
        lastTimeSync: this.lastTimeSync,
        appVersion: APP_VERSION,
        error: this.lastError,
      };
    }

    if (this.activeDevice === 'x82-pro-he') {
      const connected = Boolean(this.x82Dev?.opened);
      return {
        connected,
        activeDevice: this.activeDevice,
        device: connected && this.x82Dev
          ? {
              vid: `0x${this.x82Dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
              pid: `0x${this.x82Dev.productId.toString(16).toUpperCase().padStart(4, '0')}`,
              manufacturer: 'Attack Shark / RY5088 (WebHID)',
              product: this.x82Dev.productName || 'Attack Shark X82 Pro HE',
            }
          : null,
        streaming: { active: this.streamingActive, mode: this.streamMode, fps: this.streamFps },
        lastTimeSync: this.lastTimeSync,
        appVersion: APP_VERSION,
        error: this.lastError,
      };
    }

    const connected = Boolean(this.monkaMi03?.opened);
    return {
      connected,
      activeDevice: this.activeDevice,
      device: connected && this.monkaMi03
        ? {
            vid: `0x${this.monkaMi03.vendorId.toString(16).toUpperCase().padStart(4, '0')}`,
            pid: `0x${this.monkaMi03.productId.toString(16).toUpperCase().padStart(4, '0')}`,
            manufacturer: 'SONiX (WebHID)',
            product: this.monkaMi03.productName || 'Monka 3098 Pro v2',
            mi03_path: 'webhid://mi03',
            mi02_path: this.monkaMi02?.opened ? 'webhid://mi02' : null,
          }
        : null,
      streaming: { active: this.streamingActive, mode: this.streamMode, fps: this.streamFps },
      lastTimeSync: this.lastTimeSync,
      appVersion: APP_VERSION,
      error: this.lastError,
    };
  }

  private async sendMonkaFeature(
    pkt64: Uint8Array<ArrayBuffer>,
    sleepMs = 35,
    waitAck = true,
  ): Promise<void> {
    const dev = this.monkaMi03;
    if (!dev?.opened) {
      throw new Error('Bàn phím Monka 3098 Pro v2 chưa được kết nối WebHID. Hãy bấm "Kết nối".');
    }
    await dev.sendFeatureReport(0, pkt64);
    if (sleepMs > 0) await sleep(sleepMs);
    if (!waitAck) return;

    let retried = false;
    for (let i = 0; i < 20; i++) {
      try {
        const view = await dev.receiveFeatureReport(0);
        const ack = normalizeFeatureView(view);
        const status = ack[3]; // index 4 in 65B wire == index 3 in 64B payload
        if (status === 0x01) return;
        if (status === 0xff && !retried) {
          retried = true;
          await sleep(15);
          await dev.sendFeatureReport(0, pkt64);
          if (sleepMs > 0) await sleep(sleepMs);
          continue;
        }
      } catch {
        // Some browsers disallow rapid receiveFeatureReport; wait briefly
      }
      await sleep(10);
    }
  }

  private async sendMonkaSequence(
    packets: Uint8Array<ArrayBuffer>[],
    sleepMs = 35,
    waitAck = true,
  ): Promise<void> {
    for (const pkt of packets) {
      await this.sendMonkaFeature(pkt, sleepMs, waitAck);
    }
  }

  private async sendRyFeature(pkt64: Uint8Array<ArrayBuffer>, delayMs = 12): Promise<void> {
    const dev = this.x82Dev;
    if (!dev?.opened) {
      throw new Error('Bàn phím Attack Shark X82 Pro HE chưa được kết nối WebHID. Hãy bấm "Kết nối".');
    }
    await dev.sendFeatureReport(0, pkt64);
    if (delayMs > 0) await sleep(delayMs);
  }

  private async queryRyFeature(pkt64: Uint8Array<ArrayBuffer>, delayMs = 20): Promise<Uint8Array> {
    await this.sendRyFeature(pkt64, delayMs);
    const dev = this.x82Dev!;
    try {
      const view = await dev.receiveFeatureReport(0);
      return normalizeFeatureView(view);
    } catch {
      return new Uint8Array(0);
    }
  }

  private async probeX82Version(): Promise<void> {
    try {
      const resp = await this.queryRyFeature(buildRyGetVersionPacket(), 20);
      if (resp.length >= 9) {
        // bytes 8,9 in 65B wire == bytes 7,8 in 64B payload
        const ver = resp[7] | (resp[8] << 8);
        if (ver > 0) {
          this.x82TravelScale = travelScaleFromVersion(ver);
          return;
        }
      }
    } catch {
      // Fallback to default 200
    }
    this.x82TravelScale = 200;
  }

  // ---- Public API (matches frontend/src/api/client.ts 1:1) ----

  async getStatus(): Promise<StatusResponse> {
    return this.buildStatus();
  }

  async connect(): Promise<StatusResponse> {
    const hid = getHid();
    if (!hid) {
      const msg =
        'Trình duyệt hiện tại không hỗ trợ WebHID. Hãy mở Shinooz Studio bằng Google Chrome, Microsoft Edge hoặc Brave (hoặc tải bản Desktop Windows/macOS).';
      this.lastError = msg;
      throw new Error(msg);
    }

    const selected = await hid.requestDevice({ filters: ALL_KEYBOARD_FILTERS });
    const allGranted = await hid.getDevices();
    const matchedFromSelected = await this.bindDevicesFromList(selected);
    const matchedFromAll = await this.bindDevicesFromList(allGranted);
    const detected = matchedFromSelected ?? matchedFromAll;
    if (detected && !this.isConnected()) {
      this.activeDevice = detected;
      this.persistConfig({ ...this.config, activeDevice: detected });
    }

    if (!this.isConnected()) {
      const msg =
        'Chưa chọn thiết bị bàn phím trong hộp thoại WebHID. Hãy cắm cáp USB bàn phím (Monka 3098 Pro v2, Attack Shark X82 Pro HE, hoặc Aula WIN 60 HE) và đóng phần mềm driver gốc nếu đang mở.';
      this.lastError = msg;
      throw new Error(msg);
    }

    this.lastError = null;
    if ((this.activeDevice === 'monka-3098' || isAula75TftDevice(this.activeDevice)) && this.config.autoSyncTimeOnConnect) {
      try {
        await this.syncRtc({});
      } catch {
        // Non-fatal
      }
    }
    return this.buildStatus();
  }

  async scanUsb(): Promise<{ devices: ScannedUsbDevice[] }> {
    const hid = getHid();
    if (!hid) return { devices: [] };
    try {
      await hid.requestDevice({ filters: [] });
    } catch {
      // User cancelled picker — still return any previously granted devices
    }
    const granted = await hid.getDevices();
    const grouped = new Map<string, ScannedUsbDevice>();
    for (const dev of granted) {
      const vid = dev.vendorId.toString(16).toUpperCase().padStart(4, '0');
      const pid = dev.productId.toString(16).toUpperCase().padStart(4, '0');
      const key = `${vid}:${pid}`;
      let entry = grouped.get(key);
      if (!entry) {
        entry = {
          vid,
          pid,
          version: '0000',
          manufacturer: 'WebHID',
          product: dev.productName || `USB HID ${vid}:${pid}`,
          vendorUsagePages: [],
          isKeyboard: false,
          isMouse: false,
          isWireless24g: /2\.4g|wireless/i.test(dev.productName || ''),
          interfaceCount: 0,
        };
        grouped.set(key, entry);
      }
      entry.interfaceCount += 1;
      for (const col of dev.collections || []) {
        if (col.usagePage === 0x0001 && col.usage === 0x0006) entry.isKeyboard = true;
        if (col.usagePage === 0x0001 && col.usage === 0x0002) entry.isMouse = true;
        if (col.usagePage >= 0xff00) {
          const hex = col.usagePage.toString(16).toUpperCase().padStart(4, '0');
          if (!entry.vendorUsagePages.includes(hex)) entry.vendorUsagePages.push(hex);
        }
      }
    }
    return { devices: Array.from(grouped.values()) };
  }

  async getConfig(): Promise<AppConfig> {
    return structuredClone(this.config);
  }

  async saveConfig(cfg: AppConfig): Promise<AppConfig> {
    const saved = this.persistConfig(structuredClone(cfg));
    if (saved.activeDevice) {
      this.activeDevice = saved.activeDevice;
    }
    return structuredClone(saved);
  }

  async syncRtc(payload: { customIso?: string; slotId?: number } = {}): Promise<{ ok: boolean; lastTimeSync: string }> {
    const dt = payload.customIso ? new Date(payload.customIso) : new Date();
    if (isAula75Device(this.activeDevice)) {
      const body = buildAula75RtcBody(dt);
      await this.enqueue(() => this.sendAula75Feature(body, 15));
    } else {
      const packets = buildRtcPackets(dt, payload.slotId ?? 1);
      await this.enqueue(() => this.sendMonkaSequence(packets, 35, true));
    }
    this.lastTimeSync = formatNow();
    return { ok: true, lastTimeSync: this.lastTimeSync };
  }

  private async sendAtkRs6Report(payload32: Uint8Array<ArrayBuffer>, delayMs = 1): Promise<void> {
    const dev = this.atkRs6Dev;
    if (!dev?.opened) {
      throw new Error('Bàn phím ATK RS6 / RS6 Air chưa được kết nối WebHID. Hãy bấm "Kết nối".');
    }
    await dev.sendReport(0, payload32);
    if (delayMs > 0) await sleep(delayMs);
  }

  private guardAtkRs6HardwareWrite(): boolean {
    if (this.activeDevice !== 'atk-rs6') return false;
    // Allow virtual preview when no physical ATK RS6 is connected.
    return !this.atkRs6Dev?.opened;
  }

  async saveCustomFlash(colors: Record<string, RgbColor>, brightness: number): Promise<{ ok: boolean }> {
    await this.stopStream();
    if (this.activeDevice === 'atk-rs6') {
      if (!this.atkRs6Dev?.opened) return { ok: true };
      const packets = buildAtkRs6CustomRgbPackets(colors, Math.min(4, Math.max(0, brightness)), true, true);
      await this.enqueue(async () => {
        for (const p of packets) await this.sendAtkRs6Report(p, 2);
      });
      return { ok: true };
    }
    if (isAula75Device(this.activeDevice)) {
      const bodies = buildAula75CustomRgbBodies(colors, Math.min(4, Math.max(0, brightness)), true);
      await this.enqueue(async () => {
        for (const b of bodies) await this.sendAula75Feature(b, 12);
      });
      return { ok: true };
    }
    if (isAulaDevice(this.activeDevice)) {
      const packets = buildHedCustomRgbPackets(colors, 0, Math.min(4, Math.max(0, brightness)), true);
      await this.enqueue(async () => {
        for (const p of packets) await this.sendAulaHedReport(p, 8);
      });
      return { ok: true };
    }
    if (this.activeDevice === 'x82-pro-he') {
      const packets = buildRyUserPicPackets(colors, 0, Math.min(4, Math.max(0, brightness)), true);
      await this.enqueue(async () => {
        for (const p of packets) await this.sendRyFeature(p, 10);
      });
      return { ok: true };
    }
    const packets = buildCustomRgbPackets(colors, this.config.calibration, brightness);
    await this.enqueue(() => this.sendMonkaSequence(packets, 35, true));
    return { ok: true };
  }

  async applyBuiltinMode(payload: {
    mode: number;
    color: RgbColor;
    rainbow: boolean;
    brightness: number;
    speed: number;
    direction: number;
  }): Promise<{ ok: boolean }> {
    await this.stopStream();
    if (this.activeDevice === 'atk-rs6') {
      if (!this.atkRs6Dev?.opened) return { ok: true };
      const pkt = buildAtkRs6ModePacket(
        payload.mode || ATK_RS6_LED_MODE_STATIC,
        payload.color,
        Math.min(4, payload.brightness),
        Math.min(5, payload.speed),
        payload.direction,
      );
      await this.enqueue(() => this.sendAtkRs6Report(pkt, 5));
      return { ok: true };
    }
    if (isAula75Device(this.activeDevice)) {
      const body = buildAula75LightBody(
        payload.mode,
        payload.color,
        Math.min(4, payload.brightness),
        Math.min(4, payload.speed),
        payload.direction,
        payload.rainbow,
      );
      await this.enqueue(() => this.sendAula75Feature(body, 12));
      return { ok: true };
    }
    if (isAulaDevice(this.activeDevice)) {
      const pkt = buildHedLightPacket(
        payload.mode,
        payload.color,
        Math.min(4, payload.brightness),
        Math.min(4, payload.speed),
        payload.direction,
        payload.rainbow,
        payload.mode !== 19,
      );
      await this.enqueue(() => this.sendAulaHedReport(pkt, 10));
      return { ok: true };
    }
    if (this.activeDevice === 'x82-pro-he') {
      const pkt = buildRyLedModePacket(
        payload.mode,
        payload.color,
        payload.rainbow,
        Math.min(4, payload.brightness),
        Math.min(4, payload.speed),
        payload.direction,
      );
      await this.enqueue(() => this.sendRyFeature(pkt, 12));
      return { ok: true };
    }
    const packets = buildBuiltinModePackets(
      payload.mode,
      payload.color,
      payload.rainbow,
      payload.brightness,
      payload.speed,
      payload.direction,
    );
    await this.enqueue(() => this.sendMonkaSequence(packets, 35, true));
    return { ok: true };
  }

  async readbackLeds(): Promise<{ colors: Record<string, RgbColor> }> {
    await this.stopStream();
    if (this.guardAtkRs6HardwareWrite()) {
      return { colors: {} };
    }
    if (isAula75Device(this.activeDevice)) {
      const colors = await this.enqueue(async () => {
        const dev = this.aula75Dev;
        if (!dev?.opened) throw new Error('Bàn phím Aula S75 / F75 chưa được kết nối WebHID.');
        await this.sendAula75Feature(buildAula75ReadCustomRgbBody(), 15);
        try {
          const view = await dev.receiveFeatureReport(AULA_75_SINO_REPORT_ID);
          return parseAula75CustomRgbResponse(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
        } catch {
          return {} as Record<string, RgbColor>;
        }
      });
      return { colors };
    }
    if (this.activeDevice === 'x82-pro-he') {
      const colors: Record<string, RgbColor> = {};
      await this.enqueue(async () => {
        for (let idx = 0; idx < 90; idx++) {
          const resp = await this.queryRyFeature(encodeRyPacket([FEA_CMD_GET_USERPIC, 0, idx], 'bit7'), 5);
          if (resp.length >= 11) {
            colors[String(idx)] = [resp[8], resp[9], resp[10]];
          }
        }
      });
      return { colors };
    }

    const raw = await this.enqueue(async () => {
      const dev = this.monkaMi03;
      if (!dev?.opened) throw new Error('Bàn phím chưa được kết nối.');
      await dev.sendFeatureReport(0, buildMonkaCmdPacket(0x04, 0xf5, 0, 9));
      await sleep(35);
      const chunks = new Uint8Array(9 * PAYLOAD_LEN);
      for (let i = 0; i < 9; i++) {
        const view = await dev.receiveFeatureReport(0);
        chunks.set(normalizeFeatureView(view), i * PAYLOAD_LEN);
        await sleep(5);
      }
      await this.sendMonkaFeature(buildMonkaCmdPacket(0x04, 0x02), 10, true);
      return chunks;
    });

    const parsed = parseReadbackBuffer(raw);
    const out: Record<string, RgbColor> = {};
    for (const [slotStr, rgb] of Object.entries(parsed)) {
      out[slotStr] = invertCalibration(Number(slotStr), rgb, this.config.calibration);
    }
    return { colors: out };
  }

  async testSlot(payload: {
    slot: number | null;
    color: RgbColor;
    bypassCalibration?: boolean;
  }): Promise<{ ok: boolean }> {
    const colors: Record<string, RgbColor> = {};
    if (payload.slot !== null) {
      colors[String(payload.slot)] = payload.color;
    }
    if (this.activeDevice === 'atk-rs6') {
      if (!this.atkRs6Dev?.opened) return { ok: true };
      const packets = buildAtkRs6CustomRgbPackets(colors, 4, true, true);
      await this.enqueue(async () => {
        for (const p of packets) await this.sendAtkRs6Report(p, 1);
      });
      return { ok: true };
    }
    if (isAula75Device(this.activeDevice)) {
      await this.enqueue(() => this.sendAula75Feature(buildAula75StreamBody(colors), 8));
      return { ok: true };
    }
    const packets = buildStreamPackets(
      colors,
      payload.bypassCalibration ? undefined : this.config.calibration,
    );
    await this.enqueue(async () => {
      for (let i = 0; i < packets.length; i++) {
        const isEdge = i === 0 || i === packets.length - 1;
        await this.sendMonkaFeature(packets[i], isEdge ? 4 : 2, isEdge);
      }
    });
    return { ok: true };
  }

  async startStream(payload: {
    frames: Array<Record<string, RgbColor>>;
    delaysMs: number[];
    brightness: number;
    saturation: number;
    blackCutoff: number;
    mode?: string;
  }): Promise<{ ok: boolean }> {
    await this.stopStream();
    if (this.guardAtkRs6HardwareWrite()) {
      this.streamingActive = true;
      this.streamMode = payload.mode || 'web-preview';
      const avgDelay = payload.delaysMs.length
        ? payload.delaysMs.reduce((a, b) => a + b, 0) / payload.delaysMs.length
        : 50;
      this.streamFps = Math.round(1000 / Math.max(16, avgDelay));
      return { ok: true };
    }
    if (!this.isConnected()) {
      throw new Error('Bàn phím chưa được kết nối WebHID.');
    }
    const frames = payload.frames || [];
    if (frames.length === 0) return { ok: true };

    const token = ++this.streamToken;
    this.streamingActive = true;
    this.streamMode = payload.mode || 'gif';

    const avgDelay =
      payload.delaysMs.length > 0
        ? payload.delaysMs.reduce((a, b) => a + b, 0) / payload.delaysMs.length
        : 60;
    this.streamFps = Math.round(1000 / Math.max(16, avgDelay));

    if (this.activeDevice === 'x82-pro-he') {
      await this.enqueue(() =>
        this.sendRyFeature(buildRyLedModePacket(RY_SCREEN_COLOR_MODE, [0, 0, 0], false, 4, 4, 0), 10),
      );
    } else if (this.activeDevice === 'atk-rs6') {
      await this.enqueue(() =>
        this.sendAtkRs6Report(buildAtkRs6ModePacket(ATK_RS6_LED_MODE_CUSTOM, [255, 255, 255], 4), 6),
      );
    }

    void (async () => {
      let frameIdx = 0;
      while (this.streamToken === token && this.streamingActive && this.isConnected()) {
        const frame = frames[frameIdx % frames.length];
        const delayMs = Math.max(20, payload.delaysMs[frameIdx % payload.delaysMs.length] ?? 60);
        const t0 = performance.now();
        try {
          if (this.activeDevice === 'atk-rs6') {
            const pkts = buildAtkRs6CustomRgbPackets(frame, 4, false, true);
            await this.enqueue(async () => {
              for (const p of pkts) await this.sendAtkRs6Report(p, 0);
            });
          } else if (isAula75Device(this.activeDevice)) {
            const body = buildAula75StreamBody(frame);
            await this.enqueue(() => this.sendAula75Feature(body, 4));
          } else if (isAulaDevice(this.activeDevice)) {
            const pkts = buildHedCustomRgbPackets(frame, 0, 4, frameIdx === 0);
            await this.enqueue(async () => {
              for (const p of pkts) await this.sendAulaHedReport(p, 2);
            });
          } else if (this.activeDevice === 'x82-pro-he') {
            const vals = Object.values(frame);
            const avg: RgbColor = vals.length
              ? [
                  Math.round(vals.reduce((s, c) => s + c[0], 0) / vals.length),
                  Math.round(vals.reduce((s, c) => s + c[1], 0) / vals.length),
                  Math.round(vals.reduce((s, c) => s + c[2], 0) / vals.length),
                ]
              : [0, 0, 0];
            await this.enqueue(() => this.sendRyFeature(buildRyScreenColorPacket(avg), 4));
          } else {
            const pkts = buildStreamPackets(
              frame,
              this.config.calibration,
              payload.brightness,
              payload.saturation,
              payload.blackCutoff,
            );
            await this.enqueue(async () => {
              for (let i = 0; i < pkts.length; i++) {
                const isEdge = i === 0 || i === pkts.length - 1;
                await this.sendMonkaFeature(pkts[i], isEdge ? 4 : 2, isEdge);
              }
            });
          }
        } catch {
          this.streamingActive = false;
          break;
        }
        frameIdx++;
        const elapsed = performance.now() - t0;
        if (elapsed < delayMs) {
          await sleep(delayMs - elapsed);
        }
      }
    })();

    return { ok: true };
  }

  async stopStream(): Promise<{ ok: boolean }> {
    this.streamToken++;
    this.streamingActive = false;
    this.streamMode = null;
    this.streamFps = 0;
    return { ok: true };
  }

  async getTftPresets(): Promise<{ presets: TftPreset[] }> {
    return { presets: [] };
  }

  async uploadTft(payload: {
    framesRgbaBase64: string[];
    delaysMs: number[];
    slotId: number;
    byteOrder?: 'LE' | 'BE';
    invertRB?: boolean;
  }): Promise<{ ok: boolean }> {
    if (isAula75Device(this.activeDevice)) {
      if (!this.aula75Dev?.opened) {
        throw new Error('Bàn phím Aula S75 Pro / F75 Max chưa được kết nối WebHID.');
      }
      await this.stopStream();
      const framesRgba = payload.framesRgbaBase64.map(base64ToUint8Array);
      const { buffer } = encodeTftBufferFromRgba(
        framesRgba,
        payload.delaysMs,
        payload.byteOrder ?? 'LE',
        Boolean(payload.invertRB),
      );
      const bodies = buildAula75TftBodies(buffer, framesRgba.length, payload.slotId);
      const total = bodies.length;
      this.tftProgress = {
        uploading: true,
        progress: 0,
        totalBlocks: total,
        currentBlock: 0,
        error: null,
        done: false,
      };
      void this.enqueue(async () => {
        try {
          for (let i = 0; i < total; i++) {
            await this.sendAula75Feature(bodies[i], 6);
            this.tftProgress = {
              uploading: true,
              progress: Math.round(((i + 1) / total) * 100),
              totalBlocks: total,
              currentBlock: i + 1,
              error: null,
              done: false,
            };
          }
          this.tftProgress = {
            uploading: false,
            progress: 100,
            totalBlocks: total,
            currentBlock: total,
            error: null,
            done: true,
          };
        } catch (err) {
          this.tftProgress = {
            uploading: false,
            progress: this.tftProgress.progress,
            totalBlocks: total,
            currentBlock: this.tftProgress.currentBlock,
            error: err instanceof Error ? err.message : String(err),
            done: false,
          };
        }
      });
      return { ok: true };
    }
    if (!this.monkaMi03?.opened) {
      throw new Error('Bàn phím Monka 3098 Pro v2 chưa được kết nối WebHID.');
    }
    if (!this.monkaMi02?.opened) {
      // Prompt user for MI_02 interface (0xFF68) if not yet granted
      const hid = getHid();
      if (hid) {
        const picked = await hid.requestDevice({
          filters: [{ vendorId: MONKA_VID, productId: MONKA_PID, usagePage: MONKA_MI02_USAGE_PAGE }],
        });
        await this.bindDevicesFromList(picked);
      }
    }
    if (!this.monkaMi02?.opened) {
      throw new Error(
        'Chưa mở được cổng MI_02 (UsagePage 0xFF68) để nạp TFT. Hãy chọn thiết bị có UsagePage FF68 trong hộp thoại WebHID.',
      );
    }

    await this.stopStream();
    const framesRgba = payload.framesRgbaBase64.map(base64ToUint8Array);
    const { buffer, blocks } = encodeTftBufferFromRgba(
      framesRgba,
      payload.delaysMs,
      payload.byteOrder ?? 'LE',
      Boolean(payload.invertRB),
    );
    const startPkt = buildTftStartPacket(payload.slotId, blocks);

    this.tftProgress = {
      uploading: true,
      progress: 0,
      totalBlocks: blocks,
      currentBlock: 0,
      error: null,
      done: false,
    };

    void this.enqueue(async () => {
      try {
        await this.sendMonkaFeature(buildMonkaCmdPacket(0x04, 0x18), 35, true);
        await this.sendMonkaFeature(startPkt, 35, true);
        const mi02 = this.monkaMi02!;
        for (let b = 0; b < blocks; b++) {
          const chunk = new Uint8Array(
            buffer.subarray(b * TFT_BLOCK_SIZE, (b + 1) * TFT_BLOCK_SIZE),
          );
          await mi02.sendReport(0, chunk);
          await sleep(18);
          this.tftProgress = {
            uploading: true,
            progress: Math.round(((b + 1) / blocks) * 100),
            totalBlocks: blocks,
            currentBlock: b + 1,
            error: null,
            done: false,
          };
        }
        await this.sendMonkaFeature(buildMonkaCmdPacket(0x04, 0x02), 35, true);
        this.tftProgress = {
          uploading: false,
          progress: 100,
          totalBlocks: blocks,
          currentBlock: blocks,
          error: null,
          done: true,
        };
      } catch (err) {
        this.tftProgress = {
          uploading: false,
          progress: this.tftProgress.progress,
          totalBlocks: blocks,
          currentBlock: this.tftProgress.currentBlock,
          error: err instanceof Error ? err.message : String(err),
          done: false,
        };
      }
    });

    return { ok: true };
  }

  async getTftProgress(): Promise<TftProgressResponse> {
    return { ...this.tftProgress };
  }

  async applyGameMode(settings: GameModeSettings): Promise<{ ok: boolean }> {
    const pkts = buildGameModePackets(settings);
    await this.enqueue(() => this.sendMonkaSequence(pkts, 35, true));
    return { ok: true };
  }

  async getDiagnostics(): Promise<Record<string, unknown>> {
    return {
      mode: 'webhid',
      webHidSupported: isWebHidSupported(),
      activeDevice: this.activeDevice,
      monkaMi03Connected: Boolean(this.monkaMi03?.opened),
      monkaMi02Connected: Boolean(this.monkaMi02?.opened),
      x82Connected: Boolean(this.x82Dev?.opened),
      x82TravelScale: this.x82TravelScale,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    };
  }

  async getMacroStatus(): Promise<MacroEngineStatus> {
    return {
      enabled: Boolean(this.config.macroEngineEnabled),
      recording: this.macroRecording,
      hookActive: false,
      macroCount: this.config.macros?.length ?? 0,
      bindingCount: Object.keys(this.config.macroBindings || {}).length,
      activeRuns: 0,
    };
  }

  async playMacro(_payload: { macroId: string; mode?: MacroBindMode; repeatCount?: number }): Promise<{ ok: boolean }> {
    throw new Error(
      'Chạy Macro hệ thống toàn cục yêu cầu bản Desktop (Windows/macOS) vì trình duyệt không cho phép mô phỏng phím ra ngoài tab web.',
    );
  }

  async stopMacros(): Promise<{ ok: boolean }> {
    return { ok: true };
  }

  async setMacroRecording(active: boolean): Promise<{ ok: boolean; recording: boolean }> {
    this.macroRecording = active;
    return { ok: true, recording: active };
  }

  async getDevices(): Promise<{ activeDevice: DeviceId; devices: DeviceEntry[] }> {
    const devices: DeviceEntry[] = [
      {
        id: 'monka-3098',
        name: 'Monka 3098 Pro v2',
        layout: '98',
        detected: Boolean(this.monkaMi03),
        connected: Boolean(this.monkaMi03?.opened),
        hallEffect: false,
        hasTft: true,
      },
      {
        id: 'x82-pro-he',
        name: 'Attack Shark X82 Pro HE',
        layout: '75_82',
        detected: Boolean(this.x82Dev),
        connected: Boolean(this.x82Dev?.opened),
        hallEffect: true,
        hasTft: false,
      },
      {
        id: 'aula-win60-he',
        name: 'Aula WIN 60 HE',
        layout: '60',
        detected: Boolean(this.aulaDev),
        connected: Boolean(this.aulaDev?.opened),
        hallEffect: true,
        hasTft: false,
      },
      {
        id: 'aula-win60-he-pro',
        name: 'Aula WIN 60 HE Pro',
        layout: '60',
        detected: Boolean(this.aulaDev),
        connected: Boolean(this.aulaDev?.opened),
        hallEffect: true,
        hasTft: false,
      },
      {
        id: 'aula-win60-he-max',
        name: 'Aula WIN 60 HE Max',
        layout: '60',
        detected: Boolean(this.aulaDev),
        connected: Boolean(this.aulaDev?.opened),
        hallEffect: true,
        hasTft: false,
      },
      {
        id: 'aula-win60-he-se',
        name: 'Aula WIN 60 HE SE',
        layout: '60',
        detected: Boolean(this.aulaDev),
        connected: Boolean(this.aulaDev?.opened),
        hallEffect: true,
        hasTft: false,
      },
      {
        id: 'aula-s75-pro',
        name: 'Aula S75 Pro',
        layout: '75_80_tft',
        detected: Boolean(this.aula75Dev),
        connected: Boolean(this.aula75Dev?.opened),
        hallEffect: false,
        hasTft: true,
      },
      {
        id: 'aula-s75',
        name: 'Aula S75',
        layout: '75_80_knob',
        detected: Boolean(this.aula75Dev),
        connected: Boolean(this.aula75Dev?.opened),
        hallEffect: false,
        hasTft: false,
      },
      {
        id: 'aula-f75',
        name: 'Aula F75',
        layout: '75_80_knob',
        detected: Boolean(this.aula75Dev),
        connected: Boolean(this.aula75Dev?.opened),
        hallEffect: false,
        hasTft: false,
      },
      {
        id: 'aula-f75-pro',
        name: 'Aula F75 Pro',
        layout: '75_80_knob',
        detected: Boolean(this.aula75Dev),
        connected: Boolean(this.aula75Dev?.opened),
        hallEffect: false,
        hasTft: false,
      },
      {
        id: 'aula-f75-max',
        name: 'Aula F75 Max',
        layout: '75_80_tft',
        detected: Boolean(this.aula75Dev),
        connected: Boolean(this.aula75Dev?.opened),
        hallEffect: false,
        hasTft: true,
      },
      {
        id: 'atk-rs6',
        name: 'ATK RS6',
        layout: '65% (68 Keys · Hall Effect)',
        detected: Boolean(this.atkRs6Dev),
        connected: Boolean(this.atkRs6Dev?.opened),
        hallEffect: true,
        hasTft: false,
      },
    ];
    return { activeDevice: this.activeDevice, devices };
  }

  async selectDevice(deviceId: DeviceId): Promise<StatusResponse> {
    await this.stopStream();
    this.activeDevice = deviceId;
    this.persistConfig({ ...this.config, activeDevice: deviceId });
    return this.buildStatus();
  }

  async applyHallEffect(
    keys: Array<{
      matrixIndex: number;
      actuationMm: number;
      rtEnabled: boolean;
      rtPressMm: number;
      rtReleaseMm: number;
      topDeadzoneMm: number;
      bottomDeadzoneMm: number;
    }>,
  ): Promise<{ ok: boolean; applied: number; travelScale: number }> {
    if (this.guardAtkRs6HardwareWrite()) {
      return { ok: true, applied: keys.length, travelScale: 100 };
    }
    if (isAulaDevice(this.activeDevice)) {
      await this.enqueue(async () => {
        const deadband: Record<number, [number, number]> = {};
        for (const k of keys) {
          const pkt = buildHedTriggerPacket({
            keyIndices: [k.matrixIndex],
            actuationMm: k.actuationMm,
            rtEnabled: k.rtEnabled,
            rtPressMm: k.rtPressMm,
            rtReleaseMm: k.rtReleaseMm,
          });
          await this.sendAulaHedReport(pkt, 8);
          deadband[k.matrixIndex] = [k.topDeadzoneMm, k.bottomDeadzoneMm];
        }
        for (const p of buildHedDeadbandPackets(deadband)) {
          await this.sendAulaHedReport(p, 8);
        }
      });
      return { ok: true, applied: keys.length, travelScale: 100 };
    }
    await this.enqueue(async () => {
      for (const k of keys) {
        const pkts = buildRyMagnetismPackets({ ...k, scale: this.x82TravelScale });
        for (const p of pkts) await this.sendRyFeature(p, 8);
      }
    });
    return { ok: true, applied: keys.length, travelScale: this.x82TravelScale };
  }

  async applySocd(payload: {
    matrixIndexA: number;
    matrixIndexB: number;
    enable: boolean;
    rtA?: boolean;
    rtB?: boolean;
  }): Promise<{ ok: boolean }> {
    if (this.guardAtkRs6HardwareWrite()) {
      return { ok: true };
    }
    if (isAulaDevice(this.activeDevice)) {
      const pkts = buildHedSocdPackets([[payload.matrixIndexA, payload.matrixIndexB]], payload.enable, 0);
      await this.enqueue(async () => {
        for (const p of pkts) await this.sendAulaHedReport(p, 10);
      });
      return { ok: true };
    }
    const pkts = buildRySocdPackets(payload);
    await this.enqueue(async () => {
      for (const p of pkts) await this.sendRyFeature(p, 10);
    });
    return { ok: true };
  }

  async setPollingRate(hz: number): Promise<{ ok: boolean; hz: number }> {
    if (this.guardAtkRs6HardwareWrite()) {
      return { ok: true, hz };
    }
    if (isAulaDevice(this.activeDevice)) {
      await this.enqueue(() => this.sendAulaHedReport(buildHedPollingRatePacket(hz), 12));
      return { ok: true, hz };
    }
    await this.enqueue(() => this.sendRyFeature(buildRyPollingRatePacket(hz), 12));
    return { ok: true, hz };
  }

  async setHeProfile(profile: number): Promise<{ ok: boolean; profile: number }> {
    if (this.guardAtkRs6HardwareWrite()) {
      return { ok: true, profile };
    }
    if (isAulaDevice(this.activeDevice)) {
      return { ok: true, profile };
    }
    await this.enqueue(() => this.sendRyFeature(buildRyProfilePacket(profile), 12));
    return { ok: true, profile };
  }
}

let singleton: WebHidStudioBackend | null = null;

export function getWebHidBackend(): WebHidStudioBackend {
  if (!singleton) {
    singleton = new WebHidStudioBackend();
  }
  return singleton;
}

export const webBackend = getWebHidBackend();
