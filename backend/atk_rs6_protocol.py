"""Hardware metadata & protocol helpers for ATK RS6 (65% Hall Effect keyboard).

Verified hardware identifiers:
  - Primary USB VID: 0x373B (Shenzhen Yizhita / ATK)
  - Secondary USB VID: 0x3554 (CompX shared platform / wireless receiver)
  - Official Web Driver: https://hub.atk.pro/

shortcut: exact ATK RS6 per-model PID and proprietary ATK HUB HID packet format are not publicly
documented; hardware detection matches VID 0x373B / 0x3554 vendor interfaces and packet writes raise
NotImplementedError until a real USB/WebHID capture from ATK HUB is added.
"""

from __future__ import annotations

ATK_VID_PRIMARY = 0x373B
ATK_VID_COMPX = 0x3554
ATK_KNOWN_VIDS = (ATK_VID_PRIMARY, ATK_VID_COMPX)

ATK_RS6_WEB_DRIVER_URL = "https://hub.atk.pro/"

ATK_RS6_DEVICE_IDS = ("atk-rs6",)

ATK_RS6_VARIANTS: dict[str, dict[str, object]] = {
    "atk-rs6": {
        "name": "ATK RS6",
        "layout": "65% (68 Keys · Hall Effect)",
        "preferredProtocol": "atk_hub_he",
        "vid": ATK_VID_PRIMARY,
        "pid": 0,  # Auto-matched by VID 0x373B / 0x3554
        "usagePage": 0xFF00,
        "minActuationMm": 0.001,
        "maxActuationMm": 3.3,
        "stepMm": 0.01,
        "pollingRateHz": 8000,
        "webDriverUrl": ATK_RS6_WEB_DRIVER_URL,
    },
}

# 68-key 65% ANSI matrix indices (matches frontend/src/data/atkRs6Layout.ts defaultSlot values)
ATK_RS6_VALID_SLOTS: tuple[int, ...] = (
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15,
    16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 31,
    32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 47,
    48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 61, 63,
    64, 65, 66, 69, 73, 74, 75, 76, 77, 79,
)

ATK_RS6_UNSUPPORTED_MSG = (
    "ATK RS6 đã được nhận diện (VID 0x373B/0x3554) nhưng giao thức ghi HID riêng của ATK HUB "
    "chưa có bản capture thực tế. Vui lòng dùng ATK HUB (https://hub.atk.pro/) để ghi trực tiếp lên phím."
)
