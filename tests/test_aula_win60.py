"""Unit and HTTP API tests for Aula WIN 60 HE / Pro / Max / SE."""

from __future__ import annotations

import struct
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import aula_win60_protocol as AULA  # noqa: E402
from backend.aula_win60_transport import _classify_interface, _select_target_interface  # noqa: E402
from backend.config_store import ConfigStore  # noqa: E402
from backend.macro_engine import MacroEngine  # noqa: E402
from backend.server import StudioState, create_server, serve_in_thread  # noqa: E402
from tests.test_api import Client, FakeTransport  # noqa: E402


class FakeAulaTransport:
    def __init__(self, protocol_kind: str = "hed") -> None:
        self.connected = False
        self.device_info: dict[str, Any] | None = None
        self.protocol_kind = protocol_kind
        self.sayo_high_speed = True
        self.active_variant = "aula-win60-he"
        self.packets: list[bytes] = []

    def connect(self, variant_id: str | None = None) -> dict[str, Any]:
        self.connected = True
        if variant_id:
            self.active_variant = variant_id
        vid_map = {"hed": ("0x2E3C", "0xC365"), "sayo": ("0x8089", "0x0009"), "magnet": ("0x1CA2", "0x1902")}
        vid, pid = vid_map.get(self.protocol_kind, ("0x2E3C", "0xC365"))
        self.device_info = {
            "vid": vid,
            "pid": pid,
            "manufacturer": "Aula",
            "product": str(AULA.AULA_WIN60_VARIANTS.get(self.active_variant, {}).get("name", "Aula WIN 60 HE")),
            "version": "0x0100",
            "protocol": self.protocol_kind,
        }
        return self.device_info

    def disconnect(self) -> None:
        self.connected = False
        self.device_info = None

    def send_output(self, pkt: bytes, delay_ms: float = 0.0) -> None:
        assert len(pkt) in (64, 65, 1024)
        self.packets.append(pkt)

    def send_output_sequence(self, packets: list[bytes], delay_ms: float = 0.0) -> None:
        for p in packets:
            self.send_output(p)

    def send_stream_frame(self, packets: list[bytes]) -> None:
        self.send_output_sequence(packets)

    def readback_custom_rgb(self, slot: int = 0) -> dict[str, list[int]]:
        return {"22": [255, 0, 0], "46": [0, 255, 128]}


def test_hed_protocol_packets_and_roundtrip() -> None:
    assert len(AULA.WIN60_MATRIX_TO_HID) == 61

    # Built-in lighting (cmd 7)
    led = AULA.build_hed_light_packet(mode=4, color=(10, 20, 30), brightness=4, speed=3, direction=1, rainbow=True)
    assert len(led) == 64 and led[0] == 0x01 and led[1] == AULA.HED_CMD_LIGHT
    assert (led[6], led[7], led[8]) == (4, 4, 3)
    assert (led[9], led[10], led[11]) == (10, 20, 30)
    assert led[15] == 1 and led[16] == 1 and led[17] == 0

    # Custom per-key RGB (cmd 9: 8 chunks + 1 mode-10 packet = 9)
    pkts = AULA.build_hed_custom_rgb_packets({"22": (255, 10, 20), "46": (0, 200, 100)}, slot=0, brightness=4)
    assert len(pkts) == 9
    assert pkts[0][1] == AULA.HED_CMD_CUSTOM_LIGHT and pkts[0][2] == 0
    assert pkts[-1][1] == AULA.HED_CMD_LIGHT and pkts[-1][6] == AULA.HED_LIGHT_MODE_CUSTOM

    # Simulate readback chunks (flag 0x80) and verify parse round-trip
    read_chunks = []
    for p in pkts[:8]:
        b = bytearray(p)
        b[2] = 0x80
        read_chunks.append(bytes(b))
    parsed = AULA.parse_hed_custom_rgb_chunks(read_chunks, slot=0)
    assert parsed["22"] == [255, 10, 20]
    assert parsed["46"] == [0, 200, 100]

    # Trigger / Actuation + Rapid Trigger (cmd 33)
    trig = AULA.build_hed_trigger_packet([46, 68, 69, 70], actuation_mm=0.4, rt_enabled=True, rt_press_mm=0.15, rt_release_mm=0.15)
    assert len(trig) == 64 and trig[1] == AULA.HED_CMD_TRIGGER and trig[6] == 13
    assert trig[29] == 40 and trig[31] == 15 and trig[32] == 15  # 0.01mm units

    # Deadband table (cmd 38: 264 bytes across 5 chunks)
    db = AULA.build_hed_deadband_packets({46: (0.05, 0.08)})
    assert len(db) == 5 and all(p[1] == AULA.HED_CMD_DEADBAND and p[2] == 1 for p in db)

    # SOCD / PRCS (cmd 36: power frame + pairs frame)
    socd = AULA.build_hed_socd_packets([(68, 70)], enable=True, model=0)
    assert len(socd) == 2
    assert socd[0][1] == AULA.HED_CMD_PRCS_SOCD and socd[0][2] == 3 and socd[0][6] == 1
    assert socd[1][6:10] == bytes([1, 0, 0x04, 0x07])  # A=0x04, D=0x07

    # Polling rate 8000Hz (cmd 33)
    poll = AULA.build_hed_polling_rate_packet(8000)
    assert len(poll) == 64 and poll[1] == AULA.HED_CMD_TRIGGER and poll[6] == 9 and poll[8] == 7


