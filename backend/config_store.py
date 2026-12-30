"""Persistent JSON configuration for Monka 3098 Pro v2 Keyboard Studio."""

from __future__ import annotations

import copy
import json
import os
import sys
import threading
from pathlib import Path
from typing import Any

from backend.macro_engine import normalize_macro_bindings, normalize_macros
from backend.protocol import CHANNEL_ORDERS, DEFAULT_CALIBRATION

APP_DIR_NAME = "MonkaKeyboardStudio"
RUN_KEY_PATH = r"Software\Microsoft\Windows\CurrentVersion\Run"
RUN_VALUE_NAME = "MonkaKeyboardStudio"

# Key id -> firmware LED slot (mirrors frontend/src/data/monka3098Layout.ts defaultSlot values)
DEFAULT_KEYMAP: dict[str, int] = {
    "esc": 1, "f1": 2, "f2": 3, "f3": 4, "f4": 5, "f5": 6, "f6": 7, "f7": 8, "f8": 9,
    "f9": 10, "f10": 11, "f11": 12, "f12": 13, "del": 119, "pgup": 117, "pgdn": 118,
    "grave": 19, "1": 20, "2": 21, "3": 22, "4": 23, "5": 24, "6": 25, "7": 26, "8": 27,
    "9": 28, "0": 29, "minus": 30, "equal": 31, "backspace": 103,
    "numlock": 32, "kp_div": 33, "kp_mul": 34, "kp_sub": 122,
    "tab": 37, "q": 38, "w": 39, "e": 40, "r": 41, "t": 42, "y": 43, "u": 44, "i": 45,
    "o": 46, "p": 47, "lbracket": 48, "rbracket": 49, "backslash": 67,
    "kp_7": 50, "kp_8": 51, "kp_9": 52, "kp_add": 123,
    "caps": 55, "a": 56, "s": 57, "d": 58, "f": 59, "g": 60, "h": 61, "j": 62, "k": 63,
    "l": 64, "semicolon": 65, "quote": 66, "enter": 85, "kp_4": 68, "kp_5": 69, "kp_6": 70,
    "lshift": 73, "z": 74, "x": 75, "c": 76, "v": 77, "b": 78, "n": 79, "m": 80,
    "comma": 81, "period": 82, "slash": 83, "rshift": 84, "up": 101,
    "kp_1": 86, "kp_2": 87, "kp_3": 88, "kp_enter": 106,
    "lctrl": 91, "win": 92, "lalt": 93, "space": 94, "ralt": 95, "fn": 96, "rctrl": 98,
    "left": 99, "down": 100, "right": 102, "kp_0": 104, "kp_dot": 105,
}


def _solid(color: list[int]) -> dict[str, list[int]]:
    return {str(slot): list(color) for slot in sorted(set(DEFAULT_KEYMAP.values()))}


VALID_LAYOUTS = ("98", "75_82", "75_80_knob", "75_80_tft", "65", "60")
VALID_DEVICES = (
    "monka-3098",
    "x82-pro-he",
    "aula-win60-he",
    "aula-win60-he-pro",
    "aula-win60-he-max",
    "aula-win60-he-se",
    "aula-f75",
    "aula-f75-pro",
    "aula-f75-max",
    "aula-s75",
    "aula-s75-pro",
    "atk-rs6",
)

BUILTIN_MODEL_IDS = (
    "monka-3098-pro-v2",
    "attack-shark-x82-pro-he",
    "aula-win60-he",
    "aula-win60-he-pro",
    "aula-win60-he-max",
    "aula-win60-he-se",
    "aula-f75",
    "aula-f75-pro",
    "aula-f75-max",
    "aula-s75",
    "aula-s75-pro",
    "atk-rs6",
)

