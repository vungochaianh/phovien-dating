import { showDate, typeDate, readDate } from './ngay.js';
import { digits, digitKey } from './so.js';
import { search, known } from './tim.js';
import { SCHOOLS, MAJORS, GOALS, GENDERS, HOBBIES, PROMPTS, DAYS, DAYS_LONG, SLOTS, KINDS } from './catalog.js';
import { $, $$, esc, api, icon, avatar, hm, local, when, nextSlot, shrink } from './util.js';
import { gaps, percent } from './day.js';
import { STICKERS, sticker } from './nhan.js';
import { buildGraph } from './graph.js';

const view = $('#view'), nav = $('#nav'), dlg = $('#dlg');
const S = { me: null, tab: 'swipe', people: [], filter: { school: '', goal: '', subject: '' }, matches: [], chat: null, msgs: [], tables: [], spot: null, kind: '', stats: { now: {}, love: {} }, checkin: null, draft: null, step: 0, back: null, login: { microsoft: false, error: '', domains: null } };
const HUMG = '#58b7e8', AOF = '#ff8a5e';
let map = null, G = null, data = { spots: [] }, spots = {}, GATE = {}, stream = null, SUBJECTS = [], ADDED = { subjects: [], majors: [], specs: {} };

let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); };
const oops = e => { if (e.status === 401 && S.me) { S.me = null; landing(); } toast(e.message); };
const mobile = () => matchMedia('(max-width:760px)').matches;
const demoTag = p => p.demo ? '<span class="demo">Hồ sơ mẫu</span>' : '';
const spotName = id => spots[id]?.name || 'Địa điểm cũ';
const legCache = {};
const legs = id => legCache[id] ||= { humg: G.route(GATE.humg, spots[id].p), aof: G.route(GATE.aof, spots[id].p) };
const isFree = () => S.tab === 'map' && !S.chat;

