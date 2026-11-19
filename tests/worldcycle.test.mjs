// Siklus dunia (C4): cuaca/musim deterministik, event berstatus, event diabaikan tetap berkembang, riwayat, catch-up, idempoten.
import assert from 'node:assert/strict';
import * as W from '../public/assets/js/engine/worldcycle.js';
import * as CAL from '../public/assets/js/engine/calendar.js';
import * as BZ from '../public/assets/js/engine/business.js';
import { LOCATIONS } from '../public/assets/js/data/business-catalog.js';
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
const SEED = 4242, fxLog = [], logs = [];
const env = (x = {}) => ({ applyFx: fx => fxLog.push(fx), log: (txt, m) => logs.push([txt, m]), ...x });
const dayWhere = (pred, from = 0) => { for (let d = from; d < from + 4000; d++) if (pred(d)) return d; throw new Error('hari tidak ditemukan'); };

t('musim: hujan bulan 11–4, kemarau 5–10 (kalender 12×30)', () => {
  assert.equal(W.seasonOf(CAL.dayFrom(1, 7, 10)), 'kemarau'); assert.equal(W.seasonOf(CAL.dayFrom(1, 12, 1)), 'hujan'); assert.equal(W.seasonOf(CAL.dayFrom(1, 5, 1)), 'kemarau'); assert.equal(W.seasonOf(CAL.dayFrom(1, 4, 30)), 'hujan');
});
t('cuaca deterministik (seed+hari sama → sama) dan berbeda antar seed', () => {
  assert.deepEqual(W.weatherAt(SEED, 100, 15), W.weatherAt(SEED, 100, 15));
  const a = Array.from({ length: 60 }, (_, d) => W.planOf(SEED, d).kind).join(), b = Array.from({ length: 60 }, (_, d) => W.planOf(SEED + 1, d).kind).join(); assert.notEqual(a, b);
});
t('musim hujan lebih sering hujan daripada kemarau (statistik 720 hari)', () => {
  let h = 0, k = 0, nh = 0, nk = 0; for (let d = 0; d < 720; d++) { const p = W.planOf(SEED, d); if (p.season === 'hujan') { nh++; if (p.rainy) h++; } else { nk++; if (p.rainy) k++; } }
  assert.ok(h / nh > 0.35 && h / nh < 0.65, 'hujan ' + h / nh); assert.ok(k / nk < 0.2, 'kemarau ' + k / nk);
});
t('hujan hanya di dalam jendelanya; di luar itu berawan; dampak kecepatan nyata', () => {
  const d = dayWhere(x => W.planOf(SEED, x).rainy), [a, b] = W.planOf(SEED, d).window;
  const inside = W.weatherAt(SEED, d, a + 0.1), before = W.weatherAt(SEED, d, 6), after = W.weatherAt(SEED, d, b + 0.1);
  assert.equal(inside.rain, true); assert.ok(inside.effects.speed < 1 && inside.intensity > 0); assert.equal(before.rain, false); assert.equal(before.id, 'berawan'); assert.equal(after.effects.speed, 1);
  const dh = dayWhere(x => W.planOf(SEED, x).kind === 'hujan-lebat'); const hv = W.weatherAt(SEED, dh, W.planOf(SEED, dh).window[0] + 0.1); assert.ok(hv.heavy && hv.effects.speed < inside.effects.speed || hv.effects.speed === 0.82);
  assert.ok(Object.keys(W.weatherAt(SEED, d, 12)).includes('forecastLabel') && W.weatherAt(SEED, d, 12).window);
});
t('event: pemicu, waktu, lokasi, status awal, riwayat; templat lengkap (opsi + dampak abai)', () => {
  const S = {}, d = dayWhere(x => CAL.weekdayOf(x) === 0 && CAL.dateOfMonth(x) <= 7, 10);
  W.sync(S, SEED, d, env()); const ev = W.active(S).find(e => e.tpl === 'kerja-bakti'); assert.ok(ev, 'kerja bakti muncul');
  assert.equal(ev.loc, 'balai'); assert.equal(ev.status, 'baru'); assert.equal(ev.day, d); assert.equal(ev.sec, 8 * 3600); assert.ok(ev.trigger && ev.options.length >= 1 && ev.history.length === 1);
  for (const x of W.TEMPLATES) { assert.ok(x.title && x.loc && x.options.length && x.onIgnore && x.expire >= 1 && typeof x.when === 'function', x.id); }
});
t('diabaikan: berkembang bertahap lalu ditutup dengan konsekuensi (walau pemain tidak membuka apa pun)', () => {
  const S = {}; fxLog.length = 0; const d = dayWhere(x => W.planOf(SEED, x).kind === 'hujan-lebat', 5);
  W.sync(S, SEED, d, env()); const id = W.active(S).find(e => e.tpl === 'banjir-kecil').id; assert.equal(W.get(S, id).status, 'baru');
  W.sync(S, SEED, d + 1, env()); assert.equal(W.get(S, id).status, 'berkembang'); assert.ok(fxLog.some(f => f.hygiene === -6), 'dampak tahap 2');
  W.sync(S, SEED, d + 3, env()); const it = W.get(S, id); assert.equal(it.status, 'diabaikan'); assert.ok(fxLog.some(f => f.stress === 5), 'konsekuensi akhir');
  assert.deepEqual(it.history.map(h => h.status), ['baru', 'berkembang', 'diabaikan']); assert.ok(logs.some(l => /Diabaikan: Genangan/.test(l[0]) && l[1].data.event === id));
  assert.ok(!W.active(S).some(e => e.id === id) && W.history(S).some(e => e.id === id));
});
t('respon: opsi berjalan lewat aktivitas Core, status selesai, tidak ada konsekuensi abai', () => {
  const S = {}; fxLog.length = 0; const d = dayWhere(x => CAL.dateOfMonth(x) === 15, 5); let started = null;
  W.sync(S, SEED, d, env()); const ev = W.active(S).find(e => e.tpl === 'pasar-kaget');
  const r = W.respond(S, ev.id, 'jalan', env({ start: a => (started = a, { ok: true, msg: 'ok' }) }), d); assert.equal(r.ok, true); assert.equal(started.min, 45); assert.equal(started.fx.mood, 5);
  assert.equal(W.get(S, ev.id).status, 'selesai'); W.sync(S, SEED, d + 5, env()); assert.equal(W.get(S, ev.id).status, 'selesai'); assert.equal(fxLog.length, 0);
  assert.equal(W.respond(S, ev.id, 'jalan', env(), d).ok, false);
});
t('respon gagal (aktivitas bentrok) → event tetap terbuka', () => {
  const S = {}, d = dayWhere(x => CAL.dateOfMonth(x) === 15, 40); W.sync(S, SEED, d, env()); const id = W.active(S)[0].id;
  const r = W.respond(S, id, W.get(S, id).options[0].id, env({ start: () => ({ ok: false, error: 'Sedang sibuk' }) }), d); assert.equal(r.ok, false); assert.equal(W.get(S, id).status, 'baru');
  assert.equal(W.respond(S, id, 'x', env(), d).ok, false);
});
t('sync idempoten; catch-up memproses hari terlewat berurutan; save lama tidak mengarang masa lalu', () => {
  const S = {}; W.sync(S, SEED, 100, env()); const n = JSON.stringify(S.wevents); W.sync(S, SEED, 100, env()); assert.equal(JSON.stringify(S.wevents), n);
  const A = {}, B = {}; W.sync(A, SEED, 100, env()); for (let d = 101; d <= 160; d++) W.sync(A, SEED, d, env()); W.sync(B, SEED, 100, env()); W.sync(B, SEED, 160, env());
  assert.deepEqual(A.wevents.items.map(i => [i.tpl, i.day, i.status]), B.wevents.items.map(i => [i.tpl, i.day, i.status]));
  const C = {}; W.sync(C, SEED, 500, env()); assert.ok(C.wevents.items.every(i => i.day === 500), 'hanya hari ini');
});
t('riwayat tertutup dibatasi; ID event unik & naik', () => {
  const S = {}; for (let d = 0; d < 400; d++) W.sync(S, SEED, d, env()); const ids = S.wevents.items.map(i => i.id); assert.equal(new Set(ids).size, ids.length);
  assert.ok(S.wevents.items.filter(i => i.status === 'diabaikan' || i.status === 'selesai').length <= 30);
});

