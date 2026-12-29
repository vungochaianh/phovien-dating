import { showDate, typeDate, readDate } from '../public/js/ngay.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { TERMS, termsPage } from './terms.js';
import { parseEmail, ageOf, cleanProfile, cleanName, SUBJECT_NAMES } from './logic.js';
import { search, known, same } from '../public/js/tim.js';
import { digits } from '../public/js/so.js';
import { SUBJECTS } from '../public/js/monhoc.js';
import { MAJORS } from '../public/js/nganh.js';

const D = { humg: ['student.humg.edu.vn'], aof: ['std.aof.edu.vn', 'aof.edu.vn'] };
test('chỉ nhận email hai trường', () => {
  assert.equal(parseEmail(' 0000000123@Student.humg.edu.vn ', D).school, 'humg');
  assert.equal(parseEmail('a.b@std.aof.edu.vn', D).school, 'aof');
  for (const bad of ['a@gmail.com', 'a@student.humg.edu.vn.evil.com', 'a@xaof.edu.vn', 'a+b@aof.edu.vn', 'a@b@aof.edu.vn', '', null, { x: 1 }]) assert.equal(parseEmail(bad, D), null);
});
test('tuổi theo giờ Việt Nam', () => {
  assert.equal(ageOf('2008-12-27', new Date('2026-12-26T18:00:00Z')), 18);
  assert.equal(ageOf('2008-12-28', new Date('2026-12-26T18:00:00Z')), 17);
  assert.equal(ageOf('2005-02-30'), null);
});

const base = { name: 'An', birth: '2004-05-05', gender: 'nam', wants: ['nu'], major: 'Kế toán', year: 2, goal: 'love', subjects: ['Triết học Mác - Lênin'], spots: [], hobbies: [], free: [2, 5], ageMin: 18, ageMax: 30 };
test('chặn dưới 18 tuổi', () => assert.match(cleanProfile({ ...base, birth: '2015-01-01' }, 'humg', new Set()).error, /18/));

test('luồng đầy đủ: mã -> hồ sơ -> hợp nhau -> chat -> hẹn -> chặn', async t => {
  const codes = {}, db = openDb(':memory:');
  const srv = createApp({ db, mailer: { live: false, async sendCode(e, c) { codes[e] = c; } }, env: {} }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const url = `http://localhost:${srv.address().port}/api`;
  const client = () => { let ck = ''; return async (m, p, b, h = {}) => {
    const r = await fetch(url + p, { method: m, headers: { cookie: ck, 'content-type': 'application/json', ...h }, body: b && JSON.stringify(b) });
    if (r.headers.get('set-cookie')) ck = r.headers.get('set-cookie').split(';')[0];
    return { s: r.status, ...(await r.json()) };
  }; };
  const A = client(), B = client(), C = client();
  const login = async (c, email) => { assert.equal((await c('POST', '/auth/request', { email })).s, 200); return c('POST', '/auth/verify', { email, code: codes[email] }); };
  const ea = '0000000001@student.humg.edu.vn', eb = 'binh@std.aof.edu.vn', ec = 'chi@aof.edu.vn';

  assert.equal((await A('GET', '/me')).s, 401);
  assert.equal((await A('POST', '/auth/request', { email: 'x@gmail.com' })).s, 400);
  assert.equal((await A('POST', '/auth/request', { email: ea }, { origin: 'https://evil.example' })).s, 403);
  await A('POST', '/auth/request', { email: ea });
  assert.equal((await A('POST', '/auth/request', { email: ea })).s, 429);
  const wrong = codes[ea] === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await A('POST', '/auth/verify', { email: ea, code: wrong })).s, 400);
  assert.equal((await A('POST', '/auth/verify', { email: ea, code: codes[ea] })).s, 429, 'khoá sau 5 lần sai');
  db.run('DELETE FROM hits');
  assert.equal((await login(A, ea)).s, 200);
  assert.equal((await client()('POST', '/auth/verify', { email: ea, code: codes[ea] })).s, 400, 'mã chỉ dùng một lần');
  await login(B, eb); await login(C, ec);

  assert.equal((await A('PUT', '/me', base)).s, 403, 'chưa đồng ý điều khoản');
  const yes = { version: TERMS, terms: true, data: true, private: true };
  assert.equal((await A('POST', '/me/agree', { ...yes, private: false })).s, 400); assert.equal((await A('POST', '/me/agree', { ...yes, version: 'cũ' })).s, 409);
  for (const c of [A, B, C]) assert.equal((await c('POST', '/me/agree', yes)).me.agreed, true);
  assert.equal((await A('GET', '/discover')).s, 403);
  assert.equal((await A('PUT', '/me', base)).s, 200);
  assert.equal((await B('PUT', '/me', { ...base, name: 'Bình', gender: 'nu', wants: ['nam'] })).s, 200);
  assert.equal((await C('PUT', '/me', { ...base, name: 'Chi', gender: 'nu', wants: ['nu'] })).s, 200);
  assert.equal((await A('PUT', '/me', { ...base, birth: '2000-01-01' })).me.profile.birth, base.birth);

  const { people } = await A('GET', '/discover');
  assert.deepEqual(people.map(p => p.name), ['Bình'], 'chỉ hiện người hợp giới tính hai chiều');
  assert.ok(!JSON.stringify(people).includes('@') && !('birth' in people[0]), 'không lộ email, ngày sinh');
  const bid = people[0].id, aid = (await B('GET', '/discover')).people[0].id;
  assert.equal((await A('POST', '/swipe', { to: bid, liked: true })).match, null);
  const { match } = await B('POST', '/swipe', { to: aid, liked: true });
  assert.equal(match.person.name, 'An');

  assert.equal((await A('POST', `/matches/${match.id}/messages`, { text: '<b>chào</b>' })).s, 200);
  assert.equal((await C('GET', `/matches/${match.id}`)).s, 404, 'người ngoài không đọc được');
  assert.equal((await B('GET', '/matches')).matches[0].unread, 1);
  assert.equal((await B('GET', `/matches/${match.id}`)).messages[0].body, '<b>chào</b>');
  const spot = JSON.parse(fs.readFileSync(new URL('../public/map.json', import.meta.url))).spots[0].id;
  assert.equal((await A('POST', `/matches/${match.id}/dates`, { spot, at: Date.now() - 1 })).s, 400);
  const d = (await A('POST', `/matches/${match.id}/dates`, { spot, at: Date.now() + 36e5 })).message;
  assert.equal((await A('POST', `/matches/${match.id}/dates/${d.id}`, { status: 'yes' })).s, 400, 'không tự nhận lời mình');
  assert.equal((await B('POST', `/matches/${match.id}/dates/${d.id}`, { status: 'yes' })).message.status, 'yes');

  const tb = (await A('POST', '/tables', { subject: 'Giải tích 1', spot, at: Date.now() + 36e5, seats: 2 })).tables[0];
  assert.equal((await B('GET', '/tables')).tables[0].members, null);
  assert.equal((await B('POST', '/tables/' + tb.id, { act: 'join' })).tables[0].taken, 2);
  assert.equal((await C('POST', '/tables/' + tb.id, { act: 'join' })).s, 400, 'bàn đầy');

  assert.equal((await B('POST', '/block', { id: aid, reason: 'thử' })).s, 200);
  assert.equal((await A('GET', '/matches')).matches.length, 0);
  assert.equal((await A('GET', '/discover')).people.length, 0);
  assert.equal((await B('GET', '/tables')).tables.length, 0);
  assert.equal((await A('DELETE', '/me', { confirm: 'XOA' })).s, 200);
  assert.equal((await A('GET', '/me')).s, 401);
});

