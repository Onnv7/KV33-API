# Deploy KV33 bằng Docker

Hệ thống gồm 4 container: `mysql`, `api` (NestJS), `web` (Next.js) và `caddy`. Caddy nhận mọi truy cập ở cổng 80/443, chuyển `/api/*` sang API, phần còn lại sang web. Web gọi API qua đường dẫn tương đối `/api`, nên đổi IP hay tên miền không cần build lại.

## Yêu cầu VPS

- Ubuntu 22.04/24.04 (hoặc Linux khác chạy được Docker), RAM từ 2 GB (ít hơn thì bật swap, vì build web tốn RAM).
- Mở cổng 80 (và 443 nếu dùng tên miền). Không mở cổng 3306.

## Cài lần đầu

1. Cài Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER   # đăng xuất rồi đăng nhập lại
   ```
2. Lấy mã nguồn, hai repo đặt cạnh nhau:
   ```bash
   sudo mkdir -p /opt/kv33 && sudo chown $USER /opt/kv33 && cd /opt/kv33
   git clone -b <nhánh> https://github.com/Onnv7/KV33-API.git kv33-api
   git clone -b <nhánh> https://github.com/Onnv7/KV33-WEB.git kv33-web
   cd kv33-api/deploy
   ```
3. Tạo `.env` từ mẫu và điền:
   ```bash
   cp .env.example .env
   openssl rand -hex 32   # chạy 2 lần, dán vào 2 khoá JWT
   nano .env
   ```
   - `SITE_ADDRESS`: dùng IP thì để `:80`; dùng tên miền thì ghi tên miền, ví dụ `kv33.example.vn` (Caddy tự lấy chứng chỉ HTTPS, tên miền phải trỏ về IP VPS trước).
   - `PUBLIC_URL`: địa chỉ người dùng gõ vào trình duyệt, ví dụ `http://203.0.113.10` hoặc `https://kv33.example.vn`.
   - `DB_PASSWORD`: mật khẩu MySQL mạnh.
   - `DEFAULT_PASSWORD_ACCOUNT`: mật khẩu mặc định khi tạo hoặc đặt lại tài khoản. Phải trùng với giá trị lúc tạo file dữ liệu thì các tài khoản cán bộ mới đăng nhập được bằng mật khẩu mặc định.
4. Đặt file dữ liệu ban đầu (`kv33_db-real.sql`) vào thư mục `initdb/`. MySQL chỉ nạp file này **một lần**, lúc database còn trống:
   ```bash
   mkdir -p initdb
   # chép kv33_db-real.sql từ máy cá nhân lên, ví dụ:
   # scp "kv33_db-real.sql" user@IP:/opt/kv33/kv33-api/deploy/initdb/
   ```
5. Build và chạy:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.prod.yml logs -f api   # chờ "Nest application successfully started", Ctrl+C để thoát
   ```
6. Mở `PUBLIC_URL` trên trình duyệt, đăng nhập admin, vào phần cấu hình bot Zalo nhập lại token.
7. Sau khi chạy ổn, xoá file dữ liệu ban đầu khỏi VPS: `rm initdb/*.sql`.

## Cập nhật bản mới

Trên máy cá nhân: sửa code, commit, `git push` cả hai repo. Trên VPS:

```bash
cd /opt/kv33/kv33-api/deploy
./update.sh
```

`update.sh` sao lưu database vào `backups/`, kéo code mới của hai repo, build lại và khởi động lại những container có thay đổi. Dữ liệu MySQL và file tải lên nằm trong volume nên không mất. Cấu trúc bảng mới được API tự cập nhật khi khởi động.

## Sao lưu hằng ngày

```bash
chmod +x backup.sh update.sh
crontab -e
# thêm dòng (2 giờ sáng mỗi ngày, giữ 30 ngày):
0 2 * * * /opt/kv33/kv33-api/deploy/backup.sh
```

Nên chép thư mục `backups/` ra ngoài VPS định kỳ. File sao lưu chứa dữ liệu cơ sở và cán bộ, không gửi công khai.

## Lệnh thường dùng

| Việc | Lệnh |
|---|---|
| Xem trạng thái | `docker compose -f docker-compose.prod.yml ps` |
| Xem log API | `docker compose -f docker-compose.prod.yml logs -f --tail 100 api` |
| Khởi động lại API (sau khi sửa `.env`) | `docker compose -f docker-compose.prod.yml up -d api` |
| Nạp lại một bản sao lưu | `gunzip -c backups/<file>.sql.gz \| docker compose -f docker-compose.prod.yml exec -T mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD"'` |
| Import cơ sở từ Excel | `docker compose -f docker-compose.prod.yml cp <file>.xlsx api:/tmp/f.xlsx` rồi `docker compose -f docker-compose.prod.yml exec api node dist/scripts/import-facilities.js /tmp/f.xlsx --dry-run` (bỏ `--dry-run` để ghi) |

**Không** chạy `docker compose down -v`: cờ `-v` xoá luôn volume, mất toàn bộ database và file tải lên.

## Public ra Internet bằng Cloudflare Tunnel

Không cần mở cổng router, không cần IP tĩnh, HTTPS do Cloudflare cấp. Bắt buộc dùng HTTPS khi public vì cookie đăng nhập có cờ `secure`.

1. Có một tên miền và chuyển DNS của nó về Cloudflare (gói Free).
2. Cloudflare Zero Trust → Networks → Tunnels → Create a tunnel → chọn Cloudflared, đặt tên, chép **token**.
3. Trong tunnel, thêm Public Hostname: tên miền (ví dụ `kv33.example.vn`), Service `HTTP`, URL `caddy:80`.
4. Trong `.env`:
   ```
   SITE_ADDRESS=:80
   PUBLIC_URL=https://kv33.example.vn
   COMPOSE_PROFILES=tunnel
   TUNNEL_TOKEN=<token vừa chép>
   ```
5. `docker compose -f docker-compose.prod.yml up -d` rồi mở `https://kv33.example.vn`.

Khi đã dùng tunnel thì không cần mở cổng 80/443 trên firewall hay router.
