export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

export async function api(method, path, body) {
  const blob = body instanceof Blob;
  let r;
  try { r = await fetch('/api' + path, { method, headers: body && !blob ? { 'Content-Type': 'application/json' } : blob ? { 'Content-Type': 'image/jpeg' } : {}, body: blob ? body : body && JSON.stringify(body) }); }
  catch { throw Object.assign(new Error('Mất kết nối. Kiểm tra mạng rồi thử lại nhé.'), { status: 0 }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Có lỗi xảy ra, thử lại nhé.'), { status: r.status });
  return d;
}

const I = {
  cards: '<rect x="4" y="5" width="12" height="16" rx="3"/><path d="M9 2.5l9.2 1.8a2 2 0 0 1 1.6 2.4L18 16"/>', map: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  book: '<path d="M3 5c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2z"/><path d="M12 7v14"/>', chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  nhan: '<path d="M12 20.500S3 15 3 9a4.800 4.800 0 0 1 9-2.300A4.800 4.800 0 0 1 21 9c0 6-9 11.500-9 11.500z"/><path d="M8.700 10v.6M15.300 10v.6M9.300 13.300q2.700 2.400 5.400 0"/>',
  heart: '<path d="M12 20S3.5 14.8 3.5 8.700A4.6 4.6 0 0 1 12 6.300a4.6 4.6 0 0 1 8.5 2.400C20.5 14.8 12 20 12 20z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 0 1 0 11H9"/>',
  back: '<path d="M14 5l-7 7 7 7"/>', dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', send: '<path d="M4 12l16-8-5 16-3-7z"/>', cup: '<path d="M6 8h12l-1.5 13h-9z"/><path d="M5 8h14M12 8l2-6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

// Chân dung minh hoạ cho người chưa tải ảnh, cố định theo id
export function avatar(p) {
  if (p.photo) return `<img src="${esc(p.photo)}" alt="Ảnh của ${esc(p.name)}" draggable="false">`;
  let h = 2166136261; for (const c of String(p.id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const r = n => { h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0; return (h >>> 8) % n; };
  const sk = ['#f3c7a2', '#e8b48c', '#f8d6b8', '#dca27a'][r(4)], sh = { '#f3c7a2': '#dfa57d', '#e8b48c': '#cf9269', '#f8d6b8': '#e8b592', '#dca27a': '#c0835a' }[sk], hr = ['#2a1f1e', '#3d2822', '#1d2530', '#5b3524'][r(4)], [a, b, hill] = [['#ffb27d', '#ffe0a3', '#c46a4d'], ['#7cc4cf', '#d9f0d8', '#3f8a7c'], ['#f79f8b', '#ffd8b8', '#b2564f'], ['#a9cf7a', '#f3f1b4', '#4f8a56'], ['#5a9fc0', '#ffd7ae', '#2f6a80']][r(5)], top = ['#e6f26b', '#ff7f5e', '#fff3df', '#2f86b5', '#1b4c45', '#f2b83f'][r(6)];
  const g = p.gender === 'nu' ? 0 : p.gender === 'nam' ? 1 : 2, st = r(3), back = g === 0 ? ['M88 142c-10 60-14 110 2 128h140c16-18 12-68 2-128z', 'M90 140c-6 40-6 72 4 84h132c10-12 10-44 4-84z', ''][st] : '';
  const front = g === 0 ? ['M86 158c-8-62 24-96 76-96 50 0 82 34 72 96-8-20-20-38-40-48-26 22-70 28-90 22-8 6-14 14-18 26z', 'M86 162c-8-64 22-100 74-100s82 36 74 100c-4-14-8-26-14-34-40 6-84 4-118-2-8 8-12 20-16 36z', 'M86 158c-8-62 24-96 74-96s82 34 74 96c-10-22-24-38-46-46-30 18-60 22-84 22-8 6-14 14-18 24zM126 56a34 26 0 1 1 68 0 34 26 0 1 1-68 0z'][st]
    : ['M86 152c-12-54 18-94 74-94 58 0 84 40 74 94-6-14-12-24-18-30-30 8-76 4-98-14-14 8-24 24-32 44z', 'M88 148c-8-40 6-88 60-92 60-6 94 34 84 92-6-10-8-20-12-32-44 0-84-8-104-20-10 14-20 30-28 52z', 'M86 154c-14-30-8-58 10-70 4-18 26-28 44-22 20-12 48-6 58 10 24 4 38 28 34 50 2 12 0 22-4 32-6-12-10-22-18-28-30 6-70 4-94-6-14 8-24 20-30 34z'][st];
  const gl = r(3) === 0 ? '<g fill="none" stroke="#2b3336" stroke-width="4"><circle cx="134" cy="168" r="17"/><circle cx="188" cy="168" r="17"/><path d="M151 167q10-6 20 0"/></g>' : '';
  return `<svg viewBox="0 0 320 340" preserveAspectRatio="xMidYMin slice" role="img" aria-label="Hình minh hoạ của ${esc(p.name)}"><defs><linearGradient id="g${h}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="320" height="340" fill="url(#g${h})"/><circle cx="${60 + r(200)}" cy="62" r="25" fill="#fff6dc" opacity=".85"/><path d="M0 232q70-46 150-14t170-22v144H0z" fill="${hill}" opacity=".45"/><path d="M0 268q90-30 170-6t150-10v88H0z" fill="${hill}" opacity=".7"/>
<path d="${back}" fill="${hr}"/><path d="M48 340c4-62 44-84 112-84s108 22 112 84z" fill="${top}"/><path d="M134 214h52v42q-26 30-52 0z" fill="${sh}"/><path d="M122 254q38 40 76 0l10 8q-48 52-96 0z" fill="#fff" opacity=".45"/><ellipse cx="92" cy="170" rx="11" ry="16" fill="${sh}"/><ellipse cx="229" cy="170" rx="11" ry="16" fill="${sh}"/><path d="M94 146c0-46 26-66 66-66s67 20 67 66c0 52-24 88-67 88s-66-36-66-88z" fill="${sk}"/>
<circle cx="116" cy="194" r="12" fill="#f08368" opacity=".35"/><circle cx="205" cy="194" r="12" fill="#f08368" opacity=".35"/><circle cx="134" cy="169" r="6" fill="#26201f"/><circle cx="188" cy="169" r="6" fill="#26201f"/><circle cx="136" cy="167" r="2" fill="#fff"/><circle cx="190" cy="167" r="2" fill="#fff"/><path d="M122 151q12-8 23-2M177 149q12-6 23 2" stroke="${hr}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M161 172q-7 16 3 18" stroke="${sh}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="${['M142 205q19 17 38 0', 'M144 207q18 9 34-2', 'M142 203q19 26 38 0z'][r(3)]}" stroke="#8f3d33" stroke-width="4.5" fill="#fff" stroke-linecap="round" stroke-linejoin="round"/><path d="${front}" fill="${hr}"/>${gl}</svg>`;
}

const pad = n => String(n).padStart(2, '0'), WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
export const local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hm(d)}`;
export function when(ts) {
  const d = new Date(ts), n = new Date(), days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  return `${hm(d)}, ${days === 0 ? 'hôm nay' : days === 1 ? 'ngày mai' : days === -1 ? 'hôm qua' : `${WD[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`}`;
}
// Ô rảnh (0..20 = thứ*3+buổi) -> lần tới gần nhất
export function nextSlot(s) {
  const d = new Date(); d.setHours([9, 15, 19][s % 3], s % 3 === 2 ? 30 : 0, 0, 0);
  d.setDate(d.getDate() + (Math.floor(s / 3) + 1 - (d.getDay() || 7) + 7) % 7);
  if (d < Date.now() + 18e5) d.setDate(d.getDate() + 7); return d;
}
export async function shrink(file) { // cắt dọc 4:5, nén JPEG, bỏ luôn dữ liệu vị trí trong ảnh
  const b = await createImageBitmap(file), w = 720, h = 900, k = Math.max(w / b.width, h / b.height), c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').drawImage(b, (w - b.width * k) / 2, (h - b.height * k) / 3, b.width * k, b.height * k);
  return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('Không đọc được ảnh.')), 'image/jpeg', .84));
}
