"""SONiX / HFD (VID_05AC&PID_024F, RKGK890) USB HID protocol packet builders and encoders."""

from __future__ import annotations

import math
import struct
from datetime import datetime
from typing import Any, Mapping, Sequence

TARGET_VID = 0x05AC
TARGET_PID = 0x024F

MI03_USAGE_PAGE = 0xFF13
MI03_USAGE = 0x0001
MI02_USAGE_PAGE = 0xFF68
MI02_USAGE = 0x0061

FEATURE_REPORT_LEN = 65
PAYLOAD_LEN = 64
MI02_OUT_REPORT_LEN = 4097
MI02_IN_REPORT_LEN = 65

MAX_SLOTS = 142
CUSTOM_RGB_BUF_LEN = 576  # 9 * 64 (slot 143 reserved for 0xAA 0x55 trailer)
STREAM_RGB_BUF_LEN = 512  # 8 * 64 (max 128 4-byte tuples)

TFT_WIDTH = 160
TFT_HEIGHT = 96
TFT_PIXELS = TFT_WIDTH * TFT_HEIGHT  # 15,360
TFT_FRAME_RGB_BYTES = TFT_PIXELS * 3  # 46,080
TFT_FRAME_BYTES = TFT_PIXELS * 2  # 30,720 (0x7800)
TFT_MAX_FRAMES = 255
TFT_HEADER_LEN = 256
TFT_BLOCK_SIZE = 4096

CHANNEL_ORDERS: tuple[str, ...] = ("RGB", "GRB", "RBG", "BGR", "BRG", "GBR")

