"""Cross-platform HID transport for SONiX / Monka 3098 Pro v2 (VID_05AC&PID_024F).

- Windows: pure ctypes Win32 SetupAPI / hid.dll / kernel32.dll (zero external dependencies)
- macOS / Linux: hidapi (`hid` package backed by native IOKit / hidraw)
"""

from __future__ import annotations

import ctypes
import sys
import threading
import time
from typing import Any, Callable

if sys.platform == "win32":
    from ctypes import wintypes
else:
    wintypes = None  # type: ignore[assignment]

from backend.protocol import (
    FEATURE_REPORT_LEN,
    MI02_IN_REPORT_LEN,
    MI02_OUT_REPORT_LEN,
    MI02_USAGE,
    MI02_USAGE_PAGE,
    MI03_USAGE,
    MI03_USAGE_PAGE,
    TARGET_PID,
    TARGET_VID,
    TFT_BLOCK_SIZE,
    build_cmd_packet,
)

IOCTL_HID_GET_FEATURE = 0x000B0192

DIGCF_PRESENT = 0x00000002
DIGCF_DEVICEINTERFACE = 0x00000010

GENERIC_READ = 0x80000000
GENERIC_WRITE = 0x40000000
FILE_SHARE_READ = 0x00000001
FILE_SHARE_WRITE = 0x00000002
OPEN_EXISTING = 3
FILE_FLAG_OVERLAPPED = 0x40000000

ERROR_ACCESS_DENIED = 5
ERROR_IO_PENDING = 997
WAIT_OBJECT_0 = 0
INVALID_HANDLE_VALUE = ctypes.c_void_p(-1).value


class HidError(RuntimeError):
    """Base error for Win32 HID transport operations."""


class HidAccessDeniedError(HidError):
    """Raised when another process (e.g. DeviceDriver.exe) holds exclusive HID access."""


class GUID(ctypes.Structure):
    _fields_ = [
        ("Data1", ctypes.c_uint32),
        ("Data2", ctypes.c_uint16),
        ("Data3", ctypes.c_uint16),
        ("Data4", ctypes.c_ubyte * 8),
    ]


class SP_DEVICE_INTERFACE_DATA(ctypes.Structure):
    _fields_ = [
        ("cbSize", ctypes.c_uint32),
        ("InterfaceClassGuid", GUID),
        ("Flags", ctypes.c_uint32),
        ("Reserved", ctypes.c_size_t),
    ]


class HIDD_ATTRIBUTES(ctypes.Structure):
    _fields_ = [
        ("Size", ctypes.c_uint32),
        ("VendorID", ctypes.c_uint16),
        ("ProductID", ctypes.c_uint16),
        ("VersionNumber", ctypes.c_uint16),
    ]


class HIDP_CAPS(ctypes.Structure):
    _fields_ = [
        ("Usage", ctypes.c_uint16),
        ("UsagePage", ctypes.c_uint16),
        ("InputReportByteLength", ctypes.c_uint16),
        ("OutputReportByteLength", ctypes.c_uint16),
        ("FeatureReportByteLength", ctypes.c_uint16),
        ("Reserved", ctypes.c_uint16 * 17),
        ("NumberLinkCollectionNodes", ctypes.c_uint16),
        ("NumberInputButtonCaps", ctypes.c_uint16),
        ("NumberInputValueCaps", ctypes.c_uint16),
        ("NumberInputDataIndices", ctypes.c_uint16),
        ("NumberOutputButtonCaps", ctypes.c_uint16),
        ("NumberOutputValueCaps", ctypes.c_uint16),
        ("NumberOutputDataIndices", ctypes.c_uint16),
        ("NumberFeatureButtonCaps", ctypes.c_uint16),
        ("NumberFeatureValueCaps", ctypes.c_uint16),
        ("NumberFeatureDataIndices", ctypes.c_uint16),
    ]


class OVERLAPPED(ctypes.Structure):
    _fields_ = [
        ("Internal", ctypes.c_size_t),
        ("InternalHigh", ctypes.c_size_t),
        ("Offset", ctypes.c_uint32),
        ("OffsetHigh", ctypes.c_uint32),
        ("hEvent", ctypes.c_void_p),
    ]


