// V3 §UTL-001 — utilitas listrik & air: konsumsi, tagihan bulanan, tunggakan → pemutusan, gangguan/pemadaman deterministik, dampak ke rumah & usaha.
// Murni & deterministik (hrand dari seed). Core yang memotong uang & mencatat log. Tarif/jumlah = penyeimbangan game (fiktif), bukan tarif resmi mana pun.
// Tarif per wilayah sengaja SAMA di sini: tarif/pajak/harga menurut ekonomi daerah = V6/V7 (belum dikerjakan).
import { hrand, hnorm, clamp } from './rng.js';

export const MONTH = 30;
export const SERVICES = {
  listrik: { id: 'listrik', name: 'Listrik', unit: 'kWh', rate: 1_500, fixed: 25_000, blocks: ['hiburan-rumah', 'minum'], blockLabel: 'tidak ada listrik' },
  air: { id: 'air', name: 'Air (PDAM)', unit: 'm³', rate: 7_000, fixed: 15_000, blocks: ['mandi', 'mandi-air', 'toilet', 'bersih-rumah', 'tanaman'], blockLabel: 'tidak ada air' },
};
export const IDS = Object.keys(SERVICES);
/** Jatuh tempo 14 hari; telat → denda 2% sekali; telat >14 hari dari jatuh tempo → diputus (biaya sambung kembali). */
export const RULES = { dueDays: 14, lateFee: 0.02, cutAfter: 14, reconnect: 50_000, progAirAbove: 20, progAirX: 1.5 };
/** Peluang gangguan per hari menurut wilayah (pedesaan paling rentan); hujan lebat melipatgandakan listrik. */
export const OUTAGE_P = { listrik: { pedesaan: 0.035, perkotaan: 0.02, metropolitan: 0.008 }, air: { pedesaan: 0.02, perkotaan: 0.012, metropolitan: 0.006 } };

/** Rumah keluarga: patungan 40% (USULAN; tidak pernah diputus — keluarga menanggung sisanya). Unit milik/sewa yang kosong: hanya biaya tetap (abonemen). Unit disewakan: penyewa membayar. */
export const FAMILY = { share: 0.4, m2: 40 };
export const cutKey = (svc, unit) => svc + ':' + unit;
export const newState = () => ({ seq: 1, bills: [], cut: {}, occ: {}, stats: { paid: 0, fees: 0, reconnect: 0 } });
export function ensure(S) {
  S.util ||= newState(); const u = S.util; u.bills ||= []; u.cut ||= {}; u.occ ||= {}; u.seq ||= 1; u.stats ||= newState().stats;
  // migrasi: kunci pemutusan lama per layanan ('listrik') → per unit ('listrik:<unit>') memakai tagihan terbuka layanan itu
  for (const k of Object.keys(u.cut)) if (!k.includes(':')) { const since = u.cut[k]; delete u.cut[k]; for (const b of u.bills) if (b.svc === k && b.status !== 'lunas') u.cut[cutKey(k, b.unit)] ??= since; }
  return u;
}
/** Catat satu hari dihuni (dipanggil Core tiap hari untuk unit yang sedang ditinggali) → dasar prorata. */
export function occupy(S, unitId, month) {
  const U = ensure(S), o = (U.occ[unitId] ||= {}); o[month] = (o[month] || 0) + 1;
  for (const m of Object.keys(o)) if (+m < month - 3) delete o[m];
}
/** Pemakaian usaha sebulan: dasar sektor + karyawan (kWh, m³). */
const BIZ_BASE = { Manufaktur: [520, 22], 'F&B': [260, 18], Otomotif: [220, 14], Logistik: [200, 6], Ritel: [160, 6], Jasa: [140, 10], Fashion: [120, 6], 'E-commerce': [90, 4], 'Jasa B2B': [100, 5] };
export function bizUsage(seed, bid, sector, staff, month) {
  const [k, w] = BIZ_BASE[sector] || [150, 8], n = 0.9 + 0.2 * hrand(seed, 'bu', bid, month);
  return { listrik: Math.round((k + 35 * (staff || 0)) * n), air: Math.round((w + 1.2 * (staff || 0)) * n * 10) / 10 };
}
/** Pengali penjualan usaha bila listrik/air usaha diputus karena tunggakan (listrik −50%, air −15%). */
export function bizCutFactor(S, bid) { const c = ensure(S).cut, id = 'biz:' + bid; return (c[cutKey('listrik', id)] != null ? 0.5 : 1) * (c[cutKey('air', id)] != null ? 0.85 : 1); }

