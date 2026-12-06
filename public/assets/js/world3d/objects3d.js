// Objek interaktif 3D (3D PRD §D2/D3): membangun KONTRAK objek (engine/objects.js) untuk bangunan & warga dari data/engine yang SUDAH ada.
// Tidak ada ekonomi/aksi baru: setiap aksi memanggil fungsi engine yang sama dengan panel 3D dan 2D (NE.homeAction, NE.consume, buy, E.askNpc).
// Dibangun ulang setiap menu dibuka, sehingga stok, harga, jam buka, dan state selalu terbaru.
import * as E from '../engine/core.js';
import * as F from '../engine/finance.js';
import { HOME_ACTIONS } from '../data/needs-rules.js';
import { itemIcon } from './ui3d.js';
import { buyItem, buyTrip, homeMeal, merchantMenu, fxText, GOLD_STEPS } from './services.js';
import { GOLD } from '../data/investment-catalog.js';

const NE = E.NE, rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const SHORT = { minum: 'Minum air', toilet: 'Ke toilet', mandi: 'Mandi sabun', 'mandi-air': 'Mandi air saja', istirahat: 'Istirahat', 'tidur-siang': 'Tidur siang', 'hiburan-rumah': 'Hiburan', baca: 'Baca buku', 'olahraga-rumah': 'Olahraga ringan', 'bersih-rumah': 'Bersih-bersih', 'ngobrol-keluarga': 'Ngobrol keluarga', tanaman: 'Rawat tanaman' };
const GROUP = { luang: ['Waktu luang', 'tv'], makan: ['Makan & minum', 'food'], bersih: ['Kebersihan', 'heart'], istirahat: ['Istirahat', 'bed'] };
const MERCHANTS = { warung: ['warung'], minimarket: ['serbamart'], clinic: ['klinik', 'apotek'] };
const MAX_TOP = 5;
const NK_MEETS = c => E.npcPrivacy(c)[0]?.meets ?? 0;
/** Ringkasan kabar sekitar: cuaca, musim, dan peristiwa aktif di wilayah tempat tinggal. */
function areaNews() {
  const w = E.weatherNow(), ev = E.regionNow() === E.homeRegion() ? E.worldEvents() : [];
  return `${w.label}, ${w.seasonLabel.toLowerCase()}.` + (ev.length ? ' Kabar: ' + ev.slice(0, 2).map(e => e.title).join('; ') + '.' : ' Tidak ada kejadian khusus.');
}
const STRANGER_LINES = {
  default: ['Halo, selamat datang di sini.', 'Cuacanya lumayan ya hari ini.', 'Permisi, mari.', 'Kalau mau jajan, warung biasanya ramai.'],
  pelajar: ['Aku mau ke sekolah, jangan telat ya!', 'Halo! PR-nya banyak banget hari ini.'], pelajarPutri: ['Halo! Aku buru-buru ke sekolah.', 'Hai, kamu baru lewat sini ya?'],
  pedagang: ['Mau beli apa, Kak? Murah-murah.', 'Dagangan masih segar semua.'], petani: ['Habis dari sawah, capek tapi puas.', 'Musimnya lagi bagus untuk tanam.'], lansia: ['Hati-hati di jalan, Nak.', 'Zaman dulu jalanan tidak seramai ini.'],
};
const strangerLine = npc => { const a = STRANGER_LINES[npc.role] || STRANGER_LINES.default; return a[npc.seed % a.length]; };
const REFUSE = ['Wah, kita kan baru kenal. Ngobrol-ngobrol dulu ya.', 'Maaf, aku belum nyaman memberi nomor ke orang yang baru kutemui.', 'Nomor HP? Nanti dulu, kita belum saling kenal.'];

