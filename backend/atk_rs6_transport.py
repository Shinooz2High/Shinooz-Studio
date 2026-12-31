"""Cross-platform HID transport for ATK RS6 / RS6 Air (VID 0x373B, PID 0x11D0, Usage Page 0xFF60).

Sends verified 33-byte HID Output Reports (Report ID 0x00 + 32-byte payload)
captured from ATK HUB on real RS6 AIR hardware.
"""

from __future__ import annotations

import ctypes
import sys
import threading
import time
from typing import Any, Callable, Sequence

from backend.atk_rs6_protocol import (
    ATK_KNOWN_VIDS,
    ATK_RS6_PID_AIR,
    ATK_RS6_UNSUPPORTED_MSG,
    ATK_RS6_USAGE_PAGE,
    ATK_VID_PRIMARY,
)
from backend.hid_transport import (
    DIGCF_DEVICEINTERFACE,
    DIGCF_PRESENT,
    ERROR_ACCESS_DENIED,
    FILE_SHARE_READ,
    FILE_SHARE_WRITE,
    GENERIC_READ,
    GENERIC_WRITE,
    GUID,
    HIDD_ATTRIBUTES,
    HIDP_CAPS,
    INVALID_HANDLE_VALUE,
    OPEN_EXISTING,
    SP_DEVICE_INTERFACE_DATA,
    HidAccessDeniedError,
    HidError,
    _Win32Api,
    _decode_hidapi_path,
    _encode_hidapi_path,
    _import_hidapi,
)


def _is_atk_rs6_interface(vid: int, usage_page: int, product: str, pid: int = 0) -> bool:
    if vid not in ATK_KNOWN_VIDS:
        return False
    prod_l = product.lower()
    if "mouse" in prod_l:
        return False
    if vid == ATK_VID_PRIMARY and pid == ATK_RS6_PID_AIR:
        return usage_page == ATK_RS6_USAGE_PAGE or usage_page >= 0xFF00
    # CompX (0x3554) is shared across brands (e.g. Aula dongles), so require RS6/ATK hint for it.
    if vid != ATK_VID_PRIMARY and "rs6" not in prod_l and "atk" not in prod_l:
        return False
    return usage_page == ATK_RS6_USAGE_PAGE or usage_page >= 0xFF00 or usage_page == 0


def _enumerate_atk_rs6_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    found: list[dict[str, Any]] = []
    for vid in ATK_KNOWN_VIDS:
        for item in hid.enumerate(vid, 0):
            pid = int(item.get("product_id", 0))
            up = int(item.get("usage_page", 0))
            product = str(item.get("product_string") or "")
            if not _is_atk_rs6_interface(vid, up, product, pid=pid):
                continue
            found.append(
                {
                    "vid": f"0x{vid:04X}",
                    "pid": f"0x{pid:04X}",
                    "version": f"0x{int(item.get('release_number', 0)):04X}",
                    "usagePage": f"0x{up:04X}",
                    "usage": f"0x{int(item.get('usage', 0)):04X}",
                    "product": product,
                    "manufacturer": str(item.get("manufacturer_string") or "ATK"),
                    "protocol": "atk_hub_he",
                    "path": _decode_hidapi_path(item.get("path", b"")),
                }
            )
    found.sort(key=lambda d: (d["usagePage"] != f"0x{ATK_RS6_USAGE_PAGE:04X}", d["pid"] != f"0x{ATK_RS6_PID_AIR:04X}"))
    return found


