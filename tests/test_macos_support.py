"""Unit tests for macOS cross-platform support (hidapi transport, keycode map, LaunchAgent, ICNS)."""

from __future__ import annotations

import plistlib
import sys
import types
from pathlib import Path
from typing import Any

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import app_icon, config_store, hid_transport, macro_engine, ry5088_transport  # noqa: E402
from backend.protocol import (  # noqa: E402
    FEATURE_REPORT_LEN,
    MI02_USAGE,
    MI02_USAGE_PAGE,
    MI03_USAGE,
    MI03_USAGE_PAGE,
    TARGET_PID,
    TARGET_VID,
    build_cmd_packet,
)
from backend.ry5088_protocol import (  # noqa: E402
    RY5088_FEATURE_LEN,
    RY5088_USAGE,
    RY5088_USAGE_PAGE,
    RY5088_VID,
    build_ry_polling_rate_packet,
)


def test_normalize_feature_response() -> None:
    # 64-byte response (report ID stripped by hidapi) -> prepends 0x00
    raw64 = bytes(range(64))
    norm = hid_transport._normalize_feature_response(raw64, FEATURE_REPORT_LEN)
    assert len(norm) == 65 and norm[0] == 0x00 and norm[1:] == raw64

    # 65-byte response (already includes report ID)
    raw65 = b"\x00" + raw64
    assert hid_transport._normalize_feature_response(raw65, FEATURE_REPORT_LEN) == raw65

    # Short response -> zero-padded
    short = b"\x00\x01\x02"
    padded = hid_transport._normalize_feature_response(short, 8)
    assert padded == b"\x00\x01\x02\x00\x00\x00\x00\x00"


def test_summarize_monka_interfaces_macos_zero_report_lengths() -> None:
    ifaces = [
        {
            "path": "IOService:/monka/mi03",
            "vid": TARGET_VID,
            "pid": TARGET_PID,
            "version": 0x0100,
            "manufacturer": "SONiX",
            "product": "Monka 3098 Pro v2",
            "usagePage": MI03_USAGE_PAGE,
            "usage": MI03_USAGE,
            "inputReportByteLength": 0,
            "outputReportByteLength": 0,
            "featureReportByteLength": 0,
        },
        {
            "path": "IOService:/monka/mi02",
            "vid": TARGET_VID,
            "pid": TARGET_PID,
            "version": 0x0100,
            "manufacturer": "SONiX",
            "product": "Monka 3098 Pro v2",
            "usagePage": MI02_USAGE_PAGE,
            "usage": MI02_USAGE,
            "inputReportByteLength": 0,
            "outputReportByteLength": 0,
            "featureReportByteLength": 0,
        },
    ]
    summary = hid_transport.summarize_monka_interfaces(ifaces)
    assert summary is not None
    assert summary["mi03_path"] == "IOService:/monka/mi03"
    assert summary["mi02_path"] == "IOService:/monka/mi02"


