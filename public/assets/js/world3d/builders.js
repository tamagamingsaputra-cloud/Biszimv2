// Pembuat model prosedural bergaya "kampung" (low-poly hangat, tanpa tekstur & tanpa aset pihak ketiga).
// Semua geometri dibagi (cache) agar draw call/memori kecil di Android 4 GB. Tidak ada data game di sini.
import * as THREE from '../../vendor/three/three.module.min.js';

export const PAL = { grass: 0x8fbf6a, grass2: 0x7fb25d, road: 0x6b6f76, roadLine: 0xf2e9c8, dirt: 0xc9a66b, wall: 0xf3e3c3, wall2: 0xe9c9a0, roof: 0xc2543a, roof2: 0x6f8f9c, wood: 0x8a5a3b, trunk: 0x7a4f32, leaf: 0x4f9a4a, leaf2: 0x66b055, skin: 0xe0a97c, skin2: 0xc68a5e, glass: 0xbfe3f2, shadow: 0x000000 };
const mats = new Map();
export const mat = (c, o = {}) => { const k = c + JSON.stringify(o); let m = mats.get(k); if (!m) { m = new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o }); mats.set(k, m); } return m; };
export const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const geos = new Map();
export const geo = (k, f) => { let g = geos.get(k); if (!g) { g = f(); geos.set(k, g); } return g; };
export const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };

export function blobShadow(r = 0.5) { const m = mesh(geo('sh' + r, () => new THREE.CircleGeometry(r, 14)), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.02, 0); m.rotation.x = -Math.PI / 2; m.userData.isShadow = true; return m; }

/** Karakter CHIBI (V7 §07/§25): kepala besar (≈40% tinggi), mata besar berkilau, badan & anggota gerak pendek.
 *  Tinggi total ≈1,85 (sama dengan model lama) agar radius tabrak/pick/skala dunia tidak berubah. Hanya presentasi. */
