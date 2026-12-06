// Poin 10 — hunian: kepemilikan/sewa rumah, bangun di tanah milik, perawatan, renovasi, interior (murni & deterministik; Core yang memotong/menambah uang).
// Satu hunian per wilayah (bangunan 'home' di tiap wilayah = hunianmu di sana). Rumah keluarga di wilayah asal = bawaan, gratis, tanpa renovasi.
import { hrand, clamp } from './rng.js';
import { LAND_COSTS } from '../data/investment-catalog.js';

export const YEAR = 360, MONTH = 30;
export const ROOMS = { kamar: { label: 'Kamar tidur', group: 'istirahat' }, dapur: { label: 'Dapur', group: 'makan' }, mandi: { label: 'Kamar mandi', group: 'bersih' }, ruang: { label: 'Ruang keluarga', group: 'luang' } };
/** Tipe hunian. price = harga pasar (tanah + bangunan). build = bisa dibangun di tanah sendiri. floors = jumlah lantai (batas koefisien dasar bangunan 60%). */
export const TYPES = {
  rumahkampung: { id: 'rumahkampung', region: 'pedesaan', name: 'Rumah Kampung Sederhana', m2: 36, floors: 1, price: 160_000_000, rent: 550_000, build: true },
  rumahkebun: { id: 'rumahkebun', region: 'pedesaan', name: 'Rumah Kampung Berhalaman', m2: 70, floors: 1, price: 340_000_000, rent: 1_100_000, build: true },
  rumahkota: { id: 'rumahkota', region: 'perkotaan', name: 'Rumah Tipe 45 (perumahan)', m2: 45, floors: 1, price: 420_000_000, rent: 1_600_000, build: true },
  townhouse: { id: 'townhouse', region: 'perkotaan', name: 'Townhouse 2 Lantai', m2: 80, floors: 2, price: 850_000_000, rent: 3_200_000, build: true },
  aptstudio: { id: 'aptstudio', region: 'metropolitan', name: 'Apartemen Studio', m2: 28, floors: 1, price: 600_000_000, rent: 2_700_000, build: false },
  apt2br: { id: 'apt2br', region: 'metropolitan', name: 'Apartemen 2 Kamar', m2: 55, floors: 1, price: 1_300_000_000, rent: 6_000_000, build: false },
  rumahmewah: { id: 'rumahmewah', region: 'metropolitan', name: 'Rumah Mewah (klaster)', m2: 120, floors: 2, price: 3_500_000_000, rent: 16_000_000, build: true },
};
export const typesIn = region => Object.values(TYPES).filter(t => t.region === region);
/** Interior per ruangan: tingkat renovasi 0 (bawaan) → 2. Bonus pada kelompok aksi rumah terkait; biaya = % harga unit. */
export const RENO = [{ lvl: 1, label: 'Nyaman', bonus: 0.08, cost: 0.03 }, { lvl: 2, label: 'Premium', bonus: 0.16, cost: 0.06 }];
/** Perabot (interior) per ruangan; bonus ke kelompok aksi ruangan itu. */
export const FURN = {
  kasur: { id: 'kasur', room: 'kamar', name: 'Kasur busa & tempat tidur', price: 4_500_000, bonus: 0.08 },
  ac: { id: 'ac', room: 'kamar', name: 'AC kamar', price: 5_500_000, bonus: 0.10 },
  kulkas: { id: 'kulkas', room: 'dapur', name: 'Kulkas', price: 4_000_000, bonus: 0.10 },
  kompor: { id: 'kompor', room: 'dapur', name: 'Kompor 2 tungku', price: 1_800_000, bonus: 0.05 },
  pemanas: { id: 'pemanas', room: 'mandi', name: 'Pemanas air', price: 2_500_000, bonus: 0.10 },
  tv: { id: 'tv', room: 'ruang', name: 'Televisi 43"', price: 4_000_000, bonus: 0.10 },
  sofa: { id: 'sofa', room: 'ruang', name: 'Sofa keluarga', price: 3_000_000, bonus: 0.05 },
  rak: { id: 'rak', room: 'ruang', name: 'Rak buku', price: 1_200_000, bonus: 0.05 },
};
export const BONUS_CAP = 0.45, PBB_RATE = 0.001, GROWTH = 0.04, DECAY_DAY = 0.04, MOVE_COST = 1_500_000, EVICT_MONTHS = 2, BUILD_PERMIT = 0.01, BUILD_COST = 0.55, SELL_COST = LAND_COSTS.sellTax + LAND_COSTS.sellFee, KDB = 0.6, MAX_INTERIOR = 1.0;

