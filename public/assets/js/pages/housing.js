// Poin 10 — Hunian (2D): sewa/beli rumah, bangun di tanah milik, perawatan, renovasi, interior, pindah. Logika di engine/housing.js lewat Core.
import * as E from '../engine/core.js';
import { mountShell } from '../ui/shell.js';
import { rp, empty, esc, toast } from '../ui/ui.js';

const { HS } = E; const page = await mountShell('housing', 'Hunian');
const style = document.createElement('style');
style.textContent = `.hs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.hs-card{border:1px solid var(--border);border-radius:8px;padding:12px;background:var(--surface)}.hs-card h4{margin:0 0 4px}.hs-muted{color:var(--text-2,#64748b);font-size:.85rem}.hs-alert{border-left:3px solid #f59e0b;background:rgba(245,158,11,.1);padding:8px 10px;margin:6px 0;border-radius:4px}.hs-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.hs-tag{display:inline-block;padding:1px 8px;border-radius:99px;background:var(--accent-bg,#e0e7ff);font-size:.75rem;margin-left:6px}`;
document.head.appendChild(style);
const btn = (a, v, label, dis) => `<button class="btn sm" data-act="${a}" data-v="${esc(v)}"${dis ? ` disabled title="${esc(dis)}"` : ''}>${label}</button>`;
const reg = id => E.regions().find(r => r.id === id)?.wilayah || id;