def test_sayo_protocol_packets_and_checksum() -> None:
    # High-speed 1024B packet on Report ID 0x22
    led = AULA.build_sayo_lighting_packet(mode=1, color=(0, 255, 128), brightness=4, high_speed=True)
    assert len(led) == 1024 and led[0] == AULA.AULA_SAYO_REPORT_ID_HS
    stored_chk = struct.unpack_from("<H", led, 2)[0]
    assert stored_chk == AULA.sayo_checksum(led)

    # Full-speed 64B packet on Report ID 0x21
    save_fs = AULA.build_sayo_save_packet(high_speed=False)
    assert len(save_fs) == 64 and save_fs[0] == AULA.AULA_SAYO_REPORT_ID_FS
    assert struct.unpack_from("<H", save_fs, 2)[0] == AULA.sayo_checksum(save_fs)

    # Per-key analog (cmd 0x1C)
    analog = AULA.build_sayo_key_analog_packet(46, actuation_mm=0.04, rt_enabled=True, rt_press_mm=0.02, rt_release_mm=0.02)
    assert len(analog) == 1024 and analog[6] == AULA.SAYO_CMD_KEY_ANALOG and analog[7] == 46
    assert struct.unpack_from("<H", analog, 2)[0] == AULA.sayo_checksum(analog)


def test_magnet_protocol_packets_and_checksum() -> None:
    # Lighting (cmd 0x18)
    led = AULA.build_magnet_lighting_packet(mode=21, brightness=4, speed=3, direction=1, power_on=True)
    assert len(led) == 65 and led[0] == 0x00 and led[1] == AULA.MAGNET_MAGIC
    assert led[3] == AULA.MAGNET_CMD_LIGHTING
    assert led[4] == AULA.magnet_checksum(led[1:])

    # Per-key RGB (cmd 0x2A, Fn 122 maps to 0x01)
    rgb = AULA.build_magnet_key_rgb_packet(122, (255, 128, 0))
    assert len(rgb) == 65 and rgb[3] == AULA.MAGNET_CMD_KEY_RGB
    assert rgb[5:10] == bytes([AULA.MAGNET_OP_WRITE, 0x01, 255, 128, 0])
    assert rgb[4] == AULA.magnet_checksum(rgb[1:])

    # Actuation 0.01mm ultra-precision (cmd 0x23)
    act = AULA.build_magnet_actuation_packets([46, 68], actuation_mm=0.01, rt_enabled=True, rt_press_mm=0.01, rt_release_mm=0.01)
    assert len(act) == 1 and act[0][3] == AULA.MAGNET_CMD_KEY_CONFIG
    assert act[0][4] == AULA.magnet_checksum(act[0][1:])

    # SOCD (cmd 0x2C)
    socd = AULA.build_magnet_socd_packet(68, 70, enable=True, model=1)
    assert len(socd) == 65 and socd[3] == AULA.MAGNET_CMD_SOCD
    assert socd[5:9] == bytes([AULA.MAGNET_OP_WRITE, 1, 0x04, 0x07])
    assert socd[4] == AULA.magnet_checksum(socd[1:])


