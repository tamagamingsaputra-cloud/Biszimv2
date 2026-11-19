// Alamat terstruktur dunia game (3D PRD SkillPack §C1; V3 Big Update §6.4; V1.1 §2).
// Skema: wilayah → kota/kabupaten → provinsi → kecamatan → desa/kelurahan → jalan → nomor → ID lokasi. SATU alamat per bangunan/rumah, per wilayah.
// Semua FIKTIF; tidak pernah meminta alamat dunia nyata. Modul murni: tidak menyentuh DOM/server/THREE (data wilayah dari world3d/regions.js).
// Kota & provinsi di WILAYAH ASAL karakter MEMAKAI biodata (P.city, P.province) — tidak ada sumber data kedua; wilayah lain memakai nama kota fiktifnya.
// Yang disimpan di save hanya locId + riwayat (S.address); teks alamat dirakit saat dibaca.
import { REGIONS, REGION_IDS, DEFAULT_REGION, regionOfCity } from '../world3d/regions.js';

export const regionIdOf = P => regionOfCity(P?.city);
export { REGION_IDS };
const R_OF_CODE = Object.fromEntries(Object.values(REGIONS).map(r => [r.code, r.id]));
const KAWASAN = { rumah: 'Permukiman', edu: 'Pendidikan', sehat: 'Kesehatan', umum: 'Fasilitas umum', transport: 'Transportasi', makan: 'Komersial', uang: 'Keuangan', belanja: 'Komersial', karier: 'Perkantoran', invest: 'Keuangan', bisnis: 'Komersial' };
const pad = (n, w = 2) => String(n).padStart(w, '0');
const RID = id => (REGIONS[id] ? id : DEFAULT_REGION);

const text = a => [`${a.jalan} No. ${a.nomor}`, a.desa, a.kecamatan, a.kota, a.provinsi].filter(Boolean).join(', ');
const base = (P, rid) => { const R = REGIONS[rid], home = regionIdOf(P) === rid; return { regionId: rid, wilayah: R.wilayah, kota: home ? (P?.city || R.kota) : R.kota, provinsi: home ? (P?.province || R.provinsi) : R.provinsi, kecamatan: R.kecamatan, desa: R.desa }; };

/** Bangunan yang punya alamat = bangunan sungguhan di peta wilayah (bukan lahan/sawah/hutan). */
export const addressable = (rid = DEFAULT_REGION) => REGIONS[RID(rid)].buildings.filter(b => b.w > 0 && b.d > 0);

/** Alamat bangunan peta. nomor ganjil per kolom kavling: unik per (jalan, nomor) di tiap wilayah. */
export function ofBuilding(id, P, regionId = DEFAULT_REGION) {
  const rid = RID(regionId), R = REGIONS[rid], b = R.buildings.find(x => x.id === id); if (!b || !(b.w > 0 && b.d > 0)) return null;
  const nomor = b.i * 2 + 1, a = {
    ...base(P, rid), jalan: R.streets[b.j], nomor, locId: `${R.code}-${R.kodeKec}-J${b.j + 1}-N${pad(nomor)}`,
    buildingId: b.id, kawasan: KAWASAN[b.cat] || 'Lainnya', residential: b.cat === 'rumah', virtual: false,
    x: R.grid.ox + 2 + b.i * 11 + Math.floor((9 - b.w) / 2) + b.w / 2, z: R.grid.oz + 2 + b.j * 11 + 1 + b.d / 2,
  };
  a.text = text(a); return a;
}

/** Rumah warga (NPC) yang belum divisualisasikan di peta: alamat tetap & unik per seed, ditandai virtual (jujur). Wilayah bawaan = wilayah asal karakter. */
export function ofResident(seed, P, regionId) {
  const rid = RID(regionId || regionIdOf(P)), R = REGIONS[rid], s = Math.abs(Math.floor(Number(seed) || 0)), nomor = 10 + Math.floor(s / R.streets.length) * 2; // genap ≥ 10 (bangunan: ganjil ≤ 11)
  const a = {
    ...base(P, rid), jalan: R.streets[s % R.streets.length], nomor, locId: `${R.code}-${R.kodeKec}-R${pad(s, 4)}`,
    buildingId: null, kawasan: KAWASAN.rumah, residential: true, virtual: true, x: null, z: null,
  };
  a.text = text(a); return a;
}

/** Cari alamat dari ID lokasi (bangunan peta atau rumah warga) di wilayah mana pun. */
export function resolve(locId, P) {
  const m = /^([A-Z]{3})-\d\d-R(\d+)$/.exec(locId || ''); if (m) return R_OF_CODE[m[1]] ? ofResident(Number(m[2]), P, R_OF_CODE[m[1]]) : null;
  const c = /^([A-Z]{3})-/.exec(locId || ''), rid = c && R_OF_CODE[c[1]]; if (!rid) return null;
  const b = addressable(rid).find(x => ofBuilding(x.id, P, rid)?.locId === locId); return b ? ofBuilding(b.id, P, rid) : null;
}

/** Pastikan S.address ada (rumah awal pemain = bangunan 'home' di wilayah asal biodata). Aman dipanggil berulang; save lama dimigrasi. */
export function ensure(S, P) {
  const ad = S.address ||= { current: ofBuilding('home', P || null, regionIdOf(P)).locId, since: 0, history: [] };
  if (!Array.isArray(ad.history)) ad.history = [];
  return ad;
}
export const current = (S, P) => resolve(ensure(S, P).current, P);
/** Wilayah tempat karakter tinggal (dari ID alamat sekarang). */
export const homeRegion = (S, P) => current(S, P)?.regionId || regionIdOf(P);

/** Pindah rumah: hanya ke alamat hunian yang valid; alamat lama masuk riwayat; tidak ada alamat ganda. */
export function moveTo(S, P, locId, day = 0) {
  const ad = ensure(S, P), to = resolve(locId, P);
  if (!to) return { ok: false, error: 'Alamat tidak dikenal di dunia game.' };
  if (!to.residential) return { ok: false, error: 'Bukan hunian — tidak bisa dijadikan alamat tinggal.' };
  if (ad.current === to.locId) return { ok: false, error: 'Kamu sudah tinggal di alamat ini.' };
  ad.history.push({ locId: ad.current, from: ad.since, to: day }); ad.current = to.locId; ad.since = day;
  return { ok: true, address: to };
}
export const history = (S, P) => ensure(S, P).history.map(h => ({ ...h, address: resolve(h.locId, P) }));
