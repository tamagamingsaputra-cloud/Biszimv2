// Motor 3D prosedural (low-poly) per kelas + pengendara chibi yang DUDUK menempel (jok, pijakan, setang).
// Panjang searah +z (depan = +z). Hanya presentasi; tidak ada data game.
// Tekstur: kanvas prosedural (tapak ban, jari-jari pelek, jahitan jok, kilap cat) — tanpa berkas gambar; di luar browser (tanpa `document`) jatuh ke warna polos.
import * as THREE from '../../vendor/three/three.module.min.js';
import { mesh, geo, box, makeHuman } from './builders.js';

const cache = new Map();
const memo = (k, f) => { let v = cache.get(k); if (v === undefined) { v = f(); cache.set(k, v); } return v; };
const hasDoc = typeof document !== 'undefined';
function canvasTex(key, w, h, draw, rep) {
  if (!hasDoc) return null;
  return memo('t' + key, () => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; });
}
const hex = n => '#' + n.toString(16).padStart(6, '0');

/* ---------- bahan ---------- */
const gloss = canvasTex('gloss', 16, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#dcdcdc'); g.addColorStop(1, '#8e8e8e'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
const paint = c => memo('p' + c, () => new THREE.MeshPhongMaterial({ color: c, shininess: 80, specular: 0x666666, map: gloss }));
const plain = (c, o = {}) => memo('d' + c + JSON.stringify(o), () => new THREE.MeshPhongMaterial({ color: c, shininess: 24, specular: 0x222222, ...o }));
const CHROME = () => memo('chrome', () => new THREE.MeshPhongMaterial({ color: 0xe3e7ee, shininess: 150, specular: 0xffffff }));
const GOLD = () => plain(0xd9a520, { shininess: 90, specular: 0xaaaaaa });
const LAMP = () => memo('lamp', () => new THREE.MeshBasicMaterial({ color: 0xfff1b0 }));
const TAIL = () => memo('tail', () => new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
const GLASSM = () => memo('glass', () => new THREE.MeshPhongMaterial({ color: 0x9fd8ee, transparent: true, opacity: 0.55, shininess: 100, specular: 0xffffff, side: THREE.DoubleSide }));
const seatTex = canvasTex('seat', 64, 64, (x, w, h) => { x.fillStyle = '#26282e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a4e57'; x.lineWidth = 1.5; for (let i = 8; i < w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 8; j < h; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } x.fillStyle = '#3a3d45'; for (let i = 0; i < w; i += 16) for (let j = 0; j < h; j += 16) x.fillRect(i + 7, j + 7, 3, 3); }, [2, 2]);
const SEAT = () => memo('seat', () => new THREE.MeshPhongMaterial({ color: 0xffffff, map: seatTex, shininess: 18, specular: 0x333333 }));
const finTex = canvasTex('fins', 32, 32, (x, w, h) => { x.fillStyle = '#5b616b'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f343b'; for (let j = 0; j < h; j += 6) x.fillRect(0, j, w, 2); }, [1, 1]);
const ENGINE = () => memo('engine', () => new THREE.MeshPhongMaterial({ color: 0xffffff, map: finTex, shininess: 40, specular: 0x444444 }));
const treadTex = (knob) => canvasTex('tread' + knob, 32, 32, (x, w, h) => { x.fillStyle = '#15171a'; x.fillRect(0, 0, w, h); x.fillStyle = knob ? '#3a3d44' : '#2a2d33'; if (knob) { for (let j = 0; j < h; j += 8) { x.fillRect(2, j, 12, 5); x.fillRect(18, j + 4, 12, 5); } } else { for (let j = 0; j < h; j += 6) { x.fillRect(0, j, w, 2); } x.fillRect(w / 2 - 1, 0, 2, h); } }, knob ? [18, 1] : [30, 1]);
const tyreMat = knob => memo('tyre' + knob, () => new THREE.MeshLambertMaterial({ color: 0xffffff, map: treadTex(knob) }));
const rimTex = (kind, col) => canvasTex('rim' + kind + col, 128, 128, (x, w, h) => {
  const c = w / 2; x.fillStyle = '#1d2026'; x.fillRect(0, 0, w, h); x.fillStyle = hex(col); x.beginPath(); x.arc(c, c, c - 3, 0, 7); x.fill(); x.fillStyle = '#2a2e35'; x.beginPath(); x.arc(c, c, c - 14, 0, 7); x.fill();
  x.strokeStyle = hex(col); x.fillStyle = hex(col);
  if (kind === 'wire') { x.lineWidth = 1.6; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; x.beginPath(); x.moveTo(c + Math.cos(a) * 10, c + Math.sin(a) * 10); x.lineTo(c + Math.cos(a + 0.35) * (c - 14), c + Math.sin(a + 0.35) * (c - 14)); x.stroke(); } }
  else if (kind === 'disc') { x.fillStyle = '#c9ced6'; x.beginPath(); x.arc(c, c, c - 14, 0, 7); x.fill(); x.fillStyle = '#6b7280'; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; x.beginPath(); x.arc(c + Math.cos(a) * 26, c + Math.sin(a) * 26, 7, 0, 7); x.fill(); } }
  else { x.lineWidth = 12; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(a) * (c - 16), c + Math.sin(a) * (c - 16)); x.stroke(); } }
  x.fillStyle = '#d7dbe2'; x.beginPath(); x.arc(c, c, 11, 0, 7); x.fill(); x.fillStyle = '#555'; x.beginPath(); x.arc(c, c, 4, 0, 7); x.fill();
});
const rimMat = (kind, col) => { const t = rimTex(kind, col); return memo('rm' + kind + col, () => new THREE.MeshPhongMaterial({ color: t ? 0xffffff : col, map: t, shininess: 90, specular: 0x888888 })); };

