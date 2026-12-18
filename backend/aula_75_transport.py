"""Cross-platform HID transport for Aula S75 Series and Aula F75 Series keyboards.

Supports:
  - Windows: pure ctypes Win32 SetupAPI / hid.dll / kernel32.dll (HidD_SetFeature / HidD_GetFeature / WriteFile)
  - macOS / Linux: hidapi (`hid` package backed by native IOKit / hidraw)

Automatically matches Aula S75 / S75 Pro / F75 / F75 Pro / F75 Max hardware revisions:
  - SinoWealth / BY Tech Wired: VID 0x258A, PID 0x010C (Usage Page 0xFF00/0xFF01/0xFFFF, Report ID 0x06, 520B)
  - 2.4G Wireless Receiver:     VID 0x3554, PID 0xFA09 / 0xFA07 (Report ID 0x13, 64B)
  - SONiX / EVVision alt batch: VID 0x0C45, PID 0x800A (65B Feature Reports)
"""

from __future__ import annotations

import ctypes
import sys
import threading
import time
from typing import Any, Callable, Sequence

from backend.aula_75_protocol import (
    AULA_75_DONGLE_PIDS,
    AULA_75_DONGLE_VID,
    AULA_75_SINO_PID,
    AULA_75_SINO_REPORT_ID,
    AULA_75_SINO_REPORT_LEN,
    AULA_75_SINO_USAGE_PAGES,
    AULA_75_SINO_VID,
    AULA_75_SONIX_PID,
    AULA_75_SONIX_VID,
    AULA_75_VARIANTS,
    build_aula75_read_custom_rgb_packet,
    build_aula75_tft_packets,
    parse_aula75_custom_rgb_response,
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

_KNOWN_VIDS = {AULA_75_SINO_VID, AULA_75_DONGLE_VID, AULA_75_SONIX_VID}


def _classify_aula75_interface(vid: int, pid: int, usage_page: int) -> str | None:
    """Return protocol kind ('sinowealth' | 'dongle' | 'sonix') if this is an Aula S75/F75 vendor iface."""
    if vid == AULA_75_SINO_VID and pid == AULA_75_SINO_PID:
        if usage_page in AULA_75_SINO_USAGE_PAGES or usage_page >= 0xFF00 or usage_page == 0:
            return "sinowealth"
    if vid == AULA_75_DONGLE_VID and pid in AULA_75_DONGLE_PIDS:
        if usage_page >= 0xFF00 or usage_page == 0:
            return "dongle"
    if vid == AULA_75_SONIX_VID and pid == AULA_75_SONIX_PID:
        if usage_page >= 0xFF00 or usage_page == 0:
            return "sonix"
    return None


def _enumerate_aula75_hidapi() -> list[dict[str, Any]]:
    hid = _import_hidapi()
    found: list[dict[str, Any]] = []
    for vid in sorted(_KNOWN_VIDS):
        for item in hid.enumerate(vid, 0):
            pid = int(item.get("product_id", 0))
            up = int(item.get("usage_page", 0))
            proto = _classify_aula75_interface(vid, pid, up)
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
                    "featureLen": 0,
                    "outputLen": 0,
                    "protocol": proto,
                    "path": _decode_hidapi_path(item.get("path", b"")),
                }
            )
    return found


def enumerate_aula_75_devices() -> list[dict[str, Any]]:
    """Enumerate all connected Aula S75 / F75 series vendor HID interfaces."""
    if sys.platform != "win32":
        return _enumerate_aula75_hidapi()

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
                proto = _classify_aula75_interface(attrs.VendorID, attrs.ProductID, caps.UsagePage)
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
                        "featureLen": int(caps.FeatureReportByteLength),
                        "outputLen": int(caps.OutputReportByteLength),
                        "protocol": proto,
                        "path": path,
                    }
                )
            finally:
                api.kernel32.CloseHandle(h)
    finally:
        api.setupapi.SetupDiDestroyDeviceInfoList(dev_info)
    return found


