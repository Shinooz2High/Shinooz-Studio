import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Clock,
  Download,
  Keyboard,
  Mouse,
  Pencil,
  Play,
  Plus,
  Power,
  Save,
  Square,
  Trash2,
  Unlink,
  Upload,
  Zap,
} from 'lucide-react';
import { MONKA_3098_KEYS } from '../data/monka3098Layout';
import {
  Language,
  MacroBinding,
  MacroBindMode,
  MacroDef,
  MacroEvent,
  MacroMouseButton,
} from '../types/studio';
import { KEY_ID_TO_VK, keyboardEventToVk } from '../utils/vkCodes';

interface MacroTabProps {
  lang: Language;
  macros: MacroDef[];
  macroBindings: Record<string, MacroBinding>;
  macroEngineEnabled: boolean;
  selectedMacroKeyId: string | null;
  onSelectMacroKeyId: (keyId: string) => void;
  onSaveMacroConfig: (next: {
    macros: MacroDef[];
    macroBindings: Record<string, MacroBinding>;
    macroEngineEnabled: boolean;
  }) => void;
  onPlayMacro: (macroId: string, mode: MacroBindMode, repeatCount: number) => void;
  onStopMacros: () => void;
  onSetRecording: (active: boolean) => void;
}

type DelayRecordMode = 'real' | 'fixed' | 'none';
type InsertPosition = 'after' | 'before';