DEFAULT_CALIBRATION: dict[str, dict[str, Any]] = {
    "2": {"channelOrder": "RGB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0},
    "42": {"channelOrder": "RGB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0},
    "48": {"channelOrder": "RGB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0},
    "61": {"channelOrder": "RGB", "gainR": 1.0, "gainG": 1.0, "gainB": 1.0},
}

BUILTIN_MODE_NAMES: tuple[tuple[int, str, str], ...] = (
    (0, "Tĩnh", "Static"),
    (1, "Sáng khi bấm", "Single On"),
    (2, "Tắt khi bấm", "Single Off"),
    (3, "Lấp lánh", "Glittering"),
    (4, "Mưa rơi", "Falling"),
    (5, "Đa sắc", "Colourful"),
    (6, "Hô hấp", "Breath"),
    (7, "Quang phổ", "Spectrum"),
    (8, "Lan tỏa", "Outward"),
    (9, "Cuộn sóng", "Scrolling"),
    (10, "Sóng ngang", "Rolling"),
    (11, "Xoay tròn", "Rotating"),
    (12, "Bùng nổ", "Explode"),
    (13, "Tia sáng", "Launch"),
    (14, "Gợn sóng", "Ripples"),
    (15, "Dòng chảy", "Flowing"),
    (16, "Nhịp tim", "Pulsating"),
    (17, "Nghiêng", "Tilt"),
    (18, "Con thoi", "Shuttle"),
    (19, "Tắt LED", "LED Off"),
)


def clamp_int(value: int | float, low: int, high: int) -> int:
    """Clamp numeric value to inclusive integer bounds [low, high]."""
    return max(low, min(high, int(round(value))))


def clamp_byte(value: int | float) -> int:
    """Clamp numeric value to unsigned 8-bit integer [0, 255]."""
    return clamp_int(value, 0, 255)


def wrap_feature_report(pkt: bytes | bytearray) -> bytes:
    """Prepend Report ID 0x00 to a 64-byte logical packet for 65-byte wire framing."""
    if len(pkt) > PAYLOAD_LEN:
        raise ValueError(f"Logical packet exceeds {PAYLOAD_LEN} bytes: {len(pkt)}")
    buf = bytearray(FEATURE_REPORT_LEN)
    buf[1 : 1 + len(pkt)] = pkt
    return bytes(buf)


def build_cmd_packet(
    cmd_hi: int,
    cmd_lo: int,
    arg2: int = 0,
    arg8: int = 0,
    arg9: int = 0,
) -> bytes:
    """Build a standard 65-byte MI_03 command packet."""
    pkt = bytearray(PAYLOAD_LEN)
    pkt[0] = cmd_hi & 0xFF
    pkt[1] = cmd_lo & 0xFF
    pkt[2] = arg2 & 0xFF
    pkt[8] = arg8 & 0xFF
    pkt[9] = arg9 & 0xFF
    return wrap_feature_report(pkt)


def _build_led_mode_payload(
    mode: int,
    color: Sequence[int],
    rainbow: bool,
    brightness: int,
    speed: int,
    direction: int,
) -> bytes:
    """Build the 65-byte LED mode configuration payload for 0x04 0x13."""
    pkt = bytearray(PAYLOAD_LEN)
    r = clamp_byte(color[0]) if len(color) > 0 else 0
    g = clamp_byte(color[1]) if len(color) > 1 else 0
    b = clamp_byte(color[2]) if len(color) > 2 else 0
    pkt[0] = mode & 0xFF
    pkt[1] = r
    pkt[2] = g
    pkt[3] = b
    pkt[8] = 1 if rainbow else 0
    pkt[9] = clamp_int(brightness, 0, 5)
    pkt[10] = clamp_int(speed, 0, 5)
    pkt[11] = clamp_int(direction, 0, 3)
    pkt[14] = 0xAA
    pkt[15] = 0x55
    return wrap_feature_report(pkt)


def apply_calibration(
    slot: int,
    color: Sequence[int],
    calibration: Mapping[str, Mapping[str, Any]] | None,
) -> tuple[int, int, int]:
    """Apply per-slot channel gain and RGB pinout permutation."""
    r_in = clamp_byte(color[0]) if len(color) > 0 else 0
    g_in = clamp_byte(color[1]) if len(color) > 1 else 0
    b_in = clamp_byte(color[2]) if len(color) > 2 else 0

    if not calibration:
        return (r_in, g_in, b_in)

    entry = calibration.get(str(slot))
    if not entry:
        return (r_in, g_in, b_in)

    gain_r = max(0.0, min(1.0, float(entry.get("gainR", 1.0))))
    gain_g = max(0.0, min(1.0, float(entry.get("gainG", 1.0))))
    gain_b = max(0.0, min(1.0, float(entry.get("gainB", 1.0))))

    r_val = clamp_byte(r_in * gain_r)
    g_val = clamp_byte(g_in * gain_g)
    b_val = clamp_byte(b_in * gain_b)

    order = str(entry.get("channelOrder", "RGB")).upper()
    if order not in CHANNEL_ORDERS:
        order = "RGB"
    channels = {"R": r_val, "G": g_val, "B": b_val}
    return (channels[order[0]], channels[order[1]], channels[order[2]])


def build_rtc_packets(dt: datetime, slot_id: int = 1) -> list[bytes]:
    """Build the 4 x 65-byte MI_03 feature packets for RTC date/time sync (0x04 0x28)."""
    effective_slot = max(1, min(255, int(slot_id)))
    payload = bytearray(PAYLOAD_LEN)
    payload[0] = 0x00
    payload[1] = effective_slot
    payload[2] = 0x5A
    payload[3] = (dt.year % 2000) & 0xFF
    payload[4] = dt.month & 0xFF
    payload[5] = dt.day & 0xFF
    payload[6] = dt.hour & 0xFF
    payload[7] = dt.minute & 0xFF
    payload[8] = dt.second & 0xFF
    payload[62] = 0xAA
    payload[63] = 0x55

    return [
        build_cmd_packet(0x04, 0x18),
        build_cmd_packet(0x04, 0x28, arg8=0x01),
        wrap_feature_report(payload),
        build_cmd_packet(0x04, 0x02),
    ]


def build_custom_rgb_packets(
    colors: Mapping[Any, Sequence[int]] | None,
    calibration: Mapping[str, Mapping[str, Any]] | None = None,
    brightness: int = 5,
) -> list[bytes]:
    """Build MI_03 feature packet sequence to persist per-key RGB to onboard flash."""
    color_map = colors or {}
    rgb_buf = bytearray(CUSTOM_RGB_BUF_LEN)
    for slot in range(1, MAX_SLOTS + 1):
        raw = color_map.get(str(slot))
        if raw is None:
            raw = color_map.get(slot, (0, 0, 0))
        r_cal, g_cal, b_cal = apply_calibration(slot, raw, calibration)
        offset = slot * 4
        rgb_buf[offset] = slot
        rgb_buf[offset + 1] = r_cal
        rgb_buf[offset + 2] = g_cal
        rgb_buf[offset + 3] = b_cal

    rgb_buf[574] = 0xAA
    rgb_buf[575] = 0x55

    packets: list[bytes] = [
        build_cmd_packet(0x04, 0x18),
        build_cmd_packet(0x04, 0x23, arg8=9),
    ]
    for idx in range(9):
        chunk = rgb_buf[idx * PAYLOAD_LEN : (idx + 1) * PAYLOAD_LEN]
        packets.append(wrap_feature_report(chunk))
    packets.extend(
        [
            build_cmd_packet(0x04, 0x02),
            build_cmd_packet(0x04, 0xF0),
            build_cmd_packet(0x04, 0x18),
            build_cmd_packet(0x04, 0x13, arg8=1),
            _build_led_mode_payload(
                mode=0x80,
                color=(255, 255, 255),
                rainbow=False,
                brightness=brightness,
                speed=3,
                direction=0,
            ),
            build_cmd_packet(0x04, 0x02),
            build_cmd_packet(0x04, 0xF0),
        ]
    )
    return packets


def build_builtin_mode_packets(
    mode: int,
    color: Sequence[int] = (255, 255, 255),
    rainbow: bool = False,
    brightness: int = 5,
    speed: int = 3,
    direction: int = 0,
) -> list[bytes]:
    """Build MI_03 feature packet sequence for built-in hardware LED effects (0..19)."""
    clamped_mode = clamp_int(mode, 0, 19)
    return [
        build_cmd_packet(0x04, 0x18),
        build_cmd_packet(0x04, 0x13, arg8=1),
        _build_led_mode_payload(
            mode=clamped_mode,
            color=color,
            rainbow=rainbow,
            brightness=brightness,
            speed=speed,
            direction=direction,
        ),
        build_cmd_packet(0x04, 0x02),
        build_cmd_packet(0x04, 0xF0),
    ]


def _adjust_stream_color(
    color: Sequence[int],
    brightness_scale: float,
    saturation: float,
    black_cutoff: int,
) -> tuple[int, int, int]:
    """Apply saturation, brightness scaling, and dark-pixel cutoff for live RGB streaming."""
    r = clamp_byte(color[0]) if len(color) > 0 else 0
    g = clamp_byte(color[1]) if len(color) > 1 else 0
    b = clamp_byte(color[2]) if len(color) > 2 else 0

    sat = max(0.0, float(saturation))
    if sat != 1.0:
        luma = 0.299 * r + 0.587 * g + 0.114 * b
        r = clamp_byte(luma + (r - luma) * sat)
        g = clamp_byte(luma + (g - luma) * sat)
        b = clamp_byte(luma + (b - luma) * sat)

    b_scale = max(0.0, min(1.0, float(brightness_scale)))
    if b_scale != 1.0:
        r = clamp_byte(r * b_scale)
        g = clamp_byte(g * b_scale)
        b = clamp_byte(b * b_scale)

    cutoff = max(0, int(black_cutoff))
    if cutoff > 0 and max(r, g, b) < cutoff:
        return (0, 0, 0)

    return (r, g, b)


def build_stream_packets(
    colors: Mapping[Any, Sequence[int]] | None,
    calibration: Mapping[str, Mapping[str, Any]] | None = None,
    brightness_scale: float = 1.0,
    saturation: float = 1.0,
    black_cutoff: int = 0,
) -> list[bytes]:
    """Build MI_03 feature packet sequence for zero-flash-wear live RGB streaming (0x04 0x20)."""
    color_map = colors or {}
    parsed_entries: list[tuple[int, Sequence[int]]] = []
    for raw_key, raw_rgb in color_map.items():
        try:
            slot = int(raw_key)
        except (TypeError, ValueError):
            continue
        if 1 <= slot <= 255:
            parsed_entries.append((slot, raw_rgb))

    parsed_entries.sort(key=lambda item: item[0])
    # Stream buffer holds at most 128 x 4-byte tuples (512 bytes)
    parsed_entries = parsed_entries[:128]

    stream_buf = bytearray(STREAM_RGB_BUF_LEN)
    for idx, (slot, raw_rgb) in enumerate(parsed_entries):
        adj = _adjust_stream_color(raw_rgb, brightness_scale, saturation, black_cutoff)
        r_cal, g_cal, b_cal = apply_calibration(slot, adj, calibration)
        offset = idx * 4
        stream_buf[offset] = slot & 0xFF
        stream_buf[offset + 1] = r_cal
        stream_buf[offset + 2] = g_cal
        stream_buf[offset + 3] = b_cal

    packets: list[bytes] = [build_cmd_packet(0x04, 0x20, arg8=8)]
    for chunk_idx in range(8):
        chunk = stream_buf[chunk_idx * PAYLOAD_LEN : (chunk_idx + 1) * PAYLOAD_LEN]
        packets.append(wrap_feature_report(chunk))
    packets.append(build_cmd_packet(0x04, 0x02))
    return packets


def parse_readback_buffer(raw_576: bytes | bytearray) -> dict[str, list[int]]:
    """Parse 576-byte (9 x 64B) firmware readback response (0x04 0xF5) into slot RGB map."""
    result: dict[str, list[int]] = {}
    if len(raw_576) < 8:
        return result
    max_slot = min(MAX_SLOTS, (len(raw_576) // 4) - 1)
    for slot in range(1, max_slot + 1):
        offset = slot * 4
        if raw_576[offset] == slot:
            result[str(slot)] = [
                int(raw_576[offset + 1]),
                int(raw_576[offset + 2]),
                int(raw_576[offset + 3]),
            ]
    return result


def build_game_mode_packets(
    game_mode: bool = False,
    disable_alt_tab: bool = False,
    disable_alt_f4: bool = False,
    disable_win: bool = False,
    fn_toggle: bool = False,
    sleep_minutes: int = 5,
    debounce: int = 2,
    profile: int = 0,
) -> list[bytes]:
    """Build MI_03 packets for system/game-mode/sleep/debounce settings (0x04 0x17)."""
    payload = bytearray(PAYLOAD_LEN)
    payload[1] = 1 if game_mode else 0
    payload[2] = 1 if disable_alt_tab else 0
    payload[3] = 1 if disable_alt_f4 else 0
    payload[4] = 1 if disable_win else 0
    payload[5] = 1 if fn_toggle else 0
    payload[6] = clamp_byte(sleep_minutes)
    payload[8] = clamp_byte(debounce)
    payload[62] = 0xAA
    payload[63] = 0x55

    return [
        build_cmd_packet(0x04, 0x18),
        build_cmd_packet(0x04, 0x17, arg2=profile & 0xFF, arg8=1),
        wrap_feature_report(payload),
        build_cmd_packet(0x04, 0x02),
        build_cmd_packet(0x04, 0xF0),
    ]


def encode_tft_buffer(
    frames_rgb_bytes: Sequence[bytes | bytearray],
    delays_ms: Sequence[int | float],
    byte_order: str = "LE",
    invert_rb: bool = False,
) -> tuple[bytearray, int]:
    """Encode 160x96 RGB frames into 4096-byte aligned RGB565 flash buffer + block count."""
    num_frames = len(frames_rgb_bytes)
    if num_frames < 1 or num_frames > TFT_MAX_FRAMES:
        raise ValueError(f"Frame count must be between 1 and {TFT_MAX_FRAMES}, got {num_frames}")

    order = byte_order.upper()
    if order not in ("LE", "BE"):
        raise ValueError(f"byte_order must be 'LE' or 'BE', got {byte_order!r}")

    raw_len = TFT_HEADER_LEN + num_frames * TFT_FRAME_BYTES
    blocks = math.ceil(raw_len / TFT_BLOCK_SIZE)
    buf = bytearray([0xFF]) * (blocks * TFT_BLOCK_SIZE)
    buf[0] = num_frames

    for idx in range(num_frames):
        delay = delays_ms[idx] if idx < len(delays_ms) else 100
        buf[1 + idx] = max(1, min(255, round(float(delay) / 2.0)))

    for frame_idx, rgb_bytes in enumerate(frames_rgb_bytes):
        if len(rgb_bytes) != TFT_FRAME_RGB_BYTES:
            raise ValueError(
                f"Frame {frame_idx} must be {TFT_FRAME_RGB_BYTES} bytes (160x96x3), got {len(rgb_bytes)}"
            )
        base = TFT_HEADER_LEN + frame_idx * TFT_FRAME_BYTES
        buf[base : base + TFT_FRAME_BYTES] = _rgb_to_rgb565_bytes(bytes(rgb_bytes), order == "LE", invert_rb)

    return buf, blocks


# Byte translation tables for vectorised RGB565 packing (bit fields never overlap,
# so OR-ing via big integers is exact).
_T_R_HI = bytes((v & 0xF8) for v in range(256))
_T_G_HI = bytes((v >> 5) for v in range(256))
_T_G_LO = bytes(((v & 0x1C) << 3) for v in range(256))
_T_B_LO = bytes((v >> 3) for v in range(256))


def _or_bytes(a: bytes, b: bytes) -> bytes:
    n = len(a)
    return (int.from_bytes(a, "big") | int.from_bytes(b, "big")).to_bytes(n, "big")


def _rgb_to_rgb565_bytes(rgb: bytes, little_endian: bool, invert_rb: bool) -> bytes:
    """Convert packed RGB888 bytes to RGB565 bytes without a per-pixel Python loop."""
    r = rgb[0::3]
    g = rgb[1::3]
    b = rgb[2::3]
    if invert_rb:
        r, b = b, r
    hi = _or_bytes(r.translate(_T_R_HI), g.translate(_T_G_HI))
    lo = _or_bytes(g.translate(_T_G_LO), b.translate(_T_B_LO))
    out = bytearray(len(r) * 2)
    if little_endian:
        out[0::2] = lo
        out[1::2] = hi
    else:
        out[0::2] = hi
        out[1::2] = lo
    return bytes(out)


def build_tft_start_packet(slot_id: int, blocks: int) -> bytes:
    """Build MI_03 0x04 0x72 start TFT flash upload header packet."""
    return build_cmd_packet(
        0x04,
        0x72,
        arg2=slot_id & 0xFF,
        arg8=blocks & 0xFF,
        arg9=(blocks >> 8) & 0xFF,
    )
