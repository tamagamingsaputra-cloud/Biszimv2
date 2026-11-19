// Paritas aturan identitas server (CJS) ↔ klien (ES): satu aturan, dua tempat — tidak boleh berbeda.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), SV = req('../server/identity-rules.cjs');
const CT = await import('../public/assets/js/engine/contact.js'), PP = await import('../public/assets/js/engine/publicplaces.js');
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };
const PH = ['0000-1234-5678', '0000-0000-0000', '081234567890', '0000-123-45678', '+62 812-3456-7890', '', ' 0000-1111-2222 ', '0001-1111-2222', '0000-1111-222a'];
const EM = ['tes.baru@bizsim.test', 'a@gmail.com', 'ab@bizsim.test', 'abc@bizsim.test', 'Tes@BizSim.test', 'tes@bizsim.test.com', '', '.tes@bizsim.test', 'a'.repeat(40) + '@bizsim.test', 'tes baru@bizsim.test'];
t('nomor: server & klien sepakat untuk 9 masukan', () => { for (const v of PH) assert.equal(!SV.checkIdentity({ phone: v }).error, !CT.validatePhone(v), 'nomor: ' + JSON.stringify(v)); });
t('email: server & klien sepakat untuk 10 masukan (server menormalkan huruf kecil seperti klien)', () => { for (const v of EM) assert.equal(!SV.checkIdentity({ email: v }).error, !CT.validateEmail(String(v).trim().toLowerCase()), 'email: ' + JSON.stringify(v)); });
t('agama: server menerima persis 6 agama klien + kosong, menolak lainnya', () => {
  assert.deepEqual(SV.FAITH_IDS, PP.FAITHS.map(f => f.id)); for (const f of PP.FAITHS) assert.equal(SV.checkIdentity({ religion: f.id }).value.religion, f.id);
  assert.equal(SV.checkIdentity({ religion: '' }).value.religion, ''); for (const x of ['animisme', 'ISLAM', 'xyz', 'null']) assert.ok(SV.checkIdentity({ religion: x }).error, x);
});
t('field yang tidak dikirim diabaikan (klien lama); nilai dinormalkan', () => { assert.deepEqual(SV.checkIdentity({ name: 'x' }).value, {}); assert.equal(SV.checkIdentity({ email: ' Tes@bizsim.test ' }).value.email, 'tes@bizsim.test'); });
t('nomor/email bawaan yang dibuat generator selalu lolos validasi server', () => { for (let s = 1; s < 200; s += 7) { assert.ok(!SV.checkIdentity({ phone: CT.phoneFor(s, 'player'), email: CT.emailFor('Sari Wulandari', s) }).error, 'seed ' + s); } });
console.log(`identity-rules: ${n} lulus`);
