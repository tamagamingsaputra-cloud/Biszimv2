// BIZSIM CORE ENGINE — state, jam simulasi, ledger, dan semua aksi pemain.
// UI tidak pernah menghitung harga/hasil sendiri: UI hanya membaca state & memanggil aksi di sini.
import { MARKET_ASSETS, TICKS_PER_DAY as T, WARMUP_DAYS } from '../data/market-assets.js';
import { JOB_CATALOG, EDUCATION_LEVELS, EVALUATIONS, YOUTUBE } from '../data/job-catalog.js';
import { BUSINESS_CATALOG, LOCATIONS, SUPPLIERS } from '../data/business-catalog.js';
import { INVEST_STOCKS, INDEX_FUNDS, GOLD, LAND_PLOTS, RENTAL_PROPERTIES, BONDS, DEPOSITS, LAND_COSTS } from '../data/investment-catalog.js';
import { hrand, hnorm, clamp } from './rng.js';
import { initMarket, marketTick, marketDayClose, currentQuote } from './market.js';
import { initInvest, investDay, holdingValue, holdingNetSale, instrument, bondPricePct } from './invest.js';
import { catalogById, simulateBusinessDay, restockCost, leadTime, feasibility, capacityOf, conceptFit } from './business.js';
import * as LG from './logistics.js';
import { get, post, put, patch, api, VISITOR_RE } from '../ui/api.js';
import * as CR from './creator/studio.js';
import * as NE from './needs.js';
import * as FL from './flags.js';
import * as AD from './address.js';
import { REGIONS, REGION_IDS, tripBetween, regionOfCity } from '../world3d/regions.js';
import * as CT from './contact.js';
import * as NK from './npcknow.js';
import * as OB from './objects.js';
import * as WC from './worldcycle.js';
import * as PP from './publicplaces.js';
import * as CAL from './calendar.js';
import * as FM from './farm.js';
import * as BR from './bizrules.js';
import * as VH from './vehicle.js';
import * as HS from './housing.js';
import * as DC from './docs.js';
import * as UT from './utilities.js';
import * as RD from './roads.js';
import * as FC from '../data/farm-catalog.js';
import { TIME_RULES as TR } from '../data/time-rules.js';

// Titik acuan internal untuk "kalender hidup" (usia karakter, lihat LIFE_PER_DAY). Bukan kalender game.
const START = Date.UTC(2026, 0, 5);
const G0 = WARMUP_DAYS * T;
if (T !== CAL.TICKS_PER_DAY) throw new Error('TICKS_PER_DAY tidak sinkron dengan aturan kalender.');
export const VERSION = 2;

// ————————————————————————— event bus —————————————————————————
const listeners = {};
export function on(ev, fn) { (listeners[ev] ||= []).push(fn); return () => listeners[ev] = listeners[ev].filter(f => f !== fn); }
export function emit(ev, data) { (listeners[ev] || []).forEach(f => { try { f(data); } catch (e) { console.error(e); } }); }

export let S = null; // state aktif

// ————————————————————————— kalender & jam (sumber tunggal: engine/calendar.js) —————————————————————————
// S.clock.g   = jumlah tick 30 menit sejak awal dunia (termasuk 14 hari warm-up pasar)
// S.clock.sec = detik game di dalam tick berjalan (0 … 1.799,x). Jam/menit/detik dihitung dari dua nilai ini.
export const weekdayOf = CAL.weekdayOf;
export const domOf = CAL.dateOfMonth;
export const monthOf = CAL.monthOf;
export const dayNow = () => Math.floor(S.clock.g / T) - WARMUP_DAYS;
export const tickOfDay = () => S.clock.g % T;
/** Detik game sejak 00:00:00 hari ini. */
export const secOfDay = () => tickOfDay() * CAL.SEC_PER_TICK + Math.floor(S.clock.sec || 0);
/** Detik game absolut sejak Tahun 1 · Bulan 1 · Tanggal 1 00:00:00 (negatif = pra-simulasi). */
export const nowSec = () => (S.clock.g - G0) * CAL.SEC_PER_TICK + (S.clock.sec || 0);
export const gOfSec = s => Math.floor(s / CAL.SEC_PER_TICK) + G0;
export function timeLabel() { return CAL.fmtHM(secOfDay()); }
export function timeLabelFull() { return CAL.fmtHMS(secOfDay()); }
/** Snapshot jam simulasi untuk UI (semua komponen dari state, bukan dari jam perangkat). */
export function clockNow() {
  const d = dayNow(), s = secOfDay(), p = CAL.dateParts(d), t = CAL.timeParts(s);
  return { ...p, ...t, secOfDay: s, abs: nowSec(), paused: !!S.settings.paused, rate: S.settings.rate, effRate: effectiveRate(), live: !!S.creator?.live };
}

// ————————————————————————— dunia baru —————————————————————————
function freshState(seed, profile = null, charId = null) {
  const st = {
    version: VERSION, seed, charId, createdAt: Date.now(),
    clock: { g: 0, sub: 0, sec: 0 }, settings: { paused: false, speed: 1, rate: CAL.DEFAULT_RATE },
    player: {
      name: profile?.name || 'Pemain', balance: 0, xp: 0, reputation: 0, education: 'Tidak ada', energy: 100,
      skills: { komunikasi: 3, penjualan: 1, manajemen: 1, keuangan: 1, teknologi: 2, kreativitas: 4, teknis: 1 },
    },
    economy: { inflation: 0.031, rate: 0.0575, growth: 0.05, sentiment: 0, consumer: 1 },
    market: initMarket(),
    trading: { positions: {}, trades: [] },
    invest: initInvest(),
    career: { job: null, applications: [], experience: {}, history: [], gigToday: null, studiedToday: false, courseToday: false, appSeq: 1 },
    youtube: null,
    businesses: [], bizSeq: 1, farm: FM.newFarm(), vehicle: VH.newState(), housing: HS.newState(),
    debts: [], debtSeq: 1,
    today: { income: {}, expense: {} },
    ledger: [],
    activity: [],
  };
  st.finSeq = 0; st.shopSeq = 0; st.fin = { outbox: [], payroll: null };
  S = st;
  CR.initCreator(st);
  NE.initLife(st);
  // Warm-up: engine membangkitkan riwayat pasar & valuasi sebelum pemain masuk (dari seed).
  for (let g = 0; g < G0; g++) {
    marketTick(st.market, seed, g, st.economy.sentiment);
    st.clock.g = g + 1;
    if ((g + 1) % T === 0) {
      const d = (g + 1) / T - 1 - WARMUP_DAYS;
      marketDayClose(st.market, d);
      economyDay(d);
      investDay(st.invest, st.economy, seed, d, domOf(d + 1) === 1);
    }
  }
  log('sistem', 'Dunia simulasi dibuat. Karakter mulai sebagai calon siswa SD dengan saldo pribadi Rp 0. Uang saku harian dari wali masuk ke saldo.', 0);
  return st;
}

function economyDay(d) {
  const e = S.economy, sd = S.seed;
  e.inflation = clamp(e.inflation + 0.0004 * hnorm(sd, 'infl', d) + 0.01 * (0.03 - e.inflation) / 30, 0.005, 0.09);
  if (d % 30 === 29) { // rapat suku bunga simulasi tiap 30 hari
    const r = hrand(sd, 'rate', d);
    if (r < 0.2) e.rate += 0.0025; else if (r > 0.8) e.rate -= 0.0025;
    e.rate = clamp(e.rate + (e.inflation - 0.03) * 0.05, 0.03, 0.09);
  }
  e.growth = clamp(e.growth + 0.0006 * hnorm(sd, 'gdp', d) + (0.05 - e.growth) * 0.01, 0.01, 0.08);
  e.sentiment = clamp(0.9 * e.sentiment + 0.1 * S.market.sentiment + 0.05 * hnorm(sd, 'esent', d), -1, 1);
  e.consumer = clamp(1 + (e.growth - 0.05) * 3 + 0.06 * e.sentiment - (e.inflation - 0.03) * 2, 0.8, 1.2);
}

// ————————————————————————— persistence (server) —————————————————————————
// Simpanan game dikirim ke server BizSim (PUT /api/game). Tidak ada penyimpanan di browser.
let saveTimer = null, dirty = false, lastSave = 0;
export const sync = { status: 'idle', at: 0, error: null };
export function save() { if (stale) return; dirty = true; if (!saveTimer) saveTimer = setTimeout(flush, Math.max(500, 4000 - (Date.now() - lastSave))); }
let inflight = null;
export async function flush(keepalive = false) {
  if (inflight) { await inflight; }
  clearTimeout(saveTimer); saveTimer = null; if (!dirty || !S) return;
  inflight = doFlush(keepalive); await inflight; inflight = null;
}
async function doFlush(keepalive) {
  dirty = false; lastSave = Date.now(); sync.status = 'saving'; emit('sync');
  const body = JSON.stringify({ game: S });
  const r = await put('/api/game', body, { keepalive: keepalive && body.length < 60000, raw: true });
  sync.status = r.ok ? 'saved' : 'error'; sync.at = Date.now(); sync.error = r.ok ? null : r.error; if (!r.ok) dirty = true;
  // Server menolak save dengan jam lebih lama (tab lain sudah lebih maju): hentikan jam lokal agar tidak bercabang.
  // Server keuangan sudah mengubah uang tunai (setor/tarik/bayar tunai) setelah save terakhir: terapkan lalu kirim ulang.
  if (r.code === 'finseq') { applyCashAdj(r.adjustments || []); dirty = true; sync.status = 'saving'; setTimeout(() => flush(), 30); }
  if (r.code === 'shopseq') { applyShopGrants(r.grants || []); dirty = true; sync.status = 'saving'; setTimeout(() => flush(), 30); }
  if (r.code === 'stale' || r.code === 'char') { stale = true; dirty = false; stop(); S.settings.paused = true; sync.status = 'stale'; emit('change'); }
  emit('sync');
}
let stale = false;
export const isStale = () => stale;

// ————————————————————————— profil, usia & pendidikan (data server) —————————————————————————
export let P = null;      // profil karakter (biodata) — dari server
export let EDU = null;    // tampilan pendidikan terbaru dari server (view)
export function setEdu(view) {
  if (!view || !view.ok) return;
  EDU = view; P = view.profile; if (S) applyIdentity();
  if (S && view.edu) {
    const hi = view.edu.highest || 'Tidak ada';
    if (S.player.education !== hi) { S.player.education = hi; if (hi !== 'Tidak ada') log('pendidikan', `Riwayat pendidikan tercatat: ${hi}.`); save(); }
  }
  emit('edu', view); emit('change');
}
/** Kalender hidup karakter: 1 tahun ajaran (56 hari game) = 1 tahun usia. Sama dengan server. */
export const LIFE_PER_DAY = 365.25 / 56;
export const lifeDateOf = d => new Date(START + Math.floor(Math.max(0, d) * LIFE_PER_DAY) * 864e5);
export function ageYears(d = S ? dayNow() : 0) {
  if (!P) return null;
  const b = new Date(P.birthDate + 'T00:00:00Z'), x = lifeDateOf(d);
  let a = x.getUTCFullYear() - b.getUTCFullYear();
  if (x.getUTCMonth() < b.getUTCMonth() || (x.getUTCMonth() === b.getUTCMonth() && x.getUTCDate() < b.getUTCDate())) a--;
  return a;
}
/** Batas usia simulasi untuk aktivitas finansial (dikelola engine, bukan UI). */
export const AGE_RULES = { kurir: 17, trading: 17, invest: 17, business: 17, youtube: 13, gig: 15, part: 16, full: 18 };
export function ageLock(kind) {
  const a = ageYears(), min = AGE_RULES[kind];
  if (a == null || a >= min) return null;
  return `Usia karakter ${a} tahun. Aktivitas ini terbuka mulai usia ${min} tahun simulasi.`;
}
const ALLOWANCE = { prasejahtera: 5_000, menengah: 10_000, mampu: 20_000 };
export const allowanceToday = () => (P ? ALLOWANCE[P.family] || 0 : 0) * (EDU?.edu?.status === 'enrolled' ? 1 : 0.5);
let advancing = null;
export async function syncEducation() {
  if (!S || !P) return;
  const r = await post('/api/edu/advance', { gameDay: dayNow(), attend: NE.attendHints(dayNow()) });
  if (r.ok) setEdu(r);
  return r;
}
function queueEduSync() { clearTimeout(advancing); advancing = setTimeout(syncEducation, 250); }
/** Pembayaran pendidikan dari saldo pribadi — dipanggil setelah server mencatat pembayaran. */
export function chargeEducation(amount, label) {
  if (!(amount > 0)) return;
  S.player.balance = Math.max(0, S.player.balance - amount); addTo('expense', 'pendidikan', amount);
  log('pendidikan', label, -amount); save(); emit('change');
}
export async function forceSave() { dirty = true; await flush(); }
export function newGameFor(view, seed) { stop(); freshState(seed || view.profile.seed, view.profile, view.charId); P = view.profile; setEdu(view); applyIdentity(); DC.ensure(S, { ...docEnv(), legacy: false }); UT.ensure(S); RD.ensure(S); dirty = true; return flush(); }

// ————————————————————————— loop —————————————————————————
// Simulation clock terpusat. Satu loop (10 Hz) mengukur waktu nyata yang berlalu, mengubahnya menjadi detik game
// sesuai kecepatan, lalu memajukan S.clock. Setiap kali batas 30 menit terlewati, tick() menjalankan engine ekonomi.
// Selama live, setiap batas menit menjalankan satu langkah live. UI hanya membaca hasilnya (event 'clock').
let timer = null, lastReal = 0, lastSaveReal = 0, endStamp = null;
const FRAME_MS = 100;
export const SPEEDS = CAL.SPEEDS;
export const effectiveRate = () => { const r = S.settings.rate || CAL.DEFAULT_RATE; return S.creator?.live ? CAL.liveRate(r) : r; };
export function start() {
  stop(); if (stale) return;
  if (S.settings.paused) { emit('clock', clockNow()); return; }
  lastReal = performance.now();
  timer = setInterval(frame, FRAME_MS);
}
function frame() {
  const now = performance.now();
  const dt = Math.min(CAL.MAX_REAL_STEP_MS, Math.max(0, now - lastReal)); lastReal = now;
  advanceSeconds(dt / 1000 * effectiveRate());
  NE.checkActivity();
  if (now - lastSaveReal > 10_000) { lastSaveReal = now; save(); }
  emit('clock', clockNow());
}
/** Majukan jam sebanyak `secs` detik game. Dipakai loop dan uji otomatis; tidak melompati tick maupun menit live. */
export function advanceSeconds(secs) {
  let rem = Math.max(0, secs), guard = 0;
  while (rem > 1e-9 && guard++ < 10_000) {
    const c = S.clock; c.sec = c.sec || 0;
    if (S.creator?.live) {
      const toMin = 60 - (c.sec % 60);
      if (rem < toMin - 1e-9) { c.sec += rem; rem = 0; break; }
      rem -= toMin; c.sec = Math.round(c.sec + toMin);
      c.sub = Math.floor(c.sec / 60);
      CR.liveStep();
      if (c.sec >= CAL.SEC_PER_TICK) tick();
      else if (c.sub % 5 === 0) save();
      if (!S.creator.live) { save(); emit('tick', { g: c.g }); emit('change'); }
      emit('live');
    } else {
      const toTick = CAL.SEC_PER_TICK - c.sec;
      if (rem < toTick - 1e-9) { c.sec += rem; c.sub = Math.floor(c.sec / 60); rem = 0; break; }
      rem -= toTick; tick();
    }
  }
}
export const liveActive = () => !!S.creator?.live;
export function stop() { if (timer) clearInterval(timer); timer = null; }
/** Preferensi tampilan/suara mode 3D (hanya presentasi). Disimpan di blob save yang sudah ada (settings.w3d), bukan localStorage. */
export function setPref3D(patch) { S.settings.w3d = { ...(S.settings.w3d || {}), ...patch }; save(); }
export function setPaused(p) { S.settings.paused = !!p; save(); start(); emit('change'); emit('clock', clockNow()); }
/** Kecepatan dalam detik game per detik nyata; hanya nilai dari konfigurasi SPEEDS yang diterima. */
export function setRate(rate) {
  const sp = CAL.SPEEDS.find(x => x.rate === +rate); if (!sp) return fail('Kecepatan tidak dikenal.');
  S.settings.rate = sp.rate; S.settings.speed = sp.rate / CAL.DEFAULT_RATE; save(); start(); emit('change'); emit('clock', clockNow());
  return { ok: true, msg: `Kecepatan ${sp.name}: ${sp.desc}.` };
}
export function setSpeed(x) { return setRate(CAL.DEFAULT_RATE * x); }