class _Win32Api:
    """Lazy-initialized Win32 SetupAPI, HID, and Kernel32 function bindings."""

    def __init__(self) -> None:
        self._initialized = False
        self.setupapi: Any = None
        self.hid: Any = None
        self.kernel32: Any = None

    def ensure_loaded(self) -> None:
        if self._initialized:
            return
        self.setupapi = ctypes.WinDLL("setupapi", use_last_error=True)
        self.hid = ctypes.WinDLL("hid", use_last_error=True)
        self.kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

        # hid.dll
        self.hid.HidD_GetHidGuid.argtypes = [ctypes.POINTER(GUID)]
        self.hid.HidD_GetHidGuid.restype = None

        self.hid.HidD_GetAttributes.argtypes = [ctypes.c_void_p, ctypes.POINTER(HIDD_ATTRIBUTES)]
        self.hid.HidD_GetAttributes.restype = wintypes.BOOLEAN

        self.hid.HidD_GetManufacturerString.argtypes = [
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_uint32,
        ]
        self.hid.HidD_GetManufacturerString.restype = wintypes.BOOLEAN

        self.hid.HidD_GetProductString.argtypes = [
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_uint32,
        ]
        self.hid.HidD_GetProductString.restype = wintypes.BOOLEAN

        self.hid.HidD_GetPreparsedData.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_void_p)]
        self.hid.HidD_GetPreparsedData.restype = wintypes.BOOLEAN

        self.hid.HidD_FreePreparsedData.argtypes = [ctypes.c_void_p]
        self.hid.HidD_FreePreparsedData.restype = wintypes.BOOLEAN

        self.hid.HidP_GetCaps.argtypes = [ctypes.c_void_p, ctypes.POINTER(HIDP_CAPS)]
        self.hid.HidP_GetCaps.restype = ctypes.c_int32

        self.hid.HidD_SetFeature.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32]
        self.hid.HidD_SetFeature.restype = wintypes.BOOLEAN

        self.hid.HidD_GetFeature.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32]
        self.hid.HidD_GetFeature.restype = wintypes.BOOLEAN

        # setupapi.dll
        self.setupapi.SetupDiGetClassDevsW.argtypes = [
            ctypes.POINTER(GUID),
            wintypes.LPCWSTR,
            ctypes.c_void_p,
            ctypes.c_uint32,
        ]
        self.setupapi.SetupDiGetClassDevsW.restype = ctypes.c_void_p

        self.setupapi.SetupDiEnumDeviceInterfaces.argtypes = [
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.POINTER(GUID),
            ctypes.c_uint32,
            ctypes.POINTER(SP_DEVICE_INTERFACE_DATA),
        ]
        self.setupapi.SetupDiEnumDeviceInterfaces.restype = wintypes.BOOLEAN

        self.setupapi.SetupDiGetDeviceInterfaceDetailW.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(SP_DEVICE_INTERFACE_DATA),
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.POINTER(ctypes.c_uint32),
            ctypes.c_void_p,
        ]
        self.setupapi.SetupDiGetDeviceInterfaceDetailW.restype = wintypes.BOOLEAN

        self.setupapi.SetupDiDestroyDeviceInfoList.argtypes = [ctypes.c_void_p]
        self.setupapi.SetupDiDestroyDeviceInfoList.restype = wintypes.BOOLEAN

        # kernel32.dll
        self.kernel32.CreateFileW.argtypes = [
            wintypes.LPCWSTR,
            ctypes.c_uint32,
            ctypes.c_uint32,
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.c_uint32,
            ctypes.c_void_p,
        ]
        self.kernel32.CreateFileW.restype = ctypes.c_void_p

        self.kernel32.CloseHandle.argtypes = [ctypes.c_void_p]
        self.kernel32.CloseHandle.restype = wintypes.BOOLEAN

        self.kernel32.DeviceIoControl.argtypes = [
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.POINTER(ctypes.c_uint32),
            ctypes.c_void_p,
        ]
        self.kernel32.DeviceIoControl.restype = wintypes.BOOLEAN

        self.kernel32.WriteFile.argtypes = [
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.POINTER(ctypes.c_uint32),
            ctypes.POINTER(OVERLAPPED),
        ]
        self.kernel32.WriteFile.restype = wintypes.BOOLEAN

        self.kernel32.ReadFile.argtypes = [
            ctypes.c_void_p,
            ctypes.c_void_p,
            ctypes.c_uint32,
            ctypes.POINTER(ctypes.c_uint32),
            ctypes.POINTER(OVERLAPPED),
        ]
        self.kernel32.ReadFile.restype = wintypes.BOOLEAN

        self.kernel32.CreateEventW.argtypes = [
            ctypes.c_void_p,
            wintypes.BOOLEAN,
            wintypes.BOOLEAN,
            wintypes.LPCWSTR,
        ]
        self.kernel32.CreateEventW.restype = ctypes.c_void_p

        self.kernel32.WaitForSingleObject.argtypes = [ctypes.c_void_p, ctypes.c_uint32]
        self.kernel32.WaitForSingleObject.restype = ctypes.c_uint32

        self.kernel32.GetOverlappedResult.argtypes = [
            ctypes.c_void_p,
            ctypes.POINTER(OVERLAPPED),
            ctypes.POINTER(ctypes.c_uint32),
            wintypes.BOOLEAN,
        ]
        self.kernel32.GetOverlappedResult.restype = wintypes.BOOLEAN

        self.kernel32.CancelIoEx.argtypes = [ctypes.c_void_p, ctypes.POINTER(OVERLAPPED)]
        self.kernel32.CancelIoEx.restype = wintypes.BOOLEAN

        self._initialized = True