def test_macos_hidapi_monka_and_x82_transports(monkeypatch: pytest.MonkeyPatch) -> None:
    sent_features: list[bytes] = []

    class FakeHidDevice:
        def __init__(self) -> None:
            self.opened_path: bytes | None = None
            self.closed = False

        def open_path(self, path: bytes) -> None:
            self.opened_path = path

        def close(self) -> None:
            self.closed = True

        def send_feature_report(self, data: bytes) -> int:
            sent_features.append(bytes(data))
            return len(data)

        def get_feature_report(self, report_id: int, max_len: int) -> list[int]:
            buf = [0] * max_len
            buf[4] = 0x01  # Monka ACK ok
            buf[8] = 0x00
            buf[9] = 0x05  # X82 usb_version = 0x0500
            return buf

        def write(self, data: bytes) -> int:
            return len(data)

        def read(self, size: int, timeout_ms: int = 0) -> list[int]:
            return [0] * size

    fake_hid = types.ModuleType("hid")
    fake_hid.device = FakeHidDevice  # type: ignore[attr-defined]

    def fake_enumerate(vid: int = 0, pid: int = 0) -> list[dict[str, Any]]:
        items = [
            {
                "path": b"IOService:/monka/mi03",
                "vendor_id": TARGET_VID,
                "product_id": TARGET_PID,
                "release_number": 0x0100,
                "manufacturer_string": "SONiX",
                "product_string": "Monka 3098 Pro v2",
                "usage_page": MI03_USAGE_PAGE,
                "usage": MI03_USAGE,
            },
            {
                "path": b"IOService:/x82/vendor",
                "vendor_id": RY5088_VID,
                "product_id": 0x5030,
                "release_number": 0x0500,
                "manufacturer_string": "Attack Shark",
                "product_string": "X82 Pro HE",
                "usage_page": RY5088_USAGE_PAGE,
                "usage": RY5088_USAGE,
            },
        ]
        return [
            it
            for it in items
            if (vid == 0 or it["vendor_id"] == vid) and (pid == 0 or it["product_id"] == pid)
        ]

    fake_hid.enumerate = fake_enumerate  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "hid", fake_hid)
    monkeypatch.setattr(hid_transport.sys, "platform", "darwin")
    monkeypatch.setattr(ry5088_transport.sys, "platform", "darwin")

    # Scan all devices
    scanned = hid_transport.scan_all_hid_devices()
    vids = {d["vid"] for d in scanned}
    assert "05AC" in vids and "3151" in vids

    # Monka transport connect + send_feature + disconnect
    monka = hid_transport.MonkaHidTransport()
    info = monka.connect()
    assert monka.connected is True and info["vid"] == "0x05AC"
    monka.send_feature(build_cmd_packet(0x04, 0x02), sleep_ms=0, wait_ack=True)
    assert len(sent_features) == 1 and len(sent_features[0]) == FEATURE_REPORT_LEN
    monka.disconnect()
    assert monka.connected is False

    # RY5088 X82 transport connect + send_feature + disconnect
    sent_features.clear()
    x82 = ry5088_transport.Ry5088HidTransport()
    xinfo = x82.connect()
    assert x82.connected is True and xinfo["vid"] == "0x3151"
    x82.send_feature(build_ry_polling_rate_packet(8000), delay_ms=0)
    assert len(sent_features[-1]) == RY5088_FEATURE_LEN
    x82.disconnect()
    assert x82.connected is False


def test_macos_vk_keycode_map_and_icns_and_config(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    # Basic keycode sanity (A, Enter, Space, Escape, F1, Del)
    for vk in (0x41, 0x0D, 0x20, 0x1B, 0x70, 0x2E):
        assert vk in macro_engine.VK_TO_MAC_KEYCODE
        code = macro_engine.VK_TO_MAC_KEYCODE[vk]
        assert code in macro_engine.MAC_KEYCODE_TO_VK

    # ICNS generation
    icns = app_icon.write_icns(tmp_path / "test.icns")
    assert icns.is_file() and icns.stat().st_size > 100
    assert icns.read_bytes()[:4] == b"icns"

    # macOS config dir + LaunchAgent plist
    monkeypatch.delenv("MONKA_STUDIO_CONFIG_DIR", raising=False)
    monkeypatch.setattr(config_store.sys, "platform", "darwin")
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    cfg_dir = config_store.default_config_dir()
    assert cfg_dir == tmp_path / "Library" / "Application Support" / config_store.APP_DIR_NAME

    assert config_store.set_start_with_windows(True) is True
    plist_path = tmp_path / "Library" / "LaunchAgents" / f"{config_store.MACOS_LAUNCH_AGENT_LABEL}.plist"
    assert plist_path.is_file()
    with open(plist_path, "rb") as fh:
        data = plistlib.load(fh)
    assert data["Label"] == config_store.MACOS_LAUNCH_AGENT_LABEL
    assert data["RunAtLoad"] is True
    assert "--minimized" in data["ProgramArguments"]

    assert config_store.set_start_with_windows(False) is True
    assert not plist_path.exists()
