"""Procedurally generated application / tray icon (no binary assets needed)."""

from __future__ import annotations

from pathlib import Path
from typing import Any


def make_icon_image(size: int = 256) -> Any:
    from PIL import Image, ImageDraw

    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size / 256.0
    d.rounded_rectangle((8 * s, 8 * s, 248 * s, 248 * s), radius=48 * s, fill=(17, 17, 19, 255),
                        outline=(0, 200, 255, 255), width=max(1, int(10 * s)))
    colors = [(255, 60, 120), (255, 170, 0), (0, 230, 160), (0, 170, 255), (170, 90, 255)]
    key = 30 * s
    gap = 10 * s
    x0 = 38 * s
    y0 = 64 * s
    for row in range(3):
        for col in range(5):
            x = x0 + col * (key + gap) - (row * 6 * s)
            y = y0 + row * (key + gap)
            d.rounded_rectangle((x, y, x + key, y + key), radius=6 * s, fill=colors[(col + row) % 5])
    d.rounded_rectangle((70 * s, y0 + 3 * (key + gap), 186 * s, y0 + 3 * (key + gap) + key * 0.8),
                        radius=6 * s, fill=(230, 230, 240))
    return img


def write_ico(path: str | Path) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    make_icon_image(256).save(p, format="ICO", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    return p


def write_icns(path: str | Path) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    make_icon_image(512).save(p, format="ICNS")
    return p


def write_png(path: str | Path, size: int = 512) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    make_icon_image(size).save(p, format="PNG")
    return p