/** Gangguan deterministik pada (layanan, wilayah, hari): {start,end,hours} (jam game) atau null. Perbaikan = berakhirnya gangguan. */
export function outageOf(seed, svc, region, day, rain = false) {
  const p = (OUTAGE_P[svc]?.[region] ?? 0.02) * (svc === 'listrik' && rain ? 2 : 1);
  if (hrand(seed, 'outage', svc, region, day) >= p) return null;
  const start = 6 + Math.floor(hrand(seed, 'outS', svc, region, day) * 12), hours = 2 + Math.floor(hrand(seed, 'outL', svc, region, day) * 8);
  return { svc, region, start, end: start + hours, hours };
}
export const outageNow = (seed, svc, region, day, hour, rain) => { const o = outageOf(seed, svc, region, day, rain); return o && hour >= o.start && hour < o.end ? o : null; };
/** Pengali penjualan usaha pada hari gangguan listrik: kehilangan sebanding jam padam dari ±12 jam buka (maks −45%). Air tidak mengganggu penjualan. */
export function businessFactor(seed, region, day, rain = false) { const o = outageOf(seed, 'listrik', region, day, rain); return o ? 1 - Math.min(0.45, 0.45 * o.hours / 9) : 1; }

/** Konsumsi sebulan untuk hunian (m², perabot, musim kemarau lebih boros air/AC). */
export function usageFor(seed, unit, m2, furn = [], month, dry = false) {
  const f = new Set(furn), noise = 0.9 + 0.2 * hrand(seed, 'use', unit, month);
  const kwh = m2 * 1.6 * (1 + (f.has('ac') ? (dry ? 0.45 : 0.3) : 0) + (f.has('tv') ? 0.05 : 0) + (f.has('kulkas') ? 0.15 : 0) + (f.has('pemanas') ? 0.12 : 0)) * noise;
  const m3 = (6 + m2 * 0.08) * (dry ? 1.1 : 1) * (0.9 + 0.2 * hrand(seed, 'use2', unit, month));
  return { listrik: Math.round(kwh), air: Math.round(m3 * 10) / 10 };
}
export function amountFor(svc, usage) {
  const s = SERVICES[svc]; let v = usage * s.rate;
  if (svc === 'air' && usage > RULES.progAirAbove) v = RULES.progAirAbove * s.rate + (usage - RULES.progAirAbove) * s.rate * RULES.progAirX;
  return Math.round((s.fixed + v) / 100) * 100;
}
/**
 * Terbitkan tagihan akhir bulan untuk satu unit. unit = {id,name,kind:'live'|'family'|'vacant'|'biz', m2,furn, usage? (usaha), frac? (usaha baru buka)}.
 * live/family: dasar hari dihuni (occ) → prorata; tanpa catatan hunian (save lama) = sebulan penuh. vacant: abonemen (biaya tetap saja). family: ×share.
 */
