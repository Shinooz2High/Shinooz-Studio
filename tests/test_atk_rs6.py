"""Tests for ATK RS6 integration (detection, config profile, and honest write guard)."""

from __future__ import annotations

import pytest

from backend.atk_rs6_protocol import (
    ATK_RS6_DEVICE_IDS,
    ATK_RS6_VALID_SLOTS,
    ATK_RS6_VARIANTS,
    ATK_VID_COMPX,
    ATK_VID_PRIMARY,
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
    assert _is_atk_rs6_interface(ATK_VID_PRIMARY, 0xFF00, "") is True
    assert _is_atk_rs6_interface(ATK_VID_PRIMARY, 0x0001, "ATK RS6") is False
    # Do not falsely match ATK mouse 8K dongles (e.g. 373B:101B)
    assert _is_atk_rs6_interface(ATK_VID_PRIMARY, 0xFF05, "ATK Mouse 8K Dongle") is False
    # CompX 0x3554 is shared with other brands (e.g. Aula dongles), so require ATK/RS6 product hint.
    assert _is_atk_rs6_interface(ATK_VID_COMPX, 0xFF00, "2.4G Wireless Receiver") is False
    assert _is_atk_rs6_interface(ATK_VID_COMPX, 0xFF00, "ATK RS6 Receiver") is True


def test_atk_rs6_transport_connect_and_guard():
    fake_dev = {
        "vid": "0x373B",
        "pid": "0x0000",
        "usagePage": "0xFF00",
        "product": "ATK RS6",
        "protocol": "atk_hub_he",
    }
    tr = AtkRs6HidTransport(enumerator=lambda: [fake_dev])
    info = tr.connect()
    assert tr.connected is True
    assert info["vid"] == "0x373B"
    with pytest.raises(HidError, match="hub.atk.pro"):
        tr.require_protocol_capture()
    tr.disconnect()
    assert tr.connected is False
