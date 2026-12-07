"""Unit and HTTP API tests for Attack Shark X82 Pro HE (RY5088 protocol & Hall Effect APIs)."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.config_store import ConfigStore  # noqa: E402
from backend.macro_engine import MacroEngine  # noqa: E402
from backend import ry5088_protocol as RY  # noqa: E402
from backend.server import StudioState, create_server, serve_in_thread  # noqa: E402
from tests.test_api import Client, FakeTransport  # noqa: E402


class FakeRyTransport:
    def __init__(self) -> None:
        self.connected = False
        self.device_info: dict[str, Any] | None = None
        self.travel_scale = 200
        self.packets: list[bytes] = []

    def connect(self) -> dict[str, Any]:
        self.connected = True
        self.device_info = {
            "vid": "0x3151",
            "pid": "0x5030",
            "manufacturer": "Attack Shark / RY5088",
            "product": "Attack Shark X82 Pro HE",
            "version": "0x0500",
            "travelScale": 200,
        }
        return self.device_info

    def disconnect(self) -> None:
        self.connected = False
        self.device_info = None

    def send_feature(self, pkt: bytes, delay_ms: float = 0.0) -> None:
        assert len(pkt) == RY.RY5088_FEATURE_LEN and pkt[0] == 0x00
        self.packets.append(pkt)

    def send_feature_sequence(self, packets: list[bytes], delay_ms: float = 0.0) -> None:
        for p in packets:
            self.send_feature(p)

    def send_stream_frame(self, packets: list[bytes]) -> None:
        self.send_feature_sequence(packets)

    def readback_user_pic(self, layer: int = 0, max_keys: int = 90) -> dict[str, list[int]]:
        return {"0": [255, 0, 0], "14": [0, 255, 0]}


def test_ry5088_checksums_and_packets() -> None:
    # Bit7 checksum: pkt[8] in 65B wire (index 7 in 64B logical) = 255 - (sum(buf[0:7]) & 0xFF)
    p = RY.build_ry_polling_rate_packet(8000)
    assert len(p) == 65 and p[0] == 0x00 and p[1] == RY.FEA_CMD_SET_REPORT and p[3] == 0
    assert p[8] == (255 - (sum(p[1:8]) & 0xFF)) & 0xFF

    # Bit8 checksum for LED mode (FEA_CMD_SET_LEDPARAM = 7)
    led = RY.build_ry_led_mode_packet(mode=1, color=(255, 255, 255), rainbow=False, brightness=4, speed=4)
    assert len(led) == 65 and led[1] == RY.FEA_CMD_SET_LEDPARAM and led[2] == 1
    assert led[3] == 0  # MAXSPEED(4) - 4 = 0
    assert (led[6], led[7], led[8]) == (250, 254, 250)  # pure white clamp quirk
    assert led[9] == (255 - (sum(led[1:9]) & 0xFF)) & 0xFF

    # UserPic: 7 chunks + 1 switch-to-UserPicture packet = 8 packets
    pic_pkts = RY.build_ry_user_pic_packets({"0": (255, 0, 128), "12": (0, 255, 0)})
    assert len(pic_pkts) == 8
    assert pic_pkts[0][1] == RY.FEA_CMD_SET_USERPIC and pic_pkts[0][9:12] == bytes([255, 0, 128])
    assert pic_pkts[6][6] == 1  # final chunk flag
    assert pic_pkts[7][1] == RY.FEA_CMD_SET_LEDPARAM and pic_pkts[7][2] == RY.RY_USER_PICTURE_MODE

    # Magnetism packets (Actuation + RT + Top/Bottom Deadzone)
    mag = RY.build_ry_magnetism_packets(
        matrix_idx=12, actuation_mm=0.4, rt_enabled=True, rt_press_mm=0.15, rt_release_mm=0.15, scale=200
    )
    assert len(mag) == 6
    assert mag[0][1] == RY.FEA_CMD_SET_MULTI_MAGNETISM and mag[0][2] == 7 and mag[0][9] == 0x80
    assert mag[1][2] == 0 and (mag[1][9] | (mag[1][10] << 8)) == 80  # 0.4 * 200
    assert mag[-1][5] == 1  # commit on last packet only

    # SOCD Snap Key
    socd = RY.build_ry_socd_packets(8, 19, rt_a=True, rt_b=False, enable=True)
    assert len(socd) == 4
    assert socd[0][9] == (7 | 0x80) and socd[1][9] == 7
    assert socd[2][2] == 9 and socd[2][9] == 19
    assert socd[3][2] == 9 and socd[3][9] == 8 and socd[3][5] == 1


def test_multi_device_and_hall_effect_api(tmp_path: Path) -> None:
    store = ConfigStore(tmp_path / "cfg", apply_startup=False)
    ry_tr = FakeRyTransport()
    state = StudioState(
        transport=FakeTransport(),
        x82_transport=ry_tr,
        config_store=store,
        enumerator=lambda: [],
        x82_enumerator=lambda: [{"vid": "0x3151", "pid": "0x5030"}],
        static_dir=tmp_path / "nostatic",
        allow_auto_sync=False,
        legacy_gif=tmp_path / "missing.gif",
        macro_engine=MacroEngine(sender=lambda _: None, enable_hook=False),
    )
    server = create_server(0, state)
    serve_in_thread(server)
    c = Client(server.url)
    try:
        code, devs = c.get("/api/devices")
        assert code == 200 and devs["activeDevice"] == "monka-3098"
        x82_entry = next(d for d in devs["devices"] if d["id"] == "x82-pro-he")
        assert x82_entry["detected"] is True and x82_entry["hallEffect"] is True

        # Hall Effect rejects when Monka is active
        assert c.post("/api/he/polling-rate", {"hz": 8000})[0] == 400

        # Switch to Attack Shark X82 Pro HE
        code, st = c.post("/api/device/select", {"deviceId": "x82-pro-he"})
        assert code == 200 and st["activeDevice"] == "x82-pro-he" and st["connected"] is True

        # Apply Hall Effect settings to W (12) and A (8)
        code, res = c.post(
            "/api/he/apply",
            {
                "keys": [
                    {"matrixIndex": 12, "actuationMm": 0.4, "rtEnabled": True, "rtPressMm": 0.15, "rtReleaseMm": 0.15},
                    {"matrixIndex": 8, "actuationMm": 0.4, "rtEnabled": True, "rtPressMm": 0.15, "rtReleaseMm": 0.15},
                ]
            },
        )
        assert code == 200 and res["applied"] == 2
        assert len(ry_tr.packets) == 12

        # SOCD A <-> D, Polling Rate 8000Hz, Profile 1, Custom LED, Readback & Test Slot on X82
        assert c.post("/api/he/socd", {"matrixIndexA": 9, "matrixIndexB": 21, "enable": True})[0] == 200
        assert c.post("/api/he/polling-rate", {"hz": 8000})[0] == 200
        assert c.post("/api/he/profile", {"profile": 1})[0] == 200
        assert c.post("/api/led/save-custom-flash", {"colors": {"0": [255, 0, 0], "14": [0, 255, 0]}, "brightness": 4})[0] == 200
        assert c.post("/api/led/builtin-mode", {"mode": 4, "color": [0, 225, 255], "rainbow": True})[0] == 200
        code, rb = c.post("/api/led/readback", {})
        assert code == 200 and rb["colors"]["14"] == [0, 255, 0]
        assert c.post("/api/led/test-slot", {"slot": 14, "color": [0, 255, 255]})[0] == 200
        ry_tr.packets.clear()
        assert c.post(
            "/api/stream/start",
            {
                "frames": [
                    {"0": [255, 0, 0], "14": [0, 255, 0]},
                    {"0": [0, 0, 255], "14": [255, 255, 0]},
                ],
                "delaysMs": [80, 80],
            },
        )[0] == 200
        # Expect: 2 keyframes * 7 USERPIC chunks uploaded once (layers 0 & 1), then Mode 13 slot cycling
        assert len(ry_tr.packets) >= 14
        assert ry_tr.packets[0][1] == RY.FEA_CMD_SET_USERPIC and ry_tr.packets[0][2] == 0
        assert ry_tr.packets[7][1] == RY.FEA_CMD_SET_USERPIC and ry_tr.packets[7][2] == 1
        assert c.post("/api/stream/stop", {})[0] == 200

        # Identical consecutive frames should be collapsed (no redundant refresh / no background loop if all equal)
        ry_tr.packets.clear()
        assert c.post(
            "/api/stream/start",
            {
                "frames": [
                    {"0": [10, 20, 30]},
                    {"0": [10, 20, 30]},
                    {"0": [10, 20, 30]},
                ],
                "delaysMs": [200, 200, 200],
                "mode": "x82-20frame",
            },
        )[0] == 200
        # Uploaded once (7 USERPIC + 1 Mode 13 = 8 packets) and no background streamer started
        assert len(ry_tr.packets) == 8
        assert state.streamer is None
    finally:
        state.shutdown()
        server.shutdown()
        server.server_close()
