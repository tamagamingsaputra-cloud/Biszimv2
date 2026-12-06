// Hewan 3D prosedural (low-poly) untuk 10 hewan pemilik + ikan budidaya (data: data/farm-catalog.js ANIMALS).
// Ukuran memakai METER NYATA → unit dunia: karakter chibi (tinggi model 1,9; 1,6 m nyata) berskala dunia 0,62 → 1 unit dunia ≈ 1,36 m.
// Serangga (lebah, kupu-kupu) dan udang terlalu kecil untuk terlihat → diperbesar (ditandai `exaggerated`), bukan ukuran nyata. Hanya presentasi.
import * as THREE from '../../vendor/three/three.module.min.js';
import { mat } from './models.js';
import { mesh, geo, box } from './builders.js';

export const M_PER_UNIT = 1.36;
/** Ukuran target: `m` = panjang nyata (meter) sepanjang `axis`; `exaggerated` = diperbesar agar terlihat. */
export const ANIMAL_SIZE = {
  sapi: { m: 2.4, axis: 'z' }, kambing: { m: 1.0, axis: 'z' }, domba: { m: 1.1, axis: 'z' }, babi: { m: 1.4, axis: 'z' },
  anjing: { m: 0.85, axis: 'z' }, kucing: { m: 0.5, axis: 'z' }, ayam: { m: 0.42, axis: 'z' }, bebek: { m: 0.5, axis: 'z' },
  lebah: { m: 0.016, axis: 'x', exaggerated: 8 }, kupu: { m: 0.08, axis: 'x', exaggerated: 4 },
  lele: { m: 0.4, axis: 'z' }, nila: { m: 0.25, axis: 'z' }, udang: { m: 0.1, axis: 'z', exaggerated: 1.4 },
};
export const ANIMAL_IDS = Object.keys(ANIMAL_SIZE);
export const ANIMAL_UNITS = id => { const s = ANIMAL_SIZE[id]; return s ? s.m * (s.exaggerated || 1) / M_PER_UNIT : 0; };

