// Poin 9 — kendaraan pribadi, BBM, perawatan, STNK, SIM, lalu lintas, kecelakaan (murni & deterministik; Core yang memotong/menambah uang).
import { hrand, hnorm, clamp } from './rng.js';

/** Satu tahun = 360 hari (kalender game). */
export const YEAR = 360;
export const KINDS = { motor: { label: 'Motor', sim: 'C', accMult: 1.6, rainMult: 1.6, trafficEdge: 0.85 }, mobil: { label: 'Mobil', sim: 'A', accMult: 1.0, rainMult: 1.1, trafficEdge: 1 } };
export const VEHICLES = {
// Katalog V3 (Big Update §6.1): 10 mobil + 10 motor berbeda kelas. Angka harga/konsumsi adalah USULAN desain (belum disetujui pemilik) — lihat docs/V3-PROGRESS.md. `risk` = pengali peluang kecelakaan, `cargo` kg, `top` km/jam.
  motorbebek: { id: 'motorbebek', kind: 'motor', cls: 'Motor bebek', name: 'Motor Bebek', price: 13_000_000, tank: 4, kmpl: 45, maintKm: 2000, serviceCost: 120_000, stnk: 250_000, dep: 0.18, fuel: ['pertalite','pertamax'], seats: 2, cargo: 15, top: 90 },
  motormatic: { id: 'motormatic', kind: 'motor', cls: 'Skuter matik kecil', name: 'Skuter Matik 125 cc', price: 22_000_000, tank: 5, kmpl: 40, maintKm: 2500, serviceCost: 180_000, stnk: 450_000, dep: 0.15, fuel: ['pertalite','pertamax'], seats: 2, cargo: 10, top: 100 },
  skuterbesar: { id: 'skuterbesar', kind: 'motor', cls: 'Skuter matik besar', name: 'Skuter Matik Besar 155 cc', price: 38_000_000, tank: 8, kmpl: 33, maintKm: 3000, serviceCost: 260_000, stnk: 650_000, dep: 0.15, fuel: ['pertalite','pertamax'], seats: 2, cargo: 12, top: 115 },
  sport150: { id: 'sport150', kind: 'motor', cls: 'Sport 150 cc', name: 'Sport 150 cc', price: 35_000_000, tank: 11, kmpl: 38, maintKm: 2500, serviceCost: 230_000, stnk: 600_000, dep: 0.16, fuel: ['pertalite','pertamax'], seats: 2, cargo: 8, top: 125, risk: 1.2 },
  sport250: { id: 'sport250', kind: 'motor', cls: 'Sport fairing 250 cc', name: 'Sport Fairing 250 cc', price: 70_000_000, tank: 14, kmpl: 28, maintKm: 4000, serviceCost: 420_000, stnk: 1_100_000, dep: 0.15, fuel: ['pertamax'], seats: 2, cargo: 8, top: 150, risk: 1.3 },
  sport600: { id: 'sport600', kind: 'motor', cls: 'Sport fairing 600 cc', name: 'Sport Fairing 600 cc', price: 250_000_000, tank: 17, kmpl: 18, maintKm: 5000, serviceCost: 1_200_000, stnk: 3_200_000, dep: 0.13, fuel: ['pertamax'], seats: 2, cargo: 5, top: 200, risk: 1.7 },
  naked400: { id: 'naked400', kind: 'motor', cls: 'Naked bike', name: 'Naked Bike 400 cc', price: 120_000_000, tank: 14, kmpl: 24, maintKm: 4500, serviceCost: 700_000, stnk: 1_800_000, dep: 0.14, fuel: ['pertamax'], seats: 2, cargo: 6, top: 170, risk: 1.4 },
  trail150: { id: 'trail150', kind: 'motor', cls: 'Motor trail', name: 'Motor Trail 150 cc', price: 33_000_000, tank: 8, kmpl: 38, maintKm: 2500, serviceCost: 220_000, stnk: 550_000, dep: 0.15, fuel: ['pertalite','pertamax'], seats: 2, cargo: 10, top: 110, risk: 1.1 },
  motorlistrik: { id: 'motorlistrik', kind: 'motor', cls: 'Motor listrik', name: 'Motor Listrik', price: 28_000_000, tank: 3, kmpl: 28, maintKm: 6000, serviceCost: 90_000, stnk: 120_000, dep: 0.2, fuel: ['listrik'], seats: 2, cargo: 10, top: 80 },
  touring250: { id: 'touring250', kind: 'motor', cls: 'Touring/adventure', name: 'Touring Adventure 250 cc', price: 85_000_000, tank: 15, kmpl: 30, maintKm: 5000, serviceCost: 520_000, stnk: 1_300_000, dep: 0.14, fuel: ['pertamax'], seats: 2, cargo: 25, top: 140, risk: 1.2 },
  mobilbekas: { id: 'mobilbekas', kind: 'mobil', cls: 'MPV keluarga', name: 'MPV Keluarga Bekas', price: 95_000_000, tank: 40, kmpl: 11, maintKm: 5000, serviceCost: 650_000, stnk: 2_200_000, dep: 0.12, fuel: ['pertalite','pertamax'], seats: 7, cargo: 350, top: 150 },
  mobilbaru: { id: 'mobilbaru', kind: 'mobil', cls: 'Sedan keluarga', name: 'Sedan Keluarga Baru', price: 230_000_000, tank: 45, kmpl: 13, maintKm: 7000, serviceCost: 1_100_000, stnk: 3_800_000, dep: 0.15, fuel: ['pertalite','pertamax'], seats: 5, cargo: 300, top: 180 },
  hatchback: { id: 'hatchback', kind: 'mobil', cls: 'Hatchback ekonomis', name: 'Hatchback Ekonomis', price: 165_000_000, tank: 35, kmpl: 16, maintKm: 6000, serviceCost: 800_000, stnk: 2_800_000, dep: 0.14, fuel: ['pertalite','pertamax'], seats: 5, cargo: 250, top: 160 },
  suvkompak: { id: 'suvkompak', kind: 'mobil', cls: 'SUV kompak', name: 'SUV Kompak', price: 340_000_000, tank: 45, kmpl: 12, maintKm: 7000, serviceCost: 1_300_000, stnk: 4_800_000, dep: 0.14, fuel: ['pertalite','pertamax'], seats: 5, cargo: 400, top: 180 },
  suvbesar: { id: 'suvbesar', kind: 'mobil', cls: 'SUV besar', name: 'SUV Besar', price: 780_000_000, tank: 70, kmpl: 8, maintKm: 8000, serviceCost: 2_600_000, stnk: 9_500_000, dep: 0.13, fuel: ['pertamax'], seats: 7, cargo: 600, top: 200, risk: 0.95 },
  pickup: { id: 'pickup', kind: 'mobil', cls: 'Pickup', name: 'Pickup Bak Terbuka', price: 270_000_000, tank: 45, kmpl: 11, maintKm: 6000, serviceCost: 1_000_000, stnk: 3_300_000, dep: 0.12, fuel: ['solar'], seats: 3, cargo: 1000, top: 140 },
  van: { id: 'van', kind: 'mobil', cls: 'Van/minibus', name: 'Van / Minibus', price: 310_000_000, tank: 55, kmpl: 9, maintKm: 7000, serviceCost: 1_500_000, stnk: 4_200_000, dep: 0.13, fuel: ['pertalite','pertamax'], seats: 12, cargo: 800, top: 150 },
  trukringan: { id: 'trukringan', kind: 'mobil', cls: 'Truk ringan/logistik', name: 'Truk Ringan Logistik', price: 420_000_000, tank: 80, kmpl: 7, maintKm: 8000, serviceCost: 2_200_000, stnk: 6_500_000, dep: 0.11, fuel: ['solar'], seats: 3, cargo: 3000, top: 110, risk: 1.1 },
  mobillistrik: { id: 'mobillistrik', kind: 'mobil', cls: 'Mobil listrik', name: 'Mobil Listrik', price: 480_000_000, tank: 60, kmpl: 6.5, maintKm: 15000, serviceCost: 700_000, stnk: 1_500_000, dep: 0.2, fuel: ['listrik'], seats: 5, cargo: 300, top: 170 },
  sportscoupe: { id: 'sportscoupe', kind: 'mobil', cls: 'Sports coupe/supercar', name: 'Sports Coupe', price: 1_900_000_000, tank: 60, kmpl: 7, maintKm: 5000, serviceCost: 4_500_000, stnk: 22_000_000, dep: 0.12, fuel: ['pertamax'], seats: 2, cargo: 150, top: 290, risk: 1.5 },
};
export const FUEL = { pertalite: { id: 'pertalite', name: 'BBM RON 90', unit: 'L', base: 10_000, eff: 1.0, wear: 1.0 }, pertamax: { id: 'pertamax', name: 'BBM RON 92', unit: 'L', base: 12_500, eff: 1.04, wear: 0.8 }, solar: { id: 'solar', name: 'Solar (diesel)', unit: 'L', base: 6_800, eff: 1.0, wear: 1.0 }, listrik: { id: 'listrik', name: 'Listrik (SPKLU)', unit: 'kWh', base: 2_500, eff: 1.0, wear: 0.4 } };
export const fuelUnit = type => FUEL[type]?.unit || 'L';
export const SIM = { C: { cls: 'C', name: 'SIM C (motor)', fee: 150_000 }, A: { cls: 'A', name: 'SIM A (mobil)', fee: 180_000 }, validDays: 5 * YEAR, minAge: 17, passRate: 0.75 };
/** Asuransi kendaraan (1 tahun). TLO: hanya kecelakaan berat, risiko sendiri 10%. All-risk: semua kecelakaan, risiko sendiri Rp300 rb (maks biaya). Mogok & denda STNK tidak ditanggung. Premi naik 20% per klaim (maks 3) saat perpanjang. */
export const INSURANCE = {
  tlo: { id: 'tlo', name: 'TLO (kerugian total)', rate: 0.012, covers: ['berat'], dedPct: 0.10, dedMin: 0 },
  allrisk: { id: 'allrisk', name: 'All-risk (menyeluruh)', rate: 0.03, covers: ['ringan', 'sedang', 'berat'], dedPct: 0, dedMin: 300_000 },
};
export const SERVICE_COND = 20, SELL_RATE = 0.85, FINE = 250_000, NO_SIM_FINE = 500_000;
/** Jarak sekali jalan rumah↔tempat kerja/sekolah (km) menurut wilayah tempat tinggal. */
export const COMMUTE_KM = { pedesaan: 6, perkotaan: 9, metropolitan: 14 };
/** Jarak jalan antarwilayah (km) — selaras dengan waktu bus di TRIPS (60→90 mnt, 45→60 mnt, 110→150 mnt). */
export const INTERCITY_KM = { 'pedesaan|perkotaan': 60, 'perkotaan|metropolitan': 45, 'pedesaan|metropolitan': 110 };
export const intercityKm = (a, b) => INTERCITY_KM[a + '|' + b] || INTERCITY_KM[b + '|' + a] || 0;
export const REGION_TRAFFIC = { pedesaan: 0.15, perkotaan: 0.5, metropolitan: 0.85 };
export const HAS_STATION = { pedesaan: false, perkotaan: true, metropolitan: true }; // SPBU, bengkel, dealer ada di Perkotaan & Metropolitan