let saveCounter = 0;
export function tick(silent = false) {
  const g = S.clock.g;
  marketTick(S.market, S.seed, g, S.economy.sentiment);
  NE.needsTick(g);
  CR.creatorTick(g);
  S.clock.g = g + 1; S.clock.sub = 0; S.clock.sec = 0;
  let dayEnded = false;
  if ((g + 1) % T === 0) { const d = (g + 1) / T - 1 - WARMUP_DAYS; endStamp = d; try { endOfDay(d); } finally { endStamp = null; } dayEnded = true; }
  if (!silent) {
    if (++saveCounter % 4 === 0 || dayEnded) save();
    emit('tick', { g: S.clock.g });
    if (dayEnded) { emit('day', { day: dayNow() }); emit('change'); queueEduSync(); flush(); }
  }
}
/** Percepat ke awal hari berikutnya (menjalankan semua tick sisa — tetap deterministik). */
export function skipToNextDay(n = 1) {
  if (S.creator?.live) return false;
  for (let k = 0; k < n; k++) { const rem = T - tickOfDay(); for (let i = 0; i < rem; i++) tick(true); }
  save(); emit('tick', { g: S.clock.g }); emit('day', { day: dayNow() }); emit('change'); queueEduSync(); flush();
}

// ————————————————————————— uang & ledger —————————————————————————
const addTo = (bucket, k, v) => { S.today[bucket][k] = (S.today[bucket][k] || 0) + v; };
function earn(amount, cat, text) { S.player.balance += amount; addTo('income', cat, amount); if (text) log(cat, text, amount); }
function spend(amount, cat) { if (S.player.balance < amount) return false; S.player.balance -= amount; addTo('expense', cat, amount); return true; }
const INTERNAL = new Set(['tabungan_bank', 'tarik_tunai', 'topup_dompet']);
/** Penyesuaian uang tunai yang sudah dikonfirmasi server keuangan (berurutan, idempoten per seq). */
export function applyCashAdj(list) {
  let n = 0;
  for (const a of [...(list || [])].sort((x, y) => x.seq - y.seq)) {
    if (a.seq <= (S.finSeq || 0)) continue;
    S.player.balance = Math.round(S.player.balance + a.delta); S.finSeq = a.seq; n++;
    if (!INTERNAL.has(a.cat)) addTo(a.delta < 0 ? 'expense' : 'income', a.cat || 'lainnya', Math.abs(a.delta));
  }
  if (n) { save(); emit('change'); }
  return n;
}
/** Hadiah/barang belanja yang sudah dikonfirmasi server (berurutan, idempoten per seq). Server tidak menerima save yang belum memuatnya. */
export function applyShopGrants(list) {
  let n = 0;
  for (const g of [...(list || [])].sort((x, y) => x.seq - y.seq)) {
    if (g.seq <= (S.shopSeq || 0)) continue;
    S.shopSeq = g.seq; n++;
    if (g.kind === 'inv_add') NE.addInventory(g.item, g.qty || 1);
    else if (g.kind === 'consume') { const r = (NE.blockedReason() || NE.overlapReason(g.min || 5)) ? null : NE.start({ kind: 'beli', label: g.label, min: g.min || 5, fx: g.fx }); if (!r) NE.addInventory({ id: 'consume-' + g.seq, name: g.label, kind: 'konsumsi-' + g.seq, fx: g.fx, min: g.min || 5 }, 1), log('kehidupan', `${g.label} disimpan di inventori (karakter sedang sibuk).`); }
    else if (g.kind === 'heir_gold') { const inv = S.invest, d = dayNow(); let h = inv.holdings.find(x => x.cat === 'emas' && x.iid === 'EMAS' && x.status === 'aktif'); if (h) { h.qty += g.grams; h.cost += g.value; } else inv.holdings.push({ hid: inv.seq++, cat: 'emas', iid: 'EMAS', qty: g.grams, cost: g.value, fees: 0, buyDay: d, income: 0, ongoingCost: 0, status: 'aktif', heirloom: true }); log('investasi', `Warisan dari ${g.from}: emas pusaka ${g.grams} gram.`); }
    else if (g.kind === 'need') NE.applyFx(g.fx);
    else if (g.kind === 'knowledge') { addXp(g.amount || 0); log('skill', `Bonus belajar dari belanja: +${g.amount} Knowledge XP.`); }
    else if (g.kind === 'skill') { S.player.skills[g.skill] = (S.player.skills[g.skill] || 0) + (g.amount || 0); log('skill', `Bonus belanja: +${g.amount} skill ${g.skill}.`); }
    else if (g.kind === 'log') log('belanja', g.text);
  }
  if (n) { save(); emit('change'); }
  return n;
}
/** Pengeluaran non-tunai (debit/kredit/dompet) dicatat di buku harian tanpa mengubah uang tunai. */
export function recordExpense(cat, amount) { addTo('expense', cat, amount); save(); }
export let FINV = null;
export function setFinView(v) { FINV = v; emit('fin', v); emit('change'); }
/** Pendapatan yang dikirim ke rekening gaji (jika diatur) — saldo bank diubah server, bukan klien. */
function payIncome(amount, cat, text, key) {
  const acc = S.fin?.payroll && FINV?.accounts?.find(a => a.id === S.fin.payroll && a.status === 'aktif');
  if (!acc) return earn(amount, cat, text);
  addTo('income', cat, amount); log(cat, `${text} Ditransfer ke ${acc.name} (menunggu konfirmasi server).`, amount);
  S.fin.outbox.push({ kind: 'inbound', idem: `gaji-${S.charId}-${key}`.replace(/[^a-zA-Z0-9:_-]/g, ''), account: acc.id, amount, label: text, day: dayNow() });
}
/** Gaji yang gagal masuk rekening dibayar tunai (pendapatan sudah tercatat saat gaji diproses). */
export function cashFallback(amount, text) { S.player.balance += amount; log('gaji', text, amount); save(); emit('change'); }
export function finQueue(item) { S.fin.outbox.push({ ...item, idem: item.idem || `q-${item.kind}-${item.day}-${Math.random().toString(36).slice(2, 8)}` }); save(); emit('finq'); }
function forceSpend(amount, cat, why) {
  if (S.player.balance >= amount) { spend(amount, cat); return; }
  const short = amount - Math.max(0, S.player.balance);
  addTo('expense', cat, amount);
  S.player.balance = Math.max(0, S.player.balance) - amount + short; // saldo jadi 0
  let d = S.debts.find(x => x.kind === 'darurat');
  if (!d) { d = { id: S.debtSeq++, kind: 'darurat', name: 'Kredit darurat (simulasi)', principal: 0, remaining: 0, rateYear: 0.24, monthlyPay: 0, startDay: dayNow() }; S.debts.push(d); }
  d.principal += short; d.remaining += short; d.monthlyPay = Math.ceil(d.remaining / 6);
  log('utang', `Saldo tidak cukup untuk ${why}. Kekurangan ditutup kredit darurat 24%/thn.`, -short);
}
export function log(type, text, amount = null, meta = null) {
  // Kejadian dari proses pergantian hari dicatat pada hari yang ditutup, jam 24:00 ("akhir hari"), sama dengan buku besar.
  const id = S.evSeq = (S.evSeq || 0) + 1; // ID kejadian stabil & naik terus (V4 §3 Event Bus)
  const ent = endStamp != null ? { id, day: endStamp, time: '24:00', sec: CAL.SEC_PER_DAY, type, text, amount } : { id, day: dayNow(), time: timeLabel(), sec: secOfDay(), type, text, amount };
  if (meta) { if (meta.src) ent.src = meta.src; if (meta.loc) ent.loc = meta.loc; if (meta.data !== undefined) ent.data = meta.data; }
  S.activity.unshift(ent);
  if (S.activity.length > 150) S.activity.length = 150;
  emit('event', ent);
  return ent;
}
/** Catat kejadian dunia dengan sumber/lokasi/data (sebab-akibat dapat ditelusuri). Satu pintu dengan log(). */
export function record(type, text, meta = {}, amount = null) { return log(type, text, amount, meta); }
// ——— fondasi Core: posisi dunia + feature flag (disimpan di blob save, tanpa tabel baru) ———
// Siklus dunia (3D PRD §C4): cuaca/musim deterministik + peristiwa berstatus. Dampak lewat kebutuhan & aktivitas Core yang sama.
const wcEnv = () => ({ applyFx: fx => NE.applyFx(fx), log: (t, meta) => log('kehidupan', t, null, meta), start: a => NE.start(a) });
function syncWorld(day = dayNow()) { WC.sync(S, S.seed, day, wcEnv()); }
export const weatherNow = () => WC.weatherAt(S.seed, dayNow(), secOfDay() / 3600);
export const weatherFor = (day, hour = 12) => WC.weatherAt(S.seed, day, hour);
export const worldEvents = () => { syncWorld(); return WC.active(S); };
export const worldEventsAt = loc => { syncWorld(); return WC.at(S, loc); };
export const worldEventHistory = () => { syncWorld(); return WC.history(S); };
export function respondEvent(id, optId) {
  syncWorld(); const o = WC.get(S, id)?.options.find(x => x.id === optId); if (!o) return { ok: false, error: 'Pilihan tidak dikenal.' };
  const why = NE.blockedReason() || NE.overlapReason(o.min); if (why) return { ok: false, error: why };
  const r = WC.respond(S, id, optId, wcEnv(), dayNow()); if (r.ok) { save(); emit('change'); } return r;
}
// Taman & tempat ibadah (3D PRD §D1/§E3): agama karakter (opsional) + aktivitas ruang publik lewat aktivitas Core yang sama.
export const FAITHS = PP.FAITHS, PARK_ACTIONS = PP.PARK_ACTIONS;
export const faithNow = () => PP.current(S);
export const worshipNow = () => PP.worshipAction(PP.current(S));
export function setFaith(id) { const r = PP.setFaith(S, id, dayNow()); if (r.ok) { log('kehidupan', r.faith ? `Agama karakter di dunia game: ${r.faith.label}.` : 'Agama karakter dikosongkan.', null, { src: 'faith', data: { faith: r.faith?.id || null } }); save(); } return r; }
export function parkDo(id) {
  const a = id === 'ibadah' ? PP.worshipAction(PP.current(S)) : PP.PARK_ACTIONS.find(x => x.id === id);
  if (!a) return { ok: false, error: id === 'ibadah' ? 'Pilih agama karakter dulu di Profil.' : 'Aktivitas tidak dikenal.' };
  const why = NE.blockedReason() || NE.overlapReason(a.min); if (why) return { ok: false, error: why };
  return NE.start({ kind: 'santai', label: a.label, min: a.min, fx: a.fx });
}
// Kontrak objek interaktif (3D PRD §D2/D3): syarat/cooldown/riwayat disimpan di S.objects; aksi memakai engine yang sama.
const objEnv = extra => ({ now: nowSec, blocked: min => NE.blockedReason() || NE.overlapReason(min), record: (t, meta) => log('kehidupan', t, null, meta), ...extra });
export const objectOptions = (obj, extra) => OB.options(S, obj, objEnv(extra));
export const objectPerform = async (obj, actionId, extra) => { const r = await OB.perform(S, obj, actionId, objEnv(extra)); if (r?.ok !== false) save(); return r; };
export const objectAction = (obj, id) => OB.findAction(obj, id);
export const objectHistory = id => OB.historyOf(S, id);
export const objectState = id => OB.stateOf(S, id);
export const npcPrivacy = c => NK.view(S, P, c, dayNow());
/** Sapa/ngobrol dengan kontak: dihitung sekali per hari sebagai "pertemuan" (syarat bertanya info pribadi). */
export function meetNpc(c) { const r = NK.meet(S, c.id, dayNow()); if (r.fresh) save(); return r; }
/** Warga asing (bukan kontak): sapaan kecil sekali per hari, efek mood kecil. */
export function greetStranger(seed) { const k = (NK.ensure(S).npcKnow.strangers ||= {}), d = dayNow(); if (k[seed] === d) return { ok: true, fresh: false }; k[seed] = d; NE.applyFx({ mood: 1 }); log('sosial', 'Menyapa warga di jalan.', null, { src: 'npcknow', data: { stranger: seed } }); save(); emit('change'); return { ok: true, fresh: true }; }
export function askNpc(c, field) { const r = NK.ask(S, P, c, field, dayNow()); if (r.ok) { log('sosial', r.message, null, { src: 'npcknow', data: { npc: c.id, field, granted: !!r.granted } }); save(); } return r; }
export const contactNow = () => CT.ensure(S, P);
/** Profil server adalah sumber identitas (nomor/email fiktif & agama); Core hanya mencerminkannya (tanpa sumber data kedua). Aman dipanggil berulang. */
export function applyIdentity() {
  if (!S || !P) return; const c = CT.ensure(S, P); let ch = false;
  if (P.phone && CT.PHONE_RE.test(P.phone) && c.phone !== P.phone) { c.phone = P.phone; ch = true; }
  if (P.email && CT.EMAIL_RE.test(P.email) && c.email !== P.email) { c.email = P.email; ch = true; }
  if (P.religion !== undefined && (PP.current(S)?.id || '') !== P.religion) { PP.setFaith(S, P.religion, dayNow()); ch = true; }
  if (ch) save();
}
/** Simpan identitas ke server (sumber utama) lalu cerminkan ke Core. Validasi klien sama dengan server. */
export async function saveIdentity({ phone, email, religion }) {
  const np = phone === undefined ? undefined : String(phone).trim(), ne = email === undefined ? undefined : String(email).trim().toLowerCase();
  const e = (np !== undefined && CT.validatePhone(np, [], CT.ensure(S, P).phone)) || (ne !== undefined && CT.validateEmail(ne)); if (e) return { ok: false, error: e };
  const r = await patch('/api/profile', { ...(np !== undefined && { phone: np }), ...(ne !== undefined && { email: ne }), ...(religion !== undefined && { religion }) });
  if (!r.ok) return r; if (!r.profile) return { ok: false, error: 'Respons server tidak memuat profil; perubahan tidak dapat dipastikan tersimpan.' };
  setEdu(r); const ch = r.changed || [];
  if (ch.includes('phone') || ch.includes('email')) log('sistem', 'Kontak game diperbarui', null, { src: 'contact' });
  if (ch.includes('religion')) { const f = PP.current(S); log('kehidupan', f ? `Agama karakter di dunia game: ${f.label}.` : 'Agama karakter dikosongkan.', null, { src: 'faith', data: { faith: f?.id || null } }); }
  save(); return { ok: true, changed: ch };
}
export function setContact(v) { const r = CT.update(S, P, v); if (r.ok) { log('sistem', 'Kontak game diperbarui', null, { src: 'contact' }); save(); } return r; }
export const addressNow = () => AD.current(S, P);
export const addressOfBuilding = (id, region) => AD.ofBuilding(id, P, region || regionNow());
export const addressHistory = () => AD.history(S, P);
export function moveHome(locId) { const r = AD.moveTo(S, P, locId, dayNow()); if (r.ok) { log('sistem', 'Pindah rumah ke ' + r.address.text, null, { src: 'address', loc: r.address.locId }); save(); } return r; }
/** Dunia 3D: S.world = { region, pos, travel }. region = wilayah tempat karakter berada; travel = perjalanan antarwilayah yang sedang berjalan (disimpan → lanjut setelah muat ulang). */
export function worldState() {
  const w = S.world ||= { region: null, pos: null };
  if (w.region === 'kampung') w.region = 'pedesaan'; // save lama: satu-satunya peta = Pedesaan
  if (!REGIONS[w.region]) w.region = homeRegion();
  if (w.travel && !REGIONS[w.travel.from] || w.travel && !REGIONS[w.travel.to]) w.travel = null;
  return w;
}
export const homeRegion = () => AD.homeRegion(S, P);
export const regionNow = () => worldState().region;
export const regionInfo = id => REGIONS[id || regionNow()] || null;
export const regions = () => REGION_IDS.map(id => REGIONS[id]);
export const tripFor = (from, to) => { const t = tripBetween(from, to); return t ? { ...t, from, to } : null; };
/** Perjalanan aktif: {from,to,startAbs,endAbs,pct,leftSec} atau null. Waktu mengikuti jam game (bisa dipercepat/dijeda sama seperti aktivitas lain). */
export const moveBlockedReason = () => NE.moveBlockedReason();
export function travelState() {
  const t = worldState().travel; if (!t) return null; const now = nowSec();
  return { ...t, pct: Math.max(0, Math.min(1, (now - t.startAbs) / Math.max(1, t.endAbs - t.startAbs))), leftSec: Math.max(0, t.endAbs - now), done: now >= t.endAbs };
}
/** Mulai perjalanan SETELAH tiket dibayar (checkout server). Aktivitas 'travel' memblokir aksi lain sampai tiba. */
export function beginTravel(to, { source = null, min = null, fx: extraFx = null, mode = 'bus' } = {}) {
  const w = worldState(), tr = tripFor(w.region, to); if (!tr) return { ok: false, error: 'Rute tidak tersedia.' };
  if (w.travel) return { ok: false, error: 'Perjalanan sedang berlangsung.' };
  const R = REGIONS[to], wx = weatherNow(), ex = WC.commuteExposure(mode === 'bus' ? 'bus' : mode, wx), fx = { ...(TRAVEL_FX[tr.item] || {}) }, mins = min ?? tr.min; for (const k of Object.keys(ex || {})) fx[k] = (fx[k] || 0) + ex[k]; for (const [k, v] of Object.entries(extraFx || {})) fx[k] = (fx[k] || 0) + v; // kondisi perjalanan: hujan → kebersihan/suasana hati turun (sama dengan perjalanan harian)
  const r = NE.start({ kind: 'travel', label: `Perjalanan ke ${R.wilayah}`, min: mins, fx, source });
  if (!r.ok) return r; const a = NE.activityProgress(); w.travel = { from: w.region, to, startAbs: a.startAbs, endAbs: a.endAbs, item: tr.item, source, mode, rain: !!ex }; w.pos = null;
  log('sistem', `Berangkat ke ${R.wilayah} (${mins} menit${mode !== 'bus' ? ', kendaraan pribadi' : ''})${ex ? ' di tengah hujan: kebersihan dan suasana hati akan turun' : ''}.`, null, { src: 'travel', data: { from: w.region, to, rain: !!ex } }); save(); emit('change');
  return { ok: true, msg: `Berangkat ke ${R.wilayah} — ${mins} menit game.`, travel: travelState() };
}
const TRAVEL_FX = { 'trip-pedesaan-perkotaan': { energy: -3, stress: 1 }, 'trip-perkotaan-metropolitan': { energy: -2, stress: 1 }, 'trip-pedesaan-metropolitan': { energy: -5, stress: 2 } };
/** Tiba bila waktu perjalanan habis (juga setelah muat ulang / kembali dari 2D). Mengembalikan wilayah tujuan atau null. */
export function settleTravel() {
  const w = worldState(), t = w.travel; if (!t || nowSec() < t.endAbs) return null;
  NE.checkActivity?.(); w.region = t.to; w.pos = null; w.travel = null; w.arrived = { region: t.to, day: dayNow() };
  log('sistem', `Tiba di ${REGIONS[t.to].wilayah}.`, null, { src: 'travel', data: { from: t.from, to: t.to } }); save(); emit('change'); return t.to;
}
export function setWorldPos(x, z, region) {
  const w = worldState(), nx = Math.round(x * 100) / 100, nz = Math.round(z * 100) / 100;
  if (region) w.region = region;
  if (w.pos && w.pos.x === nx && w.pos.z === nz) return false;
  w.pos = { x: nx, z: nz }; save(); return true;
}
export const featureOn = id => FL.isOn(S.settings, id);
export function setFeature(id, on) { const ok = FL.setFlag(S.settings, id, on); if (ok) save(); return ok; }
export const features = () => FL.list(S.settings);
function addXp(n) {
  const before = levelInfo().level; S.player.xp += n;
  const after = levelInfo().level;
  if (after > before) log('level', `Naik ke Level ${after}.`);
}
export function levelInfo(xp = S.player.xp) {
  let L = 1; while (60 * (L + 1) * L <= xp) L++;
  const cur = 60 * L * (L - 1), next = 60 * (L + 1) * L;
  return { level: L, xp, cur, next, pct: (xp - cur) / (next - cur) };
}
const rep = n => { S.player.reputation = clamp(S.player.reputation + n, 0, 100); };

