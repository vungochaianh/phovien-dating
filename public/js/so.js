// Gõ số khi máy đang bật bộ gõ tiếng Việt. Bàn phím "Vietnamese" của Windows biến hàng số thành ă â ê ô, năm dấu thanh và đ.
const ROW = ['đ', 'ă', 'â', 'ê', 'ô', '\u0300', '\u0309', '\u0303', '\u0301', '\u0323'];
const numeric = t => t.inputMode === 'numeric' || t.type === 'number';
export const digits = v => [...v].map(c => { const i = ROW.indexOf(c); return i < 0 ? c.replace(/[０-９]/, x => x.charCodeAt(0) - 65296) : i; }).join('');
export function digitKey(e) {
  const t = e.target, m = /^Digit(\d)$/.exec(e.code);
  if (!m || t.tagName !== 'INPUT' || e.isComposing || e.keyCode === 229 || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || /^\d$/.test(e.key)) return;
  if (!numeric(t) && !(t.type === 'email' && ROW.includes(e.key))) return;
  e.preventDefault(); document.execCommand('insertText', false, m[1]);
}
