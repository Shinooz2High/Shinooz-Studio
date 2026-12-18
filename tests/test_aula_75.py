"""Unit & API tests for Aula S75 Series (S75, S75 Pro) and Aula F75 Series (F75, F75 Pro, F75 Max)."""

from __future__ import annotations

import json
import threading
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any

import pytest

from backend.aula_75_protocol import (
    AULA_75_DEVICE_IDS,
    AULA_75_DONGLE_REPORT_ID,
    AULA_75_DONGLE_REPORT_LEN,
    AULA_75_SINO_REPORT_ID,
    AULA_75_SINO_REPORT_LEN,
    AULA_75_TFT_DEVICE_IDS,
    AULA_75_VALID_SLOTS,
    AULA_75_VARIANTS,
    SINO_CMD_RTC_SYNC,
    SINO_CMD_STREAM_RGB,
    SINO_CMD_TFT_COMMIT,
    SINO_CMD_TFT_DATA,
    SINO_CMD_TFT_START,
    SINO_CMD_WRITE,
    build_aula75_custom_rgb_packets,
    build_aula75_dongle_light_packet,
    build_aula75_light_packet,
    build_aula75_rtc_packet,
    build_aula75_stream_packet,
    build_aula75_tft_packets,
    parse_aula75_custom_rgb_response,
)
from backend.aula_75_transport import _classify_aula75_interface
from backend.config_store import ConfigStore, DEFAULT_MODELS, VALID_DEVICES
from backend.server import StudioState, create_server


class FakeAula75Transport:
    """In-memory mock of Aula75HidTransport for API tests."""

    def __init__(self, protocol_kind: str = "sinowealth") -> None:
        self.connected = False
        self.protocol_kind = protocol_kind
        self.variant_id = "aula-s75-pro"
        self.device_info: dict[str, Any] | None = None
        self.last_error: str | None = None
        self.sent: list[bytes] = []
        self.tft_uploads: list[tuple[int, int]] = []

    def connect(self, variant_id: str = "aula-s75-pro") -> dict[str, Any]:
        self.variant_id = variant_id
        self.connected = True
        self.device_info = {
            "vid": "0x258A",
            "pid": "0x010C",
            "manufacturer": "Aula",
            "product": str(AULA_75_VARIANTS[variant_id]["name"]),
            "protocol": self.protocol_kind,
        }
        return dict(self.device_info)

    def disconnect(self) -> None:
        self.connected = False

    def send_feature(self, packet: bytes, delay_ms: float = 0.0) -> None:
        self.sent.append(packet)

    def send_feature_sequence(self, packets: list[bytes], delay_ms: float = 0.0) -> None:
        self.sent.extend(packets)

    def send_stream_frame(self, packets: list[bytes]) -> None:
        self.sent.extend(packets)

    def readback_custom_rgb(self) -> dict[str, list[int]]:
        return {"0": [255, 0, 128], "55": [0, 225, 255]}

    def upload_tft_buffer(self, _start_pkt: bytes, tft_buffer: bytes, blocks: int, progress_cb: Any = None) -> None:
        self.tft_uploads.append((len(tft_buffer), blocks))
        if progress_cb:
            progress_cb(blocks, blocks)


# ---------------------------------------------------------------------------
# Protocol unit tests
# ---------------------------------------------------------------------------


def test_aula75_catalog_and_80_key_slots() -> None:
    assert len(AULA_75_DEVICE_IDS) == 5
    assert set(AULA_75_DEVICE_IDS) == {
        "aula-f75",
        "aula-f75-pro",
        "aula-f75-max",
        "aula-s75",
        "aula-s75-pro",
    }
    assert set(AULA_75_TFT_DEVICE_IDS) == {"aula-f75-max", "aula-s75-pro"}
    assert len(AULA_75_VALID_SLOTS) == 80
    assert len(set(AULA_75_VALID_SLOTS)) == 80
    for dev_id in AULA_75_DEVICE_IDS:
        assert dev_id in VALID_DEVICES
    model_ids = {m["id"] for m in DEFAULT_MODELS}
    for dev_id in AULA_75_DEVICE_IDS:
        assert dev_id in model_ids


def test_sinowealth_lighting_and_custom_rgb_packets() -> None:
    pkt = build_aula75_light_packet(mode=5, color=(10, 200, 255), brightness=4, speed=2, direction=1, rainbow=True)
    assert len(pkt) == AULA_75_SINO_REPORT_LEN
    assert pkt[0] == AULA_75_SINO_REPORT_ID
    assert pkt[1] == SINO_CMD_WRITE
    # Payload starts at byte 8
    assert pkt[8] == 5  # mode
    assert pkt[9] == 4  # brightness
    assert pkt[10] == 2  # speed
    assert pkt[11] == 1  # direction
    assert pkt[12] == 1  # rainbow
    assert (pkt[13], pkt[14], pkt[15]) == (10, 200, 255)

    custom_pkts = build_aula75_custom_rgb_packets({"0": (255, 0, 0), "55": (0, 255, 128)}, brightness=3)
    assert len(custom_pkts) == 2
    assert len(custom_pkts[0]) == AULA_75_SINO_REPORT_LEN
    assert custom_pkts[0][1] == SINO_CMD_WRITE
    # Verify readback parser round-trips slot 0 and slot 55
    parsed = parse_aula75_custom_rgb_response(custom_pkts[0])
    assert parsed["0"] == [255, 0, 0]
    assert parsed["55"] == [0, 255, 128]
    # Second packet switches to mode 18 (custom)
    assert custom_pkts[1][8] == 18


