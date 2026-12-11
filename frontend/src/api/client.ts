import {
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
import { isWebHidSupported, webBackend } from '../webhid/webBackend';

export { isWebHidSupported };

type RuntimeMode = 'desktop' | 'web';

function detectInitialMode(): RuntimeMode | null {
  if (import.meta.env.VITE_WEB_MODE === 'true') return 'web';
  if (typeof window === 'undefined') return 'desktop';
  const host = window.location.hostname;
  if (
    host.endsWith('.github.io') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.pages.dev')
  ) {
    return 'web';
  }
  return null;
}

let resolvedMode: RuntimeMode | null = detectInitialMode();
let probePromise: Promise<RuntimeMode> | null = null;

export function isWebMode(): boolean {
  return resolvedMode === 'web';
}

async function ensureMode(): Promise<RuntimeMode> {
  if (resolvedMode) return resolvedMode;
  if (!probePromise) {
    probePromise = (async () => {
      try {
        const res = await fetch('/api/status', { cache: 'no-store' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          resolvedMode = 'desktop';
          return 'desktop';
        }
      } catch {
        // Local Python server not running -> use WebHID mode
      }
      resolvedMode = 'web';
      return 'web';
    })();
  }
  return probePromise;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const rawText = await res.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { detail: rawText };
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; detail?: string; message?: string } | null;
    const msg = errObj?.error || errObj?.detail || errObj?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }

  return parsed as T;
}

async function route<T>(desktopFn: () => Promise<T>, webFn: () => Promise<T>): Promise<T> {
  const mode = await ensureMode();
  return mode === 'web' ? webFn() : desktopFn();
}