// ————————————————————————— akhir hari —————————————————————————
function endOfDay(d) {
  syncWorld(d + 1); // peristiwa dunia berkembang/diabaikan/muncul tiap pergantian hari, juga saat 3D tidak dibuka (C4)
  marketDayClose(S.market, d);
  const al = allowanceToday(); if (al > 0) earn(al, 'uang saku');
  economyDay(d);
  const monthEnd = domOf(d + 1) === 1;
  investDay(S.invest, S.economy, S.seed, d, monthEnd);
  careerDay(d, NE.takeDayPerf());
  businessDay(d);
  farmDay(d);
  housingDay(d, monthEnd);
  docsDay(d);
  utilitiesDay(d, monthEnd);
  bizTax(d, monthEnd);
  investmentEvents(d, monthEnd);
  CR.creatorDay(d, monthEnd, domOf(d + 1));
  if (monthEnd) debtsMonth(d);
  // tutup buku
  const inc = Object.values(S.today.income).reduce((s, x) => s + x, 0);
  const exp = Object.values(S.today.expense).reduce((s, x) => s + x, 0);
  const nw = netWorth();
  S.ledger.push({ day: d, income: S.today.income, expense: S.today.expense, totalIncome: inc, totalExpense: exp, netWorth: nw.net, assets: nw.totalAssets, cash: S.player.balance });
  if (S.ledger.length > 180) S.ledger.shift();
  S.today = { income: {}, expense: {} };
  S.career.gigToday = null; S.career.studiedToday = false; S.career.courseToday = false;
}

// ————————————————————————— KARIER —————————————————————————
export const jobById = id => JOB_CATALOG.find(j => j.id === id);
const eduRank = e => EDUCATION_LEVELS.indexOf(e);
export function isWorkday(d = dayNow()) { const w = weekdayOf(d); return w >= 1 && w <= 5; }

export function jobRequirements(j) {
  const p = S.player, reasons = [];
  const al = ageLock(j.id === 'gig-kurir' ? 'kurir' : j.type); if (al) reasons.push(al);
  if (j.type !== 'gig') reasons.push(...DC.need(S, docEnv(), DC.REQUIRE.kerja));
  if (eduRank(p.education) < eduRank(j.education)) reasons.push(`Pendidikan minimal ${j.education} (kamu: ${p.education})`);
  for (const [k, v] of Object.entries(j.skills)) if ((p.skills[k] || 0) < v) reasons.push(`Skill ${k} minimal ${v} (kamu: ${(p.skills[k] || 0).toFixed(1)})`);
  if (j.expDays) {
    const have = j.expIndustry ? (S.career.experience[j.expIndustry] || 0) : Object.values(S.career.experience).reduce((s, x) => s + x, 0);
    if (have < j.expDays) reasons.push(`Pengalaman ${j.expIndustry ? 'di ' + j.expIndustry + ' ' : ''}minimal ${j.expDays} hari kerja (kamu: ${have})`);
  }
  return reasons;
}
function fitScore(j) {
  const ent = Object.entries(j.skills);
  if (!ent.length) return 0.3;
  return ent.reduce((s, [k, v]) => s + clamp(((S.player.skills[k] || 0) - v) / Math.max(v, 5), -1, 1), 0) / ent.length;
}
/** Estimasi peluang diterima — selalu ditampilkan sebagai rentang, bukan kepastian. */
export function acceptanceEstimate(j, internal = false) {
  const base = { Rendah: 0.72, Sedang: 0.48, Tinggi: 0.26 }[j.competition];
  const c = clamp(base + fitScore(j) * 0.22 + S.player.reputation / 100 * 0.12 + (internal ? 0.15 : 0), 0.05, 0.9);
  const lo = clamp(c - 0.1, 0.02, 0.95), hi = clamp(c + 0.1, 0.05, 0.95);
  return { mid: c, lo, hi, band: c >= 0.6 ? 'Tinggi' : c >= 0.35 ? 'Sedang' : 'Rendah' };
}

export function takeGig(jobId) {
  if (!jobById(jobId)) return fail('Pekerjaan tidak dikenal.', 'invalid');
  const j = jobById(jobId); const c = S.career;
  if (j.type !== 'gig') return fail('Pekerjaan ini membutuhkan lamaran.');
  const r = jobRequirements(j); if (r.length) return fail(r[0]);
  if (c.gigToday) return fail('Kamu sudah mengambil shift lepas hari ini.');
  if (c.job && isWorkday() && jobById(c.job.jobId).type !== 'gig') return fail('Hari ini jadwal kerja utamamu. Shift lepas bisa diambil di akhir pekan.');
  if (secOfDay() >= TR.gig.pickupUntil * 3600) return fail(`Shift hari ini sudah lewat (batas pengambilan ${CAL.pad2(TR.gig.pickupUntil)}:00). Coba besok.`);
  c.gigToday = jobId;
  log('karier', `Mengambil shift: ${j.title}. Dibayar di akhir hari.`);
  return ok(`Shift ${j.title} diambil. Upah Rp ${fmt(j.pay)} dibayar di akhir hari simulasi.`);
}

export function apply(jobId, internal = false) {
  if (!jobById(jobId)) return fail('Lowongan tidak dikenal.', 'invalid');
  const j = jobById(jobId), c = S.career;
  if (j.type === 'gig') return fail('Kerja lepas tidak perlu melamar.');
  const r = jobRequirements(j); if (r.length) return fail('Belum memenuhi syarat: ' + r.join('; '));
  if (c.applications.some(a => a.jobId === jobId && ['dikirim', 'ditinjau', 'evaluasi', 'menunggu', 'tawaran'].includes(a.status))) return fail('Lamaran untuk posisi ini masih diproses.');
  if (c.job?.jobId === jobId) return fail('Ini pekerjaan aktifmu.');
  const est = acceptanceEstimate(j, internal);
  const a = { id: c.appSeq++, jobId, day: dayNow(), status: 'dikirim', chance: est.mid, internal, evalScore: null, timeline: [{ day: dayNow(), s: 'Lamaran dikirim' }] };
  c.applications.unshift(a);
  log('karier', `${internal ? 'Mengajukan promosi' : 'Melamar'}: ${j.title} — ${j.company}.`);
  return ok('Lamaran terkirim. Status akan diperbarui saat hari simulasi berganti.');
}

export function submitEvaluation(appId, answers) {
  const a = S.career.applications.find(x => x.id === appId);
  if (!a || a.status !== 'evaluasi') return fail('Evaluasi tidak tersedia.');
  const j = jobById(a.jobId); const qs = EVALUATIONS[j.evaluation];
  let score = 0;
  qs.forEach((q, i) => { const correct = answers[i] === q.correct; const sk = (S.player.skills[q.skill] || 0) / 40; score += (correct ? 0.75 : 0.15) + clamp(sk, 0, 0.25); });
  a.evalScore = clamp(score / qs.length, 0, 1);
  a.status = 'menunggu'; a.evalDay = dayNow();
  a.timeline.push({ day: dayNow(), s: `${j.evaluation === 'interview' ? 'Interview' : 'Tes skill'} selesai — skor ${Math.round(a.evalScore * 100)}/100` });
  log('karier', `Menyelesaikan ${j.evaluation === 'interview' ? 'interview' : 'tes skill'} untuk ${j.title}.`);
  return ok('Evaluasi terkirim. Keputusan keluar pada hari simulasi berikutnya.');
}

export function acceptOffer(appId) {
  const a = S.career.applications.find(x => x.id === appId);
  if (!a || a.status !== 'tawaran') return fail('Tawaran tidak tersedia.');
  const c = S.career, j = jobById(a.jobId);
  if (c.job) { c.history.push({ jobId: c.job.jobId, start: c.job.startDay, end: dayNow(), daysWorked: c.job.daysWorked }); log('karier', `Berhenti dari ${jobById(c.job.jobId).title}.`); }
  if (c.job && c.job.unpaid > 0) { earn(c.job.unpaid, 'gaji', 'Pembayaran sisa gaji saat berhenti.'); }
  c.job = { jobId: a.jobId, startDay: dayNow() + 1, daysWorked: 0, perf: 65, unpaid: 0, periodDays: 0, lastPay: null };
  a.status = 'diterima'; a.timeline.push({ day: dayNow(), s: 'Tawaran diterima' });
  log('karier', `Mulai bekerja sebagai ${j.title} di ${j.company} besok.`);
  return ok(`Selamat — kamu mulai sebagai ${j.title} pada hari simulasi berikutnya.`);
}
export function declineOffer(appId) {
  const a = S.career.applications.find(x => x.id === appId); if (!a || a.status !== 'tawaran') return fail('Tawaran tidak tersedia.');
  a.status = 'ditolak-pemain'; a.timeline.push({ day: dayNow(), s: 'Tawaran ditolak oleh pemain' }); return ok('Tawaran ditolak.');
}
export function resign() {
  const c = S.career; if (!c.job) return fail('Tidak ada pekerjaan aktif.');
  const j = jobById(c.job.jobId);
  if (c.job.unpaid > 0) earn(c.job.unpaid, 'gaji', 'Pembayaran sisa upah.');
  if (j.type === 'full' && c.job.periodDays > 0) earn(Math.round(j.pay * Math.min(1, c.job.periodDays / 22)), 'gaji', 'Gaji prorata saat resign.');
  c.history.push({ jobId: c.job.jobId, start: c.job.startDay, end: dayNow(), daysWorked: c.job.daysWorked });
  c.job = null; log('karier', `Resign dari ${j.title}.`); return ok('Kamu resign. Sisa upah telah dibayarkan.');
}
export function promotionStatus() {
  const c = S.career; if (!c.job) return null;
  const j = jobById(c.job.jobId); if (!j.promoTo) return { available: false, reasons: ['Tidak ada jalur promosi internal untuk posisi ini.'] };
  const next = jobById(j.promoTo), reasons = [];
  if (c.job.daysWorked < 30) reasons.push(`Minimal 30 hari kerja di posisi ini (kamu: ${c.job.daysWorked})`);
  if (c.job.perf < 65) reasons.push(`Rata-rata kinerja minimal 65 (kamu: ${Math.round(c.job.perf)})`);
  reasons.push(...jobRequirements(next).filter(r => !r.startsWith('Pengalaman')));
  return { available: reasons.length === 0, reasons, next };
}
export function requestPromotion() {
  const p = promotionStatus(); if (!p?.available) return fail(p?.reasons?.[0] || 'Belum memenuhi syarat.');
  return apply(p.next.id, true);
}
export function study(skill, paid) {
  const c = S.career;
  if (paid) {
    if (c.courseToday) return fail('Kursus hanya bisa diikuti sekali per hari.');
    if (!spend(350_000, 'kursus')) return fail('Saldo tidak cukup untuk kursus (Rp 350.000).');
    S.player.skills[skill] += 2.5; c.courseToday = true; log('skill', `Ikut kursus ${skill} (+2,5).`, -350_000); addXp(4);
    return ok(`Skill ${skill} +2,5.`);
  }
  if (c.studiedToday) return fail('Belajar mandiri sudah dilakukan hari ini.');
  S.player.skills[skill] += 0.4; c.studiedToday = true; log('skill', `Belajar mandiri ${skill} (+0,4).`); addXp(2);
  return ok(`Skill ${skill} +0,4.`);
}

function careerDay(d, pf = 1) {
  const c = S.career, wd = weekdayOf(d);
  if (c.job && d >= c.job.startDay) {
    const j = jobById(c.job.jobId);
    if (wd >= 1 && wd <= 5) {
      c.job.daysWorked++; c.experience[j.industry] = (c.experience[j.industry] || 0) + 1;
      // Performa harian dikalikan kondisi karakter (energi, lapar, stres, kesehatan) rata-rata selama jam kerja.
      const daily = clamp((58 + 32 * fitScore(j) + 8 * hnorm(S.seed, 'perf', d)) * pf, 0, 100);
      if (pf < 0.95) log('karier', `Performa kerja turun ${Math.round((1 - pf) * 100)}% karena kondisi karakter (lihat Kebutuhan).`);
      c.job.perf = 0.9 * c.job.perf + 0.1 * daily;
      for (const [k, v] of Object.entries(j.gain)) S.player.skills[k] += v * (0.7 + daily / 300);
      addXp(j.type === 'full' ? 12 : 8); if (daily >= 70) rep(0.2);
      if (j.type === 'part') c.job.unpaid += j.pay; else c.job.periodDays++;
    }
    if (j.type === 'part' && wd === TR.pay.partWeekday && c.job.unpaid > 0) { payIncome(c.job.unpaid, 'gaji', `Upah mingguan ${j.title}.`, `p${d}`); c.job.lastPay = d; c.job.unpaid = 0; }
    if (j.type === 'full' && domOf(d) === TR.pay.fullDay && c.job.periodDays > 0) {
      const pay = Math.round(j.pay * Math.min(1, c.job.periodDays / TR.pay.fullDays));
      const pph = payrollTax(pay).pph; payIncome(pay - pph, 'gaji', `Gaji bulanan ${j.title}${c.job.periodDays < 22 ? ' (prorata ' + c.job.periodDays + ' hari)' : ''}${pph ? ` — bruto Rp ${fmt(pay)}, PPh 21 Rp ${fmt(pph)} dipotong` : ''}.`, `f${d}`); if (pph) log('pajak', `PPh 21 gaji ${j.title}: Rp ${fmt(pph)} (dipotong pemberi kerja).`, -pph); c.job.periodDays = 0; c.job.lastPay = d;
    }
  }
  if (c.gigToday) {
    const j = jobById(c.gigToday);
    earn(j.pay, 'kerja_lepas', `Upah shift ${j.title}.`);
    c.experience[j.industry] = (c.experience[j.industry] || 0) + 1;
    for (const [k, v] of Object.entries(j.gain)) S.player.skills[k] += v;
    addXp(6); rep(0.05);
  }
  for (const a of c.applications) {
    const j = jobById(a.jobId);
    if (a.status === 'dikirim' && d >= a.day) { a.status = 'ditinjau'; a.timeline.push({ day: d + 1, s: 'Lamaran ditinjau HR' }); }
    else if (a.status === 'ditinjau' && d >= a.day + 1) {
      if (j.evaluation !== 'none') { a.status = 'evaluasi'; a.deadline = d + 3; a.timeline.push({ day: d + 1, s: `Diundang ${j.evaluation === 'interview' ? 'interview' : 'tes skill'} (batas hari ke-${a.deadline + 1})` }); log('karier', `Undangan ${j.evaluation === 'interview' ? 'interview' : 'tes skill'}: ${j.title}.`); }
      else decide(a, j, d);
    } else if (a.status === 'evaluasi' && d > a.deadline) { a.status = 'kedaluwarsa'; a.timeline.push({ day: d + 1, s: 'Undangan evaluasi kedaluwarsa' }); }
    else if (a.status === 'menunggu' && d >= a.evalDay) decide(a, j, d);
    else if (a.status === 'tawaran' && d > a.offerUntil) { a.status = 'kedaluwarsa'; a.timeline.push({ day: d + 1, s: 'Tawaran kedaluwarsa' }); }
  }
}
function decide(a, j, d) {
  const final = clamp(a.chance * (a.evalScore == null ? 1 : 0.55 + 0.9 * a.evalScore), 0.02, 0.95);
  const roll = hrand(S.seed, 'app', a.id, a.jobId);
  if (roll < final) { a.status = 'tawaran'; a.offerUntil = d + 3; a.timeline.push({ day: d + 1, s: 'Menerima tawaran kerja' }); log('karier', `Tawaran kerja: ${j.title}. Jawab sebelum hari ke-${d + 4}.`); }
  else {
    a.status = 'ditolak';
    const weak = Object.entries(j.skills).sort((x, y) => ((S.player.skills[x[0]] || 0) - x[1]) - ((S.player.skills[y[0]] || 0) - y[1]))[0];
    a.reason = a.evalScore != null && a.evalScore < 0.6 ? 'Skor evaluasi di bawah kandidat lain.' : weak ? `Kandidat lain lebih kuat di skill ${weak[0]}.` : 'Persaingan kandidat tinggi.';
    a.timeline.push({ day: d + 1, s: 'Lamaran tidak lolos — ' + a.reason }); log('karier', `Lamaran ${j.title} tidak lolos.`);
  }
}

