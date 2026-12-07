"""Build the Windows desktop app with PyInstaller.

Output: dist/Monka Keyboard Studio/monka-keyboard-studio.exe (--onefile --windowed)
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND_DIST = ROOT / "frontend" / "dist"
BUILD_DIR = ROOT / "build"
ICON_PATH = BUILD_DIR / "monka-keyboard-studio.ico"
DIST_ROOT = ROOT / "dist"
APP_NAME = "monka-keyboard-studio"
FINAL_DIR = DIST_ROOT / "Monka Keyboard Studio"


def main() -> int:
    if not (FRONTEND_DIST / "index.html").is_file():
        print(f"ERROR: {FRONTEND_DIST} missing. Run `npm run build` in frontend/ first.")
        return 1

    sys.path.insert(0, str(ROOT))
    from backend.app_icon import write_ico

    write_ico(ICON_PATH)

    work = BUILD_DIR / "pyinstaller"
    staging = BUILD_DIR / "staging_dist"
    for p in (work, staging):
        shutil.rmtree(p, ignore_errors=True)

    sep = ";" if sys.platform == "win32" else ":"
    cmd = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm", "--clean",
        "--onefile", "--windowed",
        "--name", APP_NAME,
        "--icon", str(ICON_PATH),
        "--add-data", f"{FRONTEND_DIST}{sep}frontend_dist",
        "--distpath", str(staging),
        "--workpath", str(work),
        "--specpath", str(BUILD_DIR),
        "--hidden-import", "pystray._win32",
        "--hidden-import", "webview.platforms.edgechromium",
        "--hidden-import", "webview.platforms.winforms",
        "--collect-submodules", "webview",
        str(ROOT / "main.py"),
    ]
    print("Running:", " ".join(f'"{c}"' if " " in c else c for c in cmd))
    result = subprocess.run(cmd, cwd=ROOT)
    if result.returncode != 0:
        print("PyInstaller failed.")
        return result.returncode

    built_exe = staging / f"{APP_NAME}.exe"
    if not built_exe.is_file():
        print(f"ERROR: expected {built_exe}")
        return 1

    if FINAL_DIR.exists():
        shutil.rmtree(FINAL_DIR)
    FINAL_DIR.mkdir(parents=True, exist_ok=True)
    exe = FINAL_DIR / f"{APP_NAME}.exe"
    shutil.move(str(built_exe), str(exe))
    shutil.rmtree(staging, ignore_errors=True)
    print(f"Built standalone single-file exe: {exe} ({exe.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
