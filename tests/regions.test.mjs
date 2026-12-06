// Poin 2 — TIGA WILAYAH (Pedesaan, Perkotaan, Metropolitan): data peta terpisah, alamat berjenjang per wilayah, tiket antarwilayah & Core perjalanan.
// Murni Node (tanpa browser). Uji tampilan 3D ada di world3d-regions.test.mjs.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname, req = createRequire(import.meta.url);
const GC = await import(ROOT + 'public/assets/js/data/gamecities.js'); const RG = await import(ROOT + 'public/assets/js/world3d/regions.js'), C = await import(ROOT + 'public/assets/js/world3d/city.js'), AD = await import(ROOT + 'public/assets/js/engine/address.js');
const cat = req('../server/life-catalog.cjs');
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log('ok', name); } catch (e) { console.log('GAGAL', name, '\n  ', e.message); process.exitCode = 1; } };
const P = { city: 'Tanjung Asri', province: 'Pesisir Timur' }, IDS = RG.REGION_IDS;

t('tiga wilayah final: Pedesaan, Perkotaan, Metropolitan — masing-masing peta, tema, jalan & kode sendiri', () => {
  assert.deepEqual(IDS, ['pedesaan', 'perkotaan', 'metropolitan']);
  const R = IDS.map(id => RG.REGIONS[id]); assert.equal(new Set(R.map(r => r.code)).size, 3); assert.equal(new Set(R.map(r => r.theme.ground)).size, 3); assert.equal(new Set(R.map(r => r.theme.roadCol)).size, 3);
  assert.equal(new Set(R.flatMap(r => r.streets)).size, 12, 'nama jalan tidak dipakai bersama'); assert.deepEqual(R.map(r => r.wilayah), ['Pedesaan', 'Perkotaan', 'Metropolitan']);
});
t('tata letak: tidak ada sel ganda/di luar kisi, ID bangunan unik, dan wajib ada rumah/taman ibadah/terminal', () => {
  for (const id of IDS) { const r = RG.REGIONS[id], cells = r.buildings.map(b => b.i + ',' + b.j); assert.equal(new Set(cells).size, cells.length, id); assert.ok(r.buildings.every(b => b.i < r.grid.nx && b.j < r.grid.nz && b.i >= 0 && b.j >= 0), id);
    const ids = r.buildings.map(b => b.id); assert.equal(new Set(ids).size, ids.length, id); for (const must of ['home', 'park', 'terminal', 'warung', 'bank', 'school', 'clinic']) assert.ok(ids.includes(must), id + ' butuh ' + must); }
});
t('karakter wilayah berbeda nyata: pedesaan rendah & berpohon; kota padat ruko; metropolitan menara tinggi', () => {
  const st = id => { C.setRegion(id, 'pedesaan'); return { maxH: Math.max(...C.BUILDINGS.map(b => b.h)), trees: C.trees.length, n: C.BUILDINGS.filter(b => b.kind !== 'field').length, kinds: new Set(C.BUILDINGS.map(b => b.kind)), W: C.W }; };
  const d = st('pedesaan'), k = st('perkotaan'), m = st('metropolitan');
  assert.ok(d.maxH < 6 && k.maxH > d.maxH && m.maxH >= 20, `tinggi ${d.maxH}/${k.maxH}/${m.maxH}`); assert.ok(d.trees > k.trees * 2 && k.trees > m.trees, `pohon ${d.trees}/${k.trees}/${m.trees}`); assert.ok(d.n < k.n);
  assert.ok(d.kinds.has('gudang') && d.kinds.has('kandang') && !d.kinds.has('tower')); assert.ok(k.kinds.has('ruko') && k.kinds.has('townhouse') && !k.kinds.has('tower')); assert.ok(m.kinds.has('tower') && m.kinds.has('apartment') && m.kinds.has('mall'));
  assert.ok(C.BUILDINGS.filter(b => b.kind === 'tower').length >= 5); assert.ok(d.W < k.W, 'pedesaan lebih kecil');
});
t('setiap pintu bangunan terjangkau dari rumah & dari terminal di ketiga wilayah (jalur A*)', () => {
  for (const id of IDS) { C.setRegion(id, 'pedesaan'); for (const from of ['home', 'terminal']) { const f = C.BY_ID[from].door; for (const b of C.BUILDINGS) if (b.door && b.id !== from) assert.ok(C.findPath(f.x, f.z, b.door.x, b.door.z), `${id}: ${from} → ${b.id}`); } }
});
t('hanya SATU wilayah aktif: setRegion mengganti isi, tidak menumpuk (BUILDINGS/BY_ID/nodes sinkron)', () => {
  for (const id of ['metropolitan', 'pedesaan', 'perkotaan', 'pedesaan']) { C.setRegion(id, 'pedesaan'); assert.equal(C.REGION.id, id); assert.equal(C.BUILDINGS.length, RG.REGIONS[id].buildings.length); assert.equal(Object.keys(C.BY_ID).length, C.BUILDINGS.length); assert.equal(C.nodes.length, (C.T.nx + 1) * (C.T.nz + 1)); }
  assert.equal(C.setRegion('tidak-ada', 'pedesaan').id, 'pedesaan', 'wilayah tak dikenal → bawaan');
});
t('rumah hanya di wilayah tempat tinggal; di wilayah lain jadi penginapan TIDAK aktif (jujur, tanpa istirahat gratis)', () => {
  C.setRegion('pedesaan', 'pedesaan'); assert.ok(!C.BY_ID.home.away && !C.BY_ID.home.soon && C.BY_ID.home.name === 'Rumah Kamu');
  for (const id of ['perkotaan', 'metropolitan']) { C.setRegion(id, 'pedesaan'); const h = C.BY_ID.home; assert.ok(h.away && h.soon && /Pedesaan/.test(h.soon) && h.actions.length === 0 && /Penginapan/.test(h.name), id); }
  C.setRegion('perkotaan', 'perkotaan'); assert.ok(!C.BY_ID.home.away); C.setRegion('pedesaan', 'pedesaan');
});
t('biodata → wilayah asal: semua kota pilihan terpetakan (desa: Tanjung Asri; metropolitan: Bandar Nusa/Giri Kencana/Jakarta)', () => {
  const src = fs.readFileSync(ROOT + 'public/assets/js/ui/onboarding.js', 'utf8'), cities = [...src.slice(src.indexOf('export const CITIES'), src.indexOf('export const ASPIRATIONS')).matchAll(/\['([^']+)', '/g)].map(m => m[1]);
  assert.equal(cities.length, 8); for (const c of cities) assert.ok(IDS.includes(RG.regionOfCity(c)), c);
  assert.equal(RG.regionOfCity('Tanjung Asri'), 'pedesaan'); for (const c of ['Bandar Nusa', 'Giri Kencana', 'Adiwangsa']) assert.equal(RG.regionOfCity(c), 'metropolitan'); for (const c of ['Arunika', 'Sidomulyo', 'Mahardika', 'Pelita Raya']) assert.equal(RG.regionOfCity(c), 'perkotaan');
  assert.equal(RG.regionOfCity('Antah Berantah'), 'pedesaan'); assert.equal(RG.regionOfCity(undefined), 'pedesaan');
});
// ——— alamat berjenjang ———
t('alamat lengkap di tiap wilayah: wilayah → kota → provinsi → kecamatan → desa/kelurahan → jalan → nomor → ID', () => {
  for (const id of IDS) for (const b of AD.addressable(id)) { const a = AD.ofBuilding(b.id, P, id); for (const k of ['wilayah', 'kota', 'provinsi', 'kecamatan', 'desa', 'jalan', 'locId', 'kawasan']) assert.ok(a[k], id + ' ' + b.id + ' ' + k); assert.ok(Number.isInteger(a.nomor) && a.regionId === id); assert.ok(RG.REGIONS[id].streets.includes(a.jalan)); }
  assert.ok(AD.ofBuilding('bank', P, 'metropolitan').text.includes('Jl. Cakrawala')); assert.ok(AD.ofBuilding('bank', P, 'perkotaan').text.includes('Kel. Sukamaju')); assert.ok(AD.ofBuilding('bank', P, 'pedesaan').text.includes('Desa Kampung BizSim'));
});
t('ID lokasi unik di SELURUH dunia (3 wilayah) dan (jalan,nomor) unik per wilayah; tidak ada alamat ganda', () => {
  const all = IDS.flatMap(id => AD.addressable(id).map(b => AD.ofBuilding(b.id, P, id))); assert.equal(new Set(all.map(a => a.locId)).size, all.length); assert.equal(new Set(all.map(a => a.text)).size, all.length, 'teks alamat unik');
  for (const id of IDS) { const as = all.filter(a => a.regionId === id); assert.equal(new Set(as.map(a => a.jalan + '|' + a.nomor)).size, as.length, id); }
  const rs = IDS.flatMap(id => Array.from({ length: 300 }, (_, s) => AD.ofResident(s, P, id))); assert.equal(new Set(rs.map(r => r.locId)).size, rs.length); assert.equal(new Set(rs.map(r => r.text)).size, rs.length);
  const used = new Set(all.map(a => a.regionId + a.jalan + a.nomor)); assert.ok(rs.every(r => !used.has(r.regionId + r.jalan + r.nomor)), 'rumah warga tidak menabrak alamat bangunan');
});
t('resolve lintas wilayah: ID → alamat yang sama; ID asing → null; kota/provinsi biodata hanya di wilayah asal', () => {
  for (const id of IDS) { const a = AD.ofBuilding('bank', P, id); assert.deepEqual(AD.resolve(a.locId, P), a); const r = AD.ofResident(9, P, id); assert.deepEqual(AD.resolve(r.locId, P), r); }
  assert.equal(AD.resolve('XXX-01-J1-N01', P), null); assert.equal(AD.resolve('KTA-02-J9-N99', P), null);
  assert.equal(AD.ofBuilding('home', P, 'pedesaan').kota, 'Tanjung Asri'); assert.equal(AD.ofBuilding('home', P, 'metropolitan').kota, 'Metropolitan Nusa Sentral', 'bukan kota biodata → nama fiktif wilayah');
  assert.equal(AD.ofBuilding('home', { city: 'Bandar Nusa', province: 'Pesisir Timur' }, 'metropolitan').kota, 'Bandar Nusa');
});
t('rumah awal mengikuti wilayah asal biodata; save lama (tanpa S.address) dimigrasi ke Pedesaan', () => {
  assert.ok(AD.ensure({}, { city: 'Bandar Nusa' }).current.startsWith('MTR-')); assert.ok(AD.ensure({}, { city: 'Arunika' }).current.startsWith('KTA-')); assert.ok(AD.ensure({}, P).current.startsWith('KMP-')); assert.ok(AD.ensure({}).current.startsWith('KMP-'));
});
t('pindah rumah lintas wilayah: wilayah tinggal berubah, riwayat tersimpan, non-hunian ditolak', () => {
  const S = {}; AD.ensure(S, P); assert.equal(AD.homeRegion(S, P), 'pedesaan'); const to = AD.ofBuilding('home', P, 'metropolitan'); const r = AD.moveTo(S, P, to.locId, 5);
  assert.ok(r.ok); assert.equal(AD.homeRegion(S, P), 'metropolitan'); assert.equal(AD.history(S, P)[0].address.regionId, 'pedesaan'); assert.equal(AD.moveTo(S, P, AD.ofBuilding('bank', P, 'metropolitan').locId, 6).ok, false);
});
// ——— tiket & katalog server ———
t('tiket antarwilayah: tiap pasangan punya rute, dua arah, harga/durasi di katalog SERVER (merchant busantar)', () => {
  const m = cat.MERCHANTS.find(x => x.id === 'busantar'); assert.ok(m && m.cat === 'transport' && m.hours[0] === 5 && m.hours[1] === 22);
  for (const [a, b] of [['pedesaan', 'perkotaan'], ['perkotaan', 'metropolitan'], ['pedesaan', 'metropolitan']]) { const tr = RG.tripBetween(a, b), rv = RG.tripBetween(b, a); assert.ok(tr && rv && tr.item === rv.item, a + b); const it = cat.ITEMS.find(x => x.id === tr.item); assert.ok(it && it.merchant === 'busantar' && it.min === tr.min && it.price > 0, tr.item); }
  assert.equal(RG.tripBetween('pedesaan', 'pedesaan'), null); const pr = i => cat.ITEMS.find(x => x.id === i).price;
  assert.ok(pr('trip-pedesaan-metropolitan') > pr('trip-pedesaan-perkotaan') && pr('trip-pedesaan-metropolitan') > pr('trip-perkotaan-metropolitan'), 'jarak jauh lebih mahal');
});
// ——— Core: perjalanan ———
const E = await import(ROOT + 'public/assets/js/engine/core.js'); const NE = E.NE;
await E.newGameFor({ ok: true, profile: { seed: 'rg-1', name: 'Uji', family: 'menengah', birthDate: '2000-09-01', city: 'Tanjung Asri', province: 'Pesisir Timur' }, charId: 'c1', edu: null }, 'rg-1'); E.stop();
const toHour = h => { while (E.secOfDay() !== h * 3600) E.advanceSeconds(Math.min(1800, ((h * 3600 - E.secOfDay()) + 86400) % 86400 || 86400)); };
toHour(10);
t('karakter baru: wilayah awal = wilayah asal (Tanjung Asri → Pedesaan), rumah & alamat sesuai', () => { assert.equal(E.regionNow(), 'pedesaan'); assert.equal(E.homeRegion(), 'pedesaan'); assert.equal(E.travelState(), null); assert.ok(E.addressNow().locId.startsWith('KMP-')); });
t('beginTravel: aktivitas "travel" Core berjalan, aksi lain terblokir, rute tak valid/duplikat ditolak (tanpa tiket ganda)', () => {
  assert.equal(E.beginTravel('pedesaan').ok, false, 'tujuan = lokasi sekarang'); assert.equal(E.beginTravel('mars').ok, false);
  const r = E.beginTravel('perkotaan', { source: 'tx-1' }); assert.ok(r.ok, r.error); assert.equal(E.travelState().to, 'perkotaan'); assert.equal(E.S.life.activity.kind, 'travel'); assert.equal(E.S.life.activity.endAbs - E.S.life.activity.startAbs, 90 * 60);
  assert.equal(E.beginTravel('metropolitan').ok, false, 'perjalanan kedua ditolak saat yang pertama berjalan'); assert.ok(/perjalanan/i.test(NE.blockedReason() || ''), 'aksi pribadi terblokir selama di bus');
  assert.equal(E.S.world.region, 'pedesaan', 'wilayah belum berganti sebelum tiba'); assert.equal(E.settleTravel(), null, 'belum tiba');
});
t('perjalanan disimpan di save (JSON round-trip) dan dilanjutkan', () => { const copy = JSON.parse(JSON.stringify(E.S)); assert.equal(copy.world.travel.to, 'perkotaan'); assert.equal(copy.world.travel.from, 'pedesaan'); assert.ok(copy.world.travel.endAbs > copy.world.travel.startAbs); });
t('setengah jalan: kemajuan ±50% mengikuti jam game; wilayah masih asal', () => { E.advanceSeconds(45 * 60); const s = E.travelState(); assert.ok(Math.abs(s.pct - 0.5) < 0.05, 'pct ' + s.pct); assert.equal(s.done, false); assert.equal(E.regionNow(), 'pedesaan'); });
t('tiba: wilayah berganti, travel selesai, aktivitas selesai, tercatat; efek perjalanan diterapkan', () => {
  E.advanceSeconds(50 * 60); assert.equal(E.travelState().done, true); const to = E.settleTravel(); assert.equal(to, 'perkotaan'); assert.equal(E.regionNow(), 'perkotaan'); assert.equal(E.S.world.travel, null); assert.equal(E.S.world.pos, null);
  assert.equal(E.S.life.activity, null); assert.ok(E.S.activity.some(a => a.src === 'travel' && a.data?.to === 'perkotaan')); assert.equal(E.homeRegion(), 'pedesaan', 'rumah tetap di Pedesaan'); assert.equal(E.settleTravel(), null, 'tidak tiba dua kali');
});
t('alamat bangunan mengikuti wilayah aktif', () => { assert.ok(E.addressOfBuilding('bank').text.includes('Kel. Sukamaju')); assert.ok(E.addressOfBuilding('bank', 'metropolitan').text.includes('Cakra Sentral')); assert.ok(E.addressNow().text.includes('Desa Kampung BizSim')); });
t('rute pulang & tiga wilayah: Perkotaan → Metropolitan → Pedesaan (150 mnt), lalu kembali', () => {
  toHour(9); assert.ok(E.beginTravel('metropolitan').ok); E.advanceSeconds(61 * 60); assert.equal(E.settleTravel(), 'metropolitan');
  toHour(9); const r = E.beginTravel('pedesaan'); assert.ok(r.ok); assert.equal(E.S.life.activity.endAbs - E.S.life.activity.startAbs, 150 * 60); E.advanceSeconds(151 * 60); assert.equal(E.settleTravel(), 'pedesaan'); assert.equal(E.regionNow(), 'pedesaan');
});
t('save lama region "kampung" dimigrasi ke "pedesaan"; wilayah korup → wilayah rumah; travel korup dibuang', () => {
  E.S.world.region = 'kampung'; assert.equal(E.worldState().region, 'pedesaan'); E.S.world.region = 'xyz'; assert.equal(E.worldState().region, E.homeRegion()); E.S.world.travel = { from: 'a', to: 'b', startAbs: 0, endAbs: 1 }; assert.equal(E.worldState().travel, null); assert.equal(E.travelState(), null);
});
t('kota & provinsi pilihan biodata = nama FIKTIF (tanpa nama kota/provinsi asli); data lama tetap terpetakan lewat alias', () => {
  const REAL = /Pacitan|Malang|Surabaya|Sleman|Yogyakarta|Semarang|Bandung|Jakarta|Jawa (Timur|Tengah|Barat)/;
  const src = fs.readFileSync(new URL('../public/assets/js/ui/onboarding.js', import.meta.url), 'utf8'); const m = src.match(/export const CITIES = \[([\s\S]*?)\n\];/)[1];
  assert.ok(!REAL.test(m), 'daftar kota onboarding: ' + m); assert.equal((m.match(/\[/g) || []).length, 8);
  for (const c of ['Pacitan', 'Malang', 'Surabaya', 'Jakarta Selatan']) assert.equal(RG.regionOfCity(c), RG.regionOfCity(GC.canonCity(c)), c);
  assert.equal(GC.canonCity('Pacitan'), 'Tanjung Asri'); assert.equal(GC.canonProvince('Jawa Timur'), 'Pesisir Timur'); assert.equal(GC.canonCity('Arunika'), 'Arunika');
  const SV = req('../server/gamecities.cjs'); assert.deepEqual(SV.LEGACY_CITY, GC.LEGACY_CITY); assert.deepEqual(SV.LEGACY_PROVINCE, GC.LEGACY_PROVINCE);
  assert.deepEqual(SV.canonProfile({ city: 'Malang', province: 'Jawa Timur', birthPlace: 'Pacitan', name: 'x' }), { city: 'Arunika', province: 'Pesisir Timur', birthPlace: 'Tanjung Asri', name: 'x' });
});
console.log(`\n${n} uji tiga wilayah lulus`);
