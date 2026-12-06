import assert from 'node:assert/strict';
import * as PP from '../public/assets/js/engine/publicplaces.js';
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
t('6 agama sesuai administrasi Indonesia, tiap agama punya tempat & aktivitas', () => { assert.deepEqual(PP.FAITHS.map(f => f.id), ['islam', 'kristen', 'katolik', 'hindu', 'buddha', 'konghucu']); for (const f of PP.FAITHS) assert.ok(f.label && f.place && f.rite); });
t('save lama: belum ada agama → tidak ada aksi ibadah', () => { const S = {}; assert.equal(PP.current(S), null); assert.equal(PP.worshipAction(PP.current(S)), null); assert.deepEqual(S.faith, { id: null, since: null }); });
t('set agama: valid tersimpan (+hari), tak dikenal ditolak, bisa dikosongkan', () => {
  const S = {}; assert.equal(PP.setFaith(S, 'hindu', 7).ok, true); assert.equal(S.faith.since, 7); assert.equal(PP.worshipAction(PP.current(S)).label, 'Sembahyang'); assert.match(PP.worshipAction(PP.current(S)).note, /pura/);
  assert.equal(PP.setFaith(S, 'hindu', 9).ok, true); assert.equal(S.faith.since, 7, 'tidak berubah bila sama'); assert.equal(PP.setFaith(S, 'xyz').ok, false); assert.equal(S.faith.id, 'hindu');
  assert.equal(PP.setFaith(S, '').ok, true); assert.equal(PP.current(S), null);
});
t('aksi taman & ibadah: efek berupa kebutuhan valid, durasi positif', () => { for (const a of [...PP.PARK_ACTIONS, PP.worshipAction(PP.FAITHS[0])]) { assert.ok(a.min > 0 && a.id && a.label); assert.ok(Object.keys(a.fx).every(k => ['mood', 'stress', 'energy', 'health', 'thirst', 'hygiene'].includes(k))); } });
console.log(`publicplaces: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
