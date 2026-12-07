import React, { useState } from 'react';
import { Check, Cpu, ExternalLink, Keyboard, Plus, RefreshCw, Trash2, Usb, X } from 'lucide-react';
import { api } from '../api/client';
import { LAYOUT_TEMPLATES } from '../data/keyboardModels';
import { KeyboardLayoutId, KeyboardModelProfile, Language, ScannedUsbDevice } from '../types/studio';

interface ModelManagerModalProps {
  open: boolean;
  lang: Language;
  models: KeyboardModelProfile[];
  activeModelId: string;
  onClose: () => void;
  onSelectModel: (modelId: string) => void;
  onSaveModel: (model: KeyboardModelProfile) => void;
  onDeleteModel: (modelId: string) => void;
}

const EMPTY_DRAFT: KeyboardModelProfile = {
  id: '',
  name: '',
  brand: '',
  layout: '75_82',
  vid: '',
  pid: '',
  usagePage: 'FF60',
  protocol: 'custom',
  hasTft: false,
  builtin: false,
  notes: '',
  webDriverUrl: '',
};

export const ModelManagerModal: React.FC<ModelManagerModalProps> = ({
  open,
  lang,
  models,
  activeModelId,
  onClose,
  onSelectModel,
  onSaveModel,
  onDeleteModel,
}) => {
  const isVi = lang === 'vi';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<KeyboardModelProfile>(EMPTY_DRAFT);
  const [scanning, setScanning] = useState(false);
  const [usbDevices, setUsbDevices] = useState<ScannedUsbDevice[]>([]);
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  if (!open) return null;

  const startNew = () => {
    setEditingId('__new__');
    setDraft({ ...EMPTY_DRAFT, id: `custom-${Date.now()}` });
  };

  const startEdit = (m: KeyboardModelProfile) => {
    setEditingId(m.id);
    setDraft({ ...m });
  };

  const handleScanUsb = async () => {
    setScanning(true);
    setScanMsg(null);
    try {
      const res = await api.scanUsb();
      setUsbDevices(res.devices || []);
      if (!res.devices?.length) {
        setScanMsg(isVi ? 'Không tìm thấy thiết bị USB HID nào đang cắm.' : 'No USB HID devices found.');
      }
    } catch (err) {
      setScanMsg((err as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const handleApplyUsbToDraft = (dev: ScannedUsbDevice) => {
    setDraft((prev) => ({
      ...prev,
      name: prev.name || dev.product,
      brand: prev.brand || dev.manufacturer || 'Custom',
      vid: dev.vid,
      pid: dev.pid,
      usagePage: dev.vendorUsagePages[0] || prev.usagePage || 'FF60',
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    const cleaned: KeyboardModelProfile = {
      ...draft,
      id: draft.id || `custom-${Date.now()}`,
      name: draft.name.trim(),
      brand: draft.brand.trim() || 'Custom',
      vid: draft.vid.replace(/^0x/i, '').toUpperCase().slice(0, 4),
      pid: draft.pid.replace(/^0x/i, '').toUpperCase().slice(0, 4),
      usagePage: draft.usagePage.replace(/^0x/i, '').toUpperCase().slice(0, 4),
    };
    onSaveModel(cleaned);
    onSelectModel(cleaned.id);
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#27272a] bg-[#18181c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#27272a] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                {isVi ? 'Quản lý & Thêm Model Bàn phím' : 'Keyboard Model Manager'}
              </h2>
              <p className="text-xs text-zinc-400">
                {isVi
                  ? 'Chuyển nhanh giữa Monka 3098 Pro v2, Attack Shark X82 Pro HE hoặc thêm bàn phím mới'
                  : 'Switch models or add new custom keyboard profiles'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-12">
          {/* Left 5 cols: Model list */}
          <div className="space-y-2.5 md:col-span-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {isVi ? `Danh sách Model (${models.length})` : `Models (${models.length})`}
              </span>
              <button
                type="button"
                onClick={startNew}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" />
                {isVi ? 'Thêm Model' : 'Add Model'}
              </button>
            </div>

            <div className="space-y-2">
              {models.map((m) => {
                const isActive = m.id === activeModelId;
                const isEditing = editingId === m.id;
                const tpl = LAYOUT_TEMPLATES[m.layout] ?? LAYOUT_TEMPLATES['75_82'];
                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-3 transition ${
                      isActive
                        ? 'border-emerald-500/50 bg-emerald-500/10'
                        : isEditing
                        ? 'border-cyan-500/50 bg-cyan-500/10'
                        : 'border-[#27272a] bg-[#111113] hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectModel(m.id);
                          startEdit(m);
                        }}
                        className="flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-zinc-100">{m.name}</span>
                          {isActive && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          {isVi ? tpl.labelVi : tpl.labelEn}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-cyan-300/90">
                          {m.vid && m.pid ? `VID:${m.vid} · PID:${m.pid}` : isVi ? 'Chưa gắn VID/PID' : 'No VID/PID yet'}
                          {m.usagePage ? ` · UP:${m.usagePage}` : ''}
                        </p>
                      </button>

                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(m)}
                          className="rounded border border-[#27272a] bg-[#18181c] px-2 py-0.5 text-[10px] text-zinc-300 hover:border-cyan-500/40"
                        >
                          {isVi ? 'Sửa' : 'Edit'}
                        </button>
                        {!m.builtin && (
                          <button
                            type="button"
                            onClick={() => onDeleteModel(m.id)}
                            className="rounded border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                            title={isVi ? 'Xóa model' : 'Delete'}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 7 cols: Edit / Add Form + USB Scanner */}
          <div className="space-y-4 md:col-span-7">
            {/* USB Live Scanner */}
            <div className="rounded-xl border border-cyan-500/25 bg-[#111113] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <Usb className="h-3.5 w-3.5" />
                  {isVi ? 'Quét bàn phím USB đang cắm' : 'Scan Connected USB HID Devices'}
                </span>
                <button
                  type="button"
                  onClick={handleScanUsb}
                  disabled={scanning}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${scanning ? 'animate-spin' : ''}`} />
                  {isVi ? 'Quét USB ngay' : 'Scan USB'}
                </button>
              </div>
              <p className="mb-2 text-[11px] text-zinc-400">
                {isVi
                  ? 'Cắm cáp Attack Shark X82 Pro HE (hoặc phím khác) rồi bấm Quét USB để tự lấy đúng VID, PID và UsagePage.'
                  : 'Plug in your keyboard and scan to auto-fill VID, PID, and UsagePage.'}
              </p>
              {scanMsg && <p className="text-[11px] text-amber-300">{scanMsg}</p>}
              {usbDevices.length > 0 && (
                <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {usbDevices.map((dev) => (
                    <div
                      key={`${dev.vid}-${dev.pid}-${dev.version}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium text-zinc-200">
                          {dev.product} {dev.isMouse ? '(Chuột)' : dev.isKeyboard ? '(Bàn phím)' : ''}
                        </div>
                        <div className="font-mono text-[10px] text-zinc-400">
                          VID:{dev.vid} · PID:{dev.pid}
                          {dev.vendorUsagePages.length > 0 ? ` · UP:${dev.vendorUsagePages.join(',')}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!editingId) startNew();
                          handleApplyUsbToDraft(dev);
                        }}
                        className="shrink-0 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-medium text-emerald-200 hover:bg-emerald-500/25"
                      >
                        {isVi ? 'Dùng mã này' : 'Use'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Model Editor Form */}
            {editingId ? (
              <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-[#27272a] bg-[#111113] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                    <Cpu className="h-3.5 w-3.5 text-emerald-400" />
                    {editingId === '__new__'
                      ? isVi
                        ? 'Thêm Model Bàn phím mới'
                        : 'Add New Keyboard Model'
                      : isVi
                      ? `Chỉnh sửa: ${draft.name}`
                      : `Edit: ${draft.name}`}
                  </h3>
                  {draft.webDriverUrl && (
                    <a
                      href={draft.webDriverUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:underline"
                    >
                      Web Driver ({draft.webDriverUrl.replace(/^https?:\/\//, '')})
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      {isVi ? 'Tên Model *' : 'Model Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      placeholder="VD: Attack Shark X82 Pro HE"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      {isVi ? 'Hãng sản xuất' : 'Brand'}
                    </label>
                    <input
                      type="text"
                      value={draft.brand}
                      onChange={(e) => setDraft((p) => ({ ...p, brand: e.target.value }))}
                      placeholder="Attack Shark / Monka / AULA..."
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 text-xs text-zinc-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      {isVi ? 'Bố cục (Layout)' : 'Layout Template'}
                    </label>
                    <select
                      value={draft.layout}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          layout: e.target.value as KeyboardLayoutId,
                          hasTft: e.target.value === '98' ? p.hasTft : false,
                        }))
                      }
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      {(Object.keys(LAYOUT_TEMPLATES) as KeyboardLayoutId[]).map((lid) => (
                        <option key={lid} value={lid}>
                          {isVi ? LAYOUT_TEMPLATES[lid].labelVi : LAYOUT_TEMPLATES[lid].labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      {isVi ? 'Giao thức HID' : 'Protocol'}
                    </label>
                    <select
                      value={draft.protocol}
                      onChange={(e) => setDraft((p) => ({ ...p, protocol: e.target.value }))}
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 text-xs text-zinc-100"
                    >
                      <option value="sonix_rkgk890">SONiX / Monka (0xFF13 + 0xFF68)</option>
                      <option value="attack_shark_he">Attack Shark HE (Magnetic / WebHID)</option>
                      <option value="custom">Tùy chỉnh (Generic HID)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">VID (Hex)</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={draft.vid}
                      onChange={(e) => setDraft((p) => ({ ...p, vid: e.target.value.toUpperCase() }))}
                      placeholder="05AC"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 font-mono text-xs text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">PID (Hex)</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={draft.pid}
                      onChange={(e) => setDraft((p) => ({ ...p, pid: e.target.value.toUpperCase() }))}
                      placeholder="024F"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 font-mono text-xs text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">UsagePage</label>
                    <input
                      type="text"
                      maxLength={6}
                      value={draft.usagePage}
                      onChange={(e) => setDraft((p) => ({ ...p, usagePage: e.target.value.toUpperCase() }))}
                      placeholder="FF60"
                      className="w-full rounded-lg border border-[#27272a] bg-[#18181c] px-2.5 py-1.5 font-mono text-xs text-zinc-100"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={draft.hasTft}
                    onChange={(e) => setDraft((p) => ({ ...p, hasTft: e.target.checked }))}
                    className="h-4 w-4 rounded accent-emerald-500"
                  />
                  {isVi ? 'Bàn phím có màn hình TFT 160×96' : 'Keyboard has 160×96 TFT screen'}
                </label>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border border-[#27272a] px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    {isVi ? 'Hủy' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                  >
                    {isVi ? 'Lưu & Chọn Model này' : 'Save & Select'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-xl border border-dashed border-[#27272a] bg-[#111113]/60 p-6 text-center text-xs text-zinc-400">
                {isVi
                  ? 'Chọn 1 model bên trái để chỉnh sửa VID/PID, hoặc bấm "+ Thêm Model" để tạo hồ sơ bàn phím mới.'
                  : 'Select a model on the left to edit, or click "+ Add Model".'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
