"""Cross-platform software Macro Engine (Windows SendInput/WH_KEYBOARD_LL + macOS CoreGraphics).

Safely executes keyboard/mouse/delay macro sequences without risking keyboard
flash memory corruption, and works across USB, 2.4GHz wireless, and Bluetooth.
"""

from __future__ import annotations

import ctypes
import os
import sys
import threading
import time
from typing import Any, Callable

if os.name == "nt":
    from ctypes import wintypes
else:
    wintypes = None  # type: ignore[assignment]

# Magic dwExtraInfo tag to distinguish macro-injected inputs from real user presses
MACRO_EXTRA_INFO = 0x4D4B3330  # "MK30"

# Win32 constants
WH_KEYBOARD_LL = 13
WM_KEYDOWN = 0x0100
WM_KEYUP = 0x0101
WM_SYSKEYDOWN = 0x0104
WM_SYSKEYUP = 0x0105
WM_QUIT = 0x0012

INPUT_MOUSE = 0
INPUT_KEYBOARD = 1

KEYEVENTF_EXTENDEDKEY = 0x0001
KEYEVENTF_KEYUP = 0x0002

MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004
MOUSEEVENTF_RIGHTDOWN = 0x0008
MOUSEEVENTF_RIGHTUP = 0x0010
MOUSEEVENTF_MIDDLEDOWN = 0x0020
MOUSEEVENTF_MIDDLEUP = 0x0040

# Virtual keys that require KEYEVENTF_EXTENDEDKEY
EXTENDED_VKS = {
    0x21, 0x22, 0x23, 0x24,  # PgUp, PgDn, End, Home
    0x25, 0x26, 0x27, 0x28,  # Left, Up, Right, Down
    0x2D, 0x2E,              # Ins, Del
    0x5B, 0x5C, 0x5D,        # LWin, RWin, Apps
    0x6F,                    # Numpad /
    0xA3, 0xA5,              # RCtrl, RAlt
}

VALID_EVENT_TYPES = ("key_down", "key_up", "mouse_down", "mouse_up", "delay")
VALID_MOUSE_BUTTONS = ("left", "middle", "right")
VALID_BIND_MODES = ("once", "repeat", "toggle", "hold")


def normalize_macro_events(raw_events: Any) -> list[dict[str, Any]]:
    """Validate and sanitize a list of macro events."""
    if not isinstance(raw_events, list):
        return []
    out: list[dict[str, Any]] = []
    for item in raw_events:
        if not isinstance(item, dict):
            continue
        etype = str(item.get("type", "")).lower()
        if etype not in VALID_EVENT_TYPES:
            continue
        if etype == "delay":
            try:
                ms = max(1, min(60000, int(round(float(item.get("ms", 20))))))
            except (TypeError, ValueError):
                ms = 20
            out.append({"type": "delay", "ms": ms})
        elif etype in ("key_down", "key_up"):
            try:
                vk = int(item.get("vk", 0))
            except (TypeError, ValueError):
                continue
            if not 1 <= vk <= 254:
                continue
            label = str(item.get("label") or f"VK_{vk}")[:24]
            out.append({"type": etype, "vk": vk, "label": label})
        elif etype in ("mouse_down", "mouse_up"):
            btn = str(item.get("button", "left")).lower()
            if btn not in VALID_MOUSE_BUTTONS:
                btn = "left"
            out.append({"type": etype, "button": btn})
    return out


def normalize_macros(raw_macros: Any) -> list[dict[str, Any]]:
    """Validate and sanitize macro list."""
    if not isinstance(raw_macros, list):
        return []
    out: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, item in enumerate(raw_macros):
        if not isinstance(item, dict):
            continue
        mid = str(item.get("id") or f"macro-{idx + 1}").strip()
        if not mid or mid in seen_ids:
            mid = f"macro-{idx + 1}"
        seen_ids.add(mid)
        name = str(item.get("name") or f"Macro {idx + 1}").strip()[:48] or f"Macro {idx + 1}"
        events = normalize_macro_events(item.get("events"))
        out.append({"id": mid, "name": name, "events": events})
    return out


