import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';

export function openDb(file) {
  fs.mkdirSync(new URL('../data/photos', import.meta.url), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, school TEXT NOT NULL, profile TEXT NOT NULL DEFAULT '{}',
  photo TEXT, ready INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS otp(email TEXT PRIMARY KEY, hash TEXT NOT NULL, expires INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS hits(k TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hits_k ON hits(k, ts);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS swipes(a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  liked INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL, read_a INTEGER NOT NULL DEFAULT 0, read_b INTEGER NOT NULL DEFAULT 0, UNIQUE(a,b));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, mid TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE, sender TEXT NOT NULL,
  kind TEXT NOT NULL, body TEXT NOT NULL, status TEXT, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS msg_mid ON messages(mid, id);
CREATE TABLE IF NOT EXISTS blocks(a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(a,b));
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, reporter TEXT, target TEXT, target_email TEXT, reason TEXT, ts INTEGER);
CREATE TABLE IF NOT EXISTS tables(id TEXT PRIMARY KEY, host TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, subject TEXT NOT NULL, spot TEXT NOT NULL,
  at INTEGER NOT NULL, seats INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS seats(tid TEXT NOT NULL REFERENCES tables(id) ON DELETE CASCADE, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(tid,uid));
CREATE TABLE IF NOT EXISTS checkins(uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, spot TEXT NOT NULL, expires INTEGER NOT NULL);`);
  // cột và bảng thêm sau: database cũ tự nâng cấp khi mở
  const addCol = (t, c, def) => { if (!db.prepare(`PRAGMA table_info(${t})`).all().some(x => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
  addCol('users', 'agreed', 'TEXT'); addCol('users', 'agreed_at', 'INTEGER'); addCol('users', 'photos', 'TEXT'); // photos: JSON theo thứ tự, photo luôn là ảnh đầu
  addCol('reports', 'chat', 'TEXT'); addCol('reports', 'done', 'INTEGER'); addCol('reports', 'result', 'TEXT');
  db.exec(`CREATE TABLE IF NOT EXISTS bans(email TEXT PRIMARY KEY, reason TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS admin_log(id INTEGER PRIMARY KEY, admin TEXT NOT NULL, act TEXT NOT NULL, email TEXT, note TEXT, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS added(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, scope TEXT NOT NULL, key TEXT NOT NULL, name TEXT NOT NULL, uid TEXT REFERENCES users(id) ON DELETE SET NULL,
  ts INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0, UNIQUE(kind,scope,key));`);
  const cache = new Map();
  const q = sql => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
  return {
    all: (sql, ...a) => q(sql).all(...a), get: (sql, ...a) => q(sql).get(...a), run: (sql, ...a) => q(sql).run(...a),
    tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
  };
}
