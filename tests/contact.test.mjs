// 3D PRD SkillPack §C2 — nomor & email fiktif: format, unik, deterministik, save lama dimigrasi.
import assert from 'node:assert/strict';
import * as C from '../public/assets/js/engine/contact.js';
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; console.log('  ok  ' + n); } catch (e) { fail++; console.log('  GAGAL ' + n + '\n     ' + e.message); } };
const P = { seed: 20260105, nickname: 'Sari', name: 'Sari Wulandari' };
t('nomor default: format fiktif 0000-dddd-dddd, deterministik per seed', () => { const a = C.phoneFor(1, 'player'); assert.match(a, C.PHONE_RE); assert.equal(a, C.phoneFor(1, 'player')); assert.notEqual(a, C.phoneFor(2, 'player')); });
t('nomor unik: bentrok digeser, 5000 nomor tidak ada yang kembar', () => { const taken = []; for (let i = 0; i < 5000; i++) taken.push(C.phoneFor(7, 'k' + i, taken)); assert.equal(new Set(taken).size, 5000); const x = C.phoneFor(7, 'k0'); assert.notEqual(C.phoneFor(7, 'k0', [x]), x); });
t('email default fiktif @bizsim.test, valid, bersih dari tanda baca/aksen', () => { const e = C.emailFor('Sári Wulandari!', 9); assert.match(e, /^[a-z0-9.]+\.\d{4}@bizsim\.test$/); assert.equal(C.validateEmail(e), null); assert.equal(C.validateEmail(C.emailFor('', 1)), null); });
t('validasi telepon: tolak nomor asli/format salah/sudah dipakai', () => {
  for (const bad of ['', '081234567890', '0812-3456-7890', '0000-123-4567', '0000-12345-678', 'abc']) assert.ok(C.validatePhone(bad), bad);
  assert.equal(C.validatePhone('0000-1111-2222'), null); assert.ok(C.validatePhone('0000-1111-2222', ['0000-1111-2222'])); assert.equal(C.validatePhone('0000-1111-2222', ['0000-1111-2222'], '0000-1111-2222'), null);
});
t('validasi email: tolak email asli/format salah', () => { for (const bad of ['', 'a@gmail.com', 'sari@bizsim.com', 'sari@bizsim.test.id', '@bizsim.test', 'a b@bizsim.test', 'x@bizsim.test']) assert.ok(C.validateEmail(bad), bad); assert.equal(C.validateEmail('Sari.W-1@bizsim.test'.toLowerCase()), null); });
t('ensure: save lama dapat kontak; idempoten; tidak menimpa yang sudah ada', () => { const S = {}; const c = C.ensure(S, P); assert.match(c.phone, C.PHONE_RE); assert.equal(C.validateEmail(c.email), null); const copy = { ...c }; assert.deepEqual(C.ensure(S, P), copy); });
t('update: sukses menyimpan; gagal tidak mengubah state', () => {
  const S = {}; C.ensure(S, P); const before = JSON.stringify(S);
  assert.equal(C.update(S, P, { phone: '081234' }).ok, false); assert.equal(C.update(S, P, { email: 'x@gmail.com' }).ok, false); assert.equal(JSON.stringify(S), before);
  const r = C.update(S, P, { phone: '0000-4321-8765', email: 'Sari.Baru@bizsim.test' }); assert.ok(r.ok); assert.equal(S.contact.phone, '0000-4321-8765'); assert.equal(S.contact.email, 'sari.baru@bizsim.test');
  assert.equal(C.update(S, P, { phone: '0000-1111-2222' }, ['0000-1111-2222']).ok, false);
});
console.log(`\ncontact: ${pass} lulus, ${fail} gagal`); process.exit(fail ? 1 : 0);
