// Kendaraan prosedural (low-poly, tanpa tekstur) mengikuti gambar referensi: mobil, motor, bus kota, ambulans, damkar, polisi, truk barang, taksi.
// Panjang searah +z (depan = +z). Hanya presentasi; tidak ada data game.
import * as THREE from '../../vendor/three/three.module.min.js';
import { mat } from './models.js';
import { mesh, geo, box } from './builders.js';
import { moto } from './motors.js';

const GLASS = 0x6fb4d6, TYRE = 0x23262b, CHROME = 0xc9ced6, RED = 0xdc2626, WHITE = 0xf7f7f5, HEAD = 0xfff0a8;
const B = (g, w, h, d, x, y, z, c) => { const m = mesh(box(w, h, d), mat(c), x, y + h / 2, z); g.add(m); return m; };
const wheel = (g, x, z, r = 0.17, w = 0.15) => {
  g.add(mesh(geo(`tyre${r}_${w}`, () => { const c = new THREE.CylinderGeometry(r, r, w, 12); c.rotateZ(Math.PI / 2); return c; }), mat(TYRE), x, r, z));
  g.add(mesh(geo(`hub${r}_${w}`, () => { const c = new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 8); c.rotateZ(Math.PI / 2); return c; }), mat(CHROME), x, r, z));
};
const lights = (g, w, zf, zb, y = 0.36, sz = 0.2) => { for (const s of [-1, 1]) { B(g, sz, 0.1, 0.05, s * w * 0.34, y, zf, HEAD); B(g, sz, 0.1, 0.05, s * w * 0.34, y, zb, RED); } };
const lightBar = (g, y, z, w = 0.5) => { B(g, w / 2, 0.1, 0.16, -w / 4, y, z, 0x2563eb); B(g, w / 2, 0.1, 0.16, w / 4, y, z, RED); };

