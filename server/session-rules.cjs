// Aturan akun/sesi/simpanan (Poin 3 master prompt) — fungsi murni agar bisa diuji tanpa express/database.
// Dipakai server.cjs untuk: identitas pengunjung, pembuatan profil (anti-reset tak sengaja), dan validasi save.

const VID_RE = /^[A-Za-z0-9_.:-]{6,120}$/;
/** Awalan ID uji QA lokal (?visitor=X → qa-X). Di produksi ditolak: ID uji tidak boleh dipakai menyamar sebagai pemain lain. */
const QA_PREFIX = 'qa-';

/** ID pengunjung dari header. prod=true: wajib valid & bukan ID uji. prod=false: boleh kosong → 'local-dev'. */
function visitorId(raw, { prod = false } = {}) {
  const s = String(raw == null ? '' : raw).trim().slice(0, 120);
  if (prod) return VID_RE.test(s) && !s.startsWith(QA_PREFIX) ? s : '';
  return s || 'local-dev';
}

/**
 * POST /api/profile pada pengunjung yang SUDAH punya karakter akan menghapus seluruh dunianya.
 * Itu hanya boleh bila klien menyatakannya eksplisit (replace:true, setelah konfirmasi pengguna).
 */
function checkCreate(existing, body = {}) {
  if (existing && existing.profile && body.replace !== true) {
    return { status: 409, code: 'exists', error: 'Karakter sudah ada di akun ini (mungkin dibuat di tab lain). Muat ulang halaman; untuk karakter baru gunakan Settings → Buat karakter baru.' };
  }
  return { ok: true };
}

/** Format ID karakter nyata yang dibuat server (POST /api/profile). */
const CHAR_RE = /^CHR-[0-9A-F]{8}$/;

/**
 * Validasi save game sebelum ditulis. player = baris pemain di server.
 * Save harus berupa objek dunia BizSim. Bila save membawa ID karakter nyata (CHR-xxxxxxxx) yang BERBEDA dari
 * karakter di profil server, save ditolak: tab lama / perangkat lain yang masih memegang karakter sebelumnya
 * tidak boleh menimpa dunia karakter baru (lalu memaksa dunia baru dibuat ulang saat muat).
 * (ID non-CHR tidak diperiksa agar fixture uji server lama tetap valid.)
 */
function checkSave(player, game) {
  if (!player || !player.profile) return { status: 404, code: 'noprofile', error: 'Profil belum dibuat.' };
  if (!game || typeof game !== 'object' || Array.isArray(game)) return { status: 400, code: 'format', error: 'Format save tidak valid.' };
  if (typeof game.charId === 'string' && CHAR_RE.test(game.charId) && game.charId !== player.charId) {
    return { status: 409, code: 'char', error: 'Save ditolak: milik karakter lain (mungkin tab lama setelah karakter baru dibuat). Muat ulang halaman.' };
  }
  return { ok: true };
}

module.exports = { VID_RE, QA_PREFIX, CHAR_RE, visitorId, checkCreate, checkSave };
