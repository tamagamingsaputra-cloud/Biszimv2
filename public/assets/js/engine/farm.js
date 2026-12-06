// PERTANIAN, PETERNAKAN, PERIKANAN (Poin 7) — mesin murni & deterministik (tanpa Math.random, tanpa akses DOM/Core).
// Core menyediakan `env`: { seed, eco, day, pay(amount,cat)->bool, earn(amount,cat), remote }.
// Keterkaitan: kuota & harga pasar harian, cuaca/musim (worldcycle), saldo pemain (via pay/earn), bahan baku usaha (Core: farmToBusiness).
import { hrand, hnorm } from './rng.js';
import * as WC from './worldcycle.js';
import { FACILITIES, PRODUCTS, CROPS, INPUTS, ANIMALS, RECIPES, CHANNELS, HIRE_DAILY } from '../data/farm-catalog.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ok = (o = {}) => ({ ok: true, ...o }), fail = (error, code = 'invalid') => ({ ok: false, error, code });
const infl = eco => Math.pow(eco?.consumer ?? 1, 0.3);
const MAX_HERDS = 40;

export const newFarm = () => ({ v: 1, seq: 1, plots: [], houses: [], herds: [], inputs: {}, store: {}, proc: [], hired: false, sold: { day: -1, qty: {} }, log: [], stats: { revenue: 0, cost: 0, harvests: 0, births: 0, deaths: 0, sales: 0 }, last: null });
export function ensure(S) { const F = S.farm ||= newFarm(); const d = newFarm(); for (const k of Object.keys(d)) if (F[k] == null) F[k] = d[k]; F.sold ||= { day: -1, qty: {} }; return F; }
const note = (F, day, text) => { F.log.unshift({ day, text }); if (F.log.length > 60) F.log.length = 60; };

// ————————————————————— harga —————————————————————
export function priceOf(seed, eco, item, day) {
  const p = PRODUCTS[item]; if (!p) return 0;
  const phase = hrand(seed, 'fph', item) * 6.283, wave = 1 + 0.10 * Math.sin(6.283 * day / 90 + phase), noise = Math.exp(p.vol * 0.6 * hnorm(seed, 'fp', item, Math.floor(day / 3)));
  return Math.max(10, Math.round(p.base * wave * noise * infl(eco) / 10) * 10);
}
export function liveKgPrice(seed, eco, spId, day) { const sp = ANIMALS[spId]; return Math.round(sp.liveKg * (1 + 0.08 * hnorm(seed, 'lp', spId, Math.floor(day / 5))) * infl(eco) / 100) * 100; }
export const babyPrice = (seed, eco, spId, day) => Math.round(ANIMALS[spId].baby * (1 + 0.04 * hnorm(seed, 'bp', spId, Math.floor(day / 7))) * infl(eco) / 100) * 100;

// ————————————————————— fasilitas —————————————————————
export const houseUsed = (F, houseId) => F.herds.filter(h => h.house === houseId).reduce((s, h) => s + h.count * ANIMALS[h.sp].slot, 0);
export const houseFree = (F, houseId) => { const h = F.houses.find(x => x.id === houseId); return h ? Math.max(0, FACILITIES[h.kind].cap - houseUsed(F, houseId)) : 0; };
export function addFacility(F, env, kindId, tenure = 'milik') {
  const fac = FACILITIES[kindId]; if (!fac) return fail('Fasilitas tidak dikenal.');
  const have = (fac.kind === 'plot' ? F.plots : F.houses).filter(x => x.kind === kindId).length; if (have >= fac.max) return fail(`Maksimal ${fac.max} ${fac.name.toLowerCase()}.`, 'max');
  if (fac.kind !== 'plot') tenure = 'milik'; else if (!['milik', 'sewa'].includes(tenure)) return fail('Status lahan tidak valid.');
  const cost = fac.kind === 'plot' && tenure === 'sewa' ? fac.rentMonthly : fac.buy;
  if (!env.pay(cost, 'tani_aset')) return fail(`Saldo tidak cukup. Butuh Rp ${cost.toLocaleString('id-ID')}.`, 'funds');
  const id = (fac.kind === 'plot' ? 'P' : 'H') + F.seq++;
  if (fac.kind === 'plot') F.plots.push({ id, kind: kindId, tenure, fert: 55 + Math.floor(hrand(env.seed, 'fert', id) * 20), crop: null, last: null, rest: 0, since: env.day });
  else F.houses.push({ id, kind: kindId, cleanliness: 100, since: env.day });
  F.stats.cost += cost; note(F, env.day, `${tenure === 'sewa' ? 'Menyewa' : 'Membeli'} ${fac.name.toLowerCase()} ${id}.`);
  return ok({ id, cost });
}