def normalize_macro_bindings(raw_bindings: Any) -> dict[str, dict[str, Any]]:
    """Validate and sanitize keyId -> macro binding map."""
    if not isinstance(raw_bindings, dict):
        return {}
    out: dict[str, dict[str, Any]] = {}
    for key_id, entry in raw_bindings.items():
        if not isinstance(entry, dict):
            continue
        macro_id = str(entry.get("macroId") or "").strip()
        if not macro_id:
            continue
        try:
            vk = int(entry.get("vk", 0))
        except (TypeError, ValueError):
            continue
        if not 1 <= vk <= 254:
            continue
        mode = str(entry.get("mode", "once")).lower()
        if mode not in VALID_BIND_MODES:
            mode = "once"
        try:
            repeat_count = max(1, min(255, int(entry.get("repeatCount", 1))))
        except (TypeError, ValueError):
            repeat_count = 1
        enabled = bool(entry.get("enabled", True))
        out[str(key_id)] = {
            "macroId": macro_id,
            "vk": vk,
            "mode": mode,
            "repeatCount": repeat_count,
            "enabled": enabled,
        }
    return out


# ---- Win32 SendInput / Hook Structures ----

if os.name == "nt":
    ULONG_PTR = ctypes.c_uint64 if ctypes.sizeof(ctypes.c_void_p) == 8 else ctypes.c_uint32

    class _MOUSEINPUT(ctypes.Structure):
        _fields_ = [
            ("dx", wintypes.LONG),
            ("dy", wintypes.LONG),
            ("mouseData", wintypes.DWORD),
            ("dwFlags", wintypes.DWORD),
            ("time", wintypes.DWORD),
            ("dwExtraInfo", ULONG_PTR),
        ]

    class _KEYBDINPUT(ctypes.Structure):
        _fields_ = [
            ("wVk", wintypes.WORD),
            ("wScan", wintypes.WORD),
            ("dwFlags", wintypes.DWORD),
            ("time", wintypes.DWORD),
            ("dwExtraInfo", ULONG_PTR),
        ]

    class _HARDWAREINPUT(ctypes.Structure):
        _fields_ = [
            ("uMsg", wintypes.DWORD),
            ("wParamL", wintypes.WORD),
            ("wParamH", wintypes.WORD),
        ]

    class _INPUT_UNION(ctypes.Union):
        _fields_ = [("mi", _MOUSEINPUT), ("ki", _KEYBDINPUT), ("hi", _HARDWAREINPUT)]

    class _INPUT(ctypes.Structure):
        _fields_ = [("type", wintypes.DWORD), ("ii", _INPUT_UNION)]

    class _KBDLLHOOKSTRUCT(ctypes.Structure):
        _fields_ = [
            ("vkCode", wintypes.DWORD),
            ("scanCode", wintypes.DWORD),
            ("flags", wintypes.DWORD),
            ("time", wintypes.DWORD),
            ("dwExtraInfo", ULONG_PTR),
        ]

    _HOOKPROC = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, ctypes.c_int, wintypes.WPARAM, wintypes.LPARAM)

    _user32 = ctypes.WinDLL("user32", use_last_error=True)
    _kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

    _user32.SendInput.argtypes = [wintypes.UINT, ctypes.POINTER(_INPUT), ctypes.c_int]
    _user32.SendInput.restype = wintypes.UINT
    _user32.MapVirtualKeyW.argtypes = [wintypes.UINT, wintypes.UINT]
    _user32.MapVirtualKeyW.restype = wintypes.UINT
    _user32.SetWindowsHookExW.argtypes = [ctypes.c_int, _HOOKPROC, wintypes.HINSTANCE, wintypes.DWORD]
    _user32.SetWindowsHookExW.restype = wintypes.HHOOK
    _user32.UnhookWindowsHookEx.argtypes = [wintypes.HHOOK]
    _user32.UnhookWindowsHookEx.restype = wintypes.BOOL
    _user32.CallNextHookEx.argtypes = [wintypes.HHOOK, ctypes.c_int, wintypes.WPARAM, wintypes.LPARAM]
    _user32.CallNextHookEx.restype = ctypes.c_ssize_t
    _user32.GetMessageW.argtypes = [ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT]
    _user32.GetMessageW.restype = wintypes.BOOL
    _user32.PostThreadMessageW.argtypes = [wintypes.DWORD, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    _user32.PostThreadMessageW.restype = wintypes.BOOL
    _kernel32.GetCurrentThreadId.argtypes = []
    _kernel32.GetCurrentThreadId.restype = wintypes.DWORD


def win32_send_event(event: dict[str, Any]) -> None:
    """Inject a single keyboard or mouse event using Win32 SendInput."""
    if os.name != "nt":
        return
    etype = event.get("type")
    if etype in ("key_down", "key_up"):
        vk = int(event["vk"])
        scan = _user32.MapVirtualKeyW(vk, 0) & 0xFFFF
        flags = KEYEVENTF_KEYUP if etype == "key_up" else 0
        if vk in EXTENDED_VKS:
            flags |= KEYEVENTF_EXTENDEDKEY
        inp = _INPUT(
            type=INPUT_KEYBOARD,
            ii=_INPUT_UNION(
                ki=_KEYBDINPUT(
                    wVk=vk,
                    wScan=scan,
                    dwFlags=flags,
                    time=0,
                    dwExtraInfo=MACRO_EXTRA_INFO,
                )
            ),
        )
        _user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(_INPUT))
    elif etype in ("mouse_down", "mouse_up"):
        btn = event.get("button", "left")
        flag_map = {
            ("mouse_down", "left"): MOUSEEVENTF_LEFTDOWN,
            ("mouse_up", "left"): MOUSEEVENTF_LEFTUP,
            ("mouse_down", "right"): MOUSEEVENTF_RIGHTDOWN,
            ("mouse_up", "right"): MOUSEEVENTF_RIGHTUP,
            ("mouse_down", "middle"): MOUSEEVENTF_MIDDLEDOWN,
            ("mouse_up", "middle"): MOUSEEVENTF_MIDDLEUP,
        }
        flag = flag_map.get((etype, btn))
        if flag:
            inp = _INPUT(
                type=INPUT_MOUSE,
                ii=_INPUT_UNION(
                    mi=_MOUSEINPUT(dx=0, dy=0, mouseData=0, dwFlags=flag, time=0, dwExtraInfo=MACRO_EXTRA_INFO)
                ),
            )
            _user32.SendInput(1, ctypes.byref(inp), ctypes.sizeof(_INPUT))


