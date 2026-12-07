"""Cross-platform HID transport for Attack Shark X82 Pro HE (RY5088, VID_3151).

- Windows: pure ctypes Win32 SetupAPI / hid.dll / kernel32.dll
- macOS / Linux: hidapi (`hid` package backed by native IOKit / hidraw)
"""

from __future__ import annotations

import ctypes
import sys
import threading
import time
from typing import Any, Sequence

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
    _normalize_feature_response,
)
from backend.ry5088_protocol import (
    RY5088_FEATURE_LEN,
    RY5088_PIDS,
    RY5088_USAGE,
    RY5088_USAGE_PAGE,
    RY5088_VID,
    build_ry_get_version_packet,
    travel_scale_from_version,
)


def _enumerate_x82_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    found: list[dict[str, Any]] = []
    for item in hid.enumerate(RY5088_VID, 0):
        pid = int(item.get("product_id", 0))
        if pid not in RY5088_PIDS:
            continue
        found.append(
            {
                "vid": f"0x{int(item.get('vendor_id', 0)):04X}",
                "pid": f"0x{pid:04X}",
                "version": f"0x{int(item.get('release_number', 0)):04X}",
                "usagePage": f"0x{int(item.get('usage_page', 0)):04X}",
                "usage": f"0x{int(item.get('usage', 0)):04X}",
                "featureLen": 0,
                "inputLen": 0,
                "path": _decode_hidapi_path(item.get("path", b"")),
            }
        )
    return found


def enumerate_x82_devices() -> list[dict[str, Any]]:
    """Enumerate all connected Attack Shark X82 Pro HE (RY5088, VID 0x3151) HID interfaces."""
    if sys.platform != "win32":
        return _enumerate_x82_hidapi()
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
            if f"vid_{RY5088_VID:04x}" not in path.lower():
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
                if attrs.VendorID != RY5088_VID or attrs.ProductID not in RY5088_PIDS:
                    continue
                pp = ctypes.c_void_p()
                caps = HIDP_CAPS()
                if api.hid.HidD_GetPreparsedData(h, ctypes.byref(pp)):
                    api.hid.HidP_GetCaps(pp, ctypes.byref(caps))
                    api.hid.HidD_FreePreparsedData(pp)
                found.append(
                    {
                        "vid": f"0x{attrs.VendorID:04X}",
                        "pid": f"0x{attrs.ProductID:04X}",
                        "version": f"0x{attrs.VersionNumber:04X}",
                        "usagePage": f"0x{caps.UsagePage:04X}",
                        "usage": f"0x{caps.Usage:04X}",
                        "featureLen": int(caps.FeatureReportByteLength),
                        "inputLen": int(caps.InputReportByteLength),
                        "path": path,
                    }
                )
            finally:
                api.kernel32.CloseHandle(h)
    finally:
        api.setupapi.SetupDiDestroyDeviceInfoList(dev_info)
    return found


