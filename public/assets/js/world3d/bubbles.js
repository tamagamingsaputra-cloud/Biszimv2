// Gelembung pilihan di atas objek 3D (3D PRD §D2/D3): ketuk objek → pil judul + beberapa gelembung aksi melingkar.
// Opsi bergambar + sublabel (jumlah/harga); opsi terkunci diredupkan dengan alasan ("Butuh level N", "Tutup", dst.); submenu punya tombol Kembali.
// Presentasi saja: tidak ada logika game di sini — aksi dijalankan oleh pemanggil (lewat kontrak objek engine/objects.js).
import { esc, ic } from './ui3d.js';

export function createBubbles(host, world, { toast = () => {}, onOpen = () => {} } = {}) {
  let layer = null, raf = 0, cur = null;
  const close = () => {
    if (!layer) return; cancelAnimationFrame(raf); const l = layer, c = cur; layer = null; cur = null;
    l.classList.remove('in'); setTimeout(() => l.remove(), 140); document.removeEventListener('keydown', onKey); c?.onClose?.();
  };
  const onKey = e => { if (e.key === 'Escape') close(); };

  /**
   * open({ title, subtitle, anchor: () => {x,y,z}, options: () => [{id,label,sub,icon,locked,reason,children}], onPick: async opt => ({keep?}) })
   * options dihitung ulang setiap render (state selalu terbaru). Mengembalikan { close, refresh }.
   */
  function open(spec) {
    close(); cur = { ...spec, stack: [] };
    layer = document.createElement('div'); layer.className = 'k-bub-layer'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-label', spec.title);
    layer.innerHTML = '<div class="k-bub-back" data-bub-out></div><div class="k-bub-title"></div><div class="k-bubs"></div>'; host.appendChild(layer);
    requestAnimationFrame(() => layer?.classList.add('in')); document.addEventListener('keydown', onKey);
    layer.querySelector('[data-bub-out]').onclick = close;
    layer.querySelector('.k-bubs').addEventListener('click', async e => {
      const b = e.target.closest('[data-bub]'); if (!b || !cur) return; const opt = find(b.dataset.bub); if (!opt) return;
      if (opt.id === '__back') { cur.stack.pop(); return render(); }
      if (opt.locked) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); toast(opt.reason || 'Belum tersedia.'); return; }
      if (opt.children) { cur.stack.push(opt.id); return render(); }
      const r = await cur.onPick(opt); if (!cur) return;
      if (r?.keep) render(); else close();
    });
    onOpen(); render(); tick(); return { close, refresh: render };
  }

  let shown = [];
  const level = () => { let opts = cur.options(), title = cur.title; for (const id of cur.stack) { const o = opts.find(x => x.id === id); if (!o?.children) break; title = o.label; opts = o.children; } return { opts, title }; };
  const find = id => id === '__back' ? { id } : shown.find(o => o.id === id);
  function render() {
    if (!layer || !cur) return; const { opts, title } = level();
    shown = cur.stack.length ? [{ id: '__back', label: 'Kembali', icon: 'close', sub: '' }, ...opts] : opts;
    layer.querySelector('.k-bub-title').innerHTML = `<b>${esc(title)}</b>${cur.subtitle && !cur.stack.length ? `<small>${esc(cur.subtitle)}</small>` : ''}`;
    layer.querySelector('.k-bubs').innerHTML = shown.map((o, i) => `<button class="k-bub${o.locked ? ' locked' : ''}" data-bub="${esc(o.id)}" data-i="${i}" ${o.locked ? 'aria-disabled="true"' : ''} aria-label="${esc(o.label + (o.sub ? ', ' + o.sub : '') + (o.locked && o.reason ? ', terkunci: ' + o.reason : ''))}">${o.locked ? `<i class="k-lk">${ic('lock')}</i>` : ''}${o.icon ? ic(o.icon) : ''}<b>${esc(o.label)}</b>${o.locked && o.reason ? `<small class="why">${esc(o.reason)}</small>` : o.sub ? `<small>${esc(o.sub)}</small>` : o.children ? '<small>Pilihan ›</small>' : ''}</button>`).join('');
    last = ''; place(); layer.querySelector('.k-bub:not(.locked)')?.focus({ preventScroll: true });
  }
  let last = '';
  function place() {
    if (!layer || !cur) return; const a = cur.anchor(), p = world.project(a.x, a.y, a.z), W = layer.clientWidth || innerWidth, H = layer.clientHeight || innerHeight, n = shown.length;
    const R = Math.max(70, Math.min(n > 5 ? 136 : 124, Math.min(W, H) / 2 - 62)), cx = Math.max(R + 44, Math.min(W - R - 44, p.x)), cy = Math.max(R + 96, Math.min(H - R - 132, p.y)); // 132: sisakan ruang untuk bilah navigasi bawah
    const k = `${Math.round(cx)}|${Math.round(cy)}|${n}|${W}|${H}`; if (k === last) return; last = k;
    layer.style.setProperty('--cx', cx + 'px'); layer.style.setProperty('--cy', cy + 'px'); layer.classList.toggle('off', !p.visible);
    layer.querySelectorAll('.k-bub').forEach((el, i) => { const t = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2; el.style.setProperty('--bx', Math.round(Math.cos(t) * R) + 'px'); el.style.setProperty('--by', Math.round(Math.sin(t) * R) + 'px'); el.style.setProperty('--d', i * 28 + 'ms'); });
  }
  const tick = () => { if (!layer) return; place(); raf = requestAnimationFrame(tick); }; // mengikuti objek yang bergerak (warga) & kamera
  return { open, close, isOpen: () => !!layer };
}
