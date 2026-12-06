// LAYANAN 3D MANDIRI — panel native di dalam dunia 3D (tanpa pindah ke halaman 2D).
// Tidak ada logika/ekonomi baru: semua aksi memanggil engine yang SAMA dengan 2D (needs.js, finance.js, checkout.js).
import * as E from '../engine/core.js';
import * as F from '../engine/finance.js';
import { HOME_ACTIONS } from '../data/needs-rules.js';
import { openCheckout } from '../ui/checkout.js';
import * as CAL from '../engine/calendar.js';
import * as AG from '../engine/agenda.js';
import { post } from '../ui/api.js';
import * as SL from '../engine/seller.js';
import * as MP from '../engine/mp.js';
import { openMpCheckout } from '../ui/mp-checkout.js';
import { esc, ic } from './ui3d.js';
import * as PF from '../engine/npcprofile.js';
import { GOLD } from '../data/investment-catalog.js';
import { BY_ID, isOpen as bOpen } from './city.js';
import { addrFieldsHtml, defaultAddrText, joinAddr, streetsOf } from '../ui/gameaddr.js';

const NE = E.NE;
const rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const fxText = fx => Object.entries(fx || {}).filter(([, v]) => v).map(([k, v]) => `${NE.needDef(k)?.short || k} ${v > 0 ? '+' : ''}${v}`).join(' · ');
const why = (min = 0) => NE.blockedReason() || (min ? NE.overlapReason(min) : null);
const btn = (attrs, label, reason, primary) => reason
  ? `<button class="k-btn" disabled title="${esc(reason)}">${label}</button><small class="k-why">${esc(reason)}</small>`
  : `<button class="k-btn${primary ? ' pri' : ''}" ${attrs}>${label}</button>`;
const row = (title, sub, right) => `<div class="k-li k-row3"><span><b>${esc(title)}</b><small>${esc(sub)}</small></span><span class="k-rt">${right}</span></div>`;

function activityHtml() {
  const a = NE.activityProgress(); if (!a) return '';
  return `<div class="k-note" role="status"><b>Sedang: ${esc(a.label)}</b> — ${Math.round(a.pct * 100)}% · sisa ${Math.ceil(a.leftSec / 60)} menit game</div>`;
}
function merchantItems(mid, filter) {
  const m = F.merchant(mid); if (!m || !F.CAT) return `<p class="k-note">Katalog belum termuat. Periksa koneksi lalu buka lagi.</p>`;
  const open = F.openNow(m), travel = m.travelMin || 0;
  const items = F.CAT.ITEMS.filter(i => i.merchant === mid && (!filter || filter(i)));
  return `<div class="k-sec">${esc(m.name)} · ${open ? 'Buka' : 'Tutup'} (${esc(F.hoursText(m))})</div>` + items.map(it => {
    const total = (it.min || 0) + (it.stock || it.delivery || it.ship ? 0 : travel * 2);
    const reason = !open ? `${m.name} tutup.` : why(total);
    const sub = `${it.stock ? 'Masuk inventori' : it.ship ? `Dikirim ${it.ship[0]}–${it.ship[1]} hari` : `${total} menit`}${fxText(it.fx) ? ' · ' + fxText(it.fx) : ''}`;
    return row(it.name, sub, `<b>${rp(it.price)}</b>${btn(`data-buy="${esc(it.id)}"`, 'Beli', reason)}`);
  }).join('');
}
async function buy(id, ctx) {
  const it = F.item(id), m = it && F.merchant(it.merchant); if (!it || !m) { ctx.toast('Barang tidak ditemukan.'); return; }
  const travel = m.travelMin || 0; let done = false;
  await openCheckout({ merchant: m.id, items: [{ id, qty: 1 }], title: `${m.name} — ${it.name}`, onSuccess: r => {
    done = true;
    if (r.order) { ctx.toast('Pesanan dibuat.'); return; }
    if (it.stock) { NE.addInventory(it, 1); E.save(); ctx.toast(`${it.name} masuk inventori.`); return; }
    const res = NE.start({ kind: 'beli', label: `${it.name} di ${m.name}`, min: (it.min || 0) + travel * 2, fx: it.fx, source: r.txn?.id });
    if (res.ok) ctx.toast(res.msg);
  } });
  return done;
}
/** Tiket bus antarwilayah (katalog server: merchant 'busantar'). Perjalanan dimulai SETELAH checkout sukses; tidak ada tiket ganda karena Core menolak perjalanan kedua. */
export async function buyTrip(to, ctx) {
  const tr = E.tripFor(E.regionNow(), to), it = tr && F.item(tr.item); if (!tr || !it) { ctx.toast('Rute belum tersedia. Periksa koneksi lalu coba lagi.'); return false; }
  const blocked = why(tr.min); if (blocked) { ctx.toast(blocked); return false; }
  let ok = false; await openCheckout({ merchant: 'busantar', items: [{ id: it.id, qty: 1 }], title: `Tiket ke ${E.regionInfo(to).wilayah}`, onSuccess: r => { const res = E.beginTravel(to, { source: r.txn?.id }); ok = res.ok; ctx.res(res); } });
  return ok;
}
/** Dipakai juga oleh menu gelembung 3D (objek rumah/toko): beli satu barang lewat checkout yang sama. Mengembalikan true bila selesai dibayar. */
export const buyItem = buy;
/** Makan di rumah (anak: ditanggung wali; dewasa: lewat checkout rumah). Mengembalikan true bila aktivitas dimulai. */
export async function homeMeal(ctx) {
  const it = F.item('rumah-makan'); if (!it) return false;
  if (E.ageYears() < 18) { const r = NE.start({ kind: 'makan', label: 'Makan di rumah', min: it.min, fx: it.fx }); ctx.res(r); return r.ok; }
  let ok = false; await openCheckout({ merchant: 'rumah', items: [{ id: 'rumah-makan', qty: 1 }], title: 'Makan di rumah', onSuccess: () => { const r = NE.start({ kind: 'makan', label: 'Makan di rumah', min: it.min, fx: it.fx }); ok = r.ok; ctx.res(r); } });
  return ok;
}
/** Barang dagangan satu merchant (untuk gelembung pilihan): id, nama, harga, menit total, efek. */
export function merchantMenu(mid) {
  const m = F.merchant(mid); if (!m || !F.CAT) return { merchant: null, items: [] };
  const open = F.openNow(m), travel = m.travelMin || 0;
  return { merchant: m, open, items: F.CAT.ITEMS.filter(i => i.merchant === mid).map(it => ({ id: it.id, name: it.name, price: it.price, min: (it.min || 0) + (it.stock || it.delivery || it.ship ? 0 : travel * 2), fx: it.fx, stock: !!it.stock, ship: it.ship })) };
}
export { fxText };
const needsHtml = keys => keys.map(k => { const d = NE.needDef(k); if (!d) return ''; const v = Math.round(NE.value(k)), lv = NE.level(k); return `<div class="k-need"><span>${esc(d.label)}</span><div class="k-bar"><i class="${lv}" style="width:${Math.max(0, Math.min(100, v))}%"></i></div><b>${v}</b></div>`; }).join('');
const invHtml = filter => { const inv = Object.entries(E.S.life.inventory).filter(([, v]) => !filter || filter(v)); return inv.length ? inv.map(([key, v]) => row(v.name, `Jumlah ${v.uses ?? v.qty}`, v.kind === 'konsumsi' ? btn(`data-eat="${esc(key)}"`, 'Pakai', why(v.min || 5)) : '')).join('') : `<p class="k-note">Inventori kosong untuk kategori ini.</p>`; };

// ——— Hunian & interior (Poin 10): memakai Core yang sama dengan halaman housing.html ———
const HSC = E.HS;
function housingHtml() {
  const h = E.housing(), u = E.housingLive(), d = E.dayNow(); if (!u) return `<div class="k-sec">Hunian</div><p class="k-note">Kamu tinggal di rumah keluarga (gratis; tanpa renovasi/interior). Sewa atau beli hunian di Bursa & Properti.</p>`;
  const t = HSC.TYPES[u.typeId], rooms = Object.entries(HSC.ROOMS).map(([k, r]) => { const l = u.reno[k] || 0, nx = HSC.RENO[l]; const cost = nx ? Math.round(Math.max(u.paid, t.price * 0.5) * nx.cost / 10000) * 10000 : 0;
    return row(`${r.label}: ${l ? HSC.RENO[l - 1].label : 'Standar'}`, nx ? `Renovasi → ${nx.label} · +${Math.round(nx.bonus * 100)}% efek · ${rp(cost)}` : 'Tingkat tertinggi', u.tenure === 'milik' && nx ? btn(`data-hreno="${u.id}:${k}"`, 'Renovasi', why(240)) : ''); }).join('');
  const furn = Object.values(HSC.FURN).map(f => row(f.name, `${HSC.ROOMS[f.room].label} · +${Math.round(f.bonus * 100)}% · ${rp(f.price)}`, u.furn.includes(f.id) ? '<span class="k-chip">Terpasang</span>' : btn(`data-hfurn="${u.id}:${f.id}"`, 'Pasang', why(60)))).join('');
  return `<div class="k-sec">Hunian: ${esc(t.name)} (${u.tenure === 'milik' ? 'milik' : 'sewa'})</div><p class="k-note">Kondisi ${Math.round(u.cond)}% · ${u.tenure === 'milik' ? 'nilai ' + rp(HSC.valueOf(u, d)) : 'sewa ' + rp(u.rent) + '/bln'}. Interior & renovasi menambah efek aksi rumah (maks +${Math.round(HSC.BONUS_CAP * 100)}%).</p>
    ${row('Perawatan rutin', `kondisi +40 · ${rp(HSC.maintainCost(u))}`, btn(`data-hmaint="${u.id}"`, 'Rawat', why(90)))}<div class="k-sec">Renovasi</div>${rooms}<div class="k-sec">Interior & perabot</div>${furn}`;
}
function propertiHtml() {
  const h = E.housing(), d = E.dayNow(), here = E.regionNow(), has = HSC.unitIn(h, here), seed = E.S.seed;
  const own = h.units.filter(u => u.region === here).map(u => row(`${HSC.TYPES[u.typeId].name} (${u.tenure})`, `kondisi ${Math.round(u.cond)}% · ${u.tenure === 'milik' ? 'nilai ' + rp(HSC.valueOf(u, d)) : 'sewa ' + rp(u.rent) + '/bln'}`, `${h.live === u.id ? '<span class="k-chip">Ditinggali</span>' : btn(`data-hmove="${u.id}"`, 'Pindah ke sini', why(120))}${u.tenure === 'milik' ? btn(`data-hsell="${u.id}"`, 'Jual', h.live === u.id ? 'Pindah dulu.' : why(120)) : btn(`data-hend="${u.id}"`, 'Akhiri sewa', h.live === u.id ? 'Pindah dulu.' : why(60))}`)).join('');
  const mk = HSC.typesIn(here).map(t => { const q = E.housingQuote(t.id); return row(t.name, `${t.m2} m² · beli ${rp(q.price)} (+pajak ${rp(q.tax + q.notary)}) · sewa ${rp(HSC.rentOf(seed, t.id, d))}/bln`, `${btn(`data-hbuy="${t.id}"`, 'Beli', has ? 'Sudah punya hunian di wilayah ini.' : why(120))}${btn(`data-hrent="${t.id}"`, 'Sewa', has ? 'Sudah punya hunian di wilayah ini.' : why(90))}`); }).join('');
  const land = E.landSites().filter(x => x.region === here).map(x => { const bl = HSC.typesIn(x.region).filter(t => t.build); return row(x.name, `${x.area} m²${x.build ? ` · ${HSC.TYPES[x.build.typeId].name} dibangun ${Math.round(HSC.buildProgress(x.build, d) * 100)}%` : x.unit ? ' · sudah ada rumah' : ''}`, x.locked ? '' : bl.map(t => btn(`data-hbuild="${x.iid}:${t.id}"`, `Bangun ${t.name.split(' ')[0]} ${t.name.split(' ')[1] || ''}`.trim(), why(90))).join('')); }).join('');
  return `<div class="k-sec">Properti & hunian di wilayah ini</div>${own || '<p class="k-note">Belum punya hunian di sini.</p>'}<div class="k-sec">Sewa / beli</div>${mk}${land ? `<div class="k-sec">Bangun di tanah milikmu</div>${land}` : ''}`;
}
function housingClick(t, ctx) {
  if (!t) return; const D = t.dataset, sp = v => v.split(':');
  if (D.hmaint) return ctx.res(E.housingMaintain(D.hmaint)); if (D.hreno) { const [i, r] = sp(D.hreno); return ctx.res(E.housingRenovate(i, r)); } if (D.hfurn) { const [i, f] = sp(D.hfurn); return ctx.res(E.housingFurnish(i, f)); }
  if (D.hbuy) return ctx.res(E.housingBuy(D.hbuy)); if (D.hrent) return ctx.res(E.housingRent(D.hrent)); if (D.hsell) return ctx.res(E.housingSell(D.hsell)); if (D.hend) return ctx.res(E.housingEndRent(D.hend));
  if (D.hmove) return ctx.res(E.housingMove(D.hmove)); if (D.hbuild) { const [i, ty] = sp(D.hbuild); return ctx.res(E.housingBuild(i, ty)); }
}
export const SERVICES = {
  home: {
    title: 'Rumah Kamu', icon: 'home',
    html: () => {
      const eat = F.item('rumah-makan'), age = E.ageYears(), price = age < 18 ? 0 : eat?.price || 0;
      const homeOpen = F.openNow(F.merchant('rumah'));
      return `${activityHtml()}<div class="k-sec">Kebutuhan</div>${needsHtml(['energy', 'hunger', 'thirst', 'hygiene', 'bladder', 'mood', 'stress', 'health'])}
      <div class="k-sec">Makan di rumah</div>${eat ? row('Makan di rumah', `${eat.min} menit · ${fxText(eat.fx)} · ${price ? rp(price) : 'ditanggung wali'}`, btn('data-homemeal', 'Makan', why(eat.min) || (!homeOpen ? 'Dapur rumah tutup.' : null), true)) : ''}
      <div class="k-sec">Istirahat & kebersihan</div>${HOME_ACTIONS.map(a => {
        const reason = why(a.min) || (a.uses && NE.invCount(a.uses) <= 0 ? 'Sabun & sampo habis.' : null);
        return row(a.label, `${a.min} menit · ${fxText(a.fx) || 'pemulihan seperti tidur'}`, btn(`data-home="${a.id}"`, 'Mulai', reason));
      }).join('')}
      ${housingHtml()}
      <div class="k-sec">Inventaris rumah</div>${invHtml()}`;
    },
    bind: (el, ctx) => el.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.home) ctx.res(NE.homeAction(t.dataset.home));
      else if (t.dataset.eat) ctx.res(NE.consume(t.dataset.eat));
      else if (t.hasAttribute('data-homemeal')) { await homeMeal(ctx); ctx.refresh(); }
      else housingClick(t, ctx);
    }),
  },
  warung: {
    title: 'Warung Makan Bu Sri', icon: 'food',
    html: () => `${activityHtml()}${needsHtml(['hunger', 'thirst', 'energy'])}${merchantItems('warung')}`,
    bind: (el, ctx) => el.addEventListener('click', async e => { const t = e.target.closest('[data-buy]'); if (!t) return; await buy(t.dataset.buy, ctx); ctx.refresh(); }),
  },
  minimarket: {
    title: 'Toko Lokal', icon: 'cart',
    html: () => `${activityHtml()}${merchantItems('serbamart')}<div class="k-sec">Inventori konsumsi</div>${invHtml(v => v.kind === 'konsumsi')}`,
    bind: (el, ctx) => el.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.buy) { await buy(t.dataset.buy, ctx); ctx.refresh(); } else if (t.dataset.eat) ctx.res(NE.consume(t.dataset.eat));
    }),
  },
  clinic: {
    title: 'Klinik & Apotek', icon: 'hospital',
    html: () => { const hv = Math.round(NE.value('health')), lv = NE.level('health'); return `${activityHtml()}<div class="k-sec">Kesehatan</div>${needsHtml(['health'])}<p class="k-note">${esc(NE.needDef('health').effect)}</p>${merchantItems('klinik')}${merchantItems('apotek')}<div class="k-sec">Vitamin di inventori</div>${invHtml(v => v.id === 'vitamin')}`; },
    bind: (el, ctx) => el.addEventListener('click', async e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.buy) { await buy(t.dataset.buy, ctx); ctx.refresh(); } else if (t.dataset.eat) ctx.res(NE.consume(t.dataset.eat));
    }),
  },
};