const tag = (o, part) => { o.userData.part = part; return o; };
const S = (p, r, sx, sy, sz, x, y, z, c) => { const m = mesh(geo(`as${r}`, () => new THREE.SphereGeometry(r, 10, 8)), mat(c), x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };
const B = (p, w, h, d, x, y, z, c) => { const m = mesh(box(w, h, d), mat(c), x, y, z); p.add(m); return m; };
const eyes = (head, z, y, x, c = 0x111111, r = 0.025) => { for (const s of [-1, 1]) S(head, r, 1, 1, 0.6, s * x, y, z, c); };
function legs(g, xs, zs, len, w, c, hoof) { const out = [], L = len * 1.35; /* ujung atas masuk ke badan (tak ada celah di bawah perut melengkung) */ for (const x of xs) for (const z of zs) { const p = new THREE.Group(); p.position.set(x, L, z); p.add(mesh(box(w, L, w), mat(c), 0, -L / 2, 0)); if (hoof) p.add(mesh(box(w * 1.05, len * 0.18, w * 1.05), mat(hoof), 0, -L + len * 0.09, 0)); g.add(p); out.push(p); } return out; }

const BUILD = {
  sapi(g) {
    const hide = 0xf5f1ea, patch = 0x2b2b2b; S(g, 0.5, 0.78, 0.62, 1.15, 0, 0.74, 0, hide); S(g, 0.2, 1, 0.8, 1, -0.15, 0.78, 0.2, patch); S(g, 0.16, 1, 0.8, 1, 0.2, 0.86, -0.35, patch);
    S(g, 0.24, 1, 1.05, 1.15, 0, 0.84, 0.62, hide); // leher
    const head = new THREE.Group(); head.position.set(0, 0.86, 0.82); g.add(head);
    S(head, 0.2, 1, 0.98, 1.22, 0, 0, 0.1, hide); S(head, 0.11, 1, 0.8, 0.9, 0, 0.06, 0.2, patch).scale.set(0.9, 0.8, 0.7); // tengkorak + bercak dahi
    tag(S(head, 0.15, 1, 0.78, 0.9, 0, -0.09, 0.34, 0xf2b8b0), 'moncong'); // moncong
    for (const s of [-1, 1]) {
      tag(S(head, 0.021, 1, 1.1, 0.7, s * 0.06, -0.06, 0.468, 0x5a2e2e), 'hidung'); // lubang hidung
      tag(S(head, 0.05, 1, 1.1, 0.5, s * 0.15, 0.07, 0.25, 0xffffff), 'mata'); S(head, 0.03, 1, 1.1, 0.6, s * 0.168, 0.068, 0.275, 0x15110f); S(head, 0.011, 1, 1, 1, s * 0.178, 0.085, 0.3, 0xffffff); // mata: sklera + pupil + kilau
      S(head, 0.06, 1, 0.45, 0.4, s * 0.15, 0.125, 0.25, hide); // kelopak
      const ear = tag(S(head, 0.11, 1, 0.28, 0.55, s * 0.28, 0.1, 0.0, hide), 'telinga'); ear.rotation.z = -s * 0.35; const inner = S(head, 0.07, 1, 0.2, 0.4, s * 0.285, 0.098, 0.02, 0xf2b8b0); inner.rotation.z = -s * 0.35; // telinga
      const h1 = tag(B(head, 0.045, 0.14, 0.045, s * 0.16, 0.22, 0.0, 0xfdf6e3), 'tanduk'); h1.rotation.z = -s * 0.45; const h2 = B(head, 0.04, 0.09, 0.04, s * 0.215, 0.31, 0.0, 0xe8dcc0); h2.rotation.z = -s * 0.15; // tanduk
    }
    tag(B(head, 0.16, 0.014, 0.02, 0, -0.15, 0.452, 0x6b3b3b), 'mulut'); // garis mulut
    S(head, 0.06, 1, 0.55, 0.8, 0, 0.19, 0.08, patch); // jambul
    const legsA = legs(g, [-0.22, 0.22], [-0.5, 0.5], 0.42, 0.17, hide, 0x3b2f2f); const tail = new THREE.Group(); tail.position.set(0, 1.0, -0.78); tail.add(mesh(box(0.05, 0.5, 0.05), mat(hide), 0, -0.25, 0)); S(tail, 0.07, 1, 1.4, 1, 0, -0.52, 0, patch); g.add(tail);
    B(g, 0.22, 0.14, 0.26, 0, 0.36, -0.42, 0xf2b8b0); g.userData.rig = { head, tail, legs: legsA };
  },
  kambing(g) {
    const c = 0xd8c9ad; S(g, 0.3, 0.9, 0.7, 1.35, 0, 0.5, 0, c); const head = new THREE.Group(); head.position.set(0, 0.62, 0.4); g.add(head); B(head, 0.2, 0.22, 0.3, 0, 0, 0.05, c); B(head, 0.14, 0.1, 0.12, 0, -0.07, 0.24, 0xf1e8d6); B(head, 0.07, 0.14, 0.05, 0, -0.17, 0.2, 0xf1e8d6); eyes(head, 0.17, 0.04, 0.09);
    for (const s of [-1, 1]) { B(head, 0.14, 0.05, 0.08, s * 0.16, 0.05, 0, c); const h = B(head, 0.04, 0.22, 0.04, s * 0.06, 0.18, -0.04, 0x4b3b2b); h.rotation.x = -0.5; }
    const legsA = legs(g, [-0.12, 0.12], [-0.3, 0.3], 0.28, 0.07, c, 0x3b2f2f); const tail = new THREE.Group(); tail.position.set(0, 0.7, -0.4); B(tail, 0.05, 0.14, 0.05, 0, 0.05, 0, c); g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  domba(g) {
    const wool = 0xf4f1ea, dark = 0x3a3330; for (const [x, y, z, r] of [[0, 0.55, 0, 0.3], [0.12, 0.6, 0.22, 0.24], [-0.12, 0.6, 0.22, 0.24], [0.12, 0.58, -0.22, 0.24], [-0.12, 0.58, -0.22, 0.24], [0, 0.72, 0, 0.24]]) S(g, r, 1, 0.9, 1.1, x, y, z, wool);
    const head = new THREE.Group(); head.position.set(0, 0.62, 0.46); g.add(head); B(head, 0.2, 0.22, 0.26, 0, 0, 0.04, dark); eyes(head, 0.17, 0.04, 0.08, 0xffffff, 0.02); for (const s of [-1, 1]) B(head, 0.15, 0.06, 0.08, s * 0.16, 0.0, 0, dark);
    const legsA = legs(g, [-0.13, 0.13], [-0.28, 0.28], 0.27, 0.07, dark); const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.42); S(tail, 0.07, 1, 1, 1, 0, 0, 0, wool); g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  babi(g) {
    const c = 0xf3a6b0; S(g, 0.36, 0.75, 0.72, 1.3, 0, 0.42, 0, c); const head = new THREE.Group(); head.position.set(0, 0.45, 0.46); g.add(head); S(head, 0.22, 1, 0.95, 0.95, 0, 0, 0.05, c); S(head, 0.12, 1.2, 0.9, 0.5, 0, -0.04, 0.26, 0xe58a98); for (const s of [-1, 1]) { S(head, 0.02, 1, 1, 1, s * 0.04, -0.04, 0.31, 0x7a3b45); const e = B(head, 0.14, 0.14, 0.04, s * 0.15, 0.17, -0.02, 0xe58a98); e.rotation.z = -s * 0.4; } eyes(head, 0.2, 0.07, 0.1);
    const legsA = legs(g, [-0.15, 0.15], [-0.28, 0.28], 0.2, 0.1, c, 0xb86a78); const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.45); S(tail, 0.045, 1, 1, 1, 0, 0, 0, 0xe58a98); g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  anjing(g) {
    const c = 0xb7793f; S(g, 0.22, 0.8, 0.8, 1.5, 0, 0.36, 0, c); S(g, 0.15, 1, 0.8, 1, 0, 0.38, 0.05, 0xf2e2c4); const head = new THREE.Group(); head.position.set(0, 0.5, 0.36); g.add(head); S(head, 0.13, 1, 1, 1, 0, 0, 0, c); B(head, 0.1, 0.09, 0.16, 0, -0.04, 0.17, 0xf2e2c4); S(head, 0.025, 1, 1, 1, 0, -0.01, 0.26, 0x111111); eyes(head, 0.1, 0.05, 0.06);
    for (const s of [-1, 1]) { const e = B(head, 0.06, 0.13, 0.04, s * 0.09, 0.12, -0.02, 0x7a4a22); e.rotation.z = -s * 0.25; } const legsA = legs(g, [-0.1, 0.1], [-0.22, 0.22], 0.22, 0.06, c, 0xf2e2c4); const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.34); const t = B(tail, 0.05, 0.2, 0.05, 0, 0.09, -0.03, c); t.rotation.x = -0.5; g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  kucing(g) {
    const c = 0xe0903a; S(g, 0.13, 0.75, 0.75, 1.55, 0, 0.2, 0, c); for (const z of [-0.06, 0.04]) B(g, 0.2, 0.025, 0.04, 0, 0.3, z, 0xa8631f); const head = new THREE.Group(); head.position.set(0, 0.28, 0.2); g.add(head); S(head, 0.1, 1.1, 1, 1, 0, 0, 0, c); eyes(head, 0.08, 0.02, 0.045, 0x2f8f4e, 0.02); S(head, 0.015, 1, 1, 1, 0, -0.03, 0.1, 0xf2a6a6);
    for (const s of [-1, 1]) { const e = B(head, 0.05, 0.07, 0.03, s * 0.065, 0.1, 0, c); e.rotation.z = -s * 0.2; } const legsA = legs(g, [-0.06, 0.06], [-0.13, 0.13], 0.13, 0.04, c, 0xf7f1e6); const tail = new THREE.Group(); tail.position.set(0, 0.22, -0.2); const t = B(tail, 0.035, 0.035, 0.3, 0, 0.1, -0.12, c); t.rotation.x = 0.55; g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  ayam(g) {
    const c = 0xf4ede0; S(g, 0.15, 0.9, 1, 1.15, 0, 0.26, 0, c); const head = new THREE.Group(); head.position.set(0, 0.42, 0.14); g.add(head); S(head, 0.07, 1, 1, 1, 0, 0, 0, c); B(head, 0.03, 0.07, 0.07, 0, 0.09, 0, 0xdc2626); B(head, 0.035, 0.035, 0.07, 0, -0.01, 0.09, 0xf5b800); B(head, 0.03, 0.05, 0.03, 0, -0.07, 0.06, 0xdc2626); eyes(head, 0.05, 0.02, 0.045, 0x111111, 0.014);
    for (const s of [-1, 1]) B(g, 0.03, 0.12, 0.16, s * 0.14, 0.26, -0.02, 0xe2d6bf); const legsA = legs(g, [-0.05, 0.05], [0], 0.17, 0.03, 0xf5b800); const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.16); for (let i = -1; i <= 1; i++) { const f = B(tail, 0.03, 0.2, 0.05, i * 0.03, 0.08, -0.03, i ? 0x1f2937 : 0xc2410c); f.rotation.x = -0.5; f.rotation.z = i * 0.2; } g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  bebek(g) {
    const c = 0xfdfdf8; S(g, 0.15, 0.85, 0.85, 1.4, 0, 0.2, 0, c); const head = new THREE.Group(); head.position.set(0, 0.38, 0.17); g.add(head); S(head, 0.075, 1, 1, 1, 0, 0, 0, 0x2f7d4a); B(head, 0.07, 0.025, 0.09, 0, -0.015, 0.09, 0xf59e0b); eyes(head, 0.05, 0.02, 0.05, 0x111111, 0.014);
    for (const s of [-1, 1]) { const w = B(g, 0.03, 0.12, 0.2, s * 0.13, 0.22, -0.02, 0xe8e6dc); w.rotation.z = s * 0.2; } const legsA = legs(g, [-0.05, 0.05], [0.02], 0.1, 0.03, 0xf59e0b); const tail = new THREE.Group(); tail.position.set(0, 0.26, -0.2); const t = B(tail, 0.06, 0.04, 0.08, 0, 0.03, -0.02, c); t.rotation.x = 0.4; g.add(tail); g.userData.rig = { head, tail, legs: legsA };
  },
  lebah(g) {
    S(g, 0.1, 1, 0.9, 1.4, 0, 0, 0, 0xf5b800); for (const z of [-0.05, 0.05, 0.12]) S(g, 0.1, 1.02, 0.95, 0.18, 0, 0, z - 0.02, 0x1f1b16); S(g, 0.07, 1, 1, 1, 0, 0.01, 0.17, 0x1f1b16); B(g, 0.02, 0.02, 0.07, 0, -0.07, -0.18, 0x1f1b16);
    const wl = new THREE.Group(), wr = new THREE.Group(); wl.position.set(-0.04, 0.09, 0); wr.position.set(0.04, 0.09, 0); B(wl, 0.15, 0.01, 0.1, -0.075, 0, 0, 0xe0f2fe); B(wr, 0.15, 0.01, 0.1, 0.075, 0, 0, 0xe0f2fe); g.add(wl, wr); g.userData.rig = { wings: [wl, wr], hover: 0.5 };
  },
  kupu(g) {
    B(g, 0.03, 0.03, 0.2, 0, 0, 0, 0x1f1b16); S(g, 0.025, 1, 1, 1, 0, 0, 0.11, 0x1f1b16); const wl = new THREE.Group(), wr = new THREE.Group(); g.add(wl, wr);
    for (const [grp, s] of [[wl, -1], [wr, 1]]) { B(grp, 0.22, 0.012, 0.16, s * 0.12, 0, 0.04, 0xf97316); B(grp, 0.15, 0.012, 0.12, s * 0.09, 0, -0.08, 0xfacc15); S(grp, 0.03, 1, 0.3, 1, s * 0.16, 0.01, 0.05, 0x1f1b16); }
    g.userData.rig = { wings: [wl, wr], hover: 0.6 };
  },
  lele(g) {
    const c = 0x4a4f55; S(g, 0.12, 0.8, 0.7, 2.6, 0, 0.1, 0, c); const head = new THREE.Group(); head.position.set(0, 0.1, 0.3); g.add(head); S(head, 0.1, 1.2, 0.7, 1, 0, 0, 0, c); eyes(head, 0.06, 0.04, 0.06, 0xffffff, 0.015);
    for (const s of [-1, 1]) { for (const k of [0, 1]) B(head, 0.01, 0.01, 0.14, s * (0.07 + k * 0.03), -0.03 - k * 0.02, 0.12, 0xd4d4d8); } const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.3); B(tail, 0.02, 0.13, 0.1, 0, 0, -0.04, c); g.add(tail); g.userData.rig = { head, tail, swim: true };
  },
  nila(g) {
    const c = 0x9aa5ad; S(g, 0.13, 0.6, 1, 1.5, 0, 0.12, 0, c); S(g, 0.1, 0.4, 0.6, 1, 0, 0.1, 0.02, 0xf2a6a6); const tail = new THREE.Group(); tail.position.set(0, 0.12, -0.2); B(tail, 0.02, 0.16, 0.1, 0, 0, -0.04, 0xc4cbd1); g.add(tail); B(g, 0.02, 0.1, 0.18, 0, 0.26, 0, 0x6b7680); S(g, 0.025, 1, 1, 0.4, -0.05, 0.14, 0.17, 0x111111); S(g, 0.025, 1, 1, 0.4, 0.05, 0.14, 0.17, 0x111111); g.userData.rig = { tail, swim: true };
  },
  udang(g) {
    const c = 0xf08a5d; for (let i = 0; i < 5; i++) S(g, 0.07 - i * 0.008, 1, 0.9, 1, 0, 0.1 + (i === 0 || i === 4 ? -0.02 : 0.02), -0.04 * i * 2 + 0.06, c); S(g, 0.05, 1, 1, 1, 0, 0.09, 0.14, c); for (const s of [-1, 1]) { B(g, 0.01, 0.01, 0.22, s * 0.025, 0.14, 0.26, 0xf3b89a); S(g, 0.014, 1, 1, 1, s * 0.03, 0.12, 0.17, 0x111111); } B(g, 0.1, 0.02, 0.07, 0, 0.06, -0.32, 0xe06b40); g.userData.rig = { swim: true };
  },
};

function fit(g, id) { // skala agar ukuran sumbu ukur = ukuran nyata (× faktor perbesaran serangga) / 1,36 m; kaki/dasar tepat di y=0
  const sp = ANIMAL_SIZE[id], b = new THREE.Box3().setFromObject(g), len = sp.axis === 'x' ? b.max.x - b.min.x : b.max.z - b.min.z, k = ANIMAL_UNITS(id) / (len || 1);
  g.scale.setScalar(k); g.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(g); g.children.forEach(c => c.position.y -= b2.min.y / g.scale.y); g.userData.fitK = k;
}
export function makeAnimal(id) {
  const build = BUILD[id]; if (!build) return null; const inner = new THREE.Group(); build(inner); const g = new THREE.Group(); g.add(inner); fit(inner, id);
  const rig = inner.userData.rig || {}; g.userData = { sp: id, inner, rig, phase: Math.random() * 6.28, hover: (rig.hover || 0) * 0.6, size: ANIMAL_SIZE[id], units: ANIMAL_UNITS(id) };
  if (g.userData.hover) inner.position.y += g.userData.hover; return g;
}
/** Animasi idle/jalan: kaki berayun, kepala mengangguk, ekor mengibas, sayap serangga mengepak, ikan berenang. */
export function animateAnimal(g, t, moving = 0) {
  const u = g.userData, r = u.rig; if (!r) return; const p = t * 6 + u.phase;
  if (r.legs) r.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(p * 1.4 + (i % 2 ? 0 : Math.PI) + (i > 1 ? 1.2 : 0)) * 0.5 : 0; });
  if (r.head) r.head.rotation.x = moving ? Math.sin(p * 0.7) * 0.08 : Math.sin(t * 1.1 + u.phase) * 0.12 + (u.sp === 'sapi' || u.sp === 'kambing' || u.sp === 'domba' ? 0.05 : 0);
  if (r.tail) r.tail.rotation[r.swim ? 'y' : 'z'] = Math.sin(t * (r.swim ? 5 : 3.2) + u.phase) * (r.swim ? 0.5 : 0.35);
  if (r.wings) { r.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * Math.sin(t * 28 + u.phase) * 0.7; }); u.inner.position.y = u.hover + Math.sin(t * 2 + u.phase) * 0.04; }
  if (r.swim) u.inner.rotation.y = Math.sin(t * 1.3 + u.phase) * 0.12;
}
