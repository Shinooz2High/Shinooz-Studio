# Cài đặt Shinooz Studio (Windows & macOS)

Thư mục này chứa các tệp cài đặt **Shinooz Studio** đóng gói sẵn cho cả **Windows** và **macOS**.

| Hệ điều hành | Tệp cài đặt | Tải trực tiếp |
| :--- | :--- | :--- |
| **Windows (64-bit)** | `Shinooz-Studio-Windows-x64.exe` | [Tải xuống (.exe)](https://github.com/Shinooz2High/Shinooz-Studio/raw/main/install/Shinooz-Studio-Windows-x64.exe) |
| **macOS (Apple Silicon)** | `Shinooz-Studio-macOS-arm64.dmg` | [Tải xuống (.dmg)](https://github.com/Shinooz2High/Shinooz-Studio/raw/main/install/Shinooz-Studio-macOS-arm64.dmg) |

> Ngoài ra bạn luôn có thể tải các phiên bản mới nhất tại **[GitHub Releases](https://github.com/Shinooz2High/Shinooz-Studio/releases/latest)**.

## Hướng dẫn nhanh

### Windows
1. Tải `Shinooz-Studio-Windows-x64.exe` và mở trực tiếp (không cần cài đặt).
2. Tắt phần mềm driver hãng cũ (`DeviceDriver.exe` / Attack Shark Driver) nếu đang chạy để tránh xung đột USB HID.

### macOS
1. Tải `Shinooz-Studio-macOS-arm64.dmg`, mở ra và kéo **Shinooz Studio.app** vào thư mục **Applications**.
2. Nếu macOS hiện cảnh báo ứng dụng chưa công chứng, chuột phải → chọn **Open** (hoặc chạy `xattr -cr "/Applications/Shinooz Studio.app"` trong Terminal).
3. Vào **System Settings → Privacy & Security**:
   - Bật **Input Monitoring** cho **Shinooz Studio** (để kết nối USB HID bàn phím).
   - Bật **Accessibility** cho **Shinooz Studio** (nếu dùng Macro Engine).