class Ry5088HidTransport:
    """Thread-safe cross-platform HID Feature Report transport for Attack Shark X82 Pro HE."""

    def __init__(self) -> None:
        self._api = _Win32Api()
        self._lock = threading.RLock()
        self._handle: Any = None
        self.device_info: dict[str, Any] | None = None
        self.usb_version: int | None = None
        self.travel_scale: int = 200

    @property
    def connected(self) -> bool:
        return self._handle is not None

    def connect(self) -> dict[str, Any]:
        with self._lock:
            self.disconnect()
            ifaces = enumerate_x82_devices()
            target = next(
                (
                    d
                    for d in ifaces
                    if d["usagePage"] == f"0x{RY5088_USAGE_PAGE:04X}"
                    and d["usage"] == f"0x{RY5088_USAGE:04X}"
                    and d["featureLen"] in (0, RY5088_FEATURE_LEN)
                ),
                None,
            )
            if not target:
                raise HidError(
                    "Không tìm thấy bàn phím Attack Shark X82 Pro HE (VID_3151&PID_5030/502F). "
                    "Hãy cắm cáp USB hoặc đầu thu 2.4G rồi thử lại."
                )

            if sys.platform != "win32":
                hid = _import_hidapi()
                dev = hid.device()
                try:
                    dev.open_path(_encode_hidapi_path(target["path"]))
                except OSError as exc:
                    raise HidAccessDeniedError(
                        "Không thể mở cổng HID X82 Pro HE trên macOS/Linux. "
                        "Hãy cấp quyền Input Monitoring và đóng các phần mềm driver khác."
                    ) from exc
                self._handle = dev
            else:
                self._api.ensure_loaded()
                h = self._api.kernel32.CreateFileW(
                    target["path"],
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
                        raise HidAccessDeniedError(
                            "Không thể mở cổng HID X82 Pro HE (ERROR_ACCESS_DENIED). "
                            "Hãy thoát Attack Shark Driver v4 trước khi kết nối."
                        )
                    raise HidError(f"Không thể mở cổng HID X82 Pro HE (Win32 error {err}).")
                self._handle = int(h)

            self.device_info = {
                "vid": target["vid"],
                "pid": target["pid"],
                "manufacturer": "Attack Shark / RY5088",
                "product": "Attack Shark X82 Pro HE",
                "version": target["version"],
                "path": target["path"],
            }
            # Probe USB version to determine exact magnetic travel multiplier (200 = 0.005mm)
            try:
                resp = self.query_feature(build_ry_get_version_packet())
                if resp and len(resp) >= 10:
                    ver = resp[8] | (resp[9] << 8)
                    if ver > 0:
                        self.usb_version = ver
                        self.travel_scale = travel_scale_from_version(ver)
            except Exception:  # noqa: BLE001
                self.travel_scale = 200
            self.device_info["travelScale"] = self.travel_scale
            return dict(self.device_info)

    def disconnect(self) -> None:
        with self._lock:
            if self._handle is not None:
                try:
                    if sys.platform != "win32":
                        self._handle.close()
                    else:
                        self._api.kernel32.CloseHandle(self._handle)
                except Exception:  # noqa: BLE001
                    pass
                self._handle = None
            self.device_info = None

    def send_feature(self, pkt: bytes, delay_ms: float = 12.0) -> None:
        with self._lock:
            if self._handle is None:
                raise HidError("Bàn phím X82 Pro HE chưa được kết nối.")
            if sys.platform != "win32":
                try:
                    res = self._handle.send_feature_report(pkt)
                except OSError as exc:
                    raise HidError(f"Gửi gói HID X82 Pro HE thất bại (hidapi): {exc}") from exc
                if isinstance(res, int) and res < 0:
                    raise HidError(f"Gửi gói HID X82 Pro HE thất bại (hidapi returned {res}).")
            else:
                buf = ctypes.create_string_buffer(pkt, RY5088_FEATURE_LEN)
                ok = self._api.hid.HidD_SetFeature(self._handle, buf, RY5088_FEATURE_LEN)
                if not ok:
                    err = ctypes.get_last_error()
                    raise HidError(f"Gửi gói HID X82 Pro HE thất bại (Win32 error {err}).")
            if delay_ms > 0:
                time.sleep(delay_ms / 1000.0)

    def query_feature(self, pkt: bytes, delay_ms: float = 20.0) -> bytes:
        with self._lock:
            self.send_feature(pkt, delay_ms=delay_ms)
            if sys.platform != "win32":
                try:
                    raw = self._handle.get_feature_report(0x00, RY5088_FEATURE_LEN)
                except OSError:
                    return b""
                return _normalize_feature_response(raw, RY5088_FEATURE_LEN)
            buf = ctypes.create_string_buffer(RY5088_FEATURE_LEN)
            buf[0] = b"\x00"
            ok = self._api.hid.HidD_GetFeature(self._handle, buf, RY5088_FEATURE_LEN)
            if not ok:
                return b""
            return bytes(buf.raw)

    def send_feature_sequence(self, packets: Sequence[bytes], delay_ms: float = 10.0) -> None:
        with self._lock:
            for p in packets:
                self.send_feature(p, delay_ms=delay_ms)

    def send_stream_frame(self, packets: Sequence[bytes]) -> None:
        with self._lock:
            for p in packets:
                self.send_feature(p, delay_ms=4.0)

    def readback_user_pic(self, layer: int = 0, max_keys: int = 90) -> dict[str, list[int]]:
        """Read back per-key RGB colors from RY5088 UserPic via FEA_CMD_GET_USERPIC (140)."""
        from backend.ry5088_protocol import encode_ry_packet

        result: dict[str, list[int]] = {}
        with self._lock:
            for idx in range(max_keys):
                resp = self.query_feature(encode_ry_packet([140, layer & 0xFF, idx], checksum="bit7"), delay_ms=5.0)
                if len(resp) >= 12:
                    result[str(idx)] = [int(resp[9]), int(resp[10]), int(resp[11])]
        return result
