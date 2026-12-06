// Penduduk berperan (pelajar, pekerja, dokter, polisi, pemadam, koki, petani, pedagang, lansia, dll.) bergaya CHIBI (V7 §07),
// dengan variasi usia/tubuh/kulit/rambut/hijab/aksesori. Dibangun di atas makeHuman (rig lengan/kaki sama) agar animasi dipakai ulang. Hanya presentasi.
import * as THREE from '../../vendor/three/three.module.min.js';
import { mat } from './models.js';
import { makeHuman, mesh, geo, box, AGES, addBackpack, addCap, addGlasses, addHeadphones, addTote, addWatch, addPhone, addSkateboard } from './builders.js';

const SKINS = [0xf6d6b8, 0xe0a97c, 0xc68a5e, 0xf1c9a5, 0xa8714a, 0x8d5a3b, 0x6f4a32], HAIRS = [0x2b1d14, 0x1a1412, 0x4a3223, 0x111111, 0x5b3a22];
const HIJABS = [0xf1f5f9, 0xe11d48, 0x7c3aed, 0x0e7490, 0x16a34a, 0xf59e0b, 0xdb2777];
const FEM_STYLES = ['panjang', 'lurus', 'ikal', 'keriting'], MALE_STYLES = ['pendek', 'pendek', 'lurus', 'keriting', 'ikal'];
const hz = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const B = (p, w, h, d, x, y, z, c) => { const m = mesh(box(w, h, d), mat(c), x, y, z); p.add(m); return m; };
const dome = (p, r, x, y, z, c, sy = 1) => { const m = mesh(geo('dome' + r, () => new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mat(c), x, y, z); m.scale.y = sy; p.add(m); return m; };
const cylM = (p, rt, rb, h, x, y, z, c) => { const m = mesh(geo(`cy${rt}_${rb}_${h}`, () => new THREE.CylinderGeometry(rt, rb, h, 12)), mat(c), x, y, z); p.add(m); return m; };

// age: usia tetap peran; ages: pilihan usia (dipilih seed). hijabOk: peran putri boleh berhijab (±45%).
export const ROLES = {
  pelajar:      { shirt: 0xffffff, pants: 0x1d4ed8, tie: 0xb91c1c, bag: 0x1e3a8a, cap: 0x1d4ed8, ages: ['anak', 'remaja'] },
  pelajarPutri: { shirt: 0xffffff, skirt: 0x2563eb, female: true, bag: 0x7c3aed, tie: 0xb91c1c, ages: ['anak', 'remaja'], hijabOk: true },
  pekerja:      { shirt: 0xf8fafc, pants: 0x374151, tie: 0x1d4ed8, case: 0x7c4a2d, ages: ['dewasamuda', 'dewasa'], glassesOk: true },
  pegawai:      { shirt: 0x1e3a8a, skirt: 0x374151, female: true, folder: 0x38bdf8, ages: ['dewasamuda', 'dewasa'], hijabOk: true },
  pedagang:     { shirt: 0xd6b48a, pants: 0xa8957a, apron: 0x4b5563, cap: 0xa78bca, ages: ['dewasamuda', 'dewasa'] },
  petani:       { shirt: 0x84cc16, pants: 0x1d4ed8, overall: 0x1d4ed8, hat: 'straw', tool: 0x8a5a3b, ages: ['dewasa', 'dewasa', 'lansia'] },
  dokter:       { shirt: 0x93c5fd, pants: 0x1f2937, coat: 0xffffff, tie: 0x2563eb, ages: ['dewasamuda', 'dewasa'], glassesOk: true },
  polisi:       { shirt: 0x9ca3af, pants: 0x1f2937, hat: 'police', belt: 0x111827, ages: ['dewasamuda', 'dewasa'] },
  pemadam:      { shirt: 0xef4444, pants: 0xef4444, helmet: 0xdc2626, stripe: 0xfacc15, ages: ['dewasamuda', 'dewasa'] },
  koki:         { shirt: 0xffffff, pants: 0x374151, coat: 0xffffff, hat: 'chef', ages: ['dewasamuda', 'dewasa'] },
  lansia:       { shirt: 0xc084fc, pants: 0x9ca3af, hair: 0xe5e7eb, female: true, ages: ['lansia'], hijabOk: true, glassesOk: true },
  kurir:        { shirt: 0xf97316, pants: 0x1f2937, cap: 0xf97316, bag: 0xea580c, ages: ['dewasamuda', 'dewasamuda', 'dewasa'] },
  pelayan:      { shirt: 0xffffff, pants: 0x111827, apron: 0x92400e, cap: 0x92400e, ages: ['remaja', 'dewasamuda', 'dewasamuda'], hijabOk: true },
  developer:    { shirt: 0x4b5563, pants: 0x1f2937, headphonesAlways: true, glassesAlways: true, ages: ['dewasamuda'] },
  perawat:      { shirt: 0xf9a8d4, pants: 0xf9a8d4, hat: 'nurse', female: true, ages: ['dewasamuda', 'dewasa'], hijabOk: true },
  guru:         { shirt: 0xb45309, pants: 0x1f2937, folder: 0x2563eb, ages: ['dewasamuda', 'dewasa', 'dewasa'], hijabOk: true, glassesOk: true },
  sopir:        { shirt: 0x60a5fa, pants: 0x1f2937, cap: 0x374151, ages: ['dewasa', 'dewasamuda'] },
  penjahit:     { shirt: 0xe879f9, pants: 0x4b5563, apron: 0xfde68a, ages: ['dewasa', 'dewasamuda'], hijabOk: true, glassesOk: true },
  teknisi:      { shirt: 0xf59e0b, pants: 0x1d4ed8, overall: 0x1d4ed8, helmet: 0xfacc15, tool: 0x6b7280, ages: ['dewasamuda', 'dewasa'] },
  pabrik:       { shirt: 0x16a34a, pants: 0x374151, stripe: 0xfacc15, helmet: 0xeab308, ages: ['dewasamuda', 'dewasa'] },
  buruh:        { shirt: 0x9ca3af, pants: 0x6b7280, cap: 0x6b7280, tote: 0xa16207, ages: ['dewasamuda', 'dewasa'] },
  warga:        { shirt: 0x2f6fbf, pants: 0x3a3f58, ages: ['anak', 'remaja', 'dewasamuda', 'dewasa', 'dewasamuda', 'lansia'], glassesOk: true, extras: true },
};
export const ROLE_LIST = Object.keys(ROLES);

/** makePerson(role, seed): seed deterministik menentukan usia, kulit, rambut, hijab, kacamata, tinggi dan lebar tubuh. */
// over (opsional) MENIMPA hasil seed: { female, age, hairStyle, hijab, skin, hair, glasses, headphones, expr, shirt } — dipakai pemain & warga yang dipetakan ke kontak relasi.
const SWAP_F = { pelajar: 'pelajarPutri', pekerja: 'pegawai' }, SWAP_M = { pelajarPutri: 'pelajar', pegawai: 'pekerja', perawat: 'perawat' };
export function makePerson(role = 'warga', seed = 0, over = {}) {
  if (over.female === true && SWAP_F[role]) role = SWAP_F[role]; else if (over.female === false && SWAP_M[role] && role !== 'perawat') role = SWAP_M[role];
  const r = ROLES[role] || ROLES.warga, skin = SKINS[Math.floor(hz(seed, 1) * SKINS.length)];
  const female = over.female ?? (!!r.female || (role === 'warga' && hz(seed, 4) > 0.55)), age = over.age ?? r.ages[Math.floor(hz(seed, 8) * r.ages.length)];
  const hair = over.hair ?? r.hair ?? (age === 'lansia' ? 0xd1d5db : HAIRS[Math.floor(hz(seed, 2) * HAIRS.length)]);
  const mixShirt = role === 'warga' ? [0xd9534f, 0x2f6fbf, 0x16a34a, 0xf59e0b, 0x7c3aed, 0xdb2777, 0x0e7490][Math.floor(hz(seed, 3) * 7)] : r.shirt;
  const covered = !!(r.hat || r.helmet || r.cap);
  const skin0 = over.skin ?? skin;
  const hijab = over.hijab !== undefined ? over.hijab : female && !covered && (r.hijabOk || role === 'warga') && hz(seed, 7) > 0.55 ? HIJABS[Math.floor(hz(seed, 9) * HIJABS.length)] : null;
  const styles = female ? FEM_STYLES : MALE_STYLES, hairStyle = over.hairStyle ?? (!female && age === 'lansia' && hz(seed, 10) > 0.5 ? 'botak' : styles[Math.floor(hz(seed, 11) * styles.length)]);
  const g = makeHuman({ shirt: over.shirt ?? mixShirt, pants: r.pants ?? r.skirt ?? 0x3a3f58, skin: skin0, hair, female, age, hairStyle, hijab: over.hijab !== undefined ? over.hijab : hijab, glasses: over.glasses !== undefined ? over.glasses : (r.glassesAlways || (r.glassesOk && hz(seed, 12) > 0.7)) ? 0x1f2937 : null, headphones: over.headphones !== undefined ? over.headphones : r.headphonesAlways ? 0xe11d48 : null, expr: over.expr ?? (hz(seed, 13) > 0.7 ? 'senang' : 'netral') });
  const u = g.userData, body = u.body, hd = u.head, ty = u.ty, h = 0.94 + hz(seed, 5) * 0.14, w = 0.92 + hz(seed, 6) * 0.2;
  g.userData.hScale = h; body.scale.x = w; u.role = role;
  if (r.skirt) cylM(body, 0.26, 0.36, 0.34, 0, u.legLen + 0.03, 0, r.skirt);
  if (r.coat) { B(body, 0.52, 0.56, 0.38, 0, ty, 0, r.coat); B(body, 0.5, 0.22, 0.38, 0, ty - 0.25, 0, r.coat); }
  if (r.overall) { B(body, 0.46, 0.4, 0.31, 0, ty - 0.1, 0.01, r.overall); for (const s of [-1, 1]) B(body, 0.06, 0.34, 0.04, s * 0.13, ty + 0.1, 0.2, r.overall); }
  if (r.apron) B(body, 0.34, 0.42, 0.05, 0, ty - 0.05, 0.22, r.apron);
  if (r.tie) B(body, 0.05, 0.24, 0.03, 0, ty + 0.1, 0.225, r.tie);
  if (r.belt) B(body, 0.5, 0.06, 0.46, 0, ty - 0.2, 0, r.belt);
  if (r.stripe) { B(body, 0.5, 0.06, 0.46, 0, ty + 0.02, 0, r.stripe); B(body, 0.5, 0.06, 0.46, 0, ty - 0.2, 0, r.stripe); }
  if (r.bag) addBackpack(g, r.bag);
  if (r.tote) addTote(g, r.tote);
  if (r.case) B(u.armR, 0.2, 0.16, 0.28, 0, -u.legLen * 0.9, 0.08, r.case);
  if (r.folder) B(u.armL, 0.16, 0.24, 0.04, 0, -u.legLen * 0.75, 0.1, r.folder);
  if (r.tool) { B(u.armR, 0.05, 1.1, 0.05, 0.04, -0.1, 0.1, r.tool); B(u.armR, 0.26, 0.07, 0.05, 0.04, 0.45, 0.1, 0x6b7280); }
  const T = 0.4; // puncak tengkorak (lokal kepala)
  if (r.hat === 'straw') { cylM(hd, 0.62, 0.62, 0.04, 0, T - 0.1, 0, 0xe3c46f); dome(hd, 0.3, 0, T - 0.1, 0, 0xe3c46f, 1.0); }
  else if (r.hat === 'police') { B(hd, 0.62, 0.16, 0.56, 0, T, 0, 0x1f2937); B(hd, 0.6, 0.04, 0.26, 0, T - 0.08, 0.38, 0x111827); B(hd, 0.08, 0.08, 0.03, 0, T, 0.29, 0xf5b800); }
  else if (r.hat === 'nurse') { B(hd, 0.3, 0.12, 0.2, 0, T + 0.02, 0.12, 0xffffff); B(hd, 0.08, 0.05, 0.02, 0, T + 0.02, 0.23, 0xdc2626); }
  else if (r.hat === 'chef') { cylM(hd, 0.24, 0.24, 0.3, 0, T + 0.08, 0, 0xffffff); dome(hd, 0.3, 0, T + 0.22, 0, 0xffffff, 0.8); }
  else if (r.helmet) { dome(hd, 0.46, 0, 0.06, 0, r.helmet, 0.95); B(hd, 0.56, 0.04, 0.14, 0, 0.1, 0.42, r.helmet); }
  else if (r.cap) addCap(g, r.cap);
  if (r.extras && hz(seed, 14) > 0.75) { const k = Math.floor(hz(seed, 15) * 4); [addHeadphones, addTote, addWatch, addPhone][k](g); }
  if (role === 'dokter') B(body, 0.05, 0.26, 0.03, 0.12, ty + 0.1, 0.23, 0x2563eb); // stetoskop
  return g;
}
export { AGES };