/** KPR (cicilan rumah): DP minimal 20%, bunga tetap 9%/thn anuitas; menunggak 3 bulan = disita bank. Utangnya hidup di S.debts (satu sistem utang). */
export const KPR = { dpMin: 0.2, rate: 0.09, tenors: [5, 10, 15, 20], foreclose: 3 };
export const annuity = (principal, years, rate = KPR.rate) => { const r = rate / 12, n = years * 12; return Math.ceil(principal * r / (1 - Math.pow(1 + r, -n))); };
/** Sewakan unit milik (tidak dihuni): penyewa membayar 90% sewa pasar, dipotong 10% biaya pengelolaan; kondisi susut 2× lebih cepat. */
export const LEASE = { share: 0.9, fee: 0.1, minCond: 40, leaveCond: 30, decayX: 2 };
export const newState = () => ({ units: [], live: null, builds: [], seq: 1, stats: { rent: 0, pbb: 0, repair: 0, reno: 0, furn: 0, build: 0, leaseIn: 0 }, arrears: {} });
export function ensure(S) { S.housing ||= newState(); const h = S.housing; h.units ||= []; h.builds ||= []; h.seq ||= 1; h.arrears ||= {}; h.stats ||= newState().stats; for (const k of Object.keys(newState().stats)) h.stats[k] ||= 0; if (h.live === undefined) h.live = null; return h; }

export const unitIn = (h, region) => h.units.find(u => u.region === region) || null;
export const liveUnit = h => h.units.find(u => u.id === h.live) || null;
export const monthOf = day => Math.floor(day / MONTH);
/** Harga pasar bulan ini: harga katalog × (0,97–1,03) deterministik. */
export const priceOf = (seed, typeId, day) => Math.round(TYPES[typeId].price * (0.97 + 0.06 * hrand(seed, 'house', typeId, monthOf(day))) / 100_000) * 100_000;
export const rentOf = (seed, typeId, day) => Math.round(TYPES[typeId].rent * (0.97 + 0.06 * hrand(seed, 'rent', typeId, monthOf(day))) / 10_000) * 10_000;
export const buyQuote = (seed, typeId, day) => { const price = priceOf(seed, typeId, day), tax = Math.round(price * LAND_COSTS.buyTax), notary = Math.round(price * LAND_COSTS.notary); return { price, tax, notary, total: price + tax + notary }; };
export const ageYears = (u, day) => Math.max(0, (day - u.since) / YEAR);
/** Bonus total unit (interior + perabot) per kelompok aksi, dipangkas BONUS_CAP; kondisi buruk mengurangi. */
export function bonusOf(u, group) {
  if (!u) return 0; let b = 0;
  for (const [room, def] of Object.entries(ROOMS)) if (def.group === group) { const l = u.reno?.[room] || 0; if (l > 0) b += RENO[l - 1].bonus; for (const f of u.furn || []) if (FURN[f]?.room === room) b += FURN[f].bonus; }
  b = Math.min(BONUS_CAP, b); const c = u.cond ?? 100; return b - (c < 20 ? 0.2 : c < 40 ? 0.1 : 0);
}
/** Pengali efek aksi rumah (hanya sisi menguntungkan). */
export const multiplierFor = (h, group) => { const u = liveUnit(h); return u ? Math.max(0.7, 1 + bonusOf(u, group)) : 1; };
const GOOD = { energy: 1, mood: 1, hygiene: 1, thirst: 1, hunger: 1, health: 1, bladder: 1, stress: -1, social: 1 };
/** Terapkan pengali ke fx aksi: nilai menguntungkan dikali m. */
export function scaleFx(fx, m) { if (!fx || m === 1) return fx; const o = {}; for (const [k, v] of Object.entries(fx)) o[k] = GOOD[k] && Math.sign(v) === GOOD[k] ? Math.round(v * m * 10) / 10 : v; return o; }