/* ---------- bentuk dasar ---------- */
const UP = new THREE.Vector3(0, 1, 0);
const sphG = geo('mt-sph', () => new THREE.SphereGeometry(1, 14, 10));
const cylG = n => geo('mt-cyl' + n, () => new THREE.CylinderGeometry(1, 1, 1, n));
const ell = (g, m, sx, sy, sz, x, y, z, rx = 0) => { const o = mesh(sphG, m, x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; g.add(o); return o; };
const capG = geo('mt-cap', () => { const c = new THREE.CapsuleGeometry(1, 1, 4, 12); c.rotateX(Math.PI / 2); return c; });
/** Kapsul memanjang searah z: rx, ry = setengah lebar/tinggi, len = panjang total (untuk tangki, jok, penutup bodi, knalpot). */
const pill = (g, m, rx, ry, len, x, y, z, rx0 = 0) => { const o = mesh(capG, m, x, y, z); o.scale.set(rx, ry, len / 3); o.rotation.x = rx0; g.add(o); return o; };
const bx = (g, m, w, h, d, x, y, z, rx = 0) => { const o = mesh(box(w, h, d), m, x, y, z); o.rotation.x = rx; g.add(o); return o; };
function rod(g, a, b, r, m, n = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); const o = new THREE.Mesh(cylG(n), m);
  o.scale.set(r, L, r); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(UP, d.normalize()); g.add(o); return o;
}
/** Roda: ban bertapak (torus) + pelek bertekstur (alloy/wire/disc) + naf. Sumbu x. */
function wheel(g, z, r, tube, { rim = 'alloy', knob = false, rimColor = 0xc9ced6 } = {}) {
  const R0 = r - tube;
  const t = mesh(geo(`mt-tyre${R0.toFixed(3)}_${tube}`, () => { const q = new THREE.TorusGeometry(R0, tube, 8, 22); q.rotateY(Math.PI / 2); return q; }), tyreMat(knob), 0, r, z); g.add(t);
  const w = tube * 1.5, rg = geo(`mt-rim${R0.toFixed(3)}_${w}`, () => { const q = new THREE.CylinderGeometry(R0 - tube * 0.1, R0 - tube * 0.1, w, 20); q.rotateZ(Math.PI / 2); return q; });
  const rm = rimMat(rim, rimColor), side = plain(0x9aa1ab, { shininess: 60 });
  const o = new THREE.Mesh(rg, [side, rm, rm]); o.position.set(0, r, z); g.add(o);
  return o;
}
/** Spakbor berupa setengah silinder terbuka mengitari roda. c = sudut tengah (rad dari atas, + ke belakang). */
function fender(g, m, z, r, width, centre, span, lift = 0.035) {
  const R = r + lift, q = geo(`mt-fd${R.toFixed(3)}_${width}_${span}`, () => { const c = new THREE.CylinderGeometry(R, R, width, 16, 1, true, Math.PI / 2 - span, span * 2); c.rotateZ(Math.PI / 2); return c; });
  const o = mesh(q, new THREE.MeshPhongMaterial({ color: m.color, shininess: 80, specular: 0x555555, side: THREE.DoubleSide, map: m.map }), 0, r, z); o.rotation.x = centre; g.add(o); return o;
}
const mirrors = (g, x, y, z, m) => { for (const s of [-1, 1]) { rod(g, [s * x, y, z], [s * (x + 0.07), y + 0.14, z - 0.02], 0.009, plain(0x2b2f36)); ell(g, m, 0.045, 0.032, 0.008, s * (x + 0.08), y + 0.16, z - 0.03); } };
const grips = (g, x, y, z) => { for (const s of [-1, 1]) { const o = mesh(cylG(8), plain(0x15171a), s * x, y, z); o.scale.set(0.028, 0.09, 0.028); o.rotation.z = Math.PI / 2; g.add(o); } };
const forks = (g, wb, r, hy, hz, x, m, rr = 0.022) => { for (const s of [-1, 1]) rod(g, [s * x, r, wb], [s * (x - 0.012), hy, hz], rr, m); };

