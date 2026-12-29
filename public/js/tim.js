// Tìm môn và so tên, dùng chung cho server và giao diện.
const nfd = s => String(s ?? '').normalize('NFD').toLowerCase().replace(/đ/g, 'd\u0335');
const words = s => s.replace(/[^\p{L}\p{N}\p{M}+#]+/gu, ' ').trim();
// Bỏ hết dấu: "Giải tích" -> "giai tich"
export const plain = s => words(nfd(s).replace(/\p{M}/gu, ''));
// Giữ dấu nhưng bỏ qua hoa thường và chỗ đặt dấu: "Hoá học" = "Hóa học", còn "vi mô" khác "vĩ mô"
export const same = s => words(nfd(s)).split(' ').map(w => w.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '') + (w.match(/[\u0300\u0301\u0303\u0309\u0323]/g) || []).join('')).join(' ');
const idx = new WeakMap();
const index = m => { let x = idx.get(m); if (!x) { const p = plain(m.name); idx.set(m, x = { p, s: same(m.name), w: p.split(' '), i: p.split(' ').map(a => a[0]).join('') }); } return x; };

// list: [{ name, humg, aof }], humg/aof là '*' hoặc danh sách số thứ tự ngành
export function search(list, q, { school, major = -1, skip = [], max = 8 } = {}) {
  const p = plain(q), s = same(q), marks = p !== s, tok = p.split(' ').filter(Boolean), abbr = p.replace(/ /g, ''), out = [];
  if (!tok.length) return out;
  for (const m of list) {
    if (skip.includes(m.name)) continue;
    const x = index(m); let k;
    if (x.p === p) k = 0; else if (abbr.length > 2 && tok.length === 1 && x.i === abbr) k = 5; else if (x.p.startsWith(p)) k = 10; else if (tok.every(t => x.w.some(w => w.startsWith(t)))) k = x.p.includes(p) ? 20 : 30;
    else if (abbr.length > 1 && tok.length === 1 && x.i.startsWith(abbr)) k = 40; else continue;
    if (marks && !x.s.includes(s)) k += 15; // gõ có dấu thì ưu tiên tên đúng dấu
    const a = m[school]; k += a === '*' || a?.includes(major) ? 0 : m.added || a?.length ? 6 : 12;
    out.push([k + x.p.length / 100, m]);
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, max).map(x => x[1]);
}
// Tên đã có trong danh sách thì trả về đúng cách viết trong đó
export function known(names, v) {
  const s = same(v), hit = names.find(n => same(n) === s); if (hit || plain(v) !== s) return hit;
  return names.find(n => plain(n) === s); // gõ hoàn toàn không dấu
}
