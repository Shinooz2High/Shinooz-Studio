"""RongYuan RY5088 USB HID protocol packet builders for Attack Shark X82 Pro HE."""

from __future__ import annotations

from typing import Any, Mapping, Sequence

RY5088_VID = 0x3151
RY5088_PIDS: tuple[int, ...] = (0x5030, 0x502F)
RY5088_USAGE_PAGE = 0xFFFF
RY5088_USAGE = 0x0002
RY5088_FEATURE_LEN = 65
RY5088_PAYLOAD_LEN = 64

# Feature report command IDs (from Attack Shark Driver v4 RY5088 class)
FEA_CMD_SET_RESET = 1
FEA_CMD_SET_REPORT = 3
FEA_CMD_SET_PROFILE = 4
FEA_CMD_SET_DEBOUNCE = 6
FEA_CMD_SET_LEDPARAM = 7
FEA_CMD_SET_SLEDPARAM = 8
FEA_CMD_SET_KBOPTION = 9
FEA_CMD_SET_KEYMATRIX = 10
FEA_CMD_SET_MACRO = 11
FEA_CMD_SET_USERPIC = 12
FEA_CMD_SET_AUDIO = 13
FEA_CMD_SET_SCREEN_COLOR = 14
FEA_CMD_SET_SLEEPTIME = 17
FEA_CMD_SET_USERGIF = 18
FEA_CMD_SET_MULTI_MAGNETISM = 101
FEA_CMD_GET_REPORT = 131
FEA_CMD_GET_PROFILE = 132
FEA_CMD_GET_LEDPARAM = 135
FEA_CMD_GET_USB_VERSION = 143
FEA_CMD_GET_MULTI_MAGNETISM = 229

RY_MAX_SPEED = 4
RY_DAZZLE = 8
RY_NORMAL = 7
RY_USER_PICTURE_MODE = 13
RY_USER_PICTURE_SLOTS = 5
RY_SCREEN_COLOR_MODE = 21
RY_USER_GIF_MODE = 25
RY_USER_GIF_MAX_FRAMES = 60
RY_MATRIX_KEYS = 126
RY_USERPIC_BYTES = RY_MATRIX_KEYS * 3  # 378 bytes

POLLING_RATE_TO_CODE: dict[int, int] = {
    8000: 0,
    4000: 1,
    2000: 2,
    1000: 3,
    500: 4,
    250: 5,
    125: 6,
}

MAGNETISM_MODE_TO_NUM: dict[str, int] = {
    "normal": 0,
    "dks": 2,
    "mt": 3,
    "tgl_hold": 4,
    "tgl_dots": 5,
    "snap": 7,
}


def _clamp_int(val: int | float, low: int, high: int) -> int:
    return max(low, min(high, int(round(val))))


def encode_ry_packet(payload: Sequence[int] | bytes | bytearray, checksum: str = "bit7") -> bytes:
    """Pad logical payload to 64 bytes, write RY5088 Bit7/Bit8 checksum, and prepend Report ID 0x00."""
    buf = bytearray(RY5088_PAYLOAD_LEN)
    raw = bytes(payload)
    n = min(len(raw), RY5088_PAYLOAD_LEN)
    buf[:n] = raw[:n]

    if checksum == "bit7":
        buf[7] = (255 - (sum(buf[:7]) & 0xFF)) & 0xFF
    elif checksum == "bit8":
        buf[8] = (255 - (sum(buf[:8]) & 0xFF)) & 0xFF

    wire = bytearray(RY5088_FEATURE_LEN)
    wire[0] = 0x00
    wire[1:] = buf
    return bytes(wire)


def travel_scale_from_version(usb_version: int | None) -> int:
    """Return RY5088 magnetic travel integer multiplier based on firmware USB version."""
    if usb_version is None:
        return 100
    if usb_version >= 1280:
        return 200
    if usb_version >= 768:
        return 100
    return 10


