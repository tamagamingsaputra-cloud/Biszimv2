// Rupa karakter pemain (V7 §07): murni data, tanpa three.js agar bisa dites di Node. Dipetakan dari profil (jenis kelamin, umur).
export const AGE_BANDS = [['anak', 0, 12], ['remaja', 13, 19], ['dewasamuda', 20, 35], ['dewasa', 36, 50], ['lansia', 51, 200]];
export function ageBand(years) { const v = Number(years); if (years == null || !Number.isFinite(v)) return 'dewasamuda'; const y = Math.max(0, Math.floor(v)); return (AGE_BANDS.find(([, a, b]) => y >= a && y <= b) || AGE_BANDS[2])[0]; }
/** lookFor({gender:'L'|'P', age, hijab}) → opsi makeHuman. Hijab hanya bila diminta pemain (tidak diasumsikan). */
export function lookFor({ gender = 'L', age = 25, hijab = false, glasses = false, headphones = false } = {}) {
  const female = gender === 'P', band = ageBand(age);
  return { female, age: band, hairStyle: female ? 'panjang' : (band === 'lansia' ? 'botak' : 'pendek'), hijab: female && hijab ? 0xf1f5f9 : null, glasses: glasses ? 0x1f2937 : null, headphones: headphones ? 0xe11d48 : null, shirt: female ? 0xdb2777 : 0x2f6fbf, ...(band === 'lansia' && { hair: 0xd1d5db }) };
}

/* ——— Penampilan SEMUA karakter (pemain, NPC kontak, warga, pekerja): pekerjaan → peran/seragam, kontak → warga, mood → ekspresi.
   Murni (tanpa three.js) agar bisa dites di Node. ——— */
// Urutan penting: pola yang lebih spesifik lebih dulu ("Magang Dukungan Teknologi" = pegawai magang, bukan pengembang).
const JOB_ROLES = [
  [/pelajar|siswa|murid|mahasiswa/i, 'pelajar'], [/magang|rekan kerja/i, 'pegawai'],
  [/kurir/i, 'kurir'], [/angkut|buruh|kuli/i, 'buruh'],
  [/pelayan|kasir|barista|karyawan toko|supervisor toko|penjaga toko/i, 'pelayan'],
  [/developer|engineer|programmer|\bdev\b/i, 'developer'],
  [/dokter/i, 'dokter'], [/perawat|bidan/i, 'perawat'], [/guru|dosen|mentor/i, 'guru'],
  [/petani|peternak|nelayan/i, 'petani'], [/pedagang|penjual/i, 'pedagang'], [/sopir|driver|supir/i, 'sopir'],
  [/teknisi|montir|mekanik/i, 'teknisi'], [/pabrik|operator/i, 'pabrik'], [/penjahit/i, 'penjahit'],
  [/polisi/i, 'polisi'], [/pemadam/i, 'pemadam'], [/koki|juru masak/i, 'koki'],
  [/admin|akunt|marketing|sales|kantor|supervisor|manajer|manager|staf|pegawai/i, 'pegawai'],
];
export const JOB_ROLE_IDS = ['pelajar', 'pegawai', 'kurir', 'buruh', 'pelayan', 'developer', 'dokter', 'perawat', 'guru', 'petani', 'pedagang', 'sopir', 'teknisi', 'pabrik', 'penjahit', 'polisi', 'pemadam', 'koki', 'warga'];
/** Judul pekerjaan (pemain: JOB_CATALOG, NPC: kolom job relasi) → id peran visual. Tak dikenal → 'warga' (pakaian sehari-hari). */
export function roleForJob(title) { const t = String(title || ''); for (const [re, role] of JOB_ROLES) if (re.test(t)) return role; return 'warga'; }
/** Jenis kelamin NPC kontak. Data relasi tidak menyimpan gender → diturunkan: sebutan di nama (Ibu/Bu = P, Bapak/Pak = L), selain itu deterministik dari id. */
export function contactFemale(c) {
  const n = String(c?.name || ''), k = String(c?.kind || '');
  if (k === 'ibu' || /^(ibu|bu)\b/i.test(n)) return true; if (k === 'bapak' || /^(bapak|pak)\b/i.test(n)) return false;
  let h = 0; for (const ch of String(c?.id || n)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 2 === 1;
}
/** Kontak yang dipetakan ke warga ke-seed (aturan SAMA dengan npcPrep di services.js): hanya 1 dari 3 warga yang dikenal. */
export function residentContact(seed, contacts) {
  if (seed % 3 !== 0) return null; const cs = (contacts || []).filter(c => c && c.alive !== false); return cs.length ? cs[Math.floor(seed / 3) % cs.length] : null;
}
/** Rupa warga dari kontak relasi: peran dari pekerjaan, usia dari umur, gender turunan. */
export function lookOfContact(c) { return { role: roleForJob(c.job), age: ageBand(c.age), female: contactFemale(c) }; }
/** Ekspresi dari mood/stres (0–100). Dipakai pemain (kebutuhan) dan NPC (mood kontak). */
export function moodExpr(mood, stress = 0) { const m = Number(mood), s = Number(stress); if (Number.isFinite(s) && s >= 80) return 'marah'; if (!Number.isFinite(m)) return 'netral'; return m >= 75 ? 'senang' : m <= 25 ? 'sedih' : m <= 40 && Number.isFinite(s) && s >= 60 ? 'kaget' : 'netral'; }
