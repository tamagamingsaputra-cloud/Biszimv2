// V3 §ADM — dokumen kependudukan & pajak sebagai dokumen BERSTATUS: KTP, KK, NPWP, ijazah (dari catatan kelulusan), ringkasan SIM/STNK.
// Murni & deterministik (nomor = hrand(seed,…), semua FIKTIF berawalan 9999/99.999 — bukan format valid dunia nyata). Core yang memotong uang & mencatat log.
import { hrand } from './rng.js';

export const YEAR = 360;
/** Dokumen yang bisa diurus. valid = masa berlaku hari (null = seumur hidup). needs = dokumen lain yang harus sudah terbit. */
export const DOCS = {
  ktp: { id: 'ktp', name: 'KTP (fiktif)', minAge: 17, fee: 30_000, days: 3, valid: null, needs: [], desc: 'Identitas penduduk. Syarat NPWP; seumur hidup.' },
  kk: { id: 'kk', name: 'Kartu Keluarga (KK)', minAge: 0, fee: 20_000, days: 2, valid: null, needs: [], desc: 'Bawaan keluarga. Perlu diperbarui bila alamat berubah (pindah rumah).' },
  npwp: { id: 'npwp', name: 'NPWP (fiktif)', minAge: 18, fee: 0, days: 2, valid: null, needs: ['ktp'], desc: 'Tanpa NPWP: PPh 21 gaji +20% dan PPh final usaha ×2 (aturan nyata disederhanakan).' },
};
export const LEGALISIR = { fee: 15_000, days: 1 };
export const SURCHARGE = { pph21: 0.2, bizTax: 1.0 };
export const IDS = Object.keys(DOCS);

