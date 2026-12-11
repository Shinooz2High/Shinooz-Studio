"""Native USB HID protocols for the Aula WIN 60 HE keyboard family.

Supports all four Aula WIN 60 HE variants and their underlying MCU protocols:
  - Aula WIN 60 HE (Standard) & WIN 60 HE SE:
      HED / Artery MCU (VID 0x2E3C, PID 0xC365, Usage Page 0xFF1B, Report ID 0x01, 64B Output/Input)
      Also recognises SE bootloader/HFD USB ID (VID 0x38A6, PID 0x291A).
  - Aula WIN 60 HE Pro:
      SayoDevice / WCH CH32V307 (VID 0x8089, PID 0x0009, Usage Page 0xFF12 Report ID 0x22 1024B
      or Usage Page 0xFF11 Report ID 0x21 64B). Falls back to HED if a Pro batch ships with 0x2E3C:0xC365.
  - Aula WIN 60 HE Max:
      Magnet / SparkPlay MCU (VID 0x1CA2, PID 0x1902, Usage Page 0xFFA0, Report ID 0x00, 64B Output/Input).
      Falls back to HED if a Max batch ships with 0x2E3C:0xC365.

All packet builders are pure functions returning ``bytes`` ready to write to the
HID Output report endpoint.
"""

from __future__ import annotations

import struct
from typing import Mapping, Sequence

# ---------------------------------------------------------------------------
# USB Hardware Identifiers
# ---------------------------------------------------------------------------

AULA_HED_VID = 0x2E3C
AULA_HED_PID = 0xC365
AULA_HED_USAGE_PAGE = 0xFF1B
AULA_HED_USAGE = 0x0091
AULA_HED_REPORT_ID = 0x01
AULA_HED_REPORT_LEN = 64  # 1-byte Report ID + 63-byte body

AULA_SAYO_VID = 0x8089
AULA_SAYO_PID = 0x0009
AULA_SAYO_USAGE_PAGE_HS = 0xFF12
AULA_SAYO_USAGE_PAGE_FS = 0xFF11
AULA_SAYO_REPORT_ID_HS = 0x22
AULA_SAYO_REPORT_ID_FS = 0x21
AULA_SAYO_PACKET_LEN_HS = 1024
AULA_SAYO_PACKET_LEN_FS = 64

AULA_MAGNET_VID = 0x1CA2
AULA_MAGNET_PID = 0x1902
AULA_MAGNET_ALT_PIDS = (0x1902, 0x1901)
AULA_MAGNET_USAGE_PAGE = 0xFFA0
AULA_MAGNET_REPORT_ID = 0x00
AULA_MAGNET_FRAME_LEN = 64

AULA_SE_ALT_VID = 0x38A6
AULA_SE_ALT_PID = 0x291A

AULA_WIN60_DEVICE_IDS = (
    "aula-win60-he",
    "aula-win60-he-pro",
    "aula-win60-he-max",
    "aula-win60-he-se",
)

# Device-id metadata for UI, diagnostics, and transport matching
AULA_WIN60_VARIANTS: dict[str, dict[str, object]] = {
    "aula-win60-he": {
        "name": "Aula WIN 60 HE",
        "layout": "60% (61 Keys · Hall Effect)",
        "preferredProtocol": "hed",
        "vid": AULA_HED_VID,
        "pid": AULA_HED_PID,
        "usagePage": AULA_HED_USAGE_PAGE,
        "minActuationMm": 0.08,
        "maxActuationMm": 3.4,
        "stepMm": 0.02,
    },
    "aula-win60-he-pro": {
        "name": "Aula WIN 60 HE Pro",
        "layout": "60% (61 Keys · Hall Effect)",
        "preferredProtocol": "sayo",
        "vid": AULA_SAYO_VID,
        "pid": AULA_SAYO_PID,
        "usagePage": AULA_SAYO_USAGE_PAGE_HS,
        "minActuationMm": 0.04,
        "maxActuationMm": 3.4,
        "stepMm": 0.02,
    },
    "aula-win60-he-max": {
        "name": "Aula WIN 60 HE Max",
        "layout": "60% (61 Keys · Hall Effect)",
        "preferredProtocol": "magnet",
        "vid": AULA_MAGNET_VID,
        "pid": AULA_MAGNET_PID,
        "usagePage": AULA_MAGNET_USAGE_PAGE,
        "minActuationMm": 0.01,
        "maxActuationMm": 3.4,
        "stepMm": 0.01,
    },
    "aula-win60-he-se": {
        "name": "Aula WIN 60 HE SE",
        "layout": "60% (61 Keys · Hall Effect)",
        "preferredProtocol": "hed",
        "vid": AULA_HED_VID,
        "pid": AULA_HED_PID,
        "usagePage": AULA_HED_USAGE_PAGE,
        "minActuationMm": 0.1,
        "maxActuationMm": 3.4,
        "stepMm": 0.02,
    },
}