function unitCard(u, h, d) {
  const t = HS.TYPES[u.typeId], here = E.regionNow() === u.region, away = here ? null : `Datang ke ${reg(u.region)} dulu.`, live = h.live === u.id;
  const rooms = Object.entries(HS.ROOMS).map(([k, r]) => { const l = u.reno[k] || 0, nx = HS.RENO[l]; return `<div class="hs-muted">${esc(r.label)}: ${l ? esc(HS.RENO[l - 1].label) : 'Standar'}${u.tenure === 'milik' && nx ? ' ' + btn('reno', u.id + ':' + k, `Renovasi → ${esc(nx.label)} ${rp(Math.round(Math.max(u.paid, t.price * 0.5) * nx.cost / 10000) * 10000)}`, away) : ''}</div>`; }).join('');
  const furn = Object.values(HS.FURN).map(f => u.furn.includes(f.id) ? `<span class="hs-tag">${esc(f.name)}</span>` : btn('furn', u.id + ':' + f.id, `+ ${esc(f.name)} ${rp(f.price)}`, away)).join(' ');
  return `<div class="hs-card"><h4>${esc(t.name)}<span class="hs-tag">${u.tenure === 'milik' ? 'Milik' : 'Sewa'}</span>${live ? '<span class="hs-tag">Ditinggali</span>' : ''}</h4>
  <div class="hs-muted">${esc(reg(u.region))} · ${t.m2} m² · kondisi ${Math.round(u.cond)}% · ${u.tenure === 'milik' ? 'nilai ' + rp(HS.valueOf(u, d)) : `sewa ${rp(u.rent)}/bln · deposit ${rp(u.deposit)}${h.arrears[u.id] ? ` · <b>tunggakan ${rp(h.arrears[u.id])}</b>` : ''}`}</div>
  <div style="margin-top:6px">${rooms}</div><div class="hs-row">${furn}</div>
  <div class="hs-row">${live ? '' : btn('move', u.id, 'Pindah ke sini', away)}${btn('maint', u.id, `Rawat ${rp(HS.maintainCost(u))}`, away)}${u.tenure === 'milik' ? btn('sell', u.id, 'Jual', away || (live ? 'Pindah dulu.' : null)) : btn('endrent', u.id, 'Akhiri sewa', away || (live ? 'Pindah dulu.' : null))}</div></div>`;
}
function render() {
  const h = E.housing(), d = E.dayNow(), here = E.regionNow(), live = E.housingLive(), al = E.housingAlerts(), sites = E.landSites();
  const owned = h.units.map(u => unitCard(u, h, d)).join('');
  const market = HS.typesIn(here).map(t => { const q = E.housingQuote(t.id), has = HS.unitIn(h, here); return `<div class="hs-card"><h4>${esc(t.name)}</h4><div class="hs-muted">${t.m2} m² · beli ${rp(q.price)} (+ pajak & notaris ${rp(q.tax + q.notary)}) · sewa ${rp(HS.rentOf(E.S.seed, t.id, d))}/bln</div><div class="hs-row">${btn('buy', t.id, 'Beli', has ? 'Sudah punya hunian di wilayah ini.' : null)}${btn('rent', t.id, 'Sewa', has ? 'Sudah punya hunian di wilayah ini.' : null)}</div></div>`; }).join('');
  const land = sites.map(s => { const bl = HS.typesIn(s.region).filter(t => t.build), away = E.regionNow() === s.region ? null : `Datang ke ${reg(s.region)} dulu.`;
    return `<div class="hs-card"><h4>${esc(s.name)}</h4><div class="hs-muted">${s.area} m² · ${esc(reg(s.region))}${s.build ? ` · dibangun ${esc(HS.TYPES[s.build.typeId].name)} ${Math.round(HS.buildProgress(s.build, d) * 100)}% (selesai hari ke-${s.build.endDay + 1})` : s.unit ? ' · sudah ada rumah' : ''}</div>${s.locked ? '' : `<div class="hs-row">${bl.map(t => btn('build', s.iid + ':' + t.id, `Bangun ${esc(t.name)} ${rp(HS.buildCost(t.id) + HS.permitFee(t.id))} · ±${HS.buildDays(E.S.seed, s.iid, t.id)} hr`, away)).join('') || '<span class="hs-muted">Tidak ada tipe yang bisa dibangun.</span>'}</div>`}</div>`; }).join('');
  page.innerHTML = `<div class="page-head"><div><p>Satu hunian per wilayah. Rumah keluarga di wilayah asal gratis; hunian lain disewa, dibeli, atau dibangun di tanah milik. Urusan hunian dilakukan langsung di wilayahnya.</p></div></div>
  <p class="hs-muted">Kamu di <b>${esc(reg(here))}</b> · tinggal di: <b>${live ? esc(HS.TYPES[live.typeId].name) + ' (' + esc(reg(live.region)) + ')' : 'rumah keluarga (' + esc(reg(E.homeRegion())) + ')'}</b> · aset hunian ${rp(HS.netWorth(h, d))} · alamat: ${esc(E.addressNow().text || '')}</p>
  ${al.map(a => `<div class="hs-alert">${esc(a.text)}</div>`).join('')}
  ${live ? '' : `<p class="hs-muted">Tinggal di rumah keluarga: tanpa sewa, tanpa renovasi/interior.</p>`}
  <h3>Hunian saya</h3>${owned ? `<div class="hs-grid">${owned}</div>` : empty('info', 'Belum punya hunian sendiri', 'Sewa atau beli di wilayah tempatmu berada.')}
  ${h.units.some(u => u.id === h.live) ? `<div class="hs-row">${btn('family', '', 'Kembali ke rumah keluarga')}</div>` : ''}
  <h3 style="margin-top:18px">Sewa / beli di ${esc(reg(here))}</h3><div class="hs-grid">${market}</div>
  <h3 style="margin-top:18px">Bangun di tanah milikmu</h3>${land ? `<div class="hs-grid">${land}</div>` : empty('info', 'Belum punya tanah', 'Beli tanah di Investasi, lalu bangun rumah di sini.')}`;
}
page.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return; const a = b.dataset.act, [x, y] = b.dataset.v.split(':'); let r;
  if (a === 'buy') r = E.housingBuy(x); else if (a === 'rent') r = E.housingRent(x); else if (a === 'sell') r = E.housingSell(x); else if (a === 'endrent') r = E.housingEndRent(x);
  else if (a === 'maint') r = E.housingMaintain(x); else if (a === 'reno') r = E.housingRenovate(x, y); else if (a === 'furn') r = E.housingFurnish(x, y);
  else if (a === 'move') r = E.housingMove(x); else if (a === 'family') r = E.housingMove(null); else if (a === 'build') r = E.housingBuild(x, y);
  if (r) toast(r.ok ? (r.msg || 'Berhasil.') : r.error, r.ok ? undefined : 'error'); render();
});
render(); setInterval(render, 5000);
