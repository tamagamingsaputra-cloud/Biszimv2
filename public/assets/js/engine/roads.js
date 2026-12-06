// V3 §Jalan — kondisi jalan, jembatan & tol: aus oleh waktu/cuaca/lalu lintas, rusak → perbaikan oleh pekerja (penutupan lajur, biaya, waktu), status selesai.
// Murni & deterministik. Dampak: risiko kecelakaan, aus kendaraan, waktu tempuh; tol = lebih cepat & lebih aman tetapi berbayar (mobil saja). (Anggaran/tarif daerah menurut ekonomi regional = V6/V7.)
import { hrand, clamp } from './rng.js';

export const REGIONS = ['pedesaan', 'perkotaan', 'metropolitan'];
export const SURFACE = { pedesaan: 'Jalan tanah/batu', perkotaan: 'Aspal', metropolitan: 'Aspal & jalan layang' };
/** Kunci aset: jalan = nama wilayah (kompatibel save lama), jembatan = 'jembatan-<wilayah>', tol = 'tol' (antarwilayah). */
export const KEYS = [...REGIONS, ...REGIONS.map(r => 'jembatan-' + r), 'tol'];
export const kindOf = key => key === 'tol' ? 'tol' : key.startsWith('jembatan-') ? 'jembatan' : 'jalan';
export const regionOfKey = key => key === 'tol' ? 'perkotaan' : key.startsWith('jembatan-') ? key.slice(9) : key;
export const nameOf = key => key === 'tol' ? 'tol antarwilayah' : key.startsWith('jembatan-') ? `jembatan ${key.slice(9)}` : `jalan ${key}`;
export const START = { pedesaan: 62, perkotaan: 80, metropolitan: 85, 'jembatan-pedesaan': 55, 'jembatan-perkotaan': 78, 'jembatan-metropolitan': 82, tol: 90 };
export const DECAY = { pedesaan: 0.22, perkotaan: 0.12, metropolitan: 0.1, 'jembatan-pedesaan': 0.08, 'jembatan-perkotaan': 0.05, 'jembatan-metropolitan': 0.045, tol: 0.06 }; // poin kondisi per hari
export const TARGET = { pedesaan: 78, perkotaan: 92, metropolitan: 94, 'jembatan-pedesaan': 80, 'jembatan-perkotaan': 92, 'jembatan-metropolitan': 94, tol: 95 };
export const CREW = { jalan: 7, jembatan: 4, tol: 6 }; // poin diperbaiki per hari
export const COST_X = { jalan: 1, jembatan: 3, tol: 2 };
export const BAD = 45, AUTO_REPORT_BELOW = 38, AUTO_REPORT_DELAY = 10, CREW_RATE = 7, COST_PER_POINT = 4_500_000; // biaya anggaran daerah (informasi, bukan dari kas pemain)
/** Tol: hanya mobil (motor dilarang), biaya per km, lebih cepat & aman; ditutup bila kondisi < closedBelow. */
export const TOL = { perKm: 900, timeX: 0.72, riskX: 0.6, closedBelow: 25, kinds: ['mobil'] };
export const newState = () => ({ roads: {}, seq: 1, log: [] });
export function ensure(S) { S.roadsys ||= newState(); const R = S.roadsys; R.roads ||= {}; for (const k of KEYS) R.roads[k] ||= { cond: START[k], repair: null, lowSince: null, reported: false, fixes: 0 }; R.log ||= []; return R; }

/** Satu hari: aus (hujan lebat ×2, lalu lintas wilayah menambah), perbaikan berjalan, laporan otomatis bila lama rusak. Mengembalikan kejadian untuk log. */
export function dayTick(S, env) {
  const R = ensure(S), ev = [];
  for (const [key, r] of Object.entries(R.roads)) {
    const region = regionOfKey(key), kind = kindOf(key), rain = env.rainOf?.(region) ?? false, traf = env.trafficBase?.[region] ?? 0.4;
    if (r.repair) { r.cond = clamp(r.cond + CREW[kind], 0, 100);
      if (env.day >= r.repair.ready) { r.cond = Math.max(r.cond, TARGET[key]); ev.push({ kind: 'selesai', region: key, text: `Perbaikan ${nameOf(key)} selesai (kondisi ${Math.round(r.cond)}/100). Lajur dibuka kembali.` }); r.repair = null; r.reported = false; r.lowSince = null; r.fixes++; }
      continue; }
    r.cond = clamp(r.cond - DECAY[key] * (rain ? 2 : 1) * (0.8 + traf * 0.6) * (0.85 + 0.3 * hrand(env.seed, 'rdw', key, env.day)), 0, 100);
    if (r.cond < BAD) { r.lowSince ??= env.day; if (!r.reported && env.day - r.lowSince >= AUTO_REPORT_DELAY && r.cond < AUTO_REPORT_BELOW) { const e = startRepair(S, env, key, 'otomatis (inspeksi dinas)'); if (e.ok) ev.push({ kind: 'mulai', region: key, text: e.msg }); } } else r.lowSince = null;
  }
  return ev;
}
/** Mulai perbaikan: pekerja memperbaiki ±7 poin/hari (jembatan 4, tol 6); durasi mengikuti kerusakan; lajur ditutup sebagian selama perbaikan. */
export function startRepair(S, env, key, by) {
  const r = ensure(S).roads[key]; if (!r) return { ok: false, error: 'Aset jalan tidak dikenal.', code: 'invalid' };
  if (r.repair) return { ok: false, error: 'Perbaikan sudah berjalan.', code: 'busy' };
  if (r.cond >= TARGET[key] - 5) return { ok: false, error: 'Kondisi masih baik; tidak perlu perbaikan.', code: 'invalid' };
  const kind = kindOf(key), need = TARGET[key] - r.cond, days = Math.max(2, Math.ceil(need / CREW[kind])), crew = 4 + Math.floor(hrand(env.seed, 'crew', key, env.day) * 7), cost = Math.round(need * COST_PER_POINT * COST_X[kind] / 100_000) * 100_000;
  r.repair = { start: env.day, ready: env.day + days, crew, cost, by }; r.reported = true;
  return { ok: true, days, crew, cost, ready: r.repair.ready, msg: `Perbaikan ${nameOf(key)} dimulai (${by}): ${crew} pekerja, ±${days} hari, anggaran daerah Rp ${cost.toLocaleString('id-ID')}. Satu lajur ditutup.` };
}
/** Laporan warga (gratis): perbaikan dimulai besok bila aset memang rusak. */
export function report(S, env, key) {
  const r = ensure(S).roads[key]; if (!r) return { ok: false, error: 'Aset jalan tidak dikenal.', code: 'invalid' };
  if (r.repair) return { ok: false, error: `${cap(nameOf(key))} sudah dalam perbaikan (selesai hari ke-${r.repair.ready + 1}).`, code: 'busy' };
  if (r.cond >= BAD) return { ok: false, error: `${cap(nameOf(key))} belum dinilai rusak (kondisi ≥ 45); laporan tidak diterima.`, code: 'invalid' };
  return startRepair(S, { ...env, day: env.day + 1 }, key, 'laporan warga');
}
const cap = s => s[0].toUpperCase() + s.slice(1);
export const labelOf = c => c >= 75 ? 'baik' : c >= BAD ? 'cukup' : c >= 25 ? 'rusak' : 'rusak berat';
/** Cacat 0–1 (0 saat ≥60). */
export const defect = c => clamp((60 - c) / 60, 0, 1);
/**
 * Dampak ke perjalanan di satu wilayah: jalan + jembatannya. Pengali risiko kecelakaan & aus kendaraan, hambatan (lajur ditutup).
 * Jembatan rusak menambah risiko (×1+0,5·cacat) & hambatan; jembatan <25 dibatasi (hambatan +0,25).
 */
