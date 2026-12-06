// Kota & provinsi FIKTIF dunia BizSim. Nama kota/provinsi asli tidak dipakai di game.
// ALIAS hanya untuk save/profil/alamat LAMA yang dibuat sebelum v7.6.18: dikonversi saat dibaca (tanpa migrasi DB massal).
const LEGACY_CITY = { 'Pacitan': 'Tanjung Asri', 'Malang': 'Arunika', 'Surabaya': 'Bandar Nusa', 'Sleman': 'Sidomulyo', 'Yogyakarta': 'Mahardika', 'Semarang': 'Pelita Raya', 'Bandung': 'Giri Kencana', 'Jakarta Selatan': 'Adiwangsa' };
const LEGACY_PROVINCE = { 'Jawa Timur': 'Pesisir Timur', 'DI Yogyakarta': 'Tanah Lestari', 'Jawa Tengah': 'Pusat Nusa', 'Jawa Barat': 'Giri Barat', 'DKI Jakarta': 'Ibu Kota Karsa' };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const canonCity = c => own(LEGACY_CITY, c) ? LEGACY_CITY[c] : c;
/** Wilayah tiap kota — HARUS sama dengan CITY_REGION di public/assets/js/world3d/regions.js (dijaga tests/regions.test + edu-geo.test). */
const CITY_REGION = { 'Tanjung Asri': 'pedesaan', 'Sidomulyo': 'perkotaan', 'Arunika': 'perkotaan', 'Mahardika': 'perkotaan', 'Pelita Raya': 'perkotaan', 'Bandar Nusa': 'metropolitan', 'Giri Kencana': 'metropolitan', 'Adiwangsa': 'metropolitan' };
const regionOfCity = c => CITY_REGION[canonCity(c)] || 'pedesaan';
const canonProvince = p => own(LEGACY_PROVINCE, p) ? LEGACY_PROVINCE[p] : p;
/** Salinan profil dengan kota/provinsi/tempat lahir dikonversi ke nama fiktif (profil lama). */
function canonProfile(p) {
  if (!p || typeof p !== 'object') return p;
  const o = { ...p };
  if (o.city) o.city = canonCity(o.city); if (o.province) o.province = canonProvince(o.province); if (o.birthPlace) o.birthPlace = canonCity(o.birthPlace);
  return o;
}
/** Provinsi fiktif tiap kota (paritas dengan CITIES di ui/onboarding.js dan market.cjs — diuji). */
const CITY_PROV = { 'Tanjung Asri': 'Pesisir Timur', 'Arunika': 'Pesisir Timur', 'Bandar Nusa': 'Pesisir Timur', 'Sidomulyo': 'Tanah Lestari', 'Mahardika': 'Tanah Lestari', 'Pelita Raya': 'Pusat Nusa', 'Giri Kencana': 'Giri Barat', 'Adiwangsa': 'Ibu Kota Karsa' };
const isGameCity = c => Object.prototype.hasOwnProperty.call(CITY_PROV, c);
/** Validasi tempat profil: kota domisili & tempat lahir HARUS kota game; provinsi diturunkan dari kota (klien tidak menentukan). */
function checkPlaces({ city, birthPlace }) {
  const c = canonCity(String(city || '').trim());
  if (!isGameCity(c)) return { error: `Kota domisili harus salah satu kota di dunia game: ${Object.keys(CITY_PROV).join(', ')}.` };
  const bp = birthPlace === undefined || birthPlace === '' ? c : canonCity(String(birthPlace).trim());
  if (!isGameCity(bp)) return { error: `Tempat lahir harus salah satu kota di dunia game: ${Object.keys(CITY_PROV).join(', ')}.` };
  return { city: c, province: CITY_PROV[c], birthPlace: bp };
}
module.exports = { CITY_PROV, isGameCity, checkPlaces, CITY_REGION, regionOfCity, LEGACY_CITY, LEGACY_PROVINCE, canonCity, canonProvince, canonProfile };
