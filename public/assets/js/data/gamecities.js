// Kota & provinsi FIKTIF dunia BizSim (paritas dengan server/gamecities.cjs — dijaga tes). Nama asli tidak dipakai di game.
// ALIAS hanya untuk data lama (sebelum v7.6.18) agar tetap terbaca.
export const LEGACY_CITY = { 'Pacitan': 'Tanjung Asri', 'Malang': 'Arunika', 'Surabaya': 'Bandar Nusa', 'Sleman': 'Sidomulyo', 'Yogyakarta': 'Mahardika', 'Semarang': 'Pelita Raya', 'Bandung': 'Giri Kencana', 'Jakarta Selatan': 'Adiwangsa' };
export const LEGACY_PROVINCE = { 'Jawa Timur': 'Pesisir Timur', 'DI Yogyakarta': 'Tanah Lestari', 'Jawa Tengah': 'Pusat Nusa', 'Jawa Barat': 'Giri Barat', 'DKI Jakarta': 'Ibu Kota Karsa' };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export const canonCity = c => own(LEGACY_CITY, c) ? LEGACY_CITY[c] : c;
export const canonProvince = p => own(LEGACY_PROVINCE, p) ? LEGACY_PROVINCE[p] : p;