def enumerate_atk_rs6_devices() -> list[dict[str, Any]]:
    """Enumerate connected ATK RS6 / RS6 Air vendor HID interfaces."""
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
                pid = int(attrs.ProductID)
                up = int(caps.UsagePage)
                product = ""
                str_buf = ctypes.create_unicode_buffer(128)
                if api.hid.HidD_GetProductString(h, str_buf, ctypes.sizeof(str_buf)):
                    product = str_buf.value
                if not _is_atk_rs6_interface(vid, up, product, pid=pid):
                    continue
                found.append(
                    {
                        "vid": f"0x{vid:04X}",
                        "pid": f"0x{pid:04X}",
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
    found.sort(key=lambda d: (d["usagePage"] != f"0x{ATK_RS6_USAGE_PAGE:04X}", d["pid"] != f"0x{ATK_RS6_PID_AIR:04X}"))
    return found


class AtkRs6HidTransport:
    """Thread-safe HID Output Report transport for ATK RS6 / RS6 Air."""

    def __init__(self, enumerator: Callable[[], list[dict[str, Any]]] | None = None) -> None:
        self._enumerator = enumerator or enumerate_atk_rs6_devices
        self._lock = threading.RLock()
        self._api = _Win32Api() if sys.platform == "win32" else None
        self._handle: Any = None
        self.connected = False
        self.device_info: dict[str, Any] | None = None

    def connect(self, variant_id: str | None = None) -> dict[str, Any]:
        del variant_id
        with self._lock:
            self.disconnect()
            devices = self._enumerator()
            if not devices:
                raise HidError("Không tìm thấy bàn phím ATK RS6 / RS6 Air (VID 0x373B, PID 0x11D0).")
            target = devices[0]
            path = str(target.get("path") or "")
            if path:
                if sys.platform == "win32":
                    assert self._api is not None
                    self._api.ensure_loaded()
                    h = self._api.kernel32.CreateFileW(
                        path,
                        GENERIC_READ | GENERIC_WRITE,
                        FILE_SHARE_READ | FILE_SHARE_WRITE,
                        None,
                        OPEN_EXISTING,
                        0,
                        None,
                    )
                    if h == INVALID_HANDLE_VALUE:
                        err = ctypes.get_last_error()
                        if err == ERROR_ACCESS_DENIED:
                            raise HidAccessDeniedError("Không thể mở cổng HID ATK RS6 (đang bị ATK HUB chiếm giữ). Hãy đóng ATK HUB rồi thử lại.")
                        raise HidError(f"Không thể mở cổng HID ATK RS6 (Win32 error {err}).")
                    self._handle = h
                else:
                    hid = _import_hidapi()
                    dev = hid.device()
                    dev.open_path(_encode_hidapi_path(path))
                    self._handle = dev
            self.device_info = target
            self.connected = True
            return dict(self.device_info)

    def disconnect(self) -> None:
        with self._lock:
            if self._handle is not None:
                try:
                    if sys.platform == "win32" and self._api is not None:
                        self._api.kernel32.CloseHandle(self._handle)
                    else:
                        self._handle.close()
                except Exception:  # noqa: BLE001
                    pass
                self._handle = None
            self.connected = False
            self.device_info = None

    def send_output(self, report: bytes, delay_ms: float = 1.0) -> None:
        with self._lock:
            if not self.connected or self._handle is None:
                raise HidError("Bàn phím ATK RS6 chưa được kết nối.")
            if sys.platform == "win32":
                assert self._api is not None
                written = ctypes.c_uint32(0)
                buf = ctypes.create_string_buffer(report, len(report))
                ok = self._api.kernel32.WriteFile(
                    self._handle, buf, len(report), ctypes.byref(written), None
                )
                if not ok:
                    raise HidError(f"Gửi gói LED ATK RS6 thất bại (Win32 error {ctypes.get_last_error()}).")
            else:
                res = self._handle.write(report)
                if res < 0:
                    raise HidError("Gửi gói LED ATK RS6 thất bại qua hidapi.")
            if delay_ms > 0:
                time.sleep(delay_ms / 1000.0)

    def send_output_sequence(self, reports: Sequence[bytes], delay_ms: float = 1.0) -> None:
        for rep in reports:
            self.send_output(rep, delay_ms=delay_ms)

    def send_stream_frame(self, reports: Sequence[bytes]) -> None:
        self.send_output_sequence(reports, delay_ms=0.0)

    def require_protocol_capture(self) -> None:
        raise HidError(ATK_RS6_UNSUPPORTED_MSG)