export const MacroTab: React.FC<MacroTabProps> = ({
  lang,
  macros,
  macroBindings,
  macroEngineEnabled,
  selectedMacroKeyId,
  onSelectMacroKeyId,
  onSaveMacroConfig,
  onPlayMacro,
  onStopMacros,
  onSetRecording,
}) => {
  const isVi = lang === 'vi';

  const [selectedMacroId, setSelectedMacroId] = useState<string | null>(() => macros[0]?.id ?? null);
  const [draftEvents, setDraftEvents] = useState<MacroEvent[]>([]);
  const [selectedEventIdx, setSelectedEventIdx] = useState<number>(-1);
  const [dirty, setDirty] = useState<boolean>(false);

  // Macro list rename/create state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState<string>('');

  // Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [delayMode, setDelayMode] = useState<DelayRecordMode>('real');
  const [fixedDelayMs, setFixedDelayMs] = useState<number>(30);
  const lastRecordTsRef = useRef<number>(0);

  // Manual event insertion state
  const [insertPos, setInsertPos] = useState<InsertPosition>('after');
  const [capturingKey, setCapturingKey] = useState<boolean>(false);
  const [manualMouseBtn, setManualMouseBtn] = useState<MacroMouseButton>('left');
  const [manualDelayMs, setManualDelayMs] = useState<number>(50);

  // Key binding panel state
  const [bindMacroId, setBindMacroId] = useState<string>('');
  const [bindMode, setBindMode] = useState<MacroBindMode>('once');
  const [bindRepeatCount, setBindRepeatCount] = useState<number>(1);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const selectedMacro = useMemo(
    () => macros.find((m) => m.id === selectedMacroId) ?? null,
    [macros, selectedMacroId]
  );

  // Keep selectedMacroId valid when macros list changes
  useEffect(() => {
    if (selectedMacroId && !macros.some((m) => m.id === selectedMacroId)) {
      setSelectedMacroId(macros[0]?.id ?? null);
    } else if (!selectedMacroId && macros.length > 0) {
      setSelectedMacroId(macros[0].id);
    }
  }, [macros, selectedMacroId]);

  // Sync draftEvents when switching macro
  useEffect(() => {
    if (selectedMacro) {
      setDraftEvents(selectedMacro.events.map((e) => ({ ...e })));
      setSelectedEventIdx(selectedMacro.events.length > 0 ? selectedMacro.events.length - 1 : -1);
      setDirty(false);
    } else {
      setDraftEvents([]);
      setSelectedEventIdx(-1);
      setDirty(false);
    }
  }, [selectedMacro?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync key binding form when selected key on keyboard changes
  const selectedKeyDef = useMemo(
    () => MONKA_3098_KEYS.find((k) => k.id === selectedMacroKeyId) ?? MONKA_3098_KEYS[13], // default Del
    [selectedMacroKeyId]
  );
  const activeKeyBinding = macroBindings[selectedKeyDef.id] ?? null;

  useEffect(() => {
    if (activeKeyBinding) {
      setBindMacroId(activeKeyBinding.macroId);
      setBindMode(activeKeyBinding.mode);
      setBindRepeatCount(activeKeyBinding.repeatCount);
    } else {
      setBindMacroId(selectedMacroId || macros[0]?.id || '');
      setBindMode('once');
      setBindRepeatCount(1);
    }
  }, [selectedKeyDef.id, activeKeyBinding, selectedMacroId, macros]);

  // Notify backend hook when recording toggles (and cleanup on unmount)
  useEffect(() => {
    onSetRecording(isRecording);
    return () => {
      if (isRecording) onSetRecording(false);
    };
  }, [isRecording]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live Keyboard Recorder listener
  useEffect(() => {
    if (!isRecording) return;

    const appendEvent = (ev: MacroEvent) => {
      const now = performance.now();
      setDraftEvents((prev) => {
        const next = [...prev];
        if (next.length > 0) {
          if (delayMode === 'real' && lastRecordTsRef.current > 0) {
            const delta = Math.max(5, Math.min(10000, Math.round(now - lastRecordTsRef.current)));
            next.push({ type: 'delay', ms: delta });
          } else if (delayMode === 'fixed' && fixedDelayMs > 0) {
            next.push({ type: 'delay', ms: Math.max(1, Math.min(60000, fixedDelayMs)) });
          }
        }
        next.push(ev);
        return next;
      });
      lastRecordTsRef.current = now;
      setDirty(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      const mapped = keyboardEventToVk(e);
      if (!mapped) return;
      appendEvent({ type: 'key_down', vk: mapped.vk, label: mapped.label });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const mapped = keyboardEventToVk(e);
      if (!mapped) return;
      appendEvent({ type: 'key_up', vk: mapped.vk, label: mapped.label });
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [isRecording, delayMode, fixedDelayMs]);

  // Manual single-key capture listener
  useEffect(() => {
    if (!capturingKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const mapped = keyboardEventToVk(e);
      setCapturingKey(false);
      if (!mapped) return;
      const toInsert: MacroEvent[] = [
        { type: 'key_down', vk: mapped.vk, label: mapped.label },
        { type: 'delay', ms: Math.max(1, fixedDelayMs || 30) },
        { type: 'key_up', vk: mapped.vk, label: mapped.label },
      ];
      insertEventsAtSelection(toInsert);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingKey, fixedDelayMs, insertPos, selectedEventIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const insertEventsAtSelection = (items: MacroEvent[]) => {
    setDraftEvents((prev) => {
      const next = [...prev];
      let idx = next.length;
      if (selectedEventIdx >= 0 && selectedEventIdx < next.length) {
        idx = insertPos === 'before' ? selectedEventIdx : selectedEventIdx + 1;
      }
      next.splice(idx, 0, ...items);
      setSelectedEventIdx(idx + items.length - 1);
      return next;
    });
    setDirty(true);
  };

  // ---- Macro List Actions ----
  const handleCreateMacro = () => {
    const newId = `macro-${Date.now().toString(36)}`;
    const newMacro: MacroDef = {
      id: newId,
      name: `${isVi ? 'Macro mới' : 'New Macro'} ${macros.length + 1}`,
      events: [],
    };
    const nextMacros = [...macros, newMacro];
    onSaveMacroConfig({ macros: nextMacros, macroBindings, macroEngineEnabled });
    setSelectedMacroId(newId);
  };

  const handleDeleteMacro = (id: string) => {
    const nextMacros = macros.filter((m) => m.id !== id);
    const nextBindings: Record<string, MacroBinding> = {};
    for (const [k, b] of Object.entries(macroBindings)) {
      if (b.macroId !== id) nextBindings[k] = b;
    }
    onSaveMacroConfig({ macros: nextMacros, macroBindings: nextBindings, macroEngineEnabled });
    if (selectedMacroId === id) {
      setSelectedMacroId(nextMacros[0]?.id ?? null);
    }
  };

  const handleCommitRename = () => {
    if (!renamingId) return;
    const trimmed = renameText.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    const nextMacros = macros.map((m) => (m.id === renamingId ? { ...m, name: trimmed } : m));
    onSaveMacroConfig({ macros: nextMacros, macroBindings, macroEngineEnabled });
    setRenamingId(null);
  };

  const handleSaveCurrentMacro = () => {
    if (!selectedMacro) return;
    const nextMacros = macros.map((m) =>
      m.id === selectedMacro.id ? { ...m, events: draftEvents } : m
    );
    onSaveMacroConfig({ macros: nextMacros, macroBindings, macroEngineEnabled });
    setDirty(false);
  };

  const handleExportMacros = () => {
    const blob = new Blob([JSON.stringify({ macros, macroBindings }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'monka-3098-macros.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportMacros = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedMacros: MacroDef[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.macros)
        ? parsed.macros
        : [];
      if (importedMacros.length === 0) return;
      const existingIds = new Set(macros.map((m) => m.id));
      const merged = [...macros];
      for (const m of importedMacros) {
        const id = existingIds.has(m.id) ? `${m.id}-${Date.now().toString(36)}` : m.id;
        existingIds.add(id);
        merged.push({ ...m, id });
      }
      onSaveMacroConfig({ macros: merged, macroBindings, macroEngineEnabled });
      setSelectedMacroId(merged[merged.length - 1].id);
    } catch {
      // Ignore invalid JSON
    }
  };

  // ---- Event List Actions ----
  const handleMoveEvent = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftEvents.length) return;
    setDraftEvents((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setSelectedEventIdx(target);
    setDirty(true);
  };

  const handleDeleteEvent = (idx: number) => {
    setDraftEvents((prev) => prev.filter((_, i) => i !== idx));
    setSelectedEventIdx((prev) => Math.min(prev, draftEvents.length - 2));
    setDirty(true);
  };

  const handleUpdateDelay = (idx: number, ms: number) => {
    const clamped = Math.max(1, Math.min(60000, Math.round(ms) || 1));
    setDraftEvents((prev) =>
      prev.map((ev, i) => (i === idx && ev.type === 'delay' ? { ...ev, ms: clamped } : ev))
    );
    setDirty(true);
  };

  // ---- Key Binding Actions ----
  const selectedKeyVk = KEY_ID_TO_VK[selectedKeyDef.id];

  const handleApplyBinding = () => {
    if (!bindMacroId || !selectedKeyVk) return;
    // Save unsaved macro events first if binding the currently edited macro
    const nextMacros =
      selectedMacro && dirty
        ? macros.map((m) => (m.id === selectedMacro.id ? { ...m, events: draftEvents } : m))
        : macros;
    const nextBindings: Record<string, MacroBinding> = {
      ...macroBindings,
      [selectedKeyDef.id]: {
        macroId: bindMacroId,
        vk: selectedKeyVk,
        mode: bindMode,
        repeatCount: Math.max(1, Math.min(255, bindRepeatCount || 1)),
        enabled: true,
      },
    };
    onSaveMacroConfig({ macros: nextMacros, macroBindings: nextBindings, macroEngineEnabled });
    if (dirty) setDirty(false);
  };

  const handleUnbindKey = (keyId: string) => {
    const nextBindings = { ...macroBindings };
    delete nextBindings[keyId];
    onSaveMacroConfig({ macros, macroBindings: nextBindings, macroEngineEnabled });
  };

  const boundEntries = Object.entries(macroBindings);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Column 1: Macro List & Engine Switch (3 cols) */}
      <div className="space-y-4 lg:col-span-3">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <Zap className="h-4 w-4 text-violet-400" />
              {isVi ? 'Danh sách Macro' : 'Macro List'}
            </h3>
            <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-mono text-zinc-300">
              {macros.length}
            </span>
          </div>

          {/* Master Engine Toggle + Emergency Stop */}
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSaveMacroConfig({
                  macros,
                  macroBindings,
                  macroEngineEnabled: !macroEngineEnabled,
                })
              }
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                macroEngineEnabled
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {macroEngineEnabled
                ? isVi
                  ? 'Macro: Đang bật'
                  : 'Macro: ON'
                : isVi
                ? 'Macro: Đang tắt'
                : 'Macro: OFF'}
            </button>
            <button
              type="button"
              onClick={onStopMacros}
              className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
              title={isVi ? 'Dừng tất cả macro đang chạy' : 'Stop all running macros'}
            >
              <Square className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Toolbar: New / Import / Export */}
          <div className="mb-3 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleCreateMacro}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              {isVi ? 'Tạo mới' : 'New'}
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#27272a] bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500"
            >
              <Upload className="h-3.5 w-3.5" />
              {isVi ? 'Nhập' : 'Import'}
            </button>
            <button
              type="button"
              disabled={macros.length === 0}
              onClick={handleExportMacros}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#27272a] bg-[#111113] px-2 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              {isVi ? 'Xuất' : 'Export'}
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportMacros(f);
                e.target.value = '';
              }}
            />
          </div>

          {/* Macro Items */}
          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {macros.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-800 bg-[#111113] px-3 py-5 text-center text-xs text-zinc-500">
                {isVi
                  ? 'Chưa có Macro nào. Bấm "Tạo mới" để bắt đầu ghi chuỗi phím.'
                  : 'No macros yet. Click "New" to create one.'}
              </p>
            ) : (
              macros.map((m) => {
                const active = m.id === selectedMacroId;
                return (
                  <div
                    key={m.id}
                    onClick={() => setSelectedMacroId(m.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition ${
                      active
                        ? 'border-violet-400/70 bg-violet-500/15 text-white'
                        : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    {renamingId === m.id ? (
                      <input
                        autoFocus
                        value={renameText}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={handleCommitRename}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCommitRename();
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="w-full rounded border border-violet-400 bg-zinc-950 px-1.5 py-0.5 text-xs text-white focus:outline-none"
                      />
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium">{m.name}</div>
                        <div className="text-[10px] font-mono text-zinc-500">
                          {m.events.length} {isVi ? 'sự kiện' : 'events'}
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingId(m.id);
                          setRenameText(m.name);
                        }}
                        className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                        title={isVi ? 'Đổi tên' : 'Rename'}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteMacro(m.id);
                        }}
                        className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                        title={isVi ? 'Xóa' : 'Delete'}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Column 2: Macro Recorder & Event Editor (5 cols) */}
      <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4 lg:col-span-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <Circle
              className={`h-3.5 w-3.5 ${
                isRecording ? 'animate-pulse fill-rose-500 text-rose-500' : 'text-rose-400'
              }`}
            />
            {selectedMacro
              ? `${isVi ? 'Trình ghi & sửa' : 'Recorder & Editor'}: ${selectedMacro.name}`
              : isVi
              ? 'Trình ghi & sửa Macro'
              : 'Macro Recorder & Editor'}
          </h3>
          {dirty && (
            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
              {isVi ? 'Chưa lưu' : 'Unsaved'}
            </span>
          )}
        </div>

        {/* Record Controls + Delay Mode */}
        <div className="mb-3 space-y-2 rounded-lg border border-[#27272a] bg-[#111113] p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!selectedMacro}
              onClick={() => {
                if (!isRecording) {
                  lastRecordTsRef.current = 0;
                  setIsRecording(true);
                } else {
                  setIsRecording(false);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                isRecording
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'border border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
              }`}
            >
              {isRecording ? <Square className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
              {isRecording
                ? isVi
                  ? 'Dừng ghi (Đang lắng nghe...)'
                  : 'Stop Recording'
                : isVi
                ? 'Bắt đầu ghi phím'
                : 'Record'}
            </button>

            <button
              type="button"
              disabled={!selectedMacro || draftEvents.length === 0}
              onClick={() => {
                if (!selectedMacro) return;
                if (dirty) handleSaveCurrentMacro();
                onPlayMacro(selectedMacro.id, 'once', 1);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              {isVi ? 'Chạy thử' : 'Test'}
            </button>

            <button
              type="button"
              disabled={!selectedMacro}
              onClick={handleSaveCurrentMacro}
              className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              {isVi ? 'Lưu Macro' : 'Save'}
            </button>
          </div>

          {/* Delay recording mode (matches original app 517/518/519) */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-zinc-400">
            <span>{isVi ? 'Độ trễ khi ghi:' : 'Delay mode:'}</span>
            {(
              [
                ['real', isVi ? 'Ghi trễ thật' : 'Recording Delay'],
                ['fixed', isVi ? 'Mặc định' : 'Default'],
                ['none', isVi ? 'Không trễ' : 'No Delay'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => setDelayMode(m)}
                className={`rounded border px-2 py-0.5 text-[11px] transition ${
                  delayMode === m
                    ? 'border-violet-400/60 bg-violet-500/15 text-violet-200'
                    : 'border-[#27272a] bg-[#18181c] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {lbl}
              </button>
            ))}
            {delayMode === 'fixed' && (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={60000}
                  value={fixedDelayMs}
                  onChange={(e) => setFixedDelayMs(Number(e.target.value) || 10)}
                  className="w-16 rounded border border-[#27272a] bg-[#18181c] px-1.5 py-0.5 text-right font-mono text-[11px] text-zinc-200"
                />
                <span>ms</span>
              </div>
            )}
          </div>
        </div>

        {/* Event Timeline List */}
        <div className="mb-3 max-h-56 space-y-1 overflow-y-auto rounded-lg border border-[#27272a] bg-[#111113] p-2">
          {draftEvents.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              {selectedMacro
                ? isVi
                  ? 'Bấm "Bắt đầu ghi phím" hoặc chèn sự kiện Phím / Chuột / Độ trễ bên dưới.'
                  : 'Click "Record" or insert Keyboard / Mouse / Delay events below.'
                : isVi
                ? 'Hãy tạo hoặc chọn một Macro ở cột bên trái.'
                : 'Create or select a Macro on the left.'}
            </p>
          ) : (
            draftEvents.map((ev, idx) => {
              const selected = idx === selectedEventIdx;
              return (
                <div
                  key={idx}
                  onClick={() => setSelectedEventIdx(idx)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1 text-xs transition ${
                    selected
                      ? 'border-violet-400/60 bg-violet-500/15'
                      : 'border-transparent bg-[#18181c] hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 font-mono text-[10px] text-zinc-500">{idx + 1}</span>
                    {ev.type === 'delay' ? (
                      <div className="flex items-center gap-1.5 text-amber-300">
                        <Clock className="h-3 w-3" />
                        <span>{isVi ? 'Trễ' : 'Delay'}</span>
                        <input
                          type="number"
                          min={1}
                          max={60000}
                          value={ev.ms}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleUpdateDelay(idx, Number(e.target.value))}
                          className="w-16 rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-right font-mono text-[11px] text-amber-200"
                        />
                        <span className="text-[10px] text-zinc-400">ms</span>
                      </div>
                    ) : ev.type === 'key_down' || ev.type === 'key_up' ? (
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            ev.type === 'key_down'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-cyan-500/20 text-cyan-300'
                          }`}
                        >
                          {ev.type === 'key_down' ? '↓ DOWN' : '↑ UP'}
                        </span>
                        <span className="font-mono font-semibold text-zinc-100">{ev.label}</span>
                      </div>
                    ) : ev.type === 'mouse_down' || ev.type === 'mouse_up' ? (
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            ev.type === 'mouse_down'
                              ? 'bg-violet-500/20 text-violet-300'
                              : 'bg-indigo-500/20 text-indigo-300'
                          }`}
                        >
                          {ev.type === 'mouse_down' ? '↓ MOUSE' : '↑ MOUSE'}
                        </span>
                        <span className="text-zinc-200 capitalize">{ev.button}</span>
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveEvent(idx, -1);
                      }}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftEvents.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveEvent(idx, 1);
                      }}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteEvent(idx);
                      }}
                      className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Manual Event Insertion Bar (Keyboard / Mouse / Delay — Before / After) */}
        <div className="space-y-2 rounded-lg border border-[#27272a] bg-[#111113] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
            <span className="font-medium text-zinc-300">
              {isVi ? 'Chèn sự kiện thủ công:' : 'Insert Event:'}
            </span>
            <div className="flex overflow-hidden rounded border border-[#27272a]">
              <button
                type="button"
                onClick={() => setInsertPos('before')}
                className={`px-2 py-0.5 text-[11px] ${
                  insertPos === 'before' ? 'bg-violet-500/20 text-violet-200' : 'bg-[#18181c] text-zinc-400'
                }`}
              >
                {isVi ? 'Trước dòng chọn' : 'Before'}
              </button>
              <button
                type="button"
                onClick={() => setInsertPos('after')}
                className={`border-l border-[#27272a] px-2 py-0.5 text-[11px] ${
                  insertPos === 'after' ? 'bg-violet-500/20 text-violet-200' : 'bg-[#18181c] text-zinc-400'
                }`}
              >
                {isVi ? 'Sau dòng chọn' : 'After'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!selectedMacro}
              onClick={() => setCapturingKey((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition disabled:opacity-40 ${
                capturingKey
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-[#27272a] bg-[#18181c] text-zinc-200 hover:border-cyan-500/40'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              {capturingKey
                ? isVi
                  ? 'Hãy bấm 1 phím...'
                  : 'Press any key...'
                : isVi
                ? '+ Phím'
                : '+ Key'}
            </button>

            <div className="flex items-center gap-1">
              <select
                value={manualMouseBtn}
                onChange={(e) => setManualMouseBtn(e.target.value as MacroMouseButton)}
                className="rounded-md border border-[#27272a] bg-[#18181c] px-2 py-1 text-xs text-zinc-200"
              >
                <option value="left">{isVi ? 'Chuột trái' : 'Left Click'}</option>
                <option value="right">{isVi ? 'Chuột phải' : 'Right Click'}</option>
                <option value="middle">{isVi ? 'Chuột giữa' : 'Middle Click'}</option>
              </select>
              <button
                type="button"
                disabled={!selectedMacro}
                onClick={() =>
                  insertEventsAtSelection([
                    { type: 'mouse_down', button: manualMouseBtn },
                    { type: 'delay', ms: 25 },
                    { type: 'mouse_up', button: manualMouseBtn },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#18181c] px-2 py-1 text-xs font-medium text-zinc-200 hover:border-violet-500/40 disabled:opacity-40"
              >
                <Mouse className="h-3.5 w-3.5" />+
              </button>
            </div>

            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={60000}
                value={manualDelayMs}
                onChange={(e) => setManualDelayMs(Number(e.target.value) || 20)}
                className="w-16 rounded-md border border-[#27272a] bg-[#18181c] px-2 py-1 text-right font-mono text-xs text-zinc-200"
              />
              <button
                type="button"
                disabled={!selectedMacro}
                onClick={() =>
                  insertEventsAtSelection([
                    { type: 'delay', ms: Math.max(1, Math.min(60000, manualDelayMs || 20)) },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#27272a] bg-[#18181c] px-2 py-1 text-xs font-medium text-amber-300 hover:border-amber-500/40 disabled:opacity-40"
              >
                <Clock className="h-3.5 w-3.5" />
                +ms
              </button>
            </div>

            {draftEvents.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDraftEvents([]);
                  setSelectedEventIdx(-1);
                  setDirty(true);
                }}
                className="ml-auto text-[11px] text-zinc-500 hover:text-rose-300"
              >
                {isVi ? 'Xóa hết sự kiện' : 'Clear all'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Column 3: Assign Macro to Key on 98% Board (4 cols) */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <h3 className="mb-3 flex items-center justify-between text-sm font-semibold text-zinc-100">
            <span>{isVi ? 'Gán Macro cho Phím' : 'Assign Macro to Key'}</span>
            <span className="rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 font-mono text-xs text-violet-200">
              {selectedKeyDef.label}
            </span>
          </h3>

          {!selectedKeyVk ? (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              {isVi
                ? 'Phím Fn do mạch bàn phím xử lý nội bộ nên không thể gán Macro. Hãy chọn một phím khác trên sơ đồ phía trên.'
                : 'The Fn key is handled internally by keyboard firmware and cannot be bound. Select another key above.'}
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  {isVi ? 'Chọn Macro để gán' : 'Select Macro'}
                </label>
                <select
                  value={bindMacroId}
                  onChange={(e) => setBindMacroId(e.target.value)}
                  className="w-full rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-xs text-zinc-100"
                >
                  <option value="">
                    {isVi ? '-- Chọn một Macro --' : '-- Choose a Macro --'}
                  </option>
                  {macros.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.events.length} {isVi ? 'sự kiện' : 'events'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  {isVi ? 'Chế độ chạy lặp' : 'Playback Mode'}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['once', isVi ? 'Chạy 1 lần' : 'Play once'],
                      ['repeat', isVi ? 'Lặp N lần' : 'Repeat N times'],
                      ['toggle', isVi ? 'Bấm lại để dừng' : 'Toggle on/off'],
                      ['hold', isVi ? 'Giữ phím để lặp' : 'Hold to repeat'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBindMode(mode)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        bindMode === mode
                          ? 'border-violet-400/70 bg-violet-500/20 text-violet-200'
                          : 'border-[#27272a] bg-[#111113] text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {bindMode === 'repeat' && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2">
                  <span className="text-xs text-zinc-400">
                    {isVi ? 'Số lần lặp (1 ~ 255)' : 'Loop count (1 ~ 255)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={255}
                    value={bindRepeatCount}
                    onChange={(e) => setBindRepeatCount(Math.max(1, Math.min(255, Number(e.target.value) || 1)))}
                    className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-right font-mono text-xs text-zinc-100"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={!bindMacroId}
                  onClick={handleApplyBinding}
                  className="rounded-lg bg-violet-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-40"
                >
                  {isVi ? 'Áp dụng cho phím' : 'Apply to Key'}
                </button>
                <button
                  type="button"
                  disabled={!activeKeyBinding}
                  onClick={() => handleUnbindKey(selectedKeyDef.id)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#27272a] bg-[#111113] px-3 py-2 text-xs font-medium text-zinc-300 hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-40"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  {isVi ? 'Về mặc định' : 'Unbind'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Active Bound Keys Overview */}
        <div className="rounded-xl border border-[#27272a] bg-[#18181c] p-4">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              {isVi ? 'Các phím đang gắn Macro' : 'Active Macro Bindings'}
            </h4>
            <span className="font-mono text-[11px] text-violet-300">{boundEntries.length}</span>
          </div>
          {boundEntries.length === 0 ? (
            <p className="text-xs text-zinc-500">
              {isVi
                ? 'Chưa có phím nào được gắn Macro. Chọn phím phía trên để gán.'
                : 'No keys bound yet. Click a key on the board above to bind.'}
            </p>
          ) : (
            <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
              {boundEntries.map(([keyId, b]) => {
                const kDef = MONKA_3098_KEYS.find((k) => k.id === keyId);
                const mDef = macros.find((m) => m.id === b.macroId);
                return (
                  <div
                    key={keyId}
                    onClick={() => onSelectMacroKeyId(keyId)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#27272a] bg-[#111113] px-2.5 py-1.5 text-xs hover:border-violet-500/40"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-violet-200">
                        {kDef?.label ?? keyId}
                      </span>
                      <span className="truncate text-zinc-200">{mDef?.name ?? b.macroId}</span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {b.mode === 'repeat' ? `×${b.repeatCount}` : b.mode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleUnbindKey(keyId);
                      }}
                      className="rounded p-1 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-300"
                      title={isVi ? 'Gỡ Macro' : 'Unbind'}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
