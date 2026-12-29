# Đưa Phố Viên lên mạng

Web chạy trên một máy chủ thuê (VPS). Docker chạy web, Caddy tự lo HTTPS. Chỗ nào ghi `phovien.vn` và `1.2.3.4` thì thay bằng tên miền và địa chỉ IP của bạn.

Có hai cách: dùng Caddy như các bước dưới đây (`compose.yml`), hoặc chạy sau Cloudflare Tunnel có sẵn trên máy chủ (`compose.tunnel.yml`, web nghe ở `127.0.0.1:4180`, tự sao lưu mỗi 24 giờ). Với cách thứ hai, thêm `-f compose.tunnel.yml` vào mọi lệnh `docker compose`; nối tên miền bằng `sudo bash scripts/noi-ten-mien.sh phovien.vn`.

## Cần có trước

- **VPS** Ubuntu 24.04, 1 CPU, 2 GB RAM, 20 GB ổ cứng. Nên chọn máy đặt ở Việt Nam: để dữ liệu ở nước ngoài là chuyển dữ liệu xuyên biên giới, phải làm thêm hồ sơ.
- **Tên miền** của riêng bạn.
- **Hộp thư gửi mã**: đã cài bằng `npm run mail`.

Các dịch vụ chỉ chạy web tĩnh như GitHub Pages, hoặc loại xoá ổ đĩa mỗi lần khởi động lại, không dùng được vì web cần giữ database và ảnh.

## 1. Trỏ tên miền

Ở trang quản lý tên miền, tạo hai bản ghi rồi đợi vài phút tới vài giờ:

| Loại | Tên | Giá trị |
|---|---|---|
| A | `@` | `1.2.3.4` |
| A | `www` | `1.2.3.4` |

Kiểm tra trên máy bạn, phải ra đúng IP của VPS:

```powershell
nslookup phovien.vn
```

## 2. Tạo cấu hình (trên máy bạn)

Mở file `.env` và điền ba dòng (thiếu thì web không chịu chạy thật):

- `OPERATOR_NAME`: tên bạn, người chịu trách nhiệm web. Hiện công khai trong trang điều khoản.
- `CONTACT_EMAIL`: email để người dùng liên hệ. Hiện công khai, nên dùng hộp thư riêng cho web.
- `ADMIN_EMAILS`: email sinh viên được vào trang quản trị.

Mở PowerShell trong thư mục dự án:

```powershell
npm run prod -- phovien.vn
```

Lệnh này tạo `.env.production` và `Caddyfile`, lấy hộp thư từ `.env`, tắt hồ sơ mẫu. `.env.production` có mật khẩu gửi mail, đừng gửi cho ai.

## 3. Đóng gói và chép lên VPS (trên máy bạn)

```powershell
C:\Windows\System32\tar.exe -czf ..\phovien.tgz --exclude=node_modules --exclude=./data --exclude=./.env --exclude=./.git --exclude=./docs --exclude=./scripts/data .
```

```powershell
scp ..\phovien.tgz root@1.2.3.4:/root/
```

Chép xong thì xoá `phovien.tgz`, vì trong đó có mật khẩu gửi mail.

## 4. Cài và chạy (trên VPS)

Vào VPS:

```powershell
ssh root@1.2.3.4
```

Các lệnh dưới đây gõ trong VPS. Cài Docker và mở cổng, chỉ làm một lần:

```bash
apt update && apt -y upgrade
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

Chạy web:

```bash
mkdir -p /opt/phovien && cd /opt/phovien
tar -xzf /root/phovien.tgz && rm /root/phovien.tgz
chmod 600 .env.production
docker compose up -d --build
```

Xem đã chạy chưa:

```bash
docker compose ps
docker compose logs web --tail 20
```

Dòng `Gửi mã bằng ...: sẵn sàng.` nghĩa là hộp thư đã nối được. Sau đó mở `https://phovien.vn`.

## 5. Thử trước khi mời mọi người

1. Mở web bằng 4G trên điện thoại, địa chỉ phải có ổ khoá HTTPS.
2. Đăng nhập bằng một email Mỏ - Địa chất và một email Học viện Tài chính.
3. **Lấy mã trong Outlook**: email sinh viên hai trường dùng hệ thống của Microsoft. Mở ứng dụng Outlook hoặc https://outlook.office.com, đăng nhập email trường. Không thấy thư thì xem mục **Thư rác** (Junk Email) và tab **Khác** (Other).
4. Hai tài khoản thử thích nhau, nhắn tin, rủ hẹn, gửi ảnh.
5. Dùng một tài khoản thử báo cáo tài khoản kia, rồi vào `/quan-tri` khoá và mở khoá.
6. Khởi động lại VPS (`reboot`), web phải tự chạy lại và còn đủ dữ liệu.

## 6. Sao lưu mỗi ngày (trên VPS)

Chạy thử một lần:

```bash
cd /opt/phovien && docker compose exec -T web node scripts/backup.mjs
```

Đặt lịch 3 giờ sáng (theo giờ của VPS), giữ 14 bản gần nhất:

```bash
(crontab -l 2>/dev/null; echo "0 3 * * * cd /opt/phovien && docker compose exec -T web node scripts/backup.mjs >> /var/log/phovien-backup.log 2>&1") | crontab -
```

Bản sao nằm cùng VPS, nên VPS hỏng là mất hết. Mỗi tuần chép một lần về máy bạn:

