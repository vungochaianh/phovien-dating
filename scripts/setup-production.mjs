// Tạo .env.production và Caddyfile từ tên miền: npm run prod -- phovien.vn
// Hộp thư gửi mã lấy từ .env (đã cài bằng npm run mail). Không gửi gì lên mạng.
import fs from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
const ROOT = process.env.ROOT_DIR || fileURLToPath(new URL('..', import.meta.url)), at = f => ROOT + '/' + f;
const stop = m => { console.error(m); process.exit(1); };
const domain = (process.argv[2] || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)) stop('Cần tên miền, ví dụ: npm run prod -- phovien.vn');
const e = fs.existsSync(at('.env')) ? parseEnv(fs.readFileSync(at('.env'), 'utf8')) : {};
if (!e.SMTP_HOST || !e.SMTP_PASS) stop('Chưa có hộp thư gửi mã. Chạy npm run mail trước.');
for (const [k, m] of [['OPERATOR_NAME', 'tên người chịu trách nhiệm web, hiện trong điều khoản'], ['CONTACT_EMAIL', 'email để người dùng liên hệ, hiện trong điều khoản'], ['ADMIN_EMAILS', 'email sinh viên được vào trang quản trị']]) if (!e[k]?.trim()) stop(`Thiếu ${k} trong .env: ${m}.`);
const q = v => { if (/['\r\n]/.test(v)) stop('Giá trị trong .env có dấu nháy đơn, không dùng được.'); return `'${v}'`; };
const env = { NODE_ENV: 'production', PORT: '3000', PUBLIC_URL: 'https://' + domain, TRUST_PROXY: '1', DEMO: '0',
  OPERATOR_NAME: e.OPERATOR_NAME, CONTACT_EMAIL: e.CONTACT_EMAIL, ADMIN_EMAILS: e.ADMIN_EMAILS,
  SMTP_HOST: e.SMTP_HOST, SMTP_PORT: e.SMTP_PORT || '465', SMTP_USER: e.SMTP_USER || '', SMTP_PASS: e.SMTP_PASS, MAIL_FROM: e.MAIL_FROM || e.SMTP_USER || '',
  MS_CLIENT_ID: e.MS_CLIENT_ID || '', MS_CLIENT_SECRET: e.MS_CLIENT_SECRET || '',
  HUMG_DOMAINS: e.HUMG_DOMAINS || 'student.humg.edu.vn', AOF_DOMAINS: e.AOF_DOMAINS || 'std.aof.edu.vn,aof.edu.vn' };
fs.writeFileSync(at('.env.production'), '# Có mật khẩu gửi mail. KHÔNG chia sẻ file này.\n' + Object.entries(env).map(([k, v]) => `${k}=${q(v)}`).join('\n') + '\n', { mode: 0o600 });
fs.writeFileSync(at('Caddyfile'), `${domain} {
	@nen not path /api/events
	encode @nen zstd gzip
	request_body {
		max_size 1MB
	}
	reverse_proxy web:3000
}

www.${domain} {
	redir https://${domain}{uri} permanent
}
`);
console.log(`Đã tạo .env.production và Caddyfile cho https://${domain}. Bước tiếp theo xem HUONG-DAN-LEN-MANG.md`);