export const newState = () => ({ owned: [], sim: {}, simTries: {}, seq: 1, stats: { km: 0, fuelCost: 0, repair: 0, fines: 0, accidents: 0, insPremium: 0, insPaid: 0 }, last: null });
export function ensure(S) { S.vehicle ||= newState(); const v = S.vehicle; v.owned ||= []; v.sim ||= {}; v.simTries ||= {}; v.seq ||= 1; v.stats ||= newState().stats; for (const k of ['insPremium', 'insPaid']) v.stats[k] ||= 0; return v; }

export const monthOf = day => Math.floor(day / 30);
/** Harga BBM per liter: dasar × (1 ± ≤12%) berubah tiap bulan; mengikuti indeks inflasi ekonomi bila ada. */
export function fuelPrice(seed, eco, type, day) {
  const f = FUEL[type]; const m = clamp(1 + 0.05 * hnorm(seed, 'fuel', type, monthOf(day)), 0.88, 1.12);
  return Math.max(1000, Math.round(f.base * m * (eco && eco.inflation ? 1 + eco.inflation * 0.5 : 1) / 100) * 100);
}
export const ageYears = (veh, day) => Math.max(0, (day - veh.boughtDay) / YEAR);
/** Nilai kendaraan sekarang: harga beli × (1−susut)^umur × (0,6+0,4×kondisi). */
export const valueOf = (veh, day) => { const t = VEHICLES[veh.type]; return Math.round(veh.paid * Math.pow(1 - t.dep, ageYears(veh, day)) * (0.6 + 0.4 * veh.cond / 100)); };
/** Harga jual di dealer: tarif beli kembali. */
export const sellPrice = (veh, day) => Math.round(valueOf(veh, day) * SELL_RATE);
/** Harga beli di dealer: harga katalog × (0,97–1,03) menurut hari. */
export const dealPrice = (seed, type, day) => Math.round(VEHICLES[type].price * (0.97 + 0.06 * hrand(seed, 'deal', type, monthOf(day))) / 1000) * 1000;

