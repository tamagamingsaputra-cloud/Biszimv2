// Poin 4 — kehadiran sekolah dari kejadian NYATA di dunia game (bukan acak murni).
// Klien mencatat per hari: total = jumlah tick (30 menit) dalam jam sekolah, ticks = berapa tick karakter benar-benar berstatus "di sekolah"
// (aktivitas lain / perjalanan / tidur menggeser status), sick = kesehatan kritis di jam sekolah. Server memvalidasi & menentukan status.
const MIN_PRESENT = 0.5; // minimal separuh jam sekolah dihadiri
/** Bersihkan petunjuk kehadiran dari klien → { [day]: {total,ticks,sick} } hanya yang valid. */
function cleanHints(raw, { minDay = -Infinity, maxDay = Infinity } = {}) {
  const out = {}; if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const day = Number(k); if (!Number.isInteger(day) || day < minDay || day > maxDay || !v || typeof v !== 'object') continue;
    const total = Math.floor(Number(v.total)), ticks = Math.floor(Number(v.ticks));
    if (!(total >= 1 && total <= 48) || !(ticks >= 0 && ticks <= total)) continue;
    out[day] = { total, ticks, sick: v.sick === true };
  }
  return out;
}
/** Status hari sekolah. hint=undefined (hari tak teramati, mis. perangkat lain) → null: pakai undian seed (perilaku lama). */
function statusFor(hint) {
  if (!hint) return null;
  if (hint.sick) return 'sakit';
  return hint.ticks / hint.total >= MIN_PRESENT ? 'hadir' : 'alpa';
}
module.exports = { MIN_PRESENT, cleanHints, statusFor };