DEFAULT_MODELS: list[dict[str, Any]] = [
    {
        "id": "monka-3098-pro-v2",
        "name": "Monka 3098 Pro v2",
        "brand": "Monka",
        "layout": "98",
        "vid": "05AC",
        "pid": "024F",
        "usagePage": "FF13",
        "protocol": "sonix_rkgk890",
        "hasTft": True,
        "builtin": True,
        "notes": "Layout 98% (97 phím) + Màn hình TFT 160×96 · SONiX HID",
        "webDriverUrl": "",
    },
    {
        "id": "attack-shark-x82-pro-he",
        "name": "Attack Shark X82 Pro HE",
        "brand": "Attack Shark",
        "layout": "75_82",
        "vid": "3151",
        "pid": "5030",
        "usagePage": "FFFF",
        "protocol": "ry5088",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 75% Hall Effect (83 phím) · RY5088 Native HID · Rapid Trigger · SOCD · 8000Hz",
        "webDriverUrl": "",
    },
    {
        "id": "aula-win60-he",
        "name": "Aula WIN 60 HE",
        "brand": "Aula",
        "layout": "60",
        "vid": "2E3C",
        "pid": "C365",
        "usagePage": "FF1B",
        "protocol": "aula_win60_hed",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 60% Hall Effect (61 phím) · Aula HED HID · 0.08–3.4mm · Rapid Trigger · SOCD · 8000Hz",
        "webDriverUrl": "https://hero.aulastar.com/",
    },
    {
        "id": "aula-win60-he-pro",
        "name": "Aula WIN 60 HE Pro",
        "brand": "Aula",
        "layout": "60",
        "vid": "8089",
        "pid": "0009",
        "usagePage": "FF12",
        "protocol": "aula_win60_sayo",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 60% Hall Effect (61 phím) · SayoDevice / HED HID · Beast Mode · Rapid Trigger · 8000Hz",
        "webDriverUrl": "https://hero.aulastar.com/",
    },
    {
        "id": "aula-win60-he-max",
        "name": "Aula WIN 60 HE Max",
        "brand": "Aula",
        "layout": "60",
        "vid": "1CA2",
        "pid": "1902",
        "usagePage": "FFA0",
        "protocol": "aula_win60_magnet",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 60% Hall Effect (61 phím) · Magnet / HED HID · 0.01mm Ultra-Precision · SOCD · 8000Hz",
        "webDriverUrl": "https://magnet.aulastar.com/",
    },
    {
        "id": "aula-win60-he-se",
        "name": "Aula WIN 60 HE SE",
        "brand": "Aula",
        "layout": "60",
        "vid": "2E3C",
        "pid": "C365",
        "usagePage": "FF1B",
        "protocol": "aula_win60_hed",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 60% Hall Effect (61 phím) · Standard Edition · Aula HED HID · Rapid Trigger · SOCD · 8000Hz",
        "webDriverUrl": "https://hero.aulastar.com/",
    },
    {
        "id": "aula-s75-pro",
        "name": "Aula S75 Pro",
        "brand": "Aula",
        "layout": "75_80_tft",
        "vid": "258A",
        "pid": "010C",
        "usagePage": "FF00",
        "protocol": "aula_75_tft",
        "hasTft": True,
        "builtin": True,
        "notes": "Layout 75% Gasket (80 phím) + Màn hình TFT 1.14\" + Núm xoay · Tri-Mode · SinoWealth HID",
        "webDriverUrl": "https://www.aulastar.com/",
    },
    {
        "id": "aula-s75",
        "name": "Aula S75",
        "brand": "Aula",
        "layout": "75_80_knob",
        "vid": "258A",
        "pid": "010C",
        "usagePage": "FF00",
        "protocol": "aula_75_sinowealth",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 75% Gasket (80 phím) + Núm xoay · Tri-Mode · SinoWealth HID",
        "webDriverUrl": "https://www.aulastar.com/",
    },
    {
        "id": "aula-f75",
        "name": "Aula F75",
        "brand": "Aula",
        "layout": "75_80_knob",
        "vid": "258A",
        "pid": "010C",
        "usagePage": "FF00",
        "protocol": "aula_75_sinowealth",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 75% Gasket (80 phím) + Núm xoay · Tri-Mode · SinoWealth HID (Report 0x06)",
        "webDriverUrl": "https://www.aulastar.com/",
    },
    {
        "id": "aula-f75-pro",
        "name": "Aula F75 Pro",
        "brand": "Aula",
        "layout": "75_80_knob",
        "vid": "258A",
        "pid": "010C",
        "usagePage": "FF00",
        "protocol": "aula_75_sinowealth",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 75% Gasket (80 phím) + Núm xoay · Keycap Side-Print PBT · SinoWealth HID",
        "webDriverUrl": "https://www.aulastar.com/",
    },
    {
        "id": "aula-f75-max",
        "name": "Aula F75 Max",
        "brand": "Aula",
        "layout": "75_80_tft",
        "vid": "258A",
        "pid": "010C",
        "usagePage": "FF00",
        "protocol": "aula_75_tft",
        "hasTft": True,
        "builtin": True,
        "notes": "Layout 75% Gasket (80 phím) + Màn hình TFT + Núm xoay · Tri-Mode · SinoWealth / SONiX HID",
        "webDriverUrl": "https://www.aulastar.com/",
    },
    {
        "id": "atk-rs6",
        "name": "ATK RS6",
        "brand": "ATK",
        "layout": "65",
        "vid": "373B",
        "pid": "",
        "usagePage": "FF00",
        "protocol": "atk_hub_he",
        "hasTft": False,
        "builtin": True,
        "notes": "Layout 65% Hall Effect (68 phím) · VID 0x373B/0x3554 · 0.001–3.3mm · 8000Hz · Chế độ preview/cần capture ATK HUB để ghi HID",
        "webDriverUrl": "https://hub.atk.pro/",
    },
]


