// Siklus waktu & dunia (3D PRD SkillPack §C4): cuaca + musim (deterministik dari seed & kalender), dan event dunia dengan
// pemicu, waktu, lokasi, status, dampak, opsi respons, riwayat. Event yang diabaikan TETAP berkembang dan berkonsekuensi,
// walau pemain tidak membuka 3D (diproses per hari oleh sync(), dipanggil saat pergantian hari — simulasi ringan off-screen).
// Modul MURNI: tanpa DOM/THREE/server; dampak memakai efek kebutuhan & aktivitas Core yang sudah ada (tidak ada ekonomi baru).
import { hrand } from './rng.js';
import * as CAL from './calendar.js';

// ——— Musim & cuaca ———
export const SEASONS = Object.freeze({ hujan: { label: 'Musim hujan', rainP: 0.5 }, kemarau: { label: 'Musim kemarau', rainP: 0.1 } });
/** Iklim tropis dua musim: hujan = bulan 11–4, kemarau = bulan 5–10 (kalender game 12 bulan). */
export const seasonOf = day => { const m = CAL.monthOf(day); return m >= 5 && m <= 10 ? 'kemarau' : 'hujan'; };
const WX = { cerah: 'Cerah', berawan: 'Berawan', hujan: 'Hujan', 'hujan-lebat': 'Hujan lebat' };

/** Rencana cuaca satu hari (prakiraan): jenis, jendela jam hujan. Murni dari (seed, hari). */
export function planOf(seed, day) {
  const sea = seasonOf(day), p = SEASONS[sea].rainP, r = hrand(seed, 'wx', day);
  const kind = r < p * 0.25 ? 'hujan-lebat' : r < p ? 'hujan' : r < p + 0.3 ? 'berawan' : 'cerah';
  const rainy = kind === 'hujan' || kind === 'hujan-lebat', start = 12 + Math.floor(hrand(seed, 'wxs', day) * 6), len = (kind === 'hujan-lebat' ? 3 : 2) + Math.floor(hrand(seed, 'wxl', day) * 3);
  return { kind, season: sea, rainy, window: rainy ? [start, Math.min(24, start + len)] : null };
}
/** Cuaca pada jam tertentu (0–24, boleh pecahan). Hujan hanya di dalam jendelanya; di luar itu berawan. */
export function weatherAt(seed, day, hour = 12) {
  const pl = planOf(seed, day), raining = pl.rainy && hour >= pl.window[0] && hour < pl.window[1], heavy = pl.kind === 'hujan-lebat';
  const id = raining ? pl.kind : pl.rainy ? 'berawan' : pl.kind;
  return { id, label: WX[id], forecast: pl.kind, forecastLabel: WX[pl.kind], season: pl.season, seasonLabel: SEASONS[pl.season].label, rain: raining, heavy: raining && heavy, intensity: raining ? (heavy ? 1 : 0.55) : 0, window: pl.window,
    effects: { speed: raining ? (heavy ? 0.82 : 0.92) : 1 } }; // dampak nyata: berjalan lebih lambat saat hujan (dipakai dunia 3D)
}


// ——— Dampak cuaca ke ekonomi & perjalanan (3D PRD §C4: "cuaca … memengaruhi aktivitas serta ekonomi") ———
/** Faktor permintaan saat hujan per sektor bisnis (pejalan kaki berkurang). Sektor lain (mis. E-commerce, Logistik, B2B) tidak terpengaruh. */
export const RAIN_DEMAND = Object.freeze({ 'F&B': { hujan: 0.9, 'hujan-lebat': 0.8 }, Ritel: { hujan: 0.92, 'hujan-lebat': 0.82 }, Jasa: { hujan: 0.95, 'hujan-lebat': 0.88 }, Otomotif: { hujan: 0.95, 'hujan-lebat': 0.9 }, Fashion: { hujan: 0.93, 'hujan-lebat': 0.85 } });
const RAIN_WEIGHT = 0.35; // hujan turun ±3,5 jam dari ±10 jam buka → dampak sehari = 35% dari faktor penuh
/** Faktor permintaan untuk satu hari (rencana cuaca planOf). 1 = tanpa dampak. */
export const demandFactor = (sector, plan) => { const f = plan?.rainy ? RAIN_DEMAND[sector]?.[plan.kind] : null; return f == null ? 1 : 1 - (1 - f) * RAIN_WEIGHT; };
/** Nilai harapan faktor permintaan dalam setahun (untuk simulasi kelayakan, supaya asumsinya sama dengan simulasi harian). */
export const expectedDemandFactor = sector => { const t = RAIN_DEMAND[sector]; if (!t) return 1; let e = 0, n = 0; for (const k of Object.keys(SEASONS)) { const p = SEASONS[k].rainP; e += (1 - p) + p * 0.75 * (1 - (1 - t.hujan) * RAIN_WEIGHT) + p * 0.25 * (1 - (1 - t['hujan-lebat']) * RAIN_WEIGHT); n++; } return e / n; };
/** Hujan lebat menunda kiriman pemasok satu hari (logistik). */
export const supplyDelay = plan => plan?.kind === 'hujan-lebat' ? 1 : 0;
/** Biaya kebutuhan karena kehujanan saat perjalanan harian (jalan/sepeda/menunggu bus); ojek & lainnya tertutup. null = tidak ada. */
export const COMMUTE_RAIN = Object.freeze({ jalan: { energy: -2, hygiene: -5, mood: -3 }, sepeda: { energy: -3, hygiene: -6, mood: -3 }, motor: { energy: -3, hygiene: -5, mood: -4 }, bus: { hygiene: -2, mood: -1 } });
export function commuteExposure(mode, wx) {
  const b = wx?.rain ? COMMUTE_RAIN[mode] : null; if (!b) return null; const k = wx.heavy ? 1.5 : 1, out = {};
  for (const [key, v] of Object.entries(b)) out[key] = Math.round(v * k * 10) / 10; return out;
}

