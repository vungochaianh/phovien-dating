import { SCHOOLS } from './catalog.js';
import { $, esc, api } from './util.js';
const board = $('#board'), dlg = $('#dlg');
let D = null, tt;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3600); };
const at = ts => new Date(ts).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const report = r => {
  const p = r.person;
  return `<section><h3>${esc(r.reason)}</h3><p class="meta">${at(r.ts)}. Người bị báo cáo: ${esc(r.email)}${r.total > 1 ? `, đã có ${r.total} người báo cáo` : ''}.${r.done ? ` ${esc(r.result)} lúc ${at(r.done)}.` : ''}</p>
  ${p ? `<div class="nguoi">${p.photos.map((u, i) => `<img src="${esc(u)}" alt="Ảnh hồ sơ ${i + 1}">`).join('')}<div><b>${esc(p.name)}, ${p.age} tuổi</b><br>${esc(SCHOOLS[p.school].name)}, ${esc(p.major)}${p.spec ? `, ${esc(p.spec)}` : ''}${p.bio ? `<br>${esc(p.bio)}` : ''}${p.answer ? `<br>${esc(p.prompt)} ${esc(p.answer)}` : ''}</div></div>` : '<p class="meta">Tài khoản này đã xoá hoặc chưa có hồ sơ.</p>'}
  ${r.chat ? `<details ${r.done ? '' : 'open'}><summary>Tin nhắn người báo cáo gửi kèm (${r.chat.length})</summary><div class="chat">${r.chat.map(m => `<div><b>${m.mine ? 'Người báo cáo' : 'Người bị báo cáo'}:</b> ${esc(m.text)}</div>`).join('')}</div></details>` : '<p class="meta">Người báo cáo không gửi kèm tin nhắn.</p>'}
  ${r.done ? '' : `<div class="nut"><button class="btn warn" data-ban="${esc(r.email)}" data-why="${esc(r.reason)}">Khoá tài khoản</button><button class="btn" data-skip="${r.id}">Không vi phạm</button></div>`}</section>`;
};
const KIND = { subject: 'Môn học', major: 'Ngành', spec: 'Chuyên ngành' };
function draw() {
  const open = D.reports.filter(r => !r.done), done = D.reports.filter(r => r.done);
  board.innerHTML = `<h2>Báo cáo chờ xử lý (${D.open})</h2>${open.map(report).join('') || '<p>Chưa có báo cáo nào cần xem.</p>'}
  <h2>Tài khoản đang bị khoá (${D.bans.length})</h2>${D.bans.map(b => `<section><h3>${esc(b.email)}</h3><p class="meta">${esc(b.reason)}. Khoá lúc ${at(b.ts)}.</p><div class="nut"><button class="btn" data-unban="${esc(b.email)}">Mở khoá</button></div></section>`).join('') || '<p>Không có tài khoản nào bị khoá.</p>'}
  <h2>Khoá theo email</h2><section><form id="fban" novalidate><label class="f" for="bmail">Email sinh viên<input id="bmail" type="email" autocomplete="off"></label><label class="f" for="bwhy">Lý do<input id="bwhy" maxlength="200"></label><button class="btn warn">Khoá tài khoản</button></form></section>
  <details><summary>Môn, ngành sinh viên tự thêm (${D.added.length})</summary>${D.added.map(a => `<section><h3>${esc(a.name)}</h3><p class="meta">${KIND[a.kind]}${a.scope ? `, ${esc(SCHOOLS[a.scope.split('|')[0]].short)}${a.scope.includes('|') ? `, ngành ${esc(a.scope.split('|')[1])}` : ''}` : ''}. ${a.email ? esc(a.email) + ' thêm' : 'Thêm'} lúc ${at(a.ts)}.</p><div class="nut"><button class="btn" data-gone="${a.id}" data-name="${esc(a.name)}">Gỡ tên này</button></div></section>`).join('') || '<p>Chưa có ai thêm.</p>'}</details>
  <details><summary>Báo cáo đã xử lý (${done.length})</summary>${done.map(report).join('') || '<p>Chưa có.</p>'}</details>
  <details><summary>Nhật ký quản trị</summary><ul>${D.log.map(l => `<li>${at(l.ts)}: ${esc(l.admin)}, ${esc(l.act.toLowerCase())} ${esc(l.email)}${l.note ? ` (${esc(l.note)})` : ''}</li>`).join('') || '<li>Chưa có.</li>'}</ul></details>`;
}
async function run(path, body, msg) { try { D = await api('POST', '/admin' + path, body); dlg.close(); draw(); toast(msg); } catch (e) { const er = $('.err', dlg); dlg.open && er ? er.textContent = e.message : toast(e.message); } }
function askBan(email, why) {
  dlg.innerHTML = `<form class="form" id="fsure" data-email="${esc(email)}"><h2>Khoá tài khoản này?</h2><p><b>${esc(email)}</b></p><p>Người này bị đăng xuất ngay, không đăng nhập lại được và không ai thấy hồ sơ của họ nữa. Dữ liệu vẫn giữ nguyên, bạn mở khoá lại được.</p><label class="f" for="sure">Lý do<input id="sure" maxlength="200" value="${esc(why)}"></label><p class="err" role="alert"></p><button class="btn warn">Khoá tài khoản</button><button type="button" class="btn" data-close>Thôi</button></form>`; dlg.showModal();
}
function askGone(id, name) {
  dlg.innerHTML = `<form class="form" id="fgone" data-id="${id}"><h2>Gỡ tên này?</h2><p><b>${esc(name)}</b></p><p>Tên này biến mất khỏi danh sách chọn và khỏi mọi hồ sơ đang dùng, bàn học mở cho môn này cũng bị đóng. Không ai thêm lại được.</p><p class="err" role="alert"></p><button class="btn warn">Gỡ</button><button type="button" class="btn" data-close>Thôi</button></form>`; dlg.showModal();
}
document.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if ('close' in d) dlg.close(); if (d.ban) askBan(d.ban, d.why); if (d.gone) askGone(d.gone, d.name); if (d.skip) run(`/reports/${d.skip}/dismiss`, {}, 'Đã đóng báo cáo.'); if (d.unban) run('/unban', { email: d.unban }, 'Đã mở khoá.');
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'fban') askBan($('#bmail').value.trim(), $('#bwhy').value.trim());
  if (e.target.id === 'fgone') run(`/added/${e.target.dataset.id}/remove`, {}, 'Đã gỡ.');
  if (e.target.id === 'fsure') run('/ban', { email: e.target.dataset.email, reason: $('#sure').value }, 'Đã khoá tài khoản.');
});
try { D = await api('GET', '/admin'); draw(); } catch (e) { board.innerHTML = `<p>${e.status === 401 ? 'Bạn cần đăng nhập ở <a href="/">Phố Viên</a> trước.' : e.status === 404 ? 'Tài khoản này không có quyền quản trị.' : esc(e.message)}</p>`; }