def _clean_hex4(value: Any) -> str:
    s = str(value or "").strip().upper()
    if s.startswith("0X"):
        s = s[2:]
    return "".join(ch for ch in s if ch in "0123456789ABCDEF")[:4]


def default_config() -> dict[str, Any]:
    return {
        "language": "vi",
        "minimizeToTray": True,
        "startWithWindows": False,
        "autoSyncTimeOnConnect": True,
        "activeModelId": "monka-3098-pro-v2",
        "models": copy.deepcopy(DEFAULT_MODELS),
        "keyMap": dict(DEFAULT_KEYMAP),
        "calibration": copy.deepcopy(DEFAULT_CALIBRATION),
        "savedPresets": [
            {"id": "preset-white", "name": "Trắng / White", "colors": _solid([255, 255, 255])},
            {"id": "preset-cyan", "name": "Cyan", "colors": _solid([0, 220, 255])},
            {"id": "preset-magenta", "name": "Magenta", "colors": _solid([255, 0, 200])},
        ],
        "macroEngineEnabled": True,
        "macros": [],
        "macroBindings": {},
        "activeDevice": "monka-3098",
        "x82HallEffect": {
            "pollingRate": 8000,
            "profile": 0,
            "socdPairs": [],
            "keys": {},
        },
    }


def default_config_dir() -> Path:
    override = os.environ.get("MONKA_STUDIO_CONFIG_DIR")
    if override:
        return Path(override)
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / APP_DIR_NAME
    if sys.platform == "win32":
        base = os.environ.get("APPDATA") or str(Path.home())
        return Path(base) / APP_DIR_NAME
    base = os.environ.get("XDG_CONFIG_HOME") or str(Path.home() / ".config")
    return Path(base) / APP_DIR_NAME


def _as_bool(value: Any, fallback: bool) -> bool:
    return value if isinstance(value, bool) else fallback


def _clean_rgb(value: Any) -> list[int] | None:
    if not isinstance(value, (list, tuple)) or len(value) < 3:
        return None
    try:
        return [max(0, min(255, int(round(float(v))))) for v in value[:3]]
    except (TypeError, ValueError):
        return None