// ——— Karier: Balai Kerja (memakai E.takeGig / E.apply / E.submitEvaluation / E.acceptOffer / E.resign yang sama dengan 2D) ———
const ST = { evalApp: null };
const APP_LABEL = { dikirim: 'Dikirim', ditinjau: 'Ditinjau HR', evaluasi: 'Perlu evaluasi', menunggu: 'Menunggu keputusan', tawaran: 'Tawaran kerja', diterima: 'Diterima', ditolak: 'Tidak lolos', 'ditolak-pemain': 'Kamu tolak' };
const ACTIVE_APP = ['dikirim', 'ditinjau', 'evaluasi', 'menunggu', 'tawaran'];
function evalHtml() {
  const a = E.S.career.applications.find(x => x.id === ST.evalApp); if (!a) { ST.evalApp = null; return ''; }
  const j = E.jobById(a.jobId), qs = E.EVALUATIONS[j.evaluation];
  return `<div class="k-sec">${j.evaluation === 'interview' ? 'Interview' : 'Tes skill'} — ${esc(j.title)}</div><p class="k-note">Skor dihitung dari jawaban dan level skill. Tidak menjamin diterima.</p>` +
    qs.map((q, i) => `<fieldset class="k-q"><legend>${i + 1}. ${esc(q.q)}</legend>${q.a.map((t, k) => `<label><input type="radio" name="q${i}" value="${k}"> ${esc(t)}</label>`).join('')}</fieldset>`).join('') +
    `<div class="k-rt" style="justify-items:start"><button class="k-btn pri" data-evsend>Kirim jawaban</button><button class="k-btn" data-evcancel>Nanti</button></div>`;
}
function careerHtml() {
  if (ST.evalApp != null) return evalHtml();
  const c = E.S.career, jobNow = c.job && E.jobById(c.job.jobId), gigs = E.JOB_CATALOG.filter(j => j.type === 'gig'), openings = E.JOB_CATALOG.filter(j => j.type !== 'gig' && c.job?.jobId !== j.id);
  const apps = c.applications.filter(a => ACTIVE_APP.includes(a.status));
  return `<div class="k-sec">Pekerjaan aktif</div>` + (jobNow ? row(jobNow.title, `${jobNow.company} · Rp ${E.fmt(jobNow.pay)} · ${c.job.daysWorked} hari kerja · kinerja ${Math.round(c.job.perf)}`, btn('data-resign', 'Resign', null)) : '<p class="k-note">Belum bekerja.</p>') +
    (c.gigToday ? `<p class="k-note">Shift lepas hari ini: ${esc(E.jobById(c.gigToday)?.title || '')}.</p>` : '') +
    `<div class="k-sec">Lamaran berjalan</div>` + (apps.length ? apps.map(a => { const j = E.jobById(a.jobId); const act = a.status === 'evaluasi' ? btn(`data-eval="${a.id}"`, 'Mulai', null, true) : a.status === 'tawaran' ? `${btn(`data-offer="${a.id}"`, 'Terima', null, true)}${btn(`data-decline="${a.id}"`, 'Tolak', null)}` : ''; return row(j.title, `${j.company} · ${APP_LABEL[a.status] || a.status}`, act); }).join('') : '<p class="k-note">Belum ada lamaran berjalan.</p>') +
    `<div class="k-sec">Kerja lepas (shift harian)</div>` + gigs.map(j => { const r = E.jobRequirements(j); return row(j.title, `${j.company} · Rp ${E.fmt(j.pay)}${r.length ? ' · ' + r[0] : ''}`, btn(`data-gig="${j.id}"`, 'Ambil shift', r[0] || null)); }).join('') +
    `<div class="k-sec">Lowongan</div>` + openings.map(j => { const r = E.jobRequirements(j), pending = apps.some(a => a.jobId === j.id); const est = E.acceptanceEstimate(j); return row(j.title, `${j.company} · Rp ${E.fmt(j.pay)} · peluang ${est.band}${r.length ? ' · ' + r[0] : ''}`, btn(`data-apply="${j.id}"`, pending ? 'Diproses' : 'Lamar', pending ? 'Lamaran sedang diproses.' : r.length ? r[0] : null)); }).join('');
}
// ——— Bursa: trading memakai E.tradeQuote / E.trade (satu portofolio, satu saldo) ———
const ST2 = { q: {} };
function bursaHtml() {
  const rows = E.MARKET_ASSETS.map(a => { const pos = E.S.trading.positions[a.symbol], held = pos?.units || 0, q = E.tradeQuote(a.symbol, 'buy', a.minQty), qty = ST2.q[a.symbol] ?? a.minQty;
    return `<div class="k-li k-row3"><span><b>${esc(a.symbol)} · ${esc(a.name)}</b><small>Harga Rp ${E.fmt(q.price)} per ${a.class === 'saham' ? 'lembar' : esc(a.unit)} · dimiliki ${esc(E.fmtQty(a, held))}</small></span><span class="k-rt"><input class="k-qty" type="number" inputmode="decimal" data-qty="${esc(a.symbol)}" min="${a.minQty}" step="${a.step}" value="${qty}" aria-label="Jumlah ${esc(a.symbol)} (${esc(a.unit)})"><span><button class="k-btn pri" data-trade="buy:${esc(a.symbol)}">Beli</button> <button class="k-btn" data-trade="sell:${esc(a.symbol)}">Jual</button></span></span></div>`; });
  return `<p class="k-note">Saldo tunai <b>${rp(E.S.player.balance)}</b> · nilai trading ${rp(E.tradingValue())}. Harga simulasi.</p>` + rows.join('') + propertiHtml();
}
Object.assign(SERVICES, {
  office: {
    title: 'Balai Kerja', icon: 'briefcase', html: careerHtml,
    bind: (el, ctx) => {
      el.addEventListener('click', e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.gig) ctx.res(E.takeGig(t.dataset.gig));
        else if (t.dataset.apply) ctx.res(E.apply(t.dataset.apply));
        else if (t.dataset.offer) ctx.res(E.acceptOffer(+t.dataset.offer));
        else if (t.dataset.decline) ctx.res(E.declineOffer(+t.dataset.decline));
        else if (t.hasAttribute('data-resign')) ctx.res(E.resign());
        else if (t.dataset.eval) { ST.evalApp = +t.dataset.eval; ctx.refresh(); }
        else if (t.hasAttribute('data-evcancel')) { ST.evalApp = null; ctx.refresh(); }
        else if (t.hasAttribute('data-evsend')) {
          const a = E.S.career.applications.find(x => x.id === ST.evalApp), qs = E.EVALUATIONS[E.jobById(a.jobId).evaluation];
          const ans = qs.map((_, i) => { const r = el.querySelector(`input[name="q${i}"]:checked`); return r ? +r.value : null; });
          if (ans.includes(null)) { ctx.toast('Jawab semua pertanyaan.'); return; }
          const r = E.submitEvaluation(ST.evalApp, ans); if (r.ok) ST.evalApp = null; ctx.res(r);
        }
      });
    },
  },
  bursa: {
    title: 'Bursa & Properti', icon: 'chart', html: bursaHtml,
    bind: (el, ctx) => {
      el.addEventListener('input', e => { const q = e.target.closest('[data-qty]'); if (q) ST2.q[q.dataset.qty] = parseFloat(q.value); });
      el.addEventListener('click', e => { housingClick(e.target.closest('button'), ctx); const t = e.target.closest('[data-trade]'); if (!t) return; const [side, sym] = t.dataset.trade.split(':'); const qty = ST2.q[sym] ?? E.assetBySym(sym).minQty; ctx.res(E.trade(sym, side, qty)); });
    },
  },
});



