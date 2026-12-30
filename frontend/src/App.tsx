import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gauge, Monitor, Paintbrush, Play, Wrench, Zap } from 'lucide-react';
import { api } from './api/client';
import { CalibrationTab } from './components/CalibrationTab';
import { CustomLedTab } from './components/CustomLedTab';
import { HallEffectTab } from './components/HallEffectTab';
import { HeaderBar } from './components/HeaderBar';
import { KeyboardStage } from './components/KeyboardStage';
import { LiveEditTool, LiveGifTab } from './components/LiveGifTab';
import { MacroTab } from './components/MacroTab';
import { ModelManagerModal } from './components/ModelManagerModal';
import { SettingsModal } from './components/SettingsModal';
import { TftRtcTab } from './components/TftRtcTab';
import { DEFAULT_KEYBOARD_MODELS, LAYOUT_TEMPLATES } from './data/keyboardModels';
import {
  getDefaultEffectForLayout,
  isEffectForLayout,
  LAYOUT_BADGE_LABELS,
} from './data/layoutLedEffects';
import {
  KeyDef,
  MONKA_3098_KEYS,
  REPAIRED_DEFAULT_SLOTS,
  resolveKeySlot,
} from './data/monka3098Layout';
import { StudioGifItem } from './data/studioGifCatalog';
import { TRANSLATIONS } from './i18n/translations';
import {
  AppConfig,
  DeviceId,
  FitMode,
  GameModeSettings,
  HallEffectKeyConfig,
  KeyCalibration,
  KeyboardModelProfile,
  MacroBinding,
  MacroBindMode,
  MacroDef,
  RgbColor,
  SavedPreset,
  StatusResponse,
  StudioTabId,
  TftPreset,
  TftProgressResponse,
  ToastMessage,
  X82HallEffectConfig,
} from './types/studio';
import { generateProceduralAnimation, ProceduralEffectId } from './utils/color';
import {
  DecodedFrame,
  decodeImageOrGifFile,
  detectFramesContentCrop,
  extractVideoFrames,
  nudgeFrameColors,
  sampleFramesForKeyboard,
} from './utils/mediaDecoder';

function buildDefaultConfig(): AppConfig {
  const keyMap: Record<string, number> = {};
  for (const k of MONKA_3098_KEYS) {
    keyMap[k.id] = k.defaultSlot;
  }
  const calibration: Record<string, KeyCalibration> = {};
  for (const slot of REPAIRED_DEFAULT_SLOTS) {
    calibration[String(slot)] = { channelOrder: 'RGB', gainR: 1, gainG: 1, gainB: 1 };
  }
  return {
    language: 'vi',
    minimizeToTray: true,
    startWithWindows: false,
    autoSyncTimeOnConnect: true,
    activeModelId: 'monka-3098-pro-v2',
    models: DEFAULT_KEYBOARD_MODELS,
    keyMap,
    calibration,
    savedPresets: [],
    macroEngineEnabled: true,
    macros: [],
    macroBindings: {},
  };
}

function buildInitialColors(keyMap: Record<string, number>): Record<string, RgbColor> {
  const map: Record<string, RgbColor> = {};
  for (const k of MONKA_3098_KEYS) {
    const slot = resolveKeySlot(k, keyMap);
    map[String(slot)] = [16, 185, 129];
  }
  return map;
}

const AULA_WIN60_MODEL_IDS = new Set([
  'aula-win60-he',
  'aula-win60-he-pro',
  'aula-win60-he-max',
  'aula-win60-he-se',
]);

const AULA_75_MODEL_IDS = new Set([
  'aula-f75',
  'aula-f75-pro',
  'aula-f75-max',
  'aula-s75',
  'aula-s75-pro',
]);

function isAulaWin60Model(model: KeyboardModelProfile): boolean {
  return AULA_WIN60_MODEL_IDS.has(model.id) || model.protocol.startsWith('aula_win60');
}

function isAula75Model(model: KeyboardModelProfile): boolean {
  return AULA_75_MODEL_IDS.has(model.id) || model.protocol.startsWith('aula_75');
}

function isAtkRs6Model(model: KeyboardModelProfile): boolean {
  return model.id === 'atk-rs6' || model.protocol === 'atk_hub_he';
}

function resolveBackendDeviceId(model: KeyboardModelProfile): DeviceId {
  if (isAtkRs6Model(model)) {
    return 'atk-rs6';
  }
  if (model.id === 'attack-shark-x82-pro-he' || model.protocol === 'ry5088') {
    return 'x82-pro-he';
  }
  if (AULA_WIN60_MODEL_IDS.has(model.id)) {
    return model.id as DeviceId;
  }
  if (AULA_75_MODEL_IDS.has(model.id)) {
    return model.id as DeviceId;
  }
  if (model.protocol === 'aula_75_tft') return 'aula-s75-pro';
  if (model.protocol.startsWith('aula_75')) return 'aula-f75';
  if (model.protocol === 'aula_win60_sayo') return 'aula-win60-he-pro';
  if (model.protocol === 'aula_win60_magnet') return 'aula-win60-he-max';
  if (model.protocol.startsWith('aula_win60')) return 'aula-win60-he';
  return 'monka-3098';
}

function hallEffectSpecForModel(model: KeyboardModelProfile): {
  minActuationMm: number;
  maxActuationMm: number;
  stepMm: number;
} {
  if (isAtkRs6Model(model)) {
    return { minActuationMm: 0.001, maxActuationMm: 3.3, stepMm: 0.01 };
  }
  if (model.id === 'aula-win60-he-max' || model.protocol === 'aula_win60_magnet') {
    return { minActuationMm: 0.01, maxActuationMm: 3.4, stepMm: 0.01 };
  }
  if (model.id === 'aula-win60-he-pro' || model.protocol === 'aula_win60_sayo') {
    return { minActuationMm: 0.04, maxActuationMm: 3.4, stepMm: 0.02 };
  }
  if (model.id === 'aula-win60-he') {
    return { minActuationMm: 0.08, maxActuationMm: 3.4, stepMm: 0.02 };
  }
  if (model.id === 'aula-win60-he-se' || model.protocol === 'aula_win60_hed') {
    return { minActuationMm: 0.1, maxActuationMm: 3.4, stepMm: 0.02 };
  }
  return { minActuationMm: 0.1, maxActuationMm: 3.3, stepMm: 0.05 };
}