// ---------------- vào cửa ----------------
const DUOI = { humg: ['student.humg.edu.vn'], aof: ['std.aof.edu.vn', 'aof.edu.vn'] }, duoi = () => S.login.domains || DUOI;
// Dưới ô email: chào đúng trường, hoặc chỉ ra các đuôi được nhận. Chạm vào đuôi để điền nhanh
function tails(v) {
  v = v.trim().toLowerCase(); const at = v.indexOf('@'), d = at < 0 ? '' : v.slice(at + 1), all = Object.entries(duoi()), s = d && all.find(([, l]) => l.includes(d))?.[0];
  if (s) return `Chào bạn <b class="${s}">${SCHOOLS[s].name}</b>`;
  const sai = d && !all.some(([, l]) => l.some(x => x.startsWith(d)));
  return `<p${sai ? ' class="sai"' : ''}>${sai ? `Không nhận đuôi @${esc(d)}. ` : ''}Chỉ nhận email trường${sai ? '' : ', chạm để điền đuôi'}:</p><div class="duoi">${all.map(([k, l]) => `<div><span>${SCHOOLS[k].short}</span><p>${l.map(x => `<button type="button" class="${k}" data-duoi="${x}">@${x}</button>`).join('')}</p></div>`).join('')}</div>`;
}
function landing() {
  stream?.close(); stream = null; dlg.close(); nav.hidden = true; document.body.className = 'landing';
  view.innerHTML = `<div class="hero"><h1 class="logo"><img src="/icon.svg" alt="">Phố Viên</h1>
    <p class="tay gui">Gửi bạn, người cũng hay đi qua Lê Văn Hiến,</p><blockquote class="tay poem">“Trai khôn lấy vợ ngân hàng<br>Gái khôn đến cổng công an tìm chồng<br>Trăm năm đẹp nhất hoa hồng<br>Lấy chồng khổ nhất là chồng IT”</blockquote>
    <form class="gate" id="fmail" novalidate>${S.login.microsoft ? '<a class="btn go wide" href="/api/auth/microsoft">Đăng nhập bằng email trường</a><p class="hoac">hoặc nhận mã qua thư</p>' : ''}<input id="mail" type="email" aria-label="Email sinh viên" autocomplete="email" inputmode="email" placeholder="Email sinh viên" required aria-describedby="who">
    <div class="who" id="who">${tails('')}</div><p class="err" role="alert">${esc(S.login.error)}</p><button class="btn ${S.login.microsoft ? '' : 'go '}wide">${icon('heart')}Gửi mã cho mình</button></form></div>`; const w = !S.login.error && waitCode.get(); if (w) codeForm(w.email, w.live); S.login.error = '';
  if (map) { map.pins(false); map.light([]); map.select(null); mobile() ? map.inset(0, 0, innerHeight * .33) : map.inset(Math.min(640, innerWidth * .52), 0, 0); map.setTime(18.1); map.overview(0); map.drift(true);
    const l = legs('n10262933717'); map.showRoutes([{ path: l.humg.path, color: HUMG }, { path: l.aof.path, color: AOF }]); }
}
// Nhớ bước nhập mã: sang trang thư bị giữ rồi quay lại, điện thoại hay tải lại trang
const again = () => Math.ceil(((waitCode.get()?.at || 0) + 12e4 - Date.now()) / 1e3); // đợi 2 phút mới cho gửi lại
function waitTick() {
  const p = $('#doi'); if (!p) return; const w = waitCode.get(), s = w ? Math.max(0, Math.floor((Date.now() - w.at) / 1e3)) : 0, m = Math.floor(s / 60), n = again();
  const t = !w ? '' : s < 360 ? `<b>Thư thường mất 2 đến 6 phút mới tới.</b> Bạn cứ để trang này mở. Đã gửi ${m ? `${m} phút` : 'vài giây'} trước.` : `<b>Đã gửi ${m} phút mà chưa thấy?</b> Thư nhiều khả năng đang bị trường giữ, xem cách lấy ở dưới.`;
  if (p._t !== t) { p.innerHTML = p._t = t; p.classList.toggle('lau', s >= 360); } $('[data-act=again]').textContent = n > 0 ? `Gửi lại sau ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : 'Gửi lại mã'; $('[data-act=again]').disabled = n > 0;
}
setInterval(waitTick, 1000);
const waitCode = { save(email, live) { try { localStorage.setItem('pv-ma', JSON.stringify({ email, live, at: Date.now(), until: Date.now() + 18e5 })); } catch { /* chế độ riêng tư */ } }, clear() { try { localStorage.removeItem('pv-ma'); } catch { /* như trên */ } },
  get() { try { const v = JSON.parse(localStorage.getItem('pv-ma')); return v?.until > Date.now() ? v : null; } catch { return null; } } };
function codeForm(email, live) {
  $('.gate').outerHTML = `<form class="gate" id="fcode" data-email="${esc(email)}" novalidate><label class="f" for="code">Mã 6 số gửi tới ${esc(email)}<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••"></label>
    <p class="err" role="alert"></p><button class="btn go wide">Vào phố</button>${live ? '<p class="cho" id="doi"></p>' : ''}
    ${live ? `<section class="giu"><h2>Không thấy thư? Trường có thể đang giữ lại</h2><a class="btn wide" href="https://security.microsoft.com/quarantine" target="_blank" rel="noopener">Mở mục thư bị giữ</a><ol><li>Bấm nút trên, đăng nhập bằng <b>email trường</b>.</li><li>Tìm thư Phố Viên <b>mới nhất</b>. Mã 6 số nằm ngay ở tiêu đề.</li><li>Quay lại đây nhập mã. Bấm thêm <b>Release</b> (Phát hành) ở thư đó để lần sau dễ nhận hơn.</li></ol><p>Hoặc xem mục Thư rác (Junk) trong <a href="https://outlook.office.com/mail/junkemail" target="_blank" rel="noopener">Outlook</a>. Mã dùng được trong 30 phút.</p></section>` : '<p class="who">Chưa cài đặt gửi email, nên mã đang được in ở cửa sổ dòng lệnh chạy máy chủ.</p>'}
    <div class="lai2"><button type="button" class="link" data-act="again">Gửi lại mã</button><button type="button" class="link" data-act="other">Dùng email khác</button></div></form>`; waitTick(); $('#code').focus();
}
const tick = (id, html) => `<label class="tick" for="${id}"><input type="checkbox" id="${id}"><span>${html}</span></label>`;
function consent() {
  document.body.className = 'app solo'; nav.hidden = true;
  if (map) { map.drift(false); map.clearRoute(); mobile() ? map.inset(0, 0, 0) : map.inset(514, 0, 0); }
  view.innerHTML = `<div class="head"><h2>Trước khi vào phố</h2><button class="link" data-act="logout">Thoát</button></div><form class="scroll form" id="fagree" novalidate>
    <p>Đọc <a href="/dieu-khoan" target="_blank" rel="noopener">điều khoản và quyền riêng tư</a>, rồi chọn từng mục nếu bạn đồng ý.</p>
    ${tick('a1', 'Mình đủ 18 tuổi và đồng ý với điều khoản sử dụng.')}
    ${tick('a2', 'Cho phép dùng hồ sơ, ảnh, tin nhắn và lời hẹn của mình để web hoạt động.')}
    ${tick('a3', 'Cho phép dùng giới tính, người mình muốn gặp và kiểu quan hệ đang tìm để gợi ý người hợp. Đây có thể là dữ liệu nhạy cảm.')}
    <p class="hint">Bạn rút lại được bất cứ lúc nào bằng cách xoá tài khoản trong mục Mình.</p><p class="err" role="alert"></p><button class="btn go wide">Đồng ý và tiếp tục</button>
    <button type="button" class="link" data-act="delete">Không đồng ý, xoá tài khoản</button></form>`;
}
async function enter(me, checkin) {
  S.me = me; S.checkin = checkin || null;
  if (!me.agreed) return consent();
  if (!me.ready) return wizard();
  document.body.className = 'app'; nav.hidden = false; if (map) { map.drift(false); map.clearRoute(); map.pins(true); }
  connect(); await Promise.all([loadMatches(), loadStats()]); go('swipe');
}
function connect() {
  stream?.close(); stream = new EventSource('/api/events'); let first = true;
  const on = (t, f) => stream.addEventListener(t, e => f(JSON.parse(e.data)));
  stream.onopen = async () => { if (!first) { await loadMatches(); if (S.chat) syncChat(S.chat.id); } first = false; };
  on('message', async m => {
    addMsg(m); if (S.chat?.id === m.mid) { if (m.sender !== S.me.id) typing(false); drawLog(); if (!document.hidden && m.sender !== S.me.id) api('POST', `/matches/${m.mid}/read`).catch(() => {}); }
    await loadMatches(); if (m.sender !== S.me.id && S.chat?.id !== m.mid) toast(`${S.matches.find(x => x.id === m.mid)?.person.name || 'Có người'} vừa nhắn cho bạn`);
  });
  on('typing', m => { if (S.chat?.id === m.mid) typing(true); });
  on('read', m => { const x = S.matches.find(a => a.id === m.mid); if (x) x.seen = m.id; if (S.chat?.id === m.mid) { S.chat.seen = m.id; drawLog(); } });
  on('date', async m => { addMsg(m); if (S.chat?.id === m.mid) drawLog(); await loadMatches(); if (m.status === 'yes' && m.sender === S.me.id) toast('Người ấy nhận lời rồi!'); });
  on('liked', async m => { await loadMatches(); if (S.tab === 'likes') { S.likes = await api('GET', '/likes').catch(() => S.likes); if (S.tab === 'likes') drawLikes(); } if (!m.back) toast('Có người vừa thích bạn!'); });
  on('match', async m => { await loadMatches(); toast(`Bạn và ${m.name} vừa thương nhau!`); });
  on('table', async m => { toast(`${m.name} vừa ngồi vào bàn ${m.subject} của bạn`); if (S.tab === 'tables') loadTables(); });
  on('refresh', async () => { await loadMatches(); if (S.chat && !S.matches.some(m => m.id === S.chat.id)) { S.chat = null; go('chat'); toast('Cuộc trò chuyện này đã đóng.'); } drawMany(); });
}
async function loadMatches() { try { const r = await api('GET', '/matches'); S.matches = r.matches; S.talk = r.talk; const open = S.chat && !document.hidden && S.matches.find(m => m.id === S.chat.id); if (open) open.unread = 0; drawNav(); if (S.tab === 'chat' && !S.chat) drawChats(); } catch (e) { oops(e); } }
async function loadStats() { try { S.stats = await api('GET', '/spots'); map?.counts(S.stats.now); } catch (e) { oops(e); } }

// ---------------- điều hướng ----------------
const TABS = { swipe: ['heart', 'Gặp gỡ'], map: ['map', 'Bản đồ'], tables: ['book', 'Bàn học'], chat: ['chat', 'Tin nhắn'], me: ['me', 'Mình'] };
function drawNav() {
  const n = S.matches.reduce((s, m) => s + (m.unread || !m.last ? 1 : 0), 0);
  nav.innerHTML = '<img src="/icon.svg" alt="">' + Object.entries(TABS).map(([k, [i, t]]) => `<button data-tab="${k}" ${S.tab === k || (k === 'swipe' && S.tab === 'likes') ? 'aria-current="page"' : ''}>${icon(i)}${t}${k === 'chat' && n ? `<em aria-label="${n} mục mới">${n}</em>` : k === 'me' && S.me.ready && myGaps().length ? '<em class="dot" aria-label="Hồ sơ còn thiếu"></em>' : ''}</button>`).join(''); drawTips();
}
function shell() {
  document.body.className = 'app' + (isFree() ? ' free' : '') + (S.chat ? ' solo' : ''); nav.hidden = !!S.chat && mobile();
  if (map) mobile() ? map.inset(0, 0, isFree() ? (S.spot ? innerHeight * .5 : 60) : 0) : map.inset(isFree() ? (S.spot ? 480 : 84) : 514, 0, 0);
}
function go(tab) {
  S.tab = tab; S.chat = null; S.spot = null; if (map) { map.clearRoute(); map.light([]); map.select(null); } shell(); drawNav();
  if (tab === 'swipe') loadPeople(); if (tab === 'map') { drawMap(); map?.overview(1300); loadStats().then(() => isFree() && drawMap()); }
  if (tab === 'tables') loadTables(); if (tab === 'chat') { drawChats(); loadMatches(); map?.overview(1300); } if (tab === 'me') { drawMe(); map?.light(S.me.profile.spots); }
  view.focus({ preventScroll: true });
}

// ---------------- nhắc nhở ----------------
const myGaps = (p = S.me.profile) => gaps(p, S.me.photos.length);
const hushed = k => { try { return +localStorage.getItem('pv-an-' + k) > Date.now(); } catch { return false; } };
const lazy = () => S.talk && !S.talk.n && S.talk.sent >= 10; // thích nhiều mà chưa nhắn với ai
const waits = () => S.matches.find(m => !m.last || m.last.sender !== S.me.id);
function drawTips() {
  const l = $('.luot'), b = $('#nhac'); if (!l || !b) return; const n = S.talk?.fans || 0, g = myGaps();
  l.innerHTML = `<span>${icon('heart')}${n || ''}</span>Lượt thích`; l.setAttribute('aria-label', n ? `Lượt thích, ${n} người đã thích bạn` : 'Lượt thích'); l.classList.toggle('co', !!n);
  const tip = (k, t, a) => `<div class="nhac"><button data-${a}>${t}</button><button class="ico" data-hush="${k}" aria-label="Ẩn lời nhắc này">${icon('x')}</button></div>`, w = waits();
  b.innerHTML = lazy() && !hushed('thich') ? tip('thich', `Thích ${S.talk.sent} người rồi mà chưa tìm hiểu ai à? <b>${w ? `Nhắn cho ${esc(w.person.name)}` : 'Xem gợi ý'}</b>`, 'act="nudge"')
    : g.length && !hushed('hoso') ? tip('hoso', `Hồ sơ mới đủ ${percent(g)}%. <b>${g[0][1]}</b> để được chú ý hơn`, `gap="${g[0][0]}"`) : '';
}
function nudgeBox() {
  const w = waits(), g = myGaps();
  dlg.className = ''; dlg.innerHTML = `<div class="form nudge">${sticker('doi_roi')}<h2>Bạn đã thích nhiều người rồi mà vẫn chưa bắt đầu tìm hiểu ai à?</h2><p>${w ? `${esc(w.person.name)} cũng thích bạn và đang đợi một lời chào.` : `Bạn đã thích ${S.talk.sent} người, chưa ai thích lại. ${g.length ? 'Hồ sơ đầy đủ được xếp lên trước khi người khác lướt, bạn bổ sung thử nhé.' : 'Thử mở một bàn học để gặp mọi người ngoài đời nhé.'}`}</p>
  ${w ? `<button class="btn go" data-chat="${w.id}">Nhắn cho ${esc(w.person.name)}</button>` : g.length ? `<button class="btn go" data-gap="${g[0][0]}">${g[0][1]}</button>` : '<button class="btn go" data-tab="tables">Xem bàn học</button>'}<button class="btn" data-act="close">Để sau</button></div>`; dlg.showModal();
}
const PLACE = { anh: '#anh', bio: '#bio', answer: '#answer', free: '#ranh', spots: '#chongoi', hobbies: '#sothich', subq: '#subq' };
function showGap(k) {
  if (dlg.open) dlg.close(); if (S.tab !== 'me' || S.chat) { S.gap = k; return go('me'); }
  const e = $(PLACE[k]); if (!e) return; const box = e.closest('fieldset,label') || e; box.scrollIntoView({ block: 'center', behavior: 'smooth' }); box.classList.remove('chi'); void box.offsetWidth; box.classList.add('chi'); (e.matches('input,textarea') ? e : $('button,input', e))?.focus({ preventScroll: true });
}
function drawDay() {
  const b = $('#day'); if (!b || !S.draft) return; const g = myGaps(S.draft), n = percent(g), h = g.length ? `<p><b>Hồ sơ đầy đủ ${n}%</b></p><div class="thanh" role="img" aria-label="${n}%"><i style="width:${n}%"></i></div><p class="hint">Bổ sung mấy mục này để được xếp lên trước và có nhiều người chú ý hơn:</p><div class="chips">${g.map(([k, t]) => `<button type="button" class="chip" data-gap="${k}">${t}</button>`).join('')}</div>` : '<p><b>Hồ sơ đã đầy đủ.</b> Bạn đang được xếp lên trước khi người khác lướt.</p>';
  if (b._h !== h) b.innerHTML = b._h = h;
}

// ---------------- lượt thích ----------------
const shadow = i => `<svg viewBox="0 0 120 120" aria-hidden="true"><rect width="120" height="120" fill="${['#ffd3cb', '#cfe8f6', '#ffdcc2', '#e7d3ea'][i % 4]}"/><circle cx="60" cy="50" r="24" fill="${['#e2869a', '#7fb9d8', '#eda27c', '#b48cba'][i % 4]}"/><path d="M14 124c4-34 22-44 46-44s42 10 46 44z" fill="${['#e2869a', '#7fb9d8', '#eda27c', '#b48cba'][i % 4]}"/></svg>`;
async function drawLikes(side = S.side || 'in') {
  S.side = side; const l = S.likes, seg = (k, t) => `<button data-side="${k}" aria-pressed="${side === k}">${t}${l ? ` (${l[k].length})` : ''}</button>`;
  view.innerHTML = `<div class="head"><button class="ico" data-tab="swipe" aria-label="Về phần gặp gỡ">${icon('back')}</button><h2>Lượt thích</h2></div><div class="seg">${seg('in', 'Thích mình')}${seg('out', 'Mình thích')}</div><div class="scroll">${!l ? '' : side === 'in'
    ? l.in.length ? `<p class="hint">Phố Viên giữ kín đó là ai. Họ nằm trong số những người bạn sắp lướt, thích lại là hai bạn nhắn được cho nhau.</p><div class="fans">${l.in.map((p, i) => `<div class="fan ${p.school}">${shadow(i)}<b>${SCHOOLS[p.school].short}, năm ${p.year}</b><span>${p.same ? `${p.same} điểm chung với bạn` : 'Đang chờ bạn lướt tới'}</span></div>`).join('')}</div><button class="btn go" data-act="meet">Lướt để gặp họ</button>`
      : `<div class="empty">${sticker('ngai')}<h2>Chưa có lượt thích mới</h2><p>${myGaps().length ? 'Hồ sơ đầy đủ được xếp lên trước khi người khác lướt.' : 'Hồ sơ của bạn đã đầy đủ. Ghé bàn học để nhiều người biết bạn hơn nhé.'}</p>${myGaps().length ? `<button class="btn go" data-gap="${myGaps()[0][0]}">${myGaps()[0][1]}</button>` : '<button class="btn go" data-tab="tables">Xem bàn học</button>'}</div>`
    : l.out.length ? `<p class="hint">Những người này chưa thích lại. Rút lại thì họ không được báo.</p><div>${l.out.map(p => `<div class="row"><span class="av">${avatar(p)}</span><span class="t"><h3>${esc(p.name)}</h3><p>${SCHOOLS[p.school].short}, năm ${p.year}</p></span><button class="btn sm" data-back="${esc(p.id)}">Rút lại</button></div>`).join('')}</div>`
      : `<div class="empty">${sticker('chao')}<h2>Không có lượt nào đang chờ</h2><p>Người bạn thích mà chưa thích lại sẽ nằm ở đây.</p><button class="btn go" data-tab="swipe">Đi gặp mọi người</button></div>`}</div>`;
}
async function openLikes() { S.likes = null; S.tab = 'likes'; drawLikes('in'); try { S.likes = await api('GET', '/likes'); if (S.tab === 'likes') drawLikes(); } catch (e) { oops(e); } }

// ---------------- gặp gỡ ----------------
const hello = () => { const h = new Date().getHours(), n = esc(S.me.profile.name.trim().split(/\s+/).pop()); return h < 5 ? `Khuya rồi, ${n} chưa ngủ à?` : h < 11 ? `Chào buổi sáng, ${n}` : h < 14 ? `${n} ăn trưa chưa?` : h < 18 ? `Chiều nay của ${n} thế nào?` : `Tối nay phố lên đèn rồi, ${n}`; };
async function loadPeople() {
  const f = S.filter, subs = S.me.profile.subjects, opt = (v, t, c) => `<option value="${esc(v)}" ${v === c ? 'selected' : ''}>${esc(t)}</option>`;
  view.innerHTML = `<div class="head"><div style="flex:1"><p class="tay">${hello()}</p><h2>Hôm nay gặp ai nhỉ?</h2></div><button class="luot" data-act="likes"></button></div><div id="nhac"></div><div class="filters">
    <select aria-label="Trường" data-filter="school">${opt('', 'Mọi trường', f.school)}${Object.entries(SCHOOLS).map(([k, s]) => opt(k, s.short, f.school)).join('')}</select>
    <select aria-label="Môn học" data-filter="subject">${opt('', 'Mọi môn', f.subject)}${subs.map(s => opt(s, s, f.subject)).join('')}</select>
    <select aria-label="Đang tìm" data-filter="goal">${opt('', 'Mọi kiểu', f.goal)}${Object.entries(GOALS).map(([k, g]) => opt(k, g, f.goal)).join('')}</select></div>
    <div class="deck"></div><div class="acts"><button class="round s" data-act="undo" aria-label="Quay lại người vừa bỏ qua">${icon('undo')}</button><button class="round" data-act="pass" aria-label="Bỏ qua">${icon('x')}</button><button class="round like" data-act="like" aria-label="Thích">${icon('heart')}</button><button class="round s" data-act="report" aria-label="Chặn hoặc báo cáo">${icon('dots')}</button></div>`;
  drawTips(); try { S.people = (await api('GET', '/discover?' + new URLSearchParams(f))).people; if (S.tab === 'swipe') drawDeck(); } catch (e) { oops(e); }
}
const weekGrid = (mine, theirs) => `<div class="week"><span></span>${DAYS.map(d => `<span>${d}</span>`).join('')}${SLOTS.map((s, i) => `<span class="r">${s}</span>` + DAYS.map((_, d) => { const k = d * 3 + i, a = theirs.includes(k), b = mine.includes(k); return `<i class="${a && b ? 'both' : a ? 'on' : ''}" title="${DAYS_LONG[d]}, ${s}${a && b ? ': cả hai cùng rảnh' : a ? ': bạn ấy rảnh' : ''}"></i>`; }).join('')).join('')}</div>`;
function sameLine(p) {
  const c = p.common, o = []; if (c.subjects.length) o.push(`cùng học ${c.subjects.slice(0, 2).join(', ')}`); if (c.spots.length) o.push(`cùng hay ngồi ${spotName(c.spots[0])}`);
  if (c.free.length) o.push(`cùng rảnh ${SLOTS[c.free[0] % 3].toLowerCase()} ${DAYS_LONG[Math.floor(c.free[0] / 3)]}`); if (!o.length && c.hobbies.length) o.push(`cùng mê ${c.hobbies[0].toLowerCase()}`);
  return o.length ? 'Hai bạn ' + o.slice(0, 2).join(' và ') : '';
}
const mini = (a, hit) => `<div class="mini">${a.map(x => `<span class="${hit.includes(x) ? 'hit' : ''}">${esc(x)}</span>`).join('')}</div>`;
// Nhiều ảnh: chạm nửa phải sang ảnh sau, nửa trái về ảnh trước
const picsHTML = p => !p.photos?.length ? avatar(p) : p.photos.map((u, i) => `<img src="${esc(u)}" alt="Ảnh ${i + 1} của ${esc(p.name)}" draggable="false" loading="${i ? 'lazy' : 'eager'}" ${i ? 'hidden' : ''}>`).join('') + (p.photos.length > 1 ? `<div class="vach" aria-hidden="true">${p.photos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div><button type="button" class="lat" data-lat="-1" aria-label="Ảnh trước"></button><button type="button" class="lat sau" data-lat="1" aria-label="Ảnh sau"></button>` : '');
function flip(b) {
  const box = b.closest('.pic'), l = $$('img', box), i = +box.dataset.i, n = i + +b.dataset.lat;
  if (!l[n]) { box.classList.remove('cung'); void box.offsetWidth; box.classList.add('cung'); return; }
  box.dataset.i = n; l.forEach((x, k) => { x.hidden = k !== n; }); $$('.vach i', box).forEach((x, k) => x.classList.toggle('on', k === n)); if (l[n + 1]) new Image().src = l[n + 1].src;
}
function cardHTML(p) {
  const c = p.common, me = S.me.profile, line = sameLine(p);
  return `<div class="band"><span>${esc(SCHOOLS[p.school].name)}</span>${demoTag(p)}</div><div class="body"><div class="pic" data-i="0">${picsHTML(p)}<div class="nm"><strong>${esc(p.name)}, ${p.age}</strong><p>${p.major ? esc(p.major) + ', năm' : 'Năm'} ${p.year}</p>${p.spec && p.spec !== p.major ? `<p>Chuyên ngành ${esc(p.spec)}</p>` : ''}</div></div>
  <div class="info">${line ? `<p class="same">${icon('heart')}${esc(line)}</p>` : ''}${p.bio ? `<p>${esc(p.bio)}</p>` : ''}${p.answer ? `<div class="quote"><p>${esc(p.prompt)}</p><p>${esc(p.answer)}</p></div>` : ''}
  <div><h3>Đang tìm</h3>${mini([GOALS[p.goal]], c.goal ? [GOALS[p.goal]] : [])}</div><div><h3>Môn đang học</h3>${mini(p.subjects, c.subjects)}</div>
  ${p.hobbies.length ? `<div><h3>Hay làm gì</h3>${mini(p.hobbies, c.hobbies)}</div>` : ''}${p.spots.length ? `<div><h3>Hay ngồi ở</h3>${mini(p.spots.map(spotName), c.spots.map(spotName))}</div>` : ''}
  <div><h3>Lịch rảnh${c.free.length ? `, trùng với bạn ${c.free.length} buổi (màu cam)` : ''}</h3>${weekGrid(me.free, p.free)}</div></div></div>`;
}
function drawDeck() {
  const d = $('.deck'); if (!d) return; const [p, q] = S.people;
  $$('.acts button').forEach(b => { b.disabled = !p && b.dataset.act !== 'undo'; });
  const loc = Object.values(S.filter).some(Boolean); $('.acts').hidden = !p;
  if (!p) { d.innerHTML = `<div class="empty">${sticker('doi')}<h2>${loc ? 'Không có ai khớp bộ lọc' : 'Hết người mới rồi'}</h2><p>${loc ? 'Bỏ bớt điều kiện để thấy nhiều người hơn.' : 'Có người mới hợp với bạn là hiện ở đây ngay. Trong lúc chờ, mở một bàn học hoặc nới khoảng tuổi trong hồ sơ nhé.'}</p>${loc ? '<button class="btn go" data-act="nofilter">Bỏ hết bộ lọc</button>' : '<button class="btn go" data-tab="tables">Xem bàn học</button>' + (S.passed ? '<button class="btn" data-act="undo">Quay lại người vừa bỏ qua</button>' : '')}</div>`; map?.light([]); return; }
  d.innerHTML = (q ? `<article class="card under ${q.school}" aria-hidden="true" inert>${cardHTML(q)}</article>` : '') + `<article class="card top ${p.school}" aria-label="Hồ sơ của ${esc(p.name)}"><span class="stamp y">Thương</span><span class="stamp n">Bỏ qua</span>${cardHTML(p)}</article>`;
  if (map && !mobile()) { map.light(p.spots); if (p.spots.length) map.frame(p.spots.map(s => spots[s].p)); }
  drag($('.card.top')); if (p.photos?.[1]) new Image().src = p.photos[1];
}
function drag(c) {
  let x0 = null, y0, dx = 0, on = false; const y = $('.stamp.y', c), n = $('.stamp.n', c);
  c.addEventListener('pointerdown', e => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; on = false; dx = 0; });
  c.addEventListener('pointermove', e => { if (x0 === null) return; dx = e.clientX - x0; if (!on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; on = true; c.setPointerCapture(e.pointerId); } c.style.transform = `translateX(${dx}px) rotate(${dx / 26}deg)`; y.style.opacity = Math.min(1, dx / 90); n.style.opacity = Math.min(1, -dx / 90); });
  const end = e => { if (x0 === null) return; x0 = null; if (on && e.type === 'pointerup' && Math.abs(dx) > 100) return swipe(dx > 0); c.style.transform = ''; y.style.opacity = n.style.opacity = 0; };
  c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('click', e => { if (on) { e.stopPropagation(); on = false; } }, true); // vừa kéo thẻ thì không lật ảnh
}
let busy = false;
async function swipe(liked) {
  const p = S.people[0], c = $('.card.top'); if (!p || busy) return; busy = true;
  c.classList.add('out'); $(liked ? '.stamp.y' : '.stamp.n', c).style.opacity = 1; c.style.transform = `translateX(${liked ? 130 : -130}%) rotate(${liked ? 16 : -16}deg)`; c.style.opacity = 0;
  try { const [r] = await Promise.all([api('POST', '/swipe', { to: p.id, liked }), new Promise(k => setTimeout(k, 330))]); S.people.shift(); S.passed = !liked; if (liked && S.talk) S.talk.sent++; await loadMatches(); if (r.match) hey(r.match); else if (liked && lazy() && S.talk.sent % 10 === 0) nudgeBox(); }
  catch (e) { if (e.status === 404) S.people.shift(); oops(e); }
  busy = false; if (S.tab === 'swipe') { drawDeck(); if (!S.people.length) loadPeople(); }
}
function hey(m) {
  dlg.className = 'hey'; dlg.innerHTML = `${Array.from({ length: 9 }, (_, i) => icon('heart').replace('class="i"', `class="fly" style="left:${4 + i * 11}%;animation-delay:${(i * .73) % 3.4}s"`)).join('')}<p class="tay">Thì ra người ta cũng để ý bạn</p><h2>Hai bạn thương nhau rồi!</h2><div class="pair"><div class="av">${avatar({ ...S.me, ...S.me.profile })}</div><div class="av">${avatar(m.person)}</div><span class="beat">${icon('heart')}</span></div><p>${esc(sameLine(m.person) || `Bạn và ${m.person.name} đều thích nhau`)}.</p>
  <div class="form" style="margin-top:18px"><button class="btn go wide" data-chat="${m.id}">Gửi lời chào ${esc(m.person.name)}</button><button class="btn wide" data-act="close">Để lát nữa</button></div>`; dlg.showModal();
}

// ---------------- bản đồ ----------------
const placeBtn = id => `<button class="place" data-goto="${esc(id)}">${esc(spotName(id))}</button>`;
function drawMap() {
  const s = spots[S.spot];
  if (!s) {
    const ks = Object.entries(KINDS).filter(([k]) => data.spots.some(x => x.kind === k));
    view.innerHTML = `<div class="kinds" role="group" aria-label="Loại địa điểm">${ks.map(([k, t]) => `<button class="chip" data-kind="${k}" aria-pressed="${S.kind === k}">${t}</button>`).join('')}</div>${map ? '' : `<div class="sheet"><p>Máy này không mở được bản đồ 3D, nhưng bạn vẫn chọn địa điểm ở đây được:</p>${data.spots.map(x => placeBtn(x.id)).join('')}</div>`}`; return;
  }
  const l = legs(s.id), here = S.checkin?.spot === s.id, now = S.stats.now[s.id] || 0, love = S.stats.love[s.id] || 0, tb = S.tables.filter(t => t.spot === s.id);
  view.innerHTML = `<section class="sheet"><div class="top"><div><h2>${esc(s.name)}</h2><p class="hint">${KINDS[s.kind]}</p></div><button class="ico" data-act="nospot" aria-label="Đóng">${icon('x')}</button></div>
  <div class="legs"><div class="leg"><strong>${l.humg.min} phút</strong>đi bộ từ cổng Mỏ</div><div class="leg aof"><strong>${l.aof.min} phút</strong>đi bộ từ cổng Tài chính</div></div>
  <p>${now ? `${now} bạn đang ngồi ở đây.` : 'Chưa ai báo đang ngồi ở đây.'} ${love ? `${love} bạn hay ghé.` : ''}</p>
  ${tb.map(t => `<p>Bàn ${esc(t.subject)} lúc ${when(t.at)}, còn ${t.seats - t.taken} chỗ</p>`).join('')}
  <button class="btn ${here ? '' : 'go'}" data-act="checkin">${here ? 'Mình về rồi' : 'Mình đang ngồi đây'}</button><button class="btn" data-act="tablehere">${icon('plus')}Mở bàn học ở đây</button>
  <p class="hint">Khi bạn bấm đang ngồi đây, mọi người chỉ thấy số lượng, không thấy tên bạn. Tự xoá sau 2 giờ.</p></section>`;
}
async function pick(id) {
  S.tab = 'map'; S.chat = null; S.spot = id; S.kind = ''; map?.light([]); map?.select(id); shell(); drawNav(); drawMap(); showLegs(id);
  if (!S.tables.length) try { S.tables = (await api('GET', '/tables')).tables; if (S.spot === id && isFree()) drawMap(); } catch { /* danh sách bàn chỉ là phần thêm */ }
}
function showLegs(id) { if (!map) return; const l = legs(id); map.showRoutes([{ path: l.humg.path, color: HUMG }, { path: l.aof.path, color: AOF }]); map.frame([GATE.humg, GATE.aof, spots[id].p]); }

// ---------------- bàn học ----------------
async function loadTables() {
  if (!$('.tables')) view.innerHTML = `<div class="head"><h2>Bàn học đang mở</h2><button class="btn go sm" data-act="newtable">${icon('plus')}Mở bàn</button></div><div class="scroll tables"></div>`;
  try { S.tables = (await api('GET', '/tables')).tables; drawTables(); } catch (e) { oops(e); }
}
function drawTables() {
  const b = $('.tables'); if (!b) return; map?.light(S.tables.map(t => t.spot)); if (map && S.tables.length && !mobile()) map.frame(S.tables.map(t => spots[t.spot].p));
  b.innerHTML = `<p class="hint">Có những chuyện tình bắt đầu từ một chỗ trống cạnh bên. Ngồi học chung một buổi trước đã.</p>` + (S.tables.map(t => `<article class="table"><h3>${esc(t.subject)}</h3><p class="meta">${when(t.at)} tại ${placeBtn(t.spot)}</p>${t.note ? `<p>${esc(t.note)}</p>` : ''}
    <div class="chairs" aria-label="${t.taken} trên ${t.seats} chỗ đã có người">${Array.from({ length: t.seats }, (_, i) => `<i class="${i < t.taken ? 'on' : ''}"></i>`).join('')}<span>${t.seats - t.taken > 0 ? `Còn ${t.seats - t.taken} chỗ` : 'Đủ người'}</span></div>
    <p class="meta">${t.own ? 'Bàn của bạn' : `${esc(t.host.name)} mở, ${SCHOOLS[t.host.school].short}`} ${demoTag(t.host)}${t.members && t.members.length > 1 ? `<br>Cùng bàn: ${t.members.map(m => esc(m.name)).join(', ')}` : ''}</p>
    <button class="btn sm ${t.joined ? '' : 'go'}" data-table="${esc(t.id)}" data-do="${t.joined ? 'leave' : 'join'}" ${!t.joined && t.taken >= t.seats ? 'disabled' : ''}>${t.own ? 'Đóng bàn này' : t.joined ? 'Rời bàn' : 'Ngồi vào'}</button></article>`).join('') || `<div class="empty">${sticker('onthi')}<h2>Chưa có bàn nào</h2><p>Mở bàn đầu tiên: chọn môn, chọn quán, chờ người tới.</p><button class="btn go" data-act="newtable">Mở bàn</button></div>`);
}
const spotOptions = (cur, top = []) => { const o = s => `<option value="${esc(s.id)}" ${s.id === cur ? 'selected' : ''}>${esc(s.name)}</option>`, a = [...new Set(top)].filter(x => spots[x]); return (a.length ? `<optgroup label="Chỗ quen">${a.map(x => o(spots[x])).join('')}</optgroup>` : '') + Object.entries(KINDS).map(([k, t]) => { const l = data.spots.filter(s => s.kind === k && !a.includes(s.id)); return l.length ? `<optgroup label="${t}">${l.map(o).join('')}</optgroup>` : ''; }).join(''); };
const tomorrow = () => { const d = new Date(Date.now() + 864e5); d.setHours(19, 0, 0, 0); return d; };
function tableForm(spot) {
  dlg.className = ''; dlg.innerHTML = `<form class="form" id="ftable"><h2>Mở bàn học</h2><label class="f" for="tsub">Môn<select id="tsub">${S.me.profile.subjects.map(s => `<option>${esc(s)}</option>`).join('')}</select></label><label class="f" for="tspot">Ngồi ở<select id="tspot">${spotOptions(spot || S.me.profile.spots[0], S.me.profile.spots)}</select></label>
  <div class="two"><label class="f" for="tat">Lúc<input id="tat" type="datetime-local" value="${local(tomorrow())}" min="${local(new Date())}" required></label><label class="f" for="tseat">Số chỗ<select id="tseat">${[2, 3, 4, 5, 6, 7, 8].map(n => `<option ${n === 4 ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <label class="f" for="tnote">Nhắn thêm<input id="tnote" maxlength="140" placeholder="Ví dụ: ôn đề giữa kỳ, mang máy tính"></label><p class="hint">Mọi người trong Phố Viên sẽ thấy tên bạn, giờ và địa điểm này.</p><p class="err" role="alert"></p><button class="btn go">Mở bàn</button><button type="button" class="btn" data-act="close">Thôi</button></form>`; dlg.showModal();
}

// ---------------- tin nhắn ----------------
function drawChats() {
  const nu = S.matches;
  view.innerHTML = `<div class="head"><h2>Thư của mình</h2></div><div class="scroll">${nu.length ? `${S.talk?.n ? `<p class="hint dem">Bạn đang trò chuyện với ${S.talk.n}/${S.talk.max} người.${S.talk.n >= S.talk.many ? ' Những người này thấy dòng “đang tìm hiểu nhiều người”.' : ''}</p>` : ''}<div>${nu.map(m => { const p = m.person, l = m.last, t = !l ? 'Hai bạn vừa thương nhau, mở lời đi!' : (l.sender === S.me.id ? 'Bạn: ' : '') + (l.kind === 'date' ? `Rủ hẹn ở ${spotName(l.body.spot)}` : l.kind === 'sticker' ? `Nhãn dán ${STICKERS[l.body]}` : l.body);
    return `<button class="row ${m.unread || !l ? 'new' : ''}" data-chat="${m.id}"><span class="av">${avatar(p)}</span><span class="t"><h3>${esc(p.name)} ${demoTag(p)}</h3><p>${esc(t)}</p></span>${m.unread ? `<span class="badge">${m.unread}</span>` : ''}</button>`; }).join('')}</div>` : `<div class="empty">${sticker('nho')}<h2>Hộp thư đang đợi lá đầu tiên</h2><p>Khi hai người cùng thích nhau, những tin nhắn sẽ nằm ở đây.</p><button class="btn go" data-tab="swipe">Đi gặp mọi người</button></div>`}</div>`;
}
const icebreak = p => { const c = p.common, o = []; if (c.subjects[0]) o.push(`Môn ${c.subjects[0]} bạn học tới đâu rồi?`); if (p.spots[0]) o.push(`Ở ${spotName(p.spots[0])} nên gọi món gì?`); if (c.hobbies[0]) o.push(`Bạn cũng mê ${c.hobbies[0].toLowerCase()} à?`); if (p.answer) o.push(`Kể thêm vụ "${p.answer}" đi!`); return o.slice(0, 4); };
const chats = new Map(); // tin đã tải của từng cuộc, mở lại là thấy ngay
const box = id => { if (!chats.has(id)) chats.set(id, { msgs: [], draft: '', ready: false }); return chats.get(id); };
function addMsg(m) { // gộp tin từ máy chủ với bong bóng đã hiện sẵn
  const l = box(m.mid).msgs, x = l.find(a => a.id === m.id || (m.cid && a.cid === m.cid)); x ? (Object.assign(x, m), delete x.state) : l.push(m);
}
async function syncChat(id) {
  try {
    const r = await api('GET', '/matches/' + id), c = box(id), wait = c.msgs.filter(m => m.state), key = new Map(c.msgs.filter(m => m.cid).map(m => [m.id, m.cid]));
    c.msgs = [...r.messages.map(m => key.has(m.id) ? { ...m, cid: key.get(m.id) } : m), ...wait.filter(m => m.state)]; c.ready = true; if (S.chat?.id !== id) return;
    S.chat = r.match; S.msgs = c.msgs; drawMany(); drawIce(); drawLog();
  } catch (e) { if (S.chat?.id === id) oops(e); }
}
const drawIce = () => { const b = $('.ice'); if (!b) return; b.hidden = !box(S.chat.id).ready || !!S.msgs.length; if (!b.hidden) b.innerHTML = icebreak(S.chat.person).map(t => `<button class="chip" data-ice="${esc(t)}">${esc(t)}</button>`).join(''); };
const drawMany = () => { const b = $('.many'); if (!b || !S.chat) return; b.hidden = !(S.matches.find(m => m.id === S.chat.id) || S.chat).many; };
async function openChat(id) {
  if (dlg.open) dlg.close(); let m = S.matches.find(x => x.id === id); if (!m) { await loadMatches(); m = S.matches.find(x => x.id === id); } if (!m) return go('chat');
  const p = m.person, c = box(id); S.tab = 'chat'; S.spot = null; S.chat = m; S.msgs = c.msgs; m.unread = 0; typing(false);
  shell(); drawNav(); map?.select(null); map?.clearRoute(); map?.light([...p.spots, ...S.me.profile.spots]);
  view.innerHTML = `<div class="head"><button class="ico" data-act="chats" aria-label="Về danh sách">${icon('back')}</button><button class="av s" data-act="who" aria-label="Xem hồ sơ của ${esc(p.name)}">${avatar(p)}</button><div style="flex:1"><h3>${esc(p.name)} ${demoTag(p)}</h3><p class="hint">${SCHOOLS[p.school].short}, năm ${p.year}</p></div><button class="ico" data-act="more" aria-label="Tuỳ chọn">${icon('dots')}</button></div>
    <p class="many" hidden>Bạn ấy đang tìm hiểu nhiều người</p><div class="log" aria-live="polite"></div><button class="moi" data-act="down" hidden>Có tin mới</button><div class="ice" hidden></div>
    <div class="khay" id="khay" hidden>${Object.entries(STICKERS).map(([k, t]) => `<button type="button" data-sticker="${k}" title="${t}">${sticker(k, true)}</button>`).join('')}</div>
    <form class="say" id="fsay"><button type="button" class="btn go sm" data-act="ask" aria-label="Rủ hẹn">${icon('cup')}<span>Rủ hẹn</span></button><span class="o"><input id="say" aria-label="Tin nhắn" maxlength="1000" autocomplete="off" enterkeyhint="send" placeholder="Nhắn gì đó" value="${esc(c.draft)}"><button type="button" class="ico" data-act="khay" aria-label="Nhãn dán" aria-expanded="false" aria-controls="khay">${icon('nhan')}</button></span><button class="ico" aria-label="Gửi">${icon('send')}</button></form>`;
  drawMany(); drawLog(); if (!mobile()) $('#say').focus(); await syncChat(id); loadMatches();
}
// Hiện bong bóng ngay, gửi lần lượt phía sau
let line = Promise.resolve();
function sendNow(kind, body) {
  const m = { cid: crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2), mid: S.chat.id, sender: S.me.id, kind, body, ts: Date.now(), state: 'wait' };
  S.msgs.push(m); drawIce(); drawLog(true); deliver(m);
}
function deliver(m) {
  line = line.then(async () => {
    try { addMsg((await api('POST', `/matches/${m.mid}/messages`, { [m.kind === 'sticker' ? 'sticker' : 'text']: m.body, cid: m.cid })).message); }
    catch (e) {
      if (!m.state) return; if (e.status === 401) return oops(e); m.state = 'fail';
      if (e.status === 409) { const c = box(m.mid); c.msgs.splice(c.msgs.indexOf(m), 1); if (m.kind === 'text') c.draft = m.body; if (S.chat?.id === m.mid) { const i = $('#say'); if (m.kind === 'text' && i && !i.value) i.value = m.body; drawIce(); } fullBox(e.message); } else if (e.status) toast(e.message);
    }
    if (S.chat?.id === m.mid) drawLog();
  });
}
function fullBox(t) { dlg.className = ''; dlg.innerHTML = `<div class="form"><h2>Từ từ từng người thôi</h2><p>${esc(t)}</p><p class="hint">Cuộc nào bạn không nhắn 14 ngày thì không tính. Để kết thúc, mở cuộc trò chuyện rồi bấm dấu ba chấm.</p><button class="btn go" data-act="chats">Xem các cuộc trò chuyện</button><button class="btn" data-act="close">Để sau</button></div>`; dlg.showModal(); }
let typeOff, typedAt = 0;
function typing(on) { clearTimeout(typeOff); const was = S.typing; S.typing = on; if (on) typeOff = setTimeout(() => typing(false), 5000); if (was !== on) drawLog(); }
const left = at => { const h = Math.floor((at - Date.now()) / 36e5); return h < 1 ? 'Sắp tới giờ rồi.' : h < 24 ? `Còn ${h} tiếng nữa.` : `Còn ${Math.floor(h / 24)} ngày nữa.`; };
const ST = { wait: 'Đang chờ hồi âm', yes: 'Hẹn gặp nhé!', no: 'Để dịp khác vậy', off: 'Lời hẹn đã huỷ' };
function drawLog(jump) {
  const b = $('.log'); if (!b || !S.chat) return; let last = 0, who = ''; const rows = [], put = (k, h) => rows.push([k, h]), me = S.me.id, mineLast = S.msgs.findLast(m => m.sender === me);
  if (!S.msgs.length && box(S.chat.id).ready) put('trong', `<div class="empty">${sticker('chao')}<h2>Một lời chào là đủ</h2><p>${esc(sameLine(S.chat.person) || 'Hai bạn đã thích nhau')}. Chọn một câu bên dưới hoặc tự viết.</p></div>`);
  for (const m of S.msgs) {
    const own = m.sender === me, k = m.cid || m.id; if (m.ts - last > 18e5) { put('t' + k, `<time>${when(m.ts)}</time>`); who = ''; } last = m.ts;
    const cls = `${own ? ' me' : ''}${who === m.sender ? '' : ' dau'}`; who = m.sender;
    if (m.kind === 'date') put(k, dateHTML(m, own)); else put(k, m.kind === 'sticker' ? `<div class="dan${cls}">${sticker(m.body)}</div>` : `<div class="msg${cls}${m.state === 'wait' ? ' cho' : ''}">${esc(m.body)}</div>`);
    if (m.state === 'fail') put('f' + k, `<button class="tt lai" data-resend="${m.cid}">Chưa gửi được, chạm để gửi lại</button>`);
    else if (m === mineLast && m.kind !== 'date' && m === S.msgs.at(-1)) put('tt', `<p class="tt">${m.state ? 'Đang gửi' : S.chat.seen >= m.id ? 'Đã xem' : 'Đã gửi'}</p>`);
  }
  if (S.typing) put('go', `<div class="msg dau go" aria-label="${esc(S.chat.person.name)} đang viết">${icon('heart').repeat(3)}</div>`);
  const first = !b.children.length, near = first || jump || b.scrollHeight - b.scrollTop - b.clientHeight < 90, old = new Map([...b.children].map(n => [n.dataset.k, n])), was = b.lastElementChild; let at = b.firstElementChild, fresh = false;
  for (const [k, h] of rows) { // chỉ thay chỗ nào đổi, để không giật và không mất vị trí đang đọc
    let n = old.get(String(k)); old.delete(String(k));
    if (!n || n._h !== h) { const t = document.createElement('template'); t.innerHTML = h; const x = t.content.firstElementChild; x.dataset.k = k; x._h = h; if (n) { if (at === n) at = x; n.replaceWith(x); } else { b.insertBefore(x, at); if (!first && !/^(tt|t|f)/.test(k)) { x.classList.add('in'); fresh = true; } } n = x; }
    if (at === n) at = n.nextElementSibling; else b.insertBefore(n, at);
  }
  old.forEach(n => n.remove());
  if (near) { b.scrollTo({ top: b.scrollHeight, behavior: first || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); $('.moi').hidden = true; } else if (fresh && was !== b.lastElementChild && !S.typing) $('.moi').hidden = false;
}
function dateHTML(m, me) {
  const d = m.body, live = d.at > Date.now(), btn = (s, x, c = '') => `<button class="btn sm ${c}" data-date="${m.id}" data-st="${s}">${x}</button>`;
  return `<div class="date"><span class="mark">${icon('heart')}</span><p class="meta">${me ? 'Thư mời của bạn' : esc(S.chat.person.name) + ' mời bạn'}</p><strong>${esc(spotName(d.spot))}</strong><p>${when(d.at)}${d.note ? `<br>${esc(d.note)}` : ''}</p><p class="st ${m.status}">${ST[m.status]}${m.status === 'yes' && live ? ' ' + left(d.at) : ''}</p><div class="btns">${live && m.status === 'wait' ? me ? btn('off', 'Huỷ lời rủ') : btn('yes', 'Đi chứ!', 'go') + btn('no', 'Hẹn dịp khác') : live && m.status === 'yes' ? btn('off', 'Huỷ hẹn') : ''}<button class="btn sm" data-goto="${esc(d.spot)}">Xem đường đi</button></div></div>`;
}
function dateForm() {
  const p = S.chat.person, c = p.common, slots = c.free.map(nextSlot).sort((a, b) => a - b).slice(0, 5), first = slots[0] || tomorrow();
  const mid = data.spots.filter(s => ['cafe', 'tea', 'food', 'sweet'].includes(s.kind)).sort((a, b) => Math.max(legs(a.id).humg.len, legs(a.id).aof.len) - Math.max(legs(b.id).humg.len, legs(b.id).aof.len)).slice(0, 4).map(s => s.id), cur = c.spots[0] || mid[0];
  dlg.className = ''; dlg.innerHTML = `<form class="form" id="fdate"><p class="tay">Viết cho ${esc(p.name)} một lời mời</p><h2>Mình gặp nhau ở đâu?</h2>${S.me.photos.length ? '' : `<div class="thieu"><p>Bạn chưa có ảnh. ${esc(p.name)} dễ nhận lời hơn khi biết mặt bạn.</p><button type="button" class="btn sm" data-gap="anh">Thêm ảnh</button></div>`}<label class="f" for="dspot">Địa điểm<select id="dspot">${spotOptions(cur, [...c.spots, ...p.spots, ...S.me.profile.spots])}</select></label><p class="hint" id="dleg"></p>
  <div><p class="sub">Quán nằm giữa hai trường</p><div class="chips" style="margin-top:8px">${mid.map(i => `<button type="button" class="chip" data-dspot="${i}">${esc(spotName(i))}</button>`).join('')}</div></div>
  ${slots.length ? `<div><p class="sub">Buổi cả hai cùng rảnh</p><div class="chips" style="margin-top:8px">${slots.map(d => `<button type="button" class="chip" data-dat="${local(d)}">${when(+d)}</button>`).join('')}</div></div>` : ''}
  <label class="f" for="dat">Lúc<input id="dat" type="datetime-local" value="${local(first)}" min="${local(new Date())}" required></label><label class="f" for="dnote">Nhắn thêm<input id="dnote" maxlength="140" placeholder="Ví dụ: mình bao trà chanh"></label><p class="hint">Lần đầu gặp: chọn chỗ đông người và báo cho một người bạn biết bạn đi đâu.</p><p class="err" role="alert"></p><button class="btn go">Gửi lời mời</button><button type="button" class="btn" data-act="close">Thôi</button></form>`;
  syncDate(); dlg.showModal();
}
function syncDate() { const s = $('#dspot').value, l = legs(s), v = $('#dat').value; $('#dleg').textContent = `Đi bộ ${l.humg.min} phút từ cổng Mỏ, ${l.aof.min} phút từ cổng Tài chính`; $$('[data-dspot]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dspot === s)); $$('[data-dat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dat === v)); }
function reportForm(p) {
  dlg.className = ''; dlg.innerHTML = `<form class="form" id="freport" data-id="${esc(p.id)}"><h2>Chặn ${esc(p.name)}</h2><p>Hai bạn sẽ không thấy nhau nữa và cuộc trò chuyện (nếu có) bị xoá. Người kia không được báo.</p><label class="f" for="why">Có chuyện gì cần báo quản trị viên?<select id="why"><option value="">Không, chỉ chặn thôi</option><option>Quấy rối hoặc xúc phạm</option><option>Giả mạo người khác</option><option>Lừa đảo, xin tiền</option><option>Ảnh hoặc nội dung không phù hợp</option><option>Lý do khác</option></select></label>${S.chat ? tick('withchat', 'Gửi kèm tối đa 30 tin nhắn gần nhất để quản trị viên đọc. Chỉ có tác dụng khi bạn chọn lý do báo cáo.') : ''}<p class="err" role="alert"></p><button class="btn warn">Chặn</button><button type="button" class="btn" data-act="close">Thôi</button></form>`; dlg.showModal();
}

// ---------------- hồ sơ ----------------
const chip = (k, v, t, on) => `<button type="button" class="chip" data-set="${k}" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(t)}</button>`;
// Môn, ngành sinh viên tự thêm; danh sách môn khá dài nên chỉ tải khi cần
async function loadCat() {
  try { const [m, a] = await Promise.all([import('./monhoc.js'), api('GET', '/added')]); SUBJECTS = m.SUBJECTS; ADDED = a; }
  catch (e) { if (e.status === 401) return oops(e); toast('Chưa tải được danh sách môn. Kiểm tra mạng rồi mở lại nhé.'); }
}
const OTHER = '+'; // lựa chọn "tự nhập"
const majorsNow = () => [...new Set([...Object.keys(MAJORS[S.me.school]), ...ADDED.majors])].sort((a, b) => a.localeCompare(b, 'vi'));
const specsNow = m => [...new Set([...MAJORS[S.me.school][m] || [], ...ADDED.specs[m] || []])];
const pickedHTML = d => d.subjects.map(s => `<button type="button" class="chip" data-drop="${esc(s)}" aria-label="Bỏ môn ${esc(s)}" aria-pressed="true">${esc(s)}${icon('x')}</button>`).join('') || '<p class="hint">Chưa chọn môn nào.</p>';
const typeIn = (kind, label) => `<div class="say"><input id="new-${kind}" maxlength="80" placeholder="${label}" aria-label="${label}"><button type="button" class="btn sm" data-add="${kind}">Thêm</button></div>`;
function studyHTML(d) {
  const opt = (v, t, c) => `<option value="${esc(v)}" ${v === c ? 'selected' : ''}>${esc(t)}</option>`, w = S.write || '';
  const ms = majorsNow(), sp = d.major ? specsNow(d.major) : []; if (d.major && !ms.includes(d.major)) ms.unshift(d.major); if (d.spec && !sp.includes(d.spec)) sp.unshift(d.spec);
  return `<label class="f" for="major">Ngành<select id="major">${opt('', 'Chọn ngành', d.major)}${ms.map(m => opt(m, m, w === 'major' ? '' : d.major)).join('')}${opt(OTHER, 'Ngành khác, tự nhập', w === 'major' ? OTHER : '')}</select></label>${w === 'major' ? typeIn('major', 'Tên ngành của bạn') : ''}
  ${d.major && w !== 'major' ? (sp.length || w === 'spec' ? `<label class="f" for="spec">Chuyên ngành<select id="spec">${opt('', 'Chưa phân chuyên ngành', d.spec)}${sp.map(m => opt(m, m, w === 'spec' ? '' : d.spec)).join('')}${opt(OTHER, 'Chuyên ngành khác, tự nhập', w === 'spec' ? OTHER : '')}</select></label>${w === 'spec' ? typeIn('spec', 'Tên chuyên ngành của bạn') : ''}` : '<button type="button" class="link" data-act="hasspec">Ngành của mình có chia chuyên ngành</button>') : ''}
  <label class="f" for="year">Năm thứ<select id="year" data-in="year">${[1, 2, 3, 4, 5, 6].map(y => `<option ${y == d.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
  <fieldset><legend>Môn đang học (tối đa 10)</legend><div class="chips" id="picked">${pickedHTML(d)}</div>
  <div class="mon"><input id="subq" type="search" maxlength="80" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="subr" aria-label="Tìm môn đang học" placeholder="Tìm môn, ví dụ: giải tích"><div id="subr" role="listbox" aria-label="Môn tìm thấy"></div></div>
  <p class="hint">Không thấy môn của mình? Gõ đủ tên rồi bấm Thêm. Tên môn hoặc ngành bạn thêm sẽ hiện cho mọi người cùng chọn, không kèm tên bạn.</p></fieldset>`;
}
const drawStudy = () => { const h = $('#hoc'); if (h) h.innerHTML = studyHTML(S.draft); };
function findSub() {
  const i = $('#subq'), box = $('#subr'), q = i.value.trim(), d = S.draft, sc = S.me.school, all = [...SUBJECTS, ...ADDED.subjects.map(name => ({ name, added: true }))], names = all.map(m => m.name);
  const major = Object.keys(MAJORS[sc]).indexOf(d.major), hits = search(all, q, { school: sc, major, skip: d.subjects }), have = q && known(names, q);
  const o = (attr, a, b, k) => `<button type="button" role="option" tabindex="-1" id="so${k}" aria-selected="${k === 0}" ${attr}><span>${a}</span>${b ? `<small>${b}</small>` : ''}</button>`, a = ({ added, [sc]: x }) => added ? 'Sinh viên thêm' : x === '*' || x?.includes(major) ? 'Ngành của bạn' : x.length ? '' : `Trường ${SCHOOLS[sc === 'humg' ? 'aof' : 'humg'].short}`;
  const rows = hits.map((m, k) => o(`data-pick="${esc(m.name)}"`, esc(m.name), a(m), k));
  if (q.length > 1 && !have) rows.push(o('data-add="subject"', `Thêm “${esc(q)}”`, 'Môn mới', rows.length));
  else if (have && d.subjects.includes(have)) rows.push('<p class="hint">Bạn đã chọn môn này rồi.</p>');
  box.innerHTML = rows.join(''); i.setAttribute('aria-expanded', !!rows.length); mark(0);
}
function mark(n) { const l = $$('#subr [role=option]'); l.forEach((x, i) => x.setAttribute('aria-selected', i === n)); l[n] ? $('#subq').setAttribute('aria-activedescendant', l[n].id) : $('#subq').removeAttribute('aria-activedescendant'); l[n]?.scrollIntoView({ block: 'nearest' }); }
function pickSub(name) {
  const a = S.draft.subjects; if (!a.includes(name)) { if (a.length >= 10) return toast('Tối đa 10 môn thôi nhé.'); a.push(name); }
  $('#picked').innerHTML = pickedHTML(S.draft); const i = $('#subq'); i.value = ''; findSub(); i.focus();
}
async function addName(kind, b) {
  const i = $(kind === 'subject' ? '#subq' : '#new-' + kind), name = i.value.trim(); if (!name) return i.focus();
  if (kind === 'subject' && S.draft.subjects.length >= 10) return toast('Tối đa 10 môn thôi nhé.');
  b.disabled = true;
  try {
    const r = await api('POST', '/added', { kind, name, major: S.draft.major }); ADDED = r.added; if (!i.isConnected) return;
    if (kind === 'subject') return pickSub(r.name);
    if (kind === 'major') { S.draft.major = r.name; S.draft.spec = ''; } else S.draft.spec = r.name;
    S.write = ''; drawStudy(); $('#' + kind).focus();
  } catch (e) { b.disabled = false; oops(e); }
}
// ---------------- ảnh hồ sơ ----------------
const MAX_PIC = 9; let sending = 0;
const photosHTML = () => { const l = S.me.photos; return Array.from({ length: S.me.ready ? MAX_PIC : Math.min(MAX_PIC, Math.ceil((l.length + sending + 1) / 3) * 3) }, (_, i) => l[i] ? `<button type="button" class="o" data-anh="${i}" aria-label="Ảnh ${i + 1}, chạm để sửa"><img src="${esc(l[i])}" alt="" draggable="false">${i ? '' : '<b>Ảnh chính</b>'}</button>`
  : i < l.length + sending ? '<span class="o cho" role="img" aria-label="Đang tải ảnh"></span>' : i === l.length + sending ? '<label class="o them"><input id="file" type="file" accept="image/*" multiple aria-label="Thêm ảnh"><span aria-hidden="true">+</span></label>' : '<span class="o trong"></span>').join(''); };
const drawPhotos = () => { const b = $('#anh'); if (b) b.innerHTML = photosHTML(); drawDay(); if (S.me.ready) drawNav(); };
async function addPhotos(files) {
  const room = MAX_PIC - S.me.photos.length - sending, l = files.slice(0, room); if (files.length > room) toast(`Tối đa ${MAX_PIC} ảnh, mình chỉ thêm ${l.length} ảnh đầu.`);
  sending += l.length; drawPhotos(); let bad = 0;
  for (const f of l) {
    try { S.me = (await api('POST', '/me/photo', await shrink(f))).me; } catch (e) { if (e.status === undefined) bad++; else { oops(e); if (e.status === 401) { sending = 0; return; } } }
    sending--; drawPhotos();
  }
  if (bad) toast(`Không đọc được ${bad} ảnh. Thử ảnh JPG hoặc PNG nhé.`);
}
async function orderPhotos(from, to) {
  const old = S.me.photos, l = [...old]; l.splice(to, 0, ...l.splice(from, 1)); S.me.photos = l; drawPhotos();
  try { const r = await api('PUT', '/me/photos', { photos: l }); S.me = r.me; } catch (e) { S.me.photos = old; oops(e); } drawPhotos();
}
function photoMenu(i) {
  const n = S.me.photos.length, b = (to, t, c = '') => `<button class="btn ${c}" data-doi="${i},${to}">${t}</button>`;
  dlg.className = ''; dlg.innerHTML = `<div class="form"><img class="xem" src="${esc(S.me.photos[i])}" alt="Ảnh ${i + 1}">${i ? b(0, 'Đặt làm ảnh chính', 'go') : '<p class="hint">Đây là ảnh chính, mọi người thấy ảnh này đầu tiên.</p>'}${i > 1 ? b(i - 1, 'Chuyển lên trước') : ''}${i < n - 1 ? b(i + 1, 'Chuyển ra sau') : ''}<button class="btn warn" data-xoa="${esc(S.me.photos[i].split('/').pop())}">Xoá ảnh này</button><button class="btn" data-act="close">Đóng</button></div>`; dlg.showModal();
}
// Kéo để sắp ảnh: chuột kéo ngay, điện thoại giữ một chút rồi kéo để không vướng cuộn trang
let pull = null;
document.addEventListener('pointerdown', e => {
  const o = e.target.closest?.('[data-anh]'); if (!o || e.button || S.me.photos.length < 2 || sending) return;
  pull = { o, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType === 'touch' }; if (pull.touch) pull.t = setTimeout(() => lift(), 220);
});
const lift = () => { if (!pull) return; pull.on = true; pull.o.classList.add('keo'); try { pull.o.setPointerCapture(pull.id); } catch { /* ngón tay đã nhấc */ } navigator.vibrate?.(12); };
document.addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.id) return; const dx = e.clientX - pull.x, dy = e.clientY - pull.y;
  if (!pull.on) { if (Math.hypot(dx, dy) < 7) return; if (pull.touch) { clearTimeout(pull.t); pull = null; return; } lift(); }
  pull.o.style.transform = `translate(${dx}px,${dy}px) scale(1.06)`;
  const c = $$('[data-anh]').map(n => { const r = n.parentNode.getBoundingClientRect(); return [n, Math.hypot(r.left + n.offsetLeft + n.offsetWidth / 2 - e.clientX, r.top + n.offsetTop + n.offsetHeight / 2 - e.clientY)]; }).sort((a, b) => a[1] - b[1])[0][0];
  $$('[data-anh]').forEach(n => n.classList.toggle('dich', n === c && n !== pull.o)); pull.to = +c.dataset.anh;
});
const dropPull = e => {
  if (!pull || e.pointerId !== pull.id) return; clearTimeout(pull.t); const p = pull; pull = null; if (!p.on) return;
  p.o.classList.remove('keo'); p.o.style.transform = ''; $$('.dich').forEach(n => n.classList.remove('dich'));
  document.addEventListener('click', x => { x.stopPropagation(); x.preventDefault(); }, { capture: true, once: true, signal: AbortSignal.timeout(60) });
  const from = +p.o.dataset.anh; if (e.type === 'pointerup' && p.to !== undefined && p.to !== from) orderPhotos(from, p.to);
};
document.addEventListener('pointerup', dropPull); document.addEventListener('pointercancel', dropPull);
document.addEventListener('touchmove', e => { if (pull?.on) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-anh]')) e.preventDefault(); });

const PARTS = {
  who: d => `<fieldset><legend>Ảnh của mình (tối đa 9)</legend><div class="anh" id="anh">${photosHTML()}</div><p class="hint">Chạm vào ảnh để đổi hoặc xoá, giữ rồi kéo để sắp lại. Nên có ít nhất 2 ảnh rõ mặt, chỉ có mình bạn. Chưa có ảnh thì web dùng tạm hình vẽ.</p></fieldset>
    <div class="two"><label class="f" for="name">Tên gọi<input id="name" data-in="name" maxlength="24" value="${esc(d.name)}" autocomplete="given-name"></label><label class="f" for="birth">Ngày sinh<input id="birth" inputmode="numeric" autocomplete="bday" maxlength="10" placeholder="25/03/2004" value="${showDate(d.birth)}" ${S.me.ready ? 'disabled' : ''}></label></div>
    <p class="hint">Từ 18 tuổi trở lên. Người khác chỉ thấy tuổi, và ngày sinh không đổi được về sau.</p><fieldset><legend>Mình là</legend><div class="chips">${Object.entries(GENDERS).map(([k, t]) => chip('gender', k, t, d.gender === k)).join('')}</div></fieldset>
    <fieldset><legend>Muốn gặp (chọn được nhiều)</legend><div class="chips">${Object.entries(GENDERS).map(([k, t]) => chip('wants+3', k, t, d.wants.includes(k))).join('')}</div></fieldset>
    <div class="two"><label class="f" for="amin">Từ tuổi<input id="amin" data-in="ageMin" type="number" min="18" max="60" value="${d.ageMin}"></label><label class="f" for="amax">Đến tuổi<input id="amax" data-in="ageMax" type="number" min="18" max="60" value="${d.ageMax}"></label></div>
    <fieldset><legend>Đang tìm</legend><div class="chips">${Object.entries(GOALS).map(([k, t]) => chip('goal', k, t, d.goal === k)).join('')}</div></fieldset>`,
  study: d => `<div class="form" id="hoc">${studyHTML(d)}</div>`,
  time: d => `<fieldset id="ranh"><legend>Buổi nào bạn thường rảnh?</legend><div class="grid"><span></span>${DAYS.map(x => `<span>${x}</span>`).join('')}${SLOTS.map((s, i) => `<span>${s}</span>` + DAYS.map((_, k) => `<button type="button" data-free="${k * 3 + i}" aria-pressed="${d.free.includes(k * 3 + i)}" aria-label="${s} ${DAYS_LONG[k]}"></button>`).join('')).join('')}</div></fieldset>
    <fieldset id="chongoi"><legend>Hay ngồi ở đâu? (tối đa 5)</legend><div class="chips">${data.spots.map(s => chip('spots+5', s.id, s.name, d.spots.includes(s.id))).join('')}</div></fieldset>`,
  taste: d => `<fieldset id="sothich"><legend>Hay làm gì? (tối đa 8)</legend><div class="chips">${HOBBIES.map(h => chip('hobbies+8', h, h, d.hobbies.includes(h))).join('')}</div></fieldset>
    <label class="f" for="bio">Vài câu về mình<textarea id="bio" data-in="bio" maxlength="240" placeholder="Viết như đang kể với bạn cùng bàn">${esc(d.bio)}</textarea></label><label class="f" for="prompt">Chọn một câu để hoàn thành<select id="prompt" data-in="prompt">${PROMPTS.map(p => `<option ${p === d.prompt ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label><label class="f" for="answer">Phần còn lại<input id="answer" data-in="answer" maxlength="140" value="${esc(d.answer)}" placeholder="…"></label>`,
};
const STEPS = [['who', 'Kể về bạn một chút'], ['study', 'Kỳ này bạn học gì?'], ['time', 'Gặp bạn khi nào, ở đâu?'], ['taste', 'Điều khiến bạn là bạn']];
const newDraft = () => ({ name: '', birth: '', gender: '', wants: [], major: '', spec: '', year: 1, goal: '', subjects: [], hobbies: [], spots: [], free: [], ageMin: 18, ageMax: 26, bio: '', prompt: PROMPTS[0], answer: '', ...structuredClone(S.me.profile) });
function wizard() {
  S.draft ||= newDraft(); document.body.className = 'app solo'; nav.hidden = true;
  if (map) { map.drift(false); map.clearRoute(); map.pins(true); mobile() ? map.inset(0, 0, 0) : map.inset(514, 0, 0); map.light(S.step === 2 ? S.draft.spots : []); map.overview(1200); }
  view.innerHTML = `<div class="head"><h2>${STEPS[S.step][1]}</h2><button class="link" data-act="logout">Thoát</button></div><div class="steps" aria-label="Bước ${S.step + 1} trên ${STEPS.length}">${STEPS.map((_, i) => `<i class="${i <= S.step ? 'on' : ''}"></i>`).join('')}</div><div class="scroll form">${PARTS[STEPS[S.step][0]](S.draft)}</div>
  <div class="foot">${S.step ? `<button class="btn" data-act="prev">Lùi</button>` : ''}<button class="btn go" data-act="next">${S.step === 3 ? 'Vào phố' : 'Tiếp'}</button></div>`;
}
function missing() {
  const d = S.draft, y = d.birth && Math.floor((Date.now() - new Date(d.birth)) / 31556952e3);
  if (S.step === 0) return d.name.trim().length < 2 ? 'Cho biết tên gọi của bạn nhé.' : !d.birth ? ($('#birth').value ? 'Ngày sinh chưa đúng. Nhập đủ ngày/tháng/năm, ví dụ 25/03/2004.' : 'Nhập ngày sinh nhé, ví dụ 25/03/2004.') : y < 18 ? 'Phố Viên chỉ dành cho người từ 18 tuổi.' : !d.gender ? 'Bạn chưa chọn mình là ai.' : !d.wants.length ? 'Bạn muốn gặp ai?' : !d.goal ? 'Bạn đang tìm điều gì?' : '';
  if (S.step === 1) return S.write ? `Ghi tên ${S.write === 'major' ? 'ngành' : 'chuyên ngành'} rồi bấm Thêm nhé.` : !d.major ? 'Chọn ngành học nhé.' : !d.subjects.length ? 'Chọn ít nhất một môn đang học.' : ''; return '';
}
function showMiss() { // đưa tới đúng chỗ còn thiếu
  const d = S.draft, k = S.step ? (S.write ? '#new-' + S.write : !d.major ? '#major' : '#subq')
    : d.name.trim().length < 2 ? '#name' : !d.birth || Date.now() - new Date(d.birth) < 18 * 31556952e3 ? '#birth' : !d.gender ? '[data-set=gender]' : !d.wants.length ? '[data-set^=wants]' : '[data-set=goal]';
  const e = $(k); if (!e) return; const box = e.closest('fieldset,label') || e; box.scrollIntoView({ block: 'center', behavior: 'smooth' }); box.classList.remove('chi'); void box.offsetWidth; box.classList.add('chi'); if (e.matches('input')) e.focus({ preventScroll: true });
}
async function drawMe() {
  await loadCat(); if (!S.me || S.tab !== 'me') return;
  const me = S.me; S.draft = newDraft(); S.write = '';
  view.innerHTML = `<div class="head"><h2>Hồ sơ của mình</h2></div><div class="scroll form"><div id="day"></div><p class="hint">${esc(me.email)}<br>${SCHOOLS[me.school].name}, đã xác thực. Không ai khác thấy email này.</p><button class="btn" data-act="xem">Xem hồ sơ như người khác thấy</button>${STEPS.map(([k, t]) => `<h2 style="font-size:20px">${t}</h2>${PARTS[k](S.draft)}`).join('')}
  <h2 style="font-size:20px">Tài khoản</h2>${me.admin ? '<a class="btn" href="/quan-tri">Trang quản trị</a>' : ''}<a class="btn" href="/dieu-khoan" target="_blank" rel="noopener">Điều khoản và quyền riêng tư</a><button class="btn" data-act="hide">${me.hidden ? 'Hiện lại hồ sơ của mình' : 'Tạm ẩn hồ sơ khỏi phần gặp gỡ'}</button><button class="btn" data-act="logout">Đăng xuất</button><button class="btn warn" data-act="delete">Xoá tài khoản</button></div><div class="foot"><button class="btn go" data-act="save">Lưu hồ sơ</button></div>`;
  drawDay(); if (S.gap) { const k = S.gap; S.gap = null; showGap(k); }
}

// ---------------- hành động ----------------
function showCard(p) { dlg.className = ''; dlg.innerHTML = `<div class="card ${p.school}" style="position:static;box-shadow:none">${cardHTML(p)}</div><button class="btn wide" style="margin-top:14px" data-act="close">Đóng</button>`; dlg.showModal(); }
const ACT = {
  likes: openLikes, nudge() { const w = waits(); w ? openChat(w.id) : nudgeBox(); },
  meet() { S.filter = { school: '', goal: '', subject: '' }; go('swipe'); },
  khay(b) { const k = $('#khay'); k.hidden = !k.hidden; b.setAttribute('aria-expanded', !k.hidden); if (!k.hidden) { if (mobile()) $('#say').blur(); const l = $('.log'); l.scrollTop = l.scrollHeight; } },
  down() { const l = $('.log'); l.scrollTo({ top: l.scrollHeight, behavior: 'smooth' }); $('.moi').hidden = true; },
  other() { waitCode.clear(); landing(); },
  async again(b) { if (again() > 0) return; const email = $('#fcode').dataset.email; let r; b.disabled = true; try { r = await api('POST', '/auth/request', { email }); } catch (x) { return oops(x); } finally { b.disabled = false; waitTick(); } waitCode.save(r.email, r.live); $('#code').value = ''; $('.gate .err').textContent = ''; toast('Đã gửi lại. Thư nào tới trước cũng dùng được.'); waitTick(); }, like: () => swipe(true), pass: () => swipe(false), close: () => dlg.close(), chats: () => { dlg.close(); go('chat'); }, ask: dateForm, newtable: () => tableForm(), tablehere: () => tableForm(S.spot),
  async undo() { try { await api('POST', '/swipe/undo'); await loadPeople(); toast('Đã đưa người vừa bỏ qua trở lại.'); } catch (e) { oops(e); } },
  nofilter() { S.filter = { school: '', goal: '', subject: '' }; loadPeople(); }, report() { if (S.people[0]) reportForm(S.people[0]); },
  nospot() { S.spot = null; if (S.back) { const b = S.back; S.back = null; return openChat(b); } map?.select(null); map?.clearRoute(); shell(); drawMap(); map?.overview(1200); },
  async checkin() { try { S.checkin = (await api('POST', '/checkin', { spot: S.checkin?.spot === S.spot ? null : S.spot })).checkin; await loadStats(); drawMap(); toast(S.checkin ? 'Đã báo bạn đang ở đây trong 2 giờ.' : 'Đã xoá, về cẩn thận nhé.'); } catch (e) { oops(e); } },
  xem() { showCard({ ...S.me, ...S.draft, age: Math.floor((Date.now() - new Date(S.me.profile.birth)) / 31556952e3), common: { subjects: [], spots: [], free: [], hobbies: [], goal: false } }); },
  who() { showCard(S.chat.person); },
  more() { dlg.className = ''; dlg.innerHTML = `<div class="form"><h2>${esc(S.chat.person.name)}</h2><button class="btn" data-act="unmatch">Kết thúc trò chuyện</button><button class="btn warn" data-act="block">Chặn hoặc báo cáo</button><button class="btn" data-act="close">Thôi</button></div>`; dlg.showModal(); },
  unmatch() { dlg.innerHTML = `<div class="form"><h2>Kết thúc trò chuyện?</h2><p>Toàn bộ tin nhắn và lời hẹn với ${esc(S.chat.person.name)} sẽ bị xoá ở cả hai phía, không khôi phục được.</p><button class="btn warn" data-act="unmatch2">Xoá và kết thúc</button><button class="btn" data-act="close">Giữ lại</button></div>`; },
  async unmatch2() { try { await api('DELETE', '/matches/' + S.chat.id); dlg.close(); go('chat'); } catch (e) { oops(e); } }, block() { const p = S.chat.person; dlg.close(); reportForm(p); },
  prev() { S.step--; wizard(); },
  async next(b) { const m = missing(); if (m) { toast(m); return showMiss(); } if (S.step === 0) { b.disabled = true; await loadCat(); if (!S.me) return; } if (S.step < 3) { S.step++; return wizard(); } b.disabled = true; try { const r = await api('PUT', '/me', S.draft); S.step = 0; S.draft = null; await enter(r.me); } catch (e) { b.disabled = false; oops(e); } },
  async save(b) { b.disabled = true; try { S.me = (await api('PUT', '/me', S.draft)).me; toast('Đã lưu hồ sơ.'); drawNav(); drawDay(); } catch (e) { oops(e); } b.disabled = false; },
  hasspec() { S.write = 'spec'; drawStudy(); $('#new-spec').focus(); },
  async hide() { try { S.me = (await api('POST', '/me/hidden', { hidden: !S.me.hidden })).me; $('[data-act=hide]').textContent = S.me.hidden ? 'Hiện lại hồ sơ của mình' : 'Tạm ẩn hồ sơ khỏi phần gặp gỡ'; toast(S.me.hidden ? 'Đã ẩn. Người đã hợp vẫn nhắn được cho bạn.' : 'Hồ sơ đã hiện lại.'); } catch (e) { oops(e); } },
  async logout() { try { await api('POST', '/auth/logout'); } catch { /* vẫn thoát ở máy này */ } chats.clear(); Object.assign(S, { me: null, draft: null, write: '', talk: null, step: 0, matches: [], chat: null, people: [], tables: [] }); landing(); },
  delete() { dlg.className = ''; dlg.innerHTML = `<div class="form"><h2>Xoá tài khoản?</h2><p>Hồ sơ, ảnh, các cuộc trò chuyện, lời hẹn và bàn học của bạn sẽ mất hẳn, không khôi phục được.</p><button class="btn warn" data-act="delete2">Xoá vĩnh viễn</button><button class="btn" data-act="close">Giữ lại</button></div>`; dlg.showModal(); },
  async delete2() { try { await api('DELETE', '/me', { confirm: 'XOA' }); chats.clear(); Object.assign(S, { me: null, draft: null, matches: [], chat: null }); landing(); toast('Đã xoá tài khoản.'); } catch (e) { oops(e); } },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act) return ACT[d.act](b); if (d.tab) { S.back = null; if (dlg.open) dlg.close(); return go(d.tab); } if (d.chat) { S.back = null; return openChat(d.chat); }
  if (d.goto) { S.back = S.chat?.id || null; return pick(d.goto); }
  if (d.kind) { S.kind = S.kind === d.kind ? '' : d.kind; const ids = data.spots.filter(s => s.kind === S.kind); map?.light(ids.map(s => s.id)); ids.length ? map?.frame(ids.map(s => s.p)) : map?.overview(1000); return drawMap(); }
  if (d.table) { b.disabled = true; try { S.tables = (await api('POST', '/tables/' + d.table, { act: d.do })).tables; toast(d.do === 'join' ? 'Bạn đã có chỗ. Nhớ đến đúng giờ nhé!' : 'Đã rời bàn.'); } catch (x) { oops(x); } return drawTables(); }
  if (d.date) { try { const m = (await api('POST', `/matches/${S.chat.id}/dates/${d.date}`, { status: d.st })).message; addMsg(m); drawLog(); } catch (x) { oops(x); } return; }
  if (d.duoi) { const i = $('#mail'), v = i.value.split('@')[0].trim(); i.value = v + '@' + d.duoi; i.focus(); $('#who').innerHTML = $('#who')._h = v ? tails(i.value) : tails(''); return; }
  if (d.gap) return showGap(d.gap); if (d.side) return drawLikes(d.side);
  if (d.hush) { try { localStorage.setItem('pv-an-' + d.hush, Date.now() + 864e5); } catch { /* chế độ riêng tư */ } return drawTips(); }
  if (d.back) { b.disabled = true; try { S.likes = await api('POST', '/likes/withdraw', { id: d.back }); toast('Đã rút lại.'); loadMatches(); } catch (x) { oops(x); } return S.tab === 'likes' && drawLikes(); }
  if (d.lat) return flip(b); if (d.anh) return photoMenu(+d.anh); if (d.doi) { dlg.close(); return orderPhotos(...d.doi.split(',').map(Number)); }
  if (d.xoa) { b.disabled = true; try { S.me = (await api('DELETE', '/me/photo/' + d.xoa)).me; toast('Đã xoá ảnh.'); } catch (x) { oops(x); } dlg.close(); return drawPhotos(); }
  if (d.sticker) { ACT.khay($('[data-act=khay]')); return sendNow('sticker', d.sticker); } if (d.resend) { const m = S.msgs.find(x => x.cid === d.resend); m.state = 'wait'; drawLog(); return deliver(m); }
  if (d.ice) { $('#say').value = d.ice; return $('#say').focus(); }
  if (d.dspot) { $('#dspot').value = d.dspot; return syncDate(); } if (d.dat) { $('#dat').value = d.dat; return syncDate(); }
  if (d.pick) return pickSub(d.pick); if (d.add) return addName(d.add, b);
  if (d.drop) { S.draft.subjects = S.draft.subjects.filter(x => x !== d.drop); $('#picked').innerHTML = pickedHTML(S.draft); findSub(); return $('#subq').focus(); }
  if (d.free) { const k = +d.free, f = S.draft.free, i = f.indexOf(k); i < 0 ? f.push(k) : f.splice(i, 1); return b.setAttribute('aria-pressed', i < 0); }
  if (d.set) {
    const [k, max] = d.set.split('+');
    if (!max) { S.draft[k] = d.v; $$(`[data-set="${k}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
    const a = S.draft[k], i = a.indexOf(d.v); if (i < 0 && a.length >= +max) return toast(`Chọn tối đa ${max} thôi nhé.`); i < 0 ? a.push(d.v) : a.splice(i, 1); b.setAttribute('aria-pressed', i < 0);
    if (k === 'spots' && map) { map.light(a); if (i < 0) map.flyTo(spots[d.v].p, 260); }
  }
});
const openDlg = dlg.showModal; dlg.tabIndex = -1; dlg.showModal = () => { openDlg.call(dlg); dlg.focus(); dlg.scrollTop = 0; }; // mở hộp luôn thấy từ đầu
document.addEventListener('click', drawDay); document.addEventListener('input', drawDay);
const TERMS_NOW = '2026-12-27'; // khớp với server/terms.js
const setIn = e => { const k = e.target.dataset?.in; if (k && S.draft) S.draft[k] = e.target.value; };
const setBirth = (t, how) => { const raw = digits(t.value); if (raw !== t.value) t.value = raw; if (!how || t.selectionStart === t.value.length) { const v = typeDate(t.value, /^delete/.test(how)); if (v !== t.value) t.value = v; } if (S.draft) S.draft.birth = readDate(t.value); };
// Đang gõ dở bằng bộ gõ tiếng Việt thì không được sửa ô nhập, chờ gõ xong mới sắp lại
document.addEventListener('compositionend', e => { const t = e.target; if (t.id === 'birth') setBirth(t); if (t.id === 'code') setCode(t); });
const setCode = t => { const v = digits(t.value).replace(/\D/g, ''); if (v !== t.value) t.value = v; if (v.length === 6) t.form.requestSubmit(); };
document.addEventListener('input', e => {
  setIn(e); const t = e.target; if (t.id === 'subq') findSub();
  if (t.id === 'say') { box(S.chat.id).draft = t.value; if (t.value && Date.now() - typedAt > 2500) { typedAt = Date.now(); api('POST', `/matches/${S.chat.id}/typing`).catch(() => {}); } }
  if (t.id === 'birth') { if (e.isComposing) S.draft.birth = readDate(typeDate(digits(t.value))); else setBirth(t, e.inputType); }
  if (t.id === 'mail') { const h = tails(t.value), w = $('#who'); if (w._h !== h) w.innerHTML = w._h = h; $('.gate .err').textContent = ''; }
  if (t.id === 'code' && (!e.isComposing || /^\d{6}$/.test(t.value))) setCode(t);
});
document.addEventListener('change', async e => {
  setIn(e); const t = e.target; if (t.id === 'birth') setBirth(t);
  if (t.id === 'major' || t.id === 'spec') { const d = S.draft; S.write = t.value === OTHER ? t.id : ''; if (!S.write && d[t.id] !== t.value) { d[t.id] = t.value; if (t.id === 'major') d.spec = ''; } drawStudy(); $(S.write ? '#new-' + S.write : '#' + t.id).focus(); }
  if (t.dataset.filter) { S.filter[t.dataset.filter] = t.value; loadPeople(); } if (t.id === 'dspot' || t.id === 'dat') syncDate();
  if (t.id === 'file' && t.files.length) { const l = [...t.files]; t.value = ''; addPhotos(l); }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target; if (f.id === 'fsay') { const i = $('#say'), v = i.value.trim(); if (v) { i.value = box(S.chat.id).draft = ''; typedAt = 0; sendNow('text', v); } return i.focus(); }
  const err = $('.err', f), b = $('button:not([type=button])', f); if (b.disabled) return; if (err) err.textContent = ''; b.disabled = true;
  try {
    if (f.id === 'fmail') { const r = await api('POST', '/auth/request', { email: $('#mail').value }); waitCode.save(r.email, r.live); codeForm(r.email, r.live); }
    if (f.id === 'fcode') { const r = await api('POST', '/auth/verify', { email: f.dataset.email, code: $('#code').value }); waitCode.clear(); await enter(r.me); }
    if (f.id === 'fagree') { const v = id => $('#' + id).checked; await enter((await api('POST', '/me/agree', { version: TERMS_NOW, terms: v('a1'), data: v('a2'), private: v('a3') })).me); }
    if (f.id === 'fdate') { const r = await api('POST', `/matches/${S.chat.id}/dates`, { spot: $('#dspot').value, at: +new Date($('#dat').value), note: $('#dnote').value }); dlg.close(); addMsg(r.message); drawIce(); drawLog(true); }
    if (f.id === 'ftable') { S.tables = (await api('POST', '/tables', { subject: $('#tsub').value, spot: $('#tspot').value, at: +new Date($('#tat').value), seats: +$('#tseat').value, note: $('#tnote').value })).tables; dlg.close(); go('tables'); toast('Bàn đã mở.'); }
    if (f.id === 'freport') { await api('POST', '/block', { id: f.dataset.id, reason: $('#why').value, withChat: !!$('#withchat')?.checked }); dlg.close(); toast('Đã chặn.'); await loadMatches(); S.chat ? go('chat') : loadPeople(); }
  } catch (x) { if (x.status === 401) oops(x); else if (err?.isConnected) { err.textContent = x.message; if (f.id === 'fcode') { $('#code').value = ''; $('#code').focus(); } } else oops(x); }
  b.disabled = false;
});
document.addEventListener('keydown', digitKey);
// Bấm gửi không làm bàn phím điện thoại thụt xuống; bàn phím bật lên thì vẫn thấy tin cuối
document.addEventListener('mousedown', e => { if (e.target.closest('#fsay .ico:not([type])')) e.preventDefault(); });
document.addEventListener('scroll', e => { const l = e.target; if (l.classList?.contains('log') && l.scrollHeight - l.scrollTop - l.clientHeight < 40) $('.moi').hidden = true; }, true);
window.visualViewport?.addEventListener('resize', () => { const l = $('.log'); if (l && document.activeElement?.id === 'say') l.scrollTop = l.scrollHeight; });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S.chat) syncChat(S.chat.id); else fresh(); });
// Hết người để lướt thì thỉnh thoảng tự hỏi lại, có người mới là hiện
const fresh = async () => { if (document.hidden || !S.me?.ready || S.tab !== 'swipe' || S.people.length || !$('.deck')) return; try { const l = (await api('GET', '/discover?' + new URLSearchParams(S.filter))).people; if (l.length && S.tab === 'swipe' && !S.people.length) { S.people = l; drawDeck(); } } catch { /* lần sau thử lại */ } };
setInterval(fresh, 3e4);
// Điện thoại: đẩy ô tìm môn lên đầu để bàn phím không che kết quả
document.addEventListener('focusin', e => { if (e.target.id === 'subq' && mobile()) setTimeout(() => e.target.scrollIntoView({ block: 'start' }), 300); });
document.addEventListener('keydown', e => {
  const t = e.target; if (e.isComposing || e.keyCode === 229) return;
  if (t.id === 'new-major' || t.id === 'new-spec') { if (e.key === 'Enter') { e.preventDefault(); $('[data-add]', t.parentNode).click(); } return; }
  if (t.id !== 'subq') return; const l = $$('#subr [role=option]'), n = l.findIndex(x => x.getAttribute('aria-selected') === 'true');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (l.length) mark((n + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length); }
  if (e.key === 'Enter') { e.preventDefault(); l[n]?.click(); } if (e.key === 'Escape') { t.value = ''; findSub(); }
});
document.addEventListener('keydown', e => { if (S.tab !== 'swipe' || nav.hidden || dlg.open || e.target.closest('input,select,textarea')) return; if (e.key === 'ArrowRight') swipe(true); if (e.key === 'ArrowLeft') swipe(false); });
addEventListener('resize', () => { if (S.me?.ready && !nav.hidden || S.chat) shell(); });

// Trời trên bản đồ luôn theo giờ thật
const clock = () => { const d = new Date(); if (S.me) map?.setTime(d.getHours() + d.getMinutes() / 60); };
setInterval(clock, 6e4);

// ---------------- khởi động ----------------
try {
  data = await (await fetch('/map.json')).json(); data.spots.sort((a, b) => a.name.localeCompare(b.name, 'vi')); spots = Object.fromEntries(data.spots.map(s => [s.id, s]));
  G = buildGraph(data.roads); GATE = { humg: spots.n11900858975.p, aof: [-143, -76] };
  try { const { createMap } = await import('./map3d.js'); map = window.phoVienMap = createMap($('#map'), $('#tags'), data, G, { still: matchMedia('(prefers-reduced-motion:reduce)').matches, onSpot: id => { if (S.me?.ready) { S.back = null; pick(id); } } }); } catch (e) { console.error('Không mở được bản đồ 3D:', e); }
  let r = null; try { r = await api('GET', '/me'); } catch (e) { if (e.status !== 401) toast(e.message); }
  if (r) { S.me = r.me; clock(); map?.overview(0); await enter(r.me, r.checkin); } else { try { S.login = await api('GET', '/auth/options' + location.search); } catch { /* vẫn đăng nhập bằng mã được */ } if (location.search) history.replaceState(null, '', '/'); clock(); landing(); }
} catch (e) { console.error(e); view.innerHTML = '<p class="boot">Chưa tải được khu phố. Tải lại trang giúp mình nhé.</p>'; }