# ---- macOS CoreGraphics (CGEvent) Keycode Map & Bindings ----

# Maps Win32 Virtual-Key codes (used by frontend vkCodes.ts) -> macOS Carbon/CGKeyCode
VK_TO_MAC_KEYCODE: dict[int, int] = {
    0x41: 0x00, 0x53: 0x01, 0x44: 0x02, 0x46: 0x03, 0x48: 0x04, 0x47: 0x05,
    0x5A: 0x06, 0x58: 0x07, 0x43: 0x08, 0x56: 0x09, 0x42: 0x0B, 0x51: 0x0C,
    0x57: 0x0D, 0x45: 0x0E, 0x52: 0x0F, 0x59: 0x10, 0x54: 0x11, 0x31: 0x12,
    0x32: 0x13, 0x33: 0x14, 0x34: 0x15, 0x36: 0x16, 0x35: 0x17, 0xBB: 0x18,
    0x39: 0x19, 0x37: 0x1A, 0xBD: 0x1B, 0x38: 0x1C, 0x30: 0x1D, 0xDD: 0x1E,
    0x4F: 0x1F, 0x55: 0x20, 0xDB: 0x21, 0x49: 0x22, 0x50: 0x23, 0x0D: 0x24,
    0x4C: 0x25, 0x4A: 0x26, 0xDE: 0x27, 0x4B: 0x28, 0xBA: 0x29, 0xDC: 0x2A,
    0xBC: 0x2B, 0xBF: 0x2C, 0x4E: 0x2D, 0x4D: 0x2E, 0xBE: 0x2F, 0x09: 0x30,
    0x20: 0x31, 0xC0: 0x32, 0x08: 0x33, 0x1B: 0x35,
    0x5B: 0x37, 0x5C: 0x36,  # Command (LWin / RWin)
    0xA0: 0x38, 0x10: 0x38, 0xA1: 0x3C,  # Shift
    0x14: 0x39,  # Caps Lock
    0xA4: 0x3A, 0x12: 0x3A, 0xA5: 0x3D,  # Option / Alt
    0xA2: 0x3B, 0x11: 0x3B, 0xA3: 0x3E,  # Control
    0x70: 0x7A, 0x71: 0x78, 0x72: 0x63, 0x73: 0x76, 0x74: 0x60, 0x75: 0x61,
    0x76: 0x62, 0x77: 0x64, 0x78: 0x65, 0x79: 0x6D, 0x7A: 0x67, 0x7B: 0x6F,
    0x24: 0x73, 0x21: 0x74, 0x2E: 0x75, 0x23: 0x77, 0x22: 0x79,
    0x25: 0x7B, 0x27: 0x7C, 0x28: 0x7D, 0x26: 0x7E,
    0x60: 0x52, 0x61: 0x53, 0x62: 0x54, 0x63: 0x55, 0x64: 0x56, 0x65: 0x57,
    0x66: 0x58, 0x67: 0x59, 0x68: 0x5B, 0x69: 0x5C, 0x6E: 0x41,
    0x6A: 0x43, 0x6B: 0x45, 0x6D: 0x4E, 0x6F: 0x4B,
}
MAC_KEYCODE_TO_VK: dict[int, int] = {code: vk for vk, code in VK_TO_MAC_KEYCODE.items()}