_win32 = _Win32Api()


def _read_hid_string(fn: Any, handle: int) -> str | None:
    buf = ctypes.create_unicode_buffer(128)
    if fn(handle, ctypes.byref(buf), ctypes.sizeof(buf)):
        return buf.value
    return None


def _inspect_device_metadata(path: str) -> dict[str, Any] | None:
    """Open a HID path with dwDesiredAccess=0 (metadata-only) and read VID/PID/Caps."""
    _win32.ensure_loaded()
    handle = _win32.kernel32.CreateFileW(
        path,
        0,
        FILE_SHARE_READ | FILE_SHARE_WRITE,
        None,
        OPEN_EXISTING,
        0,
        None,
    )
    if handle == INVALID_HANDLE_VALUE or not handle:
        return None

    try:
        attrs = HIDD_ATTRIBUTES()
        attrs.Size = ctypes.sizeof(HIDD_ATTRIBUTES)
        if not _win32.hid.HidD_GetAttributes(handle, ctypes.byref(attrs)):
            return None
        if attrs.VendorID != TARGET_VID or attrs.ProductID != TARGET_PID:
            return None

        manufacturer = _read_hid_string(_win32.hid.HidD_GetManufacturerString, handle)
        product = _read_hid_string(_win32.hid.HidD_GetProductString, handle)

        preparsed = ctypes.c_void_p()
        usage_page = 0
        usage = 0
        in_len = 0
        out_len = 0
        feat_len = 0

        if _win32.hid.HidD_GetPreparsedData(handle, ctypes.byref(preparsed)) and preparsed.value:
            try:
                caps = HIDP_CAPS()
                status = _win32.hid.HidP_GetCaps(preparsed, ctypes.byref(caps))
                if status >= 0:
                    usage_page = int(caps.UsagePage)
                    usage = int(caps.Usage)
                    in_len = int(caps.InputReportByteLength)
                    out_len = int(caps.OutputReportByteLength)
                    feat_len = int(caps.FeatureReportByteLength)
            finally:
                _win32.hid.HidD_FreePreparsedData(preparsed)

        return {
            "path": path,
            "vid": int(attrs.VendorID),
            "pid": int(attrs.ProductID),
            "version": int(attrs.VersionNumber),
            "manufacturer": manufacturer or "",
            "product": product or "",
            "usagePage": usage_page,
            "usage": usage,
            "inputReportByteLength": in_len,
            "outputReportByteLength": out_len,
            "featureReportByteLength": feat_len,
        }
    finally:
        _win32.kernel32.CloseHandle(handle)


def _import_hidapi() -> Any:
    try:
        import hid  # type: ignore[import-not-found]
    except ImportError as exc:
        raise HidError(
            "Thiếu thư viện 'hidapi' cho macOS/Linux. Cài đặt bằng: pip install hidapi"
        ) from exc
    return hid


def _decode_hidapi_path(path: bytes | str) -> str:
    if isinstance(path, bytes):
        return path.decode("utf-8", errors="surrogateescape")
    return str(path)


def _encode_hidapi_path(path: str) -> bytes:
    return path.encode("utf-8", errors="surrogateescape")


def _normalize_feature_response(raw: bytes | bytearray | list[int], expected_len: int) -> bytes:
    data = bytes(raw)
    if len(data) == expected_len - 1:
        return b"\x00" + data
    if len(data) < expected_len:
        return data + b"\x00" * (expected_len - len(data))
    return data[:expected_len]


def _enumerate_monka_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    results: list[dict[str, Any]] = []
    for item in hid.enumerate(TARGET_VID, TARGET_PID):
        results.append(
            {
                "path": _decode_hidapi_path(item.get("path", b"")),
                "vid": int(item.get("vendor_id", 0)),
                "pid": int(item.get("product_id", 0)),
                "version": int(item.get("release_number", 0)),
                "manufacturer": str(item.get("manufacturer_string") or ""),
                "product": str(item.get("product_string") or ""),
                "usagePage": int(item.get("usage_page", 0)),
                "usage": int(item.get("usage", 0)),
                "inputReportByteLength": 0,
                "outputReportByteLength": 0,
                "featureReportByteLength": 0,
            }
        )
    return results