def normalize_config(raw: Any) -> dict[str, Any]:
    """Merge user-provided data onto defaults, dropping invalid fields."""
    cfg = default_config()
    if not isinstance(raw, dict):
        return cfg

    if raw.get("language") in ("vi", "en"):
        cfg["language"] = raw["language"]
    for key in ("minimizeToTray", "startWithWindows", "autoSyncTimeOnConnect", "macroEngineEnabled"):
        cfg[key] = _as_bool(raw.get(key), cfg[key])

    raw_models = raw.get("models")
    if isinstance(raw_models, list) and raw_models:
        normalized_models: list[dict[str, Any]] = []
        seen_ids: set[str] = set()
        for idx, m in enumerate(raw_models):
            if not isinstance(m, dict):
                continue
            mid = str(m.get("id") or f"custom-model-{idx}").strip()
            if not mid or mid in seen_ids:
                continue
            seen_ids.add(mid)
            layout = str(m.get("layout") or "75_82")
            if layout not in VALID_LAYOUTS:
                layout = "75_82"
            normalized_models.append(
                {
                    "id": mid,
                    "name": str(m.get("name") or mid).strip()[:64],
                    "brand": str(m.get("brand") or "Custom").strip()[:32],
                    "layout": layout,
                    "vid": _clean_hex4(m.get("vid")),
                    "pid": _clean_hex4(m.get("pid")),
                    "usagePage": _clean_hex4(m.get("usagePage")),
                    "protocol": str(m.get("protocol") or "custom").strip()[:32],
                    "hasTft": bool(m.get("hasTft", layout == "98")),
                    "builtin": bool(m.get("builtin", mid in BUILTIN_MODEL_IDS)),
                    "notes": str(m.get("notes") or "")[:200],
                    "webDriverUrl": str(m.get("webDriverUrl") or "")[:200],
                }
            )
        for dm in DEFAULT_MODELS:
            if dm["id"] not in seen_ids:
                normalized_models.append(copy.deepcopy(dm))
        cfg["models"] = normalized_models

    active_model = str(raw.get("activeModelId") or "").strip()
    if active_model in {m["id"] for m in cfg["models"]}:
        cfg["activeModelId"] = active_model

    key_map = raw.get("keyMap")
    if isinstance(key_map, dict):
        merged = dict(DEFAULT_KEYMAP)
        for k, v in key_map.items():
            try:
                slot = int(v)
            except (TypeError, ValueError):
                continue
            if 1 <= slot <= 142:
                merged[str(k)] = slot
        cfg["keyMap"] = merged

    calib = raw.get("calibration")
    if isinstance(calib, dict):
        cleaned: dict[str, dict[str, Any]] = {}
        for slot_key, entry in calib.items():
            if not isinstance(entry, dict):
                continue
            try:
                slot = int(slot_key)
            except (TypeError, ValueError):
                continue
            if not 1 <= slot <= 142:
                continue
            order = str(entry.get("channelOrder", "RGB")).upper()
            if order not in CHANNEL_ORDERS:
                order = "RGB"
            item: dict[str, Any] = {"channelOrder": order}
            for g in ("gainR", "gainG", "gainB"):
                try:
                    item[g] = max(0.0, min(1.0, float(entry.get(g, 1.0))))
                except (TypeError, ValueError):
                    item[g] = 1.0
            cleaned[str(slot)] = item
        cfg["calibration"] = cleaned

    presets = raw.get("savedPresets")
    if isinstance(presets, list):
        out = []
        for p in presets:
            if not isinstance(p, dict) or not isinstance(p.get("colors"), dict):
                continue
            colors = {}
            for k, v in p["colors"].items():
                rgb = _clean_rgb(v)
                if rgb is not None:
                    colors[str(k)] = rgb
            out.append({"id": str(p.get("id") or len(out)), "name": str(p.get("name") or "Preset"), "colors": colors})
        cfg["savedPresets"] = out

    if "macros" in raw:
        cfg["macros"] = normalize_macros(raw.get("macros"))
    if "macroBindings" in raw:
        cfg["macroBindings"] = normalize_macro_bindings(raw.get("macroBindings"))
    if raw.get("activeDevice") in VALID_DEVICES:
        cfg["activeDevice"] = raw["activeDevice"]
    he = raw.get("x82HallEffect")
    if isinstance(he, dict):
        pr = he.get("pollingRate", 8000)
        if pr not in (125, 250, 500, 1000, 2000, 4000, 8000):
            pr = 8000
        try:
            prof = max(0, min(3, int(he.get("profile", 0))))
        except (TypeError, ValueError):
            prof = 0
        socd_out: list[list[str]] = []
        if isinstance(he.get("socdPairs"), list):
            for pair in he["socdPairs"][:8]:
                if isinstance(pair, (list, tuple)) and len(pair) == 2:
                    socd_out.append([str(pair[0]), str(pair[1])])
        keys_out: dict[str, dict[str, Any]] = {}
        if isinstance(he.get("keys"), dict):
            for kid, entry in he["keys"].items():
                if not isinstance(entry, dict):
                    continue
                def _f(name: str, lo: float, hi: float, default: float) -> float:
                    try:
                        return round(max(lo, min(hi, float(entry.get(name, default)))), 3)
                    except (TypeError, ValueError):
                        return default
                keys_out[str(kid)] = {
                    "actuationMm": _f("actuationMm", 0.01, 3.4, 1.2),
                    "rtEnabled": bool(entry.get("rtEnabled", False)),
                    "rtPressMm": _f("rtPressMm", 0.01, 2.5, 0.2),
                    "rtReleaseMm": _f("rtReleaseMm", 0.01, 2.5, 0.2),
                    "topDeadzoneMm": _f("topDeadzoneMm", 0.0, 1.0, 0.1),
                    "bottomDeadzoneMm": _f("bottomDeadzoneMm", 0.0, 1.0, 0.1),
                }
        cfg["x82HallEffect"] = {
            "pollingRate": pr,
            "profile": prof,
            "socdPairs": socd_out,
            "keys": keys_out,
        }
    return cfg


MACOS_LAUNCH_AGENT_LABEL = "com.monka.keyboardstudio"


