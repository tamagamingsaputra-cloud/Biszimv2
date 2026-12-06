// LOGISTIK PASOKAN — murni & deterministik. Menghubungkan pemasok (hub wilayah), lokasi usaha, ongkos angkut,
// waktu tempuh, kerusakan/kehilangan di jalan, dan kapasitas gudang. Dipakai engine bisnis (business.js) dan Core.
import { hrand } from './rng.js';

export const LOC_REGION = { pacitan: 'pedesaan', malang: 'perkotaan', sleman: 'perkotaan', bekasi: 'perkotaan', jaksel: 'metropolitan', online: 'perkotaan' };
export const HUB = { murah: 'perkotaan', stabil: 'metropolitan' };
const ORDER = { pedesaan: 0, perkotaan: 1, metropolitan: 2 };
export const HUB_LOC = { murah: 'malang', stabil: 'jaksel' }; // kota hub tiap pemasok (lokasi usaha yang sama = satu kota)
/** 0 satu kota · 1 satu wilayah beda kota · 2 wilayah bersebelahan · 3 lintas wilayah jauh */
export const HOP = [
  { label: 'satu kota', freight: 0.02, days: 0, dmg: 0.003 },
  { label: 'satu wilayah, beda kota', freight: 0.03, days: 0, dmg: 0.004 },
  { label: 'wilayah bersebelahan', freight: 0.06, days: 1, dmg: 0.008 },
  { label: 'lintas wilayah jauh', freight: 0.10, days: 2, dmg: 0.014 },
];
const tierOf = (fromLoc, fromRegion, toLoc) => { if (fromLoc && fromLoc === toLoc && toLoc !== 'online') return 0; const d = Math.abs((ORDER[fromRegion] ?? 1) - (ORDER[LOC_REGION[toLoc]] ?? 1)); return d === 0 ? 1 : d + 1; };
export const hopOf = (supplierId, locId) => tierOf(HUB_LOC[supplierId], HUB[supplierId], locId);

/** Rantai usaha pemain: sumber (produsen) → tujuan (toko) yang boleh dipasok langsung dari gudang usaha sendiri. */
export const CHAIN = { manufaktur: ['warung', 'minimarket', 'tokoonline'] };
export const canSupply = (src, dest) => !!src && !!dest && src.bid !== dest.bid && src.status !== 'tutup' && (CHAIN[src.typeId] || []).includes(dest.typeId);
/** Kuotasi transfer internal: barang dihitung pada biaya rata-rata sumber (tanpa laba antar-usaha, tanpa kas keluar kecuali ongkir). */
export function quoteInternal(src, dest, qty) {
  const avg = src.stock > 0 ? src.stockValue / src.stock : 0, h = HOP[tierOf(src.location, LOC_REGION[src.location], dest.location)], goods = Math.round(qty * avg), freight = Math.max(1, Math.round(goods * h.freight));
  return { goods, freight, total: goods + freight, days: 1 + h.days, dmgRate: Math.min(0.2, h.dmg * (1 + 0.03 * 6)), route: h.label };
}
export const HOLD_RATE = 0.0004; // biaya simpan gudang per hari dari nilai stok

/** Kapasitas gudang (unit) = 3 minggu permintaan dasar, minimal 30. */
export const stockCap = cat => Math.max(30, Math.ceil(cat.baseDemand * 21));
export const freeSpace = (cat, b) => Math.max(0, stockCap(cat) - Math.floor(b.stock || 0) - (b.pending || []).reduce((s, o) => s + o.qty, 0));

/** Kuotasi: barang + ongkir (persentase nilai barang menurut jarak hub→lokasi), tambahan hari, laju kerusakan. */
export function quote(cat, supplier, qty, locId, heavyWeather = false) {
  const h = HOP[hopOf(supplier.id, locId)], goods = Math.round(qty * cat.unitCost * supplier.costMult), freight = Math.round(goods * h.freight);
  const dmgRate = Math.min(0.2, h.dmg * (1 + (1 - supplier.reliability) * 6) * (heavyWeather ? 1.8 : 1));
  return { goods, freight, total: goods + freight, extraDays: h.days, dmgRate, route: h.label, hub: HUB[supplier.id] };
}
/** Unit rusak/hilang saat tiba (pembulatan stokastik deterministik). */
export const damagedUnits = (seed, bid, o) => Math.min(o.qty, Math.floor(o.qty * (o.dr || 0) + hrand(seed, 'dmg', bid, o.arriveDay, o.qty)));
export const routeTier = tierOf;