// ————————————————————————— WAKTU KARAKTER (dipakai Career & Creator Studio) —————————————————————————
const SCHOOL_H = 30;
export function weeklyHours() {
  const job = S.career.job ? jobById(S.career.job.jobId) : null;
  const jobH = job ? job.hoursPerWeek : 0;
  const school = EDU?.edu?.status === 'enrolled' ? SCHOOL_H : 0;
  const cr = CR.weeklyCreatorHours();
  const budget = YOUTUBE.weeklyHoursBudget;
  return { budget, job: jobH, school, creator: cr, youtube: cr, free: Math.max(0, budget - jobH - school - cr) };
}
/** Jam sibuk harian karakter (sekolah / kerja) — dipakai antrean produksi & live. */
export function scheduleOf(d) {
  const wd = weekdayOf(d), weekday = wd >= 1 && wd <= 5, e = EDU?.edu;
  // Hari belajar mengikuti server pendidikan: hari periode 1…studyDays (berurutan), bukan hari kerja kalender.
  const td = e?.termStartDay != null ? d - e.termStartDay + 1 : 0;
  const school = e?.status === 'enrolled' && td >= 1 && td <= (EDU?.rules?.studyDays ?? 20) ? (TR.school[e.stage] || TR.school.SD) : null;
  const job = S.career.job && d >= S.career.job.startDay ? jobById(S.career.job.jobId) : null;
  let work = null;
  if (job && weekday && job.type !== 'gig') work = TR.work[job.type] || null;
  if (S.career.gigToday && d === dayNow()) { const gj = jobById(S.career.gigToday); work = [TR.gig.start, TR.gig.start + (gj.shiftHours || 7)]; }
  return { school, work };
}
export const energy = () => S.player.energy ?? 100;
export const creatorAge = () => ageYears();

// ————————————————————————— TRADING (Asset Market) —————————————————————————
export const assetBySym = s => MARKET_ASSETS.find(a => a.symbol === s);
export function tradeQuote(sym, side, qty) {
  const a = assetBySym(sym); const price = currentQuote(S.market, sym);
  const units = a.class === 'saham' ? qty * a.lot : qty;
  const gross = units * price; const fee = Math.round(gross * (side === 'buy' ? a.feeBuy : a.feeSell));
  return { price, units, gross, fee, total: side === 'buy' ? gross + fee : gross - fee };
}
export function validateQty(sym, qty) {
  const a = assetBySym(sym);
  if (qty === '' || qty == null || isNaN(qty)) return 'Masukkan jumlah.';
  if (qty <= 0) return 'Jumlah harus lebih dari 0.';
  if (a.class === 'saham' && !Number.isInteger(qty)) return 'Saham diperdagangkan per lot (bilangan bulat, 1 lot = 100 lembar).';
  if (qty < a.minQty) return `Minimal ${a.minQty} ${a.unit}.`;
  const steps = Math.round(qty / a.step); if (Math.abs(steps * a.step - qty) > 1e-9) return `Kelipatan ${a.step} ${a.unit}.`;
  return null;
}
export function trade(sym, side, qty) {
  if (!assetBySym(sym)) return fail('Aset tidak dikenal.', 'invalid'); if (side !== 'buy' && side !== 'sell') return fail('Jenis transaksi harus beli atau jual.', 'invalid');
  { const al = ageLock('trading'); if (al) return fail(al, 'age'); }
  const err = validateQty(sym, qty); if (err) return fail(err, 'invalid');
  const a = assetBySym(sym); const q = tradeQuote(sym, side, qty);
  const pos = S.trading.positions[sym] ||= { units: 0, avgCost: 0, realized: 0, fees: 0 };
  if (side === 'buy') {
    if (S.player.balance < q.total) return fail(`Saldo tidak cukup. Dibutuhkan Rp ${fmt(q.total)}, tersedia Rp ${fmt(S.player.balance)}.`, 'funds');
    S.player.balance -= q.total; addTo('expense', 'biaya_trading', q.fee);
    pos.avgCost = (pos.avgCost * pos.units + q.total) / (pos.units + q.units); pos.units += q.units; pos.fees += q.fee;
  } else {
    if (pos.units + 1e-9 < q.units) return fail(`Unit tidak cukup. Kamu memiliki ${fmtQty(a, pos.units)}.`, 'invalid');
    const pl = q.total - pos.avgCost * q.units;
    S.player.balance += q.total; addTo('expense', 'biaya_trading', q.fee);
    pos.units -= q.units; pos.realized += pl; pos.fees += q.fee; if (pos.units < 1e-9) { pos.units = 0; pos.avgCost = 0; }
    addTo(pl >= 0 ? 'income' : 'expense', 'trading_realized', Math.abs(pl));
  }
  const rec = { day: dayNow(), time: timeLabel(), sym, side, qty, units: q.units, price: q.price, fee: q.fee, total: q.total };
  S.trading.trades.unshift(rec); if (S.trading.trades.length > 100) S.trading.trades.length = 100;
  addXp(1);
  log('trading', `${side === 'buy' ? 'BELI' : 'JUAL'} ${fmtQty(a, q.units)} ${sym} @ Rp ${fmt(q.price)}.`, side === 'buy' ? -q.total : q.total);
  return ok(`${side === 'buy' ? 'Pembelian' : 'Penjualan'} ${sym} berhasil @ Rp ${fmt(q.price)} (harga simulasi).`, rec);
}

// ————————————————————————— INVESTASI —————————————————————————
export function investPrice(cat, iid) {
  const inv = S.invest;
  if (cat === 'saham') return inv.funds[iid] ? inv.funds[iid].nav : inv.stocks[iid].price;
  if (cat === 'emas') return inv.gold.price;
  if (cat === 'tanah') { const l = instrument('tanah', iid); return l.area * inv.land[iid].ppm; }
  if (cat === 'properti') return inv.prop[iid].value;
  return 1;
}
export function investBuyQuote(cat, iid, qty) {
  const it = instrument(cat, iid);
  if (cat === 'saham' && INDEX_FUNDS.find(f => f.id === iid)) return { gross: qty, fee: 0, total: qty, units: qty / S.invest.funds[iid].nav };
  if (cat === 'saham') { const g = qty * 100 * S.invest.stocks[iid].price; const f = Math.round(g * 0.0015); return { gross: g, fee: f, total: g + f, units: qty }; }
  if (cat === 'emas') { const g = Math.round(qty * S.invest.gold.price); return { gross: g, fee: 0, total: g, units: qty }; }
  if (cat === 'tanah' || cat === 'properti') { const g = investPrice(cat, iid); const f = Math.round(g * (LAND_COSTS.buyTax + LAND_COSTS.notary)); return { gross: g, fee: f, total: g + f, units: 1 }; }
  return { gross: qty, fee: 0, total: qty, units: qty }; // obligasi & deposito: nominal
}
export function invest(cat, iid, qty) {
  { const al = ageLock('invest'); if (al) return fail(al, 'age'); }
  const it = instrument(cat, iid); const isFund = cat === 'saham' && INDEX_FUNDS.find(f => f.id === iid);
  if (!(qty > 0)) return fail('Masukkan jumlah yang valid.', 'invalid');
  if (cat === 'saham' && !isFund && !Number.isInteger(qty)) return fail('Saham dibeli per lot (bilangan bulat).', 'invalid');
  if (isFund && qty < it.minBuy) return fail(`Minimal pembelian Rp ${fmt(it.minBuy)}.`, 'invalid');
  if (cat === 'emas' && qty < GOLD.minGram) return fail(`Minimal ${GOLD.minGram} gram.`, 'invalid');
  if ((cat === 'obligasi' || cat === 'deposito') && (qty < it.minBuy || qty % 1_000_000 !== 0)) return fail(`Minimal Rp ${fmt(it.minBuy)}, kelipatan Rp 1.000.000.`, 'invalid');
  if ((cat === 'tanah' || cat === 'properti') && S.invest.holdings.some(h => h.iid === iid && h.status !== 'selesai')) return fail('Aset ini sudah kamu miliki.', 'invalid');
  const q = investBuyQuote(cat, iid, qty);
  if (S.player.balance < q.total) return fail(`Saldo tidak cukup. Dibutuhkan Rp ${fmt(q.total)}, tersedia Rp ${fmt(S.player.balance)}.`, 'funds');
  S.player.balance -= q.total; addTo('expense', 'biaya_investasi', q.fee);
  const inv = S.invest; const d = dayNow();
  let h = (cat === 'saham' || cat === 'emas') ? inv.holdings.find(x => x.iid === iid && x.status === 'aktif') : null;
  if (h) { h.qty += q.units; h.cost += q.total; h.fees += q.fee; }
  else {
    h = { hid: inv.seq++, cat, iid, qty: q.units, cost: q.total, fees: q.fee, buyDay: d, income: 0, ongoingCost: 0, status: 'aktif' };
    if (cat === 'obligasi') { h.maturityDay = d + it.tenorDays; h.rateAtBuy = S.economy.rate; }
    if (cat === 'deposito') h.maturityDay = d + it.tenorDays;
    inv.holdings.push(h);
  }
  addXp(3);
  log('investasi', `Investasi ${it.name || it.location || iid}: Rp ${fmt(q.total)}.`, -q.total);
  return ok('Investasi tercatat. Nilai yang ditampilkan adalah estimasi simulasi sampai direalisasikan.');
}
/** Perkiraan hasil jual bersih satu kepemilikan aktif (dipakai Toko Emas 3D; rumus sama dengan divest). */
export const investSaleEstimate = (hid, qty) => { const h = S.invest.holdings.find(x => x.hid === hid && x.status === 'aktif'); if (!h) return 0; const frac = (h.cat === 'saham' || h.cat === 'emas') ? Math.min(1, (qty ?? h.qty) / h.qty) : 1; return Math.round(holdingNetSale(S.invest, h, S.economy, S.seed, dayNow()) * frac); };
export const goldHoldings = () => S.invest.holdings.filter(h => h.cat === 'emas' && h.status === 'aktif');
export function divest(hid, qty) {
  const inv = S.invest, h = inv.holdings.find(x => x.hid === hid); if (!h || h.status !== 'aktif') return fail('Kepemilikan tidak ditemukan.');
  const d = dayNow(), it = instrument(h.cat, h.iid);
  if (h.cat === 'tanah' && HS.landLocked(HS.ensure(S), h.iid)) return fail('Tanah ini sedang dibangun / sudah ada rumahnya. Jual rumahnya dulu (Hunian).', 'locked');
  if (h.cat === 'tanah' || h.cat === 'properti') {
    const [a, b] = it.sellDays; h.status = 'proses_jual'; h.saleDay = d + Math.round(a + (b - a) * hrand(S.seed, 'sale', h.hid, d));
    log('investasi', `Memasang ${it.name || 'tanah ' + it.location} untuk dijual. Perkiraan pembeli ditemukan hari ke-${h.saleDay + 1} (simulasi).`);
    return ok(`Aset dipasarkan. Perkiraan laku dalam ${h.saleDay - d} hari simulasi; harga final mengikuti penilaian saat itu.`);
  }
  if (h.cat === 'obligasi' && !it.tradable) {
    if (d - h.buyDay < 180) return fail(`${it.name} tidak dapat diperdagangkan. Pencairan awal baru bisa setelah 180 hari (sisa ${180 - (d - h.buyDay)} hari).`);
  }
  const frac = (h.cat === 'saham' || h.cat === 'emas') ? Math.min(1, (qty ?? h.qty) / h.qty) : 1;
  if (!(frac > 0)) return fail('Jumlah tidak valid.', 'invalid');
  const proceeds = holdingNetSale(inv, h, S.economy, S.seed, d) * frac * (h.cat === 'obligasi' && !it.tradable ? 0.5 : 1);
  const costPart = h.cost * frac * (h.cat === 'obligasi' && !it.tradable ? 0.5 : 1);
  closePart(h, frac * (h.cat === 'obligasi' && !it.tradable ? 0.5 : 1), proceeds, costPart, 'Dijual');
  return ok(`Terjual. Hasil Rp ${fmt(proceeds)} (realisasi P/L Rp ${fmt(proceeds - costPart)}).`);
}
function closePart(h, frac, proceeds, costPart, label) {
  const inv = S.invest; const pl = proceeds - costPart;
  S.player.balance += proceeds;
  addTo(pl >= 0 ? 'income' : 'expense', 'investasi_realized', Math.abs(pl));
  (inv.closed ||= []).unshift({ hid: h.hid, cat: h.cat, iid: h.iid, day: dayNow(), proceeds, cost: costPart, pl, income: h.income * frac, label });
  if (frac >= 0.9999) { h.status = 'selesai'; h.closedDay = dayNow(); }
  else { h.qty *= (1 - frac); h.cost -= costPart; }
  const it = instrument(h.cat, h.iid);
  log('investasi', `${label}: ${it.name || 'Tanah ' + it.location}. Realisasi P/L Rp ${fmt(pl)}.`, proceeds);
}
function investmentEvents(d, monthEnd) {
  const inv = S.invest, eco = S.economy;
  for (const h of inv.holdings) {
    if (h.status === 'selesai') continue;
    const it = instrument(h.cat, h.iid);
    if (h.status === 'proses_jual' && d >= h.saleDay) { const v = holdingNetSale(inv, h, eco, S.seed, d); h.status = 'aktif'; closePart(h, 1, v, h.cost, 'Terjual (pembeli ditemukan)'); continue; }
    if (monthEnd) {
      if (h.cat === 'properti') {
        const p = inv.prop[h.iid]; const rent = it.rentPerUnit * it.units * p.occupancy;
        const cost = p.value * it.maintYear / 12 + rent * it.mgmtFee; const net = Math.round(rent - cost);
        h.income += net; h.ongoingCost += cost; earn(net, 'sewa', `Sewa bersih ${it.name} (okupansi ${Math.round(p.occupancy * 100)}%).`);
      }
      if (h.cat === 'tanah') { const pbb = Math.round(holdingValue(inv, h, eco, S.seed, d) * it.pbbRate / 12); h.ongoingCost += pbb; h.income -= pbb; forceSpend(pbb, 'pbb', 'PBB tanah'); }
      if (h.cat === 'obligasi') {
        const cpn = Math.round(h.qty * it.coupon / 12 * 0.9); h.income += cpn; earn(cpn, 'kupon', `Kupon ${it.name} (setelah pajak 10%).`);
        if (it.id === 'OBK-S1' && !h.downgraded && hrand(S.seed, 'dg', h.hid, d) < 0.02) { h.downgraded = true; log('investasi', `Peringkat ${it.name} turun (simulasi). Harga pasar obligasi melemah.`); }
      }
      const m = monthOf(d);
      if (h.cat === 'saham' && !inv.funds[h.iid] && TR.dividendMonths.includes(m) && it.divYield > 0) {
        const dv = Math.round(h.qty * 100 * inv.stocks[h.iid].price * it.divYield / 4 * 0.9); h.income += dv; earn(dv, 'dividen', `Dividen ${it.id} (setelah pajak 10%).`);
      }
    }
    if ((h.cat === 'obligasi' || h.cat === 'deposito') && d >= h.maturityDay) {
      let proceeds = h.qty;
      if (h.cat === 'deposito') { const interest = h.qty * it.rate * it.tenorDays / 360 * 0.8; h.income += interest; proceeds += interest; }
      closePart(h, 1, proceeds, h.cost, 'Jatuh tempo');
    }
  }
}

