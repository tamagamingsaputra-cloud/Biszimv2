// Identitas kontak dalam game (3D PRD SkillPack §C2; V3 Big Update v1.1 §2): nomor telepon & email FIKTIF.
// Bukan layanan komunikasi sungguhan: tidak ada SMS/panggilan/email nyata, dan format sengaja tidak bisa dihubungi.
// Nomor: 0000-dddd-dddd (awalan 0000 tidak pernah ada di dunia nyata). Email: nama@bizsim.test (TLD .test dicadangkan RFC 2606).
// Disimpan di S.contact (blob save yang sama) — tidak ada tabel/sumber data baru.
export const PHONE_RE = /^0000-\d{4}-\d{4}$/, EMAIL_DOMAIN = 'bizsim.test';
export const EMAIL_RE = /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]@bizsim\.test$/;
const h = (s, k) => { let x = 2166136261 >>> 0; for (const c of `${s}|${k}`) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
const slug = s => String(s || 'pemain').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 20) || 'pemain';

/** Nomor deterministik dari (seed, kunci). `taken`: nomor yang sudah dipakai pihak lain → digeser sampai unik. */
export function phoneFor(seed, key, taken = []) {
  const used = new Set(taken); let n = h(seed, key) % 100_000_000;
  for (let i = 0; i < 100_000_000; i++, n = (n + 1) % 100_000_000) { const s = String(n).padStart(8, '0'), p = `0000-${s.slice(0, 4)}-${s.slice(4)}`; if (!used.has(p)) return p; }
  return null;
}
export const emailFor = (nickname, seed) => `${slug(nickname)}.${String(h(seed, 'mail') % 10000).padStart(4, '0')}@${EMAIL_DOMAIN}`;

export const validatePhone = (v, taken = [], own = null) => {
  const s = String(v || '').trim();
  if (!PHONE_RE.test(s)) return 'Format nomor game: 0000-1234-5678 (nomor fiktif, bukan nomor asli).';
  if (s !== own && taken.includes(s)) return 'Nomor ini sudah dipakai di dunia game.';
  return null;
};
export const validateEmail = v => EMAIL_RE.test(String(v || '').trim().toLowerCase()) ? null : `Email game harus berbentuk nama@${EMAIL_DOMAIN} (huruf kecil/angka, 3–32 karakter). Jangan memakai email asli.`;

/** Pastikan S.contact ada; save lama mendapat nomor/email default tanpa mengubah data lain. */
export function ensure(S, P) {
  const seed = P?.seed ?? S?.seed ?? 0, c = S.contact ||= {};
  c.phone ||= (P?.phone && PHONE_RE.test(P.phone) ? P.phone : phoneFor(seed, 'player')); c.email ||= (P?.email && EMAIL_RE.test(P.email) ? P.email : emailFor(P?.nickname || P?.name, seed)); return c;
}
export function update(S, P, { phone, email }, taken = []) {
  const c = ensure(S, P), np = phone === undefined ? c.phone : String(phone).trim(), ne = email === undefined ? c.email : String(email).trim().toLowerCase();
  const e = validatePhone(np, taken, c.phone) || validateEmail(ne); if (e) return { ok: false, error: e };
  c.phone = np; c.email = ne; return { ok: true, contact: { ...c } };
}
