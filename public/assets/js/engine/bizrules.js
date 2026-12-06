// Poin 8 — aturan bisnis (murni, deterministik): perizinan, pajak usaha, persaingan, validasi parameter.
import { hrand, clamp } from './rng.js';

/** Perizinan: NIB (semua usaha) + izin sektor. Biaya dibayar saat membuka; usaha belum boleh berjualan sampai izin terbit. */
export const NIB = { name: 'NIB (Nomor Induk Berusaha)', fee: 0, days: 1 };
export const SECTOR_PERMIT = {
  'Ritel': { name: 'Izin usaha perdagangan', fee: 150_000, days: 3 },
  'F&B': { name: 'Laik higiene & sertifikat PIRT', fee: 450_000, days: 7 },
  'Jasa': { name: 'Izin usaha jasa', fee: 250_000, days: 4 },
  'E-commerce': { name: 'Izin usaha perdagangan elektronik', fee: 200_000, days: 3 },
  'Fashion': { name: 'Izin usaha perdagangan', fee: 200_000, days: 3 },
  'Otomotif': { name: 'Izin usaha bengkel', fee: 600_000, days: 7 },
  'Jasa B2B': { name: 'Izin usaha jasa & kontrak', fee: 500_000, days: 5 },
  'Logistik': { name: 'Izin angkutan barang', fee: 900_000, days: 10 },
  'Manufaktur': { name: 'Izin industri & PIRT/BPOM', fee: 1_200_000, days: 14 },
};
export function permitFor(cat) {
  const s = SECTOR_PERMIT[cat.sector] || { name: 'Izin usaha', fee: 200_000, days: 3 };
  return { items: [{ ...NIB }, { ...s }], fee: NIB.fee + s.fee, days: Math.max(NIB.days, s.days) };
}
/** Hari izin terbit; usaha lama (tanpa permitDay) dianggap sudah berizin. */
export const PERMIT_VALID_DAYS = 360, PERMIT_WARN_DAYS = 14;
/** Izin berlaku setelah terbit dan sebelum masa berlaku habis (usaha lama tanpa field = selalu berizin). */
export const permitActive = (b, day) => (b.permitDay == null || day >= b.permitDay) && (b.permitUntil == null || day < b.permitUntil);
export const permitExpired = (b, day) => b.permitUntil != null && day >= b.permitUntil;
/** Biaya perpanjangan = 50% biaya izin sektor (min Rp100.000). */
export const renewalFee = cat => Math.max(100_000, Math.round(permitFor(cat).fee * 0.5));

/** PPh 21 gaji bulanan (disederhanakan): penghasilan di atas PTKP Rp4,5 jt/bulan dikenai 5% s.d. Rp5 jt di atasnya, 15% sisanya. */
export const PPH21 = { ptkpMonthly: 4_500_000, band: 5_000_000, r1: 0.05, r2: 0.15 };
export function pph21(gross) { const x = Math.max(0, gross - PPH21.ptkpMonthly); return Math.round(Math.min(x, PPH21.band) * PPH21.r1 + Math.max(0, x - PPH21.band) * PPH21.r2); }

/** Pajak usaha: PPh final UMKM 0,5% dari omzet; omzet s.d. Rp500 juta per tahun pajak bebas. */
export const TAX = { rate: 0.005, freeYear: 500_000_000 };
export const taxYearOf = day => Math.floor(day / 360);
/** Tambah omzet harian ke akumulasi tahun pajak; kembalikan {ty,rev}. */
export function accrue(b, day, revenue) {
  const ty = taxYearOf(day); if (!b.tax || b.tax.ty !== ty) b.tax = { ty, rev: 0, paid: 0, due: 0 };
  const before = b.tax.rev; b.tax.rev += revenue; const taxable = Math.max(0, b.tax.rev - TAX.freeYear) - Math.max(0, before - TAX.freeYear);
  b.tax.due += taxable * TAX.rate; return b.tax;
}
/** Pajak terutang akhir bulan (dibulatkan), lalu nol-kan tagihan. */
export function settle(b) { if (!b.tax || b.tax.due < 1) return 0; const t = Math.round(b.tax.due); b.tax.due = 0; b.tax.paid += t; return t; }

/** Persaingan: kepadatan pesaing per lokasi & sektor (0,4–1,6), berubah pelan tiap kuartal; kualitas (rating, pemasaran) menahan dampaknya. */
export function density(seed, locId, sector, day) {
  const q = Math.floor(day / 90), a = hrand(seed, 'comp', locId, sector, q), b = hrand(seed, 'comp', locId, sector, q + 1), t = (day % 90) / 90;
  const base = hrand(seed, 'compbase', locId, sector) * 0.8 + 0.4; return clamp(base * 0.7 + (a * (1 - t) + b * t) * 1.2 * 0.3 + 0.12, 0.4, 1.6);
}
export function competitionFactor(seed, locId, sector, day, rating = 3, marketingDaily = 0, refPrice = 10_000) {
  const dn = density(seed, locId, sector, day), raw = clamp(1.15 - 0.25 * dn, 0.75, 1.05);
  const resist = clamp(1.4 - 0.2 * rating - 0.1 * Math.log10(1 + marketingDaily / Math.max(10_000, refPrice * 2)), 0.4, 1.2);
  return 1 - (1 - raw) * resist;
}

/** Validasi parameter usaha (dipakai buka usaha & ubah parameter). Kembalikan pesan galat atau null. */
export function checkParams(cat, o) {
  if (o.price != null && !(Number.isFinite(o.price) && o.price >= cat.refPrice * 0.25 && o.price <= cat.refPrice * 5)) return `Harga harus Rp ${Math.ceil(cat.refPrice * 0.25).toLocaleString('id-ID')}–${Math.floor(cat.refPrice * 5).toLocaleString('id-ID')} (0,25×–5× harga acuan).`;
  if (o.marketingDaily != null && !(Number.isFinite(o.marketingDaily) && o.marketingDaily >= 0 && o.marketingDaily <= Math.max(2_000_000, cat.refPrice * 100))) return 'Anggaran pemasaran harian tidak valid (0 – Rp 2.000.000 atau 100× harga acuan).';
  if (o.staff != null && !(Number.isInteger(o.staff) && o.staff >= (cat.minStaff || 0) && o.staff <= cat.maxStaff)) return `Karyawan harus bilangan bulat ${cat.minStaff || 0}–${cat.maxStaff}.`;
  if (o.initialStock != null && !(Number.isInteger(o.initialStock) && o.initialStock >= 0)) return 'Stok awal harus bilangan bulat ≥ 0.';
  if (o.loan != null && !(Number.isFinite(o.loan) && o.loan >= 0)) return 'Jumlah pinjaman tidak valid.';
  return null;
}
