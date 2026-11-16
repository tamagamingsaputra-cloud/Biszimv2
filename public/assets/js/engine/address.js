// Alamat terstruktur dunia game (3D PRD SkillPack §C1; V3 Big Update §6.4; V1.1 §2).
// Skema: wilayah → kota/kabupaten → provinsi → kecamatan → desa/kelurahan → jalan → nomor → ID lokasi.
// Semua FIKTIF; tidak pernah meminta alamat dunia nyata. Modul murni: tidak menyentuh DOM/server/THREE.
// Kota & provinsi MEMAKAI biodata yang sudah ada (P.city, P.province) — tidak ada sumber data kedua.
// Yang disimpan di save hanya locId + riwayat (S.address); teks alamat dirakit saat dibaca.
import { BUILDINGS } from '../world3d/city.js';

export const REGION = { id: 'kampung', code: 'KMP', wilayah: 'Pedesaan', kecamatan: 'Kec. Tanah Hijau', kodeKec: '01', desa: 'Desa Kampung BizSim' };
export const STREETS = ['Jl. Kenanga', 'Jl. Melati', 'Jl. Anggrek', 'Jl. Dahlia']; // satu jalan per baris kavling (j = 0..3)
const KAWASAN = { rumah: 'Permukiman', edu: 'Pendidikan', sehat: 'Kesehatan', umum: 'Fasilitas umum', transport: 'Transportasi', makan: 'Komersial', uang: 'Keuangan', belanja: 'Komersial', karier: 'Perkantoran', invest: 'Keuangan', bisnis: 'Komersial' };
const pad = (n, w = 2) => String(n).padStart(w, '0');

const text = a => [`${a.jalan} No. ${a.nomor}`, a.desa, a.kecamatan, a.kota, a.provinsi].filter(Boolean).join(', ');
const base = P => ({ wilayah: REGION.wilayah, kota: P?.city || '', provinsi: P?.province || '', kecamatan: REGION.kecamatan, desa: REGION.desa });

/** Bangunan yang punya alamat = bangunan sungguhan di peta (bukan lahan/hutan). */
export const addressable = () => BUILDINGS.filter(b => b.w > 0 && b.d > 0);

/** Alamat bangunan peta. nomor ganjil per kolom kavling: unik per (jalan, nomor). */
export function ofBuilding(id, P) {
  const b = BUILDINGS.find(x => x.id === id); if (!b || !(b.w > 0 && b.d > 0)) return null;
  const nomor = b.i * 2 + 1, a = {
    ...base(P), jalan: STREETS[b.j], nomor, locId: `${REGION.code}-${REGION.kodeKec}-J${b.j + 1}-N${pad(nomor)}`,
    buildingId: b.id, kawasan: KAWASAN[b.cat] || 'Lainnya', residential: b.cat === 'rumah', virtual: false, x: b.cx, z: b.cz,
  };
  a.text = text(a); return a;
}

/** Rumah warga (NPC) yang belum divisualisasikan di peta: alamat tetap & unik per seed, ditandai virtual (jujur). */
export function ofResident(seed, P) {
  const s = Math.abs(Math.floor(Number(seed) || 0)), nomor = 10 + Math.floor(s / STREETS.length) * 2; // genap ≥ 10 (bangunan: ganjil ≤ 9); (jalan, nomor) unik untuk setiap seed
  const a = {
    ...base(P), jalan: STREETS[s % STREETS.length], nomor, locId: `${REGION.code}-${REGION.kodeKec}-R${pad(s, 4)}`,
    buildingId: null, kawasan: KAWASAN.rumah, residential: true, virtual: true, x: null, z: null,
  };
  a.text = text(a); return a;
}

/** Cari alamat dari ID lokasi (bangunan peta atau rumah warga). */
export function resolve(locId, P) {
  const m = /^KMP-01-R(\d+)$/.exec(locId || ''); if (m) return ofResident(Number(m[1]), P);
  const b = addressable().find(x => ofBuilding(x.id, P)?.locId === locId); return b ? ofBuilding(b.id, P) : null;
}

/** Pastikan S.address ada (rumah awal pemain = bangunan 'home'). Aman dipanggil berulang; save lama dimigrasi. */
export function ensure(S) {
  const ad = S.address ||= { current: ofBuilding('home', null).locId, since: 0, history: [] };
  if (!Array.isArray(ad.history)) ad.history = [];
  return ad;
}
export const current = (S, P) => resolve(ensure(S).current, P);

/** Pindah rumah: hanya ke alamat hunian yang valid; alamat lama masuk riwayat; tidak ada alamat ganda. */
export function moveTo(S, P, locId, day = 0) {
  const ad = ensure(S), to = resolve(locId, P);
  if (!to) return { ok: false, error: 'Alamat tidak dikenal di dunia game.' };
  if (!to.residential) return { ok: false, error: 'Bukan hunian — tidak bisa dijadikan alamat tinggal.' };
  if (ad.current === to.locId) return { ok: false, error: 'Kamu sudah tinggal di alamat ini.' };
  ad.history.push({ locId: ad.current, from: ad.since, to: day }); ad.current = to.locId; ad.since = day;
  return { ok: true, address: to };
}
export const history = (S, P) => ensure(S).history.map(h => ({ ...h, address: resolve(h.locId, P) }));