export function effects(S, region) {
  const R = ensure(S), r = R.roads[region], b = R.roads['jembatan-' + region]; if (!r) return { risk: 1, wear: 1, slow: 1, closed: false, cond: 100, bridge: null };
  const d = defect(r.cond), db = b ? defect(b.cond) : 0;
  return { risk: (1 + d) * (1 + 0.5 * db), wear: 1 + 0.6 * d, slow: 1 + 0.25 * d + (r.repair ? 0.2 : 0) + 0.15 * db + (b && b.cond < 25 ? 0.25 : 0) + (b?.repair ? 0.1 : 0), closed: !!r.repair || !!b?.repair, cond: Math.round(r.cond), bridge: b ? { cond: Math.round(b.cond), label: labelOf(b.cond), repair: !!b.repair } : null };
}
/** Tol: boleh dipakai? biaya? pengali waktu/risiko menurut kondisi. */
export function tolInfo(S, kind) {
  const r = ensure(S).roads.tol, d = defect(r.cond);
  const allowed = TOL.kinds.includes(kind), open = r.cond >= TOL.closedBelow;
  const why = !allowed ? 'Tol hanya untuk mobil (motor dilarang masuk).' : !open ? (r.repair ? 'Tol ditutup untuk perbaikan.' : 'Tol rusak berat, ditutup sementara.') : null;
  return { ok: allowed && open, why, cond: Math.round(r.cond), label: labelOf(r.cond), perKm: TOL.perKm, fee: km => Math.round(km * TOL.perKm / 1000) * 1000, fx: { risk: TOL.riskX * (1 + d), wear: 0.9, slow: TOL.timeX * (1 + 0.25 * d) + (r.repair ? 0.1 : 0), closed: false } };
}
/** Sesuaikan hasil `VH.traffic` dengan kondisi jalan (macet bertambah saat lajur ditutup/rusak). */
export function adjustTraffic(tr, fx) { const idx = clamp(tr.idx + (fx.closed ? 0.12 : 0) + (fx.slow - 1) * 0.3, 0, 1); return { ...tr, idx, label: idx < 0.25 ? 'lancar' : idx < 0.5 ? 'ramai' : idx < 0.75 ? 'padat' : 'macet', slow: tr.slow * fx.slow }; }
export function status(S, env) {
  const R = ensure(S);
  return KEYS.map(key => { const r = R.roads[key], kind = kindOf(key), region = regionOfKey(key);
    return { region: key, key, kind, name: cap(nameOf(key)), surface: kind === 'jalan' ? SURFACE[key] : kind === 'jembatan' ? 'Jembatan' : 'Jalan tol', cond: Math.round(r.cond), label: labelOf(r.cond), bad: r.cond < BAD, repair: r.repair ? { ...r.repair, left: Math.max(0, r.repair.ready - env.day) } : null, canReport: r.cond < BAD && !r.repair, fixes: r.fixes, effects: kind === 'jalan' ? effects(S, region) : null }; });
}
export const alerts = (S, env) => status(S, env).filter(x => x.bad || x.repair).map(x => ({ kind: 'jalan', id: x.key, text: x.repair ? `${x.name} sedang diperbaiki (selesai hari ke-${x.repair.ready + 1}).` : `${x.name} ${x.label} (${x.cond}/100) — ${x.kind === 'tol' ? 'tol bisa ditutup' : 'risiko kecelakaan naik'}. Laporkan di menu Utilitas & Jalan.` }));
