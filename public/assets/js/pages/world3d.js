// KAMPUNG 3D — mode layar penuh. Satu Core, dua tampilan: 3D hanya membaca/menjalankan lewat engine & halaman 2D yang sama.
// Tidak ada fetch/penyimpanan/perubahan saldo di sini selain membaca notifikasi toko (read-only) lewat engine/shop.js yang sudah ada.
import * as E from '../engine/core.js';
import * as NE from '../engine/needs.js';
import * as CAL from '../engine/calendar.js';
import * as SH from '../engine/shop.js';
import { NEEDS } from '../data/needs-rules.js';
import { mountShell } from '../ui/shell.js';
import { createWorld, webglOk, PRESETS } from '../world3d/world.js';
import { lookFor, roleForJob, residentContact, lookOfContact, moodExpr } from '../world3d/look.js';
import { REGIONS, REGION_IDS } from '../world3d/regions.js';
import { BUILDINGS, BY_ID, T, W, D, isOpen, REGION } from '../world3d/city.js';
import { SERVICES, hasService, npcPrep, npcContact, isKnownResident, loadResidentContacts } from '../world3d/services.js';
import { createBubbles } from '../world3d/bubbles.js';
import { buildingObject, npcObject, strangerObject } from '../world3d/objects3d.js';
import { IC, ic, esc, sheet, closeSheet, CAT_COLOR, CAT_ICON } from '../world3d/ui3d.js';

await mountShell('world3d', 'Kampung 3D');
const qs = new URLSearchParams(location.search), LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
document.body.classList.add('k3d-on');
const rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
const hourNow = () => E.secOfDay() / 3600;
const ageLabel = a => a < 13 ? 'Anak' : a < 18 ? 'Remaja' : a < 60 ? 'Dewasa' : 'Lansia';
const partOf = h => h < 5 ? 'Malam' : h < 10 ? 'Pagi' : h < 15 ? 'Siang' : h < 18 ? 'Sore' : 'Malam';
const root = document.createElement('div'); root.className = 'k3d'; document.body.appendChild(root);

