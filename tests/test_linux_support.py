"""Unit tests for Linux cross-platform support (XDG config, autostart .desktop, udev rules, hidapi)."""

from __future__ import annotations

import sys
import types
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from backend import config_store, hid_transport  # noqa: E402
from backend.protocol import MI03_USAGE, MI03_USAGE_PAGE, TARGET_PID, TARGET_VID  # noqa: E402


def test_linux_config_dir_and_autostart_desktop(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.delenv("MONKA_STUDIO_CONFIG_DIR", raising=False)
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path / "xdg"))
    monkeypatch.setattr(config_store.sys, "platform", "linux")

    cfg_dir = config_store.default_config_dir()
    assert cfg_dir == tmp_path / "xdg" / config_store.APP_DIR_NAME

    # Enable autostart -> writes ~/.config/autostart/shinooz-studio.desktop
    assert config_store.set_start_with_windows(True) is True
    desktop_file = tmp_path / "xdg" / "autostart" / "shinooz-studio.desktop"
    assert desktop_file.is_file()
    text = desktop_file.read_text(encoding="utf-8")
    assert "[Desktop Entry]" in text
    assert "Name=Shinooz Studio" in text
    assert "--minimized" in text

    # Disable autostart -> removes file
    assert config_store.set_start_with_windows(False) is True
    assert not desktop_file.exists()


def test_linux_hidapi_enumeration(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_hid = types.ModuleType("hid")

    def fake_enumerate(vid: int = 0, pid: int = 0) -> list[dict[str, Any]]:
        return [
            {
                "path": b"/dev/hidraw3",
                "vendor_id": TARGET_VID,
                "product_id": TARGET_PID,
                "release_number": 0x0100,
                "manufacturer_string": "SONiX",
                "product_string": "Monka 3098 Pro v2",
                "usage_page": MI03_USAGE_PAGE,
                "usage": MI03_USAGE,
            }
        ]

    fake_hid.enumerate = fake_enumerate  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "hid", fake_hid)
    monkeypatch.setattr(hid_transport.sys, "platform", "linux")

    devices = hid_transport.enumerate_monka_devices()
    assert len(devices) == 1
    assert devices[0]["path"] == "/dev/hidraw3"
    assert devices[0]["vid"] == TARGET_VID


def test_linux_udev_rules_cover_all_supported_keyboards() -> None:
    rules_path = ROOT / "linux" / "99-shinooz-studio.rules"
    assert rules_path.is_file()
    content = rules_path.read_text(encoding="utf-8").lower()
    for vid, pid in (
        ("05ac", "024f"),  # Monka 3098 Pro v2
        ("3151", "5030"),  # Attack Shark X82 Pro HE
        ("2e3c", "c365"),  # Aula WIN 60 HE / SE
        ("8089", "0009"),  # Aula WIN 60 HE Pro
        ("1ca2", "1902"),  # Aula WIN 60 HE Max
    ):
        assert f'attrs{{idvendor}}=="{vid}"' in content
        assert f'attrs{{idproduct}}=="{pid}"' in content