export const AGES = {
  anak:       { head: 1.12, body: 0.80, label: 'Anak 6–12' },
  remaja:     { head: 1.04, body: 0.94, label: 'Remaja 13–19' },
  dewasamuda: { head: 1.00, body: 1.00, label: 'Dewasa muda 20–35' },
  dewasa:     { head: 0.97, body: 1.04, label: 'Dewasa 36–50' },
  lansia:     { head: 0.97, body: 0.96, stoop: 0.14, label: 'Lansia >50' },
};
export const HAIR_STYLES = ['pendek', 'lurus', 'panjang', 'keriting', 'ikal', 'hijab', 'botak'];
export const EXPRESSIONS = ['netral', 'senang', 'sedih', 'marah', 'kaget'];
export const SKULL_R = 0.4;
const sph = (r, ws = 12, hs = 10) => geo(`s${r}_${ws}_${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
const part = (p, g, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(g, mat(c), x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };

export function makeHuman({ shirt = 0x2f6fbf, pants = 0x3a3f58, skin = PAL.skin, hair = 0x2b1d14, female = false, age = 'dewasamuda', hairStyle, hijab = null, eye = 0x2b1d14, glasses = null, headphones = null, expr = 'netral' } = {}) {
  const A = AGES[age] || AGES.dewasamuda, bh = A.body, R = SKULL_R;
  const legLen = 0.52 * bh, ty = legLen + 0.30, armY = legLen + 0.5, headY = legLen + 0.96;
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  body.add(mesh(geo('ctorso', () => new THREE.CapsuleGeometry(0.22, 0.2, 3, 8)), mat(shirt), 0, ty, 0));
  const hd = new THREE.Group(); hd.position.set(0, headY, 0); hd.scale.setScalar(A.head); body.add(hd);
  part(hd, sph(R, 16, 12), skin, 0, 0, 0);
  for (const s of [-1, 1]) part(hd, sph(0.07, 8, 6), skin, s * (R - 0.005), -0.02, 0, 0.6, 1, 1);
  // mata besar: sklera + iris + kilau
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.14, -0.02, 0.0); hd.add(e);
    part(e, sph(0.115, 10, 8), 0xffffff, 0, 0, 0.35, 1, 1.15, 0.35); part(e, sph(0.078, 10, 8), eye, 0, -0.005, 0.372, 1, 1.2, 0.4); part(e, sph(0.026, 6, 5), 0xffffff, 0.026, 0.036, 0.394);
    eyes.push(e);
    const br = mesh(box(0.12, 0.022, 0.03), mat(hair), s * 0.14, 0.165, 0.35); hd.add(br); brows.push(br);
    part(hd, sph(0.05, 8, 6), 0xf09a96, s * 0.24, -0.1, 0.295, 1, 0.55, 0.2).rotation.y = s * 0.7; // pipi merona
  }
  part(hd, sph(0.028, 6, 5), skin, 0, -0.075, 0.395);
  const mouth = new THREE.Group(); hd.add(mouth);
  const flat = mesh(box(0.09, 0.02, 0.03), mat(0x8a3b3b), 0, -0.18, 0.357), smile = mesh(geo('arc', () => new THREE.TorusGeometry(0.05, 0.011, 5, 10, Math.PI)), mat(0x8a3b3b), 0, -0.155, 0.36), frown = mesh(geo('arc', () => new THREE.TorusGeometry(0.05, 0.011, 5, 10, Math.PI)), mat(0x8a3b3b), 0, -0.215, 0.36), open = mesh(sph(0.036, 8, 6), mat(0x6b1f1f), 0, -0.185, 0.35); open.scale.set(1, 1.25, 0.4); smile.rotation.z = Math.PI;
  mouth.add(flat, smile, frown, open);
  // rambut modular
  const style = hijab != null ? 'hijab' : hairStyle || (female ? 'panjang' : 'pendek');
  if (style === 'hijab') {
    const hc = hijab || 0xf1f5f9;
    part(hd, geo('hjb', () => new THREE.SphereGeometry(0.45, 14, 10, Math.PI / 2 + 1.1, Math.PI * 2 - 2.2, 0, Math.PI * 0.86)), hc, 0, 0.0, -0.02);
    part(hd, geo('hjt', () => new THREE.SphereGeometry(0.44, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.27)), hc, 0, 0.03, 0);
    part(hd, box(0.7, 0.34, 0.44), hc, 0, -0.52, -0.04);
  } else if (style !== 'botak') {
    const big = style === 'ikal' || style === 'keriting';
    part(hd, geo('hcap' + (big ? 'b' : ''), () => new THREE.SphereGeometry(big ? 0.47 : 0.43, 14, 10, 0, Math.PI * 2, 0, Math.PI * (big ? 0.42 : 0.52))), hair, 0, big ? 0.04 : 0.015, -0.015);
    if (style !== 'ikal') for (const x of [-0.2, 0, 0.2]) part(hd, sph(0.13, 8, 6), hair, x, 0.27, 0.3, 1.1, 0.8, 0.8); // poni
    if (style === 'panjang') { part(hd, box(0.8, 0.55, 0.14), hair, 0, -0.15, -0.34); for (const s of [-1, 1]) part(hd, box(0.1, 0.45, 0.3), hair, s * 0.4, -0.1, -0.05); }
    else if (style === 'lurus') { part(hd, box(0.78, 0.3, 0.12), hair, 0, -0.02, -0.35); for (const s of [-1, 1]) part(hd, box(0.08, 0.3, 0.26), hair, s * 0.4, 0.05, -0.03); }
    else if (style === 'keriting') for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; part(hd, sph(0.12, 7, 5), hair, Math.cos(a) * 0.4, 0.17 + (i % 2) * 0.1, Math.sin(a) * 0.38 - 0.04); }
  }
  const limb = (x, y, len, w, c) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(mesh(box(w, len, w), mat(c), 0, -len / 2, 0)); body.add(p); return p; };
  const armLen = 0.4 * bh, armL = limb(-0.31, armY, armLen, 0.13, shirt), armR = limb(0.31, armY, armLen, 0.13, shirt);
  for (const a of [armL, armR]) part(a, sph(0.07, 8, 6), skin, 0, -armLen, 0);
  const legL = limb(-0.12, legLen, legLen, 0.18, pants), legR = limb(0.12, legLen, legLen, 0.18, pants);
  for (const l of [legL, legR]) l.add(mesh(box(0.22, 0.1, 0.3), mat(0x2a2320), 0, -legLen + 0.02, 0.05));
  g.add(blobShadow(0.42));
  const U = g.userData = { body, armL, armR, legL, legR, head: hd, mouth, torso: body.children[0], eyes, brows, phase: Math.random() * 6, ty, headY, legLen, armY, age, style, expr: 'netral', skullR: R, headS: A.head };
  U.setExpression = e => {
    if (!EXPRESSIONS.includes(e)) e = 'netral'; U.expr = e;
    flat.visible = e === 'netral'; smile.visible = e === 'senang'; frown.visible = e === 'sedih' || e === 'marah'; open.visible = e === 'kaget' || e === 'senang';
    open.scale.set(e === 'senang' ? 1.4 : 1, e === 'senang' ? 0.8 : 1.25, 0.4); open.position.y = e === 'senang' ? -0.2 : -0.185;
    brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = e === 'marah' ? s * 0.45 : e === 'sedih' ? s * -0.4 : s * -0.12; b.position.y = e === 'kaget' ? 0.215 : e === 'senang' ? 0.18 : 0.165; });
    eyes.forEach(x => x.scale.set(e === 'kaget' ? 1.15 : 1, e === 'senang' ? 0.55 : e === 'marah' ? 0.8 : e === 'sedih' ? 0.9 : 1, 1));
  };
  U.setExpression(expr);
  if (A.stoop) { U.torso.rotation.x = A.stoop; hd.rotation.x = A.stoop * 1.4; hd.position.z = 0.07; } // membungkuk: hanya torso & kepala, kaki tetap menapak
  if (glasses != null) addGlasses(g, glasses);
  if (headphones != null) addHeadphones(g, headphones);
  return g;
}

/* aksesori modular (V7 §07): semua menempel di grup kepala/badan, memakai geometri bersama */
export function addGlasses(g, c = 0x1f2937) { const h = g.userData.head, m = mat(c), tg = geo('gl', () => new THREE.TorusGeometry(0.1, 0.014, 5, 14)); for (const s of [-1, 1]) { const o = mesh(tg, m, s * 0.14, -0.02, 0.385); h.add(o); } h.add(mesh(box(0.08, 0.016, 0.016), m, 0, -0.005, 0.395)); return g; }
export function addHeadphones(g, c = 0xe11d48) { const h = g.userData.head, m = mat(c); const band = mesh(geo('hpb', () => new THREE.TorusGeometry(0.44, 0.035, 5, 16, Math.PI)), m, 0, 0, 0); band.rotation.y = Math.PI / 2; h.add(band); for (const s of [-1, 1]) { const c2 = mesh(geo('hpc', () => new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10)), m, s * 0.45, -0.02, 0); c2.rotation.z = Math.PI / 2; h.add(c2); } return g; }
export function addCap(g, c = 0x1d4ed8) { const h = g.userData.head, m = mat(c); const d = mesh(geo('capd', () => new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m, 0, 0.08, 0); d.scale.y = 0.85; h.add(d, mesh(box(0.4, 0.03, 0.22), m, 0, 0.07, 0.43)); return g; }
export function addBackpack(g, c = 0x1e3a8a) { const u = g.userData; u.body.add(mesh(box(0.38, 0.44, 0.16), mat(c), 0, u.ty + 0.02, -0.3)); return g; }
export function addTote(g, c = 0xf59e0b) { const u = g.userData; u.armR.add(mesh(box(0.2, 0.22, 0.08), mat(c), 0.1, -u.legLen * 0.8, 0.02)); return g; }
export function addWatch(g, c = 0x111827) { const u = g.userData; u.armL.add(mesh(box(0.15, 0.05, 0.15), mat(c), 0, -u.legLen * 0.62, 0)); return g; }
export function addPhone(g, c = 0x0f172a) { const u = g.userData; u.armR.add(mesh(box(0.05, 0.14, 0.09), mat(c), 0.02, -u.legLen * 0.84, 0.06)); return g; }
export function addSkateboard(g, c = 0xf97316) { const u = g.userData, a = new THREE.Group(); a.add(mesh(box(0.5, 0.035, 0.13), mat(c), 0, 0, 0)); for (const x of [-0.17, 0.17]) a.add(mesh(box(0.06, 0.05, 0.16), mat(0x374151), x, -0.04, 0)); a.rotation.z = Math.PI / 2; a.position.set(0.1, -u.legLen * 0.7, 0.04); u.armL.add(a); return g; }

/** Animasi: speed 0..1 (jalan), wave 0..1 (lambai tangan kanan). Dipanggil tiap frame; murah (hanya rotasi). */
export function animateHuman(g, t, speed, wave = 0) {
  const u = g.userData, s = Math.sin(t * 9 + u.phase) * speed;
  u.legL.rotation.x = s * 0.9; u.legR.rotation.x = -s * 0.9; u.armL.rotation.x = -s * 0.7;
  u.armR.rotation.x = wave > 0 ? -2.4 + Math.sin(t * 8) * 0.35 * wave : s * 0.7; u.armR.rotation.z = wave > 0 ? -0.25 : 0;
  u.body.position.y = Math.abs(Math.sin(t * 9 + u.phase)) * 0.05 * speed + Math.sin(t * 1.6 + u.phase) * 0.008 * (1 - speed);
}

export function makeTree(s = 1, c = PAL.leaf) {
  const g = new THREE.Group(); g.add(mesh(geo('trunk', () => new THREE.CylinderGeometry(0.12, 0.17, 1.1, 6)), mat(PAL.trunk), 0, 0.55, 0));
  g.add(mesh(geo('crown', () => new THREE.IcosahedronGeometry(0.85, 0)), mat(c), 0, 1.7, 0)); g.add(mesh(geo('crown2', () => new THREE.IcosahedronGeometry(0.6, 0)), mat(PAL.leaf2), 0.45, 1.35, 0.2));
  g.add(blobShadow(0.8)); g.scale.setScalar(s); return g;
}

/** Rumah sederhana (atap pelana, pintu, jendela). */
export function makeHouse({ wall = PAL.wall, roof = PAL.roof, w = 4.4, d = 3.6 } = {}) {
  const g = new THREE.Group(); g.add(mesh(box(w, 2.2, d), mat(wall), 0, 1.1, 0));
  const r = mesh(geo(`roof${w},${d}`, () => { const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.3, 0); sh.lineTo(w / 2 + 0.3, 0); sh.lineTo(0, 1.4); sh.closePath(); const e = new THREE.ExtrudeGeometry(sh, { depth: d + 0.5, bevelEnabled: false }); e.translate(0, 0, -(d + 0.5) / 2); return e; }), mat(roof), 0, 2.2, 0); g.add(r);
  g.add(mesh(box(0.8, 1.4, 0.08), mat(PAL.wood), 0, 0.7, d / 2 + 0.02));
  for (const s of [-1, 1]) g.add(mesh(box(0.8, 0.7, 0.08), mat(PAL.glass), s * 1.5, 1.3, d / 2 + 0.02));
  g.add(mesh(box(w + 0.8, 0.12, 0.9), mat(0xb9b2a4), 0, 0.06, d / 2 + 0.45));
  return g;
}

/** Warung: kios terbuka dengan kanopi & rolling door (state buka/tutup dianimasikan lewat setOpen). */
export function makeWarung() {
  const g = new THREE.Group(), w = 5, d = 3.2;
  g.add(mesh(box(w, 2.4, d), mat(PAL.wall2), 0, 1.2, 0));
  g.add(mesh(box(w + 0.4, 0.18, d + 0.5), mat(PAL.roof2), 0, 2.5, 0.1));
  const awn = new THREE.Group(); awn.position.set(0, 2.35, d / 2); g.add(awn);
  for (let i = 0; i < 6; i++) awn.add(mesh(box((w + 0.2) / 6, 0.05, 0.8), mat(i % 2 ? 0xf4f0e6 : 0xd9534f), -w / 2 + (i + 0.5) * (w + 0.2) / 6 + 0.1, 0, 0.4));
  const counter = mesh(box(w - 0.6, 0.9, 0.7), mat(PAL.wood), 0, 0.45, d / 2 + 0.05); g.add(counter);
  const shutter = mesh(box(w - 0.5, 1.4, 0.06), mat(0x8e9aa3), 0, 1.65, d / 2 + 0.22); g.add(shutter);
  g.add(mesh(box(w - 0.5, 0.06, 0.74), mat(0xf0d9a8), 0, 0.93, d / 2 + 0.05));
  for (const x of [-1.5, 0, 1.5]) g.add(mesh(box(0.5, 0.3, 0.35), mat(PAL.leaf2), x, 1.08, d / 2 + 0.12));
  const lamp = mesh(geo('lamp', () => new THREE.SphereGeometry(0.12, 8, 6)), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), 0, 2.2, d / 2 + 0.5); g.add(lamp);
  const sign = mesh(box(3.2, 0.5, 0.08), mat(0xfff3d6), 0, 2.85, d / 2 + 0.3); g.add(sign);
  let open = null, k = 0;
  g.userData.setOpen = (o, instant) => { open = o; if (instant) k = o ? 1 : 0; };
  g.userData.update = dt => { if (open === null) return; k += ((open ? 1 : 0) - k) * Math.min(1, dt * 4); shutter.scale.y = Math.max(0.04, 1 - k); shutter.position.y = 2.35 - 0.7 * Math.max(0.04, 1 - k) * 1; awn.rotation.x = -0.12 - 0.25 * k; lamp.visible = k > 0.5; };
  return g;
}

export function makeFence(len, step = 0.6) { const g = new THREE.Group(); for (let x = 0; x <= len; x += step) g.add(mesh(box(0.08, 0.6, 0.08), mat(PAL.wood), x, 0.3, 0)); g.add(mesh(box(len, 0.06, 0.05), mat(PAL.wood), len / 2, 0.45, 0)); return g; }
