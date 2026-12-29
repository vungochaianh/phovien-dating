import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUBJECT_NAMES, cleanName, parseEmail, cleanProfile, common, suits, ageOf } from './logic.js';
import { makeMicrosoft } from './microsoft.js';
import { explain } from './mail.js';
import { TERMS, termsPage } from './terms.js';
import { demoUsers, demoTables, REPLIES } from './demo.js';
import { SCHOOLS, GOALS, MAJORS } from '../public/js/catalog.js';
import { gaps, TOTAL } from '../public/js/day.js';
import { known, same } from '../public/js/tim.js';
import { STICKERS, isSticker } from '../public/js/nhan.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MIN = 6e4, HOUR = 36e5, DAY = 24 * HOUR;
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/map.json'), 'utf8'));
const spotIds = new Set(map.spots.map(s => s.id));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

export function createApp({ db, mailer, env = {}, msFetch }) {
  const app = express(), secret = env.OTP_SECRET || crypto.randomBytes(32), demo = env.DEMO === '1';
  const secure = (env.PUBLIC_URL || '').startsWith('https://');
  const domains = {
    humg: (env.HUMG_DOMAINS || 'student.humg.edu.vn').split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
    aof: (env.AOF_DOMAINS || 'std.aof.edu.vn,aof.edu.vn').split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
  };
  const admins = new Set((env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
  if (env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // ---------- dữ liệu mẫu ----------
  if (demo) db.tx(() => {
    for (const u of demoUsers()) db.run('INSERT INTO users(id,email,school,profile,ready,demo,created) VALUES(?,?,?,?,1,1,?) ON CONFLICT(id) DO UPDATE SET profile=excluded.profile', u.id, u.email, u.school, JSON.stringify(u.profile), Date.now());
    db.run("DELETE FROM tables WHERE id LIKE 'demo-%'");
    demoTables.forEach(([host, subject, spot, d, h, seats, note], i) => {
      const vn = new Date(Date.now() + 7 * HOUR + d * DAY); vn.setUTCHours(h, 0, 0, 0);
      db.run('INSERT INTO tables VALUES(?,?,?,?,?,?,?)', 'demo-t' + i, host, subject, spot, vn.getTime() - 7 * HOUR, seats, note);
      db.run('INSERT INTO seats VALUES(?,?)', 'demo-t' + i, host);
    });
  });
  else db.run('DELETE FROM users WHERE demo=1');

  // ---------- dọn dữ liệu hết hạn (đúng như đã hứa trong điều khoản) ----------
  const clean = () => {
    const now = Date.now();
    db.run('DELETE FROM otp WHERE expires<?', now); db.run('DELETE FROM sessions WHERE expires<?', now); db.run('DELETE FROM hits WHERE ts<?', now - DAY); db.run('DELETE FROM checkins WHERE expires<?', now);
    db.run('DELETE FROM users WHERE agreed IS NULL AND ready=0 AND created<?', now - 7 * DAY);
    db.run('DELETE FROM reports WHERE done<?', now - 365 * DAY); db.run('DELETE FROM admin_log WHERE ts<?', now - 730 * DAY);
  };
  clean(); setInterval(clean, DAY).unref();

  // ---------- tiện ích ----------
  const fail = (res, code, error) => res.status(code).json({ error });
  const user = id => { const u = db.get('SELECT *, EXISTS(SELECT 1 FROM bans WHERE bans.email=users.email) banned FROM users WHERE id=?', id); return u && { ...u, profile: JSON.parse(u.profile) }; };
  const names = u => u.photos ? JSON.parse(u.photos) : u.photo ? [u.photo] : [], pics = u => names(u).map(n => '/api/photo/' + n);
  const setNames = (id, l) => db.run('UPDATE users SET photos=?, photo=? WHERE id=?', JSON.stringify(l), l[0] || null, id);
  const card = u => { // chỉ những gì người khác được thấy: không email, không ngày sinh
    const p = u.profile;
    return { id: u.id, school: u.school, demo: !!u.demo, photo: pics(u)[0] || null, photos: pics(u), name: p.name, age: ageOf(p.birth), gender: p.gender, major: p.major, spec: p.spec || '', year: p.year, goal: p.goal, subjects: p.subjects, hobbies: p.hobbies, spots: p.spots, free: p.free, bio: p.bio, prompt: p.prompt, answer: p.answer };
  };
  const added = school => {
    const o = { subjects: [], majors: [], specs: {} };
    for (const r of db.all('SELECT kind,scope,name FROM added WHERE gone=0 ORDER BY name')) {
      if (r.kind === 'subject') o.subjects.push(r.name); else if (r.kind === 'major' && r.scope === school) o.majors.push(r.name);
      else if (r.kind === 'spec' && r.scope.startsWith(school + '|')) (o.specs[r.scope.slice(school.length + 1)] ||= []).push(r.name);
    }
    return o;
  };
  const mine = u => ({ id: u.id, email: u.email, school: u.school, ready: !!u.ready, agreed: u.agreed === TERMS, admin: admins.has(u.email), hidden: !!u.hidden, photo: pics(u)[0] || null, photos: pics(u), profile: u.profile });
  const banned = id => !!db.get('SELECT 1 FROM users JOIN bans USING(email) WHERE id=?', id);
  const blocked = (a, b) => banned(a) || banned(b) || !!db.get('SELECT 1 FROM blocks WHERE (a=? AND b=?) OR (a=? AND b=?)', a, b, b, a);
  const limit = (k, max, span) => { // true = vượt mức
    const now = Date.now(); db.run('DELETE FROM hits WHERE ts<?', now - DAY);
    if (db.get('SELECT COUNT(*) n FROM hits WHERE k=? AND ts>?', k, now - span).n >= max) return true;
    db.run('INSERT INTO hits VALUES(?,?)', k, now); return false;
  };
  const streams = new Map();
  const push = (uid, type, data) => streams.get(uid)?.forEach(r => r.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`));
  const dropPhoto = name => name && fs.rm(path.join(ROOT, 'data/photos', name), { force: true }, () => {});

  // ---------- bảo vệ ----------
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" });
    if (secure && req.get('x-forwarded-proto') === 'http') return res.redirect(308, env.PUBLIC_URL.replace(/\/$/, '') + req.originalUrl);
    if (secure) res.set('Strict-Transport-Security', 'max-age=31536000');
    if (!['GET', 'HEAD'].includes(req.method)) {
      const o = req.get('origin');
      if (o && o !== env.PUBLIC_URL?.replace(/\/$/, '') && new URL(o === 'null' ? 'http://x.invalid' : o).host !== req.get('host')) return fail(res, 403, 'Yêu cầu bị từ chối.');
    }
    next();
  });
  const api = express.Router();
  app.use('/api', api);
  api.use((_, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(express.json({ limit: '32kb' }));

  // ---------- đăng nhập bằng mã email ----------
  const COOKIE = 'pv_session';
  const setCookie = (res, v, age) => res.cookie(COOKIE, v, { httpOnly: true, sameSite: 'lax', secure, maxAge: age, path: '/' });
  const token = req => /(?:^|;\s*)pv_session=([A-Za-z0-9_-]+)/.exec(req.get('cookie') || '')?.[1];
  const otpHash = (email, code) => crypto.createHmac('sha256', secret).update(email + ':' + code).digest('hex');

  const held = new Map(); // mã đang chờ, chỉ giữ trong bộ nhớ
  api.post('/auth/request', async (req, res) => {
    const e = parseEmail(req.body?.email, domains);
    if (!e) return fail(res, 400, 'Chỉ nhận email sinh viên: @' + [...domains.humg, ...domains.aof].join(', @'));
    if (limit('ip:' + req.ip, 120, HOUR)) return fail(res, 429, 'Mạng này xin mã quá nhiều lần. Thử lại sau ít phút.'); // rộng tay vì cả trường chung một Wi-Fi
    if (limit('otp1:' + e.email, 1, MIN)) return fail(res, 429, 'Vừa gửi mã rồi, đợi 1 phút để gửi lại nhé.');
    if (limit('otp:' + e.email, 6, HOUR)) return fail(res, 429, 'Email này xin mã quá nhiều lần. Thử lại sau 1 giờ.');
    // Thư tới trường chậm vài phút nên người ta hay xin lại: mã còn hạn thì gửi lại đúng mã đó, thư nào tới trước cũng dùng được
    const now = Date.now(), row = db.get('SELECT * FROM otp WHERE email=?', e.email), old = held.get(e.email);
    const same = row && old && row.expires > now && row.attempts < 5 && row.hash === otpHash(e.email, old), code = same ? old : String(crypto.randomInt(0, 1e6)).padStart(6, '0');
    try { const r = await mailer.sendCode(e.email, code); if (r?.response) console.log(`${new Date().toISOString()} Đã chuyển thư cho máy chủ gửi, tới ${e.email.slice(0, 3)}***@${e.email.split('@')[1]}: ${r.response}`); } catch (x) { console.error('Lỗi gửi mail:', explain(x)); return fail(res, 502, 'Chưa gửi được email. Thử lại sau ít phút.'); }
    db.run('INSERT INTO otp VALUES(?,?,?,0) ON CONFLICT(email) DO UPDATE SET hash=excluded.hash, expires=excluded.expires' + (same ? '' : ', attempts=0'), e.email, otpHash(e.email, code), Date.now() + 30 * MIN);
    held.delete(e.email); held.set(e.email, code); if (held.size > 2000) held.delete(held.keys().next().value);
    res.json({ email: e.email, school: e.school, live: mailer.live });
  });

  const LOCKED = 'Tài khoản này đã bị khoá vì vi phạm quy định.' + (env.CONTACT_EMAIL ? ` Muốn xem xét lại, viết tới ${env.CONTACT_EMAIL}.` : '');
  const signIn = (res, e) => { // e đã được xác thực; trả về id, hoặc null nếu bị khoá
    if (db.get('SELECT 1 FROM bans WHERE email=?', e.email)) return null;
    let u = db.get('SELECT id FROM users WHERE email=?', e.email);
    if (!u) { u = { id: crypto.randomUUID() }; db.run('INSERT INTO users(id,email,school,created) VALUES(?,?,?,?)', u.id, e.email, e.school, Date.now()); }
    const t = crypto.randomBytes(32).toString('base64url');
    db.run('DELETE FROM sessions WHERE expires<?', Date.now());
    db.run('INSERT INTO sessions VALUES(?,?,?)', sha(t), u.id, Date.now() + 30 * DAY);
    setCookie(res, t, 30 * DAY); return u.id;
  };

  // ---------- đăng nhập bằng tài khoản Microsoft của trường ----------
  const ms = makeMicrosoft(env, { fetch: msFetch, parse: x => parseEmail(x, domains) }), MS = 'pv_ms', msPath = { path: '/api/auth/microsoft', httpOnly: true, sameSite: 'lax', secure };
  const WHY = { hethan: 'Phiên đăng nhập đã hết hạn, bấm lại giúp mình nhé.', huy: 'Bạn chưa đăng nhập xong.', chuachophep: 'Trường chưa cho phép đăng nhập vào Phố Viên bằng tài khoản này.', khacturong: 'Tài khoản này không phải tài khoản sinh viên Mỏ - Địa chất hoặc Học viện Tài chính.', loi: 'Chưa đăng nhập được với Microsoft. Thử lại sau ít phút.', khoa: LOCKED };
  api.get('/auth/options', (req, res) => res.json({ microsoft: !!ms, domains, error: Object.hasOwn(WHY, String(req.query.loi)) ? WHY[req.query.loi] : '' }));
  api.get('/auth/microsoft', (req, res) => {
    if (!ms) return res.redirect('/');
    if (limit('ms:' + req.ip, 300, HOUR)) return res.redirect('/?loi=loi');
    const { key, url } = ms.start(); res.cookie(MS, key, { ...msPath, maxAge: 10 * MIN }).redirect(url);
  });
  api.get('/auth/microsoft/xong', async (req, res) => {
    const key = /(?:^|;\s*)pv_ms=([A-Za-z0-9_-]+)/.exec(req.get('cookie') || '')?.[1]; res.clearCookie(MS, msPath);
    if (!ms) return res.redirect('/');
    try { res.redirect(signIn(res, await ms.finish(key, req.query)) ? '/' : '/?loi=khoa'); }
    catch (x) { if (!['huy', 'hethan', 'khacturong'].includes(x.why)) console.error('Đăng nhập Microsoft:', x.message); res.redirect('/?loi=' + (x.why || 'loi')); }
  });

  api.post('/auth/verify', (req, res) => {
    const e = parseEmail(req.body?.email, domains), code = String(req.body?.code || '').replace(/\D/g, '');
    const row = e && db.get('SELECT * FROM otp WHERE email=?', e.email);
    if (!row || row.expires < Date.now()) return fail(res, 400, 'Mã đã hết hạn. Hãy xin mã mới.');
    if (row.attempts >= 5) return fail(res, 429, 'Nhập sai quá 5 lần. Hãy xin mã mới.');
    db.run('UPDATE otp SET attempts=attempts+1 WHERE email=?', e.email);
    if (!crypto.timingSafeEqual(Buffer.from(row.hash), Buffer.from(otpHash(e.email, code)))) return fail(res, 400, `Mã chưa đúng, còn ${4 - row.attempts} lần thử.`);
    db.run('DELETE FROM otp WHERE email=?', e.email); held.delete(e.email);
    const u = signIn(res, e);
    if (!u) return fail(res, 403, LOCKED);
    res.json({ me: mine(user(u)) });
  });

  // số bạn đang ngồi ở từng quán: chỉ là con số, không kèm tên
  api.get('/spots', (_, res) => {
    const now = Date.now(), love = {};
    for (const { profile } of db.all('SELECT profile FROM users WHERE ready=1 AND hidden=0 AND demo=0 AND email NOT IN (SELECT email FROM bans)')) for (const s of JSON.parse(profile).spots || []) love[s] = (love[s] || 0) + 1;
    res.json({ now: Object.fromEntries(db.all('SELECT spot, COUNT(*) n FROM checkins WHERE expires>? GROUP BY spot', now).map(r => [r.spot, r.n])), love });
  });

  api.use((req, res, next) => {
    const t = token(req), s = t && db.get('SELECT uid FROM sessions WHERE hash=? AND expires>?', sha(t), Date.now());
    req.me = s && user(s.uid);
    if (!req.me) return fail(res, 401, 'Bạn cần đăng nhập.');
    next();
  });
  api.post('/auth/logout', (req, res) => { db.run('DELETE FROM sessions WHERE hash=?', sha(token(req))); setCookie(res, '', 0); res.json({}); });

  // ---------- hồ sơ ----------
  api.get('/me', (req, res) => res.json({ me: mine(req.me), checkin: db.get('SELECT spot, expires FROM checkins WHERE uid=? AND expires>?', req.me.id, Date.now()) || null }));
  api.post('/me/agree', (req, res) => {
    const b = req.body || {};
    if (b.version !== TERMS) return fail(res, 409, 'Điều khoản vừa được cập nhật, tải lại trang giúp mình nhé.');
    if (b.terms !== true || b.data !== true || b.private !== true) return fail(res, 400, 'Cần đồng ý cả ba mục thì mới dùng Phố Viên được.');
    db.run('UPDATE users SET agreed=?, agreed_at=? WHERE id=?', TERMS, Date.now(), req.me.id);
    res.json({ me: mine(user(req.me.id)) });
  });
  api.delete('/me', (req, res) => {
    if (req.body?.confirm !== 'XOA') return fail(res, 400, 'Thiếu xác nhận.');
    names(req.me).forEach(dropPhoto);
    const mates = db.all('SELECT a,b FROM matches WHERE a=? OR b=?', req.me.id, req.me.id);
    db.run('DELETE FROM users WHERE id=?', req.me.id);
    streams.get(req.me.id)?.forEach(r => r.end());
    mates.forEach(m => push(m.a === req.me.id ? m.b : m.a, 'refresh', {}));
    setCookie(res, '', 0); res.json({});
  });

  // ---------- quản trị: chỉ email trong ADMIN_EMAILS; người khác thấy như không có đường dẫn này ----------
  const adm = express.Router();
  api.use('/admin', (req, res, next) => admins.has(req.me.email) ? next() : fail(res, 404, 'Không có đường dẫn này.'), adm);
  const note = (req, act, email, text) => db.run('INSERT INTO admin_log(admin,act,email,note,ts) VALUES(?,?,?,?,?)', req.me.email, act, email, text || '', Date.now());
  const board = () => {
    const reports = db.all('SELECT * FROM reports ORDER BY done IS NOT NULL, ts DESC LIMIT 200').map(r => {
      const u = user(r.target);
      return { id: r.id, ts: r.ts, reason: r.reason, email: r.target_email, chat: r.chat ? JSON.parse(r.chat) : null, done: r.done, result: r.result, total: db.get('SELECT COUNT(DISTINCT reporter) n FROM reports WHERE target_email=?', r.target_email).n,
        banned: !!db.get('SELECT 1 FROM bans WHERE email=?', r.target_email), person: u?.ready ? card(u) : null };
    });
    return { reports, open: db.get('SELECT COUNT(*) n FROM reports WHERE done IS NULL').n, bans: db.all('SELECT * FROM bans ORDER BY ts DESC'), added: db.all('SELECT a.id,a.kind,a.scope,a.name,a.ts,u.email FROM added a LEFT JOIN users u ON u.id=a.uid WHERE a.gone=0 ORDER BY a.ts DESC'), log: db.all('SELECT * FROM admin_log ORDER BY id DESC LIMIT 50') };
  };
  adm.get('/', (_, res) => res.json(board()));
  adm.post('/reports/:id/dismiss', (req, res) => {
    const r = db.get('SELECT * FROM reports WHERE id=? AND done IS NULL', Number(req.params.id) || 0);
    if (!r) return fail(res, 404, 'Báo cáo này đã xử lý rồi.');
    db.run("UPDATE reports SET done=?, result='Không vi phạm' WHERE id=?", Date.now(), r.id); note(req, 'Bỏ qua báo cáo', r.target_email, r.reason);
    res.json(board());
  });
  adm.post('/ban', (req, res) => {
    const e = parseEmail(req.body?.email, domains), reason = String(req.body?.reason || '').trim().slice(0, 200);
    if (!e) return fail(res, 400, 'Nhập đúng email sinh viên cần khoá.');
    if (!reason) return fail(res, 400, 'Ghi lý do khoá.');
    if (admins.has(e.email)) return fail(res, 400, 'Không khoá được tài khoản quản trị.');
    if (db.get('SELECT 1 FROM bans WHERE email=?', e.email)) return fail(res, 400, 'Tài khoản này đang bị khoá rồi.');
    const u = db.get('SELECT id FROM users WHERE email=?', e.email), id = u?.id || '';
    db.tx(() => {
      db.run('INSERT INTO bans VALUES(?,?,?)', e.email, reason, Date.now());
      db.run('DELETE FROM sessions WHERE uid=?', id); db.run('DELETE FROM otp WHERE email=?', e.email); db.run('DELETE FROM checkins WHERE uid=?', id);
      db.run("UPDATE reports SET done=?, result='Đã khoá' WHERE target_email=? AND done IS NULL", Date.now(), e.email); note(req, 'Khoá', e.email, reason);
    });
    push(id, 'refresh', {}); streams.get(id)?.forEach(r => r.end());
    db.all('SELECT a,b FROM matches WHERE a=?1 OR b=?1', id).forEach(m => push(m.a === id ? m.b : m.a, 'refresh', {}));
    res.json(board());
  });
  adm.post('/added/:id/remove', (req, res) => { // gỡ khỏi danh sách và khỏi mọi hồ sơ; tên đã gỡ không thêm lại được
    const r = db.get('SELECT a.*, u.email FROM added a LEFT JOIN users u ON u.id=a.uid WHERE a.id=? AND a.gone=0', Number(req.params.id) || 0);
    if (!r) return fail(res, 404, 'Tên này đã gỡ rồi.');
    db.tx(() => {
      db.run('UPDATE added SET gone=1 WHERE id=?', r.id); note(req, 'Gỡ tên tự thêm', r.email || '', r.name);
      if (r.kind === 'subject') db.run('DELETE FROM tables WHERE subject=?', r.name);
      const [school, major] = r.scope.split('|');
      for (const u of db.all('SELECT id,school,profile FROM users WHERE ready=1')) {
        const p = JSON.parse(u.profile);
        if (r.kind === 'subject' && p.subjects.includes(r.name)) p.subjects = p.subjects.filter(x => x !== r.name);
        else if (r.kind === 'major' && u.school === school && p.major === r.name) p.major = p.spec = '';
        else if (r.kind === 'spec' && u.school === school && p.major === major && p.spec === r.name) p.spec = '';
        else continue;
        db.run('UPDATE users SET profile=? WHERE id=?', JSON.stringify(p), u.id);
      }
    });
    res.json(board());
  });
  adm.post('/unban', (req, res) => {
    const email = String(req.body?.email || '');
    if (!db.run('DELETE FROM bans WHERE email=?', email).changes) return fail(res, 404, 'Tài khoản này không bị khoá.');
    note(req, 'Mở khoá', email); res.json(board());
  });

  const seePhoto = (req, res) => {
    if (!/^[0-9a-f-]{36}\.jpg$/.test(req.params.n)) return fail(res, 404, 'Không có ảnh.');
    const own = db.get("SELECT id FROM users WHERE photo=?1 OR photos LIKE '%'||?1||'%'", req.params.n);
    if (!own || (blocked(own.id, req.me.id) && !admins.has(req.me.email))) return fail(res, 404, 'Không có ảnh.');
    res.set('Cache-Control', 'private, max-age=3600').type('jpg').sendFile(req.params.n, { root: path.join(ROOT, 'data/photos') });
  };
  api.get('/photo/:n', seePhoto);

  // từ đây cần đồng ý điều khoản
  api.use((req, res, next) => req.me.agreed === TERMS ? next() : fail(res, 403, 'Bạn cần đồng ý điều khoản trước nhé.'));
  // ---------- môn, ngành, chuyên ngành sinh viên tự thêm: ai cũng chọn được ----------
  api.get('/added', (req, res) => res.json(added(req.me.school)));
  api.post('/added', (req, res) => {
    const { kind, major } = req.body || {}, school = req.me.school, c = cleanName(req.body?.name), now = added(school);
    if (!['subject', 'major', 'spec'].includes(kind)) return fail(res, 400, 'Yêu cầu không hợp lệ.');
    if (c.error) return fail(res, 400, c.error);
    if (kind === 'spec' && !Object.hasOwn(MAJORS[school], major) && !now.majors.includes(major) && req.me.profile.major !== major) return fail(res, 400, 'Chọn ngành trước nhé.');
    const names = kind === 'subject' ? [...SUBJECT_NAMES, ...now.subjects] : kind === 'major' ? [...Object.keys(MAJORS[school]), ...now.majors] : [...MAJORS[school][major] || [], ...now.specs[major] || []];
    const hit = known(names, c.name); if (hit) return res.json({ name: hit, added: now });
    const scope = kind === 'subject' ? '' : kind === 'major' ? school : school + '|' + major, key = same(c.name);
    if (db.get('SELECT 1 FROM added WHERE kind=? AND scope=? AND key=?', kind, scope, key)) return fail(res, 400, 'Tên này đã bị quản trị viên gỡ.');
    if (db.get('SELECT COUNT(*) n FROM added WHERE uid=? AND ts>?', req.me.id, Date.now() - DAY).n >= 15) return fail(res, 429, 'Hôm nay bạn thêm nhiều rồi, mai thêm tiếp nhé.');
    db.run('INSERT INTO added(kind,scope,key,name,uid,ts) VALUES(?,?,?,?,?,?)', kind, scope, key, c.name, req.me.id, Date.now());
    res.json({ name: c.name, added: added(school) });
  });
  api.put('/me', (req, res) => {
    const r = cleanProfile(req.body, req.me.school, spotIds, added(req.me.school), req.me.profile);
    if (r.error) return fail(res, 400, r.error);
    if (req.me.ready) r.profile.birth = req.me.profile.birth; // không đổi tuổi sau khi tạo
    db.run('UPDATE users SET profile=?, ready=1 WHERE id=?', JSON.stringify(r.profile), req.me.id);
    res.json({ me: mine(user(req.me.id)) });
  });
  api.post('/me/hidden', (req, res) => { db.run('UPDATE users SET hidden=? WHERE id=?', req.body?.hidden ? 1 : 0, req.me.id); res.json({ me: mine(user(req.me.id)) }); });
  api.post('/me/photo', express.raw({ type: 'image/jpeg', limit: '600kb' }), (req, res) => {
    const b = req.body;
    if (!Buffer.isBuffer(b) || b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return fail(res, 400, 'Ảnh không hợp lệ.');
    if (names(user(req.me.id)).length >= 9) return fail(res, 400, 'Tối đa 9 ảnh. Xoá bớt một ảnh rồi thêm nhé.');
    if (limit('anh:' + req.me.id, 60, DAY)) return fail(res, 429, 'Hôm nay bạn tải nhiều ảnh rồi, mai thêm tiếp nhé.');
    const name = crypto.randomUUID() + '.jpg';
    fs.writeFileSync(path.join(ROOT, 'data/photos', name), b);
    setNames(req.me.id, [...names(user(req.me.id)), name]);
    res.json({ me: mine(user(req.me.id)) });
  });

  api.put('/me/photos', (req, res) => { // sắp lại thứ tự, ảnh đầu là ảnh chính
    const old = names(req.me), l = (Array.isArray(req.body?.photos) ? req.body.photos : []).map(x => String(x).split('/').pop());
    if (l.length !== old.length || new Set(l).size !== l.length || !l.every(n => old.includes(n))) return fail(res, 409, 'Danh sách ảnh vừa thay đổi, mở lại trang hồ sơ nhé.');
    setNames(req.me.id, l); res.json({ me: mine(user(req.me.id)) });
  });
  api.delete('/me/photo/:n', (req, res) => {
    const old = names(req.me); if (!old.includes(req.params.n)) return fail(res, 404, 'Ảnh này đã xoá rồi.');
    setNames(req.me.id, old.filter(n => n !== req.params.n)); dropPhoto(req.params.n); res.json({ me: mine(user(req.me.id)) });
  });

  // ---------- sự kiện trực tiếp ----------
  api.get('/events', (req, res) => {
    const id = req.me.id;
    res.set({ 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' }); res.flushHeaders(); res.write(':ok\n\n');
    if (!streams.has(id)) streams.set(id, new Set());
    streams.get(id).add(res);
    const beat = setInterval(() => res.write(':\n\n'), 25e3);
    req.on('close', () => { clearInterval(beat); streams.get(id)?.delete(res); if (!streams.get(id)?.size) streams.delete(id); });
  });

  // từ đây cần có hồ sơ
  api.use((req, res, next) => req.me.ready ? next() : fail(res, 403, 'Hoàn thành hồ sơ trước nhé.'));

  // ---------- quẹt ----------
  // Người đã thích mình mà mình chưa lướt tới
  const likers = me => db.all(`SELECT u.*, s.ts FROM swipes s JOIN users u ON u.id=s.a WHERE s.b=?1 AND s.liked=1 AND u.ready=1 AND u.hidden=0 AND NOT EXISTS(SELECT 1 FROM swipes WHERE a=?1 AND b=u.id)
    AND u.email NOT IN (SELECT email FROM bans) AND NOT EXISTS(SELECT 1 FROM blocks WHERE (a=?1 AND b=u.id) OR (a=u.id AND b=?1)) ORDER BY s.ts DESC`, me.id).map(u => ({ ...u, profile: JSON.parse(u.profile) })).filter(u => suits(me.profile, u.profile));
  const waiting = me => db.all(`SELECT u.*, s.ts FROM swipes s JOIN users u ON u.id=s.b WHERE s.a=?1 AND s.liked=1 AND u.ready=1 AND u.hidden=0 AND NOT EXISTS(SELECT 1 FROM matches WHERE (a=?1 AND b=u.id) OR (a=u.id AND b=?1))
    AND u.email NOT IN (SELECT email FROM bans) AND NOT EXISTS(SELECT 1 FROM blocks WHERE (a=?1 AND b=u.id) OR (a=u.id AND b=?1)) ORDER BY s.ts DESC LIMIT 100`, me.id).map(u => ({ ...u, profile: JSON.parse(u.profile) }));
  const likes = me => ({ // người thích mình: chỉ gợi ý, không nói tên hay gửi ảnh, để hai người tự lướt trúng nhau
    in: likers(me).map(u => ({ school: u.school, year: u.profile.year, same: common(me.profile, u.profile).count })),
    out: waiting(me).map(u => { const c = card(u); return { id: c.id, name: c.name, photo: c.photo, gender: c.gender, school: c.school, major: c.major, year: c.year }; }),
  });
  api.get('/likes', (req, res) => res.json(likes(req.me)));
  api.post('/likes/withdraw', (req, res) => {
    const id = String(req.body?.id || '');
    if (!waiting(req.me).some(u => u.id === id)) return fail(res, 404, 'Lượt thích này không còn nữa.');
    db.run('UPDATE swipes SET liked=0, ts=? WHERE a=? AND b=?', Date.now() - HOUR, req.me.id, id); push(id, 'liked', { back: true }); res.json(likes(req.me));
  });
  api.get('/discover', (req, res) => {
    const { school, subject, goal } = req.query, me = req.me;
    const rows = db.all(`SELECT * FROM users u WHERE ready=1 AND hidden=0 AND id<>?1
      AND NOT EXISTS(SELECT 1 FROM swipes WHERE a=?1 AND b=u.id) AND NOT EXISTS(SELECT 1 FROM swipes WHERE a=u.id AND b=?1 AND liked=0)
      AND email NOT IN (SELECT email FROM bans) AND NOT EXISTS(SELECT 1 FROM blocks WHERE (a=?1 AND b=u.id) OR (a=u.id AND b=?1))`, me.id);
    const fans = new Set(likers(me).map(u => u.id)), rank = c => c.common.score + (fans.has(c.id) ? 12 : 0) + (1 - gaps(c, c.photos.length).length / TOTAL) * 8; // hồ sơ đầy đủ được lên trước
    const out = rows.map(u => ({ ...u, profile: JSON.parse(u.profile) }))
      .filter(u => suits(me.profile, u.profile) && (!Object.hasOwn(SCHOOLS, school || '') || u.school === school) && (!Object.hasOwn(GOALS, goal || '') || u.profile.goal === goal) && (!subject || u.profile.subjects.includes(subject)))
      .map(u => ({ ...card(u), common: common(me.profile, u.profile) }))
      .sort((a, b) => a.demo - b.demo || rank(b) - rank(a)).slice(0, 30);
    res.json({ people: out });
  });

  const matchOf = (id, me) => { const m = db.get('SELECT * FROM matches WHERE id=? AND (a=? OR b=?)', id, me, me); const other = m && (m.a === me ? m.b : m.a); return m && !banned(other) ? { ...m, other } : null; };
  const lastMsg = id => db.get('SELECT * FROM messages WHERE mid=? ORDER BY id DESC LIMIT 1', id);
  const msgOut = m => ({ id: m.id, mid: m.mid, sender: m.sender, kind: m.kind, body: m.kind === 'date' ? JSON.parse(m.body) : m.body, status: m.status, ts: m.ts });
  // Đang trò chuyện: cuộc mà người này đã nhắn trong 14 ngày gần nhất. Tối đa 5; từ 3 người thì đối phương được báo, không nói là ai
  const MAX_TALK = 5, MANY = 3;
  const talking = id => db.all(`SELECT DISTINCT m.id, o.id other FROM matches m JOIN messages x ON x.mid=m.id AND x.sender=?1 AND x.ts>?2 JOIN users o ON o.id=CASE WHEN m.a=?1 THEN m.b ELSE m.a END
    WHERE (m.a=?1 OR m.b=?1) AND NOT EXISTS(SELECT 1 FROM bans WHERE bans.email=o.email)`, id, Date.now() - 14 * DAY);
  const partners = id => db.all('SELECT a,b FROM matches WHERE a=?1 OR b=?1', id).map(m => m.a === id ? m.b : m.a);
  const watchMany = (ids, fn) => { // số người thay đổi qua mốc thì báo cho những người đang nhắn cùng
    const was = ids.map(i => talking(i).length >= MANY), r = fn();
    ids.forEach((i, k) => { if (talking(i).length >= MANY !== was[k]) partners(i).forEach(p => push(p, 'refresh', {})); }); return r;
  };
  const full = (req, res) => { const t = talking(req.me.id); return t.length >= MAX_TALK && !t.some(x => x.id === req.match.id) && (fail(res, 409, `Bạn đang trò chuyện với ${MAX_TALK} người rồi. Kết thúc bớt một cuộc để nhắn cho người mới nhé.`), true); };
  const viewMatch = (m, me) => {
    const o = user(m.other), l = lastMsg(m.id), [read, seen] = m.a === me.id ? [m.read_a, m.read_b] : [m.read_b, m.read_a];
    return { id: m.id, ts: m.ts, seen, many: talking(m.other).length >= MANY, person: { ...card(o), common: common(me.profile, o.profile) }, last: l ? msgOut(l) : null, unread: db.get('SELECT COUNT(*) n FROM messages WHERE mid=? AND id>? AND sender<>?', m.id, read, me.id).n };
  };

  api.post('/swipe', (req, res) => {
    const me = req.me, o = user(String(req.body?.to || '')), liked = req.body?.liked ? 1 : 0;
    if (!o || !o.ready || o.id === me.id || blocked(me.id, o.id) || !suits(me.profile, o.profile)) return fail(res, 404, 'Không tìm thấy hồ sơ này nữa.');
    if (limit('swipe:' + me.id, 300, DAY)) return fail(res, 429, 'Hôm nay xem đủ nhiều rồi, mai quay lại nhé.');
    const had = db.get('SELECT 1 FROM swipes WHERE a=? AND b=? AND liked=1', me.id, o.id);
    db.run('INSERT INTO swipes VALUES(?,?,?,?) ON CONFLICT(a,b) DO UPDATE SET liked=excluded.liked, ts=excluded.ts', me.id, o.id, liked, Date.now());
    const back = o.demo || db.get('SELECT 1 FROM swipes WHERE a=? AND b=? AND liked=1', o.id, me.id);
    if (!liked || !back) { if (liked && !had && !me.hidden && !db.get('SELECT 1 FROM swipes WHERE a=? AND b=?', o.id, me.id)) push(o.id, 'liked', {}); return res.json({ match: null }); }
    const [a, b] = [me.id, o.id].sort();
    db.run('INSERT INTO matches(id,a,b,ts) VALUES(?,?,?,?) ON CONFLICT(a,b) DO NOTHING', crypto.randomUUID(), a, b, Date.now());
    const id = db.get('SELECT id FROM matches WHERE a=? AND b=?', a, b).id;
    push(o.id, 'match', { name: me.profile.name, id });
    res.json({ match: viewMatch(matchOf(id, me.id), me) });
  });
  api.post('/swipe/undo', (req, res) => { // chỉ hoàn tác lượt bỏ qua gần nhất
    const s = db.get('SELECT * FROM swipes WHERE a=? ORDER BY ts DESC LIMIT 1', req.me.id);
    if (!s || s.liked || Date.now() - s.ts > 10 * MIN) return fail(res, 400, 'Không có lượt nào để quay lại.');
    db.run('DELETE FROM swipes WHERE a=? AND b=?', s.a, s.b); res.json({ id: s.b });
  });

  // ---------- chat & rủ hẹn ----------
  api.get('/matches', (req, res) => {
    const list = db.all('SELECT * FROM matches WHERE a=?1 OR b=?1', req.me.id).map(m => matchOf(m.id, req.me.id)).filter(Boolean).map(m => viewMatch(m, req.me));
    res.json({ matches: list.sort((a, b) => (b.last?.ts || b.ts) - (a.last?.ts || a.ts)), talk: { n: talking(req.me.id).length, max: MAX_TALK, many: MANY, sent: db.get('SELECT COUNT(*) n FROM swipes WHERE a=? AND liked=1 AND ts>?', req.me.id, Date.now() - 14 * DAY).n, fans: likers(req.me).length } });
  });
  api.param('mid', (req, res, next, id) => { req.match = matchOf(id, req.me.id); req.match ? next() : fail(res, 404, 'Cuộc trò chuyện không còn nữa.'); });
  const markRead = (m, me) => { const k = m.a === me ? 'read_a' : 'read_b', id = lastMsg(m.id)?.id || 0; if (id > m[k]) push(m.other, 'read', { mid: m.id, id }); return db.run(`UPDATE matches SET ${m.a === me ? 'read_a' : 'read_b'}=(SELECT COALESCE(MAX(id),0) FROM messages WHERE mid=?1) WHERE id=?1`, m.id); };
  const sent = new Map(); // mã tạm của tin vừa gửi, để gửi lại khi rớt mạng không bị hai tin
  const send = (m, sender, kind, body, status = null, cid) => {
    const r = watchMany([sender], () => db.run('INSERT INTO messages(mid,sender,kind,body,status,ts) VALUES(?,?,?,?,?,?)', m.id, sender, kind, body, status, Date.now()));
    const out = { ...msgOut(db.get('SELECT * FROM messages WHERE id=?', Number(r.lastInsertRowid))), ...(cid && { cid }) };
    if (cid) { sent.set(sender + cid, out); if (sent.size > 2000) sent.delete(sent.keys().next().value); }
    push(m.a, 'message', out); push(m.b, 'message', out); return out;
  };
  const demoAnswer = (m, fn) => { if (user(m.other)?.demo) push(m.a === m.other ? m.b : m.a, 'typing', { mid: m.id }), setTimeout(() => { try { if (db.get('SELECT 1 FROM matches WHERE id=?', m.id)) fn(); } catch (e) { console.error(e.message); } }, 1400).unref(); };

  api.get('/matches/:mid', (req, res) => {
    const list = db.all('SELECT * FROM (SELECT * FROM messages WHERE mid=? ORDER BY id DESC LIMIT 200) ORDER BY id', req.match.id).map(msgOut);
    markRead(req.match, req.me.id);
    res.json({ match: viewMatch(req.match, req.me), messages: list });
  });
  api.post('/matches/:mid/read', (req, res) => { markRead(req.match, req.me.id); res.json({}); });
  api.post('/matches/:mid/typing', (req, res) => { push(req.match.other, 'typing', { mid: req.match.id }); res.json({}); });
  api.post('/matches/:mid/messages', (req, res) => {
    const st = req.body?.sticker, cid = /^[\w-]{8,40}$/.test(req.body?.cid) ? req.body.cid : '', body = st ? String(st) : String(req.body?.text || '').trim().slice(0, 1000), m = req.match;
    if (!body) return fail(res, 400, 'Tin nhắn trống.');
    if (st && !isSticker(body)) return fail(res, 400, 'Không có nhãn dán này.');
    const again = cid && sent.get(req.me.id + cid); if (again?.mid === m.id) return res.json({ message: again });
    if (full(req, res)) return;
    if (limit('msg:' + req.me.id, 40, MIN)) return fail(res, 429, 'Bạn nhắn nhanh quá, chậm lại chút nhé.');
    const out = send(m, req.me.id, st ? 'sticker' : 'text', body, null, cid);
    const n = db.get('SELECT COUNT(*) n FROM messages WHERE mid=? AND sender=?', m.id, m.other).n;
    demoAnswer(m, () => send(m, m.other, 'text', REPLIES[n % REPLIES.length]));
    res.json({ message: out });
  });
  api.post('/matches/:mid/dates', (req, res) => {
    const at = Number(req.body?.at), spot = String(req.body?.spot || ''), note = String(req.body?.note || '').trim().slice(0, 140), m = req.match;
    if (!spotIds.has(spot)) return fail(res, 400, 'Chọn một địa điểm trên bản đồ nhé.');
    if (!(at > Date.now() && at < Date.now() + 30 * DAY)) return fail(res, 400, 'Giờ hẹn phải nằm trong 30 ngày tới.');
    if (full(req, res)) return;
    if (limit('date:' + req.me.id, 20, HOUR)) return fail(res, 429, 'Bạn rủ hơi nhiều rồi, nghỉ chút nhé.');
    const out = send(m, req.me.id, 'date', JSON.stringify({ spot, at, note }), 'wait');
    demoAnswer(m, () => { db.run("UPDATE messages SET status='yes' WHERE id=?", out.id); const d = msgOut(db.get('SELECT * FROM messages WHERE id=?', out.id)); push(m.a, 'date', d); push(m.b, 'date', d); });
    res.json({ message: out });
  });
  api.post('/matches/:mid/dates/:id', (req, res) => {
    const d = db.get("SELECT * FROM messages WHERE id=? AND mid=? AND kind='date'", Number(req.params.id) || 0, req.match.id), to = req.body?.status;
    const own = d?.sender === req.me.id;
    if (!d || !(own ? to === 'off' && ['wait', 'yes'].includes(d.status) : (['yes', 'no'].includes(to) && d.status === 'wait') || (to === 'off' && d.status === 'yes'))) return fail(res, 400, 'Lời hẹn này không đổi được nữa.');
    db.run('UPDATE messages SET status=? WHERE id=?', to, d.id);
    const out = msgOut({ ...d, status: to }); push(req.match.a, 'date', out); push(req.match.b, 'date', out);
    res.json({ message: out });
  });
  api.delete('/matches/:mid', (req, res) => {
    const m = req.match;
    watchMany([m.a, m.b], () => db.tx(() => { db.run('DELETE FROM matches WHERE id=?', m.id); db.run('INSERT INTO swipes VALUES(?,?,0,?) ON CONFLICT(a,b) DO UPDATE SET liked=0, ts=excluded.ts', req.me.id, m.other, Date.now() - HOUR); }));
    push(m.other, 'refresh', {}); res.json({});
  });
  api.post('/block', (req, res) => {
    const o = user(String(req.body?.id || '')), reason = String(req.body?.reason || '').trim().slice(0, 500);
    if (!o || o.id === req.me.id) return fail(res, 404, 'Không tìm thấy người này.');
    const [a, b] = [req.me.id, o.id].sort();
    // Chỉ kèm tin nhắn khi người báo cáo tự chọn; cuộc trò chuyện sẽ bị xoá ngay sau đó
    const chat = reason && req.body?.withChat === true ? db.all('SELECT sender, kind, body, ts FROM (SELECT x.* FROM messages x JOIN matches m ON m.id=x.mid WHERE m.a=? AND m.b=? ORDER BY x.id DESC LIMIT 30) ORDER BY id', a, b)
      .map(m => ({ mine: m.sender === req.me.id, text: m.kind === 'date' ? 'Lời hẹn' + (JSON.parse(m.body).note ? ': ' + JSON.parse(m.body).note : '') : m.kind === 'sticker' ? 'Nhãn dán: ' + STICKERS[m.body] : m.body, ts: m.ts })) : [];
    db.tx(() => {
      db.run('INSERT OR IGNORE INTO blocks VALUES(?,?)', req.me.id, o.id);
      if (reason) db.run('INSERT INTO reports(reporter,target,target_email,reason,ts,chat) VALUES(?,?,?,?,?,?)', req.me.id, o.id, o.email, reason, Date.now(), chat.length ? JSON.stringify(chat) : null);
      db.run('DELETE FROM matches WHERE a=? AND b=?', a, b);
      db.run('DELETE FROM seats WHERE uid=? AND tid IN (SELECT id FROM tables WHERE host=?)', req.me.id, o.id);
      db.run('DELETE FROM seats WHERE uid=? AND tid IN (SELECT id FROM tables WHERE host=?)', o.id, req.me.id);
    });
    push(o.id, 'refresh', {}); res.json({});
  });

  // ---------- bàn học ----------
  const viewTable = (t, me) => {
    const m = db.all('SELECT uid FROM seats WHERE tid=?', t.id).map(r => user(r.uid)), inside = m.some(u => u.id === me.id), h = m.find(u => u.id === t.host) || user(t.host);
    return { id: t.id, subject: t.subject, spot: t.spot, at: t.at, seats: t.seats, taken: m.length, note: t.note, joined: inside, own: t.host === me.id, host: { name: h.profile.name, school: h.school, demo: !!h.demo },
      members: inside ? m.filter(u => !u.banned).map(u => ({ name: u.profile.name, school: u.school })) : null }; // tên cả bàn chỉ hiện khi đã ngồi vào
  };
  const openTables = me => db.all('SELECT * FROM tables WHERE at>? ORDER BY at', Date.now() - 2 * HOUR).filter(t => !blocked(t.host, me.id)).map(t => viewTable(t, me));
  api.get('/tables', (req, res) => res.json({ tables: openTables(req.me) }));
  api.post('/tables', (req, res) => {
    const b = req.body || {}, at = Number(b.at), subject = String(b.subject || '').trim().slice(0, 90), seats = Math.min(8, Math.max(2, Math.trunc(Number(b.seats)) || 4));
    if (!subject || !(req.me.profile.subjects.includes(subject) || SUBJECT_NAMES.includes(subject) || added(req.me.school).subjects.includes(subject))) return fail(res, 400, 'Bạn chưa chọn môn.');
    if (!spotIds.has(b.spot)) return fail(res, 400, 'Bạn chưa chọn chỗ ngồi.');
    if (!(at > Date.now() && at < Date.now() + 14 * DAY)) return fail(res, 400, 'Giờ học phải nằm trong 14 ngày tới.');
    if (db.get('SELECT COUNT(*) n FROM tables WHERE host=? AND at>?', req.me.id, Date.now()).n >= 3) return fail(res, 400, 'Mỗi người mở tối đa 3 bàn cùng lúc.');
    const id = crypto.randomUUID();
    db.tx(() => { db.run('INSERT INTO tables VALUES(?,?,?,?,?,?,?)', id, req.me.id, subject, b.spot, at, seats, String(b.note || '').trim().slice(0, 140)); db.run('INSERT INTO seats VALUES(?,?)', id, req.me.id); });
    res.json({ tables: openTables(req.me) });
  });
  api.post('/tables/:tid', (req, res) => {
    const t = db.get('SELECT * FROM tables WHERE id=? AND at>?', req.params.tid, Date.now() - 2 * HOUR), act = req.body?.act;
    if (!t || blocked(t.host, req.me.id)) return fail(res, 404, 'Bàn này đã đóng.');
    if (act === 'join') {
      if (db.get('SELECT COUNT(*) n FROM seats WHERE tid=?', t.id).n >= t.seats) return fail(res, 400, 'Bàn vừa đủ người mất rồi.');
      db.run('INSERT OR IGNORE INTO seats VALUES(?,?)', t.id, req.me.id);
      push(t.host, 'table', { name: req.me.profile.name, subject: t.subject });
    } else if (t.host === req.me.id) db.run('DELETE FROM tables WHERE id=?', t.id);
    else db.run('DELETE FROM seats WHERE tid=? AND uid=?', t.id, req.me.id);
    res.json({ tables: openTables(req.me) });
  });

  api.post('/checkin', (req, res) => {
    const s = req.body?.spot;
    if (s && !spotIds.has(s)) return fail(res, 400, 'Không có địa điểm này.');
    if (s) db.run('INSERT INTO checkins VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET spot=excluded.spot, expires=excluded.expires', req.me.id, s, Date.now() + 2 * HOUR);
    else db.run('DELETE FROM checkins WHERE uid=?', req.me.id);
    res.json({ checkin: db.get('SELECT spot, expires FROM checkins WHERE uid=?', req.me.id) || null });
  });
  api.use((_, res) => fail(res, 404, 'Không có đường dẫn này.'));

  // ---------- file tĩnh ----------
  const vendor = {};
  for (const [k, f] of Object.entries({ 'three.js': 'build/three.module.min.js', 'three.core.min.js': 'build/three.core.min.js', 'MapControls.js': 'examples/jsm/controls/MapControls.js', 'OrbitControls.js': 'examples/jsm/controls/OrbitControls.js' }))
    vendor[k] = fs.readFileSync(path.join(ROOT, 'node_modules/three', f), 'utf8').replace(/from 'three'/g, "from './three.js'");
  app.get('/vendor/:f', (req, res) => Object.hasOwn(vendor, req.params.f) ? res.set('Cache-Control', 'public, max-age=86400').type('js').send(vendor[req.params.f]) : res.sendStatus(404));
  for (const [k, f] of [['yeseva', 'yeseva-one'], ['tay', 'dancing-script']]) app.use('/fonts/' + k, express.static(path.join(ROOT, 'node_modules/@fontsource', f, 'files'), { maxAge: '30d' }));
  app.use('/fonts/bvp', express.static(path.join(ROOT, 'node_modules/@fontsource/be-vietnam-pro/files'), { maxAge: '30d' }));
  // Cloudflare bắt trình duyệt giữ js/css 4 tiếng, nên mỗi bản có đường dẫn riêng theo nội dung: cập nhật web là mọi người nhận bản mới ngay.
  const PUB = path.join(ROOT, 'public'), files = ['js', 'css'].flatMap(d => fs.readdirSync(path.join(PUB, d)).sort().map(f => `${d}/${f}`));
  const ver = secure ? sha(files.map(f => f + sha(fs.readFileSync(path.join(PUB, f)))).join()).slice(0, 12) : '';
  const page = (res, html) => res.set('Cache-Control', 'no-cache').type('html').send(ver ? html.replace(/(href|src)="\/(js|css)\//g, `$1="/v/${ver}/$2/`) : html);
  const file = f => (_, res) => page(res, fs.readFileSync(path.join(PUB, f), 'utf8').replaceAll('%URL%', (env.PUBLIC_URL || '').replace(/\/$/, '')));
  if (ver) for (const d of ['js', 'css']) app.use(`/v/${ver}/${d}`, express.static(path.join(PUB, d), { maxAge: '30d', immutable: true }));
  app.use('/v', (_, res) => res.set('Cache-Control', 'no-store').sendStatus(404));
  app.get(['/', '/index.html'], file('index.html'));
  app.get('/dieu-khoan', (_, res) => page(res, termsPage(env)));
  app.get('/quan-tri', file('quan-tri.html'));
  app.use(express.static(path.join(ROOT, 'public')));
  app.use((err, _req, res, _next) => { if (!(err.status < 500)) console.error(err); fail(res, err.status || 500, err.type === 'entity.too.large' ? 'Nội dung quá lớn.' : 'Có lỗi xảy ra, thử lại nhé.'); });
  return app;
}
