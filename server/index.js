import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { openDb } from './db.js';
import { makeMailer, explain } from './mail.js';
import { createApp } from './app.js';

// Chạy thật thì cấu hình phải đúng, sai là dừng ngay thay vì chạy thiếu an toàn
if (process.env.NODE_ENV === 'production') {
  const sai = !/^https:\/\/[^/]+\/?$/.test(process.env.PUBLIC_URL || '') ? 'PUBLIC_URL phải là địa chỉ https, ví dụ https://phovien.vn' : process.env.DEMO === '1' ? 'Đặt DEMO=0 để tắt hồ sơ mẫu.'
    : ['OPERATOR_NAME', 'CONTACT_EMAIL', 'ADMIN_EMAILS'].filter(k => !process.env[k]?.trim()).map(k => 'Thiếu ' + k + ' (xem .env.example).')[0] || '';
  if (sai) { console.error('Chưa chạy được:', sai); process.exit(1); }
}
fs.mkdirSync(new URL('../data', import.meta.url), { recursive: true });
// Khoá băm mã đăng nhập, giữ qua các lần khởi động để người đang chờ mã không phải xin lại
const KEY = new URL('../data/otp.key', import.meta.url);
if (!fs.existsSync(KEY)) fs.writeFileSync(KEY, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
const env = { ...process.env, OTP_SECRET: fs.readFileSync(KEY, 'utf8') }, port = Number(env.PORT || 3000), mailer = makeMailer(env);
const app = createApp({ db: openDb(fileURLToPath(new URL('../data/phovien.db', import.meta.url))), mailer, env });
// Chỉ mở ra ngoài khi đã gửi được email và có địa chỉ web thật; còn lại chỉ máy này truy cập được
const host = mailer.live ? env.HOST || (env.PUBLIC_URL ? undefined : '127.0.0.1') : '127.0.0.1';
app.listen(port, host, e => {
  if (e) { console.error(e.message); process.exit(1); }
  console.log(`Phố Viên đang chạy: http://localhost:${port}`);
  if (!mailer.live) console.log('Chưa có SMTP: mã xác thực sẽ in ra ngay tại đây. Chạy npm run mail để gửi về email thật.');
  else mailer.verify().then(() => console.log(`Gửi mã bằng ${env.SMTP_USER?.includes('@') ? env.SMTP_USER : env.MAIL_FROM || env.SMTP_HOST}: sẵn sàng.`), x => console.error('Chưa gửi được mã:', explain(x)));
});
