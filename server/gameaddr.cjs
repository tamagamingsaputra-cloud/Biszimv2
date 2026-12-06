// Alamat & kontak FIKTIF untuk marketplace / Seller Center (Poin 3 — tidak boleh alamat, nomor, atau email dunia nyata).
// Jalan per wilayah HARUS sama dengan REGIONS[*].streets di public/assets/js/world3d/regions.js (paritas dijaga tests/gameaddr.test.mjs).
const GC = require('./gamecities.cjs');
const STREETS = {
  pedesaan: ['Jl. Kenanga', 'Jl. Melati', 'Jl. Anggrek', 'Jl. Dahlia'],
  perkotaan: ['Jl. Niaga Raya', 'Jl. Pasar Baru', 'Jl. Stasiun', 'Jl. Taman Kota'],
  metropolitan: ['Jl. Menara Raya', 'Jl. Cakrawala', 'Jl. Sentral Bisnis', 'Jl. Lintas Layang'],
};
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ADDR_RE = new RegExp('^(' + Object.values(STREETS).flat().map(esc).join('|') + ') No\\. ([1-9]\\d{0,2})$');
const FORMAT_HELP = 'Alamat harus berformat alamat game: "Jl. <nama jalan di wilayah kota itu> No. <nomor>", mis. "Jl. Kenanga No. 1". Alamat dunia nyata tidak dipakai.';

/** null bila alamat valid untuk kota (jalan harus milik wilayah kota tsb); selain itu pesan galat. */
function checkAddress(city, address) {
  const m = ADDR_RE.exec(String(address || '').trim());
  if (!m) return FORMAT_HELP;
  const region = GC.regionOfCity(city);
  if (!STREETS[region].includes(m[1])) return `${m[1]} tidak ada di ${city}. Jalan di ${city}: ${STREETS[region].join(', ')}.`;
  return null;
}
const isGameAddress = (city, address) => checkAddress(city, address) === null;
module.exports = { STREETS, ADDR_RE, FORMAT_HELP, checkAddress, isGameAddress };