// ————————————————————— tanaman —————————————————————
export const cropProgress = (plot, day) => plot.crop ? clamp((day - plot.crop.plantDay) / CROPS[plot.crop.id].days, 0, 9) : 0;
export function plantCrop(F, env, plotId, cropId) {
  const plot = F.plots.find(p => p.id === plotId), c = CROPS[cropId]; if (!plot) return fail('Lahan tidak ditemukan.'); if (!c) return fail('Tanaman tidak dikenal.');
  if (plot.kind !== c.plot) return fail(`${c.name} ditanam di ${FACILITIES[c.plot].name.toLowerCase()}, bukan ${FACILITIES[plot.kind].name.toLowerCase()}.`);
  if (plot.crop) return fail('Lahan masih ditanami.', 'busy');
  if (!env.pay(c.seed, 'tani_benih')) return fail(`Saldo tidak cukup untuk benih Rp ${c.seed.toLocaleString('id-ID')}.`, 'funds');
  if (plot.last === cropId) plot.fert = Math.max(0, plot.fert - 5); // monokultur menguras tanah
  plot.crop = { id: cropId, plantDay: env.day, health: 90, water: 70, pest: 0, seasonMult: c.season[WC.seasonOf(env.day)] ?? 1, ready: false };
  F.stats.cost += c.seed; note(F, env.day, `Menanam ${c.name.toLowerCase()} di ${plot.id} (musim ${WC.seasonOf(env.day)}).`);
  return ok({ cost: c.seed, seasonMult: plot.crop.seasonMult });
}
export function careCrop(F, env, plotId, what) {
  const plot = F.plots.find(p => p.id === plotId); if (!plot) return fail('Lahan tidak ditemukan.');
  if (what === 'pupuk') { if ((F.inputs.pupuk || 0) < 40) return fail('Butuh 40 kg pupuk (beli di Toko Tani).', 'stock'); F.inputs.pupuk -= 40; plot.fert = Math.min(100, plot.fert + 22); return ok({ fert: plot.fert }); }
  if (!plot.crop) return fail('Tidak ada tanaman di lahan ini.');
  if (what === 'siram') { plot.crop.water = 85; return ok({ water: 85 }); }
  if (what === 'semprot') { if ((F.inputs.pestisida || 0) < 1) return fail('Butuh 1 botol pestisida.', 'stock'); F.inputs.pestisida -= 1; plot.crop.pest = 0; plot.crop.health = Math.min(100, plot.crop.health + 3); return ok(); }
  return fail('Perawatan tidak dikenal.');
}
function doHarvest(F, env, plot) {
  const crop = plot.crop, c = CROPS[crop.id], age = env.day - crop.plantDay, late = Math.max(0, age - c.days - 10);
  const mult = (0.5 + 0.5 * plot.fert / 100) * (crop.health / 100) * crop.seasonMult * (0.9 + 0.2 * hrand(env.seed, 'yld', plot.id, crop.plantDay)) * Math.max(0.5, 1 - 0.02 * late);
  const qty = Math.max(0, Math.floor(c.yieldKg * mult));
  F.store[c.product] = (F.store[c.product] || 0) + qty; plot.fert = Math.max(0, plot.fert - c.fertUse); plot.last = crop.id; plot.crop = null; plot.rest = 0; F.stats.harvests++;
  note(F, env.day, `Panen ${c.name.toLowerCase()} di ${plot.id}: ${qty} ${PRODUCTS[c.product].unit} ${PRODUCTS[c.product].name.toLowerCase()}.`);
  return { qty, product: c.product };
}
export function harvestPlot(F, env, plotId) {
  const plot = F.plots.find(p => p.id === plotId); if (!plot) return fail('Lahan tidak ditemukan.'); if (!plot.crop) return fail('Tidak ada tanaman.');
  if (cropProgress(plot, env.day) < 1) return fail(`Belum siap panen (${Math.floor(cropProgress(plot, env.day) * 100)}%).`, 'notready');
  return ok(doHarvest(F, env, plot));
}

