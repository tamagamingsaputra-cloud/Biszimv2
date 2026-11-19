// API client — semua progres (profil, pendidikan, ujian, simpanan game) disimpan di server BizSim.
// API selalu same-origin agar cocok dengan server lokal maupun route /api pada Vercel.
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);
const raw = String(window.__API_BASE__ || '');
const unresolved = raw.startsWith('__PORT_');
export const API = unresolved ? (LOCAL.has(location.hostname) && location.port !== '8000' ? 'http://localhost:8000' : '') : raw.replace(/\/$/, '');
// ?visitor=X (ID uji QA) HANYA dihormati di localhost. Di produksi diabaikan: kalau tidak, siapa pun bisa membuka
// data pemain lain dengan menebak ?visitor= (server produksi juga menolak ID berawalan "qa-").
const IS_LOCAL = LOCAL.has(location.hostname);
const devVisitor = IS_LOCAL ? new URLSearchParams(location.search).get('visitor') : null;
// Identitas pengunjung = "kode pemulihan" akun: rahasia acak 122-bit, disimpan di perangkat, dikirim sebagai header.
// Tanpa kata sandi/email asli (data game fiktif); siapa pun yang memegang kode memegang akunnya (lihat Settings → Akun).
const VISITOR_KEY = 'bizsim.visitor.v1';
export const VISITOR_RE = /^bzv-[a-f0-9-]{20,80}$/i;
// crypto.randomUUID hanya ada di konteks aman (HTTPS/localhost). Lewat http://IP-LAN ia undefined → app crash; pakai getRandomValues sebagai cadangan.
function uuid() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
const store = kind => { try { const s = window[kind]; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch { return null; } };
function visitorId() {
  if (devVisitor) return `qa-${devVisitor}`.slice(0, 120);
  // Urutan: localStorage (permanen) → sessionStorage (bertahan saat refresh/tab sama) → memori (hilang saat refresh; dilaporkan jujur).
  for (const st of [store('localStorage'), store('sessionStorage')]) {
    if (!st) continue;
    try {
      let id = st.getItem(VISITOR_KEY);
      if (!id || !VISITOR_RE.test(id)) { id = `bzv-${uuid()}`; st.setItem(VISITOR_KEY, id); }
      return id;
    } catch { /* coba penyimpanan berikutnya */ }
  }
  if (!window.__bizsimVisitorFallback) window.__bizsimVisitorFallback = `bzv-${uuid()}`;
  return window.__bizsimVisitorFallback;
}
/** Kode pemulihan akun ini (null untuk ID uji QA). */
export const accountCode = () => (devVisitor ? null : visitorId());
/** Apakah ID akun bisa bertahan setelah browser ditutup (localStorage tersedia)? */
export const accountPersistent = () => !!store('localStorage');
/** Pindah ke akun lain (kode pemulihan) — hanya mengganti ID di perangkat ini; panggil lalu muat ulang halaman. */
export function setAccountCode(code) {
  const c = String(code || '').trim();
  if (!VISITOR_RE.test(c)) return false;
  for (const st of [store('localStorage'), store('sessionStorage')]) if (st) { try { st.setItem(VISITOR_KEY, c); } catch { /* lanjut */ } }
  window.__bizsimVisitorFallback = c;
  return true;
}
/** Keluar: lupakan akun di perangkat ini (data di server tetap ada, bisa dibuka lagi dengan kode). */
export function forgetAccount() {
  for (const st of [store('localStorage'), store('sessionStorage')]) if (st) { try { st.removeItem(VISITOR_KEY); } catch { /* lanjut */ } }
  delete window.__bizsimVisitorFallback;
}

export async function api(method, path, body, opts = {}) {
  const headers = { 'Content-Type': 'application/json', 'x-visitor-id': opts.visitor || visitorId() };
  if (devVisitor) headers['x-dev-visitor'] = devVisitor;
  let res;
  try {
    res = await fetch(`${API}${path}`, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : opts.raw ? body : JSON.stringify(body), keepalive: !!opts.keepalive });
  } catch (e) {
    return { ok: false, error: 'Server BizSim tidak dapat dihubungi. Periksa koneksi lalu coba lagi.', offline: true };
  }
  let data = null; try { data = await res.json(); } catch { data = null; }
  if (!data) return { ok: false, error: `Respons server tidak valid (${res.status}) dari ${path}.` };
  if (!res.ok && data.ok !== false) data.ok = false;
  return data;
}
export const get = p => api('GET', p);
export const post = (p, b) => api('POST', p, b || {});
export const put = (p, b, o) => api('PUT', p, b, o);
export const patch = (p, b) => api('PATCH', p, b || {});