export function App() {
  const [config, setConfig] = useState<AppConfig>(buildDefaultConfig);
  const [status, setStatus] = useState<StatusResponse>({
    connected: false,
    device: null,
    streaming: { active: false, mode: null, fps: 0 },
    lastTimeSync: null,
    appVersion: '1.0.0',
  });

  const [activeTab, setActiveTab] = useState<StudioTabId>('custom-led');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [modelsOpen, setModelsOpen] = useState<boolean>(false);
  const [connecting, setConnecting] = useState<boolean>(false);

  const models = useMemo(
    () => (config.models && config.models.length > 0 ? config.models : DEFAULT_KEYBOARD_MODELS),
    [config.models]
  );
  const activeModel = useMemo(
    () => models.find((m) => m.id === config.activeModelId) ?? models[0],
    [models, config.activeModelId]
  );
  const activeLayout = useMemo(
    () => LAYOUT_TEMPLATES[activeModel.layout] ?? LAYOUT_TEMPLATES['98'],
    [activeModel.layout]
  );
  const isX82Active =
    activeModel.id === 'attack-shark-x82-pro-he' || activeModel.protocol === 'ry5088';
  const isAulaWin60Active = isAulaWin60Model(activeModel);
  const isAula75Active = isAula75Model(activeModel);
  const isAtkRs6Active = isAtkRs6Model(activeModel);
  const isHallEffectActive = isX82Active || isAulaWin60Active || isAtkRs6Active;
  const useDirectMatrixSlot = isHallEffectActive || isAula75Active;
  const heSpec = useMemo(() => hallEffectSpecForModel(activeModel), [activeModel]);
  const activeKeyMap = useMemo(
    () => (useDirectMatrixSlot ? {} : config.keyMap),
    [useDirectMatrixSlot, config.keyMap]
  );
  const resolveActiveSlot = useCallback(
    (key: KeyDef) => (useDirectMatrixSlot ? key.defaultSlot : resolveKeySlot(key, config.keyMap)),
    [useDirectMatrixSlot, config.keyMap]
  );
  const [syncingTime, setSyncingTime] = useState<boolean>(false);

  // Per-key color buffer (keyed by string slot "1".."126")
  const [keyColors, setKeyColors] = useState<Record<string, RgbColor>>(() =>
    buildInitialColors(buildDefaultConfig().keyMap)
  );
  const [selectedKeyIds, setSelectedKeyIds] = useState<Set<string>>(() => new Set());
  const [activeColor, setActiveColor] = useState<RgbColor>([0, 225, 255]);
  const [savingFlash, setSavingFlash] = useState<boolean>(false);
  const [applyingBuiltin, setApplyingBuiltin] = useState<boolean>(false);

  // Live GIF / Procedural state (Tab 2)
  const [rawLiveFrames, setRawLiveFrames] = useState<DecodedFrame[]>([]);
  const [liveMediaName, setLiveMediaName] = useState<string | null>(null);
  const [liveOverlayUrl, setLiveOverlayUrl] = useState<string | null>(null);
  const [showLiveOverlay, setShowLiveOverlay] = useState<boolean>(false);
  const [liveSourceCrop, setLiveSourceCrop] = useState<[number, number, number, number] | undefined>(
    undefined
  );
  const [liveDecoding, setLiveDecoding] = useState<boolean>(false);
  const [liveFitMode, setLiveFitMode] = useState<FitMode>('stretch');
  const [liveZoom, setLiveZoom] = useState<number>(1.0);
  const [livePanX, setLivePanX] = useState<number>(0);
  const [livePanY, setLivePanY] = useState<number>(0);
  const [liveBrightness, setLiveBrightness] = useState<number>(100);
  const [liveSaturation, setLiveSaturation] = useState<number>(115);
  const [liveSpeed, setLiveSpeed] = useState<number>(1.0);
  const [liveBlackCutoff, setLiveBlackCutoff] = useState<number>(12);
  const [pauseLivePreview, setPauseLivePreview] = useState<boolean>(false);
  const [x82StreamMode, setX82StreamMode] = useState<'5slot' | '20frame' | '60frame'>('5slot');
  const [activeProcedural, setActiveProcedural] = useState<ProceduralEffectId | null>('rainbowWave');
  const [livePreviewIdx, setLivePreviewIdx] = useState<number>(0);
  // Per-frame manual LED edits for GIF / live effects
  const [liveEditMode, setLiveEditMode] = useState<boolean>(false);
  const [liveEditTool, setLiveEditTool] = useState<LiveEditTool>('paint');
  const [liveEditColor, setLiveEditColor] = useState<RgbColor>([255, 0, 40]);
  const [liveEditAllFrames, setLiveEditAllFrames] = useState<boolean>(false);
  const [liveFrameOverrides, setLiveFrameOverrides] = useState<
    Record<number, Record<string, RgbColor>>
  >({});

  // TFT state (Tab 3)
  const [tftPresets, setTftPresets] = useState<TftPreset[]>([]);
  const [tftStagePreview, setTftStagePreview] = useState<string | null>(null);
  const [tftProgress, setTftProgress] = useState<TftProgressResponse>({
    uploading: false,
    progress: 0,
    totalBlocks: 0,
    currentBlock: 0,
    error: null,
    done: false,
  });

  // Calibration & Slot Mapper state (Tab 4)
  const [probeKeyId, setProbeKeyId] = useState<string | null>('f1');
  const [probeSlot, setProbeSlot] = useState<number>(2);

  // Macro Manager state (Tab 4/5)
  const [selectedMacroKeyId, setSelectedMacroKeyId] = useState<string | null>('del');
  const macroBoundKeyIds = useMemo(
    () => new Set(Object.keys(config.macroBindings || {})),
    [config.macroBindings]
  );

  // Hall Effect (Attack Shark X82 Pro HE) state
  const [applyingHe, setApplyingHe] = useState<boolean>(false);
  const x82HallEffect: X82HallEffectConfig = useMemo(
    () =>
      config.x82HallEffect ?? {
        pollingRate: 8000,
        profile: 0,
        socdPairs: [],
        keys: {},
      },
    [config.x82HallEffect]
  );

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const t = TRANSLATIONS[config.language];

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  // Load initial backend state
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [st, cfg] = await Promise.all([api.getStatus(), api.getConfig()]);
        if (!active) return;
        setStatus(st);
        const startInX82 = st.activeDevice === 'x82-pro-he';
        const startInAula = Boolean(st.activeDevice && AULA_WIN60_MODEL_IDS.has(st.activeDevice));
        setConfig((prev) => ({
          ...prev,
          ...cfg,
          activeModelId: startInX82
            ? 'attack-shark-x82-pro-he'
            : startInAula
            ? st.activeDevice
            : cfg.activeModelId || prev.activeModelId,
          language: cfg.language === 'en' ? 'en' : 'vi',
          keyMap: Object.keys(cfg.keyMap || {}).length ? cfg.keyMap : prev.keyMap,
          calibration: Object.keys(cfg.calibration || {}).length ? cfg.calibration : prev.calibration,
          savedPresets: Array.isArray(cfg.savedPresets) ? cfg.savedPresets : [],
        }));
        if (startInX82 || startInAula) {
          setActiveTab('hall-effect');
        }
      } catch {
        // Backend may still be booting
      }

      try {
        const presetsRes = await api.getTftPresets();
        if (active && Array.isArray(presetsRes.presets)) {
          setTftPresets(presetsRes.presets);
        }
      } catch {
        // Ignore if presets unavailable
      }
    };
    init();

    const interval = window.setInterval(async () => {
      try {
        const st = await api.getStatus();
        if (active) setStatus(st);
      } catch {
        // Ignore transient poll errors
      }
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  // Re-initialize default keyColors when switching active keyboard layout (e.g. Monka 98% <-> X82 75%)
  useEffect(() => {
    const next: Record<string, RgbColor> = {};
    for (const k of activeLayout.keys) {
      next[String(resolveActiveSlot(k))] = [16, 185, 129];
    }
    setKeyColors(next);
    setLiveFrameOverrides({});
  }, [activeModel.id, activeLayout, resolveActiveSlot]);

  // Compute sampled Live frames (either uploaded media or procedural)
  const liveCompiled = useMemo(() => {
    if (rawLiveFrames.length > 0) {
      return sampleFramesForKeyboard(rawLiveFrames, activeLayout.keys, activeKeyMap, {
        fitMode: liveFitMode,
        zoom: liveZoom,
        panX: livePanX,
        panY: livePanY,
        brightness: liveBrightness,
        saturation: liveSaturation,
        blackCutoff: liveBlackCutoff,
        sourceCrop: liveSourceCrop,
        boardWidthU: activeLayout.widthU,
        boardHeightU: activeLayout.heightU,
      });
    }
    if (activeProcedural) {
      return generateProceduralAnimation(
        activeProcedural,
        activeLayout.keys,
        activeKeyMap,
        activeLayout.widthU,
        activeLayout.heightU
      );
    }
    return { frames: [], delaysMs: [] };
  }, [
    rawLiveFrames,
    activeProcedural,
    activeLayout,
    activeKeyMap,
    liveFitMode,
    liveZoom,
    livePanX,
    livePanY,
    liveBrightness,
    liveSaturation,
    liveBlackCutoff,
    liveSourceCrop,
  ]);

  const effectiveLiveFrames = useMemo(() => {
    const overrideKeys = Object.keys(liveFrameOverrides);
    if (overrideKeys.length === 0) return liveCompiled.frames;
    return liveCompiled.frames.map((frame, idx) => {
      const ov = liveFrameOverrides[idx];
      return ov ? { ...frame, ...ov } : frame;
    });
  }, [liveCompiled.frames, liveFrameOverrides]);

  // Animate keyboard preview when on Tab 2 (also sync immediately when scrubbing/editing while paused)
  useEffect(() => {
    if (activeTab !== 'live-gif' || effectiveLiveFrames.length === 0) return;
    const safeIdx = livePreviewIdx % effectiveLiveFrames.length;
    setKeyColors(effectiveLiveFrames[safeIdx]);
    if (pauseLivePreview || effectiveLiveFrames.length <= 1) return;
    const baseDelay = liveCompiled.delaysMs[safeIdx] ?? 50;
    const scaled = Math.max(20, Math.round(baseDelay / Math.max(0.1, liveSpeed)));
    const timer = window.setTimeout(() => {
      setLivePreviewIdx((i) => (i + 1) % effectiveLiveFrames.length);
    }, scaled);
    return () => window.clearTimeout(timer);
  }, [activeTab, pauseLivePreview, livePreviewIdx, effectiveLiveFrames, liveCompiled.delaysMs, liveSpeed]);

  // Auto-switch procedural LED effect whenever the active keyboard layout changes
  useEffect(() => {
    setActiveProcedural((prev) => {
      if (prev && isEffectForLayout(prev, activeModel.layout)) return prev;
      return getDefaultEffectForLayout(activeModel.layout);
    });
    setLivePreviewIdx(0);
  }, [activeModel.layout]);

  // Handlers
  const handleConnect = async () => {
    setConnecting(true);
    try {
      const next = await api.connect();
      setStatus(next);
      // Auto-sync active keyboard model & layout-specific LED effects to the connected device
      if (next.activeDevice) {
        const matched = models.find((m) => resolveBackendDeviceId(m) === next.activeDevice);
        if (matched) {
          if (matched.id !== activeModel.id) {
            setSelectedKeyIds(new Set());
            setConfig((prev) => ({
              ...prev,
              activeModelId: matched.id,
              activeDevice: next.activeDevice,
            }));
          }
          setRawLiveFrames([]);
          setLiveOverlayUrl(null);
          setLiveMediaName(null);
          setLiveSourceCrop(undefined);
          setLiveFrameOverrides({});
          setActiveProcedural(getDefaultEffectForLayout(matched.layout));
          setLivePreviewIdx(0);
          const layoutText = LAYOUT_BADGE_LABELS[matched.layout][config.language];
          pushToast(
            'success',
            config.language === 'vi'
              ? `Đã kết nối ${matched.name} · Hiển thị hiệu ứng LED cho ${layoutText}`
              : `Connected ${matched.name} · Loaded LED effects for ${layoutText}`
          );
        }
      }
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setConnecting(false);
    }
  };

  const handleSyncRtc = async (customIso?: string, slotId?: number) => {
    setSyncingTime(true);
    try {
      const res = await api.syncRtc({ customIso, slotId });
      setStatus((prev) => ({
        ...prev,
        lastTimeSync: res.lastTimeSync ?? new Date().toLocaleTimeString('vi-VN', { hour12: false }),
      }));
      pushToast('success', t.toastRtcSynced);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setSyncingTime(false);
    }
  };

  const persistConfig = async (nextCfg: AppConfig) => {
    setConfig(nextCfg);
    try {
      const saved = await api.saveConfig(nextCfg);
      setConfig(saved);
      pushToast('success', TRANSLATIONS[nextCfg.language].toastConfigSaved);
    } catch (err) {
      pushToast('error', `${TRANSLATIONS[nextCfg.language].errPrefix}${(err as Error).message}`);
    }
  };

  const applyLiveFrameEdit = (slot: number) => {
    const total = effectiveLiveFrames.length;
    if (total === 0) return;
    const safeIdx = livePreviewIdx % total;
    const slotKey = String(slot);

    if (liveEditTool === 'eyedropper') {
      const picked = effectiveLiveFrames[safeIdx]?.[slotKey] ?? [0, 0, 0];
      setLiveEditColor([picked[0], picked[1], picked[2]]);
      setLiveEditTool('paint');
      return;
    }

    const nextColor: RgbColor =
      liveEditTool === 'erase' ? [0, 0, 0] : [liveEditColor[0], liveEditColor[1], liveEditColor[2]];

    setLiveFrameOverrides((prev) => {
      const next = { ...prev };
      if (liveEditAllFrames) {
        for (let i = 0; i < total; i++) {
          next[i] = { ...(next[i] || {}), [slotKey]: nextColor };
        }
      } else {
        next[safeIdx] = { ...(next[safeIdx] || {}), [slotKey]: nextColor };
      }
      return next;
    });
  };

  const handleKeyClick = (key: KeyDef, event: React.MouseEvent) => {
    const slot = resolveActiveSlot(key);
    if (activeTab === 'calibration') {
      setProbeKeyId(key.id);
      setProbeSlot(slot);
      return;
    }

    if (activeTab === 'macro') {
      setSelectedMacroKeyId(key.id);
      return;
    }

    if (activeTab === 'live-gif') {
      if (liveEditMode) {
        applyLiveFrameEdit(slot);
      }
      return;
    }

    if (event.shiftKey) {
      setKeyColors((prev) => ({ ...prev, [String(slot)]: activeColor }));
      setSelectedKeyIds((prev) => new Set(prev).add(key.id));
      return;
    }

    setSelectedKeyIds((prev) => {
      const next = new Set(prev);
      if (event.ctrlKey || event.metaKey) {
        if (next.has(key.id)) next.delete(key.id);
        else next.add(key.id);
      } else {
        if (next.size === 1 && next.has(key.id)) next.clear();
        else {
          next.clear();
          next.add(key.id);
        }
      }
      return next;
    });
  };

  const handleKeyDragEnter = (key: KeyDef) => {
    const slot = resolveActiveSlot(key);
    if (activeTab === 'live-gif' && liveEditMode) {
      if (liveEditTool !== 'eyedropper') {
        applyLiveFrameEdit(slot);
      }
      return;
    }
    if (activeTab !== 'custom-led') return;
    setKeyColors((prev) => ({ ...prev, [String(slot)]: activeColor }));
    setSelectedKeyIds((prev) => new Set(prev).add(key.id));
  };

  const handleSelectGroup = (
    group: 'all' | 'wasd' | 'numpad' | 'frow' | 'arrows' | 'repaired' | 'clear'
  ) => {
    if (group === 'clear') {
      setSelectedKeyIds(new Set());
      return;
    }
    const ids = activeLayout.keys
      .filter((k) => {
        if (group === 'all') return true;
        if (group === 'wasd') return ['w', 'a', 's', 'd'].includes(k.id);
        if (group === 'numpad') return k.group === 'numpad';
        if (group === 'frow') return k.group === 'func';
        if (group === 'arrows') return k.group === 'arrow';
        if (group === 'repaired') return Boolean(k.repairedHint);
        return false;
      })
      .map((k) => k.id);
    setSelectedKeyIds(new Set(ids));
  };

  const handlePaintSelected = (color: RgbColor) => {
    if (selectedKeyIds.size === 0) return;
    setKeyColors((prev) => {
      const next = { ...prev };
      for (const k of activeLayout.keys) {
        if (selectedKeyIds.has(k.id)) {
          next[String(resolveActiveSlot(k))] = color;
        }
      }
      return next;
    });
  };

  const handlePaintAll = (color: RgbColor) => {
    const next: Record<string, RgbColor> = {};
    for (const k of activeLayout.keys) {
      next[String(resolveActiveSlot(k))] = color;
    }
    setKeyColors(next);
  };

  const handleSavePreset = (name: string) => {
    const newPreset: SavedPreset = {
      id: `${Date.now()}`,
      name,
      colors: { ...keyColors },
    };
    const nextCfg: AppConfig = {
      ...config,
      savedPresets: [...config.savedPresets, newPreset],
    };
    persistConfig(nextCfg);
  };

  const handleDeletePreset = (id: string) => {
    const nextCfg: AppConfig = {
      ...config,
      savedPresets: config.savedPresets.filter((p) => p.id !== id),
    };
    persistConfig(nextCfg);
  };

  const handleSaveFlash = async (brightness: number) => {
    setSavingFlash(true);
    try {
      const payloadColors: Record<string, RgbColor> = {};
      for (const k of activeLayout.keys) {
        const sk = String(resolveActiveSlot(k));
        payloadColors[sk] = keyColors[sk] ?? [0, 0, 0];
      }
      await api.saveCustomFlash(payloadColors, brightness);
      pushToast('success', t.toastSavedFlash);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setSavingFlash(false);
    }
  };

  const handleApplyBuiltin = async (payload: {
    mode: number;
    color: RgbColor;
    rainbow: boolean;
    brightness: number;
    speed: number;
    direction: number;
  }) => {
    setApplyingBuiltin(true);
    try {
      await api.applyBuiltinMode(payload);
      pushToast('success', t.toastBuiltinApplied);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setApplyingBuiltin(false);
    }
  };

  const handleLiveUploadFile = async (file: File) => {
    setLiveDecoding(true);
    setActiveProcedural(null);
    setLiveMediaName(file.name);
    setLiveFrameOverrides({});
    try {
      const lower = file.name.toLowerCase();
      const isVideo =
        file.type.startsWith('video/') ||
        lower.endsWith('.mp4') ||
        lower.endsWith('.webm') ||
        lower.endsWith('.mov');
      const frames = isVideo
        ? await extractVideoFrames(file, {
            startSec: 0,
            endSec: 8,
            fps: 15,
            maxFrames: 120,
            targetWidth: 204,
            targetHeight: 63,
          })
        : await decodeImageOrGifFile(file, 300);
      const detectedCrop = detectFramesContentCrop(frames);
      setLiveSourceCrop(detectedCrop);
      setLiveFitMode('stretch');
      setLiveZoom(1.0);
      setLivePanX(0);
      setLivePanY(0);
      setRawLiveFrames(frames);
      setLiveOverlayUrl(frames[0]?.canvas.toDataURL('image/png') ?? null);
      setLivePreviewIdx(0);
      pushToast('success', t.toastAutoFitDone);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setLiveDecoding(false);
    }
  };

  const handleSelectStudioGif = async (item: StudioGifItem) => {
    setLiveDecoding(true);
    setActiveProcedural(null);
    setLiveMediaName(item.file);
    setLiveFrameOverrides({});
    // Apply pre-calibrated 98% crop and alignment for this Studio GIF
    setLiveSourceCrop(item.sourceCrop);
    setLiveFitMode(item.defaultFitMode);
    setLiveZoom(1.0);
    setLivePanX(0);
    setLivePanY(0);
    try {
      const res = await fetch(item.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const file = new File([blob], item.file, { type: 'image/gif' });
      const frames = await decodeImageOrGifFile(file, 300);
      setRawLiveFrames(frames);
      setLiveOverlayUrl(item.url);
      setLivePreviewIdx(0);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setLiveDecoding(false);
    }
  };

  const handleToggleLiveEditMode = (enabled: boolean) => {
    setLiveEditMode(enabled);
    if (enabled) {
      setPauseLivePreview(true);
    }
  };

  const handleNudgeLiveFrames = (dxU: number, dyU: number) => {
    const total = effectiveLiveFrames.length;
    if (total === 0) return;
    const safeIdx = livePreviewIdx % total;
    setLiveFrameOverrides((prev) => {
      const next = { ...prev };
      if (liveEditAllFrames) {
        for (let i = 0; i < total; i++) {
          next[i] = nudgeFrameColors(effectiveLiveFrames[i], activeLayout.keys, activeKeyMap, dxU, dyU);
        }
      } else {
        next[safeIdx] = nudgeFrameColors(
          effectiveLiveFrames[safeIdx],
          activeLayout.keys,
          activeKeyMap,
          dxU,
          dyU
        );
      }
      return next;
    });
  };

  const handleCopyPrevLiveFrame = () => {
    const total = effectiveLiveFrames.length;
    if (total <= 1) return;
    const safeIdx = livePreviewIdx % total;
    const prevIdx = (safeIdx - 1 + total) % total;
    const src = effectiveLiveFrames[prevIdx];
    const cloned: Record<string, RgbColor> = {};
    for (const [k, v] of Object.entries(src)) {
      cloned[k] = [v[0], v[1], v[2]];
    }
    setLiveFrameOverrides((prev) => ({ ...prev, [safeIdx]: cloned }));
  };

  const handleStartLive = async () => {
    if (effectiveLiveFrames.length === 0) return;
    const scaledDelays = liveCompiled.delaysMs.map((d) =>
      Math.max(20, Math.round(d / Math.max(0.1, liveSpeed)))
    );
    try {
      await api.startStream({
        frames: effectiveLiveFrames,
        delaysMs: scaledDelays,
        brightness: liveBrightness,
        saturation: liveSaturation,
        blackCutoff: liveBlackCutoff,
        mode: isX82Active
          ? x82StreamMode === '60frame'
            ? 'x82-60frame'
            : x82StreamMode === '20frame'
            ? 'x82-20frame'
            : 'x82-5slot'
          : activeProcedural || liveMediaName || 'live',
      });
      setStatus((prev) => ({
        ...prev,
        streaming: {
          active: true,
          mode: activeProcedural || liveMediaName || 'live',
          fps: Math.round(1000 / Math.max(20, scaledDelays[0] || 45)),
        },
      }));
      pushToast('success', t.toastLiveStarted);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleApplyCurrentLiveFramePerKey = async () => {
    if (effectiveLiveFrames.length === 0) return;
    const safeIdx = livePreviewIdx % effectiveLiveFrames.length;
    const frame = effectiveLiveFrames[safeIdx];
    const payloadColors: Record<string, RgbColor> = {};
    for (const k of activeLayout.keys) {
      const sk = String(resolveActiveSlot(k));
      payloadColors[sk] = frame[sk] ?? [0, 0, 0];
    }
    setSavingFlash(true);
    try {
      await api.saveCustomFlash(payloadColors, isHallEffectActive ? 4 : 5);
      setStatus((prev) => ({ ...prev, streaming: { active: false, mode: null, fps: 0 } }));
      pushToast(
        'success',
        config.language === 'vi'
          ? `Đã nạp khung #${safeIdx + 1} lên LED từng phím (Tĩnh)`
          : `Applied frame #${safeIdx + 1} per-key (Static)`
      );
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setSavingFlash(false);
    }
  };

  const handleStopLive = async () => {
    try {
      await api.stopStream();
      setStatus((prev) => ({ ...prev, streaming: { active: false, mode: null, fps: 0 } }));
      pushToast('info', t.toastLiveStopped);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const pollTftProgressRef = useRef<number | null>(null);

  const handleUploadTft = async (payload: {
    framesRgbaBase64: string[];
    delaysMs: number[];
    slotId: number;
    byteOrder: 'LE' | 'BE';
    invertRB: boolean;
  }) => {
    if (pollTftProgressRef.current) {
      window.clearInterval(pollTftProgressRef.current);
    }
    setTftProgress({
      uploading: true,
      progress: 2,
      totalBlocks: Math.ceil((payload.framesRgbaBase64.length * 30720 + 256) / 4096),
      currentBlock: 0,
      error: null,
      done: false,
    });

    pollTftProgressRef.current = window.setInterval(async () => {
      try {
        const p = await api.getTftProgress();
        setTftProgress(p);
        if (!p.uploading) {
          if (pollTftProgressRef.current) {
            window.clearInterval(pollTftProgressRef.current);
            pollTftProgressRef.current = null;
          }
          if (p.error) {
            pushToast('error', `${t.errPrefix}${p.error}`);
          } else if (p.done) {
            pushToast('success', t.toastTftDone);
          }
        }
      } catch {
        // Keep polling while upload runs
      }
    }, 250);

    try {
      await api.uploadTft(payload);
      const finalP = await api.getTftProgress();
      setTftProgress(finalP);
      if (!finalP.uploading && pollTftProgressRef.current) {
        window.clearInterval(pollTftProgressRef.current);
        pollTftProgressRef.current = null;
      }
      if (!finalP.error) {
        pushToast('success', t.toastTftDone);
      }
    } catch (err) {
      if (pollTftProgressRef.current) {
        window.clearInterval(pollTftProgressRef.current);
        pollTftProgressRef.current = null;
      }
      setTftProgress((prev) => ({ ...prev, uploading: false, error: (err as Error).message }));
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleTestSlot = async (
    slot: number | null,
    color: RgbColor,
    bypassCalibration: boolean
  ) => {
    try {
      await api.testSlot({ slot, color, bypassCalibration });
      if (slot === -1) {
        handlePaintAll(color);
      } else if (slot === null) {
        handlePaintAll([0, 0, 0]);
      } else {
        const next: Record<string, RgbColor> = {};
        for (const k of activeLayout.keys) {
          const s = resolveActiveSlot(k);
          next[String(s)] = s === slot ? color : [0, 0, 0];
        }
        setKeyColors(next);
      }
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleReadbackLeds = async () => {
    try {
      const res = await api.readbackLeds();
      if (res.colors) {
        setKeyColors((prev) => ({ ...prev, ...res.colors }));
        pushToast('success', t.toastReadbackOk);
      }
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleApplyGameMode = async (settings: GameModeSettings) => {
    try {
      await api.applyGameMode(settings);
      pushToast('success', t.toastGameModeOk);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleExportDiagnostics = async () => {
    try {
      const diag = await api.getDiagnostics();
      const blob = new Blob([JSON.stringify(diag, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'monka-3098-diagnostics.json';
      a.click();
      URL.revokeObjectURL(url);
      pushToast('success', t.toastDiagnosticsOk);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleSaveMacroConfig = (next: {
    macros: MacroDef[];
    macroBindings: Record<string, MacroBinding>;
    macroEngineEnabled: boolean;
  }) => {
    persistConfig({
      ...config,
      macros: next.macros,
      macroBindings: next.macroBindings,
      macroEngineEnabled: next.macroEngineEnabled,
    });
  };

  const handlePlayMacro = async (macroId: string, mode: MacroBindMode, repeatCount: number) => {
    try {
      await api.playMacro({ macroId, mode, repeatCount });
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleStopMacros = async () => {
    try {
      await api.stopMacros();
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleSetMacroRecording = async (active: boolean) => {
    try {
      await api.setMacroRecording(active);
    } catch {
      // Ignore transient errors
    }
  };

  const handleSelectModel = async (modelId: string) => {
    const target = models.find((m) => m.id === modelId);
    if (!target) return;
    const backendDev = resolveBackendDeviceId(target);
    const nextIsHe = backendDev !== 'monka-3098';
    if (!target.hasTft && activeTab === 'tft-rtc') {
      setActiveTab(nextIsHe ? 'hall-effect' : 'custom-led');
    } else if (!nextIsHe && activeTab === 'hall-effect') {
      setActiveTab('custom-led');
    } else if (nextIsHe && activeTab === 'calibration') {
      setActiveTab('hall-effect');
    }
    setSelectedKeyIds(new Set());
    persistConfig({ ...config, activeModelId: modelId, activeDevice: backendDev, models });
    try {
      const nextStatus = await api.selectDevice(backendDev);
      setStatus(nextStatus);
    } catch {
      // Status poll will sync
    }
  };

  const handleSelectHeGroup = (
    group: 'all' | 'wasd' | 'gaming' | 'numrow' | 'arrows' | 'clear'
  ) => {
    if (group === 'clear') {
      setSelectedKeyIds(new Set());
      return;
    }
    const keys = activeLayout.keys;
    if (group === 'all') {
      setSelectedKeyIds(new Set(keys.map((k) => k.id)));
    } else if (group === 'wasd') {
      setSelectedKeyIds(new Set(['w', 'a', 's', 'd']));
    } else if (group === 'gaming') {
      setSelectedKeyIds(new Set(['q', 'w', 'e', 'r', 'a', 's', 'd', 'f', 'lshift', 'space']));
    } else if (group === 'numrow') {
      setSelectedKeyIds(new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']));
    } else if (group === 'arrows') {
      setSelectedKeyIds(new Set(keys.filter((k) => k.group === 'arrow').map((k) => k.id)));
    }
  };

  const handleApplyHallEffect = async (settings: HallEffectKeyConfig) => {
    if (selectedKeyIds.size === 0) return;
    setApplyingHe(true);
    try {
      const payloadKeys: Array<{ matrixIndex: number } & HallEffectKeyConfig> = [];
      const nextKeysMap = { ...x82HallEffect.keys };
      for (const k of activeLayout.keys) {
        if (!selectedKeyIds.has(k.id)) continue;
        payloadKeys.push({ matrixIndex: k.defaultSlot, ...settings });
        nextKeysMap[k.id] = { ...settings };
      }
      await api.applyHallEffect(payloadKeys);
      persistConfig({
        ...config,
        x82HallEffect: { ...x82HallEffect, keys: nextKeysMap },
      });
      pushToast(
        'success',
        config.language === 'vi'
          ? `Đã áp dụng Hall Effect cho ${payloadKeys.length} phím trên ${activeModel.name}`
          : `Applied Hall Effect settings to ${payloadKeys.length} keys on ${activeModel.name}`
      );
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    } finally {
      setApplyingHe(false);
    }
  };

  const handleToggleSocdPair = async (keyA: string, keyB: string, enable: boolean) => {
    const defA = activeLayout.keys.find((k) => k.id === keyA);
    const defB = activeLayout.keys.find((k) => k.id === keyB);
    if (!defA || !defB) return;
    try {
      await api.applySocd({
        matrixIndexA: defA.defaultSlot,
        matrixIndexB: defB.defaultSlot,
        enable,
        rtA: Boolean(x82HallEffect.keys[keyA]?.rtEnabled),
        rtB: Boolean(x82HallEffect.keys[keyB]?.rtEnabled),
      });
      const filtered = x82HallEffect.socdPairs.filter(
        ([x, y]) => !((x === keyA && y === keyB) || (x === keyB && y === keyA))
      );
      const nextPairs: Array<[string, string]> = enable ? [...filtered, [keyA, keyB]] : filtered;
      persistConfig({
        ...config,
        x82HallEffect: { ...x82HallEffect, socdPairs: nextPairs },
      });
      pushToast(
        'success',
        config.language === 'vi'
          ? `SOCD ${keyA.toUpperCase()}↔${keyB.toUpperCase()}: ${enable ? 'Đã bật' : 'Đã tắt'}`
          : `SOCD ${keyA.toUpperCase()}↔${keyB.toUpperCase()}: ${enable ? 'ON' : 'OFF'}`
      );
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleChangePollingRate = async (hz: number) => {
    try {
      await api.setPollingRate(hz);
      persistConfig({ ...config, x82HallEffect: { ...x82HallEffect, pollingRate: hz } });
      pushToast('success', `Polling Rate: ${hz} Hz`);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleChangeHeProfile = async (profile: number) => {
    try {
      await api.setHeProfile(profile);
      persistConfig({ ...config, x82HallEffect: { ...x82HallEffect, profile } });
      pushToast('success', `Profile P${profile + 1}`);
    } catch (err) {
      pushToast('error', `${t.errPrefix}${(err as Error).message}`);
    }
  };

  const handleSaveModel = (model: KeyboardModelProfile) => {
    const exists = models.some((m) => m.id === model.id);
    const nextModels = exists ? models.map((m) => (m.id === model.id ? model : m)) : [...models, model];
    persistConfig({ ...config, models: nextModels, activeModelId: model.id });
  };

  const handleDeleteModel = (modelId: string) => {
    const nextModels = models.filter((m) => m.id !== modelId || m.builtin);
    const nextActive = config.activeModelId === modelId ? nextModels[0]?.id || 'monka-3098-pro-v2' : config.activeModelId;
    persistConfig({ ...config, models: nextModels, activeModelId: nextActive });
  };

  const tabs: Array<{ id: StudioTabId; label: string; icon: React.ReactNode }> = [
    ...(isHallEffectActive
      ? [
          {
            id: 'hall-effect' as StudioTabId,
            label: config.language === 'vi' ? 'Hall Effect & Rapid Trigger' : 'Hall Effect & RT',
            icon: <Gauge className="h-4 w-4" />,
          },
        ]
      : []),
    { id: 'custom-led', label: t.tabCustomLed, icon: <Paintbrush className="h-4 w-4" /> },
    { id: 'live-gif', label: t.tabLiveGif, icon: <Play className="h-4 w-4" /> },
    ...(activeModel.hasTft
      ? [{ id: 'tft-rtc' as StudioTabId, label: t.tabTftRtc, icon: <Monitor className="h-4 w-4" /> }]
      : []),
    { id: 'macro', label: t.tabMacro, icon: <Zap className="h-4 w-4" /> },
    ...(!isHallEffectActive
      ? [{ id: 'calibration' as StudioTabId, label: t.tabCalibration, icon: <Wrench className="h-4 w-4" /> }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#111113] text-zinc-100">
      <HeaderBar
        lang={config.language}
        status={status}
        models={models}
        activeModel={activeModel}
        connecting={connecting}
        syncingTime={syncingTime}
        onSelectModel={handleSelectModel}
        onOpenModels={() => setModelsOpen(true)}
        onConnect={handleConnect}
        onSyncTime={() => handleSyncRtc(undefined, 1)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        {/* Interactive Dynamic Keyboard Stage */}
        <KeyboardStage
          lang={config.language}
          activeTab={activeTab}
          modelName={activeModel.name}
          layout={activeLayout}
          keyMap={config.keyMap}
          keyColors={keyColors}
          selectedKeyIds={selectedKeyIds}
          activeProbeKeyId={activeTab === 'calibration' ? probeKeyId : null}
          activeProbeSlot={activeTab === 'calibration' ? probeSlot : null}
          activeMacroKeyId={activeTab === 'macro' ? selectedMacroKeyId : null}
          macroBoundKeyIds={macroBoundKeyIds}
          heConfig={x82HallEffect}
          useDirectMatrixSlot={useDirectMatrixSlot}
          tftPreviewDataUrl={tftStagePreview}
          liveOverlayImageUrl={liveOverlayUrl}
          showLiveOverlay={showLiveOverlay}
          liveEditMode={liveEditMode}
          liveFitMode={liveFitMode}
          liveZoom={liveZoom}
          livePanX={livePanX}
          livePanY={livePanY}
          onChangeLivePan={(px, py) => {
            setLivePanX(px);
            setLivePanY(py);
          }}
          onChangeLiveZoom={setLiveZoom}
          onKeyClick={handleKeyClick}
          onKeyDragEnter={handleKeyDragEnter}
          onTftClick={() => setActiveTab('tft-rtc')}
        />

        {/* Studio Navigation Tabs */}
        <nav className="flex flex-wrap gap-2 rounded-2xl border border-[#27272a] bg-[#18181c] p-1.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-1 min-w-[170px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-gradient-to-r from-emerald-500/20 via-cyan-500/15 to-violet-500/20 text-white ring-1 ring-emerald-500/40 shadow-sm'
                    : 'text-zinc-400 hover:bg-[#111113] hover:text-zinc-200'
                }`}
              >
                <span className={active ? 'text-emerald-400' : 'text-zinc-500'}>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Tab Workspace */}
        {activeTab === 'hall-effect' && isHallEffectActive && (
          <HallEffectTab
            lang={config.language}
            deviceName={activeModel.name}
            layoutKeys={activeLayout.keys}
            minActuationMm={heSpec.minActuationMm}
            maxActuationMm={heSpec.maxActuationMm}
            stepMm={heSpec.stepMm}
            selectedKeyIds={selectedKeyIds}
            heConfig={x82HallEffect}
            applying={applyingHe}
            onSelectGroup={handleSelectHeGroup}
            onApplyToSelected={handleApplyHallEffect}
            onToggleSocdPair={handleToggleSocdPair}
            onChangePollingRate={handleChangePollingRate}
            onChangeProfile={handleChangeHeProfile}
          />
        )}

        {activeTab === 'custom-led' && (
          <CustomLedTab
            lang={config.language}
            activeLayoutId={activeModel.layout}
            isX82={isHallEffectActive}
            layoutKeys={activeLayout.keys}
            boardWidthU={activeLayout.widthU}
            boardHeightU={activeLayout.heightU}
            keyMap={config.keyMap}
            keyColors={keyColors}
            selectedKeyIds={selectedKeyIds}
            activeColor={activeColor}
            savedPresets={config.savedPresets}
            savingFlash={savingFlash}
            applyingBuiltin={applyingBuiltin}
            onChangeActiveColor={setActiveColor}
            onSelectGroup={handleSelectGroup}
            onPaintSelected={handlePaintSelected}
            onPaintAll={handlePaintAll}
            onApplyGradient={(gradColors) => setKeyColors(gradColors)}
            onSavePreset={handleSavePreset}
            onLoadPreset={(preset) => {
              const vals = Object.values(preset.colors);
              const isSolid =
                vals.length > 0 &&
                vals.every(
                  (c) => c[0] === vals[0][0] && c[1] === vals[0][1] && c[2] === vals[0][2]
                );
              if (isSolid) {
                handlePaintAll(vals[0]);
              } else {
                setKeyColors(preset.colors);
              }
            }}
            onDeletePreset={handleDeletePreset}
            onSaveFlash={handleSaveFlash}
            onApplyBuiltinMode={handleApplyBuiltin}
            onLaunchLayoutEffect={(effectId) => {
              setRawLiveFrames([]);
              setLiveOverlayUrl(null);
              setLiveMediaName(null);
              setLiveSourceCrop(undefined);
              setLiveFrameOverrides({});
              setActiveProcedural(effectId);
              setLivePreviewIdx(0);
              setActiveTab('live-gif');
            }}
          />
        )}

        {activeTab === 'live-gif' && (
          <LiveGifTab
            lang={config.language}
            activeLayoutId={activeModel.layout}
            isX82={isX82Active}
            streamingActive={status.streaming.active}
            fitMode={liveFitMode}
            zoom={liveZoom}
            brightness={liveBrightness}
            saturation={liveSaturation}
            speed={liveSpeed}
            blackCutoff={liveBlackCutoff}
            pausePreview={pauseLivePreview}
            showOverlay={showLiveOverlay}
            decoding={liveDecoding}
            mediaName={liveMediaName}
            frameCount={effectiveLiveFrames.length}
            currentFrameIdx={livePreviewIdx}
            editedFrameCount={Object.keys(liveFrameOverrides).length}
            editMode={liveEditMode}
            editTool={liveEditTool}
            editColor={liveEditColor}
            editAllFrames={liveEditAllFrames}
            activeProcedural={activeProcedural}
            onUploadFile={handleLiveUploadFile}
            onSelectStudioGif={handleSelectStudioGif}
            onSelectProcedural={(effect) => {
              setRawLiveFrames([]);
              setLiveOverlayUrl(null);
              setLiveMediaName(null);
              setLiveSourceCrop(undefined);
              setLiveFrameOverrides({});
              setActiveProcedural(effect);
              setLivePreviewIdx(0);
            }}
            onChangeFitMode={setLiveFitMode}
            onChangeZoom={setLiveZoom}
            onResetCrop={() => {
              setLiveFitMode('stretch');
              setLiveZoom(1);
              setLivePanX(0);
              setLivePanY(0);
            }}
            onChangeBrightness={setLiveBrightness}
            onChangeSaturation={setLiveSaturation}
            onChangeSpeed={setLiveSpeed}
            onChangeBlackCutoff={setLiveBlackCutoff}
            onTogglePausePreview={setPauseLivePreview}
            onToggleShowOverlay={setShowLiveOverlay}
            onToggleEditMode={handleToggleLiveEditMode}
            onChangeEditTool={setLiveEditTool}
            onChangeEditColor={setLiveEditColor}
            onToggleEditAllFrames={setLiveEditAllFrames}
            onChangeFrameIdx={(idx) => {
              setPauseLivePreview(true);
              setLivePreviewIdx(idx);
            }}
            onNudgeFrames={handleNudgeLiveFrames}
            onCopyPrevFrame={handleCopyPrevLiveFrame}
            onResetEdits={() => setLiveFrameOverrides({})}
            onStartLive={handleStartLive}
            onStopLive={handleStopLive}
            onApplyCurrentFramePerKey={handleApplyCurrentLiveFramePerKey}
            applyingPerKeyFrame={savingFlash}
            x82StreamMode={x82StreamMode}
            onChangeX82StreamMode={setX82StreamMode}
          />
        )}

        {activeTab === 'tft-rtc' && (
          <TftRtcTab
            lang={config.language}
            lastTimeSync={status.lastTimeSync}
            autoSyncOnConnect={config.autoSyncTimeOnConnect}
            tftPresets={tftPresets}
            tftProgress={tftProgress}
            syncingTime={syncingTime}
            onSyncRtc={handleSyncRtc}
            onToggleAutoSync={(val) => {
              const next = { ...config, autoSyncTimeOnConnect: val };
              persistConfig(next);
            }}
            onUploadTft={handleUploadTft}
            onUpdateStagePreview={setTftStagePreview}
          />
        )}

        {activeTab === 'macro' && (
          <MacroTab
            lang={config.language}
            macros={config.macros || []}
            macroBindings={config.macroBindings || {}}
            macroEngineEnabled={config.macroEngineEnabled ?? true}
            selectedMacroKeyId={selectedMacroKeyId}
            onSelectMacroKeyId={setSelectedMacroKeyId}
            onSaveMacroConfig={handleSaveMacroConfig}
            onPlayMacro={handlePlayMacro}
            onStopMacros={handleStopMacros}
            onSetRecording={handleSetMacroRecording}
          />
        )}

        {activeTab === 'calibration' && (
          <CalibrationTab
            lang={config.language}
            keyMap={config.keyMap}
            calibration={config.calibration}
            probeKeyId={probeKeyId}
            probeSlot={probeSlot}
            onChangeProbeSlot={setProbeSlot}
            onAssignSlotToKey={(keyId, slot) => {
              setConfig((prev) => ({
                ...prev,
                keyMap: { ...prev.keyMap, [keyId]: slot },
              }));
            }}
            onUpdateCalibration={(slotKey, calib) => {
              setConfig((prev) => ({
                ...prev,
                calibration: { ...prev.calibration, [slotKey]: calib },
              }));
            }}
            onBatchUpdateCalibration={async (updates, autoTestWhite) => {
              const nextCfg: AppConfig = {
                ...config,
                calibration: { ...config.calibration, ...updates },
              };
              await persistConfig(nextCfg);
              if (autoTestWhite) {
                try {
                  await api.testSlot({ slot: -1, color: [255, 255, 255], bypassCalibration: false });
                } catch (err) {
                  pushToast('error', `${t.errPrefix}${(err as Error).message}`);
                }
              }
            }}
            onRemoveCalibration={(slotKey) => {
              setConfig((prev) => {
                const nextCalib = { ...prev.calibration };
                delete nextCalib[slotKey];
                return { ...prev, calibration: nextCalib };
              });
            }}
            onSaveConfig={() => persistConfig(config)}
            onTestSlot={handleTestSlot}
            onReadbackLeds={handleReadbackLeds}
            onApplyGameMode={handleApplyGameMode}
          />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onChangeConfig={setConfig}
        onSaveConfig={persistConfig}
        onExportDiagnostics={handleExportDiagnostics}
      />

      <ModelManagerModal
        open={modelsOpen}
        lang={config.language}
        models={models}
        activeModelId={activeModel.id}
        onClose={() => setModelsOpen(false)}
        onSelectModel={handleSelectModel}
        onSaveModel={handleSaveModel}
        onDeleteModel={handleDeleteModel}
      />

      {/* Toast Stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
              toast.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                : toast.type === 'info'
                ? 'border-cyan-500/40 bg-cyan-950/90 text-cyan-200'
                : 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
