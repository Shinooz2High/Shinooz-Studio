"""Monka 3098 Pro v2 — Keyboard Studio desktop entry point.

Usage:
    python main.py                      # desktop window + tray
    python main.py --minimized          # start hidden in tray
    python main.py --headless-port 8765 # HTTP API only (testing); no RTC auto-sync
"""

from __future__ import annotations

import argparse
import ctypes
import os
import sys
import threading
import time
from pathlib import Path

if getattr(sys, "frozen", False) is False:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from backend import APP_VERSION  # noqa: E402
from backend.server import StudioState, create_server, serve_in_thread  # noqa: E402

APP_TITLE = "Shinooz Studio"
MUTEX_NAME = "Local\\Monka3098ProV2Studio"
ERROR_ALREADY_EXISTS = 183

_mutex_handle: object | None = None


def acquire_single_instance() -> bool:
    global _mutex_handle
    if os.name == "nt":
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.CreateMutexW.restype = ctypes.c_void_p
        kernel32.CreateMutexW.argtypes = [ctypes.c_void_p, ctypes.c_bool, ctypes.c_wchar_p]
        _mutex_handle = kernel32.CreateMutexW(None, False, MUTEX_NAME)
        return ctypes.get_last_error() != ERROR_ALREADY_EXISTS
    try:
        import fcntl
        import tempfile

        lock_path = Path(tempfile.gettempdir()) / "monka-keyboard-studio.lock"
        fh = open(lock_path, "w", encoding="utf-8")
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        fh.write(str(os.getpid()))
        fh.flush()
        _mutex_handle = fh
        return True
    except OSError:
        return False
    except Exception:  # noqa: BLE001
        return True


def message_box(text: str) -> None:
    if os.name == "nt":
        try:
            ctypes.windll.user32.MessageBoxW(None, text, APP_TITLE, 0x40)
            return
        except Exception:  # noqa: BLE001
            pass
    elif sys.platform == "darwin":
        try:
            import subprocess

            escaped = text.replace("\\", "\\\\").replace('"', '\\"')
            title_esc = APP_TITLE.replace("\\", "\\\\").replace('"', '\\"')
            subprocess.run(
                [
                    "osascript",
                    "-e",
                    f'display dialog "{escaped}" with title "{title_esc}" buttons {{"OK"}} default button "OK"',
                ],
                check=False,
                timeout=10,
            )
            return
        except Exception:  # noqa: BLE001
            pass
    elif sys.platform.startswith("linux"):
        try:
            import shutil
            import subprocess

            if shutil.which("notify-send"):
                subprocess.run(["notify-send", APP_TITLE, text], check=False, timeout=5)
                return
            if shutil.which("zenity"):
                subprocess.run(["zenity", "--info", "--title", APP_TITLE, "--text", text], check=False, timeout=10)
                return
        except Exception:  # noqa: BLE001
            pass
    print(text)


