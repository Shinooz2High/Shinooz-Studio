"""HTTP API tests against a headless server with a fake HID transport (no hardware writes)."""

from __future__ import annotations

import base64
import io
import json
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import protocol as P  # noqa: E402
from backend.config_store import ConfigStore  # noqa: E402
from backend.hid_transport import HidAccessDeniedError, HidError  # noqa: E402
from backend.macro_engine import MacroEngine  # noqa: E402
from backend.server import StudioState, create_server, serve_in_thread  # noqa: E402


class FakeTransport:
    def __init__(self, present: bool = True, deny: bool = False) -> None:
        self.present = present
        self.deny = deny
        self._lock = threading.RLock()
        self._connected = False
        self.device_info: dict[str, Any] | None = None
        self.last_error: str | None = None
        self.sequences: list[list[bytes]] = []
        self.stream_frames: list[list[bytes]] = []
        self.uploads: list[tuple[bytes, bytes, int]] = []
        self.readback_buf = bytes(576)

    @property
    def connected(self) -> bool:
        return self._connected

    def connect(self) -> dict[str, Any]:
        if self.deny:
            raise HidAccessDeniedError("Không thể mở cổng HID bàn phím (ERROR_ACCESS_DENIED).")
        if not self.present:
            raise HidError("Không tìm thấy bàn phím Monka 3098 Pro v2 (VID_05AC&PID_024F).")
        self._connected = True
        self.device_info = {"vid": "0x05AC", "pid": "0x024F", "manufacturer": "SONiX", "product": "Gaming Keyboard",
                            "version": "0x0107", "mi03_path": "fake03", "mi02_path": "fake02", "interfaces": []}
        return self.device_info

    def disconnect(self) -> None:
        self._connected = False
        self.device_info = None

    def _check(self) -> None:
        if not self._connected:
            raise HidError("Bàn phím chưa được kết nối (MI_03 closed).")

    def send_feature_sequence(self, packets: list[bytes], **_: Any) -> None:
        with self._lock:
            self._check()
            self.sequences.append(list(packets))

    def send_stream_frame(self, packets: list[bytes]) -> None:
        with self._lock:
            self._check()
            self.stream_frames.append(list(packets))
        time.sleep(0.002)

    def readback_custom_rgb(self) -> bytes:
        self._check()
        return self.readback_buf

    def upload_tft_buffer(self, start_pkt: bytes, buffer: bytes, blocks: int, progress_cb=None) -> None:
        with self._lock:
            self._check()
            for i in range(blocks):
                if progress_cb:
                    progress_cb(i + 1, blocks)
            self.uploads.append((start_pkt, bytes(buffer), blocks))


class Client:
    def __init__(self, base: str) -> None:
        self.base = base

    def req(self, method: str, path: str, body: Any = None) -> tuple[int, Any]:
        data = None if body is None else json.dumps(body).encode()
        r = urllib.request.Request(self.base + path, data=data, method=method,
                                   headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(r, timeout=20) as resp:
                raw = resp.read()
                ctype = resp.headers.get("Content-Type", "")
                return resp.status, json.loads(raw) if "json" in ctype else raw
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b"{}")

    def get(self, path: str) -> tuple[int, Any]:
        return self.req("GET", path)

    def post(self, path: str, body: Any = None) -> tuple[int, Any]:
        return self.req("POST", path, body if body is not None else {})


def make_env(tmp_path: Path, transport: FakeTransport, static_dir: Path | None = None):
    store = ConfigStore(tmp_path / "cfg", apply_startup=False)
    engine = MacroEngine(sender=lambda _: None, enable_hook=False)
    state = StudioState(transport=transport, config_store=store, enumerator=lambda: [],
                        static_dir=static_dir or (tmp_path / "nostatic"), allow_auto_sync=True,
                        legacy_gif=tmp_path / "missing.gif", macro_engine=engine)
    server = create_server(0, state)
    serve_in_thread(server)
    return server, state, Client(server.url)


@pytest.fixture
def env(tmp_path: Path):
    t = FakeTransport()
    server, state, client = make_env(tmp_path, t)
    yield t, state, client
    state.shutdown()
    server.shutdown()
    server.server_close()


def test_status_disconnected(env) -> None:
    t, state, c = env
    code, st = c.get("/api/status")
    assert code == 200
    assert st["connected"] is False and st["device"] is None
    assert st["streaming"]["active"] is False
    assert set(st) >= {"connected", "device", "streaming", "lastTimeSync", "appVersion", "error"}