def test_interface_classification_and_fallback() -> None:
    assert _classify_interface(0x2E3C, 0xC365, 0xFF1B) == ("hed", "aula-win60-he")
    assert _classify_interface(0x8089, 0x0009, 0xFF12) == ("sayo", "aula-win60-he-pro")
    assert _classify_interface(0x1CA2, 0x1902, 0xFFA0) == ("magnet", "aula-win60-he-max")
    assert _classify_interface(0x38A6, 0x291A, 0xFF00) == ("hed", "aula-win60-he-se")
    assert _classify_interface(0x2E3C, 0xC365, 0x0001) == (None, None)

    # Sayo prefers 0xFF12 over 0xFF11
    ifaces = [
        {"protocol": "sayo", "usagePage": "0xFF11", "path": "fs"},
        {"protocol": "sayo", "usagePage": "0xFF12", "path": "hs"},
    ]
    assert _select_target_interface(ifaces, "aula-win60-he-pro")["path"] == "hs"

    # Pro/Max falls back cleanly to HED if batch ships with 2E3C:C365
    hed_only = [{"protocol": "hed", "usagePage": "0xFF1B", "path": "hed0"}]
    assert _select_target_interface(hed_only, "aula-win60-he-max")["path"] == "hed0"


def test_aula_win60_variants_http_api(tmp_path: Path) -> None:
    store = ConfigStore(tmp_path / "cfg", apply_startup=False)
    aula_tr = FakeAulaTransport(protocol_kind="hed")
    state = StudioState(
        transport=FakeTransport(),
        aula_transport=aula_tr,
        config_store=store,
        enumerator=lambda: [],
        x82_enumerator=lambda: [],
        aula_enumerator=lambda: [{"vid": "0x2E3C", "pid": "0xC365", "protocol": "hed"}],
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
        assert code == 200
        ids = {d["id"] for d in devs["devices"]}
        assert {"aula-win60-he", "aula-win60-he-pro", "aula-win60-he-max", "aula-win60-he-se"}.issubset(ids)

        # Test all 4 variants + 3 wire protocols
        for variant_id, proto in [
            ("aula-win60-he", "hed"),
            ("aula-win60-he-se", "hed"),
            ("aula-win60-he-pro", "sayo"),
            ("aula-win60-he-max", "magnet"),
        ]:
            aula_tr.protocol_kind = proto
            aula_tr.packets.clear()

            code, st = c.post("/api/device/select", {"deviceId": variant_id})
            assert code == 200 and st["activeDevice"] == variant_id and st["connected"] is True

            code, res = c.post(
                "/api/he/apply",
                {
                    "keys": [
                        {"matrixIndex": 46, "actuationMm": 0.1, "rtEnabled": True, "rtPressMm": 0.05, "rtReleaseMm": 0.05},
                        {"matrixIndex": 68, "actuationMm": 0.1, "rtEnabled": True, "rtPressMm": 0.05, "rtReleaseMm": 0.05},
                    ]
                },
            )
            assert code == 200 and res["applied"] == 2 and res["protocol"] == proto
            assert len(aula_tr.packets) > 0

            assert c.post("/api/he/socd", {"matrixIndexA": 68, "matrixIndexB": 70, "enable": True})[0] == 200
            assert c.post("/api/he/polling-rate", {"hz": 8000})[0] == 200
            assert c.post("/api/he/profile", {"profile": 0})[0] == 200
            assert c.post("/api/led/save-custom-flash", {"colors": {"22": [255, 0, 0], "46": [0, 255, 0]}, "brightness": 4})[0] == 200
            assert c.post("/api/led/builtin-mode", {"mode": 3, "color": [0, 225, 255], "rainbow": False})[0] == 200
            assert c.post("/api/led/test-slot", {"slot": 46, "color": [255, 255, 255]})[0] == 200
            code, rb = c.post("/api/led/readback", {})
            assert code == 200 and rb["colors"]["46"] == [0, 255, 128]

            assert c.post(
                "/api/stream/start",
                {
                    "frames": [{"22": [255, 0, 0]}, {"22": [0, 0, 255]}],
                    "delaysMs": [60, 60],
                },
            )[0] == 200
            assert c.post("/api/stream/stop", {})[0] == 200
    finally:
        state.shutdown()
        server.shutdown()
        server.server_close()
