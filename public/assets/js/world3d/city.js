// Tata wilayah BizSim: grid kavling, jalan, bangunan (pemetaan ke fitur 2D yang SUDAH ADA), dan pencari jalur A*.
// Ada TIGA wilayah (regions.js). Modul ini menyimpan wilayah AKTIF; setRegion() mengisi ulang data tanpa mengganti objek yang diekspor
// (BUILDINGS/BY_ID/trees/paths/nodes dimutasi di tempat; T/W/D/grid adalah live binding), sehingga impor lama tetap valid.
// Data ini hanya deskripsi dunia (lokasi, tampilan, tautan layanan). Saldo, stok, transaksi, jadwal tetap milik sistem 2D + server.
import { REGIONS, DEFAULT_REGION } from './regions.js';
export const T = { ox: -28, oz: -17, nx: 5, nz: 4, pitch: 11, bs: 9, road: 2 };
export let W = 0, D = 0;
export const blockOrigin = (i, j) => ({ x: T.ox + T.road + i * T.pitch, z: T.oz + T.road + j * T.pitch });
export const BUILDINGS = [], BY_ID = {}, trees = [], paths = [], nodes = [];
export const isOpen = (b, hour) => !b.hours || (hour >= b.hours[0] && hour < b.hours[1]);
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export { hash };
export let grid = new Uint8Array(0); let GW = 0, GD = 0;
const gi = (x, z) => (z - T.oz) * GW + (x - T.ox);
export const inWorld = (x, z) => x >= T.ox && x < T.ox + GW && z >= T.oz && z < T.oz + GD;
export const walkable = (x, z) => inWorld(x, z) && grid[gi(x, z)] === 1;
export const isRoad = (x, z) => { const rx = (x - T.ox) % T.pitch, rz = (z - T.oz) % T.pitch; return rx < T.road || rz < T.road; };
export let REGION = REGIONS[DEFAULT_REGION], HOME_REGION = DEFAULT_REGION;
export const activeRegion = () => REGION;

/** Aktifkan satu wilayah. homeId = wilayah tempat rumah karakter (bangunan 'home' di wilayah lain menjadi penginapan). Mengembalikan wilayah aktif. */
export function setRegion(id, homeId = HOME_REGION) {
  const R = REGIONS[id] || REGIONS[DEFAULT_REGION]; REGION = R; HOME_REGION = REGIONS[homeId] ? homeId : DEFAULT_REGION;
  Object.assign(T, { ox: R.grid.ox, oz: R.grid.oz, nx: R.grid.nx, nz: R.grid.nz }); W = T.nx * T.pitch + T.road; D = T.nz * T.pitch + T.road; GW = W; GD = D;
  grid = new Uint8Array(GW * GD).fill(1); BUILDINGS.length = 0; for (const k of Object.keys(BY_ID)) delete BY_ID[k]; trees.length = 0; paths.length = 0; nodes.length = 0;
  for (const def of R.buildings) {
    const b = { ...def, actions: (def.actions || []).slice(), region: R.id }; if (b.id === 'home' && R.id !== HOME_REGION) { b.away = true; b.name = 'Penginapan ' + R.wilayah; b.desc = 'Tempat singgah di luar rumah. Rumahmu ada di ' + REGIONS[HOME_REGION].wilayah + '.'; b.actions = []; b.soon = 'Menginap di luar rumah belum tersedia. Rumahmu ada di ' + REGIONS[HOME_REGION].wilayah + '; kembali ke sana lewat terminal untuk istirahat, mandi, dan menyimpan barang.'; }
    BUILDINGS.push(b); BY_ID[b.id] = b;
  }
  for (const b of BUILDINGS) {
    const o = blockOrigin(b.i, b.j); b.bx = o.x; b.bz = o.z;
    if (b.kind === 'field') { b.cx = o.x + 4.5; b.cz = o.z + 4.5; b.x0 = b.x1 = b.cx; b.z0 = b.z1 = b.cz; continue; }
    b.x0 = o.x + Math.floor((T.bs - b.w) / 2); b.z0 = o.z + 1; b.x1 = b.x0 + b.w; b.z1 = b.z0 + b.d;
    b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2; b.door = { x: Math.floor(b.cx) + 0.5, z: b.z1 + 0.5 };
  }
  for (const b of BUILDINGS) {
    if (b.kind === 'field') continue;
    for (let x = b.x0; x < b.x1; x++) for (let z = b.z0; z < b.z1; z++) grid[gi(x, z)] = 0;
    for (let z = b.z1; z < b.bz + T.bs; z++) paths.push({ x: Math.floor(b.cx), z });
  }
  const pathSet = new Set(paths.map(p => p.x + ',' + p.z)), K = R.theme.treeK;
  for (let bi = 0; bi < T.nx; bi++) for (let bj = 0; bj < T.nz; bj++) {
    const o = blockOrigin(bi, bj), b = BUILDINGS.find(q => q.i === bi && q.j === bj), field = b?.kind === 'field', park = b?.kind === 'park';
    const fk = field ? (b.look === 'sawah' ? 0 : b.look === 'hutan' ? 0.62 : 0.35) : 0;
    for (let x = o.x; x < o.x + T.bs; x++) for (let z = o.z; z < o.z + T.bs; z++) {
      if (!walkable(x, z) || pathSet.has(x + ',' + z)) continue; const r = hash(x + R.seedBase, z);
      const edge = x === o.x || x === o.x + T.bs - 1 || z === o.z + T.bs - 2, thr = field ? fk : park ? 0.12 : (edge ? 0.07 : 0.04) * K;
      if (r < thr) { trees.push({ x: x + 0.5, z: z + 0.5, s: 0.8 + hash(z, x) * 0.6 }); grid[gi(x, z)] = 0; }
    }
  }
  const park = BY_ID.park; if (park) { park.pond = { x: park.bx + 6.5, z: park.bz + 6.2 }; for (let x = park.bx + 5; x < park.bx + 8; x++) for (let z = park.bz + 5; z < park.bz + 7; z++) if (inWorld(x, z)) grid[gi(x, z)] = 0; }
  for (const b of BUILDINGS) if (b.door) grid[gi(Math.floor(b.door.x), Math.floor(b.door.z))] = 1;
  for (let i = 0; i <= T.nx; i++) for (let j = 0; j <= T.nz; j++) nodes.push({ i, j, x: T.ox + i * T.pitch + 1, z: T.oz + j * T.pitch + 1 });
  return R;
}
setRegion(DEFAULT_REGION);