// ————————————————————————— BISNIS —————————————————————————
export function businessLocks(cat) {
  const p = S.player, r = [], L = levelInfo().level;
  { const al = ageLock('business'); if (al) r.push(al); }
  r.push(...DC.need(S, docEnv(), DC.REQUIRE.usaha));
  if (L < cat.req.level) r.push(`Level karakter minimal ${cat.req.level} (kamu: ${L})`);
  if (p.reputation < cat.req.reputation) r.push(`Reputasi minimal ${cat.req.reputation} (kamu: ${p.reputation.toFixed(1)})`);
  for (const [k, v] of Object.entries(cat.req.skills)) if ((p.skills[k] || 0) < v) r.push(`Skill ${k} minimal ${v} (kamu: ${(p.skills[k] || 0).toFixed(1)})`);
  return r;
}
export function loanEligibility(cat) {
  const days = S.career.job?.daysWorked || 0;
  const eligible = S.player.reputation >= 10 || days >= 30;
  return { eligible, max: Math.floor(cat.capex * 0.5 / 100_000) * 100_000, rate: 0.09, months: 12, reason: eligible ? null : 'Butuh reputasi ≥ 10 atau ≥ 30 hari kerja di pekerjaan aktif.' };
}
export function ownerBusy() { const j = S.career.job ? jobById(S.career.job.jobId) : null; return !!j && j.type === 'full'; }
export const permitOf = cat => BR.permitFor(cat);
export function openCost(cat, opts) { return cat.capex + BR.permitFor(cat).fee + (cat.stockBased ? LG.quote(cat, SUPPLIERS[opts.supplier], opts.initialStock || 0, opts.location).total : 0); }
export function openBusiness(typeId, opts) {
  const cat = catalogById(typeId); const locks = businessLocks(cat);
  if (locks.length) return fail('Bisnis masih terkunci: ' + locks.join('; '));
  if (!cat.locations.includes(opts.location)) return fail('Lokasi tidak tersedia untuk bisnis ini.');
  if (!SUPPLIERS[opts.supplier]) return fail('Pemasok awal tidak valid.', 'invalid');
  const bad = BR.checkParams(cat, { price: opts.price, marketingDaily: opts.marketingDaily ?? 0, staff: opts.staff, initialStock: cat.stockBased ? (opts.initialStock ?? 0) : undefined, loan: opts.loan }); if (bad) return fail(bad, 'invalid');
  if ((cat.minStaff || 0) > opts.staff) return fail(`Bisnis ini butuh minimal ${cat.minStaff} karyawan.`);
  if (cat.stockBased && (opts.initialStock || 0) > LG.stockCap(cat)) return fail(`Stok awal melebihi kapasitas gudang (${LG.stockCap(cat)} ${cat.unit}).`);
  const total = openCost(cat, opts); const loan = opts.loan || 0;
  if (loan > 0) { const le = loanEligibility(cat); if (!le.eligible) return fail(le.reason); if (loan > le.max) return fail(`Pinjaman maksimal Rp ${fmt(le.max)}.`); }
  if (S.player.balance + loan < total) return fail(`Saldo tidak cukup. Butuh Rp ${fmt(total)}, tersedia Rp ${fmt(S.player.balance + loan)} (termasuk pinjaman).`, 'funds');
  if (loan > 0) { S.player.balance += loan; const mp = Math.ceil(loan * (1 + 0.09) / 12); S.debts.push({ id: S.debtSeq++, kind: 'usaha', name: `Pinjaman usaha — ${cat.name}`, principal: loan, remaining: loan, rateYear: 0.09, monthlyPay: mp, startDay: dayNow() }); log('utang', `Pinjaman usaha Rp ${fmt(loan)} (9%/thn, 12 bulan).`, loan); }
  const permit = BR.permitFor(cat); S.player.balance -= total; addTo('expense', 'modal_bisnis', total);
  const bid = S.bizSeq++;
  const b = { bid, fit: conceptFit(cat, hnorm(S.seed, 'fit', bid, typeId, opts.location)), typeId, location: opts.location, openedDay: dayNow(), price: opts.price, staff: opts.staff, marketingDaily: opts.marketingDaily, supplier: opts.supplier, stock: cat.stockBased ? opts.initialStock : 0, stockValue: cat.stockBased ? LG.quote(cat, SUPPLIERS[opts.supplier], opts.initialStock, opts.location).total : 0, pending: [], permitDay: dayNow() + permit.days, permitUntil: dayNow() + permit.days + BR.PERMIT_VALID_DAYS, tax: null, rating: 3, capacityMult: 1, upgrades: [], history: [], cumProfit: 0, invested: total, autoRestock: null, status: 'buka' };
  S.businesses.push(b); addXp(20); rep(1);
  log('bisnis', `Membuka ${cat.name} di ${LOCATIONS[opts.location].name}. Perizinan: ${permit.items.map(i => i.name).join(' + ')} (biaya Rp ${fmt(permit.fee)}, terbit ±${permit.days} hari).`, -total);
  return ok(`${cat.name} dibuka. Izin usaha terbit ±${permit.days} hari simulasi (biaya Rp ${fmt(permit.fee)} sudah termasuk); selama itu belum bisa berjualan.`, b);
}
const bizOf = bid => S.businesses.find(b => b.bid === bid);
const liveBiz = bid => { const b = bizOf(bid); return b && b.status === 'buka' ? b : null; };
export const supplierName = id => id === 'farm' ? 'Kebun & ternak sendiri' : String(id).startsWith('own:') ? (() => { const s = bizOf(+String(id).slice(4)); return s ? `Usaha sendiri: ${catalogById(s.typeId).name}` : 'Usaha sendiri'; })() : (SUPPLIERS[id]?.name || String(id));
/** Usaha milik pemain yang boleh memasok usaha `bid` (rantai produsen → toko) dan masih punya stok. */
export const internalSources = bid => { const d = bizOf(bid); return d ? S.businesses.filter(x => LG.canSupply(x, d) && x.stock >= 1) : []; };
export function setBizParam(bid, key, val) {
  const b = liveBiz(bid); if (!b) return fail('Usaha tidak ditemukan atau sudah ditutup.', 'invalid'); const cat = catalogById(b.typeId);
  if (key === 'price') { const e = BR.checkParams(cat, { price: Number(val) }); if (e) return fail(e, 'invalid'); b.price = Math.round(val); return ok('Harga diperbarui.'); }
  if (key === 'marketingDaily') { const e = BR.checkParams(cat, { marketingDaily: Number(val) }); if (e) return fail(e, 'invalid'); b.marketingDaily = Math.round(val); return ok('Anggaran pemasaran diperbarui.'); }
  if (key === 'staff') {
    const e = BR.checkParams(cat, { staff: val }); if (e) return fail(e, 'invalid');
    const diff = val - b.staff; b.staff = val; log('bisnis', `${diff > 0 ? 'Merekrut' : 'Mengurangi'} ${Math.abs(diff)} karyawan di ${cat.name}.`); return ok('Jumlah karyawan diperbarui.');
  }
  if (key === 'supplier') { if (!SUPPLIERS[val] && !(String(val).startsWith('own:') && LG.canSupply(bizOf(+String(val).slice(4)), b))) return fail('Pemasok tidak valid.', 'invalid'); b.supplier = val; return ok('Pemasok diganti.'); }
  if (key === 'autoRestock') { if (val && !(Number.isInteger(val.threshold) && val.threshold >= 0 && Number.isInteger(val.qty) && val.qty > 0 && val.qty <= 5000)) return fail('Pengaturan restock otomatis tidak valid.', 'invalid'); b.autoRestock = val || null; return ok(val ? 'Restock otomatis aktif.' : 'Restock otomatis nonaktif.'); }
  return fail('Parameter usaha tidak dikenal.', 'invalid');
}
export function restock(bid, qty, supplierId) {
  const b = liveBiz(bid); if (!b) return fail('Usaha tidak ditemukan atau sudah ditutup.', 'invalid'); const cat = catalogById(b.typeId);
  if (!(qty > 0) || !Number.isInteger(qty)) return fail('Jumlah stok harus bilangan bulat > 0.', 'invalid');
  const space0 = LG.freeSpace(cat, b);
  if (String(supplierId).startsWith('own:')) {
    const src = bizOf(+String(supplierId).slice(4));
    if (!LG.canSupply(src, b)) return fail('Usaha itu tidak bisa memasok usaha ini (atau sudah tutup).', 'invalid');
    if (qty > space0) return fail(`Gudang ${cat.name} hanya muat ${space0} ${cat.unit} lagi.`, 'capacity');
    if (qty > Math.floor(src.stock)) return fail(`Stok ${catalogById(src.typeId).name} hanya ${Math.floor(src.stock)} ${catalogById(src.typeId).unit}.`, 'stock');
    const q = LG.quoteInternal(src, b, qty);
    if (!spend(q.freight, 'stok_bisnis')) return fail(`Saldo tidak cukup untuk ongkir Rp ${fmt(q.freight)}.`, 'funds');
    src.stock -= qty; src.stockValue -= q.goods;
    b.pending.push({ qty, cost: q.total, goods: q.goods, freight: q.freight, dr: q.dmgRate, arriveDay: dayNow() + q.days, supplier: supplierId, internal: true });
    log('bisnis', `Transfer ${qty} dari ${supplierName(supplierId)} ke ${cat.name} (${q.route}; ongkir Rp ${fmt(q.freight)}; tiba ±${q.days} hari).`, -q.freight);
    return ok(`Transfer internal dibuat: stok sumber berkurang ${qty}, ongkir Rp ${fmt(q.freight)}. Estimasi tiba ${q.days} hari simulasi.`);
  }
  if (!SUPPLIERS[supplierId]) return fail('Pemasok tidak dikenal.', 'invalid');
  const space = LG.freeSpace(cat, b); if (qty > space) return fail(`Gudang ${cat.name} hanya muat ${space} ${cat.unit} lagi (kapasitas ${LG.stockCap(cat)}, termasuk pesanan di jalan).`, 'capacity');
  const q = LG.quote(cat, SUPPLIERS[supplierId], qty, b.location, WC.supplyDelay(WC.planOf(S.seed, dayNow())) > 0), cost = q.total;
  if (!spend(cost, 'stok_bisnis')) return fail(`Saldo tidak cukup. Butuh Rp ${fmt(cost)}.`, 'funds');
  const lt = leadTime(S.seed, b, supplierId, dayNow());
  b.pending.push({ qty, cost, goods: q.goods, freight: q.freight, dr: q.dmgRate, arriveDay: dayNow() + lt, supplier: supplierId });
  log('bisnis', `Pesan ${qty} ${cat.unit} stok ${cat.name} dari ${supplierName(supplierId)} (${q.route}; ongkir Rp ${fmt(q.freight)}; tiba ±${lt} hari).`, -cost);
  return ok(`Pesanan stok dibuat. Barang Rp ${fmt(q.goods)} + ongkir Rp ${fmt(q.freight)}. Estimasi tiba ${lt} hari simulasi.`);
}
export function renewPermit(bid) {
  const b = liveBiz(bid); if (!b) return fail('Usaha tidak ditemukan atau sudah ditutup.', 'invalid'); const cat = catalogById(b.typeId), d = dayNow();
  if (b.permitUntil == null) return fail('Usaha ini berizin tanpa batas waktu (data lama).', 'invalid');
  if (b.permitUntil - d > 60) return fail('Izin masih berlaku lebih dari 60 hari — belum perlu diperpanjang.', 'invalid');
  const fee = BR.renewalFee(cat); if (!spend(fee, 'perizinan')) return fail(`Saldo tidak cukup. Butuh Rp ${fmt(fee)}.`, 'funds');
  b.permitUntil = Math.max(b.permitUntil, d) + BR.PERMIT_VALID_DAYS; log('bisnis', `Izin usaha ${cat.name} diperpanjang sampai hari ke-${b.permitUntil + 1} (Rp ${fmt(fee)}).`, -fee);
  return ok(`Izin diperpanjang (Rp ${fmt(fee)}).`);
}
export function upgradeBiz(bid, upId) {
  const b = liveBiz(bid); if (!b) return fail('Usaha tidak ditemukan atau sudah ditutup.', 'invalid'); const cat = catalogById(b.typeId); const up = cat.upgrades.find(u => u.id === upId); if (!up) return fail('Ekspansi tidak dikenal.', 'invalid');
  if (b.upgrades.includes(upId)) return fail('Sudah dipasang.');
  if (!spend(up.cost, 'ekspansi')) return fail(`Saldo tidak cukup. Butuh Rp ${fmt(up.cost)}.`, 'funds');
  b.upgrades.push(upId); b.capacityMult *= up.capacityMult; b.invested += up.cost;
  log('bisnis', `Ekspansi ${cat.name}: ${up.name}.`, -up.cost); return ok('Ekspansi selesai. Kapasitas meningkat mulai besok.');
}
export function closeBiz(bid) {
  const b = liveBiz(bid); if (!b) return fail('Usaha tidak ditemukan atau sudah ditutup.', 'invalid'); const cat = catalogById(b.typeId);
  const inTransit = Math.round(b.pending.reduce((s, o) => s + (o.goods || o.cost || 0), 0) * 0.4); // barang dalam perjalanan dijual murah (40%)
  const salvage = Math.round(bizValue(b)) + inTransit; b.pending = []; b.stock = 0; b.stockValue = 0;
  earn(salvage, 'bisnis_tutup', `Penjualan aset ${cat.name}.`); b.status = 'tutup'; b.closedDay = dayNow(); rep(-3);
  log('bisnis', `Menutup ${cat.name}. Aset dijual Rp ${fmt(salvage)}${inTransit ? ` (termasuk barang dalam perjalanan Rp ${fmt(inTransit)})` : ''}.`, salvage);
  return ok(`Bisnis ditutup. Nilai sisa Rp ${fmt(salvage)} masuk ke saldo.`);
}
export const bizValue = b => { const cat = catalogById(b.typeId); const up = cat.upgrades.filter(u => b.upgrades.includes(u.id)).reduce((s, u) => s + u.cost, 0); return (cat.capex + up) * 0.4 + b.stockValue; };
export function runFeasibility(typeId, loc, opts) { return feasibility(S.seed, typeId, loc, opts, S.economy, ownerBusy()); }