# ---------------------------------------------------------------------------
# 61-key 60% ANSI Matrix Index <-> USB HID Usage Code mapping
# (6x22 matrix on HED: row = idx // 22, col = idx % 22)
# ---------------------------------------------------------------------------

WIN60_MATRIX_TO_HID: dict[int, int] = {
    # Row 1 (y = 0): 14 keys
    22: 0x29, 23: 0x1E, 24: 0x1F, 25: 0x20, 26: 0x21, 27: 0x22, 28: 0x23,
    29: 0x24, 30: 0x25, 31: 0x26, 32: 0x27, 33: 0x2D, 34: 0x2E, 36: 0x2A,
    # Row 2 (y = 1): 14 keys
    44: 0x2B, 45: 0x14, 46: 0x1A, 47: 0x08, 48: 0x15, 49: 0x17, 50: 0x1C,
    51: 0x18, 52: 0x0C, 53: 0x12, 54: 0x13, 55: 0x2F, 56: 0x30, 58: 0x31,
    # Row 3 (y = 2): 13 keys
    66: 0x39, 68: 0x04, 69: 0x16, 70: 0x07, 71: 0x09, 72: 0x0A, 73: 0x0B,
    74: 0x0D, 75: 0x0E, 76: 0x0F, 77: 0x33, 78: 0x34, 80: 0x28,
    # Row 4 (y = 3): 12 keys
    88: 0xE1, 90: 0x1D, 91: 0x1B, 92: 0x06, 93: 0x19, 94: 0x05, 95: 0x11,
    96: 0x10, 97: 0x36, 98: 0x37, 99: 0x38, 100: 0xE5,
    # Row 5 (y = 4): 8 keys
    110: 0xE0, 111: 0xE3, 112: 0xE2, 116: 0x2C, 119: 0xE6, 120: 0x65, 121: 0xE4, 122: 0xFA,
}

WIN60_HID_TO_MATRIX: dict[int, int] = {v: k for k, v in WIN60_MATRIX_TO_HID.items()}

# ===========================================================================
# 1. HED / Artery Protocol (0x2E3C:0xC365 — WIN 60 HE Standard & SE)
# ===========================================================================

HED_CMD_LIGHT = 7
HED_CMD_CUSTOM_LIGHT = 9
HED_CMD_DEVICE_INFO = 13
HED_CMD_SELECT_PRELUDE = 23
HED_CMD_TRIGGER = 33
HED_CMD_PRCS_SOCD = 36
HED_CMD_DEADBAND = 38

HED_LIGHT_MODE_CUSTOM = 10
HED_CUSTOM_TABLE_BYTES = 396  # 132 slots * 3 (RGB)
HED_CUSTOM_CHUNK_SIZE = 54
HED_DEADBAND_TABLE_BYTES = 264  # 132 slots * 2 (top, bottom in 0.01mm)
HED_POLL_CODES: dict[int, int] = {
    125: 1,
    250: 2,
    500: 3,
    1000: 4,
    2000: 5,
    4000: 6,
    8000: 7,
}