// ——— Taman & Tempat Ibadah (D1/E3): aktivitas santai + ibadah sesuai agama karakter; efek lewat aktivitas Core (NE.start) ———
function parkHtml() {
  const f = E.faithNow(), w = E.worshipNow(), act = a => `<div class="k-li k-row3"><span><b>${esc(a.label)}</b><small>${a.min} mnt · ${esc(fxText(a.fx))}</small></span><span class="k-rt"><button class="k-btn pri" data-park="${a.id}">Mulai</button></span></div>`;
  return `<p class="k-note">Ruang terbuka warga${f ? ` dan ${esc(f.place.toLowerCase())} untuk agama ${esc(f.label)}` : ''}.</p><div class="k-sec">Santai di taman</div>${E.PARK_ACTIONS.map(act).join('')}
  <div class="k-sec">Tempat ibadah</div>${w ? act(w) : '<p class="k-note">Belum ada agama karakter. Pilih (opsional) di Dashboard → Profil, lalu tempat ibadah yang sesuai tersedia di sini.</p>'}`;
}
SERVICES.park = { title: 'Taman & Tempat Ibadah', icon: 'tree', html: parkHtml, bind: (el, ctx) => el.addEventListener('click', e => { const b = e.target.closest('[data-park]'); if (b) ctx.res(E.parkDo(b.dataset.park)); }) };
// ——— Toko Emas (D1/E6): beli & jual emas batangan digital dengan mesin Investasi yang SAMA dengan 2D (E.invest/E.divest); tidak ada pasar kedua ———
const GS = { g: 0.1 };
export const GOLD_STEPS = [0.1, 0.5, 1];
const goldOpen = () => bOpen(BY_ID.goldshop, E.secOfDay() / 3600);
function goldHtml() {
  if (!goldOpen()) return `<p class="k-note"><b>Tutup.</b> Toko Emas buka pukul ${String(BY_ID.goldshop.hours[0]).padStart(2, '0')}:00–${String(BY_ID.goldshop.hours[1]).padStart(2, '0')}:00. Kamu tetap bisa melihat portofolio emas di Investasi 2D.</p>`;
  const price = E.investPrice('emas', GOLD.id), hold = E.goldHoldings(), buyback = Math.round(price * GOLD.buybackRatio), q = E.investBuyQuote('emas', GOLD.id, GS.g || GOLD.minGram);
  return `<p class="k-note">Harga emas <b>${rp(price)}</b>/gram · harga beli-kembali sekitar <b>${rp(buyback)}</b>/gram (selisih = margin toko). Uang tunai <b>${rp(E.S.player.balance)}</b>.</p>
  <div class="k-sec">Beli emas</div><form class="k-form" data-kform="gbuy"><input class="k-qty" name="g" type="number" min="${GOLD.minGram}" step="0.01" value="${GS.g}" aria-label="Jumlah gram" style="width:110px"><span class="k-note" style="margin:0">gram ≈ <b>${rp(q.total)}</b></span><button class="k-btn pri">Beli</button></form>
  <div class="k-sec">Emasmu</div>${hold.length ? hold.map(h => row(`${(+h.qty.toFixed(4))} gram`, `modal ${rp(h.cost)} · jual sekarang ≈ ${rp(E.investSaleEstimate(h.hid))}`, `<button class="k-btn" data-gsell="${h.hid}">Jual semua</button>`)).join('') : '<p class="k-note">Belum punya emas.</p>'}
  <p class="k-note">Nilai adalah simulasi; portofolio yang sama tampil di Investasi 2D.</p>`;
}
SERVICES.goldshop = {
  title: 'Toko Emas Kampung', icon: 'gold', html: goldHtml,
  bind: (el, ctx) => {
    el.addEventListener('input', e => { const i = e.target.closest('input[name=g]'); if (i) GS.g = parseFloat(i.value); });
    el.addEventListener('submit', e => { e.preventDefault(); if (e.target.closest('[data-kform=gbuy]')) { if (!goldOpen()) return ctx.res({ ok: false, error: 'Toko Emas sedang tutup.' }); ctx.res(E.invest('emas', GOLD.id, GS.g)); ctx.refresh(); } });
    el.addEventListener('click', e => { const s = e.target.closest('[data-gsell]'); if (s) { if (!goldOpen()) return ctx.res({ ok: false, error: 'Toko Emas sedang tutup.' }); ctx.res(E.divest(Number(s.dataset.gsell))); ctx.refresh(); } });
  },
};
// ——— Bank: memakai endpoint /api/fin/* yang sama (PIN, buka rekening, transfer/setor/tarik) lewat engine/finance.js ———
const acctName = id => id === 'cash' ? 'Uang tunai' : F.accounts().find(a => a.id === id)?.name || id;
const pinField = `<input class="k-qty" name="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="PIN 6 digit" aria-label="PIN transaksi" style="width:130px">`;
function bankHtml() {
  if (!F.V || !F.CAT) return `<p class="k-note">Data keuangan belum termuat. Periksa koneksi lalu buka lagi.</p>`;
  const accs = F.accounts(), movable = accs.filter(a => a.kind !== 'credit'), t = F.totals?.() || {};
  const opts = (list, sel) => list.map(o => `<option value="${esc(o.id)}"${o.id === sel ? ' selected' : ''}>${esc(o.name)}${o.balance != null ? ' — ' + rp(o.balance) : ''}</option>`).join('');
  const src = [{ id: 'cash', name: 'Uang tunai', balance: E.S.player.balance }, ...movable];
  const banks = F.CAT.BANKS.filter(b => !accs.some(a => a.kind === 'bank' && a.provider === b.id));
  return `<p class="k-note">Uang tunai <b>${rp(E.S.player.balance)}</b>${t.total != null ? ` · total aset ${rp(t.total)}` : ''}</p>
  <div class="k-sec">Rekening & dompet</div>${accs.length ? accs.map(a => row(a.name, a.kind === 'credit' ? `Limit tersedia ${rp(a.available)}` : a.kind === 'bank' ? 'Rekening bank' : 'Dompet digital', `<b>${rp(a.kind === 'credit' ? a.limit - a.available : a.balance)}</b>`)).join('') : '<p class="k-note">Belum punya rekening.</p>'}
  ${F.V.pinSet ? '' : `<div class="k-sec">Buat PIN transaksi</div><form class="k-form" data-kform="pin"><input class="k-qty" name="pin" type="password" inputmode="numeric" maxlength="6" placeholder="6 digit" aria-label="PIN baru" style="width:130px"><button class="k-btn pri">Simpan PIN</button></form><p class="k-note">PIN dipakai untuk debit, QRIS, dompet, dan transfer.</p>`}
  <div class="k-sec">Buka rekening bank</div>${banks.length ? `<form class="k-form" data-kform="open"><select class="k-qty" name="provider" style="width:100%">${banks.map(b => `<option value="${esc(b.id)}">${esc(b.name)} — min ${rp(b.minOpen)}</option>`).join('')}</select><input class="k-qty" name="initial" type="number" inputmode="numeric" min="0" placeholder="Setoran awal (Rp)" aria-label="Setoran awal"><div class="k-rt" style="justify-items:start">${pinField}<button class="k-btn pri">Buka rekening</button></div></form>` : '<p class="k-note">Semua bank sudah dibuka.</p>'}
  <div class="k-sec">Transfer, setor & tarik</div>${movable.length ? `<form class="k-form" data-kform="transfer"><label class="k-fl">Dari<select class="k-qty" name="from" style="width:100%">${opts(src, 'cash')}</select></label><label class="k-fl">Ke<select class="k-qty" name="to" style="width:100%">${opts(src.filter(x => x.id !== 'cash' || true), movable[0].id)}</select></label><input class="k-qty" name="amount" type="number" inputmode="numeric" min="1" placeholder="Jumlah (Rp)" aria-label="Jumlah"><div class="k-rt" style="justify-items:start">${pinField}<button class="k-btn pri">Kirim</button></div></form>` : '<p class="k-note">Buka rekening dulu untuk transfer.</p>'}
  <div class="k-sec">Riwayat terakhir</div>${(F.V.tx || []).slice(0, 8).map(x => row(x.label || x.kind, `${x.kind} · ${x.status}`, `<b>${rp(x.amount)}</b>`)).join('') || '<p class="k-note">Belum ada transaksi.</p>'}`;
}
SERVICES.bank = {
  title: 'Bank Desa', icon: 'bank', html: bankHtml,
  bind: (el, ctx) => el.addEventListener('submit', async e => {
    e.preventDefault(); const form = e.target.closest('[data-kform]'); if (!form) return; const k = form.dataset.kform, v = n => form.elements[n]?.value, pin = v('pin') || '', b = form.querySelector('button');
    if (!/^\d{6}$/.test(pin)) { ctx.toast('Masukkan PIN 6 digit.'); return; }
    b.disabled = true; let r;
    try {
      if (k === 'pin') r = await F.call('/api/fin/pin', { pin, oldPin: '' });
      else if (k === 'open') r = await F.call('/api/fin/open', { idem: F.newIdem('open'), kind: 'bank', provider: v('provider'), initial: Number(v('initial')), pin });
      else if (k === 'transfer') { if (v('from') === v('to')) { ctx.toast('Asal dan tujuan harus berbeda.'); b.disabled = false; return; } r = await F.transfer({ idem: F.newIdem('tf'), from: v('from'), to: v('to'), amount: Number(v('amount')), pin }); }
    } catch { r = { ok: false, error: 'Koneksi gagal. Coba lagi.' }; }
    ctx.res(r?.ok ? { ok: true, msg: r.msg || 'Berhasil.' } : { ok: false, error: r?.error || 'Gagal.' });
  }),
};