/** Warga yang BUKAN kontak (orang asing): sapa, tanya arah, tanya kabar, dan (ditolak sopan) minta nomor HP. Tidak ada info pribadi/kartu. */
export function strangerObject(npc, d) {
  const near = d.nearest?.(5) || [];
  return { object_id: 'stranger:' + npc.seed, object_type: 'npc', state: E.objectState('stranger:' + npc.seed), animation_set: { idle: 'idle', talk: 'talk' }, title: 'Warga', subtitle: `${npc.role ? npc.role.replace(/([A-Z])/g, ' $1').toLowerCase() : 'penduduk'} · belum kenal`,
    allowed_actions: [
      ui('sapa', 'Sapa', 'wave', () => { const r = E.greetStranger(npc.seed); d.toast(r.fresh ? `"${strangerLine(npc)}"` : 'Orang ini sudah kamu sapa hari ini.'); return { ok: true }; }, { sub: 'Ramah', keep: true }),
      { id: 'grp:arah', label: 'Tanya arah', icon: 'pin', empty: 'Tidak ada tempat terdekat', children: near.map(b => ui('arah:' + b.id, b.name, 'pin', () => { d.goTo(b.id); return { ok: true }; }, { sub: `${b.dist} m` })) },
      ui('kabar', 'Tanya kabar sekitar', 'info', () => { d.toast(areaNews()); return { ok: true }; }, { sub: 'Cuaca & kejadian', keep: true }),
      ui('nomor', 'Minta nomor HP', 'lock', () => { d.toast(REFUSE[npc.seed % REFUSE.length]); return { ok: true }; }, { sub: 'Belum kenal', keep: true }),
    ] };
}
const ui = (id, label, icon, run, extra = {}) => ({ id, label, icon, ui: true, run, ...extra });

function homeActions(d) {
  const eat = F.item('rumah-makan'), age = E.ageYears(), price = age < 18 ? 0 : eat?.price || 0, homeOpen = F.openNow(F.merchant('rumah'));
  const act = a => ({ id: 'home:' + a.id, label: SHORT[a.id] || a.label, duration: a.min, outcome: fxText(a.fx) || 'pemulihan seperti tidur', sub: `${a.min} mnt`, icon: GROUP[a.group]?.[1],
    requires: a.uses ? { check: () => NE.invCount(a.uses) <= 0 ? 'Sabun & sampo habis' : null } : {}, run: () => NE.homeAction(a.id) });
  const snacks = Object.entries(E.S.life.inventory).filter(([, v]) => v.kind === 'konsumsi' && (v.qty ?? 0) > 0)
    .map(([key, v]) => ({ id: 'eat:' + key, label: v.name, sub: `×${v.qty}`, duration: v.min || 5, outcome: fxText(v.fx), icon: itemIcon({ id: key, name: v.name }, 'box'), run: () => NE.consume(key) }));
  const grp = g => HOME_ACTIONS.filter(a => a.group === g).map(act);
  return [
    { id: 'grp:makan', label: GROUP.makan[0], icon: 'food', sub: '', children: [
      ...grp('makan'),
      ...(eat ? [{ id: 'home:makan', label: 'Makan di rumah', icon: 'food', duration: eat.min, cost: price, sub: price ? rp(price) : 'Ditanggung wali', outcome: fxText(eat.fx), requires: { check: () => !homeOpen ? 'Dapur rumah tutup' : null }, run: async () => ({ ok: await homeMeal(d.ctx) }) }] : []),
      { id: 'grp:snack', label: 'Camilan', icon: 'box', empty: 'Inventori kosong', children: snacks }] },
    { id: 'grp:bersih', label: GROUP.bersih[0], icon: 'heart', children: grp('bersih') },
    { id: 'grp:istirahat', label: GROUP.istirahat[0], icon: 'bed', children: grp('istirahat') },
    { id: 'grp:luang', label: GROUP.luang[0], icon: 'tv', children: grp('luang') },
    ui('tas', 'Tas', 'box', () => { d.openService('inv'); return { ok: true }; }, { sub: `${Object.keys(E.S.life.inventory).length} jenis` }),
  ];
}