def run_headless(port: int, device: str | None = None) -> int:
    state = StudioState(allow_auto_sync=False, initial_device=device)
    server = create_server(port, state)
    try:
        state.connect(auto_sync=False)
    except Exception as exc:  # noqa: BLE001
        print(f"[monka] connect: {exc}", flush=True)
    print(f"[monka] Keyboard Studio {APP_VERSION} ({state.active_device}) headless API at {server.url}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        state.shutdown()
    return 0


def run_desktop(start_minimized: bool, device: str | None = None) -> int:
    if not acquire_single_instance():
        message_box("Shinooz Studio đang chạy (xem khay hệ thống).")
        return 0

    import webview  # pywebview

    state = StudioState(initial_device=device)
    server = create_server(0, state)
    serve_in_thread(server)

    def auto_connect() -> None:
        try:
            state.connect()  # auto RTC sync if Monka + autoSyncTimeOnConnect
        except Exception as exc:  # noqa: BLE001
            print(f"[monka] auto-connect: {exc}", flush=True)

    threading.Thread(target=auto_connect, name="MonkaAutoConnect", daemon=True).start()

    title_map = {
        "x82-pro-he": "Shinooz Studio — Attack Shark X82 Pro HE",
        "aula-win60-he": "Shinooz Studio — Aula WIN 60 HE",
        "aula-win60-he-pro": "Shinooz Studio — Aula WIN 60 HE Pro",
        "aula-win60-he-max": "Shinooz Studio — Aula WIN 60 HE Max",
        "aula-win60-he-se": "Shinooz Studio — Aula WIN 60 HE SE",
    }
    win_title = title_map.get(state.active_device, APP_TITLE)
    window = webview.create_window(
        win_title,
        server.url,
        width=1280,
        height=820,
        min_size=(1024, 700),
        background_color="#111113",
        hidden=start_minimized,
    )

    quitting = {"value": False}
    tray = {"icon": None}

    def show_window(*_args: object) -> None:
        try:
            window.show()
            window.restore()
        except Exception:  # noqa: BLE001
            pass

    def sync_time(*_args: object) -> None:
        try:
            state.sync_rtc()
        except Exception as exc:  # noqa: BLE001
            print(f"[monka] tray RTC sync: {exc}", flush=True)

    def quit_app(*_args: object) -> None:
        quitting["value"] = True
        icon = tray["icon"]
        if icon is not None:
            try:
                icon.stop()
            except Exception:  # noqa: BLE001
                pass
        try:
            window.destroy()
        except Exception:  # noqa: BLE001
            pass

    def on_closing() -> bool:
        if quitting["value"]:
            return True
        if state.config.get().get("minimizeToTray", True) and tray["icon"] is not None:
            window.hide()
            return False
        quitting["value"] = True
        icon = tray["icon"]
        if icon is not None:
            try:
                icon.stop()
            except Exception:  # noqa: BLE001
                pass
        return True

    window.events.closing += on_closing

    # On macOS, pystray's detached NSApplication conflicts with pywebview's Cocoa main loop;
    # macOS already exposes the app in the Dock and standard application menu.
    if sys.platform != "darwin":
        try:
            import pystray
            from backend.app_icon import make_icon_image

            menu = pystray.Menu(
                pystray.MenuItem("Mở Shinooz Studio", show_window, default=True),
                pystray.MenuItem("Đồng bộ giờ", sync_time),
                pystray.Menu.SEPARATOR,
                pystray.MenuItem("Thoát", quit_app),
            )
            icon = pystray.Icon("ShinoozStudio", make_icon_image(64), APP_TITLE, menu)
            icon.run_detached()
            tray["icon"] = icon
        except Exception as exc:  # noqa: BLE001
            print(f"[monka] tray unavailable: {exc}", flush=True)

    try:
        webview.start()
    finally:
        quitting["value"] = True
        if tray["icon"] is not None:
            try:
                tray["icon"].stop()
            except Exception:  # noqa: BLE001
                pass
        server.shutdown()
        server.server_close()
        state.shutdown()
    return 0


def main(argv: list[str] | None = None) -> int:
    log_path = os.environ.get("MONKA_STUDIO_LOG")
    if log_path:
        try:
            fh = open(log_path, "a", encoding="utf-8", buffering=1)
            sys.stdout = fh
            sys.stderr = fh
        except OSError:
            pass
    parser = argparse.ArgumentParser(description=APP_TITLE)
    parser.add_argument("--headless-port", type=int, default=None, help="Run HTTP API only on this port")
    parser.add_argument("--minimized", action="store_true", help="Start hidden in the system tray")
    parser.add_argument(
        "--device",
        choices=(
            "monka-3098",
            "x82-pro-he",
            "aula-win60-he",
            "aula-win60-he-pro",
            "aula-win60-he-max",
            "aula-win60-he-se",
        ),
        default=None,
        help="Start directly in Monka 3098 Pro v2, Attack Shark X82 Pro HE, or Aula WIN 60 HE/Pro/Max/SE mode",
    )
    args = parser.parse_args(argv)
    if args.headless_port is not None:
        return run_headless(args.headless_port, device=args.device)
    return run_desktop(args.minimized, device=args.device)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except BaseException:
        import traceback

        try:
            from backend.config_store import default_config_dir

            err_dir = default_config_dir()
            err_dir.mkdir(parents=True, exist_ok=True)
            (err_dir / "crash.log").write_text(traceback.format_exc(), encoding="utf-8")
        except OSError:
            pass
        raise
