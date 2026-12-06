// Poin 10 — hunian: sewa/milik, bangun di tanah milik, renovasi/interior, perawatan, pindah, PBB/sewa bulanan, tunggakan & pengusiran; integrasi Core & kekayaan.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname;
const HS = await import(ROOT + 'public/assets/js/engine/housing.js'); const E = await import(ROOT + 'public/assets/js/engine/core.js'); const CAL = await import(ROOT + 'public/assets/js/engine/calendar.js'); const NE = await import(ROOT + 'public/assets/js/engine/needs.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const mk = (bal = 1e10) => { const w = { bal }; return { w, ctx: { seed: 77, day: 100, originRegion: 'pedesaan', pay: a => { if (w.bal < a) return false; w.bal -= a; return true; }, earn: a => { w.bal += a; } } }; };

t('katalog: 7 tipe di 3 wilayah, sewa ≈ 0,3–0,5% harga/bulan, harga & sewa deterministik berubah bulanan', () => {
  assert.equal(Object.keys(HS.TYPES).length, 7); for (const r of ['pedesaan', 'perkotaan', 'metropolitan']) assert.ok(HS.typesIn(r).length >= 2, r);
  for (const x of Object.values(HS.TYPES)) { const y = x.rent / x.price; assert.ok(y > 0.003 && y < 0.005, x.id + ' ' + y); }
  assert.equal(HS.priceOf(77, 'rumahkota', 10), HS.priceOf(77, 'rumahkota', 10)); const ps = new Set(); for (let m = 0; m < 24; m++) ps.add(HS.priceOf(77, 'rumahkota', m * 30)); assert.ok(ps.size > 3);
  for (let m = 0; m < 24; m++) { const p = HS.priceOf(77, 'rumahkota', m * 30); assert.ok(p >= HS.TYPES.rumahkota.price * 0.96 && p <= HS.TYPES.rumahkota.price * 1.04); }
});
t('beli: harga + BPHTB 5% + notaris 1%; saldo kurang ditolak; satu hunian per wilayah', () => {
  const { ctx, w } = mk(); const h = HS.newState(); const q = HS.buyQuote(77, 'rumahkota', 100); assert.equal(q.tax, Math.round(q.price * 0.05)); assert.equal(q.total, q.price + q.tax + q.notary);
  const r = HS.buy(h, ctx, 'rumahkota'); assert.ok(r.ok); assert.equal(1e10 - w.bal, q.total); assert.equal(h.units[0].tenure, 'milik'); assert.equal(HS.buy(h, ctx, 'townhouse').code, 'invalid', 'wilayah sama');
  assert.ok(HS.buy(h, ctx, 'aptstudio').ok, 'wilayah lain boleh'); assert.equal(HS.buy(HS.newState(), mk(1000).ctx, 'rumahkota').code, 'funds'); assert.equal(HS.buy(h, ctx, 'zzz').ok, false);
});
t('sewa: deposit 2 bulan + sewa pertama; akhiri sewa: deposit kembali dikurangi kerusakan & tunggakan; tak bisa dijual', () => {
  const { ctx, w } = mk(); const h = HS.newState(); const r = HS.rent(h, ctx, 'rumahkampung'); assert.ok(r.ok); assert.equal(r.total, r.rent * 3); assert.equal(1e10 - w.bal, r.total); const u = h.units[0];
  assert.equal(HS.sell(h, ctx, u.id).code, 'invalid'); u.cond = 30; const b0 = w.bal; const e = HS.endRent(h, ctx, u.id); assert.ok(e.ok); assert.equal(e.damage, Math.round(u.deposit * 0.3)); assert.equal(w.bal - b0, u.deposit - e.damage); assert.equal(h.units.length, 0);
  const g = HS.newState(); HS.rent(g, ctx, 'rumahkampung'); g.live = g.units[0].id; assert.equal(HS.endRent(g, ctx, g.units[0].id).code, 'live');
});
t('sewa bulanan: dibayar; saldo kurang → menunggak; 2 bulan → diusir & deposit hangus & kembali ke rumah keluarga', () => {
  const { ctx } = mk(); const h = HS.newState(); HS.rent(h, ctx, 'rumahkampung'); const u = h.units[0]; h.live = u.id; let cash = u.rent * 3;
  const pay = a => { if (cash < a) return false; cash -= a; return true; };
  let ev = HS.monthTick(h, 130, pay); assert.equal(ev[0].kind, 'sewa'); cash = 0; ev = HS.monthTick(h, 160, pay); assert.equal(ev[0].kind, 'tunggak'); assert.equal(h.arrears[u.id], u.rent); assert.ok(HS.alerts(h, 160).some(a => a.kind === 'tunggak'));
  ev = HS.monthTick(h, 190, pay); assert.equal(ev[0].kind, 'usir'); assert.equal(ev[0].wasLive, true); assert.equal(h.units.length, 0); assert.equal(h.live, null);
});
t('milik: PBB bulanan 0,1%/tahun dari nilai; nilai naik 4%/tahun, turun bila kondisi buruk; jual = nilai − 3,5%', () => {
  const { ctx, w } = mk(); const h = HS.newState(); HS.buy(h, ctx, 'rumahkota'); const u = h.units[0]; const v0 = HS.valueOf(u, u.since), v1 = HS.valueOf(u, u.since + 360); assert.ok(v1 > v0 * 1.03 && v1 < v0 * 1.05, `${v0} → ${v1}`);
  const ev = HS.monthTick(h, u.since + 30, a => true); assert.equal(ev[0].kind, 'pbb'); assert.equal(ev[0].amount, Math.round(HS.valueOf(u, u.since + 30) * 0.001 / 12));
  const full = HS.valueOf(u, u.since); u.cond = 0; assert.ok(HS.valueOf(u, u.since) < full * 0.75); u.cond = 90; const q = HS.sellQuote(u, u.since); assert.equal(q.net, q.value - q.fee); assert.ok(Math.abs(q.fee / q.value - 0.035) < 0.001);
  const b0 = w.bal; h.live = u.id; assert.equal(HS.sell(h, ctx, u.id).code, 'live'); h.live = null; assert.ok(HS.sell(h, ctx, u.id).ok); assert.equal(w.bal - b0, q.net - 0 || w.bal - b0); assert.equal(h.units.length, 0);
});
t('kondisi menyusut per hari; perawatan +40 (milik 0,4% harga / sewa 30% sewa); kondisi baik ditolak', () => {
  const { ctx } = mk(); const h = HS.newState(); HS.buy(h, ctx, 'rumahkota'); const u = h.units[0]; for (let i = 0; i < 360; i++) HS.dayTick(h); assert.ok(u.cond < 80 && u.cond > 70, 'turun ±14 poin/tahun: ' + u.cond);
  assert.equal(HS.maintainCost(u), Math.round(u.paid * 0.004 / 1000) * 1000); u.cond = 40; const r = HS.maintain(h, ctx, u.id); assert.ok(r.ok && u.cond === 80); u.cond = 97; assert.equal(HS.maintain(h, ctx, u.id).code, 'invalid');
  const g = HS.newState(); HS.rent(g, ctx, 'rumahkampung'); assert.equal(HS.maintainCost(g.units[0]), Math.round(g.units[0].rent * 0.3 / 1000) * 1000);
});
t('renovasi: hanya milik; 2 tingkat per ruangan, biaya % harga, bonus tertinggi dibatasi; nilai jual naik 60% biaya', () => {
  const { ctx } = mk(); const h = HS.newState(); HS.rent(h, ctx, 'rumahkampung'); assert.equal(HS.renovate(h, ctx, h.units[0].id, 'kamar').code, 'tenure');
  HS.buy(h, ctx, 'rumahkota'); const u = h.units.find(x => x.tenure === 'milik'); const v0 = HS.valueOf(u, u.since); const r1 = HS.renovate(h, ctx, u.id, 'kamar'); assert.ok(r1.ok && r1.level === 1); assert.equal(r1.cost, Math.round(u.paid * 0.03 / 10_000) * 10_000);
  u.cond = 50; const r2 = HS.renovate(h, ctx, u.id, 'kamar'); assert.ok(r2.ok && r2.level === 2); assert.ok(u.cond >= 60); assert.equal(HS.renovate(h, ctx, u.id, 'kamar').code, 'invalid'); assert.equal(HS.renovate(h, ctx, u.id, 'garasi').code, 'invalid');
  assert.equal(u.invested, r1.cost + r2.cost); u.cond = 100; assert.equal(HS.valueOf(u, u.since), Math.round(u.paid + 0.6 * u.invested), 'nilai = harga + 60% biaya renovasi'); assert.ok(HS.valueOf(u, u.since) > v0 - 1); assert.equal(HS.bonusOf(u, 'istirahat') > 0.15, true);
  for (const f of ['kasur', 'ac']) HS.furnish(h, ctx, u.id, f); assert.ok(HS.bonusOf(u, 'istirahat') <= HS.BONUS_CAP + 1e-9, 'dibatasi ' + HS.bonusOf(u, 'istirahat')); assert.equal(HS.bonusOf(u, 'bersih'), 0);
});
t('perabot: harga, satu jenis sekali, sewa boleh; pengali efek aksi hanya sisi menguntungkan; kondisi jelek mengurangi', () => {
  const { ctx, w } = mk(); const h = HS.newState(); HS.rent(h, ctx, 'rumahkampung'); const u = h.units[0]; h.live = u.id; const b0 = w.bal; assert.ok(HS.furnish(h, ctx, u.id, 'tv').ok); assert.equal(b0 - w.bal, 4_000_000); assert.equal(HS.furnish(h, ctx, u.id, 'tv').code, 'invalid'); assert.equal(HS.furnish(h, ctx, u.id, 'x').code, 'invalid'); assert.equal(u.invested, 0, 'perabot di rumah sewa tak menambah nilai');
  const m = HS.multiplierFor(h, 'luang'); assert.ok(Math.abs(m - 1.10) < 1e-9); assert.equal(HS.multiplierFor(h, 'bersih'), 1); const fx = HS.scaleFx({ mood: 10, stress: -10, energy: -8, hygiene: -4 }, m); assert.deepEqual(fx, { mood: 11, stress: -11, energy: -8, hygiene: -4 });
  u.cond = 10; assert.ok(Math.abs(HS.multiplierFor(h, 'luang') - 0.9) < 1e-9); assert.equal(HS.multiplierFor({ units: [], live: null }, 'luang'), 1);
});
t('pindah: biaya hanya lintas wilayah; kembali ke rumah keluarga hanya di wilayah asal; tak bisa pindah ke tempat yang sama', () => {
  const { ctx, w } = mk(); const h = HS.newState(); HS.buy(h, ctx, 'aptstudio'); const u = h.units[0]; const b0 = w.bal; const r = HS.moveTo(h, ctx, u.id, 'pedesaan'); assert.ok(r.ok && r.cost === 1_500_000); assert.equal(b0 - w.bal, 1_500_000); assert.equal(h.live, u.id);
  assert.equal(HS.moveTo(h, ctx, u.id, 'metropolitan').code, 'invalid'); const back = HS.moveTo(h, ctx, null, 'metropolitan'); assert.ok(back.ok && back.family && h.live === null && back.cost === 1_500_000); assert.equal(HS.moveTo(h, ctx, null, 'pedesaan').code, 'invalid'); assert.equal(HS.moveTo(h, ctx, 'H99', 'pedesaan').ok, false);
});
t('bangun di tanah: tipe/wilayah cocok, batas KDB, biaya 55% harga + izin 1%, durasi deterministik, selesai → hunian milik; tanah terkunci', () => {
  const { ctx } = mk(); const h = HS.newState(); const land = { iid: 'TNH-MLG', region: 'perkotaan', area: 120 };
  assert.equal(HS.startBuild(h, ctx, null, 'rumahkota').code, 'invalid'); assert.equal(HS.startBuild(h, ctx, land, 'aptstudio').code, 'invalid', 'apartemen tak bisa dibangun'); assert.equal(HS.startBuild(h, ctx, land, 'rumahkampung').code, 'region');
  assert.equal(HS.startBuild(h, ctx, { ...land, area: 40 }, 'rumahkota').code, 'area'); assert.equal(HS.startBuild(HS.newState(), mk(1000).ctx, land, 'rumahkota').code, 'funds');
  const r = HS.startBuild(h, ctx, land, 'townhouse'); assert.ok(r.ok); assert.equal(r.build.cost, Math.round(850_000_000 * 0.55 / 100_000) * 100_000); assert.equal(r.build.fee, 8_500_000); assert.equal(r.build.endDay - ctx.day, HS.buildDays(77, 'TNH-MLG', 'townhouse')); assert.ok(HS.landLocked(h, 'TNH-MLG'));
  assert.equal(HS.startBuild(h, ctx, land, 'rumahkota').code, 'invalid', 'sudah dibangun'); assert.equal(HS.buildTick(h, r.build.endDay - 1).length, 0); assert.ok(HS.alerts(h, ctx.day + 10).some(a => a.kind === 'bangun'));
  const done = HS.buildTick(h, r.build.endDay); assert.equal(done.length, 1); assert.equal(done[0].tenure, 'milik'); assert.equal(done[0].landIid, 'TNH-MLG'); assert.equal(done[0].cond, 100); assert.ok(HS.landLocked(h, 'TNH-MLG')); assert.equal(h.builds.length, 0);
  assert.ok(HS.sell(h, ctx, done[0].id).ok); assert.equal(HS.landLocked(h, 'TNH-MLG'), false, 'rumah terjual → tanah bebas');
  const big = HS.startBuild(HS.newState(), ctx, { iid: 'X', region: 'metropolitan', area: 100 }, 'rumahmewah'); assert.ok(big.ok, 'lahan 100 m² cukup untuk 120 m² dua lantai (KDB)');
});

// ——— Core ———
await E.newGameFor({ ok: true, profile: { seed: 5551, name: 'Uji', family: 'menengah', birthDate: '2000-09-01', city: 'Tanjung Asri' }, charId: 'c1', edu: null }, 5551); E.stop(); E.S.docs.ktp = E.S.docs.npwp = { status: 'terbit', issued: 0, no: 'uji' }; /* dokumen (V3 §ADM) bukan fokus tes ini */ const S = E.S;
const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.worldState(); S.player.balance = 5e9;
const free = () => { S.clock.g += ((Math.round(12 * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; S.clock.sec = 0; if (S.life) S.life.activity = null; };
t('Core: hunian harus diurus di wilayahnya; save lama tanpa S.housing dimigrasi', () => {
  const old = JSON.parse(JSON.stringify(S)); delete old.housing; assert.deepEqual(E.HS.ensure(old).units, []); S.world.region = 'pedesaan'; free(); const r = E.housingBuy('rumahkota'); assert.equal(r.ok, false); assert.equal(r.code, 'away');
  assert.equal(E.housingMove('H99').ok, false); assert.equal(E.housingRent('zzz').ok, false);
});
t('Core: beli rumah → pindah (alamat game berpindah, riwayat) → rumah keluarga kembali', () => {
  S.world.region = 'perkotaan'; free(); const b0 = S.player.balance; const r = E.housingBuy('rumahkota'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(b0 - S.player.balance > 420_000_000 * 0.95); const id = E.housing().units[0].id;
  assert.equal(E.homeRegion(), 'pedesaan'); free(); const mv = E.housingMove(id); assert.ok(mv.ok, JSON.stringify(mv)); assert.equal(E.homeRegion(), 'perkotaan'); assert.equal(E.addressNow().regionId, 'perkotaan'); assert.equal(E.addressHistory().length, 1); assert.ok(S.activity.some(l => l.type === 'properti' && /Pindah/.test(l.text)));
  free(); S.world.region = 'pedesaan'; free(); const back = E.housingMove(null); assert.ok(back.ok, JSON.stringify(back)); assert.equal(E.homeRegion(), 'pedesaan'); assert.equal(E.housing().live, null);
});
t('Core: renovasi & perabot menambah efek aksi rumah (istirahat lebih besar), tercatat di kas', () => {
  S.world.region = 'perkotaan'; free(); const id = E.housing().units[0].id; free(); assert.ok(E.housingMove(id).ok); S.world.region = 'perkotaan'; E.homeRegion();
  const mood = () => { free(); S.life.needs.mood = 20; const r = E.NE.homeAction('hiburan-rumah'); assert.ok(r.ok, JSON.stringify(r)); const fx = S.life.activity.fx.mood; return fx; };
  const f0 = mood(); free(); assert.ok(E.housingFurnish(id, 'tv').ok); free(); assert.ok(E.housingFurnish(id, 'sofa').ok); free(); assert.ok(E.housingRenovate(id, 'ruang').ok); const f1 = mood(); assert.ok(f1 > f0, `${f0} → ${f1} live=${E.housing().live} m=${E.HS.multiplierFor(E.housing(),'luang')} u=${JSON.stringify(E.housing().units[0])}`);
  free(); S.life.needs.hygiene = 10; const m2 = E.NE.homeAction('mandi-air'); assert.ok(m2.ok); assert.equal(S.life.activity.fx.hygiene, 30, 'kelompok lain tak berubah');
});
t('Core: PBB bulanan lewat kas & log; kekayaan bersih memuat hunian/kendaraan/tani', () => {
  const nw0 = E.netWorth(); assert.ok(nw0.housing > 400_000_000 && nw0.totalAssets >= nw0.cash + nw0.housing); assert.ok('farm' in nw0 && 'vehicle' in nw0);
  const bal = S.player.balance, c0 = S.housing.stats.pbb, a0 = S.activity.length; E.advanceSeconds(32 * 86400); assert.ok(S.housing.stats.pbb > c0, 'PBB terbayar'); assert.ok(S.activity.some(l => l.type === 'properti' && /PBB/.test(l.text)));
  assert.ok(E.housing().units[0].cond < 100, 'kondisi menyusut harian');
});
t('Core: sewa di wilayah lain → tunggakan 2 bulan → diusir, kembali ke rumah keluarga; deposit hangus', () => {
  const h = E.housing(); h.units.length = 0; h.live = null; E.moveHome(E.addressOfBuilding('home', 'pedesaan').locId); S.world.region = 'perkotaan'; S.player.balance = 5e9; free(); const r = E.housingRent('rumahkota'); assert.ok(r.ok, JSON.stringify(r)); const id = h.units[0].id; free(); assert.ok(E.housingMove(id).ok); assert.equal(E.homeRegion(), 'perkotaan');
  const bal0 = S.player.balance; E.advanceSeconds(31 * 86400); assert.ok(S.housing.stats.rent > r.data.rent, 'sewa bulan berjalan dibayar'); S.player.balance = 0;
  E.advanceSeconds(62 * 86400); assert.equal(E.housing().units.length, 0, 'diusir'); assert.equal(E.housing().live, null); assert.equal(E.homeRegion(), 'pedesaan', 'alamat kembali ke rumah keluarga'); assert.ok(S.activity.some(l => /kontrak diputus/.test(l.text)));
});
t('Core: bangun di tanah milik — tanah terkunci dari penjualan, proyek selesai jadi hunian milik, jual rumah → tanah bebas', () => {
  const h = E.housing(); h.units.length = 0; h.live = null; S.world.region = 'perkotaan'; S.player.balance = 5e9; free();
  assert.deepEqual(E.landSites(), []); const iv = E.invest('tanah', 'TNH-MLG', 1); assert.ok(iv.ok, JSON.stringify(iv)); const site = E.landSites()[0]; assert.equal(site.region, 'perkotaan'); assert.equal(site.area, 120);
  free(); S.world.region = 'pedesaan'; assert.equal(E.housingBuild('TNH-MLG', 'rumahkota').code, 'away'); S.world.region = 'perkotaan'; free(); assert.equal(E.housingBuild('TNH-MLG', 'rumahkampung').code, 'region'); assert.equal(E.housingBuild('XXX', 'rumahkota').ok, false);
  const b0 = S.player.balance; free(); const r = E.housingBuild('TNH-MLG', 'rumahkota'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(b0 - S.player.balance >= 231_000_000 - 1, 'biaya bangun + izin'); assert.equal(E.landSites()[0].locked, true);
  const dv = E.divest(site.hid); assert.equal(dv.ok, false); assert.equal(dv.code, 'locked'); assert.ok(E.housingAlerts().some(a => a.kind === 'bangun'));
  E.advanceSeconds(160 * 86400); assert.equal(E.housing().builds.length, 0); const u = E.housing().units.find(x => x.landIid === 'TNH-MLG'); assert.ok(u && u.tenure === 'milik' && u.built);
  assert.equal(E.divest(site.hid).code, 'locked', 'rumah berdiri di atas tanah'); S.world.region = 'perkotaan'; free(); assert.ok(E.housingSell(u.id).ok); free(); const d2 = E.divest(site.hid); assert.ok(d2.ok, JSON.stringify(d2));
});
t('KPR murni: DP min 20%, tenor valid, cicilan anuitas, saldo kurang ditolak', () => {
  const { ctx, w } = mk(); const h = HS.newState(); const q = HS.buyQuote(77, 'rumahkota', 100);
  assert.equal(HS.buy(h, ctx, 'rumahkota', { years: 7 }).code, 'invalid'); assert.equal(HS.buy(h, ctx, 'rumahkota', { years: 10, dpPct: 0.1 }).code, 'invalid');
  const r = HS.buy(h, ctx, 'rumahkota', { years: 10 }); assert.ok(r.ok); assert.equal(r.kpr.principal + r.kpr.dp, q.price); assert.equal(1e10 - w.bal, r.kpr.dp + q.tax + q.notary);
  const mr = 0.09 / 12; let bal = r.kpr.principal; for (let i = 0; i < 120; i++) bal = bal * (1 + mr) - r.kpr.monthly; assert.ok(Math.abs(bal) < 120 * 2, 'anuitas melunasi tepat dalam tenor: sisa ' + bal);
  assert.equal(HS.buy(HS.newState(), mk(1000).ctx, 'rumahkota', { years: 10 }).code, 'funds');
});
t('sewakan: hanya milik, tidak dihuni, kondisi ≥40; uang sewa bulanan bersih 90%×90%; penyewa pergi bila kondisi <30; tak bisa dihuni saat disewakan', () => {
  const { ctx } = mk(); const h = HS.newState(); HS.buy(h, ctx, 'rumahkota'); const u = h.units[0]; HS.rent(h, ctx, 'aptstudio'); const s = h.units[1];
  assert.equal(HS.lease(h, ctx, s.id).code, 'tenure'); h.live = u.id; assert.equal(HS.lease(h, ctx, u.id).code, 'live'); h.live = null; u.cond = 39; assert.equal(HS.lease(h, ctx, u.id).code, 'cond'); u.cond = 90;
  const l = HS.lease(h, ctx, u.id); assert.ok(l.ok); assert.equal(HS.lease(h, ctx, u.id).code, 'invalid'); assert.equal(HS.moveTo(h, ctx, u.id, 'perkotaan').code, 'leased');
  let got = 0; const ev = HS.monthTick(h, 130, () => true, a => { got += a; }); const e = ev.find(x => x.kind === 'sewa_masuk'); assert.ok(e); assert.equal(got, Math.round(l.rent * 0.9)); assert.equal(got, e.amount);
  const c0 = u.cond; HS.dayTick(h); assert.ok(c0 - u.cond > 0.07, 'susut 2×'); u.cond = 29; const ev2 = HS.monthTick(h, 160, () => true, a => { got += a; }); assert.ok(ev2.some(x => x.kind === 'penyewa_pergi')); assert.equal(u.lease, undefined);
  assert.equal(HS.endLease(h, ctx, u.id).code, 'invalid');
});
t('Core: KPR → utang kpr di S.debts, cicilan bulanan lewat debtsMonth, kekayaan bersih memuat utang, jual melunasi sisa; sewakan menghasilkan uang masuk', () => {
  const h = E.housing(); h.units.length = 0; h.live = null; S.debts.length = 0; S.world.region = 'perkotaan'; S.player.balance = 5e9; free();
  const q = E.housingKprQuote('rumahkota', 10); assert.ok(q && q.dp >= q.price * 0.2 - 10000); assert.equal(E.housingKprQuote('rumahkota', 3), null);
  assert.equal(E.housingBuy('rumahkota', { years: 10, dpPct: 0.05 }).ok, false); free(); const r = E.housingBuy('rumahkota', { years: 10 }); assert.ok(r.ok, JSON.stringify(r));
  const id = h.units[0].id, debt = E.housingLoan(id); assert.ok(debt && debt.kind === 'kpr' && debt.unitId === id && Math.abs(debt.remaining - q.principal) < 1); assert.equal(debt.monthlyPay, q.monthly);
  const nw = E.netWorth(); assert.ok(nw.debts >= q.principal - 1); free(); assert.ok(E.housingLease(id).ok); free(); assert.equal(E.housingMove(id).code, 'leased');
  const b0 = S.player.balance; E.advanceSeconds(31 * 86400); assert.ok(S.housing.stats.leaseIn > 0, 'uang sewa masuk'); assert.ok(E.housingLoan(id).remaining < q.principal, 'cicilan terbayar'); assert.ok(S.activity.some(l => /Uang sewa/.test(l.text)));
  free(); assert.ok(E.housingEndLease(id).ok); free(); const sl = E.housingSell(id); assert.ok(sl.ok, JSON.stringify(sl)); assert.equal(E.housingLoan(id), null); assert.equal(S.debts.filter(d => d.kind === 'kpr').length, 0, 'KPR lunas dari hasil jual');
});
t('Core: KPR macet 3 bulan → disita bank (unit hilang, utang dihapus, kembali ke rumah keluarga bila dihuni)', () => {
  const h = E.housing(); h.units.length = 0; h.live = null; S.debts.length = 0; E.moveHome(E.addressOfBuilding('home', 'pedesaan').locId); S.world.region = 'perkotaan'; S.player.balance = 5e9; free(); assert.ok(E.housingBuy('rumahkota', { years: 5 }).ok); const id = h.units[0].id; free(); assert.ok(E.housingMove(id).ok);
  for (let m = 0; m < 4 && E.housing().units.length; m++) { S.player.balance = 0; E.advanceSeconds(30 * 86400); } assert.equal(E.housing().units.length, 0, 'disita'); assert.equal(S.debts.filter(d => d.kind === 'kpr').length, 0); assert.equal(E.housing().live, null); assert.ok(S.activity.some(l => /Bank menyita/.test(l.text)));
});
console.log(`${n} tes lulus`); process.exit(0);
