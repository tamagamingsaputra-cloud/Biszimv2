// 3D PRD SkillPack §C1 + V3 Big Update §6.4 — alamat terstruktur, unik, riwayat pindah, rumah warga.
import assert from 'node:assert/strict';
import * as AD from '../public/assets/js/engine/address.js';
import { BUILDINGS, inWorld } from '../public/assets/js/world3d/city.js';
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
const P = { city: 'Tanjung Asri', province: 'Pesisir Timur' };

t('setiap bangunan peta punya alamat lengkap (wilayah→kota→kec→desa→jalan→nomor→ID)', () => {
  const list = AD.addressable(); assert.equal(list.length, 17);
  for (const b of list) { const a = AD.ofBuilding(b.id, P); for (const k of ['wilayah', 'kota', 'provinsi', 'kecamatan', 'desa', 'jalan', 'locId', 'kawasan']) assert.ok(a[k], b.id + ' ' + k); assert.ok(Number.isInteger(a.nomor)); assert.ok(a.text.includes(a.jalan) && a.text.includes('Tanjung Asri')); }
});
t('lahan/hutan bukan alamat', () => assert.equal(AD.ofBuilding('field', P), null));
t('ID lokasi unik & pasangan (jalan,nomor) unik', () => {
  const as = AD.addressable().map(b => AD.ofBuilding(b.id, P));
  assert.equal(new Set(as.map(a => a.locId)).size, as.length); assert.equal(new Set(as.map(a => a.jalan + '|' + a.nomor)).size, as.length);
});
t('koordinat dunia ada di dalam peta', () => { for (const b of AD.addressable()) { const a = AD.ofBuilding(b.id, P); assert.ok(inWorld(a.x, a.z), b.id); } });
t('kota & provinsi mengikuti biodata (tidak ada sumber kedua)', () => { assert.equal(AD.ofBuilding('home', { city: 'Madiun', province: 'Pesisir Timur' }).kota, 'Madiun'); assert.equal(AD.ofBuilding('home', null).kota, 'Kab. Tanah Hijau', 'tanpa biodata → nama kota fiktif wilayah, bukan kosong'); });
t('resolve: ID → alamat sama; ID asing → null', () => { const a = AD.ofBuilding('bank', P); assert.deepEqual(AD.resolve(a.locId, P), a); assert.equal(AD.resolve('XXX', P), null); });
t('rumah warga: unik per seed, virtual, tidak bentrok dengan bangunan', () => {
  const rs = Array.from({ length: 200 }, (_, s) => AD.ofResident(s, P));
  assert.equal(new Set(rs.map(r => r.locId)).size, 200); assert.ok(rs.every(r => r.virtual && r.residential));
  const used = new Set(AD.addressable().map(b => { const a = AD.ofBuilding(b.id, P); return a.jalan + '|' + a.nomor; }));
  assert.ok(rs.every(r => !used.has(r.jalan + '|' + r.nomor)));
  assert.equal(new Set(Array.from({ length: 600 }, (_, k) => { const r = AD.ofResident(k, P); return r.jalan + '|' + r.nomor; })).size, 600, 'pasangan (jalan,nomor) unik');
  assert.deepEqual(AD.ofResident(7, P), AD.ofResident(7, P)); assert.deepEqual(AD.resolve(rs[7].locId, P), rs[7]);
});
t('ensure: rumah awal = bangunan home; save lama dimigrasi; idempoten', () => {
  const S = {}; const ad = AD.ensure(S); assert.equal(ad.current, AD.ofBuilding('home', P).locId); assert.deepEqual(AD.ensure(S), ad);
  const old = { address: { current: ad.current, since: 0 } }; assert.ok(Array.isArray(AD.ensure(old).history));
});
t('pindah rumah: riwayat tersimpan, alamat aktif berubah', () => {
  const S = {}; AD.ensure(S); const to = AD.ofResident(5, P), r = AD.moveTo(S, P, to.locId, 12);
  assert.ok(r.ok); assert.equal(AD.current(S, P).locId, to.locId); const h = AD.history(S, P);
  assert.equal(h.length, 1); assert.equal(h[0].address.locId, AD.ofBuilding('home', P).locId); assert.equal(h[0].to, 12);
});
t('pindah ditolak: bukan hunian / sama / tak dikenal; state tidak berubah', () => {
  const S = {}; AD.ensure(S); const before = JSON.stringify(S);
  assert.equal(AD.moveTo(S, P, AD.ofBuilding('bank', P).locId, 3).ok, false);
  assert.equal(AD.moveTo(S, P, AD.ofBuilding('home', P).locId, 3).ok, false);
  assert.equal(AD.moveTo(S, P, 'nope', 3).ok, false); assert.equal(JSON.stringify(S), before);
});
console.log(`\naddress: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