// ————————————————————— bahan & ternak —————————————————————
export function buyInput(F, env, id, qty) {
  const it = INPUTS[id]; qty = Math.floor(Number(qty)); if (!it) return fail('Barang tidak dikenal.'); if (!(qty > 0) || qty > 100000) return fail('Jumlah harus bilangan bulat positif.');
  const base = Math.round(it.price * qty * infl(env.eco)), fee = env.remote ? Math.max(10_000, Math.round(base * 0.05)) : 0, cost = base + fee;
  if (!env.pay(cost, 'tani_input')) return fail(`Saldo tidak cukup. Butuh Rp ${cost.toLocaleString('id-ID')}.`, 'funds');
  F.inputs[id] = (F.inputs[id] || 0) + qty; F.stats.cost += cost; return ok({ cost, fee });
}
export function buyAnimals(F, env, spId, qty, houseId) {
  const sp = ANIMALS[spId], house = F.houses.find(h => h.id === houseId); qty = Math.floor(Number(qty));
  if (!sp) return fail('Hewan tidak dikenal.'); if (!house) return fail('Kandang tidak ditemukan.'); if (house.kind !== sp.house) return fail(`${sp.name} dipelihara di ${FACILITIES[sp.house].name.toLowerCase()}.`);
  if (!(qty > 0)) return fail('Jumlah harus bilangan bulat positif.');
  if (qty * sp.slot > houseFree(F, houseId)) return fail(`Kandang hanya muat ${Math.floor(houseFree(F, houseId) / sp.slot)} ${sp.name.toLowerCase()} lagi.`, 'capacity');
  if (sp.water && F.herds.some(h => h.house === houseId && h.sp !== spId)) return fail('Satu kolam hanya untuk satu jenis ikan/udang.', 'mix');
  if (F.herds.length >= MAX_HERDS) return fail('Terlalu banyak kelompok ternak (maks 40).', 'max');
  const cost = babyPrice(env.seed, env.eco, spId, env.day) * qty;
  if (!env.pay(cost, 'tani_hewan')) return fail(`Saldo tidak cukup. Butuh Rp ${cost.toLocaleString('id-ID')}.`, 'funds');
  const id = 'A' + F.seq++; F.herds.push({ id, sp: spId, house: houseId, count: qty, age: 0, weight: +(sp.marketKg * 0.08).toFixed(4), health: 100, sick: false, vaccUntil: -1, hunger: 0, bc: 0, acc: {}, born: env.day });
  F.stats.cost += cost; note(F, env.day, `Membeli ${qty} ${sp.name.toLowerCase()} (Rp ${cost.toLocaleString('id-ID')}).`); return ok({ id, cost });
}
export function careHerd(F, env, herdId, what) {
  const h = F.herds.find(x => x.id === herdId); if (!h) return fail('Kelompok ternak tidak ditemukan.'); const doses = Math.ceil(h.count / 20), house = F.houses.find(x => x.id === h.house);
  if (what === 'bersih') { house.cleanliness = 100; return ok(); }
  if (what === 'obati') { if (!h.sick) return fail('Ternak tidak sedang sakit.'); if ((F.inputs.obathewan || 0) < doses) return fail(`Butuh ${doses} dosis obat hewan.`, 'stock'); F.inputs.obathewan -= doses; h.sick = false; h.health = Math.min(100, h.health + 10); return ok({ doses }); }
  if (what === 'vaksin') { if ((F.inputs.vaksin || 0) < doses) return fail(`Butuh ${doses} dosis vaksin.`, 'stock'); F.inputs.vaksin -= doses; h.vaccUntil = env.day + 90; return ok({ doses }); }
  return fail('Perawatan tidak dikenal.');
}
/** mode: 'hidup' (jual hidup per kg), 'potong' (ternak → daging/ikan ke gudang hasil). */
export function sellHerd(F, env, herdId, qty, mode = 'hidup') {
  const h = F.herds.find(x => x.id === herdId); if (!h) return fail('Kelompok ternak tidak ditemukan.'); const sp = ANIMALS[h.sp]; qty = Math.floor(Number(qty));
  if (!(qty > 0) || qty > h.count) return fail(`Jumlah harus 1–${h.count}.`);
  if (sp.id === 'kupu') return fail('Kupu-kupu tidak diperjualbelikan (hanya wisata).', 'invalid');
  if (sp.group === 'peliharaan') return fail(`${sp.name} adalah hewan peliharaan, bukan untuk dijual atau dipotong.`, 'invalid');
  if (mode === 'potong') {
    if (!sp.meat) return fail(`${sp.name} tidak dipotong. Hasilnya diambil rutin.`, 'invalid');
    const kg = Math.round(qty * h.weight * sp.meat.carcass * 100) / 100; F.store[sp.meat.product] = +((F.store[sp.meat.product] || 0) + kg).toFixed(2);
    h.count -= qty; if (h.count <= 0) F.herds = F.herds.filter(x => x !== h); note(F, env.day, `${sp.group === 'ikan' ? 'Panen' : 'Memotong'} ${qty} ${sp.name.toLowerCase()} → ${kg} kg ${PRODUCTS[sp.meat.product].name.toLowerCase()}.`); return ok({ kg, product: sp.meat.product });
  }
  let value;
  if (sp.liveKg > 0) { const size = h.weight / sp.marketKg, f = size >= 0.6 ? Math.min(1, size) : size * 0.7; value = Math.round(liveKgPrice(env.seed, env.eco, sp.id, env.day) * h.weight * qty * f); }
  else value = Math.round(babyPrice(env.seed, env.eco, sp.id, env.day) * qty * 0.7 * (h.age >= sp.matureDays ? 1 : 0.8));
  env.earn(value, 'tani_hewan'); F.stats.revenue += value; F.stats.sales++; h.count -= qty; if (h.count <= 0) F.herds = F.herds.filter(x => x !== h);
  note(F, env.day, `Menjual ${qty} ${sp.name.toLowerCase()} hidup: Rp ${value.toLocaleString('id-ID')}.`); return ok({ value });
}