_mac_cg: Any = None
_mac_cf: Any = None


class _CGPoint(ctypes.Structure):
    _fields_ = [("x", ctypes.c_double), ("y", ctypes.c_double)]


def _ensure_macos_frameworks() -> tuple[Any, Any]:
    global _mac_cg, _mac_cf
    if _mac_cg is not None and _mac_cf is not None:
        return _mac_cg, _mac_cf

    cg = ctypes.CDLL("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices")
    cf = ctypes.CDLL("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")

    cg.CGEventCreate.argtypes = [ctypes.c_void_p]
    cg.CGEventCreate.restype = ctypes.c_void_p
    cg.CGEventGetLocation.argtypes = [ctypes.c_void_p]
    cg.CGEventGetLocation.restype = _CGPoint
    cg.CGEventCreateKeyboardEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint16, ctypes.c_bool]
    cg.CGEventCreateKeyboardEvent.restype = ctypes.c_void_p
    cg.CGEventCreateMouseEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint32, _CGPoint, ctypes.c_uint32]
    cg.CGEventCreateMouseEvent.restype = ctypes.c_void_p
    cg.CGEventSetIntegerValueField.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int64]
    cg.CGEventSetIntegerValueField.restype = None
    cg.CGEventGetIntegerValueField.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
    cg.CGEventGetIntegerValueField.restype = ctypes.c_int64
    cg.CGEventPost.argtypes = [ctypes.c_uint32, ctypes.c_void_p]
    cg.CGEventPost.restype = None

    cf.CFRelease.argtypes = [ctypes.c_void_p]
    cf.CFRelease.restype = None
    cf.CFMachPortCreateRunLoopSource.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_long]
    cf.CFMachPortCreateRunLoopSource.restype = ctypes.c_void_p
    cf.CFRunLoopGetCurrent.argtypes = []
    cf.CFRunLoopGetCurrent.restype = ctypes.c_void_p
    cf.CFRunLoopAddSource.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p]
    cf.CFRunLoopAddSource.restype = None
    cf.CFRunLoopRun.argtypes = []
    cf.CFRunLoopRun.restype = None
    cf.CFRunLoopStop.argtypes = [ctypes.c_void_p]
    cf.CFRunLoopStop.restype = None

    _mac_cg, _mac_cf = cg, cf
    return cg, cf


