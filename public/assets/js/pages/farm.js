// Poin 7 — Tani, ternak & perikanan (2D). Semua logika ada di engine/farm.js lewat Core; halaman ini hanya tampilan + tombol.
import * as E from '../engine/core.js';
import { mountShell } from '../ui/shell.js';
import { get } from '../ui/api.js';
import { rp, icon, empty, esc, $, $$, toast } from '../ui/ui.js';

const { FM, FC } = E; const page = await mountShell('farm', 'Tani & Ternak');
let tab = (location.hash.slice(1) || 'ringkasan'); const TABS = [['ringkasan', 'Ringkasan'], ['lahan', 'Lahan & Tanaman'], ['ternak', 'Ternak & Ikan'], ['gudang', 'Gudang & Jual'], ['olah', 'Olah & Kirim ke Usaha']];
if (!TABS.some(t => t[0] === tab)) tab = 'ringkasan';
const F = () => E.farm(), day = () => E.dayNow(), env = () => ({ seed: E.S.seed, eco: E.S.economy, day: day() });
const n1 = v => (+v).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const away = () => E.regionNow() !== FC.FARM_REGION;
const style = document.createElement('style');
style.textContent = `.fm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}.fm-card{border:1px solid var(--border);border-radius:8px;padding:12px;background:var(--surface)}.fm-card h4{margin:0 0 4px}.fm-bar{height:6px;background:var(--surface-2);border-radius:3px;margin:4px 0 8px;overflow:hidden}.fm-bar i{display:block;height:100%;background:var(--green-ink,#2a7)}.fm-bar.warn i{background:var(--red-ink,#c33)}.fm-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.fm-muted{font-size:12.5px;color:var(--muted)}.fm-alert{padding:8px 12px;border-left:3px solid var(--red-ink,#c33);background:var(--surface-2);margin-bottom:6px;border-radius:4px;font-size:13px}`;
document.head.appendChild(style);
page.innerHTML = `<div class="page-head"><div><p>Kebun, sawah, kandang, kolam, stup, dan rumah kupu-kupu. Pekerjaan lapangan dilakukan di Pedesaan dan memakan waktu game; hasilnya dijual ke pasar atau dikirim jadi bahan baku usaha kamu. Semua angka SIMULATED.</p></div></div><div class="tabs" role="tablist" id="ftabs"></div><div id="fbody" style="margin-top:16px"></div>`;

const bar = (v, warnBelow = 0) => `<div class="fm-bar ${v < warnBelow ? 'warn' : ''}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div>`;
const act = (a, data, label, cls = 'btn sm') => `<button class="${cls}" data-act="${a}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`;

