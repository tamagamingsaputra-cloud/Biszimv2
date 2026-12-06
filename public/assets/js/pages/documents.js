// V3 §ADM — Dokumen (2D): KTP, KK, NPWP, ijazah, ringkasan SIM/STNK. Logika di engine/docs.js lewat Core.
import * as E from '../engine/core.js';
import { mountShell } from '../ui/shell.js';
import { rp, empty, esc, toast } from '../ui/ui.js';

const { DC } = E; const page = await mountShell('documents', 'Dokumen');
const style = document.createElement('style');
style.textContent = `.dc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.dc-card{border:1px solid var(--border);border-radius:8px;padding:12px;background:var(--surface)}.dc-card h4{margin:0 0 4px}.dc-muted{color:var(--text-2,#64748b);font-size:.85rem}.dc-tag{display:inline-block;padding:1px 8px;border-radius:99px;background:var(--accent-bg,#e0e7ff);font-size:.75rem;margin-left:6px}.dc-tag.ok{background:rgba(34,197,94,.15)}.dc-tag.warn{background:rgba(245,158,11,.18)}.dc-no{font-family:ui-monospace,monospace;font-size:.9rem;margin:6px 0}.dc-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}`;
document.head.appendChild(style);
const TONE = { terbit: 'ok', diproses: '', perlu_diperbarui: 'warn', belum: 'warn' };
function card(r) {
  const tag = `<span class="dc-tag ${TONE[r.status] || ''}">${esc(DC.LABEL[r.status] || r.status)}</span>`;
  let act = '';
  if (r.kind === 'resmi') act = r.canApply ? `<button class="btn sm" data-act="apply" data-v="${r.id}">${r.status === 'perlu_diperbarui' ? 'Perbarui' : 'Ajukan'}${r.fee ? ' · ' + rp(r.fee) : ' · gratis'}</button>` : (r.reason ? `<span class="dc-muted">${esc(r.reason)}</span>` : '');
  else if (r.kind === 'ijazah') act = `<button class="btn sm" data-act="legal" data-v="${esc(r.no)}"${r.canApply ? '' : ' disabled'}>Legalisir ${rp(r.fee)}</button>`;
  const meta = r.status === 'diproses' ? `Terbit hari ke-${r.ready}` : r.validUntil != null ? `Berlaku s.d. hari ke-${r.validUntil}` : r.desc || r.note || '';
  return `<div class="dc-card"><h4>${esc(r.name)}${tag}</h4>${r.no ? `<div class="dc-no">${esc(r.no)}</div>` : ''}<div class="dc-muted">${esc(r.note && r.kind !== 'resmi' ? r.note + ' · ' : '')}${esc(meta)}${r.kind === 'ijazah' ? ` · legalisir ${r.legal}×${r.legalPending ? ' (diproses)' : ''}` : ''}</div><div class="dc-row">${act}</div></div>`;
}
function render() {
  const L = E.docsList(), by = k => L.filter(r => r.kind === k).map(card).join('');
  page.innerHTML = `<div class="page-head"><div><p>Dokumen fiktif hanya berlaku di dalam game. Urus di wilayah tempat tinggal; setiap pengurusan memakan waktu game dan biaya. Tanpa NPWP (usia 18+): PPh 21 gaji +20% dan PPh final usaha ×2.</p></div></div>
  <h3>Dokumen kependudukan & pajak</h3><div class="dc-grid">${by('resmi')}</div>
  <h3 style="margin-top:18px">Ijazah</h3>${by('ijazah') ? `<div class="dc-grid">${by('ijazah')}</div>` : empty('doc', 'Belum ada ijazah', 'Ijazah tercatat otomatis saat lulus satu jenjang (lihat Education).')}
  <h3 style="margin-top:18px">SIM & STNK</h3><div class="dc-grid">${by('kendaraan')}</div>`;
}
page.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return; const a = b.dataset.act; let r;
  if (a === 'apply') r = E.docApply(b.dataset.v); else if (a === 'legal') r = E.docLegalize(b.dataset.v);
  if (r) toast(r.ok ? (r.msg || 'Berhasil.') : r.error, r.ok ? undefined : 'error'); render();
});
render(); setInterval(render, 5000);