// ————————————————————— penjualan, olahan —————————————————————
export function pasarRemaining(F, env, item) { if (F.sold.day !== env.day) F.sold = { day: env.day, qty: {} }; return Math.max(0, PRODUCTS[item].cap - (F.sold.qty[item] || 0)); }
export function sellProduct(F, env, item, qty, channel = 'pasar') {
  const p = PRODUCTS[item], ch = CHANNELS[channel]; qty = Number(qty); if (!p) return fail('Produk tidak dikenal.'); if (!ch) return fail('Saluran penjualan tidak dikenal.');
  if (!(qty > 0)) return fail('Jumlah harus positif.'); if ((F.store[item] || 0) + 1e-9 < qty) return fail(`Stok ${p.name.toLowerCase()} hanya ${Math.floor((F.store[item] || 0) * 100) / 100} ${p.unit}.`, 'stock');
  if (ch.capped) { const rem = pasarRemaining(F, env, item); if (qty > rem) return fail(`Kuota pasar desa hari ini untuk ${p.name.toLowerCase()} tinggal ${rem} ${p.unit}. Jual sebagian atau pakai pengepul.`, 'quota'); F.sold.qty[item] = (F.sold.qty[item] || 0) + qty; }
  const value = Math.round(priceOf(env.seed, env.eco, item, env.day) * ch.mult * qty); F.store[item] = +(F.store[item] - qty).toFixed(2); if (F.store[item] <= 0) delete F.store[item];
  env.earn(value, 'tani_hasil'); F.stats.revenue += value; F.stats.sales++; note(F, env.day, `Menjual ${qty} ${p.unit} ${p.name.toLowerCase()} lewat ${ch.name.toLowerCase()}: Rp ${value.toLocaleString('id-ID')}.`);
  return ok({ value, unitPrice: Math.round(value / qty) });
}
export function processProduct(F, env, recipeId, qty) {
  const r = RECIPES[recipeId]; qty = Number(qty); if (!r) return fail('Resep tidak dikenal.'); if (!(qty > 0)) return fail('Jumlah harus positif.');
  if ((F.store[r.from] || 0) + 1e-9 < qty) return fail(`Stok ${PRODUCTS[r.from].name.toLowerCase()} kurang.`, 'stock');
  const fee = Math.round(r.fee * qty); if (!env.pay(fee, 'tani_olah')) return fail(`Saldo tidak cukup untuk biaya olah Rp ${fee.toLocaleString('id-ID')}.`, 'funds');
  F.store[r.from] = +(F.store[r.from] - qty).toFixed(2); if (F.store[r.from] <= 0) delete F.store[r.from];
  F.proc.push({ rid: recipeId, out: +(qty * r.ratio).toFixed(2), to: r.to, ready: env.day + r.days }); F.stats.cost += fee; note(F, env.day, `Mengolah ${qty} ${PRODUCTS[r.from].unit} ${PRODUCTS[r.from].name.toLowerCase()} (selesai H${env.day + r.days + 1}).`);
  return ok({ fee, out: +(qty * r.ratio).toFixed(2), ready: env.day + r.days });
}
export function setHired(F, on) { F.hired = !!on; return ok({ hired: F.hired }); }

