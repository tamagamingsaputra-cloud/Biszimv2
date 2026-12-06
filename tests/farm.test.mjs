// Poin 7 — pertanian, peternakan, perikanan: mesin murni (lahan/kesuburan, tanam-panen, ternak, pakan, penyakit, kematian, produksi, harga, olahan).
import assert from 'node:assert/strict';
import * as F from '../public/assets/js/engine/farm.js';
import { ANIMALS, CROPS, PRODUCTS, FACILITIES, RECIPES } from '../public/assets/js/data/farm-catalog.js';
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const SEED = 4242, eco = { consumer: 1 };
let bal = 500_000_000; const mkEnv = day => ({ seed: SEED, eco, day, pay: a => { if (a > bal) return false; bal -= a; return true; }, earn: a => { bal += a; } });
const fresh = () => { bal = 500_000_000; return F.newFarm(); };
const run = (S, from, days, ctxExtra = {}) => { let agg = { cashIn: 0, cashOut: 0, events: [] }; for (let d = from; d < from + days; d++) { const r = F.simulateDay(S, { seed: SEED, eco, day: d, monthEnd: (d + 1) % 30 === 0, ...ctxExtra }); agg.cashIn += r.cashIn; agg.cashOut += r.cashOut; agg.events.push(...r.events); } return agg; };