const digits = (seed, key, n) => { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(hrand(seed, 'doc', key, i) * 10); return s; };
/** Nomor fiktif: sengaja memakai awalan yang tidak dipakai dunia nyata. */
export function numberOf(seed, id) {
  if (id === 'npwp') { const d = digits(seed, id, 15); return `99.${d.slice(0, 3)}.${d.slice(3, 6)}.9-${d.slice(6, 9)}.000`; }
  return '9999' + digits(seed, id, 12);
}
export function ensure(S, env = {}) {
  const fresh = !S.docs; S.docs ||= {}; const D = S.docs; D.legal ||= {};
  if (fresh && env.legacy) { // save lama: dokumen yang memenuhi usia diterbitkan otomatis (tidak menghukum pemain lama)
    const seed = env.seed ?? S.seed ?? 0, age = env.age;
    if (age == null || age >= DOCS.ktp.minAge) D.ktp = { status: 'terbit', issued: 0, no: numberOf(seed, 'ktp'), auto: true };
    if (age == null || age >= DOCS.npwp.minAge) D.npwp = { status: 'terbit', issued: 0, no: numberOf(seed, 'npwp'), auto: true };
  }
  if (!D.kk) D.kk = { status: 'terbit', issued: 0, no: numberOf(env.seed ?? S.seed ?? 0, 'kk'), locId: env.locId ?? null, family: true };
  return D;
}
/** Terbitkan dokumen yang masa prosesnya selesai (idempoten; dipanggil lazy & tiap pergantian hari). */
export function settle(S, env) {
  const D = ensure(S, env); let n = 0;
  for (const id of IDS) { const d = D[id]; if (d && d.status === 'diproses' && env.day >= d.ready) { d.status = 'terbit'; d.issued = d.ready; d.no = d.no || numberOf(env.seed, id); if (id === 'kk') d.locId = d.pendingLoc ?? d.locId; delete d.pendingLoc; n++; } }
  for (const [rid, l] of Object.entries(D.legal)) if (l.pending && env.day >= l.ready) { l.count += l.pending; l.pending = 0; n++; }
  return n;
}
/** Status turunan: belum | diproses | terbit | perlu_diperbarui (KK saat alamat berubah). */
export function statusOf(S, env, id) {
  settle(S, env); const d = ensure(S, env)[id]; if (!d) return 'belum';
  if (d.status === 'diproses') return 'diproses';
  if (id === 'kk' && env.locId != null && d.locId != null && d.locId !== env.locId) return 'perlu_diperbarui';
  return d.status === 'terbit' ? 'terbit' : 'belum';
}
export const hasDoc = (S, env, id) => statusOf(S, env, id) === 'terbit';
/** Alasan belum bisa diurus; [] bila boleh. */
export function reasons(S, env, id) {
  const c = DOCS[id], r = []; if (!c) return ['Dokumen tidak dikenal.'];
  const st = statusOf(S, env, id);
  if (st === 'diproses') r.push(`Sedang diproses (terbit hari ke-${ensure(S, env)[id].ready}).`);
  else if (st === 'terbit') r.push('Sudah terbit.');
  if (env.age != null && env.age < c.minAge) r.push(`Usia minimal ${c.minAge} tahun simulasi (sekarang ${env.age}).`);
  for (const n of c.needs) if (statusOf(S, env, n) !== 'terbit') r.push(`Butuh ${DOCS[n].name} yang sudah terbit.`);
  return r;
}
/** Ajukan/perbarui dokumen: bayar biaya, mulai proses `days` hari. */
export function apply(S, env, id) {
  const c = DOCS[id], why = reasons(S, env, id); if (why.length) return { ok: false, error: why[0], code: 'req' };
  if (c.fee > 0 && !env.pay(c.fee, 'dokumen')) return { ok: false, error: `Saldo tidak cukup. Biaya ${c.name} Rp ${c.fee.toLocaleString('id-ID')}.`, code: 'funds' };
  const D = ensure(S, env), old = D[id], renew = id === 'kk' && old;
  D[id] = { status: 'diproses', req: env.day, ready: env.day + c.days, no: old?.no || numberOf(env.seed, id), issued: old?.issued ?? null, locId: old?.locId ?? env.locId ?? null, pendingLoc: id === 'kk' ? env.locId : undefined, renew: !!renew };
  return { ok: true, id, fee: c.fee, ready: D[id].ready, msg: `${c.name} diajukan${renew ? ' (pembaruan)' : ''}${c.fee ? ` (Rp ${c.fee.toLocaleString('id-ID')})` : ''}. Terbit hari ke-${D[id].ready}.` };
}
/** Legalisir salinan ijazah (biaya, 1 hari); hanya untuk catatan kelulusan yang ada. */
export function legalize(S, env, recordId) {
  if (!(env.records || []).some(r => r.recordId === recordId)) return { ok: false, error: 'Ijazah tidak ditemukan.', code: 'invalid' };
  const D = ensure(S, env), l = D.legal[recordId] ||= { count: 0, pending: 0, ready: 0 };
  if (l.pending) return { ok: false, error: 'Legalisir sebelumnya masih diproses.', code: 'busy' };
  if (!env.pay(LEGALISIR.fee, 'dokumen')) return { ok: false, error: `Saldo tidak cukup. Biaya legalisir Rp ${LEGALISIR.fee.toLocaleString('id-ID')}.`, code: 'funds' };
  l.pending = 1; l.ready = env.day + LEGALISIR.days; return { ok: true, ready: l.ready, fee: LEGALISIR.fee, msg: `Legalisir ijazah diproses (Rp ${LEGALISIR.fee.toLocaleString('id-ID')}), selesai hari ke-${l.ready}.` };
}
/** Pengali pajak karena tidak punya NPWP (hanya berlaku untuk wajib usia ≥ minAge NPWP). */
export function surcharge(S, env, kind) {
  if (env.age != null && env.age < DOCS.npwp.minAge) return 0;
  return statusOf(S, env, 'npwp') === 'terbit' ? 0 : SURCHARGE[kind] || 0;
}
/** Daftar baris dokumen untuk UI (Core & 3D memakai bentuk yang sama). */
export function list(S, env) {
  settle(S, env); const D = ensure(S, env), rows = [];
  for (const id of IDS) {
    const c = DOCS[id], st = statusOf(S, env, id), d = D[id], why = reasons(S, env, id);
    rows.push({ id, kind: 'resmi', name: c.name, status: st, no: st === 'belum' ? null : d?.no, since: d?.issued ?? null, ready: st === 'diproses' ? d.ready : null, fee: c.fee, days: c.days, desc: c.desc,
      canApply: st === 'belum' || st === 'perlu_diperbarui' ? why.filter(x => !/Sudah terbit/.test(x)).length === 0 : false, reason: st === 'belum' || st === 'perlu_diperbarui' ? (why[0] || null) : null });
  }
  for (const r of env.records || []) { const l = D.legal[r.recordId]; rows.push({ id: 'ijazah:' + r.recordId, kind: 'ijazah', name: `Ijazah ${r.stage}${r.degree ? ' (' + r.degree + ')' : ''}`, status: 'terbit', no: r.recordId, since: null, note: `${r.institution}${r.city ? ', ' + r.city : ''}${r.program ? ' · ' + r.program : ''}`, legal: l?.count || 0, legalPending: !!l?.pending, fee: LEGALISIR.fee, canApply: !l?.pending }); }
  const sims = env.sims || {}; for (const [cls, until] of Object.entries(sims)) rows.push({ id: 'sim:' + cls, kind: 'kendaraan', name: `SIM ${cls}`, status: until != null && env.day < until ? 'terbit' : 'belum', no: null, validUntil: until ?? null, canApply: false, note: 'Diurus lewat ujian SIM di Dealer/SPBU.' });
  for (const s of env.stnk || []) rows.push({ id: 'stnk:' + s.id, kind: 'kendaraan', name: `STNK ${s.name}`, status: env.day < s.until ? 'terbit' : 'perlu_diperbarui', no: null, validUntil: s.until, canApply: false, note: 'Diperpanjang di SPBU/Dealer.' });
  return rows;
}
export const LABEL = { belum: 'Belum punya', diproses: 'Diproses', terbit: 'Terbit', perlu_diperbarui: 'Perlu diperbarui' };

/** Syarat dokumen untuk alur lain; dokumen yang belum boleh dimiliki karena usia (minAge) tidak diwajibkan. Mengembalikan daftar alasan. */
export function need(S, env, ids) {
  const r = []; for (const id of ids) { const c = DOCS[id]; if (env.age != null && env.age < c.minAge) continue; if (statusOf(S, env, id) !== 'terbit') r.push(`Butuh ${c.name} (urus di Balai Desa › Dokumen)`); }
  return r;
}
export const REQUIRE = { kerja: ['ktp'], usaha: ['ktp', 'npwp'], rumah: ['ktp'], sim: ['ktp'] };
