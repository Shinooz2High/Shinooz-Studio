# Monka Keyboard Studio (Windows & macOS)

Ứng dụng desktop đa nền tảng (**Windows** & **macOS**) điều khiển bàn phím cơ & Hall Effect thông qua giao thức HID gốc — không cần cài driver hãng cồng kềnh.

## Bàn phím hỗ trợ

- **Monka 3098 Pro v2** (`VID 0x05AC / PID 0x024F` · SONiX HID)
  - Tùy chỉnh LED RGB từng phím (Per-key RGB), preset màu, hiệu ứng có sẵn & Live GIF stream
  - Nạp ảnh / GIF động lên màn hình **TFT 160×96**
  - Đồng bộ đồng hồ thời gian thực (**RTC**) tự động khi kết nối
  - Hiệu chuẩn màu LED từng phím (Calibration)
- **Attack Shark X82 Pro HE** (`VID 0x3151 / PID 0x5030, 0x502F` · RY5088 Native HID)
  - Cấu hình **Hall Effect**: điểm kích hoạt (Actuation `0.1–3.3mm`), **Rapid Trigger (RT)**, Top/Bottom Deadzone
  - **SOCD / Snap Key**, Polling Rate lên tới **8000Hz**, chuyển đổi Profile
  - Tùy chỉnh LED RGB từng phím (UserPic) & Live RGB
- **Macro Engine (Windows & macOS)**
  - Tạo, ghi và chạy chuỗi phím / chuột / delay an toàn ở mức phần mềm (không ghi đè flash bàn phím), hỗ trợ chế độ `once`, `repeat`, `toggle`, `hold`.

---

## Tải ứng dụng (Windows & macOS)

Bạn có thể tải trực tiếp bản cài đặt đã đóng gói sẵn từ mục **[GitHub Releases](https://github.com/Shinooz2High/monka-keyboard-studio/releases/latest)**:

| Hệ điều hành | Định dạng tải về | Yêu cầu hệ thống | Liên kết tải |
| :--- | :--- | :--- | :--- |
| **Windows** (64-bit) | `Monka-Keyboard-Studio-Windows-x64.exe` | Windows 10 / 11 (x64), WebView2 | [Tải cho Windows (Releases)](https://github.com/Shinooz2High/monka-keyboard-studio/releases/latest) |
| **macOS** (Apple Silicon / Intel) | `Monka-Keyboard-Studio-macOS-*.dmg` | macOS 12 Monterey trở lên | [Tải cho macOS (Releases)](https://github.com/Shinooz2High/monka-keyboard-studio/releases/latest) |

> **Lưu ý:** Các file cài đặt cho **Windows (`.exe`)** và **macOS (`.dmg`)** được build tự động qua [GitHub Actions](https://github.com/Shinooz2High/monka-keyboard-studio/actions) mỗi khi phát hành phiên bản mới (tag `v*`).

### Hướng dẫn cài đặt trên Windows
1. Tải tệp `Monka-Keyboard-Studio-Windows-x64.exe` từ [Releases](https://github.com/Shinooz2High/monka-keyboard-studio/releases/latest).
2. Chạy trực tiếp tệp `.exe` (không cần cài đặt).
3. Nếu phần mềm driver gốc (`DeviceDriver.exe` / Attack Shark Driver) đang chạy, hãy đóng nó trước để tránh xung đột quyền truy cập USB HID.

### Hướng dẫn cài đặt trên macOS
1. Tải tệp `Monka-Keyboard-Studio-macOS-*.dmg` từ [Releases](https://github.com/Shinooz2High/monka-keyboard-studio/releases/latest).
2. Mở tệp `.dmg` và kéo **Monka Keyboard Studio.app** vào thư mục **Applications**.
3. Nếu macOS báo ứng dụng chưa được Apple công chứng (Gatekeeper), nhấn chuột phải vào app → chọn **Open** (hoặc chạy `xattr -cr "/Applications/Monka Keyboard Studio.app"` trong Terminal).
4. **Cấp quyền cho macOS** (bắt buộc để giao tiếp USB HID & chạy Macro):
   - Mở **System Settings → Privacy & Security → Input Monitoring** → bật **Monka Keyboard Studio** (để đọc/ghi USB HID).
   - Mở **System Settings → Privacy & Security → Accessibility** → bật **Monka Keyboard Studio** (nếu sử dụng tính năng Macro Engine).

---

## Chạy từ mã nguồn (Development)

### Yêu cầu
- Python **3.10+**
- Node.js **20+**

### 1. Build giao diện Frontend
```bash
cd frontend
npm ci
npm run build
cd ..
```

### 2. Cài thư viện Python & chạy ứng dụng
```bash
pip install -r requirements.txt
python main.py
```

Tùy chọn dòng lệnh:
```bash
python main.py --minimized            # Chạy ẩn (khay hệ thống trên Windows)
python main.py --device x82-pro-he    # Mở thẳng chế độ Attack Shark X82 Pro HE
python main.py --headless-port 8765   # Chỉ chạy HTTP API (dùng cho test)
```

### 3. Tự đóng gói ứng dụng
- **Trên Windows:**
  ```bash
  python build_exe.py
  # Xuất ra: dist/Monka Keyboard Studio/monka-keyboard-studio.exe
  ```
- **Trên macOS:**
  ```bash
  python3 build_macos.py
  # Xuất ra: dist/Monka Keyboard Studio.app và dist/Monka-Keyboard-Studio-macOS-<arch>.dmg
  ```

### 4. Chạy kiểm thử (Tests)
```bash
python -m pytest -q
```

---

## Kiến trúc dự án

```text
├── main.py                     # Entry point desktop (pywebview + single-instance)
├── x82_studio.py               # Launcher mở trực tiếp Attack Shark X82 Pro HE
├── build_exe.py                # Script đóng gói Windows (.exe)
├── build_macos.py              # Script đóng gói macOS (.app + .dmg)
├── requirements.txt            # Thư viện Python (Windows + macOS)
├── backend/
│   ├── hid_transport.py        # USB HID đa nền tảng (Win32 ctypes / macOS hidapi)
│   ├── ry5088_transport.py     # USB HID cho Attack Shark X82 Pro HE (Win32 / hidapi)
│   ├── macro_engine.py         # Macro Engine (Win32 SendInput / macOS CoreGraphics)
│   ├── protocol.py             # Giao thức SONiX / Monka 3098 Pro v2
│   ├── ry5088_protocol.py      # Giao thức RY5088 / Hall Effect
│   ├── config_store.py         # Lưu cấu hình + tự khởi động (Win Registry / macOS LaunchAgent)
│   ├── app_icon.py             # Tạo icon .ico (Windows) & .icns (macOS)
│   └── server.py               # Local HTTP API & static file server
├── frontend/                   # React + TypeScript + Vite + Tailwind CSS
├── tests/                      # Pytest unit & API test suite
└── .github/workflows/          # CI/CD tự động test & build Windows + macOS
```

---

## Giấy phép (License)

Dự án được phát hành theo giấy phép **MIT License** — xem chi tiết tại tệp [LICENSE](LICENSE).
