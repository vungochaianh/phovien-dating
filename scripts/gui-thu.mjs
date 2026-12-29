// Gửi một thư mã mẫu bằng token đã lưu: node --env-file=.env scripts/gui-thu.mjs <email nhận> <địa chỉ gửi>
import crypto from 'node:crypto';
import { makeMailer, explain } from '../server/mail.js';
const [to, from] = process.argv.slice(2), e = process.env;
if (!to || !from || !e.CF_API_TOKEN) { console.log(to && from ? 'Chưa có token. Chạy npm run mail:domain trước.' : 'Thiếu email nhận hoặc địa chỉ gửi.'); process.exit(1); }
try { const r = await makeMailer({ SMTP_HOST: e.CF_SMTP_HOST || 'smtp.mx.cloudflare.net', SMTP_PORT: e.CF_SMTP_PORT || '465', SMTP_USER: 'api_token', SMTP_PASS: e.CF_API_TOKEN, MAIL_FROM: `Phố Viên <${from}>` }).sendCode(to, String(crypto.randomInt(1e5, 1e6))); console.log('Đã gửi:', r.response); }
catch (x) { console.log('Chưa gửi được:', explain(x)); process.exit(1); }
