"""Verified USB HID LED protocol for ATK RS6 / RS6 Air (65% Hall Effect keyboard).

Captured directly from ATK HUB (https://hub.atk.pro/) on real RS6 AIR hardware:
  - VID: 0x373B, PID: 0x11D0, Usage Page: 0xFF60
  - Transport: HID Output Report, Report ID 0x00, 32-byte payload (33 bytes on wire with leading 0x00)
  - Lighting mode:   07 41 <mode> <dir> <brightness 0..255> <R> <G> <B> <speed> 00...
      - mode 0x01 = Custom Per-Key RGB
      - mode 0x1F = Static / Built-in preset
  - Per-key matrix:  07 42 <row 0..4> <col_offset 0|8> <count 8|7> <R G B>...
      - 5 rows x 15 cols (2 packets per row = 10 packets per full-keyboard frame)
      - Row 0 col 0 = Esc, Row 1 col 2 = W, Row 2 col 0 = Caps, Row 4 col 2 = LAlt
  - Commit / sync:   03 96 12 00...
"""

from __future__ import annotations

from typing import Mapping, Sequence

ATK_VID_PRIMARY = 0x373B
ATK_VID_COMPX = 0x3554
ATK_RS6_PID_AIR = 0x11D0
ATK_KNOWN_VIDS = (ATK_VID_PRIMARY, ATK_VID_COMPX)
ATK_RS6_USAGE_PAGE = 0xFF60
ATK_RS6_REPORT_ID = 0x00
ATK_RS6_PAYLOAD_LEN = 32
ATK_RS6_ROWS = 5
ATK_RS6_COLS = 15

ATK_CMD_LED_GROUP = 0x07
ATK_SUB_LED_MODE = 0x41
ATK_SUB_LED_MATRIX = 0x42
ATK_LED_MODE_CUSTOM = 0x01
ATK_LED_MODE_STATIC = 0x1F

ATK_RS6_WEB_DRIVER_URL = "https://hub.atk.pro/"
ATK_RS6_DEVICE_IDS = ("atk-rs6",)

ATK_RS6_VARIANTS: dict[str, dict[str, object]] = {
    "atk-rs6": {
        "name": "ATK RS6 / RS6 Air",
        "layout": "65% (68 Keys · Hall Effect)",
        "preferredProtocol": "atk_hub_he",
        "vid": ATK_VID_PRIMARY,
        "pid": ATK_RS6_PID_AIR,
        "usagePage": ATK_RS6_USAGE_PAGE,
        "minActuationMm": 0.001,
        "maxActuationMm": 3.3,
        "stepMm": 0.01,
        "pollingRateHz": 8000,
        "webDriverUrl": ATK_RS6_WEB_DRIVER_URL,
    },
}

# 68-key 65% ANSI hardware 5x15 matrix indices (matches frontend/src/data/atkRs6Layout.ts)
ATK_RS6_VALID_SLOTS: tuple[int, ...] = (
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
    30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 43, 44,
    45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 57, 58, 59,
    60, 61, 62, 65, 69, 70, 71, 72, 73, 74,
)

# Wide keys (Enter, RShift, Space) mirror onto adjacent unused matrix columns so no LED is left dark.
_WIDE_KEY_MIRRORS: dict[int, tuple[int, ...]] = {
    43: (42,),          # Enter -> col 12
    57: (56,),          # RShift -> col 11
    65: (63, 64, 66, 67, 68),  # Space -> cols 3..8
}

ATK_RS6_UNSUPPORTED_MSG = (
    "Tính năng Hall Effect cho ATK RS6 chưa có bản capture gói HID. "
    "Đèn LED/GIF chạy trực tiếp; chỉnh Actuation/RT vui lòng dùng ATK HUB (https://hub.atk.pro/)."
)


def _clamp_byte(val: int) -> int:
    return max(0, min(255, int(val)))


