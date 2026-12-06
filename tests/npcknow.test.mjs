// Privasi kartu NPC: tertutup → terbuka lewat tanya / hubungan dekat; deterministik, unik, persisten, tidak bocor.
import assert from 'node:assert/strict';
import * as K from '../public/assets/js/engine/npcknow.js';
import * as CT from '../public/assets/js/engine/contact.js';
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
const P = { seed: 11, city: 'Tanjung Asri', province: 'Pesisir Timur' };
const C = (o = {}) => ({ id: 'c1', name: 'Budi', cat: 'acquaintance', pers: 'ramah', trust: 20, close: 15, finance: 'cukup', ...o });
const fresh = () => { const S = {}; K.ensure(S); return S; };
// sudah sering bertemu (hari berbeda) — syarat "tidak memberi info pada pertemuan pertama"
const met = (S, id = 'c1', n = 6) => { for (let d = 1; d <= n; d++) K.meet(S, id, d); return S; };

t('default: semua info sensitif tertutup & tanpa nilai (tidak bocor di view)', () => {
  const S = fresh(), v = K.view(S, P, C(), 1); assert.equal(v.length, 4);
  for (const r of v) { assert.equal(r.open, false); assert.equal(r.value, null); }
});
t('tanya ditolak bila kepercayaan/kedekatan kurang; pesan jelas; tidak terbuka', () => {
  const S = met(fresh()), r = K.ask(S, P, C(), 'phone', 1); assert.ok(r.ok && !r.granted && /belum cukup/.test(r.message)); assert.equal(K.view(S, P, C(), 1)[0].open, false);
});
t('tanya diterima bila ambang terpenuhi; nilai fiktif tampil & persisten', () => {
  const S = met(fresh()), c = C({ trust: 60, close: 55 }); const r = K.ask(S, P, c, 'phone', 1); assert.ok(r.granted);
  const v = K.view(S, P, c, 1).find(x => x.key === 'phone'); assert.ok(v.open && v.how === 'tanya' && /^0000-\d{4}-\d{4}$/.test(v.value));
  assert.equal(K.view(JSON.parse(JSON.stringify(S)), P, c, 9).find(x => x.key === 'phone').value, v.value); // setelah save/load
});
t('kepribadian memengaruhi: pendiam butuh lebih, ramah lebih sedikit', () => {
  const mid = { trust: 44, close: 39 }; assert.ok(K.ask(met(fresh()), P, C({ ...mid, pers: 'ramah' }), 'phone', 1).granted); assert.ok(!K.ask(met(fresh()), P, C({ ...mid, pers: 'pendiam' }), 'phone', 1).granted);
});
t('hubungan dekat membuka otomatis: teman dekat (nomor, alamat, agama; keuangan tetap tertutup)', () => {
  const v = K.view(fresh(), P, C({ cat: 'close_friend', trust: 5, close: 5 }), 1);
  assert.deepEqual(v.filter(x => x.open).map(x => x.key), ['phone', 'address', 'religion']); assert.ok(v.every(x => !x.open || x.how === 'dekat')); assert.equal(v.find(x => x.key === 'finance').open, false);
});
t('sahabat/keluarga/pasangan membuka semuanya; kenalan/teman biasa tidak', () => {
  for (const cat of ['best_friend', 'family', 'romantic']) assert.ok(K.view(fresh(), P, C({ cat }), 1).every(x => x.open), cat);
  for (const cat of ['stranger', 'acquaintance', 'friend', 'coworker']) assert.ok(K.view(fresh(), P, C({ cat }), 1).every(x => !x.open), cat);
});
t('penolakan: jeda 1 hari, atau boleh tanya lagi bila kepercayaan naik ≥5', () => {
  const S = met(fresh()), c = C({ trust: 24, close: 18 }); assert.ok(!K.ask(S, P, c, 'phone', 5).granted);
  const again = K.ask(S, P, c, 'phone', 5); assert.ok(!again.granted && /nanti/.test(again.message)); assert.equal(K.status(S, c, 'phone', 5).canAsk, false);
  assert.equal(K.status(S, c, 'phone', 6).canAsk, true); assert.equal(K.status(S, { ...c, trust: 29 }, 'phone', 5).canAsk, true); assert.equal(K.status(S, { ...c, trust: 28 }, 'phone', 5).canAsk, false);
});
t('data NPC deterministik, stabil, unik (nomor HP, alamat), tidak bentrok dengan pemain', () => {
  const S = fresh(), ids = Array.from({ length: 150 }, (_, i) => 'n' + i), infos = ids.map(id => K.info(S, P, id));
  assert.equal(new Set(infos.map(i => i.phone)).size, 150); assert.equal(new Set(infos.map(i => i.n)).size, 150); assert.ok(!infos.some(i => i.phone === CT.ensure(S, P).phone));
  assert.deepEqual(K.info(S, P, 'n7'), infos[7]); assert.ok(infos.every(i => K.RELIGIONS.some(([n]) => n === i.religion)));
  const S2 = fresh(); assert.deepEqual(K.info(S2, P, 'n3'), K.info(S2, P, 'n3'));
});
t('alamat NPC tertutup lalu terbuka lewat tanya = alamat rumah warga unik (virtual)', () => {
  const S = met(fresh()), c = C({ trust: 80, close: 70 }); assert.ok(K.ask(S, P, c, 'address', 1).granted);
  const a = K.view(S, P, c, 1).find(x => x.key === 'address'); assert.ok(/Jl\. .* No\. \d+.*Tanjung Asri/.test(a.value), a.value);
});
t('tanya ulang field yang sudah terbuka aman (idempoten); field tak dikenal ditolak', () => { const S = fresh(), c = C({ cat: 'family' }); assert.ok(K.ask(S, P, c, 'phone', 1).already); assert.equal(K.ask(S, P, c, 'nik', 1).ok, false); });
t('pertemuan pertama: sekalipun percaya & dekat tinggi, nomor HP TIDAK diberikan (belum sering bertemu); tidak memakai jeda tanya', () => {
  const S = fresh(), c = C({ trust: 95, close: 95 }); const r = K.ask(S, P, c, 'phone', 1); assert.ok(r.ok && !r.granted && /baru kenal/.test(r.message) && /0\/3/.test(r.message));
  assert.equal(K.view(S, P, c, 1).find(x => x.key === 'phone').open, false); assert.equal(K.status(S, c, 'phone', 1).canAsk, true, 'penolakan karena belum kenal tidak memicu jeda');
});
t('familiaritas: pertemuan dihitung sekali per hari; nomor HP baru diberikan setelah 3 hari berbeda; keuangan butuh 6', () => {
  const S = fresh(), c = C({ trust: 95, close: 95 }); assert.deepEqual(K.meet(S, 'c1', 1), { fresh: true, count: 1 }); assert.deepEqual(K.meet(S, 'c1', 1), { fresh: false, count: 1 });
  K.meet(S, 'c1', 2); assert.ok(!K.ask(S, P, c, 'phone', 2).granted); K.meet(S, 'c1', 3); assert.ok(K.ask(S, P, c, 'phone', 3).granted);
  assert.ok(!K.ask(S, P, c, 'finance', 3).granted); for (let d = 4; d <= 6; d++) K.meet(S, 'c1', d); assert.ok(K.ask(S, P, c, 'finance', 6).granted);
  assert.equal(JSON.parse(JSON.stringify(S)).npcKnow.c1.meets.length, 6, 'ikut tersimpan di save');
});
t('hubungan dekat (teman dekat/keluarga) tetap otomatis tanpa syarat pertemuan', () => { assert.ok(K.view(fresh(), P, C({ cat: 'family' }), 1).every(x => x.open)); });
console.log(`\nnpcknow: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
