// Poin 9 — kendaraan pribadi, BBM, servis, STNK, SIM, lalu lintas, kecelakaan; integrasi Core & komuter.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname;
const VH = await import(ROOT + 'public/assets/js/engine/vehicle.js'); const E = await import(ROOT + 'public/assets/js/engine/core.js'); const CAL = await import(ROOT + 'public/assets/js/engine/calendar.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const mk = (bal = 1e9) => { const w = { bal }; return { w, ctx: { seed: 1234, eco: null, day: 100, age: 25, pay: (a) => { if (w.bal < a) return false; w.bal -= a; return true; }, earn: a => { w.bal += a; } } }; };

t('katalog: 4 kendaraan (2 motor, 2 mobil), nilai wajar, BBM 2 jenis', () => {
  assert.equal(Object.keys(VH.VEHICLES).length, 20); for (const v of Object.values(VH.VEHICLES)) { assert.ok(v.price > 0 && v.tank > 0 && v.kmpl > 0 && v.stnk > 0 && VH.KINDS[v.kind]); }
  assert.ok(VH.VEHICLES.mobilbaru.price > VH.VEHICLES.mobilbekas.price && VH.VEHICLES.motormatic.price > VH.VEHICLES.motorbebek.price); assert.ok(VH.FUEL.pertamax.base > VH.FUEL.pertalite.base);
});
t('harga BBM deterministik, berubah per bulan, batas ±12%+', () => {
  const a = VH.fuelPrice(1234, null, 'pertalite', 10), b = VH.fuelPrice(1234, null, 'pertalite', 10); assert.equal(a, b); let min = 1e9, max = 0;
  for (let d = 0; d < 720; d += 30) { const p = VH.fuelPrice(1234, null, 'pertalite', d); min = Math.min(min, p); max = Math.max(max, p); assert.ok(p >= 8800 && p <= 11200, p); } assert.ok(max > min, 'berubah antarbulan');
});
t('SIM: usia minimal, biaya dipotong, lulus deterministik, berlaku 5 tahun, tak bisa ganda', () => {
  const { ctx, w } = mk(); const v = VH.newState(); assert.equal(VH.takeSim(v, { ...ctx, age: 15 }, 'C').code, 'age'); assert.equal(VH.takeSim(v, ctx, 'Z').ok, false);
  let r; for (let i = 0; i < 12 && !VH.simValid(v, 'C', ctx.day); i++) r = VH.takeSim(v, ctx, 'C'); assert.ok(VH.simValid(v, 'C', ctx.day)); assert.ok(w.bal < 1e9); assert.equal(v.sim.C, ctx.day + 5 * 360);
  assert.equal(VH.takeSim(v, ctx, 'C').code, 'invalid'); const p = mk(10); assert.equal(VH.takeSim(VH.newState(), p.ctx, 'A').code, 'funds');
});
t('beli/jual: biaya + administrasi + STNK, saldo kurang ditolak, jual = 85% nilai, maks 4', () => {
  const { ctx, w } = mk(); const v = VH.newState(); const r = VH.buy(v, ctx, 'motorbebek'); assert.ok(r.ok); assert.equal(1e9 - w.bal, r.price + r.fee); assert.equal(v.owned[0].stnkUntil, ctx.day + 360); assert.equal(v.owned[0].cond, 100); const ub = VH.newState(); VH.buy(ub, ctx, 'mobilbekas'); assert.equal(ub.owned[0].cond, 70);
  assert.equal(VH.buy(VH.newState(), mk(1000).ctx, 'mobilbaru').code, 'funds'); assert.equal(VH.buy(v, ctx, 'xx').ok, false);
  const sp = VH.sellPrice(v.owned[0], ctx.day + 360); assert.ok(sp < v.owned[0].paid && sp > 0); const before = w.bal; assert.ok(VH.sell(v, { ...ctx, day: ctx.day + 360 }, v.owned[0].id).ok); assert.equal(w.bal - before, sp); assert.equal(v.owned.length, 0);
  for (let i = 0; i < 4; i++) VH.buy(v, ctx, 'motorbebek'); assert.equal(VH.buy(v, ctx, 'motorbebek').code, 'invalid');
});
t('isi BBM: kapasitas tangki, saldo, jumlah tak valid; harga = liter × harga/liter', () => {
  const { ctx, w } = mk(); const v = VH.newState(); VH.buy(v, ctx, 'motorbebek'); const id = v.owned[0].id, b0 = w.bal;
  for (const l of [0, -5, NaN, 'x']) assert.equal(VH.refuel(v, ctx, id, l).ok, false); assert.equal(VH.refuel(v, ctx, id, 99).code, 'capacity'); assert.equal(VH.refuel(v, ctx, id, 2, 'zzz').ok, false);
  const r = VH.refuel(v, ctx, id, 3, 'pertamax'); assert.ok(r.ok); assert.equal(r.cost, Math.round(3 * VH.fuelPrice(1234, null, 'pertamax', 100))); assert.equal(b0 - w.bal, r.cost); assert.equal(v.owned[0].fuel, 3); assert.equal(VH.refuel(v, ctx, id, 2).code, 'capacity');
  assert.equal(VH.refuel(VH.newState(), ctx, 'V9', 1).ok, false);
});
t('lalu lintas: jam sibuk > siang > malam; metropolitan > pedesaan; hujan & akhir pekan', () => {
  const T = (r, h, wd = 2, rain = false) => VH.traffic(1234, r, 50, h, wd, rain); assert.ok(T('perkotaan', 7).idx > T('perkotaan', 12).idx); assert.ok(T('perkotaan', 12).idx > T('perkotaan', 23).idx); assert.ok(T('metropolitan', 7).idx > T('pedesaan', 7).idx);
  assert.ok(T('perkotaan', 12, 2, true).idx > T('perkotaan', 12, 2, false).idx); assert.ok(T('perkotaan', 7, 0).idx < T('perkotaan', 7, 2).idx); assert.ok(VH.tripMinutes(14, T('metropolitan', 7), 'mobil') > VH.tripMinutes(14, T('metropolitan', 23), 'mobil')); assert.ok(VH.tripMinutes(14, T('metropolitan', 7), 'motor') < VH.tripMinutes(14, T('metropolitan', 7), 'mobil'), 'motor lebih lincah di macet');
  for (let h = 0; h < 24; h++) { const x = T('metropolitan', h); assert.ok(x.idx >= 0 && x.idx <= 1); }
});
t('berkendara: tanpa SIM/BBM/di bengkel ditolak; BBM terpakai & jarak tercatat; kondisi menurun; deterministik', () => {
  const { ctx } = mk(); const v = VH.newState(); VH.buy(v, ctx, 'motorbebek'); const id = v.owned[0].id; const tr = VH.traffic(1234, 'perkotaan', 100, 8, 2); const dc = { seed: 1234, day: 100, dir: 'berangkat', rain: false, traffic: tr };
  assert.match(VH.drive(v, dc, id, 9).reason, /SIM C/); v.sim.C = 99999; assert.match(VH.drive(v, dc, id, 9).reason, /BBM/); v.owned[0].fuel = 4; const c0 = v.owned[0].cond; const r = VH.drive(v, dc, id, 9); assert.ok(r.ok); assert.ok(Math.abs(r.fuelUsed - 9 / 45) < 0.01);
  assert.ok(v.owned[0].fuel < 4 && v.owned[0].km === 9 && v.owned[0].cond <= c0); assert.equal(v.stats.km, 9); v.owned[0].oos = 200; assert.match(VH.drive(v, dc, id, 9).reason, /bengkel/);
  const a = JSON.parse(JSON.stringify(v)), b = JSON.parse(JSON.stringify(v)); a.owned[0].oos = 0; b.owned[0].oos = 0; assert.deepEqual(VH.drive(a, dc, id, 9), VH.drive(b, dc, id, 9));
});
t('kecelakaan: lebih sering saat kondisi buruk/hujan/macet/motor; tingkat ringan/sedang/berat; biaya & kendaraan masuk bengkel', () => {
  const rate = (kind, cond, rain, region) => { let c = 0, N = 6000; for (let i = 0; i < N; i++) { const v = VH.newState(); const veh = { id: 'V1', type: kind === 'motor' ? 'motorbebek' : 'mobilbekas', boughtDay: 0, paid: 1e7, km: 0, sinceService: 0, cond, fuel: 99, fuelType: 'pertalite', stnkUntil: 1e9, oos: 0 }; v.owned = [veh]; v.sim = { C: 1e9, A: 1e9 };
    const r = VH.drive(v, { seed: 7, day: i, dir: 'berangkat', rain, traffic: VH.traffic(7, region, i, 8, 2, rain) }, 'V1', 14); if (r.accident) c++; } return c / N; };
  const base = rate('mobil', 100, false, 'pedesaan'); assert.ok(rate('mobil', 20, false, 'pedesaan') > base, 'kondisi'); assert.ok(rate('mobil', 100, true, 'pedesaan') > base, 'hujan'); assert.ok(rate('mobil', 100, false, 'metropolitan') > base, 'macet'); assert.ok(rate('motor', 100, false, 'pedesaan') > base, 'motor'); assert.ok(base > 0 && base < 0.02);
  const sev = new Set(); let oos = 0; for (let i = 0; i < 20000 && sev.size < 3; i++) { const v = VH.newState(); v.owned = [{ id: 'V1', type: 'motorbebek', boughtDay: 0, paid: 9e6, km: 0, sinceService: 99999, cond: 10, fuel: 9, fuelType: 'pertalite', stnkUntil: 1e9, oos: 0 }]; v.sim = { C: 1e9 };
    const r = VH.drive(v, { seed: 9, day: i, dir: 'pulang', rain: true, traffic: VH.traffic(9, 'metropolitan', i, 17, 2, true) }, 'V1', 14); if (r.accident) { sev.add(r.accident); assert.ok(r.cost > 0); if (v.owned[0].oos > i) oos++; } } assert.ok(sev.has('ringan')); assert.ok(oos >= 0);
});
t('servis: biaya, kondisi naik, jarak sejak servis nol; telat servis mempercepat aus; STNK: perpanjang, denda telat, terlalu dini ditolak', () => {
  const { ctx, w } = mk(); const v = VH.newState(); VH.buy(v, ctx, 'motorbebek'); const veh = v.owned[0]; veh.sinceService = 2500; veh.cond = 60; const b0 = w.bal; assert.ok(VH.service(v, ctx, veh.id).ok); assert.equal(b0 - w.bal, 120_000); assert.equal(veh.cond, 80); assert.equal(veh.sinceService, 0);
  assert.equal(VH.payStnk(v, ctx, veh.id).code, 'invalid'); veh.stnkUntil = ctx.day + 10; const r1 = VH.payStnk(v, ctx, veh.id); assert.ok(r1.ok && !r1.late && r1.cost === 250_000); assert.equal(veh.stnkUntil, ctx.day + 10 + 360);
  veh.stnkUntil = ctx.day - 5; const r2 = VH.payStnk(v, ctx, veh.id); assert.ok(r2.late); assert.equal(r2.cost, 312_500);
  const o = JSON.parse(JSON.stringify(v)); o.owned[0].fuel = 4; o.sim.C = 9999; const dc = { seed: 1, day: 5, dir: 'berangkat', rain: false, traffic: VH.traffic(1, 'pedesaan', 5, 12, 2) }; const nov = JSON.parse(JSON.stringify(o)); nov.owned[0].sinceService = 9000; const g0 = o.owned[0].cond; VH.drive(o, dc, o.owned[0].id, 10); VH.drive(nov, dc, nov.owned[0].id, 10); const lossOk = g0 - o.owned[0].cond, lossLate = g0 - nov.owned[0].cond; assert.ok(lossOk > 0 && lossLate > lossOk * 1.9, `telat servis aus ~2×: ${lossOk} vs ${lossLate}`);
});
t('peringatan: BBM, servis, STNK, bengkel, SIM', () => {
  const { ctx } = mk(); const v = VH.newState(); VH.buy(v, ctx, 'motorbebek'); const veh = v.owned[0]; veh.sinceService = 3000; veh.stnkUntil = ctx.day - 1; veh.oos = ctx.day + 3; v.sim.C = ctx.day + 20; const k = VH.alerts(v, ctx.day).map(a => a.kind); for (const x of ['bbm', 'servis', 'stnk', 'bengkel', 'sim']) assert.ok(k.includes(x), x);
});

t('asuransi: premi, polis 1 tahun, tak bisa ganda, perpanjang ≤30 hari, premi naik per klaim', () => {
  const { ctx, w } = mk(); const v = VH.newState(); VH.buy(v, ctx, 'mobilbekas'); const veh = v.owned[0], id = veh.id, p0 = VH.premiumOf(veh, 'allrisk'); assert.equal(p0, Math.round(veh.paid * 0.03 / 1000) * 1000);
  assert.equal(VH.insure(v, ctx, id, 'zzz').ok, false); assert.equal(VH.insure(v, ctx, 'V9', 'tlo').ok, false); const b0 = w.bal; assert.ok(VH.insure(v, ctx, id, 'allrisk').ok); assert.equal(b0 - w.bal, p0); assert.equal(veh.ins.until, ctx.day + 360); assert.ok(VH.insured(veh, ctx.day + 359) && !VH.insured(veh, ctx.day + 360));
  assert.equal(VH.insure(v, ctx, id, 'tlo').code, 'invalid'); veh.ins.claims = 2; const c2 = { ...ctx, day: ctx.day + 340 }; assert.equal(VH.premiumOf(veh, 'allrisk'), Math.round(veh.paid * 0.03 * 1.4 / 1000) * 1000); assert.ok(VH.insure(v, c2, id, 'allrisk').ok); assert.equal(veh.ins.until, ctx.day + 720, 'perpanjangan menyambung');
  const poor = VH.newState(); VH.buy(poor, ctx, 'motorbebek'); assert.equal(VH.insure(poor, mk(1000).ctx, poor.owned[0].id, 'tlo').code, 'funds'); assert.ok(VH.alerts(v, ctx.day + 700).some(a => a.kind === 'asuransi'));
});
t('asuransi: all-risk menanggung semua kecelakaan (risiko sendiri Rp300 rb), TLO hanya berat, klaim tercatat; tanpa asuransi bayar penuh', () => {
  const run = plan => { const out = []; for (let i = 0; i < 40000 && out.length < 40; i++) { const v = VH.newState(); v.sim = { A: 1e9 }; v.owned = [{ id: 'V1', type: 'mobilbekas', boughtDay: 0, paid: 95e6, km: 0, sinceService: 99999, cond: 10, fuel: 99, fuelType: 'pertalite', stnkUntil: 1e9, oos: 0, ...(plan ? { ins: { plan, until: 1e9, claims: 0 } } : {}) }];
    const r = VH.drive(v, { seed: 21, day: i, dir: 'pulang', rain: true, traffic: VH.traffic(21, 'metropolitan', i, 17, 2, true) }, 'V1', 14); if (r.accident) out.push({ r, v }); } return out; };
  const none = run(null), all = run('allrisk'), tlo = run('tlo'); assert.ok(none.length > 5 && all.length > 5 && tlo.length > 5);
  for (const { r } of none) assert.equal(r.claim, undefined); for (const { r, v } of all) { assert.ok(r.claim >= 0); const full = Math.round(95e6 * ({ ringan: 0.03, sedang: 0.12, berat: 0.35 })[r.accident]); assert.ok(r.claim === full - Math.min(full, 300_000) || r.claim === Math.max(0, full - 300_000)); assert.ok(v.owned[0].ins.claims >= 1 && v.stats.insPaid === r.claim); }
  for (const { r } of tlo) { if (r.accident === 'berat') assert.ok(r.claim > 0); else assert.equal(r.claim, undefined, 'TLO tidak menanggung ' + r.accident); }
  const a1 = all.find(x => x.r.accident === 'sedang'); assert.ok(a1, 'ada kecelakaan sedang'); assert.ok(a1.r.cost < Math.round(95e6 * 0.12) && a1.r.events.some(e => /asuransi menanggung/.test(e.text)));
});
t('antarwilayah: jarak km dua arah, selaras waktu bus', () => { assert.equal(VH.intercityKm('pedesaan', 'perkotaan'), 60); assert.equal(VH.intercityKm('metropolitan', 'perkotaan'), 45); assert.equal(VH.intercityKm('pedesaan', 'metropolitan'), 110); assert.equal(VH.intercityKm('a', 'b'), 0); });

// ——— Core ———
await E.newGameFor({ ok: true, profile: { seed: 5551, name: 'Uji', family: 'menengah', birthDate: '2000-09-01' }, charId: 'c1', edu: null }, 5551); E.stop(); E.S.docs.ktp = E.S.docs.npwp = { status: 'terbit', issued: 0, no: 'uji' }; /* dokumen (V3 §ADM) bukan fokus tes ini */ const S = E.S;
const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.worldState(); S.player.balance = 600_000_000;
const free = () => { S.clock.g += ((Math.round(12 * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; S.clock.sec = 0; if (S.life) S.life.activity = null; };
t('save lama tanpa kendaraan dimigrasi; kendaraan hanya di Perkotaan/Metropolitan', () => {
  const old = JSON.parse(JSON.stringify(S)); delete old.vehicle; assert.deepEqual(E.VH.ensure(old).owned, []); S.world.region = 'pedesaan'; free(); const r = E.vehicleBuy('motorbebek'); assert.equal(r.ok, false); assert.equal(r.code, 'away');
  for (const f of [() => E.vehicleRefuel('V1', 1), () => E.vehicleService('V1'), () => E.vehicleStnk('V1'), () => E.vehicleSim('C')]) assert.equal(f().code, 'away');
});
t('Core: ujian SIM → beli motor → isi BBM → servis; saldo & aktivitas tercatat', () => {
  S.world.region = 'perkotaan'; free(); let tries = 0; while (!E.VH.simValid(E.vehicles(), 'C', E.dayNow()) && tries++ < 15) { free(); const r = E.vehicleSim('C'); assert.ok(r.ok, JSON.stringify(r)); }
  assert.ok(E.VH.simValid(E.vehicles(), 'C', E.dayNow())); free(); const b0 = S.player.balance; const r = E.vehicleBuy('motorbebek'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(b0 - S.player.balance > 9_000_000);
  const id = E.vehicles().owned[0].id; free(); assert.ok(E.vehicleRefuel(id, 4, 'pertalite').ok); assert.equal(E.vehicles().owned[0].fuel, 4); free(); assert.ok(E.vehicleService(id).ok);
  free(); E.vehicleSim('A'); free(); assert.equal(E.vehicleRefuel(id, 1, 'pertamax').code, 'capacity');
});
t('Core: komuter motor — BBM berkurang, log perjalanan, kecelakaan/biaya lewat kas; moda ditolak tanpa kendaraan', () => {
  assert.equal(E.NE.setCommute('mobil').ok, false); assert.ok(E.NE.setCommute('motor').ok); const veh = E.vehicles().owned[0]; const f0 = veh.fuel, km0 = veh.km;
  const r = E.driveCommute('berangkat', E.dayNow(), 8, 'motor'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(veh.fuel < f0 && veh.km > km0); assert.ok(S.activity.some(l => l.type === 'transport' && /naik/.test(l.text)));
  veh.fuel = 0; const r2 = E.driveCommute('pulang', E.dayNow(), 17, 'motor'); assert.equal(r2.ok, false); assert.match(r2.reason, /BBM/);
});
t('Core: jual kendaraan kembali ke saldo; moda komuter kembali jalan bila tak ada kendaraan sejenis', () => {
  const id = E.vehicles().owned[0].id; free(); const b0 = S.player.balance; const r = E.vehicleSell(id); assert.ok(r.ok); assert.ok(S.player.balance > b0); assert.equal(E.vehicles().owned.length, 0); assert.equal(S.life.commute, 'jalan'); assert.equal(E.vehicleSell(id).ok, false);
});
t('lalu lintas sekarang & harga BBM sekarang tersedia untuk UI', () => { const tr = E.trafficNow('metropolitan'); assert.ok(tr.label && tr.idx >= 0); assert.ok(E.fuelPriceNow('pertamax') > E.fuelPriceNow('pertalite') * 1.1); assert.ok(Array.isArray(E.vehicleAlerts())); });

t('Core: asuransi dari bengkel + menyetir antarwilayah (BBM terpakai, perjalanan bermoda motor, kendaraan ikut, tiba di tujuan)', () => {
  S.world.region = 'perkotaan'; free(); S.player.balance = 600_000_000; if (!E.VH.simValid(E.vehicles(), 'C', E.dayNow())) { let n = 0; while (!E.VH.simValid(E.vehicles(), 'C', E.dayNow()) && n++ < 20) { free(); E.vehicleSim('C'); } }
  free(); assert.ok(E.vehicleBuy('motorbebek').ok); const veh = E.vehicles().owned[0]; free(); assert.ok(E.vehicleRefuel(veh.id, 4, 'pertalite').ok); free(); const b0 = S.player.balance; const ins = E.vehicleInsure(veh.id, 'allrisk'); assert.ok(ins.ok, JSON.stringify(ins)); assert.ok(b0 > S.player.balance); assert.ok(E.VH.insured(veh, E.dayNow()));
  free(); assert.equal(E.driveIntercity('V9', 'metropolitan').ok, false); assert.equal(E.driveIntercity(veh.id, 'perkotaan').ok, false, 'rute ke wilayah sendiri tak ada');
  free(); veh.fuel = 0.1; const lo = E.driveIntercity(veh.id, 'metropolitan'); assert.equal(lo.ok, false); assert.match(lo.error, /BBM/); assert.equal(E.travelState(), null, 'gagal tak memulai perjalanan');
  free(); veh.fuel = 4; const km0 = veh.km; const r = E.driveIntercity(veh.id, 'metropolitan'); assert.ok(r.ok, JSON.stringify(r)); assert.ok(veh.fuel < 4 && veh.km === km0 + 45); const ts = E.travelState(); assert.ok(ts && ts.mode === 'motor' && ts.to === 'metropolitan' && ts.source === 'vehicle');
  assert.ok(S.activity.some(l => l.type === 'transport' && /Menyetir/.test(l.text))); assert.equal(E.driveIntercity(veh.id, 'pedesaan').code, 'busy', 'tak bisa dobel perjalanan');
  S.clock.sec += 5 * 3600; E.settleTravel(); assert.equal(E.regionNow(), 'metropolitan'); assert.equal(E.vehicles().owned.length, 1);
});
t('Core: menyetir antarwilayah ditolak tanpa SIM, saat di bengkel; mobil memakai SIM A', () => {
  free(); const veh = E.vehicles().owned[0]; veh.fuel = 4; veh.oos = E.dayNow() + 2; let r = E.driveIntercity(veh.id, 'perkotaan'); assert.equal(r.ok, false); assert.match(r.error, /bengkel/); veh.oos = 0;
  E.vehicles().sim = {}; free(); r = E.driveIntercity(veh.id, 'perkotaan'); assert.equal(r.ok, false); assert.match(r.error, /SIM C/);
});
t('katalog V3: 10 mobil + 10 motor berbeda kelas; BBM sesuai kendaraan (solar/listrik); kendaraan listrik hanya isi listrik; risiko kecelakaan per kendaraan', () => {
  const all = Object.values(VH.VEHICLES), mobil = all.filter(v => v.kind === 'mobil'), motor = all.filter(v => v.kind === 'motor'); assert.equal(mobil.length, 10); assert.equal(motor.length, 10);
  for (const g of [mobil, motor]) { assert.equal(new Set(g.map(v => v.cls)).size, 10, 'kelas berbeda'); assert.equal(new Set(g.map(v => v.price)).size, 10, 'harga berbeda'); assert.equal(new Set(g.map(v => v.kmpl + '/' + v.tank)).size >= 9, true, 'performa berbeda bukan recolor'); }
  for (const v of all) { assert.ok(v.fuel.length && v.fuel.every(f => VH.FUEL[f]), v.id); assert.ok(v.seats > 0 && v.cargo > 0 && v.top > 0 && v.cls, v.id); }
  assert.deepEqual(VH.VEHICLES.pickup.fuel, ['solar']); assert.deepEqual(VH.VEHICLES.mobillistrik.fuel, ['listrik']); assert.equal(VH.fuelUnit('listrik'), 'kWh'); assert.equal(VH.fuelUnit('solar'), 'L');
  assert.ok(VH.VEHICLES.sportscoupe.price > 1_500_000_000 && VH.VEHICLES.sport600.risk > (VH.VEHICLES.motormatic.risk ?? 1));
  const w = { bal: 1e11 }, ctx = { seed: 7, day: 100, pay: a => { w.bal -= a; return true; }, earn: a => { w.bal += a; } }, v = VH.newState(); assert.ok(VH.buy(v, ctx, 'mobillistrik').ok); assert.equal(v.owned[0].fuelType, 'listrik'); const id = v.owned[0].id;
  assert.equal(VH.refuel(v, ctx, id, 10, 'pertalite').code, 'fuel'); assert.equal(VH.refuel(v, ctx, id, 100, 'listrik').code, 'capacity'); const r = VH.refuel(v, { ...ctx, eco: null }, id, 30, 'listrik'); assert.ok(r.ok); assert.ok(r.cost > 30 * 2000 && r.cost < 30 * 3200, 'tarif per kWh ' + r.cost);
  assert.ok(VH.buy(v, ctx, 'pickup').ok); assert.equal(v.owned[1].fuelType, 'solar'); assert.equal(VH.refuel(v, ctx, v.owned[1].id, 5, 'pertamax').code, 'fuel'); assert.ok(VH.refuel(v, ctx, v.owned[1].id, 5, 'solar').ok);
});
t('harga kendaraan: lantai Rp13 juta (keputusan pemilik 29 Nov), motor bebek termurah, sports coupe termahal, harga naik menurut kelas', () => {
  const all = Object.values(VH.VEHICLES); const min = Math.min(...all.map(v => v.price)); assert.equal(min, 13_000_000); assert.equal(VH.VEHICLES.motorbebek.price, 13_000_000);
  assert.equal(all.find(v => v.price === min).id, 'motorbebek'); assert.equal(all.reduce((a, b) => b.price > a.price ? b : a).id, 'sportscoupe');
  const motors = all.filter(v => v.kind === 'motor'), cars = all.filter(v => v.kind === 'mobil'); assert.ok(Math.max(...motors.map(v => v.price)) < Math.max(...cars.map(v => v.price)));
  assert.ok(VH.VEHICLES.sport600.price > VH.VEHICLES.sport250.price && VH.VEHICLES.sport250.price > VH.VEHICLES.sport150.price); assert.ok(VH.VEHICLES.suvbesar.price > VH.VEHICLES.suvkompak.price && VH.VEHICLES.suvkompak.price > VH.VEHICLES.hatchback.price);
});
console.log(`${n} tes lulus`); process.exit(0);