/** Nilai pasar unit: harga dasar × (1+g)^umur × (0,7+0,3×kondisi) + 60% biaya renovasi/perabot. */
export const valueOf = (u, day) => Math.round(u.paid * Math.pow(1 + GROWTH, ageYears(u, day)) * (0.7 + 0.3 * (u.cond ?? 100) / 100) + 0.6 * (u.invested || 0));
export const sellQuote = (u, day) => { const v = valueOf(u, day); return { value: v, fee: Math.round(v * SELL_COST), net: Math.round(v * (1 - SELL_COST)) }; };

const mkUnit = (h, o) => ({ id: 'H' + h.seq++, cond: 100, reno: {}, furn: [], invested: 0, ...o });

/** Sewa hunian: deposit 2 bulan + sewa bulan pertama dibayar di muka; satu hunian per wilayah. */
export function rent(h, ctx, typeId) {
  const t = TYPES[typeId]; if (!t) return { ok: false, error: 'Tipe hunian tidak dikenal.', code: 'invalid' };
  if (unitIn(h, t.region)) return { ok: false, error: 'Kamu sudah punya hunian di wilayah ini. Selesaikan/jual dulu.', code: 'invalid' };
  const r = rentOf(ctx.seed, typeId, ctx.day), deposit = r * 2, total = deposit + r;
  if (!ctx.pay(total, 'sewa')) return { ok: false, error: `Saldo tidak cukup. Butuh Rp ${total.toLocaleString('id-ID')} (deposit 2 bulan + sewa bulan pertama).`, code: 'funds' };
  const u = mkUnit(h, { typeId, region: t.region, tenure: 'sewa', paid: 0, rent: r, deposit, since: ctx.day, cond: 85 }); h.units.push(u); h.stats.rent += r; return { ok: true, unit: u, total, deposit, rent: r };
}
/** Beli hunian tunai (harga + BPHTB 5% + notaris 1%). */
export function buy(h, ctx, typeId, opts = {}) {
  const t = TYPES[typeId]; if (!t) return { ok: false, error: 'Tipe hunian tidak dikenal.', code: 'invalid' };
  if (unitIn(h, t.region)) return { ok: false, error: 'Kamu sudah punya hunian di wilayah ini. Selesaikan/jual dulu.', code: 'invalid' };
  const q = buyQuote(ctx.seed, typeId, ctx.day);
  let kpr = null, due = q.total;
  if (opts.years != null) { // KPR: bayar DP + BPHTB + notaris di muka, sisanya jadi utang bank
    if (!KPR.tenors.includes(opts.years)) return { ok: false, error: `Tenor KPR harus ${KPR.tenors.join('/')} tahun.`, code: 'invalid' };
    const dpPct = opts.dpPct ?? KPR.dpMin; if (!(dpPct >= KPR.dpMin && dpPct < 1)) return { ok: false, error: `DP minimal ${KPR.dpMin * 100}% dan kurang dari 100%.`, code: 'invalid' };
    const dp = Math.round(q.price * dpPct / 10_000) * 10_000, principal = q.price - dp; due = dp + q.tax + q.notary; kpr = { dp, principal, years: opts.years, monthly: annuity(principal, opts.years), rate: KPR.rate };
  }
  if (!ctx.pay(due, 'rumah')) return { ok: false, error: `Saldo tidak cukup. Butuh Rp ${due.toLocaleString('id-ID')} (${kpr ? 'DP + ' : 'harga + '}pajak BPHTB + notaris).`, code: 'funds' };
  const u = mkUnit(h, { typeId, region: t.region, tenure: 'milik', paid: q.price, since: ctx.day, cond: 90 }); h.units.push(u); return { ok: true, unit: u, quote: q, kpr, due };
}
/** Sewakan unit milik yang tidak dihuni. */
export function lease(h, ctx, id) {
  const u = h.units.find(x => x.id === id); if (!u) return { ok: false, error: 'Hunian tidak ditemukan.', code: 'invalid' };
  if (u.tenure !== 'milik') return { ok: false, error: 'Hanya hunian milik sendiri yang bisa disewakan.', code: 'tenure' };
  if (h.live === id) return { ok: false, error: 'Kamu masih tinggal di sini. Pindah dulu untuk menyewakannya.', code: 'live' };
  if (u.lease) return { ok: false, error: 'Unit ini sudah disewakan.', code: 'invalid' };
  if ((u.cond ?? 100) < LEASE.minCond) return { ok: false, error: `Kondisi ${Math.round(u.cond)}% terlalu buruk untuk disewakan (minimal ${LEASE.minCond}%). Rawat dulu.`, code: 'cond' };
  const r = Math.round(rentOf(ctx.seed, u.typeId, ctx.day) * LEASE.share / 10_000) * 10_000; u.lease = { rent: r, since: ctx.day }; return { ok: true, unit: u, rent: r, net: Math.round(r * (1 - LEASE.fee)) };
}
export function endLease(h, ctx, id) {
  const u = h.units.find(x => x.id === id); if (!u || !u.lease) return { ok: false, error: 'Unit ini tidak sedang disewakan.', code: 'invalid' };
  delete u.lease; return { ok: true, unit: u };
}
/** Bank menyita unit KPR yang macet: unit hilang, DP hangus, utang dihapus Core. */
export function foreclose(h, id) {
  const u = h.units.find(x => x.id === id); if (!u) return null; h.units.splice(h.units.indexOf(u), 1); delete h.arrears[id]; const wasLive = h.live === id; if (wasLive) h.live = null; return { unit: u, wasLive };
}
/** Jual hunian milik sendiri (tidak boleh sedang ditinggali; bila dibangun di lahan, lahan tetap milikmu). */
export function sell(h, ctx, id) {
  const u = h.units.find(x => x.id === id); if (!u) return { ok: false, error: 'Hunian tidak ditemukan.', code: 'invalid' };
  if (u.tenure !== 'milik') return { ok: false, error: 'Hunian sewa tidak bisa dijual — akhiri sewa.', code: 'invalid' };
  if (h.live === id) return { ok: false, error: 'Kamu masih tinggal di sini. Pindah dulu sebelum menjual.', code: 'live' };
  const q = sellQuote(u, ctx.day); h.units.splice(h.units.indexOf(u), 1); delete h.arrears[id]; ctx.earn(q.net, 'rumah_jual'); return { ok: true, quote: q, unit: u };
}
/** Akhiri sewa: deposit kembali dikurangi kerusakan (kondisi <60 → potong (60−kondisi)% deposit) dan tunggakan. */
export function endRent(h, ctx, id) {
  const u = h.units.find(x => x.id === id); if (!u || u.tenure !== 'sewa') return { ok: false, error: 'Hunian sewa tidak ditemukan.', code: 'invalid' };
  if (h.live === id) return { ok: false, error: 'Kamu masih tinggal di sini. Pindah dulu.', code: 'live' };
  const dmg = Math.round(u.deposit * clamp((60 - u.cond) / 100, 0, 0.6)), arr = h.arrears[id] || 0, refund = Math.max(0, u.deposit - dmg - arr);
  h.units.splice(h.units.indexOf(u), 1); delete h.arrears[id]; if (refund > 0) ctx.earn(refund, 'deposit'); return { ok: true, refund, damage: dmg, arrears: arr };
}
/** Perawatan rutin: kondisi +40 (maks 100). Biaya: milik 0,4% harga, sewa 30% sewa bulanan. */
export const maintainCost = u => u.tenure === 'milik' ? Math.round(Math.max(u.paid, 1) * 0.004 / 1000) * 1000 : Math.round(u.rent * 0.3 / 1000) * 1000;
export function maintain(h, ctx, id) {
  const u = h.units.find(x => x.id === id); if (!u) return { ok: false, error: 'Hunian tidak ditemukan.', code: 'invalid' };
  if (u.cond >= 95) return { ok: false, error: 'Kondisi masih sangat baik — belum perlu perawatan.', code: 'invalid' };
  const c = maintainCost(u); if (!ctx.pay(c, 'perawatan_rumah')) return { ok: false, error: `Saldo tidak cukup. Biaya Rp ${c.toLocaleString('id-ID')}.`, code: 'funds' };
  u.cond = Math.min(100, u.cond + 40); h.stats.repair += c; return { ok: true, cost: c, cond: u.cond };
}
const basePrice = u => u.tenure === 'milik' ? Math.max(u.paid, TYPES[u.typeId].price * 0.5) : TYPES[u.typeId].price;
/** Renovasi ruangan satu tingkat. Hanya hunian milik sendiri. Biaya = persen × harga dasar. */
export function renovate(h, ctx, id, room) {
  const u = h.units.find(x => x.id === id); if (!u) return { ok: false, error: 'Hunian tidak ditemukan.', code: 'invalid' };
  if (!ROOMS[room]) return { ok: false, error: 'Ruangan tidak dikenal.', code: 'invalid' };
  if (u.tenure !== 'milik') return { ok: false, error: 'Renovasi hanya untuk hunian milik sendiri.', code: 'tenure' };
  const lvl = (u.reno[room] || 0) + 1; if (lvl > RENO.length) return { ok: false, error: `${ROOMS[room].label} sudah tingkat tertinggi.`, code: 'invalid' };
  const cost = Math.round(basePrice(u) * RENO[lvl - 1].cost / 10_000) * 10_000;
  if (!ctx.pay(cost, 'renovasi')) return { ok: false, error: `Saldo tidak cukup. Biaya Rp ${cost.toLocaleString('id-ID')}.`, code: 'funds' };
  u.reno[room] = lvl; u.invested += cost; u.cond = Math.min(100, u.cond + 10); h.stats.reno += cost; return { ok: true, cost, level: lvl, label: RENO[lvl - 1].label, room };
}
/** Pasang perabot (sewa & milik). Satu jenis sekali per unit. Perabot milik sendiri bertambah nilai jual; sewa tidak. */
export function furnish(h, ctx, id, furnId) {
  const u = h.units.find(x => x.id === id), f = FURN[furnId]; if (!u) return { ok: false, error: 'Hunian tidak ditemukan.', code: 'invalid' }; if (!f) return { ok: false, error: 'Perabot tidak dikenal.', code: 'invalid' };
  if (u.furn.includes(furnId)) return { ok: false, error: `${f.name} sudah terpasang.`, code: 'invalid' };
  if (!ctx.pay(f.price, 'perabot')) return { ok: false, error: `Saldo tidak cukup. Harga Rp ${f.price.toLocaleString('id-ID')}.`, code: 'funds' };
  u.furn.push(furnId); if (u.tenure === 'milik') u.invested += f.price; h.stats.furn += f.price; return { ok: true, cost: f.price, item: f.name };
}
/** Pindah tinggal ke hunian (atau kembali ke rumah keluarga bila id null — hanya di wilayah asal). Biaya pindahan bila wilayah berbeda. */
export function moveTo(h, ctx, id, from) {
  if (id == null) { if (!ctx.originRegion) return { ok: false, error: 'Wilayah asal tidak diketahui.', code: 'invalid' }; if (h.live == null) return { ok: false, error: 'Kamu sudah tinggal di rumah keluarga.', code: 'invalid' }; const cost = from && from !== ctx.originRegion ? MOVE_COST : 0; if (cost && !ctx.pay(cost, 'pindahan')) return { ok: false, error: `Saldo tidak cukup untuk biaya pindahan Rp ${cost.toLocaleString('id-ID')}.`, code: 'funds' }; h.live = null; return { ok: true, region: ctx.originRegion, cost, family: true }; }
  const u = h.units.find(x => x.id === id); if (!u) return { ok: false, error: 'Hunian tidak ditemukan.', code: 'invalid' };
  if (h.live === id) return { ok: false, error: 'Kamu sudah tinggal di sini.', code: 'invalid' };
  if (u.lease) return { ok: false, error: 'Unit sedang disewakan — hentikan sewa dulu sebelum pindah ke sini.', code: 'leased' };
  const cost = from && from !== u.region ? MOVE_COST : 0; if (cost && !ctx.pay(cost, 'pindahan')) return { ok: false, error: `Saldo tidak cukup untuk biaya pindahan Rp ${cost.toLocaleString('id-ID')}.`, code: 'funds' };
  h.live = id; return { ok: true, region: u.region, cost, unit: u };
}

