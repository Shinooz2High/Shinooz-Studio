"""Build the macOS desktop app (.app bundle + .dmg) with PyInstaller.

Usage (on macOS):
    cd frontend && npm ci && npm run build && cd ..
    python3 build_macos.py

Output:
    dist/Monka Keyboard Studio.app
    dist/Monka-Keyboard-Studio-macOS-<arch>.dmg
"""

from __future__ import annotations

import platform
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND_DIST = ROOT / "frontend" / "dist"
BUILD_DIR = ROOT / "build"
ICON_PATH = BUILD_DIR / "monka-keyboard-studio.icns"
DIST_ROOT = ROOT / "dist"
APP_DISPLAY_NAME = "Monka Keyboard Studio"
BUNDLE_ID = "com.monka.keyboardstudio"


def main() -> int:
    if sys.platform != "darwin":
        print("WARNING: build_macos.py is intended to run on macOS (darwin).")

    if not (FRONTEND_DIST / "index.html").is_file():
        print(f"ERROR: {FRONTEND_DIST} missing. Run `npm run build` in frontend/ first.")
        return 1

    sys.path.insert(0, str(ROOT))
    from backend.app_icon import write_icns

    write_icns(ICON_PATH)

    work = BUILD_DIR / "pyinstaller_macos"
    staging = BUILD_DIR / "staging_macos"
    for p in (work, staging):
        shutil.rmtree(p, ignore_errors=True)

    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm", "--clean",
        "--onedir", "--windowed",
        "--name", APP_DISPLAY_NAME,
        "--osx-bundle-identifier", BUNDLE_ID,
        "--icon", str(ICON_PATH),
        "--add-data", f"{FRONTEND_DIST}:frontend_dist",
        "--distpath", str(staging),
        "--workpath", str(work),
        "--specpath", str(BUILD_DIR),
        "--hidden-import", "hid",
        "--hidden-import", "webview.platforms.cocoa",
        "--collect-submodules", "webview",
        str(ROOT / "main.py"),
    ]
    print("Running:", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    result = subprocess.run(cmd, cwd=ROOT)
    if result.returncode != 0:
        print("PyInstaller failed.")
        return result.returncode

    built_app = staging / f"{APP_DISPLAY_NAME}.app"
    if not built_app.is_dir():
        print(f"ERROR: expected {built_app}")
        return 1

    DIST_ROOT.mkdir(parents=True, exist_ok=True)
    final_app = DIST_ROOT / f"{APP_DISPLAY_NAME}.app"
    if final_app.exists():
        shutil.rmtree(final_app)
    shutil.move(str(built_app), str(final_app))
    shutil.rmtree(staging, ignore_errors=True)
    print(f"Built macOS app bundle: {final_app}")

    arch = platform.machine() or "universal"
    dmg_path = DIST_ROOT / f"Monka-Keyboard-Studio-macOS-{arch}.dmg"
    if dmg_path.exists():
        dmg_path.unlink()

    if shutil.which("hdiutil"):
        dmg_staging = BUILD_DIR / "dmg_staging"
        shutil.rmtree(dmg_staging, ignore_errors=True)
        dmg_staging.mkdir(parents=True, exist_ok=True)
        shutil.copytree(final_app, dmg_staging / f"{APP_DISPLAY_NAME}.app", symlinks=True)
        (dmg_staging / "Applications").symlink_to("/Applications")
        dmg_cmd = [
            "hdiutil", "create",
            "-volname", APP_DISPLAY_NAME,
            "-srcfolder", str(dmg_staging),
            "-ov",
            "-format", "UDZO",
            str(dmg_path),
        ]
        print("Creating DMG:", " ".join(f'"{c}"' if " " in c else c for c in dmg_cmd))
        dmg_res = subprocess.run(dmg_cmd, cwd=ROOT)
        shutil.rmtree(dmg_staging, ignore_errors=True)
        if dmg_res.returncode == 0 and dmg_path.is_file():
            print(f"Built macOS DMG: {dmg_path} ({dmg_path.stat().st_size:,} bytes)")
        else:
            print("WARNING: hdiutil failed; falling back to zip archive.")
            zip_base = DIST_ROOT / f"Monka-Keyboard-Studio-macOS-{arch}"
            shutil.make_archive(str(zip_base), "zip", root_dir=DIST_ROOT, base_dir=f"{APP_DISPLAY_NAME}.app")
    return 0


if __name__ == "__main__":
    sys.exit(main())
