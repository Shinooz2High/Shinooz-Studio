"""Tests for ATK RS6 / RS6 Air integration (verified 0x373B:0x11D0 0xFF60 LED protocol)."""

from __future__ import annotations

import pytest

from backend.atk_rs6_protocol import (
    ATK_LED_MODE_CUSTOM,
    ATK_RS6_DEVICE_IDS,
    ATK_RS6_PID_AIR,
    ATK_RS6_USAGE_PAGE,
    ATK_RS6_VALID_SLOTS,
    ATK_RS6_VARIANTS,
    ATK_VID_COMPX,
    ATK_VID_PRIMARY,
    build_atk_rs6_commit_packet,
    build_atk_rs6_custom_rgb_packets,
    build_atk_rs6_mode_packet,
)
from backend.atk_rs6_transport import AtkRs6HidTransport, _is_atk_rs6_interface
from backend.config_store import VALID_DEVICES, default_config, normalize_config
from backend.hid_transport import HidError


def test_atk_rs6_metadata_and_slots():
    assert "atk-rs6" in ATK_RS6_DEVICE_IDS
    assert "atk-rs6" in VALID_DEVICES
    assert len(ATK_RS6_VALID_SLOTS) == 68
    assert len(set(ATK_RS6_VALID_SLOTS)) == 68
    meta = ATK_RS6_VARIANTS["atk-rs6"]
    assert meta["vid"] == ATK_VID_PRIMARY
    assert meta["pid"] == ATK_RS6_PID_AIR
    assert meta["usagePage"] == ATK_RS6_USAGE_PAGE
    assert meta["pollingRateHz"] == 8000
    assert meta["webDriverUrl"] == "https://hub.atk.pro/"


def test_atk_rs6_in_default_and_normalized_config():
    cfg = default_config()
    ids = {m["id"] for m in cfg["models"]}
    assert "atk-rs6" in ids
    norm = normalize_config({"activeDevice": "atk-rs6", "activeModelId": "atk-rs6"})
    assert norm["activeDevice"] == "atk-rs6"
    assert norm["activeModelId"] == "atk-rs6"


def test_atk_rs6_interface_filter():
    assert _is_atk_rs6_interface(ATK_VID_PRIMARY, ATK_RS6_USAGE_PAGE, "RS6 AIR", pid=ATK_RS6_PID_AIR) is True
    assert _is_atk_rs6_interface(ATK_VID_PRIMARY, 0x0001, "RS6 AIR", pid=ATK_RS6_PID_AIR) is False
    # Do not falsely match ATK mouse 8K dongles (e.g. 373B:101B)
    assert _is_atk_rs6_interface(ATK_VID_PRIMARY, 0xFF05, "ATK Mouse 8K Dongle", pid=0x101B) is False
    # CompX 0x3554 is shared with other brands (e.g. Aula dongles), so require ATK/RS6 product hint.
    assert _is_atk_rs6_interface(ATK_VID_COMPX, 0xFF00, "2.4G Wireless Receiver") is False
    assert _is_atk_rs6_interface(ATK_VID_COMPX, 0xFF60, "ATK RS6 Receiver") is True


def test_atk_rs6_packet_builders_match_capture():
    mode_pkt = build_atk_rs6_mode_packet(mode=ATK_LED_MODE_CUSTOM, color=(0xC4, 0x63, 0x77), brightness=4, speed=3)
    assert len(mode_pkt) == 33
    assert mode_pkt[0:4] == bytes([0x00, 0x07, 0x41, 0x01])
    assert mode_pkt[6:9] == bytes([0xC4, 0x63, 0x77])

    # Esc = slot 0 (row 0, col 0), W = slot 17 (row 1, col 2) -> verified from ATK HUB capture
    pkts = build_atk_rs6_custom_rgb_packets({"0": [0xC4, 0x63, 0x77], "17": [0x00, 0xFF, 0x00]}, brightness=4)
    # 1 mode + 10 matrix packets + 1 commit = 12 packets
    assert len(pkts) == 12
    assert all(len(p) == 33 for p in pkts)

    row0_lo = pkts[1]
    assert row0_lo[1:6] == bytes([0x07, 0x42, 0x00, 0x00, 0x08])
    assert row0_lo[6:9] == bytes([0xC4, 0x63, 0x77])  # Esc at col 0

    row1_lo = pkts[3]
    assert row1_lo[1:6] == bytes([0x07, 0x42, 0x01, 0x00, 0x08])
    assert row1_lo[6 + 2 * 3 : 6 + 3 * 3] == bytes([0x00, 0xFF, 0x00])  # W at col 2

    commit = build_atk_rs6_commit_packet()
    assert pkts[-1] == commit
    assert commit[1:4] == bytes([0x03, 0x96, 0x12])


def test_atk_rs6_transport_connect_without_path():
    fake_dev = {
        "vid": "0x373B",
        "pid": "0x11D0",
        "usagePage": "0xFF60",
        "product": "RS6 AIR",
        "protocol": "atk_hub_he",
    }
    tr = AtkRs6HidTransport(enumerator=lambda: [fake_dev])
    info = tr.connect()
    assert tr.connected is True
    assert info["pid"] == "0x11D0"
    with pytest.raises(HidError, match="hub.atk.pro"):
        tr.require_protocol_capture()
    tr.disconnect()
    assert tr.connected is False
