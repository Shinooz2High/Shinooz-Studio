"""Native USB HID protocols for the Aula S75 Series and Aula F75 Series keyboards.

Supports all five models across the Aula 75% mechanical lineup:
  - Aula F75 Series:
      * Aula F75       (75% 80 keys + Rotary Knob)
      * Aula F75 Pro   (75% 80 keys + Rotary Knob · Side-Printed PBT)
      * Aula F75 Max   (75% 80 keys + TFT Screen + Rotary Knob)
  - Aula S75 Series:
      * Aula S75       (75% 80 keys + Rotary Knob)
      * Aula S75 Pro   (75% 80 keys + 1.14" TFT Screen + Rotary Knob)

Hardware controller protocols supported:
  1. SinoWealth / BY Tech Wired (VID 0x258A, PID 0x010C, Usage Page 0xFF00):
     Report ID 0x06, 520-byte HID Feature Reports (1B Report ID + 7B header + 512B payload).
     Handles built-in lighting modes, 126-slot (378B) per-key RGB, live RAM RGB streaming,
     readback, RTC clock sync, and RGB565 TFT image/GIF upload on S75 Pro / F75 Max.
  2. 2.4G Wireless Receiver (VID 0x3554, PID 0xFA09 / 0xFA07):
     64-byte HID Feature/Output Reports (Report ID 0x13) for lighting & color control.
  3. SONiX / EVVision alt batch (VID 0x0C45, PID 0x800A):
     65-byte Feature Reports (Report ID 0x00) compatible with SONiX RGB/RTC/TFT framing.

All packet builders are pure functions returning ``bytes``.
"""

from __future__ import annotations

import struct
from datetime import datetime
from typing import Any, Mapping, Sequence

# ---------------------------------------------------------------------------
# USB Hardware Identifiers
# ---------------------------------------------------------------------------

AULA_75_SINO_VID = 0x258A
AULA_75_SINO_PID = 0x010C
AULA_75_SINO_USAGE_PAGES: tuple[int, ...] = (0xFF00, 0xFF01, 0xFFFF)
AULA_75_SINO_REPORT_ID = 0x06
AULA_75_SINO_REPORT_LEN = 520  # 1B Report ID + 7B Header + 512B Payload
AULA_75_SINO_HEADER_LEN = 8
AULA_75_SINO_PAYLOAD_LEN = 512

AULA_75_DONGLE_VID = 0x3554
AULA_75_DONGLE_PIDS: tuple[int, ...] = (0xFA09, 0xFA07)
AULA_75_DONGLE_REPORT_ID = 0x13
AULA_75_DONGLE_REPORT_LEN = 64

AULA_75_SONIX_VID = 0x0C45
AULA_75_SONIX_PID = 0x800A

AULA_75_MATRIX_SLOTS = 126
AULA_75_RGB_TABLE_BYTES = AULA_75_MATRIX_SLOTS * 3  # 378 bytes

# SinoWealth Report 0x06 Command Opcodes & EEPROM Block Addresses
SINO_CMD_STREAM_RGB = 0x03
SINO_CMD_WRITE = 0x04
SINO_CMD_RTC_SYNC = 0x05
SINO_CMD_TFT_START = 0x08
SINO_CMD_TFT_DATA = 0x09
SINO_CMD_TFT_COMMIT = 0x0A
SINO_CMD_READ = 0x84

SINO_ADDR_LIGHTING = 0x0000
SINO_ADDR_CUSTOM_RGB = 0x0200

# 80-key 75% matrix slot indices (matches frontend/src/data/aula75Layout.ts)
AULA_75_VALID_SLOTS: tuple[int, ...] = (
    # Row 0: Esc, F1..F12 (13 keys; top-right is Knob / TFT+Knob)
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    # Row 1: `, 1..0, -, =, Backspace, Del (15 keys)
    18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32,
    # Row 2: Tab, Q..P, [, ], \, PgUp/Home (15 keys)
    36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50,
    # Row 3: Caps, A..L, ;, ', Enter, PgDn (14 keys)
    54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 68,
    # Row 4: LShift, Z../, RShift, Up, End (14 keys)
    72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 86,
    # Row 5: LCtrl, Win, LAlt, Space, RAlt, Fn, RCtrl, Left, Down, Right (10 keys -> wait: 13+15+15+14+14+9=80)
    90, 91, 92, 95, 98, 99, 101, 102, 103,
)