function sedan(g, c, { roofSign = 0, stripe = 0, bar = false } = {}) {
  B(g, 1.0, 0.34, 2.0, 0, 0.16, 0, c); B(g, 0.94, 0.1, 0.62, 0, 0.5, 0.68, c); B(g, 0.94, 0.1, 0.42, 0, 0.5, -0.78, c);
  B(g, 0.88, 0.34, 1.0, 0, 0.5, -0.06, c); B(g, 0.9, 0.2, 0.84, 0, 0.58, -0.06, GLASS); B(g, 0.8, 0.05, 0.72, 0, 0.84, -0.06, c);
  B(g, 0.8, 0.2, 0.04, 0, 0.58, 0.38, GLASS); B(g, 0.8, 0.2, 0.04, 0, 0.58, -0.5, GLASS);
  for (const s of [-1, 1]) B(g, 0.05, 0.2, 0.05, s * 0.45, 0.58, -0.06, c);
  B(g, 1.02, 0.1, 0.07, 0, 0.14, 1.0, 0x8b9199); B(g, 1.02, 0.1, 0.07, 0, 0.14, -1.0, 0x8b9199); lights(g, 1.0, 1.01, -1.01, 0.34);
  if (stripe) B(g, 1.02, 0.1, 1.9, 0, 0.3, 0, stripe);
  if (roofSign) B(g, 0.42, 0.13, 0.2, 0, 0.88, -0.06, roofSign);
  if (bar) lightBar(g, 0.88, -0.06, 0.5);
  for (const x of [-0.5, 0.5]) for (const z of [-0.65, 0.65]) wheel(g, x, z);
}
function bike(g, c) { moto(g, c, 'underbone'); }
function bus(g) {
  B(g, 1.2, 1.08, 3.6, 0, 0.26, 0, 0xf5b800); B(g, 1.14, 0.08, 3.5, 0, 1.34, 0, 0xfdfdf8); B(g, 1.22, 0.12, 3.62, 0, 0.5, 0, 0xd97706);
  B(g, 1.23, 0.44, 3.2, 0, 0.78, -0.1, GLASS); for (let k = 0; k < 7; k++) B(g, 1.25, 0.44, 0.07, 0, 0.78, -1.6 + k * 0.5, 0xf5b800);
  B(g, 1.02, 0.5, 0.05, 0, 0.74, 1.81, GLASS); B(g, 0.7, 0.14, 0.05, 0, 1.22, 1.81, 0x111827); B(g, 1.06, 0.1, 0.07, 0, 0.18, 1.82, 0x6b7280); B(g, 1.06, 0.1, 0.07, 0, 0.18, -1.82, 0x6b7280); lights(g, 1.2, 1.83, -1.83, 0.3, 0.22);
  for (const z of [-1.2, 1.15]) for (const x of [-0.6, 0.6]) wheel(g, x, z, 0.27, 0.2);
}
function ambulance(g) {
  B(g, 1.1, 1.1, 1.7, 0, 0.26, -0.5, WHITE); B(g, 1.0, 0.8, 0.9, 0, 0.26, 0.82, WHITE); B(g, 0.92, 0.3, 0.05, 0, 0.7, 1.28, GLASS); B(g, 1.02, 0.26, 0.5, 0, 0.62, 0.8, GLASS);
  B(g, 1.12, 0.1, 1.7, 0, 0.5, -0.5, RED); for (const s of [-1, 1]) { B(g, 0.03, 0.4, 0.14, s * 0.56, 0.82, -0.45, RED); B(g, 0.03, 0.14, 0.4, s * 0.56, 0.95, -0.45, RED); }
  lightBar(g, 1.36, 0.85, 0.5); B(g, 1.04, 0.1, 0.06, 0, 0.16, 1.3, 0x6b7280); lights(g, 1.0, 1.29, -1.36, 0.34);
  for (const z of [-0.85, 0.85]) for (const x of [-0.55, 0.55]) wheel(g, x, z, 0.22, 0.17);
}
function firetruck(g) {
  B(g, 1.14, 0.9, 2.0, 0, 0.28, -0.6, RED); B(g, 1.1, 0.92, 1.0, 0, 0.28, 1.0, RED); B(g, 0.96, 0.34, 0.05, 0, 0.78, 1.51, GLASS); B(g, 1.12, 0.3, 0.55, 0, 0.74, 1.0, GLASS);
  B(g, 1.16, 0.1, 3.1, 0, 0.5, 0.2, WHITE); for (const s of [-0.18, 0.18]) B(g, 0.05, 0.08, 2.1, s, 1.18, -0.6, 0xb0b6bf); for (let k = 0; k < 9; k++) B(g, 0.4, 0.04, 0.05, 0, 1.2, -1.55 + k * 0.23, 0xb0b6bf);
  B(g, 0.5, 0.2, 0.4, 0, 1.2, 0.5, 0x6b7280); lightBar(g, 1.2, 1.0, 0.5); B(g, 1.14, 0.1, 0.06, 0, 0.18, 1.52, 0x6b7280); lights(g, 1.1, 1.53, -1.6, 0.34);
  for (const z of [-1.0, 1.0]) for (const x of [-0.58, 0.58]) wheel(g, x, z, 0.28, 0.2);
}
function truck(g) {
  B(g, 1.2, 1.3, 1.9, 0, 0.3, -0.55, 0xf5b800); B(g, 1.22, 0.08, 1.92, 0, 1.62, -0.55, 0xd97706); B(g, 1.1, 0.8, 0.9, 0, 0.3, 0.95, 0xf5b800); B(g, 0.94, 0.3, 0.05, 0, 0.74, 1.41, GLASS); B(g, 1.12, 0.26, 0.45, 0, 0.7, 0.95, GLASS);
  B(g, 1.1, 0.1, 0.06, 0, 0.2, 1.43, 0x6b7280); lights(g, 1.1, 1.44, -1.52, 0.36);
  for (const z of [-0.95, 0.95]) for (const x of [-0.58, 0.58]) wheel(g, x, z, 0.26, 0.19);
}

