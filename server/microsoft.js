// Đăng nhập bằng tài khoản Microsoft của trường (OpenID Connect, mã ủy quyền + PKCE).
// Chỉ tin tài khoản thuộc đúng hệ thống (tenant) của trường: ai cũng tự tạo được tenant riêng và khai email tuỳ ý.
import crypto from 'node:crypto';
export const TENANTS = { 'c852d62b-3032-4cdc-96ab-30e4368fabd7': 'humg', '01a1d458-dfb4-4fe5-858b-018889852d92': 'aof' };
const BASE = 'https://login.microsoftonline.com/', b64 = b => Buffer.from(b).toString('base64url');

export function makeMicrosoft(env, { fetch: get = fetch, parse } = {}) {
  if (!env.MS_CLIENT_ID || !env.MS_CLIENT_SECRET) return null;
  const back = (env.PUBLIC_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/$/, '') + '/api/auth/microsoft/xong', wait = new Map(), LIFE = 10 * 6e4;
  return {
    back,
    start() { // key nằm trong cookie của trình duyệt, nên người khác không gài được đăng nhập của họ vào máy bạn
      const now = Date.now(); for (const [k, v] of wait) if (v.exp < now || wait.size > 5000) wait.delete(k);
      const key = b64(crypto.randomBytes(32)), state = b64(crypto.randomBytes(24)), nonce = b64(crypto.randomBytes(24)), verifier = b64(crypto.randomBytes(48));
      wait.set(key, { state, nonce, verifier, exp: now + LIFE });
      return { key, url: BASE + 'organizations/oauth2/v2.0/authorize?' + new URLSearchParams({ client_id: env.MS_CLIENT_ID, response_type: 'code', redirect_uri: back, response_mode: 'query', scope: 'openid profile', state, nonce, prompt: 'select_account', code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256' }) };
    },
    // Trả về { email, school } hoặc ném lỗi có .why để hiện cho người dùng
    async finish(key, q) {
      const bad = (why, log) => Object.assign(new Error(log || why), { why }), w = wait.get(key); wait.delete(key);
      if (!w || w.exp < Date.now() || typeof q.state !== 'string' || q.state !== w.state) throw bad('hethan');
      if (q.error) throw bad(/consent|AADSTS(65001|65004|90094|90095)/.test(`${q.error} ${q.error_subcode || ''} ${q.error_description || ''}`) ? 'chuachophep' : q.error === 'access_denied' ? 'huy' : 'loi', String(q.error_description || q.error).slice(0, 200));
      if (typeof q.code !== 'string') throw bad('loi');
      const r = await get(BASE + 'organizations/oauth2/v2.0/token', { method: 'POST', signal: AbortSignal.timeout(15e3), body: new URLSearchParams({ client_id: env.MS_CLIENT_ID, client_secret: env.MS_CLIENT_SECRET, grant_type: 'authorization_code', code: q.code, redirect_uri: back, code_verifier: w.verifier, scope: 'openid profile' }) });
      const t = await r.json().catch(() => ({}));
      if (!r.ok || typeof t.id_token !== 'string') throw bad('loi', `Microsoft từ chối: ${String(t.error_description || r.status).slice(0, 200)}`);
      // id_token lấy thẳng từ Microsoft qua HTTPS nên không cần kiểm chữ ký lần nữa (OpenID Connect Core 3.1.3.7)
      const c = JSON.parse(Buffer.from(t.id_token.split('.')[1] || '', 'base64url').toString()), now = Date.now() / 1000;
      if (c.aud !== env.MS_CLIENT_ID || c.nonce !== w.nonce || c.iss !== `${BASE}${c.tid}/v2.0` || !(c.exp > now - 120)) throw bad('loi', 'id_token không hợp lệ');
      const school = Object.hasOwn(TENANTS, c.tid) && TENANTS[c.tid], e = parse(c.preferred_username);
      if (!school || !e || e.school !== school) throw bad('khacturong');
      return e;
    },
  };
}
