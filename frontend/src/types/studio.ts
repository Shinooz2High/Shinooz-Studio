export type Language = 'vi' | 'en';

export type RgbColor = [number, number, number];

export type ChannelOrder = 'RGB' | 'GRB' | 'RBG' | 'BGR' | 'BRG' | 'GBR';

export interface KeyCalibration {
  channelOrder: ChannelOrder;
  gainR: number;
  gainG: number;
  gainB: number;
}

export interface SavedPreset {
  id: string;
  name: string;
  colors: Record<string, RgbColor>;
}

export type MacroMouseButton = 'left' | 'middle' | 'right';
export type MacroBindMode = 'once' | 'repeat' | 'toggle' | 'hold';

export type MacroEvent =
  | { type: 'key_down' | 'key_up'; vk: number; label: string }
  | { type: 'mouse_down' | 'mouse_up'; button: MacroMouseButton }
  | { type: 'delay'; ms: number };

export interface MacroDef {
  id: string;
  name: string;
  events: MacroEvent[];
}

export interface MacroBinding {
  macroId: string;
  vk: number;
  mode: MacroBindMode;
  repeatCount: number;
  enabled: boolean;
}

export interface MacroEngineStatus {
  enabled: boolean;
  recording: boolean;
  hookActive: boolean;
  macroCount: number;
  bindingCount: number;
  activeRuns: number;
}

export type KeyboardLayoutId = '98' | '75_82' | '75_80_knob' | '75_80_tft' | '65' | '60';

export interface KeyboardModelProfile {
  id: string;
  name: string;
  brand: string;
  layout: KeyboardLayoutId;
  vid: string;
  pid: string;
  usagePage: string;
  protocol: string;
  hasTft: boolean;
  builtin?: boolean;
  notes?: string;
  webDriverUrl?: string;
}

export interface ScannedUsbDevice {
  vid: string;
  pid: string;
  version: string;
  manufacturer: string;
  product: string;
  vendorUsagePages: string[];
  isKeyboard: boolean;
  isMouse: boolean;
  isWireless24g: boolean;
  interfaceCount: number;
}

export type DeviceId =
  | 'monka-3098'
  | 'x82-pro-he'
  | 'aula-win60-he'
  | 'aula-win60-he-pro'
  | 'aula-win60-he-max'
  | 'aula-win60-he-se'
  | 'aula-f75'
  | 'aula-f75-pro'
  | 'aula-f75-max'
  | 'aula-s75'
  | 'aula-s75-pro'
  | 'atk-rs6';

export interface DeviceEntry {
  id: DeviceId;
  name: string;
  layout: string;
  detected: boolean;
  connected: boolean;
  hallEffect: boolean;
  hasTft: boolean;
}

export interface HallEffectKeyConfig {
  actuationMm: number;
  rtEnabled: boolean;
  rtPressMm: number;
  rtReleaseMm: number;
  topDeadzoneMm: number;
  bottomDeadzoneMm: number;
}

export interface X82HallEffectConfig {
  pollingRate: number;
  profile: number;
  socdPairs: Array<[string, string]>;
  keys: Record<string, HallEffectKeyConfig>;
}

export interface AppConfig {
  language: Language;
  minimizeToTray: boolean;
  startWithWindows: boolean;
  autoSyncTimeOnConnect: boolean;
  activeModelId?: string;
  models?: KeyboardModelProfile[];
  keyMap: Record<string, number>;
  calibration: Record<string, KeyCalibration>;
  savedPresets: SavedPreset[];
  macroEngineEnabled?: boolean;
  macros?: MacroDef[];
  macroBindings?: Record<string, MacroBinding>;
  activeDevice?: DeviceId;
  x82HallEffect?: X82HallEffectConfig;
}

export interface DeviceInfo {
  vid: number | string;
  pid: number | string;
  manufacturer?: string;
  product?: string;
  version?: number | string;
  mi02_path?: string | null;
  mi03_path?: string | null;
}

export interface StreamingStatus {
  active: boolean;
  mode?: string | null;
  fps?: number;
}

export interface StatusResponse {
  connected: boolean;
  activeDevice?: DeviceId;
  device: DeviceInfo | null;
  streaming: StreamingStatus;
  lastTimeSync: string | null;
  appVersion: string;
  error?: string | null;
}

export interface TftPreset {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  frames: number;
}

export interface TftProgressResponse {
  uploading: boolean;
  progress: number;
  totalBlocks: number;
  currentBlock: number;
  error: string | null;
  done: boolean;
}

export type StudioTabId = 'custom-led' | 'live-gif' | 'tft-rtc' | 'macro' | 'hall-effect' | 'calibration';

export type FitMode = 'cover' | 'contain' | 'stretch';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

export interface GameModeSettings {
  gameMode: boolean;
  disableWin: boolean;
  disableAltTab: boolean;
  disableAltF4: boolean;
  sleepMinutes: number;
  debounce: number;
}