def _startup_args() -> list[str]:
    if getattr(sys, "frozen", False):
        return [sys.executable, "--minimized"]
    main_py = Path(__file__).resolve().parent.parent / "main.py"
    if sys.platform == "win32":
        pyw = Path(sys.executable).with_name("pythonw.exe")
        exe = pyw if pyw.exists() else Path(sys.executable)
        return [str(exe), str(main_py), "--minimized"]
    return [sys.executable, str(main_py), "--minimized"]


def _startup_command() -> str:
    args = _startup_args()
    return " ".join(f'"{a}"' if not a.startswith("--") else a for a in args)


def _set_macos_launch_agent(enabled: bool) -> bool:
    import plistlib

    agents_dir = Path.home() / "Library" / "LaunchAgents"
    plist_path = agents_dir / f"{MACOS_LAUNCH_AGENT_LABEL}.plist"
    try:
        if enabled:
            agents_dir.mkdir(parents=True, exist_ok=True)
            payload = {
                "Label": MACOS_LAUNCH_AGENT_LABEL,
                "ProgramArguments": _startup_args(),
                "RunAtLoad": True,
            }
            with open(plist_path, "wb") as fh:
                plistlib.dump(payload, fh)
        else:
            if plist_path.exists():
                plist_path.unlink()
        return True
    except OSError:
        return False


def _set_linux_autostart(enabled: bool) -> bool:
    xdg_cfg = os.environ.get("XDG_CONFIG_HOME")
    autostart_dir = (Path(xdg_cfg) if xdg_cfg else Path.home() / ".config") / "autostart"
    desktop_path = autostart_dir / "shinooz-studio.desktop"
    try:
        if enabled:
            autostart_dir.mkdir(parents=True, exist_ok=True)
            exec_cmd = _startup_command()
            content = (
                "[Desktop Entry]\n"
                "Type=Application\n"
                "Version=1.0\n"
                "Name=Shinooz Studio\n"
                "Comment=Keyboard Studio for Monka, Attack Shark & Aula\n"
                f"Exec={exec_cmd}\n"
                "Terminal=false\n"
                "X-GNOME-Autostart-enabled=true\n"
            )
            desktop_path.write_text(content, encoding="utf-8")
        else:
            if desktop_path.exists():
                desktop_path.unlink()
        return True
    except OSError:
        return False


def set_start_with_windows(enabled: bool) -> bool:
    """Enable/disable auto-start on login (Windows HKCU Run, macOS LaunchAgent, or Linux XDG)."""
    if sys.platform == "darwin":
        return _set_macos_launch_agent(enabled)
    if sys.platform.startswith("linux"):
        return _set_linux_autostart(enabled)
    try:
        import winreg  # type: ignore
    except ImportError:
        return False
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN_KEY_PATH, 0, winreg.KEY_SET_VALUE) as key:
            if enabled:
                winreg.SetValueEx(key, RUN_VALUE_NAME, 0, winreg.REG_SZ, _startup_command())
            else:
                try:
                    winreg.DeleteValue(key, RUN_VALUE_NAME)
                except FileNotFoundError:
                    pass
        return True
    except OSError:
        return False


class ConfigStore:
    """Thread-safe JSON config file wrapper."""

    def __init__(self, config_dir: str | Path | None = None, apply_startup: bool = True) -> None:
        self.dir = Path(config_dir) if config_dir else default_config_dir()
        self.path = self.dir / "config.json"
        self.apply_startup = apply_startup
        self._lock = threading.RLock()
        self._data = self._load()

    def _load(self) -> dict[str, Any]:
        try:
            with open(self.path, "r", encoding="utf-8") as fh:
                return normalize_config(json.load(fh))
        except (OSError, ValueError):
            return default_config()

    def get(self) -> dict[str, Any]:
        with self._lock:
            return copy.deepcopy(self._data)

    @property
    def calibration(self) -> dict[str, Any]:
        with self._lock:
            return copy.deepcopy(self._data.get("calibration", {}))

    def save(self, raw: Any) -> dict[str, Any]:
        with self._lock:
            prev_startup = self._data.get("startWithWindows")
            cfg = normalize_config(raw)
            self.dir.mkdir(parents=True, exist_ok=True)
            tmp = self.path.with_suffix(".tmp")
            with open(tmp, "w", encoding="utf-8") as fh:
                json.dump(cfg, fh, ensure_ascii=False, indent=2)
            os.replace(tmp, self.path)
            self._data = cfg
            if self.apply_startup and cfg["startWithWindows"] != prev_startup:
                set_start_with_windows(cfg["startWithWindows"])
            return copy.deepcopy(cfg)