function merchantActions(b, d) {
  const items = MERCHANTS[b.id].flatMap(mid => { const m = merchantMenu(mid); return m.items.map(it => ({ ...it, m: m.merchant, open: m.open })); });
  const mk = it => ({ id: 'buy:' + it.id, label: it.name, icon: itemIcon(it, it.stock ? 'box' : 'food'), duration: it.min, cost: it.price, sub: rp(it.price), outcome: fxText(it.fx) || (it.stock ? 'masuk inventori' : ''),
    requires: { check: () => !it.open ? `${it.m.name} tutup` : null }, run: async () => ({ ok: await buyItem(it.id, d.ctx) }) });
  const top = items.slice(0, items.length > MAX_TOP ? MAX_TOP - 1 : MAX_TOP).map(mk), rest = items.slice(top.length).map(mk);
  return [...top, ...(rest.length ? [{ id: 'grp:lain', label: 'Lainnya', icon: 'cart', children: rest }] : [])];
}


function goldActions(b, d) {
  const price = E.investPrice('emas', GOLD.id), open = d.isOpen(b), closed = { check: () => open ? null : 'Toko tutup' };
  const buy = GOLD_STEPS.map(g => ({ id: 'gbuy:' + g, label: `Beli ${g} g`, icon: 'gold', cost: Math.round(price * g), sub: rp(price * g), outcome: `+${g} gram emas`, requires: closed, run: () => E.invest('emas', GOLD.id, g) }));
  const sell = E.goldHoldings().map(h => ({ id: 'gsell:' + h.hid, label: `${+h.qty.toFixed(3)} g`, icon: 'gold', sub: '≈ ' + rp(E.investSaleEstimate(h.hid)), outcome: 'jual semua', requires: closed, run: () => E.divest(h.hid) }));
  return [...buy, { id: 'grp:gjual', label: 'Jual emas', icon: 'coin', empty: 'Belum punya emas', children: sell }];
}

function tripActions(d) {
  const here = E.regionNow(), open = d.isOpen({ hours: [5, 22] }), m = F.merchant('busantar');
  return E.regions().filter(r => r.id !== here).map(r => { const tr = E.tripFor(here, r.id), it = tr && F.item(tr.item);
    return { id: 'trip:' + r.id, label: r.wilayah, icon: 'bus', duration: tr?.min, cost: it?.price, sub: it ? `${rp(it.price)} · ${tr.min} mnt` : '', outcome: it ? fxText(it.fx) : '',
      requires: { check: () => !it ? 'Rute belum tersedia' : !open || (m && !F.openNow(m)) ? 'Terminal tutup (05:00–22:00)' : NE.blockedReason() || NE.overlapReason(tr.min) }, run: async () => ({ ok: await buyTrip(r.id, d.ctx) }) }; }).concat(driveActions(here));
}
function driveActions(here) {
  const V = E.vehicles(); if (!V.owned.length) return [];
  return [{ id: 'drive', label: 'Setir sendiri', icon: 'bus', sub: `${V.owned.length} kendaraan`, children: V.owned.flatMap(x => { const t = E.VH.VEHICLES[x.type];
    return E.regions().filter(r => r.id !== here).map(r => { const km = E.VH.intercityKm(here, r.id), need = km / (t.kmpl * E.VH.FUEL[x.fuelType].eff);
      return ui('drive:' + x.id + ':' + r.id, `${t.name} → ${r.wilayah}`, 'bus', () => E.driveIntercity(x.id, r.id), { sub: `${km} km · BBM ${Math.ceil(need * 10) / 10} L`,
        requires: { check: () => x.oos > E.dayNow() ? 'Kendaraan di bengkel' : !E.VH.simValid(V, E.VH.KINDS[t.kind].sim, E.dayNow()) ? `Butuh SIM ${E.VH.KINDS[t.kind].sim}` : x.fuel + 1e-9 < need ? 'BBM kurang' : NE.blockedReason() } }); }); }) }];
}

function parkActions() {
  const run = id => () => E.parkDo(id), w = E.worshipNow(), f = E.faithNow();
  return [...E.PARK_ACTIONS.map(a => ({ id: 'park:' + a.id, label: a.label, icon: 'tree', duration: a.min, outcome: fxText(a.fx), sub: `${a.min} mnt`, run: run(a.id) })),
    { id: 'park:ibadah', label: w ? w.label : 'Ibadah', icon: 'heart', duration: w ? w.min : 0, outcome: w ? fxText(w.fx) : '', sub: w ? `${f.place} · ${w.min} mnt` : '', requires: { check: () => w ? null : 'Pilih agama di Profil' }, run: run('ibadah') }];
}