def _hed_packet(cmd: int) -> bytearray:
    buf = bytearray(AULA_HED_REPORT_LEN)
    buf[0] = AULA_HED_REPORT_ID
    buf[1] = cmd & 0xFF
    return buf


def _hed_keymask(indices: Sequence[int]) -> list[int]:
    """Build the 22-byte column/row bitmask for HED trigger commands."""
    mask = [0] * 22
    for raw_idx in indices:
        idx = int(raw_idx)
        if 0 <= idx < 176:
            mask[idx % 22] |= 1 << (idx // 22)
    return mask


def _hed_paged_table(cmd: int, payload: Sequence[int], sub_cmd: int = 1, chunk_size: int = 58) -> list[bytes]:
    packets: list[bytes] = []
    total = len(payload)
    for page, start in enumerate(range(0, total, chunk_size)):
        part = payload[start : start + chunk_size]
        pkt = _hed_packet(cmd)
        pkt[2] = sub_cmd & 0xFF
        pkt[3] = (page >> 8) & 0xFF
        pkt[4] = page & 0xFF
        pkt[5] = len(part) & 0xFF
        pkt[6 : 6 + len(part)] = bytes(int(b) & 0xFF for b in part)
        packets.append(bytes(pkt))
    return packets


def build_hed_device_info_packet() -> bytes:
    pkt = _hed_packet(HED_CMD_DEVICE_INFO)
    pkt[4] = 0
    return bytes(pkt)


def build_hed_light_packet(
    mode: int,
    color: tuple[int, int, int] = (0, 225, 255),
    brightness: int = 4,
    speed: int = 3,
    direction: int = 0,
    rainbow: bool = False,
    power_on: bool = True,
) -> bytes:
    """Build HED cmd-7 built-in lighting packet."""
    pkt = _hed_packet(HED_CMD_LIGHT)
    pkt[5] = 14
    pkt[6] = max(0, min(255, int(mode)))
    pkt[7] = max(0, min(4, int(brightness)))
    pkt[8] = max(0, min(4, int(speed)))
    pkt[9] = max(0, min(255, int(color[0])))
    pkt[10] = max(0, min(255, int(color[1])))
    pkt[11] = max(0, min(255, int(color[2])))
    pkt[12] = 0
    pkt[13] = 0
    pkt[14] = 0
    pkt[15] = max(0, min(3, int(direction)))
    pkt[16] = 1 if rainbow else 0
    pkt[17] = 0 if power_on else 1
    return bytes(pkt)


def build_hed_custom_rgb_packets(
    colors: Mapping[str | int, Sequence[int]],
    slot: int = 0,
    brightness: int = 4,
    switch_to_custom: bool = True,
) -> list[bytes]:
    """Build HED cmd-9 per-key RGB table packets (396 bytes across 8 chunks)."""
    table = bytearray(HED_CUSTOM_TABLE_BYTES)
    for k, rgb in colors.items():
        try:
            idx = int(k)
        except (TypeError, ValueError):
            continue
        off = idx * 3
        if 0 <= off and off + 2 < HED_CUSTOM_TABLE_BYTES and len(rgb) >= 3:
            table[off] = max(0, min(255, int(rgb[0])))
            table[off + 1] = max(0, min(255, int(rgb[1])))
            table[off + 2] = max(0, min(255, int(rgb[2])))

    packets: list[bytes] = []
    for page, start in enumerate(range(0, HED_CUSTOM_TABLE_BYTES, HED_CUSTOM_CHUNK_SIZE)):
        part = table[start : start + HED_CUSTOM_CHUNK_SIZE]
        pkt = _hed_packet(HED_CMD_CUSTOM_LIGHT)
        pkt[2] = int(slot) & 0x01
        pkt[3] = (page >> 8) & 0xFF
        pkt[4] = page & 0xFF
        pkt[5] = len(part)
        pkt[6 : 6 + len(part)] = part
        packets.append(bytes(pkt))

    if switch_to_custom:
        packets.append(
            build_hed_light_packet(
                mode=HED_LIGHT_MODE_CUSTOM,
                color=(255, 255, 255),
                brightness=brightness,
                speed=3,
                direction=0,
            )
        )
    return packets


def build_hed_read_custom_rgb_packet(slot: int = 0) -> bytes:
    pkt = _hed_packet(HED_CMD_CUSTOM_LIGHT)
    pkt[2] = 0x80 | (int(slot) & 0x01)
    return bytes(pkt)


def parse_hed_custom_rgb_chunks(chunks: Sequence[bytes], slot: int = 0) -> dict[str, list[int]]:
    """Reassemble 8 cmd-9 response reports into {matrix_index: [r, g, b]}."""
    table = bytearray(HED_CUSTOM_TABLE_BYTES)
    expected_flag = 0x80 | (int(slot) & 0x01)
    for raw in chunks:
        if not raw or len(raw) < 7:
            continue
        # Strip leading report ID if present
        body = raw[1:] if raw[0] == AULA_HED_REPORT_ID else raw
        if len(body) < 6 or body[0] != HED_CMD_CUSTOM_LIGHT or body[1] != expected_flag:
            continue
        page = (body[2] << 8) | body[3]
        length = body[4]
        start = page * HED_CUSTOM_CHUNK_SIZE
        if length == 0 or start >= HED_CUSTOM_TABLE_BYTES:
            continue
        take = min(length, HED_CUSTOM_TABLE_BYTES - start, len(body) - 5)
        table[start : start + take] = body[5 : 5 + take]

    result: dict[str, list[int]] = {}
    for idx in WIN60_MATRIX_TO_HID:
        off = idx * 3
        if off + 2 < HED_CUSTOM_TABLE_BYTES:
            result[str(idx)] = [table[off], table[off + 1], table[off + 2]]
    return result


def build_hed_trigger_packet(
    key_indices: Sequence[int],
    actuation_mm: float = 1.2,
    rt_enabled: bool = False,
    rt_press_mm: float = 0.2,
    rt_release_mm: float = 0.2,
) -> bytes:
    """Build HED cmd-33 actuation / Rapid Trigger packet (units of 0.01 mm)."""
    travel_raw = max(1, min(400, int(round(max(0.01, min(4.0, actuation_mm)) * 100))))
    i1_raw = max(1, min(250, int(round(max(0.01, min(2.5, rt_press_mm)) * 100))))
    i2_raw = max(1, min(250, int(round(max(0.01, min(2.5, rt_release_mm)) * 100))))
    # Trigger mode: 0 = Normal fixed actuation, 13 = Rapid Trigger continuous
    mode = 13 if rt_enabled else 0
    mask = _hed_keymask(key_indices)

    pkt = _hed_packet(HED_CMD_TRIGGER)
    pkt[5] = 24
    pkt[6] = mode & 0xFF
    pkt[7:29] = bytes(mask)
    pkt[29] = travel_raw & 0xFF
    pkt[30] = travel_raw & 0xFF
    pkt[31] = i1_raw & 0xFF
    pkt[32] = i2_raw & 0xFF
    pkt[33] = (travel_raw >> 8) & 0xFF
    pkt[34] = (travel_raw >> 8) & 0xFF
    pkt[35] = (i1_raw >> 8) & 0xFF
    pkt[36] = (i2_raw >> 8) & 0xFF
    return bytes(pkt)


def build_hed_deadband_packets(
    deadband_by_index: Mapping[int, tuple[float, float]],
    default_top_mm: float = 0.02,
    default_bottom_mm: float = 0.02,
) -> list[bytes]:
    """Build HED cmd-38 per-key top/bottom deadzone table (264 bytes, 0.01 mm units)."""
    def _to_byte(mm: float) -> int:
        return max(0, min(255, int(round(max(0.0, min(2.55, mm)) * 100))))

    values = [0] * HED_DEADBAND_TABLE_BYTES
    def_top = _to_byte(default_top_mm)
    def_bot = _to_byte(default_bottom_mm)
    for idx in WIN60_MATRIX_TO_HID:
        values[idx * 2] = def_top
        values[idx * 2 + 1] = def_bot

    for idx, (top_mm, bot_mm) in deadband_by_index.items():
        if 0 <= idx < 132:
            values[idx * 2] = _to_byte(top_mm)
            values[idx * 2 + 1] = _to_byte(bot_mm)

    return _hed_paged_table(HED_CMD_DEADBAND, values, sub_cmd=1, chunk_size=58)


def build_hed_socd_packets(
    pairs: Sequence[tuple[int, int]],
    enable: bool = True,
    model: int = 0,
) -> list[bytes]:
    """Build HED cmd-36 PRCS / SOCD packets.

    ``pairs`` contains ``(matrix_idx_a, matrix_idx_b)`` pairs which are mapped
    to USB HID usage codes. ``model`` is 0-based (0 = Last Input Priority).
    """
    wire_model = max(0, min(3, int(model)))
    packets: list[bytes] = []

    # Power toggle frame: [36, 3, 0, 0, 1, on/off]
    pwr = _hed_packet(HED_CMD_PRCS_SOCD)
    pwr[2] = 3
    pwr[5] = 1
    pwr[6] = 1 if (enable and pairs) else 0
    packets.append(bytes(pwr))

    if not enable or not pairs:
        return packets

    # Up to 20 pairs packed into 2 frames of 10 pairs (4 bytes each: [enabled, model, hid1, hid2])
    entries: list[tuple[int, int, int, int]] = []
    for idx_a, idx_b in list(pairs)[:20]:
        hid_a = WIN60_MATRIX_TO_HID.get(int(idx_a), int(idx_a) & 0xFF)
        hid_b = WIN60_MATRIX_TO_HID.get(int(idx_b), int(idx_b) & 0xFF)
        entries.append((1, wire_model, hid_a & 0xFF, hid_b & 0xFF))

    for page in range(2):
        chunk = entries[page * 10 : (page + 1) * 10]
        if page > 0 and not chunk:
            break
        pkt = _hed_packet(HED_CMD_PRCS_SOCD)
        pkt[2] = 1
        pkt[4] = page
        pkt[5] = len(chunk) * 4
        pos = 6
        for e0, e1, e2, e3 in chunk:
            pkt[pos] = e0
            pkt[pos + 1] = e1
            pkt[pos + 2] = e2
            pkt[pos + 3] = e3
            pos += 4
        packets.append(bytes(pkt))
    return packets


def build_hed_polling_rate_packet(hz: int) -> bytes:
    """Build HED cmd-33 polling rate packet (125..8000 Hz)."""
    code = HED_POLL_CODES.get(int(hz), HED_POLL_CODES[8000])
    pkt = _hed_packet(HED_CMD_TRIGGER)
    pkt[6] = 9
    pkt[7] = 1
    pkt[8] = code & 0xFF
    return bytes(pkt)


# ===========================================================================
# 2. SayoDevice HID v2 Protocol (0x8089:0x0009 — WIN 60 HE Pro CH32V307)
# ===========================================================================

SAYO_DEFAULT_ECHO = 0x12
SAYO_CMD_CONFIG = 0x03
SAYO_CMD_SAVE = 0x0D
SAYO_CMD_KEY_ANALOG = 0x1C
SAYO_CMD_LIGHTING = 0x26
SAYO_SAVE_MAGIC = 0x7296


def sayo_checksum(packet: bytes | bytearray) -> int:
    """Compute 16-bit LE word sum over the packet with checksum bytes [2..3] zeroed."""
    buf = bytearray(packet)
    if len(buf) >= 4:
        buf[2] = 0
        buf[3] = 0
    if len(buf) % 2:
        buf.append(0)
    total = 0
    for i in range(0, len(buf), 2):
        total += buf[i] | (buf[i + 1] << 8)
    return total & 0xFFFF


def build_sayo_packet(
    cmds: Sequence[tuple[int, int, bytes]],
    echo: int = SAYO_DEFAULT_ECHO,
    report_id: int = AULA_SAYO_REPORT_ID_HS,
    packet_size: int = AULA_SAYO_PACKET_LEN_HS,
) -> bytes:
    """Build a SayoDevice HID v2 TLV packet with 16-bit LE checksum."""
    pkt = bytearray(packet_size)
    pkt[0] = report_id & 0xFF
    pkt[1] = echo & 0xFF
    offset = 4
    for cmd_id, index, data in cmds:
        raw_len = 4 + len(data)
        padded_len = (raw_len + 3) & ~3
        if offset + padded_len > packet_size:
            break
        struct.pack_into("<HBB", pkt, offset, raw_len, cmd_id & 0xFF, index & 0xFF)
        pkt[offset + 4 : offset + 4 + len(data)] = data
        offset += padded_len
    chk = sayo_checksum(pkt)
    struct.pack_into("<H", pkt, 2, chk)
    return bytes(pkt)


def build_sayo_lighting_packet(
    mode: int = 1,
    color: tuple[int, int, int] = (0, 225, 255),
    brightness: int = 4,
    high_speed: bool = True,
) -> bytes:
    """Build SayoDevice cmd-0x26 lighting config packet."""
    blob = bytearray(48)
    blob[0] = 0x00
    blob[1] = 0x40
    blob[2] = 0xFF
    blob[3] = max(0, min(255, int(mode)))
    blob[6] = 0x27
    blob[7] = max(0, min(100, int(round((max(0, min(4, brightness)) / 4.0) * 100))))
    blob[8] = max(0, min(255, int(color[0])))
    blob[9] = max(0, min(255, int(color[1])))
    blob[10] = max(0, min(255, int(color[2])))
    blob[11] = 0xFF
    rid = AULA_SAYO_REPORT_ID_HS if high_speed else AULA_SAYO_REPORT_ID_FS
    psz = AULA_SAYO_PACKET_LEN_HS if high_speed else AULA_SAYO_PACKET_LEN_FS
    return build_sayo_packet([(SAYO_CMD_LIGHTING, 0, bytes(blob))], report_id=rid, packet_size=psz)


def build_sayo_key_analog_packet(
    key_index: int,
    actuation_mm: float = 1.2,
    rt_enabled: bool = False,
    rt_press_mm: float = 0.2,
    rt_release_mm: float = 0.2,
    top_deadzone_mm: float = 0.1,
    bottom_deadzone_mm: float = 0.1,
    high_speed: bool = True,
) -> bytes:
    """Build SayoDevice cmd-0x1C per-key analog actuation/RT packet."""
    act_um = max(10, min(4000, int(round(actuation_mm * 1000))))
    rt_p_um = max(10, min(2500, int(round(rt_press_mm * 1000))))
    rt_r_um = max(10, min(2500, int(round(rt_release_mm * 1000))))
    top_um = max(0, min(1000, int(round(top_deadzone_mm * 1000))))
    bot_um = max(0, min(1000, int(round(bottom_deadzone_mm * 1000))))
    flags = 0x01 if rt_enabled else 0x00
    payload = struct.pack("<BBHHHHHH8x", flags, 0, act_um, rt_p_um, rt_r_um, top_um, bot_um, 0)
    rid = AULA_SAYO_REPORT_ID_HS if high_speed else AULA_SAYO_REPORT_ID_FS
    psz = AULA_SAYO_PACKET_LEN_HS if high_speed else AULA_SAYO_PACKET_LEN_FS
    return build_sayo_packet([(SAYO_CMD_KEY_ANALOG, int(key_index) & 0xFF, payload)], report_id=rid, packet_size=psz)


def build_sayo_save_packet(high_speed: bool = True) -> bytes:
    """Build SayoDevice cmd-0x0D persist-to-flash packet."""
    rid = AULA_SAYO_REPORT_ID_HS if high_speed else AULA_SAYO_REPORT_ID_FS
    psz = AULA_SAYO_PACKET_LEN_HS if high_speed else AULA_SAYO_PACKET_LEN_FS
    return build_sayo_packet(
        [(SAYO_CMD_SAVE, 0, struct.pack("<H", SAYO_SAVE_MAGIC))],
        report_id=rid,
        packet_size=psz,
    )


# ===========================================================================
# 3. Magnet / SparkPlay Protocol (0x1CA2:0x1902 — WIN 60 HE Max)
# ===========================================================================

MAGNET_MAGIC = 0x5C
MAGNET_CHECKSUM_SEED = 53
MAGNET_OP_READ = 0x00
MAGNET_OP_WRITE = 0x01

MAGNET_CMD_HELLO = 0x01
MAGNET_CMD_LIGHTING = 0x18
MAGNET_CMD_KEY_CONFIG = 0x23
MAGNET_CMD_KEY_RGB = 0x2A
MAGNET_CMD_SOCD = 0x2C

MAGNET_LIGHT_MODE_STATIC = 0
MAGNET_LIGHT_MODE_CUSTOM = 21
MAGNET_LIGHT_FLAG_POWER = 0x01
MAGNET_LIGHT_FLAG_DIRECTION = 0x02

MAGNET_PROP_ACTUATION = 0x04
MAGNET_PROP_MODE = 0x08
MAGNET_PROP_RT_PRESS = 0x14
MAGNET_PROP_RT_RELEASE = 0x15
MAGNET_TOUCH_FIXED = 1
MAGNET_TOUCH_RAPID = 2

_MAGNET_LIGHT_PALETTE = bytes.fromhex(
    "000000000000"
    "ffff00ff00ff007f7fffff0000ff7f007fff7f7f00ff7f7f7fff0000"
    "0000"
)


def magnet_checksum(frame: Sequence[int]) -> int:
    """Compute Magnet frame checksum: (53 + magic + length + cmd + last_payload_byte) & 0xFF."""
    n = frame[1] & 0xFF
    total = MAGNET_CHECKSUM_SEED + (frame[0] & 0xFF) + n + (frame[2] & 0xFF)
    if 0 < n <= AULA_MAGNET_FRAME_LEN - 4:
        total += frame[n + 3] & 0xFF
    return total & 0xFF


def build_magnet_frame(cmd: int, payload: Sequence[int], fill: int = 0x00) -> bytes:
    """Build a 65-byte report ([0x00] + 64-byte Magnet frame) ready for HID Output."""
    if len(payload) > AULA_MAGNET_FRAME_LEN - 4:
        raise ValueError(f"Magnet payload too long: {len(payload)}")
    frame = bytearray([fill & 0xFF] * AULA_MAGNET_FRAME_LEN)
    frame[0] = MAGNET_MAGIC
    frame[1] = len(payload) & 0xFF
    frame[2] = cmd & 0xFF
    frame[4 : 4 + len(payload)] = bytes(int(b) & 0xFF for b in payload)
    frame[3] = magnet_checksum(frame)
    return bytes([AULA_MAGNET_REPORT_ID]) + bytes(frame)


def build_magnet_hello_packet() -> bytes:
    return build_magnet_frame(MAGNET_CMD_HELLO, [MAGNET_OP_READ])


def build_magnet_lighting_packet(
    mode: int = 0,
    brightness: int = 4,
    speed: int = 3,
    direction: int = 0,
    power_on: bool = True,
    sleep_minutes: int = 0,
) -> bytes:
    """Build Magnet cmd-0x18 lighting packet."""
    flags = (MAGNET_LIGHT_FLAG_POWER if power_on else 0) | (MAGNET_LIGHT_FLAG_DIRECTION if direction else 0)
    payload = bytearray(44)
    payload[0] = MAGNET_OP_WRITE
    payload[1:37] = _MAGNET_LIGHT_PALETTE
    payload[37] = flags
    payload[38] = max(0, min(4, int(brightness)))
    payload[39] = max(0, min(21, int(mode)))
    payload[40] = max(0, min(4, int(speed)))
    payload[41] = max(0, min(255, int(sleep_minutes)))
    payload[42] = 0
    payload[43] = 0
    return build_magnet_frame(MAGNET_CMD_LIGHTING, payload)


def _matrix_to_magnet_key_id(matrix_idx: int) -> int:
    hid_code = WIN60_MATRIX_TO_HID.get(int(matrix_idx), int(matrix_idx) & 0xFF)
    # Magnet uses 0x01 for Fn instead of 0xFA
    return 0x01 if hid_code == 0xFA else hid_code


def build_magnet_key_rgb_packet(matrix_idx: int, color: Sequence[int]) -> bytes:
    """Build Magnet cmd-0x2A single-key RGB write frame."""
    key_id = _matrix_to_magnet_key_id(matrix_idx)
    r = max(0, min(255, int(color[0])))
    g = max(0, min(255, int(color[1])))
    b = max(0, min(255, int(color[2])))
    return build_magnet_frame(MAGNET_CMD_KEY_RGB, [MAGNET_OP_WRITE, key_id, r, g, b], fill=0xFF)


def build_magnet_custom_rgb_packets(
    colors: Mapping[str | int, Sequence[int]],
    brightness: int = 4,
    switch_to_custom: bool = True,
) -> list[bytes]:
    """Build Magnet per-key RGB sequence (mode 21 + per-key 0x2A frames)."""
    packets: list[bytes] = []
    if switch_to_custom:
        packets.append(build_magnet_lighting_packet(mode=MAGNET_LIGHT_MODE_CUSTOM, brightness=brightness))
    for k, rgb in colors.items():
        try:
            idx = int(k)
        except (TypeError, ValueError):
            continue
        if len(rgb) >= 3:
            packets.append(build_magnet_key_rgb_packet(idx, rgb))
    return packets


def build_magnet_actuation_packets(
    key_indices: Sequence[int],
    actuation_mm: float = 1.2,
    rt_enabled: bool = False,
    rt_press_mm: float = 0.05,
    rt_release_mm: float = 0.05,
) -> list[bytes]:
    """Build Magnet cmd-0x23 per-key actuation & Rapid Trigger frames (14 records/frame)."""
    act_um = max(10, min(3400, int(round(max(0.01, min(3.4, actuation_mm)) * 1000))))
    rt_p_um = max(10, min(2500, int(round(max(0.01, min(2.5, rt_press_mm)) * 1000))))
    rt_r_um = max(10, min(2500, int(round(max(0.01, min(2.5, rt_release_mm)) * 1000))))
    touch_val = (MAGNET_TOUCH_RAPID if rt_enabled else MAGNET_TOUCH_FIXED) << 4

    records: list[bytes] = []
    for idx in key_indices:
        kid = _matrix_to_magnet_key_id(int(idx))
        records.append(struct.pack("<BBH", kid, MAGNET_PROP_MODE, touch_val))
        records.append(struct.pack("<BBH", kid, MAGNET_PROP_ACTUATION, act_um))
        if rt_enabled:
            records.append(struct.pack("<BBH", kid, MAGNET_PROP_RT_PRESS, rt_p_um))
            records.append(struct.pack("<BBH", kid, MAGNET_PROP_RT_RELEASE, rt_r_um))

    packets: list[bytes] = []
    per_frame = 14
    for i in range(0, len(records), per_frame):
        batch = records[i : i + per_frame]
        payload = bytearray([MAGNET_OP_WRITE])
        for rec in batch:
            payload.extend(rec)
        packets.append(build_magnet_frame(MAGNET_CMD_KEY_CONFIG, payload))
    return packets


def build_magnet_socd_packet(
    idx_a: int,
    idx_b: int,
    enable: bool = True,
    model: int = 1,
) -> bytes:
    """Build Magnet cmd-0x2C SOCD frame (model 1 = last input wins)."""
    kid_a = _matrix_to_magnet_key_id(idx_a)
    kid_b = _matrix_to_magnet_key_id(idx_b)
    mode_byte = max(1, min(4, int(model))) if enable else 0
    return build_magnet_frame(MAGNET_CMD_SOCD, [MAGNET_OP_WRITE, mode_byte, kid_a, kid_b])