// ——— Konstruksi di tanah milik ———
export const buildDays = (seed, iid, typeId) => { const t = TYPES[typeId]; return Math.round((45 + t.m2 * 0.8) * (0.9 + 0.2 * hrand(seed, 'build', iid, typeId))); };
export const buildCost = typeId => Math.round(TYPES[typeId].price * BUILD_COST / 100_000) * 100_000;
export const permitFee = typeId => Math.round(TYPES[typeId].price * BUILD_PERMIT / 10_000) * 10_000;
export const landLocked = (h, iid) => h.builds.some(b => b.iid === iid) || h.units.some(u => u.landIid === iid);
/** Mulai bangun. land = {iid, region, area} dari kepemilikan tanah aktif (dicek Core). */
export function startBuild(h, ctx, land, typeId) {
  const t = TYPES[typeId]; if (!t || !t.build) return { ok: false, error: 'Tipe ini tidak bisa dibangun di tanah (hanya dibeli/disewa).', code: 'invalid' };
  if (!land) return { ok: false, error: 'Kamu belum memiliki tanah itu.', code: 'invalid' };
  if (t.region !== land.region) return { ok: false, error: `Tanah di ${land.region} hanya cocok untuk tipe hunian wilayah itu.`, code: 'region' };
  if (landLocked(h, land.iid)) return { ok: false, error: 'Tanah ini sudah dibangun / sedang dibangun.', code: 'invalid' };
  if (unitIn(h, land.region) || h.builds.some(b => b.region === land.region)) return { ok: false, error: 'Kamu sudah punya hunian atau proyek bangun di wilayah ini.', code: 'invalid' };
  if (t.m2 > land.area * KDB * t.floors) return { ok: false, error: `Luas tanah ${land.area} m² terlalu kecil: bangunan ${t.m2} m² melebihi batas koefisien dasar bangunan (60% × ${t.floors} lantai).`, code: 'area' };
  const cost = buildCost(typeId), fee = permitFee(typeId), total = cost + fee;
  if (!ctx.pay(total, 'konstruksi')) return { ok: false, error: `Saldo tidak cukup. Butuh Rp ${total.toLocaleString('id-ID')} (biaya bangun + izin PBG).`, code: 'funds' };
  const b = { id: 'B' + h.seq++, iid: land.iid, typeId, region: land.region, startDay: ctx.day, endDay: ctx.day + buildDays(ctx.seed, land.iid, typeId), cost, fee };
  h.builds.push(b); h.stats.build += total; return { ok: true, build: b, total };
}
export const buildProgress = (b, day) => clamp((day - b.startDay) / Math.max(1, b.endDay - b.startDay), 0, 1);
/** Selesaikan proyek yang waktunya tiba → hunian milik baru. Kembalikan unit yang jadi. */
export function buildTick(h, day) {
  const done = []; for (const b of [...h.builds]) if (day >= b.endDay) { h.builds.splice(h.builds.indexOf(b), 1); const u = mkUnit(h, { typeId: b.typeId, region: b.region, tenure: 'milik', paid: b.cost + b.fee, since: day, cond: 100, landIid: b.iid, built: true }); h.units.push(u); done.push(u); } return done;
}