if (!webglOk()) {
  root.innerHTML = `<div class="k-fallback"><div><h2>Perangkat tidak mendukung grafik 3D</h2><p>Semua fitur tetap tersedia di mode 2D dengan akun dan data yang sama.</p><p><a class="btn primary" href="index.html">Buka mode 2D</a></p></div></div>`;
} else {
  root.innerHTML = `<canvas id="cv" aria-label="Peta kampung 3D. Ketuk tanah untuk berjalan, ketuk bangunan untuk berinteraksi."></canvas><div id="lbls"></div><div class="k-rain" aria-hidden="true"></div>
  <div class="k-top"><button class="k-card k-prof" id="prof" aria-label="Status karakter"><span class="k-av">${IC.user}</span><span style="min-width:0"><b id="p-name"></b><small id="p-sub"></small><small id="p-job"></small></span></button>
    <div class="k-res"><div class="k-row"><span class="k-chip" id="c-money">${ic('coin')}<span id="v-money"></span></span><button class="k-round" id="bell" aria-label="Notifikasi" style="width:38px;height:38px">${ic('info')}<span class="k-badge" id="bell-n" hidden></span></button></div>
      <div class="k-row"><button class="k-chip btn" id="c-time" aria-label="Jeda atau lanjutkan waktu"><span id="i-time">${ic('sun')}</span><span id="v-time"></span><small id="v-part" style="font-weight:600;color:var(--k-mut)"></small></button></div></div></div>
  <div class="k-right"><button class="k-compass" id="compass" aria-label="Putar kamera 90 derajat"><svg id="cmp" viewBox="0 0 52 52"><circle cx="26" cy="26" r="22" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="2"/><path d="M26 6 31 26 26 22 21 26z" fill="#ef4444"/><path d="M26 46 21 26 26 30 31 26z" fill="#94a3b8"/><g id="cmpl" font-size="9" font-weight="800" fill="currentColor" text-anchor="middle"><text x="26" y="14">U</text><text x="43" y="29">T</text><text x="26" y="46">S</text><text x="9" y="29">B</text></g></svg></button>
    <button class="k-round" id="zin" aria-label="Perbesar">${ic('plus')}</button><button class="k-round" id="zout" aria-label="Perkecil">${ic('minus')}</button><button class="k-round" id="eye" aria-label="Tampilkan atau sembunyikan label">${ic('eye')}</button><button class="k-round" id="ctr" aria-label="Kembali ke karakter">${ic('target')}</button></div>
  <div class="k-card k-mini" id="mini"><canvas id="mm" width="296" height="184" aria-label="Peta mini"></canvas></div>
  <div class="k-route" id="route" hidden></div><button class="k-act" id="act"></button>
  <nav class="k-card k-nav" aria-label="Navigasi 3D"><button data-n="peta">${ic('pin')}<span class="t">Peta</span></button><button data-n="ponsel">${ic('phone')}<span class="t">Ponsel</span></button><button data-n="bisnis">${ic('briefcase')}<span class="t">Bisnis</span></button><button data-n="sosial">${ic('people')}<span class="t">Sosial</span></button><button data-n="tas">${ic('box')}<span class="t">Tas</span></button><button data-n="menu">${ic('grid2d')}<span class="t">Menu</span></button></nav>${qs.has('debug') ? '<pre class="k-dbg" id="dbg"></pre>' : ''}`;
  const $ = s => root.querySelector(s), cv = $('#cv'), lblHost = $('#lbls');
  let nearest = null, openB = null;
  let lastRain = -1, lastTraf = -1, lastHome = null, wx = E.weatherNow(); // cuaca saat ini (C4): kecepatan jalan, suara hujan, efek hujan, label HUD
  E.settleTravel(); // perjalanan yang sudah selesai (mis. selama di 2D) → tiba dulu sebelum dunia dibangun
  const world = createWorld(cv, { look: lookFor({ gender: (E.P || {}).gender, age: E.ageYears?.() ?? 25 }), region: E.regionNow(), homeRegion: E.homeRegion(), quality: qs.get('q') || (matchMedia('(max-width:700px)').matches ? 'medium' : 'high'), hourFn: hourNow, moveGate: () => E.moveBlockedReason(), onBlocked: r => toast(r), startPos: E.worldState().pos, speedFn: () => E.NE.ST.speedFactor(E.S.life) * wx.effects.speed, onNoRoute: () => toast('Tidak ada jalan ke sana. Coba ketuk tempat lain.'), onNpc: n => showNpc(n),
    onBuilding: (b, arrived) => { if (arrived) showBuilding(b); else toast(`Menuju ${b.name}…`); }, onFrame: f => frameHud(f) });
  // ——— rupa SEMUA karakter: pemain berseragam pekerjaan saat shift + ekspresi dari mood; warga dikenal mengikuti pekerjaan/umur/mood kontaknya ———
  const jobTitleNow = () => { const j = E.S.career?.job ? E.jobById(E.S.career.job.jobId) : null, g = E.S.career?.gigToday ? E.jobById(E.S.career.gigToday) : null; return (E.S.life?.activity?.kind === 'kerja' ? (g || j)?.title : null) || null; };
  const syncPlayerLook = () => { try { const role = roleForJob(jobTitleNow()), nv = E.NE.value; world.setPlayerLook(jobTitleNow() ? role : 'warga'); world.setPlayerExpr(moodExpr(nv('mood'), nv('stress'))); } catch { /* tampilan saja */ } };
  let contacts = []; const applyResidents = () => world.setResidentLooks(seed => { const c = residentContact(seed, contacts); return c ? { ...lookOfContact(c), expr: moodExpr(c.mood) } : null; });
  const refreshContacts = async () => { contacts = await loadResidentContacts(); if (contacts.length) applyResidents(); };
  // kendaraan milik pemain (parkir di rumah) & ternak/peliharaan (halaman Pusat Tani) dari state Core; dibangun ulang hanya bila berubah
  let fixSig = ''; const syncFixtures = () => { try { const reg = world.region, veh = reg === E.homeRegion() ? (E.vehicles().owned || []).map(v => v.type) : [], hd = (E.S.farm?.herds || []).map(h => [h.sp, h.count]), sig = JSON.stringify([reg, veh, hd]); if (sig === fixSig) return; fixSig = sig; world.setParked(veh.map(id => ({ id }))); world.setHerds(hd.map(([sp, count]) => ({ sp, count }))); } catch { /* dekorasi saja */ } };
  syncFixtures(); const fixT = setInterval(syncFixtures, 3000);
  syncPlayerLook(); refreshContacts(); const lookT = setInterval(syncPlayerLook, 2500), contactT = setInterval(refreshContacts, 90000);
  addEventListener('pagehide', () => { clearInterval(lookT); clearInterval(contactT); clearInterval(fixT); });
  const nav = (k) => { root.querySelectorAll('.k-nav button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.n === k))); };
  let toastT = 0; const rt = $('#route'); function toast(t) { rt.textContent = t; rt.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => rt.hidden = true, 1800); }

  // ——— label bangunan ———
  const lbl = new Map(); function buildLabels() { lbl.forEach(el => el.remove()); lbl.clear(); for (const b of BUILDINGS) { if (b.noLabel) continue; const el = document.createElement('div'); el.className = 'k-lbl' + (b.soon ? ' soon' : ''); el.style.setProperty('--c', CAT_COLOR[b.cat] || '#888'); el.innerHTML = `${ic(CAT_ICON[b.id] || 'info')}<span>${esc(b.name)}</span>`; lblHost.appendChild(el); lbl.set(b.id, el); } } buildLabels();
  const me = document.createElement('div'); me.className = 'k-lbl me'; me.textContent = 'Kamu'; lblHost.appendChild(me);
  const place = (el, x, y, z, ox = 0, oy = 0) => { const p = world.project(x, y, z); el.style.display = p.visible && p.y > 70 && p.y < innerHeight - 70 ? '' : 'none'; el.style.transform = `translate(${Math.round(p.x + ox)}px, ${Math.round(p.y + oy)}px) translate(-50%, -100%)`; };

  // ——— peta mini ———
  const mm = $('#mm'), mx = mm.getContext('2d'); let sx = 1, sz = 1;
  const base = document.createElement('canvas'); base.width = mm.width; base.height = mm.height;
  function buildBase() { sx = mm.width / W; sz = mm.height / D; const th = REGION.theme, hex = n => '#' + n.toString(16).padStart(6, '0'), c = base.getContext('2d'); c.fillStyle = hex(th.ground); c.fillRect(0, 0, base.width, base.height); c.fillStyle = hex(th.roadCol); for (let i = 0; i <= T.nx; i++) c.fillRect((i * T.pitch) * sx, 0, T.road * sx, base.height); for (let j = 0; j <= T.nz; j++) c.fillRect(0, (j * T.pitch) * sz, base.width, T.road * sz);
    for (const b of BUILDINGS) { if (b.kind === 'field') { if (b.look === 'sawah') { c.fillStyle = '#9ccf4a'; c.fillRect((b.bx - T.ox) * sx, (b.bz - T.oz) * sz, 9 * sx, 9 * sz); } continue; } c.fillStyle = b.deco ? '#b9bec6' : (CAT_COLOR[b.cat] || '#888'); c.fillRect((b.x0 - T.ox) * sx, (b.z0 - T.oz) * sz, b.w * sx, b.d * sz); } }
  buildBase();
  const drawMini = () => { mx.drawImage(base, 0, 0); const p = world.player.position; mx.fillStyle = '#2563eb'; mx.strokeStyle = '#fff'; mx.lineWidth = 3; mx.beginPath(); mx.arc((p.x - T.ox) * sx, (p.z - T.oz) * sz, 7, 0, 7); mx.fill(); mx.stroke();
    const t = world.target, hh = 16 / world.zoom, ww = hh * world.aspect; mx.strokeStyle = 'rgba(255,255,255,.9)'; mx.lineWidth = 2; mx.strokeRect((t.x - ww * 0.75 - T.ox) * sx, (t.z - hh * 1.1 - T.oz) * sz, ww * 1.5 * sx, hh * 2.2 * sz); };
  $('#mini').addEventListener('click', e => { const r = mm.getBoundingClientRect(); world.walkTo(T.ox + (e.clientX - r.left) / r.width * W, T.oz + (e.clientY - r.top) / r.height * D); });

  // ——— HUD ———
  let frames = 0, lastNear = '';
  // perjalanan antarwilayah: adegan 3D bus; kemajuan = jam game (Core). Tiba → peta wilayah tujuan dibangun ulang, karakter di terminal.
  function arrive(rid) {
    closeSheets(); bub.close(); world.enterRegion(rid, { home: E.homeRegion(), at: 'terminal' }); lastTraf = -1; buildLabels(); buildBase(); root.classList.remove('k-trip'); lastNear = ''; nearest = null;
    world.setWeather(wx); toast(`Tiba di ${E.regionInfo(rid).wilayah} — ${E.regionInfo(rid).name}`); statusHud();
  }
  function syncTravel() {
    const ts = E.travelState();
    if (ts && !world.trip.on) { closeSheets(); bub.close(); world.startTrip(ts.from, ts.to, ts.pct, ts.mode || 'bus'); root.classList.add('k-trip'); }
    if (ts) { world.setTripProgress(ts.pct); if (ts.done) { const to = E.settleTravel(); if (to) arrive(to); return false; }
      rt.textContent = `Perjalanan ke ${E.regionInfo(ts.to).wilayah} — ${Math.round(ts.pct * 100)}% · sisa ${Math.ceil(ts.leftSec / 60)} menit`; rt.hidden = false; clearTimeout(toastT); return true; }
    if (world.trip.on) arrive(E.regionNow()); return false;
  }
  function frameHud(f) {
    frames++; if (syncTravel()) { if (frames % 10 === 0) statusHud(); return; } const pp = world.player.position;
    if (frames % 45 === 0 && E.featureOn('world.position')) E.setWorldPos(pp.x, pp.z, REGION.id); // posisi tersimpan di save (V3 §4); throttle ±3 dtk
    for (const [id, el] of lbl) { const b = BY_ID[id]; place(el, b.cx, b.h + 0.6, b.cz); } place(me, pp.x, 1.6, pp.z);
    $('#cmpl').setAttribute('transform', `rotate(${(f.yaw * 180 / Math.PI - 45).toFixed(1)} 26 26)`);
    let nb = null, nd = 1e9; for (const b of BUILDINGS) if (b.door) { const d = Math.hypot(b.door.x - pp.x, b.door.z - pp.z); if (d < nd) { nd = d; nb = b; } }
    nearest = nd < 2.6 ? nb : null; const key = (nearest?.id || '') + f.follow + (f.moving ? 'm' : '');
    if (key !== lastNear) { lastNear = key; const a = $('#act'); a.className = 'k-act' + (nearest ? '' : ' ghost'); a.innerHTML = nearest ? `${ic(CAT_ICON[nearest.id] || 'info')}<span>Masuk ${esc(nearest.name)}<small>${nearest.soon ? 'Belum aktif' : isOpen(nearest, hourNow()) ? 'Ketuk untuk membuka layanan' : 'Sedang tutup'}</small></span>` : `${ic('target')}<span>Kembali ke karakter<small>${f.follow ? 'Kamera mengikuti' : 'Kamera bebas'}</small></span>`; }
    if (f.moving && f.route > 1) { rt.textContent = `Perjalanan ±${Math.round(f.route * 10)} m`; rt.hidden = false; clearTimeout(toastT); } else if (!toastT || rt.textContent.startsWith('Perjalanan')) rt.hidden = true;
    if (frames % 4 === 0) drawMini(); if (frames % 10 === 0) statusHud(); const dbg = $('#dbg'); if (dbg && frames % 20 === 0) dbg.textContent = JSON.stringify(world.stats(), null, 1);
  }
  let notifN = 0;

  function statusHud() {
    { const hr = E.homeRegion(); if (lastHome == null) lastHome = hr; else if (hr !== lastHome && E.regionNow() === REGION.id && !E.travelState()) { lastHome = hr; closeSheets(); bub.close(); world.enterRegion(REGION.id, { home: hr, at: 'home' }); buildLabels(); buildBase(); lastNear = ''; nearest = null; world.setWeather(wx); toast('Kamu pindah rumah — peta diperbarui.'); } } // pindah hunian (Poin 10): bangunan rumah aktif berpindah wilayah
    const h = hourNow(), age = Math.floor(E.ageYears?.() ?? 0), job = E.S.career?.job, jt = job ? (E.jobById?.(job.jobId || job.id)?.title || job.title || 'Bekerja') : 'Belum bekerja';
    $('#p-name').textContent = E.S.player.name; $('#p-sub').textContent = `${ageLabel(age)} · ${age} th · ${REGION.wilayah}`; $('#p-job').textContent = (nearest ? 'Di ' + nearest.name : 'Di jalan ' + REGION.name) + ' · ' + jt;
    $('#v-money').textContent = rp(E.S.player.balance); $('#v-time').textContent = CAL.fmtHM(E.secOfDay()); { const tr = E.trafficNow(), k = Math.round(tr.idx * 10); if (k !== lastTraf) { lastTraf = k; world.setTraffic(tr.idx); } } wx = E.weatherNow(); if (wx.intensity !== lastRain) { lastRain = wx.intensity; world.audio.setRain?.(wx.intensity); world.setWeather(wx); } root.classList.toggle('k-rainy', wx.rain); $('#v-part').textContent = partOf(h) + ' · ' + wx.label + ' · lalu lintas ' + E.trafficNow().label + (E.S.settings.paused ? ' · jeda' : ''); $('#i-time').innerHTML = (h < 6 || h >= 18) ? IC.moon : IC.sun;
    const b = $('#bell-n'); b.hidden = !notifN; b.textContent = notifN > 9 ? '9+' : notifN;
  }
  const refreshNotifs = async () => { try { const r = await SH.notifs(); if (r?.ok) notifN = r.unread || 0; } catch { /* offline: abaikan */ } }; refreshNotifs(); setInterval(refreshNotifs, 30000);

  // ——— sheet bangunan ———
  const dist = b => Math.round(Math.hypot(b.door.x - world.player.position.x, b.door.z - world.player.position.z) * 10);
  function openService(b) {
    const S = SERVICES[b.id]; openB = b;
    const ctx = { toast, goTo: id => { closeSheet(root); world.goBuilding(id); }, refresh: () => paint(), res: r => { toast(r.ok ? r.msg || 'Selesai.' : r.error || 'Gagal.'); paint(); } };
    let el; const paint = () => { const body = el.querySelector('.k-svc'); const y = el.scrollTop; body.innerHTML = S.html(); el.scrollTop = y; statusHud(); };
    el = sheet(root, `<div class="k-sh">${ic(S.icon)}<div><h3>${esc(S.title)}</h3><p><span class="k-tag">Layanan 3D</span></p>${(() => { const a = E.addressOfBuilding(b.id); return a ? `<p class="k-note" style="margin:2px 0 0"><small>${esc(a.text)}</small></p>` : ''; })()}</div></div><div class="k-svc"></div>${b.actions?.[0] ? `<a class="k-note" href="${esc(b.actions[0].href)}" style="display:block">Butuh tampilan lengkap? Buka versi 2D (data sama).</a>` : ''}`);
    const host = el.querySelector('.k-svc'); S.bind(host, ctx);
    if (S.prepare) { host.innerHTML = '<p class="k-note">Memuat…</p>'; S.prepare().then(paint, paint); } else host.innerHTML = S.html();
  }
  function openBuilding(b) {
    if (hasService(b.id) && !b.soon) return openService(b);
    openB = b; const open = isOpen(b, hourNow()), npc = b.npc; const tag = b.soon ? '<span class="k-tag off">Belum aktif</span>' : b.hours ? (open ? `<span class="k-tag">Buka ${String(b.hours[0]).padStart(2, '0')}:00–${String(b.hours[1]).padStart(2, '0')}:00</span>` : `<span class="k-tag warn">Tutup · buka ${String(b.hours[0]).padStart(2, '0')}:00</span>`) : '<span class="k-tag">Layanan online</span>';
    const acts = b.soon ? `<p class="k-note"><b>Jujur:</b> ${esc(b.soon)}</p>` : `<div class="k-list">${b.actions.filter(a => !(b.hours && !open)).map(a => `<a class="k-li" href="${a.href}">${ic(a.ic)}<span><b>${esc(a.label)}</b><small>${esc(a.note)}</small></span></a>`).join('') || `<p class="k-note">Tutup saat ini. Kembali pukul ${String(b.hours?.[0] ?? 0).padStart(2, '0')}:00.</p>`}</div>`;
    const els = sheet(root, `<div class="k-sh">${ic(CAT_ICON[b.id] || 'info')}<div><h3>${esc(b.name)}</h3><p>${tag}</p></div></div>${npc ? `<p class="k-note" style="margin:0 0 6px"><b>${esc(npc.name)}:</b> ${esc(open ? npc.say() : 'Warung sudah tutup, Nak. Buka lagi pukul 06:00 ya.')}</p>` : ''}<p class="k-note" style="margin:0">${esc(b.desc)}</p>${(() => { const a = E.addressOfBuilding(b.id); return a ? `<p class="k-note" style="margin:4px 0 0"><b>Alamat:</b> ${esc(a.text)} · <small>${esc(a.locId)}</small></p>` : ''; })()}${acts}<p class="k-note">Semua transaksi dijalankan oleh sistem BizSim yang sama dengan mode 2D (divalidasi server).</p>`, { onClose: () => { openB = null; nav(''); } });
  }
  $('#act').onclick = () => nearest ? showBuilding(nearest) : (world.recenter(), toast('Kamera kembali ke karakter'));

  // ——— gelembung pilihan di atas objek (3D PRD §D2/D3): bangunan & warga; aksi lewat kontrak objek engine/objects.js ———
  const bub = createBubbles(root, world, { toast });
  const closeSheets = () => root.querySelectorAll('.k-sheet').forEach(e => e._close ? e._close() : e.remove());
  const octx = { toast, refresh: () => {}, res: r => toast(r.ok ? r.msg || 'Selesai.' : r.error || 'Gagal.') };
  const deps = { ctx: octx, toast, goTo: id => { bub.close(); world.goBuilding(id); }, nearest: k => BUILDINGS.filter(b => b.door && !b.soon && b.id !== 'home').map(b => ({ id: b.id, name: b.name, dist: dist(b) })).sort((x, y) => x.dist - y.dist).slice(0, k), isOpen: b => isOpen(b, hourNow()),
    openPanel: b => { bub.close(); openBuilding(b); }, openService: id => { bub.close(); openService({ id }); },
    openNpc: async (n, view) => { bub.close(); try { if (await npcPrep(n, view)) openService({ id: 'social' }); else toast('Belum ada kontak untuk warga ini.'); } catch { toast('Koneksi gagal. Coba lagi.'); } } };
  async function pick(get, opt) {
    const obj = get(), act = E.objectAction(obj, opt.id), r = await E.objectPerform(obj, opt.id, {});
    if (r?.error) toast(r.error); else if (r?.msg && !act?.ui) toast(r.msg); statusHud();
    return { keep: !!act?.keep || r?.ok === false };
  }
  function showBuilding(b) {
    closeSheets(); const get = () => buildingObject(b, deps), o = get(), dr = b.door || { x: b.cx, z: b.cz };
    bub.open({ title: o.title, subtitle: o.subtitle, anchor: () => ({ x: dr.x, y: 1.5, z: dr.z }), options: () => E.objectOptions(get()), onPick: opt => pick(get, opt) });
  }
  async function showNpc(n) {
    if (!isKnownResident(n.seed)) { closeSheets(); const a0 = world.actors.peds.find(p => p.seed === n.seed), g0 = () => strangerObject(n, deps), o0 = g0();
      return bub.open({ title: o0.title, subtitle: o0.subtitle, anchor: () => { const q = a0?.mesh?.position || world.player.position; return { x: q.x, y: 1.9, z: q.z }; }, options: () => E.objectOptions(g0()), onPick: opt => pick(g0, opt) }); }
    let c = null; try { c = await npcContact(n); } catch { return toast('Koneksi gagal. Coba lagi.'); }
    if (!c) return toast('Belum ada kontak untuk warga ini.');
    closeSheets(); const a = world.actors.peds.find(p => p.seed === n.seed), get = () => npcObject(n, c, deps), o = get();
    bub.open({ title: o.title, subtitle: o.subtitle, anchor: () => { const q = a?.mesh?.position || world.player.position; return { x: q.x, y: 1.9, z: q.z }; }, options: () => E.objectOptions(get()), onPick: opt => pick(get, opt) });
  }

  // ——— tab navigasi ———
  const apps = [['Marketplace', 'marketplace.html', 'store'], ['Bank', 'finance.html#rekening', 'bank'], ['Investasi', 'investments.html#portfolio', 'pie'], ['Pasar Saham', 'market.html', 'chart'], ['Pesan & Sosial', 'social.html', 'people'], ['Kalender', 'calendar.html', 'calendar'], ['Lowongan', 'career.html#jobs', 'briefcase'], ['Pesanan', 'shop.html#pesanan', 'truck'], ['Notifikasi', 'shop.html#notif', 'info']];
  const needBars = () => NEEDS.map(n => { const v = Math.round(NE.value(n.key)), lv = NE.level(n.key), pct = Math.max(0, Math.min(100, v)); return `<div class="k-need"><span>${esc(n.label)}</span><div class="k-bar"><i class="${lv === 'critical' ? 'crit' : lv === 'low' ? 'low' : ''}" style="width:${pct}%"></i></div><b>${v}</b></div>`; }).join('');
  function panel(k) {
    nav(k);
    if (k === 'peta') { const list = BUILDINGS.filter(b => b.door).map(b => ({ b, d: dist(b) })).sort((a, c) => a.d - c.d); const here = E.regionNow(), home = E.homeRegion(), wil = E.regions().map(r => { const tr = r.id === here ? null : E.tripFor(here, r.id); return `<div class="k-li" data-reg="${r.id}" style="cursor:default">${ic(r.icon || 'pin')}<span><b>${esc(r.wilayah)} — ${esc(r.name)}</b><small>${r.id === here ? 'Kamu di sini' : tr ? `${tr.min} menit naik bus dari terminal` : ''}${r.id === home ? ' · Rumahmu' : ''}</small><small>${esc(r.blurb)}</small></span></div>`; }).join(''); sheet(root, `<div class="k-sh">${ic('pin')}<div><h3>Peta ${esc(REGION.name)}</h3><p>Wilayah ${esc(REGION.wilayah)} · ketuk untuk berjalan ke sana</p></div></div><div class="k-sec">Tiga wilayah</div><div class="k-list">${wil}<button class="k-li" data-go="terminal">${ic('bus')}<span><b>Ke terminal untuk pindah wilayah</b><small>Beli tiket bus ke wilayah lain</small></span></button></div><div class="k-sec">Di ${esc(REGION.wilayah)}</div><div class="k-list">${list.map(({ b, d }) => `<button class="k-li" data-go="${b.id}">${ic(CAT_ICON[b.id] || 'info')}<span><b>${esc(b.name)}</b><small>${d} m${b.soon ? ' · belum aktif' : b.hours && !isOpen(b, hourNow()) ? ' · tutup' : ''}</small></span></button>`).join('')}</div>`, { onClose: () => nav('') }).addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { closeSheet(root); world.goBuilding(g.dataset.go); } }); }
    else if (k === 'ponsel') sheet(root, `<div class="k-sh">${ic('phone')}<div><h3>Ponsel</h3><p>Aplikasi memakai sistem yang sama dengan 2D</p></div></div><div class="k-grid">${apps.map(([l, h, i]) => `<a class="k-app" href="${h}">${ic(i)}<span>${l}</span></a>`).join('')}</div>`, { onClose: () => nav('') });
    else if (k === 'bisnis') sheet(root, `<div class="k-sh">${ic('briefcase')}<div><h3>Bisnis & Karier</h3><p>Saldo ${rp(E.S.player.balance)}</p></div></div><div class="k-list">${[['Business', 'business.html', 'business', 'Kelola usaha dan produksi'], ['Seller Center', 'seller.html', 'store', 'Toko dan pesanan marketplace'], ['Creator Studio', 'studio.html', 'studio', 'Konten dan karya'], ['Karier', 'career.html#active', 'task', 'Pekerjaan, payroll, magang'], ['Asset Market', 'market.html', 'chart', 'Trading aset'], ['Keuangan', 'finance.html#ringkasan', 'coin', 'Rekening, kartu, transfer'], ['Investasi', 'investments.html#portfolio', 'pie', 'Portofolio, emas, tanah']].map(([l, h, i, n]) => `<a class="k-li" href="${h}">${ic(i)}<span><b>${l}</b><small>${n}</small></span></a>`).join('')}</div>`, { onClose: () => nav('') });
    else if (k === 'sosial') openService({ id: 'social' });
    else if (k === 'tas') openService({ id: 'inv' });
    else menuPanel();
  }
  // ——— pengaturan 3D (suara, kamera/kontrol, tampilan, hemat baterai) — presentasi saja, tersimpan di save lewat E.setPref3D ———
  const PREF_DEF = { master: 0.7, fx: 1, amb: 1, muted: false, sens: 1, pinch: 1, dist: 0, shadows: true, ui: 1, power: false };
  const prefs = () => ({ ...PREF_DEF, ...(E.S.settings.w3d || {}) });
  function applyPrefs() { const p = prefs(); world.audio.setVolumes({ master: p.master, fx: p.fx, amb: p.amb, muted: p.muted }); world.setOptions({ sens: p.sens, pinch: p.pinch, drawDist: p.dist, shadows: p.shadows, power: p.power }); root.style.setProperty('--k-ui', p.ui); root.classList.toggle('k-lowfx', !!p.power); }
  const setPref = patch => { E.setPref3D(patch); applyPrefs(); };
  const rng = (k, l, min, max, step, v) => `<div class="k-srow"><label for="r_${k}">${l}</label><input id="r_${k}" class="k-rng" type="range" data-r="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></div>`;
  const sw = (k, l, on) => `<div class="k-srow"><span class="k-sl">${l}</span><div class="k-seg"><button data-sw="${k}:1" aria-pressed="${!!on}">Aktif</button><button data-sw="${k}:0" aria-pressed="${!on}">Mati</button></div></div>`;
  const segOf = (k, l, opts, cur) => `<div class="k-srow"><span class="k-sl">${l}</span><div class="k-seg">${opts.map(([v, t]) => `<button data-sg="${k}:${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div></div>`;
  function settingsHtml() { const p = prefs(); return `<div class="k-sec">Suara</div><div class="k-set">${sw('muted', 'Bisukan semua', p.muted)}${rng('master', 'Volume utama', 0, 1, 0.05, p.master)}${rng('fx', 'Efek (langkah, kendaraan, pintu)', 0, 1, 0.05, p.fx)}${rng('amb', 'Lingkungan (burung, pasar, mesin)', 0, 1, 0.05, p.amb)}<button class="k-btn" data-test="1">Tes suara</button></div>
      <div class="k-sec">Kamera & kontrol</div><div class="k-set">${rng('sens', 'Kepekaan geser kamera', 0.5, 2, 0.1, p.sens)}${rng('pinch', 'Kepekaan zoom cubit', 0.5, 2, 0.1, p.pinch)}</div>
      <div class="k-sec">Tampilan</div><div class="k-set">${segOf('dist', 'Jarak render NPC/kendaraan', [[14, 'Dekat'], [24, 'Sedang'], [0, 'Jauh']], p.dist)}${sw('shadows', 'Bayangan karakter', p.shadows)}${segOf('ui', 'Ukuran UI', [[0.9, 'Kecil'], [1, 'Normal'], [1.15, 'Besar']], p.ui)}${sw('power', 'Mode hemat baterai (30 fps, resolusi 1×)', p.power)}</div>`; }
  const STATUS = { baru: 'Baru', berkembang: 'Memburuk', selesai: 'Selesai', diabaikan: 'Diabaikan' };
  function worldHtml() {
    const w = E.weatherNow(), evs = E.regionNow() === E.homeRegion() ? E.worldEvents() : [], old = E.worldEventHistory().slice(0, 4), bn = id => BY_ID[id]?.name || id;
    const head = `<div class="k-li k-row3"><span><b>${esc(w.label)}</b><small>${esc(w.seasonLabel)} · prakiraan hari ini: ${esc(w.forecastLabel)}${w.window ? ` (${w.window[0]}:00–${w.window[1]}:00)` : ''}${w.rain ? ' · jalan lebih lambat' : ''}</small></span></div>`;
    const rows = evs.length ? evs.map(e => `<div class="k-li k-row3"><span><b>${esc(e.title)}</b><small>${esc(STATUS[e.status])} · di ${esc(bn(e.loc))} · sejak hari ke-${e.day}</small></span><button class="k-btn" data-evgo="${esc(e.loc)}">Menuju</button></div>`).join('') : '<p class="k-note">Tidak ada peristiwa aktif.</p>';
    return head + rows + (old.length ? `<p class="k-note">Terakhir: ${old.map(e => esc(e.title + ' — ' + STATUS[e.status])).join(' · ')}</p>` : '');
  }
  function menuPanel() {
    const q = world.quality; const el = sheet(root, `<div class="k-sh">${ic('grid2d')}<div><h3>Menu</h3><p>${esc(E.S.player.name)}</p></div></div>
      <div class="k-sec">Cuaca & peristiwa</div>${worldHtml()}<div class="k-sec">Kebutuhan karakter</div>${needBars()}<div class="k-sec">Pengaturan grafis</div><div class="k-seg" id="qseg">${['low', 'medium', 'high'].map(x => `<button data-q="${x}" aria-pressed="${q === x}">${{ low: 'Low', medium: 'Medium', high: 'High' }[x]}</button>`).join('')}</div>
      <p class="k-note">Low: resolusi 1×, 4 pejalan, 2 kendaraan. High: resolusi hingga 1,75×, 14 pejalan, 7 kendaraan. Kualitas turun otomatis bila frame lambat.</p><div class="k-sec">Waktu</div><div class="k-seg" id="spd">${[['pause', 'Jeda'], ...CAL.SPEEDS.slice(0, 4).map(s => [s.rate, s.label || (s.rate / CAL.DEFAULT_RATE) + '×'])].map(([v, l]) => `<button data-s="${v}" aria-pressed="${v === 'pause' ? E.S.settings.paused : (!E.S.settings.paused && E.S.settings.rate === v)}">${l}</button>`).join('')}</div>
      ${settingsHtml()}<div class="k-sec">Mode</div><div class="k-list"><a class="k-li" href="index.html">${ic('grid2d')}<span><b>Buka mode 2D</b><small>Akun, karakter, dan save sama persis</small></span></a><a class="k-li" href="life.html">${ic('heart')}<span><b>Kehidupan 2D</b><small>Makan, istirahat, inventaris</small></span></a></div>`, { onClose: () => nav('') });
    el.addEventListener('input', e => { const r = e.target.closest('[data-r]'); if (r) setPref({ [r.dataset.r]: +r.value }); });
    el.addEventListener('click', e => {
      const sg = e.target.closest('[data-sg],[data-sw]'); if (sg) { const [k, v] = (sg.dataset.sg || sg.dataset.sw).split(':'); setPref({ [k]: sg.dataset.sw ? v === '1' : +v }); sg.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === sg))); }
      if (e.target.closest('[data-test]')) { world.audio.unlock(); world.audio.door(); setTimeout(() => world.audio.step('hard'), 200); setTimeout(() => world.audio.tap(), 380); }
    });
    el.addEventListener('click', e => { const g = e.target.closest('[data-evgo]'); if (g) { closeSheet(root); world.goBuilding(g.dataset.evgo); } });
    el.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q) { world.setQuality(q.dataset.q); el.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', String(b === q))); } const s = e.target.closest('[data-s]'); if (s) { if (s.dataset.s === 'pause') E.setPaused(!E.S.settings.paused); else { E.setRate(+s.dataset.s); if (E.S.settings.paused) E.setPaused(false); } closeSheet(root); setTimeout(menuPanel, 220); } });
  }
  applyPrefs(); root.addEventListener('click', e => { if (e.target.closest('button,a')) world.audio.ui(); });
  root.querySelector('.k-nav').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (b) panel(b.dataset.n); });
  $('#prof').onclick = () => { nav('menu'); menuPanel(); };
  $('#bell').onclick = () => { location.href = 'shop.html#notif'; };
  $('#compass').onclick = () => world.rotate(1); $('#zin').onclick = () => world.zoomBy(1.25); $('#zout').onclick = () => world.zoomBy(0.8); $('#ctr').onclick = () => { world.recenter(); toast('Kamera kembali ke karakter'); };
  $('#eye').onclick = () => root.classList.toggle('k-hide-lbl'); $('#c-time').onclick = () => E.setPaused(!E.S.settings.paused);

  world.start(hourNow); statusHud();
  document.addEventListener('visibilitychange', () => document.hidden ? world.stop() : world.start(hourNow));
  if (LOCAL) window.__bizsimQA = { E, NE, world, arrive, goRegion: rid => { E.worldState().region = rid; arrive(rid); }, useRegionOf: id => { if (BY_ID[id]) return REGION.id; const rid = REGION_IDS.find(r => REGIONS[r].buildings.some(b => b.id === id)); if (rid) { E.worldState().region = rid; arrive(rid); } return REGION.id; }, buildLabels, buildBase, openBuilding, panel, openService, showBuilding, showNpc, bub };
}