export function simValid(v, cls, day) { const u = v.sim[cls]; return u != null && day < u; }
/** Ujian SIM: butuh umur ≥17, biaya; lulus deterministik menurut (seed, kelas, percobaan ke-n). */
export function takeSim(v, ctx, cls) {
  const c = SIM[cls]; if (!c || cls === 'validDays') return { ok: false, error: 'Jenis SIM tidak dikenal.', code: 'invalid' };
  if (ctx.age < SIM.minAge) return { ok: false, error: `Usia minimal ${SIM.minAge} tahun untuk membuat SIM.`, code: 'age' };
  if (simValid(v, cls, ctx.day)) return { ok: false, error: `${c.name} masih berlaku.`, code: 'invalid' };
  if (!ctx.pay(c.fee, 'sim')) return { ok: false, error: `Saldo tidak cukup. Biaya ujian Rp ${c.fee.toLocaleString('id-ID')}.`, code: 'funds' };
  const n = v.simTries[cls] = (v.simTries[cls] || 0) + 1, pass = hrand(ctx.seed, 'sim', cls, n) < SIM.passRate;
  if (pass) { v.sim[cls] = ctx.day + SIM.validDays; return { ok: true, pass: true, msg: `Lulus ujian ${c.name}. Berlaku 5 tahun.` }; }
  return { ok: true, pass: false, msg: `Belum lulus ujian ${c.name} (percobaan ke-${n}). Biaya tidak dikembalikan; coba lagi.` };
}