```bash
docker compose cp web:/app/data/backups ./backups
```

```powershell
scp -r root@1.2.3.4:/opt/phovien/backups D:\sao-luu-phovien
```

Bản sao có email, ảnh và tin nhắn của sinh viên, hãy cất ở nơi chỉ bạn mở được và xoá bản cũ hơn 14 ngày, vì điều khoản đã hứa như vậy.

**Khôi phục**, thay `NGAY` bằng tên thư mục bản sao, ví dụ `2027-01-05-03-00-00`:

```bash
docker compose stop web
docker compose run --rm --no-deps web sh -c "test -f data/backups/NGAY/phovien.db && rm -f data/phovien.db-wal data/phovien.db-shm && cp data/backups/NGAY/phovien.db data/phovien.db && cp -r data/backups/NGAY/photos data/"
docker compose up -d
```

## 7. Cập nhật web

Sửa ở máy bạn, chạy `npm test`, làm lại bước 3, rồi trên VPS:

```bash
cd /opt/phovien && tar -xzf /root/phovien.tgz && rm /root/phovien.tgz && docker compose up -d --build
```

Dữ liệu nằm riêng nên không mất. **Đừng chạy `docker compose down -v`**, chữ `-v` xoá sạch database và ảnh.

## Quản trị

Đăng nhập bằng email trong `ADMIN_EMAILS`, rồi mở `https://phovien.vn/quan-tri` (có nút trong mục Mình). Ở đó xem báo cáo, khoá, mở khoá và xem nhật ký. Người khác mở trang này không thấy gì.

Bạn chỉ đọc được tin nhắn khi người báo cáo tự chọn gửi kèm. Nên xem báo cáo mỗi ngày.

Sửa điều khoản trong `server/terms.js`. Nếu thay đổi quan trọng thì đổi ngày ở `TERMS` và ở `TERMS_NOW` trong `public/js/app.js` cho giống nhau, mọi người sẽ được hỏi đồng ý lại.

Nếu lộ dữ liệu có thể gây hại cho người dùng: luật yêu cầu báo cơ quan chuyên trách bảo vệ dữ liệu cá nhân trong 72 giờ từ lúc phát hiện.

## Gửi mã từ tên miền riêng (Cloudflare)

Cần gói **Workers Paid** của Cloudflare: gói miễn phí chỉ gửi được tới địa chỉ đã xác minh trước. Gói trả phí gồm 3.000 thư mỗi tháng, sau đó 0,35 USD cho mỗi 1.000 thư. Tài khoản mới có giới hạn thư mỗi ngày, tăng dần.

1. Trong Cloudflare, vào **Email Service > Email Sending > Onboard Domain**, chọn tên miền của bạn. Cloudflare tự thêm bản ghi vào `cf-bounce`, không đổi phần nhận thư hiện có.
2. Tạo **API token** chỉ có quyền **Email Sending: Edit**. Ai có token này đều gửi được thư từ tên miền của bạn, đừng gửi cho ai.
3. Chạy `npm run mail:domain` trong thư mục dự án rồi dán token. Gửi thử: `node --env-file=.env scripts/gui-thu.mjs email-sinh-vien phovien@ten-mien-cua-ban`.
4. Thư tới được thì trong `.env` đặt `SMTP_HOST=smtp.mx.cloudflare.net`, `SMTP_PORT=465`, `SMTP_USER=api_token`, `SMTP_PASS` là token, `MAIL_FROM="Phố Viên <phovien@ten-mien-cua-ban>"`. Chạy `npm run prod -- phovien.vn`, rồi chép `.env.production` lên `~/phovien/` và chạy lại web.

## Khi có lỗi

| Thấy gì | Xem gì |
|---|---|
| Không mở được web, lỗi chứng chỉ | Tên miền chưa trỏ đúng IP, hoặc cổng 80/443 chưa mở. `docker compose logs caddy --tail 30` |
| `Chưa chạy được: ...` | Cấu hình sai, thông báo ghi rõ phải sửa gì trong `.env.production` |
| `Chưa gửi được mã: ...` | Mật khẩu ứng dụng đã bị xoá hoặc đổi. Một số VPS chặn cổng gửi mail 465: hỏi nhà cung cấp, hoặc thử `SMTP_PORT='587'` |
| Báo đã gửi mà không ai nhận | Xem Thư rác, và thư báo lỗi trong Gmail gửi mã |

Sửa `.env.production` xong thì chạy `docker compose up -d` để nhận cấu hình mới.

## Còn thiếu trước khi mở cho đông người

- **Nhờ người rành luật đọc điều khoản** trong `server/terms.js`. Bản này soạn theo tài liệu giới thiệu Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, chưa đối chiếu với nghị định hướng dẫn.
- **Hồ sơ đánh giá tác động xử lý dữ liệu**: luật yêu cầu gửi trong 60 ngày từ ngày đầu xử lý dữ liệu. Có miễn cho cơ sở nhỏ, nhưng không miễn nếu trực tiếp xử lý dữ liệu nhạy cảm, mà xu hướng tính dục được nêu làm ví dụ. Hỏi luật sư xem web này có phải làm không.
- **Hỏi ý kiến hai trường** về việc dùng tên trường.
- **Gmail gửi khoảng 500 thư mỗi ngày**, và thư từ Gmail cá nhân dễ bị trường giữ lại. Nên chuyển sang gửi từ tên miền riêng, xem mục dưới.