// ——— Event dunia ———
const O = (id, label, min, fx, note) => ({ id, label, min, fx, note });
/** Templat event. when(day, plan, seed) = pemicu; grow = hari sampai berkembang (null = tidak); expire = hari sampai diabaikan. */
export const TEMPLATES = Object.freeze([
  { id: 'kerja-bakti', title: 'Kerja bakti di Balai Desa', loc: 'balai', sec: 8 * 3600, trigger: 'Minggu pertama tiap bulan', when: (d) => CAL.weekdayOf(d) === 0 && CAL.dateOfMonth(d) <= 7, grow: null, expire: 1,
    options: [O('ikut', 'Ikut kerja bakti', 120, { energy: -10, hygiene: -8, mood: 4, stress: -2 }, 'Capek, tapi warga senang.')], onIgnore: { fx: { mood: -2 }, text: 'Warga menyayangkan kamu tidak ikut kerja bakti.' } },
  { id: 'banjir-kecil', title: 'Genangan air di rumah', loc: 'home', sec: 15 * 3600, trigger: 'Hari hujan lebat', when: (d, pl) => pl.kind === 'hujan-lebat', grow: 1, expire: 3,
    options: [O('bersihkan', 'Bersihkan genangan', 60, { energy: -8, hygiene: -12, mood: 1 }, 'Rumah kering lagi.')],
    onGrow: { fx: { hygiene: -6, mood: -2 }, text: 'Genangan di rumah makin kotor dan berbau.' }, onIgnore: { fx: { hygiene: -10, mood: -4, stress: 5, health: -2 }, text: 'Genangan dibiarkan berhari-hari; rumah lembap dan kamu stres.' } },
  { id: 'listrik-padam', title: 'Listrik padam', loc: 'home', sec: 18 * 3600, trigger: 'Acak (±1 tiap 25 hari)', when: (d, pl, seed) => hrand(seed, 'wev-padam', d) < 0.04, grow: null, expire: 1,
    options: [O('istirahat', 'Istirahat dengan lampu darurat', 60, { energy: 3, stress: -1 }, 'Gelap-gelapan, tapi tenang.')], onIgnore: { fx: { mood: -2, stress: 3 }, text: 'Malam gelap tanpa listrik membuatmu gelisah.' } },
  { id: 'pasar-kaget', title: 'Pasar kaget di Toko Lokal', loc: 'minimarket', sec: 9 * 3600, trigger: 'Tanggal 15 tiap bulan', when: d => CAL.dateOfMonth(d) === 15, grow: null, expire: 1,
    options: [O('jalan', 'Jalan-jalan ke pasar kaget', 45, { mood: 5, energy: -3 }, 'Seru lihat lapak dadakan.')], onIgnore: { fx: {}, text: 'Pasar kaget berlalu begitu saja.' } },
]);
export const tpl = id => TEMPLATES.find(t => t.id === id) || null;
const MAX_CATCHUP = 60, KEEP_CLOSED = 30;

/** Pastikan S.wevents ada (save lama dimigrasi tanpa tabel baru). */
export function ensure(S) { const w = S.wevents ||= { seq: 0, last: null, items: [] }; if (!Array.isArray(w.items)) w.items = []; return w; }
const hist = (it, day, status, text) => it.history.push({ day, status, text });

