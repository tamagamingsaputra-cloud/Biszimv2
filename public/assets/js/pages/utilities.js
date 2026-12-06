// V3 §UTL-001 — Utilitas & Jalan (2D): tagihan listrik/air, status layanan/gangguan, kondisi jalan per wilayah + lapor jalan rusak. Logika di engine/utilities.js & roads.js lewat Core.
import * as E from '../engine/core.js';
import { mountShell } from '../ui/shell.js';
import { rp, empty, esc, toast } from '../ui/ui.js';

const page = await mountShell('utilities', 'Utilitas & Jalan');
const style = document.createElement('style');
style.textContent = `.ut-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.ut-card{border:1px solid var(--border);border-radius:8px;padding:12px;background:var(--surface)}.ut-card h4{margin:0 0 4px}.ut-muted{color:var(--text-2,#64748b);font-size:.85rem}.ut-tag{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:99px;font-size:.75rem;background:var(--accent-bg,#e8f0fe)}.ut-tag.warn{background:#fde8e8;color:#b42318}.ut-tag.ok{background:#e6f4ea;color:#137333}.ut-bar{height:8px;border-radius:99px;background:var(--border);overflow:hidden;margin:8px 0}.ut-bar>i{display:block;height:100%;background:#137333}.ut-bar.bad>i{background:#b42318}`;
document.head.appendChild(style);
const STATE = { normal: ['Normal', 'ok'], gangguan: ['Gangguan', 'warn'], diputus: ['Diputus', 'warn'] };
const hh = h => String(h).padStart(2, '0') + '.00';
function svcCard(s) {
  const [lab, tone] = STATE[s.state] || ['—', ''];
  const out = s.outage ? `${s.outage.active ? 'Gangguan SEKARANG' : 'Gangguan hari ini'}: ${hh(s.outage.start)}–${hh(s.outage.end)} (${s.outage.hours} jam).` : 'Tidak ada gangguan hari ini.';
  return `<div class="ut-card"><h4>${esc(s.name)}<span class="ut-tag ${tone}">${lab}</span></h4><div class="ut-muted">Tarif ${rp(s.rate)}/${esc(s.unit)} + biaya tetap ${rp(s.fixed)}. ${esc(out)}${s.cutSince != null ? ` Diputus sejak hari ke-${s.cutSince + 1}.` : ''}</div></div>`;
}
function billCard(b) {
  const tone = b.status === 'lunas' ? 'ok' : b.status === 'telat' ? 'warn' : '';
  return `<div class="ut-card"><h4>${esc(b.svc === 'listrik' ? 'Listrik' : 'Air')} · ${esc(b.unitName)}<span class="ut-tag ${tone}">${b.status === 'lunas' ? 'Lunas' : b.status === 'telat' ? 'Telat' : 'Belum bayar'}</span></h4>
  <div class="ut-muted">${b.kind === 'vacant' ? 'abonemen unit kosong (biaya tetap)' : b.usage + ' ' + (b.svc === 'listrik' ? 'kWh' : 'm³')}${b.kind === 'family' ? ' · patungan 40% (tidak diputus)' : ''}${b.frac < 1 ? ' · prorata ' + Math.round(b.frac * 100) + '% bulan' : ''} · ${rp(b.amount)}${b.status === 'telat' ? ` + denda ${rp(b.fee)}` : ''} · jatuh tempo hari ke-${b.due + 1}</div>
  ${b.status === 'lunas' ? '' : `<div style="margin-top:8px"><button class="btn sm" data-act="pay" data-v="${b.id}">Bayar ${rp(b.owed)}</button></div>`}</div>`;
}
function roadCard(r) {
  const eff = r.effects, rep = r.repair ? `Perbaikan: ${r.repair.crew} pekerja, ${r.repair.left} hari lagi, anggaran daerah ${rp(r.repair.cost)} (${esc(r.repair.by)}). Satu lajur ditutup.` : r.bad ? (eff ? `Risiko kecelakaan ×${eff.risk.toFixed(2)}, aus kendaraan ×${eff.wear.toFixed(2)}.` : r.kind === 'tol' ? 'Kondisi di bawah 25 = tol ditutup sementara.' : 'Jembatan rusak menambah risiko dan hambatan di wilayahnya.') : r.kind === 'tol' ? 'Tol: khusus mobil, berbayar, lebih cepat dan lebih aman.' : 'Tidak ada gangguan berarti.';
  return `<div class="ut-card"><h4>${esc(r.name)}<span class="ut-tag ${r.bad || r.repair ? 'warn' : 'ok'}">${r.repair ? 'Diperbaiki' : r.label}</span></h4>
  <div class="ut-muted">${esc(r.surface)} · kondisi ${r.cond}/100</div><div class="ut-bar ${r.bad ? 'bad' : ''}"><i style="width:${r.cond}%"></i></div><div class="ut-muted">${esc(rep)}</div>
  ${r.canReport ? `<div style="margin-top:8px"><button class="btn sm" data-act="report" data-v="${r.key}">Laporkan ${r.kind === 'tol' ? 'tol rusak' : r.kind === 'jembatan' ? 'jembatan rusak' : 'jalan rusak'}</button></div>` : ''}</div>`;
}
function render() {
  const st = E.utilStatus(), roads = E.roadStatus(), open = st.bills.filter(b => b.status !== 'lunas'), paid = st.bills.filter(b => b.status === 'lunas').slice(0, 6);
  page.innerHTML = `<div class="page-head"><div><p>Utilitas dan jalan fiktif hanya berlaku di dalam game. Tagihan terbit tiap akhir bulan: hunian yang kamu tinggali (prorata sesuai hari dihuni), patungan 40% bila tinggal di rumah keluarga (tidak diputus), abonemen biaya tetap untuk unit milik/sewa yang kosong (unit yang disewakan dibayar penyewa), dan usaha yang buka (diputus = penjualan turun). Jatuh tempo 14 hari; telat kena denda 2% dan lewat 14 hari lagi layanan diputus. Tarif sama di semua wilayah — tarif per daerah menyusul di versi ekonomi regional.</p></div></div>
  <h3>Layanan di wilayah tinggalmu</h3><div class="ut-grid">${st.services.map(svcCard).join('')}</div>
  <h3 style="margin-top:18px">Tagihan${open.length > 1 ? ` <button class="btn sm" data-act="payall">Bayar semua (${open.length})</button>` : ''}</h3>${open.length ? `<div class="ut-grid">${open.map(billCard).join('')}</div>` : empty('doc', 'Tidak ada tagihan', 'Tagihan listrik & air muncul setelah bulan pertama menghuni rumah sewa/milik.')}
  ${paid.length ? `<h3 style="margin-top:18px">Riwayat</h3><div class="ut-grid">${paid.map(billCard).join('')}</div>` : ''}
  <h3 style="margin-top:18px">Kondisi jalan</h3><div class="ut-grid">${roads.map(roadCard).join('')}</div>`;
}
page.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return; const a = b.dataset.act; let r;
  if (a === 'pay') r = E.utilPay(b.dataset.v); else if (a === 'payall') r = E.utilPayAll(); else if (a === 'report') r = E.roadReport(b.dataset.v);
  if (r) toast(r.ok ? (r.msg || 'Berhasil.') : r.error, r.ok ? undefined : 'error'); render();
});
render(); setInterval(render, 5000);