export function issue(S, env, unit) {
  const U = ensure(S), out = [];
  if (!unit) return out;
  let frac = 1, share = 1, fixedOnly = false, usage;
  if (unit.kind === 'vacant') fixedOnly = true;
  else if (unit.kind === 'biz') { usage = unit.usage; frac = unit.frac ?? 1; }
  else { const o = U.occ[unit.id]; if (o) frac = Math.min(1, (o[env.month] || 0) / MONTH); if (unit.kind === 'family') share = FAMILY.share; }
  if (frac <= 0) return out;
  if (!usage && !fixedOnly) usage = usageFor(env.seed, unit.id, unit.m2 || FAMILY.m2, unit.furn || [], env.month, !!env.dry);
  for (const svc of IDS) {
    if (U.bills.some(b => b.svc === svc && b.unit === unit.id && b.month === env.month)) continue;
    const use = fixedOnly ? 0 : usage[svc], full = fixedOnly ? SERVICES[svc].fixed : amountFor(svc, use);
    const amount = Math.max(100, Math.round(full * frac * share / 100) * 100);
    const b = { id: 'tg' + U.seq++, svc, unit: unit.id, unitName: unit.name, kind: unit.kind || 'live', month: env.month, usage: Math.round(use * frac * 10) / 10, amount, frac: Math.round(frac * 100) / 100, issued: env.day, due: env.day + RULES.dueDays, status: 'terbit', fee: 0 };
    U.bills.push(b); out.push(b);
  }
  if (U.bills.length > 90) U.bills = U.bills.filter(b => b.status !== 'lunas').concat(U.bills.filter(b => b.status === 'lunas').slice(-30));
  return out;
}
/** Tiap hari: tagihan lewat jatuh tempo → telat (+denda), lewat 14 hari lagi → layanan diputus. Mengembalikan kejadian untuk log. */
export function settle(S, env) {
  const U = ensure(S), ev = [];
  for (const b of U.bills) {
    if (b.status === 'lunas') continue;
    if (env.day > b.due && b.status === 'terbit') { b.status = 'telat'; b.fee = Math.round(b.amount * RULES.lateFee / 100) * 100; ev.push({ kind: 'telat', bill: b, text: `Tagihan ${SERVICES[b.svc].name} ${b.unitName} lewat jatuh tempo — denda Rp ${b.fee.toLocaleString('id-ID')}. Segera bayar sebelum diputus.` }); }
    if (env.day > b.due + RULES.cutAfter && b.kind !== 'family' && U.cut[cutKey(b.svc, b.unit)] == null) { U.cut[cutKey(b.svc, b.unit)] = env.day; ev.push({ kind: 'putus', svc: b.svc, unit: b.unit, text: `${SERVICES[b.svc].name} di ${b.unitName} DIPUTUS karena tunggakan. Lunasi tagihan (+ biaya sambung kembali Rp ${RULES.reconnect.toLocaleString('id-ID')}).` }); }
  }
  return ev;
}
export const openBills = (S, svc, unit) => ensure(S).bills.filter(b => b.status !== 'lunas' && (!svc || b.svc === svc) && (unit == null || b.unit === unit));
export const owed = b => b.amount + (b.status === 'telat' ? b.fee : 0);
/** Total yang harus dibayar untuk melunasi satu tagihan; bila layanan sedang diputus & ini tagihan terakhir layanan itu, ditambah biaya sambung kembali. */
export function payQuote(S, billId) {
  const U = ensure(S), b = U.bills.find(x => x.id === billId); if (!b || b.status === 'lunas') return null;
  const last = openBills(S, b.svc, b.unit).length === 1, rc = U.cut[cutKey(b.svc, b.unit)] != null && last ? RULES.reconnect : 0;
  return { bill: b, amount: b.amount, fee: b.status === 'telat' ? b.fee : 0, reconnect: rc, total: owed(b) + rc };
}
/** Bayar tepat sesuai tagihan (tidak ada nominal bebas). */
export function pay(S, env, billId) {
  const q = payQuote(S, billId); if (!q) return { ok: false, error: 'Tagihan tidak ditemukan atau sudah lunas.', code: 'invalid' };
  if (!env.pay(q.total, 'utilitas')) return { ok: false, error: `Saldo tidak cukup. Tagihan Rp ${q.total.toLocaleString('id-ID')}.`, code: 'funds' };
  const U = ensure(S), b = q.bill; b.status = 'lunas'; b.paidDay = env.day; U.stats.paid += q.amount; U.stats.fees += q.fee; U.stats.reconnect += q.reconnect;
  let msg = `${SERVICES[b.svc].name} ${b.unitName} dibayar Rp ${q.total.toLocaleString('id-ID')}.`;
  if (U.cut[cutKey(b.svc, b.unit)] != null && !openBills(S, b.svc, b.unit).length) { delete U.cut[cutKey(b.svc, b.unit)]; msg += ` ${SERVICES[b.svc].name} ${b.unitName} dinyalakan kembali.`; }
  return { ok: true, total: q.total, msg };
}
/** Alasan aksi rumah tertahan (diputus karena tunggakan atau gangguan saat ini), atau null. */
export function blockReason(S, env, actionId) {
  const U = ensure(S);
  for (const svc of IDS) { const s = SERVICES[svc]; if (!s.blocks.includes(actionId)) continue;
    if (U.cut[cutKey(svc, env.unitId)] != null) return `${s.name} diputus karena tunggakan — ${s.blockLabel}. Bayar tagihan di menu Utilitas.`;
    const o = env.region && outageNow(env.seed, svc, env.region, env.day, env.hour, env.rain); if (o) return `Gangguan ${s.name.toLowerCase()} di wilayahmu (${s.blockLabel}); pulih sekitar pukul ${String(o.end).padStart(2, '0')}.00.`; }
  return null;
}
export function status(S, env) {
  const U = ensure(S), svcs = IDS.map(id => { const s = SERVICES[id], o = env.region ? outageOf(env.seed, id, env.region, env.day, env.rain) : null, now = o && env.hour >= o.start && env.hour < o.end;
    return { id, name: s.name, unit: s.unit, rate: s.rate, fixed: s.fixed, state: U.cut[cutKey(id, env.unitId)] != null ? 'diputus' : now ? 'gangguan' : 'normal', cutSince: U.cut[cutKey(id, env.unitId)] ?? null, outage: o ? { start: o.start, end: o.end, hours: o.hours, active: !!now } : null, open: openBills(S, id, env.unitId).length }; });
  return { services: svcs, bills: U.bills.slice().reverse().map(b => ({ ...b, owed: owed(b), late: b.status === 'telat' })), stats: U.stats };
}
export const alerts = (S, env) => { const a = []; for (const b of openBills(S)) { const left = b.due - env.day; a.push({ kind: 'tagihan', id: b.id, text: b.status === 'telat' ? `Tagihan ${SERVICES[b.svc].name} TELAT (Rp ${owed(b).toLocaleString('id-ID')}) — rawan diputus.` : `Tagihan ${SERVICES[b.svc].name} Rp ${b.amount.toLocaleString('id-ID')} jatuh tempo ${left >= 0 ? left + ' hari lagi' : 'sudah lewat'}.` }); } for (const [k, d] of Object.entries(ensure(S).cut)) { const [svc, ...u] = k.split(':'), unit = u.join(':'), nm = ensure(S).bills.find(b => b.unit === unit)?.unitName || unit; a.push({ kind: 'putus', id: k, text: `${SERVICES[svc].name} ${nm} DIPUTUS sejak hari ke-${d + 1}.` }); } return a; };
