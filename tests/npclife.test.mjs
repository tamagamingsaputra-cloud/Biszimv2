// Poin 5 — siklus hidup NPC (server nyata, DB sementara): penuaan, karier, kematian, pewarisan, kelahiran, kebutuhan/aktivitas.
// Jalankan: node tests/npclife.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
const ROOT = new URL('../', import.meta.url).pathname, PORT = 8797, DB = '/tmp/bizsim-npclife-test.db';
for (const f of [DB, DB + '-wal', DB + '-shm']) rmSync(f, { force: true });
const srv = spawn('node', ['server.cjs'], { cwd: ROOT + 'server', env: { ...process.env, PORT: String(PORT), BIZSIM_DB: DB }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.on('data', d => /on :/.test(d) && r()));
let n = 0; const t = async (name, fn) => { try { await fn(); n++; console.log('ok', name); } catch (e) { console.error('GAGAL', name); srv.kill(); throw e; } };
const V = 'bzv-' + 'ab12cd34ef56ab12cd34ef56', D0 = 700;
const call = (method, path, body, v = V) => fetch(`http://localhost:${PORT}${path}`, { method, headers: { 'content-type': 'application/json', 'x-visitor-id': v }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }));
const clk = (day, h = 10) => ({ day, sec: h * 3600 });
const q = c => `day=${c.day}&sec=${c.sec}`;
const game = (c, cash, extra = {}) => ({ charId: 'c', createdAt: 1, clock: { g: (c.day + 14) * 48 + Math.floor(c.sec / 1800), sec: 0 }, player: { balance: cash, energy: 80 }, ledger: [], finSeq: 0, shopSeq: 0, ...extra });
let CASH = 300_000;
const sync = async c => call('PUT', '/api/game', { game: game(c, CASH, { shopSeq: (await call('GET', '/api/shop/grants?after=0')).shopSeq, finSeq: (await call('GET', '/api/fin/state')).finSeq }) });
const ov = c => call('GET', `/api/rel/overview?${q(c)}`);
const det = (id, c) => call('GET', `/api/rel/contact/${id}?${q(c)}`);
let C = clk(D0), FAM;