// ——— Balai Desa: jadwal & agenda dari engine/agenda.js + kontrol waktu (Core yang sama) ———
function balaiHtml() {
  const d = E.dayNow(), plan = AG.dayPlan(d), evs = AG.eventsBetween(d, d + 7), sec = E.secOfDay();
  const hh = h => `${CAL.pad2(Math.floor(h))}:${CAL.pad2(Math.round((h % 1) * 60))}`;
  return `<p class="k-note"><b>${esc(CAL.fmtDay(d, 'long'))}</b> · ${CAL.fmtHM(sec)}${E.S.settings.paused ? ' · waktu dijeda' : ''}</p>
  <div class="k-rt" style="justify-items:start;margin-bottom:6px"><button class="k-btn" data-pause>${E.S.settings.paused ? 'Lanjutkan waktu' : 'Jeda waktu'}</button></div>
  <div class="k-sec">Jadwal hari ini</div>${plan.filter(b => b.kind !== 'luang' || b.to - b.from >= 1).map(b => row(b.label, `${hh(b.from)}–${hh(b.to)}`, '')).join('')}
  <div class="k-sec">Dokumen (KTP, KK, NPWP, ijazah)</div>${docsHtml()}
  <div class="k-sec">Utilitas & jalan</div>${utilHtml()}
  <div class="k-sec">Agenda 7 hari ke depan</div>${evs.length ? evs.slice(0, 20).map(e => row(e.title, `${CAL.fmtDay(e.day, 'compact')} · ${AG.fmtEvTime(e.sec)} · ${e.certainty}${AG.CATS[e.cat] ? ' · ' + AG.CATS[e.cat].label : ''}`, e.amount ? `<b>${rp(e.amount)}</b>` : '')).join('') : '<p class="k-note">Tidak ada agenda.</p>'}`;
}
const UT_STATE = { normal: 'Normal', gangguan: 'GANGGUAN', diputus: 'DIPUTUS' };
function utilHtml() {
  const st = E.utilStatus(), roads = E.roadStatus(), open = st.bills.filter(b => b.status !== 'lunas'), hh = h => String(h).padStart(2, '0') + '.00';
  const svc = st.services.map(x => row(x.name, [UT_STATE[x.state], x.outage ? `gangguan ${hh(x.outage.start)}–${hh(x.outage.end)}` : null, `${rp(x.rate)}/${x.unit}`].filter(Boolean).join(' · '), '')).join('');
  const bills = open.map(b => row(`Tagihan ${b.svc === 'listrik' ? 'Listrik' : 'Air'}`, `${b.usage} ${b.svc === 'listrik' ? 'kWh' : 'm³'} · jatuh tempo hari ke-${b.due + 1}${b.status === 'telat' ? ' · TELAT, denda ' + rp(b.fee) : ''}`, `<button class="k-btn pri" data-utpay="${b.id}">Bayar ${rp(b.owed)}</button>`)).join('') || '<p class="k-note">Tidak ada tagihan.</p>';
  const rd = roads.map(r => row(r.name, `${r.surface} · ${r.cond}/100 (${r.label})${r.repair ? ` · diperbaiki ${r.repair.crew} pekerja, ${r.repair.left} hari lagi` : ''}`, r.canReport ? `<button class="k-btn" data-roadrep="${r.key}">Laporkan</button>` : '')).join('');
  return svc + bills + (open.length > 1 ? `<div class="k-rt" style="justify-items:start"><button class="k-btn" data-utpayall>Bayar semua (${open.length})</button></div>` : '') + rd;
}
const DOC_TXT = { terbit: 'Terbit', diproses: 'Diproses', perlu_diperbarui: 'Perlu diperbarui', belum: 'Belum punya' };
function docsHtml() {
  return E.docsList().filter(r => r.kind !== 'kendaraan').map(r => {
    const sub = [DOC_TXT[r.status] || r.status, r.no, r.status === 'diproses' ? `terbit hari ke-${r.ready}` : null, r.kind === 'ijazah' ? `legalisir ${r.legal}×` : null, r.reason].filter(Boolean).join(' · ');
    const btn = r.kind === 'resmi' ? (r.canApply ? `<button class="k-btn pri" data-docapply="${r.id}">${r.status === 'perlu_diperbarui' ? 'Perbarui' : 'Ajukan'}${r.fee ? ' ' + rp(r.fee) : ''}</button>` : '') : `<button class="k-btn" data-doclegal="${esc(r.no)}"${r.canApply ? '' : ' disabled'}>Legalisir ${rp(r.fee)}</button>`;
    return row(r.name, sub, btn);
  }).join('') || '<p class="k-note">Belum ada dokumen.</p>';
}
SERVICES.balai = { title: 'Balai Desa', icon: 'calendar', html: balaiHtml,
  bind: (el, ctx) => el.addEventListener('click', e => { if (e.target.closest('[data-pause]')) { E.setPaused(!E.S.settings.paused); ctx.refresh(); return; } const up = e.target.closest('[data-utpay]'), ua = e.target.closest('[data-utpayall]'), rr = e.target.closest('[data-roadrep]'); if (up) { ctx.res(E.utilPay(up.dataset.utpay)); ctx.refresh(); return; } if (ua) { ctx.res(E.utilPayAll()); ctx.refresh(); return; } if (rr) { ctx.res(E.roadReport(rr.dataset.roadrep)); ctx.refresh(); return; } const a = e.target.closest('[data-docapply]'), l = e.target.closest('[data-doclegal]'); if (a) { ctx.res(E.docApply(a.dataset.docapply)); ctx.refresh(); } else if (l && !l.disabled) { ctx.res(E.docLegalize(l.dataset.doclegal)); ctx.refresh(); } }) };

// ——— Pusat UMKM: kelola & buka bisnis lewat E.openBusiness / E.restock / E.setBizParam / E.closeBiz ———
const UM = { sel: null };
function umkmHtml() {
  const owned = E.S.businesses.filter(b => b.status === 'buka'), cats = E.BUSINESS_CATALOG;
  if (!UM.sel) UM.sel = cats[0].id;
  const cat = E.BUSINESS_CATALOG.find(c => c.id === UM.sel), locks = E.businessLocks(cat), sup = Object.keys(E.SUPPLIERS);
  const supName = id => E.supplierName(id);
  const ownedHtml = owned.map(b => { const c = E.BUSINESS_CATALOG.find(x => x.id === b.typeId); return `<div class="k-li k-row3" style="flex-wrap:wrap"><span><b>${esc(c.name)}</b><small>${esc(E.LOCATIONS[b.location].name)} · harga Rp ${E.fmt(b.price)} · karyawan ${b.staff} · ${c.stockBased ? `stok ${b.stock}` : 'tanpa stok'}${b.pending?.length ? ` · ${b.pending.length} pesanan datang` : ''} · laba kumulatif ${rp(b.cumProfit)}</small></span>
    <span class="k-rt"><span><input class="k-qty" style="width:90px" type="number" min="1" data-bprice="${b.bid}" value="${b.price}" aria-label="Harga"> <button class="k-btn" data-bsetprice="${b.bid}">Ubah harga</button></span>
    ${c.stockBased ? `<span><input class="k-qty" style="width:70px" type="number" min="1" value="20" data-bqty="${b.bid}" aria-label="Jumlah restock"> <button class="k-btn pri" data-brestock="${b.bid}">Restock</button></span>` : ''}<button class="k-btn" data-bclose="${b.bid}">Tutup usaha</button></span></div>`; }).join('');
  const optsCost = E.openCost(cat, { supplier: sup[0], initialStock: cat.stockBased ? 20 : 0 });
  return `<p class="k-note">Saldo tunai <b>${rp(E.S.player.balance)}</b>. Operasional dihitung di akhir hari simulasi oleh Core.</p>
  <div class="k-sec">Usaha kamu</div>${ownedHtml || '<p class="k-note">Belum punya usaha berjalan.</p>'}
  <div class="k-sec">Buka usaha baru</div><form class="k-form" data-kform="biz">
    <select class="k-qty" name="type" style="width:100%">${cats.map(c => `<option value="${esc(c.id)}"${c.id === UM.sel ? ' selected' : ''}>${esc(c.name)} — modal ${rp(c.capex)}</option>`).join('')}</select>
    <select class="k-qty" name="location" style="width:100%">${cat.locations.map(l => `<option value="${esc(l)}">${esc(E.LOCATIONS[l].name)}</option>`).join('')}</select>
    ${cat.stockBased ? `<select class="k-qty" name="supplier" style="width:100%">${sup.map(id => `<option value="${esc(id)}">${esc(supName(id))}</option>`).join('')}</select><input class="k-qty" name="stock" type="number" min="1" value="20" aria-label="Stok awal" placeholder="Stok awal">` : ''}
    <input class="k-qty" name="price" type="number" min="1" value="${cat.refPrice}" aria-label="Harga jual">
    <p class="k-note" style="margin:0">Perkiraan biaya awal ± ${rp(optsCost)}.${locks.length ? ' <b>Terkunci:</b> ' + esc(locks[0]) : ''}</p>
    ${btn('', 'Buka usaha', locks[0] || null, true).replace('<button ', '<button type="submit" ')}</form>`;
}
SERVICES.umkm = { title: 'Pusat UMKM & Studio', icon: 'business', html: umkmHtml,
  bind: (el, ctx) => {
    el.addEventListener('change', e => { if (e.target.name === 'type') { UM.sel = e.target.value; ctx.refresh(); } });
    el.addEventListener('submit', e => {
      e.preventDefault(); const f = e.target.closest('[data-kform=biz]'); if (!f) return; const v = n => f.elements[n]?.value, cat = E.BUSINESS_CATALOG.find(c => c.id === UM.sel);
      ctx.res(E.openBusiness(cat.id, { location: v('location'), staff: cat.defaults.staff, price: Number(v('price')), marketingDaily: cat.defaults.marketingDaily, supplier: v('supplier') || Object.keys(E.SUPPLIERS)[0], initialStock: cat.stockBased ? Number(v('stock')) : 0, loan: 0 }));
    });
    el.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return; const q = a => el.querySelector(a);
      if (t.dataset.bsetprice) ctx.res(E.setBizParam(+t.dataset.bsetprice, 'price', Number(q(`[data-bprice="${t.dataset.bsetprice}"]`).value)));
      else if (t.dataset.brestock) { const b = E.S.businesses.find(x => x.bid === +t.dataset.brestock); ctx.res(E.restock(b.bid, Number(q(`[data-bqty="${b.bid}"]`).value), b.supplier)); }
      else if (t.dataset.bclose) ctx.res(E.closeBiz(+t.dataset.bclose));
    });
  } };

