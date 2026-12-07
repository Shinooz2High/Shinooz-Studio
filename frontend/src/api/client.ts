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

export const api = {
  getStatus(): Promise<StatusResponse> {
    return requestJson<StatusResponse>('/api/status');
  },

  connect(): Promise<StatusResponse> {
    return requestJson<StatusResponse>('/api/connect', { method: 'POST', body: '{}' });
  },

  scanUsb(): Promise<{ devices: ScannedUsbDevice[] }> {
    return requestJson<{ devices: ScannedUsbDevice[] }>('/api/usb/scan');
  },

  getConfig(): Promise<AppConfig> {
    return requestJson<AppConfig>('/api/config');
  },

  saveConfig(config: AppConfig): Promise<AppConfig> {
    return requestJson<AppConfig>('/api/config', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  syncRtc(payload: { customIso?: string; slotId?: number } = {}): Promise<{ ok?: boolean; lastTimeSync?: string }> {
    return requestJson('/api/rtc/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  saveCustomFlash(colors: Record<string, RgbColor>, brightness: number): Promise<{ ok?: boolean }> {
    return requestJson('/api/led/save-custom-flash', {
      method: 'POST',
      body: JSON.stringify({ colors, brightness }),
    });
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
    return requestJson('/api/led/builtin-mode', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  readbackLeds(): Promise<{ colors: Record<string, RgbColor> }> {
    return requestJson('/api/led/readback', {
      method: 'POST',
      body: '{}',
    });
  },

  testSlot(payload: {
    slot: number | null;
    color: RgbColor;
    bypassCalibration?: boolean;
  }): Promise<{ ok?: boolean }> {
    return requestJson('/api/led/test-slot', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  startStream(payload: {
    frames: Array<Record<string, RgbColor>>;
    delaysMs: number[];
    brightness: number;
    saturation: number;
    blackCutoff: number;
    mode?: string;
  }): Promise<{ ok?: boolean }> {
    return requestJson('/api/stream/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  stopStream(): Promise<{ ok?: boolean }> {
    return requestJson('/api/stream/stop', {
      method: 'POST',
      body: '{}',
    });
  },

  getTftPresets(): Promise<{ presets: TftPreset[] }> {
    return requestJson('/api/tft/presets');
  },

  uploadTft(payload: {
    framesRgbaBase64: string[];
    delaysMs: number[];
    slotId: number;
    byteOrder?: 'LE' | 'BE';
    invertRB?: boolean;
  }): Promise<{ ok?: boolean }> {
    return requestJson('/api/tft/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getTftProgress(): Promise<TftProgressResponse> {
    return requestJson('/api/tft/progress');
  },

  applyGameMode(settings: GameModeSettings): Promise<{ ok?: boolean }> {
    return requestJson('/api/system/game-mode', {
      method: 'POST',
      body: JSON.stringify(settings),
    });
  },

  getDiagnostics(): Promise<Record<string, unknown>> {
    return requestJson('/api/diagnostics');
  },

  getMacroStatus(): Promise<MacroEngineStatus> {
    return requestJson<MacroEngineStatus>('/api/macros/status');
  },

  playMacro(payload: {
    macroId: string;
    mode?: MacroBindMode;
    repeatCount?: number;
  }): Promise<{ ok?: boolean }> {
    return requestJson('/api/macros/play', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  stopMacros(): Promise<{ ok?: boolean }> {
    return requestJson('/api/macros/stop', {
      method: 'POST',
      body: '{}',
    });
  },

  setMacroRecording(active: boolean): Promise<{ ok?: boolean; recording?: boolean }> {
    return requestJson('/api/macros/recording', {
      method: 'POST',
      body: JSON.stringify({ active }),
    });
  },

  getDevices(): Promise<{ activeDevice: DeviceId; devices: DeviceEntry[] }> {
    return requestJson('/api/devices');
  },

  selectDevice(deviceId: DeviceId): Promise<StatusResponse> {
    return requestJson<StatusResponse>('/api/device/select', {
      method: 'POST',
      body: JSON.stringify({ deviceId }),
    });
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
    return requestJson('/api/he/apply', {
      method: 'POST',
      body: JSON.stringify({ keys }),
    });
  },

  applySocd(payload: {
    matrixIndexA: number;
    matrixIndexB: number;
    enable: boolean;
    rtA?: boolean;
    rtB?: boolean;
  }): Promise<{ ok?: boolean }> {
    return requestJson('/api/he/socd', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  setPollingRate(hz: number): Promise<{ ok?: boolean; hz?: number }> {
    return requestJson('/api/he/polling-rate', {
      method: 'POST',
      body: JSON.stringify({ hz }),
    });
  },

  setHeProfile(profile: number): Promise<{ ok?: boolean; profile?: number }> {
    return requestJson('/api/he/profile', {
      method: 'POST',
      body: JSON.stringify({ profile }),
    });
  },
};
