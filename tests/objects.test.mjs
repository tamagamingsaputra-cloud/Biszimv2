// Kontrak objek interaktif (3D PRD §D2/D3): validasi, syarat (level/kondisi/bentrok/cooldown), state, riwayat, submenu.
import assert from 'node:assert/strict';
import * as O from '../public/assets/js/engine/objects.js';
let pass = 0, fail = 0; const t = async (n, f) => { try { await f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
let clock = 1000; const logs = [];
const env = (x = {}) => ({ now: () => clock, blocked: () => null, record: (t, m) => logs.push([t, m]), ...x });
const mk = () => O.define({ object_id: 'obj:t', object_type: 'building', animation_set: { idle: 'i' }, allowed_actions: [
  { id: 'a', label: 'Minum', duration: 5, cost: 0, outcome: 'haus +30', run: () => ({ ok: true, msg: 'ok' }) },
  { id: 'cd', label: 'Tidur', duration: 10, cooldown: 60, state_after: 'busy', run: () => ({ ok: true }) },
  { id: 'lv', label: 'Masak', requires: { level: 3 }, run: () => ({ ok: true }) },
  { id: 'ck', label: 'Beli', cost: 5000, requires: { check: () => 'Tutup' }, run: () => ({ ok: true }) },
  { id: 'ui', label: 'Panel', ui: true, run: () => ({ ok: true }) },
  { id: 'fail', label: 'Gagal', run: () => ({ ok: false, error: 'x' }) },
  { id: 'g', label: 'Grup', children: [{ id: 'g1', label: 'Satu', run: () => ({ ok: true }) }] },
  { id: 'e', label: 'Kosong', empty: 'Inventori kosong', children: [] },
] });
await t('kontrak lengkap valid; field wajib kosong ditolak', () => {
  assert.deepEqual(O.validate(mk()), []);
  const errs = O.validate({ object_id: 'x', allowed_actions: [{ id: 'a', label: 'A' }, { id: 'a', label: 'B', run() {} }] });
  assert.ok(errs.some(e => /object_type/.test(e)) && errs.some(e => /aksi ganda/.test(e)) && errs.some(e => /run\(\) kosong/.test(e)));
});
await t('define memberi bawaan aman (state idle, cost/cooldown 0)', () => { const a = mk().allowed_actions[0]; assert.equal(mk().state, 'idle'); assert.equal(a.cooldown, 0); assert.equal(a.cost, 0); });
await t('opsi: level → "Butuh level N", kondisi khusus, sublabel harga/durasi', () => {
  const S = {}, o = O.options(S, mk(), env()), by = id => o.find(x => x.id === id);
  assert.equal(by('lv').reason, 'Butuh level 3'); assert.equal(by('ck').reason, 'Tutup'); assert.equal(by('a').locked, false); assert.equal(by('a').sub, '5 mnt'); assert.equal(by('ck').sub, 'Rp 5.000');
  assert.equal(O.options(S, mk(), env({ level: () => 3 })).find(x => x.id === 'lv').locked, false);
});
await t('bentrok aktivitas mengunci aksi berdurasi; aksi tanpa durasi tidak', () => {
  const o = O.options({}, mk(), env({ blocked: () => 'Sedang tidur' })), by = id => o.find(x => x.id === id);
  assert.equal(by('a').reason, 'Sedang tidur'); assert.equal(by('lv').reason, 'Butuh level 3'); assert.equal(by('ui').locked, false);
});
await t('submenu: anak terhitung; grup kosong terkunci dengan alasannya', () => {
  const o = O.options({}, mk(), env()), g = o.find(x => x.id === 'g'), e = o.find(x => x.id === 'e');
  assert.equal(g.children.length, 1); assert.equal(g.locked, false); assert.equal(e.locked, true); assert.equal(e.reason, 'Inventori kosong');
});
await t('perform sukses: riwayat, state, kejadian tercatat; save sama dipakai ulang', async () => {
  const S = {}, o = mk(); const r = await O.perform(S, o, 'cd', env()); assert.equal(r.ok, true);
  assert.equal(O.stateOf(S, 'obj:t'), 'busy'); const h = O.historyOf(S, 'obj:t'); assert.equal(h.length, 1); assert.equal(h[0].action, 'cd');
  assert.equal(logs.at(-1)[1].data.action, 'cd'); assert.ok(S.objects.byId['obj:t']);
});
await t('cooldown: terkunci sampai waktunya, lalu terbuka (menit game)', async () => {
  const S = {}, o = mk(); clock = 5000; await O.perform(S, o, 'cd', env());
  let r = await O.perform(S, o, 'cd', env()); assert.equal(r.locked, true); assert.match(r.error, /Tunggu 1 jam/);
  clock += 30 * 60; assert.match(O.options(S, o, env()).find(x => x.id === 'cd').reason, /30 menit/);
  clock += 31 * 60; r = await O.perform(S, o, 'cd', env()); assert.equal(r.ok, true); assert.equal(O.historyOf(S, 'obj:t').length, 2);
});
await t('aksi terkunci/gagal/ui tidak mengubah state atau riwayat', async () => {
  const S = {}, o = mk(); assert.equal((await O.perform(S, o, 'lv', env())).locked, true); assert.equal((await O.perform(S, o, 'fail', env())).ok, false);
  await O.perform(S, o, 'ui', env()); assert.equal(O.historyOf(S, 'obj:t').length, 0); assert.equal(O.stateOf(S, 'obj:t'), 'idle');
  assert.equal((await O.perform(S, o, 'nope', env())).ok, false); assert.equal((await O.perform(S, o, 'g', env())).ok, false);
});
await t('riwayat dibatasi (HIST_MAX) & save lama tanpa S.objects dimigrasi', async () => {
  const S = {}, o = mk(); O.ensure(S); for (let i = 0; i < O.HIST_MAX + 5; i++) await O.perform(S, o, 'a', env());
  assert.equal(O.historyOf(S, 'obj:t').length, O.HIST_MAX);
});
console.log(`objects: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
