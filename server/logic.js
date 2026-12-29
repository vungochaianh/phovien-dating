// Luật thuần tuý (không đụng database) để dễ kiểm thử.
import { SUBJECTS } from '../public/js/monhoc.js';
import { MAJORS, GOALS, GENDERS, HOBBIES, PROMPTS } from '../public/js/catalog.js';

export function parseEmail(input, domains) {
  const email = String(input || '').trim().toLowerCase();
  const m = /^([a-z0-9][a-z0-9._-]{1,62})@([a-z0-9.-]+)$/.exec(email);
  if (!m) return null;
  for (const [school, list] of Object.entries(domains)) if (list.includes(m[2])) return { email, school };
  return null;
}

export function ageOf(birth, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth || '');
  if (!m) return null;
  const [y, mo, d] = m.slice(1).map(Number), t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  const v = new Date(now.getTime() + 7 * 36e5); // giờ Việt Nam
  const before = v.getUTCMonth() + 1 < mo || (v.getUTCMonth() + 1 === mo && v.getUTCDate() < d);
  return v.getUTCFullYear() - y - (before ? 1 : 0);
}

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const list = (v, max, ok) => [...new Set((Array.isArray(v) ? v : []).map(x => text(x, 90)).filter(x => x && (!ok || ok(x))))].slice(0, max);

export const SUBJECT_NAMES = SUBJECTS.map(s => s.name);
const OFFICIAL = new Set(SUBJECT_NAMES);
// Tên môn, ngành, chuyên ngành do sinh viên tự thêm: trả về { name } hoặc { error }
export function cleanName(v) {
  const name = text(v, 200).normalize('NFC').replace(/\s+/g, ' '), err = error => ({ error });
  if (name.length < 2 || (name.match(/\p{L}/gu) || []).length < 2) return err('Ghi đầy đủ tên giúp mình nhé.');
  if (name.length > 80) return err('Tên dài quá, tối đa 80 ký tự.');
  if (!/^[\p{L}\p{M}\p{N} .,&+#/()':-]+$/u.test(name) || /https?:|www\.|\.(com|vn|net|org|me|io)\b/i.test(name) || (name.match(/\d/g) || []).length > 4) return err('Chỉ ghi tên thôi, không kèm link, số điện thoại hay ký hiệu lạ.');
  return { name: name[0].toUpperCase() + name.slice(1) };
}

// Trả về { profile } hoặc { error }. added: tên sinh viên đã thêm; old: hồ sơ đang có, giữ được những tên cũ
export function cleanProfile(p, school, spotIds, added = { subjects: [], majors: [], specs: {} }, old = {}) {
  const err = error => ({ error });
  if (!p || typeof p !== 'object') return err('Hồ sơ không hợp lệ.');
  const name = text(p.name, 24), age = ageOf(p.birth);
  if (name.length < 2) return err('Tên cần ít nhất 2 ký tự.');
  if (age === null) return err('Ngày sinh chưa đúng.');
  if (age < 18) return err('Phố Viên chỉ dành cho người từ 18 tuổi.');
  if (age > 60) return err('Ngày sinh chưa đúng.');
  if (!Object.hasOwn(GENDERS, p.gender)) return err('Bạn chưa chọn giới tính.');
  const wants = list(p.wants, 3, x => Object.hasOwn(GENDERS, x));
  if (!wants.length) return err('Bạn chưa chọn muốn gặp ai.');
  const major = text(p.major, 90), spec = text(p.spec, 90);
  if (!major || !(Object.hasOwn(MAJORS[school], major) || added.majors.includes(major) || old.major === major)) return err('Bạn chưa chọn ngành học.');
  if (spec && !(MAJORS[school][major]?.includes(spec) || added.specs[major]?.includes(spec) || (old.major === major && old.spec === spec))) return err('Chọn lại chuyên ngành nhé.');
  if (!Object.hasOwn(GOALS, p.goal)) return err('Bạn chưa chọn đang tìm gì.');
  const subjects = list(p.subjects, 10, x => OFFICIAL.has(x) || added.subjects.includes(x) || old.subjects?.includes(x));
  if (!subjects.length) return err('Chọn ít nhất một môn đang học.');
  const year = Math.min(6, Math.max(1, Math.trunc(Number(p.year)) || 1));
  let ageMin = Math.min(60, Math.max(18, Math.trunc(Number(p.ageMin)) || 18)), ageMax = Math.min(60, Math.max(18, Math.trunc(Number(p.ageMax)) || 30));
  if (ageMin > ageMax) [ageMin, ageMax] = [ageMax, ageMin];
  return { profile: {
    name, birth: p.birth, gender: p.gender, wants, major, spec, year, goal: p.goal, subjects, ageMin, ageMax,
    hobbies: list(p.hobbies, 8, x => HOBBIES.includes(x)), spots: list(p.spots, 5, x => spotIds.has(x)),
    free: [...new Set((Array.isArray(p.free) ? p.free : []).filter(x => Number.isInteger(x) && x >= 0 && x < 21))].sort((a, b) => a - b),
    bio: text(p.bio, 240), prompt: PROMPTS.includes(p.prompt) ? p.prompt : PROMPTS[0], answer: text(p.answer, 140),
  } };
}

const both = (a = [], b = []) => a.filter(x => b.includes(x));
export function common(a, b) {
  const c = { subjects: both(a.subjects, b.subjects), free: both(a.free, b.free), spots: both(a.spots, b.spots), hobbies: both(a.hobbies, b.hobbies), goal: a.goal === b.goal };
  c.score = c.subjects.length * 3 + Math.min(c.free.length, 6) * 1.5 + c.spots.length * 2.5 + c.hobbies.length * 2 + (c.goal ? 5 : 0);
  c.count = c.subjects.length + c.spots.length + c.hobbies.length + (c.goal ? 1 : 0);
  return c;
}

export function suits(a, b) { // hai chiều: giới tính và tuổi
  const A = ageOf(a.birth), B = ageOf(b.birth);
  return a.wants.includes(b.gender) && b.wants.includes(a.gender) && B >= a.ageMin && B <= a.ageMax && A >= b.ageMin && A <= b.ageMax;
}