def macos_send_event(event: dict[str, Any]) -> None:
    """Inject a single keyboard or mouse event on macOS via CoreGraphics CGEventPost."""
    if sys.platform != "darwin":
        return
    cg, cf = _ensure_macos_frameworks()
    etype = event.get("type")
    kCGHIDEventTap = 0
    kCGEventSourceUserData = 42

    if etype in ("key_down", "key_up"):
        vk = int(event["vk"])
        keycode = VK_TO_MAC_KEYCODE.get(vk)
        if keycode is None:
            return
        ev = cg.CGEventCreateKeyboardEvent(None, keycode, etype == "key_down")
        if ev:
            try:
                cg.CGEventSetIntegerValueField(ev, kCGEventSourceUserData, MACRO_EXTRA_INFO)
                cg.CGEventPost(kCGHIDEventTap, ev)
            finally:
                cf.CFRelease(ev)
    elif etype in ("mouse_down", "mouse_up"):
        btn = event.get("button", "left")
        # kCGEventLeftMouseDown=1, Up=2, RightDown=3, RightUp=4, OtherDown=25, OtherUp=26
        event_map = {
            ("mouse_down", "left"): (1, 0),
            ("mouse_up", "left"): (2, 0),
            ("mouse_down", "right"): (3, 1),
            ("mouse_up", "right"): (4, 1),
            ("mouse_down", "middle"): (25, 2),
            ("mouse_up", "middle"): (26, 2),
        }
        mapped = event_map.get((etype, btn))
        if not mapped:
            return
        probe = cg.CGEventCreate(None)
        pos = _CGPoint(0.0, 0.0)
        if probe:
            try:
                pos = cg.CGEventGetLocation(probe)
            finally:
                cf.CFRelease(probe)
        ev = cg.CGEventCreateMouseEvent(None, mapped[0], pos, mapped[1])
        if ev:
            try:
                cg.CGEventSetIntegerValueField(ev, kCGEventSourceUserData, MACRO_EXTRA_INFO)
                cg.CGEventPost(kCGHIDEventTap, ev)
            finally:
                cf.CFRelease(ev)


def default_send_event(event: dict[str, Any]) -> None:
    if os.name == "nt":
        win32_send_event(event)
    elif sys.platform == "darwin":
        macos_send_event(event)