// ——— Integrasi cuaca → ekonomi & perjalanan ———
t('permintaan: hujan menurunkan F&B/Ritel, sektor online/B2B tidak terpengaruh, hari cerah = 1', () => {
  const rainy = { rainy: true, kind: 'hujan' }, heavy = { rainy: true, kind: 'hujan-lebat' }, dry = { rainy: false, kind: 'cerah' };
  assert.equal(W.demandFactor('F&B', dry), 1); assert.ok(W.demandFactor('F&B', rainy) < 1); assert.ok(W.demandFactor('F&B', heavy) < W.demandFactor('F&B', rainy));
  assert.equal(W.demandFactor('E-commerce', heavy), 1); assert.equal(W.demandFactor('Jasa B2B', heavy), 1); assert.ok(W.demandFactor('F&B', heavy) > 0.9, 'dampak sehari wajar (<10%)');
});
t('nilai harapan faktor: <1 untuk F&B, =1 untuk E-commerce; antara 0,9–1', () => { const e = W.expectedDemandFactor('F&B'); assert.ok(e < 1 && e > 0.9, e); assert.equal(W.expectedDemandFactor('E-commerce'), 1); });
t('simulasi bisnis harian benar-benar lebih rendah saat hujan lebat dibanding hari cerah (seed & noise sama)', () => {
  const cat = BZ.catalogById('restoran'), loc = Object.values(LOCATIONS)[0], p = { price: cat.refPrice, marketingDaily: 0, rating: 3, fit: 1 }, eco = { consumer: 1 };
  const a = BZ.demandModel(cat, loc, p, eco, 0, 3, 30, 1), b = BZ.demandModel(cat, loc, p, eco, 0, 3, 30, W.demandFactor(cat.sector, { rainy: true, kind: 'hujan-lebat' }));
  assert.ok(b < a && b / a > 0.9, `${b} vs ${a}`);
});
t('logistik: hujan lebat menunda kiriman pemasok +1 hari; hari lain tidak', () => {
  const heavyDay = dayWhere(d => W.planOf(SEED, d).kind === 'hujan-lebat'), dryDay = dayWhere(d => W.planOf(SEED, d).kind === 'cerah');
  assert.equal(W.supplyDelay(W.planOf(SEED, heavyDay)), 1); assert.equal(W.supplyDelay(W.planOf(SEED, dryDay)), 0);
});
t('perjalanan: kehujanan menurunkan kebersihan/mood bagi jalan/sepeda/bus; ojek tertutup; hujan lebat ×1,5; tanpa hujan = null', () => {
  const r = { rain: true, heavy: false }, h = { rain: true, heavy: true };
  assert.ok(W.commuteExposure('jalan', r).hygiene < 0); assert.equal(W.commuteExposure('ojek', r), null); assert.equal(W.commuteExposure('jalan', { rain: false }), null);
  assert.equal(W.commuteExposure('jalan', h).hygiene, Math.round(W.commuteExposure('jalan', r).hygiene * 1.5 * 10) / 10);
  assert.ok(W.commuteExposure('bus', r).hygiene > W.commuteExposure('jalan', r).hygiene, 'bus lebih terlindung daripada jalan kaki');
});
console.log(`worldcycle: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
