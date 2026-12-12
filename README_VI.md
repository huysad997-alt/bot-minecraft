# KINGMC / KINGSMP — Railway AFK Worker

Gói này dùng **Python (`main.py`) làm tiến trình quản lý** và **Mineflayer/Node.js (`bot.js`) làm Minecraft protocol client**. Mineflayer là phần giao tiếp Minecraft; không phải Fabric mod và không chạy bên trong Legacy Launcher.

## Chức năng

- Đăng nhập Minecraft Java bằng Microsoft Device Code (không lưu mật khẩu Microsoft trong source).
- Kết nối `java.kingmc.vn:25565`, protocol `1.21.11`.
- Gửi lệnh chuyển mode (`SERVER_COMMAND`, mặc định `/server kingsmp`) rồi gửi `/home base`.
- Sau đó đứng yên; không farm, không đánh, không chat lặp, không fake input hoặc né anti-cheat.
- Khi server chủ động kick/từ chối, worker dừng bình thường và không tự kết nối lại. Sự cố mạng bất ngờ có thể được Railway khởi động lại nếu bật `ON_FAILURE`.

**Điều kiện:** chỉ triển khai nếu Staff đã cho phép tài khoản/bot này. Không dùng để né giới hạn AFK hoặc anti-cheat. Hãy xác nhận với Staff chính xác lệnh vào KingSMP; `/server kingsmp` là giá trị mặc định có thể thay đổi bằng Railway Variable.

## A. Đưa source lên GitHub

1. Giải nén ZIP.
2. Tạo repository GitHub mới, ví dụ `kingmc-railway-afk`.
3. Upload toàn bộ file trong thư mục này lên repo. Không upload `.env`, token hay thư mục auth.

## B. Tạo Railway service

1. Railway → **New Project** → **Deploy from GitHub Repo** → chọn repo.
2. Railway sẽ nhận `Dockerfile` ở thư mục gốc và build container. Không cần đặt Build Command/Start Command thủ công.
3. Trong service → **Settings / Volumes** → tạo Volume, mount tại `/data`.
4. Trong service → **Variables**, thêm các biến dưới đây.
5. Trong **Deploy → Restart Policy**, chọn `On Failure` với số lần retry hữu hạn (ví dụ 5). Bot đã bị kick sẽ thoát mã 0, không bị tự khởi động lại do chính sách này.

### Railway Variables cần thiết

| Key | Value |
|---|---|
| `MC_USERNAME` | Email tài khoản Microsoft có Minecraft Java |
| `MC_AUTH` | `microsoft` |
| `MC_HOST` | `java.kingmc.vn` |
| `MC_PORT` | `25565` |
| `MC_VERSION` | `1.21.11` |
| `AUTH_CACHE_DIR` | `/data/minecraft-auth` |
| `SERVER_COMMAND` | `/server kingsmp` (xác nhận lại với Staff) |
| `HOME_COMMAND` | `/home base` |
| `INITIAL_DELAY_MS` | `3000` |
| `SERVER_COMMAND_DELAY_MS` | `8000` |
| `HOME_COMMAND_DELAY_MS` | `15000` |

Không đặt `MC_USERNAME` là mật khẩu. Không có biến mật khẩu Microsoft.

### Nếu KingMC yêu cầu mật khẩu `/login` riêng

Chỉ khi Staff/server yêu cầu xác thực bằng lệnh chat riêng, thêm:

- `SERVER_LOGIN_COMMAND` = `/login {password}`
- `SERVER_PASSWORD` = mật khẩu riêng của server
- `LOGIN_DELAY_MS` = `5000`

`SERVER_PASSWORD` chỉ nhập trong Railway Variables; tuyệt đối không gửi vào chat, không đặt trong GitHub và không ghi trực tiếp vào source. Nếu server không yêu cầu `/login`, bỏ cả hai biến.

## C. Xác thực Microsoft lần đầu

1. Deploy service và mở **Deployments → View Logs**.
2. Lúc Mineflayer cần đăng nhập lần đầu, log sẽ hiện hướng dẫn Microsoft Device Code (đường dẫn và mã ngắn).
3. Mở `https://www.microsoft.com/link` trên trình duyệt của bạn, nhập mã, đăng nhập tài khoản sở hữu Minecraft Java và chấp thuận.
4. Quay lại Railway Logs. Khi xác thực thành công, bot sẽ tiếp tục vào server.
5. Vì `AUTH_CACHE_DIR=/data/minecraft-auth` nằm trên Volume `/data`, cache xác thực được giữ qua lần restart/deploy bình thường. Không chia sẻ hoặc tải thư mục này cho người khác.

Nếu mã hết hạn, kiểm tra log và restart service để tạo mã mới.

## D. Đọc log

- `[ONLINE]`: bot đã xuất hiện trong lobby/thế giới.
- `[ACTION]`: đã gửi lệnh login / chuyển mode / về nhà.
- `[CHAT]`: phản hồi server; đọc để xác định lệnh có được chấp nhận hay không.
- `[AFK]`: đã gửi `/home base`; worker không gửi input di chuyển.
- `[KICKED]`: server kick; worker dừng, không tự reconnect.

Nếu `/server kingsmp` không hợp lệ, sửa `SERVER_COMMAND` theo cú pháp Staff cung cấp. Nếu `/home base` báo không có home, phải tạo home trước trong client bình thường hoặc nhờ Staff hướng dẫn. Worker không thể tự biết tọa độ base nếu lệnh home thất bại.

## Lưu ý kỹ thuật

- Mineflayer 4.35.0+ hỗ trợ Minecraft 1.21.11; gói khóa 4.36.0.
- Server có thể áp dụng giới hạn AFK, xác thực phụ, queue, captcha, hoặc plugin riêng. Gói này không xử lý captcha, không giả lập hoạt động để vượt AFK timer, không né kick/ban.
- Railway Volume cần mount tại `/data`; nếu không có volume, cache Microsoft có thể mất khi container được tạo lại.
- Dịch vụ Railway chạy liên tục có thể phát sinh phí theo mức sử dụng và gói tài khoản.