def test_connect_autosyncs_rtc(env) -> None:
    t, state, c = env
    code, st = c.post("/api/connect")
    assert code == 200 and st["connected"] is True
    assert st["device"]["pid"] == "0x024F" and "interfaces" not in st["device"]
    assert st["lastTimeSync"]
    assert len(t.sequences) == 1 and t.sequences[0][1] == P.build_cmd_packet(0x04, 0x28, arg8=1)


def test_connect_without_autosync(env) -> None:
    t, state, c = env
    cfg = c.get("/api/config")[1]
    cfg["autoSyncTimeOnConnect"] = False
    c.post("/api/config", cfg)
    assert c.post("/api/connect")[0] == 200
    assert t.sequences == []


def test_missing_device_returns_vietnamese_409(tmp_path: Path) -> None:
    t = FakeTransport(present=False)
    server, state, c = make_env(tmp_path, t)
    try:
        code, body = c.post("/api/connect")
        assert code == 409 and "Không tìm thấy" in body["error"]
        code, body = c.post("/api/led/builtin-mode", {"mode": 1, "color": [1, 2, 3]})
        assert code == 409 and body["error"]
        code, st = c.get("/api/status")
        assert code == 200 and st["connected"] is False and st["error"]
    finally:
        server.shutdown()
        server.server_close()


def test_access_denied_returns_503(tmp_path: Path) -> None:
    server, state, c = make_env(tmp_path, FakeTransport(deny=True))
    try:
        code, body = c.post("/api/connect")
        assert code == 503 and "ACCESS_DENIED" in body["error"]
    finally:
        server.shutdown()
        server.server_close()


def test_config_roundtrip_and_import_export(env, tmp_path: Path) -> None:
    t, state, c = env
    code, cfg = c.get("/api/config")
    assert code == 200 and cfg["language"] == "vi" and cfg["minimizeToTray"] is True
    assert cfg["autoSyncTimeOnConnect"] is True and cfg["keyMap"]["t"] == 42
    assert cfg["calibration"]["61"]["channelOrder"] == "RGB"
    assert isinstance(cfg["savedPresets"], list) and cfg["savedPresets"]
    cfg["language"] = "en"
    cfg["calibration"]["5"] = {"channelOrder": "BGR", "gainR": 0.5, "gainG": 1, "gainB": 3}
    code, saved = c.post("/api/config", cfg)
    assert code == 200 and saved["language"] == "en" and saved["calibration"]["5"]["gainB"] == 1.0
    on_disk = json.loads((tmp_path / "cfg" / "config.json").read_text(encoding="utf-8"))
    assert on_disk["language"] == "en"
    code, exported = c.get("/api/config/export")
    assert code == 200 and exported["calibration"]["5"]["channelOrder"] == "BGR"
    code, imported = c.post("/api/config/import", {"config": {"language": "vi", "keyMap": {"esc": 3}}})
    assert code == 200 and imported["language"] == "vi" and imported["keyMap"]["esc"] == 3


def test_rtc_custom_iso(env) -> None:
    t, state, c = env
    t.connect()
    code, body = c.post("/api/rtc/sync", {"customIso": "2027-03-04T05:06:07", "slotId": 1})
    assert code == 200 and body["ok"] and body["lastTimeSync"] == "2027-03-04 05:06:07"
    payload = t.sequences[-1][2]
    assert payload[1:10] == bytes([0, 1, 0x5A, 27, 3, 4, 5, 6, 7])


def test_save_custom_flash_applies_calibration(env) -> None:
    t, state, c = env
    code, _ = c.post("/api/led/save-custom-flash", {"colors": {"42": [255, 0, 0], "1": [1, 2, 3]}, "brightness": 4})
    assert code == 200  # auto-connects
    seq = t.sequences[-1]
    assert seq == P.build_custom_rgb_packets({"42": (255, 0, 0), "1": (1, 2, 3)}, P.DEFAULT_CALIBRATION, 4)


