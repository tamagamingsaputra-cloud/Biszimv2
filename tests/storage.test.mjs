// Uji murni engine/storage.js (V3 Master §7): 5 baris, berat, tas, penalti gerak, keausan, gudang, tanpa kehilangan barang.
import assert from 'node:assert/strict';
import * as ST from '../public/assets/js/engine/storage.js';
let n = 0; const t = (name, fn) => { fn(); n++; };
const mk = () => ST.ensure({ inventory: {}, stash: {}, bag: null });
const total = L => [L.inventory, L.stash].flatMap(b => Object.values(b)).reduce((s, v) => s + (v.uses ?? v.qty), 0) + (L.bag ? 1 : 0);
const food = (i, kg) => ({ id: 'f' + i, name: 'Makanan ' + i, kind: 'konsumsi-' + i, fx: {}, kg });

t('baris dasar = 5, slot dasar = 5×kolom', () => { assert.equal(ST.CFG.rows, 5); const L = mk(); assert.equal(ST.usage(L).slotMax, 5 * ST.CFG.cols); });
t('satu slot menampung maksimum `stack`', () => { const L = mk(); ST.add(L, food(1, 0.1), ST.CFG.stack); assert.equal(ST.usage(L).slots, 1); ST.add(L, food(1, 0.1), 1); assert.equal(ST.usage(L).slots, 2); });
t('berat = jumlah × berat satuan', () => { const L = mk(); ST.add(L, food(1, 2), 3); assert.equal(ST.usage(L).kg, 6); });
t('slot penuh → seluruh tambahan ke gudang, jumlah total tetap', () => {
  const L = mk(); const cap = ST.usage(L).slotMax; for (let i = 0; i < cap; i++) assert.equal(ST.add(L, food(i, 0.01), 1), 'inv');
  const before = total(L); assert.equal(ST.add(L, food(999, 0.01), 4), 'stash'); assert.equal(total(L), before + 4); assert.equal(Object.keys(L.inventory).length, cap); assert.equal(L.stash['konsumsi-999'].qty, 4);
});
t('menambah ke tumpukan yang ada tetap muat bila slot belum bertambah', () => { const L = mk(); ST.add(L, food(1, 0.1), 3); assert.equal(ST.add(L, food(1, 0.1), 3), 'inv'); assert.equal(L.inventory['konsumsi-1'].qty, 6); });
t('beban ≤100% → kecepatan 1; 125% → di antara; ≥150% → minimum', () => {
  const L = mk(); ST.add(L, food(1, 10), 1); assert.equal(ST.speedFactor(L), 1);
  const M = mk(); ST.add(M, food(1, 12.5), 1); const f = ST.speedFactor(M); assert.ok(f < 1 && f > ST.CFG.slowMin, 'f=' + f);
  const X = mk(); ST.add(X, food(1, 30), 1); assert.equal(ST.speedFactor(X), ST.CFG.slowMin);
});
t('tas menambah slot dan kapasitas berat', () => {
  const L = mk(); ST.add(L, { id: 'tas-ransel', name: 'Ransel', kind: 'tas-ransel', bag: 'ransel' }, 1); const u0 = ST.usage(L);
  assert.deepEqual(ST.equipBag(L, 'tas-ransel'), { ok: true }); const u1 = ST.usage(L);
  assert.equal(u1.slotMax, u0.slotMax + ST.BAGS.ransel.slots); assert.equal(u1.kgMax, ST.CFG.baseKg + ST.BAGS.ransel.kg);
});
t('equipBag menolak barang bukan tas', () => { const L = mk(); ST.add(L, food(1, 1), 1); assert.equal(ST.equipBag(L, 'konsumsi-1').ok, false); });
t('tas aus menurunkan kapasitas berat (50%–100%)', () => { const L = mk(); L.bag = { id: 'ransel', dur: 50 }; assert.equal(ST.usage(L).kgMax, ST.CFG.baseKg + ST.BAGS.ransel.kg * 0.75); });
t('beban ≤ kapasitas: tas tidak aus', () => { const L = mk(); L.bag = { id: 'ransel', dur: 100 }; ST.add(L, food(1, 1), 2); assert.equal(ST.wearTick(L), null); assert.equal(L.bag.dur, 100); });
t('beban > kapasitas: tas aus terukur (deterministik, sama tiap kali)', () => {
  const run = () => { const L = mk(); L.bag = { id: 'kain', dur: 100 }; ST.add(L, food(1, 20), 1); ST.wearTick(L); return L.bag.dur; };
  assert.equal(run(), run()); assert.ok(run() < 100);
});
t('tas rusak → kapasitas menyusut, barang berlebih ke gudang, TIDAK ada barang hilang', () => {
  const L = mk(); L.bag = { id: 'gunung', dur: 1 }; const cap = ST.usage(L).slotMax;
  for (let i = 0; i < cap; i++) ST.add(L, food(i, 5), 1); assert.equal(Object.keys(L.stash).length, 0);
  const before = total(L); let ev = null; for (let i = 0; i < 5 && !ev; i++) { const r = ST.wearTick(L); if (r?.type === 'broke') ev = r; }
  assert.ok(ev, 'tas harus rusak'); assert.equal(total(L), before); assert.ok(Object.keys(L.stash).length > 0);
  assert.ok(ST.slotsOf(L.inventory) <= ST.usage(L).slotMax);
});
t('unequipBag mengembalikan tas ke inventaris dengan kondisinya, barang berlebih ke gudang', () => {
  const L = mk(); L.bag = { id: 'ransel', dur: 60 }; const cap = ST.usage(L).slotMax; for (let i = 0; i < cap; i++) ST.add(L, food(i, 0.1), 1);
  const before = total(L); assert.equal(ST.unequipBag(L).ok, true); assert.equal(L.bag, null); assert.equal(total(L), before);
  const bagItem = L.inventory['tas-ransel'] || L.stash['tas-ransel']; assert.equal(bagItem.dur, 60);
});
t('fromStash memindahkan bila muat, menolak bila tidak (tanpa perubahan)', () => {
  const L = mk(); ST.add(L, food(1, 0.1), 2); L.stash['konsumsi-9'] = { id: 'f9', name: 'X', kind: 'konsumsi-9', qty: 3 };
  assert.equal(ST.fromStash(L, 'konsumsi-9').ok, true); assert.equal(L.inventory['konsumsi-9'].qty, 3); assert.equal(L.stash['konsumsi-9'], undefined);
  const F = mk(); const cap = ST.usage(F).slotMax; for (let i = 0; i < cap; i++) ST.add(F, food(i, 0.1), 1); F.stash['konsumsi-z'] = { id: 'z', name: 'Z', kind: 'konsumsi-z', qty: 1 };
  const snap = JSON.stringify(F); assert.equal(ST.fromStash(F, 'konsumsi-z').ok, false); assert.equal(JSON.stringify(F), snap);
});
t('item `uses` (paket sabun) dihitung satu satuan berat/slot per jenis', () => { const L = mk(); ST.add(L, { id: 's', name: 'Sabun', kind: 'toiletries', uses: 10 }, 1); assert.equal(L.inventory.toiletries.uses, 10); assert.equal(ST.usage(L).slots, 1); });
t('save lama tanpa stash/bag tetap aman (ensure)', () => { const L = { inventory: { a: { id: 'a', name: 'A', kind: 'konsumsi', qty: 2 } } }; assert.equal(ST.usage(L).slots, 1); assert.deepEqual(L.stash, {}); });
t('tas yang masuk gudang (inventaris penuh) tetap bisa dipasang', () => { const L = mk(); const cap = ST.usage(L).slotMax; for (let i = 0; i < cap; i++) ST.add(L, food(i, 0.1), 1); assert.equal(ST.add(L, { id: 'tas-ransel', name: 'Ransel', kind: 'tas-ransel', bag: 'ransel' }, 1), 'stash'); assert.equal(ST.equipBag(L, 'tas-ransel').ok, true); assert.equal(L.stash['tas-ransel'], undefined); assert.equal(L.bag.id, 'ransel'); });
console.log(`${n} uji inventaris/tas lulus`);