export const api = {
  getStatus(): Promise<StatusResponse> {
    return route(
      () => requestJson<StatusResponse>('/api/status'),
      () => webBackend.getStatus(),
    );
  },

  connect(): Promise<StatusResponse> {
    // Note: WebHID requestDevice() MUST be called synchronously inside a user gesture
    // when already known to be in web mode.
    if (resolvedMode === 'web') {
      return webBackend.connect();
    }
    return route(
      () => requestJson<StatusResponse>('/api/connect', { method: 'POST', body: '{}' }),
      () => webBackend.connect(),
    );
  },

  scanUsb(): Promise<{ devices: ScannedUsbDevice[] }> {
    return route(
      () => requestJson<{ devices: ScannedUsbDevice[] }>('/api/usb/scan'),
      () => webBackend.scanUsb(),
    );
  },

  getConfig(): Promise<AppConfig> {
    return route(
      () => requestJson<AppConfig>('/api/config'),
      () => webBackend.getConfig(),
    );
  },

  saveConfig(config: AppConfig): Promise<AppConfig> {
    return route(
      () =>
        requestJson<AppConfig>('/api/config', {
          method: 'POST',
          body: JSON.stringify(config),
        }),
      () => webBackend.saveConfig(config),
    );
  },

  syncRtc(payload: { customIso?: string; slotId?: number } = {}): Promise<{ ok?: boolean; lastTimeSync?: string }> {
    return route(
      () =>
        requestJson('/api/rtc/sync', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.syncRtc(payload),
    );
  },

  saveCustomFlash(colors: Record<string, RgbColor>, brightness: number): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/led/save-custom-flash', {
          method: 'POST',
          body: JSON.stringify({ colors, brightness }),
        }),
      () => webBackend.saveCustomFlash(colors, brightness),
    );
  },

  applyBuiltinMode(payload: {
    mode: number;
    color: RgbColor;
    rainbow: boolean;
    brightness: number;
    speed: number;
    direction: number;
    sleepMinutes?: number;
  }): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/led/builtin-mode', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.applyBuiltinMode(payload),
    );
  },

  readbackLeds(): Promise<{ colors: Record<string, RgbColor> }> {
    return route(
      () =>
        requestJson('/api/led/readback', {
          method: 'POST',
          body: '{}',
        }),
      () => webBackend.readbackLeds(),
    );
  },

  testSlot(payload: {
    slot: number | null;
    color: RgbColor;
    bypassCalibration?: boolean;
  }): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/led/test-slot', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.testSlot(payload),
    );
  },

  startStream(payload: {
    frames: Array<Record<string, RgbColor>>;
    delaysMs: number[];
    brightness: number;
    saturation: number;
    blackCutoff: number;
    mode?: string;
  }): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/stream/start', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.startStream(payload),
    );
  },

  stopStream(): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/stream/stop', {
          method: 'POST',
          body: '{}',
        }),
      () => webBackend.stopStream(),
    );
  },

  getTftPresets(): Promise<{ presets: TftPreset[] }> {
    return route(
      () => requestJson('/api/tft/presets'),
      () => webBackend.getTftPresets(),
    );
  },

  uploadTft(payload: {
    framesRgbaBase64: string[];
    delaysMs: number[];
    slotId: number;
    byteOrder?: 'LE' | 'BE';
    invertRB?: boolean;
  }): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/tft/upload', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.uploadTft(payload),
    );
  },

  getTftProgress(): Promise<TftProgressResponse> {
    return route(
      () => requestJson('/api/tft/progress'),
      () => webBackend.getTftProgress(),
    );
  },

  applyGameMode(settings: GameModeSettings): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/system/game-mode', {
          method: 'POST',
          body: JSON.stringify(settings),
        }),
      () => webBackend.applyGameMode(settings),
    );
  },

  getDiagnostics(): Promise<Record<string, unknown>> {
    return route(
      () => requestJson('/api/diagnostics'),
      () => webBackend.getDiagnostics(),
    );
  },

  getMacroStatus(): Promise<MacroEngineStatus> {
    return route(
      () => requestJson<MacroEngineStatus>('/api/macros/status'),
      () => webBackend.getMacroStatus(),
    );
  },

  playMacro(payload: {
    macroId: string;
    mode?: MacroBindMode;
    repeatCount?: number;
  }): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/macros/play', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.playMacro(payload),
    );
  },

  stopMacros(): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/macros/stop', {
          method: 'POST',
          body: '{}',
        }),
      () => webBackend.stopMacros(),
    );
  },

  setMacroRecording(active: boolean): Promise<{ ok?: boolean; recording?: boolean }> {
    return route(
      () =>
        requestJson('/api/macros/recording', {
          method: 'POST',
          body: JSON.stringify({ active }),
        }),
      () => webBackend.setMacroRecording(active),
    );
  },

  getDevices(): Promise<{ activeDevice: DeviceId; devices: DeviceEntry[] }> {
    return route(
      () => requestJson('/api/devices'),
      () => webBackend.getDevices(),
    );
  },

  selectDevice(deviceId: DeviceId): Promise<StatusResponse> {
    return route(
      () =>
        requestJson<StatusResponse>('/api/device/select', {
          method: 'POST',
          body: JSON.stringify({ deviceId }),
        }),
      () => webBackend.selectDevice(deviceId),
    );
  },

  applyHallEffect(keys: Array<{
    matrixIndex: number;
    actuationMm: number;
    rtEnabled: boolean;
    rtPressMm: number;
    rtReleaseMm: number;
    topDeadzoneMm: number;
    bottomDeadzoneMm: number;
  }>): Promise<{ ok?: boolean; applied?: number; travelScale?: number }> {
    return route(
      () =>
        requestJson('/api/he/apply', {
          method: 'POST',
          body: JSON.stringify({ keys }),
        }),
      () => webBackend.applyHallEffect(keys),
    );
  },

  applySocd(payload: {
    matrixIndexA: number;
    matrixIndexB: number;
    enable: boolean;
    rtA?: boolean;
    rtB?: boolean;
  }): Promise<{ ok?: boolean }> {
    return route(
      () =>
        requestJson('/api/he/socd', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => webBackend.applySocd(payload),
    );
  },

  setPollingRate(hz: number): Promise<{ ok?: boolean; hz?: number }> {
    return route(
      () =>
        requestJson('/api/he/polling-rate', {
          method: 'POST',
          body: JSON.stringify({ hz }),
        }),
      () => webBackend.setPollingRate(hz),
    );
  },

  setHeProfile(profile: number): Promise<{ ok?: boolean; profile?: number }> {
    return route(
      () =>
        requestJson('/api/he/profile', {
          method: 'POST',
          body: JSON.stringify({ profile }),
        }),
      () => webBackend.setHeProfile(profile),
    );
  },
};
