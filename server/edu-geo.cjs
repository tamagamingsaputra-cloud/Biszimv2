// Poin 4 — pendidikan × domisili. Fungsi murni (tanpa express/DB) agar dapat diuji.
// Kelas jarak antara kota domisili karakter dan kota institusi:
//   same-city    : satu kota (ongkos normal)
//   same-region  : kota berbeda, wilayah sama (ongkos ×1,5)
//   other-region : wilayah berbeda (jenjang dasar-menengah TIDAK dapat dihadiri harian; kuliah boleh dengan kos)
const GC = require('./gamecities.cjs');
const COMMUTE_MIN = { 'pedesaan|perkotaan': 90, 'metropolitan|perkotaan': 60, 'metropolitan|pedesaan': 150 }; // kunci = dua wilayah terurut alfabet; sama dengan TRIPS regions.js
const REGION_LABEL = { pedesaan: 'Pedesaan', perkotaan: 'Perkotaan', metropolitan: 'Metropolitan' };
const BOARD_PER_TERM = 900_000; // kos/asrama per periode (28 hari game) bagi mahasiswa luar wilayah

function geoClass(homeCity, instCity) {
  const h = GC.canonCity(homeCity), c = GC.canonCity(instCity);
  if (h === c) return 'same-city';
  return GC.regionOfCity(h) === GC.regionOfCity(c) ? 'same-region' : 'other-region';
}
function commuteMinutes(homeCity, instCity) {
  const a = GC.regionOfCity(homeCity), b = GC.regionOfCity(instCity);
  if (a === b) return 0;
  return COMMUTE_MIN[[a, b].sort().join('|')] || 0;
}
/** Pengali ongkos transport. */
const transportFactor = g => (g === 'other-region' ? 2 : g === 'same-region' ? 1.5 : 1);
/** Alasan penolakan pendaftaran karena domisili (kosong = boleh). PT lintas wilayah diizinkan (kos). */
function geoReason(stage, homeCity, instCity) {
  const g = geoClass(homeCity, instCity);
  if (g !== 'other-region' || stage === 'PT') return null;
  const hr = GC.regionOfCity(homeCity), cr = GC.regionOfCity(instCity);
  return `Sekolah ${stage} di wilayah ${REGION_LABEL[cr]} tidak bisa dihadiri harian dari domisili di ${REGION_LABEL[hr]} (± ${commuteMinutes(homeCity, instCity)} menit sekali jalan). Pilih sekolah di wilayah ${REGION_LABEL[hr]}.`;
}
module.exports = { COMMUTE_MIN, REGION_LABEL, BOARD_PER_TERM, geoClass, commuteMinutes, transportFactor, geoReason };