test('mã OTP: đúng, sai, hết hạn, dùng lại, gửi lại, mail lỗi', async t => {
  const real = Date.now; let skip = 0, down = false, last; t.after(() => { Date.now = real; });
  Date.now = () => real() + skip;
  const srv = createApp({ db: openDb(':memory:'), mailer: { live: true, async sendCode(_, c) { if (down) throw new Error('mail lỗi'); last = c; } }, env: {} }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const post = async (p, b) => { const r = await fetch(`http://localhost:${srv.address().port}/api/auth/${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); return { s: r.status, ck: r.headers.get('set-cookie'), ...(await r.json()) }; };
  const email = '0000000123@student.humg.edu.vn', ask = () => post('request', { email }), enter = code => post('verify', { email, code }), wrong = () => String((+last + 1) % 1e6).padStart(6, '0'), MIN = 6e4;
  assert.equal((await post('request', { email: 'a@gmail.com' })).s, 400);
  assert.equal((await enter('123456')).s, 400, 'chưa xin mã');
  const a = await ask(); assert.equal(a.s, 200); assert.match(last, /^\d{6}$/); assert.ok(!JSON.stringify(a).includes(last), 'không trả mã về trình duyệt');
  assert.equal((await ask()).s, 429, 'chưa đủ 1 phút');
  const bad = await enter(wrong()); assert.equal(bad.s, 400); assert.match(bad.error, /còn 4 lần/); assert.equal(bad.ck, null);
  assert.equal((await post('verify', { email: 'khac@student.humg.edu.vn', code: last })).s, 400, 'mã của người khác');
  const ok = await enter(` ${last.slice(0, 3)} ${last.slice(3)} `); assert.equal(ok.s, 200); assert.match(ok.ck, /HttpOnly/);
  assert.equal((await enter(last)).s, 400, 'mã chỉ dùng một lần');
  skip += 2 * MIN; await ask(); const old = last; await enter(wrong()); skip += 2 * MIN; await ask(); assert.equal(old, last, 'còn hạn thì gửi lại đúng mã cũ'); assert.match((await enter(wrong())).error, /còn 3 lần/, 'gửi lại không cho thêm lượt đoán'); assert.equal((await enter(old)).s, 200);
  skip += 2 * MIN; await ask(); skip += 30 * MIN + 1; const late = await enter(last); assert.equal(late.s, 400); assert.match(late.error, /hết hạn/);
  await ask(); for (let i = 0; i < 5; i++) assert.equal((await enter(wrong())).s, 400); assert.equal((await enter(last)).s, 429, 'khoá sau 5 lần sai, kể cả nhập đúng');
  const lock = last; skip += 2 * MIN; await ask(); assert.notEqual(lock, last, 'sai 5 lần thì phải là mã mới'); skip += 60 * MIN;
  down = true; assert.equal((await ask()).s, 502);
  down = false; for (let i = 0; i < 5; i++) { skip += 2 * MIN; assert.equal((await ask()).s, 200); } skip += 2 * MIN; assert.equal((await ask()).s, 429, 'quá 6 mã một giờ'); skip += 60 * MIN; assert.equal((await ask()).s, 200); assert.equal((await enter(last)).s, 200);
});

test('trang web và máy chủ dùng cùng một bản điều khoản', () => {
  assert.ok(fs.readFileSync(new URL('../public/js/app.js', import.meta.url), 'utf8').includes(`TERMS_NOW = '${TERMS}'`));
  assert.ok(!termsPage({ OPERATOR_NAME: '<script>' }).includes('<script>'));
});

test('báo cáo, khoá, mở khoá', async t => {
  const codes = {}, db = openDb(':memory:'), boss = 'quantri@student.humg.edu.vn', bad = 'xau@student.humg.edu.vn', good = 'tot@aof.edu.vn';
  const srv = createApp({ db, mailer: { live: true, async sendCode(e, c) { codes[e] = c; } }, env: { ADMIN_EMAILS: boss, CONTACT_EMAIL: 'lienhe@example.test' } }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const enter = async (email, prof) => {
    let ck = ''; const c = async (m, p, b) => { const r = await fetch(`http://localhost:${srv.address().port}/api${p}`, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b && JSON.stringify(b) }); const k = r.headers.get('set-cookie'); if (k) ck = k.split(';')[0]; return { s: r.status, ...(await r.json()) }; };
    c.in = async () => { db.run('DELETE FROM hits'); await c('POST', '/auth/request', { email }); return c('POST', '/auth/verify', { email, code: codes[email] }); };
    await c.in(); if (prof) { await c('POST', '/me/agree', { version: TERMS, terms: true, data: true, private: true }); await c('PUT', '/me', { ...base, ...prof }); } return c;
  };
  const X = await enter(bad, { name: 'Xấu' }), G = await enter(good, { name: 'Tốt', gender: 'nu', wants: ['nam'] }), H = await enter('hai@aof.edu.vn', { name: 'Hai', gender: 'nu', wants: ['nam'] }), Q = await enter(boss);
  const xid = (await X('GET', '/me')).me.id, pair = async c => { await c('POST', '/swipe', { to: xid, liked: true }); return (await X('POST', '/swipe', { to: (await c('GET', '/me')).me.id, liked: true })).match.id; };
  const m1 = await pair(G), m2 = await pair(H);
  await X('POST', `/matches/${m1}/messages`, { text: 'cho mượn tiền' }); await X('POST', `/matches/${m2}/messages`, { text: 'chuyện riêng' });
  for (const [m, p] of [['GET', '/admin'], ['POST', '/admin/ban'], ['POST', '/admin/unban'], ['POST', '/admin/reports/1/dismiss']]) assert.equal((await G(m, p, m === 'POST' ? { email: bad, reason: 'x' } : undefined)).s, 404, 'người thường không vào được ' + p);
  assert.equal((await G('GET', '/me')).me.admin, false); assert.equal((await Q('GET', '/me')).me.admin, true);
  await G('POST', '/block', { id: xid, reason: 'Lừa đảo, xin tiền', withChat: true });
  let b = await Q('GET', '/admin'); assert.equal(b.open, 1); assert.deepEqual(b.reports[0].chat.map(x => [x.mine, x.text]), [[false, 'cho mượn tiền']]);
  const K = await enter('ba@aof.edu.vn', { name: 'Ba', gender: 'nu', wants: ['nam'] }); await pair(K); await K('POST', '/block', { id: xid, reason: 'Lý do khác' });
  b = await Q('GET', '/admin'); assert.equal(b.reports.find(r => r.reason === 'Lý do khác').chat, null, 'không chọn thì không gửi tin nhắn'); assert.equal(b.reports[0].total, 2);
  assert.ok(!JSON.stringify(b).includes('chuyện riêng'));
  assert.equal((await Q('POST', '/admin/ban', { email: boss, reason: 'x' })).s, 400); assert.equal((await Q('POST', '/admin/ban', { email: bad, reason: '' })).s, 400);
  b = await Q('POST', '/admin/ban', { email: bad, reason: 'Lừa đảo' }); assert.equal(b.s, 200); assert.equal(b.open, 0); assert.equal(b.bans.length, 1);
  assert.equal((await X('GET', '/me')).s, 401, 'bị đăng xuất ngay');
  const back = await X.in(); assert.equal(back.s, 403); assert.match(back.error, /bị khoá.*lienhe@example\.test/);
  assert.equal((await H('GET', '/matches')).matches.length, 0); assert.equal((await H('GET', `/matches/${m2}`)).s, 404);
  const N = await enter('moi@aof.edu.vn', { name: 'Mới', gender: 'nu', wants: ['nam'] }); assert.equal((await N('GET', '/discover')).people.length, 0); assert.equal((await N('POST', '/swipe', { to: xid, liked: true })).s, 404);
  b = await Q('POST', '/admin/unban', { email: bad }); assert.equal(b.bans.length, 0); assert.deepEqual(b.log.map(l => l.act), ['Mở khoá', 'Khoá']);
  assert.equal((await X.in()).s, 200); assert.equal((await H('GET', '/matches')).matches.length, 1, 'mở khoá thì trò chuyện trở lại');
  await H('POST', '/block', { id: xid, reason: 'Lý do khác' }); await X('DELETE', '/me', { confirm: 'XOA' });
  b = await Q('GET', '/admin'); assert.equal(b.reports[0].person, null); assert.equal((await Q('POST', `/admin/reports/${b.reports[0].id}/dismiss`)).open, 0);
});

test('database cũ tự nâng cấp', () => {
  const dir = fs.mkdtempSync((process.env.TEMP || '/tmp') + '/pv-'), f = dir + '/cu.db', old = new DatabaseSync(f);
  old.exec("CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, school TEXT NOT NULL, profile TEXT NOT NULL DEFAULT '{}', photo TEXT, ready INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, demo INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL); CREATE TABLE reports(id INTEGER PRIMARY KEY, reporter TEXT, target TEXT, target_email TEXT, reason TEXT, ts INTEGER); INSERT INTO users(id,email,school,ready,created) VALUES('a','a@aof.edu.vn','aof',1,1)"); old.close();
  openDb(f); const u = openDb(f).get('SELECT * FROM users'); assert.equal(u.email, 'a@aof.edu.vn'); assert.equal(u.agreed, null);
});

test('http tự chuyển sang https, kiểm tra nội bộ thì không', async t => {
  const srv = createApp({ db: openDb(':memory:'), mailer: { live: true }, env: { PUBLIC_URL: 'https://a.test', TRUST_PROXY: '1' } }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const get = h => fetch(`http://localhost:${srv.address().port}//xau.test/?a=1`, { redirect: 'manual', headers: h });
  const r = await get({ 'x-forwarded-proto': 'http' }); assert.equal(r.status, 308); assert.equal(r.headers.get('location'), 'https://a.test//xau.test/?a=1');
  assert.notEqual((await get({ 'x-forwarded-proto': 'https' })).status, 308); assert.notEqual((await get({})).status, 308);
});

test('đăng nhập Microsoft: chỉ nhận tài khoản thuộc đúng hệ thống của trường', async t => {
  const HUMG = 'c852d62b-3032-4cdc-96ab-30e4368fabd7', AOF = '01a1d458-dfb4-4fe5-858b-018889852d92', db = openDb(':memory:'); let claims, sent, nonce;
  const msFetch = async (url, o) => { sent = Object.fromEntries(o.body); const c = { aud: 'app', nonce, exp: Date.now() / 1000 + 600, ...claims }; c.iss ??= `https://login.microsoftonline.com/${c.tid}/v2.0`; return new Response(JSON.stringify({ id_token: 'x.' + Buffer.from(JSON.stringify(c)).toString('base64url') + '.x' })); };
  const srv = createApp({ db, mailer: { live: true }, env: { MS_CLIENT_ID: 'app', MS_CLIENT_SECRET: 'bimat', PUBLIC_URL: 'https://a.test' }, msFetch }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const get = (p, cookie = '') => fetch(`http://localhost:${srv.address().port}/api${p}`, { redirect: 'manual', headers: { cookie } });
  const start = async () => { const r = await get('/auth/microsoft'), u = new URL(r.headers.get('location')); nonce = u.searchParams.get('nonce'); return { u, ck: r.headers.get('set-cookie').split(';')[0], state: u.searchParams.get('state') }; };
  const login = async (c, q = {}) => { claims = c; const s = await start(), r = await get('/auth/microsoft/xong?' + new URLSearchParams({ state: s.state, code: 'c', ...q }), s.ck); return { to: r.headers.get('location'), ck: r.headers.getSetCookie().find(x => x.startsWith('pv_session=')), s }; };
  const s0 = await start(); assert.equal(s0.u.origin, 'https://login.microsoftonline.com'); assert.equal(s0.u.searchParams.get('scope'), 'openid profile'); assert.ok(!s0.u.href.includes('bimat')); assert.equal(s0.u.searchParams.get('redirect_uri'), 'https://a.test/api/auth/microsoft/xong');
  const ok = await login({ tid: HUMG, preferred_username: '0000000001@Student.humg.edu.vn' }); assert.equal(ok.to, '/'); assert.match(ok.ck, /HttpOnly; Secure/); assert.equal(sent.client_secret, 'bimat'); assert.ok(sent.code_verifier.length >= 43);
  const me = (await (await get('/me', ok.ck.split(';')[0])).json()).me; assert.equal(me.email, '0000000001@student.humg.edu.vn'); assert.equal(me.school, 'humg'); assert.equal(me.agreed, false);
  assert.equal((await login({ tid: AOF, preferred_username: 'sv@std.aof.edu.vn' })).to, '/');
  const no = async (why, c, q) => { const r = await login(c, q); assert.equal(r.to, '/?loi=' + why); assert.equal(r.ck, undefined); };
  const good = { tid: HUMG, preferred_username: '0000000002@student.humg.edu.vn' };
  await no('khacturong', { ...good, tid: '11111111-1111-1111-1111-111111111111' }); // tenant giả khai email trường
  await no('khacturong', { ...good, tid: AOF }); await no('khacturong', { tid: HUMG, preferred_username: 'a@gmail.com', email: '0000000002@student.humg.edu.vn' }); await no('khacturong', { tid: HUMG, preferred_username: 'a_gmail.com#EXT#@student.humg.edu.vn' });
  await no('loi', { ...good, aud: 'khac' }); await no('loi', { ...good, nonce: 'khac' }); await no('loi', { ...good, exp: 1 }); await no('loi', { ...good, iss: 'https://xau.test' });
  await no('hethan', good, { state: 'sai' }); await no('chuachophep', good, { error: 'access_denied', error_description: 'AADSTS65004: declined consent' }); await no('huy', good, { error: 'access_denied' });
  claims = good; const s = await start(); assert.equal((await get(`/auth/microsoft/xong?state=${s.state}&code=c`)).headers.get('location'), '/?loi=hethan', 'trình duyệt khác không dùng được');
  assert.equal((await get(`/auth/microsoft/xong?state=${ok.s.state}&code=c`, ok.s.ck)).headers.get('location'), '/?loi=hethan', 'mỗi lượt chỉ dùng một lần');
  db.run('INSERT INTO bans VALUES(?,?,?)', good.preferred_username, 'x', 1); await no('khoa', good);
  assert.match((await (await get('/auth/options?loi=khoa')).json()).error, /bị khoá/); assert.equal((await (await get('/auth/options?loi=<b>')).json()).error, '');
});

test('gõ ngày sinh bằng bàn phím', () => {
  const type = keys => [...keys].reduce((v, c) => typeDate(v + c), '');
  assert.equal(type('25032004'), '25/03/2004'); assert.equal(type('25/03/2004'), '25/03/2004'); assert.equal(type('5/3/2004'), '05/03/2004'); assert.equal(type('5-3-20049'), '05/03/2004'); assert.equal(type('a/'), '');
  assert.equal(typeDate('2004-03-25'), '25/03/2004'); assert.equal(typeDate('25', true), '25'); assert.equal(typeDate('253'), '25/3');
  assert.equal(readDate('25/03/2004'), '2004-03-25'); assert.equal(readDate('29/02/2004'), '2004-02-29');
  for (const x of ['', '25/03', '25/03/04', '31/02/2004', '29/02/2005', '10/13/2004', '00/01/2004', '01/01/0204']) assert.equal(readDate(x), '');
  assert.equal(showDate('2004-03-25'), '25/03/2004'); assert.equal(showDate(''), '');
});

test('mỗi bản web có đường dẫn js, css riêng để trình duyệt không giữ bản cũ', async t => {
  const srv = createApp({ db: openDb(':memory:'), mailer: { live: true }, env: { PUBLIC_URL: 'https://a.test' } }).listen(0); t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r)); const get = p => fetch(`http://localhost:${srv.address().port}${p}`);
  for (const p of ['/', '/index.html', '/dieu-khoan', '/quan-tri']) {
    const r = await get(p), html = await r.text(), links = [...html.matchAll(/(?:href|src)="(\/[^"]*\.(?:js|css))"/g)].map(m => m[1]);
    assert.equal(r.headers.get('cache-control'), 'no-cache'); assert.ok(links.length, p);
    for (const l of links) { assert.match(l, /^\/v\/[0-9a-f]{12}\//); const f = await get(l); assert.equal(f.status, 200, l); assert.match(f.headers.get('cache-control'), /immutable/); await f.text(); }
  }
  const old = await get('/v/000000000000/js/app.js'); assert.equal(old.status, 404); assert.equal(old.headers.get('cache-control'), 'no-store');
});

test('danh mục môn: không trùng, tìm theo dấu, không dấu và chữ viết tắt', () => {
  assert.equal(new Set(SUBJECT_NAMES.map(same)).size, SUBJECT_NAMES.length);
  for (const k of ['humg', 'aof']) for (const s of SUBJECTS) if (s[k] !== '*') assert.ok(s[k].every(i => i < Object.keys(MAJORS[k]).length));
  const top = (q, school = 'humg') => search(SUBJECTS, q, { school }).map(x => x.name);
  assert.equal(top('kinh tế vĩ')[0], 'Kinh tế vĩ mô'); assert.equal(top('kinh tế vi')[0], 'Kinh tế vi mô'); assert.equal(top('csdl')[0], 'Cơ sở dữ liệu');
  assert.ok(top('giai tich').includes('Giải tích 1')); assert.equal(top('HOÁ HỌC ĐẠI')[0], 'Hóa học đại cương'); assert.deepEqual(top('  '), []);
  assert.equal(known(SUBJECT_NAMES, 'Hoá học đại cương'), 'Hóa học đại cương'); assert.equal(known(SUBJECT_NAMES, 'triet hoc mac lenin'), 'Triết học Mác - Lênin'); assert.equal(known(SUBJECT_NAMES, 'Môn không có'), undefined);
});
test('số gõ bằng bàn phím tiếng Việt', () => assert.equal(digits('ăâêô\u0300\u0309\u0303\u0301\u0323đ/9'), '1234567890/9'));
test('tên tự thêm: chặn link, số điện thoại', () => {
  assert.equal(cleanName('  lập trình   C ').name, 'Lập trình C'); assert.equal(cleanName('C++ nâng cao').name, 'C++ nâng cao');
  for (const bad of ['', 'a', '123', 'xem http://a.vn', 'shop.com hay', 'Gọi 0912 345 678', '<b>x</b>', 'x'.repeat(81), null, {}]) assert.ok(cleanName(bad).error, String(bad));
});
test('môn, ngành, chuyên ngành tự thêm dùng chung cho mọi người, quản trị gỡ được', async t => {
  const codes = {}, db = openDb(':memory:');
  const srv = createApp({ db, mailer: { live: false, async sendCode(e, c) { codes[e] = c; } }, env: { ADMIN_EMAILS: 'ad@student.humg.edu.vn' } }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/api`;
  const login = async email => {
    let ck = ''; const call = async (m, p, b, st = 200) => { const r = await fetch(url + p, { method: m, headers: { 'Content-Type': 'application/json', cookie: ck }, body: b && JSON.stringify(b) }); ck = r.headers.get('set-cookie')?.split(';')[0] || ck; const j = await r.json(); assert.equal(r.status, st, JSON.stringify(j)); return j; };
    await call('POST', '/auth/request', { email }); await call('POST', '/auth/verify', { email, code: codes[email] });
    await call('GET', '/added', undefined, 403); await call('POST', '/me/agree', { version: TERMS, terms: true, data: true, private: true }); return call;
  };
  const A = await login('ad@student.humg.edu.vn'), B = await login('bb@student.humg.edu.vn'), C = await login('cc@aof.edu.vn');
  await A('PUT', '/me', { ...base, subjects: ['Môn lạ chưa thêm'] }, 400); await A('PUT', '/me', { ...base, major: 'Ngành lạ' }, 400); await A('PUT', '/me', { ...base, spec: 'Lạ' }, 400);
  assert.equal((await B('POST', '/added', { kind: 'subject', name: 'lập trình Rust' })).name, 'Lập trình Rust');
  assert.equal((await C('POST', '/added', { kind: 'subject', name: 'LẬP TRÌNH RUST' })).name, 'Lập trình Rust');
  assert.equal((await C('POST', '/added', { kind: 'subject', name: 'Hoá học đại cương' })).name, 'Hóa học đại cương');
  assert.deepEqual((await C('GET', '/added')).subjects, ['Lập trình Rust']);
  await B('POST', '/added', { kind: 'major', name: 'Kỹ thuật hạt nhân' }); assert.deepEqual((await C('GET', '/added')).majors, []);
  await B('POST', '/added', { kind: 'spec', name: 'Lò phản ứng', major: 'Không có' }, 400); await B('POST', '/added', { kind: 'spec', name: 'Lò phản ứng', major: 'Kỹ thuật hạt nhân' });
  const p = { ...base, major: 'Kỹ thuật hạt nhân', spec: 'Lò phản ứng', subjects: ['Lập trình Rust', 'Giải tích 1'] };
  assert.equal((await A('PUT', '/me', p)).me.profile.spec, 'Lò phản ứng'); await C('PUT', '/me', p, 400);
  await C('PUT', '/me', { ...base, subjects: ['Lập trình Rust'] }); await C('GET', '/admin', undefined, 404);
  let bd = await A('GET', '/admin'); assert.equal(bd.added.length, 3); assert.equal(bd.added.find(x => x.kind === 'subject').email, 'bb@student.humg.edu.vn');
  bd = await A('POST', `/admin/added/${bd.added.find(x => x.kind === 'subject').id}/remove`, {}); assert.equal(bd.added.length, 2);
  assert.deepEqual((await A('GET', '/me')).me.profile.subjects, ['Giải tích 1']); await B('POST', '/added', { kind: 'subject', name: 'lập trình rust' }, 400);
  await B('DELETE', '/me', { confirm: 'XOA' }); assert.deepEqual((await A('GET', '/added')).majors, ['Kỹ thuật hạt nhân']);
});

test('nhắn tin: nhãn dán, gửi lại không trùng, đã xem, giới hạn 5 người, cảnh báo từ 3 người', async t => {
  const db = openDb(':memory:'), srv = createApp({ db, mailer: { live: false, async sendCode() {} }, env: {} }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/api`, { createHash } = await import('node:crypto');
  const mk = (id, gender, wants) => { db.run('INSERT INTO users(id,email,school,profile,ready,created,agreed) VALUES(?,?,?,?,1,1,?)', id, id + '@student.humg.edu.vn', 'humg', JSON.stringify({ ...base, name: 'Ten' + id, gender, wants }), TERMS); const tok = 'tok' + id; db.run('INSERT INTO sessions VALUES(?,?,?)', createHash('sha256').update(tok).digest('hex'), id, Date.now() + 1e9); return tok; };
  const names = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5'], call = tok => async (m, p, b, st = 200) => { const r = await fetch(url + p, { method: m, headers: { 'Content-Type': 'application/json', cookie: 'pv_session=' + tok }, body: b && JSON.stringify(b) }), j = await r.json(); assert.equal(r.status, st, JSON.stringify(j)); return j; };
  const A = call(mk('aa', 'nam', ['nu'])), F = names.map(n => call(mk(n, 'nu', ['nam'])));
  names.forEach((n, i) => db.run('INSERT INTO matches(id,a,b,ts) VALUES(?,?,?,?)', 'm' + i, 'aa', n, Date.now()));
  const say = (i, b, st) => A('POST', `/matches/m${i}/messages`, b, st);
  const one = await say(0, { sticker: 'chao', cid: 'tam-0001' }); assert.equal(one.message.kind, 'sticker'); assert.equal(one.message.cid, 'tam-0001');
  assert.equal((await say(0, { sticker: 'chao', cid: 'tam-0001' })).message.id, one.message.id); assert.equal(db.get('SELECT COUNT(*) n FROM messages').n, 1);
  await say(0, { sticker: 'la' }, 400); await say(0, { sticker: '__proto__' }, 400);
  assert.equal((await A('GET', '/matches/m0')).match.seen, 0); await F[0]('GET', '/matches/m0'); assert.equal((await A('GET', '/matches/m0')).match.seen, one.message.id);
  await say(1, { text: 'a' }); assert.equal((await F[0]('GET', '/matches/m0')).match.many, false);
  await say(2, { text: 'a' }); const v = (await F[0]('GET', '/matches/m0')).match; assert.equal(v.many, true); assert.ok(!JSON.stringify(v).includes('Tenf1'));
  assert.equal((await A('GET', '/matches/m0')).match.many, false);
  await say(3, { text: 'a' }); await say(4, { text: 'a' }); const tk = (await A('GET', '/matches')).talk; assert.deepEqual([tk.n, tk.max, tk.many], [5, 5, 3]);
  assert.match((await say(5, { text: 'a' }, 409)).error, /5 người/); await A('POST', '/matches/m5/dates', { spot: 'n10262933717', at: Date.now() + 36e5 }, 409);
  await say(4, { text: 'vẫn nhắn được' }); await F[5]('POST', '/matches/m5/messages', { text: 'chào' }); await say(5, { text: 'a' }, 409);
  await A('DELETE', '/matches/m4'); await say(5, { text: 'a' });
  db.run("UPDATE messages SET ts=ts-1296000000 WHERE sender='aa'"); assert.equal((await A('GET', '/matches')).talk.n, 0);
});

test('ảnh hồ sơ: tối đa 9, sắp thứ tự, xoá, ảnh cũ vẫn còn', async t => {
  const { createHash } = await import('node:crypto'), db = openDb(':memory:'), srv = createApp({ db, mailer: { live: false, async sendCode() {} }, env: {} }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/api`, jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]), dir = new URL('../data/photos/', import.meta.url);
  for (const id of ['aa', 'bb']) { db.run('INSERT INTO users(id,email,school,profile,ready,created,agreed) VALUES(?,?,?,?,1,1,?)', id, id + '@student.humg.edu.vn', 'humg', JSON.stringify(base), TERMS); db.run('INSERT INTO sessions VALUES(?,?,?)', createHash('sha256').update('t' + id).digest('hex'), id, Date.now() + 1e9); }
  const call = tok => async (m, p, b, st = 200) => { const bin = Buffer.isBuffer(b), r = await fetch(url + p, { method: m, headers: { 'Content-Type': bin ? 'image/jpeg' : 'application/json', cookie: 'pv_session=' + tok }, body: bin ? b : b && JSON.stringify(b) }); assert.equal(r.status, st); return r.headers.get('content-type')?.includes('json') ? r.json() : r.arrayBuffer(); };
  const A = call('taa'), B = call('tbb'); let me; const file = u => new URL(u.split('/').pop(), dir);
  t.after(() => me?.photos.forEach(u => fs.rmSync(file(u), { force: true })));
  for (let i = 0; i < 9; i++) me = (await A('POST', '/me/photo', jpg)).me;
  assert.equal(me.photos.length, 9); assert.equal(me.photo, me.photos[0]); await A('POST', '/me/photo', jpg, 400);
  const l = [me.photos[8], ...me.photos.slice(0, 8)]; me = (await A('PUT', '/me/photos', { photos: l })).me; assert.deepEqual(me.photos, l); assert.equal(me.photo, l[0]);
  await A('PUT', '/me/photos', { photos: l.slice(1) }, 409); await A('PUT', '/me/photos', { photos: Array(9).fill(l[0]) }, 409); await A('PUT', '/me/photos', { photos: ['../../x', ...l.slice(1)] }, 409);
  for (const u of l) await B('GET', u.replace('/api', '')); const n = l[0].split('/').pop(); await B('DELETE', '/me/photo/' + n, undefined, 404);
  me = (await A('DELETE', '/me/photo/' + n)).me; assert.equal(me.photo, l[1]); await B('GET', '/photo/' + n, undefined, 404); await new Promise(r => setTimeout(r, 50)); assert.ok(!fs.existsSync(file(l[0])));
  db.run("UPDATE users SET photos=NULL WHERE id='aa'"); assert.deepEqual((await A('GET', '/me')).me.photos, [l[1]]); db.run("UPDATE users SET photos=? WHERE id='aa'", JSON.stringify(l.slice(1).map(u => u.split('/').pop())));
  await A('DELETE', '/me', { confirm: 'XOA' }); await new Promise(r => setTimeout(r, 80)); assert.ok(l.every(u => !fs.existsSync(file(u))));
});

test('lượt thích: không lộ người thích mình, rút lại được, đếm lượt đã thích, hồ sơ đầy đủ lên trước', async t => {
  const { createHash } = await import('node:crypto'), db = openDb(':memory:'), srv = createApp({ db, mailer: { live: false, async sendCode() {} }, env: {} }).listen(0);
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/api`;
  const mk = (id, gender, wants, o = {}) => { db.run('INSERT INTO users(id,email,school,profile,ready,created,agreed) VALUES(?,?,?,?,1,1,?)', id, id + '@student.humg.edu.vn', 'humg', JSON.stringify({ ...base, name: 'Ten' + id, gender, wants, ...o }), TERMS); db.run('INSERT INTO sessions VALUES(?,?,?)', createHash('sha256').update('t' + id).digest('hex'), id, Date.now() + 1e9);
    return async (m, p, b, st = 200) => { const r = await fetch(url + p, { method: m, headers: { 'Content-Type': 'application/json', cookie: 'pv_session=t' + id }, body: b && JSON.stringify(b) }), j = await r.json(); assert.equal(r.status, st, JSON.stringify(j)); return j; }; };
  const A = mk('aa', 'nam', ['nu']), B = mk('bb', 'nu', ['nam']); mk('cc', 'nu', ['nam']); mk('dd', 'nu', ['nam'], { bio: 'Chào', answer: 'x', hobbies: ['a', 'b', 'c'], spots: ['s'] });
  assert.equal((await A('GET', '/discover')).people[0].id, 'dd');
  await B('POST', '/swipe', { to: 'aa', liked: true });
  const l = await A('GET', '/likes'); assert.deepEqual(l.in, [{ school: 'humg', year: 2, same: l.in[0].same }]); assert.ok(!/Tenbb|"bb"|photo/.test(JSON.stringify(l))); assert.equal((await A('GET', '/matches')).talk.fans, 1);
  const o = await B('GET', '/likes'); assert.equal(o.out[0].name, 'Tenaa'); assert.ok(!JSON.stringify(o).includes('@')); assert.equal((await B('GET', '/matches')).talk.sent, 1);
  await B('POST', '/likes/withdraw', { id: 'cc' }, 404); assert.equal((await B('POST', '/likes/withdraw', { id: 'aa' })).out.length, 0); assert.equal((await A('GET', '/likes')).in.length, 0);
  db.run("DELETE FROM swipes"); await B('POST', '/swipe', { to: 'aa', liked: true }); assert.ok((await A('POST', '/swipe', { to: 'bb', liked: true })).match); assert.deepEqual(await A('GET', '/likes'), { in: [], out: [] }); assert.deepEqual((await B('GET', '/likes')).out, []);
  await B('POST', '/likes/withdraw', { id: 'aa' }, 404);
});

test('trang đầu: địa chỉ ảnh xem trước theo PUBLIC_URL', async t => {
  const srv = createApp({ db: openDb(':memory:'), mailer: { live: true }, env: { PUBLIC_URL: 'https://a.test/' } }).listen(0); t.after(() => { srv.closeAllConnections(); srv.close(); });
  await new Promise(r => srv.once('listening', r));
  const h = await (await fetch(`http://127.0.0.1:${srv.address().port}/`)).text(); assert.ok(h.includes('content="https://a.test/anh/phovien-1.jpg"') && !h.includes('%URL%'));
});

test('khởi động lại máy chủ: mã đang chờ vẫn dùng được', async t => {
  const db = openDb(':memory:'), env = { OTP_SECRET: 'khoa' }; let last; const mailer = { live: true, async sendCode(_, c) { last = c; } };
  const run = async () => { const srv = createApp({ db, mailer, env }).listen(0); await new Promise(r => srv.once('listening', r)); t.after(() => { srv.closeAllConnections(); srv.close(); }); return (p, b) => fetch(`http://127.0.0.1:${srv.address().port}/api/auth/${p}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); };
  const email = '0000000123@student.humg.edu.vn', A = await run(); assert.equal((await A('request', { email })).status, 200);
  const B = await run(); assert.equal((await B('verify', { email, code: last })).status, 200);
});