def _scan_all_hid_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    grouped: dict[tuple[int, int, int], dict[str, Any]] = {}
    for item in hid.enumerate():
        vid = int(item.get("vendor_id", 0))
        pid = int(item.get("product_id", 0))
        ver = int(item.get("release_number", 0))
        if vid == 0 and pid == 0:
            continue
        if vid == 0x046D and pid == 0xC232:
            continue
        mfr = str(item.get("manufacturer_string") or "")
        prod = str(item.get("product_string") or "")
        up = int(item.get("usage_page", 0))
        u = int(item.get("usage", 0))

        key = (vid, pid, ver)
        entry = grouped.get(key)
        if entry is None:
            entry = {
                "vid": f"{vid:04X}",
                "pid": f"{pid:04X}",
                "version": f"{ver:04X}",
                "manufacturer": mfr,
                "product": prod or f"USB HID {vid:04X}:{pid:04X}",
                "vendorUsagePages": [],
                "isKeyboard": False,
                "isMouse": False,
                "isWireless24g": "2.4g" in prod.lower() or "wireless" in prod.lower(),
                "interfaceCount": 0,
            }
            grouped[key] = entry
        elif not entry["manufacturer"] and mfr:
            entry["manufacturer"] = mfr
        elif entry["product"].startswith("USB HID ") and prod:
            entry["product"] = prod

        entry["interfaceCount"] += 1
        if up == 0x0001 and u == 0x0006:
            entry["isKeyboard"] = True
        if up == 0x0001 and u == 0x0002:
            entry["isMouse"] = True
        if up >= 0xFF00:
            up_hex = f"{up:04X}"
            if up_hex not in entry["vendorUsagePages"]:
                entry["vendorUsagePages"].append(up_hex)

    out = list(grouped.values())
    out.sort(key=lambda d: (not d["isKeyboard"], d["isMouse"], d["vid"], d["pid"]))
    return out


def enumerate_monka_devices() -> list[dict[str, Any]]:
    """Read-only HID enumeration for VID_05AC&PID_024F."""
    if sys.platform != "win32":
        return _enumerate_monka_hidapi()
    _win32.ensure_loaded()
    hid_guid = GUID()
    _win32.hid.HidD_GetHidGuid(ctypes.byref(hid_guid))

    dev_info = _win32.setupapi.SetupDiGetClassDevsW(
        ctypes.byref(hid_guid),
        None,
        None,
        DIGCF_PRESENT | DIGCF_DEVICEINTERFACE,
    )
    if dev_info == INVALID_HANDLE_VALUE or not dev_info:
        return []

    results: list[dict[str, Any]] = []
    detail_cb_size = 8 if ctypes.sizeof(ctypes.c_void_p) == 8 else 6
    target_token = f"vid_{TARGET_VID:04x}&pid_{TARGET_PID:04x}"

    try:
        idx = 0
        while True:
            iface_data = SP_DEVICE_INTERFACE_DATA()
            iface_data.cbSize = ctypes.sizeof(SP_DEVICE_INTERFACE_DATA)
            ok = _win32.setupapi.SetupDiEnumDeviceInterfaces(
                dev_info,
                None,
                ctypes.byref(hid_guid),
                idx,
                ctypes.byref(iface_data),
            )
            if not ok:
                break
            idx += 1

            req_size = ctypes.c_uint32(0)
            _win32.setupapi.SetupDiGetDeviceInterfaceDetailW(
                dev_info,
                ctypes.byref(iface_data),
                None,
                0,
                ctypes.byref(req_size),
                None,
            )
            if req_size.value <= 4:
                continue

            detail_buf = ctypes.create_string_buffer(req_size.value)
            ctypes.cast(detail_buf, ctypes.POINTER(ctypes.c_uint32))[0] = detail_cb_size
            if not _win32.setupapi.SetupDiGetDeviceInterfaceDetailW(
                dev_info,
                ctypes.byref(iface_data),
                detail_buf,
                req_size.value,
                None,
                None,
            ):
                continue

            path = ctypes.wstring_at(ctypes.addressof(detail_buf) + 4)
            # Strict path pre-filter: never open unrelated devices such as VID_12C9 or VID_046D
            if target_token not in path.lower():
                continue

            meta = _inspect_device_metadata(path)
            if meta is not None:
                results.append(meta)
    finally:
        _win32.setupapi.SetupDiDestroyDeviceInfoList(dev_info)

    return results


