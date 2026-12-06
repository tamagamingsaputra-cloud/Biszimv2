// Pembuatan karakter — biodata disimpan di server (POST /api/profile). Skenario standar: mulai sebagai calon siswa SD.
import { post, patch } from './api.js';
import { icon, esc, rp, openDialog } from './ui.js';
import * as CT from '../engine/contact.js';
import { FAITHS } from '../engine/publicplaces.js';

export const CITIES = [
  ['Tanjung Asri', 'Pesisir Timur'], ['Arunika', 'Pesisir Timur'], ['Bandar Nusa', 'Pesisir Timur'], ['Sidomulyo', 'Tanah Lestari'],
  ['Mahardika', 'Tanah Lestari'], ['Pelita Raya', 'Pusat Nusa'], ['Giri Kencana', 'Giri Barat'], ['Adiwangsa', 'Ibu Kota Karsa'],
];
export const ASPIRATIONS = ['Belum ditentukan', 'Wirausaha', 'Guru', 'Dokter', 'Programmer', 'Akuntan', 'Mekanik', 'Kreator konten', 'Petani modern'];
// Rentang usia 6–7 tahun pada hari ke-1 kalender hidup (5 Januari 2026).
const MIN_BIRTH = '2018-01-06', MAX_BIRTH = '2020-01-05';


/** Kolom identitas: agama + nomor/email FIKTIF (3D PRD §C2/§E3). `v` = nilai awal. */
const identityFields = (v = {}) => `
        <label class="field"><span>Agama</span><select class="input" name="religion" aria-describedby="onb-rel-h"><option value="">Belum dipilih</option>${FAITHS.map(f => `<option value="${f.id}"${v.religion === f.id ? ' selected' : ''}>${esc(f.label)}</option>`).join('')}</select><small class="subtle" id="onb-rel-h">Dipakai untuk aktivitas ibadah di dunia game. Tidak dibagikan ke karakter lain tanpa aturan privasi.</small></label>
        <label class="field"><span>Nomor HP game</span><input class="input" name="phone" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="0000-1234-5678" value="${esc(v.phone || '')}"><small class="subtle">Nomor fiktif berawalan 0000 — bukan nomor asli.</small></label>
        <label class="field span2"><span>Email game</span><input class="input" type="text" inputmode="email" name="email" maxlength="45" autocomplete="off" autocapitalize="none" placeholder="nama@bizsim.test" value="${esc(v.email || '')}"><small class="subtle">Email fiktif berakhiran @bizsim.test — jangan isi email asli.</small></label>`;

/** Validasi identitas sisi klien (sama dengan server). Mengembalikan { field, msg } atau null. */
export function idErr(fd) {
  const p = CT.validatePhone(fd.phone); if (p) return { field: 'phone', msg: p };
  const e = CT.validateEmail(fd.email); if (e) return { field: 'email', msg: e };
  if (fd.religion && !FAITHS.some(f => f.id === fd.religion)) return { field: 'religion', msg: 'Agama tidak dikenal.' };
  return null;
}

