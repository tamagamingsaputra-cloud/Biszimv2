// Poin 8 — aturan bisnis: perizinan, pajak, persaingan, validasi, integritas kas (tutup usaha, utang).
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname;
const BR = await import(ROOT + 'public/assets/js/engine/bizrules.js'); const BZ = await import(ROOT + 'public/assets/js/engine/business.js'); const E = await import(ROOT + 'public/assets/js/engine/core.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const cat = id => BZ.catalogById(id);
t('perizinan: NIB + izin sektor; biaya & hari per sektor; semua sektor punya izin', () => {
  for (const c of E.BUSINESS_CATALOG) { const p = BR.permitFor(c); assert.equal(p.items.length, 2); assert.ok(p.fee >= 0 && p.days >= 1, c.id); assert.ok(BR.SECTOR_PERMIT[c.sector], 'sektor tanpa izin: ' + c.sector); }
  assert.ok(BR.permitFor(cat('manufaktur')).days > BR.permitFor(cat('warung')).days); assert.ok(BR.permitActive({}, 5)); assert.ok(!BR.permitActive({ permitDay: 10 }, 9)); assert.ok(BR.permitActive({ permitDay: 10 }, 10));
});
t('pajak: bebas s.d. Rp500 jt/tahun, 0,5% di atasnya; reset tahun pajak', () => {
  const b = {}; BR.accrue(b, 10, 400_000_000); assert.equal(BR.settle(b), 0); BR.accrue(b, 20, 200_000_000); assert.equal(BR.settle(b), 500_000); assert.equal(BR.settle(b), 0);
  BR.accrue(b, 400, 100_000_000); assert.equal(b.tax.ty, 1); assert.equal(b.tax.rev, 100_000_000); assert.equal(BR.settle(b), 0);
});
t('persaingan: deterministik, 0,4–1,6, faktor 0,75–1,05; rating tinggi menahan dampak', () => {
  for (const loc of ['pacitan', 'jaksel', 'online']) for (let d = 0; d < 400; d += 37) { const x = BR.density(1234, loc, 'F&B', d); assert.ok(x >= 0.4 && x <= 1.6); assert.equal(x, BR.density(1234, loc, 'F&B', d)); const f = BR.competitionFactor(1234, loc, 'F&B', d); assert.ok(f >= 0.75 && f <= 1.05); }
  let hi = null; for (let d = 0; d < 360 && !hi; d++) if (BR.density(1234, 'jaksel', 'Ritel', d) > 1.3) hi = d; if (hi != null) assert.ok(BR.competitionFactor(1234, 'jaksel', 'Ritel', hi, 5) > BR.competitionFactor(1234, 'jaksel', 'Ritel', hi, 1));
  assert.notEqual(BR.density(1234, 'jaksel', 'Ritel', 10), BR.density(98765, 'jaksel', 'Ritel', 10));
});
t('validasi parameter: harga/pemasaran/karyawan/stok/pinjaman', () => {
  const c = cat('warung'); assert.equal(BR.checkParams(c, { price: 12000, marketingDaily: 0, staff: 1, initialStock: 10, loan: 0 }), null);
  for (const o of [{ price: 0 }, { price: -1 }, { price: NaN }, { price: 1e12 }, { marketingDaily: -1 }, { marketingDaily: 1e12 }, { staff: -1 }, { staff: 99 }, { staff: 0.5 }, { initialStock: -5 }, { initialStock: 1.5 }, { loan: -1 }, { loan: NaN }]) assert.ok(BR.checkParams(c, o), JSON.stringify(o));
});
await E.newGameFor({ ok: true, profile: { seed: 'br-1', name: 'Uji', family: 'menengah', birthDate: '2000-09-01' }, charId: 'c1', edu: null }, 'br-1'); E.stop(); E.S.docs.ktp = E.S.docs.npwp = { status: 'terbit', issued: 0, no: 'uji' }; /* dokumen (V3 §ADM) bukan fokus tes ini */ const S = E.S;
S.player.balance = 100_000_000; S.player.reputation = 50; for (const k of Object.keys(S.player.skills)) S.player.skills[k] = 20; S.player.xp = 1e6;
const O = { location: 'pacitan', staff: 1, price: 12000, marketingDaily: 0, initialStock: 20, supplier: 'murah' };
const w = E.openBusiness('warung', O); assert.ok(w.ok, JSON.stringify(w)); const bid = w.data.bid, b = S.businesses.find(x => x.bid === bid);
t('buka usaha: biaya izin ikut dibayar, izin terbit N hari kemudian, UI cost konsisten', () => {
  const c = cat('warung'), p = BR.permitFor(c); assert.equal(b.permitDay, 0 + p.days); assert.equal(E.openCost(c, O), c.capex + p.fee + E.LG.quote(c, E.SUPPLIERS ? E.SUPPLIERS.murah : { costMult: 0.92, leadDays: 2, reliability: 0.85 }, 20, 'pacitan').total); assert.equal(b.invested, E.openCost(c, O));
});
t('sebelum izin terbit tidak ada penjualan (biaya tetap tetap jalan); sesudahnya berjualan', () => {
  const r0 = BZ.simulateBusinessDay(JSON.parse(JSON.stringify(b)), S.economy, S.seed, 1, 1, false); assert.equal(r0.sold, 0); assert.equal(r0.licensed, false); assert.ok(r0.fixed > 0 && r0.profit < 0);
  const r1 = BZ.simulateBusinessDay(JSON.parse(JSON.stringify(b)), S.economy, S.seed, b.permitDay + 5, 1, false); assert.equal(r1.licensed, true); assert.ok(r1.sold > 0);
});
t('save lama tanpa permitDay dianggap berizin (kompatibel)', () => { const old = JSON.parse(JSON.stringify(b)); delete old.permitDay; delete old.tax; const r = BZ.simulateBusinessDay(old, S.economy, S.seed, 1, 1, false); assert.ok(r.sold > 0); });
t('tutup usaha: tidak bisa dua kali; bid ngawur tidak crash; kas via earn (tercatat)', () => {
  const w2 = E.openBusiness('warung', O); const id2 = w2.data.bid; const b0 = S.player.balance, inc0 = S.stats?.income ?? null; const c1 = E.closeBiz(id2); assert.ok(c1.ok); const b1 = S.player.balance; assert.ok(b1 > b0);
  const c2 = E.closeBiz(id2); assert.equal(c2.ok, false); assert.equal(S.player.balance, b1); assert.equal(E.closeBiz(424242).ok, false);
  for (const f of [() => E.setBizParam(id2, 'price', 12000), () => E.restock(id2, 5, 'murah'), () => E.upgradeBiz(id2, cat('warung').upgrades[0].id)]) assert.equal(f().ok, false);
});
t('tutup usaha: pesanan di jalan dihargai 40% & dikosongkan', () => {
  const w3 = E.openBusiness('warung', O); const b3 = S.businesses.find(x => x.bid === w3.data.bid); assert.ok(E.restock(b3.bid, 10, 'murah').ok); const pend = b3.pending[0].goods; const base = Math.round(E.bizValue(b3)); const bal = S.player.balance; E.closeBiz(b3.bid);
  assert.equal(S.player.balance - bal, base + Math.round(pend * 0.4)); assert.equal(b3.pending.length, 0);
});
t('ubah parameter dibatasi; autoRestock divalidasi; parameter tak dikenal ditolak', () => {
  for (const [k, v] of [['price', 0], ['price', 1e12], ['marketingDaily', -5], ['staff', 5], ['staff', 0.5], ['autoRestock', { threshold: -1, qty: 5 }], ['autoRestock', { threshold: 5, qty: 0 }], ['zzz', 1]]) assert.equal(E.setBizParam(bid, k, v).ok, false, k + v);
  assert.ok(E.setBizParam(bid, 'price', 15000).ok); assert.ok(E.setBizParam(bid, 'autoRestock', { threshold: 5, qty: 10 }).ok); assert.ok(E.setBizParam(bid, 'autoRestock', null).ok);
});
t('buka usaha: input tak valid ditolak tanpa mengubah saldo', () => {
  const bal = S.player.balance; for (const o of [{ ...O, price: 0 }, { ...O, initialStock: -1 }, { ...O, staff: 99 }, { ...O, marketingDaily: -1e6 }, { ...O, supplier: 'x' }, { ...O, loan: -5 }]) assert.equal(E.openBusiness('warung', o).ok, false); assert.equal(S.player.balance, bal);
});
t('utang: bayar negatif/NaN ditolak; pelunasan benar memotong kas & sisa', () => {
  S.debts.push({ id: 9001, kind: 'x', name: 'uji', principal: 1e6, remaining: 1e6, rateYear: 0.1, monthlyPay: 1e5 }); const bal = S.player.balance;
  for (const a of [-1e8, 0, NaN, 'abc']) assert.equal(E.repayDebt(9001, a).ok, false); assert.equal(S.player.balance, bal);
  assert.ok(E.repayDebt(9001, 400_000).ok); assert.equal(bal - S.player.balance, 400_000); assert.equal(S.debts.find(d => d.id === 9001).remaining, 600_000);
});
t('hari berjalan: pajak usaha terutang dipotong dari kas di akhir bulan & dicatat', () => {
  const x = S.businesses.find(q => q.bid === bid); x.permitDay = 0; x.tax = { ty: Math.floor(E.dayNow() / 360), rev: 600_000_000, paid: 0, due: 123_456 };
  const bal = S.player.balance; let found = false; for (let i = 0; i < 32 && !found; i++) { E.skipToNextDay(1); found = x.tax.paid >= 123_456; } assert.ok(found, 'pajak dibayar'); assert.ok(S.activity.some(l => l.type === 'pajak' && /PPh final/.test(l.text)), 'tercatat di log'); assert.ok(x.tax.due < 123_456);
});
t('karier & trading: id/jenis tak dikenal ditolak (tidak crash)', () => {
  for (const r of [E.apply('zzz'), E.takeGig('zzz'), E.trade('ZZZ', 'buy', 1), E.trade('BBCA', 'xx', 1)]) { assert.equal(r.ok, false); assert.equal(r.code, 'invalid'); }
});
t('PPh 21: bebas s.d. PTKP Rp4,5 jt; 5% s.d. Rp5 jt di atasnya; 15% sisanya', () => {
  assert.equal(BR.pph21(3_200_000), 0); assert.equal(BR.pph21(4_500_000), 0); assert.equal(BR.pph21(6_500_000), 100_000); assert.equal(BR.pph21(9_500_000), 250_000); assert.equal(BR.pph21(14_000_000), 250_000 + 0.15 * 4_500_000);
});
t('izin: habis masa berlaku menghentikan penjualan; perpanjangan biaya 50% dan menambah 360 hari; terlalu dini ditolak', () => {
  const x = S.businesses.find(q => q.bid === bid); x.permitDay = 0; const d0 = E.dayNow();
  assert.ok(x.permitUntil > d0); assert.equal(BR.permitActive(x, x.permitUntil - 1), true); assert.equal(BR.permitActive(x, x.permitUntil), false); assert.equal(BR.permitExpired(x, x.permitUntil), true);
  const rs = BZ.simulateBusinessDay(JSON.parse(JSON.stringify(x)), S.economy, S.seed, x.permitUntil + 1, 1, false); assert.equal(rs.sold, 0); assert.equal(rs.licensed, false);
  assert.equal(E.renewPermit(bid).ok, false, 'masih lama'); x.permitUntil = d0 + 10; const bal = S.player.balance, fee = BR.renewalFee(cat('warung')); assert.equal(fee, 100_000);
  assert.ok(E.renewPermit(bid).ok); assert.equal(bal - S.player.balance, fee); assert.equal(x.permitUntil, d0 + 10 + 360);
  S.player.balance = 10; x.permitUntil = d0 + 5; assert.equal(E.renewPermit(bid).code, 'funds'); S.player.balance = 5e7; assert.equal(E.renewPermit(9999).ok, false);
});
console.log(`${n + 0} tes lulus`); process.exit(0);