class MacroEngine:
    """Manages macro definitions, key bindings, global trigger hook, and playback."""

    def __init__(
        self,
        sender: Callable[[dict[str, Any]], None] | None = None,
        enable_hook: bool = True,
    ) -> None:
        self._sender = sender or default_send_event
        self._enable_hook_feature = enable_hook and (os.name == "nt" or sys.platform == "darwin")
        self._lock = threading.RLock()
        self._enabled = True
        self._recording = False
        self._macros: dict[str, dict[str, Any]] = {}
        self._bindings_by_vk: dict[int, dict[str, Any]] = {}
        self._active_runs: dict[str, threading.Event] = {}
        self._held_vks: set[int] = set()

        self._hook_thread: threading.Thread | None = None
        self._hook_tid: int | None = None
        self._hook_handle: Any = None
        self._hook_proc_ref: Any = None
        self._mac_runloop: Any = None

    def configure(
        self,
        macros: list[dict[str, Any]],
        bindings: dict[str, dict[str, Any]],
        enabled: bool = True,
    ) -> None:
        """Hot-reload macro definitions and key bindings from config."""
        norm_macros = normalize_macros(macros)
        norm_bindings = normalize_macro_bindings(bindings)
        with self._lock:
            self._enabled = bool(enabled)
            self._macros = {m["id"]: m for m in norm_macros}
            self._bindings_by_vk = {}
            for key_id, b in norm_bindings.items():
                if b["enabled"] and b["macroId"] in self._macros:
                    self._bindings_by_vk[int(b["vk"])] = {**b, "keyId": key_id}
            need_hook = self._enable_hook_feature and self._enabled and bool(self._bindings_by_vk)

        if need_hook:
            self._ensure_hook_started()
        else:
            self._stop_hook()

    def set_recording(self, active: bool) -> None:
        with self._lock:
            self._recording = bool(active)
            if self._recording:
                self.stop_all()

    def status(self) -> dict[str, Any]:
        with self._lock:
            return {
                "enabled": self._enabled,
                "recording": self._recording,
                "hookActive": self._hook_thread is not None and self._hook_thread.is_alive(),
                "macroCount": len(self._macros),
                "bindingCount": len(self._bindings_by_vk),
                "activeRuns": len(self._active_runs),
            }

    def play_macro(
        self,
        macro_id: str,
        mode: str = "once",
        repeat_count: int = 1,
        run_key: str | None = None,
    ) -> bool:
        """Start playing a macro on a background thread. Returns False if macro not found."""
        with self._lock:
            macro = self._macros.get(macro_id)
            if not macro or not macro.get("events"):
                return False
            events = [dict(e) for e in macro["events"]]
            key = run_key or f"manual:{macro_id}"
            # Stop any existing run with the same key
            prev = self._active_runs.pop(key, None)
            if prev is not None:
                prev.set()
            stop_ev = threading.Event()
            self._active_runs[key] = stop_ev

        t = threading.Thread(
            target=self._run_loop,
            args=(key, events, mode, max(1, min(255, int(repeat_count))), stop_ev),
            name=f"MacroRun-{macro_id}",
            daemon=True,
        )
        t.start()
        return True

    def stop_run(self, run_key: str) -> None:
        with self._lock:
            ev = self._active_runs.pop(run_key, None)
        if ev is not None:
            ev.set()

    def stop_all(self) -> None:
        with self._lock:
            evs = list(self._active_runs.values())
            self._active_runs.clear()
            self._held_vks.clear()
        for ev in evs:
            ev.set()

    def shutdown(self) -> None:
        self.stop_all()
        self._stop_hook()

    def _run_loop(
        self,
        run_key: str,
        events: list[dict[str, Any]],
        mode: str,
        repeat_count: int,
        stop_ev: threading.Event,
    ) -> None:
        pressed_keys: set[int] = set()
        pressed_mouse: set[str] = set()
        try:
            loops = 1 if mode == "once" else (repeat_count if mode == "repeat" else 10**9)
            for _ in range(loops):
                if stop_ev.is_set():
                    break
                for ev in events:
                    if stop_ev.is_set():
                        break
                    etype = ev["type"]
                    if etype == "delay":
                        if stop_ev.wait(ev["ms"] / 1000.0):
                            break
                    else:
                        if etype == "key_down":
                            pressed_keys.add(int(ev["vk"]))
                        elif etype == "key_up":
                            pressed_keys.discard(int(ev["vk"]))
                        elif etype == "mouse_down":
                            pressed_mouse.add(str(ev["button"]))
                        elif etype == "mouse_up":
                            pressed_mouse.discard(str(ev["button"]))
                        try:
                            self._sender(ev)
                        except Exception:  # noqa: BLE001
                            pass
                # Small breather between infinite loops to prevent 100% CPU if no delay event
                if mode in ("toggle", "hold") and not any(e["type"] == "delay" for e in events):
                    if stop_ev.wait(0.015):
                        break
        finally:
            # Release any keys/buttons left pressed if stopped mid-sequence
            for vk in list(pressed_keys):
                try:
                    self._sender({"type": "key_up", "vk": vk})
                except Exception:  # noqa: BLE001
                    pass
            for btn in list(pressed_mouse):
                try:
                    self._sender({"type": "mouse_up", "button": btn})
                except Exception:  # noqa: BLE001
                    pass
            with self._lock:
                if self._active_runs.get(run_key) is stop_ev:
                    self._active_runs.pop(run_key, None)

    def _handle_key_event(self, vk: int, is_down: bool, extra_info: int) -> bool:
        """Process a low-level keyboard event. Returns True to suppress the original key."""
        if extra_info == MACRO_EXTRA_INFO:
            return False
        with self._lock:
            if not self._enabled or self._recording:
                return False
            binding = self._bindings_by_vk.get(vk)
            if not binding:
                return False
            mode = binding["mode"]
            macro_id = binding["macroId"]
            repeat_count = binding["repeatCount"]
            run_key = f"vk:{vk}"

            if is_down:
                if vk in self._held_vks:
                    # Ignore OS auto-repeat while key is physically held
                    return True
                self._held_vks.add(vk)

                if mode == "toggle":
                    if run_key in self._active_runs:
                        self.stop_run(run_key)
                    else:
                        self.play_macro(macro_id, mode="toggle", run_key=run_key)
                elif mode == "hold":
                    self.play_macro(macro_id, mode="hold", run_key=run_key)
                elif mode == "repeat":
                    self.play_macro(macro_id, mode="repeat", repeat_count=repeat_count, run_key=run_key)
                else:
                    self.play_macro(macro_id, mode="once", run_key=run_key)
                return True
            else:
                self._held_vks.discard(vk)
                if mode == "hold":
                    self.stop_run(run_key)
                return True

    def _ensure_hook_started(self) -> None:
        if not self._enable_hook_feature:
            return
        with self._lock:
            if self._hook_thread is not None and self._hook_thread.is_alive():
                return
            self._hook_thread = threading.Thread(
                target=self._hook_loop,
                name="MonkaMacroHook",
                daemon=True,
            )
            self._hook_thread.start()

    def _stop_hook(self) -> None:
        if sys.platform == "darwin":
            with self._lock:
                rl = self._mac_runloop
                thread = self._hook_thread
            if rl:
                try:
                    _, cf = _ensure_macos_frameworks()
                    cf.CFRunLoopStop(rl)
                except Exception:  # noqa: BLE001
                    pass
            if thread and thread.is_alive() and thread is not threading.current_thread():
                thread.join(timeout=1.0)
            with self._lock:
                self._hook_thread = None
                self._mac_runloop = None
                self._hook_handle = None
            return
        if os.name != "nt":
            return
        with self._lock:
            tid = self._hook_tid
            thread = self._hook_thread
        if tid:
            try:
                _user32.PostThreadMessageW(tid, WM_QUIT, 0, 0)
            except Exception:  # noqa: BLE001
                pass
        if thread and thread.is_alive() and thread is not threading.current_thread():
            thread.join(timeout=1.0)
        with self._lock:
            self._hook_thread = None
            self._hook_tid = None
            self._hook_handle = None

    def _hook_loop_macos(self) -> None:
        try:
            cg, cf = _ensure_macos_frameworks()
        except Exception:  # noqa: BLE001
            return

        kCGEventKeyDown = 10
        kCGEventKeyUp = 11
        kCGKeyboardEventKeycode = 9
        kCGEventSourceUserData = 42
        kCGSessionEventTap = 1
        kCGHeadInsertEventTap = 0
        kCGEventTapOptionDefault = 0

        _TAP_CB = ctypes.CFUNCTYPE(
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.c_void_p,
            ctypes.c_void_p,
        )
        cg.CGEventTapCreate.argtypes = [
            ctypes.c_uint32,
            ctypes.c_uint32,
            ctypes.c_uint32,
            ctypes.c_uint64,
            _TAP_CB,
            ctypes.c_void_p,
        ]
        cg.CGEventTapCreate.restype = ctypes.c_void_p
        cg.CGEventTapEnable.argtypes = [ctypes.c_void_p, ctypes.c_bool]
        cg.CGEventTapEnable.restype = None

        def _cb(_proxy: Any, ev_type: int, event: Any, _refcon: Any) -> Any:
            if ev_type in (kCGEventKeyDown, kCGEventKeyUp) and event:
                keycode = int(cg.CGEventGetIntegerValueField(event, kCGKeyboardEventKeycode))
                extra = int(cg.CGEventGetIntegerValueField(event, kCGEventSourceUserData))
                vk = MAC_KEYCODE_TO_VK.get(keycode)
                if vk is not None:
                    if self._handle_key_event(vk, ev_type == kCGEventKeyDown, extra):
                        return None
            return event

        self._hook_proc_ref = _TAP_CB(_cb)
        mask = (1 << kCGEventKeyDown) | (1 << kCGEventKeyUp)
        tap = cg.CGEventTapCreate(
            kCGSessionEventTap,
            kCGHeadInsertEventTap,
            kCGEventTapOptionDefault,
            mask,
            self._hook_proc_ref,
            None,
        )
        if not tap:
            # Accessibility permission not granted yet
            return

        source = cf.CFMachPortCreateRunLoopSource(None, tap, 0)
        runloop = cf.CFRunLoopGetCurrent()
        mode_sym = ctypes.c_void_p.in_dll(cf, "kCFRunLoopCommonModes")
        cf.CFRunLoopAddSource(runloop, source, mode_sym)
        cg.CGEventTapEnable(tap, True)
        with self._lock:
            self._hook_handle = tap
            self._mac_runloop = runloop
        try:
            cf.CFRunLoopRun()
        finally:
            try:
                cg.CGEventTapEnable(tap, False)
                cf.CFRelease(source)
                cf.CFRelease(tap)
            except Exception:  # noqa: BLE001
                pass
            with self._lock:
                self._hook_handle = None
                self._mac_runloop = None

    def _hook_loop(self) -> None:
        if sys.platform == "darwin":
            self._hook_loop_macos()
            return
        if os.name != "nt":
            return
        tid = int(_kernel32.GetCurrentThreadId())
        with self._lock:
            self._hook_tid = tid

        def _proc(n_code: int, w_param: int, l_param: int) -> int:
            if n_code >= 0 and l_param:
                info = ctypes.cast(l_param, ctypes.POINTER(_KBDLLHOOKSTRUCT)).contents
                if w_param in (WM_KEYDOWN, WM_SYSKEYDOWN):
                    if self._handle_key_event(int(info.vkCode), True, int(info.dwExtraInfo)):
                        return 1
                elif w_param in (WM_KEYUP, WM_SYSKEYUP):
                    if self._handle_key_event(int(info.vkCode), False, int(info.dwExtraInfo)):
                        return 1
            return int(_user32.CallNextHookEx(self._hook_handle, n_code, w_param, l_param))

        self._hook_proc_ref = _HOOKPROC(_proc)
        hhook = _user32.SetWindowsHookExW(WH_KEYBOARD_LL, self._hook_proc_ref, None, 0)
        if not hhook:
            with self._lock:
                self._hook_tid = None
            return
        with self._lock:
            self._hook_handle = hhook

        msg = wintypes.MSG()
        try:
            while _user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
                pass
        finally:
            try:
                _user32.UnhookWindowsHookEx(hhook)
            except Exception:  # noqa: BLE001
                pass
            with self._lock:
                self._hook_handle = None
                self._hook_tid = None
