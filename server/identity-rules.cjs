// Aturan identitas kontak karakter (3D PRD SkillPack §C2/§E3): nomor/email FIKTIF + agama. Validasi sisi server untuk POST/PATCH /api/profile.
// Harus sama dengan public/assets/js/engine/contact.js & publicplaces.js (dijaga tests/identity-rules.test.mjs).
const PHONE_RE = /^0000-\d{4}-\d{4}$/, EMAIL_RE = /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]@bizsim\.test$/;
const FAITH_IDS = ['islam', 'kristen', 'katolik', 'hindu', 'buddha', 'konghucu'];

/**
 * Periksa field identitas pada body. Field yang tidak dikirim diabaikan (klien lama tetap jalan).
 * Hasil: { error } atau { value: { phone?, email?, religion? } } — hanya field yang dikirim.
 */
function checkIdentity(b = {}) {
  const value = {};
  if (b.phone !== undefined) { const s = String(b.phone).trim(); if (!PHONE_RE.test(s)) return { error: 'Nomor HP game harus berformat 0000-1234-5678 (nomor fiktif, bukan nomor asli).' }; value.phone = s; }
  if (b.email !== undefined) { const s = String(b.email).trim().toLowerCase(); if (!EMAIL_RE.test(s)) return { error: 'Email game harus berbentuk nama@bizsim.test (huruf kecil/angka, 3–32 karakter). Jangan memakai email asli.' }; value.email = s; }
  if (b.religion !== undefined) { const s = String(b.religion).trim(); if (s !== '' && !FAITH_IDS.includes(s)) return { error: 'Agama tidak dikenal. Pilih salah satu: Islam, Kristen Protestan, Katolik, Hindu, Buddha, Konghucu.' }; value.religion = s; }
  return { value };
}
module.exports = { PHONE_RE, EMAIL_RE, FAITH_IDS, checkIdentity };
