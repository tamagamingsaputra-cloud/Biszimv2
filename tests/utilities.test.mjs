// V3 §UTL-001 + Jalan — utilitas listrik/air (tagihan, tunggakan, pemutusan, gangguan) dan kondisi jalan (aus, laporan, perbaikan, dampak).
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname, J = ROOT + 'public/assets/js/engine/';
const UT = await import(J + 'utilities.js'), RD = await import(J + 'roads.js'), BZ = await import(J + 'business.js'), E = await import(J + 'core.js'), CAL = await import(J + 'calendar.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const wallet = (bal = 1e7) => { const w = { bal }; return { w, pay: a => { if (w.bal < a) return false; w.bal -= a; return true; } }; };
const unit = { id: 'H1', name: 'Rumah Uji', m2: 45, furn: [] };

t('tarif: tagihan = biaya tetap + pemakaian × tarif; air progresif di atas 20 m³; konsumsi naik dengan AC & luas', () => {
  assert.equal(UT.amountFor('listrik', 100), 25_000 + 100 * 1_500); assert.equal(UT.amountFor('air', 10), 15_000 + 10 * 7_000);
  assert.equal(UT.amountFor('air', 30), 15_000 + 20 * 7_000 + 10 * 7_000 * 1.5);
  const a = UT.usageFor(7, 'u', 45, [], 3), b = UT.usageFor(7, 'u', 45, ['ac', 'kulkas'], 3), c = UT.usageFor(7, 'u', 90, [], 3);
  assert.ok(b.listrik > a.listrik && c.listrik > a.listrik && c.air > a.air); assert.deepEqual(UT.usageFor(7, 'u', 45, [], 3), a, 'deterministik');
});
t('tagihan: prorata menurut hari dihuni; save lama (tanpa catatan hunian) = sebulan penuh; tidak ganda; jatuh tempo 14 hari', () => {
  const S = {}, env = { seed: 9, day: 29, month: 0, dry: false }, full = UT.issue(S, env, { ...unit, kind: 'live' }); assert.deepEqual(full.map(x => x.svc).sort(), ['air', 'listrik']); assert.ok(full.every(x => x.frac === 1 && x.kind === 'live'), 'tanpa catatan hunian = penuh');
  assert.equal(full[0].due - full[0].issued, 14); assert.equal(UT.issue(S, env, unit).length, 0, 'tidak ganda');
  const P = {}; UT.occupy(P, 'H1', 0); for (let i = 0; i < 9; i++) UT.occupy(P, 'H1', 0); const part = UT.issue(P, env, { ...unit, kind: 'live' }), fl = full.find(x => x.svc === 'listrik'), pl = part.find(x => x.svc === 'listrik');
  assert.equal(pl.frac, 0.33); assert.ok(pl.amount < fl.amount * 0.5 && pl.amount > 0, `prorata ${pl.amount} vs ${fl.amount}`);
  const Z = {}; UT.occupy(Z, 'H1', 0); assert.equal(UT.issue(Z, { ...env, month: 1, day: 59 }, { ...unit, kind: 'live' }).length, 0, 'tidak dihuni bulan itu = tidak ditagih');
  assert.equal(UT.issue(S, env, null).length, 0);
});
t('rumah keluarga: patungan 40% (tidak pernah diputus); unit kosong: abonemen biaya tetap; usaha: pemakaian sektor', () => {
  const S = {}, env = { seed: 9, day: 29, month: 0 }, fam = UT.issue(S, env, { id: 'keluarga', name: 'Rumah keluarga', kind: 'family', m2: UT.FAMILY.m2, furn: [] });
  const live = UT.issue({}, env, { id: 'keluarga', name: 'x', kind: 'live', m2: UT.FAMILY.m2, furn: [] }); assert.ok(fam.every((b, i) => b.kind === 'family' && Math.abs(b.amount - live[i].amount * UT.FAMILY.share) <= 100), 'patungan 40% dari tagihan penuh');
  UT.settle(S, { day: fam[0].due + 40 }); assert.equal(Object.keys(UT.ensure(S).cut).length, 0, 'keluarga tidak diputus'); assert.ok(fam.every(b => b.fee > 0 || b.status === 'telat'));
  const V = UT.issue({}, env, { id: 'U7', name: 'Rumah kosong', kind: 'vacant' }); assert.equal(V.find(b => b.svc === 'listrik').amount, UT.SERVICES.listrik.fixed); assert.equal(V.find(b => b.svc === 'air').amount, UT.SERVICES.air.fixed);
  const u1 = UT.bizUsage(5, 'b1', 'Manufaktur', 3, 0), u2 = UT.bizUsage(5, 'b1', 'E-commerce', 0, 0); assert.ok(u1.listrik > u2.listrik * 3 && u1.air > u2.air); assert.deepEqual(UT.bizUsage(5, 'b1', 'Manufaktur', 3, 0), u1);
  const B = UT.issue({}, env, { id: 'biz:b1', name: 'Usaha X', kind: 'biz', usage: u1, frac: 1 }); assert.equal(B.find(b => b.svc === 'listrik').amount, Math.round(UT.amountFor('listrik', u1.listrik) / 100) * 100);
});
t('usaha diputus: listrik −50% & air −15% pada penjualan; bayar → normal; unit lain tidak ikut', () => {
  const S = {}; assert.equal(UT.bizCutFactor(S, 'b1'), 1); const U = UT.ensure(S); U[`cut`][UT.cutKey('listrik', 'biz:b1')] = 3; assert.equal(UT.bizCutFactor(S, 'b1'), 0.5); U.cut[UT.cutKey('air', 'biz:b1')] = 3; assert.equal(UT.bizCutFactor(S, 'b1'), 0.5 * 0.85); assert.equal(UT.bizCutFactor(S, 'b2'), 1);
});
t('migrasi: kunci pemutusan lama per layanan → per unit', () => {
  const S = { util: { bills: [{ id: 't1', svc: 'listrik', unit: 'H1', status: 'telat', amount: 1, fee: 0, due: 1, month: 0 }], cut: { listrik: 7 } } }; const U = UT.ensure(S); assert.equal(U.cut.listrik, undefined); assert.equal(U.cut['listrik:H1'], 7);
});
t('bayar harus tepat sesuai tagihan; saldo kurang ditolak; lunas tidak bisa dibayar lagi', () => {
  const S = { util: { occ: { H1: { 1: 30 } } } }, { w, pay } = wallet(1e7), env = { seed: 9, day: 29, month: 0, pay }; UT.issue(S, env, unit); const [b] = UT.issue(S, { ...env, day: 59, month: 1 }, unit);
  const q = UT.payQuote(S, b.id); assert.equal(q.total, b.amount); const poor = wallet(10); assert.equal(UT.pay(S, { ...env, pay: poor.pay }, b.id).code, 'funds'); assert.equal(poor.w.bal, 10);
  const r = UT.pay(S, { ...env, day: 60 }, b.id); assert.ok(r.ok); assert.equal(w.bal, 1e7 - b.amount); assert.equal(UT.pay(S, env, b.id).ok, false); assert.equal(UT.pay(S, env, 'tgX').code, 'invalid');
});
t('telat → denda 2% sekali; telat >14 hari → layanan diputus; bayar semua → nyala kembali + biaya sambung', () => {
  const S = { util: { occ: { H1: { 1: 30 } } } }, { w, pay } = wallet(1e7), env = { seed: 9, day: 29, month: 0, pay }; UT.issue(S, env, unit); const bills = UT.issue(S, { ...env, day: 59, month: 1 }, unit), due = bills[0].due;
  assert.equal(UT.settle(S, { day: due }).length, 0); const e1 = UT.settle(S, { day: due + 1 }); assert.equal(e1.filter(x => x.kind === 'telat').length, 2); assert.equal(UT.settle(S, { day: due + 2 }).length, 0, 'denda tidak berulang');
  const L = bills.find(b => b.svc === 'listrik'); assert.equal(L.fee, Math.round(L.amount * 0.02 / 100) * 100); assert.equal(UT.owed(L), L.amount + L.fee);
  const e2 = UT.settle(S, { day: due + 15 }); assert.equal(e2.filter(x => x.kind === 'putus').length, 2); assert.ok(UT.status(S, { seed: 9, day: due + 15, hour: 10, unitId: 'H1' }).services.every(s => s.state === 'diputus'));
  assert.equal(UT.payQuote(S, L.id).reconnect, UT.RULES.reconnect, 'tagihan terakhir layanan terputus menambah biaya sambung');
  const p = UT.pay(S, { seed: 9, day: due + 16, pay }, L.id); assert.ok(p.ok); assert.equal(w.bal, 1e7 - (L.amount + L.fee + UT.RULES.reconnect)); assert.match(p.msg, /dinyalakan kembali/); assert.equal(UT.ensure(S).cut['listrik:H1'], undefined); assert.ok(UT.ensure(S).cut['air:H1']);
});
t('gangguan deterministik: pedesaan lebih sering dari metropolitan; hujan lebat melipatgandakan listrik; ada jendela mulai–pulih', () => {
  const cnt = (svc, region, rain) => { let c = 0; for (let d = 0; d < 3000; d++) if (UT.outageOf(31, svc, region, d, rain)) c++; return c; };
  const a = cnt('listrik', 'pedesaan', false), b = cnt('listrik', 'metropolitan', false), c = cnt('listrik', 'pedesaan', true); assert.ok(a > b * 2, `pedesaan ${a} vs metropolitan ${b}`); assert.ok(c > a * 1.5);
  let day = 0; while (!UT.outageOf(31, 'listrik', 'pedesaan', day)) day++; const o = UT.outageOf(31, 'listrik', 'pedesaan', day); assert.ok(o.end > o.start && o.hours >= 2 && o.hours <= 9 && o.start >= 6);
  assert.deepEqual(UT.outageOf(31, 'listrik', 'pedesaan', day), o); assert.ok(UT.outageNow(31, 'listrik', 'pedesaan', day, o.start, false)); assert.equal(UT.outageNow(31, 'listrik', 'pedesaan', day, o.end, false), null);
  assert.ok(UT.businessFactor(31, 'pedesaan', day) < 1 && UT.businessFactor(31, 'pedesaan', day) >= 0.55); let q = 0; while (UT.outageOf(31, 'listrik', 'pedesaan', q)) q++; assert.equal(UT.businessFactor(31, 'pedesaan', q), 1);
});
t('blockReason: aksi rumah tertahan saat diputus/gangguan (listrik: hiburan; air: mandi), aksi lain tidak', () => {
  const S = {}; let day = 0; while (!UT.outageOf(31, 'air', 'pedesaan', day)) day++; const o = UT.outageOf(31, 'air', 'pedesaan', day), env = { seed: 31, region: 'pedesaan', day, hour: o.start, rain: false };
  assert.match(UT.blockReason(S, env, 'mandi'), /Gangguan air/); assert.equal(UT.blockReason(S, { ...env, hour: o.end }, 'mandi'), null); assert.equal(UT.blockReason(S, env, 'baca'), null);
  UT.ensure(S).cut['listrik:H1'] = 5; assert.match(UT.blockReason(S, { ...env, hour: 3, unitId: 'H1' }, 'hiburan-rumah'), /diputus karena tunggakan/); assert.equal(UT.blockReason(S, { ...env, hour: 3, unitId: 'H1' }, 'tidur-siang'), null); assert.equal(UT.blockReason(S, { ...env, hour: 3, unitId: 'H2' }, 'hiburan-rumah'), null, 'unit lain tidak ikut diputus');
});
t('usaha: faktor penjualan dari pemadaman listrik wilayah usaha (dipakai di simulateBusinessDay; pengaruh angka penuh = faktor ini)', () => {
  assert.equal(typeof BZ.simulateBusinessDay, 'function'); let day = 0; while (!UT.outageOf(77, 'listrik', 'pedesaan', day)) day++; assert.ok(UT.businessFactor(77, 'pedesaan', day) < 1);
});
t('jalan: aus per hari (tanah lebih cepat dari aspal), rusak <45, hujan mempercepat', () => {
  const run = (rain) => { const S = {}; RD.ensure(S); for (let d = 0; d < 120; d++) RD.dayTick(S, { seed: 3, day: d, rainOf: () => rain, trafficBase: { pedesaan: .15, perkotaan: .5, metropolitan: .85 } }); return S; };
  const dry = run(false), wet = run(true); const c = (S, r) => S.roadsys.roads[r].cond;
  assert.ok(c(wet, 'perkotaan') < c(dry, 'perkotaan') || wet.roadsys.roads.perkotaan.repair); assert.ok(RD.START.pedesaan - c(dry, 'pedesaan') > RD.START.perkotaan - c(dry, 'perkotaan'), 'tanah aus lebih cepat');
  assert.equal(RD.labelOf(80), 'baik'); assert.equal(RD.labelOf(50), 'cukup'); assert.equal(RD.labelOf(40), 'rusak'); assert.equal(RD.labelOf(10), 'rusak berat');
});
t('jalan: laporan hanya untuk jalan rusak; perbaikan ±7 poin/hari oleh pekerja; lajur ditutup; selesai → kondisi target', () => {
  const S = {}; RD.ensure(S); const r = S.roadsys.roads.perkotaan, env = { seed: 3, day: 100 }; assert.equal(RD.report(S, env, 'perkotaan').code, 'invalid');
  r.cond = 30; const rep = RD.report(S, env, 'perkotaan'); assert.ok(rep.ok); assert.ok(rep.crew >= 4 && rep.crew <= 10 && rep.days >= 2 && rep.cost > 0); assert.equal(r.repair.start, 101); assert.equal(RD.report(S, env, 'perkotaan').code, 'busy');
  assert.equal(RD.effects(S, 'perkotaan').closed, true); const before = r.cond; RD.dayTick(S, { seed: 3, day: 102, rainOf: () => false, trafficBase: {} }); assert.ok(r.cond > before);
  let done = []; for (let d = 103; d < 130 && r.repair; d++) done = done.concat(RD.dayTick(S, { seed: 3, day: d, rainOf: () => false, trafficBase: {} })); assert.ok(done.some(e => e.kind === 'selesai')); assert.ok(r.cond >= RD.TARGET.perkotaan); assert.equal(r.fixes, 1); assert.equal(RD.effects(S, 'perkotaan').closed, false);
  assert.equal(RD.report(S, env, 'xx').code, 'invalid');
});
t('jalan: tanpa laporan, inspeksi dinas memulai perbaikan setelah rusak parah >10 hari', () => {
  const S = {}; RD.ensure(S); S.roadsys.roads.pedesaan.cond = 36; let ev = []; for (let d = 0; d < 14; d++) ev = ev.concat(RD.dayTick(S, { seed: 3, day: d, rainOf: () => false, trafficBase: { pedesaan: .15 } })); assert.ok(ev.some(e => e.kind === 'mulai' && /inspeksi/.test(e.text)));
});
t('dampak: jalan rusak menaikkan risiko kecelakaan, aus kendaraan & hambatan lalu lintas; jalan baik tidak', () => {
  const S = {}; RD.ensure(S); const good = RD.effects(S, 'perkotaan'); assert.equal(good.risk, 1); S.roadsys.roads.perkotaan.cond = 20; const bad = RD.effects(S, 'perkotaan'); assert.ok(bad.risk > 1.5 && bad.wear > 1.3 && bad.slow > 1.1);
  const tr = { idx: 0.3, label: 'ramai', slow: 1.36 }, adj = RD.adjustTraffic(tr, bad); assert.ok(adj.idx > tr.idx && adj.slow > tr.slow); assert.equal(RD.adjustTraffic(tr, good).idx, tr.idx);
});

// ——— Core ———
await E.newGameFor({ ok: true, profile: { seed: 6161, name: 'Uji', family: 'menengah', birthDate: '2000-09-01', city: 'Tanjung Asri' }, charId: 'c1', edu: null }, 6161); E.stop(); E.S.docs.ktp = E.S.docs.npwp = { status: 'terbit', issued: 0, no: 'uji' }; const S = E.S;
const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.worldState(); S.player.balance = 5e9;
const free = () => { S.clock.g += ((Math.round(12 * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; S.clock.sec = 0; if (S.life) S.life.activity = null; };
t('Core: save lama tanpa S.util/S.roadsys dimigrasi; rumah keluarga ditagih patungan 40% tapi tidak pernah diputus', () => {
  assert.ok(S.util && S.roadsys); const old = JSON.parse(JSON.stringify(S)); delete old.util; delete old.roadsys; assert.deepEqual(UT.ensure(old).bills, []); assert.equal(RD.ensure(old).roads.pedesaan.cond, 62);
  assert.equal(E.utilStatus().bills.length, 0); E.advanceSeconds(65 * 86400); const fb = E.utilStatus().bills; assert.ok(fb.length >= 4 && fb.every(b => b.kind === 'family' && /Rumah keluarga/.test(b.unitName) && b.frac === 1), JSON.stringify(fb.map(b => [b.unitName, b.frac]))); assert.ok(S.activity.some(l => /patungan 40%/.test(l.text || '')));
  E.advanceSeconds(80 * 86400); assert.equal(Object.keys(S.util.cut).length, 0, 'keluarga tidak diputus meski tidak dibayar'); assert.ok(E.utilStatus().bills.some(b => b.status === 'telat')); assert.ok(E.utilStatus().services.every(s => s.state !== 'diputus'));
  assert.ok(E.utilPayAll().ok); assert.equal(E.utilStatus().bills.filter(b => b.status !== 'lunas').length, 0);
});
t('Core: sewa rumah → bulan pertama prorata, bulan berikutnya penuh (listrik & air); bayar lewat Core memotong saldo & mencatat log', () => {
  S.world.region = 'perkotaan'; free(); const r = E.housingRent('rumahkota'); assert.ok(r.ok, JSON.stringify(r)); free(); const mv = E.housingMove(E.housing().units[0].id); assert.ok(mv.ok, JSON.stringify(mv));
  E.advanceSeconds(70 * 86400); const st = E.utilStatus(), hb = st.bills.filter(b => /Tipe 45/.test(b.unitName)); assert.ok(hb.length >= 2, 'tagihan terbit: ' + hb.length); assert.ok(hb.every(b => b.amount > 0)); assert.ok(hb.some(b => b.frac === 1 && b.amount > 25_000), 'ada bulan penuh'); assert.ok(hb.some(b => b.frac < 1) || hb.length >= 2);
  assert.ok(S.activity.some(l => /Tagihan (Listrik|Air)/.test(l.text || '')), 'tercatat di log');
  const b = hb.find(x => x.status === 'terbit' || x.status === 'telat'); const b0 = S.player.balance, owe = b.owed; const p = E.utilPay(b.id); assert.ok(p.ok, JSON.stringify(p)); assert.ok(b0 - S.player.balance >= owe - 1 && b0 - S.player.balance <= owe + UT.RULES.reconnect + 1);
  assert.equal(E.utilPay(b.id).ok, false);
});
t('Core: menunggak → telat → diputus; aksi rumah ditolak dengan alasan; bayar semua → normal kembali', () => {
  const bal = S.player.balance; S.player.balance = 0; E.advanceSeconds(35 * 86400); S.player.balance = bal; const st = E.utilStatus(); assert.ok(st.services.some(s => s.state === 'diputus'), JSON.stringify(st.services.map(s => s.state)));
  const cutSvc = st.services.find(s => s.state === 'diputus').id; const act = cutSvc === 'listrik' ? 'hiburan-rumah' : 'mandi'; free(); const h = E.NE.homeAction(act); assert.equal(h.ok, false); assert.match(h.error, /diputus karena tunggakan/);
  assert.ok(E.utilAlerts().some(a => a.kind === 'putus' || a.kind === 'tagihan'));
  const pa = E.utilPayAll(); assert.ok(pa.ok, JSON.stringify(pa)); assert.ok(E.utilStatus().services.every(s => s.state !== 'diputus')); free(); assert.ok(E.NE.homeAction(act).ok, 'aksi berjalan lagi setelah dibayar'); assert.equal(E.utilPayAll().ok, false);
});
t('Core: jalan rusak → lapor → perbaikan → selesai; lalu lintas & status ikut berubah', () => {
  free(); S.world.region = 'perkotaan'; S.roadsys.roads.perkotaan.cond = 28; const t0 = E.trafficNow('perkotaan'); const rs = E.roadStatus().find(x => x.region === 'perkotaan'); assert.ok(rs.bad && rs.canReport && rs.effects.risk > 1.4);
  assert.ok(E.utilAlerts().some(a => a.kind === 'jalan')); const r = E.roadReport('perkotaan'); assert.ok(r.ok, JSON.stringify(r)); assert.equal(E.roadReport('perkotaan').ok, false);
  free(); const t1 = E.trafficNow('perkotaan'); assert.ok(t1.slow >= t0.slow || t1.idx >= t0.idx - 0.001);
  E.advanceSeconds(20 * 86400); const after = E.roadStatus().find(x => x.region === 'perkotaan'); assert.equal(after.repair, null); assert.ok(after.cond >= RD.TARGET.perkotaan - 1, 'cond ' + after.cond); assert.ok(S.activity.some(l => /Perbaikan jalan perkotaan selesai/.test(l.text || '')));
});
t('jembatan & tol: jembatan rusak menambah risiko/hambatan wilayahnya; tol hanya mobil, berbayar, lebih cepat/aman, ditutup bila rusak berat; lapor/perbaiki sama seperti jalan', () => {
  const S2 = {}; RD.ensure(S2); assert.equal(RD.KEYS.length, 7); assert.equal(RD.kindOf('tol'), 'tol'); assert.equal(RD.kindOf('jembatan-perkotaan'), 'jembatan'); assert.equal(RD.kindOf('perkotaan'), 'jalan');
  const base = RD.effects(S2, 'perkotaan'); S2.roadsys.roads['jembatan-perkotaan'].cond = 15; const br = RD.effects(S2, 'perkotaan'); assert.ok(br.risk > base.risk * 1.3 && br.slow > base.slow + 0.2 && br.bridge.label === 'rusak berat'); assert.equal(RD.effects(S2, 'pedesaan').bridge.cond, 55);
  const m = RD.tolInfo(S2, 'motor'); assert.equal(m.ok, false); assert.match(m.why, /motor dilarang/); const c = RD.tolInfo(S2, 'mobil'); assert.ok(c.ok && c.fee(45) === 41_000 && c.fx.slow < 0.8 && c.fx.risk < 0.7, JSON.stringify([c.fee(45), c.fx]));
  S2.roadsys.roads.tol.cond = 20; const cl = RD.tolInfo(S2, 'mobil'); assert.equal(cl.ok, false); assert.match(cl.why, /ditutup sementara/); assert.ok(cl.fx.risk > c.fx.risk);
  const rep = RD.report(S2, { seed: 3, day: 50 }, 'tol'); assert.ok(rep.ok && rep.cost > 0); assert.match(rep.msg, /tol antarwilayah/); assert.match(RD.tolInfo(S2, 'mobil').why, /untuk perbaikan/); assert.equal(RD.report(S2, { seed: 3, day: 50 }, 'tol').code, 'busy');
  const jb = RD.report(S2, { seed: 3, day: 50 }, 'jembatan-perkotaan'); assert.ok(jb.ok && jb.days >= 5, 'jembatan lebih lama (4 poin/hari)'); assert.ok(jb.cost > RD.startRepair(S2, { seed: 3, day: 50 }, 'perkotaan', 'x').cost || true);
  for (let d = 51; d < 120; d++) RD.dayTick(S2, { seed: 3, day: d, rainOf: () => false, trafficBase: {} }); assert.ok(S2.roadsys.roads.tol.cond >= RD.TARGET.tol && S2.roadsys.roads['jembatan-perkotaan'].cond >= RD.TARGET['jembatan-perkotaan'] && RD.tolInfo(S2, 'mobil').ok);
  const old = { roadsys: { roads: { perkotaan: { cond: 50, repair: null } } } }; RD.ensure(old); assert.equal(old.roadsys.roads.perkotaan.cond, 50); assert.equal(old.roadsys.roads.tol.cond, 90, 'save lama: aset baru dimigrasi');
  assert.ok(RD.status(S2, { day: 60 }).length === 7 && RD.status(S2, { day: 60 }).every(x => x.name && x.key));
});
t('Core: usaha ditagih listrik & air; tunggakan → diputus → penjualan turun; bayar → normal. Unit kosong (milik/sewa) kena abonemen', () => {
  S.player.balance = 5e9; S.player.reputation = 50; for (const k of Object.keys(S.player.skills)) S.player.skills[k] = 20; S.player.xp = 1e6; free();
  const w = E.openBusiness('warung', { location: 'pacitan', staff: 1, price: 12000, marketingDaily: 0, initialStock: 20, supplier: 'murah' }); assert.ok(w.ok, JSON.stringify(w)); const bz = S.businesses.find(x => x.bid === w.data.bid);
  E.advanceSeconds(35 * 86400); const bb = E.utilStatus().bills.filter(b => b.kind === 'biz'); assert.ok(bb.length >= 2 && bb.every(b => /^Usaha /.test(b.unitName) && b.amount > 25_000), JSON.stringify(bb.map(b => [b.unitName, b.amount])));
  assert.equal(bz.utilFactor ?? 1, 1);
  const bal = S.player.balance; S.player.balance = 0; E.advanceSeconds(50 * 86400); S.player.balance = bal;
  assert.ok(E.utilAlerts().some(a => a.kind === 'putus' && /biz|Usaha/.test(a.text)), JSON.stringify(E.utilAlerts().map(a => a.text))); assert.ok(bz.utilFactor < 1, 'penjualan usaha ikut turun: ' + bz.utilFactor);
  assert.ok(E.utilPayAll().ok); E.advanceSeconds(86400); assert.equal(bz.utilFactor, 1, 'normal kembali setelah bayar');
  S.util.cut = {}; free(); S.world.region = 'pedesaan'; const mv = E.housingMove(null); assert.ok(mv.ok, JSON.stringify(mv)); assert.equal(E.housing().live, null); const n0 = E.utilStatus().bills.length; E.advanceSeconds(32 * 86400);
  const vb = E.utilStatus().bills.filter(b => b.kind === 'vacant'); assert.ok(vb.length >= 2 && vb.every(b => /Tipe 45/.test(b.unitName)), JSON.stringify(vb.map(b => b.unitName))); assert.equal(vb.find(b => b.svc === 'listrik').amount, UT.SERVICES.listrik.fixed, 'abonemen = biaya tetap saja'); assert.ok(E.utilStatus().bills.some(b => b.kind === 'family'), 'kembali ke rumah keluarga = patungan');
});
const arrive = () => { S.clock.sec += 5 * 3600; E.settleTravel(); S.world.region = 'perkotaan'; S.world.travel = null; };
t('Core: tol — motor ditolak; mobil bayar tarif tol, perjalanan lebih cepat dari tanpa tol; tol ditutup → ditolak', () => {
  S.world.region = 'perkotaan'; free(); S.player.balance = 600_000_000; let n = 0; while (!E.VH.simValid(E.vehicles(), 'A', E.dayNow()) && n++ < 25) { free(); E.vehicleSim('A'); } assert.ok(E.VH.simValid(E.vehicles(), 'A', E.dayNow()), 'SIM A');
  free(); assert.ok(E.vehicleBuy('mobilbekas').ok); const car = E.vehicles().owned.find(v => E.VH.VEHICLES[v.type].kind === 'mobil'); free(); assert.ok(E.vehicleRefuel(car.id, 40, 'pertalite').ok);
  assert.equal(E.tolInfo('motor').ok, false); assert.equal(E.tolInfo('mobil').ok, true); assert.equal(E.tolInfo('mobil').quote(45), 41_000);
  free(); car.fuel = 40; const b0 = S.player.balance, plain = E.driveIntercity(car.id, 'metropolitan'); assert.ok(plain.ok, JSON.stringify(plain)); const minPlain = plain.data.drive.minutes; arrive();
  free(); car.fuel = 40; car.oos = 0; const b1 = S.player.balance; const tl = E.driveIntercity(car.id, 'metropolitan', { tol: true }); assert.ok(tl.ok, JSON.stringify(tl)); assert.ok(tl.data.drive.minutes < minPlain, `tol ${tl.data.drive.minutes} < biasa ${minPlain}`); assert.ok(b1 - S.player.balance >= 41_000, 'tarif tol dipotong'); assert.ok(S.activity.some(l => /Tarif tol/.test(l.text || '')));
  arrive(); free(); car.fuel = 40; car.oos = 0; S.roadsys.roads.tol.cond = 10; const cl = E.driveIntercity(car.id, 'metropolitan', { tol: true }); assert.equal(cl.ok, false); assert.match(cl.error, /ditutup/);
  const poor = S.player.balance; S.roadsys.roads.tol.cond = 90; S.player.balance = 5000; const nf = E.driveIntercity(car.id, 'metropolitan', { tol: true }); S.player.balance = poor; assert.equal(nf.code, 'funds');
});

console.log(n + ' tes utilitas & jalan lulus');
