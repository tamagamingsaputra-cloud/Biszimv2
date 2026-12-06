// Privasi kartu NPC (keputusan pemilik 15 Nov 2026): nomor HP, alamat, agama, dan keuangan TERTUTUP di kartu NPC,
// lalu terbuka bila (a) pemain menanyakannya dan NPC mau (kepercayaan/kedekatan cukup, dipengaruhi kepribadian), atau
// (b) hubungan sudah dekat (teman dekat/sahabat/keluarga/pasangan). Tidak ada tabel baru: S.npcInfo (data NPC yang dibangkitkan, stabil)
// dan S.npcKnow (apa yang sudah dibuka pemain) ikut blob save. Nomor/alamat/agama NPC dibangkitkan DETERMINISTIK & FIKTIF.
// Catatan jujur: server tetap mengirim kolom `finance`; ini penyembunyian tampilan permainan, bukan keamanan data.
import * as AD from './address.js';
import * as CT from './contact.js';

export const FIELDS = {
  // meets = berapa HARI BERBEDA kamu sudah menyapa/ngobrol dengannya sebelum pertanyaan ini pantas diajukan (orang tidak memberi nomor HP pada pertemuan pertama)
  phone:    { label: 'Nomor HP',  need: { trust: 50, close: 45 }, meets: 3 },
  address:  { label: 'Alamat',    need: { trust: 55, close: 50 }, meets: 4 },
  religion: { label: 'Agama',     need: { trust: 30, close: 25 }, meets: 2 },
  finance:  { label: 'Keuangan',  need: { trust: 70, close: 60 }, meets: 6 },
};
export const KEYS = Object.keys(FIELDS);
// kategori hubungan yang otomatis membuka info (berteman dekat dll.). Keuangan hanya untuk hubungan paling dekat.
export const AUTO = { close_friend: ['phone', 'address', 'religion'], best_friend: KEYS, family: KEYS, romantic: KEYS };
// kepribadian (id dari server/relation.cjs PERS): tertutup = ambang lebih tinggi, terbuka = lebih rendah
export const PERS_MOD = { pendiam: 10, hati_hati: 10, mandiri: 8, profesional: 8, hemat: 5, ramah: -8, mudah_percaya: -8, penolong: -5, humoris: -5, dermawan: -3 };
export const RELIGIONS = [['Islam', 70], ['Kristen', 10], ['Katolik', 8], ['Hindu', 5], ['Buddha', 5], ['Konghucu', 2]]; // bobot sementara; sistem agama penuh = backlog E3
const COOLDOWN_DAYS = 1, REASK_GAIN = 5;

const h = (s, k) => { let x = 2166136261 >>> 0; for (const c of `${s}|${k}`) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
export function ensure(S) { S.npcInfo ||= { next: 0, byId: {} }; S.npcKnow ||= {}; return S; }

/** Data pribadi NPC dibangkitkan sekali, lalu disimpan (stabil walau kontak bertambah). Unik: alamat per nomor urut, nomor HP bebas bentrok. */
export function info(S, P, id) {
  ensure(S); const reg = S.npcInfo; if (reg.byId[id]) return reg.byId[id];
  const seed = P?.seed ?? 0, n = reg.next++, taken = [CT.ensure(S, P).phone, ...Object.values(reg.byId).map(x => x.phone)];
  let r = h(seed, 'rel:' + id) % 100, religion = RELIGIONS[0][0]; for (const [name, w] of RELIGIONS) { if (r < w) { religion = name; break; } r -= w; }
  return reg.byId[id] = { n, phone: CT.phoneFor(seed, 'npc:' + id, taken), religion };
}
const need = (c, f) => { const b = FIELDS[f].need, m = PERS_MOD[c.pers] || 0; return { trust: Math.max(0, b.trust + m), close: Math.max(0, b.close + m) }; };
const know = (S, id) => { const k = (ensure(S).npcKnow[id] ||= { open: {}, asked: {} }); k.meets ||= []; return k; };
/** Catat pertemuan (sapa/ngobrol) — dihitung sekali per hari. Mengembalikan jumlah hari berbeda yang sudah bertemu. */
export function meet(S, id, day = 0) { const k = know(S, id); const fresh = !k.meets.includes(day); if (fresh) { k.meets.push(day); if (k.meets.length > 30) k.meets.shift(); } return { fresh, count: k.meets.length }; }
export const meets = (S, id) => know(S, id).meets.length;

/** Status satu field untuk satu kontak. */
export function status(S, c, f, day = 0) {
  const k = know(S, c.id), nd = need(c, f), auto = (AUTO[c.cat] || []).includes(f);
  if (auto) return { open: true, how: 'dekat', need: nd, canAsk: false };
  if (k.open[f]) return { open: true, how: 'tanya', need: nd, canAsk: false };
  const last = k.asked[f], waited = !last || day - last.day >= COOLDOWN_DAYS || c.trust - last.trust >= REASK_GAIN || c.close - last.close >= REASK_GAIN;
  return { open: false, how: null, need: nd, canAsk: waited, wait: !waited };
}

/** Pemain menanyakan sebuah field. NPC mau bila kepercayaan DAN kedekatan memenuhi ambang (dipengaruhi kepribadian). */
export function ask(S, P, c, f, day = 0) {
  if (!FIELDS[f]) return { ok: false, error: 'Info tidak dikenal.' };
  const st = status(S, c, f, day); if (st.open) return { ok: true, granted: true, already: true, message: 'Kamu sudah tahu ini.' };
  if (!st.canAsk) return { ok: true, granted: false, message: `${c.name} masih merasa tidak enak soal ini. Coba tanyakan lagi nanti, atau dekati dulu.` };
  const k = know(S, c.id), mt = FIELDS[f].meets || 0;
  if (meets(S, c.id) < mt) return { ok: true, granted: false, message: `${c.name} baru kenal denganmu — "ngobrol dulu beberapa kali ya." (sudah ${meets(S, c.id)}/${mt} hari bertemu)` };
  if (c.trust >= st.need.trust && c.close >= st.need.close) {
    k.open[f] = { how: 'tanya', day }; delete k.asked[f];
    return { ok: true, granted: true, message: `${c.name} bersedia memberi tahu ${FIELDS[f].label.toLowerCase()}.` };
  }
  k.asked[f] = { day, trust: c.trust, close: c.close };
  const why = c.trust < st.need.trust ? 'belum cukup percaya' : 'belum cukup dekat';
  return { ok: true, granted: false, message: `${c.name} ${why} untuk membagikan ${FIELDS[f].label.toLowerCase()}.` };
}

const fvalue = (S, P, c, f) => {
  if (f === 'finance') return c.finance ? ({ tipis: 'Tipis', cukup: 'Cukup', longgar: 'Longgar' }[c.finance] || c.finance) : '—';
  const i = info(S, P, c.id); return f === 'phone' ? i.phone : f === 'religion' ? i.religion : AD.ofResident(i.n, P).text;
};
/** Baris tampilan untuk kartu NPC: nilai hanya ada bila terbuka. */
export const view = (S, P, c, day = 0) => KEYS.map(f => { const st = status(S, c, f, day); return { key: f, label: FIELDS[f].label, open: st.open, how: st.how, canAsk: st.canAsk, wait: !!st.wait, meets: meets(S, c.id), needMeets: FIELDS[f].meets || 0, value: st.open ? fvalue(S, P, c, f) : null }; });
