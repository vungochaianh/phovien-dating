// Lưu mã ứng dụng Microsoft: npm run microsoft. Kiểm tra với Microsoft, đúng thì mới lưu vào .env.
import fs from 'node:fs';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
const FILE = process.env.ENV_FILE || fileURLToPath(new URL('../.env', import.meta.url));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY }), lines = rl[Symbol.asyncIterator]();
let hide = false; const write = rl._writeToOutput?.bind(rl); if (write) rl._writeToOutput = s => { if (!hide) write(s); };
const ask = async (q, secret) => { process.stdout.write(q + '\n> '); hide = secret; const r = await lines.next(); hide = false; if (secret) console.log(); return r.done ? '' : r.value.trim(); };
const stop = m => { console.log(m + '\nChưa lưu gì cả. Chạy lại npm run microsoft để thử lại.'); process.exit(1); };
const guid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const id = await ask('1. Application (client) ID:', false); if (!guid.test(id)) stop('Đây chưa phải Client ID. Dạng đúng: 8 ký tự, rồi 4-4-4, rồi 12 ký tự.');
const secret = await ask('2. Client secret, cột Value (dán vào sẽ không hiện ra):', true);
if (!secret || /["\s]/.test(secret)) stop('Chưa nhận được Client secret.'); if (guid.test(secret)) stop('Đây là Secret ID. Cần chép cột Value ngay bên cạnh.');
console.log('Đang hỏi Microsoft...');
let e = {}; try { e = await (await fetch('https://login.microsoftonline.com/organizations/oauth2/v2.0/token', { method: 'POST', signal: AbortSignal.timeout(15e3), body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'refresh_token', refresh_token: 'thu', scope: 'openid' }) })).json(); } catch { stop('Không nối được tới Microsoft.'); }
const d = String(e.error_description || '');
if (/AADSTS(700016|90002)/.test(d)) stop('Microsoft không tìm thấy ứng dụng này. Kiểm tra Client ID, và mục Supported account types phải là nhiều tổ chức (Multiple Entra ID tenants).');
if (/AADSTS50194/.test(d)) stop('Ứng dụng đang chỉ cho một tổ chức. Đổi Supported account types sang nhiều tổ chức.');
if (e.error === 'invalid_client') stop('Client secret chưa đúng hoặc đã hết hạn: ' + d.slice(0, 120));
let text = fs.readFileSync(FILE, 'utf8');
for (const [k, v] of [['MS_CLIENT_ID', id], ['MS_CLIENT_SECRET', secret]]) { const line = `${k}="${v}"`, re = new RegExp(`^${k}=.*$`, 'm'); text = re.test(text) ? text.replace(re, () => line) : text.trimEnd() + '\n' + line + '\n'; }
fs.writeFileSync(FILE, text, { mode: 0o600 }); console.log('Đã lưu. Microsoft không báo lỗi với mã này.'); process.exit(0);
