// BIZSIM STORAGE — inventaris 5 baris, berat, tas, penalti gerak, keausan tas, gudang rumah (V3 Master §7).
// Murni & deterministik: menerima objek `life` (S.life), tanpa tabel/save baru. Dipakai 2D dan 3D lewat engine/needs.js.
// USULAN (belum ditetapkan pemilik, lihat V3 §20): kolom, bobot dasar, rumus keausan. Semua di CFG agar mudah diubah.
export const CFG = {
  rows: 5, cols: 4,        // USULAN: 4 kolom × 5 baris = 20 slot dasar
  stack: 10,               // isi maksimum satu slot
  baseKg: 10,              // kapasitas berat tanpa tas
  slowFrom: 1.0, slowMax: 1.5, slowMin: 0.55, // rasio beban → pengali kecepatan jalan (linear)
  wearPerTick: 6,          // keausan tas per tick 30 menit pada beban 150% (skala linear dari 100%)
};
export const BAGS = {
  kain:   { name: 'Tas belanja kain', slots: 4,  kg: 5,  dur: 100 },
  ransel: { name: 'Ransel harian',    slots: 8,  kg: 12, dur: 100 },
  gunung: { name: 'Ransel gunung',    slots: 12, kg: 22, dur: 100 },
};
const W_KIND = { konsumsi: 0.4, toiletries: 0.8, botol: 0.5, vitamin: 0.1 }; // kg per satuan (per paket untuk `uses`)
export const unitKg = v => v.kg ?? W_KIND[v.kind] ?? (v.bag ? 0.5 : 0.5);
const count = v => v.uses != null ? 1 : (v.qty || 0);

