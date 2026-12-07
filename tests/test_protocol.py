"""Byte-exact protocol tests (no hardware writes)."""

from __future__ import annotations

import os
import struct
import sys
import time
from datetime import datetime
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend import protocol as P  # noqa: E402


def logical(pkt: bytes) -> bytes:
    assert len(pkt) == 65 and pkt[0] == 0
    return pkt[1:]


def cmd(hi: int, lo: int, **idx: int) -> bytes:
    b = bytearray(64)
    b[0], b[1] = hi, lo
    for k, v in idx.items():
        b[int(k[1:])] = v
    return b"\x00" + bytes(b)


def test_wrap_feature_report() -> None:
    assert P.wrap_feature_report(b"\x04\x18") == b"\x00\x04\x18" + bytes(62)
    with pytest.raises(ValueError):
        P.wrap_feature_report(bytes(65))


@pytest.mark.parametrize(
    "order,expected",
    [("RGB", (10, 20, 30)), ("GRB", (20, 10, 30)), ("RBG", (10, 30, 20)),
     ("BGR", (30, 20, 10)), ("BRG", (30, 10, 20)), ("GBR", (20, 30, 10))],
)
def test_calibration_orders(order: str, expected: tuple[int, int, int]) -> None:
    cal = {"5": {"channelOrder": order, "gainR": 1, "gainG": 1, "gainB": 1}}
    assert P.apply_calibration(5, (10, 20, 30), cal) == expected
    assert P.apply_calibration(6, (10, 20, 30), cal) == (10, 20, 30)


