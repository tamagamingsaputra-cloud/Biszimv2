// Poin 9 — Kendaraan, BBM, servis, STNK, SIM & lalu lintas (2D). Logika di engine/vehicle.js lewat Core; halaman ini hanya tampilan + tombol.
import * as E from '../engine/core.js';
import { mountShell } from '../ui/shell.js';
import { rp, empty, esc, toast } from '../ui/ui.js';

const { VH } = E; const page = await mountShell('vehicle', 'Kendaraan');
const style = document.createElement('style');
style.textContent = `.vh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}.vh-card{border:1px solid var(--border);border-radius:8px;padding:12px;background:var(--surface)}.vh-card h4{margin:0 0 4px}.vh-muted{color:var(--text-2,#64748b);font-size:.85rem}.vh-alert{border-left:3px solid #f59e0b;background:rgba(245,158,11,.1);padding:8px 10px;margin:6px 0;border-radius:4px}.vh-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}`;
document.head.appendChild(style);
const n1 = v => (+v).toLocaleString('id-ID', { maximumFractionDigits: 1 });
const here = () => E.regionNow(), canStation = () => !!VH.HAS_STATION[here()];
const tripRows = x => { const w = E.regionNow(), dest = E.regions().filter(r => r.id !== w); const t = E.travelState(); return `<div class="vh-muted" style="margin-top:6px">Setir antarwilayah (tanpa tiket bus):</div><div class="vh-row">${dest.map(r => btn('drive', x.id + ':' + r.id, `${esc(r.wilayah)} · ${VH.intercityKm(w, r.id)} km`) + (VH.VEHICLES[x.type].kind === 'mobil' ? btn('drivetol', x.id + ':' + r.id, `via tol · ${rp(E.tolInfo('mobil').quote(VH.intercityKm(w, r.id)))}`) : '')).join('')}</div>`; };
const btn = (a, d, label, cls = 'btn sm') => `<button class="${cls}" data-act="${a}" data-v="${esc(d)}">${label}</button>`;

