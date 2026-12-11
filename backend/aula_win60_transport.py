"""Cross-platform HID Output/Input transport for Aula WIN 60 HE / Pro / Max / SE.

Supports:
  - Windows: pure ctypes Win32 SetupAPI / hid.dll / kernel32.dll (WriteFile / ReadFile)
  - macOS / Linux: hidapi (`hid` package backed by native IOKit / hidraw)

Automatically matches all Aula WIN 60 HE hardware revisions:
  - HED / Artery MCU: VID 0x2E3C, PID 0xC365 (Usage Page 0xFF1B, Report ID 0x01, 64B)
  - SayoDevice CH32V307 (WIN 60 HE Pro): VID 0x8089, PID 0x0009 (Usage Page 0xFF12/0xFF11)
  - Magnet / SparkPlay (WIN 60 HE Max): VID 0x1CA2, PID 0x1902/0x1901 (Usage Page 0xFFA0)
  - SE alt ID: VID 0x38A6, PID 0x291A
"""

from __future__ import annotations

import ctypes
import sys
import threading
import time
from typing import Any, Sequence

from backend.aula_win60_protocol import (
    AULA_HED_PID,
    AULA_HED_REPORT_LEN,
    AULA_HED_USAGE_PAGE,
    AULA_HED_VID,
    AULA_MAGNET_ALT_PIDS,
    AULA_MAGNET_USAGE_PAGE,
    AULA_MAGNET_VID,
    AULA_SAYO_PID,
    AULA_SAYO_USAGE_PAGE_FS,
    AULA_SAYO_USAGE_PAGE_HS,
    AULA_SAYO_VID,
    AULA_SE_ALT_PID,
    AULA_SE_ALT_VID,
    AULA_WIN60_VARIANTS,
    build_hed_read_custom_rgb_packet,
    parse_hed_custom_rgb_chunks,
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

_KNOWN_VIDS = {AULA_HED_VID, AULA_SAYO_VID, AULA_MAGNET_VID, AULA_SE_ALT_VID}


def _classify_interface(vid: int, pid: int, usage_page: int) -> tuple[str | None, str | None]:
    """Return (protocol_kind, variant_hint) if (vid, pid, usage_page) is an Aula WIN60 vendor iface."""
    if vid == AULA_HED_VID and pid == AULA_HED_PID:
        if usage_page in (AULA_HED_USAGE_PAGE, 0):
            return ("hed", "aula-win60-he")
    if vid == AULA_SAYO_VID and pid == AULA_SAYO_PID:
        if usage_page in (AULA_SAYO_USAGE_PAGE_HS, AULA_SAYO_USAGE_PAGE_FS, 0):
            return ("sayo", "aula-win60-he-pro")
    if vid == AULA_MAGNET_VID and pid in AULA_MAGNET_ALT_PIDS:
        if usage_page in (AULA_MAGNET_USAGE_PAGE, 0):
            return ("magnet", "aula-win60-he-max")
    if vid == AULA_SE_ALT_VID and pid == AULA_SE_ALT_PID:
        if usage_page >= 0xFF00 or usage_page == 0:
            return ("hed", "aula-win60-he-se")
    return (None, None)


def _enumerate_aula_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    found: list[dict[str, Any]] = []
    for vid in sorted(_KNOWN_VIDS):
        for item in hid.enumerate(vid, 0):
            pid = int(item.get("product_id", 0))
            up = int(item.get("usage_page", 0))
            proto, variant = _classify_interface(vid, pid, up)
            if proto is None:
                continue
            found.append(
                {
                    "vid": f"0x{vid:04X}",
                    "pid": f"0x{pid:04X}",
                    "version": f"0x{int(item.get('release_number', 0)):04X}",
                    "usagePage": f"0x{up:04X}",
                    "usage": f"0x{int(item.get('usage', 0)):04X}",
                    "product": str(item.get("product_string") or ""),
                    "manufacturer": str(item.get("manufacturer_string") or "Aula"),
                    "outputLen": 0,
                    "inputLen": 0,
                    "protocol": proto,
                    "variantHint": variant,
                    "path": _decode_hidapi_path(item.get("path", b"")),
                }
            )
    return found


def enumerate_aula_win60_devices() -> list[dict[str, Any]]:
    """Enumerate all connected Aula WIN 60 HE / Pro / Max / SE vendor HID interfaces."""
    if sys.platform != "win32":
        return _enumerate_aula_hidapi()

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
    vid_tokens = tuple(f"vid_{v:04x}" for v in _KNOWN_VIDS)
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
            path_l = path.lower()
            if not any(tok in path_l for tok in vid_tokens):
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
                proto, variant = _classify_interface(attrs.VendorID, attrs.ProductID, caps.UsagePage)
                if proto is None:
                    continue
                found.append(
                    {
                        "vid": f"0x{attrs.VendorID:04X}",
                        "pid": f"0x{attrs.ProductID:04X}",
                        "version": f"0x{attrs.VersionNumber:04X}",
                        "usagePage": f"0x{caps.UsagePage:04X}",
                        "usage": f"0x{caps.Usage:04X}",
                        "product": "",
                        "manufacturer": "Aula",
                        "outputLen": int(caps.OutputReportByteLength),
                        "inputLen": int(caps.InputReportByteLength),
                        "protocol": proto,
                        "variantHint": variant,
                        "path": path,
                    }
                )
            finally:
                api.kernel32.CloseHandle(h)
    finally:
        api.setupapi.SetupDiDestroyDeviceInfoList(dev_info)
    return found


def _select_target_interface(
    ifaces: list[dict[str, Any]], variant_id: str
) -> dict[str, Any] | None:
    if not ifaces:
        return None
    meta = AULA_WIN60_VARIANTS.get(variant_id, AULA_WIN60_VARIANTS["aula-win60-he"])
    pref_proto = str(meta.get("preferredProtocol", "hed"))

    # 1. Exact preferred protocol match (for Sayo, prefer 0xFF12 high-speed over 0xFF11)
    exact = [d for d in ifaces if d.get("protocol") == pref_proto]
    if exact:
        if pref_proto == "sayo":
            hs = next((d for d in exact if d.get("usagePage") == f"0x{AULA_SAYO_USAGE_PAGE_HS:04X}"), None)
            if hs:
                return hs
        return exact[0]

    # 2. Fallback: many Pro/Max/SE regional batches ship on HED 0x2E3C:0xC365
    hed = next((d for d in ifaces if d.get("protocol") == "hed"), None)
    if hed:
        return hed

    return ifaces[0]


class AulaWin60HidTransport:
    """Thread-safe cross-platform HID Output/Input transport for Aula WIN 60 HE family."""

    def __init__(self) -> None:
        self._api = _Win32Api()
        self._lock = threading.RLock()
        self._handle: Any = None
        self.device_info: dict[str, Any] | None = None
        self.protocol_kind: str = "hed"
        self.sayo_high_speed: bool = True
        self.output_len: int = AULA_HED_REPORT_LEN
        self.active_variant: str = "aula-win60-he"

    @property
    def connected(self) -> bool:
        return self._handle is not None

    def connect(self, variant_id: str | None = None) -> dict[str, Any]:
        with self._lock:
            self.disconnect()
            if variant_id in AULA_WIN60_VARIANTS:
                self.active_variant = variant_id
            ifaces = enumerate_aula_win60_devices()
            target = _select_target_interface(ifaces, self.active_variant)
            if not target:
                vname = str(AULA_WIN60_VARIANTS.get(self.active_variant, {}).get("name", "Aula WIN 60 HE"))
                raise HidError(
                    f"Không tìm thấy bàn phím {vname} "
                    "(VID 2E3C:C365 / 8089:0009 / 1CA2:1902). "
                    "Hãy cắm cáp USB Type-C và đóng trình duyệt Web Driver (aulastar.com / aulacn.com) rồi thử lại."
                )

            if sys.platform != "win32":
                hid = _import_hidapi()
                dev = hid.device()
                try:
                    dev.open_path(_encode_hidapi_path(target["path"]))
                except OSError as exc:
                    raise HidAccessDeniedError(
                        "Không thể mở cổng HID Aula WIN 60 HE trên macOS/Linux. "
                        "Hãy cấp quyền Input Monitoring và đóng tab Web Driver."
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
                            "Không thể mở cổng HID Aula WIN 60 HE (ERROR_ACCESS_DENIED). "
                            "Hãy đóng trình duyệt đang mở Aula Web Driver trước khi kết nối."
                        )
                    raise HidError(f"Không thể mở cổng HID Aula WIN 60 HE (Win32 error {err}).")
                self._handle = int(h)

            self.protocol_kind = str(target.get("protocol") or "hed")
            self.sayo_high_speed = target.get("usagePage") != f"0x{AULA_SAYO_USAGE_PAGE_FS:04X}"
            out_len = int(target.get("outputLen") or 0)
            self.output_len = out_len if out_len > 0 else AULA_HED_REPORT_LEN

            vname = str(AULA_WIN60_VARIANTS.get(self.active_variant, {}).get("name", "Aula WIN 60 HE"))
            self.device_info = {
                "vid": target["vid"],
                "pid": target["pid"],
                "manufacturer": target.get("manufacturer") or "Aula",
                "product": target.get("product") or vname,
                "version": target["version"],
                "protocol": self.protocol_kind,
                "usagePage": target["usagePage"],
                "path": target["path"],
            }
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

    def send_output(self, pkt: bytes, delay_ms: float = 8.0) -> None:
        """Write one HID Output report to the vendor interface."""
        with self._lock:
            if self._handle is None:
                raise HidError("Bàn phím Aula WIN 60 HE chưa được kết nối.")
            if sys.platform != "win32":
                try:
                    res = self._handle.write(pkt)
                except OSError as exc:
                    raise HidError(f"Gửi gói HID Aula WIN 60 HE thất bại (hidapi): {exc}") from exc
                if isinstance(res, int) and res < 0:
                    raise HidError(f"Gửi gói HID Aula WIN 60 HE thất bại (hidapi returned {res}).")
            else:
                written = ctypes.c_uint32(0)
                buf = ctypes.create_string_buffer(pkt, len(pkt))
                ok = self._api.kernel32.WriteFile(
                    self._handle, buf, len(pkt), ctypes.byref(written), None
                )
                if not ok:
                    err = ctypes.get_last_error()
                    raise HidError(f"Gửi gói HID Aula WIN 60 HE thất bại (Win32 error {err}).")
            if delay_ms > 0:
                time.sleep(delay_ms / 1000.0)

    def send_output_sequence(self, packets: Sequence[bytes], delay_ms: float = 8.0) -> None:
        with self._lock:
            for p in packets:
                self.send_output(p, delay_ms=delay_ms)

    def send_stream_frame(self, packets: Sequence[bytes]) -> None:
        with self._lock:
            for p in packets:
                self.send_output(p, delay_ms=3.0)

    def read_input(self, length: int = AULA_HED_REPORT_LEN, timeout_ms: int = 80) -> bytes:
        with self._lock:
            if self._handle is None:
                return b""
            if sys.platform != "win32":
                try:
                    raw = self._handle.read(length, timeout_ms=timeout_ms)
                    return bytes(raw) if raw else b""
                except OSError:
                    return b""
            read_bytes = ctypes.c_uint32(0)
            buf = ctypes.create_string_buffer(length)
            ok = self._api.kernel32.ReadFile(
                self._handle, buf, length, ctypes.byref(read_bytes), None
            )
            if not ok or read_bytes.value == 0:
                return b""
            return bytes(buf.raw[: read_bytes.value])

    def readback_custom_rgb(self, slot: int = 0) -> dict[str, list[int]]:
        """Read back stored per-key RGB colors on HED (0x2E3C:0xC365) boards."""
        if self.protocol_kind != "hed":
            return {}
        with self._lock:
            self.send_output(build_hed_read_custom_rgb_packet(slot=slot), delay_ms=10.0)
            chunks: list[bytes] = []
            for _ in range(12):
                resp = self.read_input(AULA_HED_REPORT_LEN, timeout_ms=60)
                if not resp:
                    break
                chunks.append(resp)
                if len(chunks) >= 8:
                    break
            return parse_hed_custom_rgb_chunks(chunks, slot=slot)
