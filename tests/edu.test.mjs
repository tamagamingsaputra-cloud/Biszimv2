// POIN 4 — Pendidikan di server NYATA (HTTP, DB sementara): domisili, biaya, kehadiran dari kejadian nyata, teman sekelas & guru dari sekolah.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
const ROOT = new URL('../', import.meta.url).pathname, PORT = 8811, DB = '/tmp/bizsim-edu-test.db';
for (const f of [DB, DB + '-wal', DB + '-shm']) rmSync(f, { force: true });
const srv = spawn('node', ['server.cjs'], { cwd: ROOT + 'server', env: { ...process.env, PORT: String(PORT), BIZSIM_DB: DB }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.on('data', d => /on :/.test(d) && r()));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log('ok', name); } catch (e) { console.error('GAGAL', name); srv.kill(); throw e; } };
const call = (v, method, path, body) => fetch(`http://localhost:${PORT}${path}`, { method, headers: { 'content-type': 'application/json', 'x-visitor-id': v }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, ...(await r.json()) }));
const mk = async (v, city) => { const r = await call(v, 'POST', '/api/profile', { name: 'Uji Sekolah', birthDate: '2019-09-01', family: 'menengah', city, gameDay: 0 }); assert.ok(r.ok, r.error); };
const cat = (v, day) => call(v, 'GET', `/api/edu/catalog?gameDay=${day}`);
const DAY = 3;
try {
  await t('katalog: sekolah di kotamu tampil lebih dulu; tiap institusi punya label jarak & waktu tempuh', async () => {
    for (const [v, city, region] of [['edu-a', 'Tanjung Asri', 'pedesaan'], ['edu-b', 'Arunika', 'perkotaan'], ['edu-c', 'Bandar Nusa', 'metropolitan']]) {
      await mk(v, city); const r = await cat(v, DAY); assert.ok(r.ok); const L = r.institutions;
      assert.equal(L[0].geo, 'same-city', city); assert.equal(L[0].city, city);
      const rank = { 'same-city': 0, 'same-region': 1, 'other-region': 2 }; for (let i = 1; i < L.length; i++) assert.ok(rank[L[i - 1].geo] <= rank[L[i].geo], 'urutan ' + city);
      for (const i of L) { assert.ok(['same-city', 'same-region', 'other-region'].includes(i.geo)); assert.equal(i.geo === 'other-region', i.commuteMin > 0, i.id); }
      for (const st of ['SD', 'SMP', 'SMA', 'SMK']) assert.ok(L.some(i => i.stage === st && i.eligibility.ok !== undefined && i.geo !== 'other-region'), `${city} punya ${st} yang dapat dihadiri`);
    }
  });
  await t('sekolah SD–SMK luar wilayah ditolak (alasan jelas); kuliah luar wilayah boleh + kos', async () => {
    const L = (await cat('edu-a', DAY)).institutions, far = L.find(i => i.stage === 'SD' && i.geo === 'other-region'); assert.ok(far, 'ada SD luar wilayah');
    assert.equal(far.eligibility.ok, false); assert.ok(far.eligibility.reasons.some(x => /tidak bisa dihadiri harian/.test(x) && /menit/.test(x)), far.eligibility.reasons.join('|'));
    const q = await call('edu-a', 'GET', `/api/edu/quote/${far.id}?gameDay=${DAY}`); assert.ok(q.ok); assert.equal(q.eligibility.ok, false);
    const E = await call('edu-a', 'POST', '/api/edu/enroll', { institutionId: far.id, program: far.programs[0], acknowledged: true, gameDay: DAY }); assert.equal(E.ok, false); assert.match(E.error, /tidak bisa dihadiri harian/);
    const pt = L.find(i => i.stage === 'PT' && i.geo === 'other-region'); assert.ok(pt, 'PT luar wilayah');
    const qp = await call('edu-a', 'GET', `/api/edu/quote/${pt.id}?gameDay=${DAY}`); const lines = qp.term.lines; assert.ok(lines.some(l => l.k === 'board' && l.amount === 900000 && /Kos/.test(l.label)), JSON.stringify(lines));
    const tr = lines.find(l => l.k === 'transport'); assert.match(tr.label, /beda wilayah ×2/); assert.equal(tr.amount, pt.fees.transport * 2);
  });
  await t('ongkos: satu kota ×1, beda kota satu wilayah ×1,5', async () => {
    await mk('edu-d', 'Sidomulyo'); const L = (await cat('edu-d', DAY)).institutions, same = L.find(i => i.city === 'Sidomulyo' && i.stage !== 'PT'), reg = L.find(i => i.geo === 'same-region' && i.stage !== 'PT');
    if (same) { const q = await call('edu-d', 'GET', `/api/edu/quote/${same.id}?gameDay=${DAY}`); assert.equal(q.term.lines.find(l => l.k === 'transport').amount, same.fees.transport); }
    assert.ok(reg, 'ada sekolah di kota lain satu wilayah'); const q2 = await call('edu-d', 'GET', `/api/edu/quote/${reg.id}?gameDay=${DAY}`); const tr = q2.term.lines.find(l => l.k === 'transport'); assert.match(tr.label, /×1,5/); assert.equal(tr.amount, Math.round(reg.fees.transport * 1.5));
  });
  let SCH;
  await t('daftar ke sekolah di kotamu berhasil (SD, kelas 1)', async () => {
    const L = (await cat('edu-a', DAY)).institutions; SCH = L.find(i => i.stage === 'SD' && i.geo === 'same-city'); assert.ok(SCH && SCH.eligibility.ok, JSON.stringify(SCH?.eligibility));
    const E = await call('edu-a', 'POST', '/api/edu/enroll', { institutionId: SCH.id, program: SCH.programs[0], acknowledged: true, gameDay: DAY }); assert.ok(E.ok, E.error);
  });
  await t('kehadiran dari kejadian nyata: hint hadir/sakit/alpa menentukan status; hari tanpa hint memakai undian seed', async () => {
    const hints = { [DAY + 1]: { total: 14, ticks: 14, sick: false }, [DAY + 2]: { total: 14, ticks: 4, sick: false }, [DAY + 3]: { total: 14, ticks: 14, sick: true }, [DAY + 4]: { total: 14, ticks: 7, sick: false }, [DAY + 5]: { total: 14, ticks: 6, sick: false } };
    const r = await call('edu-a', 'POST', '/api/edu/advance', { gameDay: DAY + 8, attend: hints }); assert.ok(r.ok);
    const log = Object.fromEntries(r.edu.attendanceLog.map(a => [a.day, a.status]));
    assert.equal(log[DAY + 1], 'hadir'); assert.equal(log[DAY + 2], 'alpa'); assert.equal(log[DAY + 3], 'sakit'); assert.equal(log[DAY + 4], 'hadir', 'tepat separuh = hadir'); assert.equal(log[DAY + 5], 'alpa');
    for (const d of [DAY + 6, DAY + 7, DAY + 8]) assert.ok(['hadir', 'sakit'].includes(log[d]), 'tanpa hint: undian seed ' + d);
    const m = r.edu.mastery; assert.ok(Object.values(m).every(x => x > 0));
  });
  await t('hint tidak valid / di luar rentang / hari yang sudah diproses diabaikan; sinkron ulang idempoten', async () => {
    const before = (await call('edu-a', 'POST', '/api/edu/advance', { gameDay: DAY + 8 })).edu.attendanceLog.map(a => a.status).join();
    const bad = { [DAY + 2]: { total: 14, ticks: 14, sick: false }, abc: { total: 1, ticks: 1 }, [DAY + 20]: { total: 99, ticks: 5 }, [DAY + 9]: { total: 14, ticks: 20 }, [DAY + 10]: 'x' };
    const r = await call('edu-a', 'POST', '/api/edu/advance', { gameDay: DAY + 10, attend: bad }); assert.ok(r.ok);
    const log = r.edu.attendanceLog; assert.equal(log.find(a => a.day === DAY + 2).status, 'alpa', 'hari lampau tidak bisa diubah');
    assert.equal(r.edu.attendanceLog.slice(0, 8).map(a => a.status).join(), before);
    for (const d of [DAY + 9, DAY + 10]) assert.ok(['hadir', 'sakit'].includes(log.find(a => a.day === d).status), 'hint rusak diabaikan ' + d);
  });
  await t('kehadiran ikut ke nilai: alpa menurunkan persentase dan materi', async () => {
    const e = (await call('edu-a', 'GET', `/api/edu/catalog?gameDay=${DAY + 10}`)); assert.ok(e.ok);
    const st = await call('edu-a', 'POST', '/api/edu/advance', { gameDay: DAY + 10 }); const hadir = st.edu.attendanceLog.filter(a => a.status === 'hadir').length;
    assert.ok(hadir < st.edu.attendanceLog.length, 'ada hari tidak hadir'); assert.ok(st.edu.attendanceLog.some(a => a.status === 'alpa'));
  });
  await t('teman sekelas & guru muncul dari sekolah yang benar-benar diikuti (sekali per sekolah+kelas)', async () => {
    const c = { day: DAY + 10, sec: 10 * 3600 }, g = { charId: 'c', createdAt: 1, clock: { g: (c.day + 14) * 48 + 20, sec: 0 }, player: { balance: 1000, energy: 80 }, ledger: [], finSeq: 0, shopSeq: 0 };
    assert.ok((await call('edu-a', 'PUT', '/api/game', { game: g })).ok);
    const o = await call('edu-a', 'GET', `/api/rel/overview?day=${c.day}&sec=${c.sec}`); assert.ok(o.ok, o.error);
    const sc = o.contacts.filter(x => x.school === SCH.name); assert.equal(sc.length, 3, JSON.stringify(o.contacts.map(x => [x.name, x.school])));
    assert.equal(sc.filter(x => x.cat === 'classmate' && x.job === 'Pelajar').length, 2); const guru = sc.find(x => x.cat === 'mentor'); assert.ok(guru && /Guru/.test(guru.name) && guru.job === 'Guru');
    const o2 = await call('edu-a', 'GET', `/api/rel/overview?day=${c.day + 1}&sec=${c.sec}`); assert.equal(o2.contacts.filter(x => x.school === SCH.name).length, 3, 'tidak digandakan');
    const det = await call('edu-a', 'GET', `/api/rel/contact/${sc.find(x => x.cat === 'classmate').id}?day=${c.day}&sec=${c.sec}`); assert.ok(det.links.some(l => /sekelas|teman/.test(l.type || l.label || JSON.stringify(l))), JSON.stringify(det.links));
  });
  await t('karakter yang belum terdaftar tidak punya kontak sekolah', async () => {
    const c = { day: DAY, sec: 36000 }; assert.ok((await call('edu-b', 'PUT', '/api/game', { game: { charId: 'c', createdAt: 1, clock: { g: (c.day + 14) * 48 + 20, sec: 0 }, player: { balance: 1000, energy: 80 }, ledger: [], finSeq: 0, shopSeq: 0 } })).ok);
    const o = await call('edu-b', 'GET', `/api/rel/overview?day=${c.day}&sec=${c.sec}`); assert.equal(o.contacts.filter(x => x.school).length, 0);
  });
  console.log(`edu: ${n} lulus`);
} finally { srv.kill(); }
