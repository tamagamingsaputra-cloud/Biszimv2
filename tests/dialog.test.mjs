// V3 §3.2 / DIA-001 + AT-001..003 — intent pesan bebas NPC. Bagian 1: detektor murni. Bagian 2: HTTP nyata (server+DB sementara).
// Jalankan: node tests/dialog.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), DI = require('../server/dialog-intent.cjs');
let n = 0; const ok = (name) => { n++; console.log('ok', name); };

// ———————— bagian 1: detektor murni ————————
{
  const d = (t, c) => DI.detect(t, c);
  for (const t of ['Halo', 'hai', 'Pagi!', 'selamat siang', 'Assalamualaikum', 'hei']) assert.equal(d(t).intent, 'sapa', t);
  assert.equal(d('Halo, apa kabar?').intent, 'kabar'); assert.equal(d('gimana kabarmu').intent, 'kabar');
  for (const t of ['Kenalin, aku Budi', 'Nama kamu siapa?', 'berapa umur kamu?']) assert.equal(d(t).intent, 'kenal', t);
  for (const t of ['kamu kerja di mana?', 'pekerjaanmu apa?', 'kuliah di mana?']) assert.equal(d(t).intent, 'kerja', t);
  for (const t of ['berapa harga bensin?', 'harganya berapa', 'mahal banget']) assert.equal(d(t).intent, 'harga', t);
  for (const t of ['toko obat di mana ya?', 'cara ke bank gimana', 'arah ke pasar']) assert.equal(d(t).intent, 'arah', t);
  assert.equal(d('toko obat di mana ya?').place, 'toko obat'); assert.equal(d('cara ke bank gimana').place, 'bank');
  assert.equal(d('aku mau ajak kerja sama').intent, 'ajak', '"kerja sama" bukan pertanyaan pekerjaan');
  assert.equal(d('minta nomor hp kamu dong').intent, 'pribadi'); assert.equal(d('dadah, sampai nanti').intent, 'pamit');
  assert.equal(d('Terima kasih ya').intent, 'thanks'); assert.equal(d('Aku sudah transfer ya').intent, 'transfer');
  assert.equal(d('xyz qwerty lorem').intent, 'unknown'); assert.equal(d('Kapan hari raya tahun depan?').intent, 'unknown');
  ok('detektor: 11 intent dikenali, "halo, apa kabar" = kabar, "kerja sama" ≠ pekerjaan');
  const cx = { lastTopic: 'kerja', topicAbs: 1000, abs: 1600 };
  let f = d('kenapa?', cx); assert.deepEqual([f.intent, f.topic, f.follow, f.lost], ['follow', 'kerja', true, false]);
  assert.equal(d('terus?', cx).topic, 'kerja'); assert.equal(d('kamu sendiri?', cx).topic, 'kerja');
  assert.ok(!d('kenapa?', cx).changed, 'lanjutan bukan ganti topik');
  const h = d('berapa harganya?', cx); assert.deepEqual([h.intent, h.changed], ['harga', true]);
  assert.equal(d('kamu kerja apa?', cx).changed, false, 'topik sama bukan ganti');
  assert.equal(d('halo', cx).changed, false, 'sapaan tidak dianggap ganti topik');
  ok('detektor: lanjutan menjaga topik, ganti topik dikenali');
  const old = d('kenapa?', { lastTopic: 'kerja', topicAbs: 1000, abs: 1000 + DI.TOPIC_TTL + 1 }); assert.deepEqual([old.intent, old.lost], ['lost', true]);
  assert.equal(d('kenapa?').intent, 'lost'); assert.equal(d('kenapa?', { lastTopic: 'kerja', topicAbs: 5000, abs: 100 }).intent, 'lost', 'jam mundur tidak dipercaya');
  ok('detektor: topik kedaluwarsa / belum ada → percakapan terputus');
  assert.equal(DI.topicName(DI.topicCode('arah')), 'arah'); assert.equal(DI.topicName(0), null);
  assert.deepEqual(d('Halo, apa kabar?'), d('Halo, apa kabar?'), 'deterministik'); ok('detektor: deterministik & kode topik bolak-balik');
}

