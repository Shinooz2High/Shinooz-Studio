"""Local HTTP API + static file server for Monka 3098 Pro v2 Keyboard Studio."""

from __future__ import annotations

import base64
import bisect
import io
import json
import mimetypes
import os
import platform
import sys
import threading
import time
import traceback
from datetime import datetime
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urlparse

from backend import APP_VERSION
from backend.atk_rs6_protocol import (
    ATK_LED_MODE_CUSTOM,
    ATK_LED_MODE_STATIC,
    ATK_RS6_DEVICE_IDS,
    ATK_RS6_VALID_SLOTS,
    ATK_RS6_VARIANTS,
    build_atk_rs6_custom_rgb_packets,
    build_atk_rs6_mode_packet,
)
from backend.atk_rs6_transport import AtkRs6HidTransport, enumerate_atk_rs6_devices
from backend.aula_75_protocol import (
    AULA_75_DEVICE_IDS,
    AULA_75_TFT_DEVICE_IDS,
    AULA_75_VALID_SLOTS,
    AULA_75_VARIANTS,
    build_aula75_custom_rgb_packets,
    build_aula75_dongle_light_packet,
    build_aula75_light_packet,
    build_aula75_rtc_packet,
    build_aula75_stream_packet,
)
from backend.aula_75_transport import Aula75HidTransport, enumerate_aula_75_devices
from backend.aula_win60_protocol import (
    AULA_WIN60_DEVICE_IDS,
    AULA_WIN60_VARIANTS,
    WIN60_MATRIX_TO_HID,
    build_hed_custom_rgb_packets,
    build_hed_deadband_packets,
    build_hed_light_packet,
    build_hed_polling_rate_packet,
    build_hed_socd_packets,
    build_hed_trigger_packet,
    build_magnet_actuation_packets,
    build_magnet_custom_rgb_packets,
    build_magnet_lighting_packet,
    build_magnet_socd_packet,
    build_sayo_key_analog_packet,
    build_sayo_lighting_packet,
    build_sayo_save_packet,
)
from backend.aula_win60_transport import AulaWin60HidTransport, enumerate_aula_win60_devices
from backend.config_store import VALID_DEVICES, ConfigStore
from backend.macro_engine import MacroEngine
from backend.ry5088_protocol import (
    RY_SCREEN_COLOR_MODE,
    RY_USER_PICTURE_MODE,
    RY_USER_PICTURE_SLOTS,
    build_ry_led_mode_packet,
    build_ry_magnetism_packets,
    build_ry_polling_rate_packet,
    build_ry_profile_packet,
    build_ry_screen_color_packet,
    build_ry_socd_packets,
    build_ry_user_pic_packets,
)
from backend.ry5088_transport import Ry5088HidTransport, enumerate_x82_devices
from backend.hid_transport import (
    HidAccessDeniedError,
    HidError,
    MonkaHidTransport,
    enumerate_monka_devices,
    scan_all_hid_devices,
)
from backend.protocol import (
    CHANNEL_ORDERS,
    MAX_SLOTS,
    TFT_FRAME_RGB_BYTES,
    TFT_HEIGHT,
    TFT_MAX_FRAMES,
    TFT_PIXELS,
    TFT_WIDTH,
    build_builtin_mode_packets,
    build_custom_rgb_packets,
    build_game_mode_packets,
    build_rtc_packets,
    build_stream_packets,
    build_tft_start_packet,
    encode_tft_buffer,
    parse_readback_buffer,
)

LEGACY_GIF_PATH = Path(r"d:\driver\MK3075Pro Driver V1.0\led\0.gif")
TFT_FRAME_RGBA_BYTES = TFT_PIXELS * 4  # 61,440

MSG_NOT_CONNECTED = "Bàn phím chưa được kết nối. Hãy cắm bàn phím Monka 3098 Pro v2 rồi bấm Kết nối."
MSG_TFT_BUSY = "Đang nạp màn hình TFT, vui lòng chờ hoàn tất."


class ApiError(Exception):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def resolve_static_dir() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS) / "frontend_dist"  # type: ignore[attr-defined]
    return Path(__file__).resolve().parent.parent / "frontend" / "dist"


def _now_str() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _clean_rgb(value: Any) -> tuple[int, int, int]:
    if not isinstance(value, (list, tuple)) or len(value) < 3:
        return (0, 0, 0)
    out = []
    for v in value[:3]:
        try:
            out.append(max(0, min(255, int(round(float(v))))))
        except (TypeError, ValueError):
            out.append(0)
    return (out[0], out[1], out[2])


def _clean_color_map(raw: Any) -> dict[str, tuple[int, int, int]]:
    result: dict[str, tuple[int, int, int]] = {}
    if not isinstance(raw, dict):
        return result
    for key, value in raw.items():
        try:
            slot = int(key)
        except (TypeError, ValueError):
            continue
        if 0 <= slot <= MAX_SLOTS:
            result[str(slot)] = _clean_rgb(value)
    return result


def invert_calibration(slot: int, color: list[int], calibration: dict[str, Any] | None) -> list[int]:
    """Undo per-slot channel permutation and gain for display of hardware readback values."""
    entry = (calibration or {}).get(str(slot))
    if not entry:
        return list(color)
    order = str(entry.get("channelOrder", "RGB")).upper()
    if order not in CHANNEL_ORDERS:
        order = "RGB"
    logical = {"R": 0, "G": 0, "B": 0}
    for idx, ch in enumerate(order):
        logical[ch] = color[idx]
    out = []
    for ch in "RGB":
        gain = max(0.0, min(1.0, float(entry.get(f"gain{ch}", 1.0))))
        val = logical[ch] / gain if gain > 0 else 0
        out.append(max(0, min(255, int(round(val)))))
    return out