/* ——— Model per KELAS kendaraan milik pemain (katalog V3: 10 mobil + 10 motor; referensi: sheet "Kendaraan BizSim V3") ——— */
const BLACK = 0x1a1a1a, GREY = 0x4b5563;
const axles = (g, xs, zs, r, w = 0.15) => { for (const x of xs) for (const z of zs) { g.add(mesh(geo(`cw${r}_${w}`, () => { const c = new THREE.CylinderGeometry(r, r, w, 14); c.rotateZ(Math.PI / 2); return c; }), mat(TYRE), x, r, z)); g.add(mesh(geo(`ch${r}_${w}`, () => { const c = new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.03, 8); c.rotateZ(Math.PI / 2); return c; }), mat(CHROME), x, r, z)); } };
function glassBox(g, w, h, d, x, y, z) { B(g, w, h, d, x, y, z, GLASS); }
function hatchback(g, c) {
  B(g, 1.0, 0.3, 1.7, 0, 0.16, 0, c); B(g, 0.94, 0.1, 0.5, 0, 0.46, 0.58, c); B(g, 0.88, 0.36, 1.0, 0, 0.46, -0.12, c); glassBox(g, 0.9, 0.22, 0.84, 0, 0.55, -0.12); B(g, 0.8, 0.05, 0.8, 0, 0.82, -0.12, c);
  glassBox(g, 0.8, 0.2, 0.04, 0, 0.55, 0.4); glassBox(g, 0.8, 0.2, 0.04, 0, 0.55, -0.64); B(g, 1.02, 0.1, 0.07, 0, 0.14, 0.86, 0x8b9199); B(g, 1.02, 0.1, 0.07, 0, 0.14, -0.86, 0x8b9199); lights(g, 1.0, 0.87, -0.87, 0.34); axles(g, [-0.5, 0.5], [-0.55, 0.55], 0.17);
}
function mpv(g, c) {
  B(g, 1.0, 0.34, 2.1, 0, 0.16, 0, c); B(g, 0.94, 0.08, 0.5, 0, 0.5, 0.74, c); B(g, 0.94, 0.52, 1.5, 0, 0.5, -0.22, c); glassBox(g, 0.96, 0.26, 1.34, 0, 0.62, -0.22); B(g, 0.84, 0.05, 1.3, 0, 1.02, -0.22, c);
  glassBox(g, 0.84, 0.28, 0.04, 0, 0.6, 0.54); for (const z of [-0.2, 0.25]) B(g, 0.98, 0.3, 0.05, 0, 0.6, z - 0.26, c); B(g, 1.02, 0.1, 0.07, 0, 0.14, 1.06, 0x8b9199); B(g, 1.02, 0.1, 0.07, 0, 0.14, -1.06, 0x8b9199); lights(g, 1.0, 1.07, -1.07, 0.36); axles(g, [-0.5, 0.5], [-0.7, 0.7], 0.18);
}
function suv(g, c, k = 1) {
  g.scale.setScalar(k); B(g, 1.06, 0.4, 1.95, 0, 0.2, 0, c); B(g, 0.98, 0.1, 0.5, 0, 0.58, 0.66, c); B(g, 0.96, 0.44, 1.2, 0, 0.58, -0.2, c); glassBox(g, 0.98, 0.26, 1.06, 0, 0.7, -0.2); B(g, 0.9, 0.05, 1.1, 0, 1.02, -0.2, c);
  for (const s of [-1, 1]) B(g, 0.04, 0.05, 1.0, s * 0.44, 1.07, -0.2, GREY); glassBox(g, 0.86, 0.26, 0.04, 0, 0.7, 0.4); B(g, 1.1, 0.12, 0.09, 0, 0.18, 1.0, 0x6b7280); B(g, 1.1, 0.12, 0.09, 0, 0.18, -1.0, 0x6b7280); lights(g, 1.06, 1.01, -1.01, 0.4);
  g.add(mesh(geo('spare', () => { const t = new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12); t.rotateX(Math.PI / 2); return t; }), mat(TYRE), 0, 0.62, -1.04)); axles(g, [-0.54, 0.54], [-0.62, 0.62], 0.22, 0.17);
}
function pickup(g, c) {
  B(g, 1.04, 0.3, 2.2, 0, 0.14, 0, c); B(g, 0.98, 0.1, 0.45, 0, 0.44, 0.78, c); B(g, 0.96, 0.46, 0.72, 0, 0.44, 0.32, c); glassBox(g, 0.98, 0.24, 0.62, 0, 0.62, 0.32); B(g, 0.88, 0.05, 0.6, 0, 0.9, 0.32, c); glassBox(g, 0.86, 0.24, 0.04, 0, 0.62, 0.68);
  B(g, 1.0, 0.07, 1.0, 0, 0.42, -0.62, c); for (const s of [-1, 1]) B(g, 0.05, 0.22, 1.0, s * 0.5, 0.44, -0.62, c); B(g, 1.0, 0.22, 0.05, 0, 0.44, -1.1, c); B(g, 1.0, 0.22, 0.05, 0, 0.44, -0.12, c);
  B(g, 1.08, 0.1, 0.07, 0, 0.14, 1.1, 0x6b7280); B(g, 1.08, 0.1, 0.07, 0, 0.14, -1.1, 0x6b7280); lights(g, 1.04, 1.11, -1.11, 0.34); axles(g, [-0.52, 0.52], [-0.72, 0.72], 0.2, 0.17);
}
function van(g, c) {
  B(g, 1.0, 0.74, 2.0, 0, 0.2, 0, c); B(g, 0.96, 0.08, 0.5, 0, 0.8, 0.5, c); glassBox(g, 0.9, 0.28, 0.04, 0, 0.62, 1.0); glassBox(g, 1.02, 0.24, 0.8, 0, 0.66, 0.5); B(g, 0.04, 0.5, 0.04, 0.51, 0.3, -0.1, GREY); B(g, 1.04, 0.1, 0.07, 0, 0.16, 1.02, 0x6b7280); B(g, 1.04, 0.1, 0.07, 0, 0.16, -1.02, 0x6b7280); lights(g, 1.0, 1.01, -1.01, 0.34); axles(g, [-0.52, 0.52], [-0.68, 0.68], 0.19, 0.17);
}
function boxTruck(g, c) {
  B(g, 1.04, 0.62, 0.72, 0, 0.26, 0.98, c); glassBox(g, 0.96, 0.26, 0.05, 0, 0.62, 1.34); glassBox(g, 1.06, 0.24, 0.5, 0, 0.62, 0.98); B(g, 1.14, 0.84, 1.7, 0, 0.36, -0.42, WHITE); B(g, 1.16, 0.08, 1.7, 0, 0.64, -0.42, c); B(g, 1.1, 0.12, 0.06, 0, 0.18, 1.38, 0x6b7280); lights(g, 1.04, 1.37, -1.28, 0.34); axles(g, [-0.55, 0.55], [-0.75, 0.85], 0.22, 0.18);
}
function sports(g, c) {
  B(g, 1.08, 0.22, 2.0, 0, 0.12, 0, c); B(g, 1.0, 0.1, 0.8, 0, 0.32, 0.5, c); B(g, 0.82, 0.18, 0.8, 0, 0.32, -0.2, c); glassBox(g, 0.84, 0.16, 0.62, 0, 0.42, -0.2); B(g, 0.7, 0.05, 0.6, 0, 0.58, -0.2, c);
  for (const s of [-0.12, 0.12]) B(g, 0.1, 0.05, 1.9, s, 0.35, 0, WHITE); B(g, 1.0, 0.04, 0.2, 0, 0.5, -0.95, c); for (const s of [-1, 1]) B(g, 0.04, 0.16, 0.06, s * 0.36, 0.34, -0.95, BLACK); B(g, 1.1, 0.06, 0.08, 0, 0.1, 1.0, BLACK); lights(g, 1.0, 1.01, -1.0, 0.24, 0.24); axles(g, [-0.55, 0.55], [-0.65, 0.65], 0.19, 0.2);
}
function evSedan(g, c) { sedan(g, c); B(g, 0.5, 0.04, 0.05, 0, 0.3, 1.02, 0x22d3ee); B(g, 0.1, 0.06, 0.05, 0.3, 0.5, -1.02, 0x22d3ee); }
export const OWNED = {
  motorbebek: { b: (g, c) => moto(g, c, 'underbone'), color: 0xe5484d, cls: 'motor', R: 0.35, HL: 0.3, v: 5 }, motormatic: { b: (g, c) => moto(g, c, 'scooter'), color: 0x3b82f6, cls: 'motor', R: 0.35, HL: 0.3, v: 5 },
  skuterbesar: { b: (g, c) => moto(g, c, 'scooter'), color: 0x1f2937, cls: 'motor', R: 0.38, HL: 0.32, v: 5.2 }, sport150: { b: (g, c) => moto(g, c, 'sport'), color: 0xdc2626, cls: 'motor', R: 0.35, HL: 0.3, v: 5.4 },
  sport250: { b: (g, c) => moto(g, c, 'sport'), color: 0x2563eb, cls: 'motor', R: 0.36, HL: 0.31, v: 5.6 }, sport600: { b: (g, c) => moto(g, c, 'sport'), color: 0x111827, cls: 'motor', R: 0.38, HL: 0.33, v: 6 },
  naked400: { b: (g, c) => moto(g, c, 'naked'), color: 0xf59e0b, cls: 'motor', R: 0.36, HL: 0.31, v: 5.6 }, trail150: { b: (g, c) => moto(g, c, 'trail'), color: 0x16a34a, cls: 'motor', R: 0.36, HL: 0.33, v: 5 },
  motorlistrik: { b: (g, c) => moto(g, c, 'electric'), color: 0xf4f4f5, cls: 'motor', R: 0.35, HL: 0.3, v: 4.6 }, touring250: { b: (g, c) => moto(g, c, 'touring'), color: 0xf4f4f5, cls: 'motor', R: 0.4, HL: 0.34, v: 5.2 },
  mobilbekas: { b: mpv, color: 0x6b7280, cls: 'mobil', R: 0.58, HL: 0.6, v: 3.8 }, mobilbaru: { b: (g, c) => sedan(g, c), color: 0xf4f4f5, cls: 'mobil', R: 0.55, HL: 0.5, v: 4.2 },
  hatchback: { b: hatchback, color: 0xdc2626, cls: 'mobil', R: 0.55, HL: 0.45, v: 4.2 }, suvkompak: { b: (g, c) => suv(g, c, 1), color: 0xf5b800, cls: 'mobil', R: 0.6, HL: 0.55, v: 4 },
  suvbesar: { b: (g, c) => suv(g, c, 1.18), color: 0x1f2937, cls: 'mobil', R: 0.7, HL: 0.65, v: 3.9 }, pickup: { b: pickup, color: 0x16a34a, cls: 'mobil', R: 0.6, HL: 0.6, v: 3.8 },
  van: { b: van, color: 0xf4f4f5, cls: 'mobil', R: 0.6, HL: 0.58, v: 3.8 }, trukringan: { b: boxTruck, color: 0xdc2626, cls: 'mobil', R: 0.66, HL: 0.7, v: 3.4 },
  mobillistrik: { b: evSedan, color: 0x0ea5e9, cls: 'mobil', R: 0.55, HL: 0.5, v: 4.2 }, sportscoupe: { b: sports, color: 0x2563eb, cls: 'mobil', R: 0.56, HL: 0.5, v: 5 },
};
export const OWNED_IDS = Object.keys(OWNED);
/** Model kendaraan milik pemain menurut id katalog `engine/vehicle.js`. */
export function makeOwned(id, color) { const o = OWNED[id]; if (!o) return null; const g = new THREE.Group(); g.userData.kind = id; g.userData.owned = true; o.b(g, color ?? o.color); return g; }
export const VEHICLE_KINDS = ['car', 'bus', 'bike', 'taxi', 'police', 'truck', 'ambulance', 'firetruck'];
// ukuran collider kapsul per jenis
export const VEHICLE_R = { car: 0.55, taxi: 0.55, police: 0.55, bike: 0.35, bus: 0.8, truck: 0.7, ambulance: 0.65, firetruck: 0.7 };
// setengah panjang kapsul (collider = ruas garis sepanjang arah jalan ± HL, tebal R)
export const VEHICLE_HL = { car: 0.5, taxi: 0.5, police: 0.5, bike: 0.3, bus: 1.0, truck: 0.75, ambulance: 0.75, firetruck: 1.0 };
export const VEHICLE_SPEED = { car: 4, taxi: 4.2, police: 4.4, bike: 5, bus: 3.2, truck: 3.4, ambulance: 4.6, firetruck: 4.2 };
export function makeVehicle(kind = 'car', c = 0xe5484d) {
  if (OWNED[kind]) return makeOwned(kind, c === 0xe5484d ? undefined : c);
  const g = new THREE.Group(); g.userData.kind = kind;
  switch (kind) {
    case 'bike': bike(g, c); break; case 'bus': bus(g); break; case 'ambulance': ambulance(g); break; case 'firetruck': firetruck(g); break; case 'truck': truck(g); break;
    case 'taxi': sedan(g, 0x84cc16, { roofSign: 0xffd23f, stripe: 0x1f2937 }); break;
    case 'police': sedan(g, WHITE, { stripe: 0x2563eb, bar: true }); break;
    default: sedan(g, c);
  } return g;
}

for (const [id, o] of Object.entries(OWNED)) { VEHICLE_R[id] = o.R; VEHICLE_HL[id] = o.HL; VEHICLE_SPEED[id] = o.v; }