def build_ry_get_version_packet() -> bytes:
    """Query USB firmware version (FEA_CMD_GET_USB_VERSION = 143)."""
    return encode_ry_packet([FEA_CMD_GET_USB_VERSION], checksum="bit7")


def build_ry_led_mode_packet(
    mode: int,
    color: Sequence[int] = (0, 225, 255),
    rainbow: bool = False,
    brightness: int = 4,
    speed: int = 3,
    direction: int = 0,
) -> bytes:
    """Build RY5088 built-in LED mode packet (FEA_CMD_SET_LEDPARAM = 7, Bit8)."""
    pkt = bytearray(RY5088_PAYLOAD_LEN)
    clamped_mode = _clamp_int(mode, 0, 25)
    clamped_speed = _clamp_int(speed, 0, RY_MAX_SPEED)
    clamped_bright = _clamp_int(brightness, 0, 4)
    opt = _clamp_int(direction, 0, 15)

    r = _clamp_int(color[0], 0, 255) if len(color) > 0 else 0
    g = _clamp_int(color[1], 0, 255) if len(color) > 1 else 0
    b = _clamp_int(color[2], 0, 255) if len(color) > 2 else 0
    # Match driver quirk: pure white 0xFFFFFF mapped to 0xFAFEFA to protect LEDs
    if r == 255 and g == 255 and b == 255:
        r, g, b = 250, 254, 250

    if clamped_mode == RY_USER_PICTURE_MODE:
        mode_flags = (opt << 4) & 0xFF
        r, g, b = 0, 200, 200
    elif clamped_mode == RY_SCREEN_COLOR_MODE:
        mode_flags = 0
    else:
        mode_flags = ((opt << 4) | (RY_DAZZLE if rainbow else RY_NORMAL)) & 0xFF

    pkt[0] = FEA_CMD_SET_LEDPARAM
    pkt[1] = clamped_mode
    pkt[2] = RY_MAX_SPEED - clamped_speed
    pkt[3] = clamped_bright
    pkt[4] = mode_flags
    pkt[5] = r
    pkt[6] = g
    pkt[7] = b
    return encode_ry_packet(pkt, checksum="bit8")


def build_ry_user_pic_packets(
    colors: Mapping[Any, Sequence[int]] | None,
    layer: int = 0,
    brightness: int = 4,
    switch_to_user_pic: bool = True,
) -> list[bytes]:
    """Build 7 x 65B RY5088 per-key RGB packets (FEA_CMD_SET_USERPIC = 12, Bit7)."""
    color_map = colors or {}
    rgb_buf = bytearray(RY_USERPIC_BYTES)
    for raw_key, raw_rgb in color_map.items():
        try:
            idx = int(raw_key)
        except (TypeError, ValueError):
            continue
        if 0 <= idx < RY_MATRIX_KEYS and len(raw_rgb) >= 3:
            rgb_buf[idx * 3] = _clamp_int(raw_rgb[0], 0, 255)
            rgb_buf[idx * 3 + 1] = _clamp_int(raw_rgb[1], 0, 255)
            rgb_buf[idx * 3 + 2] = _clamp_int(raw_rgb[2], 0, 255)

    safe_layer = _clamp_int(layer, 0, RY_USER_PICTURE_SLOTS - 1)
    packets: list[bytes] = []
    for chunk_idx in range(7):
        hdr = bytearray(8)
        hdr[0] = FEA_CMD_SET_USERPIC
        hdr[1] = safe_layer & 0xFF
        hdr[2] = 0xFF
        hdr[3] = chunk_idx
        hdr[4] = (RY_USERPIC_BYTES - 56 * 6) if chunk_idx == 6 else 56
        hdr[5] = 1 if chunk_idx == 6 else 0
        chunk = rgb_buf[chunk_idx * 56 : (chunk_idx + 1) * 56]
        if len(chunk) < 56:
            chunk = chunk + bytes(56 - len(chunk))
        packets.append(encode_ry_packet(bytes(hdr) + bytes(chunk), checksum="bit7"))

    if switch_to_user_pic:
        packets.append(
            build_ry_led_mode_packet(
                mode=RY_USER_PICTURE_MODE,
                color=(0, 200, 200),
                rainbow=False,
                brightness=brightness,
                speed=3,
                direction=safe_layer,
            )
        )
    return packets