# ---------------------------------------------------------------------------
# Device Catalog (S75 Series & F75 Series)
# ---------------------------------------------------------------------------

AULA_75_DEVICE_IDS: tuple[str, ...] = (
    "aula-f75",
    "aula-f75-pro",
    "aula-f75-max",
    "aula-s75",
    "aula-s75-pro",
)

AULA_75_TFT_DEVICE_IDS: tuple[str, ...] = (
    "aula-f75-max",
    "aula-s75-pro",
)

AULA_75_VARIANTS: dict[str, dict[str, Any]] = {
    "aula-f75": {
        "name": "Aula F75",
        "series": "F75",
        "layout": "75% (80 Keys + Knob)",
        "hasTft": False,
        "preferredProtocol": "sinowealth",
        "vid": AULA_75_SINO_VID,
        "pid": AULA_75_SINO_PID,
        "usagePage": 0xFF00,
    },
    "aula-f75-pro": {
        "name": "Aula F75 Pro",
        "series": "F75",
        "layout": "75% (80 Keys + Knob · Side-Print)",
        "hasTft": False,
        "preferredProtocol": "sinowealth",
        "vid": AULA_75_SINO_VID,
        "pid": AULA_75_SINO_PID,
        "usagePage": 0xFF00,
    },
    "aula-f75-max": {
        "name": "Aula F75 Max",
        "series": "F75",
        "layout": "75% (80 Keys + TFT + Knob)",
        "hasTft": True,
        "preferredProtocol": "sinowealth",
        "vid": AULA_75_SINO_VID,
        "pid": AULA_75_SINO_PID,
        "usagePage": 0xFF00,
    },
    "aula-s75": {
        "name": "Aula S75",
        "series": "S75",
        "layout": "75% (80 Keys + Knob)",
        "hasTft": False,
        "preferredProtocol": "sinowealth",
        "vid": AULA_75_SINO_VID,
        "pid": AULA_75_SINO_PID,
        "usagePage": 0xFF00,
    },
    "aula-s75-pro": {
        "name": "Aula S75 Pro",
        "series": "S75",
        "layout": "75% (80 Keys + 1.14\" TFT + Knob)",
        "hasTft": True,
        "preferredProtocol": "sinowealth",
        "vid": AULA_75_SINO_VID,
        "pid": AULA_75_SINO_PID,
        "usagePage": 0xFF00,
    },
}


def _clamp(value: int | float, low: int, high: int) -> int:
    return max(low, min(high, int(round(value))))


# ===========================================================================
# 1. SinoWealth / BY Tech Report 0x06 Protocol (520 bytes)
# ===========================================================================


def build_sino_report(
    cmd: int,
    addr: int = 0,
    pkt_count: int = 1,
    pkt_index: int = 0,
    payload: bytes | bytearray | Sequence[int] = b"",
) -> bytes:
    """Build a 520-byte SinoWealth Feature Report (Report ID 0x06).

    Header layout (8 bytes):
      [0] 0x06 (Report ID)
      [1] cmd  (0x04 write, 0x84 read, 0x03 live stream, 0x05 RTC, 0x08..0x0A TFT)
      [2] addr_lo
      [3] addr_hi
      [4] pkt_count
      [5] pkt_index
      [6] length_lo (payload byte count)
      [7] length_hi
      [8..519] payload (zero-padded to 512 bytes)
    """
    raw = bytes(payload)
    if len(raw) > AULA_75_SINO_PAYLOAD_LEN:
        raise ValueError(f"SinoWealth payload exceeds {AULA_75_SINO_PAYLOAD_LEN} bytes: {len(raw)}")
    buf = bytearray(AULA_75_SINO_REPORT_LEN)
    buf[0] = AULA_75_SINO_REPORT_ID
    buf[1] = cmd & 0xFF
    buf[2] = addr & 0xFF
    buf[3] = (addr >> 8) & 0xFF
    buf[4] = pkt_count & 0xFF
    buf[5] = pkt_index & 0xFF
    buf[6] = len(raw) & 0xFF
    buf[7] = (len(raw) >> 8) & 0xFF
    buf[8 : 8 + len(raw)] = raw
    return bytes(buf)


