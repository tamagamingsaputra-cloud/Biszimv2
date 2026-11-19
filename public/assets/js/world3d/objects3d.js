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
const SHORT = { minum: 'Minum air', toilet: 'Ke toilet', mandi: 'Mandi sabun', 'mandi-air': 'Mandi air saja', istirahat: 'Istirahat', 'tidur-siang': 'Tidur siang', 'hiburan-rumah': 'Hiburan' };
const GROUP = { makan: ['Makan & minum', 'food'], bersih: ['Kebersihan', 'heart'], istirahat: ['Istirahat', 'bed'] };
const MERCHANTS = { warung: ['warung'], minimarket: ['serbamart'], clinic: ['klinik', 'apotek'] };
const MAX_TOP = 5;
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
      requires: { check: () => !it ? 'Rute belum tersedia' : !open || (m && !F.openNow(m)) ? 'Terminal tutup (05:00–22:00)' : NE.blockedReason() || NE.overlapReason(tr.min) }, run: async () => ({ ok: await buyTrip(r.id, d.ctx) }) }; });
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
      ui('talk', 'Ngobrol', 'send', () => { d.openNpc(npc, 'chat'); return { ok: true }; }, { sub: 'Chat' }),
      ui('card', 'Kartu', 'user', () => { d.openNpc(npc, 'profile'); return { ok: true }; }, { sub: `Percaya ${c.trust ?? '—'}` }),
      { id: 'grp:ask', label: 'Tanya info', icon: 'search', children: ask },
    ] };
}