def scan_all_hid_devices() -> list[dict[str, Any]]:
    """Read-only scan of all connected USB HID devices grouped by VID/PID."""
    if sys.platform != "win32":
        return _scan_all_hid_hidapi()
    _win32.ensure_loaded()
    hid_guid = GUID()
    _win32.hid.HidD_GetHidGuid(ctypes.byref(hid_guid))

    dev_info = _win32.setupapi.SetupDiGetClassDevsW(
        ctypes.byref(hid_guid),
        None,
        None,
        DIGCF_PRESENT | DIGCF_DEVICEINTERFACE,
    )
    if dev_info == INVALID_HANDLE_VALUE or not dev_info:
        return []

    grouped: dict[tuple[int, int, int], dict[str, Any]] = {}
    detail_cb_size = 8 if ctypes.sizeof(ctypes.c_void_p) == 8 else 6

    try:
        idx = 0
        while True:
            iface_data = SP_DEVICE_INTERFACE_DATA()
            iface_data.cbSize = ctypes.sizeof(SP_DEVICE_INTERFACE_DATA)
            if not _win32.setupapi.SetupDiEnumDeviceInterfaces(
                dev_info, None, ctypes.byref(hid_guid), idx, ctypes.byref(iface_data)
            ):
                break
            idx += 1

            req_size = ctypes.c_uint32(0)
            _win32.setupapi.SetupDiGetDeviceInterfaceDetailW(
                dev_info, ctypes.byref(iface_data), None, 0, ctypes.byref(req_size), None
            )
            if req_size.value <= 4:
                continue

            detail_buf = ctypes.create_string_buffer(req_size.value)
            ctypes.cast(detail_buf, ctypes.POINTER(ctypes.c_uint32))[0] = detail_cb_size
            if not _win32.setupapi.SetupDiGetDeviceInterfaceDetailW(
                dev_info, ctypes.byref(iface_data), detail_buf, req_size.value, None, None
            ):
                continue

            path = ctypes.wstring_at(ctypes.addressof(detail_buf) + 4)
            lp = path.lower()
            # Only USB HID devices (skip internal I2C touchpad/ACPI)
            if "vid_" not in lp or "pid_" not in lp:
                continue

            handle = _win32.kernel32.CreateFileW(
                path, 0, FILE_SHARE_READ | FILE_SHARE_WRITE, None, OPEN_EXISTING, 0, None
            )
            if handle == INVALID_HANDLE_VALUE or not handle:
                continue

            try:
                attrs = HIDD_ATTRIBUTES()
                attrs.Size = ctypes.sizeof(HIDD_ATTRIBUTES)
                if not _win32.hid.HidD_GetAttributes(handle, ctypes.byref(attrs)):
                    continue
                vid, pid, ver = int(attrs.VendorID), int(attrs.ProductID), int(attrs.VersionNumber)
                # Skip Logitech virtual keyboard
                if vid == 0x046D and pid == 0xC232:
                    continue

                mfr = _read_hid_string(_win32.hid.HidD_GetManufacturerString, handle) or ""
                prod = _read_hid_string(_win32.hid.HidD_GetProductString, handle) or ""

                up = u = inl = outl = fl = 0
                preparsed = ctypes.c_void_p()
                if _win32.hid.HidD_GetPreparsedData(handle, ctypes.byref(preparsed)) and preparsed.value:
                    try:
                        caps = HIDP_CAPS()
                        if _win32.hid.HidP_GetCaps(preparsed, ctypes.byref(caps)) >= 0:
                            up = int(caps.UsagePage)
                            u = int(caps.Usage)
                            inl = int(caps.InputReportByteLength)
                            outl = int(caps.OutputReportByteLength)
                            fl = int(caps.FeatureReportByteLength)
                    finally:
                        _win32.hid.HidD_FreePreparsedData(preparsed)

                key = (vid, pid, ver)
                entry = grouped.get(key)
                if entry is None:
                    entry = {
                        "vid": f"{vid:04X}",
                        "pid": f"{pid:04X}",
                        "version": f"{ver:04X}",
                        "manufacturer": mfr,
                        "product": prod or f"USB HID {vid:04X}:{pid:04X}",
                        "vendorUsagePages": [],
                        "isKeyboard": False,
                        "isMouse": False,
                        "isWireless24g": "2.4g" in prod.lower() or "wireless" in prod.lower(),
                        "interfaceCount": 0,
                    }
                    grouped[key] = entry
                elif not entry["manufacturer"] and mfr:
                    entry["manufacturer"] = mfr
                elif entry["product"].startswith("USB HID ") and prod:
                    entry["product"] = prod

                entry["interfaceCount"] += 1
                if up == 0x0001 and u == 0x0006:
                    entry["isKeyboard"] = True
                if up == 0x0001 and u == 0x0002:
                    entry["isMouse"] = True
                if up >= 0xFF00:
                    up_hex = f"{up:04X}"
                    if up_hex not in entry["vendorUsagePages"]:
                        entry["vendorUsagePages"].append(up_hex)
            finally:
                _win32.kernel32.CloseHandle(handle)
    finally:
        _win32.setupapi.SetupDiDestroyDeviceInfoList(dev_info)

    # Sort keyboards first, then vendor devices
    out = list(grouped.values())
    out.sort(key=lambda d: (not d["isKeyboard"], d["isMouse"], d["vid"], d["pid"]))
    return out


