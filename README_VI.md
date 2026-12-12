# KINGMC / KINGSMP — Railway AFK Worker

Gói này dùng **Python (`main.py`) làm tiến trình quản lý** và **Mineflayer/Node.js (`bot.js`) làm Minecraft protocol client**. Đây là bot kết nối Minecraft Java độc lập, không phải Fabric mod và không chạy bên trong Legacy Launcher.

## Cấu hình theo Legacy Launcher

Mặc định gói được đặt cho tên nhân vật `botran` với `MC_AUTH=offline`. Cấu hình này chỉ đúng nếu hồ sơ Legacy Launcher của bạn là tài khoản offline/cracked và KingMC chấp nhận kiểu xác thực đó.

Nếu Legacy Launcher đang dùng tài khoản Microsoft premium, không dùng `offline`: đổi `MC_AUTH=microsoft`, đặt `MC_USERNAME` thành email Microsoft sở hữu Minecraft Java và hoàn tất Device Code. Mật khẩu `/login` của server vẫn là thông tin riêng, không phải mật khẩu Microsoft.

## Chức năng

- Kết nối `java.kingmc.vn:25565`, protocol `1.21.11`.
- Gửi lệnh xác thực KingMC `/login {password}` (mật khẩu lấy từ Railway Variable).
- Gửi lệnh chuyển mode `/server kingsmp`.
- Gửi `/home base`.
- Sau đó đứng yên; không farm, không đánh, không chat lặp, không fake input hoặc né anti-cheat.
- Khi server chủ động kick/từ chối, worker dừng bình thường và không tự kết nối lại.

**Điều kiện:** chỉ triển khai nếu Staff đã cho phép bot/tài khoản này. Không dùng để né giới hạn AFK hoặc anti-cheat. KingMC công bố IP Java tại Việt Nam là `java.kingmc.vn`; cần xác nhận lệnh `/server kingsmp` với Staff nếu server dùng cú pháp khác.

## A. Đưa source lên GitHub

1. Giải nén ZIP.
2. Tạo repository GitHub mới.
3. Upload toàn bộ file trong thư mục này lên repo.
4. Không upload `.env`, token, mật khẩu hoặc thư mục auth.

## B. Tạo Railway service

1. Railway → **New Project** → **Deploy from GitHub Repo** → chọn repo.
2. Railway nhận `Dockerfile` ở thư mục gốc; không cần đặt Build Command/Start Command thủ công.
3. Nếu chọn Microsoft auth, tạo Railway Volume mount tại `/data` để giữ cache. Với offline auth, Volume không bắt buộc.
4. Trong **Variables**, thêm các biến dưới đây.
5. Trong **Deploy → Restart Policy**, chọn `On Failure` với số lần retry hữu hạn. Bot bị kick sẽ thoát mã 0, không tự khởi động lại theo chính sách này.

### Railway Variables

| Key | Value |
|---|---|
| `MC_USERNAME` | `botran` |
| `MC_AUTH` | `offline` |
| `MC_HOST` | `java.kingmc.vn` |
| `MC_PORT` | `25565` |
| `MC_VERSION` | `1.21.11` |
| `SERVER_LOGIN_COMMAND` | `/login {password}` |
| `SERVER_PASSWORD` | Nhập mật khẩu KingMC trong Railway Variables, không đưa vào source |
| `SERVER_COMMAND` | `/server kingsmp` |
| `HOME_COMMAND` | `/home base` |
| `INITIAL_DELAY_MS` | `3000` |
| `LOGIN_DELAY_MS` | `7000` |
| `HOME_COMMAND_DELAY_MS` | `15000` |

`SERVER_PASSWORD` là mật khẩu xác thực bên trong server KingMC, không phải mật khẩu tài khoản Microsoft. Không ghi mật khẩu vào GitHub, `.env.example`, README hay source code. Gói đã che mật khẩu khỏi các dòng log thông thường.

Nếu KingMC dùng lệnh xác thực khác `/login`, chỉ thay `SERVER_LOGIN_COMMAND` theo hướng dẫn của Staff. Nếu `/server kingsmp` không hợp lệ, hỏi Staff lệnh chuyển mode chính xác rồi sửa `SERVER_COMMAND`.

## C. Đọc log

- `[ONLINE]`: bot đã xuất hiện trong lobby/thế giới.
- `[ACTION]`: bot đã gửi lệnh login / chuyển mode / về nhà.
- `[CHAT]`: phản hồi của server; dùng để xem lệnh có được chấp nhận không.
- `[AFK]`: bot đã gửi `/home base`; bot không gửi input di chuyển.
- `[KICKED]`: server kick; worker dừng và không tự reconnect.

Nếu `/home base` báo không có home, hãy tạo home trước bằng client bình thường hoặc nhờ Staff hướng dẫn. Worker không tự biết tọa độ base nếu lệnh home thất bại.

## Lưu ý kỹ thuật

- Mineflayer hiện hỗ trợ Minecraft Java 1.21.11; gói khóa phiên bản `4.36.0`.
- Node.js 24 được dùng trong Dockerfile.
- Server có thể bật xác thực offline, whitelist, queue hoặc plugin riêng. Nếu server yêu cầu tài khoản Microsoft premium thay vì offline profile, hãy chuyển sang Microsoft auth.
- Gói không xử lý captcha, không giả lập hoạt động để vượt AFK timer và không né kick/ban.
- Railway worker chạy liên tục có thể phát sinh chi phí theo mức sử dụng và gói tài khoản.