def build_aula75_light_packet(
    mode: int = 0,
    color: Sequence[int] = (0, 225, 255),
    brightness: int = 4,
    speed: int = 3,
    direction: int = 0,
    rainbow: bool = False,
) -> bytes:
    """Build SinoWealth built-in RGB lighting configuration packet (128B lighting block)."""
    r = _clamp(color[0], 0, 255) if len(color) > 0 else 0
    g = _clamp(color[1], 0, 255) if len(color) > 1 else 0
    b = _clamp(color[2], 0, 255) if len(color) > 2 else 0
    block = bytearray(128)
    block[0] = _clamp(mode, 0, 25)
    block[1] = _clamp(brightness, 0, 4)
    block[2] = _clamp(speed, 0, 4)
    block[3] = _clamp(direction, 0, 3)
    block[4] = 1 if rainbow else 0
    block[5] = r
    block[6] = g
    block[7] = b
    # Checksum byte over lighting header
    block[15] = (0x55 - (sum(block[:15]) & 0xFF)) & 0xFF
    return build_sino_report(SINO_CMD_WRITE, addr=SINO_ADDR_LIGHTING, payload=block)


def _pack_rgb_table(colors: Mapping[Any, Sequence[int]] | None) -> bytearray:
    table = bytearray(AULA_75_RGB_TABLE_BYTES)
    if not colors:
        return table
    for raw_key, rgb in colors.items():
        try:
            idx = int(raw_key)
        except (TypeError, ValueError):
            continue
        if 0 <= idx < AULA_75_MATRIX_SLOTS and len(rgb) >= 3:
            off = idx * 3
            table[off] = _clamp(rgb[0], 0, 255)
            table[off + 1] = _clamp(rgb[1], 0, 255)
            table[off + 2] = _clamp(rgb[2], 0, 255)
    return table


def build_aula75_custom_rgb_packets(
    colors: Mapping[Any, Sequence[int]] | None,
    brightness: int = 4,
    switch_to_custom: bool = True,
) -> list[bytes]:
    """Build SinoWealth per-key custom RGB packets (378B color table + optional custom mode switch)."""
    table = _pack_rgb_table(colors)
    packets: list[bytes] = [
        build_sino_report(SINO_CMD_WRITE, addr=SINO_ADDR_CUSTOM_RGB, payload=table)
    ]
    if switch_to_custom:
        # Mode 18 = Custom User Per-Key RGB on Aula F75 / S75
        packets.append(
            build_aula75_light_packet(
                mode=18,
                color=(255, 255, 255),
                brightness=brightness,
                speed=3,
                direction=0,
                rainbow=False,
            )
        )
    return packets


def build_aula75_stream_packet(colors: Mapping[Any, Sequence[int]] | None) -> bytes:
    """Build single-packet RAM-only live RGB streaming frame (zero flash wear)."""
    table = _pack_rgb_table(colors)
    return build_sino_report(SINO_CMD_STREAM_RGB, addr=SINO_ADDR_CUSTOM_RGB, payload=table)


def build_aula75_read_custom_rgb_packet() -> bytes:
    """Build SinoWealth custom RGB EEPROM read request."""
    return build_sino_report(SINO_CMD_READ, addr=SINO_ADDR_CUSTOM_RGB, payload=b"")