export function buy(v, ctx, typeId) {
  const t = VEHICLES[typeId]; if (!t) return { ok: false, error: 'Kendaraan tidak dikenal.', code: 'invalid' };
  if (v.owned.length >= 4) return { ok: false, error: 'Maksimal 4 kendaraan.', code: 'invalid' };
  const price = dealPrice(ctx.seed, typeId, ctx.day), fee = Math.round(price * 0.02) + t.stnk; // bea balik nama 2% + STNK tahun pertama
  if (!ctx.pay(price + fee, 'kendaraan')) return { ok: false, error: `Saldo tidak cukup. Butuh Rp ${(price + fee).toLocaleString('id-ID')} (harga + biaya administrasi/STNK).`, code: 'funds' };
  const veh = { id: 'V' + v.seq++, type: typeId, boughtDay: ctx.day, paid: price, km: 0, sinceService: 0, cond: typeId.endsWith('bekas') ? 70 : 100, fuel: 0, fuelType: t.fuel[0], stnkUntil: ctx.day + YEAR, oos: 0 };
  v.owned.push(veh); return { ok: true, veh, price, fee };
}
export function sell(v, ctx, id) {
  const i = v.owned.findIndex(x => x.id === id); if (i < 0) return { ok: false, error: 'Kendaraan tidak ditemukan.', code: 'invalid' };
  const price = sellPrice(v.owned[i], ctx.day); const [veh] = v.owned.splice(i, 1); ctx.earn(price, 'kendaraan_jual'); return { ok: true, price, veh };
}
export function refuel(v, ctx, id, liters, type) {
  const veh = v.owned.find(x => x.id === id); if (!veh) return { ok: false, error: 'Kendaraan tidak ditemukan.', code: 'invalid' };
  const t = VEHICLES[veh.type]; liters = Number(liters); type = type || veh.fuelType;
  if (!FUEL[type]) return { ok: false, error: 'Jenis BBM tidak dikenal.', code: 'invalid' };
  if (!t.fuel.includes(type)) return { ok: false, error: `${t.name} tidak bisa memakai ${FUEL[type].name}. Pilihan: ${t.fuel.map(f => FUEL[f].name).join(', ')}.`, code: 'fuel' };
  if (!Number.isFinite(liters) || liters <= 0) return { ok: false, error: 'Jumlah liter harus lebih dari 0.', code: 'invalid' };
  liters = Math.round(liters * 10) / 10; const room = Math.round((t.tank - veh.fuel) * 10) / 10;
  if (liters > room + 1e-9) return { ok: false, error: `${type === 'listrik' ? 'Baterai' : 'Tangki'} hanya muat ${room} ${fuelUnit(type)} lagi (kapasitas ${t.tank} ${fuelUnit(type)}).`, code: 'capacity' };
  const cost = Math.round(liters * fuelPrice(ctx.seed, ctx.eco, type, ctx.day));
  if (!ctx.pay(cost, 'bbm')) return { ok: false, error: `Saldo tidak cukup. Butuh Rp ${cost.toLocaleString('id-ID')}.`, code: 'funds' };
  veh.fuel = Math.round((veh.fuel + liters) * 10) / 10; veh.fuelType = type; v.stats.fuelCost += cost; return { ok: true, liters, cost };
}
export function service(v, ctx, id) {
  const veh = v.owned.find(x => x.id === id); if (!veh) return { ok: false, error: 'Kendaraan tidak ditemukan.', code: 'invalid' };
  const repairing = veh.oos > ctx.day;
  const t = VEHICLES[veh.type], cost = t.serviceCost;
  if (!ctx.pay(cost, 'bengkel')) return { ok: false, error: `Saldo tidak cukup. Biaya servis Rp ${cost.toLocaleString('id-ID')}.`, code: 'funds' };
  veh.cond = Math.min(100, veh.cond + SERVICE_COND); veh.sinceService = 0; if (repairing) veh.oos = 0; v.stats.repair += cost; return { ok: true, cost };
}
export const insured = (veh, day) => !!(veh.ins && veh.ins.until > day);
export const premiumOf = (veh, plan) => { const p = INSURANCE[plan]; if (!p) return 0; return Math.round(veh.paid * p.rate * (1 + 0.2 * Math.min(3, veh.ins?.claims || 0)) / 1000) * 1000; };
/** Beli/perpanjang asuransi. Perpanjang hanya bila sisa ≤30 hari; polis baru dimulai dari hari ini, perpanjangan menyambung. */
export function insure(v, ctx, id, plan) {
  const veh = v.owned.find(x => x.id === id); if (!veh) return { ok: false, error: 'Kendaraan tidak ditemukan.', code: 'invalid' };
  const p = INSURANCE[plan]; if (!p) return { ok: false, error: 'Jenis asuransi tidak dikenal.', code: 'invalid' };
  if (insured(veh, ctx.day) && veh.ins.until - ctx.day > 30) return { ok: false, error: 'Asuransi masih berlaku lebih dari 30 hari — belum perlu diperpanjang.', code: 'invalid' };
  const cost = premiumOf(veh, plan);
  if (!ctx.pay(cost, 'asuransi')) return { ok: false, error: `Saldo tidak cukup. Premi Rp ${cost.toLocaleString('id-ID')}.`, code: 'funds' };
  const start = insured(veh, ctx.day) ? veh.ins.until : ctx.day; veh.ins = { plan, until: start + YEAR, claims: veh.ins?.claims || 0 }; v.stats.insPremium += cost; return { ok: true, cost, plan: p.name, until: veh.ins.until };
}
export function payStnk(v, ctx, id) {
  const veh = v.owned.find(x => x.id === id); if (!veh) return { ok: false, error: 'Kendaraan tidak ditemukan.', code: 'invalid' };
  if (veh.stnkUntil - ctx.day > 30) return { ok: false, error: 'STNK masih berlaku lebih dari 30 hari — belum perlu diperpanjang.', code: 'invalid' };
  const t = VEHICLES[veh.type], late = veh.stnkUntil < ctx.day, cost = t.stnk + (late ? Math.round(t.stnk * 0.25) : 0);
  if (!ctx.pay(cost, 'stnk')) return { ok: false, error: `Saldo tidak cukup. Biaya Rp ${cost.toLocaleString('id-ID')}${late ? ' (termasuk denda 25%)' : ''}.`, code: 'funds' };
  veh.stnkUntil = Math.max(veh.stnkUntil, ctx.day) + YEAR; return { ok: true, cost, late };
}