/** Menampilkan formulir karakter. Resolve dengan state server setelah profil tersimpan. */
export function createCharacter(st, { cancellable = false, seed = 20260105, replace = false } = {}) {
  return new Promise(resolve => {
    const fam = st.family || {};
    const wrap = document.createElement('div'); wrap.className = 'onb'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'onb-t');
    wrap.innerHTML = `
    <form class="onb-card" novalidate>
      <div class="onb-head">
        <div class="brand"><span class="brand-mark">BZ</span> BIZSIM</div>
        <span class="sim-badge live">Simulated</span>
        ${cancellable ? `<button type="button" class="icon-btn" data-cancel aria-label="Batal" style="margin-left:auto">${icon('x')}</button>` : ''}
      </div>
      <h1 id="onb-t">Buat karakter</h1>
      <p class="muted" style="margin:4px 0 0">Skenario standar: karakter berusia 6–7 tahun dan belum bersekolah. Langkah pertama setelah ini adalah memilih Sekolah Dasar di menu Education. Semua data adalah fiktif di dalam game.</p>
      <div class="onb-grid">
        <label class="field span2"><span>Nama lengkap karakter</span><input class="input" name="name" required minlength="2" maxlength="40" autocomplete="off" placeholder="mis. Sari Wulandari"></label>
        <label class="field"><span>Nama panggilan</span><input class="input" name="nickname" maxlength="20" autocomplete="off" placeholder="mis. Sari"></label>
        <fieldset class="field"><legend>Jenis kelamin</legend><div class="seg" role="radiogroup"><label><input type="radio" name="gender" value="L" checked> Laki-laki</label><label><input type="radio" name="gender" value="P"> Perempuan</label></div></fieldset>
        <label class="field"><span>Tanggal lahir</span><input class="input" type="date" name="birthDate" required min="${MIN_BIRTH}" max="${MAX_BIRTH}" value="2019-07-14"><small class="subtle" data-age></small></label>
        <label class="field"><span>Tempat lahir</span><select class="input" name="birthPlace">${CITIES.map(([c]) => `<option ${c === 'Tanjung Asri' ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Kota domisili</span><select class="input" name="city">${CITIES.map(([c, p]) => `<option value="${c}" data-prov="${p}">${c} — ${p}</option>`).join('')}</select><small class="subtle">Sekolah SD–SMK hanya bisa di wilayahmu (kota lain satu wilayah: transportasi 1,5×); kuliah di luar wilayah memakai kos + transportasi 2×.</small></label>
        <label class="field"><span>Nama wali</span><input class="input" name="guardian" maxlength="40" placeholder="mis. Ibu Rahma"></label>
        <label class="field"><span>Cita-cita (bisa diubah nanti)</span><select class="input" name="aspiration">${ASPIRATIONS.map(a => `<option>${a}</option>`).join('')}</select></label>
        <label class="field"><span>Seed simulasi</span><input class="input" name="seed" inputmode="numeric" value="${seed}"><small class="subtle">Seed yang sama menghasilkan pasar & bank soal yang sama (reproducible).</small></label>${identityFields({ phone: CT.phoneFor(seed, 'player') })}
      </div>
      <fieldset class="field" style="margin-top:14px"><legend>Latar ekonomi keluarga</legend>
        <div class="onb-fam">${Object.entries(fam).map(([k, f], i) => `<label class="onb-opt"><input type="radio" name="family" value="${k}" ${k === 'menengah' ? 'checked' : ''}><span><b>${esc(f.label)}</b><br><span class="subtle">Dana pendidikan dari wali ${rp(f.perTerm)} per periode · uang saku ${rp(f.allowance)}/hari sekolah</span></span></label>`).join('')}</div>
        <small class="subtle">Dana wali hanya dipakai untuk tagihan pendidikan dan selalu ditampilkan sebelum dibayar. Keluarga prasejahtera otomatis mendapat bantuan biaya buku & transportasi.</small>
      </fieldset>
      <div class="msg error" data-err hidden></div>
      <div class="row" style="justify-content:flex-end;margin-top:16px;gap:8px">
        ${cancellable ? '<button type="button" class="btn" data-cancel>Batal</button>' : ''}
        <button class="btn primary" type="submit">${icon('check')}Simpan & mulai dari SD</button>
      </div>
      <p class="subtle" style="margin:10px 0 0">Profil, progres pendidikan, nilai ujian, dan catatan kelulusan disimpan di server BizSim — bukan di browser.</p>
    </form>`;
    document.body.appendChild(wrap);
    const f = wrap.querySelector('form'), ageEl = wrap.querySelector('[data-age]'), err = wrap.querySelector('[data-err]');
    const showAge = () => {
      const v = f.birthDate.value; if (!v) { ageEl.textContent = ''; return; }
      const b = new Date(v + 'T00:00:00Z'), t = new Date(Date.UTC(2026, 0, 5));
      let a = t.getUTCFullYear() - b.getUTCFullYear(); if (t.getUTCMonth() < b.getUTCMonth() || (t.getUTCMonth() === b.getUTCMonth() && t.getUTCDate() < b.getUTCDate())) a--;
      ageEl.textContent = `Usia pada hari ke-1: ${a} tahun${a < 6 || a > 7 ? ' — skenario standar butuh 6–7 tahun' : ''}`;
    };
    f.birthDate.addEventListener('input', showAge); showAge();
    let mailTouched = false, phoneTouched = false; f.email.addEventListener('input', () => { mailTouched = true; }); f.phone.addEventListener('input', () => { phoneTouched = true; });
    const suggest = () => { const sd = Number(f.seed.value) || 20260105; if (!phoneTouched) f.phone.value = CT.phoneFor(sd, 'player'); if (!mailTouched) f.email.value = CT.emailFor(f.nickname.value || (f.name.value || '').split(' ')[0], sd); };
    ['name', 'nickname', 'seed'].forEach(k => f[k].addEventListener('input', suggest)); suggest();
    wrap.querySelectorAll('[data-cancel]').forEach(b => b.addEventListener('click', () => { wrap.remove(); resolve(null); }));
    f.addEventListener('submit', async ev => {
      ev.preventDefault(); err.hidden = true;
      const fd = Object.fromEntries(new FormData(f));
      if ((fd.name || '').trim().length < 2) { err.hidden = false; err.innerHTML = `${icon('alert')}<span>Nama karakter minimal 2 huruf.</span>`; f.name.focus(); return; }
      const bad = idErr(fd); if (bad) { err.hidden = false; err.innerHTML = `${icon('alert')}<span>${esc(bad.msg)}</span>`; f[bad.field].focus(); return; }
      const city = CITIES.find(c => c[0] === fd.city);
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Menyimpan…';
      const r = await post('/api/profile', { ...fd, province: city?.[1] || '', seed: Number(fd.seed) || 20260105, gameDay: 0, ...(replace && { replace: true }) });
      if (!r.ok) { btn.disabled = false; btn.innerHTML = `${icon('check')}Simpan & mulai dari SD`; err.hidden = false; err.innerHTML = `${icon('alert')}<span>${esc(r.error)}</span>`; return; }
      wrap.remove(); resolve(r);
    });
    setTimeout(() => f.name.focus(), 30);
  });
}

/** Dialog ubah biodata (disimpan di server lewat PATCH /api/profile). Resolve dengan state server baru atau null. */
export function editProfile(P, { gameDay = 0, contact = {}, religion = '' } = {}) {
  return new Promise(resolve => {
    let done = null;
    const cityOpts = CITIES.some(c => c[0] === P.city) ? CITIES : [[P.city, P.province || ''], ...CITIES];
    const aspOpts = ASPIRATIONS.includes(P.aspiration) || !P.aspiration ? ASPIRATIONS : [P.aspiration, ...ASPIRATIONS];
    const sel = (a, b) => a === b ? 'selected' : '';
    const d = openDialog(`<form id="pf-form" novalidate>
      <div class="dlg-h"><h2>Ubah profil</h2><button type="button" class="icon-btn" data-close aria-label="Tutup">${icon('x')}</button></div>
      <div class="dlg-b"><div class="onb-grid" style="margin-top:0">
        <label class="field span2"><span>Nama lengkap</span><input class="input" name="name" maxlength="40" value="${esc(P.name || '')}"></label>
        <label class="field"><span>Nama panggilan</span><input class="input" name="nickname" maxlength="20" value="${esc(P.nickname || '')}"></label>
        <fieldset class="field"><legend>Jenis kelamin</legend><div class="seg" role="radiogroup"><label><input type="radio" name="gender" value="L" ${P.gender !== 'P' ? 'checked' : ''}> Laki-laki</label><label><input type="radio" name="gender" value="P" ${P.gender === 'P' ? 'checked' : ''}> Perempuan</label></div></fieldset>
        <label class="field"><span>Tanggal lahir</span><input class="input" type="date" name="birthDate" min="${MIN_BIRTH}" max="${MAX_BIRTH}" value="${esc(P.birthDate || '')}"><small class="subtle">Rentang skenario: usia 6–7 tahun di hari ke-1. Umur & batas usia aktivitas dihitung ulang.</small></label>
        <label class="field"><span>Tempat lahir</span><select class="input" name="birthPlace">${(CITIES.some(c => c[0] === P.birthPlace) ? CITIES : [[P.birthPlace || P.city], ...CITIES]).map(([c]) => `<option ${c === (P.birthPlace || P.city) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="field"><span>Kota domisili</span><select class="input" name="city">${cityOpts.map(([c, p]) => `<option value="${esc(c)}" data-prov="${esc(p)}" ${sel(c, P.city)}>${esc(c)}${p ? ' — ' + esc(p) : ''}</option>`).join('')}</select><small class="subtle">Berlaku untuk biaya transportasi tagihan berikutnya; tagihan yang sudah terbit tidak berubah.</small></label>
        <label class="field"><span>Nama wali</span><input class="input" name="guardian" maxlength="40" value="${esc(P.guardian || '')}"></label>
        <label class="field span2"><span>Cita-cita</span><select class="input" name="aspiration">${aspOpts.map(a => `<option ${sel(a, P.aspiration || 'Belum ditentukan')}>${esc(a)}</option>`).join('')}</select></label>${identityFields({ phone: P.phone || contact.phone, email: P.email || contact.email, religion: P.religion !== undefined ? P.religion : religion })}
      </div>
      <p class="subtle" style="margin:12px 0 0">Latar keluarga dan seed simulasi tidak bisa diubah karena memengaruhi dana wali dan reprodusibilitas. Nama di ijazah yang sudah terbit tetap sesuai catatan saat lulus.</p>
      <div class="msg error" data-err hidden style="margin-top:10px"></div></div>
      <div class="dlg-f"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" type="submit">${icon('check')}Simpan perubahan</button></div>
    </form>`, {
      onMount(dl) {
        const f = dl.querySelector('form'), err = dl.querySelector('[data-err]');
        f.addEventListener('submit', async ev => {
          ev.preventDefault(); err.hidden = true;
          const fd = Object.fromEntries(new FormData(f));
          if ((fd.name || '').trim().length < 2) { err.hidden = false; err.innerHTML = `${icon('alert')}<span>Nama karakter minimal 2 huruf.</span>`; return; }
          const bad = idErr(fd); if (bad) { err.hidden = false; err.innerHTML = `${icon('alert')}<span>${esc(bad.msg)}</span>`; f[bad.field].focus(); return; }
          const opt = f.city.selectedOptions[0];
          const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Menyimpan…';
          const r = await patch('/api/profile', { ...fd, province: opt?.dataset.prov || '' });
          if (!r.ok) { btn.disabled = false; btn.innerHTML = `${icon('check')}Simpan perubahan`; err.hidden = false; err.innerHTML = `${icon('alert')}<span>${esc(r.error)}</span>`; return; }
          done = r; dl.close();
        });
      }
    });
    d.addEventListener('close', () => resolve(done));
  });
}
