// Kartu NPC bertingkat (C3): Quick → Detail → Full Profile 8 tab; privasi tidak bocor; bagian tanpa data diberi label jujur.
import assert from 'node:assert/strict';
import * as PF from '../public/assets/js/engine/npcprofile.js';
import * as K from '../public/assets/js/engine/npcknow.js';
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
const P = { seed: 11, city: 'Pacitan', province: 'Jawa Timur' };
const c = { id: 'c1', name: 'Budi', cat: 'friend', catLabel: 'Teman', pers: 'ramah', persLabel: 'Ramah', age: 24, job: 'Kurir', trust: 55, close: 40, mood: 62, finance: 'cukup', interests: ['bola'], goal: 'Menabung', metDay: 3, rep: 50, nInt: 4, stateLabel: 'Hangat', avail: { ok: true } };
const prof = { contact: c, links: [{ id: 'c2', name: 'Sari', type: 'family' }], loans: [{ dir: 'owed_me', remaining: 50000, status: 'aktif' }], transfers: [{ dir: 'out', amount: 20000 }], timeline: [{ kind: 'sapa', text: 'Kamu menyapa pertama kali.' }] };
const S = {}; K.ensure(S); const rows = () => K.view(S, P, c, 1);

t('8 tab sesuai dokumen, urutan tetap', () => assert.deepEqual(PF.TABS.map(x => x.id), ['identitas', 'kebutuhan', 'emosi', 'karier', 'sosial', 'keuangan', 'lokasi', 'riwayat']));
t('Quick Card ringkas & suasana hati berlabel', () => { const q = PF.quick(c); assert.equal(q.name, 'Budi'); assert.equal(q.moodLabel, 'Tenang'); assert.equal(q.close, 40); assert.equal(q.available, true); assert.equal(PF.quick({ ...c, close: undefined, closeness: 33 }).close, 33); });
t('label suasana hati per rentang', () => { assert.deepEqual([90, 60, 40, 25, 5].map(PF.moodLabel), ['Senang', 'Tenang', 'Biasa saja', 'Murung', 'Tertekan']); });
t('Detail Status: mood, ketersediaan, hubungan, reputasi; tidak tersedia → alasan', () => {
  const d = PF.detail(prof); assert.equal(d.find(x => x.label === 'Status hubungan').value, 'Hangat'); assert.equal(d.find(x => x.label === 'Ketersediaan').value, 'Bisa dihubungi');
  assert.equal(PF.detail({ contact: { ...c, avail: { ok: false, why: 'Sedang bekerja' } } }).find(x => x.label === 'Ketersediaan').value, 'Sedang bekerja');
});
t('Full Profile: semua tab ada; info sensitif tertutup di tab asalnya (identitas/keuangan/lokasi)', () => {
  const T = PF.tabs(prof, rows()); assert.deepEqual(Object.keys(T), PF.TABS.map(x => x.id));
  assert.deepEqual(T.identitas.priv.map(p => p.ask), ['phone', 'religion']); assert.equal(T.keuangan.priv[0].ask, 'finance'); assert.equal(T.lokasi.priv[0].ask, 'address');
  for (const k of ['identitas', 'keuangan', 'lokasi']) for (const p of T[k].priv) { assert.equal(p.closed, true); assert.equal(p.value, null); }
  assert.ok(!JSON.stringify(T).includes('0000-') && !JSON.stringify(T).includes('Jl.') && !JSON.stringify(T).includes('cukup'), 'tidak ada nilai sensitif di model');
});
t('setelah ditanya, nilai muncul hanya di tab terkait', () => {
  assert.equal(K.ask(S, P, c, 'phone', 1).granted, true); const T = PF.tabs(prof, rows());
  assert.match(T.identitas.priv[0].value, /^0000-\d{4}-\d{4}$/); assert.equal(T.identitas.priv[0].closed, false); assert.equal(T.lokasi.priv[0].closed, true);
});
t('bagian tanpa data diberi catatan jujur, bukan data karangan', () => {
  const T = PF.tabs(prof, rows()); assert.match(T.kebutuhan.note, /belum disimulasikan/); assert.equal(T.kebutuhan.rows.length, 0); assert.match(T.lokasi.note, /belum dilacak/); assert.match(T.karier.note, /belum tercatat/);
});
t('sosial/keuangan/riwayat memakai data server apa adanya', () => {
  const T = PF.tabs(prof, rows()); assert.match(T.sosial.rows.find(r => r.label === 'Terhubung dengan').value, /Sari/); assert.match(T.keuangan.rows[0].value, /dia berutang sisa Rp 50\.000/); assert.match(T.keuangan.rows[1].value, /keluar Rp 20\.000/); assert.equal(T.riwayat.rows[0].value, 'Kamu menyapa pertama kali.');
  const E0 = PF.tabs({ contact: c }, rows()); assert.equal(E0.riwayat.note, 'Belum ada kejadian penting.'); assert.equal(E0.keuangan.rows[0].value, 'Tidak ada');
});
console.log(`npcprofile: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