/* ---------- pengendara duduk ---------- */
/** hip = [y, z] pinggul pada jok; grip = [y, z, x]; peg = [y, z, x]; lean = condong badan (rad). Anggota gerak diarahkan dengan kuaternion & diregangkan agar tepat menyentuh setang / pijakan. */
function rider(g, c, { hip, grip, peg, lean = 0.3, s = 0.45, jacket = 0x374151 } = {}) {
  const h = makeHuman({ shirt: jacket, pants: 0x1f2937, hairStyle: 'pendek' }); const u = h.userData; h.traverse(o => { if (o.userData.isShadow) o.visible = false; });
  h.scale.setScalar(s);
  const legLen = u.legLen, armLen = legLen / 0.52 * 0.4; // panjang batang tungkai & lengan (satuan model)
  h.position.set(0, hip[0] - legLen * s, hip[1]);
  u.torso.rotation.x = lean; u.head.rotation.x = -lean * 0.55; u.torso.position.z += lean * 0.16;
  const sh = 0.27; // bahu ikut maju saat badan condong
  u.armL.position.set(-0.31, u.armY - 0.03, sh); u.armR.position.set(0.31, u.armY - 0.03, sh);
  const reach = (limb, len, from, to, thick) => {
    const tgt = new THREE.Vector3(to[0], to[1], to[2]), src = new THREE.Vector3(h.position.x + from[0] * s, h.position.y + from[1] * s, h.position.z + from[2] * s);
    const d = tgt.clone().sub(src), dist = d.length(), st = Math.max(0.8, Math.min(2.4, dist / (len * s)));
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
    const [m0, end] = limb.children; m0.scale.set(1 + (st - 1) * thick, st, 1 + (st - 1) * thick); m0.position.y = -len * st / 2; end.position.y = -len * st; return end;
  };
  for (const side of [-1, 1]) {
    const arm = side < 0 ? u.armL : u.armR, leg = side < 0 ? u.legL : u.legR;
    reach(arm, armLen, [arm.position.x, arm.position.y, arm.position.z], [side * grip[2], grip[0], grip[1]], 0.3);
    const shoe = reach(leg, legLen, [leg.position.x, leg.position.y, 0], [side * peg[2], peg[0] + 0.02 * s / 0.45, peg[1]], 0.2);
    shoe.quaternion.copy(leg.quaternion).invert(); shoe.position.z = 0.05;
  }
  const hm = plain(c, { shininess: 80, specular: 0x666666 });
  u.head.add(mesh(geo('m-helm', () => new THREE.SphereGeometry(0.47, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), hm, 0, 0.03, -0.01), mesh(box(0.5, 0.03, 0.1), hm, 0, 0.13, 0.44));
  u.isRider = true; g.add(h); g.userData.rider = h; g.userData.seat = { hip, grip, peg }; return h;
}

/* ---------- motor per kelas ---------- */
const PARAM = {
  underbone: { r: 0.25, rr: 0.25, tube: 0.055, rim: 'wire' }, scooter: { r: 0.2, rr: 0.2, tube: 0.06, rim: 'alloy' }, electric: { r: 0.2, rr: 0.2, tube: 0.06, rim: 'alloy' },
  sport: { r: 0.26, rr: 0.27, tube: 0.07, rim: 'alloy' }, naked: { r: 0.26, rr: 0.27, tube: 0.07, rim: 'alloy' }, trail: { r: 0.31, rr: 0.29, tube: 0.075, rim: 'wire', knob: true }, touring: { r: 0.27, rr: 0.27, tube: 0.07, rim: 'disc' },
};
/** type: underbone | scooter | electric | sport | naked | trail | touring */
export function moto(g, c, type = 'underbone') {
  const P = PARAM[type] || PARAM.underbone, wb = 0.5, body = paint(c), dark = plain(0x20232a), grey = plain(0x7b828c), ch = CHROME(), eng = ENGINE();
  const frontW = wheel(g, wb, P.r, P.tube, { rim: P.rim, knob: P.knob }), rearW = wheel(g, -wb, P.rr, P.tube * (type === 'sport' || type === 'naked' ? 1.18 : 1), { rim: P.rim, knob: P.knob });
  g.userData.wheels = [frontW, rearW];
  let rd;
  switch (type) {
    case 'underbone': {
      forks(g, wb, P.r, 0.72, 0.38, 0.08, ch); fender(g, body, wb, P.r, 0.1, -0.25, 0.8); fender(g, body, -wb, P.rr, 0.1, 0.35, 0.9);
      rod(g, [0, 0.7, 0.37], [0, 0.34, -0.04], 0.035, dark); rod(g, [0, 0.3, -0.04], [0, 0.5, -0.3], 0.03, dark);
      rod(g, [-0.27, 0.83, 0.34], [0.27, 0.83, 0.34], 0.015, ch); grips(g, 0.29, 0.83, 0.34); ell(g, dark, 0.1, 0.06, 0.07, 0, 0.88, 0.34); pill(g, body, 0.14, 0.1, 0.18, 0, 0.78, 0.4); ell(g, LAMP(), 0.075, 0.07, 0.03, 0, 0.78, 0.49); mirrors(g, 0.2, 0.84, 0.34, ch);
      ell(g, body, 0.19, 0.26, 0.05, 0, 0.5, 0.33, -0.25); bx(g, eng, 0.22, 0.2, 0.3, 0, 0.28, 0.02); bx(g, dark, 0.03, 0.05, 0.42, 0.12, 0.3, -0.24); pill(g, body, 0.17, 0.1, 0.432, 0, 0.45, -0.18);
      pill(g, SEAT(), 0.17, 0.065, 0.72, 0, 0.55, -0.16); rod(g, [0.13, 0.2, 0.12], [0.14, 0.24, -0.46], 0.035, ch); pill(g, ch, 0.05, 0.05, 0.36, 0.14, 0.25, -0.44);
      bx(g, body, 0.12, 0.045, 0.22, 0, 0.55, -0.56, 0.1); bx(g, TAIL(), 0.1, 0.045, 0.025, 0, 0.53, -0.68); rod(g, [0, 0.62, -0.38], [0, 0.6, -0.6], 0.012, ch);
      for (const s of [-1, 1]) bx(g, plain(0x3a3f47), 0.07, 0.03, 0.09, s * 0.17, 0.28, -0.04);
      rd = { hip: [0.6, -0.14], grip: [0.83, 0.34, 0.27], peg: [0.31, -0.02, 0.17], lean: 0.3 }; break;
    }
    case 'scooter': case 'electric': {
      const ev = type === 'electric', acc = ev ? 0x22c55e : 0x9ca3af;
      forks(g, wb - 0.02, P.r, 0.6, 0.38, 0.07, ch, 0.02); fender(g, body, wb - 0.02, P.r, 0.1, -0.2, 0.85); fender(g, body, -wb + 0.02, P.rr, 0.11, 0.3, 0.95);
      ell(g, body, 0.17, 0.3, 0.07, 0, 0.46, 0.32, -0.3); pill(g, body, 0.17, 0.1, 0.198, 0, 0.77, 0.36); ell(g, LAMP(), 0.08, 0.06, 0.03, 0, 0.77, 0.46); rod(g, [-0.26, 0.85, 0.3], [0.26, 0.85, 0.3], 0.014, ch); grips(g, 0.28, 0.85, 0.3); ell(g, dark, 0.09, 0.05, 0.06, 0, 0.87, 0.3); mirrors(g, 0.2, 0.86, 0.3, ch);
      bx(g, plain(0x2e3138), 0.34, 0.035, 0.44, 0, 0.215, 0.0); for (const s of [-1, 1]) bx(g, body, 0.04, 0.07, 0.48, s * 0.19, 0.24, 0.0); pill(g, body, 0.2, 0.14, 0.612, 0, 0.38, -0.3); pill(g, body, 0.19, 0.1, 0.396, 0, 0.48, -0.1);
      pill(g, SEAT(), 0.17, 0.065, 0.648, 0, 0.62, -0.2); pill(g, body, 0.13, 0.08, 0.288, 0, 0.55, -0.5); bx(g, TAIL(), 0.14, 0.04, 0.025, 0, 0.55, -0.62); ell(g, plain(acc), 0.07, 0.09, 0.2, 0.1, 0.22, -0.4);
      if (ev) { bx(g, plain(acc, { emissive: 0x0b5a26 }), 0.24, 0.04, 0.36, 0, 0.17, 0.0); ell(g, plain(0xd1fae5, { emissive: 0x34d399 }), 0.03, 0.03, 0.004, 0, 0.77, 0.485); }
      else { pill(g, ch, 0.04, 0.04, 0.288, 0.13, 0.2, -0.52); }
      rd = { hip: [0.67, -0.19], grip: [0.85, 0.3, 0.27], peg: [0.245, 0.1, 0.14], lean: 0.2 }; break;
    }
    case 'sport': {
      forks(g, wb, P.r, 0.68, 0.36, 0.09, GOLD(), 0.026); for (const s of [-1, 1]) rod(g, [s * 0.09, 0.5, 0.45], [s * 0.088, 0.68, 0.365], 0.034, ch); fender(g, body, wb, P.r, 0.1, -0.3, 0.7); fender(g, body, -wb, P.rr, 0.13, 0.4, 0.8);
      pill(g, body, 0.16, 0.13, 0.396, 0, 0.62, 0.41, 0.15); ell(g, GLASSM(), 0.1, 0.1, 0.012, 0, 0.8, 0.34, -0.6); for (const s of [-1, 1]) ell(g, LAMP(), 0.045, 0.035, 0.02, s * 0.07, 0.62, 0.61); ell(g, body, 0.1, 0.2, 0.3, 0.11, 0.44, 0.28); ell(g, body, 0.1, 0.2, 0.3, -0.11, 0.44, 0.28);
      for (const s of [-1, 1]) { rod(g, [s * 0.09, 0.68, 0.34], [s * 0.26, 0.72, 0.26], 0.014, ch); mirrors(g, 0.2, 0.75, 0.34, body); } grips(g, 0.27, 0.72, 0.26);
      pill(g, body, 0.15, 0.13, 0.54, 0, 0.66, 0.04); pill(g, SEAT(), 0.12, 0.05, 0.36, 0, 0.66, -0.2); pill(g, body, 0.115, 0.1, 0.432, 0, 0.7, -0.46, -0.1); bx(g, TAIL(), 0.14, 0.035, 0.025, 0, 0.68, -0.72);
      bx(g, eng, 0.22, 0.22, 0.34, 0, 0.3, 0.0); ell(g, dark, 0.12, 0.06, 0.32, 0, 0.24, 0.16); rod(g, [0.1, 0.2, 0.2], [0.12, 0.34, -0.5], 0.04, ch); pill(g, ch, 0.05, 0.05, 0.36, 0.12, 0.36, -0.55);
      for (const s of [-1, 1]) { rod(g, [s * 0.08, 0.28, -wb], [s * 0.08, 0.38, -0.1], 0.022, grey); bx(g, plain(0x3a3f47), 0.07, 0.03, 0.09, s * 0.18, 0.38, -0.18); }
      bx(g, plain(0xffffff), 0.03, 0.12, 0.3, 0.2, 0.46, 0.3); bx(g, plain(0xffffff), 0.03, 0.12, 0.3, -0.2, 0.46, 0.3);
      rd = { hip: [0.72, -0.2], grip: [0.72, 0.26, 0.26], peg: [0.38, -0.18, 0.18], lean: 0.65 }; break;
    }
    case 'naked': {
      forks(g, wb, P.r, 0.72, 0.38, 0.09, GOLD(), 0.026); fender(g, body, wb, P.r, 0.1, -0.25, 0.55); fender(g, body, -wb, P.rr, 0.12, 0.45, 0.6);
      ell(g, dark, 0.1, 0.1, 0.08, 0, 0.78, 0.44); pill(g, ch, 0.108, 0.108, 0.036, 0, 0.78, 0.5); ell(g, LAMP(), 0.085, 0.085, 0.02, 0, 0.78, 0.515);
      rod(g, [0, 0.82, 0.34], [-0.3, 0.9, 0.3], 0.015, ch); rod(g, [0, 0.82, 0.34], [0.3, 0.9, 0.3], 0.015, ch); grips(g, 0.31, 0.9, 0.3); mirrors(g, 0.22, 0.93, 0.31, dark); ell(g, dark, 0.07, 0.05, 0.05, 0, 0.88, 0.3);
      pill(g, body, 0.16, 0.13, 0.504, 0, 0.7, 0.1); pill(g, SEAT(), 0.12, 0.05, 0.432, 0, 0.66, -0.2); pill(g, body, 0.09, 0.07, 0.324, 0, 0.66, -0.5, -0.15); bx(g, TAIL(), 0.1, 0.035, 0.025, 0, 0.64, -0.66);
      bx(g, eng, 0.22, 0.24, 0.34, 0, 0.32, 0.0); for (const s of [-1, 1]) { rod(g, [s * 0.07, 0.72, 0.3], [s * 0.1, 0.4, 0.05], 0.018, plain(0xea580c)); rod(g, [s * 0.07, 0.62, -0.28], [s * 0.1, 0.34, -0.05], 0.018, plain(0xea580c)); rod(g, [s * 0.08, 0.28, -wb], [s * 0.08, 0.38, -0.1], 0.022, grey); bx(g, plain(0x3a3f47), 0.07, 0.03, 0.09, s * 0.18, 0.38, -0.12); }
      rod(g, [0.12, 0.22, 0.18], [0.13, 0.28, -0.5], 0.042, ch); pill(g, ch, 0.055, 0.055, 0.396, 0.13, 0.3, -0.52);
      rd = { hip: [0.72, -0.18], grip: [0.9, 0.3, 0.3], peg: [0.38, -0.12, 0.18], lean: 0.42 }; break;
    }
    case 'trail': {
      forks(g, wb, P.r, 0.82, 0.36, 0.085, GOLD(), 0.026); fender(g, body, wb, P.r, 0.09, -0.15, 0.6, 0.085); fender(g, body, -wb, P.rr, 0.1, 0.5, 0.5, 0.05);
      bx(g, plain(0xf8fafc), 0.2, 0.2, 0.025, 0, 0.9, 0.46, -0.35); ell(g, plain(0xffffff), 0.06, 0.06, 0.02, 0, 0.78, 0.5); ell(g, LAMP(), 0.05, 0.05, 0.02, 0, 0.78, 0.515);
      rod(g, [-0.28, 1.0, 0.34], [0.28, 1.0, 0.34], 0.014, ch); rod(g, [0, 0.86, 0.36], [0, 1.0, 0.34], 0.016, ch); grips(g, 0.3, 1.0, 0.34); mirrors(g, 0.22, 1.01, 0.34, dark);
      pill(g, body, 0.14, 0.1, 0.396, 0, 0.82, 0.1); bx(g, SEAT(), 0.22, 0.07, 0.56, 0, 0.78, -0.2); pill(g, body, 0.1, 0.06, 0.36, 0, 0.8, -0.56, -0.2); bx(g, TAIL(), 0.08, 0.03, 0.02, 0, 0.78, -0.68);
      bx(g, eng, 0.2, 0.24, 0.32, 0, 0.42, 0.04); bx(g, plain(0x9aa1ab), 0.18, 0.04, 0.34, 0, 0.28, 0.04); rod(g, [0.1, 0.4, 0.22], [0.13, 0.78, -0.5], 0.04, ch); pill(g, ch, 0.05, 0.05, 0.36, 0.13, 0.8, -0.5);
      for (const s of [-1, 1]) { rod(g, [s * 0.08, 0.3, -wb], [s * 0.08, 0.5, -0.1], 0.024, grey); bx(g, plain(0x3a3f47), 0.07, 0.03, 0.09, s * 0.18, 0.4, -0.12); rod(g, [s * 0.09, 0.8, 0.36], [s * 0.1, 0.46, 0.06], 0.02, dark); }
      rd = { hip: [0.86, -0.2], grip: [1.0, 0.34, 0.28], peg: [0.43, -0.12, 0.18], lean: 0.38 }; break;
    }
    case 'touring': {
      forks(g, wb, P.r, 0.68, 0.36, 0.09, ch, 0.026); fender(g, body, wb, P.r, 0.12, -0.3, 0.75); fender(g, body, -wb, P.rr, 0.16, 0.4, 0.9);
      ell(g, body, 0.2, 0.2, 0.22, 0, 0.64, 0.4, 0.1); ell(g, GLASSM(), 0.15, 0.19, 0.014, 0, 0.98, 0.33, -0.45); for (const s of [-1, 1]) ell(g, LAMP(), 0.05, 0.05, 0.02, s * 0.09, 0.64, 0.6); ell(g, LAMP(), 0.05, 0.05, 0.02, 0, 0.72, 0.6);
      rod(g, [-0.28, 0.84, 0.28], [0.28, 0.84, 0.28], 0.015, ch); grips(g, 0.3, 0.84, 0.28); mirrors(g, 0.22, 0.88, 0.34, body);
      pill(g, body, 0.17, 0.13, 0.54, 0, 0.68, 0.06); bx(g, SEAT(), 0.26, 0.07, 0.4, 0, 0.66, -0.2); bx(g, SEAT(), 0.24, 0.16, 0.05, 0, 0.78, -0.42);
      bx(g, body, 0.3, 0.24, 0.32, 0, 0.9, -0.62); bx(g, TAIL(), 0.2, 0.04, 0.02, 0, 0.86, -0.79); for (const s of [-1, 1]) { bx(g, body, 0.13, 0.22, 0.42, s * 0.25, 0.42, -0.42); bx(g, TAIL(), 0.08, 0.03, 0.02, s * 0.25, 0.45, -0.64); }
      bx(g, eng, 0.26, 0.26, 0.36, 0, 0.32, 0.0); for (const s of [-1, 1]) { rod(g, [s * 0.1, 0.24, 0.18], [s * 0.2, 0.3, -0.55], 0.045, ch); bx(g, plain(0x3a3f47), 0.08, 0.03, 0.1, s * 0.2, 0.32, -0.1); rod(g, [s * 0.1, 0.28, -wb], [s * 0.1, 0.4, -0.1], 0.024, grey); }
      rd = { hip: [0.73, -0.2], grip: [0.84, 0.28, 0.28], peg: [0.32, -0.08, 0.2], lean: 0.25 }; break;
    }
  }
  rider(g, type === 'sport' || type === 'touring' || type === 'trail' ? 0x2563eb : c, rd);
}