/** Kontrak objek bangunan. object_id = "building:<id>". */
export function buildingObject(b, d) {
  const a = E.addressOfBuilding(b.id), open = d.isOpen(b), acts = [];
  if (b.id === 'home' && !b.away) acts.push(...homeActions(d)); else if (b.id === 'terminal') acts.push(...tripActions(d)); else if (MERCHANTS[b.id]) acts.push(...merchantActions(b, d)); else if (b.id === 'goldshop') acts.push(...goldActions(b, d)); else if (b.id === 'park') acts.push(...parkActions());
  for (const ev of (E.regionNow() === E.homeRegion() ? E.worldEventsAt(b.id) : [])) acts.push({ id: 'ev:' + ev.id, label: ev.title, icon: 'calendar', sub: ev.status === 'berkembang' ? 'Memburuk!' : 'Baru', children: ev.options.map(o => ui('evr:' + ev.id + ':' + o.id, o.label, 'calendar', () => E.respondEvent(ev.id, o.id), { duration: o.min, outcome: fxText(o.fx), sub: `${o.min} mnt` })) });
  acts.push(ui('panel', b.soon ? 'Info' : 'Panel lengkap', 'grid2d', () => { d.openPanel(b); return { ok: true }; }, { sub: b.soon ? 'Belum aktif' : open ? '' : 'Sedang tutup' }));
  if (a) acts.push(ui('alamat', 'Alamat', 'pin', () => { d.toast(a.text); return { ok: true }; }, { sub: `${a.jalan.replace('Jl. ', '')} ${a.nomor}`, keep: true }));
  return { object_id: 'building:' + b.id, object_type: 'building', state: E.objectState('building:' + b.id), animation_set: { enter: 'door', idle: 'idle' }, allowed_actions: acts, title: b.name, subtitle: b.soon ? 'Belum aktif' : open ? 'Buka' : 'Tutup' };
}

/** Kontrak objek warga (kontak relasi). object_id = "npc:<contactId>". */
export function npcObject(npc, c, d) {
  const rows = E.npcPrivacy(c), ask = rows.map(r => r.open
    ? ui('ask:' + r.key, r.label, 'info', () => { d.toast(`${r.label}: ${r.value}`); return { ok: true }; }, { sub: r.value, keep: true })
    : ui('ask:' + r.key, r.label, 'lock', () => { const x = E.askNpc(c, r.key); d.toast(x.message || x.error); return { ok: true }; }, { sub: 'Tanyakan', keep: true, requires: { check: () => r.canAsk ? null : 'Tunggu dulu' } }));
  return { object_id: 'npc:' + c.id, object_type: 'npc', state: E.objectState('npc:' + c.id), animation_set: { idle: 'idle', talk: 'talk' }, title: c.name, subtitle: `${c.catLabel || ''}${c.job ? ' · ' + c.job : ''}`,
    allowed_actions: [
      ui('greet', 'Sapa', 'wave', () => { const m = E.meetNpc(c); d.toast(m.fresh ? `Kamu menyapa ${c.name}. (${m.count} hari bertemu)` : `${c.name} tersenyum — kalian sudah saling sapa hari ini.`); return { ok: true }; }, { sub: `${NK_MEETS(c)} hari bertemu`, keep: true }),
      ui('talk', 'Ngobrol', 'send', () => { E.meetNpc(c); d.openNpc(npc, 'chat'); return { ok: true }; }, { sub: 'Chat' }),
      ui('kabar', 'Tanya kabar sekitar', 'info', () => { d.toast(areaNews()); return { ok: true }; }, { sub: 'Cuaca & kejadian', keep: true }),
      ui('card', 'Kartu', 'user', () => { d.openNpc(npc, 'profile'); return { ok: true }; }, { sub: `Percaya ${c.trust ?? '—'}` }),
      { id: 'grp:ask', label: 'Tanya info', icon: 'search', children: ask },
    ] };
}