def _fit_image(img: Any, fit_mode: str) -> Any:
    from PIL import Image

    img = img.convert("RGB")
    if fit_mode == "stretch":
        return img.resize((TFT_WIDTH, TFT_HEIGHT), Image.LANCZOS)
    sw, sh = img.size
    if fit_mode == "contain":
        scale = min(TFT_WIDTH / sw, TFT_HEIGHT / sh)
    else:
        scale = max(TFT_WIDTH / sw, TFT_HEIGHT / sh)
    nw, nh = max(1, round(sw * scale)), max(1, round(sh * scale))
    resized = img.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGB", (TFT_WIDTH, TFT_HEIGHT), (0, 0, 0))
    canvas.paste(resized, ((TFT_WIDTH - nw) // 2, (TFT_HEIGHT - nh) // 2))
    return canvas


def decode_media_file(data: bytes, max_frames: int = TFT_MAX_FRAMES, fit_mode: str = "cover") -> tuple[list[bytes], list[int]]:
    """Decode an image/GIF/WebP with Pillow into 160x96 RGB frames + per-frame delays (ms)."""
    from PIL import Image, ImageSequence

    try:
        img = Image.open(io.BytesIO(data))
    except Exception as exc:  # noqa: BLE001
        raise ApiError(400, f"Không đọc được tệp ảnh/GIF: {exc}") from exc
    max_frames = max(1, min(TFT_MAX_FRAMES, int(max_frames)))
    frames: list[bytes] = []
    delays: list[int] = []
    for frame in ImageSequence.Iterator(img):
        frames.append(_fit_image(frame.convert("RGBA"), fit_mode).tobytes())
        delays.append(int(frame.info.get("duration", img.info.get("duration", 100)) or 100))
        if len(frames) >= max_frames:
            break
    if not frames:
        raise ApiError(400, "Tệp không có khung hình nào.")
    return frames, delays


def rgba_b64_to_rgb(item: str) -> bytes:
    if "," in item[:64] and item.startswith("data:"):
        item = item.split(",", 1)[1]
    try:
        raw = base64.b64decode(item, validate=False)
    except Exception as exc:  # noqa: BLE001
        raise ApiError(400, f"Dữ liệu khung hình base64 không hợp lệ: {exc}") from exc
    if len(raw) == TFT_FRAME_RGBA_BYTES:
        rgb = bytearray(TFT_FRAME_RGB_BYTES)
        rgb[0::3] = raw[0::4]
        rgb[1::3] = raw[1::4]
        rgb[2::3] = raw[2::4]
        return bytes(rgb)
    if len(raw) == TFT_FRAME_RGB_BYTES:
        return raw
    raise ApiError(
        400,
        f"Mỗi khung hình phải có {TFT_FRAME_RGBA_BYTES} byte RGBA (160x96x4), nhận được {len(raw)}.",
    )


def _generated_presets() -> list[dict[str, Any]]:
    from PIL import Image, ImageDraw

    presets = []

    # Cyberpunk neon gradient sweep
    frames = []
    for i in range(24):
        img = Image.new("RGB", (TFT_WIDTH, TFT_HEIGHT))
        px = img.load()
        for x in range(TFT_WIDTH):
            t = ((x + i * 7) % TFT_WIDTH) / TFT_WIDTH
            r, g, b = int(255 * t), int(40 + 60 * (1 - t)), int(255 * (1 - t) + 80 * t) % 256
            for y in range(TFT_HEIGHT):
                fade = 0.55 + 0.45 * (y / TFT_HEIGHT)
                px[x, y] = (int(r * fade), int(g * fade), int(b * fade))
        d = ImageDraw.Draw(img)
        d.text((44, 40), "MONKA 3098", fill=(255, 255, 255))
        frames.append(img)
    presets.append(("gen-cyberpunk", "Cyberpunk Neon", frames, 80))

    # Digital clock-style ticker
    frames = []
    for s in range(12):
        img = Image.new("RGB", (TFT_WIDTH, TFT_HEIGHT), (10, 10, 18))
        d = ImageDraw.Draw(img)
        d.rectangle((4, 4, TFT_WIDTH - 5, TFT_HEIGHT - 5), outline=(0, 200, 255))
        d.text((52, 30), f"12:{s * 5:02d}", fill=(0, 255, 200))
        d.text((40, 56), "KEYBOARD STUDIO", fill=(150, 150, 255))
        frames.append(img)
    presets.append(("gen-clock", "Đồng hồ / Clock", frames, 500))

    out = []
    for pid, name, imgs, delay in presets:
        bio = io.BytesIO()
        imgs[0].save(bio, format="GIF", save_all=True, append_images=imgs[1:], duration=delay, loop=0)
        out.append(
            {
                "id": pid,
                "name": name,
                "dataUrl": "data:image/gif;base64," + base64.b64encode(bio.getvalue()).decode("ascii"),
                "width": TFT_WIDTH,
                "height": TFT_HEIGHT,
                "frames": len(imgs),
            }
        )
    return out


def build_tft_presets(legacy_gif: Path = LEGACY_GIF_PATH) -> list[dict[str, Any]]:
    presets: list[dict[str, Any]] = []
    try:
        if legacy_gif.is_file():
            data = legacy_gif.read_bytes()
            width, height, frames = TFT_WIDTH, TFT_HEIGHT, 1
            try:
                from PIL import Image

                with Image.open(io.BytesIO(data)) as im:
                    width, height = im.size
                    frames = int(getattr(im, "n_frames", 1))
            except Exception:  # noqa: BLE001
                pass
            presets.append(
                {
                    "id": "driver-0-gif",
                    "name": "MK3075Pro mặc định (0.gif)",
                    "dataUrl": "data:image/gif;base64," + base64.b64encode(data).decode("ascii"),
                    "width": width,
                    "height": height,
                    "frames": frames,
                }
            )
    except OSError:
        pass
    try:
        presets.extend(_generated_presets())
    except Exception:  # noqa: BLE001
        traceback.print_exc()
    return presets


def _frames_equal(a: dict[str, tuple[int, int, int]], b: dict[str, tuple[int, int, int]]) -> bool:
    """Return True if two key-color maps have identical RGB values across all keys."""
    if len(a) != len(b):
        all_keys = set(a.keys()) | set(b.keys())
        return all(a.get(k, (0, 0, 0)) == b.get(k, (0, 0, 0)) for k in all_keys)
    return all(b.get(k, (0, 0, 0)) == v for k, v in a.items())


def _dedupe_frames_with_delays(
    frames: list[dict[str, tuple[int, int, int]]],
    delays: list[int],
) -> tuple[list[dict[str, tuple[int, int, int]]], list[int]]:
    """Collapse identical consecutive frames by merging their delays so unchanged LEDs are never refreshed."""
    if not frames:
        return [], []
    out_frames: list[dict[str, tuple[int, int, int]]] = [frames[0]]
    out_delays: list[int] = [delays[0] if delays else 200]
    for i in range(1, len(frames)):
        d = delays[i] if i < len(delays) else 200
        if _frames_equal(frames[i], out_frames[-1]):
            out_delays[-1] = min(10000, out_delays[-1] + d)
        else:
            out_frames.append(frames[i])
            out_delays.append(d)
    # Also merge wrap-around if last frame equals first frame (and there are >= 2 unique frames)
    if len(out_frames) >= 2 and _frames_equal(out_frames[-1], out_frames[0]):
        out_delays[0] = min(10000, out_delays[0] + out_delays[-1])
        out_frames.pop()
        out_delays.pop()
    return out_frames, out_delays


class Streamer:
    """Background live RGB streaming loop over MI_03 (0x04 0x20)."""

    def __init__(self, state: "StudioState", frame_packets: list[list[bytes]], delays_ms: list[int], mode: str) -> None:
        self.state = state
        self.frame_packets = frame_packets
        self.delays = delays_ms
        self.mode = mode
        self.stop_event = threading.Event()
        self.thread = threading.Thread(target=self._run, name="MonkaStreamer", daemon=True)
        self.fps = 0.0
        self.error: str | None = None

    def start(self) -> None:
        self.thread.start()

    @property
    def active(self) -> bool:
        return self.thread.is_alive() and not self.stop_event.is_set()

    def _run(self) -> None:
        idx = 0
        n = len(self.frame_packets)
        last = time.perf_counter()
        consecutive_errors = 0
        while not self.stop_event.is_set():
            t0 = time.perf_counter()
            try:
                self.state.transport.send_stream_frame(self.frame_packets[idx])
                consecutive_errors = 0
            except Exception as exc:  # noqa: BLE001
                consecutive_errors += 1
                self.error = str(exc)
                self.state.last_error = str(exc)
                if consecutive_errors >= 10:
                    break
                self.stop_event.wait(0.025)
                continue
            delay = self.delays[idx] if idx < len(self.delays) else 50
            remaining = max(0.0, delay / 1000.0 - (time.perf_counter() - t0))
            if remaining:
                self.stop_event.wait(remaining)
            now = time.perf_counter()
            dt = now - last
            last = now
            if dt > 0:
                self.fps = round(0.8 * self.fps + 0.2 * (1.0 / dt), 1) if self.fps else round(1.0 / dt, 1)
            idx = (idx + 1) % n

    def stop(self, timeout: float = 2.0) -> None:
        self.stop_event.set()
        if self.thread.is_alive() and threading.current_thread() is not self.thread:
            self.thread.join(timeout)


class StudioState:
    """Shared server state: transport, config, streamer, TFT upload progress."""

    def __init__(
        self,
        transport: Any | None = None,
        config_store: ConfigStore | None = None,
        enumerator: Callable[[], list[dict[str, Any]]] | None = None,
        static_dir: Path | None = None,
        allow_auto_sync: bool = True,
        legacy_gif: Path = LEGACY_GIF_PATH,
        macro_engine: MacroEngine | None = None,
        x82_transport: Any | None = None,
        x82_enumerator: Callable[[], list[dict[str, Any]]] | None = None,
        aula_transport: Any | None = None,
        aula_enumerator: Callable[[], list[dict[str, Any]]] | None = None,
        aula75_transport: Any | None = None,
        aula75_enumerator: Callable[[], list[dict[str, Any]]] | None = None,
        initial_device: str | None = None,
    ) -> None:
        self.monka_transport = transport if transport is not None else MonkaHidTransport()
        self.x82_transport = x82_transport if x82_transport is not None else Ry5088HidTransport()
        self.aula_transport = aula_transport if aula_transport is not None else AulaWin60HidTransport()
        self.aula75_transport = aula75_transport if aula75_transport is not None else Aula75HidTransport()
        self.atk_rs6_transport = AtkRs6HidTransport()
        self.config = config_store if config_store is not None else ConfigStore()
        self.enumerator = enumerator or enumerate_monka_devices
        self.x82_enumerator = x82_enumerator or enumerate_x82_devices
        self.aula_enumerator = aula_enumerator or enumerate_aula_win60_devices
        self.aula75_enumerator = aula75_enumerator or enumerate_aula_75_devices
        self.atk_rs6_enumerator = enumerate_atk_rs6_devices
        self.static_dir = static_dir or resolve_static_dir()
        self.allow_auto_sync = allow_auto_sync
        self.legacy_gif = legacy_gif
        cfg_dev = self.config.get().get("activeDevice", "monka-3098")
        if initial_device in VALID_DEVICES:
            self.active_device: str = initial_device
        elif cfg_dev in VALID_DEVICES:
            self.active_device = cfg_dev
        else:
            self.active_device = "monka-3098"
        self.macro_engine = macro_engine if macro_engine is not None else MacroEngine()
        self.sync_macro_engine()
        self.last_time_sync: str | None = None
        self.last_error: str | None = None
        self.streamer: Streamer | None = None
        self._stream_lock = threading.Lock()
        self._presets_cache: list[dict[str, Any]] | None = None
        self._tft_lock = threading.Lock()
        self.tft_thread: threading.Thread | None = None
        self.tft_progress: dict[str, Any] = {
            "uploading": False,
            "progress": 0,
            "totalBlocks": 0,
            "currentBlock": 0,
            "error": None,
            "done": False,
        }

    def is_aula_win60(self, device_id: str | None = None) -> bool:
        target = device_id if device_id is not None else self.active_device
        return target in AULA_WIN60_DEVICE_IDS

    def is_aula_75(self, device_id: str | None = None) -> bool:
        target = device_id if device_id is not None else self.active_device
        return target in AULA_75_DEVICE_IDS

    def is_aula_75_tft(self, device_id: str | None = None) -> bool:
        target = device_id if device_id is not None else self.active_device
        return target in AULA_75_TFT_DEVICE_IDS

    def is_atk_rs6(self, device_id: str | None = None) -> bool:
        target = device_id if device_id is not None else self.active_device
        return target in ATK_RS6_DEVICE_IDS

    @property
    def transport(self) -> Any:
        if self.is_atk_rs6():
            return self.atk_rs6_transport
        if self.is_aula_75():
            return self.aula75_transport
        if self.is_aula_win60():
            return self.aula_transport
        if self.active_device == "x82-pro-he":
            return self.x82_transport
        return self.monka_transport

    # ---- device helpers -------------------------------------------------
    def device_summary(self) -> dict[str, Any] | None:
        info = getattr(self.transport, "device_info", None)
        if not info:
            return None
        return {k: v for k, v in info.items() if k != "interfaces"}

    def status(self) -> dict[str, Any]:
        streamer = self.streamer
        active = bool(streamer and streamer.active)
        return {
            "connected": bool(self.transport.connected),
            "activeDevice": self.active_device,
            "device": self.device_summary(),
            "streaming": {
                "active": active,
                "mode": streamer.mode if active and streamer else None,
                "fps": streamer.fps if active and streamer else 0,
            },
            "lastTimeSync": self.last_time_sync,
            "appVersion": APP_VERSION,
            "error": self.last_error or getattr(self.transport, "last_error", None),
        }

    def list_devices(self) -> dict[str, Any]:
        monka_present = False
        x82_present = False
        aula_ifaces: list[dict[str, Any]] = []
        aula75_ifaces: list[dict[str, Any]] = []
        try:
            monka_present = bool(self.enumerator())
        except Exception:  # noqa: BLE001
            pass
        try:
            x82_present = bool(self.x82_enumerator())
        except Exception:  # noqa: BLE001
            pass
        try:
            aula_ifaces = list(self.aula_enumerator() or [])
        except Exception:  # noqa: BLE001
            pass
        try:
            aula75_ifaces = list(self.aula75_enumerator() or [])
        except Exception:  # noqa: BLE001
            pass

        aula_protos = {str(d.get("protocol") or "") for d in aula_ifaces}
        aula_connected = bool(self.aula_transport.connected)
        aula75_present = bool(aula75_ifaces)
        aula75_connected = bool(self.aula75_transport.connected)

        devices: list[dict[str, Any]] = [
            {
                "id": "monka-3098",
                "name": "Monka 3098 Pro v2",
                "layout": "98% (97 Keys + TFT)",
                "detected": monka_present or bool(self.monka_transport.connected),
                "connected": bool(self.monka_transport.connected),
                "hallEffect": False,
                "hasTft": True,
            },
            {
                "id": "x82-pro-he",
                "name": "Attack Shark X82 Pro HE",
                "layout": "75% (83 Keys · Hall Effect)",
                "detected": x82_present or bool(self.x82_transport.connected),
                "connected": bool(self.x82_transport.connected),
                "hallEffect": True,
                "hasTft": False,
            },
        ]
        for dev_id in AULA_WIN60_DEVICE_IDS:
            meta = AULA_WIN60_VARIANTS[dev_id]
            pref = str(meta.get("preferredProtocol", "hed"))
            detected = (pref in aula_protos) or ("hed" in aula_protos) or (
                aula_connected and self.active_device == dev_id
            )
            devices.append(
                {
                    "id": dev_id,
                    "name": str(meta["name"]),
                    "layout": str(meta["layout"]),
                    "detected": detected,
                    "connected": aula_connected and self.active_device == dev_id,
                    "hallEffect": True,
                    "hasTft": False,
                }
            )
        for dev_id in AULA_75_DEVICE_IDS:
            meta = AULA_75_VARIANTS[dev_id]
            devices.append(
                {
                    "id": dev_id,
                    "name": str(meta["name"]),
                    "layout": str(meta["layout"]),
                    "detected": aula75_present or (aula75_connected and self.active_device == dev_id),
                    "connected": aula75_connected and self.active_device == dev_id,
                    "hallEffect": False,
                    "hasTft": bool(meta.get("hasTft", False)),
                }
            )
        try:
            atk_rs6_present = bool(self.atk_rs6_enumerator())
        except Exception:  # noqa: BLE001
            atk_rs6_present = False
        atk_rs6_connected = bool(self.atk_rs6_transport.connected)
        for dev_id in ATK_RS6_DEVICE_IDS:
            meta = ATK_RS6_VARIANTS[dev_id]
            devices.append(
                {
                    "id": dev_id,
                    "name": str(meta["name"]),
                    "layout": str(meta["layout"]),
                    "detected": atk_rs6_present or (atk_rs6_connected and self.active_device == dev_id),
                    "connected": atk_rs6_connected and self.active_device == dev_id,
                    "hallEffect": True,
                    "hasTft": False,
                }
            )
        return {
            "activeDevice": self.active_device,
            "devices": devices,
        }

    def _connect_active_transport(self) -> Any:
        if self.is_aula_75():
            return self.aula75_transport.connect(variant_id=self.active_device)
        if self.is_aula_win60():
            return self.aula_transport.connect(variant_id=self.active_device)
        return self.transport.connect()

    def select_device(self, device_id: str) -> dict[str, Any]:
        if device_id not in VALID_DEVICES:
            raise ApiError(400, f"Thiết bị không hỗ trợ: {device_id}")
        self.stop_stream()
        self.active_device = device_id
        self.last_error = None
        cfg = self.config.get()
        if cfg.get("activeDevice") != device_id:
            cfg["activeDevice"] = device_id
            self.config.save(cfg)
        try:
            self._connect_active_transport()
        except Exception as exc:  # noqa: BLE001
            self.last_error = str(exc)
        return self.status()

    def connect(self, auto_sync: bool | None = None) -> dict[str, Any]:
        self.stop_stream()
        try:
            self._connect_active_transport()
            self.last_error = None
        except Exception as exc:  # noqa: BLE001
            self.last_error = str(exc)
            raise
        has_rtc = self.active_device == "monka-3098" or self.is_aula_75_tft()
        if auto_sync is None:
            auto_sync = (
                has_rtc
                and self.allow_auto_sync
                and bool(self.config.get().get("autoSyncTimeOnConnect"))
            )
        if auto_sync and has_rtc:
            try:
                self.sync_rtc()
            except Exception as exc:  # noqa: BLE001
                self.last_error = f"Đồng bộ giờ thất bại: {exc}"
        return self.status()

    def ensure_connected(self) -> None:
        if self.transport.connected:
            return
        try:
            self._connect_active_transport()
            self.last_error = None
        except Exception as exc:  # noqa: BLE001
            self.last_error = str(exc)
            raise

    def ensure_tft_idle(self) -> None:
        if self.tft_progress.get("uploading"):
            raise ApiError(409, MSG_TFT_BUSY)

    # ---- operations -----------------------------------------------------
    def stop_stream(self) -> None:
        with self._stream_lock:
            streamer, self.streamer = self.streamer, None
        if streamer is not None:
            streamer.stop()

    def sync_rtc(self, dt: datetime | None = None, slot_id: int = 1) -> str:
        self.ensure_tft_idle()
        self.stop_stream()
        self.ensure_connected()
        dt = dt or datetime.now()
        if self.is_aula_75():
            proto = str(getattr(self.aula75_transport, "protocol_kind", "sinowealth"))
            if proto == "sonix":
                self.aula75_transport.send_feature_sequence(build_rtc_packets(dt, slot_id))
            else:
                self.aula75_transport.send_feature(build_aula75_rtc_packet(dt), delay_ms=15.0)
        else:
            self.transport.send_feature_sequence(build_rtc_packets(dt, slot_id))
        self.last_time_sync = dt.strftime("%Y-%m-%d %H:%M:%S")
        return self.last_time_sync

    def start_stream(self, frames: list[dict[str, tuple[int, int, int]]], delays: list[int], mode: str) -> None:
        self.ensure_tft_idle()
        self.stop_stream()
        if self.is_atk_rs6() and not self.atk_rs6_transport.connected:
            # Offline virtual preview when physical ATK RS6 is not plugged in.
            return
        self.ensure_connected()
        if self.active_device == "x82-pro-he":
            # X82 Pro HE (lightXX) has 5 independent onboard UserPicture Flash slots (layer 0..4).
            # Upload up to 5 evenly-sampled keyframes ONCE to slots 0..4, then cycle between slots
            # using a single Mode 13 SET_LEDPARAM packet per step — exact per-key RGB, zero flash wear while looping!
            if len(frames) == 1:
                pic_packets = build_ry_user_pic_packets(frames[0], layer=0, brightness=4, switch_to_user_pic=False)
                self.transport.send_feature_sequence(pic_packets, delay_ms=10.0)
                time.sleep(0.12)
                self.transport.send_feature(
                    build_ry_led_mode_packet(
                        mode=RY_USER_PICTURE_MODE,
                        color=(0, 200, 200),
                        rainbow=False,
                        brightness=4,
                        speed=3,
                        direction=0,
                    ),
                    delay_ms=15.0,
                )
                return

            if mode in ("x82-20frame", "x82-60frame"):
                # Time-accurate 5 FPS (200ms/frame) resampling so animation speed matches real GIF time 1:1
                cap = 60 if mode == "x82-60frame" else 20
                step_ms = 200  # 5 FPS
                cum: list[int] = []
                acc = 0
                for i in range(len(frames)):
                    acc += max(15, delays[i] if i < len(delays) else 50)
                    cum.append(acc)
                total_ms = max(step_ms, acc)
                out_count = max(2, min(cap, max(2, round(total_ms / step_ms))))
                sampled_frames = []
                for i in range(out_count):
                    target_t = (i * total_ms) / out_count
                    src_idx = min(len(frames) - 1, bisect.bisect_right(cum, target_t))
                    sampled_frames.append(frames[src_idx])

                base_delay = max(step_ms, min(5000, round(total_ms / max(1, len(sampled_frames)))))
                unique_frames, unique_delays = _dedupe_frames_with_delays(
                    sampled_frames, [base_delay] * len(sampled_frames)
                )
                if len(unique_frames) == 1:
                    pic_packets = build_ry_user_pic_packets(unique_frames[0], layer=0, brightness=4, switch_to_user_pic=False)
                    self.transport.send_feature_sequence(pic_packets, delay_ms=10.0)
                    time.sleep(0.12)
                    self.transport.send_feature(
                        build_ry_led_mode_packet(
                            mode=RY_USER_PICTURE_MODE,
                            color=(0, 200, 200),
                            rainbow=False,
                            brightness=4,
                            speed=3,
                            direction=0,
                        ),
                        delay_ms=15.0,
                    )
                    return

                packets = []
                for idx, frame in enumerate(unique_frames):
                    layer_idx = idx % RY_USER_PICTURE_SLOTS
                    pkts = build_ry_user_pic_packets(
                        frame,
                        layer=layer_idx,
                        brightness=4,
                        switch_to_user_pic=True,
                    )
                    packets.append(pkts)
                delays = unique_delays
            else:
                slot_count = min(RY_USER_PICTURE_SLOTS, len(frames))
                cum = []
                acc = 0
                for i in range(len(frames)):
                    acc += max(15, delays[i] if i < len(delays) else 50)
                    cum.append(acc)
                total_ms = max(200, acc)
                sampled_frames = []
                for i in range(slot_count):
                    target_t = (i * total_ms) / slot_count
                    src_idx = min(len(frames) - 1, bisect.bisect_right(cum, target_t))
                    sampled_frames.append(frames[src_idx])

                base_slot_delay = max(200, min(5000, round(total_ms / max(1, len(sampled_frames)))))
                unique_frames, unique_delays = _dedupe_frames_with_delays(
                    sampled_frames, [base_slot_delay] * len(sampled_frames)
                )
                if len(unique_frames) == 1:
                    pic_packets = build_ry_user_pic_packets(unique_frames[0], layer=0, brightness=4, switch_to_user_pic=False)
                    self.transport.send_feature_sequence(pic_packets, delay_ms=10.0)
                    time.sleep(0.12)
                    self.transport.send_feature(
                        build_ry_led_mode_packet(
                            mode=RY_USER_PICTURE_MODE,
                            color=(0, 200, 200),
                            rainbow=False,
                            brightness=4,
                            speed=3,
                            direction=0,
                        ),
                        delay_ms=15.0,
                    )
                    return

                # 1) Upload unique keyframes once to onboard slots 0..(len-1)
                for layer_idx, frame in enumerate(unique_frames):
                    pic_packets = build_ry_user_pic_packets(
                        frame,
                        layer=layer_idx,
                        brightness=4,
                        switch_to_user_pic=False,
                    )
                    self.transport.send_feature_sequence(pic_packets, delay_ms=10.0)
                    time.sleep(0.12)

                # 2) Streamer cycles only when LED actually changes (unchanged frames merged into delay)
                packets = [
                    [
                        build_ry_led_mode_packet(
                            mode=RY_USER_PICTURE_MODE,
                            color=(0, 200, 200),
                            rainbow=False,
                            brightness=4,
                            speed=3,
                            direction=layer_idx,
                        )
                    ]
                    for layer_idx in range(len(unique_frames))
                ]
                delays = unique_delays
        elif self.is_atk_rs6():
            self.atk_rs6_transport.send_output(build_atk_rs6_mode_packet(mode=ATK_LED_MODE_CUSTOM, brightness=4), delay_ms=6.0)
            packets = [
                build_atk_rs6_custom_rgb_packets(f, brightness=4, switch_to_custom=False, include_commit=True)
                for f in frames
            ]
        elif self.is_aula_75():
            proto = str(getattr(self.aula75_transport, "protocol_kind", "sinowealth"))
            if proto == "dongle":
                packets = [
                    [build_aula75_dongle_light_packet(mode=0, color=next(iter(f.values()), (0, 225, 255)), brightness=4)]
                    for f in frames
                ]
            else:
                packets = [[build_aula75_stream_packet(f)] for f in frames]
        elif self.is_aula_win60():
            proto = str(getattr(self.aula_transport, "protocol_kind", "hed"))
            if proto == "magnet":
                # Switch to custom mode 21 once, then stream per-key RGB frames
                self.aula_transport.send_output(build_magnet_lighting_packet(mode=21, brightness=4), delay_ms=10.0)
                packets = [
                    build_magnet_custom_rgb_packets(f, brightness=4, switch_to_custom=False)
                    for f in frames
                ]
            elif proto == "sayo":
                hs = bool(getattr(self.aula_transport, "sayo_high_speed", True))
                packets = [
                    [build_sayo_lighting_packet(mode=1, color=next(iter(f.values()), (0, 225, 255)), brightness=4, high_speed=hs)]
                    for f in frames
                ]
            else:
                # HED 0x2E3C:0xC365: switch to mode 10 custom once, then stream 8-chunk cmd-9 frames
                self.aula_transport.send_output(build_hed_light_packet(mode=10, brightness=4), delay_ms=10.0)
                packets = [
                    build_hed_custom_rgb_packets(f, slot=0, brightness=4, switch_to_custom=False)
                    for f in frames
                ]
        else:
            calib = self.config.calibration
            packets = [build_stream_packets(f, calib) for f in frames]
        streamer = Streamer(self, packets, delays, mode)
        with self._stream_lock:
            self.streamer = streamer
        streamer.start()

    def start_tft_upload(self, frames_rgb: list[bytes], delays: list[int], slot_id: int, byte_order: str, invert_rb: bool) -> dict[str, Any]:
        with self._tft_lock:
            self.ensure_tft_idle()
            self.stop_stream()
            self.ensure_connected()
            buf, blocks = encode_tft_buffer(frames_rgb, delays, byte_order=byte_order, invert_rb=invert_rb)
            start_pkt = build_tft_start_packet(slot_id, blocks)
            self.tft_progress = {
                "uploading": True,
                "progress": 0,
                "totalBlocks": blocks,
                "currentBlock": 0,
                "error": None,
                "done": False,
            }

            def progress_cb(cur: int, total: int) -> None:
                self.tft_progress.update(
                    {"currentBlock": cur, "totalBlocks": total, "progress": round(cur * 100 / max(1, total), 1)}
                )

            def worker() -> None:
                try:
                    self.transport.upload_tft_buffer(start_pkt, buf, blocks, progress_cb)
                    self.tft_progress.update({"uploading": False, "done": True, "progress": 100})
                except Exception as exc:  # noqa: BLE001
                    self.tft_progress.update({"uploading": False, "done": False, "error": str(exc)})

            self.tft_thread = threading.Thread(target=worker, name="MonkaTftUpload", daemon=True)
            self.tft_thread.start()
            return {"ok": True, "totalBlocks": blocks, "frames": len(frames_rgb)}

    def presets(self) -> list[dict[str, Any]]:
        if self._presets_cache is None:
            self._presets_cache = build_tft_presets(self.legacy_gif)
        return self._presets_cache

    def diagnostics(self) -> dict[str, Any]:
        try:
            interfaces = self.enumerator()
            enum_error = None
        except Exception as exc:  # noqa: BLE001
            interfaces = []
            enum_error = str(exc)
        return {
            "generatedAt": _now_str(),
            "appVersion": APP_VERSION,
            "python": sys.version,
            "platform": platform.platform(),
            "frozen": bool(getattr(sys, "frozen", False)),
            "staticDir": str(self.static_dir),
            "staticDirExists": self.static_dir.is_dir(),
            "configPath": str(self.config.path),
            "status": self.status(),
            "deviceInfo": getattr(self.transport, "device_info", None),
            "hidInterfaces": interfaces,
            "enumerationError": enum_error,
            "tftProgress": dict(self.tft_progress),
        }

    def sync_macro_engine(self) -> None:
        cfg = self.config.get()
        self.macro_engine.configure(
            macros=cfg.get("macros", []),
            bindings=cfg.get("macroBindings", {}),
            enabled=bool(cfg.get("macroEngineEnabled", True)),
        )

    def shutdown(self) -> None:
        self.stop_stream()
        try:
            self.macro_engine.shutdown()
        except Exception:  # noqa: BLE001
            pass
        try:
            self.monka_transport.disconnect()
        except Exception:  # noqa: BLE001
            pass
        try:
            self.x82_transport.disconnect()
        except Exception:  # noqa: BLE001
            pass
        try:
            self.aula_transport.disconnect()
        except Exception:  # noqa: BLE001
            pass
        try:
            self.aula75_transport.disconnect()
        except Exception:  # noqa: BLE001
            pass


# ---------------------------------------------------------------------------
# HTTP layer
# ---------------------------------------------------------------------------


def _int(body: dict[str, Any], key: str, default: int) -> int:
    try:
        return int(round(float(body.get(key, default))))
    except (TypeError, ValueError):
        return default


class StudioRequestHandler(BaseHTTPRequestHandler):
    server_version = "MonkaStudio/" + APP_VERSION
    protocol_version = "HTTP/1.1"

    @property
    def state(self) -> StudioState:
        return self.server.state  # type: ignore[attr-defined]

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        if os.environ.get("MONKA_STUDIO_HTTP_LOG"):
            super().log_message(format, *args)

    # ---- response helpers ----
    def _send_json(self, payload: Any, status: int = 200, extra_headers: dict[str, str] | None = None) -> None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra_headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError) as exc:
            raise ApiError(400, f"JSON không hợp lệ: {exc}") from exc
        if not isinstance(data, dict):
            raise ApiError(400, "Body JSON phải là object.")
        return data

    def _dispatch(self, method: str) -> None:
        path = urlparse(self.path).path
        if not path.startswith("/api/"):
            if method == "GET":
                self._serve_static(path)
            else:
                self._send_json({"error": "Not found"}, 404)
            return
        handler = ROUTES.get((method, path))
        if handler is None:
            self._send_json({"error": f"Không có API {method} {path}"}, 404)
            return
        try:
            body = self._read_json() if method == "POST" else {}
            result = handler(self, body)
            if result is not None:
                self._send_json(result)
        except ApiError as exc:
            self._send_json({"error": exc.message}, exc.status)
        except HidAccessDeniedError as exc:
            self._send_json({"error": str(exc)}, 503)
        except HidError as exc:
            msg = str(exc)
            status = 409 if not self.state.transport.connected else 503
            if "Không tìm thấy" in msg or "chưa được kết nối" in msg:
                status = 409
            self._send_json({"error": msg or MSG_NOT_CONNECTED}, status)
        except OSError as exc:
            self._send_json({"error": f"Lỗi thiết bị/hệ thống: {exc}"}, 503)
        except Exception as exc:  # noqa: BLE001
            traceback.print_exc()
            self._send_json({"error": f"Lỗi nội bộ: {exc}"}, 500)

    def do_GET(self) -> None:  # noqa: N802
        self._dispatch("GET")

    def do_POST(self) -> None:  # noqa: N802
        self._dispatch("POST")

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _serve_static(self, path: str) -> None:
        root = self.state.static_dir.resolve()
        rel = path.lstrip("/") or "index.html"
        target = (root / rel).resolve()
        if root not in target.parents and target != root:
            self._send_json({"error": "Forbidden"}, 403)
            return
        if not target.is_file():
            target = root / "index.html"  # SPA fallback
        if not target.is_file():
            body = (
                "<html><body style='background:#111113;color:#ddd;font-family:sans-serif'>"
                "<h2>Monka Keyboard Studio</h2><p>Không tìm thấy giao diện (frontend/dist).</p></body></html>"
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        data = target.read_bytes()
        ctype = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
        if target.suffix == ".js":
            ctype = "text/javascript"
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache" if target.name == "index.html" else "max-age=86400")
        self.end_headers()
        self.wfile.write(data)


# ---- route implementations ----


def r_status(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return h.state.status()


def r_connect(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    auto = body.get("syncTime")
    return h.state.connect(auto_sync=bool(auto) if isinstance(auto, bool) else None)


def r_get_config(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return h.state.config.get()


def r_save_config(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    saved = h.state.config.save(body)
    h.state.sync_macro_engine()
    return saved


def r_import_config(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    raw = body.get("config") if isinstance(body.get("config"), dict) else body
    saved = h.state.config.save(raw)
    h.state.sync_macro_engine()
    return saved


def r_export_config(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    h._send_json(
        h.state.config.get(),
        extra_headers={"Content-Disposition": 'attachment; filename="monka-studio-config.json"'},
    )
    return None


def r_rtc_sync(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    dt = None
    custom = body.get("customIso")
    if custom:
        try:
            parsed = datetime.fromisoformat(str(custom).replace("Z", "+00:00"))
        except ValueError as exc:
            raise ApiError(400, f"Thời gian không hợp lệ: {custom}") from exc
        dt = parsed.astimezone().replace(tzinfo=None) if parsed.tzinfo else parsed
    slot = _int(body, "slotId", 1)
    stamp = h.state.sync_rtc(dt, slot_id=slot)
    return {"ok": True, "lastTimeSync": stamp}


def r_save_custom_flash(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    st = h.state
    st.ensure_tft_idle()
    st.stop_stream()
    if st.is_atk_rs6():
        if not st.atk_rs6_transport.connected:
            return {"ok": True, "virtualPreview": True}
        colors = _clean_color_map(body.get("colors"))
        bright = min(4, max(0, _int(body, "brightness", 4)))
        pkts = build_atk_rs6_custom_rgb_packets(colors, brightness=bright, switch_to_custom=True, include_commit=True)
        st.atk_rs6_transport.send_output_sequence(pkts, delay_ms=2.0)
        return {"ok": True}
    st.ensure_connected()
    colors = _clean_color_map(body.get("colors"))
    if st.is_aula_75():
        bright = min(4, max(0, _int(body, "brightness", 4)))
        proto = str(getattr(st.aula75_transport, "protocol_kind", "sinowealth"))
        if proto == "dongle":
            first_rgb = next(iter(colors.values()), (0, 225, 255))
            st.aula75_transport.send_feature(
                build_aula75_dongle_light_packet(mode=0, color=first_rgb, brightness=bright),
                delay_ms=12.0,
            )
        else:
            pkts = build_aula75_custom_rgb_packets(colors, brightness=bright, switch_to_custom=True)
            st.aula75_transport.send_feature_sequence(pkts, delay_ms=12.0)
        return {"ok": True}
    if st.is_aula_win60():
        bright = min(4, max(0, _int(body, "brightness", 4)))
        proto = str(getattr(st.aula_transport, "protocol_kind", "hed"))
        if proto == "magnet":
            pkts = build_magnet_custom_rgb_packets(colors, brightness=bright, switch_to_custom=True)
            st.aula_transport.send_output_sequence(pkts, delay_ms=4.0)
        elif proto == "sayo":
            hs = bool(getattr(st.aula_transport, "sayo_high_speed", True))
            first_rgb = next(iter(colors.values()), (0, 225, 255))
            st.aula_transport.send_output(
                build_sayo_lighting_packet(mode=1, color=first_rgb, brightness=bright, high_speed=hs),
                delay_ms=10.0,
            )
            st.aula_transport.send_output(build_sayo_save_packet(high_speed=hs), delay_ms=15.0)
        else:
            pkts = build_hed_custom_rgb_packets(colors, slot=0, brightness=bright, switch_to_custom=True)
            st.aula_transport.send_output_sequence(pkts, delay_ms=8.0)
        return {"ok": True}
    if st.active_device == "x82-pro-he":
        bright = min(4, max(0, _int(body, "brightness", 4)))
        pic_packets = build_ry_user_pic_packets(colors, layer=0, brightness=bright, switch_to_user_pic=False)
        st.transport.send_feature_sequence(pic_packets, delay_ms=12.0)
        # RY5088 commits chunk 6 to internal flash (~50-100ms stall); wait before switching to Mode 13
        time.sleep(0.15)
        st.transport.send_feature(
            build_ry_led_mode_packet(
                mode=RY_USER_PICTURE_MODE,
                color=(0, 200, 200),
                rainbow=False,
                brightness=bright,
                speed=3,
                direction=0,
            ),
            delay_ms=20.0,
        )
        return {"ok": True}
    packets = build_custom_rgb_packets(colors, st.config.calibration, brightness=_int(body, "brightness", 5))
    # Match DeviceDriver.exe 0x42d440/0x42d7c0: data payload blocks (2..10) and mode payload (15) send without ACK poll
    overrides = {i: (35.0, False) for i in range(2, 11)}
    overrides[15] = (35.0, False)
    st.transport.send_feature_sequence(packets, per_packet_overrides=overrides)
    return {"ok": True}


def r_builtin_mode(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    st = h.state
    st.ensure_tft_idle()
    st.stop_stream()
    if st.is_atk_rs6():
        if not st.atk_rs6_transport.connected:
            return {"ok": True, "virtualPreview": True}
        mode = _int(body, "mode", ATK_LED_MODE_STATIC)
        color = _clean_rgb(body.get("color", [0, 225, 255]))
        bright = min(4, max(0, _int(body, "brightness", 4)))
        speed = min(5, max(0, _int(body, "speed", 3)))
        direction = _int(body, "direction", 0)
        st.atk_rs6_transport.send_output(
            build_atk_rs6_mode_packet(mode=mode, color=color, brightness=bright, speed=speed, direction=direction),
            delay_ms=5.0,
        )
        return {"ok": True}
    st.ensure_connected()
    if st.is_aula_75():
        proto = str(getattr(st.aula75_transport, "protocol_kind", "sinowealth"))
        mode = _int(body, "mode", 0)
        color = _clean_rgb(body.get("color", [0, 225, 255]))
        bright = min(4, max(0, _int(body, "brightness", 4)))
        speed = min(4, max(0, _int(body, "speed", 3)))
        direction = _int(body, "direction", 0)
        rainbow = bool(body.get("rainbow", False))
        if proto == "dongle":
            pkt = build_aula75_dongle_light_packet(
                mode=mode, color=color, brightness=bright, speed=speed, direction=direction, rainbow=rainbow
            )
        else:
            pkt = build_aula75_light_packet(
                mode=mode, color=color, brightness=bright, speed=speed, direction=direction, rainbow=rainbow
            )
        st.aula75_transport.send_feature(pkt, delay_ms=12.0)
        return {"ok": True}
    if st.is_aula_win60():
        proto = str(getattr(st.aula_transport, "protocol_kind", "hed"))
        mode = _int(body, "mode", 1)
        color = _clean_rgb(body.get("color", [0, 225, 255]))
        bright = min(4, max(0, _int(body, "brightness", 4)))
        speed = min(4, max(0, _int(body, "speed", 3)))
        direction = _int(body, "direction", 0)
        rainbow = bool(body.get("rainbow", False))
        if proto == "magnet":
            pkt = build_magnet_lighting_packet(
                mode=min(21, max(0, mode)),
                brightness=bright,
                speed=speed,
                direction=direction,
                power_on=True,
                sleep_minutes=_int(body, "sleepMinutes", 0),
            )
            st.aula_transport.send_output(pkt, delay_ms=10.0)
        elif proto == "sayo":
            hs = bool(getattr(st.aula_transport, "sayo_high_speed", True))
            st.aula_transport.send_output(
                build_sayo_lighting_packet(mode=mode, color=color, brightness=bright, high_speed=hs),
                delay_ms=10.0,
            )
            st.aula_transport.send_output(build_sayo_save_packet(high_speed=hs), delay_ms=15.0)
        else:
            pkt = build_hed_light_packet(
                mode=mode,
                color=color,
                brightness=bright,
                speed=speed,
                direction=direction,
                rainbow=rainbow,
            )
            st.aula_transport.send_output(pkt, delay_ms=10.0)
        return {"ok": True}
    if st.active_device == "x82-pro-he":
        pkt = build_ry_led_mode_packet(
            mode=_int(body, "mode", 1),
            color=_clean_rgb(body.get("color", [0, 225, 255])),
            rainbow=bool(body.get("rainbow", False)),
            brightness=min(4, max(0, _int(body, "brightness", 4))),
            speed=min(4, max(0, _int(body, "speed", 3))),
            direction=_int(body, "direction", 0),
        )
        st.transport.send_feature(pkt)
        return {"ok": True}
    packets = build_builtin_mode_packets(
        mode=_int(body, "mode", 0),
        color=_clean_rgb(body.get("color", [255, 255, 255])),
        rainbow=bool(body.get("rainbow", False)),
        brightness=_int(body, "brightness", 5),
        speed=_int(body, "speed", 3),
        direction=_int(body, "direction", 0),
    )
    st.transport.send_feature_sequence(packets, per_packet_overrides={2: (35.0, False)})
    return {"ok": True}


def r_readback(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    st = h.state
    st.ensure_tft_idle()
    st.stop_stream()
    if st.is_atk_rs6():
        return {"colors": {}, "raw": {}, "virtualPreview": True}
    st.ensure_connected()
    if st.is_aula_75():
        colors = st.aula75_transport.readback_custom_rgb()
        return {"colors": colors, "raw": colors}
    if st.is_aula_win60():
        colors = st.aula_transport.readback_custom_rgb(slot=0)
        return {"colors": colors, "raw": colors}
    if st.active_device == "x82-pro-he":
        colors = st.transport.readback_user_pic(layer=0, max_keys=90)
        return {"colors": colors, "raw": colors}
    raw = st.transport.readback_custom_rgb()
    parsed = parse_readback_buffer(raw)
    calib = st.config.calibration
    colors = {k: invert_calibration(int(k), v, calib) for k, v in parsed.items()}
    return {"colors": colors, "raw": parsed}


def r_test_slot(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    st = h.state
    st.ensure_tft_idle()
    st.stop_stream()
    if st.is_atk_rs6():
        if not st.atk_rs6_transport.connected:
            return {"ok": True, "virtualPreview": True}
        slot_raw = body.get("slot")
        color = _clean_rgb(body.get("color", [255, 255, 255]))
        black = (0, 0, 0)
        if slot_raw is None:
            colors = {str(s): black for s in ATK_RS6_VALID_SLOTS}
        else:
            slot = int(slot_raw)
            colors = {str(s): color for s in ATK_RS6_VALID_SLOTS} if slot == -1 else {str(slot): color}
        pkts = build_atk_rs6_custom_rgb_packets(colors, brightness=4, switch_to_custom=True, include_commit=True)
        st.atk_rs6_transport.send_output_sequence(pkts, delay_ms=2.0)
        return {"ok": True}
    st.ensure_connected()
    slot_raw = body.get("slot")
    color = _clean_rgb(body.get("color", [255, 255, 255]))
    black = (0, 0, 0)
    if st.is_aula_75():
        if slot_raw is None:
            colors = {str(s): black for s in AULA_75_VALID_SLOTS}
        else:
            try:
                slot = int(slot_raw)
            except (TypeError, ValueError) as exc:
                raise ApiError(400, "Slot không hợp lệ.") from exc
            if slot == -1:
                colors = {str(s): color for s in AULA_75_VALID_SLOTS}
            elif 0 <= slot < 126:
                colors = {str(s): black for s in AULA_75_VALID_SLOTS}
                colors[str(slot)] = color
            else:
                raise ApiError(400, "Slot phải trong khoảng 0..125 hoặc -1.")
        st.aula75_transport.send_feature(build_aula75_stream_packet(colors), delay_ms=8.0)
        return {"ok": True}
    if st.is_aula_win60():
        if slot_raw is None:
            colors = {str(s): black for s in WIN60_MATRIX_TO_HID}
        else:
            try:
                slot = int(slot_raw)
            except (TypeError, ValueError) as exc:
                raise ApiError(400, "Slot không hợp lệ.") from exc
            if slot == -1:
                colors = {str(s): color for s in WIN60_MATRIX_TO_HID}
            elif 0 <= slot < 132:
                colors = {str(s): black for s in WIN60_MATRIX_TO_HID}
                colors[str(slot)] = color
            else:
                raise ApiError(400, "Slot phải trong khoảng 0..131 hoặc -1.")
        proto = str(getattr(st.aula_transport, "protocol_kind", "hed"))
        if proto == "magnet":
            st.aula_transport.send_output_sequence(
                build_magnet_custom_rgb_packets(colors, brightness=4, switch_to_custom=True),
                delay_ms=4.0,
            )
        elif proto == "sayo":
            hs = bool(getattr(st.aula_transport, "sayo_high_speed", True))
            st.aula_transport.send_output(
                build_sayo_lighting_packet(mode=1, color=color, brightness=4, high_speed=hs),
                delay_ms=10.0,
            )
        else:
            st.aula_transport.send_output_sequence(
                build_hed_custom_rgb_packets(colors, slot=0, brightness=4, switch_to_custom=True),
                delay_ms=8.0,
            )
        return {"ok": True}
    if st.active_device == "x82-pro-he":
        if slot_raw is None:
            colors = {str(s): black for s in range(90)}
        else:
            try:
                slot = int(slot_raw)
            except (TypeError, ValueError) as exc:
                raise ApiError(400, "Slot không hợp lệ.") from exc
            if slot == -1:
                colors = {str(s): color for s in range(90)}
            elif 0 <= slot < 126:
                colors = {str(s): black for s in range(90)}
                colors[str(slot)] = color
            else:
                raise ApiError(400, "Slot phải trong khoảng 0..125 hoặc -1.")
        st.transport.send_feature_sequence(
            build_ry_user_pic_packets(colors, layer=0, brightness=4, switch_to_user_pic=True)
        )
        return {"ok": True}
    if slot_raw is None:
        colors = {str(s): black for s in range(1, MAX_SLOTS + 1)}
    else:
        try:
            slot = int(slot_raw)
        except (TypeError, ValueError) as exc:
            raise ApiError(400, "Slot không hợp lệ.") from exc
        if slot == -1:
            colors = {str(s): color for s in range(1, 129)}
        elif 1 <= slot <= MAX_SLOTS:
            colors = {str(s): black for s in range(1, 128)}
            colors[str(slot)] = color
        else:
            raise ApiError(400, f"Slot phải trong khoảng 1..{MAX_SLOTS} hoặc -1.")
    calib = None if body.get("bypassCalibration") else st.config.calibration
    st.transport.send_stream_frame(build_stream_packets(colors, calib))
    return {"ok": True}


def r_stream_start(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    frames_raw = body.get("frames")
    if not isinstance(frames_raw, list) or not frames_raw:
        raise ApiError(400, "Không có khung hình nào để phát.")
    frames = [_clean_color_map(f) for f in frames_raw[:2000]]
    delays_raw = body.get("delaysMs") or []
    delays: list[int] = []
    for i in range(len(frames)):
        try:
            d = int(delays_raw[i]) if i < len(delays_raw) else 50
        except (TypeError, ValueError):
            d = 50
        delays.append(max(15, min(5000, d)))
    mode = str(body.get("mode") or "live")
    h.state.start_stream(frames, delays, mode)
    return {"ok": True, "frames": len(frames)}


def r_stream_stop(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    h.state.stop_stream()
    return {"ok": True}


def r_tft_presets(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return {"presets": h.state.presets()}


def r_tft_upload(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    byte_order = str(body.get("byteOrder") or "LE").upper()
    if byte_order not in ("LE", "BE"):
        byte_order = "LE"
    invert_rb = bool(body.get("invertRB", False))
    slot_id = max(0, min(255, _int(body, "slotId", 1)))
    if isinstance(body.get("framesRgbaBase64"), list) and body["framesRgbaBase64"]:
        items = body["framesRgbaBase64"]
        if len(items) > TFT_MAX_FRAMES:
            raise ApiError(400, f"Tối đa {TFT_MAX_FRAMES} khung hình.")
        frames = [rgba_b64_to_rgb(str(x)) for x in items]
        delays_raw = body.get("delaysMs") or []
        delays = []
        for i in range(len(frames)):
            try:
                delays.append(int(delays_raw[i]) if i < len(delays_raw) else 100)
            except (TypeError, ValueError):
                delays.append(100)
    elif body.get("fileBase64"):
        data_str = str(body["fileBase64"])
        if data_str.startswith("data:") and "," in data_str:
            data_str = data_str.split(",", 1)[1]
        try:
            data = base64.b64decode(data_str)
        except Exception as exc:  # noqa: BLE001
            raise ApiError(400, f"fileBase64 không hợp lệ: {exc}") from exc
        fit = str(body.get("fitMode") or "cover")
        frames, delays = decode_media_file(data, _int(body, "maxFrames", TFT_MAX_FRAMES), fit)
    else:
        raise ApiError(400, "Thiếu framesRgbaBase64 hoặc fileBase64.")
    return h.state.start_tft_upload(frames, delays, slot_id, byte_order, invert_rb)


def r_tft_progress(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return dict(h.state.tft_progress)


def r_game_mode(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    st = h.state
    st.ensure_tft_idle()
    st.stop_stream()
    st.ensure_connected()
    packets = build_game_mode_packets(
        game_mode=bool(body.get("gameMode", False)),
        disable_alt_tab=bool(body.get("disableAltTab", False)),
        disable_alt_f4=bool(body.get("disableAltF4", False)),
        disable_win=bool(body.get("disableWin", False)),
        fn_toggle=bool(body.get("fnToggle", False)),
        sleep_minutes=_int(body, "sleepMinutes", 5),
        debounce=_int(body, "debounce", 2),
    )
    st.transport.send_feature_sequence(packets)
    return {"ok": True}


def r_diagnostics(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return h.state.diagnostics()


def r_macro_status(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return h.state.macro_engine.status()


def r_macro_play(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    macro_id = str(body.get("macroId") or "").strip()
    if not macro_id:
        raise ApiError(400, "Thiếu macroId.")
    mode = str(body.get("mode") or "once").lower()
    repeat_count = _int(body, "repeatCount", 1)
    ok = h.state.macro_engine.play_macro(macro_id, mode=mode, repeat_count=repeat_count)
    if not ok:
        raise ApiError(404, "Không tìm thấy macro hoặc macro chưa có sự kiện nào.")
    return {"ok": True}


def r_macro_stop(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    h.state.macro_engine.stop_all()
    return {"ok": True}


def r_macro_recording(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    active = bool(body.get("active", False))
    h.state.macro_engine.set_recording(active)
    return {"ok": True, "recording": active}


def r_usb_scan(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return {"devices": scan_all_hid_devices()}


def r_devices(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    return h.state.list_devices()


def r_select_device(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    dev_id = str(body.get("deviceId") or "").strip()
    return h.state.select_device(dev_id)


def _require_he_device(st: StudioState) -> tuple[str, Any]:
    if st.active_device == "x82-pro-he":
        st.stop_stream()
        st.ensure_connected()
        return ("x82", st.x82_transport)
    if st.is_aula_win60():
        st.stop_stream()
        st.ensure_connected()
        return ("aula", st.aula_transport)
    if st.is_atk_rs6():
        st.stop_stream()
        return ("atk_preview", st.atk_rs6_transport)
    raise ApiError(
        400,
        "Tính năng Hall Effect chỉ áp dụng khi đang chọn bàn phím Hall Effect (X82 Pro HE, Aula WIN 60 HE hoặc ATK RS6).",
    )


def r_he_apply(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    kind, tr = _require_he_device(h.state)
    entries = body.get("keys")
    if not isinstance(entries, list) or not entries:
        raise ApiError(400, "Thiếu danh sách phím cần áp dụng Hall Effect.")

    if kind == "atk_preview":
        return {"ok": True, "applied": len(entries), "travelScale": 100, "virtualPreview": True}
    if kind == "aula":
        proto = str(getattr(tr, "protocol_kind", "hed"))
        parsed: list[dict[str, Any]] = []
        for item in entries:
            if not isinstance(item, dict):
                continue
            try:
                matrix_idx = int(item["matrixIndex"])
            except (KeyError, TypeError, ValueError):
                continue
            if not 0 <= matrix_idx <= 131:
                continue
            parsed.append(
                {
                    "matrixIndex": matrix_idx,
                    "actuationMm": float(item.get("actuationMm", 1.2)),
                    "rtEnabled": bool(item.get("rtEnabled", False)),
                    "rtPressMm": float(item.get("rtPressMm", 0.2)),
                    "rtReleaseMm": float(item.get("rtReleaseMm", 0.2)),
                    "topDeadzoneMm": float(item.get("topDeadzoneMm", 0.05)),
                    "bottomDeadzoneMm": float(item.get("bottomDeadzoneMm", 0.05)),
                }
            )
        if proto == "magnet":
            groups: dict[tuple[float, bool, float, float], list[int]] = {}
            for p in parsed:
                key_t = (p["actuationMm"], p["rtEnabled"], p["rtPressMm"], p["rtReleaseMm"])
                groups.setdefault(key_t, []).append(p["matrixIndex"])
            for (act, rt, rtp, rtr), indices in groups.items():
                pkts = build_magnet_actuation_packets(
                    indices, actuation_mm=act, rt_enabled=rt, rt_press_mm=rtp, rt_release_mm=rtr
                )
                tr.send_output_sequence(pkts, delay_ms=8.0)
        elif proto == "sayo":
            hs = bool(getattr(tr, "sayo_high_speed", True))
            for p in parsed:
                pkt = build_sayo_key_analog_packet(
                    key_index=p["matrixIndex"],
                    actuation_mm=p["actuationMm"],
                    rt_enabled=p["rtEnabled"],
                    rt_press_mm=p["rtPressMm"],
                    rt_release_mm=p["rtReleaseMm"],
                    top_deadzone_mm=p["topDeadzoneMm"],
                    bottom_deadzone_mm=p["bottomDeadzoneMm"],
                    high_speed=hs,
                )
                tr.send_output(pkt, delay_ms=8.0)
            if parsed:
                tr.send_output(build_sayo_save_packet(high_speed=hs), delay_ms=15.0)
        else:
            groups = {}
            deadbands: dict[int, tuple[float, float]] = {}
            for p in parsed:
                key_t = (p["actuationMm"], p["rtEnabled"], p["rtPressMm"], p["rtReleaseMm"])
                groups.setdefault(key_t, []).append(p["matrixIndex"])
                deadbands[p["matrixIndex"]] = (p["topDeadzoneMm"], p["bottomDeadzoneMm"])
            for (act, rt, rtp, rtr), indices in groups.items():
                pkt = build_hed_trigger_packet(
                    indices, actuation_mm=act, rt_enabled=rt, rt_press_mm=rtp, rt_release_mm=rtr
                )
                tr.send_output(pkt, delay_ms=10.0)
            if deadbands:
                db_pkts = build_hed_deadband_packets(deadbands)
                tr.send_output_sequence(db_pkts, delay_ms=8.0)
        return {"ok": True, "applied": len(parsed), "protocol": proto}

    scale = int(getattr(tr, "travel_scale", 200) or 200)
    applied = 0
    for item in entries:
        if not isinstance(item, dict):
            continue
        try:
            matrix_idx = int(item["matrixIndex"])
        except (KeyError, TypeError, ValueError):
            continue
        if not 0 <= matrix_idx <= 127:
            continue
        packets = build_ry_magnetism_packets(
            matrix_idx=matrix_idx,
            actuation_mm=float(item.get("actuationMm", 1.2)),
            rt_enabled=bool(item.get("rtEnabled", False)),
            rt_press_mm=float(item.get("rtPressMm", 0.2)),
            rt_release_mm=float(item.get("rtReleaseMm", 0.2)),
            top_deadzone_mm=float(item.get("topDeadzoneMm", 0.1)),
            bottom_deadzone_mm=float(item.get("bottomDeadzoneMm", 0.1)),
            mode=str(item.get("mode", "normal")),
            scale=scale,
        )
        tr.send_feature_sequence(packets, delay_ms=8.0)
        applied += 1
    return {"ok": True, "applied": applied, "travelScale": scale}


def r_he_socd(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    kind, tr = _require_he_device(h.state)
    try:
        idx_a = int(body["matrixIndexA"])
        idx_b = int(body["matrixIndexB"])
    except (KeyError, TypeError, ValueError) as exc:
        raise ApiError(400, "Thiếu matrixIndexA / matrixIndexB cho SOCD.") from exc
    enable = bool(body.get("enable", True))
    if kind == "atk_preview":
        return {"ok": True, "enable": enable, "virtualPreview": True}
    if kind == "aula":
        proto = str(getattr(tr, "protocol_kind", "hed"))
        if proto == "magnet":
            pkt = build_magnet_socd_packet(idx_a, idx_b, enable=enable, model=1)
            tr.send_output(pkt, delay_ms=10.0)
        elif proto == "sayo":
            hs = bool(getattr(tr, "sayo_high_speed", True))
            tr.send_output(build_sayo_save_packet(high_speed=hs), delay_ms=10.0)
        else:
            pkts = build_hed_socd_packets([(idx_a, idx_b)] if enable else [], enable=enable, model=0)
            tr.send_output_sequence(pkts, delay_ms=10.0)
        return {"ok": True, "enable": enable, "protocol": proto}
    rt_a = bool(body.get("rtA", False))
    rt_b = bool(body.get("rtB", False))
    packets = build_ry_socd_packets(idx_a, idx_b, rt_a=rt_a, rt_b=rt_b, enable=enable)
    tr.send_feature_sequence(packets, delay_ms=10.0)
    return {"ok": True, "enable": enable}


def r_he_polling_rate(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    kind, tr = _require_he_device(h.state)
    hz = _int(body, "hz", 8000)
    if kind == "atk_preview":
        return {"ok": True, "hz": hz, "virtualPreview": True}
    if kind == "aula":
        proto = str(getattr(tr, "protocol_kind", "hed"))
        if proto == "hed":
            pkt = build_hed_polling_rate_packet(hz)
            tr.send_output(pkt, delay_ms=15.0)
        return {"ok": True, "hz": hz, "protocol": proto}
    pkt = build_ry_polling_rate_packet(hz)
    tr.send_feature(pkt, delay_ms=15.0)
    return {"ok": True, "hz": hz}


def r_he_profile(h: StudioRequestHandler, body: dict[str, Any]) -> Any:
    kind, tr = _require_he_device(h.state)
    profile = _int(body, "profile", 0)
    if kind == "atk_preview":
        return {"ok": True, "profile": profile, "virtualPreview": True}
    if kind == "aula":
        return {"ok": True, "profile": profile, "protocol": str(getattr(tr, "protocol_kind", "hed"))}
    pkt = build_ry_profile_packet(profile)
    tr.send_feature(pkt, delay_ms=15.0)
    return {"ok": True, "profile": profile}


ROUTES: dict[tuple[str, str], Callable[[StudioRequestHandler, dict[str, Any]], Any]] = {
    ("GET", "/api/status"): r_status,
    ("POST", "/api/connect"): r_connect,
    ("GET", "/api/devices"): r_devices,
    ("POST", "/api/device/select"): r_select_device,
    ("GET", "/api/usb/scan"): r_usb_scan,
    ("GET", "/api/config"): r_get_config,
    ("POST", "/api/config"): r_save_config,
    ("POST", "/api/config/import"): r_import_config,
    ("GET", "/api/config/export"): r_export_config,
    ("POST", "/api/rtc/sync"): r_rtc_sync,
    ("POST", "/api/led/save-custom-flash"): r_save_custom_flash,
    ("POST", "/api/led/builtin-mode"): r_builtin_mode,
    ("POST", "/api/led/readback"): r_readback,
    ("POST", "/api/led/test-slot"): r_test_slot,
    ("POST", "/api/stream/start"): r_stream_start,
    ("POST", "/api/stream/stop"): r_stream_stop,
    ("GET", "/api/tft/presets"): r_tft_presets,
    ("POST", "/api/tft/upload"): r_tft_upload,
    ("GET", "/api/tft/progress"): r_tft_progress,
    ("POST", "/api/system/game-mode"): r_game_mode,
    ("GET", "/api/diagnostics"): r_diagnostics,
    ("GET", "/api/macros/status"): r_macro_status,
    ("POST", "/api/macros/play"): r_macro_play,
    ("POST", "/api/macros/stop"): r_macro_stop,
    ("POST", "/api/macros/recording"): r_macro_recording,
    ("POST", "/api/he/apply"): r_he_apply,
    ("POST", "/api/he/socd"): r_he_socd,
    ("POST", "/api/he/polling-rate"): r_he_polling_rate,
    ("POST", "/api/he/profile"): r_he_profile,
}


class StudioServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False

    def __init__(self, address: tuple[str, int], state: StudioState) -> None:
        super().__init__(address, StudioRequestHandler)
        self.state = state

    @property
    def url(self) -> str:
        host, port = self.server_address[:2]
        return f"http://{host}:{port}"


def create_server(port: int = 0, state: StudioState | None = None, host: str = "127.0.0.1") -> StudioServer:
    return StudioServer((host, port), state or StudioState())


def serve_in_thread(server: StudioServer) -> threading.Thread:
    t = threading.Thread(target=server.serve_forever, name="MonkaHttpServer", daemon=True)
    t.start()
    return t