def summarize_monka_interfaces(interfaces: list[dict[str, Any]]) -> dict[str, Any] | None:
    """Extract MI_03 and MI_02 paths plus summary device metadata from enumerated interfaces."""
    mi03 = None
    mi02 = None
    for item in interfaces:
        up = item.get("usagePage")
        usage = item.get("usage")
        feat_len = item.get("featureReportByteLength")
        out_len = item.get("outputReportByteLength")
        if up == MI03_USAGE_PAGE and usage == MI03_USAGE and feat_len in (None, 0, FEATURE_REPORT_LEN):
            mi03 = item
        elif up == MI02_USAGE_PAGE and usage == MI02_USAGE and out_len in (None, 0, MI02_OUT_REPORT_LEN):
            mi02 = item

    ref = mi03 or mi02 or (interfaces[0] if interfaces else None)
    if ref is None:
        return None
    return {
        "vid": f"0x{ref['vid']:04X}",
        "pid": f"0x{ref['pid']:04X}",
        "manufacturer": ref.get("manufacturer") or "SONiX",
        "product": ref.get("product") or "Gaming Keyboard",
        "version": f"0x{ref['version']:04X}",
        "mi03_path": mi03["path"] if mi03 else None,
        "mi02_path": mi02["path"] if mi02 else None,
        "interfaces": interfaces,
    }


