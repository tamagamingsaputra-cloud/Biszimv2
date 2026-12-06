// POIN 4 — pendidikan × domisili (aturan murni server, tanpa express/DB).
import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const rq = createRequire(import.meta.url), GEO = rq('../server/edu-geo.cjs'), GC = rq('../server/gamecities.cjs'), C = rq('../server/catalog.cjs');
const R = await import('../public/assets/js/world3d/regions.js');
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };

t('peta kota→wilayah server identik dengan klien (regions.js) untuk 8 kota + alias lama', () => {
  const cities = Object.keys(GC.CITY_REGION); assert.equal(cities.length, 8);
  for (const c of cities) assert.equal(GC.regionOfCity(c), R.regionOfCity(c), c);
  for (const [old, nw] of Object.entries(GC.LEGACY_CITY)) assert.equal(GC.regionOfCity(old), R.regionOfCity(nw), old);
});
t('waktu tempuh antarwilayah sama dengan TRIPS klien (90/60/150)', () => {
  for (const tr of R.TRIPS) { const ca = Object.keys(GC.CITY_REGION).find(c => GC.CITY_REGION[c] === tr.a), cb = Object.keys(GC.CITY_REGION).find(c => GC.CITY_REGION[c] === tr.b); assert.equal(GEO.commuteMinutes(ca, cb), tr.min); assert.equal(GEO.commuteMinutes(cb, ca), tr.min); }
  assert.equal(GEO.commuteMinutes('Arunika', 'Sidomulyo'), 0);
});
t('kelas jarak: satu kota / satu wilayah / luar wilayah (alias kota lama ikut dikonversi)', () => {
  assert.equal(GEO.geoClass('Tanjung Asri', 'Tanjung Asri'), 'same-city');
  assert.equal(GEO.geoClass('Arunika', 'Sidomulyo'), 'same-region');
  assert.equal(GEO.geoClass('Tanjung Asri', 'Arunika'), 'other-region');
  assert.equal(GEO.geoClass('Pacitan', 'Tanjung Asri'), 'same-city');
  assert.equal(GEO.geoClass('Malang', 'Sleman'), 'same-region');
});
t('ongkos: ×1 / ×1,5 / ×2', () => { assert.equal(GEO.transportFactor('same-city'), 1); assert.equal(GEO.transportFactor('same-region'), 1.5); assert.equal(GEO.transportFactor('other-region'), 2); });
t('sekolah (SD/SMP/SMA/SMK) luar wilayah ditolak dengan alasan jelas; kuliah luar wilayah boleh', () => {
  for (const st of ['SD', 'SMP', 'SMA', 'SMK']) { const r = GEO.geoReason(st, 'Tanjung Asri', 'Arunika'); assert.match(r, /tidak bisa dihadiri harian/); assert.match(r, /90 menit/); assert.match(r, /Pedesaan/); assert.equal(GEO.geoReason(st, 'Arunika', 'Sidomulyo'), null); assert.equal(GEO.geoReason(st, 'Arunika', 'Arunika'), null); }
  assert.equal(GEO.geoReason('PT', 'Tanjung Asri', 'Bandar Nusa'), null);
});
t('katalog: SETIAP wilayah punya jalur lengkap SD→SMP→SMA/SMK→PT yang dapat dihadiri (tak ada jalan buntu)', () => {
  for (const home of ['Tanjung Asri', 'Arunika', 'Bandar Nusa']) {
    const ok = st => C.institutions.some(i => i.stage === st && !GEO.geoReason(st, home, i.city));
    for (const st of ['SD', 'SMP', 'SMA', 'SMK', 'PT']) assert.ok(ok(st), `${home} tanpa ${st}`);
  }
});
t('katalog: id unik, kota fiktif terdaftar, biaya tidak negatif, PT punya degree & semesters', () => {
  assert.equal(new Set(C.institutions.map(i => i.id)).size, C.institutions.length);
  for (const i of C.institutions) { assert.ok(GC.CITY_REGION[i.city], i.id + ' kota'); for (const v of Object.values(i.fees)) assert.ok(v >= 0, i.id); if (i.stage === 'PT') assert.ok(i.degree && i.semesters, i.id); assert.ok(i.programs.length >= 1); }
});
t('server.cjs memakai aturan geo di feeQuote, eligibility, dan katalog (bukan lagi perbandingan kota ×2)', () => {
  const s = fs.readFileSync(new URL('../server/server.cjs', import.meta.url), 'utf8');
  assert.match(s, /GEO\.geoClass\(p\.profile\.city, i\.city\)/); assert.match(s, /GEO\.geoReason\(i\.stage/); assert.match(s, /BOARD_PER_TERM/); assert.doesNotMatch(s, /const far = i\.city/);
});
console.log(`edu-geo: ${n} lulus`);
