# Shinooz Studio (Web · Windows · macOS · Linux)

Ứng dụng đa nền tảng (**Web WebHID**, **Windows**, **macOS**, **Linux**) điều khiển bàn phím cơ & Hall Effect thông qua giao thức HID gốc — không cần cài driver hãng cồng kềnh.

## Dùng trực tiếp trên Web (Không cần cài đặt)

👉 **Mở Shinooz Studio trên trình duyệt:** **https://shinooz2high.github.io/Shinooz-Studio/**

- Hoạt động trực tiếp trên **Google Chrome, Microsoft Edge, Brave, Opera** (Windows, macOS, Linux, Chromebook) thông qua **WebHID API**.
- Hỗ trợ đầy đủ LED RGB từng phím, hiệu ứng có sẵn, Live GIF stream, nạp màn hình TFT 160×96, đồng bộ giờ RTC (Monka 3098 Pro v2) và Hall Effect / Rapid Trigger / SOCD / 8000Hz (Attack Shark X82 Pro HE).
- Bấm nút **Kết nối** trên web và chọn thiết bị bàn phím trong hộp thoại trình duyệt để sử dụng ngay (cấu hình được lưu tự động trên `localStorage`).
- *Lưu ý:* Tính năng chạy Macro toàn hệ thống (global hotkey) yêu cầu bản Desktop bên dưới do giới hạn bảo mật của trình duyệt.

---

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
- **Aula WIN 60 HE / Pro / Max / SE** (Layout 60% · 61 phím · Tự động nhận diện giao thức HID)
  - **WIN 60 HE & WIN 60 HE SE**: Aula HED HID (`VID 0x2E3C / PID 0xC365` · Usage Page `0xFF1B`)
  - **WIN 60 HE Pro**: SayoDevice CH32V307 (`VID 0x8089 / PID 0x0009` · Usage Page `0xFF12/0xFF11`) & fallback HED
  - **WIN 60 HE Max**: Magnet / SparkPlay (`VID 0x1CA2 / PID 0x1902` · Usage Page `0xFFA0`) & fallback HED
  - Cấu hình **Hall Effect** (Actuation xuống tới `0.01mm` trên Max, `0.04mm` trên Pro, `0.08mm` trên Standard, `0.1mm` trên SE), **Rapid Trigger (RT)**, Deadzone, **SOCD / Snap Key**, Polling Rate **8000Hz**, LED RGB từng phím & Live GIF stream
- **Macro Engine (Windows & macOS)**
  - Tạo, ghi và chạy chuỗi phím / chuột / delay an toàn ở mức phần mềm (không ghi đè flash bàn phím), hỗ trợ chế độ `once`, `repeat`, `toggle`, `hold`.

---

## Tải ứng dụng (Windows · macOS · Linux)

Bạn có thể tải trực tiếp từ thư mục **[`install/`](install/)** trong repo hoặc mục **[GitHub Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest)**:

| Hệ điều hành | Định dạng tải về | Yêu cầu hệ thống | Liên kết tải trực tiếp |
| :--- | :--- | :--- | :--- |
| **Windows** (64-bit) | `Shinooz-Studio-Windows-x64.exe` | Windows 10 / 11 (x64), WebView2 | [Tải từ `install/`](https://github.com/Shinooz2High/Shinooz-Studio/raw/main/install/Shinooz-Studio-Windows-x64.exe) · [Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest) |
| **macOS** (Apple Silicon) | `Shinooz-Studio-macOS-arm64.dmg` | macOS 12 Monterey trở lên | [Tải từ `install/`](https://github.com/Shinooz2High/Shinooz-Studio/raw/main/install/Shinooz-Studio-macOS-arm64.dmg) · [Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest) |
| **Linux** (x86_64) | `Shinooz-Studio-Linux-x86_64.tar.gz` | Ubuntu / Debian / Fedora / Arch + WebKitGTK | [Tải từ Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest) |

> **Lưu ý:** Các file cài đặt cho **Windows (`.exe`)**, **macOS (`.dmg`)** và **Linux (`.tar.gz`)** được build tự động qua [GitHub Actions](https://github.com/Shinooz2High/Shinooz-Studio/actions) mỗi khi phát hành phiên bản mới (tag `v*`).

### Hướng dẫn cài đặt trên Windows
1. Tải tệp `Shinooz-Studio-Windows-x64.exe` từ [Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest).
2. Chạy trực tiếp tệp `.exe` (không cần cài đặt).
3. Nếu phần mềm driver gốc (`DeviceDriver.exe` / Attack Shark Driver) đang chạy, hãy đóng nó trước để tránh xung đột quyền truy cập USB HID.

### Hướng dẫn cài đặt trên macOS
1. Tải tệp `Shinooz-Studio-macOS-*.dmg` từ [Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest).
2. Mở tệp `.dmg` và kéo **Shinooz Studio.app** vào thư mục **Applications**.
3. Nếu macOS báo ứng dụng chưa được Apple công chứng (Gatekeeper), nhấn chuột phải vào app → chọn **Open** (hoặc chạy `xattr -cr "/Applications/Shinooz Studio.app"` trong Terminal).
4. **Cấp quyền cho macOS** (bắt buộc để giao tiếp USB HID & chạy Macro):
   - Mở **System Settings → Privacy & Security → Input Monitoring** → bật **Shinooz Studio** (để đọc/ghi USB HID).
   - Mở **System Settings → Privacy & Security → Accessibility** → bật **Shinooz Studio** (nếu sử dụng tính năng Macro Engine).

### Hướng dẫn cài đặt trên Linux
1. Tải tệp `Shinooz-Studio-Linux-x86_64.tar.gz` từ [Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest) và giải nén:
   ```bash
   tar -xzf Shinooz-Studio-Linux-x86_64.tar.gz
   cd Shinooz-Studio-Linux-x86_64
   ```
2. **Cấp quyền USB HID (udev rules)** — bắt buộc 1 lần duy nhất cho cả bản Desktop và bản Web (Chrome/Edge WebHID trên Linux):
   ```bash
   chmod +x install-udev.sh && ./install-udev.sh
   ```
   Sau đó rút cáp bàn phím và cắm lại.
3. Cài WebKitGTK (nếu chưa có trên Ubuntu/Debian) và chạy app:
   ```bash
   sudo apt install -y libwebkit2gtk-4.1-0 python3-gi gir1.2-webkit2-4.1
   ./shinooz-studio
   ```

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
python main.py --device aula-win60-he # Mở thẳng chế độ Aula WIN 60 HE (hoặc -pro / -max / -se)
python main.py --headless-port 8765   # Chỉ chạy HTTP API (dùng cho test)
```

### 3. Tự đóng gói ứng dụng
- **Trên Windows:**
  ```bash
  python build_exe.py
  # Xuất ra: dist/Shinooz Studio/shinooz-studio.exe
  ```
- **Trên macOS:**
  ```bash
  python3 build_macos.py
  # Xuất ra: dist/Shinooz Studio.app và dist/Shinooz-Studio-macOS-<arch>.dmg
  ```
- **Trên Linux:**
  ```bash
  sudo apt install -y libhidapi-dev libudev-dev
  python3 build_linux.py
  # Xuất ra: dist/Shinooz-Studio-Linux-<arch>.tar.gz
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
├── build_linux.py              # Script đóng gói Linux (.tar.gz)
├── linux/                      # udev rules & script cấp quyền USB HID cho Linux
├── requirements.txt            # Thư viện Python (Windows + macOS + Linux)
├── backend/
│   ├── hid_transport.py        # USB HID đa nền tảng (Win32 ctypes / macOS & Linux hidapi)
│   ├── ry5088_transport.py     # USB HID cho Attack Shark X82 Pro HE (Win32 / hidapi)
│   ├── aula_win60_transport.py # USB HID cho Aula WIN 60 HE / Pro / Max / SE (Win32 / hidapi)
│   ├── macro_engine.py         # Macro Engine (Win32 SendInput / macOS CoreGraphics)
│   ├── protocol.py             # Giao thức SONiX / Monka 3098 Pro v2
│   ├── ry5088_protocol.py      # Giao thức RY5088 / Hall Effect
│   ├── aula_win60_protocol.py  # Giao thức Aula WIN 60 HE (HED / Sayo / Magnet)
│   ├── config_store.py         # Lưu cấu hình + tự khởi động (Win / macOS / Linux XDG)
│   ├── app_icon.py             # Tạo icon .ico (Windows), .icns (macOS) & .png (Linux)
│   └── server.py               # Local HTTP API & static file server
├── frontend/                   # React + TypeScript + Vite + Tailwind CSS + WebHID
├── tests/                      # Pytest unit & API test suite
└── .github/workflows/          # CI/CD tự động test & build Windows + macOS + Linux + Web
```

---

## Giấy phép (License)

Dự án được phát hành theo giấy phép **MIT License** — xem chi tiết tại tệp [LICENSE](LICENSE).