function spawn(S, seed, day, env) {
  const w = ensure(S), pl = planOf(seed, day);
  for (const t of TEMPLATES) {
    if (!t.when(day, pl, seed) || w.items.some(i => i.tpl === t.id && i.day === day)) continue;
    const it = { id: 'WE-' + String(++w.seq).padStart(4, '0'), tpl: t.id, day, sec: t.sec, loc: t.loc, status: 'baru', stage: 1, history: [] };
    hist(it, day, 'baru', `${t.title} (${t.trigger}).`); w.items.push(it);
    env.log?.(`Peristiwa: ${t.title}.`, { src: 'worldevent', loc: t.loc, data: { event: it.id, tpl: t.id, status: 'baru' } });
  }
}
function progress(S, day, env) {
  for (const it of ensure(S).items) {
    if (it.status !== 'baru' && it.status !== 'berkembang') continue;
    const t = tpl(it.tpl); if (!t) continue; const age = day - it.day;
    if (age >= t.expire) { // diabaikan: konsekuensi berlaku, peristiwa ditutup
      it.status = 'diabaikan'; it.closedDay = day; const im = t.onIgnore; if (im?.fx && Object.keys(im.fx).length) env.applyFx?.(im.fx);
      hist(it, day, 'diabaikan', im?.text || 'Diabaikan.'); env.log?.(`Diabaikan: ${t.title}. ${im?.text || ''}`.trim(), { src: 'worldevent', loc: it.loc, data: { event: it.id, tpl: t.id, status: 'diabaikan' } });
    } else if (it.status === 'baru' && t.grow != null && age >= t.grow) { // belum ditangani → berkembang (dampak bertahap)
      it.status = 'berkembang'; it.stage = 2; if (t.onGrow?.fx) env.applyFx?.(t.onGrow.fx);
      hist(it, day, 'berkembang', t.onGrow?.text || 'Makin berkembang.'); env.log?.(`Berkembang: ${t.title}. ${t.onGrow?.text || ''}`.trim(), { src: 'worldevent', loc: it.loc, data: { event: it.id, tpl: t.id, status: 'berkembang' } });
    }
  }
}
/**
 * Proses hari (last+1 … today) berurutan: kembangkan/tutup event lama, lalu munculkan event hari itu. Idempoten (aman dipanggil berulang).
 * env: { applyFx(fx), log(text, meta) }. Save lama: hanya memproses hari ini (tidak mengarang masa lalu).
 */
export function sync(S, seed, today, env = {}) {
  const w = ensure(S); if (w.last == null) w.last = today - 1;
  let from = w.last + 1; if (today - from + 1 > MAX_CATCHUP) from = today - MAX_CATCHUP + 1;
  for (let d = from; d <= today; d++) { progress(S, d, env); spawn(S, seed, d, env); }
  if (today > w.last) w.last = today;
  const closed = w.items.filter(i => i.status === 'selesai' || i.status === 'diabaikan'); // batasi riwayat
  if (closed.length > KEEP_CLOSED) { const drop = new Set(closed.slice(0, closed.length - KEEP_CLOSED).map(i => i.id)); w.items = w.items.filter(i => !drop.has(i.id)); }
  return w;
}
const view = it => { const t = tpl(it.tpl); return { ...it, title: t?.title || it.tpl, trigger: t?.trigger, options: (t?.options || []).map(({ id, label, min, fx, note }) => ({ id, label, min, fx, note })), open: it.status === 'baru' || it.status === 'berkembang' }; };
export const active = S => ensure(S).items.filter(i => i.status === 'baru' || i.status === 'berkembang').map(view);
export const at = (S, loc) => active(S).filter(i => i.loc === loc);
export const history = S => ensure(S).items.filter(i => i.status === 'selesai' || i.status === 'diabaikan').map(view).reverse();
export const get = (S, id) => { const it = ensure(S).items.find(i => i.id === id); return it ? view(it) : null; };

/** Tanggapi event: jalankan opsi lewat env.start (aktivitas Core). Berhasil → status selesai + riwayat. */
export function respond(S, id, optId, env = {}, day = 0) {
  const it = ensure(S).items.find(i => i.id === id); if (!it) return { ok: false, error: 'Peristiwa tidak ditemukan.' };
  if (it.status !== 'baru' && it.status !== 'berkembang') return { ok: false, error: 'Peristiwa ini sudah berakhir.' };
  const t = tpl(it.tpl), o = t?.options.find(x => x.id === optId); if (!o) return { ok: false, error: 'Pilihan tidak dikenal.' };
  const r = env.start ? env.start({ kind: 'event', label: o.label, min: o.min, fx: o.fx }) : { ok: true };
  if (!r || r.ok === false) return r || { ok: false, error: 'Gagal.' };
  it.status = 'selesai'; it.closedDay = day; it.resolved = o.id; hist(it, day, 'selesai', `${o.label}. ${o.note || ''}`.trim());
  env.log?.(`Ditangani: ${t.title} — ${o.label}.`, { src: 'worldevent', loc: it.loc, data: { event: it.id, tpl: t.id, status: 'selesai', option: o.id } });
  return { ok: true, msg: r.msg || o.note || 'Selesai.' };
}