// ——— Pusat Tani & Ternak (Poin 7): memakai engine/farm.js lewat Core yang SAMA dengan halaman 2D farm.html ———
const FARM = { tab: 'lahan' };
function farmHtml() {
  const f = E.farm(), FC = E.FC, FM = E.FM, d = E.dayNow(), seed = E.S.seed, eco = E.S.economy, n1 = v => (Math.round(v * 10) / 10).toLocaleString('id-ID');
  const tabs = [['lahan', 'Lahan'], ['ternak', 'Ternak'], ['jual', 'Jual & kirim']], al = E.farmAlerts();
  const head = `<p class="k-note">Saldo tunai <b>${rp(E.S.player.balance)}</b> · nilai aset tani ${rp(FM.farmValue(f, seed, eco, d))} · ${f.hired ? 'buruh tani aktif' : 'tanpa buruh'}.</p>
    ${al.slice(0, 4).map(a => `<p class="k-note"><b>!</b> ${esc(a.text)}</p>`).join('')}<div class="k-row">${tabs.map(([id, l]) => `<button class="k-btn${FARM.tab === id ? ' pri' : ''}" data-ftab="${id}">${l}</button>`).join('')}<button class="k-btn" data-fhire="${f.hired ? 0 : 1}">${f.hired ? 'Berhentikan buruh' : 'Sewa buruh Rp ' + FC.HIRE_DAILY.toLocaleString('id-ID') + '/hari'}</button></div>`;
  let body = '';
  if (FARM.tab === 'lahan') {
    body = `<div class="k-sec">Petak</div>` + (f.plots.map(p => { const c = p.crop, pr = c ? FM.cropProgress(p, d) : 0;
      const sub = c ? `${FC.CROPS[c.id].name} ${Math.min(100, Math.round(pr * 100))}% · air ${Math.round(c.water)}% · hama ${Math.round(c.pest)}%` : 'kosong';
      const right = c ? `${pr >= 1 ? `<button class="k-btn pri" data-fharvest="${p.id}">Panen</button>` : ''}<button class="k-btn" data-fcare="${p.id}:siram">Siram</button><button class="k-btn" data-fcare="${p.id}:pupuk">Pupuk</button><button class="k-btn" data-fcare="${p.id}:semprot">Semprot</button>`
        : Object.values(FC.CROPS).filter(x => x.plot === p.kind).map(x => `<button class="k-btn" data-fplant="${p.id}:${x.id}">${esc(x.name)} ${rp(x.seed)}</button>`).join('');
      return `<div class="k-li k-row3" style="flex-wrap:wrap"><span><b>${esc(FC.FACILITIES[p.kind].name)} ${esc(p.id)}</b><small>${p.tenure} · kesuburan ${n1(p.fert)}% · ${esc(sub)}</small></span><span class="k-rt">${right}</span></div>`; }).join('') || '<p class="k-note">Belum punya lahan.</p>')
      + `<div class="k-sec">Beli / sewa lahan</div>` + ['sawah', 'kebun'].map(k => row(FC.FACILITIES[k].name, `${rp(FC.FACILITIES[k].buy)} · sewa ${rp(FC.FACILITIES[k].rentMonthly)}/bln`, `<button class="k-btn" data-ffac="${k}:milik">Beli</button><button class="k-btn" data-ffac="${k}:sewa">Sewa</button>`)).join('')
      + `<div class="k-sec">Bahan</div>` + ['pupuk', 'pestisida'].map(k => row(FC.INPUTS[k].name, `stok ${n1(f.inputs[k] || 0)} ${FC.INPUTS[k].unit} · ${rp(FC.INPUTS[k].price)}`, `<button class="k-btn" data-finput="${k}:10">Beli 10</button>`)).join('');
  } else if (FARM.tab === 'ternak') {
    body = `<div class="k-sec">Ternak & ikan</div>` + (f.herds.map(h => { const sp = FC.ANIMALS[h.sp], v = FM.herdView(f, h), house = f.houses.find(x => x.id === h.house);
      return `<div class="k-li k-row3" style="flex-wrap:wrap"><span><b>${esc(sp.name)} ×${h.count}</b><small>umur ${h.age} hari · ${n1(h.weight)} kg${v.ready ? ' · siap jual' : ''} · sehat ${Math.round(h.health)}%${h.sick ? ' · SAKIT' : ''} · kandang bersih ${Math.round(house?.cleanliness ?? 0)}%</small></span><span class="k-rt"><button class="k-btn" data-fherd="${h.id}:bersih">Bersihkan</button>${h.sick ? `<button class="k-btn" data-fherd="${h.id}:obati">Obati</button>` : ''}<button class="k-btn" data-fherd="${h.id}:vaksin">Vaksin</button>${sp.liveKg > 0 ? `<button class="k-btn" data-fsellherd="${h.id}:hidup">Jual hidup</button>` : ''}${sp.meat ? `<button class="k-btn" data-fsellherd="${h.id}:potong">Potong</button>` : ''}</span></div>`; }).join('') || '<p class="k-note">Belum ada ternak.</p>')
      + `<div class="k-sec">Beli bibit</div>` + Object.values(FC.ANIMALS).map(sp => { const hs = f.houses.filter(h => h.kind === sp.house), pr = FM.babyPrice(seed, eco, sp.id, d);
        return row(sp.name, `${rp(pr)}/ekor · ${hs.length ? 'muat ' + hs.reduce((s, h) => s + FM.houseFree(f, h.id), 0) : 'butuh ' + FC.FACILITIES[sp.house].name.toLowerCase()}`, hs.length ? `<button class="k-btn" data-fbuy="${sp.id}:10">Beli 10</button>` : ''); }).join('')
      + `<div class="k-sec">Kandang & pakan</div>` + ['kandangunggas', 'kandangternak', 'kolam', 'stup', 'rumahkupu'].map(k => row(FC.FACILITIES[k].name, rp(FC.FACILITIES[k].buy), `<button class="k-btn" data-ffac="${k}:milik">Bangun</button>`)).join('')
      + ['pakanunggas', 'pakanternak', 'pakanikan', 'obathewan', 'vaksin'].map(k => row(FC.INPUTS[k].name, `stok ${n1(f.inputs[k] || 0)} ${FC.INPUTS[k].unit} · ${rp(FC.INPUTS[k].price)}`, `<button class="k-btn" data-finput="${k}:20">Beli 20</button>`)).join('');
  } else {
    const items = Object.entries(f.store).filter(([, q]) => q > 0), biz = E.S.businesses.filter(b => b.status === 'buka' && FC.ACCEPT[b.typeId]);
    body = `<div class="k-sec">Gudang hasil</div>` + (items.map(([k, q]) => { const p = FC.PRODUCTS[k];
      return `<div class="k-li k-row3" style="flex-wrap:wrap"><span><b>${esc(p.name)}</b><small>${n1(q)} ${p.unit} · ${rp(FM.priceOf(seed, eco, k, d))}/${p.unit} · kuota pasar ${n1(FM.pasarRemaining(f, { seed, eco, day: d }, k))}</small></span><span class="k-rt"><button class="k-btn" data-fsell="${k}:pasar">Jual pasar</button><button class="k-btn" data-fsell="${k}:pengepul">Jual pengepul</button>${biz.filter(b => FC.ACCEPT[b.typeId].includes(k)).map(b => `<button class="k-btn" data-fship="${b.bid}:${k}">Kirim ke ${esc(E.BUSINESS_CATALOG.find(c => c.id === b.typeId).name)}</button>`).join('')}</span></div>`; }).join('') || '<p class="k-note">Gudang kosong. Panen atau tunggu ternak berproduksi.</p>')
      + `<div class="k-sec">Olah hasil</div>` + Object.values(FC.RECIPES).map(r => row(r.name, `stok ${n1(f.store[r.from] || 0)} ${FC.PRODUCTS[r.from].unit} · ${r.days} hari`, `<button class="k-btn" data-fproc="${r.id}">Olah semua</button>`)).join('');
  }
  return activityHtml() + head + body;
}
SERVICES.farm = { title: 'Pusat Tani & Ternak', icon: 'tree', html: farmHtml,
  bind: (el, ctx) => {
    el.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return; const D = t.dataset, f = E.farm(), sp = s => s.split(':');
      if (D.ftab) { FARM.tab = D.ftab; return ctx.refresh(); }
      if (D.fhire != null) return ctx.res(E.farmHire(D.fhire === '1'));
      if (D.fharvest) return ctx.res(E.farmHarvest(D.fharvest));
      if (D.fcare) { const [id, w] = sp(D.fcare); return ctx.res(E.farmCare(id, w)); }
      if (D.fplant) { const [id, c] = sp(D.fplant); return ctx.res(E.farmPlant(id, c)); }
      if (D.ffac) { const [k, tn] = sp(D.ffac); return ctx.res(E.farmBuyFacility(k, tn)); }
      if (D.finput) { const [k, q] = sp(D.finput); return ctx.res(E.farmBuyInput(k, +q)); }
      if (D.fherd) { const [id, w] = sp(D.fherd); return ctx.res(E.farmHerdCare(id, w)); }
      if (D.fsellherd) { const [id, m] = sp(D.fsellherd), h = f.herds.find(x => x.id === id); return ctx.res(E.farmSellHerd(id, h ? h.count : 0, m)); }
      if (D.fbuy) { const [s, q] = sp(D.fbuy), a = E.FC.ANIMALS[s], hs = f.houses.filter(h => h.kind === a.house), h = hs.find(x => E.FM.houseFree(f, x.id) >= +q * a.slot) || hs[0]; return ctx.res(E.farmBuyAnimals(s, +q, h?.id)); }
      if (D.fsell) { const [k, c] = sp(D.fsell); return ctx.res(E.farmSell(k, f.store[k] || 0, c)); }
      if (D.fship) { const [bid, k] = sp(D.fship); return ctx.res(E.farmToBusiness(+bid, k, f.store[k] || 0)); }
      if (D.fproc) { const r = E.FC.RECIPES[D.fproc]; return ctx.res(E.farmProcess(D.fproc, f.store[r.from] || 0)); }
    });
  } };

// ——— Kendaraan (Poin 9): SPBU & Bengkel, Dealer ———
const VHC = E.VH; const n1v = v => (+v).toLocaleString('id-ID', { maximumFractionDigits: 1 });
function vehList(withActions) {
  const v = E.vehicles(), d = E.dayNow(); if (!v.owned.length) return `<p class="k-note">Belum punya kendaraan. Beli di Dealer.</p>`;
  return v.owned.map(x => { const t = VHC.VEHICLES[x.type];
    return `<div class="k-li k-row3" style="flex-wrap:wrap"><span><b>${esc(t.name)} ${x.id}</b><small>kondisi ${n1v(x.cond)}% · ${x.fuelType === 'listrik' ? 'baterai' : 'BBM'} ${n1v(x.fuel)}/${t.tank} ${VHC.fuelUnit(x.fuelType)} ${esc(x.fuelType)} · ${n1v(x.km)} km · STNK ${x.stnkUntil < d ? 'MATI' : 'sampai hari ke-' + (x.stnkUntil + 1)} · asuransi ${VHC.insured(x, d) ? esc(VHC.INSURANCE[x.ins.plan].name.split(' ')[0]) : 'tidak ada'}${x.oos > d ? ' · di bengkel' : ''}</small></span><span class="k-rt">${withActions === 'spbu' ? `${t.fuel.map(f => `<button class="k-btn" data-vfuel="${x.id}:${f}">${esc(VHC.FUEL[f].name.replace('BBM RON 90', 'Pertalite').replace('BBM RON 92', 'Pertamax'))}</button>`).join('')}<button class="k-btn" data-vserv="${x.id}">Servis ${rp(t.serviceCost)}</button><button class="k-btn" data-vstnk="${x.id}">STNK ${rp(t.stnk)}</button>${Object.values(VHC.INSURANCE).map(p => `<button class="k-btn" data-vins="${x.id}:${p.id}">${esc(p.name.split(' ')[0])} ${rp(VHC.premiumOf(x, p.id))}</button>`).join('')}` : `<button class="k-btn" data-vsell="${x.id}">Jual ${rp(VHC.sellPrice(x, d))}</button>`}</span></div>`; }).join('');
}
function spbuHtml() {
  const tr = E.trafficNow(E.regionNow());
  return activityHtml() + `<p class="k-note">Saldo tunai <b>${rp(E.S.player.balance)}</b> · Pertalite ${rp(E.fuelPriceNow('pertalite'))}/L · Pertamax ${rp(E.fuelPriceNow('pertamax'))}/L · Solar ${rp(E.fuelPriceNow('solar'))}/L · Listrik ${rp(E.fuelPriceNow('listrik'))}/kWh · lalu lintas ${esc(tr.label)}. Mengisi/servis memakan waktu game.</p>`
    + E.vehicleAlerts().slice(0, 4).map(a => `<p class="k-note"><b>!</b> ${esc(a.text)}</p>`).join('') + `<div class="k-sec">Kendaraan saya (isi penuh sesuai tangki)</div>` + vehList('spbu');
}
function dealerHtml() {
  const v = E.vehicles(), d = E.dayNow();
  const sims = ['C', 'A'].map(c => { const ok = VHC.simValid(v, c, d); return row(`SIM ${c} (${c === 'C' ? 'motor' : 'mobil'})`, ok ? `berlaku sampai hari ke-${v.sim[c] + 1}` : `${rp(VHC.SIM[c].fee)} · lulus ±${Math.round(VHC.SIM.passRate * 100)}%`, ok ? '' : `<button class="k-btn pri" data-vsim="${c}">Ujian</button>`); }).join('');
  return activityHtml() + `<p class="k-note">Saldo tunai <b>${rp(E.S.player.balance)}</b>. Harga sudah ditambah administrasi 2% + STNK tahun pertama.</p><div class="k-sec">Katalog</div>`
    + Object.values(VHC.VEHICLES).map(t => row(t.name, `${esc(t.cls)} · ${rp(t.price)} · ${t.tank} ${VHC.fuelUnit(t.fuel[0])} · ${t.kmpl} km/${VHC.fuelUnit(t.fuel[0])} · ${t.seats} kursi · SIM ${VHC.KINDS[t.kind].sim}`, `<button class="k-btn pri" data-vbuy="${t.id}">Beli</button>`)).join('')
    + `<div class="k-sec">SIM</div>${sims}<div class="k-sec">Kendaraan saya</div>` + vehList('dealer');
}
const vehBind = (el, ctx) => el.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return; const D = t.dataset;
  if (D.vbuy) return ctx.res(E.vehicleBuy(D.vbuy)); if (D.vsell) return ctx.res(E.vehicleSell(D.vsell)); if (D.vsim) return ctx.res(E.vehicleSim(D.vsim));
  if (D.vins) { const [id, pl] = D.vins.split(':'); return ctx.res(E.vehicleInsure(id, pl)); } if (D.vdrive) { const [id, to] = D.vdrive.split(':'); return ctx.res(E.driveIntercity(id, to)); } if (D.vtol) { const [id, to] = D.vtol.split(':'); return ctx.res(E.driveIntercity(id, to, { tol: true })); } if (D.vserv) return ctx.res(E.vehicleService(D.vserv)); if (D.vstnk) return ctx.res(E.vehicleStnk(D.vstnk));
  if (D.vfuel) { const [id, ty] = D.vfuel.split(':'), x = E.vehicles().owned.find(o => o.id === id); return ctx.res(E.vehicleRefuel(id, x ? Math.floor((VHC.VEHICLES[x.type].tank - x.fuel) * 10) / 10 : 0, ty)); }
});
SERVICES.spbu = { title: 'SPBU & Bengkel', icon: 'fuel', html: spbuHtml, bind: vehBind };
SERVICES.dealer = { title: 'Dealer Kendaraan', icon: 'bus', html: dealerHtml, bind: vehBind };

