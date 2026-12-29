// Sao lưu database và ảnh khi web vẫn đang chạy, giữ 14 bản gần nhất trong data/backups.
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const DATA = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)), root = path.join(DATA, 'backups');
const src = path.join(DATA, 'phovien.db');
if (!fs.existsSync(src)) { console.error('Không thấy database:', src); process.exit(1); }
const dir = path.join(root, new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')), tmp = dir + '.tam';
fs.mkdirSync(tmp, { recursive: true });
const db = new DatabaseSync(src); db.exec('PRAGMA busy_timeout=10000'); db.prepare('VACUUM INTO ?').run(path.join(tmp, 'phovien.db')); db.close();
const copy = new DatabaseSync(path.join(tmp, 'phovien.db')), ok = copy.prepare('PRAGMA integrity_check').get().integrity_check, n = copy.prepare('SELECT COUNT(*) n FROM users WHERE demo=0').get().n; copy.close();
if (ok !== 'ok') { console.error('Bản sao bị lỗi:', ok); process.exit(1); }
if (fs.existsSync(path.join(DATA, 'photos'))) fs.cpSync(path.join(DATA, 'photos'), path.join(tmp, 'photos'), { recursive: true });
fs.renameSync(tmp, dir);
const old = fs.readdirSync(root).filter(d => /^\d{4}(-\d\d){5}$/.test(d)).sort().slice(0, -14);
for (const d of old) fs.rmSync(path.join(root, d), { recursive: true });
console.log(`Đã sao lưu ${n} tài khoản vào ${dir}`);