// ————————————————————— Transportasi & kendaraan pribadi (Poin 9) —————————————————————
export const vehicles = () => VH.ensure(S);
const vEnv = () => ({ seed: S.seed, eco: S.economy, day: dayNow(), age: ageYears() ?? 99, pay: (a, c) => spend(a, c), earn: (a, c) => earn(a, c) });
const vRes = (r, msg) => r.ok ? ok(r.msg || msg || 'Berhasil.', r) : fail(r.error, r.code || 'error');
/** Layanan kendaraan (dealer/SPBU/bengkel/ujian SIM): hanya di Perkotaan/Metropolitan, memakan waktu, tidak bentrok aktivitas lain. */
function stationField(label, min, fn) {
  if (!VH.HAS_STATION[regionNow()]) return fail('Dealer, SPBU, bengkel, dan ujian SIM ada di Perkotaan atau Metropolitan. Naik bus dari terminal.', 'away');
  const why = NE.blockedReason() || NE.overlapReason(min); if (why) return fail(why, 'busy');
  const r = fn(); if (!r.ok) return fail(r.error, r.code || 'error');
  NE.start({ kind: 'kerja', label, min, fx: { energy: -Math.round(min / 15) } }); return ok(r.msg || `${label} — ${min} menit game.`, r);
}
export const vehicleBuy = typeId => stationField('Membeli kendaraan di dealer', 60, () => { const r = VH.buy(VH.ensure(S), vEnv(), typeId); if (r.ok) { log('transport', `Membeli ${VH.VEHICLES[typeId].name} Rp ${fmt(r.price)} (+ administrasi/STNK Rp ${fmt(r.fee)}).`, -(r.price + r.fee)); r.msg = `${VH.VEHICLES[typeId].name} dibeli. Isi BBM sebelum dipakai.`; } return r; });
export const vehicleSell = id => stationField('Menjual kendaraan ke dealer', 45, () => { const r = VH.sell(VH.ensure(S), vEnv(), id); if (r.ok) { log('transport', `Menjual ${VH.VEHICLES[r.veh.type].name} Rp ${fmt(r.price)}.`, r.price); r.msg = `Terjual Rp ${fmt(r.price)}.`; if (!VH.ensure(S).owned.some(x => VH.VEHICLES[x.type].kind === VH.VEHICLES[r.veh.type].kind) && (S.life.commute === VH.VEHICLES[r.veh.type].kind)) S.life.commute = 'jalan'; } return r; });
export const vehicleRefuel = (id, liters, type) => stationField('Mengisi BBM di SPBU', 10, () => { const r = VH.refuel(VH.ensure(S), vEnv(), id, liters, type); if (r.ok) { log('transport', `Isi BBM ${r.liters} L (Rp ${fmt(r.cost)}).`, -r.cost); r.msg = `BBM ${r.liters} L terisi (Rp ${fmt(r.cost)}).`; } return r; });
export const vehicleService = id => stationField('Servis kendaraan di bengkel', 90, () => { const r = VH.service(VH.ensure(S), vEnv(), id); if (r.ok) { log('transport', `Servis kendaraan Rp ${fmt(r.cost)}.`, -r.cost); r.msg = `Servis selesai (Rp ${fmt(r.cost)}).`; } return r; });
export const vehicleStnk = id => stationField('Membayar pajak kendaraan (STNK)', 30, () => { const r = VH.payStnk(VH.ensure(S), vEnv(), id); if (r.ok) { log('pajak', `Pajak kendaraan (STNK) Rp ${fmt(r.cost)}${r.late ? ' termasuk denda' : ''}.`, -r.cost); r.msg = `STNK diperpanjang 1 tahun (Rp ${fmt(r.cost)}).`; } return r; });
export const vehicleSim = cls => DC.need(S, docEnv(), DC.REQUIRE.sim)[0] ? fail(DC.need(S, docEnv(), DC.REQUIRE.sim)[0], 'docs') : stationField('Ujian SIM', 120, () => { const r = VH.takeSim(VH.ensure(S), vEnv(), cls); if (r.ok) log('transport', r.msg, -VH.SIM[cls].fee); return r; });
export const vehicleInsure = (id, plan) => stationField('Mengurus asuransi kendaraan', 30, () => { const r = VH.insure(VH.ensure(S), vEnv(), id, plan); if (r.ok) { log('transport', `Asuransi ${r.plan} Rp ${fmt(r.cost)}.`, -r.cost); r.msg = `Asuransi ${r.plan} aktif (Rp ${fmt(r.cost)}).`; } return r; });
/** Menyetir kendaraan pribadi antarwilayah (alternatif tiket bus). Memakai BBM/SIM/STNK/kecelakaan/asuransi yang sama; kendaraan ikut pemilik ke wilayah tujuan. */
export function driveIntercity(vehId, to, opts = {}) {
  const w = worldState(), tr = tripFor(w.region, to); if (!tr) return fail('Rute tidak tersedia.', 'invalid');
  if (w.travel) return fail('Perjalanan sedang berlangsung.', 'busy');
  const V = VH.ensure(S), veh = V.owned.find(x => x.id === vehId); if (!veh) return fail('Kendaraan tidak ditemukan.', 'invalid');
  const kind = VH.VEHICLES[veh.type].kind, km = VH.intercityKm(w.region, to), d = dayNow(), h = secOfDay() / 3600, wx = weatherNow(), rain = !!(wx && wx.rain);
  const t1 = VH.traffic(S.seed, w.region, d, h, weekdayOf(d), rain), t2 = VH.traffic(S.seed, to, d, h, weekdayOf(d), rain), idx = (t1.idx + t2.idx) / 2;
  const f1 = RD.effects(S, w.region), f2 = RD.effects(S, to), rfx = { risk: (f1.risk + f2.risk) / 2, wear: (f1.wear + f2.wear) / 2, slow: (f1.slow + f2.slow) / 2, closed: f1.closed || f2.closed }, traffic = RD.adjustTraffic({ idx, label: t1.idx >= t2.idx ? t1.label : t2.label, slow: 1 + idx * 1.2 }, rfx), mins = VH.tripMinutes(km, traffic, kind);
  let toll = 0, tfx = null; if (opts.tol) { const ti = RD.tolInfo(S, kind); if (!ti.ok) return fail(ti.why, 'cannot'); toll = ti.fee(km); if (S.player.balance < toll) return fail(`Saldo tidak cukup untuk tarif tol Rp ${toll.toLocaleString('id-ID')}.`, 'funds'); tfx = ti.fx; }
  const tTraffic = tfx ? RD.adjustTraffic({ idx: idx * 0.5, label: '', slow: (1 + idx * 1.2) * tfx.slow }, { closed: false, slow: 1 }) : traffic, tMins = tfx ? VH.tripMinutes(km, tTraffic, kind) : mins;
  const why = NE.blockedReason() || NE.overlapReason(tMins); if (why) return fail(why, 'busy');
  const r = VH.drive(V, { seed: S.seed, day: d, dir: `${w.region}>${to}`, rain, traffic: tTraffic, roadRisk: tfx ? tfx.risk : rfx.risk, roadWear: tfx ? tfx.wear : rfx.wear }, vehId, km); if (!r.ok) return fail(r.reason, 'cannot');
  if (toll) { spend(toll, 'tol'); log('transport', `Tarif tol ${REGIONS[w.region].wilayah} → ${REGIONS[to].wilayah}: ${km} km.`, -toll); }
  log('transport', `Menyetir ${r.vehicle} ke ${REGIONS[to].wilayah}: ${km} km, ±${r.minutes} menit (lalu lintas ${r.traffic}), ${r.unit === "kWh" ? "listrik" : "BBM"} ${r.fuelUsed} ${r.unit || "L"}.`);
  for (const e of r.events) log('transport', e.text);
  if (r.cost > 0) forceSpend(r.cost, 'kendaraan', 'biaya perbaikan/denda kendaraan');
  const b = beginTravel(to, { source: 'vehicle', min: r.minutes, fx: { ...r.fx, energy: (r.fx.energy || 0) - Math.round(r.minutes / 30) }, mode: kind });
  return b.ok ? ok(`Menyetir ${r.vehicle} ke ${REGIONS[to].wilayah} — ${r.minutes} menit game.`, { ...b, drive: r }) : fail(b.error, 'busy');
}
export const vehicleAlerts = () => VH.alerts(VH.ensure(S), dayNow());
export const fuelPriceNow = type => VH.fuelPrice(S.seed, S.economy, type, dayNow());
export const trafficNow = (region = regionNow()) => { const sec = secOfDay(), d = dayNow(); return RD.adjustTraffic(VH.traffic(S.seed, region, d, sec / 3600, weekdayOf(d), !!weatherNow()?.rain), RD.effects(S, region)); };
/** Satu perjalanan komuter dengan kendaraan pribadi (dipanggil needs.js saat berangkat/pulang). */
function vehicleTrip(dir, d, h, kind) {
  const V = VH.ensure(S), cands = V.owned.filter(x => VH.VEHICLES[x.type].kind === kind); if (!cands.length) return { ok: false, reason: `belum punya ${kind}` };
  const region = homeRegion(), km = VH.COMMUTE_KM[region] || 8, wx = WC.weatherAt(S.seed, d, h + 0.5), rain = !!(wx && wx.rain);
  const rfx = RD.effects(S, region), ctx = { seed: S.seed, day: d, dir, rain, traffic: RD.adjustTraffic(VH.traffic(S.seed, region, d, h, weekdayOf(d), rain), rfx), roadRisk: rfx.risk, roadWear: rfx.wear }; let last = null;
  for (const veh of cands) { const r = VH.drive(V, ctx, veh.id, km); if (!r.ok) { last = r; continue; }
    log('transport', `${dir === 'pulang' ? 'Pulang' : 'Berangkat'} naik ${r.vehicle}: ${km} km, ±${r.minutes} menit (lalu lintas ${r.traffic}), ${r.unit === "kWh" ? "listrik" : "BBM"} ${r.fuelUsed} ${r.unit || "L"}.`);
    for (const e of r.events) log('transport', e.text);
    if (r.cost > 0) forceSpend(r.cost, 'kendaraan', 'biaya perbaikan/denda kendaraan'); return r; }
  return last;
}
export const driveCommute = (dir, d, h, kind) => vehicleTrip(dir, d, h, kind);
// ————————————————————— Hunian: sewa/milik rumah, bangun, renovasi, interior (Poin 10) —————————————————————
export const housing = () => HS.ensure(S);
const hsEnv = () => ({ seed: S.seed, day: dayNow(), originRegion: AD.regionIdOf(P), pay: (a, c) => spend(a, c), earn: (a, c) => earn(a, c) });
const unitName = u => `${HS.TYPES[u.typeId].name} (${REGIONS[u.region].wilayah})`;
/** Urusan hunian dilakukan langsung di wilayah hunian itu & memakan waktu game. */
function homeField(region, label, min, fn) {
  if (regionNow() !== region) return fail(`Urus hunian ini langsung di ${REGIONS[region].wilayah} (naik bus dari terminal atau setir sendiri).`, 'away');
  const why = NE.blockedReason() || NE.overlapReason(min); if (why) return fail(why, 'busy');
  const r = fn(); if (!r.ok) return fail(r.error, r.code || 'error');
  NE.start({ kind: 'kerja', label, min, fx: { energy: -Math.round(min / 20) } }); return ok(r.msg || `${label} — ${min} menit game.`, r);
}
const unitRegion = id => HS.ensure(S).units.find(u => u.id === id)?.region;
const needUnit = (id, fn) => { const r = unitRegion(id); return r ? fn(r) : fail('Hunian tidak ditemukan.', 'invalid'); };
export const housingQuote = typeId => HS.buyQuote(S.seed, typeId, dayNow());
export const housingRent = typeId => { const t = HS.TYPES[typeId]; if (!t) return fail('Tipe hunian tidak dikenal.', 'invalid'); { const d = DC.need(S, docEnv(), DC.REQUIRE.rumah); if (d.length) return fail(d[0], 'docs'); } return homeField(t.region, 'Menyewa hunian', 90, () => { const r = HS.rent(HS.ensure(S), hsEnv(), typeId); if (r.ok) { log('properti', `Menyewa ${unitName(r.unit)}: sewa Rp ${fmt(r.rent)}/bulan, deposit Rp ${fmt(r.deposit)}.`, -r.total); r.msg = `Sewa ${HS.TYPES[typeId].name} dimulai (Rp ${fmt(r.total)} dibayar di muka).`; } return r; }); };
/** Beli rumah. opts.years (5/10/15/20) = KPR: bayar DP (min 20%) + BPHTB + notaris, sisanya jadi utang 'kpr' di S.debts (satu sistem utang). */
export const housingBuy = (typeId, opts = {}) => { const t = HS.TYPES[typeId]; if (!t) return fail('Tipe hunian tidak dikenal.', 'invalid'); { const d = DC.need(S, docEnv(), DC.REQUIRE.rumah); if (d.length) return fail(d[0], 'docs'); } return homeField(t.region, 'Membeli rumah', 120, () => { const r = HS.buy(HS.ensure(S), hsEnv(), typeId, opts.years != null ? { years: Number(opts.years), dpPct: opts.dpPct != null ? Number(opts.dpPct) : undefined } : {}); if (!r.ok) return r;
  if (r.kpr) { const id = S.debtSeq++; S.debts.push({ id, kind: 'kpr', name: `KPR ${HS.TYPES[typeId].name}`, principal: r.kpr.principal, remaining: r.kpr.principal, rateYear: r.kpr.rate, monthlyPay: r.kpr.monthly, startDay: dayNow(), unitId: r.unit.id, years: r.kpr.years, missed: 0 }); r.unit.loanId = id;
    log('properti', `KPR ${unitName(r.unit)}: harga Rp ${fmt(r.quote.price)}, DP Rp ${fmt(r.kpr.dp)} (+ BPHTB & notaris Rp ${fmt(r.quote.tax + r.quote.notary)}), cicilan Rp ${fmt(r.kpr.monthly)}/bln × ${r.kpr.years * 12} bulan (9%/thn).`, -r.due); r.msg = `KPR disetujui: ${HS.TYPES[typeId].name} resmi milikmu. Cicilan Rp ${fmt(r.kpr.monthly)}/bulan selama ${r.kpr.years} tahun. Menunggak ${HS.KPR.foreclose} bulan = rumah disita.`; }
  else { log('properti', `Membeli ${unitName(r.unit)} Rp ${fmt(r.quote.price)} (+ BPHTB & notaris Rp ${fmt(r.quote.tax + r.quote.notary)}).`, -r.quote.total); r.msg = `${HS.TYPES[typeId].name} resmi milikmu.`; } return r; }); };
/** Simulasi KPR tanpa membayar: DP, cicilan, total bunga. */
export const housingKprQuote = (typeId, years, dpPct = HS.KPR.dpMin) => { const q = HS.buyQuote(S.seed, typeId, dayNow()); if (!HS.KPR.tenors.includes(years) || !(dpPct >= HS.KPR.dpMin && dpPct < 1)) return null; const dp = Math.round(q.price * dpPct / 10_000) * 10_000, principal = q.price - dp, monthly = HS.annuity(principal, years); return { price: q.price, dp, upfront: dp + q.tax + q.notary, principal, monthly, months: years * 12, interest: monthly * years * 12 - principal }; };
export const housingLoan = id => { const u = HS.ensure(S).units.find(x => x.id === id); return u?.loanId ? S.debts.find(d => d.id === u.loanId) || null : null; };
export const housingLease = id => needUnit(id, region => homeField(region, 'Mencari penyewa', 60, () => { const r = HS.lease(HS.ensure(S), hsEnv(), id); if (r.ok) { log('properti', `Menyewakan ${unitName(r.unit)}: Rp ${fmt(r.rent)}/bulan (bersih Rp ${fmt(r.net)} setelah biaya pengelolaan).`); r.msg = `Unit disewakan Rp ${fmt(r.rent)}/bulan (bersih Rp ${fmt(r.net)}).`; } return r; }));
export const housingEndLease = id => needUnit(id, region => homeField(region, 'Menghentikan sewa penyewa', 30, () => { const r = HS.endLease(HS.ensure(S), hsEnv(), id); if (r.ok) { log('properti', `Penyewaan ${unitName(r.unit)} dihentikan.`); r.msg = 'Penyewa dilepas. Unit kosong lagi.'; } return r; }));
export const housingSell = id => needUnit(id, region => homeField(region, 'Menjual rumah', 120, () => { const h = HS.ensure(S), u0 = h.units.find(x => x.id === id), debt = u0 && housingLoan(id), owe = debt ? Math.ceil(debt.remaining) : 0;
  if (debt && HS.sellQuote(u0, dayNow()).net < owe) return { ok: false, error: `Hasil jual bersih (Rp ${fmt(HS.sellQuote(u0, dayNow()).net)}) tidak cukup melunasi KPR (Rp ${fmt(owe)}). Bayar sebagian KPR di menu Utang dulu.`, code: 'loan' };
  const r = HS.sell(h, hsEnv(), id); if (r.ok) { if (debt) { S.debts = S.debts.filter(d => d.id !== debt.id); spend(owe, 'pelunasan_kpr'); log('properti', `KPR ${debt.name} dilunasi dari hasil jual Rp ${fmt(owe)}.`, -owe); }
    log('properti', `Menjual ${unitName(r.unit)}: bersih Rp ${fmt(r.quote.net)} (biaya jual Rp ${fmt(r.quote.fee)})${owe ? `, setelah KPR Rp ${fmt(owe)} tersisa Rp ${fmt(r.quote.net - owe)}` : ''}.`, r.quote.net); r.msg = `Terjual bersih Rp ${fmt(r.quote.net - owe)}${owe ? ' (setelah pelunasan KPR)' : ''}.`; } return r; }));