// ——— Sekolah: status & nilai dari tampilan pendidikan server (E.EDU) + belajar mandiri (/api/edu/study) ———
// Ujian, membaca materi, dan pendaftaran jenjang BELUM ada di panel 3D (butuh ruang ujian penuh).
const num1 = n => (Math.round((n || 0) * 10) / 10).toLocaleString('id-ID');
function sekolahHtml() {
  const v = E.EDU; if (!v?.edu) return `<p class="k-note">Data pendidikan belum termuat. Periksa koneksi lalu buka lagi.</p>`;
  const e = v.edu, R = v.rules || {};
  if (e.status !== 'enrolled') return `<p class="k-note"><b>${e.status === 'graduated' ? 'Lulus ' + esc(e.highest) : 'Belum terdaftar di sekolah'}</b>. Pendaftaran jenjang belum tersedia di panel 3D.</p>
    <div class="k-sec">Dana pendidikan</div>${row('Dana wali', 'Tersedia untuk biaya sekolah', `<b>${rp(e.wallet)}</b>`)}`;
  const att = e.attendanceLog?.length ? Math.round(e.attendanceLog.filter(a => a.status === 'hadir').length / e.attendanceLog.length * 100) : null;
  const done = e.tasks?.length ? Math.round(e.tasks.filter(t => t.status === 'selesai').length / e.tasks.length * 100) : null;
  const left = Math.max(0, (R.maxStudyHours ?? 3) - (e.studyLog?.[e.lastDay] || 0));
  return `<p class="k-note"><b>${esc(e.stage)} · ${esc(e.labelTerm)}</b> — ${esc(e.institution?.name || '')} · ${esc(e.program || '')}<br>Hari periode ${e.termDay}${R.termDays ? ' / ' + R.termDays : ''} · kehadiran ${att == null ? '—' : att + '%'} · tugas ${done == null ? '—' : done + '%'}</p>
  <div class="k-sec">Mata pelajaran (penguasaan) & belajar mandiri</div>${(e.subjects || []).map(s => row(s.name, `Penguasaan ${num1(s.current?.mastery)}`, [1, 2, 3].map(h => btn(`data-study="${esc(s.id)}:${h}"`, h + ' jam', h > left ? `Sisa jatah belajar hari ini ${left} jam.` : null)).join(''))).join('')}
  <p class="k-note">Jatah belajar mandiri hari ini: ${left} jam.</p>
  <div class="k-sec">Biaya & dana</div>${row('Dana wali', 'Untuk biaya sekolah', `<b>${rp(e.wallet)}</b>`)}${row('Tunggakan', e.outstanding > 0 ? 'Segera lunasi di Keuangan' : 'Tidak ada', `<b>${rp(e.outstanding)}</b>`)}
  <p class="k-note">Ujian, membaca materi, dan tugas belum bisa dikerjakan dari panel 3D.</p>`;
}
SERVICES.school = { title: 'Sekolah Kampung', icon: 'school', html: sekolahHtml,
  bind: (el, ctx) => el.addEventListener('click', async e => {
    const t = e.target.closest('[data-study]'); if (!t) return; const [subject, h] = t.dataset.study.split(':'); t.disabled = true;
    let r; try { r = await post('/api/edu/study', { subject, hours: +h }); } catch { r = { ok: false, error: 'Koneksi gagal.' }; }
    if (r?.ok && r.edu) { E.setEdu(r); ctx.res({ ok: true, msg: `Belajar mandiri ${h} jam tercatat.` }); } else ctx.res({ ok: false, error: r?.error || 'Gagal.' });
  }) };

// ——— Sosial & Pesan: kontak/NPC dari /api/rel/* (sistem relasi yang sama dengan 2D). Kartu NPC dan chat berbasis data nyata. ———
const SO = { view: 'list', id: null, ov: null, chat: null, prof: null, err: null, keep: false, role: null, lvl: 'quick', tab: 'identitas' };
const bar3 = (v, c) => `<span class="k-bar" style="display:inline-block;width:70px;vertical-align:middle"><i style="width:${Math.max(2, v)}%;background:${c}"></i></span>`;
async function soLoad() {
  SO.err = null;
  try {
    if (SO.view === 'chat') { const r = await SL.rd('/api/rel/chat/' + SO.id); if (r.ok) SO.chat = r; else { SO.err = r.error; SO.view = 'list'; } }
    if (SO.view === 'profile') { const r = await SL.rd('/api/rel/contact/' + SO.id); if (r.ok) SO.prof = r; else { SO.err = r.error; SO.view = 'list'; } }
    if (SO.view === 'list') { const r = await SL.rd('/api/rel/overview'); if (r.ok) SO.ov = r; else SO.err = r.error || 'Gagal memuat kontak.'; }
  } catch { SO.err = 'Koneksi gagal. Coba lagi.'; }
}
const privRow = p => `<div class="k-li k-row3" style="align-items:center"><span><b>${esc(p.label)}</b><small>${p.closed ? 'Tertutup' : esc(p.value) + ' · ' + (p.how === 'dekat' ? 'terbuka karena dekat' : 'sudah kamu tanyakan')}</small></span>${p.closed ? `<button class="k-btn" data-so="ask:${esc(p.ask)}" ${p.canAsk ? '' : 'disabled'}>${p.canAsk ? 'Tanyakan' : 'Tunggu dulu'}</button>` : ''}</div>`;
const kvRows = rows => rows.map(r => `<div class="k-li k-row3"><span><b>${esc(r.label)}</b><small>${esc(r.value)}</small></span></div>`).join('');
/** Kartu NPC bertingkat (3D PRD §C3): Ringkas (Quick Card) → Detail Status → Profil lengkap (8 tab). Model dari engine/npcprofile.js. */
function profileHtml(prof) {
  const c = prof.contact, q = PF.quick(c), lvl = SO.lvl || 'quick', seg = [['quick', 'Ringkas'], ['detail', 'Detail'], ['full', 'Profil lengkap']];
  let body = '';
  if (lvl === 'quick') body = `<p class="k-note">Minat: ${esc((c.interests || []).join(', ') || '—')}<br>Tujuan: ${esc(c.goal || '—')}</p><div class="k-sec">Ingatannya tentangmu</div>${(prof.memories || []).length ? prof.memories.map(m => `<p class="k-note" style="margin:4px 0">${esc(m.text)}</p>`).join('') : '<p class="k-note">Belum ada kejadian penting.</p>'}`;
  else if (lvl === 'detail') body = `<div class="k-sec">Status saat ini</div>${kvRows(PF.detail(prof))}`;
  else { const T = PF.tabs(prof, E.npcPrivacy(c), SO.seen), cur = PF.TABS.some(t => t.id === SO.tab) ? SO.tab : 'identitas', t = T[cur];
    body = `<div class="k-seg" role="tablist" style="flex-wrap:wrap;margin-top:8px">${PF.TABS.map(x => `<button role="tab" data-so="tab:${x.id}" aria-selected="${x.id === cur}" aria-pressed="${x.id === cur}">${esc(x.label)}</button>`).join('')}</div><div class="k-sec">${esc(PF.TABS.find(x => x.id === cur).label)}</div>${kvRows(t.rows)}${(t.priv || []).map(privRow).join('')}${t.note ? `<p class="k-note">${esc(t.note)}</p>` : ''}`; }
  const goB = lvl === 'full' && SO.tab === 'lokasi' ? PF.tabs(prof, E.npcPrivacy(c), SO.seen).lokasi.go : null;
  return `<div class="k-rt" style="justify-items:start"><button class="k-btn" data-so="chat:${esc(c.id)}">← Percakapan</button></div>
    <div class="k-sec">${esc(c.name)}${SO.role ? ` <span class="k-tag">${esc(SO.role)}</span>` : ''}</div><p class="k-note"><b>${esc(q.catLabel)}</b> · ${esc(q.persLabel)}<br>${q.age} tahun · ${esc(q.job)}<br>Suasana hati: ${esc(q.moodLabel)}</p>
    <div class="k-need"><span>Percaya</span>${bar3(q.trust, '#0E7490')}<b>${q.trust}</b></div><div class="k-need"><span>Dekat</span>${bar3(q.close, '#16A34A')}<b>${q.close}</b></div>
    <div class="k-seg" role="group" aria-label="Tingkat kartu" style="margin-top:8px">${seg.map(([v, l]) => `<button data-so="lvl:${v}" aria-pressed="${lvl === v}">${l}</button>`).join('')}</div>${body}${goB ? `<div class="k-rt" style="justify-items:start;margin-top:8px"><button class="k-btn" data-so="goplace:${esc(goB.id)}">Menuju ${esc(goB.label)}</button></div>` : ''}`;
}
function socialHtml() {
  const err = SO.err ? `<p class="k-note"><b>${esc(SO.err)}</b></p>` : '';
  if (SO.view === 'profile' && SO.prof) return `${err}${profileHtml(SO.prof)}`;
  if (SO.view === 'chat' && SO.chat) { const r = SO.chat, c = r.contact;
    return `${err}<div class="k-rt" style="justify-items:start;grid-auto-flow:column;gap:8px"><button class="k-btn" data-so="list">← Kontak</button><button class="k-btn" data-so="profile:${esc(c.id)}">Profil ${esc(c.name.split(' ')[0])}</button></div>
    <div class="k-sec">${esc(c.name)} · ${esc(c.catLabel)} · ${esc(r.stateLabel || '')}</div><p class="k-note" style="margin:0 0 6px">${esc(c.persLabel)} · ${c.avail?.ok ? 'tersedia' : esc(c.avail?.why || '')}</p>
    <div class="k-chat" id="k-clog">${(r.messages || []).map(m => `<div class="k-msg ${m.who === 'me' ? 'me' : 'them'}">${esc(m.text)}</div>`).join('') || '<p class="k-note">Belum ada pesan. Mulai dengan menyapa.</p>'}${r.typing ? `<div class="k-msg them"><i>${esc(c.name.split(' ')[0])} sedang mengetik…</i></div>` : ''}</div>
    ${(r.quick || []).length ? `<div class="k-chips">${r.quick.map(x => `<button class="k-btn" data-so="quick:${esc(x.k)}">${esc(x.l)}</button>`).join('')}</div>` : ''}
    ${c.alive === false ? '<p class="k-note"><b>Sudah meninggal dunia.</b> Kamu tidak bisa lagi mengirim pesan.</p>' : ''}<form class="k-form" data-kform="chat" ${c.alive === false ? 'hidden ' : ''}style="grid-auto-flow:column;grid-template-columns:1fr auto"><input class="k-qty" style="width:100%" name="t" maxlength="300" placeholder="Tulis pesan yang sopan…" autocomplete="off" aria-label="Pesan"><button class="k-btn pri">Kirim</button></form>`; }
  const ov = SO.ov; if (!ov) return `${err}<p class="k-note">Memuat kontak…</p>`;
  return `${err}<p class="k-note">Reputasi sosial ${ov.reputation?.score ?? '—'}/100 · ${ov.unread || 0} pesan baru</p><div class="k-sec">Kontak</div>` + (ov.contacts || []).map(c => `<button class="k-li k-row3" data-so="chat:${esc(c.id)}" style="width:100%;text-align:left"><span><b>${esc(c.name)}</b><small>${c.last ? esc((c.last.who === 'me' ? 'Kamu: ' : '') + c.last.text) : esc(c.catLabel) + ' · belum ada percakapan'}</small></span><span class="k-rt">${c.unread ? '<span class="k-tag">Baru</span>' : ''}</span></button>`).join('');
}
/** Daftar kontak relasi untuk menentukan rupa warga 3D (pekerjaan/umur/mood). [] bila belum ada/gagal. */
export async function loadResidentContacts() { try { const r = await SL.rd('/api/rel/overview'); return r.ok ? (r.contacts || []) : []; } catch { return []; } }
/** Hanya 1 dari 3 warga di jalan yang sudah kamu kenal (kontak relasi); sisanya orang asing — tidak punya kartu/info pribadi. */
export const isKnownResident = seed => seed % 3 === 0;
// Warga di dunia 3D ↔ kontak sistem relasi: warga ke-k (peran = ROLE_LIST) memakai kontak ke-(k mod jumlah kontak). Deterministik, tanpa data baru.
export async function npcPrep(npc, view = 'profile') {
  SO.keep = true; SO.role = npc.role; SO.seen = npc.region && E.regionInfo(npc.region) ? `${E.regionInfo(npc.region).wilayah} — ${E.regionInfo(npc.region).name}` : null; SO.view = 'list'; await soLoad();
  const cs = (SO.ov?.contacts || []).filter(c => c.alive !== false); if (!cs.length) { SO.keep = false; return false; }
  SO.id = cs[Math.floor(npc.seed / 3) % cs.length].id; SO.lvl = 'quick'; SO.view = view; await soLoad(); return SO.view === view;
}
/** Kontak relasi untuk warga 3D (untuk menu "Tanya info" tanpa membuka sheet). null bila belum ada kontak. */
export async function npcContact(npc) { return (await npcPrep(npc, 'profile')) ? SO.prof?.contact || null : null; }
SERVICES.social = { title: 'Sosial & Pesan', icon: 'people', html: socialHtml, prepare: () => { if (SO.keep) SO.keep = false; else { SO.view = 'list'; SO.role = null; } return soLoad(); },
  bind: (el, ctx) => {
    const go = async (view, id) => { SO.view = view; if (id) SO.id = id; await soLoad(); ctx.refresh(); const lg = el.querySelector('#k-clog'); if (lg) lg.scrollTop = lg.scrollHeight; };
    el.addEventListener('click', async e => { const t = e.target.closest('[data-so]'); if (!t) return; const [k, v] = t.dataset.so.split(':');
      if (k === 'goplace') { if (ctx.goTo) ctx.goTo(v); else ctx.toast('Buka peta 3D untuk menuju ke sana.'); return; }
      if (k === 'lvl') { SO.lvl = v; ctx.refresh(); return; } if (k === 'tab') { SO.tab = v; SO.lvl = 'full'; ctx.refresh(); return; }
      if (k === 'list') return go('list'); if (k === 'chat' || k === 'profile') { if (k === 'profile') { SO.lvl = 'quick'; } return go(k, v); }
      if (k === 'ask') { const r = E.askNpc(SO.prof.contact, v); ctx.toast(r.message || r.error); return go('profile'); }
      if (k === 'quick') { t.disabled = true; let r; try { r = await SL.act(`/api/rel/chat/${SO.id}/send`, { quick: v, idem: SL.newIdem('rc') }); } catch { r = { ok: false, error: 'Koneksi gagal.' }; } if (!r.ok) ctx.toast(r.error || 'Gagal.'); await go('chat'); } });
    el.addEventListener('submit', async e => { e.preventDefault(); const f = e.target.closest('[data-kform=chat]'); if (!f) return; const text = f.t.value.trim(); if (!text) return; f.querySelector('button').disabled = true;
      let r; try { r = await SL.act(`/api/rel/chat/${SO.id}/send`, { text, idem: SL.newIdem('rc') }); } catch { r = { ok: false, error: 'Koneksi gagal.' }; } if (!r.ok) ctx.toast(r.error || 'Gagal.'); await go('chat'); });
  } };

