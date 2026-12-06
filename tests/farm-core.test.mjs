// Poin 7 — integrasi Core: lahan/tanam/ternak/jual/olah, hari berjalan, rantai pasok ke usaha pemain, sewa, buruh, migrasi save lama.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname;
const E = await import(ROOT + 'public/assets/js/engine/core.js');
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };
await E.newGameFor({ ok: true, profile: { seed: 'farm-1', name: 'Uji', family: 'menengah', birthDate: '2000-09-01' }, charId: 'c1', edu: null }, 'farm-1'); E.stop(); E.S.docs.ktp = E.S.docs.npwp = { status: 'terbit', issued: 0, no: 'uji' }; /* dokumen (V3 §ADM) bukan fokus tes ini */
const S = E.S; const CAL = await import(ROOT + 'public/assets/js/engine/calendar.js'); const Tn = Math.round(86400 / CAL.SEC_PER_TICK);
const noon = () => { S.clock.g += ((Math.round(12 * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; S.clock.sec = 0; S.activity = S.activity.filter(a => a.kind !== 'now'); if (S.now) S.now = null; };
const free = () => { noon(); for (const k of ['activeNeed', 'doing', 'current']) if (S[k]) S[k] = null; };
E.worldState(); S.player.balance = 800_000_000; S.world.region = 'pedesaan';

await t('save baru punya S.farm kosong; save lama tanpa farm dimigrasi', () => {
  assert.ok(S.farm && S.farm.plots.length === 0 && S.farm.herds.length === 0);
  const old = JSON.parse(JSON.stringify(S)); delete old.farm; const F = E.FM.ensure(old); assert.deepEqual(Object.keys(F.store), []); assert.ok(Array.isArray(F.plots));
});
await t('beli lahan memotong saldo & tercatat; saldo kurang ditolak', () => {
  const b0 = S.player.balance; const r = E.farmBuyFacility('sawah', 'milik'); assert.ok(r.ok, JSON.stringify(r)); assert.equal(b0 - S.player.balance, 25_000_000);
  assert.ok(E.farmBuyFacility('kebun', 'milik').ok); assert.ok(E.farmBuyFacility('kandangunggas', 'milik').ok); assert.ok(E.farmBuyFacility('kolam', 'milik').ok);
  const keep = S.player.balance; S.player.balance = 1000; assert.equal(E.farmBuyFacility('sawah', 'milik').ok, false); assert.equal(S.player.balance, 1000); S.player.balance = keep;
});
await t('pekerjaan lapangan butuh berada di Pedesaan', () => {
  free(); const id = E.farm().plots[0].id; S.world.region = 'perkotaan'; const r = E.farmPlant(id, 'padi'); assert.equal(r.ok, false); assert.equal(r.code, 'away'); S.world.region = 'pedesaan';
});
await t('tanam memakan waktu (aktivitas Core) dan biaya benih; jenis lahan salah ditolak', () => {
  free(); const sw = E.farm().plots.find(p => p.kind === 'sawah').id; const b0 = S.player.balance; assert.equal(E.farmPlant(sw, 'cabai').ok, false);
  const r = E.farmPlant(sw, 'padi'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(b0 > S.player.balance); assert.ok(E.farm().plots[0].crop);
});
await t('ternak: beli ayam & lele, pakan dibeli lewat Core, kapasitas kandang dijaga', () => {
  const F = E.farm(); const ku = F.houses.find(h => h.kind === 'kandangunggas').id, kol = F.houses.find(h => h.kind === 'kolam').id;
  assert.ok(E.farmBuyAnimals('ayam', 20, ku).ok); assert.ok(E.farmBuyAnimals('lele', 500, kol).ok); assert.equal(E.farmBuyAnimals('ayam', 9999, ku).ok, false);
  assert.ok(E.farmBuyInput('pakanunggas', 60).ok); assert.ok(E.farmBuyInput('pakanikan', 100).ok); assert.ok(F.inputs.pakanunggas >= 60);
});
await t('hari berjalan: tanaman & ternak tumbuh, pakan terpakai, upah buruh dipotong', () => {
  assert.ok(E.farmHire(true).ok); const w0 = E.farm().herds[0].weight, f0 = E.farm().inputs.pakanunggas, b0 = S.player.balance;
  E.skipToNextDay(5); const F = E.farm(); assert.ok(F.herds[0].weight > w0, 'bobot naik'); assert.ok(F.inputs.pakanunggas < f0, 'pakan habis'); assert.ok(b0 - S.player.balance >= 5 * 50_000 * 0.9, 'upah buruh');
  assert.equal(F.last, E.dayNow() - 1 + (F.last === E.dayNow() ? 1 : 0) || F.last);
});
await t('produksi harian: ayam dewasa bertelur ke gudang hasil; jual ke pasar menambah kas, kuota harian berlaku', () => {
  const F = E.farm(); const ay = F.herds.find(h => h.sp === 'ayam'); ay.age = 200; ay.sick = false; assert.ok(E.farmBuyInput('pakanunggas', 40).ok); E.skipToNextDay(10);
  assert.ok((F.store.telurayam || 0) > 10, 'telur ' + F.store.telurayam); const b0 = S.player.balance; const r2 = E.farmSell('telurayam', 5, 'pengepul'); assert.ok(r2.ok, JSON.stringify(r2)); assert.ok(S.player.balance > b0);
  const left = F.store.telurayam, rem = E.FM.pasarRemaining(F, { seed: S.seed, eco: S.economy, day: E.dayNow() }, 'telurayam'); const r = E.farmSell('telurayam', left, 'pasar'); assert.ok(left <= rem ? r.ok : (!r.ok || r.sold <= rem), JSON.stringify(r));
  assert.equal(E.farmSell('telurayam', 1e9, 'pasar').ok, false);
});
await t('lele siap panen: potong → masuk gudang, jual hidup → kas', () => {
  const F = E.farm(); const h = F.herds.find(x => x.sp === 'lele'); if (!h) return; h.weight = 0.3; const b0 = S.player.balance; const r = E.farmSellHerd(h.id, Math.min(50, h.count), 'hidup'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(S.player.balance > b0);
});
await t('rantai pasok: hasil tani → warung/restoran pemain, ongkir, order internal tiba & jadi stok', () => {
  const F = E.farm(); F.store.cabai = 200; F.store.telurayam = 300;
  S.player.reputation = 50; for (const k of Object.keys(S.player.skills)) S.player.skills[k] = 20; S.player.xp = 1e6; E.openBusiness; const w = E.openBusiness('warung', { location: 'pacitan', staff: 1, price: 12000, marketingDaily: 0, initialStock: 20, supplier: 'murah' }); assert.ok(w.ok, JSON.stringify(w));
  const bid = w.data.bid; const bad = E.farmToBusiness(bid, 'dagingsapi', 1); assert.equal(bad.ok, false);
  const stock0 = S.businesses.find(b => b.bid === bid).stock; const store0 = F.store.cabai; const r = E.farmToBusiness(bid, 'cabai', 20); assert.ok(r.ok, JSON.stringify(r)); assert.equal(F.store.cabai, store0 - 20);
  const b = S.businesses.find(x => x.bid === bid); assert.ok(b.pending.some(p => p.supplier === 'farm' && p.internal)); const ord = b.pending.find(p => p.supplier === 'farm'), units = ord.qty; assert.ok(ord.cost > 0 && ord.freight >= 1 && ord.arriveDay > E.dayNow()); b.price = 10_000_000; E.skipToNextDay(3); assert.ok(!b.pending.some(p => p.supplier === 'farm'), 'tiba'); assert.ok(b.stock >= units - Math.ceil(units * 0.2), 'stok bertambah dari kebun: ' + b.stock + '/' + units); assert.equal(E.supplierName('farm'), 'Kebun & ternak sendiri');
  assert.equal(E.farmToBusiness(bid, 'cabai', 99999).ok, false); assert.equal(E.farmToBusiness(bid, 'cabai', 0).ok, false);
});
await t('olah hasil (telur → telur asin) berjalan lewat hari & menambah stok olahan', () => {
  const F = E.farm(); F.store.telurbebek = 40; const r = E.farmProcess('asin', 40); assert.ok(r.ok, JSON.stringify(r)); E.skipToNextDay(8); assert.ok((F.store.telurasin || 0) > 0, 'telur asin jadi');
});
await t('sewa tak terbayar → lahan sewaan dikembalikan; lahan milik tetap', () => {
  assert.ok(E.farmBuyFacility('kebun', 'sewa').ok); const n0 = E.farm().plots.filter(p => p.tenure === 'sewa').length; assert.equal(n0, 1);
  S.player.balance = 0; for (let i = 0; i < 40 && E.farm().plots.some(p => p.tenure === 'sewa'); i++) E.skipToNextDay(1);
  assert.ok(!E.farm().plots.some(p => p.tenure === 'sewa'), 'sewa dikembalikan'); assert.ok(E.farm().plots.some(p => p.tenure === 'milik'));
});
await t('peringatan & nilai aset pertanian tersedia; save JSON round-trip utuh', () => {
  assert.ok(Array.isArray(E.farmAlerts())); const copy = JSON.parse(JSON.stringify(S.farm)); assert.deepEqual(copy.plots.map(p => p.id), S.farm.plots.map(p => p.id)); assert.ok(E.FM.farmValue(S.farm, S.seed, S.economy, E.dayNow()) >= 0);
});
await t('kirim ke Seller Center: stok server naik, stok gudang turun; produk bermodal & server menolak tidak merusak stok', async () => {
  const F = E.farm(); F.store.telurayam = 50; const calls = []; let prods = [{ id: 'p1', name: 'Telur Ayam', cost: 0 }, { id: 'p2', name: 'Telur Beli', cost: 900 }]; let reject = false;
  globalThis.fetch = async (url, o = {}) => { const j = o.body ? JSON.parse(o.body) : null; calls.push([o.method || 'GET', String(url), j]); const u = String(url);
    if (u.endsWith('/api/sell/products')) return { ok: true, status: 200, json: async () => ({ ok: true, items: prods }) };
    if (u.includes('/stock')) return reject ? { ok: false, status: 400, json: async () => ({ ok: false, error: 'Stok maksimal 20.000.' }) } : { ok: true, status: 200, json: async () => ({ ok: true }) };
    return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
  assert.equal((await E.farmToSeller('p1', 'telurayam', 0)).ok, false); assert.equal((await E.farmToSeller('p1', 'telurayam', 999)).code, 'stock'); assert.equal((await E.farmToSeller('nope', 'telurayam', 5)).ok, false);
  const c = await E.farmToSeller('p2', 'telurayam', 5); assert.equal(c.code, 'cost'); assert.equal(F.store.telurayam, 50);
  const r = await E.farmToSeller('p1', 'telurayam', 20); assert.ok(r.ok, JSON.stringify(r)); assert.equal(F.store.telurayam, 30); const st = calls.find(x => x[1].includes('/stock')); assert.equal(st[2].add, 20); assert.ok(/^[a-zA-Z0-9:_-]{8,80}$/.test(st[2].idem));
  reject = true; const bad = await E.farmToSeller('p1', 'telurayam', 10); assert.equal(bad.ok, false); assert.equal(F.store.telurayam, 30, 'dikembalikan saat ditolak server');
});
console.log(`${n} tes lulus`); process.exit(0);