/** Apakah lingkaran (x,z,r) tidak menyentuh tile terhalang? (tabrakan nyata untuk karakter, bukan sekadar titik tengah) */
export function clearAt(x, z, r = 0.28) {
  for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) {
    if (walkable(cx, cz)) continue; const nx = Math.max(cx, Math.min(x, cx + 1)), nz = Math.max(cz, Math.min(z, cz + 1)); if (Math.hypot(x - nx, z - nz) < r) return false;
  } return true;
}
/** Garis pandang bebas hambatan bagi lingkaran berjari-jari r. */
export function losClear(ax, az, bx, bz, r = 0.28) { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 0.15)); for (let k = 0; k <= n; k++) if (!clearAt(ax + (bx - ax) * k / n, az + (bz - az) * k / n, r)) return false; return true; }
/** Tile walkable terdekat secara EUKLIDES dari titik sebenarnya (bukan urutan cincin). */
function nearest(x, z) { const fx = Math.floor(x), fz = Math.floor(z); let best = null, bd = Infinity; for (let r = 0; r < 10; r++) { for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !walkable(fx + dx, fz + dz)) continue; const d = Math.hypot(fx + dx + 0.5 - x, fz + dz + 0.5 - z); if (d < bd) { bd = d; best = { x: fx + dx, z: fz + dz }; } } if (best && r >= Math.ceil(bd)) break; } return best; }

/** A* 8 arah tanpa memotong sudut + penghalusan jalur (string pulling) memakai garis pandang berjari-jari.
 *  Mengembalikan daftar titik [{x,z}] (tanpa titik awal) atau null. Titik akhir = titik yang diketuk bila bebas hambatan,
 *  jika tidak = tengah tile walkable terdekat (secara euklides). */
export function findPath(sx, sz, tx, tz) {
  let s = { x: Math.floor(sx), z: Math.floor(sz) }, g = { x: Math.floor(tx), z: Math.floor(tz) }, exact = true;
  if (!walkable(g.x, g.z)) { g = nearest(tx, tz); exact = false; if (!g) return null; } if (!walkable(s.x, s.z)) { s = nearest(sx, sz); if (!s) return null; }
  const key = (x, z) => (z - T.oz) * GW + (x - T.ox), open = new Map(), closed = new Set(), came = new Map(), gs = new Map();
  const h = (x, z) => { const dx = Math.abs(x - g.x), dz = Math.abs(z - g.z); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz) + (isRoad(x, z) ? 0 : 0.25); };
  const sk = key(s.x, s.z); gs.set(sk, 0); open.set(sk, { x: s.x, z: s.z, f: h(s.x, s.z) });
  let n = 0, raw = null;
  while (open.size && n++ < 6000) {
    let cur = null, ck = 0; for (const [k, v] of open) if (!cur || v.f < cur.f) { cur = v; ck = k; } open.delete(ck); closed.add(ck);
    if (cur.x === g.x && cur.z === g.z) { const out = []; let k = ck; while (k !== sk) { const p = came.get(k); out.push({ x: (k % GW) + T.ox + 0.5, z: Math.floor(k / GW) + T.oz + 0.5 }); k = p; } raw = out.reverse(); break; }
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue; const nx = cur.x + dx, nz = cur.z + dz; if (!walkable(nx, nz)) continue; if (dx && dz && (!walkable(cur.x + dx, cur.z) || !walkable(cur.x, cur.z + dz))) continue;
      const k = key(nx, nz); if (closed.has(k)) continue; const cost = gs.get(ck) + (dx && dz ? 1.414 : 1) + (isRoad(nx, nz) ? 0 : 0.3);
      if (cost < (gs.get(k) ?? Infinity)) { gs.set(k, cost); came.set(k, ck); open.set(k, { x: nx, z: nz, f: cost + h(nx, nz) }); }
    }
  }
  if (!raw) return null;
  if (exact && raw.length && clearAt(tx, tz)) raw[raw.length - 1] = { x: tx, z: tz }; // berhenti tepat di titik yang diketuk
  const pts = [{ x: sx, z: sz }, ...raw], out = []; let i = 0;
  while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !losClear(pts[i].x, pts[i].z, pts[j].x, pts[j].z)) j--; out.push(pts[j]); i = j; }
  return out;
}
