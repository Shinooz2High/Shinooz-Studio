"""Build the Linux desktop app bundle (.tar.gz) with PyInstaller.

Usage (on Linux):
    cd frontend && npm ci && npm run build && cd ..
    python3 build_linux.py

Output:
    dist/Shinooz-Studio-Linux-<arch>/shinooz-studio
    dist/Shinooz-Studio-Linux-<arch>.tar.gz
"""

from __future__ import annotations

import os
import platform
import shutil
import stat
import subprocess
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND_DIST = ROOT / "frontend" / "dist"
BUILD_DIR = ROOT / "build"
DIST_ROOT = ROOT / "dist"
LINUX_ASSETS = ROOT / "linux"
BIN_NAME = "shinooz-studio"


def _write_desktop_entry(dest: Path) -> None:
    content = (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Version=1.0\n"
        "Name=Shinooz Studio\n"
        "Comment=Cross-platform Keyboard Studio (Monka, Attack Shark, Aula)\n"
        "Exec=shinooz-studio\n"
        "Icon=shinooz-studio\n"
        "Terminal=false\n"
        "Categories=Utility;HardwareSettings;\n"
    )
    dest.write_text(content, encoding="utf-8")


def _write_bundle_readme(dest: Path) -> None:
    content = (
        "Shinooz Studio — Linux Package\n"
        "==============================\n\n"
        "1. Install USB HID udev rules (required once for non-root USB access):\n"
        "   chmod +x install-udev.sh && ./install-udev.sh\n"
        "   (Then unplug and replug your keyboard.)\n\n"
        "2. Run Shinooz Studio:\n"
        "   ./shinooz-studio\n\n"
        "Note: On Ubuntu/Debian, make sure WebKitGTK is installed:\n"
        "   sudo apt install -y libwebkit2gtk-4.1-0 python3-gi gir1.2-webkit2-4.1\n"
    )
    dest.write_text(content, encoding="utf-8")


def main() -> int:
    if not sys.platform.startswith("linux"):
        print("WARNING: build_linux.py is intended to run on Linux.")

    if not (FRONTEND_DIST / "index.html").is_file():
        print(f"ERROR: {FRONTEND_DIST} missing. Run `npm run build` in frontend/ first.")
        return 1

    sys.path.insert(0, str(ROOT))
    from backend.app_icon import write_png

    icon_path = BUILD_DIR / "shinooz-studio.png"
    write_png(icon_path, size=256)

    work = BUILD_DIR / "pyinstaller_linux"
    staging = BUILD_DIR / "staging_linux"
    for p in (work, staging):
        shutil.rmtree(p, ignore_errors=True)

    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm", "--clean",
        "--onefile", "--windowed",
        "--name", BIN_NAME,
        "--add-data", f"{FRONTEND_DIST}:frontend_dist",
        "--distpath", str(staging),
        "--workpath", str(work),
        "--specpath", str(BUILD_DIR),
        "--hidden-import", "hid",
        "--hidden-import", "webview.platforms.gtk",
        "--hidden-import", "webview.platforms.qt",
        "--collect-submodules", "webview",
        str(ROOT / "main.py"),
    ]
    print("Running:", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    result = subprocess.run(cmd, cwd=ROOT)
    if result.returncode != 0:
        print("PyInstaller failed.")
        return result.returncode

    built_bin = staging / BIN_NAME
    if not built_bin.is_file():
        print(f"ERROR: expected {built_bin}")
        return 1

    arch = platform.machine() or "x86_64"
    bundle_name = f"Shinooz-Studio-Linux-{arch}"
    bundle_dir = DIST_ROOT / bundle_name
    if bundle_dir.exists():
        shutil.rmtree(bundle_dir)
    bundle_dir.mkdir(parents=True, exist_ok=True)

    target_bin = bundle_dir / BIN_NAME
    shutil.move(str(built_bin), str(target_bin))
    target_bin.chmod(target_bin.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

    shutil.copy2(icon_path, bundle_dir / "shinooz-studio.png")
    _write_desktop_entry(bundle_dir / "shinooz-studio.desktop")
    _write_bundle_readme(bundle_dir / "README.txt")

    if (LINUX_ASSETS / "99-shinooz-studio.rules").is_file():
        shutil.copy2(LINUX_ASSETS / "99-shinooz-studio.rules", bundle_dir / "99-shinooz-studio.rules")
    if (LINUX_ASSETS / "install-udev.sh").is_file():
        dst_script = bundle_dir / "install-udev.sh"
        shutil.copy2(LINUX_ASSETS / "install-udev.sh", dst_script)
        dst_script.chmod(dst_script.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

    shutil.rmtree(staging, ignore_errors=True)

    archive_path = DIST_ROOT / f"{bundle_name}.tar.gz"
    if archive_path.exists():
        archive_path.unlink()
    with tarfile.open(archive_path, "w:gz") as tar:
        tar.add(bundle_dir, arcname=bundle_name)

    print(f"Built Linux bundle: {archive_path} ({archive_path.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