def test_builtin_and_game_mode(env) -> None:
    t, state, c = env
    assert c.post("/api/led/builtin-mode", {"mode": 6, "color": [9, 8, 7], "rainbow": False,
                                            "brightness": 3, "speed": 2, "direction": 1})[0] == 200
    assert t.sequences[-1] == P.build_builtin_mode_packets(6, (9, 8, 7), False, 3, 2, 1)
    assert c.post("/api/system/game-mode", {"gameMode": True, "disableWin": True, "disableAltTab": False,
                                            "disableAltF4": True, "sleepMinutes": 15, "debounce": 3})[0] == 200
    assert t.sequences[-1] == P.build_game_mode_packets(True, False, True, True, False, 15, 3)


def test_readback_inverts_calibration(env) -> None:
    t, state, c = env
    cfg = c.get("/api/config")[1]
    cfg["calibration"]["42"] = {"channelOrder": "GRB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0}
    c.post("/api/config", cfg)
    raw = bytearray(576)
    raw[42 * 4 : 42 * 4 + 4] = bytes([42, 0, 255, 0])  # hardware GRB
    raw[4:8] = bytes([1, 10, 20, 30])
    t.readback_buf = bytes(raw)
    code, body = c.post("/api/led/readback")
    assert code == 200
    assert body["colors"]["42"] == [255, 0, 0]
    assert body["colors"]["1"] == [10, 20, 30]


def test_test_slot_variants(env) -> None:
    t, state, c = env
    cfg = c.get("/api/config")[1]
    cfg["calibration"]["42"] = {"channelOrder": "GRB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0}
    c.post("/api/config", cfg)
    assert c.post("/api/led/test-slot", {"slot": -1, "color": [255, 0, 0], "bypassCalibration": True})[0] == 200
    buf = b"".join(p[1:] for p in t.stream_frames[-1][1:9])
    assert all(buf[i * 4 : i * 4 + 4] == bytes([i + 1, 255, 0, 0]) for i in range(126))
    assert c.post("/api/led/test-slot", {"slot": -1, "color": [255, 0, 0]})[0] == 200
    buf = b"".join(p[1:] for p in t.stream_frames[-1][1:9])
    assert buf[41 * 4 : 41 * 4 + 4] == bytes([42, 0, 255, 0])
    assert c.post("/api/led/test-slot", {"slot": 10, "color": [0, 255, 255]})[0] == 200
    buf = b"".join(p[1:] for p in t.stream_frames[-1][1:9])
    assert buf[9 * 4 : 9 * 4 + 4] == bytes([10, 0, 255, 255])
    assert buf[0:4] == bytes([1, 0, 0, 0])
    assert c.post("/api/led/test-slot", {"slot": None, "color": [0, 0, 0]})[0] == 200
    assert c.post("/api/led/test-slot", {"slot": 500, "color": [0, 0, 0]})[0] == 400


def test_stream_start_stop(env) -> None:
    t, state, c = env
    cfg = c.get("/api/config")[1]
    cfg["calibration"]["42"] = {"channelOrder": "GRB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0}
    c.post("/api/config", cfg)
    frames = [{"1": [255, 0, 0], "42": [255, 0, 0]}, {"1": [0, 0, 255]}]
    code, _ = c.post("/api/stream/start", {"frames": frames, "delaysMs": [20, 20],
                                           "brightness": 100, "saturation": 100, "blackCutoff": 0})
    assert code == 200
    time.sleep(0.2)
    st = c.get("/api/status")[1]
    assert st["streaming"]["active"] is True
    assert len(t.stream_frames) >= 3
    first = b"".join(p[1:] for p in t.stream_frames[0][1:9])
    assert first[:8] == bytes([1, 255, 0, 0, 42, 0, 255, 0])
    assert c.post("/api/stream/stop")[0] == 200
    n = len(t.stream_frames)
    time.sleep(0.1)
    assert len(t.stream_frames) == n
    assert c.get("/api/status")[1]["streaming"]["active"] is False


def test_stream_stops_before_flash_write(env) -> None:
    t, state, c = env
    c.post("/api/stream/start", {"frames": [{"1": [1, 1, 1]}], "delaysMs": [20]})
    time.sleep(0.1)
    assert c.post("/api/led/save-custom-flash", {"colors": {}, "brightness": 5})[0] == 200
    assert state.streamer is None
    n = len(t.stream_frames)
    time.sleep(0.1)
    assert len(t.stream_frames) == n


def _wait_progress(c: Client) -> dict:
    for _ in range(200):
        p = c.get("/api/tft/progress")[1]
        if not p["uploading"]:
            return p
        time.sleep(0.02)
    raise AssertionError("upload did not finish")


def test_tft_upload_rgba_frames(env) -> None:
    t, state, c = env
    rgba = bytearray(P.TFT_PIXELS * 4)
    rgba[0:4] = bytes([255, 0, 0, 255])
    rgba[4:8] = bytes([0, 255, 0, 128])
    frames = [base64.b64encode(bytes(rgba)).decode()] * 3
    code, body = c.post("/api/tft/upload", {"framesRgbaBase64": frames, "delaysMs": [100, 200, 40],
                                            "slotId": 1, "byteOrder": "LE", "invertRB": False})
    assert code == 200 and body["ok"]
    p = _wait_progress(c)
    assert p["done"] is True and p["error"] is None and p["progress"] == 100
    start_pkt, buf, blocks = t.uploads[-1]
    assert blocks == p["totalBlocks"] == -(-(256 + 3 * 30720) // 4096)
    assert start_pkt == P.build_tft_start_packet(1, blocks)
    assert buf[0] == 3 and buf[1:4] == bytes([50, 100, 20])
    assert buf[256:260] == bytes([0x00, 0xF8, 0xE0, 0x07])


def test_tft_upload_file_base64(env) -> None:
    from PIL import Image

    t, state, c = env
    imgs = [Image.new("RGB", (320, 192), col) for col in [(255, 0, 0), (0, 0, 255)]]
    bio = io.BytesIO()
    imgs[0].save(bio, format="GIF", save_all=True, append_images=imgs[1:], duration=120, loop=0)
    code, body = c.post("/api/tft/upload", {"fileBase64": base64.b64encode(bio.getvalue()).decode(),
                                            "filename": "x.gif", "slotId": 1, "fitMode": "cover", "byteOrder": "BE"})
    assert code == 200, body
    p = _wait_progress(c)
    assert p["done"]
    _, buf, _ = t.uploads[-1]
    assert buf[0] == 2 and buf[1] == 60
    assert buf[256:258] == bytes([0xF8, 0x00])  # red, big-endian
    assert buf[256 + 30720 : 258 + 30720] == bytes([0x00, 0x1F])  # blue


def test_tft_upload_bad_size(env) -> None:
    t, state, c = env
    code, body = c.post("/api/tft/upload", {"framesRgbaBase64": [base64.b64encode(b"123").decode()],
                                            "delaysMs": [100], "slotId": 1})
    assert code == 400 and body["error"]


def test_tft_presets(env) -> None:
    t, state, c = env
    code, body = c.get("/api/tft/presets")
    assert code == 200 and len(body["presets"]) >= 2
    for p in body["presets"]:
        assert p["dataUrl"].startswith("data:image/gif;base64,")
        assert p["frames"] >= 1 and p["width"] > 0 and p["height"] > 0


def test_tft_presets_include_legacy_gif(tmp_path: Path) -> None:
    from PIL import Image

    gif = tmp_path / "0.gif"
    Image.new("RGB", (160, 96), (1, 2, 3)).save(gif, format="GIF")
    store = ConfigStore(tmp_path / "cfg", apply_startup=False)
    state = StudioState(transport=FakeTransport(), config_store=store, enumerator=lambda: [], legacy_gif=gif)
    ids = [p["id"] for p in state.presets()]
    assert ids[0] == "driver-0-gif"


def test_diagnostics_and_unknown_route(env) -> None:
    t, state, c = env
    code, diag = c.get("/api/diagnostics")
    assert code == 200 and diag["appVersion"] and "status" in diag and diag["hidInterfaces"] == []
    assert c.get("/api/nope")[0] == 404


def test_static_spa_fallback(tmp_path: Path) -> None:
    static = tmp_path / "dist"
    (static / "assets").mkdir(parents=True)
    (static / "index.html").write_text("<html>studio</html>", encoding="utf-8")
    (static / "assets" / "a.js").write_text("console.log(1)", encoding="utf-8")
    server, state, c = make_env(tmp_path, FakeTransport(), static_dir=static)
    try:
        with urllib.request.urlopen(server.url + "/") as r:
            assert b"studio" in r.read()
        with urllib.request.urlopen(server.url + "/assets/a.js") as r:
            assert "javascript" in r.headers["Content-Type"]
        with urllib.request.urlopen(server.url + "/some/route") as r:
            assert b"studio" in r.read()
    finally:
        server.shutdown()
        server.server_close()