class MonkaHidTransport:
    """Thread-safe cross-platform HID transport for Monka 3098 Pro v2 (MI_03 + MI_02)."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._mi03_handle: Any = None
        self._mi02_handle: Any = None
        self.device_info: dict[str, Any] | None = None
        self.last_error: str | None = None

    @property
    def connected(self) -> bool:
        with self._lock:
            return self._mi03_handle is not None

    def _open_rw(self, path: str, overlapped: bool) -> Any:
        if sys.platform != "win32":
            hid = _import_hidapi()
            dev = hid.device()
            try:
                dev.open_path(_encode_hidapi_path(path))
            except OSError as exc:
                raise HidAccessDeniedError(
                    "Không thể mở cổng HID bàn phím trên macOS/Linux. "
                    "Hãy cấp quyền Input Monitoring (System Settings → Privacy & Security → Input Monitoring) "
                    "và đóng các ứng dụng driver khác đang chiếm bàn phím."
                ) from exc
            return dev

        _win32.ensure_loaded()
        flags = FILE_FLAG_OVERLAPPED if overlapped else 0
        handle = _win32.kernel32.CreateFileW(
            path,
            GENERIC_READ | GENERIC_WRITE,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            flags,
            None,
        )
        if handle == INVALID_HANDLE_VALUE or not handle:
            err = ctypes.get_last_error()
            if err == ERROR_ACCESS_DENIED:
                raise HidAccessDeniedError(
                    "Không thể mở cổng HID bàn phím (ERROR_ACCESS_DENIED). "
                    "Vui lòng đóng phần mềm driver gốc (DeviceDriver.exe) đang chiếm quyền USB."
                )
            raise HidError(f"CreateFileW failed for {path} (win32 error {err})")
        return int(handle)

    def _close_handle(self, handle: Any) -> None:
        if handle is None:
            return
        if sys.platform != "win32":
            try:
                handle.close()
            except Exception:  # noqa: BLE001
                pass
        else:
            _win32.ensure_loaded()
            _win32.kernel32.CloseHandle(handle)

    def connect(self) -> dict[str, Any]:
        """Enumerate VID_05AC&PID_024F and open MI_03 (and MI_02 if present) for R/W."""
        with self._lock:
            self.disconnect()
            interfaces = enumerate_monka_devices()
            summary = summarize_monka_interfaces(interfaces)
            if summary is None or not summary.get("mi03_path"):
                self.last_error = "Không tìm thấy bàn phím Monka 3098 Pro v2 (VID_05AC&PID_024F)."
                raise HidError(self.last_error)

            mi03_handle: Any = None
            mi02_handle: Any = None
            try:
                mi03_handle = self._open_rw(summary["mi03_path"], overlapped=False)
                if summary.get("mi02_path"):
                    mi02_handle = self._open_rw(summary["mi02_path"], overlapped=True)
            except Exception as exc:
                self._close_handle(mi03_handle)
                self._close_handle(mi02_handle)
                self.last_error = str(exc)
                raise

            self._mi03_handle = mi03_handle
            self._mi02_handle = mi02_handle
            self.device_info = summary
            self.last_error = None
            return summary

    def disconnect(self) -> None:
        """Close open HID handles cleanly."""
        with self._lock:
            if self._mi03_handle is not None:
                self._close_handle(self._mi03_handle)
                self._mi03_handle = None
            if self._mi02_handle is not None:
                self._close_handle(self._mi02_handle)
                self._mi02_handle = None
            self.device_info = None

    def _ensure_mi03(self) -> Any:
        if self._mi03_handle is None:
            raise HidError("Bàn phím chưa được kết nối (MI_03 closed).")
        return self._mi03_handle

    def _get_feature_ioctl(self, handle: Any) -> bytes:
        if sys.platform != "win32":
            try:
                raw = handle.get_feature_report(0x00, FEATURE_REPORT_LEN)
            except OSError as exc:
                raise HidError(f"hidapi get_feature_report failed: {exc}") from exc
            return _normalize_feature_response(raw, FEATURE_REPORT_LEN)

        in_buf = (ctypes.c_ubyte * FEATURE_REPORT_LEN)()
        bytes_ret = ctypes.c_uint32(0)
        ok = _win32.kernel32.DeviceIoControl(
            handle,
            IOCTL_HID_GET_FEATURE,
            None,
            0,
            ctypes.byref(in_buf),
            FEATURE_REPORT_LEN,
            ctypes.byref(bytes_ret),
            None,
        )
        if not ok:
            err = ctypes.get_last_error()
            raise HidError(f"IOCTL_HID_GET_FEATURE failed (win32 error {err})")
        return bytes(in_buf)

    def _set_feature_raw(self, handle: Any, report: bytes) -> None:
        if len(report) != FEATURE_REPORT_LEN:
            raise ValueError(f"Feature report must be {FEATURE_REPORT_LEN} bytes, got {len(report)}")
        if sys.platform != "win32":
            try:
                res = handle.send_feature_report(report)
            except OSError as exc:
                raise HidError(f"hidapi send_feature_report failed: {exc}") from exc
            if isinstance(res, int) and res < 0:
                raise HidError(f"hidapi send_feature_report returned {res}")
            return

        out_buf = (ctypes.c_ubyte * FEATURE_REPORT_LEN).from_buffer_copy(report)
        ok = _win32.hid.HidD_SetFeature(handle, ctypes.byref(out_buf), FEATURE_REPORT_LEN)
        if not ok:
            err = ctypes.get_last_error()
            raise HidError(f"HidD_SetFeature failed (win32 error {err})")

    def send_feature(self, report: bytes, sleep_ms: float = 35.0, wait_ack: bool = True) -> None:
        """Send a 65-byte feature report on MI_03, optionally polling IOCTL ACK."""
        with self._lock:
            handle = self._ensure_mi03()
            self._set_feature_raw(handle, report)
            if sleep_ms > 0:
                time.sleep(sleep_ms / 1000.0)
            if not wait_ack:
                return

            retried = False
            for _ in range(25):
                ack = self._get_feature_ioctl(handle)
                status = ack[4]
                if status == 0x01:
                    return
                if status == 0xFF and not retried:
                    retried = True
                    time.sleep(0.015)
                    self._set_feature_raw(handle, report)
                    if sleep_ms > 0:
                        time.sleep(sleep_ms / 1000.0)
                    continue
                time.sleep(0.01)

    def send_feature_sequence(
        self,
        packets: list[bytes],
        sleep_ms: float = 35.0,
        wait_ack: bool = True,
        per_packet_overrides: dict[int, tuple[float, bool]] | None = None,
    ) -> None:
        """Send a sequence of 65-byte MI_03 feature reports atomically."""
        with self._lock:
            overrides = per_packet_overrides or {}
            for idx, pkt in enumerate(packets):
                pkt_sleep, pkt_ack = overrides.get(idx, (sleep_ms, wait_ack))
                self.send_feature(pkt, sleep_ms=pkt_sleep, wait_ack=pkt_ack)

    def send_stream_frame(self, packets: list[bytes]) -> None:
        """Send a 10-packet live RGB stream frame (0x04 0x20 + 8 chunks + 0x04 0x02)."""
        overrides: dict[int, tuple[float, bool]] = {
            0: (4.0, True),
            len(packets) - 1: (4.0, True),
        }
        self.send_feature_sequence(
            packets,
            sleep_ms=2.0,
            wait_ack=False,
            per_packet_overrides=overrides,
        )

    def readback_custom_rgb(self) -> bytes:
        """Send 0x04 0xF5, read 9 x 65B feature reports via IOCTL, then send 0x04 0x02."""
        with self._lock:
            handle = self._ensure_mi03()
            self._set_feature_raw(handle, build_cmd_packet(0x04, 0xF5, arg8=9))
            time.sleep(0.035)
            chunks = bytearray()
            for _ in range(9):
                resp = self._get_feature_ioctl(handle)
                chunks.extend(resp[1:FEATURE_REPORT_LEN])
                time.sleep(0.005)
            self.send_feature(build_cmd_packet(0x04, 0x02), sleep_ms=10.0, wait_ack=True)
            return bytes(chunks)

    def _overlapped_write(self, handle: int, data: bytes, timeout_ms: int = 1000) -> int:
        event = _win32.kernel32.CreateEventW(None, True, False, None)
        if not event:
            raise HidError(f"CreateEventW failed (win32 error {ctypes.get_last_error()})")
        ov = OVERLAPPED()
        ov.hEvent = event
        buf = (ctypes.c_ubyte * len(data)).from_buffer_copy(data)
        written = ctypes.c_uint32(0)
        try:
            ok = _win32.kernel32.WriteFile(
                handle,
                ctypes.byref(buf),
                len(data),
                ctypes.byref(written),
                ctypes.byref(ov),
            )
            if ok:
                return int(written.value)
            err = ctypes.get_last_error()
            if err != ERROR_IO_PENDING:
                raise HidError(f"MI_02 WriteFile failed (win32 error {err})")

            wait_res = _win32.kernel32.WaitForSingleObject(event, timeout_ms)
            if wait_res != WAIT_OBJECT_0:
                _win32.kernel32.CancelIoEx(handle, ctypes.byref(ov))
                raise HidError("MI_02 WriteFile timed out.")

            if not _win32.kernel32.GetOverlappedResult(handle, ctypes.byref(ov), ctypes.byref(written), False):
                raise HidError(f"MI_02 GetOverlappedResult(write) failed (win32 error {ctypes.get_last_error()})")
            return int(written.value)
        finally:
            _win32.kernel32.CloseHandle(event)

    def _overlapped_read(self, handle: int, size: int = MI02_IN_REPORT_LEN, timeout_ms: int = 300) -> bytes | None:
        event = _win32.kernel32.CreateEventW(None, True, False, None)
        if not event:
            return None
        ov = OVERLAPPED()
        ov.hEvent = event
        buf = (ctypes.c_ubyte * size)()
        read_len = ctypes.c_uint32(0)
        try:
            ok = _win32.kernel32.ReadFile(
                handle,
                ctypes.byref(buf),
                size,
                ctypes.byref(read_len),
                ctypes.byref(ov),
            )
            if ok:
                return bytes(buf[: read_len.value])
            err = ctypes.get_last_error()
            if err != ERROR_IO_PENDING:
                return None

            wait_res = _win32.kernel32.WaitForSingleObject(event, timeout_ms)
            if wait_res != WAIT_OBJECT_0:
                _win32.kernel32.CancelIoEx(handle, ctypes.byref(ov))
                return None

            if not _win32.kernel32.GetOverlappedResult(handle, ctypes.byref(ov), ctypes.byref(read_len), False):
                return None
            return bytes(buf[: read_len.value])
        finally:
            _win32.kernel32.CloseHandle(event)

    def upload_tft_buffer(
        self,
        start_pkt: bytes,
        buffer: bytes | bytearray,
        blocks: int,
        progress_cb: Callable[[int, int], None] | None = None,
    ) -> None:
        """Upload 4096B-aligned TFT image buffer via MI_03 control + MI_02 bulk Write/Read."""
        with self._lock:
            self._ensure_mi03()
            if self._mi02_handle is None:
                raise HidError("Không tìm thấy cổng MI_02 (UsagePage=0xFF68) để nạp màn hình TFT.")

            self.send_feature(build_cmd_packet(0x04, 0x18), sleep_ms=35.0, wait_ack=True)
            self.send_feature(start_pkt, sleep_ms=35.0, wait_ack=True)

            for block_idx in range(blocks):
                chunk = buffer[block_idx * TFT_BLOCK_SIZE : (block_idx + 1) * TFT_BLOCK_SIZE]
                wire = b"\x00" + bytes(chunk)
                if len(wire) != MI02_OUT_REPORT_LEN:
                    raise ValueError(f"Expected {MI02_OUT_REPORT_LEN}-byte MI_02 report, got {len(wire)}")
                if sys.platform != "win32":
                    try:
                        res = self._mi02_handle.write(wire)
                    except OSError as exc:
                        raise HidError(f"MI_02 hidapi write failed: {exc}") from exc
                    if isinstance(res, int) and res < 0:
                        raise HidError(f"MI_02 hidapi write returned {res}")
                    try:
                        self._mi02_handle.read(MI02_IN_REPORT_LEN, timeout_ms=300)
                    except OSError:
                        pass
                else:
                    self._overlapped_write(self._mi02_handle, wire, timeout_ms=1000)
                    self._overlapped_read(self._mi02_handle, MI02_IN_REPORT_LEN, timeout_ms=300)
                if progress_cb is not None:
                    progress_cb(block_idx + 1, blocks)

            self.send_feature(build_cmd_packet(0x04, 0x02), sleep_ms=35.0, wait_ack=True)