export const housingEndRent = id => needUnit(id, region => homeField(region, 'Mengakhiri sewa', 60, () => { const r = HS.endRent(HS.ensure(S), hsEnv(), id); if (r.ok) { log('properti', `Sewa diakhiri: deposit kembali Rp ${fmt(r.refund)}${r.damage ? ` (potongan kerusakan Rp ${fmt(r.damage)})` : ''}${r.arrears ? `, tunggakan Rp ${fmt(r.arrears)}` : ''}.`, r.refund); r.msg = `Sewa diakhiri. Deposit kembali Rp ${fmt(r.refund)}.`; } return r; }));
export const housingMaintain = id => needUnit(id, region => homeField(region, 'Merawat rumah', 90, () => { const r = HS.maintain(HS.ensure(S), hsEnv(), id); if (r.ok) { log('properti', `Perawatan rumah Rp ${fmt(r.cost)} — kondisi ${Math.round(r.cond)}%.`, -r.cost); r.msg = `Perawatan selesai (Rp ${fmt(r.cost)}).`; } return r; }));
export const housingRenovate = (id, room) => needUnit(id, region => homeField(region, `Merenovasi ${HS.ROOMS[room]?.label?.toLowerCase() || 'rumah'}`, 240, () => { const r = HS.renovate(HS.ensure(S), hsEnv(), id, room); if (r.ok) { log('properti', `Renovasi ${HS.ROOMS[room].label} → ${r.label}: Rp ${fmt(r.cost)}.`, -r.cost); r.msg = `${HS.ROOMS[room].label} direnovasi (${r.label}).`; } return r; }));
export const housingFurnish = (id, furnId) => needUnit(id, region => homeField(region, 'Memasang perabot', 60, () => { const r = HS.furnish(HS.ensure(S), hsEnv(), id, furnId); if (r.ok) { log('properti', `Memasang ${r.item}: Rp ${fmt(r.cost)}.`, -r.cost); r.msg = `${r.item} terpasang.`; } return r; }));
/** Pindah tinggal. id=null → kembali ke rumah keluarga (wilayah asal). Alamat game ikut berpindah (satu alamat, riwayat tersimpan). */
export function housingMove(id) {
  const h = HS.ensure(S), target = id == null ? AD.regionIdOf(P) : unitRegion(id); if (!target) return fail('Hunian tidak ditemukan.', 'invalid');
  return homeField(target, 'Pindahan', 120, () => {
    const from = homeRegion(), r = HS.moveTo(h, hsEnv(), id, from); if (!r.ok) return r;
    const loc = AD.ofBuilding('home', P, r.region).locId; if (AD.current(S, P)?.locId !== loc) { const m = AD.moveTo(S, P, loc, dayNow()); if (!m.ok) { h.live = null; return { ok: false, error: m.error, code: 'address' }; } }
    log('properti', `Pindah ke ${r.family ? 'rumah keluarga' : unitName(r.unit)}${r.cost ? ` (biaya pindahan Rp ${fmt(r.cost)})` : ''}.`, r.cost ? -r.cost : null, { src: 'address' }); r.msg = `Kamu sekarang tinggal di ${AD.current(S, P).text}.`; return r;
  });
}
/** Tanah milik (investasi) yang bisa dibangun: dari kepemilikan tanah aktif. */
export function landSites() {
  const h = HS.ensure(S); return S.invest.holdings.filter(x => x.cat === 'tanah' && x.status === 'aktif').map(x => { const it = instrument('tanah', x.iid), city = (it.location || '').split(',')[0].trim();
    return { iid: x.iid, hid: x.hid, name: `Tanah ${it.location}`, location: it.location, area: it.area, region: regionOfCity(city), locked: HS.landLocked(h, x.iid), build: h.builds.find(b => b.iid === x.iid) || null, unit: h.units.find(u => u.landIid === x.iid) || null }; });
}
export function housingBuild(iid, typeId) {
  const land = landSites().find(x => x.iid === iid); if (!land) return fail('Kamu belum memiliki tanah itu.', 'invalid');
  return homeField(land.region, 'Mengurus izin & kontraktor bangunan', 90, () => { const r = HS.startBuild(HS.ensure(S), hsEnv(), { iid: land.iid, region: land.region, area: land.area }, typeId); if (r.ok) { log('properti', `Mulai membangun ${HS.TYPES[typeId].name} di ${land.name}: Rp ${fmt(r.total)} (bangun + izin PBG), selesai hari ke-${r.build.endDay + 1}.`, -r.total); r.msg = `Pembangunan dimulai — selesai sekitar hari ke-${r.build.endDay + 1}.`; } return r; });
}
export const housingAlerts = () => HS.alerts(HS.ensure(S), dayNow());
export const housingLive = () => HS.liveUnit(HS.ensure(S));
function housingDay(d, monthEnd) {
  const h = HS.ensure(S); HS.dayTick(h);
  for (const u of HS.buildTick(h, d)) log('properti', `Pembangunan ${unitName(u)} selesai — rumah barumu siap ditempati (menu Hunian).`);
  if (monthEnd) for (const e of HS.monthTick(h, d, (a, c) => spend(a, c), (a, c) => earn(a, c))) { log(['pbb', 'sewa', 'sewa_masuk'].includes(e.kind) ? 'properti' : 'peringatan', e.text, e.amount ? (e.kind === 'sewa_masuk' ? e.amount : -e.amount) : null);
    if (e.kind === 'usir' && e.wasLive) { const loc = AD.ofBuilding('home', P, AD.regionIdOf(P)).locId; if (AD.current(S, P)?.locId !== loc) AD.moveTo(S, P, loc, d); } }
}
// ————————————————————— Pertanian, peternakan, perikanan (Poin 7) —————————————————————
export const farm = () => FM.ensure(S);
const farmEnv = () => ({ seed: S.seed, eco: S.economy, day: dayNow(), remote: regionNow() !== FC.FARM_REGION, pay: (a, c) => spend(a, c), earn: (a, c) => earn(a, c) });
const farmRes = (r, msg) => r.ok ? ok(msg || 'Berhasil.', r) : fail(r.error, r.code || 'error');
/** Pekerjaan lapangan: harus berada di Pedesaan, memakan waktu & tenaga (aktivitas Core), tidak bentrok jam tidur/sekolah/kerja. */
function farmField(label, min, fn) {
  if (regionNow() !== FC.FARM_REGION) return fail('Pekerjaan lapangan dilakukan langsung di Pedesaan (Kampung). Naik bus dari terminal.', 'away');
  const why = NE.blockedReason() || NE.overlapReason(min); if (why) return fail(why, 'busy');
  const r = fn(); if (!r.ok) return fail(r.error, r.code || 'error');
  NE.start({ kind: 'kerja', label, min, fx: { energy: -Math.round(min / 8), hygiene: -Math.round(min / 10) } }); addXp(2);
  return ok(`${label} — ${min} menit game.`, r);
}
export const farmBuyFacility = (kind, tenure) => farmRes(FM.addFacility(farm(), farmEnv(), kind, tenure), 'Fasilitas ditambahkan.');
export const farmPlant = (plotId, cropId) => farmField(`Menanam ${FC.CROPS[cropId]?.name || ''}`.trim(), 60, () => FM.plantCrop(farm(), farmEnv(), plotId, cropId));
export const farmCare = (plotId, what) => farmField(({ siram: 'Menyiram tanaman', pupuk: 'Memupuk lahan', semprot: 'Menyemprot hama' })[what] || 'Merawat tanaman', what === 'siram' ? 20 : 40, () => FM.careCrop(farm(), farmEnv(), plotId, what));
export const farmHarvest = plotId => farmField('Memanen', 90, () => FM.harvestPlot(farm(), farmEnv(), plotId));
export const farmBuyInput = (id, qty) => farmRes(FM.buyInput(farm(), farmEnv(), id, qty), 'Bahan dibeli.');
export const farmBuyAnimals = (sp, qty, houseId) => farmRes(FM.buyAnimals(farm(), farmEnv(), sp, qty, houseId), 'Hewan dibeli.');
export const farmHerdCare = (herdId, what) => farmField(({ bersih: 'Membersihkan kandang/kolam', obati: 'Mengobati ternak', vaksin: 'Memvaksin ternak' })[what] || 'Merawat ternak', 30, () => FM.careHerd(farm(), farmEnv(), herdId, what));
export const farmSellHerd = (herdId, qty, mode) => farmRes(FM.sellHerd(farm(), farmEnv(), herdId, qty, mode), 'Transaksi ternak selesai.');
export const farmSell = (item, qty, channel) => farmRes(FM.sellProduct(farm(), farmEnv(), item, qty, channel), 'Hasil tani terjual.');
export const farmProcess = (recipe, qty) => farmRes(FM.processProduct(farm(), farmEnv(), recipe, qty), 'Pengolahan dimulai.');
export const farmHire = on => { const r = FM.setHired(farm(), on); log('bisnis', on ? `Menyewa buruh tani (Rp ${fmt(FC.HIRE_DAILY)}/hari).` : 'Buruh tani diberhentikan.'); return farmRes(r, on ? 'Buruh tani bekerja.' : 'Buruh tani berhenti.'); };
export const farmAlerts = () => FM.alerts(farm(), dayNow());
/** Rantai pasok: hasil tani → bahan baku usaha pemain (nilai pasar, tanpa kas keluar kecuali ongkir; kapasitas gudang & risiko rusak berlaku). */
export function farmToBusiness(bid, item, qty) {
  const F = farm(), b = bizOf(bid), cat = b && catalogById(b.typeId), p = FC.PRODUCTS[item]; qty = Number(qty);
  if (!b || b.status === 'tutup') return fail('Usaha tidak ditemukan.', 'invalid'); if (!cat.stockBased) return fail(`${cat.name} tidak memakai stok barang.`, 'invalid');
  if (!p || !(FC.ACCEPT[b.typeId] || []).includes(item)) return fail(`${cat.name} tidak memakai ${p ? p.name.toLowerCase() : 'barang itu'} sebagai bahan.`, 'invalid');
  if (!(qty > 0)) return fail('Jumlah harus positif.', 'invalid'); if ((F.store[item] || 0) + 1e-9 < qty) return fail(`Stok ${p.name.toLowerCase()} di gudang hasil kurang.`, 'stock');
  const value = Math.round(qty * FM.priceOf(S.seed, S.economy, item, dayNow())), units = Math.floor(value / cat.unitCost); if (units < 1) return fail('Jumlah terlalu kecil untuk menjadi 1 unit stok usaha.', 'invalid');
  const space = LG.freeSpace(cat, b); if (units > space) return fail(`Gudang ${cat.name} hanya muat ${space} ${cat.unit} lagi.`, 'capacity');
  const h = LG.HOP[LG.routeTier(FC.FARM_LOC, FC.FARM_REGION, b.location)], freight = Math.max(1, Math.round(value * h.freight));
  if (!spend(freight, 'stok_bisnis')) return fail(`Saldo tidak cukup untuk ongkir Rp ${fmt(freight)}.`, 'funds');
  F.store[item] = +(F.store[item] - qty).toFixed(2); if (F.store[item] <= 0) delete F.store[item];
  b.pending.push({ qty: units, cost: value + freight, goods: value, freight, dr: Math.min(0.2, h.dmg * 1.18), arriveDay: dayNow() + 1 + h.days, supplier: 'farm', internal: true });
  log('bisnis', `Kirim ${qty} ${p.unit} ${p.name.toLowerCase()} dari kebun/ternak ke ${cat.name} (= ${units} ${cat.unit}; ongkir Rp ${fmt(freight)}; tiba ±${1 + h.days} hari).`, -freight);
  return ok(`Terkirim: ${units} ${cat.unit} stok, ongkir Rp ${fmt(freight)}.`, { units, value, freight });
}
/** Hasil tani → stok produk Seller Center (server). Hanya produk bermodal Rp0 (barang hasil sendiri) agar tidak dibayar dua kali. Stok gudang dikurangi dulu, dikembalikan bila server menolak. */
export async function farmToSeller(prodId, item, qty) {
  const F = farm(), p = FC.PRODUCTS[item]; qty = Math.floor(Number(qty));
  if (!p) return fail('Hasil tani tidak dikenal.', 'invalid'); if (!(qty >= 1) || qty > 5000) return fail('Jumlah kirim 1–5.000 (bilangan bulat).', 'invalid');
  if ((F.store[item] || 0) + 1e-9 < qty) return fail(`Stok ${p.name.toLowerCase()} di gudang hasil kurang.`, 'stock');
  let list; try { list = await get('/api/sell/products'); } catch { return fail('Seller Center tidak dapat dihubungi.', 'network'); }
  const pr = list && list.ok && (list.items || []).find(x => x.id === prodId); if (!pr) return fail('Produk Seller Center tidak ditemukan. Buat produknya dulu di Seller Center.', 'invalid');
  if (pr.cost > 0) return fail(`Produk "${pr.name}" bermodal Rp ${fmt(pr.cost)}/unit: menambah stok akan memotong saldo lagi. Ubah modal produk ke Rp 0 (barang hasil sendiri) dulu.`, 'cost');
  F.store[item] = +(F.store[item] - qty).toFixed(2); if (F.store[item] <= 0) delete F.store[item];
  let r; try { r = await post(`/api/sell/product/${encodeURIComponent(prodId)}/stock`, { add: qty, idem: `farm-${S.charId || 'x'}-${dayNow()}-${(F.shipSeq = (F.shipSeq || 0) + 1)}` }); } catch { r = null; }
  if (!r || !r.ok) { F.store[item] = +((F.store[item] || 0) + qty).toFixed(2); return fail((r && r.error) || 'Seller Center menolak penambahan stok.', 'server'); }
  log('bisnis', `Kirim ${qty} ${p.unit} ${p.name.toLowerCase()} dari kebun/ternak ke stok Seller Center (${pr.name}).`, 0);
  return ok(`Stok "${pr.name}" bertambah ${qty}.`, { qty, product: pr.name });
}
function farmDay(d) {
  const F = FM.ensure(S); if (F.last != null && d <= F.last) return; const from = F.last == null ? d : Math.max(F.last + 1, d - 59);
  for (let x = from; x <= d; x++) {
    const monthEnd = domOf(x + 1) === 1, r = FM.simulateDay(F, { seed: S.seed, eco: S.economy, day: x, monthEnd });
    if (r.cashIn > 0) { earn(r.cashIn, 'tani_wisata'); F.stats.revenue += r.cashIn; }
    if (r.wage > 0) { forceSpend(r.wage, 'tani_upah', 'upah buruh tani'); F.stats.cost += r.wage; }
    if (r.rent > 0) { if (S.player.balance >= r.rent) { spend(r.rent, 'tani_sewa'); F.stats.cost += r.rent; } else { const n = FM.reclaimRented(F, x); log('bisnis', `Sewa lahan Rp ${fmt(r.rent)} tidak terbayar; ${n} petak dikembalikan ke pemilik.`, 0); } }
    if (x === d) { for (const t of r.events.slice(0, 6)) log('bisnis', t); if (r.pets > 0) { const m = Math.min(3, Math.round(r.petMood * 10) / 10); NE.applyFx({ mood: m, stress: -Math.min(2, m * 0.6) }); } }
  }
}
/** Pajak usaha (PPh final 0,5% omzet, bebas s.d. Rp500 jt/tahun): dicatat tiap akhir bulan sebagai pengeluaran 'pajak'. */

// ——— ADM (V3): dokumen berstatus — KTP, KK, NPWP, ijazah (legalisir), ringkasan SIM/STNK ———
const docEnv = () => ({ legacy: dayNow() > 0 || (S.activity?.length || 0) > 0, seed: S.seed, day: dayNow(), age: ageYears(), locId: AD.current(S, P)?.locId ?? null, pay: (a, c) => spend(a, c), records: EDU?.records || [],
  sims: { C: VH.ensure(S).sim.C ?? null, A: VH.ensure(S).sim.A ?? null }, stnk: VH.ensure(S).owned.map(v => ({ id: v.id, name: VH.VEHICLES[v.type].name, until: v.stnkUntil })) });