// ——— Pusat Marketplace: 4 marketplace fiktif lewat /api/mp/* (akun, katalog, keranjang, checkout bersama). Harga/stok/ongkir dihitung server. ———
const MK = { view: 'launcher', la: null, m: null, q: '', items: null, item: null, vr: null, qty: 1, cart: null, err: null, auth: 'masuk' };
const mkMarket = () => MK.la?.markets.find(x => x.id === MK.m);
const mkAuthNeeded = r => r && r.ok === false && ['mp-login', 'mp-noaccount'].includes(r.code);
async function mkLoad() {
  MK.err = null;
  try {
    if (MK.view === 'launcher') { const r = await MP.launcher(); if (r.ok) MK.la = r; else MK.err = r.error; return; }
    if (!MK.la) { const r = await MP.launcher(); if (r.ok) MK.la = r; }
    let r;
    if (MK.view === 'products') r = await MP.rd(MK.m, `products?${new URLSearchParams(MK.q ? { q: MK.q } : {})}`);
    else if (MK.view === 'product') r = await MP.rd(MK.m, `product/${encodeURIComponent(MK.id)}`);
    else if (MK.view === 'cart') r = await MP.rd(MK.m, 'cart');
    else return;
    if (mkAuthNeeded(r)) { MK.view = 'auth'; MK.auth = r.code === 'mp-noaccount' ? 'daftar' : 'masuk'; return; }
    if (!r.ok) { MK.err = r.error; MK.view = 'launcher'; return; }
    if (MK.view === 'products') MK.items = r.items; if (MK.view === 'product') { MK.item = r.item; MK.vr = r.item.variants[0].id; MK.qty = 1; } if (MK.view === 'cart') MK.cart = r;
  } catch { MK.err = 'Koneksi gagal. Coba lagi.'; MK.view = 'launcher'; }
}
const mkCard = it => row(it.name, `${it.disc ? '−' + it.disc + '% · ' : ''}★ ${it.rating} · ${(it.sold || 0).toLocaleString('id-ID')} terjual · ${esc(it.seller?.city || '')}${it.stock <= 0 ? ' · Habis' : ''}`, `<b>${rp(it.sale)}</b><button class="k-btn" data-mk="product:${esc(it.id)}">Lihat</button>`);
function marketHtml() {
  const err = MK.err ? `<p class="k-note"><b>${esc(MK.err)}</b></p>` : '', m = mkMarket(), back = '<button class="k-btn" data-mk="launcher">← Semua marketplace</button>';
  if (MK.view === 'auth' && m) { const reg = MK.auth === 'daftar';
    return `${err}<div class="k-rt" style="justify-items:start">${back}</div><div class="k-sec">${esc(m.name)} — ${reg ? 'Daftar akun' : 'Masuk'}</div><form class="k-form" data-mkform="auth">
      ${reg ? `<input class="k-qty" style="width:100%" name="name" placeholder="Nama lengkap" value="${esc(E.S?.player?.name || '')}" required>` : ''}<input class="k-qty" style="width:100%" name="username" placeholder="Username (huruf kecil, angka, _)" autocapitalize="none" required>
      ${reg ? `<input class="k-qty" style="width:100%" name="email" type="email" placeholder="Email game (nama@bizsim.test)" value="${esc(E.contactNow?.().email || '')}" required><input class="k-qty" style="width:100%" name="phone" type="tel" placeholder="Nomor HP game 0000-1234-5678" value="${esc(E.contactNow?.().phone || '')}" required>${addrFieldsHtml(MK.la.city, defaultAddrText(MK.la.city, E.addressNow?.()), { cls: 'k-qty', wrap: false })}
      <select class="k-qty" style="width:100%" name="city">${(MK.la.cities || []).map(c => `<option value="${esc(c.city)}" data-p="${esc(c.province)}"${c.city === MK.la.city ? ' selected' : ''}>${esc(c.city)}</option>`).join('')}</select><input type="hidden" name="province" value="${esc((MK.la.cities || []).find(c => c.city === MK.la.city)?.province || '')}">` : ''}
      <input class="k-qty" style="width:100%" name="password" type="password" placeholder="Password${reg ? ' (min. 8, huruf & angka)' : ''}" autocomplete="${reg ? 'new-password' : 'current-password'}" required>
      <div class="k-rt" style="justify-items:start"><button class="k-btn pri" type="submit">${reg ? 'Buat akun' : 'Masuk'}</button>${m.account ? '' : `<button class="k-btn" type="button" data-mk="authmode:${reg ? 'masuk' : 'daftar'}">${reg ? 'Sudah punya akun' : 'Daftar baru'}</button>`}</div></form>`; }
  if (MK.view === 'products') return `${err}<div class="k-rt" style="justify-items:start;grid-auto-flow:column;gap:8px">${back}<button class="k-btn" data-mk="cart">Keranjang</button></div><form class="k-form" data-mkform="search" style="grid-auto-flow:column;grid-template-columns:1fr auto"><input class="k-qty" style="width:100%" name="q" value="${esc(MK.q)}" placeholder="Cari produk…" aria-label="Cari produk"><button class="k-btn pri">Cari</button></form>${(MK.items || []).map(mkCard).join('') || '<p class="k-note">Tidak ada produk.</p>'}`;
  if (MK.view === 'product' && MK.item) { const it = MK.item, v = it.variants.find(x => x.id === MK.vr) || it.variants[0];
    return `${err}<div class="k-rt" style="justify-items:start"><button class="k-btn" data-mk="products">← Katalog</button></div><div class="k-sec">${esc(it.name)}</div><p class="k-note"><b>${rp(it.sale + v.price)}</b>${it.disc ? ` (−${it.disc}%)` : ''} · ${esc(it.seller.name)}, ${esc(it.seller.city)} · stok ${it.stock}<br>Estimasi tiba: reguler ${it.etaReg} hari, ekspres ${it.etaEks} hari<br>${esc(it.desc || '')}</p>
    ${it.variants.length > 1 ? `<div class="k-chips">${it.variants.map(x => `<button class="k-btn${x.id === MK.vr ? ' pri' : ''}" data-mk="var:${esc(x.id)}">${esc(x.label)}${x.price ? ` (+${rp(x.price)})` : ''}</button>`).join('')}</div>` : ''}
    <div class="k-chips"><button class="k-btn" data-mk="qty:-1" ${MK.qty <= 1 ? 'disabled' : ''}>−</button><b style="align-self:center">${MK.qty}</b><button class="k-btn" data-mk="qty:1" ${MK.qty >= Math.min(it.stock, 20) ? 'disabled' : ''}>+</button><button class="k-btn pri" data-mk="add" ${it.stock <= 0 ? 'disabled' : ''}>Tambah ke keranjang</button></div>`; }
  if (MK.view === 'cart' && MK.cart) { const c = MK.cart; if (!c.items.length) return `${err}<div class="k-rt" style="justify-items:start"><button class="k-btn" data-mk="products">← Katalog</button></div><p class="k-note">Keranjang kosong.</p>`;
    return `${err}<div class="k-rt" style="justify-items:start"><button class="k-btn" data-mk="products">← Katalog</button></div><div class="k-sec">Keranjang ${esc(m?.name || '')}</div>${c.items.map(x => { const key = `${esc(x.listing)}|${esc(x.variant)}`; return `<div class="k-li k-row3"><span><b>${esc(x.name)}</b><small>${x.variantLabel ? esc(x.variantLabel) + ' · ' : ''}${rp(x.unit)} × ${x.qty}${x.stock <= 0 ? ' · Habis' : x.qty > x.stock ? ' · stok kurang' : ''}</small></span><span class="k-rt"><label><input type="checkbox" data-mksel="${key}" ${x.selected ? 'checked' : ''} ${x.stock <= 0 ? 'disabled' : ''}> pilih</label><span><button class="k-btn" data-mk="dec:${key}|${x.qty}" ${x.qty <= 1 ? 'disabled' : ''}>−</button> <button class="k-btn" data-mk="inc:${key}|${x.qty}">+</button> <button class="k-btn" data-mk="del:${key}">Hapus</button></span></span></div>`; }).join('')}
    <p class="k-note">Subtotal (${c.selectedCount} dipilih): <b>${rp(c.subtotal)}</b></p><button class="k-btn pri" data-mk="checkout" ${c.selectedCount ? '' : 'disabled'}>Checkout</button>`; }
  const la = MK.la; if (!la) return `${err}<p class="k-note">Memuat marketplace…</p>`;
  return `${err}<p class="k-note">Empat marketplace fiktif dengan biaya dan promo berbeda. Akun dibuat per marketplace.</p>` + la.markets.map(m => row(m.name, `${m.tagline} · ★ ${m.rating} · ${m.productCount} produk · ${m.account ? '@' + m.account.username + (m.account.loggedIn ? ' (masuk)' : '') : 'belum punya akun'}`, `<button class="k-btn pri" data-mk="open:${esc(m.id)}">${m.account?.loggedIn ? 'Buka' : m.account ? 'Masuk' : 'Daftar'}</button>`)).join('');
}
function driveRows(here) {
  const V = E.vehicles(); if (!V.owned.length) return `<div class="k-sec">Menyetir sendiri</div><p class="k-note">Belum punya kendaraan. Beli di Dealer (Perkotaan/Metropolitan).</p>`;
  const d = E.dayNow();
  return `<div class="k-sec">Menyetir sendiri</div>` + V.owned.map(x => { const t = E.VH.VEHICLES[x.type];
    return E.regions().filter(r => r.id !== here).map(r => { const km = E.VH.intercityKm(here, r.id), need = km / (t.kmpl * E.VH.FUEL[x.fuelType].eff), why = x.oos > d ? 'Kendaraan di bengkel.' : !E.VH.simValid(V, E.VH.KINDS[t.kind].sim, d) ? `Butuh SIM ${E.VH.KINDS[t.kind].sim}.` : x.fuel + 1e-9 < need ? `BBM kurang (butuh ${Math.ceil(need * 10) / 10} L).` : NE.blockedReason() || null;
      return row(`${t.name} ${x.id} → ${r.wilayah}`, `${km} km · BBM ±${Math.ceil(need * 10) / 10} L · sisa ${n1v(x.fuel)} L`, btn(`data-vdrive="${x.id}:${r.id}"`, 'Setir', why, true) + (t.kind === 'mobil' ? btn(`data-vtol="${x.id}:${r.id}"`, `Via tol ${rp(E.tolInfo('mobil').quote(km))}`, why, true) : '')); }).join(''); }).join('');
}
SERVICES.terminal = {
  title: 'Terminal Antarwilayah', icon: 'bus',
  html: () => { const here = E.regionNow(), m = F.merchant('busantar'), ts = E.travelState(), open = m ? F.openNow(m) : false;
    const rows = E.regions().filter(r => r.id !== here).map(r => { const tr = E.tripFor(here, r.id), it = tr && F.item(tr.item); if (!it) return row(r.wilayah, 'Tiket belum termuat. Periksa koneksi.', ''); const reason = !open ? 'Terminal tutup (05:00–22:00).' : why(tr.min);
      return row(`${r.wilayah} — ${r.name}`, `${tr.min} menit · ${fxText(it.fx)} · ${r.blurb}`, `<b>${rp(it.price)}</b>${btn(`data-trip="${esc(r.id)}"`, 'Beli tiket', reason, true)}`); }).join('');
    return `${activityHtml()}${ts ? `<div class="k-note" role="status">Dalam perjalanan ke <b>${esc(E.regionInfo(ts.to).wilayah)}</b> — ${Math.round(ts.pct * 100)}%.</div>` : ''}<div class="k-sec">Kamu di ${esc(E.regionInfo(here).wilayah)} · ${esc(E.regionInfo(here).name)}</div>${rows}
    ${driveRows(here)}<p class="k-note">Perjalanan memakan waktu game dan ditampilkan di jalan antarwilayah. Menyetir sendiri memakai BBM, SIM, STNK, dan risiko kecelakaan kendaraanmu; kendaraan ikut ke wilayah tujuan.</p>`; },
  bind: (el, ctx) => el.addEventListener('click', e => { const b = e.target.closest('[data-trip]'); if (b) buyTrip(b.dataset.trip, ctx); const dv = e.target.closest('[data-vdrive]'); if (dv) { const [id, to] = dv.dataset.vdrive.split(':'); ctx.res(E.driveIntercity(id, to)); } const dt = e.target.closest('[data-vtol]'); if (dt) { const [id, to] = dt.dataset.vtol.split(':'); ctx.res(E.driveIntercity(id, to, { tol: true })); } }),
};
SERVICES.hub = { title: 'Pusat Marketplace', icon: 'store', html: marketHtml, prepare: () => { MK.view = 'launcher'; return mkLoad(); },
  bind: (el, ctx) => {
    const go = async (view, extra = {}) => { Object.assign(MK, { view }, extra); await mkLoad(); ctx.refresh(); };
    const cartOp = async (op, body) => { const r = await MP.act(MK.m, 'cart', { op, ...body }); if (!r.ok) ctx.toast(r.error || 'Gagal.'); await go('cart'); };
    el.addEventListener('click', async e => { const t = e.target.closest('[data-mk]'); if (!t) return; const i = t.dataset.mk.indexOf(':'), k = i < 0 ? t.dataset.mk : t.dataset.mk.slice(0, i), v = i < 0 ? '' : t.dataset.mk.slice(i + 1);
      if (k === 'launcher') return go('launcher'); if (k === 'authmode') { MK.auth = v; return ctx.refresh(); }
      if (k === 'open') { const m = MK.la.markets.find(x => x.id === v); MK.m = v; if (!m.account?.loggedIn) { MK.view = 'auth'; MK.auth = m.account ? 'masuk' : 'daftar'; return ctx.refresh(); } return go('products', { m: v, q: '' }); }
      if (k === 'products') return go('products'); if (k === 'cart') return go('cart'); if (k === 'product') return go('product', { id: v });
      if (k === 'var') { MK.vr = v; return ctx.refresh(); } if (k === 'qty') { MK.qty = Math.max(1, Math.min(Math.min(MK.item.stock, 20), MK.qty + Number(v))); return ctx.refresh(); }
      if (k === 'add') { t.disabled = true; const r = await MP.act(MK.m, 'cart', { op: 'add', listing: MK.item.id, variant: MK.vr, qty: MK.qty }); ctx.toast(r.ok ? 'Masuk keranjang.' : r.error || 'Gagal.'); return ctx.refresh(); }
      if (k === 'inc' || k === 'dec') { const [l, vv, q] = v.split('|'); return cartOp('set', { listing: l, variant: vv, qty: Number(q) + (k === 'inc' ? 1 : -1) }); }
      if (k === 'del') { const [l, vv] = v.split('|'); return cartOp('remove', { listing: l, variant: vv }); }
      if (k === 'checkout') { await openMpCheckout({ market: mkMarket(), onDone: () => go('cart') }); return go('cart'); } });
    el.addEventListener('change', e => { const c = e.target.closest('[data-mksel]'); if (c) { const [l, vv] = c.dataset.mksel.split('|'); cartOp('select', { listing: l, variant: vv, on: c.checked }); } });
    // Form daftar: kota → jalan milik wilayah kota itu + provinsi; alamat dirakit dari jalan + nomor (format alamat game).
    const syncAddr = f => { const q = n => f.elements[n]; if (!q('jalan')) return; q('address').value = joinAddr(q('jalan').value, Math.max(1, Math.min(999, Math.floor(Number(q('nomor').value) || 1)))); const o = q('city')?.selectedOptions[0]; if (o && q('province')) q('province').value = o.dataset.p || ''; };
    el.addEventListener('change', e => { const f = e.target.closest('[data-mkform=auth]'); if (!f || !f.elements.jalan) return;
      if (e.target.name === 'city') { const st = streetsOf(e.target.value); f.elements.jalan.innerHTML = st.map(x => `<option>${esc(x)}</option>`).join(''); } syncAddr(f); });
    el.addEventListener('submit', async e => { e.preventDefault(); const f = e.target.closest('[data-mkform]'); if (!f) return;
      if (f.dataset.mkform === 'auth') syncAddr(f);
      if (f.dataset.mkform === 'search') return go('products', { q: f.q.value.trim() });
      const reg = MK.auth === 'daftar', body = Object.fromEntries(new FormData(f)); f.querySelector('button[type=submit]').disabled = true;
      let r; try { r = await MP.act(MK.m, reg ? 'register' : 'login', body); } catch { r = { ok: false, error: 'Koneksi gagal.' }; }
      if (!r.ok) { ctx.toast(r.error || 'Gagal.'); f.querySelector('button[type=submit]').disabled = false; return; }
      ctx.toast(r.msg || 'Berhasil.'); MK.la = null; await go('products', { q: '' }); });
  } };

