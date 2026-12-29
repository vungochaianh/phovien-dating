// Ngày sinh gõ tay dạng ngày/tháng/năm. Gõ liền 25032004 hay 5/3/2004 đều được.
export const showDate = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '';
export function typeDate(v, deleting = false) {
  v = showDate(v.trim()) || v; // dán hoặc trình duyệt tự điền dạng 2004-03-25
  const f = ['', '', '']; let i = 0;
  for (const c of v) {
    if (/\d/.test(c)) { if (i < 2 && f[i].length === 2) i++; if (f[i].length < (i < 2 ? 2 : 4)) f[i] += c; }
    else if (i < 2 && f[i]) f[i] = f[i++].padStart(2, '0');
  }
  if (!deleting && i < 2 && f[i].length === 2) i++;
  return f.slice(0, i + 1).join('/');
}
export function readDate(v) { // '' nếu chưa đủ hoặc ngày không có thật
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v); if (!m) return '';
  const [d, mo, y] = m.slice(1).map(Number), t = new Date(Date.UTC(y, mo - 1, d));
  return y >= 1900 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : '';
}