function ringkasan() {
  const f = F(), al = FM.alerts(f, day()), cover = FM.feedCover(f), val = FM.farmValue(f, E.S.seed, E.S.economy, day());
  const st = f.stats || {}; const rows = [['Nilai aset (gudang + ternak)', rp(val)], ['Pendapatan tani (total)', rp(st.revenue || 0)], ['Biaya tani (total)', rp(st.cost || 0)], ['Lahan / kandang', `${f.plots.length} / ${f.houses.length}`], ['Kelompok ternak', f.herds.length]];
  return `<div class="fm-grid">${rows.map(r => `<div class="fm-card"><div class="fm-muted">${r[0]}</div><h4>${r[1]}</h4></div>`).join('')}
  <div class="fm-card"><div class="fm-muted">Buruh tani</div><h4>${f.hired ? 'Aktif' : 'Tidak ada'}</h4><div class="fm-muted">Rp ${FC.HIRE_DAILY.toLocaleString('id-ID')}/hari — menyiram, memupuk, menyemprot, membersihkan, mengobati, memanen otomatis.</div><div class="fm-row">${act('hire', { on: f.hired ? 0 : 1 }, f.hired ? 'Berhentikan' : 'Sewa buruh')}</div></div></div>
  <h3 style="margin-top:18px">Peringatan</h3>${al.length ? al.map(a => `<div class="fm-alert">${esc(a.text)}</div>`).join('') : '<p class="fm-muted">Tidak ada peringatan.</p>'}
  <h3 style="margin-top:18px">Cadangan pakan</h3>${Object.keys(cover).length ? Object.entries(cover).map(([k, v]) => `<div>${esc(FC.INPUTS[k].name)}: ${n1(v.stock)} kg · ±${v.days} hari <span class="fm-muted">(${n1(v.perDay)} kg/hari)</span>${bar(Math.min(100, v.days * 10), 30)}</div>`).join('') : '<p class="fm-muted">Belum ada ternak.</p>'}
  <h3 style="margin-top:18px">Catatan terakhir</h3>${(f.log || []).slice(0, 10).map(l => `<div class="fm-muted">Hari ke-${l.day + 1}: ${esc(l.text)}</div>`).join('') || '<p class="fm-muted">Belum ada catatan.</p>'}`;
}
function facilityShop(kinds) {
  return `<div class="fm-grid">${kinds.map(k => { const fc = FC.FACILITIES[k]; const land = fc.kind === 'plot'; return `<div class="fm-card"><h4>${esc(fc.name)}</h4><div class="fm-muted">${esc(fc.desc || '')}${fc.cap ? ` Kapasitas ${fc.cap.toLocaleString('id-ID')}.` : ''}</div><div class="fm-muted">Beli ${rp(fc.buy)}${land ? ` · sewa ${rp(fc.rentMonthly)}/bln` : ''}</div><div class="fm-row">${act('facility', { kind: k, tenure: 'milik' }, 'Beli')}${land ? act('facility', { kind: k, tenure: 'sewa' }, 'Sewa') : ''}</div></div>`; }).join('')}</div>`;
}
function lahan() {
  const f = F(), d = day();
  const plots = f.plots.map(p => { const c = p.crop, cd = c && FC.CROPS[c.id], pr = c ? FM.cropProgress(p, d) : 0;
    return `<div class="fm-card"><h4>${esc(FC.FACILITIES[p.kind].name)} ${esc(p.id)} <span class="fm-muted">(${p.tenure})</span></h4><div class="fm-muted">Kesuburan ${n1(p.fert)}%</div>${bar(p.fert, 30)}${c ? `<b>${esc(cd.name)}</b> — ${Math.min(100, Math.round(pr * 100))}% ${pr >= 1 ? '· SIAP PANEN' : ''}${bar(pr * 100)}<div class="fm-muted">Air ${Math.round(c.water)}% · Hama ${Math.round(c.pest)}% · Sehat ${Math.round(c.health)}%</div><div class="fm-row">${pr >= 1 ? act('harvest', { id: p.id }, 'Panen', 'btn sm primary') : ''}${act('care', { id: p.id, what: 'siram' }, 'Siram')}${act('care', { id: p.id, what: 'pupuk' }, 'Pupuk')}${act('care', { id: p.id, what: 'semprot' }, 'Semprot')}</div>`
      : `<div class="fm-muted">Kosong${p.last ? ` (terakhir: ${esc(FC.CROPS[p.last]?.name || p.last)})` : ''}</div><div class="fm-row">${Object.values(FC.CROPS).filter(x => x.plot === p.kind).map(x => act('plant', { id: p.id, crop: x.id }, `${esc(x.name)} · ${rp(x.seed)}`)).join('')}</div>`}</div>`; }).join('');
  const inputs = ['pupuk', 'pestisida'].map(k => `<div class="fm-card"><h4>${esc(FC.INPUTS[k].name)}</h4><div class="fm-muted">Stok ${n1(f.inputs[k] || 0)} ${esc(FC.INPUTS[k].unit)} · ${rp(FC.INPUTS[k].price)}/${esc(FC.INPUTS[k].unit)}</div><div class="fm-row">${act('input', { id: k, qty: 10 }, 'Beli 10')}${act('input', { id: k, qty: 50 }, 'Beli 50')}</div></div>`).join('');
  return `${away() ? `<div class="fm-alert">Kamu sedang tidak di Pedesaan — kerja lapangan (tanam, siram, panen) harus dilakukan langsung di sana. Membeli bahan & lahan tetap bisa dari sini (biaya jarak 5%).</div>` : ''}<h3>Petak saya</h3>${plots ? `<div class="fm-grid">${plots}</div>` : empty('land', 'Belum punya lahan', 'Beli atau sewa sawah/kebun di bawah.')}<h3 style="margin-top:18px">Bahan tani</h3><div class="fm-grid">${inputs}</div><h3 style="margin-top:18px">Beli / sewa lahan</h3>${facilityShop(['sawah', 'kebun'])}`;
}
function ternak() {
  const f = F(); const herds = f.herds.map(h => { const v = FM.herdView(f, h), sp = FC.ANIMALS[h.sp], house = f.houses.find(x => x.id === h.house);
    return `<div class="fm-card"><h4>${esc(sp.name)} ×${h.count} <span class="fm-muted">${esc(h.id)}</span></h4><div class="fm-muted">Umur ${h.age} hari · bobot ${n1(h.weight)} kg ${v.ready ? '· SIAP JUAL' : ''}</div><div class="fm-muted">Kesehatan ${Math.round(h.health)}% ${h.sick ? '· <b style="color:var(--red-ink)">SAKIT</b>' : ''}${h.vaccUntil > day() ? ' · tervaksin' : ''}</div>${bar(h.health, 40)}<div class="fm-muted">Kandang bersih ${Math.round(house?.cleanliness ?? 0)}%</div>${bar(house?.cleanliness ?? 0, 30)}
    <div class="fm-row">${act('herdcare', { id: h.id, what: 'bersih' }, 'Bersihkan')}${h.sick ? act('herdcare', { id: h.id, what: 'obati' }, 'Obati') : ''}${act('herdcare', { id: h.id, what: 'vaksin' }, 'Vaksin')}</div>
    <div class="fm-row">${sp.liveKg > 0 ? act('sellherd', { id: h.id, qty: h.count, mode: 'hidup' }, 'Jual hidup (semua)') : ''}${sp.meat ? act('sellherd', { id: h.id, qty: h.count, mode: 'potong' }, 'Potong (semua)') : ''}</div></div>`; }).join('');
  const buy = Object.values(FC.ANIMALS).map(sp => { const fc = FC.FACILITIES[sp.house], hs = f.houses.filter(h => h.kind === sp.house), price = FM.babyPrice(E.S.seed, E.S.economy, sp.id, day()); const free = hs.reduce((s, h) => s + FM.houseFree(f, h.id), 0);
    return `<div class="fm-card"><h4>${esc(sp.name)}</h4><div class="fm-muted">Bibit ${rp(price)} · ${esc(fc.name)} (muat ${free})</div><div class="fm-row">${hs.length ? [1, 10, 50].map(q => act('buyanimal', { sp: sp.id, qty: q, house: hs.find(h => FM.houseFree(f, h.id) >= q * sp.slot)?.id || hs[0].id }, `Beli ${q}`)).join('') : '<span class="fm-muted">Belum punya ' + esc(fc.name.toLowerCase()) + '</span>'}</div></div>`; }).join('');
  const feed = ['pakanunggas', 'pakanternak', 'pakanikan', 'sirup', 'nektar', 'obathewan', 'vaksin'].filter(k => FC.INPUTS[k]).map(k => `<div class="fm-card"><h4>${esc(FC.INPUTS[k].name)}</h4><div class="fm-muted">Stok ${n1(f.inputs[k] || 0)} ${esc(FC.INPUTS[k].unit)} · ${rp(FC.INPUTS[k].price)}/${esc(FC.INPUTS[k].unit)}</div><div class="fm-row">${act('input', { id: k, qty: 10 }, 'Beli 10')}${act('input', { id: k, qty: 50 }, 'Beli 50')}</div></div>`).join('');
  return `<h3>Kelompok ternak & ikan</h3>${herds ? `<div class="fm-grid">${herds}</div>` : empty('land', 'Belum ada ternak', 'Bangun kandang/kolam lalu beli bibit.')}<h3 style="margin-top:18px">Beli bibit & hewan</h3><div class="fm-grid">${buy}</div><h3 style="margin-top:18px">Pakan & obat</h3><div class="fm-grid">${feed}</div><h3 style="margin-top:18px">Bangun kandang</h3>${facilityShop(['kandangunggas', 'kandangternak', 'kolam', 'stup', 'rumahkupu'])}`;
}
function gudang() {
  const f = F(), items = Object.entries(f.store).filter(([, q]) => q > 0);
  return items.length ? `<div class="fm-grid">${items.map(([k, q]) => { const p = FC.PRODUCTS[k], price = FM.priceOf(E.S.seed, E.S.economy, k, day()), rem = FM.pasarRemaining(f, env(), k); return `<div class="fm-card"><h4>${esc(p.name)}</h4><div>${n1(q)} ${esc(p.unit)}</div><div class="fm-muted">Harga pasar ${rp(price)}/${esc(p.unit)} · pengepul ×${FC.CHANNELS.pengepul.mult} · kuota pasar hari ini ${n1(rem)}</div><div class="fm-row">${act('sell', { item: k, qty: q, channel: 'pasar' }, 'Jual ke pasar')}${act('sell', { item: k, qty: q, channel: 'pengepul' }, 'Jual ke pengepul')}</div></div>`; }).join('')}</div>` : empty('box', 'Gudang hasil kosong', 'Panen tanaman atau tunggu ternak berproduksi.');
}
function olah() {
  const f = F(), rec = Object.values(FC.RECIPES).map(r => `<div class="fm-card"><h4>${esc(r.name)}</h4><div class="fm-muted">${esc(FC.PRODUCTS[r.from].name)} → ${esc(FC.PRODUCTS[r.to].name)} · stok ${n1(f.store[r.from] || 0)}</div><div class="fm-row">${act('process', { recipe: r.id, qty: f.store[r.from] || 0 }, 'Olah semua')}</div></div>`).join('');
  const biz = E.S.businesses.filter(b => b.status === 'buka' && FC.ACCEPT[b.typeId]);
  const items = Object.entries(f.store).filter(([, q]) => q > 0);
  const ship = biz.length && items.length ? biz.map(b => `<div class="fm-card"><h4>${esc(b.name || b.typeId)} <span class="fm-muted">#${b.bid}</span></h4>${items.filter(([k]) => FC.ACCEPT[b.typeId].includes(k)).map(([k, q]) => `<div class="fm-row" style="align-items:center"><span>${esc(FC.PRODUCTS[k].name)} (${n1(q)} ${esc(FC.PRODUCTS[k].unit)})</span>${act('ship', { bid: b.bid, item: k, qty: q }, 'Kirim semua')}</div>`).join('') || '<div class="fm-muted">Tidak ada hasil yang dipakai usaha ini.</div>'}</div>`).join('') : '<p class="fm-muted">Butuh usaha yang memakai stok (warung, minimarket, restoran, coffee shop, toko online) dan hasil di gudang. Pengiriman menanggung ongkir sesuai jarak & risiko rusak.</p>';
  const proc = (f.proc || []).length ? (f.proc || []).map(p => `<div class="fm-muted">Olahan ${esc(FC.PRODUCTS[p.to]?.name || p.to)} (${n1(p.out)}) siap hari ke-${p.ready + 1}</div>`).join('') : '';
  return `<h3>Pengolahan</h3><div class="fm-grid">${rec}</div>${proc}<h3 style="margin-top:18px">Kirim ke usaha saya</h3><div class="fm-grid">${ship}</div><h3 style="margin-top:18px">Jual lewat Seller Center</h3>${sellerBlock()}`;
}
let sellerProds = null;
async function loadSeller() { try { const r = await get('/api/sell/products'); sellerProds = r && r.ok ? (r.items || []).filter(p => !(p.cost > 0)) : []; } catch { sellerProds = []; } if (tab === 'olah') render(); }
function sellerBlock() {
  const items = Object.entries(F().store).filter(([, q]) => Math.floor(q) >= 1); if (sellerProds == null) { loadSeller(); return '<p class="fm-muted">Memuat produk Seller Center…</p>'; }
  if (!sellerProds.length) return '<p class="fm-muted">Belum ada produk Seller Center bermodal Rp 0 (barang hasil sendiri). Buat produknya di Seller Center dengan modal 0 agar stok dari kebun tidak dibayar dua kali.</p>';
  if (!items.length) return '<p class="fm-muted">Gudang hasil kosong.</p>';
  return `<div class="fm-card"><div class="fm-row" style="align-items:center"><select id="sl-prod">${sellerProds.map(p => `<option value="${esc(p.id)}">${esc(p.name)} (stok ${p.stock})</option>`).join('')}</select><select id="sl-item">${items.map(([k, q]) => `<option value="${k}">${esc(FC.PRODUCTS[k].name)} (${n1(q)})</option>`).join('')}</select><input id="sl-qty" type="number" min="1" value="1" style="width:90px">${act('toseller', {}, 'Kirim ke Seller Center')}</div></div>`;
}
const VIEWS = { ringkasan, lahan, ternak, gudang, olah };
function render() {
  $('#ftabs').innerHTML = TABS.map(([id, l]) => `<button class="tab" role="tab" aria-selected="${tab === id}" data-tab="${id}">${l}</button>`).join('');
  $('#fbody').innerHTML = VIEWS[tab]();
}
const run = r => { if (r?.ok) toast(r.msg || 'Berhasil.'); else toast(r?.error || 'Gagal.', 'err'); render(); };
page.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; history.replaceState(null, '', '#' + tab); return render(); }
  const b = e.target.closest('[data-act]'); if (!b) return; const d = b.dataset, a = d.act;
  if (a === 'facility') return run(E.farmBuyFacility(d.kind, d.tenure));
  if (a === 'plant') return run(E.farmPlant(d.id, d.crop));
  if (a === 'care') return run(E.farmCare(d.id, d.what));
  if (a === 'harvest') return run(E.farmHarvest(d.id));
  if (a === 'input') return run(E.farmBuyInput(d.id, +d.qty));
  if (a === 'buyanimal') return run(E.farmBuyAnimals(d.sp, +d.qty, d.house));
  if (a === 'herdcare') return run(E.farmHerdCare(d.id, d.what));
  if (a === 'sellherd') return run(E.farmSellHerd(d.id, +d.qty, d.mode));
  if (a === 'sell') return run(E.farmSell(d.item, +d.qty, d.channel));
  if (a === 'process') return run(E.farmProcess(d.recipe, +d.qty));
  if (a === 'hire') return run(E.farmHire(d.on === '1'));
  if (a === 'toseller') { E.farmToSeller($('#sl-prod').value, $('#sl-item').value, +$('#sl-qty').value).then(run); return; }
  if (a === 'ship') return run(E.farmToBusiness(+d.bid, d.item, +d.qty));
});
E.on('change', render); render();