def test_sinowealth_stream_rtc_and_tft_packets() -> None:
    stream = build_aula75_stream_packet({"18": (12, 34, 56)})
    assert len(stream) == AULA_75_SINO_REPORT_LEN
    assert stream[1] == SINO_CMD_STREAM_RGB
    assert list(stream[8 + 18 * 3 : 8 + 18 * 3 + 3]) == [12, 34, 56]

    dt = datetime(2026, 12, 18, 17, 45, 30)
    rtc = build_aula75_rtc_packet(dt)
    assert len(rtc) == AULA_75_SINO_REPORT_LEN
    assert rtc[1] == SINO_CMD_RTC_SYNC
    assert rtc[8] | (rtc[9] << 8) == 2026
    assert (rtc[10], rtc[11], rtc[12], rtc[13], rtc[14]) == (12, 18, 17, 45, 30)

    tft_pkts = build_aula75_tft_packets(b"\xAB" * 1200, frame_count=2, slot_id=1)
    assert len(tft_pkts) == 5  # 1 start + 3 data chunks (512+512+176) + 1 commit
    assert tft_pkts[0][1] == SINO_CMD_TFT_START
    assert tft_pkts[1][1] == SINO_CMD_TFT_DATA
    assert tft_pkts[3][1] == SINO_CMD_TFT_DATA
    assert tft_pkts[-1][1] == SINO_CMD_TFT_COMMIT


def test_dongle_packet_and_interface_classification() -> None:
    pkt = build_aula75_dongle_light_packet(mode=3, color=(255, 128, 0), brightness=4, speed=2)
    assert len(pkt) == AULA_75_DONGLE_REPORT_LEN
    assert pkt[0] == AULA_75_DONGLE_REPORT_ID
    assert pkt[63] == sum(pkt[:63]) & 0xFF

    assert _classify_aula75_interface(0x258A, 0x010C, 0xFF00) == "sinowealth"
    assert _classify_aula75_interface(0x3554, 0xFA09, 0xFF01) == "dongle"
    assert _classify_aula75_interface(0x0C45, 0x800A, 0xFF13) == "sonix"
    assert _classify_aula75_interface(0x1234, 0x5678, 0xFF00) is None


# ---------------------------------------------------------------------------
# HTTP API integration tests
# ---------------------------------------------------------------------------


@pytest.fixture()
def aula75_api(tmp_path: Path):
    fake = FakeAula75Transport()
    cfg = ConfigStore(config_dir=tmp_path, apply_startup=False)
    state = StudioState(
        config_store=cfg,
        enumerator=lambda: [],
        x82_enumerator=lambda: [],
        aula_enumerator=lambda: [],
        aula75_transport=fake,
        aula75_enumerator=lambda: [{"vid": "0x258A", "pid": "0x010C", "protocol": "sinowealth", "path": "mock://aula75"}],
        allow_auto_sync=False,
        initial_device="aula-s75-pro",
    )
    server = create_server(state=state, host="127.0.0.1", port=0)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}"
    try:
        yield base, fake
    finally:
        server.shutdown()
        server.server_close()
        state.shutdown()


def _http_json(url: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"} if data is not None else {},
        method="POST" if data is not None else "GET",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def test_aula75_api_endpoints(aula75_api: tuple[str, FakeAula75Transport]) -> None:
    base, fake = aula75_api

    devs = _http_json(f"{base}/api/devices")
    by_id = {d["id"]: d for d in devs["devices"]}
    for dev_id in AULA_75_DEVICE_IDS:
        assert dev_id in by_id
        assert by_id[dev_id]["detected"] is True
    assert by_id["aula-s75-pro"]["hasTft"] is True
    assert by_id["aula-f75-max"]["hasTft"] is True
    assert by_id["aula-f75"]["hasTft"] is False

    # Select Aula S75 Pro & verify connect
    st = _http_json(f"{base}/api/device/select", {"deviceId": "aula-s75-pro"})
    assert st["connected"] is True
    assert st["activeDevice"] == "aula-s75-pro"

    # Custom Flash RGB
    res = _http_json(f"{base}/api/led/save-custom-flash", {"colors": {"0": [255, 10, 20]}, "brightness": 4})
    assert res["ok"] is True
    assert len(fake.sent) == 2

    # Built-in LED mode
    fake.sent.clear()
    res = _http_json(f"{base}/api/led/builtin-mode", {"mode": 7, "color": [0, 255, 200], "brightness": 4, "speed": 3})
    assert res["ok"] is True
    assert len(fake.sent) == 1
    assert fake.sent[0][8] == 7

    # Readback
    rb = _http_json(f"{base}/api/led/readback", {})
    assert rb["colors"]["0"] == [255, 0, 128]

    # RTC sync on S75 Pro
    fake.sent.clear()
    rtc = _http_json(f"{base}/api/rtc/sync", {"customIso": "2026-12-18T17:30:00"})
    assert rtc["ok"] is True
    assert len(fake.sent) == 1
    assert fake.sent[0][1] == SINO_CMD_RTC_SYNC

    # Switch to Aula F75 and test slot
    _http_json(f"{base}/api/device/select", {"deviceId": "aula-f75"})
    fake.sent.clear()
    ts = _http_json(f"{base}/api/led/test-slot", {"slot": 55, "color": [255, 255, 255]})
    assert ts["ok"] is True
    assert len(fake.sent) == 1
    assert fake.sent[0][1] == SINO_CMD_STREAM_RGB
