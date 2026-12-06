// Poin 6 — logistik pasokan: ongkir menurut rute, waktu tempuh, kerusakan di jalan, kapasitas gudang, dampak ke stok & laba.
import assert from 'node:assert/strict';
import * as LG from '../public/assets/js/engine/logistics.js';
import { simulateBusinessDay, leadTime, catalogById } from '../public/assets/js/engine/business.js';
import { SUPPLIERS, LOCATIONS, BUSINESS_CATALOG } from '../public/assets/js/data/business-catalog.js';
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const cat = catalogById('warung'), eco = { consumer: 1 };
const mk = (o = {}) => ({ bid: 1, typeId: 'warung', location: 'pacitan', openedDay: 0, price: cat.refPrice, staff: 1, marketingDaily: 0, supplier: 'murah', stock: 100, stockValue: 100 * cat.unitCost, pending: [], rating: 3, capacityMult: 1, history: [], cumProfit: 0, fit: 1, ...o });

t('setiap lokasi usaha punya wilayah dan setiap pemasok punya hub', () => { for (const l of Object.keys(LOCATIONS)) assert.ok(LG.LOC_REGION[l], l); for (const s of Object.keys(SUPPLIERS)) assert.ok(LG.HUB[s], s); });
t('ongkir naik dengan jarak hub→lokasi (satu wilayah < bersebelahan < jauh)', () => {
  const q = (sup, loc) => LG.quote(cat, SUPPLIERS[sup], 100, loc);
  assert.equal(LG.hopOf('murah', 'malang'), 0); assert.equal(LG.hopOf('murah', 'sleman'), 1); assert.equal(LG.hopOf('murah', 'pacitan'), 2); assert.equal(LG.hopOf('stabil', 'jaksel'), 0); assert.equal(LG.hopOf('stabil', 'pacitan'), 3);
  assert.ok(q('murah', 'malang').freight / q('murah', 'malang').goods < q('murah', 'pacitan').freight / q('murah', 'pacitan').goods);
  assert.ok(q('stabil', 'pacitan').freight / q('stabil', 'pacitan').goods > q('murah', 'pacitan').freight / q('murah', 'pacitan').goods);
  assert.equal(q('murah', 'pacitan').total, q('murah', 'pacitan').goods + q('murah', 'pacitan').freight);
});
t('waktu tempuh bertambah menurut jarak, termasuk di leadTime', () => {
  const near = mk({ location: 'malang' }), far = mk({ location: 'pacitan' });
  let a = 0, b = 0; for (let d = 0; d < 60; d++) { a += leadTime(1, near, 'murah', d); b += leadTime(1, far, 'murah', d); } assert.ok(b > a);
});
t('cuaca buruk menaikkan risiko rusak; pemasok kurang andal lebih berisiko', () => {
  assert.ok(LG.quote(cat, SUPPLIERS.murah, 50, 'pacitan', true).dmgRate > LG.quote(cat, SUPPLIERS.murah, 50, 'pacitan', false).dmgRate);
  assert.ok(LG.quote(cat, SUPPLIERS.murah, 50, 'malang').dmgRate > LG.quote(cat, SUPPLIERS.stabil, 50, 'jaksel').dmgRate * 0.5);
});
t('kapasitas gudang: 3 minggu permintaan dasar (min 30), ruang sisa menghitung pesanan di jalan', () => {
  assert.equal(LG.stockCap(cat), Math.max(30, Math.ceil(cat.baseDemand * 21)));
  assert.equal(LG.freeSpace(cat, mk({ stock: 10, pending: [{ qty: 20 }] })), LG.stockCap(cat) - 30);
  assert.equal(LG.freeSpace(cat, mk({ stock: 99999 })), 0);
  for (const c of BUSINESS_CATALOG) assert.ok(LG.stockCap(c) >= 30);
});
t('barang rusak di jalan mengurangi stok yang masuk dan menjadi kerugian di laba hari itu', () => {
  const q = LG.quote(cat, SUPPLIERS.murah, 1000, 'pacitan', true), o = { qty: 1000, cost: q.total, dr: 0.2, arriveDay: 5, supplier: 'murah' };
  const b = mk({ stock: 0, stockValue: 0, pending: [o] }), clean = mk({ stock: 0, stockValue: 0, pending: [{ ...o, dr: 0 }] });
  const r = simulateBusinessDay(b, eco, 7, 5, 2, false), r0 = simulateBusinessDay(clean, eco, 7, 5, 2, false);
  assert.ok(r.damaged > 0 && r.damaged <= 1000 && r0.damaged === 0, `rusak ${r.damaged}`);
  assert.ok(r.transitLoss > 0 && r.profit < r0.profit + 1, 'rugi masuk laba'); assert.ok(b.stock < 1000 - r.damaged + 1, 'stok masuk berkurang sebesar unit rusak');
  assert.ok(Math.abs((b.stockValue + r.cogs) - (o.cost - r.transitLoss)) < 2, 'nilai stok konsisten (biaya terdarat)');
});
t('pesanan lama (tanpa dr/ongkir) tetap jalan: tidak ada kerusakan', () => {
  const b = mk({ stock: 0, stockValue: 0, pending: [{ qty: 50, cost: 50 * cat.unitCost, arriveDay: 3, supplier: 'murah' }] }); const r = simulateBusinessDay(b, eco, 7, 3, 2, false); assert.equal(r.damaged, 0); assert.equal(r.arrived, 1);
});
t('deterministik: sama input → sama hasil', () => { const o = { qty: 400, cost: 1, dr: 0.05, arriveDay: 9 }; assert.equal(LG.damagedUnits(3, 1, o), LG.damagedUnits(3, 1, o)); });
t('aliran barang memengaruhi ekonomi: stok habis menghentikan penjualan; pesanan tiba memulihkannya', () => {
  const b = mk({ stock: 0, stockValue: 0, pending: [{ qty: 500, cost: 500 * cat.unitCost, arriveDay: 4, supplier: 'murah' }] });
  const empty = simulateBusinessDay(b, eco, 7, 2, 2, false); assert.equal(empty.sold, 0); assert.ok(empty.lost > 0);
  const back = simulateBusinessDay(b, eco, 7, 4, 2, false); assert.ok(back.sold > 0 && back.arrived === 1);
});
t('ongkir per kota: satu kota < satu wilayah beda kota < bersebelahan < jauh', () => {
  assert.ok(LG.HOP[0].freight < LG.HOP[1].freight && LG.HOP[1].freight < LG.HOP[2].freight && LG.HOP[2].freight < LG.HOP[3].freight);
  const m = loc => { const k = LG.quote(cat, SUPPLIERS.murah, 100, loc); return k.freight / k.goods; };
  assert.ok(m('malang') < m('sleman') && m('sleman') < m('pacitan')); assert.equal(m('pacitan').toFixed(4), m('jaksel').toFixed(4));
  const z = loc => { const k = LG.quote(cat, SUPPLIERS.stabil, 100, loc); return k.freight / k.goods; };
  assert.ok(z('jaksel') < z('malang') && z('malang') < z('pacitan'));
});
t('rantai antar-usaha: hanya manufaktur → warung/minimarket/toko online; sumber tutup/usaha sama ditolak', () => {
  const src = { bid: 1, typeId: 'manufaktur', location: 'malang', status: 'buka', stock: 500, stockValue: 500 * 7800 }, dst = { bid: 2, typeId: 'warung', location: 'pacitan', status: 'buka' };
  assert.ok(LG.canSupply(src, dst)); assert.ok(LG.canSupply(src, { ...dst, typeId: 'tokoonline' }));
  assert.ok(!LG.canSupply(src, { ...dst, typeId: 'coffee' })); assert.ok(!LG.canSupply({ ...src, status: 'tutup' }, dst)); assert.ok(!LG.canSupply(src, src)); assert.ok(!LG.canSupply(dst, src));
});
t('transfer internal: barang pada biaya rata-rata sumber + ongkir menurut rute; lebih dekat = lebih murah & cepat', () => {
  const src = { bid: 1, typeId: 'manufaktur', location: 'malang', status: 'buka', stock: 500, stockValue: 500 * 7800 };
  const near = LG.quoteInternal(src, { location: 'malang' }, 100), far = LG.quoteInternal(src, { location: 'jaksel' }, 100);
  assert.equal(near.goods, 780000); assert.equal(near.total, near.goods + near.freight); assert.ok(near.freight < far.freight && near.days <= far.days && near.days >= 1);
});
t('biaya simpan gudang: stok besar mengurangi laba harian dan tercatat', () => {
  const big = mk({ stock: 3000, stockValue: 3000 * cat.unitCost }), small = mk({ stock: 100, stockValue: 100 * cat.unitCost });
  const a = simulateBusinessDay(big, eco, 7, 2, 2, false), b2 = simulateBusinessDay(small, eco, 7, 2, 2, false);
  assert.ok(a.holding > b2.holding && a.holding > 0); assert.ok(Math.abs(a.holding - Math.round(3000 * cat.unitCost * LG.HOLD_RATE)) < 80);
});
console.log(`\n${n} tes lulus`);