await t('persiapan + kontak punya status hidup, aktivitas, kebutuhan', async () => {
  assert.ok((await call('POST', '/api/profile', { name: 'Uji Hidup', birthDate: '2019-09-01', family: 'menengah', city: 'Tanjung Asri', gameDay: 0 })).ok);
  assert.ok((await call('PUT', '/api/game', { game: game(C, CASH) })).ok);
  const o = await ov(C); assert.ok(o.ok, o.error); FAM = o.contacts.find(c => c.kind === 'ibu');
  assert.equal(FAM.alive, true); assert.ok(FAM.activity && FAM.place); assert.ok(FAM.needs && FAM.needs.energi >= 0 && FAM.needs.lapar >= 0);
});
await t('aktivitas & kebutuhan berubah menurut jam (tidur vs siang)', async () => {
  await sync(clk(D0 + 1, 1)); const night = await det(FAM.id, clk(D0 + 1, 2)); await sync(clk(D0 + 1, 11)); const noon = await det(FAM.id, clk(D0 + 1, 12)); assert.ok(night.ok, night.error); assert.ok(noon.ok, noon.error);
  assert.match(night.contact.activity, /Tidur/); assert.ok(noon.contact.activity !== night.contact.activity);
  assert.ok(night.contact.needs.energi !== noon.contact.needs.energi || night.contact.needs.lapar !== noon.contact.needs.lapar);
});
await t('penuaan: usia NPC bertambah setelah > 1 tahun game, tercatat di riwayat', async () => {
  C = clk(D0 + 1, 12); const before = (await det(FAM.id, C)).contact.age; C = clk(D0 + 400); await sync(C);
  const d = await det(FAM.id, C); assert.ok(d.contact.age >= before + 1, `usia ${before}→${d.contact.age}`);
  assert.ok(d.life.some(l => l.kind === 'ulang_tahun'), 'riwayat ulang tahun');
});
await t('siswa lulus dan bekerja saat dewasa; pelajar tidak langsung bekerja', async () => {
  const stu = (await ov(C)).contacts.find(c => c.cat === 'classmate'); assert.ok(stu);
  C = clk(D0 + 400 + 360 * 18); await sync(C); const d = await det(stu.id, C);
  assert.ok(d.contact.age >= 22 && d.contact.job !== 'Pelajar' && d.life.some(l => l.kind === 'karier'), `job ${d.contact.job} age ${d.contact.age}`);
});
let DEAD;
await t('kematian & pewarisan: orang tua lanjut usia meninggal, warisan masuk ke pemain', async () => {
  let day = C.day;
  for (let i = 0; i < 25 && !DEAD; i++) { day += 3000; C = clk(day); const r = await sync(C); assert.ok(r.ok, r.error); const o = await ov(C); DEAD = o.contacts.find(c => c.cat === 'family' && c.alive === false); }
  assert.ok(DEAD, 'ada anggota keluarga yang meninggal'); const d = await det(DEAD.id, C);
  assert.ok(d.life.some(l => l.kind === 'meninggal')); assert.equal(d.contact.avail.ok, false); assert.match(d.contact.activity, /meninggal/i);
  const w = d.life.find(l => l.kind === 'warisan'); assert.ok(w, 'ada catatan warisan');
  if (/emas pusaka/.test(w.text)) { const g = (await call('GET', '/api/shop/grants?after=0')).grants.find(x => x.kind === 'heir_gold'); assert.ok(g && g.grams >= 0.05 && g.value > 0, 'grant emas pusaka'); const m = w.text.match(/tunai Rp\s?([\d.]+)/); assert.ok(m, 'rincian tunai + emas'); }
  if (/dibagi/.test(w.text)) { const st = await call('GET', '/api/fin/state'); assert.ok((st.tx || []).some(x => /Warisan dari/.test(x.label || '')), 'warisan tercatat di ledger keuangan'); }
});
await t('NPC meninggal: chat, transfer, minta bantuan ditolak', async () => {
  const s = await call('POST', `/api/rel/chat/${DEAD.id}/send`, { clock: C, idem: 'k1abcdefgh', quick: 'sapa' }); assert.equal(s.status, 400); assert.match(s.error, /meninggal/);
  const ch = await call('GET', `/api/rel/chat/${DEAD.id}?${q(C)}`); assert.ok(ch.ok && ch.quick.length === 0 && ch.contact.alive === false, 'tanpa opsi cepat untuk NPC wafat');
  const a = await call('POST', '/api/rel/ask', { clock: C, idem: 'k2abcdefgh', contact: DEAD.id, type: 'darurat', amount: 50000 }); assert.equal(a.status, 400);
  const x = await call('POST', '/api/rel/transfer', { clock: C, idem: 'k3abcdefgh', contact: DEAD.id, amount: 5000, kind: 'hadiah', method: 'saldo', pin: '482915' }); assert.equal(x.status, 400);
});
await t('idempoten: tick ulang di hari sama tidak menggandakan warisan/kematian', async () => {
  const a = await det(DEAD.id, C), b = await det(DEAD.id, C); assert.equal(a.life.filter(l => l.kind === 'warisan').length, 1); assert.equal(b.life.filter(l => l.kind === 'meninggal').length, 1);
});
await t('kelahiran: di antara banyak pemain, adik baru lahir (mendapat riwayat, relasi keluarga, maks 2)', async () => {
  let found = 0;
  for (let i = 0; i < 80 && !found; i++) {
    const v = 'bzv-' + (0x1000000 + i).toString(16).padStart(24, 'a'), c0 = clk(20, 10);
    assert.ok((await call('POST', '/api/profile', { name: 'Uji Lahir ' + i, birthDate: '2019-09-01', family: 'menengah', city: 'Tanjung Asri', gameDay: 0 }, v)).ok);
    assert.ok((await call('PUT', '/api/game', { game: game(c0, 100000) }, v)).ok);
    await call('GET', `/api/rel/overview?${q(c0)}`, null, v);
    const c1 = clk(20 + 359, 10); assert.ok((await call('PUT', '/api/game', { game: game(c1, 100000) }, v)).ok);
    const o = await call('GET', `/api/rel/overview?${q(c1)}`, null, v), kids = o.contacts.filter(c => c.kind === 'adik');
    if (kids.length) { found++; assert.ok(kids.length <= 2); const d = await call('GET', `/api/rel/contact/${kids[0].id}?${q(c1)}`, null, v); assert.ok(d.life.some(l => l.kind === 'lahir')); assert.equal(d.contact.cat, 'family'); assert.ok(d.contact.age <= 1); assert.ok(d.links.length >= 1, 'terhubung ke keluarga'); }
  }
  assert.ok(found, 'minimal satu kelahiran dalam 80 pemain');
});
srv.kill(); console.log(`\n${n} tes lulus`);