def build_ry_screen_color_packet(color: Sequence[int]) -> bytes:
    """Build RY5088 RAM-only zero-flicker Screen Color streaming packet (FEA_CMD_SET_SCREEN_COLOR = 14, Bit7)."""
    r = _clamp_int(color[0], 0, 255) if len(color) > 0 else 0
    g = _clamp_int(color[1], 0, 255) if len(color) > 1 else 0
    b = _clamp_int(color[2], 0, 255) if len(color) > 2 else 0
    return encode_ry_packet([FEA_CMD_SET_SCREEN_COLOR, r, g, b], checksum="bit7")


def build_ry_user_gif_start_packet() -> bytes:
    """Build RY5088 UserGif erase/prepare packet (FEA_CMD_SET_USERGIF = 18, hdr[3] = 0)."""
    return encode_ry_packet([FEA_CMD_SET_USERGIF, 0, 0, 0, 0, 0, 0], checksum="bit7")


def build_ry_user_gif_frame_packets(
    colors: Mapping[Any, Sequence[int]] | None,
    current_frame: int,
    total_frames: int,
    delay_ms: int = 80,
) -> list[bytes]:
    """Build 7 x 65B RY5088 hardware UserGif frame packets (FEA_CMD_SET_USERGIF = 18, Bit7)."""
    color_map = colors or {}
    rgb_buf = bytearray(RY_USERPIC_BYTES)
    for raw_key, raw_rgb in color_map.items():
        try:
            idx = int(raw_key)
        except (TypeError, ValueError):
            continue
        if 0 <= idx < RY_MATRIX_KEYS and len(raw_rgb) >= 3:
            rgb_buf[idx * 3] = _clamp_int(raw_rgb[0], 0, 255)
            rgb_buf[idx * 3 + 1] = _clamp_int(raw_rgb[1], 0, 255)
            rgb_buf[idx * 3 + 2] = _clamp_int(raw_rgb[2], 0, 255)

    clamped_delay = _clamp_int(delay_ms, 20, 5000)
    packets: list[bytes] = []
    for chunk_idx in range(7):
        hdr = bytearray(8)
        hdr[0] = FEA_CMD_SET_USERGIF
        hdr[1] = current_frame & 0xFF
        hdr[2] = chunk_idx
        hdr[3] = 1
        hdr[4] = total_frames & 0xFF
        hdr[5] = clamped_delay & 0xFF
        hdr[6] = (clamped_delay >> 8) & 0xFF
        chunk = rgb_buf[chunk_idx * 56 : (chunk_idx + 1) * 56]
        if len(chunk) < 56:
            chunk = chunk + bytes(56 - len(chunk))
        packets.append(encode_ry_packet(bytes(hdr) + bytes(chunk), checksum="bit7"))
    return packets


def _build_mag_cmd(sub_cmd: int, matrix_idx: int, commit: bool, data: Sequence[int]) -> bytes:
    pkt = bytearray(RY5088_PAYLOAD_LEN)
    pkt[0] = FEA_CMD_SET_MULTI_MAGNETISM
    pkt[1] = sub_cmd & 0xFF
    pkt[2] = 0
    pkt[3] = matrix_idx & 0xFF
    pkt[4] = 1 if commit else 0
    for i, b in enumerate(data[:56]):
        pkt[8 + i] = b & 0xFF
    return encode_ry_packet(pkt, checksum="bit7")


