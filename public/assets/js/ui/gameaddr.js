// Input alamat TERSTRUKTUR dunia game (Poin 3): pilih jalan milik wilayah kota + nomor. Tidak ada teks bebas → tidak ada alamat dunia nyata.
// Format keluaran sama dengan server/gameaddr.cjs: "Jl. <jalan> No. <n>". Jalan per wilayah dari world3d/regions.js (paritas diuji).
import { REGIONS, regionOfCity } from '../world3d/regions.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const streetsOf = city => REGIONS[regionOfCity(city)].streets;
export const ADDR_PARSE = /^(.+) No\. ([1-9]\d{0,2})$/;
export const parseAddr = s => { const m = ADDR_PARSE.exec(String(s || '').trim()); return m ? { jalan: m[1], nomor: Number(m[2]) } : null; };
export const joinAddr = (jalan, nomor) => `${jalan} No. ${nomor}`;
/** Alamat rumah karakter (dari engine alamat) bila berada di `city`; selain itu jalan pertama kota itu + nomor 1. */
export function defaultAddr(city, home) {
  const st = streetsOf(city);
  if (home && home.kota === city && st.includes(home.jalan)) return { jalan: home.jalan, nomor: home.nomor };
  return { jalan: st[0], nomor: 1 };
}
export const defaultAddrText = (city, home) => { const d = defaultAddr(city, home); return joinAddr(d.jalan, d.nomor); };
/** HTML: pilih jalan + nomor + input tersembunyi `address` (diisi bindAddr). `cls` = kelas input (mis. 'input' atau 'k-qty'). */
export function addrFieldsHtml(city, value, { cls = 'input', wrap = true } = {}) {
  const v = parseAddr(value) || defaultAddr(city), st = streetsOf(city);
  const sel = `<select class="${cls}" name="jalan" aria-label="Jalan" ${cls === 'k-qty' ? 'style="width:100%"' : ''}>${st.map(s => `<option ${s === v.jalan ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
  const num = `<input class="${cls}" name="nomor" type="number" inputmode="numeric" min="1" max="999" value="${v.nomor}" aria-label="Nomor" ${cls === 'k-qty' ? 'style="width:100%"' : ''}>`;
  const hid = `<input type="hidden" name="address" value="${esc(joinAddr(v.jalan, v.nomor))}">`;
  return wrap ? `<label class="field"><span>Jalan (alamat game)</span>${sel}</label><label class="field"><span>Nomor</span>${num}</label>${hid}` : sel + num + hid;
}
/** Pasang sinkronisasi: ganti kota → daftar jalan diganti; setiap perubahan mengisi `address`. Mengembalikan fungsi sync. */
export function bindAddr(form) {
  const el = form.elements, sync = () => { el.address.value = joinAddr(el.jalan.value, Math.max(1, Math.min(999, Math.floor(Number(el.nomor.value) || 1)))); };
  const rebuild = () => { const st = streetsOf(el.city.value), keep = st.includes(el.jalan.value) ? el.jalan.value : st[0]; el.jalan.innerHTML = st.map(s => `<option ${s === keep ? 'selected' : ''}>${esc(s)}</option>`).join(''); sync(); };
  el.city.addEventListener('change', rebuild); el.jalan.addEventListener('change', sync); el.nomor.addEventListener('input', sync); rebuild(); return sync;
}
