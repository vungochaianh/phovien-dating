// Lưu API token Cloudflare để gửi mã từ tên miền riêng: npm run mail:domain
// Chỉ hỏi token, đăng nhập thử, đúng thì lưu vào .env (CF_API_TOKEN). Web vẫn dùng hộp thư cũ tới khi chuyển.
import fs from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { makeMailer, explain } from '../server/mail.js';
const FILE = process.env.ENV_FILE || fileURLToPath(new URL('../.env', import.meta.url)), Q = 'Dán API token của Cloudflare rồi Enter (sẽ không hiện ra): ';
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
let hide = false; const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = s => { if (!hide) write(s); };
rl.question(Q, async v => {
  hide = false; const token = v.trim(); console.log();
  if (!token || /["\s]/.test(token)) { console.log('Chưa nhận được token, chưa lưu gì. Chạy lại lệnh rồi dán token.'); process.exit(1); }
  try { await makeMailer({ SMTP_HOST: process.env.CF_SMTP_HOST || 'smtp.mx.cloudflare.net', SMTP_PORT: process.env.CF_SMTP_PORT || '465', SMTP_USER: 'api_token', SMTP_PASS: token }).verify(); }
  catch (x) { console.log(`Chưa được: ${explain(x)}\nChưa lưu gì cả.`); process.exit(1); }
  const text = fs.readFileSync(FILE, 'utf8'), line = `CF_API_TOKEN="${token}"`;
  fs.writeFileSync(FILE, /^CF_API_TOKEN=.*$/m.test(text) ? text.replace(/^CF_API_TOKEN=.*$/m, () => line) : text.trimEnd() + '\n' + line + '\n', { mode: 0o600 });
  console.log('Token đúng và đã lưu. Không cần nhập lại nữa.'); process.exit(0);
});
hide = true;