def test_calibration_gain_clamp_and_defaults() -> None:
    cal = {"1": {"channelOrder": "RGB", "gainR": 0.5, "gainG": 2.0, "gainB": -1}}
    assert P.apply_calibration(1, (200, 300, 100), cal) == (100, 255, 0)
    for slot in ("2", "42", "48", "61"):
        assert P.DEFAULT_CALIBRATION[slot]["channelOrder"] == "RGB"
    grb = {"42": {"channelOrder": "GRB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0}}
    assert P.apply_calibration(42, (255, 0, 0), grb) == (0, 255, 0)


def test_rtc_packets() -> None:
    dt = datetime(2026, 11, 29, 20, 15, 42)
    pkts = P.build_rtc_packets(dt)
    assert len(pkts) == 4 and all(len(p) == 65 for p in pkts)
    assert pkts[0] == cmd(0x04, 0x18)
    assert pkts[1] == cmd(0x04, 0x28, i8=1)
    body = logical(pkts[2])
    assert body[:9] == bytes([0x00, 0x01, 0x5A, 26, 11, 29, 20, 15, 42])
    assert body[9:62] == bytes(53)  # no weekday byte
    assert body[62:64] == b"\xAA\x55"
    assert pkts[3] == cmd(0x04, 0x02)


def test_custom_rgb_packets() -> None:
    colors = {"1": (1, 2, 3), "42": (255, 0, 0), "126": (9, 8, 7)}
    grb = {"42": {"channelOrder": "GRB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0}}
    pkts = P.build_custom_rgb_packets(colors, grb, brightness=9)
    assert len(pkts) == 2 + 9 + 2 + 2 + 1 + 2
    assert pkts[0] == cmd(0x04, 0x18)
    assert pkts[1] == cmd(0x04, 0x23, i8=9)
    buf = b"".join(logical(p) for p in pkts[2:11])
    assert len(buf) == 576
    assert buf[0:4] == bytes(4)
    assert buf[4:8] == bytes([1, 1, 2, 3])
    assert buf[42 * 4 : 42 * 4 + 4] == bytes([42, 0, 255, 0])  # GRB swap
    assert buf[126 * 4 : 126 * 4 + 4] == bytes([126, 9, 8, 7])
    assert buf[50 * 4 : 50 * 4 + 4] == bytes([50, 0, 0, 0])
    assert buf[574:576] == b"\xAA\x55"
    assert pkts[11] == cmd(0x04, 0x02)
    assert pkts[12] == cmd(0x04, 0xF0)
    assert pkts[13] == cmd(0x04, 0x18)
    assert pkts[14] == cmd(0x04, 0x13, i8=1)
    mode = logical(pkts[15])
    assert mode[:16] == bytes([0x80, 0xFF, 0xFF, 0xFF, 0, 0, 0, 0, 0, 5, 3, 0, 0, 0, 0xAA, 0x55])
    assert mode[16:] == bytes(48)
    assert pkts[16] == cmd(0x04, 0x02)
    assert pkts[17] == cmd(0x04, 0xF0)


def test_builtin_mode_packets() -> None:
    pkts = P.build_builtin_mode_packets(7, (10, 20, 30), rainbow=True, brightness=9, speed=-1, direction=7)
    assert pkts[0] == cmd(0x04, 0x18)
    assert pkts[1] == cmd(0x04, 0x13, i8=1)
    body = logical(pkts[2])
    assert body[:16] == bytes([7, 10, 20, 30, 0, 0, 0, 0, 1, 5, 0, 3, 0, 0, 0xAA, 0x55])
    assert pkts[3] == cmd(0x04, 0x02) and pkts[4] == cmd(0x04, 0xF0)
    assert logical(P.build_builtin_mode_packets(25)[2])[0] == 19


def test_stream_packets() -> None:
    colors = {str(s): (s, 0, 0) for s in range(1, 127)}
    colors["42"] = (255, 0, 0)
    grb = {"42": {"channelOrder": "GRB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0}}
    pkts = P.build_stream_packets(colors, grb)
    assert len(pkts) == 10
    assert pkts[0] == cmd(0x04, 0x20, i8=8)
    assert pkts[-1] == cmd(0x04, 0x02)
    buf = b"".join(logical(p) for p in pkts[1:9])
    assert len(buf) == 512
    assert buf[0:4] == bytes([1, 1, 0, 0])
    assert buf[41 * 4 : 41 * 4 + 4] == bytes([42, 0, 255, 0])
    assert buf[125 * 4 : 125 * 4 + 4] == bytes([126, 126, 0, 0])
    assert buf[126 * 4 :] == bytes(8)


def test_stream_truncates_over_128() -> None:
    colors = {str(s): (1, 1, 1) for s in range(1, 200)}
    buf = b"".join(logical(p) for p in P.build_stream_packets(colors)[1:9])
    assert buf[127 * 4] == 128


def test_parse_readback() -> None:
    raw = bytearray(576)
    raw[4:8] = bytes([1, 10, 20, 30])
    raw[126 * 4 : 126 * 4 + 4] = bytes([126, 1, 2, 3])
    raw[8:12] = bytes([99, 5, 5, 5])  # slot mismatch -> skipped
    parsed = P.parse_readback_buffer(bytes(raw))
    assert parsed["1"] == [10, 20, 30]
    assert parsed["126"] == [1, 2, 3]
    assert "2" not in parsed


def test_game_mode_packets() -> None:
    pkts = P.build_game_mode_packets(True, True, False, True, False, sleep_minutes=10, debounce=4)
    assert pkts[0] == cmd(0x04, 0x18)
    assert pkts[1] == cmd(0x04, 0x17, i8=1)
    body = logical(pkts[2])
    assert body[:9] == bytes([0, 1, 1, 0, 1, 0, 10, 0, 4])
    assert body[62:64] == b"\xAA\x55"
    assert pkts[3] == cmd(0x04, 0x02) and pkts[4] == cmd(0x04, 0xF0)


def _ref_rgb565(rgb: bytes, fmt: str, invert: bool) -> bytes:
    out = bytearray()
    for i in range(0, len(rgb), 3):
        r, g, b = rgb[i], rgb[i + 1], rgb[i + 2]
        if invert:
            r, b = b, r
        out += struct.pack(fmt, ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3))
    return bytes(out)


@pytest.mark.parametrize("order,fmt", [("LE", "<H"), ("BE", ">H")])
@pytest.mark.parametrize("invert", [False, True])
def test_tft_encoding_matches_reference(order: str, fmt: str, invert: bool) -> None:
    frame = bytes((i * 37 + 11) % 256 for i in range(P.TFT_FRAME_RGB_BYTES))
    frame2 = bytes((255 - (i * 13)) % 256 for i in range(P.TFT_FRAME_RGB_BYTES))
    buf, blocks = P.encode_tft_buffer([frame, frame2], [100, 1000], byte_order=order, invert_rb=invert)
    raw_len = 256 + 2 * 30720
    assert blocks == -(-raw_len // 4096) == 16
    assert len(buf) == blocks * 4096
    assert buf[0] == 2 and buf[1] == 50 and buf[2] == 255
    assert buf[3:256] == b"\xFF" * 253
    assert bytes(buf[256 : 256 + 30720]) == _ref_rgb565(frame, fmt, invert)
    assert bytes(buf[256 + 30720 : raw_len]) == _ref_rgb565(frame2, fmt, invert)
    assert buf[raw_len:] == b"\xFF" * (len(buf) - raw_len)


def test_tft_known_pixels() -> None:
    frame = bytearray(P.TFT_FRAME_RGB_BYTES)
    frame[0:3] = bytes([255, 0, 0])
    frame[3:6] = bytes([0, 255, 0])
    frame[6:9] = bytes([0, 0, 255])
    buf, _ = P.encode_tft_buffer([bytes(frame)], [1])
    assert buf[1] == 1  # min delay clamp
    assert bytes(buf[256:262]) == bytes([0x00, 0xF8, 0xE0, 0x07, 0x1F, 0x00])


def test_tft_validation() -> None:
    with pytest.raises(ValueError):
        P.encode_tft_buffer([], [])
    with pytest.raises(ValueError):
        P.encode_tft_buffer([b"\x00" * 10], [100])
    with pytest.raises(ValueError):
        P.encode_tft_buffer([bytes(P.TFT_FRAME_RGB_BYTES)], [100], byte_order="XX")


def test_tft_encoding_speed_180_frames() -> None:
    frame = os.urandom(P.TFT_FRAME_RGB_BYTES)
    t0 = time.perf_counter()
    buf, blocks = P.encode_tft_buffer([frame] * 180, [50] * 180)
    elapsed = time.perf_counter() - t0
    assert blocks == -(-(256 + 180 * 30720) // 4096)
    assert elapsed < 3.0, f"encoding 180 frames took {elapsed:.2f}s"


def test_tft_start_packet() -> None:
    assert P.build_tft_start_packet(1, 0x0151) == cmd(0x04, 0x72, i2=1, i8=0x51, i9=0x01)


def test_readonly_enumeration_if_present() -> None:
    if os.name != "nt":
        pytest.skip("Windows only")
    from backend.hid_transport import enumerate_monka_devices, summarize_monka_interfaces

    devices = enumerate_monka_devices()
    if not devices:
        pytest.skip("Monka keyboard (05AC:024F) not connected")
    for d in devices:
        assert d["vid"] == 0x05AC and d["pid"] == 0x024F
    summary = summarize_monka_interfaces(devices)
    assert summary is not None
    assert summary["mi03_path"], "MI_03 (FF13/0001, 65B feature) not found"
