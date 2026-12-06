// V3 §ADM — dokumen berstatus: KTP, KK, NPWP, ijazah (legalisir), SIM/STNK ringkas; konsekuensi pajak tanpa NPWP.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname;
const DC = await import(ROOT + 'public/assets/js/engine/docs.js'); const E = await import(ROOT + 'public/assets/js/engine/core.js'); const CAL = await import(ROOT + 'public/assets/js/engine/calendar.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const mk = (bal = 1e6, over = {}) => { const w = { bal }; return { w, env: { seed: 4242, day: 100, age: 25, locId: 'L1', records: [], sims: {}, stnk: [], pay: a => { if (w.bal < a) return false; w.bal -= a; return true; }, ...over } }; };
t('nomor fiktif deterministik, berawalan 9999 / 99.; KK bawaan keluarga terbit', () => {
  assert.equal(DC.numberOf(1, 'ktp'), DC.numberOf(1, 'ktp')); assert.notEqual(DC.numberOf(1, 'ktp'), DC.numberOf(2, 'ktp')); assert.match(DC.numberOf(1, 'ktp'), /^9999\d{12}$/); assert.match(DC.numberOf(1, 'npwp'), /^99\.\d{3}\.\d{3}\.9-\d{3}\.000$/);
  const S = {}, { env } = mk(); assert.equal(DC.statusOf(S, env, 'kk'), 'terbit'); assert.equal(DC.statusOf(S, env, 'ktp'), 'belum'); assert.equal(DC.statusOf(S, env, 'npwp'), 'belum');
});
t('KTP: butuh usia 17+, bayar, diproses 3 hari lalu terbit; tak bisa diajukan dua kali', () => {
  const S = {}, { w, env } = mk(1e6, { age: 16 }); assert.equal(DC.apply(S, env, 'ktp').ok, false); assert.equal(w.bal, 1e6);
  env.age = 17; w.bal = 10_000; const poor = DC.apply(S, env, 'ktp'); assert.equal(poor.code, 'funds'); w.bal = 1e6;
  const r = DC.apply(S, env, 'ktp'); assert.ok(r.ok); assert.equal(w.bal, 1e6 - 30_000); assert.equal(DC.statusOf(S, env, 'ktp'), 'diproses'); assert.equal(DC.apply(S, env, 'ktp').ok, false);
  env.day = 102; assert.equal(DC.statusOf(S, env, 'ktp'), 'diproses'); env.day = 103; assert.equal(DC.statusOf(S, env, 'ktp'), 'terbit'); assert.equal(DC.apply(S, env, 'ktp').ok, false); assert.equal(w.bal, 1e6 - 30_000);
});
t('NPWP: butuh KTP terbit & usia 18+; gratis; 2 hari', () => {
  const S = {}, { w, env } = mk(); const no = DC.apply(S, env, 'npwp'); assert.equal(no.ok, false); assert.match(no.error, /KTP/);
  DC.apply(S, env, 'ktp'); env.day += 3; const r = DC.apply(S, env, 'npwp'); assert.ok(r.ok); assert.equal(w.bal, 1e6 - 30_000); env.day += 2; assert.equal(DC.statusOf(S, env, 'npwp'), 'terbit');
  const S2 = {}, e2 = mk(1e6, { age: 17 }).env; DC.apply(S2, e2, 'ktp'); e2.day += 3; assert.equal(DC.apply(S2, e2, 'npwp').ok, false);
});
t('KK: alamat berubah → perlu diperbarui → diajukan ulang → terbit dengan alamat baru', () => {
  const S = {}, { w, env } = mk(); assert.equal(DC.statusOf(S, env, 'kk'), 'terbit'); env.locId = 'L2'; assert.equal(DC.statusOf(S, env, 'kk'), 'perlu_diperbarui');
  const r = DC.apply(S, env, 'kk'); assert.ok(r.ok); assert.equal(w.bal, 1e6 - 20_000); assert.equal(DC.statusOf(S, env, 'kk'), 'diproses'); env.day += 2; assert.equal(DC.statusOf(S, env, 'kk'), 'terbit'); assert.equal(S.docs.kk.locId, 'L2');
});
t('ijazah dari catatan kelulusan: terdaftar, legalisir berbayar 1 hari, tak ganda saat diproses', () => {
  const rec = { recordId: 'IJ-1', stage: 'SMA', institution: 'SMA Negeri', city: 'Tanjung Asri', program: 'IPA', degree: null };
  const S = {}, { w, env } = mk(1e6, { records: [rec] }); const row = DC.list(S, env).find(x => x.kind === 'ijazah'); assert.equal(row.no, 'IJ-1'); assert.equal(row.status, 'terbit'); assert.equal(row.legal, 0);
  assert.equal(DC.legalize(S, env, 'IJ-x').ok, false); const r = DC.legalize(S, env, 'IJ-1'); assert.ok(r.ok); assert.equal(w.bal, 1e6 - 15_000); assert.equal(DC.legalize(S, env, 'IJ-1').code, 'busy');
  env.day += 1; assert.equal(DC.list(S, env).find(x => x.kind === 'ijazah').legal, 1);
});
t('ringkasan SIM/STNK dari modul Kendaraan', () => {
  const S = {}, { env } = mk(1e6, { sims: { C: 500, A: null }, stnk: [{ id: 'V1', name: 'Motor Bebek', until: 50 }] }), L = DC.list(S, env);
  assert.equal(L.find(x => x.id === 'sim:C').status, 'terbit'); assert.equal(L.find(x => x.id === 'sim:A').status, 'belum'); assert.equal(L.find(x => x.id === 'stnk:V1').status, 'perlu_diperbarui');
});
t('tanpa NPWP: tambahan pajak hanya untuk usia ≥18; dengan NPWP nol', () => {
  const S = {}, { env } = mk(); assert.equal(DC.surcharge(S, env, 'pph21'), 0.2); assert.equal(DC.surcharge(S, env, 'bizTax'), 1); env.age = 17; assert.equal(DC.surcharge(S, env, 'pph21'), 0); env.age = 25;
  DC.apply(S, env, 'ktp'); env.day += 3; DC.apply(S, env, 'npwp'); env.day += 2; assert.equal(DC.surcharge(S, env, 'pph21'), 0); assert.equal(DC.surcharge(S, env, 'bizTax'), 0);
});
t('syarat dokumen: kerja tetap butuh KTP; usaha butuh KTP+NPWP; rumah & SIM butuh KTP; di bawah usia minimal tidak diwajibkan', () => {
  const S = {}, { env } = mk(); assert.deepEqual(DC.need(S, env, DC.REQUIRE.kerja).length, 1); assert.equal(DC.need(S, env, DC.REQUIRE.usaha).length, 2); assert.equal(DC.need(S, env, DC.REQUIRE.rumah).length, 1);
  env.age = 16; assert.equal(DC.need(S, env, DC.REQUIRE.kerja).length, 0); env.age = 17; assert.equal(DC.need(S, env, DC.REQUIRE.usaha).length, 1); env.age = 25;
  DC.apply(S, env, 'ktp'); env.day += 3; assert.equal(DC.need(S, env, DC.REQUIRE.kerja).length, 0); assert.equal(DC.need(S, env, DC.REQUIRE.usaha).length, 1); DC.apply(S, env, 'npwp'); env.day += 2; assert.equal(DC.need(S, env, DC.REQUIRE.usaha).length, 0);
});
t('save lama (tanpa S.docs) dimigrasi: KTP/NPWP terbit otomatis sesuai usia; karakter baru tidak', () => {
  const old = {}, e = mk().env; e.legacy = true; DC.ensure(old, e); assert.equal(old.docs.ktp.status, 'terbit'); assert.equal(old.docs.npwp.status, 'terbit');
  const kid = {}, ek = mk(1e6, { age: 17 }).env; ek.legacy = true; DC.ensure(kid, ek); assert.equal(kid.docs.ktp.status, 'terbit'); assert.equal(kid.docs.npwp, undefined);
  const fresh = {}, ef = mk().env; ef.legacy = false; DC.ensure(fresh, ef); assert.equal(fresh.docs.ktp, undefined);
});
// ——— Core
await E.newGameFor({ ok: true, profile: { seed: 5551, name: 'Uji', family: 'menengah', birthDate: '2000-09-01', city: 'Tanjung Asri' }, charId: 'c1', edu: null }, 5551); E.stop(); const S = E.S;
const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.worldState(); S.player.balance = 5e9;
const free = () => { S.clock.g += ((Math.round(12 * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; S.clock.sec = 0; if (S.life) S.life.activity = null; };
t('Core: save lama tanpa S.docs dimigrasi; KK bawaan; usia ≥18 → KTP lalu NPWP lewat Core memotong saldo & mencatat log', () => {
  const old = JSON.parse(JSON.stringify(S)); delete old.docs; assert.equal(E.DC.ensure(old, { seed: 1 }).kk.status, 'terbit');
  assert.ok(E.ageYears() >= 18); S.world.region = E.homeRegion(); free(); const b0 = S.player.balance; const k = E.docApply('ktp'); assert.ok(k.ok, JSON.stringify(k)); assert.equal(b0 - S.player.balance, 30_000);
  assert.equal(E.docStatus('ktp'), 'diproses'); free(); assert.equal(E.docApply('ktp').ok, false); assert.equal(E.docApply('npwp').ok, false);
  assert.ok(S.activity.some(a => a.cat === 'dokumen' || a.type === 'dokumen' || /KTP/.test(a.text || a.label || '')));
});
t('Core: dokumen terbit setelah masa proses melewati pergantian hari; NPWP lalu bisa diurus', () => {
  for (let i = 0; i < 4; i++) E.skipToNextDay(1); S.world.region = E.homeRegion(); assert.equal(E.docStatus('ktp'), 'terbit'); free(); const r = E.docApply('npwp'); assert.ok(r.ok, JSON.stringify(r)); for (let i = 0; i < 3; i++) E.skipToNextDay(1); assert.equal(E.docStatus('npwp'), 'terbit'); assert.equal(E.docSurcharge('pph21'), 0);
  assert.ok(E.docsList().length >= 3);
});
t('Core: urus di luar wilayah tinggal ditolak; pindah rumah → KK perlu diperbarui → diurus di wilayah baru → terbit', () => {
  const home = E.homeRegion(); S.world.region = home === 'metropolitan' ? 'perkotaan' : 'metropolitan'; free(); assert.equal(E.docApply('kk').code, 'away'); assert.equal(E.docStatus('kk'), 'terbit');
  S.world.region = 'perkotaan'; free(); const b = E.housingBuy('rumahkota'); assert.ok(b.ok, JSON.stringify(b)); free(); const mv = E.housingMove(E.housing().units[0].id); assert.ok(mv.ok, JSON.stringify(mv)); assert.equal(E.homeRegion(), 'perkotaan');
  assert.equal(E.docStatus('kk'), 'perlu_diperbarui'); assert.ok(E.docsList().find(x => x.id === 'kk').canApply); free(); const b0 = S.player.balance; const r = E.docApply('kk'); assert.ok(r.ok, JSON.stringify(r)); assert.equal(b0 - S.player.balance, 20_000);
  for (let i = 0; i < 3; i++) E.skipToNextDay(1); assert.equal(E.docStatus('kk'), 'terbit');
});
t('Core: tanpa NPWP gaji/usaha kena tambahan; punya NPWP nol (pengali dari Core)', () => {
  const fresh = JSON.parse(JSON.stringify(S.docs)); delete S.docs.npwp; assert.equal(E.docSurcharge('pph21'), 0.2); assert.equal(E.docSurcharge('bizTax'), 1); S.docs = fresh; assert.equal(E.docSurcharge('pph21'), 0);
});
t('Core: tanpa dokumen → lamaran kerja tetap, buka usaha, beli/sewa rumah, ujian SIM ditolak; setelah KTP+NPWP terbit diterima', () => {
  const keep = JSON.parse(JSON.stringify(S.docs)); delete S.docs.ktp; delete S.docs.npwp;
  const job = E.JOB_CATALOG.find(j => j.type !== 'gig'); assert.ok(E.jobRequirements(job).some(x => /KTP/.test(x)));
  assert.ok(E.jobRequirements(E.JOB_CATALOG.find(j => j.type === 'gig')).every(x => !/KTP/.test(x)), 'kerja lepas tak butuh KTP');
  assert.ok(E.businessLocks(E.BUSINESS_CATALOG[0]).some(x => /NPWP/.test(x)));
  S.world.region = 'perkotaan'; free(); assert.equal(E.housingRent('townhouse').code, 'docs'); assert.equal(E.housingBuy('rumahkota').code, 'docs'); assert.equal(E.vehicleSim('C').code, 'docs');
  S.docs = keep; assert.ok(!E.jobRequirements(job).some(x => /KTP/.test(x))); assert.ok(!E.businessLocks(E.BUSINESS_CATALOG[0]).some(x => /NPWP/.test(x)));
});
t('Core: payrollTax — gaji Rp9,5 jt: PPh21 Rp250 rb dengan NPWP, Rp300 rb tanpa NPWP; gaji ≤ PTKP tetap nol', () => {
  assert.equal(E.payrollTax(9_500_000).pph, 250_000); const keep = JSON.parse(JSON.stringify(S.docs)); delete S.docs.npwp; const x = E.payrollTax(9_500_000); assert.equal(x.base, 250_000); assert.equal(x.extra, 50_000); assert.equal(x.pph, 300_000); assert.equal(E.payrollTax(4_000_000).pph, 0); S.docs = keep;
});
console.log(`${n} tes lulus`); process.exit(0);