def _wire_report(payload32: bytearray) -> bytes:
    """Prepend Report ID 0x00 for Win32/hidapi WriteFile (33 bytes total)."""
    return bytes([ATK_RS6_REPORT_ID]) + bytes(payload32[:ATK_RS6_PAYLOAD_LEN])


def build_atk_rs6_mode_packet(
    mode: int = ATK_LED_MODE_CUSTOM,
    color: Sequence[int] = (255, 255, 255),
    brightness: int = 4,
    speed: int = 3,
    direction: int = 0,
) -> bytes:
    """Build 33-byte (0x00 + 32B) `07 41` LED mode packet."""
    pkt = bytearray(ATK_RS6_PAYLOAD_LEN)
    pkt[0] = ATK_CMD_LED_GROUP
    pkt[1] = ATK_SUB_LED_MODE
    pkt[2] = _clamp_byte(mode)
    pkt[3] = _clamp_byte(direction)
    # Brightness 0..4 (or 0..5) -> 0..255
    b_val = int(brightness)
    pkt[4] = _clamp_byte(round((max(0, min(4, b_val)) / 4.0) * 255)) if b_val <= 5 else _clamp_byte(b_val)
    pkt[5] = _clamp_byte(color[0] if len(color) > 0 else 255)
    pkt[6] = _clamp_byte(color[1] if len(color) > 1 else 255)
    pkt[7] = _clamp_byte(color[2] if len(color) > 2 else 255)
    pkt[8] = _clamp_byte(max(0, min(5, int(speed))) * 20)
    return _wire_report(pkt)


def build_atk_rs6_commit_packet() -> bytes:
    """Build 33-byte (0x00 + 32B) `03 96 12` commit/sync packet observed after matrix bursts."""
    pkt = bytearray(ATK_RS6_PAYLOAD_LEN)
    pkt[0] = 0x03
    pkt[1] = 0x96
    pkt[2] = 0x12
    return _wire_report(pkt)


def build_atk_rs6_custom_rgb_packets(
    colors: Mapping[str | int, Sequence[int]],
    brightness: int = 4,
    switch_to_custom: bool = True,
    include_commit: bool = True,
) -> list[bytes]:
    """Build the 10-packet 5x15 per-key RGB matrix burst (+ optional mode switch & commit)."""
    grid: list[tuple[int, int, int]] = [(0, 0, 0)] * (ATK_RS6_ROWS * ATK_RS6_COLS)
    for k, rgb in colors.items():
        try:
            idx = int(k)
        except (TypeError, ValueError):
            continue
        if 0 <= idx < len(grid) and len(rgb) >= 3:
            c = (_clamp_byte(rgb[0]), _clamp_byte(rgb[1]), _clamp_byte(rgb[2]))
            grid[idx] = c
            for mirror_idx in _WIDE_KEY_MIRRORS.get(idx, ()):
                if grid[mirror_idx] == (0, 0, 0):
                    grid[mirror_idx] = c

    packets: list[bytes] = []
    if switch_to_custom:
        packets.append(build_atk_rs6_mode_packet(mode=ATK_LED_MODE_CUSTOM, brightness=brightness))

    for row in range(ATK_RS6_ROWS):
        for col_start, count in ((0, 8), (8, 7)):
            pkt = bytearray(ATK_RS6_PAYLOAD_LEN)
            pkt[0] = ATK_CMD_LED_GROUP
            pkt[1] = ATK_SUB_LED_MATRIX
            pkt[2] = row
            pkt[3] = col_start
            pkt[4] = count
            pos = 5
            for col in range(col_start, col_start + count):
                r, g, b = grid[row * ATK_RS6_COLS + col]
                pkt[pos] = r
                pkt[pos + 1] = g
                pkt[pos + 2] = b
                pos += 3
            packets.append(_wire_report(pkt))

    if include_commit:
        packets.append(build_atk_rs6_commit_packet())
    return packets
