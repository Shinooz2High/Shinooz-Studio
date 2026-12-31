"""Cross-platform HID enumeration for ATK RS6 (VID 0x373B / 0x3554).

Detection works on Windows (SetupAPI/hid.dll) and macOS/Linux (hidapi).
shortcut: raw write commands are intentionally disabled until a verified ATK HUB HID capture exists.
"""

from __future__ import annotations

import ctypes
import sys
from typing import Any, Callable

from backend.atk_rs6_protocol import (
    ATK_KNOWN_VIDS,
    ATK_RS6_UNSUPPORTED_MSG,
    ATK_VID_PRIMARY,
)
from backend.hid_transport import (
    DIGCF_DEVICEINTERFACE,
    DIGCF_PRESENT,
    FILE_SHARE_READ,
    FILE_SHARE_WRITE,
    GUID,
    HIDD_ATTRIBUTES,
    HIDP_CAPS,
    INVALID_HANDLE_VALUE,
    OPEN_EXISTING,
    SP_DEVICE_INTERFACE_DATA,
    HidError,
    _Win32Api,
    _decode_hidapi_path,
    _import_hidapi,
)


def _is_atk_rs6_interface(vid: int, usage_page: int, product: str) -> bool:
    if vid not in ATK_KNOWN_VIDS:
        return False
    prod_l = product.lower()
    if "mouse" in prod_l:
        return False
    # CompX (0x3554) is shared across brands (e.g. Aula dongles), so require RS6/ATK hint for it.
    if vid != ATK_VID_PRIMARY and "rs6" not in prod_l and "atk" not in prod_l:
        return False
    return usage_page >= 0xFF00 or usage_page == 0


def _enumerate_atk_rs6_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    found: list[dict[str, Any]] = []
    for vid in ATK_KNOWN_VIDS:
        for item in hid.enumerate(vid, 0):
            up = int(item.get("usage_page", 0))
            product = str(item.get("product_string") or "")
            if not _is_atk_rs6_interface(vid, up, product):
                continue
            found.append(
                {
                    "vid": f"0x{vid:04X}",
                    "pid": f"0x{int(item.get('product_id', 0)):04X}",
                    "version": f"0x{int(item.get('release_number', 0)):04X}",
                    "usagePage": f"0x{up:04X}",
                    "usage": f"0x{int(item.get('usage', 0)):04X}",
                    "product": product,
                    "manufacturer": str(item.get("manufacturer_string") or "ATK"),
                    "protocol": "atk_hub_he",
                    "path": _decode_hidapi_path(item.get("path", b"")),
                }
            )
    return found


def enumerate_atk_rs6_devices() -> list[dict[str, Any]]:
    """Enumerate connected ATK RS6 vendor HID interfaces."""
    if sys.platform != "win32":
        return _enumerate_atk_rs6_hidapi()

    api = _Win32Api()
    api.ensure_loaded()
    hid_guid = GUID()
    api.hid.HidD_GetHidGuid(ctypes.byref(hid_guid))
    dev_info = api.setupapi.SetupDiGetClassDevsW(
        ctypes.byref(hid_guid), None, None, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE
    )
    if dev_info == INVALID_HANDLE_VALUE:
        return []

    found: list[dict[str, Any]] = []
    idx = 0
    iface_data = SP_DEVICE_INTERFACE_DATA()
    iface_data.cbSize = ctypes.sizeof(SP_DEVICE_INTERFACE_DATA)
    vid_tokens = tuple(f"vid_{v:04x}" for v in ATK_KNOWN_VIDS)
    try:
        while api.setupapi.SetupDiEnumDeviceInterfaces(
            dev_info, None, ctypes.byref(hid_guid), idx, ctypes.byref(iface_data)
        ):
            idx += 1
            req = ctypes.c_uint32(0)
            api.setupapi.SetupDiGetDeviceInterfaceDetailW(
                dev_info, ctypes.byref(iface_data), None, 0, ctypes.byref(req), None
            )
            if req.value <= 4:
                continue
            buf = ctypes.create_string_buffer(req.value)
            ctypes.cast(buf, ctypes.POINTER(ctypes.c_uint32))[0] = (
                8 if ctypes.sizeof(ctypes.c_void_p) == 8 else 6
            )
            if not api.setupapi.SetupDiGetDeviceInterfaceDetailW(
                dev_info, ctypes.byref(iface_data), buf, req.value, None, None
            ):
                continue
            path = ctypes.wstring_at(ctypes.addressof(buf) + 4)
            if not any(tok in path.lower() for tok in vid_tokens):
                continue

            h = api.kernel32.CreateFileW(
                path, 0, FILE_SHARE_READ | FILE_SHARE_WRITE, None, OPEN_EXISTING, 0, None
            )
            if h == INVALID_HANDLE_VALUE:
                continue
            try:
                attrs = HIDD_ATTRIBUTES()
                attrs.Size = ctypes.sizeof(HIDD_ATTRIBUTES)
                if not api.hid.HidD_GetAttributes(h, ctypes.byref(attrs)):
                    continue
                pp = ctypes.c_void_p()
                caps = HIDP_CAPS()
                if api.hid.HidD_GetPreparsedData(h, ctypes.byref(pp)):
                    api.hid.HidP_GetCaps(pp, ctypes.byref(caps))
                    api.hid.HidD_FreePreparsedData(pp)
                vid = int(attrs.VendorID)
                up = int(caps.UsagePage)
                product = ""
                str_buf = ctypes.create_unicode_buffer(128)
                if api.hid.HidD_GetProductString(h, str_buf, ctypes.sizeof(str_buf)):
                    product = str_buf.value
                if not _is_atk_rs6_interface(vid, up, product):
                    continue
                found.append(
                    {
                        "vid": f"0x{vid:04X}",
                        "pid": f"0x{int(attrs.ProductID):04X}",
                        "version": f"0x{int(attrs.VersionNumber):04X}",
                        "usagePage": f"0x{up:04X}",
                        "usage": f"0x{int(caps.Usage):04X}",
                        "product": product,
                        "manufacturer": "ATK",
                        "protocol": "atk_hub_he",
                        "path": path,
                    }
                )
            finally:
                api.kernel32.CloseHandle(h)
    finally:
        api.setupapi.SetupDiDestroyDeviceInfoList(dev_info)
    return found


class AtkRs6HidTransport:
    """Stub transport that surfaces ATK RS6 detection without sending unverified HID writes."""

    def __init__(self, enumerator: Callable[[], list[dict[str, Any]]] | None = None) -> None:
        self._enumerator = enumerator or enumerate_atk_rs6_devices
        self.connected = False
        self.device_info: dict[str, Any] | None = None

    def connect(self, variant_id: str | None = None) -> dict[str, Any]:
        del variant_id
        devices = self._enumerator()
        if not devices:
            raise HidError("Không tìm thấy bàn phím ATK RS6 (VID 0x373B / 0x3554). Hãy cắm cáp USB hoặc mở ATK HUB.")
        self.device_info = devices[0]
        self.connected = True
        return dict(self.device_info)

    def disconnect(self) -> None:
        self.connected = False
        self.device_info = None

    def require_protocol_capture(self) -> None:
        raise HidError(ATK_RS6_UNSUPPORTED_MSG)