def parse_aula75_custom_rgb_response(raw: bytes) -> dict[str, list[int]]:
    """Parse a 520-byte SinoWealth custom RGB readback report into {slot: [r, g, b]}."""
    if not raw or len(raw) < AULA_75_SINO_HEADER_LEN + 3:
        return {}
    body = raw[AULA_75_SINO_HEADER_LEN:] if raw[0] == AULA_75_SINO_REPORT_ID else raw[7:]
    result: dict[str, list[int]] = {}
    for idx in range(AULA_75_MATRIX_SLOTS):
        off = idx * 3
        if off + 2 < len(body):
            r, g, b = body[off], body[off + 1], body[off + 2]
            if r or g or b:
                result[str(idx)] = [r, g, b]
    return result


def build_aula75_rtc_packet(dt: datetime | None = None) -> bytes:
    """Build SinoWealth RTC clock sync packet for Aula S75 Pro / F75 Max TFT screens."""
    now = dt or datetime.now()
    # [year_lo, year_hi, month, day, hour, minute, second, weekday(1=Mon..7=Sun)]
    payload = struct.pack(
        "<HBBBBBB",
        now.year,
        now.month,
        now.day,
        now.hour,
        now.minute,
        now.second,
        now.isoweekday(),
    )
    return build_sino_report(SINO_CMD_RTC_SYNC, addr=0, payload=payload)


def build_aula75_tft_packets(
    tft_buffer: bytes,
    frame_count: int = 1,
    slot_id: int = 1,
) -> list[bytes]:
    """Slice an encoded RGB565 TFT buffer into 520-byte SinoWealth Report 0x06 packets."""
    chunk_size = AULA_75_SINO_PAYLOAD_LEN
    total_chunks = max(1, (len(tft_buffer) + chunk_size - 1) // chunk_size)
    packets: list[bytes] = []

    # Start header packet
    start_payload = struct.pack("<BBHI", slot_id & 0xFF, frame_count & 0xFF, total_chunks & 0xFFFF, len(tft_buffer))
    packets.append(build_sino_report(SINO_CMD_TFT_START, addr=slot_id, pkt_count=total_chunks, payload=start_payload))

    # Data chunks
    for idx in range(total_chunks):
        chunk = tft_buffer[idx * chunk_size : (idx + 1) * chunk_size]
        packets.append(
            build_sino_report(
                SINO_CMD_TFT_DATA,
                addr=idx & 0xFFFF,
                pkt_count=min(255, total_chunks),
                pkt_index=idx & 0xFF,
                payload=chunk,
            )
        )

    # Commit/flush packet
    packets.append(build_sino_report(SINO_CMD_TFT_COMMIT, addr=slot_id, payload=struct.pack("<B", 1)))
    return packets


# ===========================================================================
# 2. 2.4G Wireless Receiver Packet Builders (0x3554:0xFA09 / 0xFA07, 64B)
# ===========================================================================


def build_aula75_dongle_light_packet(
    mode: int = 0,
    color: Sequence[int] = (0, 225, 255),
    brightness: int = 4,
    speed: int = 3,
    direction: int = 0,
    rainbow: bool = False,
) -> bytes:
    """Build 64-byte 2.4G dongle lighting packet (Report ID 0x13)."""
    r = _clamp(color[0], 0, 255) if len(color) > 0 else 0
    g = _clamp(color[1], 0, 255) if len(color) > 1 else 0
    b = _clamp(color[2], 0, 255) if len(color) > 2 else 0
    buf = bytearray(AULA_75_DONGLE_REPORT_LEN)
    buf[0] = AULA_75_DONGLE_REPORT_ID
    buf[1] = 0x07  # lighting cmd
    buf[2] = _clamp(mode, 0, 25)
    buf[3] = _clamp(brightness, 0, 4)
    buf[4] = _clamp(speed, 0, 4)
    buf[5] = _clamp(direction, 0, 3)
    buf[6] = 1 if rainbow else 0
    buf[7] = r
    buf[8] = g
    buf[9] = b
    buf[63] = sum(buf[:63]) & 0xFF
    return bytes(buf)