function render() {
  const v = E.vehicles(), d = E.dayNow(), al = E.vehicleAlerts(), tr = E.trafficNow(here());
  const sim = ['C', 'A'].map(c => { const ok = VH.simValid(v, c, d); return `<div class="vh-card"><h4>SIM ${c} (${c === 'C' ? 'motor' : 'mobil'})</h4><div class="vh-muted">${ok ? `Berlaku sampai hari ke-${v.sim[c] + 1}` : 'Belum punya / kedaluwarsa'} · biaya ${rp(VH.SIM[c].fee)} · peluang lulus ±${Math.round(VH.SIM.passRate * 100)}%</div>${ok ? '' : `<div class="vh-row">${btn('sim', c, 'Ikut ujian SIM')}</div>`}</div>`; }).join('');
  const own = v.owned.map(x => { const t = VH.VEHICLES[x.type]; return `<div class="vh-card"><h4>${esc(t.name)} <span class="vh-muted">${x.id}</span></h4>
    <div class="vh-muted">Kondisi ${n1(x.cond)}% · ${x.fuelType === 'listrik' ? 'Baterai' : 'BBM'} ${n1(x.fuel)}/${t.tank} ${VH.fuelUnit(x.fuelType)} (${esc(VH.FUEL[x.fuelType]?.name || x.fuelType)}) · ${n1(x.km)} km · servis tiap ${t.maintKm} km (sejak servis: ${n1(x.sinceService)})</div>
    <div class="vh-muted">STNK ${x.stnkUntil < d ? '<b>MATI</b>' : 'sampai hari ke-' + (x.stnkUntil + 1)}${x.oos > d ? ` · di bengkel sampai hari ke-${x.oos + 1}` : ''} · nilai jual ${rp(VH.sellPrice(x, d))}</div>
    <div class="vh-row">${t.fuel.map(f => btn('fuel', x.id + ':' + f, 'Isi penuh ' + VH.FUEL[f].name.replace('BBM RON 90', 'Pertalite').replace('BBM RON 92', 'Pertamax'))).join('')}${btn('service', x.id, 'Servis ' + rp(t.serviceCost))}${btn('stnk', x.id, 'Bayar STNK ' + rp(t.stnk))}${btn('sell', x.id, 'Jual')}</div>
    <div class="vh-muted" style="margin-top:6px">Asuransi: ${VH.insured(x, d) ? `${esc(VH.INSURANCE[x.ins.plan].name)} sampai hari ke-${x.ins.until + 1} · ${x.ins.claims || 0} klaim` : (x.ins ? 'sudah habis' : 'belum ada')}</div>
    <div class="vh-row">${Object.values(VH.INSURANCE).map(p => btn('ins', x.id + ':' + p.id, `${esc(p.name)} ${rp(VH.premiumOf(x, p.id))}/thn`)).join('')}</div>${tripRows(x)}</div>`; }).join('');
  const shop = Object.values(VH.VEHICLES).map(t => `<div class="vh-card"><h4>${esc(t.name)}</h4><div class="vh-muted">${esc(t.cls)} · ${rp(t.price)} · ${t.fuel[0] === 'listrik' ? 'baterai' : 'tangki'} ${t.tank} ${VH.fuelUnit(t.fuel[0])} · ${t.kmpl} km/${VH.fuelUnit(t.fuel[0])} · ${t.seats} kursi · muatan ${t.cargo} kg · ±${t.top} km/jam · SIM ${VH.KINDS[t.kind].sim}</div><div class="vh-row">${btn('buy', t.id, 'Beli')}</div></div>`).join('');
  page.innerHTML = `<div class="page-head"><div><p>Dealer, SPBU & bengkel ada di Perkotaan dan Metropolitan. Kendaraan dipakai otomatis untuk perjalanan harian bila dipilih di Hidup › Transportasi.</p></div></div>
  <p class="vh-muted">Lalu lintas ${esc(here())} sekarang: <b>${esc(tr.label)}</b> · Pertalite ${rp(E.fuelPriceNow('pertalite'))}/L · Pertamax ${rp(E.fuelPriceNow('pertamax'))}/L · Solar ${rp(E.fuelPriceNow('solar'))}/L · Listrik ${rp(E.fuelPriceNow('listrik'))}/kWh · Total ${n1(v.stats.km)} km, BBM ${rp(v.stats.fuelCost)}, perbaikan ${rp(v.stats.repair)}, denda ${rp(v.stats.fines)}, kecelakaan ${v.stats.accidents}</p>
  ${canStation() ? '' : '<div class="vh-alert">Kamu tidak di Perkotaan/Metropolitan — dealer, SPBU, bengkel dan kantor SIM/STNK tidak bisa dipakai dari sini.</div>'}
  ${al.map(a => `<div class="vh-alert">${esc(a.text)}</div>`).join('')}
  <h3>Kendaraan saya</h3>${own ? `<div class="vh-grid">${own}</div>` : empty('info', 'Belum punya kendaraan', 'Beli di dealer di bawah.')}
  <h3 style="margin-top:18px">SIM</h3><div class="vh-grid">${sim}</div>
  <h3 style="margin-top:18px">Dealer</h3><div class="vh-grid">${shop}</div>`;
}
page.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b) return; const a = b.dataset.act, [id, x] = b.dataset.v.split(':'); let r;
  if (a === 'buy') r = E.vehicleBuy(id); else if (a === 'sell') r = E.vehicleSell(id); else if (a === 'sim') r = E.vehicleSim(id);
  else if (a === 'service') r = E.vehicleService(id); else if (a === 'ins') r = E.vehicleInsure(id, x); else if (a === 'drive') r = E.driveIntercity(id, x); else if (a === 'drivetol') r = E.driveIntercity(id, x, { tol: true }); else if (a === 'stnk') r = E.vehicleStnk(id);
  else if (a === 'fuel') { const veh = E.vehicles().owned.find(o => o.id === id); r = E.vehicleRefuel(id, veh ? Math.floor((VH.VEHICLES[veh.type].tank - veh.fuel) * 10) / 10 : 0, x); }
  if (r) toast(r.ok ? (r.msg || 'Berhasil.') : r.error, r.ok ? undefined : 'error'); render();
});
render(); setInterval(render, 5000);