/** Tick harian: kondisi menyusut. */
export function dayTick(h) { for (const u of h.units) u.cond = Math.max(5, Math.round((u.cond - DECAY_DAY * (u.lease ? LEASE.decayX : 1)) * 1000) / 1000); }
/** Akhir bulan: sewa (hanya unit yang dihuni atau masih terikat kontrak) & PBB milik. Mengembalikan daftar kejadian; `pay(amount)` → true bila terbayar. */
export function monthTick(h, day, pay, earn) {
  const ev = [];
  for (const u of [...h.units]) {
    if (u.tenure === 'sewa') {
      if (pay(u.rent, 'sewa')) { h.stats.rent += u.rent; h.arrears[u.id] = 0; ev.push({ kind: 'sewa', id: u.id, amount: u.rent, text: `Sewa ${TYPES[u.typeId].name} Rp ${u.rent.toLocaleString('id-ID')} dibayar.` }); }
      else { const n = (h.arrears[u.id] || 0) + u.rent; h.arrears[u.id] = n; const months = Math.round(n / u.rent);
        if (months >= EVICT_MONTHS) { h.units.splice(h.units.indexOf(u), 1); delete h.arrears[u.id]; const wasLive = h.live === u.id; if (wasLive) h.live = null; ev.push({ kind: 'usir', id: u.id, wasLive, text: `Sewa ${TYPES[u.typeId].name} menunggak ${months} bulan — kontrak diputus, deposit hangus${wasLive ? '; kamu kembali ke rumah keluarga' : ''}.` }); }
        else ev.push({ kind: 'tunggak', id: u.id, text: `Sewa ${TYPES[u.typeId].name} belum terbayar (menunggak ${months} bulan). Tunggakan ${EVICT_MONTHS} bulan = diusir.` }); }
    } else { if (u.lease) {
        if (u.cond < LEASE.leaveCond) { delete u.lease; ev.push({ kind: 'penyewa_pergi', id: u.id, text: `Penyewa ${TYPES[u.typeId].name} pergi karena kondisi ${Math.round(u.cond)}% — rawat lalu sewakan lagi.` }); }
        else if (earn) { const gross = Math.round(u.lease.rent * (u.cond >= 60 ? 1 : 0.8)), net = Math.round(gross * (1 - LEASE.fee)); earn(net, 'sewa_masuk'); h.stats.leaseIn = (h.stats.leaseIn || 0) + net; ev.push({ kind: 'sewa_masuk', id: u.id, amount: net, text: `Uang sewa ${TYPES[u.typeId].name} masuk Rp ${net.toLocaleString('id-ID')} (setelah biaya pengelolaan ${LEASE.fee * 100}%).` }); } }
      const pbb = Math.round(valueOf(u, day) * PBB_RATE / 12); if (pbb > 0 && pay(pbb, 'pbb')) { h.stats.pbb += pbb; ev.push({ kind: 'pbb', id: u.id, amount: pbb, text: `PBB ${TYPES[u.typeId].name} Rp ${pbb.toLocaleString('id-ID')} (bulanan).` }); } }
  }
  return ev;
}
export function alerts(h, day) {
  const a = []; for (const u of h.units) { const n = TYPES[u.typeId].name;
    if (u.cond < 50) a.push({ kind: 'kondisi', id: u.id, text: `${n} kondisi ${Math.round(u.cond)}% — perlu perawatan.` });
    if ((h.arrears[u.id] || 0) > 0) a.push({ kind: 'tunggak', id: u.id, text: `Sewa ${n} menunggak Rp ${h.arrears[u.id].toLocaleString('id-ID')}.` }); }
  for (const b of h.builds) a.push({ kind: 'bangun', id: b.id, text: `Pembangunan ${TYPES[b.typeId].name}: ${Math.round(buildProgress(b, day) * 100)}% (selesai hari ke-${b.endDay + 1}).` });
  return a;
}
export const netWorth = (h, day) => h.units.filter(u => u.tenure === 'milik').reduce((s, u) => s + valueOf(u, day), 0);