// ————————————————————— Utilitas listrik/air & jalan (UTL-001) —————————————————————
const utLive = () => { const h = HS.ensure(S), u = HS.liveUnit(h); return u && HS.TYPES[u.typeId] ? u : null; };
const utEnv = (day = dayNow()) => { const region = homeRegion(), pl = WC.planOf(S.seed, day), lu = utLive(); return { seed: S.seed, day, hour: secOfDay() / 3600, month: Math.floor(day / 30), region, rain: pl.kind === 'hujan-lebat', dry: WC.seasonOf(day) === 'kemarau', unitId: lu ? lu.id : 'keluarga', pay: (a, c) => spend(a, c) }; };
/** Semua unit yang ditagih bulan ini: hunian yang ditinggali (atau rumah keluarga), unit milik/sewa yang kosong (abonemen), dan usaha yang buka. Unit yang disewakan: penyewa membayar. */
function utUnits(month, d) {
  const h = HS.ensure(S), live = utLive(), list = [];
  if (live) list.push({ id: live.id, name: unitName(live), kind: 'live', m2: HS.TYPES[live.typeId].m2, furn: Array.isArray(live.furn) ? live.furn : Object.keys(live.furn || {}).filter(k => (live.furn || {})[k]) });
  else list.push({ id: 'keluarga', name: `Rumah keluarga (${REGIONS[homeRegion()].wilayah})`, kind: 'family', m2: UT.FAMILY.m2, furn: [] });
  for (const u of h.units) if (u !== live && HS.TYPES[u.typeId] && !u.lease) list.push({ id: u.id, name: unitName(u), kind: 'vacant' });
  for (const b of S.businesses) { if (b.status !== 'buka') continue; const cat = catalogById(b.typeId); list.push({ id: 'biz:' + b.bid, name: `Usaha ${cat.name}`, kind: 'biz', usage: UT.bizUsage(S.seed, b.bid, cat.sector, b.staff, month), frac: Math.min(1, Math.max(0, (d - (b.openedDay ?? 0) + 1) / 30)) }); }
  return list;
}
function utilitiesDay(d, monthEnd) {
  const env = { ...utEnv(d + 1), day: d + 1, hour: 0 };
  const lu = utLive(), month = Math.floor(d / 30); UT.occupy(S, lu ? lu.id : 'keluarga', month);
  if (monthEnd) for (const unit of utUnits(month, d)) for (const b of UT.issue(S, { ...env, month }, unit)) log('utilitas', `Tagihan ${UT.SERVICES[b.svc].name} ${b.unitName}${b.kind === 'vacant' ? ' (abonemen unit kosong)' : b.kind === 'family' ? ' (patungan ' + Math.round(UT.FAMILY.share * 100) + '%)' : ''}: ${b.usage} ${UT.SERVICES[b.svc].unit}, Rp ${b.amount.toLocaleString('id-ID')} (jatuh tempo hari ke-${b.due + 1}).`);
  for (const e of UT.settle(S, env)) log('peringatan', e.text);
  const rainOf = region => WC.planOf(S.seed, d + 1).kind === 'hujan-lebat' || (WC.planOf(S.seed, d + 1).rainy && region === 'pedesaan');
  for (const e of RD.dayTick(S, { seed: S.seed, day: d + 1, rainOf, trafficBase: VH.REGION_TRAFFIC })) log('jalan', e.text);
}
export const utilStatus = () => UT.status(S, utEnv());
export const utilAlerts = () => [...UT.alerts(S, utEnv()), ...RD.alerts(S, utEnv())];
export const utilPay = billId => { const r = UT.pay(S, utEnv(), billId); if (!r.ok) return fail(r.error, r.code); log('utilitas', r.msg, -r.total); return ok(r.msg, r); };
export const utilPayAll = () => { let n = 0, tot = 0, last = null; for (const b of UT.openBills(S).slice()) { const r = UT.pay(S, utEnv(), b.id); if (!r.ok) { last = r; break; } n++; tot += r.total; log('utilitas', r.msg, -r.total); } if (!n && last) return fail(last.error, last.code); if (!n) return fail('Tidak ada tagihan.', 'invalid'); return ok(`${n} tagihan dibayar (Rp ${tot.toLocaleString('id-ID')}).`, { n, total: tot }); };
export const roadStatus = () => RD.status(S, utEnv());
export const tolInfo = kind => { const t = RD.tolInfo(S, kind); return { ok: t.ok, why: t.why, cond: t.cond, label: t.label, perKm: t.perKm, quote: km => t.fee(km) }; };
export const roadReport = region => { const r = RD.report(S, utEnv(), region); if (!r.ok) return fail(r.error, r.code); log('jalan', r.msg); return ok(r.msg, r); };
function docsDay(d) { const n = DC.settle(S, { ...docEnv(), day: d + 1 }); if (n) log('dokumen', `${n} dokumen/legalisir selesai diproses.`, null, { src: 'docs' }); }
export const docsList = () => DC.list(S, docEnv());
export const docStatus = id => DC.statusOf(S, docEnv(), id);
export const docApply = id => { const env = docEnv(), c = DC.DOCS[id]; if (!c) return fail('Dokumen tidak dikenal.', 'invalid'); if (regionNow() !== homeRegion()) return fail(`Urus dokumen di ${REGIONS[homeRegion()].wilayah} (wilayah tempat tinggal).`, 'away');
  const why = NE.blockedReason() || NE.overlapReason(45); if (why) return fail(why, 'busy'); const r = DC.apply(S, env, id); if (!r.ok) return fail(r.error, r.code);
  NE.start({ kind: 'kerja', label: `Mengurus ${c.name}`, min: 45, fx: { energy: -2 } }); log('dokumen', r.msg, r.fee ? -r.fee : null, { src: 'docs', data: { id } }); return ok(r.msg, r); };
export const docLegalize = recordId => { const why = NE.blockedReason() || NE.overlapReason(30); if (why) return fail(why, 'busy'); const r = DC.legalize(S, docEnv(), recordId); if (!r.ok) return fail(r.error, r.code);
  NE.start({ kind: 'kerja', label: 'Legalisir ijazah', min: 30, fx: { energy: -1 } }); log('dokumen', r.msg, -r.fee, { src: 'docs', data: { recordId } }); return ok(r.msg, r); };
/** PPh 21 gaji bulanan: tarif progresif + tambahan 20% bila belum punya NPWP (usia ≥18). */
export const payrollTax = gross => { const base = BR.pph21(gross), extra = Math.round(base * DC.surcharge(S, docEnv(), 'pph21')); return { base, extra, pph: base + extra }; };
export const docSurcharge = kind => DC.surcharge(S, docEnv(), kind);
function bizTax(d, monthEnd) {
  if (!monthEnd) return;
  for (const b of S.businesses) { if (b.status !== 'buka') continue; const t0 = BR.settle(b), sc = t0 > 0 ? Math.round(t0 * DC.surcharge(S, docEnv(), 'bizTax')) : 0, t = t0 + sc; if (t > 0) { forceSpend(t, 'pajak', `pajak usaha ${catalogById(b.typeId).name}`); log('pajak', `PPh final usaha ${catalogById(b.typeId).name}: Rp ${fmt(t)} (0,5% omzet di atas Rp ${fmt(BR.TAX.freeYear)}/tahun)${sc ? ` — termasuk tambahan Rp ${fmt(sc)} karena tidak punya NPWP` : ''}.`, -t); } }
}
function businessDay(d) {
  const wd = weekdayOf(d), busy = ownerBusy();
  for (const b of S.businesses) {
    if (b.status !== 'buka') continue;
    const cat = catalogById(b.typeId);
    b.utilFactor = UT.bizCutFactor(S, b.bid);
    const rec = simulateBusinessDay(b, S.economy, S.seed, d, wd, busy); BR.accrue(b, d, rec.revenue);
    if (b.permitDay != null && d === b.permitDay) log('bisnis', `Izin usaha ${cat.name} terbit — mulai berjualan.`);
    if (b.permitUntil != null && d === b.permitUntil - BR.PERMIT_WARN_DAYS) log('bisnis', `Izin usaha ${cat.name} habis ${BR.PERMIT_WARN_DAYS} hari lagi — perpanjang (Rp ${fmt(BR.renewalFee(cat))}).`);
    if (b.permitUntil != null && d === b.permitUntil) log('bisnis', `Izin usaha ${cat.name} HABIS — berjualan berhenti sampai diperpanjang.`);
    if (rec.profit >= 0) earn(Math.round(rec.profit), 'bisnis'); else forceSpend(Math.round(-rec.profit), 'bisnis_rugi', `operasional ${cat.name}`);
    if (rec.damaged > 0) log('bisnis', `${cat.name}: ${rec.damaged} ${cat.unit} rusak/hilang di perjalanan (rugi Rp ${fmt(rec.transitLoss)}).`);
    addXp(4 + (rec.profit > 0 ? 2 : 0)); if (b.rating >= 4) rep(0.08);
    if (rec.lost > rec.sold * 0.3 && rec.demand > 1) log('bisnis', `${cat.name}: ${rec.lost} ${cat.unit} permintaan tidak terlayani (${cat.stockBased && b.stock < 1 ? 'stok habis' : 'kapasitas penuh'}).`);
    if (b._autoOrder) { const qty = Math.min(b._autoOrder, LG.freeSpace(cat, b)); b._autoOrder = null; const r = qty > 0 ? restock(b.bid, qty, b.supplier) : { ok: true }; if (!r.ok) log('bisnis', `Restock otomatis ${cat.name} gagal: ${r.error}`); }
  }
}

// ————————————————————————— UTANG —————————————————————————
function debtsMonth(d) {
  for (const debt of S.debts) {
    if (debt.remaining <= 0) continue;
    const interest = debt.remaining * debt.rateYear / 12;
    const pay = Math.min(debt.monthlyPay, debt.remaining + interest);
    if (S.player.balance >= pay) { S.player.balance -= pay; addTo('expense', 'cicilan', pay); debt.remaining = debt.remaining + interest - pay; if (debt.missed) debt.missed = 0; log('utang', `Cicilan ${debt.name}.`, -pay); }
    else { debt.remaining += interest * 1.5; rep(-2); log('utang', `Cicilan ${debt.name} gagal dibayar — denda & reputasi turun.`);
      if (debt.kind === 'kpr') { debt.missed = (debt.missed || 0) + 1;
        if (debt.missed >= HS.KPR.foreclose) { const f = HS.foreclose(HS.ensure(S), debt.unitId); debt.remaining = 0; if (f) { log('peringatan', `Bank menyita ${unitName(f.unit)} karena KPR menunggak ${debt.missed} bulan — DP hangus, sisa utang dihapus.`); rep(-5); if (f.wasLive) { const loc = AD.ofBuilding('home', P, AD.regionIdOf(P)).locId; if (AD.current(S, P)?.locId !== loc) AD.moveTo(S, P, loc, d); } } }
        else log('peringatan', `KPR menunggak ${debt.missed} bulan. Disita bila mencapai ${HS.KPR.foreclose} bulan.`); } }
    if (debt.remaining < 1) debt.remaining = 0;
  }
  S.debts = S.debts.filter(x => x.remaining > 0);
}
export function repayDebt(id, amount) {
  const d = S.debts.find(x => x.id === id); if (!d) return fail('Utang tidak ditemukan.');
  amount = Number(amount); if (!Number.isFinite(amount) || amount < 1) return fail('Jumlah pembayaran harus lebih dari 0.', 'invalid');
  const a = Math.min(Math.round(amount), d.remaining); if (!spend(a, 'cicilan')) return fail('Saldo tidak cukup.', 'funds');
  d.remaining -= a; if (d.remaining < 1) S.debts = S.debts.filter(x => x.id !== id); log('utang', `Pelunasan ${d.name}.`, -a); return ok('Pembayaran utang tercatat.');
}

// ————————————————————————— agregat —————————————————————————
export function tradingValue() {
  let v = 0, cost = 0; for (const [sym, p] of Object.entries(S.trading.positions)) { if (p.units > 0) { v += p.units * currentQuote(S.market, sym); cost += p.units * p.avgCost; } }
  return { value: v, cost };
}
export function investValue() {
  let v = 0, cost = 0; for (const h of S.invest.holdings) if (h.status !== 'selesai') { v += holdingValue(S.invest, h, S.economy, S.seed, dayNow()); cost += h.cost; }
  return { value: v, cost };
}
export function netWorth() {
  const cash = S.player.balance, tr = tradingValue().value, iv = investValue().value;
  const bz = S.businesses.filter(b => b.status === 'buka').reduce((s, b) => s + bizValue(b), 0);
  const fa = FINV?.accounts || [];
  const bank = fa.filter(a => a.kind === 'bank').reduce((s, a) => s + a.balance, 0), wallets = fa.filter(a => a.kind === 'wallet').reduce((s, a) => s + a.balance, 0);
  const credit = fa.filter(a => a.kind === 'credit').reduce((s, a) => s + a.balance, 0);
  const debts = S.debts.reduce((s, d) => s + d.remaining, 0) + credit;
  const d = dayNow(), farm = FM.farmValue(FM.ensure(S), S.seed, S.economy, d), vehicle = VH.worth(VH.ensure(S), d), housing = HS.netWorth(HS.ensure(S), d); // aset sistem Poin 7/9/10 ikut kekayaan bersih
  const totalAssets = cash + bank + wallets + tr + iv + bz + farm + vehicle + housing;
  return { cash, bank, wallets, credit, trading: tr, invest: iv, business: bz, farm, vehicle, housing, debts, totalAssets, net: totalAssets - debts };
}

// ————————————————————————— util —————————————————————————
const ok = (msg, data) => { save(); emit('change'); return { ok: true, msg, data }; };
const fail = (error, code = 'error') => ({ ok: false, error, code });
export const fmt = n => Math.round(n).toLocaleString('id-ID');
export function fmtQty(a, units) { return a.class === 'saham' ? `${Math.round(units / a.lot).toLocaleString('id-ID')} lot` : `${(+units).toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${a.unit}`; }
export { NE };
export { LG, FM, FC, BR, VH, HS, DC };
export { MARKET_ASSETS, JOB_CATALOG, BUSINESS_CATALOG, LOCATIONS, SUPPLIERS, EVALUATIONS, YOUTUBE, INVEST_STOCKS, INDEX_FUNDS, GOLD, LAND_PLOTS, RENTAL_PROPERTIES, BONDS, DEPOSITS, LAND_COSTS, T as TICKS_PER_DAY, currentQuote, holdingValue, holdingNetSale, instrument, bondPricePct, capacityOf, catalogById };

NE.attach(() => ({
  S, g: () => S.clock.g, day: dayNow, sec: secOfDay, abs: nowSec, schedule: scheduleOf, liveOn: () => !!S.creator?.live, stale: () => stale,
  rainFx: (mode, d, h) => WC.commuteExposure(mode, WC.weatherAt(S.seed, d, h + 0.5)),
  homeBlock: id => UT.blockReason(S, utEnv(), id), homeBonus: group => HS.multiplierFor(HS.ensure(S), group), vehicleTrip: (dir, d, h, kind) => vehicleTrip(dir, d, h, kind), hasVehicle: kind => VH.ensure(S).owned.some(v => VH.VEHICLES[v.type].kind === kind),
  log, emit, save, ageYears: () => ageYears() ?? 0, finQueue, advance: s => { advanceSeconds(s); emit('tick', { g: S.clock.g }); emit('change'); },
}));
const activityAt = g => { const a = S.life?.activity; if (!a) return false; const t0 = (g - G0) * CAL.SEC_PER_TICK; return a.startAbs < t0 + CAL.SEC_PER_TICK && a.endAbs > t0; };
CR.attach(() => ({ activityAt,
  S, seed: S.seed, g: S.clock.g, day: dayNow(), age: creatorAge, energy, setEnergy: v => { S.player.energy = clamp(v, 0, 100); },
  schedule: scheduleOf, weeklyFree: () => weeklyHours().free, weeklyBudget: () => { const w = weeklyHours(); return w.budget - w.job - w.school; },
  earn, spend, forceSpend, log, addXp, emit, save, restartClock: start,
}));

// ————————————————————————— boot —————————————————————————
/** Muat profil & simpanan dari server. Jika belum ada karakter, `createCharacter()` dipanggil (onboarding). */
function migrate() {
  S.clock.sub ||= 0; if (S.player.energy == null) S.player.energy = 100;
  // Jam versi lama hanya menyimpan menit di dalam tick; detik dimulai dari menit tersebut.
  if (S.clock.sec == null) S.clock.sec = S.clock.sub * 60;
  if (!CAL.SPEEDS.some(x => x.rate === S.settings.rate)) S.settings.rate = CAL.SPEEDS.find(x => x.rate === CAL.DEFAULT_RATE * (S.settings.speed || 1))?.rate || CAL.DEFAULT_RATE;
  if (!S.creator) CR.initCreator(S);
  NE.initLife(S); S.fin ||= { outbox: [], payroll: null }; S.fin.outbox ||= []; S.finSeq ||= 0; S.shopSeq ||= 0;
  if (S.youtube) CR.migrateLegacyYoutube(S, dayNow());
  CT.ensure(S, P); applyIdentity(); AD.ensure(S, P); worldState(); NK.ensure(S); OB.ensure(S); WC.ensure(S); PP.ensure(S); FM.ensure(S); VH.ensure(S); HS.ensure(S); DC.ensure(S, docEnv()); UT.ensure(S); RD.ensure(S); // alamat terstruktur (3D PRD §C1); save lama dimigrasi tanpa mengubah data lain
  S.evSeq = Math.max(S.evSeq || 0, ...(S.activity || []).map(a => a.id || 0)); // save lama: ID dilanjutkan, tidak bentrok
}
/** Periksa kode pemulihan sebelum berpindah akun: hanya diterima bila akun itu ada dan punya karakter (tidak membuat akun baru diam-diam). */
export async function verifyAccount(code) {
  const c = String(code || '').trim();
  if (!VISITOR_RE.test(c)) return { ok: false, error: 'Format kode tidak valid. Kode berbentuk bzv- diikuti huruf/angka.' };
  const r = await api('GET', '/api/state', undefined, { visitor: c });
  if (!r.ok) return { ok: false, error: r.error || 'Server tidak merespons.' };
  if (!r.profile) return { ok: false, error: 'Kode tidak ditemukan: belum ada karakter pada akun itu.' };
  return { ok: true, name: r.profile.name, charId: r.charId };
}
export async function boot({ createCharacter }) {
  let st = await get('/api/state');
  if (!st.ok) throw new Error(st.error || 'Server tidak merespons.');
  if (!st.profile) { st = await createCharacter(st); await newGameFor(st); }
  else if (st.game && st.game.version === VERSION && st.game.charId === st.charId) { S = st.game; P = st.profile; setEdu(st); migrate(); }
  else { await newGameFor(st); }
  await syncEducation();
  start();
  window.addEventListener('pagehide', () => { if (dirty) flush(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && dirty) flush(true); });
  return S;
}

