// Nối Phố Viên với hộp thư gửi mã: npm run mail
// Đăng nhập thử, gửi một thư mẫu, rồi mới lưu vào .env. Mật khẩu chỉ nằm trong .env ở máy này.
import crypto from 'node:crypto';
import fs from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { makeMailer, explain } from '../server/mail.js';

const FILE = process.env.ENV_FILE || fileURLToPath(new URL('../.env', import.meta.url));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY }), lines = rl[Symbol.asyncIterator]();
let hide = false, now = ''; const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = s => { if (!hide || /^[\r\n]+$/.test(s)) write(s); else if (s.startsWith(now)) write(now); }; // không hiện mật khẩu khi gõ
const ask = async (q, secret) => { now = q; if (rl.closed) process.stdout.write(q); else { rl.setPrompt(q); rl.prompt(); } hide = !!secret; const r = await lines.next(); hide = false; if (r.done) process.exit(1); return r.value.trim(); };
const isMail = s => /^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+$/.test(s);

console.log('\nCài hộp thư gửi mã xác thực\n');
let user; for (;;) {
  user = await ask('1. Gmail dùng để GỬI mã: ');
  if (!isMail(user)) console.log('  Đây chưa phải địa chỉ email. Dạng đúng: ten@gmail.com');
  else if (/@(student\.humg|std\.aof)\.edu\.vn$/i.test(user)) console.log('  Đây là email sinh viên, để dành cho câu 3. Ở đây điền Gmail chuyên gửi mã.');
  else break;
}
const gmail = /@(gmail|googlemail)\.com$/i.test(user);
let host = 'smtp.gmail.com', port = '465';
if (gmail) console.log('\n  Gmail cần "Mật khẩu ứng dụng" gồm 16 chữ cái, không phải mật khẩu Gmail thường.\n  Tạo tại: https://myaccount.google.com/apppasswords (phải bật Xác minh 2 bước trước)\n');
else { host = await ask('Máy chủ SMTP (hộp thư Google của trường hay công ty thì để trống): ') || host; port = await ask('Cổng (để trống = 465): ') || port; }
let pass = await ask('2. Mật khẩu ứng dụng (dán vào sẽ không hiện ra): ', true); console.log();
if (host === 'smtp.gmail.com') pass = pass.replace(/\s/g, '');
if (!pass || /["\r\n]/.test(pass)) { console.log('Mật khẩu trống hoặc có dấu nháy kép, chưa lưu gì cả.'); process.exit(1); }

const set = { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASS: pass, MAIL_FROM: `Phố Viên <${user}>` }, mailer = makeMailer(set);
try {
  console.log('Đang đăng nhập thử...'); await mailer.verify(); console.log('Đăng nhập được.');
  let to; console.log(); while (!isMail(to = await ask('3. Email sinh viên để NHẬN thư thử: ') || user)) console.log('  Địa chỉ này chưa đúng.');
  await mailer.sendCode(to, String(crypto.randomInt(1e5, 1e6))); console.log(`Đã gửi thư mẫu tới ${to} (mã trong thư này chỉ để thử). Mở hộp thư xem, nhớ xem cả mục Thư rác.`);
} catch (x) { console.log(`\nChưa được: ${explain(x)}\nChưa lưu gì cả. Chạy lại lệnh này để thử lại.`); process.exit(1); }

let text = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : fs.readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
for (const [k, v] of Object.entries(set)) { const line = `${k}="${v}"`, re = new RegExp(`^${k}=.*$`, 'm'); text = re.test(text) ? text.replace(re, () => line) : text.trimEnd() + '\n' + line + '\n'; }
fs.writeFileSync(FILE, text, { mode: 0o600 });
console.log('\nĐã lưu vào .env. Tắt máy chủ rồi chạy lại (npm start) là mã được gửi về email thật.\n'); process.exit(0);