// ————————————————————— simulasi harian —————————————————————
const stoch = (x, seed, ...k) => Math.floor(x + hrand(seed, ...k));
function addNewborn(F, herd, n, day) {
  const mate = F.herds.find(h => h !== herd && h.sp === herd.sp && h.house === herd.house && h.age <= 7);
  if (mate) { mate.weight = (mate.weight * mate.count + ANIMALS[herd.sp].marketKg * 0.08 * n) / (mate.count + n); mate.count += n; return; }
  if (F.herds.length >= MAX_HERDS) return;
  F.herds.push({ id: 'A' + F.seq++, sp: herd.sp, house: herd.house, count: n, age: 0, weight: +(ANIMALS[herd.sp].marketKg * 0.08).toFixed(4), health: 100, sick: false, vaccUntil: -1, hunger: 0, bc: 0, acc: {}, born: day });
}
/** Satu hari simulasi. ctx: { seed, eco, day, monthEnd }. Mengembalikan { cashIn, cashOut, events, rentFailed }. */
export function simulateDay(F, ctx) {
  const { seed, day } = ctx, plan = WC.planOf(seed, day), season = plan.season, dow = ((day % 7) + 7) % 7, weekend = dow >= 5, out = { cashIn: 0, cashOut: 0, wage: 0, rent: 0, pets: 0, petMood: 0, events: [] };
  const ev = t => { out.events.push(t); note(F, day, t); }, env = { seed, eco: ctx.eco, day };
  for (const p of [...F.proc]) if (p.ready <= day) { F.store[p.to] = +((F.store[p.to] || 0) + p.out).toFixed(2); F.proc.splice(F.proc.indexOf(p), 1); ev(`Olahan selesai: ${p.out} ${PRODUCTS[p.to].unit} ${PRODUCTS[p.to].name.toLowerCase()}.`); }
  const active = F.plots.length + F.herds.length > 0;
  // — lahan & tanaman —
  for (const plot of F.plots) {
    const cr = plot.crop;
    if (!cr) { plot.rest++; plot.fert = Math.min(100, plot.fert + 0.15); continue; }
    const c = CROPS[cr.id];
    cr.water = clamp(cr.water + (plan.kind === 'hujan-lebat' ? 55 : plan.kind === 'hujan' ? 35 : plan.kind === 'berawan' ? -8 : season === 'kemarau' ? -18 : -12), 0, 110);
    if (F.hired) { if (cr.water < 40) cr.water = 80; if (plot.fert < 40 && (F.inputs.pupuk || 0) >= 40) { F.inputs.pupuk -= 40; plot.fert += 22; } }
    if (cr.water < 25) cr.health -= 3; else if (cr.water > 100 && !c.wet) { cr.health -= 2; if (plan.kind === 'hujan-lebat') ev(`Genangan merusak ${c.name.toLowerCase()} di ${plot.id}.`); }
    if (hrand(seed, 'pest', plot.id, day) < c.pest * (plan.rainy ? 1.6 : 1) * (cr.pest > 0 ? 0 : 1)) cr.pest = 15; else if (cr.pest > 0) cr.pest = Math.min(100, cr.pest + 3);
    if (F.hired && cr.pest >= 30 && (F.inputs.pestisida || 0) >= 1) { F.inputs.pestisida -= 1; cr.pest = 0; }
    if (cr.pest >= 40) cr.health -= 2; if (plot.fert < 15) cr.health -= 1;
    if (cr.water >= 30 && cr.water <= 100 && cr.pest < 30 && plot.fert >= 20) cr.health = Math.min(100, cr.health + 1);
    if (cr.health <= 0) { ev(`${c.name} di ${plot.id} gagal panen (mati).`); plot.last = cr.id; plot.crop = null; plot.rest = 0; continue; }
    if (!cr.ready && cropProgress(plot, day) >= 1) { cr.ready = true; ev(`${c.name} di ${plot.id} siap dipanen.`); if (F.hired) { const r = doHarvest(F, env, plot); ev(`Buruh tani memanen ${r.qty} ${PRODUCTS[r.product].unit} ${PRODUCTS[r.product].name.toLowerCase()}.`); } }
  }
  // — kandang —
  for (const h of F.houses) { h.cleanliness = Math.max(0, h.cleanliness - (h.kind === 'kolam' ? 3 : 4)); if (F.hired && h.cleanliness < 50) h.cleanliness = 100; }
  // — ternak —
  for (const h of [...F.herds]) {
    const sp = ANIMALS[h.sp], house = F.houses.find(x => x.id === h.house), clean = house ? house.cleanliness : 50;
    const need = h.count * sp.feed.kg, have = F.inputs[sp.feed.id] || 0, take = Math.min(need, have); if (take > 0) F.inputs[sp.feed.id] = +(have - take).toFixed(4);
    const f = need > 0 ? take / need : 1; if (f < 0.7) { h.hunger++; h.health -= 4; } else { h.hunger = 0; h.health = Math.min(100, h.health + 1); }
    if (F.hired && h.sick && (F.inputs.obathewan || 0) >= Math.ceil(h.count / 20)) { F.inputs.obathewan -= Math.ceil(h.count / 20); h.sick = false; h.health = Math.min(100, h.health + 10); }
    if (sp.marketKg > 0) { const rate = sp.marketKg * 0.92 / sp.matureDays; h.weight = Math.min(sp.marketKg * 1.15, h.weight + (h.weight < sp.marketKg ? rate : rate * 0.1) * f * (h.sick ? 0.5 : 1)); }
    const chance = sp.sick * (1 + (100 - clean) / 40 + (100 - h.health) / 60) * (plan.rainy && sp.group === 'ternak' ? 1.3 : 1) * (h.vaccUntil >= day ? 0.2 : 1);
    if (!h.sick && hrand(seed, 'sick', h.id, day) < chance) { h.sick = true; ev(`${sp.name} (${h.id}) terserang penyakit${clean < 40 ? ' — kandang kotor' : ''}.`); }
    if (h.sick) h.health -= 3;
    // kematian
    const old = h.age > sp.life, mortX = 1 + (h.sick ? 9 : 0) + (h.hunger >= 3 ? 8 : 0) + (clean < 30 ? 1.5 : 0);
    let dead = old ? Math.ceil(h.count * 0.25) : stoch(h.count * sp.mort * mortX, seed, 'dth', h.id, day);
    if (h.health <= 0) dead += Math.ceil(h.count * 0.1);
    dead = Math.min(h.count, dead);
    if (dead > 0) { const cause = old ? 'usia tua' : h.hunger >= 3 ? 'kelaparan' : h.sick ? 'penyakit' : clean < 30 ? 'kandang kotor' : 'sebab lain (cuaca/predator)'; h.count -= dead; F.stats.deaths += dead; ev(`${dead} ${sp.name.toLowerCase()} mati karena ${cause}.`); if (h.count <= 0) { F.herds = F.herds.filter(x => x !== h); continue; } }
    if (h.health < 0) h.health = 0;
    // produksi
    const fedOk = f >= 0.7 && !h.sick;
    for (const key of ['lay', 'milk', 'honey']) { const pr = sp[key]; if (!pr || h.age < pr.minAge || !fedOk) continue;
      const seasonal = key === 'honey' ? (season === 'kemarau' ? 1.3 : 0.6) : 1, g = h.count * pr.perDay * (h.health / 100) * seasonal; h.acc[pr.product] = (h.acc[pr.product] || 0) + g;
      const whole = Math.floor(h.acc[pr.product]); if (whole >= 1 || (key !== 'lay' && h.acc[pr.product] >= 0.5)) { const q = key === 'lay' ? whole : +h.acc[pr.product].toFixed(2); F.store[pr.product] = +((F.store[pr.product] || 0) + q).toFixed(2); h.acc[pr.product] -= q; } }
    if (sp.pet && fedOk) { out.pets += h.count; out.petMood += h.count * sp.pet.mood; }
    if (sp.tour && h.age >= sp.tour.minAge && f >= 0.7) out.cashIn += Math.round(h.count * sp.tour.perDay * (weekend ? 1.6 : 1) * (plan.rainy ? 0.5 : 1) * infl(ctx.eco));
    // perkembangbiakan (dibatasi kapasitas kandang)
    if (sp.breed && h.age >= sp.breed.minAge && h.count >= 2 && fedOk) { h.bc = (h.bc || 0) + 1; if (h.bc >= sp.breed.cycle) { h.bc = 0; let n = stoch(h.count * sp.breed.per * (h.health / 100), seed, 'brd', h.id, day); n = Math.min(n, Math.floor(houseFree(F, h.house) / sp.slot));
      if (n > 0) { addNewborn(F, h, n, day); F.stats.births += n; ev(`${n} ${sp.name.toLowerCase()} lahir di ${h.house}.`); } else ev(`Kelahiran ${sp.name.toLowerCase()} tertahan: ${houseFree(F, h.house) < sp.slot ? 'kandang penuh' : 'belum ada kelahiran'}.`); } }
    h.age++;
  }
  // — biaya tetap —
  if (F.hired && active) out.wage = HIRE_DAILY;
  if (ctx.monthEnd) for (const p of F.plots) if (p.tenure === 'sewa') out.rent += FACILITIES[p.kind].rentMonthly;
  out.cashOut = out.wage + out.rent;
  F.last = day; return out;
}
/** Sewa lahan yang tak terbayar → lahan diambil pemilik (tanaman hilang). */
export function reclaimRented(F, day) { const lost = F.plots.filter(p => p.tenure === 'sewa'); F.plots = F.plots.filter(p => p.tenure !== 'sewa'); if (lost.length) note(F, day, `Sewa lahan tak terbayar: ${lost.map(p => p.id).join(', ')} dikembalikan ke pemilik.`); return lost.length; }