// ———————— bagian 2: server nyata ————————
const ROOT = new URL('../', import.meta.url).pathname, PORT = 8797, DB = '/tmp/bizsim-dlg-test.db';
for (const f of [DB, DB + '-wal', DB + '-shm']) rmSync(f, { force: true });
const srv = spawn('node', ['server.cjs'], { cwd: ROOT + 'server', env: { ...process.env, PORT: String(PORT), BIZSIM_DB: DB }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.on('data', d => /on :/.test(d) && r()));
const t = async (name, fn) => { try { await fn(); ok(name); } catch (e) { console.error('GAGAL', name); srv.kill(); throw e; } };
const V = 'dlg-a', D0 = 705; // hari ke-705: dow=5 (akhir pekan) → tidak ada blok kerja/sekolah
const call = async (method, path, body) => { const r = await fetch(`http://localhost:${PORT}${path}`, { method, headers: { 'content-type': 'application/json', 'x-visitor-id': V }, body: body ? JSON.stringify(body) : undefined }); const j = await r.json().catch(() => ({})); return { ...j, status: r.status }; };
const idem = () => 'k' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const clk = (day, h, m = 0) => ({ day, sec: h * 3600 + m * 60 });
const game = c => ({ charId: 'c', createdAt: 1, clock: { g: (c.day + 14) * 48 + Math.floor(c.sec / 1800), sec: 0 }, player: { balance: 300000, energy: 80 }, ledger: [], finSeq: 0, shopSeq: 0 });
const sync = async c => call('PUT', '/api/game', { game: game(c) });
const q = c => `day=${c.day}&sec=${c.sec}`;
const ov = c => call('GET', `/api/rel/overview?${q(c)}`), chat = (id, c) => call('GET', `/api/rel/chat/${id}?${q(c)}`);
const add = (c, min) => { const s = c.sec + min * 60; return { day: c.day + Math.floor(s / 86400), sec: s % 86400 }; };
let F, T = clk(D0, 12);
/** kirim teks pada waktu T, geser `wait` menit, kembalikan balasan NPC baru (teks). */
const ask = async (text, wait = 30) => {
  await sync(T); const before = await chat(F.id, T); const lastId = Math.max(0, ...before.messages.map(m => m.id));
  let s = await call('POST', `/api/rel/chat/${F.id}/send`, { clock: T, idem: idem(), text });
  for (let i = 0; !s.ok && /mengetik/.test(s.error || '') && i < 10; i++) { T = add(T, 60); await sync(T); s = await call('POST', `/api/rel/chat/${F.id}/send`, { clock: T, idem: idem(), text }); } // pesan otonom NPC terjadwal setelah lompatan waktu
  assert.ok(s.ok, s.error);
  T = add(T, wait); await sync(T); const after = await chat(F.id, T);
  return after.messages.filter(m => m.id > lastId && m.who === 'npc').map(m => m.text).join(' ');
};
await t('persiapan: profil & kontak', async () => {
  assert.ok((await call('POST', '/api/profile', { name: 'Uji Dialog', birthDate: '2019-09-01', family: 'menengah', city: 'Tanjung Asri', gameDay: 0 })).ok);
  await sync(T); const o = await ov(T); assert.ok(o.ok, o.error); F = o.contacts.find(c => c.cat === 'friend') || o.contacts[0]; assert.ok(F && F.name);
  const info = await call('GET', '/api/rel/info'); assert.ok(info.ok);
});
await t('AT-001 sapaan: "Halo" dibalas sapaan relevan, bukan jawaban acak', async () => {
  const r = await ask('Halo'); assert.ok(/halo|hai/i.test(r), 'balasan sapaan: ' + r); assert.ok(!/noted|terima kasih sudah kabari/i.test(r), 'bukan jawaban generik: ' + r);
});
await t('perkenalan: NPC menyebut nama (data yang ia tahu)', async () => { const r = await ask('Nama kamu siapa?'); assert.ok(r.includes(F.name.split(' ')[0]), r); });
await t('kabar: balasan kabar', async () => { const r = await ask('Apa kabar?'); assert.ok(/baik|biasa/i.test(r), r); });
await t('pekerjaan: menjawab dari data NPC', async () => { const r = await ask('Kamu kerja apa?'); assert.ok(/pelajar|bekerja sebagai|belum punya pekerjaan/i.test(r), r); if (F.job && F.job !== 'Pelajar') assert.ok(r.includes(F.job), r); });
await t('AT-002 follow-up: "Kenapa?" mempertahankan topik pekerjaan', async () => { const r = await ask('Kenapa?'); assert.ok(/seperti (yang )?(kubilang |saya sampaikan )?tadi|intinya|spesifik|tanyakan|tanya apa/i.test(r), 'lanjutan pekerjaan: ' + r); assert.ok(!/kurang paham|lupa/i.test(r), r); });
await t('perubahan topik dikenali: pekerjaan → harga', async () => { const r = await ask('Berapa harga bensin?'); assert.ok(/ganti topik|soal lain|beralih|topiknya lain/i.test(r), 'pengakuan ganti topik: ' + r); });
await t('AT-003 NPC tidak tahu: harga & arah → mengaku tidak tahu, tidak mengarang angka/tempat', async () => {
  const h = await ask('Berapa harga bensin?'); assert.ok(/tidak (tahu|mengetahui)|mana aku tahu/i.test(h) && /bensin/i.test(h), h); assert.ok(!/\d{3}/.test(h), 'tidak mengarang harga: ' + h);
  const k = await ask('Berapa harga nasi rames?'); assert.ok(/nasi rames/i.test(k) && /Rp\s?15\.000/.test(k) && /Warung/i.test(k), 'harga dari katalog: ' + k);
  const a = await ask('Toko obat di mana ya?'); assert.ok(/tidak (bisa|dapat|tahu)/i.test(a) && /toko obat/i.test(a) && /Peta|warga/i.test(a), a);
  const u = await ask('Kapan hari raya tahun depan?'); assert.ok(/kurang (paham|memahami)|maksudnya|tidak mengerti/i.test(u), u);
});
await t('pribadi: nomor HP tidak langsung diberikan, diarahkan ke Tanya info', async () => { const r = await ask('Minta nomor hp kamu dong'); assert.ok(/pribadi|Tanya info/i.test(r) && !/\b0000-\d{4}/.test(r), r); });
await t('percakapan terputus: "Kenapa?" setelah >3 jam → minta diulang, tidak menebak topik', async () => {
  T = clk(D0 + 7, 8); await ask('Kamu kerja apa?', 4 * 60); const r = await ask('Kenapa?'); assert.ok(/lupa|sudah lama|kurang yakin|bahas apa|diulang|Yang mana|Tadi bahas/i.test(r), r);
});
await t('NPC sibuk/tidur: balasan tertunda sampai bangun & menyebut alasannya', async () => {
  T = clk(T.day + 1, 22, 30); await sync(T); const before = await chat(F.id, T); const lastId = Math.max(0, ...before.messages.map(m => m.id));
  assert.ok((await call('POST', `/api/rel/chat/${F.id}/send`, { clock: T, idem: idem(), text: 'Halo, lagi apa?' })).ok);
  T = add(T, 30); await sync(T); const mid = await chat(F.id, T); assert.ok(!mid.messages.some(m => m.id > lastId && m.who === 'npc' && m.abs <= (T.day + 14) * 86400 + T.sec), 'belum ada balasan saat tidur');
  T = clk(T.day + 1, 12); await sync(T); const late = await chat(F.id, T); const r = late.messages.filter(m => m.id > lastId && m.who === 'npc').map(m => m.text).join(' ');
  assert.ok(/tadi.*(tidur|sibuk|bekerja|sekolah)/i.test(r), 'alasan tertunda: ' + r);
});
await t('pesan kasar tetap ditolak (aturan lama utuh) & pilihan cepat lama tetap berfungsi', async () => {
  T = clk(T.day + 1, 12); await sync(T); assert.equal((await call('POST', `/api/rel/chat/${F.id}/send`, { clock: T, idem: idem(), text: 'dasar bodoh kamu' })).status, 422);
  const s = await call('POST', `/api/rel/chat/${F.id}/send`, { clock: T, idem: idem(), quick: 'sapa' }); assert.ok(s.ok, s.error);
});
srv.kill(); console.log(n + ' tes dialog lulus');
