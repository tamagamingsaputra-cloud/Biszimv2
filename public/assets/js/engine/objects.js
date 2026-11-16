// Kontrak objek interaktif (3D PRD SkillPack §D2 "kontrak objek" & §D3 "menu aksi").
// Setiap objek (bangunan, warga, benda) mendeklarasikan: object_id, object_type, state, allowed_actions, animation_set;
// setiap aksi: id, label, duration (menit game), cost, outcome, cooldown (menit game), requires, animation.
// Modul MURNI: tanpa DOM/THREE/server. Aksi sungguhan dijalankan lewat `run(env)` yang memanggil engine yang sama dengan 2D
// (needs.js, finance.js, relation) — modul ini hanya memeriksa syarat, mencatat state/cooldown/riwayat kejadian ke save (S.objects).
export const OBJECT_FIELDS = ['object_id', 'object_type', 'state', 'allowed_actions', 'animation_set'];
export const ACTION_FIELDS = ['id', 'label', 'duration', 'cost', 'outcome', 'cooldown'];
export const HIST_MAX = 20;

/** Pastikan S.objects ada (save lama dimigrasi tanpa tabel baru). */
export function ensure(S) { const o = S.objects ||= { byId: {} }; if (!o.byId) o.byId = {}; return o; }
const rec = (S, id) => (ensure(S).byId[id] ||= { state: 'idle', cd: {}, hist: [] });
export const stateOf = (S, id) => ensure(S).byId[id]?.state || 'idle';
export const historyOf = (S, id) => [...(ensure(S).byId[id]?.hist || [])];

const eachAction = (acts, fn) => { for (const a of acts || []) { fn(a); if (a.children) eachAction(a.children, fn); } };

/** Periksa kontrak; kembalikan daftar kesalahan (kosong = valid). Aksi submenu (children) tidak wajib punya run. */
export function validate(obj) {
  const errs = [];
  for (const f of OBJECT_FIELDS) if (obj?.[f] == null) errs.push(`objek: field "${f}" kosong`);
  if (!Array.isArray(obj?.allowed_actions)) return errs;
  const seen = new Set();
  eachAction(obj.allowed_actions, a => {
    if (!a.id) errs.push('aksi tanpa id'); else if (seen.has(a.id)) errs.push(`aksi ganda: ${a.id}`); else seen.add(a.id);
    if (!a.label) errs.push(`aksi ${a.id}: label kosong`);
    if (!a.children && typeof a.run !== 'function') errs.push(`aksi ${a.id}: run() kosong`);
    for (const f of ['duration', 'cost', 'cooldown']) if (!a.children && a[f] != null && !(a[f] >= 0)) errs.push(`aksi ${a.id}: ${f} tidak valid`);
  });
  return errs;
}

/** Normalisasi objek: nilai bawaan yang aman (state idle, tanpa biaya/cooldown). */
export function define(obj) {
  const o = { state: 'idle', animation_set: {}, ...obj };
  const norm = a => ({ duration: 0, cost: 0, cooldown: 0, outcome: '', animation: null, requires: {}, ...a, children: a.children ? a.children.map(norm) : undefined });
  o.allowed_actions = (obj.allowed_actions || []).map(norm);
  return o;
}

/**
 * Alasan aksi terkunci (null = boleh). Urutan: level → kondisi khusus (requires.check) → bentrok aktivitas → cooldown.
 * env: { level?(): number, blocked?(menit): string|null, now(): detik-absolut-game }
 */
export function lockReason(S, obj, act, env = {}) {
  const rq = act.requires || {};
  if (rq.level != null) { const lv = env.level ? env.level() : 0; if (!(lv >= rq.level)) return `Butuh level ${rq.level}`; }
  if (rq.check) { const r = rq.check(env); if (r) return r; }
  if (act.duration > 0 && env.blocked) { const r = env.blocked(act.duration); if (r) return r; }
  if (act.cooldown > 0 && env.now) {
    const last = ensure(S).byId[obj.object_id]?.cd?.[act.id];
    if (last != null) { const left = Math.ceil(act.cooldown - (env.now() - last) / 60); if (left > 0) return `Tunggu ${left >= 60 ? Math.ceil(left / 60) + ' jam' : left + ' menit'} lagi`; }
  }
  return null;
}

/** Opsi untuk UI gelembung: id, label, sub (jumlah/harga), icon, locked + reason, children (submenu). Dihitung ulang tiap dibuka. */
export function options(S, obj, env = {}, acts = obj.allowed_actions) {
  return acts.map(a => {
    const kids = a.children ? options(S, obj, env, a.children) : null;
    const reason = kids ? (!kids.length ? (a.empty || 'Belum tersedia') : kids.every(k => k.locked) ? (kids[0]?.reason || 'Belum tersedia') : null) : lockReason(S, obj, a, env);
    return { id: a.id, label: a.label, sub: a.sub ?? (a.cost > 0 ? 'Rp ' + Math.round(a.cost).toLocaleString('id-ID') : a.duration > 0 ? `${a.duration} mnt` : ''), icon: a.icon || null, locked: !!reason, reason: reason || null, children: kids, outcome: a.outcome };
  });
}

export const findAction = (obj, id) => { let f = null; eachAction(obj.allowed_actions, a => { if (a.id === id) f = a; }); return f; };

/** Jalankan satu aksi: cek syarat → run(env) → bila berhasil catat state/cooldown/riwayat. Mengembalikan hasil engine apa adanya. */
export async function perform(S, obj, actionId, env = {}) {
  const a = findAction(obj, actionId); if (!a || a.children) return { ok: false, error: 'Aksi tidak dikenal.' };
  const why = lockReason(S, obj, a, env); if (why) return { ok: false, error: why, locked: true };
  const r = await a.run(env); if (!r || r.ok === false) return r || { ok: false, error: 'Gagal.' };
  if (a.ui) return r; // aksi antarmuka (buka panel, lihat alamat, tanya info): tidak mengubah state objek & tidak dicatat sebagai kejadian ganda
  const o = rec(S, obj.object_id), now = env.now ? env.now() : 0;
  if (a.cooldown > 0) o.cd[a.id] = now;
  o.state = a.state_after || 'idle';
  o.hist.push({ at: now, action: a.id, label: a.label, outcome: a.outcome || r.msg || '' }); if (o.hist.length > HIST_MAX) o.hist.splice(0, o.hist.length - HIST_MAX);
  env.record?.(`${obj.object_id}: ${a.label}`, { src: 'objects', data: { object: obj.object_id, type: obj.object_type, action: a.id } });
  return r;
}