// ——— Tas & Inventaris (V3 Master §7): 5 baris, berat, tas, gudang rumah. Aturan di engine/storage.js (satu sumber dengan 2D). ———
const STG = NE.ST;
function invGridHtml() {
  const L = E.S.life; STG.ensure(L); const u = STG.usage(L), cells = [];
  for (const [key, v] of Object.entries(L.inventory)) { const n = v.uses != null ? 1 : v.qty, stacks = Math.ceil(n / STG.CFG.stack); for (let i = 0; i < stacks; i++) cells.push({ key, v, n: Math.min(STG.CFG.stack, n - i * STG.CFG.stack) }); }
  const total = u.slotMax, cols = STG.CFG.cols + Math.ceil((total - STG.CFG.rows * STG.CFG.cols) / STG.CFG.rows);
  let g = ''; for (let i = 0; i < total; i++) { const c = cells[i]; g += c ? `<button class="k-slot on" data-slot="${esc(c.key)}" title="${esc(c.v.name)}"><b>${esc(c.v.name.slice(0, 9))}</b><small>${c.v.uses != null ? c.v.uses + '×' : '×' + c.n}</small></button>` : '<span class="k-slot"></span>'; }
  return `<div class="k-slots" id="invgrid" data-rows="${STG.CFG.rows}" style="grid-template-columns:repeat(${cols},1fr)">${g}</div>`;
}
const bar = (label, val, max, bad) => `<div class="k-need"><span>${label}</span><div class="k-bar"><i class="${bad ? 'critical' : 'ok'}" style="width:${Math.min(100, Math.round(val / max * 100))}%"></i></div><b>${Math.round(val / max * 100)}%</b></div>`;
function invHtmlFull() {
  const L = E.S.life; STG.ensure(L); const u = STG.usage(L), sp = Math.round(STG.speedFactor(L) * 100);
  const bag = L.bag ? `${esc(STG.BAGS[L.bag.id].name)} · kondisi ${Math.round(L.bag.dur)}%${L.bag.dur <= 0 ? ' (rusak)' : ''}` : 'Tidak memakai tas';
  const bags = [...Object.entries(L.inventory), ...Object.entries(L.stash)].filter(([, v]) => v.bag).map(([k, v]) => row(v.name + (v.dur != null ? ` (${Math.round(v.dur)}%)` : ''), `+${STG.BAGS[v.bag].slots} slot · +${STG.BAGS[v.bag].kg} kg`, btn(`data-equip="${esc(k)}"`, 'Pakai', null)) ).join('');
  const stash = Object.entries(L.stash).map(([k, v]) => row(v.name, `Jumlah ${v.uses ?? v.qty} · ${(((v.uses != null ? 1 : v.qty) * STG.unitKg(v))).toFixed(1)} kg`, btn(`data-stash="${esc(k)}"`, 'Ambil', null))).join('');
  return `${bar('Slot', u.slots, u.slotMax, u.slots >= u.slotMax)}${bar('Berat', u.kg, u.kgMax, u.ratio > 1)}
  <p class="k-note" style="margin:4px 0">${u.kg} / ${u.kgMax} kg · ${u.slots} / ${u.slotMax} slot · kecepatan jalan ${sp}%${u.ratio > 1 ? ' — <b>kelebihan beban</b>, tas cepat aus' : ''}</p>
  ${invGridHtml()}
  <div class="k-sec">Tas</div>${row(bag, 'Kapasitas tas menurun saat aus. Beban berlebih mengikis tas.', L.bag ? btn('data-unbag', 'Lepas', null) : '')}${bags}
  <div class="k-sec">Gudang rumah</div>${stash || '<p class="k-note">Kosong. Barang yang tidak muat di inventaris disimpan di sini, tidak hilang.</p>'}`;
}
SERVICES.inv = { title: 'Tas & Inventaris', icon: 'box', html: invHtmlFull,
  bind: (el, ctx) => el.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; let r = null;
    if (t.dataset.equip) r = STG.equipBag(E.S.life, t.dataset.equip);
    else if (t.hasAttribute('data-unbag')) r = STG.unequipBag(E.S.life);
    else if (t.dataset.stash) r = STG.fromStash(E.S.life, t.dataset.stash);
    else if (t.dataset.slot) { const v = E.S.life.inventory[t.dataset.slot]; if (v && v.kind === 'konsumsi') { ctx.res(NE.consume(t.dataset.slot)); return; } ctx.toast(v ? `${v.name}: tidak bisa dipakai langsung.` : ''); return; }
    if (r) { if (!r.ok) ctx.toast(r.error); E.save(); ctx.refresh(); }
  }) };
export const hasService = id => !!SERVICES[id];