t('katalog: 10 hewan pilihan pemilik (kucing, anjing, sapi, kambing, domba, babi, kupu-kupu, lebah, ayam, bebek) + perikanan (lele, nila, udang); semua hasil punya harga', () => {
  const ten = ['anjing', 'ayam', 'babi', 'bebek', 'domba', 'kambing', 'kucing', 'kupu', 'lebah', 'sapi']; assert.deepEqual(Object.keys(ANIMALS).filter(k => ANIMALS[k].group !== 'ikan').sort(), ten); assert.deepEqual(Object.keys(ANIMALS).filter(k => ANIMALS[k].group === 'ikan').sort(), ['lele', 'nila', 'udang']);
  for (const a of Object.values(ANIMALS)) { assert.ok(FACILITIES[a.house], a.id); for (const k of ['meat', 'lay', 'milk', 'honey']) if (a[k]) assert.ok(PRODUCTS[a[k].product], a.id + k); }
  for (const c of Object.values(CROPS)) assert.ok(PRODUCTS[c.product]); for (const r of Object.values(RECIPES)) assert.ok(PRODUCTS[r.from] && PRODUCTS[r.to]);
});
t('harga: deterministik, berubah antar hari, dalam batas wajar, inflasi menaikkan', () => {
  const p = d => F.priceOf(SEED, eco, 'cabai', d); assert.equal(p(10), p(10)); assert.ok(new Set([0, 3, 6, 9, 12, 15, 18, 21].map(p)).size > 3);
  for (let d = 0; d < 400; d++) { const v = p(d); assert.ok(v > PRODUCTS.cabai.base * 0.4 && v < PRODUCTS.cabai.base * 2.2, `${d}:${v}`); }
  assert.ok(F.priceOf(SEED, { consumer: 1.5 }, 'beras', 5) > F.priceOf(SEED, eco, 'beras', 5));
});
t('lahan: beli/sewa, batas jumlah, saldo kurang ditolak tanpa perubahan', () => {
  const S = fresh(); const a = F.addFacility(S, mkEnv(0), 'sawah'); assert.ok(a.ok && S.plots.length === 1 && bal === 500_000_000 - 25_000_000);
  const b = F.addFacility(S, mkEnv(0), 'kebun', 'sewa'); assert.ok(b.ok && S.plots[1].tenure === 'sewa' && b.cost === 550_000);
  for (let i = 0; i < 5; i++) F.addFacility(S, mkEnv(0), 'sawah'); assert.equal(F.addFacility(S, mkEnv(0), 'sawah').code, 'max');
  const poor = F.newFarm(); bal = 1000; assert.equal(F.addFacility(poor, mkEnv(0), 'sawah').code, 'funds'); assert.equal(poor.plots.length, 0); assert.equal(bal, 1000);
});
t('tanam: jenis lahan harus cocok, benih dibayar, tidak bisa tanam dua kali', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'sawah'); F.addFacility(S, mkEnv(0), 'kebun'); const sw = S.plots[0].id, kb = S.plots[1].id;
  assert.equal(F.plantCrop(S, mkEnv(0), sw, 'cabai').ok, false); const b0 = bal; assert.ok(F.plantCrop(S, mkEnv(0), sw, 'padi').ok); assert.equal(b0 - bal, CROPS.padi.seed);
  assert.equal(F.plantCrop(S, mkEnv(0), sw, 'padi').code, 'busy'); assert.ok(F.plantCrop(S, mkEnv(0), kb, 'sawi').ok);
});
t('panen: belum siap ditolak; setelah masa tumbuh hasil masuk gudang, kesuburan turun', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kebun'); const id = S.plots[0].id, fert0 = S.plots[0].fert; F.plantCrop(S, mkEnv(0), id, 'sawi');
  assert.equal(F.harvestPlot(S, mkEnv(5), id).code, 'notready');
  for (let d = 0; d < 36; d++) { F.careCrop(S, mkEnv(d), id, 'siram'); F.simulateDay(S, { seed: SEED, eco, day: d }); if (S.plots[0].crop?.pest >= 30) { S.inputs.pestisida = 5; F.careCrop(S, mkEnv(d), id, 'semprot'); } }
  const r = F.harvestPlot(S, mkEnv(36), id); assert.ok(r.ok && r.qty > 20 && S.store.sawi === r.qty, JSON.stringify(r)); assert.ok(S.plots[0].fert < fert0 + 6 && S.plots[0].crop === null);
});
t('kesuburan: pupuk menaikkan, monokultur menguras, lahan kosong pulih perlahan', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kebun'); const p = S.plots[0]; p.fert = 40; assert.equal(F.careCrop(S, mkEnv(0), p.id, 'pupuk').code, 'stock'); S.inputs.pupuk = 80; F.careCrop(S, mkEnv(0), p.id, 'pupuk'); assert.equal(p.fert, 62); assert.equal(S.inputs.pupuk, 40);
  p.last = 'sawi'; F.plantCrop(S, mkEnv(0), p.id, 'sawi'); assert.equal(p.fert, 57); p.crop = null; const f0 = p.fert; run(S, 1, 20); assert.ok(p.fert > f0);
});
t('hasil dipengaruhi kesuburan, perawatan (air), dan musim tanam', () => {
  const harvest = (fert, careWater) => { const S = fresh(); F.addFacility(S, mkEnv(0), 'kebun'); const p = S.plots[0]; p.fert = fert; F.plantCrop(S, mkEnv(0), p.id, 'jagung'); S.inputs.pestisida = 20;
    for (let d = 0; d < 80; d++) { if (careWater) F.careCrop(S, mkEnv(d), p.id, 'siram'); F.simulateDay(S, { seed: SEED, eco, day: d }); if (p.crop && p.crop.pest >= 30) F.careCrop(S, mkEnv(d), p.id, 'semprot'); if (!p.crop) break; }
    return p.crop ? F.harvestPlot(S, mkEnv(80), p.id).qty ?? 0 : (S.store.jagung || 0); };
  const good = harvest(90, true), poorSoil = harvest(10, true); assert.ok(good > poorSoil, `${good} vs ${poorSoil}`);
  assert.ok(CROPS.padi.season.hujan > CROPS.padi.season.kemarau && CROPS.cabai.season.kemarau > CROPS.cabai.season.hujan);
});
t('tanaman tanpa air/pestisida bisa gagal panen (kesehatan turun), dengan buruh tani otomatis terawat', () => {
  const neglect = fresh(); F.addFacility(neglect, mkEnv(0), 'kebun'); F.plantCrop(neglect, mkEnv(0), neglect.plots[0].id, 'cabai'); run(neglect, 0, 95);
  const hired = fresh(); F.addFacility(hired, mkEnv(0), 'kebun'); F.setHired(hired, true); hired.inputs.pestisida = 30; hired.inputs.pupuk = 200; F.plantCrop(hired, mkEnv(0), hired.plots[0].id, 'cabai'); const r = run(hired, 0, 95);
  assert.ok((neglect.store.cabai || 0) < (hired.store.cabai || 0), `${neglect.store.cabai} vs ${hired.store.cabai}`); assert.ok(hired.store.cabai > 0 && r.cashOut >= 95 * 50_000 * 0.9);
});
t('beli hewan: kandang cocok, kapasitas slot, satu jenis per kolam, saldo kurang', () => {
  const S = fresh(); for (const k of ['kandangunggas', 'kandangternak', 'kolam']) F.addFacility(S, mkEnv(0), k); const [u, r, k] = S.houses.map(h => h.id);
  assert.equal(F.buyAnimals(S, mkEnv(0), 'ayam', 5, r).ok, false); assert.ok(F.buyAnimals(S, mkEnv(0), 'ayam', 100, u).ok); assert.equal(F.buyAnimals(S, mkEnv(0), 'bebek', 1, u).code, 'capacity');
  assert.ok(F.buyAnimals(S, mkEnv(0), 'sapi', 3, r).ok); assert.equal(F.houseFree(S, r), 0); assert.equal(F.buyAnimals(S, mkEnv(0), 'kambing', 1, r).code, 'capacity');
  assert.ok(F.buyAnimals(S, mkEnv(0), 'lele', 1000, k).ok); assert.equal(F.buyAnimals(S, mkEnv(0), 'nila', 10, k).code, 'mix');
  const p = F.newFarm(); F.addFacility(p, mkEnv(0), 'kandangunggas'); bal = 10; assert.equal(F.buyAnimals(p, mkEnv(0), 'ayam', 1, p.houses[0].id).code, 'funds'); assert.equal(p.herds.length, 0);
});
t('pakan: konsumsi harian nyata; habis → lapar → sehat turun → kematian karena kelaparan', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangunggas'); const h = S.houses[0].id; F.buyAnimals(S, mkEnv(0), 'ayam', 50, h); S.inputs.pakanunggas = 10; run(S, 0, 4); assert.ok(S.inputs.pakanunggas < 10 - 50 * 0.045 * 3 + 0.5);
  assert.ok(F.feedCover(S).pakanunggas.days <= 2); const before = S.herds[0]?.count ?? 0; const r = run(S, 4, 25); assert.ok(r.events.some(e => /kelaparan|mati/.test(e)), r.events.slice(0, 5).join('|')); assert.ok((S.herds[0]?.count ?? 0) < before);
});
t('ternak terawat tumbuh, mencapai bobot panen, dan dapat dijual hidup/dipotong (harga mengikuti bobot)', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangunggas'); F.buyAnimals(S, mkEnv(0), 'ayam', 40, S.houses[0].id); S.inputs.pakanunggas = 500; S.inputs.vaksin = 10; F.careHerd(S, mkEnv(0), S.herds[0].id, 'vaksin'); F.setHired(S, true); S.inputs.obathewan = 20;
  const early = F.sellHerd(JSON.parse(JSON.stringify(S)), mkEnv(10), S.herds[0].id, 1, 'hidup'); run(S, 0, 80); const h = S.herds[0]; assert.ok(h.weight >= 1.5, `bobot ${h.weight}`);
  const b0 = bal, v = F.sellHerd(S, mkEnv(80), h.id, 10, 'hidup'); assert.ok(v.ok && bal - b0 === v.value && v.value > 10 * 1.4 * 25_000); assert.ok(early.value < v.value / 5, 'anak ayam jauh lebih murah');
  const m = F.sellHerd(S, mkEnv(80), h.id, 5, 'potong'); assert.ok(m.ok && S.store.dagingayam > 5);
});
t('penyakit & kematian: kandang kotor memicu sakit; obat menyembuhkan; sebab kematian tercatat', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangunggas'); F.buyAnimals(S, mkEnv(0), 'ayam', 100, S.houses[0].id); S.inputs.pakanunggas = 9999; let sick = null;
  for (let d = 0; d < 400 && !sick; d++) { F.simulateDay(S, { seed: SEED, eco, day: d }); sick = S.herds.find(x => x.sick); }
  assert.ok(sick, 'ayam akhirnya sakit tanpa perawatan'); assert.equal(F.careHerd(S, mkEnv(0), sick.id, 'obati').code, 'stock'); S.inputs.obathewan = 10; assert.ok(F.careHerd(S, mkEnv(0), sick.id, 'obati').ok && !sick.sick);
  assert.equal(F.careHerd(S, mkEnv(0), sick.id, 'obati').ok, false); assert.ok(F.alerts(S, 400).every(a => a.kind !== 'sakit' || a.id !== sick.id));
  const dirty = fresh(); F.addFacility(dirty, mkEnv(0), 'kandangunggas'); dirty.houses[0].cleanliness = 0; F.buyAnimals(dirty, mkEnv(0), 'ayam', 100, dirty.houses[0].id); dirty.inputs.pakanunggas = 9999; const r = run(dirty, 0, 120); assert.ok(r.events.some(e => /penyakit|kandang kotor|sebab lain/.test(e)));
});
t('vaksin menekan penyakit (statistik 300 hari)', () => {
  const trial = vacc => { let cnt = 0; for (let s = 0; s < 6; s++) { const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangunggas'); F.buyAnimals(S, mkEnv(0), 'ayam', 100, S.houses[0].id); S.inputs.pakanunggas = 99999; const h = S.herds[0]; for (let d = 0; d < 300; d++) { if (vacc && d % 90 === 0) h.vaccUntil = d + 90; F.simulateDay(S, { seed: SEED + s, eco, day: d }); if (S.herds[0]) { if (S.herds[0].sick) { cnt++; S.herds[0].sick = false; S.herds[0].health = 100; } S.houses[0].cleanliness = Math.max(S.houses[0].cleanliness, 60); } } } return cnt; };
  const a = trial(false), b = trial(true); assert.ok(b < a, `tanpa ${a} vs vaksin ${b}`);
});
t('produksi: telur (ayam dewasa), susu (sapi), madu (lebah), ikan (panen), wisata kupu-kupu (kas masuk)', () => {
  const S = fresh(); for (const k of ['kandangunggas', 'kandangternak', 'stup', 'kolam', 'rumahkupu']) F.addFacility(S, mkEnv(0), k); const H = Object.fromEntries(S.houses.map(h => [h.kind, h.id]));
  F.buyAnimals(S, mkEnv(0), 'ayam', 30, H.kandangunggas); F.buyAnimals(S, mkEnv(0), 'sapi', 2, H.kandangternak); F.buyAnimals(S, mkEnv(0), 'lebah', 3, H.stup); F.buyAnimals(S, mkEnv(0), 'lele', 500, H.kolam); F.buyAnimals(S, mkEnv(0), 'kupu', 50, H.rumahkupu);
  Object.assign(S.inputs, { pakanunggas: 1e5, pakanternak: 1e5, sirup: 1e4, pakanikan: 1e4, nektar: 1e3 }); F.setHired(S, true); S.inputs.obathewan = 999; S.inputs.vaksin = 99;
  for (const h of S.herds) h.age = 600; S.herds.find(h => h.sp === 'kupu').age = 6; let cash = 0; for (let d = 0; d < 40; d++) { cash += F.simulateDay(S, { seed: SEED, eco, day: d }).cashIn; for (const h of S.houses) h.cleanliness = 100; }
  assert.ok(S.store.telurayam > 100, 'telur ' + S.store.telurayam); assert.ok(S.store.sususapi > 100, 'susu ' + S.store.sususapi); assert.ok(S.store.madu > 0.3, 'madu ' + S.store.madu); assert.ok(cash > 0, 'wisata kupu-kupu');
});
t('perkembangbiakan: kambing/ayam beranak sesuai siklus dan DIBATASI kapasitas kandang', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangternak'); F.buyAnimals(S, mkEnv(0), 'kambing', 4, S.houses[0].id); S.inputs.pakanternak = 1e6; F.setHired(S, true); S.inputs.obathewan = 999; S.herds[0].age = 400;
  run(S, 0, 400); const total = S.herds.reduce((s, h) => s + h.count, 0); assert.ok(S.stats.births > 0 && total > 4); assert.ok(F.houseUsed(S, S.houses[0].id) <= FACILITIES.kandangternak.cap, 'tidak melebihi kapasitas');
});
t('usia tua: ternak melewati umur maksimum mati; kupu-kupu berumur pendek', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'rumahkupu'); F.buyAnimals(S, mkEnv(0), 'kupu', 100, S.houses[0].id); S.inputs.nektar = 1e3; F.setHired(S, true); S.inputs.obathewan = 99; const r = run(S, 0, 60); assert.ok(r.events.some(e => /usia tua/.test(e))); assert.equal(S.herds.length, 0);
});
t('penjualan: pengepul lebih murah dari pasar; kuota harian pasar; stok tak cukup ditolak; saldo bertambah tepat', () => {
  const S = fresh(); S.store.beras = 1000; const e = mkEnv(5), pr = F.priceOf(SEED, eco, 'beras', 5);
  let b0 = bal; const a = F.sellProduct(S, e, 'beras', 100, 'pengepul'); assert.equal(bal - b0, Math.round(pr * 0.82 * 100)); b0 = bal; const p = F.sellProduct(S, e, 'beras', 100, 'pasar'); assert.equal(bal - b0, pr * 100); assert.ok(p.value > a.value);
  assert.equal(F.sellProduct(S, e, 'beras', 200, 'pasar').code, 'quota'); assert.ok(F.sellProduct(S, e, 'beras', 150, 'pasar').ok); assert.equal(F.sellProduct(S, mkEnv(6), 'beras', 100, 'pasar').ok, true, 'kuota pulih hari berikutnya');
  assert.equal(F.sellProduct(S, e, 'beras', 99999, 'pengepul').code, 'stock'); assert.equal(F.sellProduct(S, e, 'beras', -1, 'pasar').ok, false);
});
t('pengolahan: gabah→beras (rasio+biaya, selesai di hari yang ditentukan), nilai tambah', () => {
  const S = fresh(); S.store.gabah = 500; const b0 = bal, r = F.processProduct(S, mkEnv(0), 'giling', 500); assert.ok(r.ok && b0 - bal === 250_000 && r.out === 310 && !S.store.gabah); assert.ok(!S.store.beras);
  run(S, 0, 1); assert.ok(!S.store.beras); run(S, 1, 1); assert.equal(S.store.beras, 310); assert.ok(310 * F.priceOf(SEED, eco, 'beras', 1) > 500 * F.priceOf(SEED, eco, 'gabah', 1) + 250_000);
  assert.equal(F.processProduct(S, mkEnv(2), 'giling', 5).code, 'stock');
});
t('beli bahan: harga × jumlah, biaya antar bila jarak jauh, jumlah tidak valid ditolak', () => {
  const S = fresh(); let b0 = bal; const a = F.buyInput(S, mkEnv(0), 'pupuk', 100); assert.equal(b0 - bal, 800_000); assert.equal(S.inputs.pupuk, 100);
  const far = F.buyInput(S, { ...mkEnv(0), remote: true }, 'pupuk', 100); assert.equal(far.fee, 40_000); assert.equal(F.buyInput(S, mkEnv(0), 'pupuk', 0).ok, false); assert.equal(F.buyInput(S, mkEnv(0), 'x', 1).ok, false);
});
t('sewa lahan jatuh tempo masuk biaya bulanan; sewa tak terbayar → lahan kembali', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'sawah', 'sewa'); F.addFacility(S, mkEnv(0), 'kebun'); const r = F.simulateDay(S, { seed: SEED, eco, day: 29, monthEnd: true }); assert.equal(r.cashOut, 700_000);
  assert.equal(F.reclaimRented(S, 30), 1); assert.equal(S.plots.length, 1);
});
t('deterministik: dua simulasi identik menghasilkan keadaan sama', () => {
  const mk = () => { const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangunggas'); F.buyAnimals(S, mkEnv(0), 'ayam', 60, S.houses[0].id); S.inputs.pakanunggas = 99; run(S, 0, 90); return JSON.stringify([S.herds, S.store, S.stats]); };
  assert.equal(mk(), mk());
});
t('babi: ternak 2 slot, tumbuh ke bobot panen, dipotong jadi daging babi; kucing/anjing: peliharaan tak bisa dijual/dipotong, memberi mood bila diberi makan, tidak bila lapar', () => {
  const S = fresh(); F.addFacility(S, mkEnv(0), 'kandangternak'); const k = S.houses[0].id; assert.ok(F.buyAnimals(S, mkEnv(0), 'babi', 6, k).ok); assert.equal(F.houseFree(S, k), 0, '6 babi × 2 slot = 12'); assert.equal(F.buyAnimals(S, mkEnv(0), 'babi', 1, k).code, 'capacity');
  S.inputs.pakanternak = 5000; F.setHired(S, true); S.inputs.obathewan = 999; for (let d = 0; d < 200; d++) { F.simulateDay(S, { seed: SEED, eco, day: d }); S.houses[0].cleanliness = 100; } const hb = S.herds.find(x => x.sp === 'babi'); assert.ok(hb.weight >= 95, 'bobot ' + hb.weight); const r = F.sellHerd(S, mkEnv(200), hb.id, 2, 'potong'); assert.ok(r.ok); assert.ok(S.store.dagingbabi > 140, 'daging babi ' + S.store.dagingbabi);
  const P = fresh(); F.addFacility(P, mkEnv(0), 'rumahhewan'); const ph = P.houses[0].id; assert.ok(F.buyAnimals(P, mkEnv(0), 'kucing', 2, ph).ok); assert.ok(F.buyAnimals(P, mkEnv(0), 'anjing', 1, ph).ok); assert.equal(F.buyAnimals(P, mkEnv(0), 'ayam', 1, ph).ok, false, 'ayam tak boleh di rumah hewan');
  const cat = P.herds.find(x => x.sp === 'kucing'); assert.equal(F.sellHerd(P, mkEnv(0), cat.id, 1, 'potong').code, 'invalid'); assert.equal(F.sellHerd(P, mkEnv(0), cat.id, 1, 'hidup').code, 'invalid'); assert.equal(P.herds.find(x => x.sp === 'kucing').count, 2);
  P.inputs.pakanhewan = 50; const fed = F.simulateDay(P, { seed: SEED, eco, day: 1, monthEnd: false }); assert.equal(fed.pets, 3); assert.ok(fed.petMood > 1.5 && fed.petMood < 3, 'mood ' + fed.petMood);
  P.inputs.pakanhewan = 0; const hungry = F.simulateDay(P, { seed: SEED, eco, day: 2, monthEnd: false }); assert.equal(hungry.pets, 0); assert.equal(hungry.petMood, 0);
});
console.log(`\n${n} tes lulus`);