export function ensure(L) { if (!L.stash) L.stash = {}; if (L.bag === undefined) L.bag = null; return L; }
export function capacity(L) {
  ensure(L); const b = L.bag && L.bag.dur > 0 ? BAGS[L.bag.id] : null;
  const f = b ? 0.5 + 0.5 * (L.bag.dur / b.dur) : 0; // tas aus menurunkan kapasitas berat (50%–100%)
  return { slots: CFG.rows * CFG.cols + (b ? b.slots : 0), kg: CFG.baseKg + (b ? b.kg * f : 0) };
}
export function slotsOf(inv) { return Object.values(inv).reduce((s, v) => s + Math.ceil(count(v) / CFG.stack), 0); }
export function kgOf(inv) { return Object.values(inv).reduce((s, v) => s + count(v) * unitKg(v), 0); }
export function usage(L) {
  const c = capacity(L), slots = slotsOf(L.inventory), kg = kgOf(L.inventory);
  return { slots, slotMax: c.slots, kg: Math.round(kg * 100) / 100, kgMax: Math.round(c.kg * 100) / 100, ratio: kg / c.kg, bag: L.bag };
}
/** Pengali kecepatan jalan (1 = normal). Turun linear di atas 100% beban, tidak pernah di bawah slowMin. */
export function speedFactor(L) {
  const r = usage(L).ratio; if (r <= CFG.slowFrom) return 1;
  return Math.max(CFG.slowMin, 1 - (Math.min(r, CFG.slowMax) - CFG.slowFrom) / (CFG.slowMax - CFG.slowFrom) * (1 - CFG.slowMin));
}
/** Tambah item. Bila slot penuh, SELURUH jumlah masuk gudang rumah (stash) — tidak pernah hilang. Mengembalikan 'inv' | 'stash'. */
export function add(L, item, qty = 1) {
  ensure(L); const key = item.kind || item.id;
  const put = (box) => {
    if (!box[key]) box[key] = { id: item.id, name: item.name, kind: item.kind || 'konsumsi', qty: 0, uses: item.uses != null ? 0 : undefined, fx: item.fx, min: item.min, health: item.health, bag: item.bag, kg: item.kg };
    if (item.uses != null) box[key].uses += item.uses * qty; else box[key].qty += qty;
  };
  const before = L.inventory[key] ? structuredClone(L.inventory[key]) : null;
  put(L.inventory);
  if (slotsOf(L.inventory) > usage(L).slotMax) { // batalkan, pindahkan ke gudang
    if (before) L.inventory[key] = before; else delete L.inventory[key];
    put(L.stash); return 'stash';
  }
  return 'inv';
}
/** Pindahkan satu jenis barang dari gudang ke inventaris bila muat. */
export function fromStash(L, key) {
  ensure(L); const v = L.stash[key]; if (!v) return { ok: false, error: 'Barang tidak ada di gudang.' };
  const item = { id: v.id, name: v.name, kind: v.kind, fx: v.fx, min: v.min, health: v.health, bag: v.bag, kg: v.kg }, n = count(v);
  const had = L.inventory[key] ? structuredClone(L.inventory[key]) : null;
  const dst = L.inventory[key] ||= { ...item, qty: 0, uses: v.uses != null ? 0 : undefined };
  if (v.uses != null) dst.uses += v.uses; else dst.qty += v.qty;
  if (slotsOf(L.inventory) > usage(L).slotMax) { if (had) L.inventory[key] = had; else delete L.inventory[key]; return { ok: false, error: 'Slot inventaris tidak cukup.' }; }
  delete L.stash[key]; return { ok: true, moved: n };
}
/** Pasang tas dari inventaris (item ber-`bag`). Tas lama kembali ke inventaris/gudang dengan kondisinya. */
export function equipBag(L, key) {
  ensure(L); const box = L.inventory[key] ? L.inventory : L.stash, v = box[key]; if (!v || !v.bag || !BAGS[v.bag]) return { ok: false, error: 'Bukan tas.' };
  const old = L.bag; v.qty--; if (v.qty <= 0) delete box[key]; // tas boleh dipasang langsung dari gudang (mis. dibeli saat inventaris penuh)
  L.bag = { id: v.bag, dur: v.dur ?? BAGS[v.bag].dur };
  if (old) { const o = { id: 'tas-' + old.id, name: BAGS[old.id].name + (old.dur <= 0 ? ' (rusak)' : ''), kind: 'tas-' + old.id, bag: old.id }; add(L, o, 1); L.inventory[o.kind] && (L.inventory[o.kind].dur = old.dur); }
  rebalance(L); return { ok: true };
}
export function unequipBag(L) {
  ensure(L); if (!L.bag) return { ok: false, error: 'Tidak memakai tas.' };
  const old = L.bag; L.bag = null; const k = 'tas-' + old.id;
  add(L, { id: k, name: BAGS[old.id].name + (old.dur <= 0 ? ' (rusak)' : ''), kind: k, bag: old.id }, 1);
  const box = L.inventory[k] || L.stash[k]; if (box) box.dur = old.dur; rebalance(L); return { ok: true };
}
/** Kapasitas menyusut (tas dilepas/rusak): barang berlebih dipindah ke gudang rumah, bukan dihapus. */
export function rebalance(L) {
  ensure(L); const moved = [];
  while (slotsOf(L.inventory) > usage(L).slotMax) {
    const keys = Object.keys(L.inventory); const k = keys[keys.length - 1], v = L.inventory[k];
    // pindah per satuan agar hanya selisih yang keluar
    const unit = v.uses != null ? null : 1;
    if (unit === null || count(v) <= 1) { (L.stash[k] ||= { ...v, qty: 0, uses: v.uses != null ? 0 : undefined }); if (v.uses != null) L.stash[k].uses += v.uses; else L.stash[k].qty += v.qty; delete L.inventory[k]; }
    else { v.qty--; (L.stash[k] ||= { ...v, qty: 0 }).qty++; }
    moved.push(v.name);
  }
  return moved;
}
/** Satu tick 30 menit: beban > kapasitas berat mengikis tas secara terukur. Tas rusak → rebalance. Mengembalikan peristiwa. */
export function wearTick(L) {
  ensure(L); const u = usage(L); if (!L.bag || L.bag.dur <= 0 || u.ratio <= 1) return null;
  const loss = CFG.wearPerTick * Math.min(1, (u.ratio - 1) / (CFG.slowMax - 1));
  L.bag.dur = Math.max(0, L.bag.dur - loss);
  if (L.bag.dur > 0) return { type: 'wear', dur: L.bag.dur };
  return { type: 'broke', moved: rebalance(L) };
}
