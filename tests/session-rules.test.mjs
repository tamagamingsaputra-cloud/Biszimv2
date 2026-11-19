// POIN 3 — aturan akun/sesi/simpanan server (murni, tanpa express/database): ID pengunjung, anti-reset karakter, validasi save.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const SR = createRequire(import.meta.url)('../server/session-rules.cjs');
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };
const GOOD = 'bzv-123e4567-e89b-12d3-a456-426614174000';

t('produksi: ID kosong/pendek/berkarakter aneh/berawalan qa- ditolak (tidak ada fallback bersama)', () => {
  for (const bad of ['', undefined, null, 'abc', 'bzv-<script>', 'a b c d e f', 'qa-pemain1', 'qa-' + 'x'.repeat(20)]) assert.equal(SR.visitorId(bad, { prod: true }), '', String(bad));
  assert.equal(SR.visitorId(GOOD, { prod: true }), GOOD); assert.equal(SR.visitorId('  ' + GOOD + ' ', { prod: true }), GOOD);
});
t('lokal: boleh ID uji qa-…, kosong → local-dev (hanya server lokal)', () => {
  assert.equal(SR.visitorId('qa-uji1'), 'qa-uji1'); assert.equal(SR.visitorId(''), 'local-dev'); assert.equal(SR.visitorId(undefined), 'local-dev');
});
t('ID dipotong 120 karakter (tak bisa membanjiri DB)', () => { assert.equal(SR.visitorId('a'.repeat(300)).length, 120); });
t('buat karakter: akun baru boleh; akun yang sudah punya karakter ditolak 409 kecuali replace:true', () => {
  assert.equal(SR.checkCreate(null, {}).ok, true); assert.equal(SR.checkCreate({ profile: null }, {}).ok, true);
  const ex = { profile: { name: 'A' } };
  for (const b of [{}, { replace: false }, { replace: 'true' }, { replace: 1 }]) { const r = SR.checkCreate(ex, b); assert.equal(r.status, 409); assert.equal(r.code, 'exists'); assert.match(r.error, /sudah ada/); }
  assert.equal(SR.checkCreate(ex, { replace: true }).ok, true);
});
t('save: tanpa profil → 404; bukan objek/array/null → 400', () => {
  assert.equal(SR.checkSave(null, {}).status, 404); assert.equal(SR.checkSave({ profile: null }, {}).status, 404);
  const P = { profile: {}, charId: 'CHR-AAAA1111' };
  for (const g of [null, undefined, 'x', 5, [], [1]]) assert.equal(SR.checkSave(P, g).status, 400, JSON.stringify(g));
});
t('save: milik karakter LAIN (CHR- berbeda) ditolak 409 "char"; karakter sama diterima', () => {
  const P = { profile: {}, charId: 'CHR-AAAA1111' };
  const r = SR.checkSave(P, { charId: 'CHR-BBBB2222', player: {} }); assert.equal(r.status, 409); assert.equal(r.code, 'char');
  assert.equal(SR.checkSave(P, { charId: 'CHR-AAAA1111', player: {} }).ok, true);
});
t('save: fixture uji lama (charId bukan format CHR-) tetap diterima — tidak merusak suite server', () => {
  assert.equal(SR.checkSave({ profile: {}, charId: 'CHR-AAAA1111' }, { charId: 'c', createdAt: 1, player: {} }).ok, true);
  assert.equal(SR.checkSave({ profile: {}, charId: 'CHR-AAAA1111' }, { createdAt: 1 }).ok, true);
});
console.log(`session-rules: ${n} lulus`);