def build_ry_magnetism_packets(
    matrix_idx: int,
    actuation_mm: float = 1.2,
    rt_enabled: bool = False,
    rt_press_mm: float = 0.2,
    rt_release_mm: float = 0.2,
    top_deadzone_mm: float = 0.1,
    bottom_deadzone_mm: float = 0.1,
    mode: str = "normal",
    scale: int = 200,
) -> list[bytes]:
    """Build RY5088 Hall Effect per-key actuation, Rapid Trigger & deadzone packets."""
    if not 0 <= matrix_idx <= 127:
        raise ValueError(f"matrix_idx must be 0..127, got {matrix_idx}")

    mode_num = MAGNETISM_MODE_TO_NUM.get(mode, 0)
    if rt_enabled:
        mode_num |= 0x80

    def _u16_le(mm: float) -> list[int]:
        val = _clamp_int(max(0.0, mm) * scale, 0, 65535)
        return [val & 0xFF, (val >> 8) & 0xFF]

    sub_cmds: list[tuple[int, list[int]]] = [
        (7, [mode_num]),
        (0, _u16_le(max(0.1, min(3.3, actuation_mm)))),
        (6, _u16_le(max(0.0, min(1.0, bottom_deadzone_mm)))),
        (251, [_clamp_int(max(0.0, min(1.0, top_deadzone_mm)) * scale, 0, 255)]),
    ]
    if rt_enabled:
        sub_cmds.append((2, _u16_le(max(0.02, min(2.5, rt_press_mm)))))
        sub_cmds.append((3, _u16_le(max(0.02, min(2.5, rt_release_mm)))))

    packets: list[bytes] = []
    for i, (sc, payload) in enumerate(sub_cmds):
        packets.append(_build_mag_cmd(sc, matrix_idx, commit=(i == len(sub_cmds) - 1), data=payload))
    return packets


def build_ry_socd_packets(
    matrix_idx_a: int,
    matrix_idx_b: int,
    rt_a: bool = False,
    rt_b: bool = False,
    enable: bool = True,
) -> list[bytes]:
    """Build RY5088 Snap Key (SOCD) packets for a key pair (e.g. A <-> D)."""
    if not (0 <= matrix_idx_a <= 127 and 0 <= matrix_idx_b <= 127):
        raise ValueError("matrix indices must be 0..127")
    if enable:
        mode_a = MAGNETISM_MODE_TO_NUM["snap"] | (0x80 if rt_a else 0)
        mode_b = MAGNETISM_MODE_TO_NUM["snap"] | (0x80 if rt_b else 0)
        return [
            _build_mag_cmd(7, matrix_idx_a, False, [mode_a]),
            _build_mag_cmd(7, matrix_idx_b, False, [mode_b]),
            _build_mag_cmd(9, matrix_idx_a, False, [matrix_idx_b]),
            _build_mag_cmd(9, matrix_idx_b, True, [matrix_idx_a]),
        ]
    mode_a = MAGNETISM_MODE_TO_NUM["normal"] | (0x80 if rt_a else 0)
    mode_b = MAGNETISM_MODE_TO_NUM["normal"] | (0x80 if rt_b else 0)
    return [
        _build_mag_cmd(7, matrix_idx_a, False, [mode_a]),
        _build_mag_cmd(7, matrix_idx_b, True, [mode_b]),
    ]


def build_ry_polling_rate_packet(hz: int) -> bytes:
    """Build RY5088 USB polling rate packet (FEA_CMD_SET_REPORT = 3, Bit7)."""
    code = POLLING_RATE_TO_CODE.get(int(hz), 3)  # default 1000Hz
    return encode_ry_packet([FEA_CMD_SET_REPORT, 0, code], checksum="bit7")


def build_ry_profile_packet(profile_idx: int) -> bytes:
    """Build RY5088 active profile switch packet (FEA_CMD_SET_PROFILE = 4, Bit7)."""
    return encode_ry_packet([FEA_CMD_SET_PROFILE, _clamp_int(profile_idx, 0, 3)], checksum="bit7")