class Aula75HidTransport:
    """Thread-safe HID transport for Aula S75 / S75 Pro / F75 / F75 Pro / F75 Max."""

    def __init__(self, enumerator: Callable[[], list[dict[str, Any]]] | None = None) -> None:
        self._enumerator = enumerator or enumerate_aula_75_devices
        self._lock = threading.RLock()
        self._win_api = _Win32Api() if sys.platform == "win32" else None
        self._handle: Any = None
        self._hid_dev: Any = None
        self._connected = False
        self.protocol_kind: str = "sinowealth"
        self.variant_id: str = "aula-f75"
        self.device_info: dict[str, Any] | None = None
        self.last_error: str | None = None

    @property
    def connected(self) -> bool:
        return self._connected

    def connect(self, variant_id: str = "aula-f75") -> dict[str, Any]:
        with self._lock:
            self.disconnect()
            self.variant_id = variant_id if variant_id in AULA_75_VARIANTS else "aula-f75"
            ifaces = list(self._enumerator() or [])
            if not ifaces:
                name = str(AULA_75_VARIANTS[self.variant_id]["name"])
                msg = (
                    f"Không tìm thấy bàn phím {name} (VID 0x258A / 0x3554 / 0x0C45). "
                    "Hãy cắm cáp USB-C (chế độ Wired) và đóng phần mềm Aula Driver nếu đang chạy."
                )
                self.last_error = msg
                raise HidError(msg)

            # Prefer wired SinoWealth > SONiX > 2.4G dongle
            priority = {"sinowealth": 0, "sonix": 1, "dongle": 2}
            ifaces.sort(key=lambda d: priority.get(str(d.get("protocol")), 9))
            chosen = ifaces[0]
            path = str(chosen["path"])
            self._open_path(path)
            self.protocol_kind = str(chosen.get("protocol") or "sinowealth")
            self._connected = True
            self.last_error = None
            meta = AULA_75_VARIANTS[self.variant_id]
            self.device_info = {
                "vid": chosen.get("vid", f"0x{AULA_75_SINO_VID:04X}"),
                "pid": chosen.get("pid", f"0x{AULA_75_SINO_PID:04X}"),
                "version": chosen.get("version", "0x0000"),
                "manufacturer": chosen.get("manufacturer") or "Aula",
                "product": chosen.get("product") or str(meta["name"]),
                "protocol": self.protocol_kind,
                "path": path,
            }
            return dict(self.device_info)

    def _open_path(self, path: str) -> None:
        if sys.platform == "win32":
            assert self._win_api is not None
            self._win_api.ensure_loaded()
            h = self._win_api.kernel32.CreateFileW(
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
                    raise HidAccessDeniedError(
                        "Không thể mở cổng HID Aula S75/F75 (Access Denied). Hãy đóng Aula Driver gốc hoặc chạy với quyền Admin."
                    )
                raise HidError(f"Mở cổng HID Aula S75/F75 thất bại (Win32 error {err}).")
            self._handle = h
        else:
            hid = _import_hidapi()
            dev = hid.device()
            dev.open_path(_encode_hidapi_path(path))
            dev.set_nonblocking(False)
            self._hid_dev = dev

    def disconnect(self) -> None:
        with self._lock:
            self._connected = False
            if self._handle is not None and self._win_api is not None:
                try:
                    self._win_api.kernel32.CloseHandle(self._handle)
                except Exception:  # noqa: BLE001
                    pass
                self._handle = None
            if self._hid_dev is not None:
                try:
                    self._hid_dev.close()
                except Exception:  # noqa: BLE001
                    pass
                self._hid_dev = None

    def send_feature(self, packet: bytes, delay_ms: float = 10.0) -> None:
        with self._lock:
            if not self._connected:
                raise HidError("Bàn phím Aula S75/F75 chưa được kết nối.")
            if sys.platform == "win32":
                assert self._win_api is not None and self._handle is not None
                buf = ctypes.create_string_buffer(packet, len(packet))
                ok = self._win_api.hid.HidD_SetFeature(self._handle, buf, len(packet))
                if not ok:
                    # Fallback to WriteFile for devices expecting Output reports
                    written = ctypes.c_uint32(0)
                    ok2 = self._win_api.kernel32.WriteFile(
                        self._handle, buf, len(packet), ctypes.byref(written), None
                    )
                    if not ok2:
                        err = ctypes.get_last_error()
                        raise HidError(f"Gửi gói HID Aula S75/F75 thất bại (Win32 error {err}).")
            else:
                assert self._hid_dev is not None
                res = self._hid_dev.send_feature_report(list(packet))
                if res < 0:
                    res2 = self._hid_dev.write(list(packet))
                    if res2 < 0:
                        raise HidError("Gửi gói HID Aula S75/F75 qua hidapi thất bại.")
            if delay_ms > 0:
                time.sleep(delay_ms / 1000.0)

    def send_feature_sequence(self, packets: Sequence[bytes], delay_ms: float = 10.0) -> None:
        for pkt in packets:
            self.send_feature(pkt, delay_ms=delay_ms)

    def send_stream_frame(self, packets: Sequence[bytes]) -> None:
        for pkt in packets:
            self.send_feature(pkt, delay_ms=4.0)

    def readback_custom_rgb(self) -> dict[str, list[int]]:
        with self._lock:
            if not self._connected:
                raise HidError("Bàn phím Aula S75/F75 chưa được kết nối.")
            req = build_aula75_read_custom_rgb_packet()
            self.send_feature(req, delay_ms=15.0)
            if sys.platform == "win32":
                assert self._win_api is not None and self._handle is not None
                buf = ctypes.create_string_buffer(AULA_75_SINO_REPORT_LEN)
                buf[0] = bytes([AULA_75_SINO_REPORT_ID])
                ok = self._win_api.hid.HidD_GetFeature(self._handle, buf, AULA_75_SINO_REPORT_LEN)
                if not ok:
                    return {}
                return parse_aula75_custom_rgb_response(buf.raw)
            assert self._hid_dev is not None
            raw = self._hid_dev.get_feature_report(AULA_75_SINO_REPORT_ID, AULA_75_SINO_REPORT_LEN)
            return parse_aula75_custom_rgb_response(bytes(raw))

    def upload_tft_buffer(
        self,
        _start_pkt: bytes,
        tft_buffer: bytes,
        _blocks: int,
        progress_cb: Callable[[int, int], None] | None = None,
        frame_count: int = 1,
        slot_id: int = 1,
    ) -> None:
        """Upload encoded RGB565 TFT buffer to Aula S75 Pro / F75 Max over Report 0x06."""
        packets = build_aula75_tft_packets(tft_buffer, frame_count=frame_count, slot_id=slot_id)
        total = len(packets)
        for idx, pkt in enumerate(packets, start=1):
            self.send_feature(pkt, delay_ms=6.0)
            if progress_cb:
                progress_cb(idx, total)