// ————————————————————— tampilan —————————————————————
export function feedCover(F) {
  const need = {}; for (const h of F.herds) { const k = ANIMALS[h.sp].feed.id; need[k] = (need[k] || 0) + h.count * ANIMALS[h.sp].feed.kg; }
  return Object.fromEntries(Object.entries(need).map(([k, n]) => [k, { perDay: +n.toFixed(3), stock: +(F.inputs[k] || 0).toFixed(3), days: n > 0 ? Math.floor((F.inputs[k] || 0) / n) : 99 }]));
}
export function alerts(F, day) {
  const a = [];
  for (const p of F.plots) if (p.crop) { if (cropProgress(p, day) >= 1) a.push({ kind: 'panen', id: p.id, text: `${CROPS[p.crop.id].name} di ${p.id} siap panen.` }); else if (p.crop.water < 30) a.push({ kind: 'air', id: p.id, text: `${CROPS[p.crop.id].name} di ${p.id} kekurangan air.` }); if (p.crop.pest >= 40) a.push({ kind: 'hama', id: p.id, text: `Hama menyerang ${p.id}.` }); }
  for (const [k, v] of Object.entries(feedCover(F))) if (v.days < 3) a.push({ kind: 'pakan', id: k, text: `${INPUTS[k].name} tinggal ${v.days} hari.` });
  for (const h of F.herds) if (h.sick) a.push({ kind: 'sakit', id: h.id, text: `${ANIMALS[h.sp].name} (${h.id}) sakit.` });
  for (const h of F.houses) if (h.cleanliness < 30 && F.herds.some(x => x.house === h.id)) a.push({ kind: 'kotor', id: h.id, text: `${FACILITIES[h.kind].name} ${h.id} kotor.` });
  return a;
}
export const herdView = (F, h) => { const sp = ANIMALS[h.sp]; return { ...h, name: sp.name, group: sp.group, ready: sp.marketKg > 0 && h.weight >= sp.marketKg * 0.98, house: h.house }; };
export const farmValue = (F, seed, eco, day) => Math.round(Object.entries(F.store).reduce((s, [k, q]) => s + q * priceOf(seed, eco, k, day) * 0.82, 0) + F.herds.reduce((s, h) => { const sp = ANIMALS[h.sp]; return s + (sp.liveKg > 0 ? h.count * h.weight * liveKgPrice(seed, eco, sp.id, day) * Math.min(1, h.weight / sp.marketKg) : h.count * sp.baby * 0.5); }, 0));