/** Lalu lintas pada (wilayah, hari, jam): indeks 0–1 & kelipatan waktu tempuh. Jam sibuk 06–09 & 16–19, akhir pekan lebih lengang, hujan memperparah. */
export function traffic(seed, region, day, hour, wd, rain = false) {
  const base = REGION_TRAFFIC[region] ?? 0.4, h = hour;
  const rush = (h >= 6 && h < 9) || (h >= 16 && h < 19) ? 1.6 : (h >= 9 && h < 16) ? 1.0 : 0.5, weekend = wd === 0 || wd === 6 ? 0.6 : 1;
  const idx = clamp(base * rush * weekend * (rain ? 1.25 : 1) * clamp(1 + 0.15 * hnorm(seed, 'traf', region, day, Math.floor(h)), 0.8, 1.25), 0, 1);
  return { idx, label: idx < 0.25 ? 'lancar' : idx < 0.5 ? 'ramai' : idx < 0.75 ? 'padat' : 'macet', slow: 1 + idx * 1.2 };
}
export const tripMinutes = (km, tr, kind) => Math.round(km / 40 * 60 * (1 + (tr.slow - 1) * (KINDS[kind]?.trafficEdge ?? 1)));

/** Satu perjalanan pribadi. Kembalikan {ok:false,reason} bila tak bisa jalan, atau hasil lengkap (BBM terpakai, waktu, kecelakaan, denda). */
export function drive(v, ctx, vehId, km) {
  const veh = v.owned.find(x => x.id === vehId); if (!veh) return { ok: false, reason: 'kendaraan tidak ditemukan' };
  const t = VEHICLES[veh.type], K = KINDS[t.kind];
  if (veh.oos > ctx.day) return { ok: false, reason: `${t.name} sedang di bengkel/rusak sampai hari ke-${veh.oos + 1}` };
  if (!simValid(v, K.sim, ctx.day)) return { ok: false, reason: `belum punya SIM ${K.sim}` };
  const need = km / (t.kmpl * FUEL[veh.fuelType].eff); if (veh.fuel + 1e-9 < need) return { ok: false, reason: `${veh.fuelType === 'listrik' ? 'Baterai' : 'BBM'} ${t.name} habis (butuh ${Math.ceil(need * 10) / 10} ${fuelUnit(veh.fuelType)}, sisa ${veh.fuel} ${fuelUnit(veh.fuelType)})` };
  veh.fuel = Math.max(0, Math.round((veh.fuel - need) * 100) / 100); veh.km += km; veh.sinceService += km; v.stats.km += km;
  const overdue = veh.sinceService > t.maintKm, wear = km * 0.004 * FUEL[veh.fuelType].wear * (overdue ? 2 : 1) * (ctx.roadWear ?? 1); veh.cond = clamp(veh.cond - wear, 5, 100);
  let repairCost = 0;
  const out = { ok: true, vehicle: t.name, fuelUsed: Math.round(need * 100) / 100, unit: fuelUnit(veh.fuelType), minutes: tripMinutes(km, ctx.traffic, t.kind), traffic: ctx.traffic.label, events: [], cost: 0, fx: {} };
  const key = [vehId, ctx.day, ctx.dir];
  // Mogok bila servis telat >1,5× interval
  if (veh.sinceService > t.maintKm * 1.5 && hrand(ctx.seed, 'break', ...key) < 0.04) { const c = Math.round(t.price * 0.02); out.cost += c; repairCost += c; out.events.push({ kind: 'mogok', text: `${t.name} mogok di jalan (servis terlambat). Derek & perbaikan Rp ${c.toLocaleString('id-ID')}.` }); out.fx.stress = (out.fx.stress || 0) + 8; veh.cond = clamp(veh.cond - 5, 5, 100); }
  // Kecelakaan
  const pAcc = clamp(km * 0.00035 * (1 + (100 - veh.cond) / 60) * (1 + ctx.traffic.idx * 0.8) * (ctx.rain ? K.rainMult : 1) * K.accMult * (t.risk ?? 1) * (overdue ? 1.3 : 1) * (ctx.roadRisk ?? 1), 0, 0.25); // roadRisk/roadWear: kondisi jalan (engine/roads.js)
  if (hrand(ctx.seed, 'acc', ...key) < pAcc) {
    const r = hrand(ctx.seed, 'accsev', ...key), sev = r < 0.7 ? 'ringan' : r < 0.95 ? 'sedang' : 'berat';
    const spec = { ringan: { pct: 0.03, fx: { mood: -8, stress: 10, energy: -5 }, oos: 0 }, sedang: { pct: 0.12, fx: { mood: -15, stress: 18, health: -8 }, oos: 3 }, berat: { pct: 0.35, fx: { mood: -25, stress: 30, health: -25, energy: -15 }, oos: 10 } }[sev];
    const c = Math.round(t.price * spec.pct); let payout = 0;
    if (insured(veh, ctx.day) && INSURANCE[veh.ins.plan].covers.includes(sev)) { const P = INSURANCE[veh.ins.plan], ded = Math.min(c, Math.max(P.dedMin, Math.round(c * P.dedPct))); payout = c - ded; veh.ins.claims = (veh.ins.claims || 0) + 1; v.stats.insPaid += payout; out.claim = payout; }
    out.cost += c - payout; repairCost += c - payout; for (const [k, x] of Object.entries(spec.fx)) out.fx[k] = (out.fx[k] || 0) + x;
    veh.cond = clamp(veh.cond - (sev === 'ringan' ? 8 : sev === 'sedang' ? 20 : 40), 5, 100); if (spec.oos) veh.oos = ctx.day + spec.oos; v.stats.accidents++;
    out.accident = sev; out.events.push({ kind: 'kecelakaan', text: `Kecelakaan ${sev} saat berkendara ${t.name} (${ctx.traffic.label}${ctx.rain ? ', hujan' : ''}). Biaya perbaikan Rp ${c.toLocaleString('id-ID')}${payout ? `, asuransi menanggung Rp ${payout.toLocaleString('id-ID')} (kamu bayar Rp ${(c - payout).toLocaleString('id-ID')})` : ''}${spec.oos ? `; kendaraan di bengkel ${spec.oos} hari` : ''}.` });
  }
  // Tilang: STNK mati
  if (veh.stnkUntil <= ctx.day && hrand(ctx.seed, 'fine', ...key) < 0.15) { out.cost += FINE; v.stats.fines += FINE; out.events.push({ kind: 'tilang', text: `Ditilang: STNK ${t.name} mati. Denda Rp ${FINE.toLocaleString('id-ID')}.` }); }
  const delay = out.minutes - Math.round(km / 40 * 60); if (delay >= 10) out.fx.stress = (out.fx.stress || 0) + Math.min(8, Math.round(delay / 10));
  v.stats.repair += repairCost;
  return out;
}
/** Peringatan ringkas. */
export function alerts(v, day) {
  const a = []; for (const veh of v.owned) { const t = VEHICLES[veh.type];
    if (veh.fuel < 1.5) a.push({ kind: 'bbm', id: veh.id, text: `${veh.fuelType === 'listrik' ? 'Baterai' : 'BBM'} ${t.name} hampir habis (${veh.fuel} ${fuelUnit(veh.fuelType)}).` });
    if (veh.sinceService > t.maintKm) a.push({ kind: 'servis', id: veh.id, text: `${t.name} sudah ${Math.round(veh.sinceService)} km sejak servis terakhir (jadwal tiap ${t.maintKm} km).` });
    if (veh.stnkUntil - day <= 30) a.push({ kind: 'stnk', id: veh.id, text: veh.stnkUntil <= day ? `STNK ${t.name} MATI — rawan tilang.` : `STNK ${t.name} habis ${veh.stnkUntil - day} hari lagi.` });
    if (veh.ins && veh.ins.until - day <= 30) a.push({ kind: 'asuransi', id: veh.id, text: veh.ins.until <= day ? `Asuransi ${t.name} sudah habis.` : `Asuransi ${t.name} habis ${veh.ins.until - day} hari lagi.` });
    if (veh.oos > day) a.push({ kind: 'bengkel', id: veh.id, text: `${t.name} di bengkel sampai hari ke-${veh.oos + 1}.` }); }
  for (const [c, u] of Object.entries(v.sim)) if (u - day <= 60 && u > day) a.push({ kind: 'sim', id: c, text: `SIM ${c} habis ${u - day} hari lagi.` });
  return a;
}
export const worth = (v, day) => v.owned.reduce((s, x) => s + valueOf(x, day), 0);
