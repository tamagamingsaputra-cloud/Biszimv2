// Renderer 3D Kampung BizSim (isometrik, ortografik). Hanya MENGGAMBAR dan menangani input/navigasi.
// Waktu, kebutuhan, saldo, transaksi tetap milik sistem 2D + server; world ini tidak menyimpan/mengubah data game.
import * as THREE from '../../vendor/three/three.module.min.js';
import { T, W, D, BUILDINGS, BY_ID, trees, paths, nodes, findPath, walkable, inWorld, clearAt, isRoad, isOpen, blockOrigin, hash, REGION, HOME_REGION, setRegion as citySetRegion } from './city.js';
import { mat, C, winMat, lampMat, buildModel, mergeStatic, tree, makeHuman, animateHuman } from './models.js';
import { makeVehicle, makeOwned, VEHICLE_KINDS, VEHICLE_R, VEHICLE_HL, VEHICLE_SPEED } from './vehicles.js';
import { makeAnimal, animateAnimal } from './animals.js';
import { makePerson, ROLE_LIST } from './people.js';
import { REGIONS } from './regions.js';
import { createAudio } from './audio.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
export const PRESETS = { low: { pr: 1, peds: 4, cars: 2 }, medium: { pr: 1.25, peds: 8, cars: 4 }, high: { pr: 1.75, peds: 14, cars: 7 } };
const SKY = { night: new THREE.Color(0x1d2744), dawn: new THREE.Color(0xf6c79a), day: new THREE.Color(0xa9dcf0), dusk: new THREE.Color(0xee9a72) };
const PITCH = 0.62, DIST = 60;
export function webglOk() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }

export function createWorld(canvas, { quality = 'medium', onBuilding, onNpc, onFrame, onNoRoute, startPos = null, speedFn = () => 1, hourFn = () => 12, region = null, homeRegion = null, moveGate = () => null, onBlocked = null, look = null } = {}) {
  if (region) citySetRegion(region, homeRegion || region);
  const audio = createAudio(), opts = { sens: 1, pinch: 1, drawDist: 0, shadows: true, power: false }; let lastDraw = 0, stepAcc = 0;
  let preset = PRESETS[quality] ? quality : 'medium', pr = Math.min(window.devicePixelRatio || 1, PRESETS[preset].pr);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a9a6a, 0.9), sun = new THREE.DirectionalLight(0xfff1d0, 1.0); sun.position.set(-20, 40, 15); scene.add(hemi, sun);

  // ——— tanah, kavling, jalan (dibangun ulang tiap wilayah) ———
  const root = new THREE.Group(); scene.add(root); let land = new THREE.Group(); root.add(land);
  const flat = (w, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); land.add(m); return m; };
  const dyn = { shutter: null, awning: null, flag: null, hand: null, ticker: null, npc: null };
  let boxes = [];
  function buildLand() {
    root.remove(land); land.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); land = new THREE.Group(); root.add(land);
    for (const k of Object.keys(dyn)) dyn[k] = null; boxes = []; const TH = REGION.theme, city = !!TH.roadLine;
    flat(220, 220, 0, -0.02, 0, TH.ground);
    const cx0 = T.ox + W / 2, cz0 = T.oz + D / 2;
    flat(W + 6, D + 6, cx0, -0.005, cz0, city ? 0xc3c7cc : C.dirt2);
    for (let i = 0; i < T.nx; i++) for (let j = 0; j < T.nz; j++) { const o = blockOrigin(i, j); flat(T.bs, T.bs, o.x + T.bs / 2, 0.01, o.z + T.bs / 2, TH.blocks[(i + j) % 2]); }
    for (let i = 0; i <= T.nx; i++) flat(T.road, D, T.ox + i * T.pitch + 1, 0.02, cz0, TH.roadCol);
    for (let j = 0; j <= T.nz; j++) flat(W, T.road, cx0, 0.021, T.oz + j * T.pitch + 1, TH.roadCol);
    if (TH.roadLine) {
      for (let i = 0; i <= T.nx; i++) for (let z = T.oz + 1; z < T.oz + D - 1; z += 3) flat(0.12, 1.4, T.ox + i * T.pitch + 1, 0.03, z, C.line);
      for (let j = 0; j <= T.nz; j++) for (let x = T.ox + 1; x < T.ox + W - 1; x += 3) flat(1.4, 0.12, x, 0.031, T.oz + j * T.pitch + 1, C.line);
    }
    for (const p of paths) flat(1, 1, p.x + 0.5, 0.03, p.z + 0.5, city ? 0xd9dbde : C.dirt);
    for (const b of BUILDINGS) {
      if (b.door && !b.deco) flat(b.w + 1.2, b.d + 1.2, b.cx, 0.015, b.cz, city ? 0xcfd2d6 : 0xe9dcb9);
      if (b.kind === 'field' && b.look === 'sawah') { const o = blockOrigin(b.i, b.j); flat(T.bs - 1, T.bs - 1, o.x + T.bs / 2, 0.02, o.z + T.bs / 2, 0x9ccf4a); for (let r = 0; r < 6; r++) flat(T.bs - 1.6, 0.22, o.x + T.bs / 2, 0.03, o.z + 1.2 + r * 1.35, 0x6fae3a); }
    }
    for (const t of trees) { const o = tree(t.s, hash(t.x * 7, t.z * 3) > 0.5 ? C.leaf : C.leaf2); o.position.set(t.x, 0, t.z); land.add(o); }
    for (const n of nodes) { const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), mat(0x4b5563)); pole.position.y = 1.1; const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), lampMat); lamp.position.y = 2.3; g.add(pole, lamp); g.position.set(n.x + 1.4, 0, n.z + 1.4); land.add(g); }
    for (const b of BUILDINGS) { if (b.kind === 'field') continue; const m = buildModel(b); land.add(m); const u = m.userData; for (const k of Object.keys(dyn)) if (u[k]) dyn[k] = u[k]; if (!b.deco) boxes.push({ b, box: new THREE.Box3(new THREE.Vector3(b.x0 - 0.1, 0, b.z0 - 0.1), new THREE.Vector3(b.x1 + 0.1, b.h + 1.2, b.z1 + 0.3)) }); }
    mergeStatic(land);
  }
  buildLand();

  // ——— karakter, pejalan kaki, kendaraan ———
  const home = BY_ID.home.door, spawn = startPos && Number.isFinite(startPos.x) && Number.isFinite(startPos.z) && inWorld(startPos.x, startPos.z) && clearAt(startPos.x, startPos.z, 0.3) ? startPos : home; let playerOver = { ...(look || {}) }; const player = makePerson('warga', 1, playerOver); player.scale.setScalar(0.62); player.position.set(spawn.x, 0, spawn.z); root.add(player);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.65, 24), new THREE.MeshBasicMaterial({ color: 0x2f6fbf, transparent: true, opacity: 0.9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; player.add(ring); ring.scale.setScalar(1 / 0.62);
  const dest = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); dest.rotation.x = -Math.PI / 2; dest.visible = false; root.add(dest);
  const dotGeo = new THREE.BufferGeometry(), dots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, depthTest: false, transparent: true, opacity: 0.9 })); dots.renderOrder = 5; dots.frustumCulled = false; root.add(dots);
  const peds = [], cars = []; const shirts = [0xd9534f, 0x2f6fbf, 0x16a34a, 0xf59e0b, 0x7c3aed, 0xdb2777, 0x0e7490], skins = [0xe0a97c, 0xc68a5e, 0xf1c9a5, 0xa8714a];
  const lane = (a, b, off) => { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; return { ox: -dz / L * off, oz: dx / L * off }; };
  const nextNode = (cur, prev, r) => { const nb = nodes.filter(n => (Math.abs(n.i - cur.i) + Math.abs(n.j - cur.j)) === 1 && n !== prev); const l = nb.length ? nb : nodes.filter(n => (Math.abs(n.i - cur.i) + Math.abs(n.j - cur.j)) === 1); return l[Math.floor(r * l.length) % l.length]; };
  let trafficK = { frac: 1, speed: 1, idx: 0.5 }; // lalu lintas (Poin 9): kepadatan & kecepatan kendaraan ambient mengikuti indeks lalu lintas Core
  const applyTraffic = () => { const n = Math.max(1, Math.ceil(cars.length * trafficK.frac)); cars.forEach((c, i) => { c.hid = i >= n; c.mesh.visible = !c.hid; }); };
  // Rupa warga dari sistem relasi (pekerjaan/umur/gender kontak) & ekspresi dari mood: seed → {role, age, female, expr}. Dipakai ulang saat spawnActors().
  // Kendaraan milik pemain (parkir di rumah) & ternak/peliharaan (halaman Pusat Tani): dekorasi dari state Core, tanpa data sendiri.
  const parked = [], herd = [];
  const dropAll = arr => { for (const o of arr) { root.remove(o.mesh); } arr.length = 0; };
  function setParked(list) { dropAll(parked); const b = BY_ID.home; if (!b) return 0; (list || []).slice(0, 4).forEach((v, i) => { const m = makeOwned(v.id, v.color); if (!m) return; m.position.set(b.door.x + 1.5 + i * 1.5, 0, b.z1 + 0.85); m.rotation.y = Math.PI / 2; root.add(m); parked.push({ mesh: m, id: v.id }); }); return parked.length; }
  const HERD_CAP = { sapi: 2, kambing: 3, domba: 3, babi: 3, anjing: 2, kucing: 3, ayam: 5, bebek: 4, lebah: 4, kupu: 4, lele: 3, nila: 3, udang: 3 };
  function setHerds(list) {
    dropAll(herd); const b = BY_ID.farm; if (!b) return 0; let n = 0;
    for (const h of list || []) { const cap = HERD_CAP[h.sp]; if (!cap || !(h.count > 0)) continue; for (let k = 0; k < Math.min(h.count, cap) && n < 26; k++, n++) {
      const m = makeAnimal(h.sp); if (!m) continue; const sd = hash(n + 11, 41), sz = hash(n + 5, 43), hx = b.x0 + 0.6 + sd * (b.x1 - b.x0 - 1.2), hz = b.z1 + 1.0 + sz * 1.3; m.position.set(hx, 0, hz); m.rotation.y = hash(n, 47) * 6.28; root.add(m); herd.push({ mesh: m, hx, hz, ph: hash(n, 49) * 6.28, sp: h.sp, r: m.userData.size?.axis === 'x' ? 0.9 : 0.45 + hash(n, 53) * 0.35 }); } }
    return herd.length;
  }
  function updateHerd(t) { for (const a of herd) { const w = t * 0.35 + a.ph, x = a.hx + Math.sin(w) * a.r, z = a.hz + Math.cos(w * 0.8) * a.r * 0.6, dx = x - a.mesh.position.x, dz = z - a.mesh.position.z; if (Math.hypot(dx, dz) > 1e-4) a.mesh.rotation.y = Math.atan2(dx, dz); a.mesh.position.x = x; a.mesh.position.z = z; animateAnimal(a.mesh, t, 1); } }
  let lookFn = () => null; // seed → rupa dari kontak relasi (atau null = warga asing, rupa dari seed)
  const buildPed = (seed, role) => { const lk = lookFn(seed); return makePerson(lk?.role || role, seed, lk ? { female: lk.female, age: lk.age, expr: lk.expr } : {}); };
  let wxk = { speed: 1, shelter: 0 }; // cuaca (C4): warga berteduh & lalu lintas melambat saat hujan
  const applyWx = () => { for (const p of peds) { p.hid = hash(p.seed, 77) < wxk.shelter; p.mesh.visible = !p.hid; } };
  function spawnActors() {
    for (const o of [...peds, ...cars]) root.remove(o.mesh); peds.length = 0; cars.length = 0; const P = PRESETS[preset], DN = REGION.density, nP = Math.max(2, Math.round(P.peds * DN.peds)), nC = Math.max(1, Math.round(P.cars * DN.cars)), SB = REGION.seedBase;
    for (let k = 0; k < nP; k++) { const n0 = nodes[Math.floor(hash(k + SB, 3) * nodes.length)], role = REGION.roles[k % REGION.roles.length], mesh = buildPed(k + SB, role); mesh.scale.setScalar(0.62 * mesh.userData.hScale); root.add(mesh); if (!opts.shadows) mesh.traverse(q => { if (q.userData.isShadow) q.visible = false; }); peds.push({ r: 0.3, mesh, a: n0, b: nextNode(n0, null, hash(k + SB, 9)), t: hash(k, 5), v: 1.3, seed: k + SB, role }); }
    const carColors = [0xe5484d, 0x2563eb, 0xf4f4f5, 0x16a34a, 0xfacc15, 0x7c3aed];
    for (let k = 0; k < nC; k++) { const n0 = nodes[Math.floor(hash(k + SB, 33) * nodes.length)], kind = REGION.vehicles[k % REGION.vehicles.length], mesh = makeVehicle(kind, carColors[k % carColors.length]); root.add(mesh); cars.push({ r: VEHICLE_R[kind], hl: VEHICLE_HL[kind], kind, mesh, a: n0, b: nextNode(n0, null, hash(k, 19)), t: hash(k, 7), v: VEHICLE_SPEED[kind], seed: k + 50 + SB }); }
    applyTraffic();
  }
  spawnActors(); applyWx();

  // ——— perjalanan antarwilayah (adegan 3D terpisah: bus di jalan antarwilayah; kemajuan digerakkan jam game dari luar) ———
  const trip = { on: false, g: null, bus: null, p: 0, L: 220, from: null, to: null };
  function buildTrip(fromId, toId, mode = 'bus') {
    if (trip.g) { scene.remove(trip.g); trip.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
    const g = new THREE.Group(), L = trip.L, FR = REGIONS[fromId], TO = REGIONS[toId];
    const pl = (w, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); g.add(m); };
    // tanah berubah dari tema wilayah asal ke tujuan (potongan per 22 unit)
    const seg = 10; for (let k = 0; k < seg; k++) { const f = k / (seg - 1), th = f < 0.5 ? FR.theme : TO.theme; pl(L / seg + 0.4, 80, (k + 0.5) * L / seg, -0.02, 0, th.ground); }
    pl(L + 40, 7, L / 2, 0.02, 0, 0x4a4f57); for (let x = 2; x < L; x += 5) pl(2, 0.2, x, 0.03, 0, C.line);
    for (const sz of [-1, 1]) pl(L + 40, 1.4, L / 2, 0.025, sz * 4.2, 0xcfc7b0);
    for (let x = 4; x < L; x += 7) for (const sz of [-1, 1]) {
      const f = x / L, th = f < 0.5 ? FR : TO, h = hash(Math.floor(x), sz + 3), reg = th.id;
      const z = sz * (9 + h * 9); let def = null;
      if (reg === 'pedesaan') { if (h < 0.5) { const o = tree(0.9 + h, h > 0.25 ? C.leaf : C.leaf2); o.position.set(x, 0, z); g.add(o); } else pl(6, 6, x, 0.01, z, 0x9ccf4a); if (h > 0.8) def = { kind: 'house', w: 4, d: 3, h: 2.4, col: 0xc2543a }; }
      else if (reg === 'perkotaan') def = { kind: h < 0.5 ? 'townhouse' : 'ruko', w: 5 + Math.floor(h * 3), d: 4, h: 4.6 + h * 3, col: [0xd97706, 0x0e7490, 0x7c3aed, 0xc2543a][Math.floor(h * 4) % 4] };
      else def = { kind: h < 0.7 ? 'tower' : 'apartment', w: 5, d: 4, h: 9 + h * 16, col: [0x0369a1, 0x475569, 0x0f766e, 0x1d4ed8][Math.floor(h * 4) % 4], style: 'office' };
      if (def) { def.cx = x; def.cz = z; const m = buildModel(def); m.rotation.y = sz > 0 ? Math.PI : 0; g.add(m); }
    }
    mergeStatic(g);
    const bus = makeVehicle(mode === 'motor' ? 'bike' : mode === 'mobil' ? 'car' : 'bus', mode === 'bus' ? 0x16a34a : 0xe5484d); bus.rotation.y = Math.PI / 2; bus.position.set(0, 0, 1.2); g.add(bus); trip.bus = bus; trip.g = g; g.visible = false; scene.add(g);
  }
  function tripFrame(dt, hour) {
    const x = clamp(trip.p, 0, 1) * trip.L; trip.bus.position.x = x; trip.bus.position.y = Math.sin(t * 14) * 0.015;
    target.x = lerp(target.x, x + 6, 1 - Math.pow(0.003, dt)); target.z = lerp(target.z, 0, 1 - Math.pow(0.003, dt)); yaw = lerp(yaw, yawT, 1 - Math.pow(0.0005, dt)); zoom = lerp(zoom, zoomT, 1 - Math.pow(0.0008, dt)); const H = 16 / zoom;
    cam.left = -H * aspect; cam.right = H * aspect; cam.top = H; cam.bottom = -H; cam.updateProjectionMatrix();
    cam.position.set(target.x + Math.sin(yaw) * Math.cos(PITCH) * DIST, Math.sin(PITCH) * DIST, target.z + Math.cos(yaw) * Math.cos(PITCH) * DIST); cam.lookAt(target);
    const { c, dayF } = skyAt(hour); scene.background = c; hemi.intensity = Math.PI * (0.28 + 0.36 * dayF); sun.intensity = Math.PI * (0.06 + 0.50 * dayF); sun.color.setHex(dayF < 0.5 ? 0x8fa6ff : 0xfff1d0);
    nightK = lerp(nightK, 1 - dayF, 0.05); winMat.emissive.setRGB(1 * nightK, 0.82 * nightK, 0.45 * nightK); winMat.color.setHex(nightK > 0.5 ? 0xffe9a8 : 0xbfe3f2);
    audio.update({ dt, dayF, market: 99, machine: 99, vehicles: [{ kind: trip.mode === 'motor' ? 'bike' : trip.mode === 'mobil' ? 'car' : 'bus', v: 6, d: 1, pan: 0 }] });
    renderer.render(scene, cam); if (frameN % 2 === 0) onFrame?.({ yaw, zoom, hour, route: 0, moving: false, follow: true, trip: trip.p });
  }
  /** Pindah wilayah aktif: bangun ulang peta, tempatkan karakter (di pintu bangunan `at` atau titik `pos`), hitung ulang aktor. */
  function enterRegion(id, { home = HOME_REGION, at = 'terminal', pos = null } = {}) {
    citySetRegion(id, home); route = []; moving = false; pending = null; goal = null; act = 0; dest.visible = false; dotGeo.setDrawRange(0, 0);
    buildLand(); spawnActors(); applyWx(); openK = 0;
    const d = BY_ID[at]?.door || BY_ID.home.door, p = pos && inWorld(pos.x, pos.z) && clearAt(pos.x, pos.z, 0.3) ? pos : d;
    player.position.set(p.x, 0, p.z); target.set(p.x, 0, p.z); trip.on = false; if (trip.g) trip.g.visible = false; root.visible = true; follow = true; return REGION.id;
  }
  function startTrip(fromId, toId, p = 0, mode = 'bus') { buildTrip(fromId, toId, mode); trip.from = fromId; trip.to = toId; trip.mode = mode; trip.p = p; trip.on = true; root.visible = false; trip.g.visible = true; target.set(p * trip.L + 6, 0, 0); follow = true; }
  function endTrip() { trip.on = false; if (trip.g) trip.g.visible = false; root.visible = true; }

  // ——— navigasi ———
  let route = [], pending = null, act = 0, moving = false, follow = true, routeLen = 0;
  const target = new THREE.Vector3(spawn.x, 0, spawn.z); let yaw = Math.PI / 4, yawT = yaw, zoom = 1, zoomT = 1;
  function setRoute(pts, end) {
    route = pts || []; moving = route.length > 0; dest.visible = moving && !!end; if (end) dest.position.set(end.x, 0.06, end.z);
    routeLen = 0; let px = player.position.x, pz = player.position.z; for (const p of route) { routeLen += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; }
    const pos = []; px = player.position.x; pz = player.position.z; for (const p of route) { const L = Math.hypot(p.x - px, p.z - pz), n = Math.max(1, Math.round(L / 0.7)); for (let s = 1; s <= n; s++) pos.push(lerp(px, p.x, s / n), 0.08, lerp(pz, p.z, s / n)); px = p.x; pz = p.z; }
    bestLen = routeLen; noProg = 0;
    dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); dotGeo.setDrawRange(0, pos.length / 3);
  }
  let goal = null, stuck = 0, tries = 0, replanning = false, wish = null, curStep = 0, okT = 0, bestLen = Infinity, noProg = 0;
  // Gerbang gerak: karakter tidur / sedang beraktivitas tidak boleh berjalan (alasan dari Core lewat moveGate).
  let gateT = 0;
  function blocked() { const r = moveGate(); if (r) { onBlocked?.(r); return true; } return false; }
  function walkTo(x, z) { if (blocked()) return false; pending = null; act = 0; goal = { x, z }; if (!replanning) tries = 0; const p = findPath(player.position.x, player.position.z, x, z); if (!p) { onNoRoute?.(); return false; } setRoute(p, p[p.length - 1] || { x, z }); follow = true; if (!replanning) audio.tap(); return true; }
  function replan() { if (!goal || ++tries > 8) { setRoute([]); pending = null; goal = null; onNoRoute?.(); return; } replanning = true; if (goal.id) goBuilding(goal.id); else walkTo(goal.x, goal.z); replanning = false; }
  function goBuilding(id) { const b = BY_ID[id]; if (!b?.door) return false; if (!replanning && blocked()) return false; pending = null; act = 0; goal = { id }; if (!replanning) tries = 0; const p = findPath(player.position.x, player.position.z, b.door.x, b.door.z); if (!p && Math.hypot(player.position.x - b.door.x, player.position.z - b.door.z) > 1.5) return false; pending = id; setRoute(p || [], b.door); follow = true; if (!p || !p.length) arrived(); return true; }
  function arrived() { if (!pending) return; const b = BY_ID[pending]; player.rotation.y = Math.atan2(b.cx - player.position.x, b.cz - player.position.z); act = 0.9; audio.door(); }

  // ——— input ———
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pts = new Map();
  let down = null, drag = false, pinch = null;
  const rect = () => canvas.getBoundingClientRect();
  // hasil ketukan dihitung saat jari MENYENTUH layar (kamera mengikuti karakter, jadi saat jari diangkat kamera sudah bergeser)
  function resolve(ev) {
    const r = rect(); ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    let best = null, bd = Infinity; const hit = new THREE.Vector3(); for (const e of boxes) if (ray.ray.intersectBox(e.box, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = e.b; } }
    // warga: dekat sinar (kapsul tinggi ±1 unit) dan lebih dekat dari bangunan → Kartu NPC
    let np = null, nd = Infinity; const q = new THREE.Vector3(); for (const a of peds) { if (!a.mesh.visible) continue; for (const yy of [0.35, 0.75]) { q.set(a.mesh.position.x, yy, a.mesh.position.z); const t0 = Math.max(0, q.clone().sub(ray.ray.origin).dot(ray.ray.direction)), dd = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t0).distanceTo(q); if (dd < 0.42 && t0 < nd && t0 < bd) { nd = t0; np = a; } } }
    if (np) return { npc: np };
    if (best) return { b: best }; const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? { p } : null;
  }
  function doTap(res) { if (!res) return; if (res.npc) { audio.ui?.(); onNpc?.({ seed: res.npc.seed, role: res.npc.role, region: REGION.id }); return; } if (res.b) { if (res.b.door) goBuilding(res.b.id); onBuilding?.(res.b, false); } else walkTo(res.p.x, res.p.z); }
  let downPick = null;
  canvas.addEventListener('pointerdown', e => { audio.unlock(); try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer sintetis / sudah lepas */ } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = { x: e.clientX, y: e.clientY }; drag = false; downPick = pts.size === 1 ? resolve(e) : null; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  canvas.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2 && pinch) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoomT = clamp(zoomT * Math.pow(d / pinch, opts.pinch), 0.45, 2.6); pinch = d; drag = true; return; }
    if (down && (drag || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8)) { drag = true; follow = false; const s = (2 * (16 / zoom)) / rect().height * opts.sens, cy = Math.cos(yaw), sy = Math.sin(yaw); target.x -= cy * dx * s; target.z += sy * dx * s; target.x -= sy * dy * s / Math.sin(PITCH); target.z -= cy * dy * s / Math.sin(PITCH); target.x = clamp(target.x, T.ox, T.ox + W); target.z = clamp(target.z, T.oz, T.oz + D); } });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; };
  canvas.addEventListener('pointerup', e => { if (!drag && down && pts.has(e.pointerId)) doTap(downPick || resolve(e)); downPick = null; up(e); down = null; }); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomT = clamp(zoomT * (1 - Math.sign(e.deltaY) * 0.1), 0.45, 2.6); }, { passive: false });
  function resize() { const w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); aspect = w / h; }
  let aspect = 1; new ResizeObserver(resize).observe(canvas); resize();

  // ——— loop ———
  const perf = { ms: 16, fps: 60, slow: 0, worst: 0 }; let t = 0, last = performance.now(), running = false, raf = 0, nightK = 0, frameN = 0;
  function skyAt(h) { const c = new THREE.Color(); let night = h < 4.5 || h >= 19.5;
    if (night) c.copy(SKY.night); else if (h < 7) c.copy(SKY.dawn).lerp(SKY.day, clamp((h - 5) / 2, 0, 1)); else if (h < 16.5) c.copy(SKY.day); else if (h < 18.5) c.copy(SKY.day).lerp(SKY.dusk, (h - 16.5) / 2); else c.copy(SKY.dusk).lerp(SKY.night, h - 18.5);
    if (h >= 4.5 && h < 5) c.copy(SKY.night).lerp(SKY.dawn, (h - 4.5) / 0.5);
    const dayF = h < 4.5 || h >= 19.5 ? 0 : h < 6 ? (h - 4.5) / 1.5 : h < 18 ? 1 : (19.5 - h) / 1.5; return { c, dayF: clamp(dayF, 0, 1) }; }
  const tmp = new THREE.Vector3();
  function moveActor(a, dt, isCar) { const A = a.a, B = a.b, dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1, qx = player.position.x - a.mesh.position.x, qz = player.position.z - a.mesh.position.z, yieldTo = (qx * dx + qz * dz) > 0 && Math.hypot(qx, qz) < (isCar ? 1.9 + a.r + a.hl : 1.0); let hold = yieldTo; if (yieldTo) { a.wait = (a.wait || 0) + dt; if (a.wait > 1.2) { a.go = 2; a.wait = 0; } } else a.wait = Math.max(0, (a.wait || 0) - dt); if ((a.go || 0) > 0) { a.go -= dt; hold = false; } // mengalah maksimal ±1,2 dtk agar tidak terjadi kebuntuan
    a.t += hold ? 0 : a.v * wxk.speed * (isCar ? trafficK.speed : 1) * dt / L; if (a.t >= 1) { a.t = 0; const prev = a.a; a.a = B; a.b = nextNode(B, prev, hash(a.seed, Math.floor(t * 3) + 1)); }
    const { ox, oz } = lane(a.a, a.b, isCar ? 0.5 : 1.1), x = lerp(a.a.x, a.b.x, a.t) + ox, z = lerp(a.a.z, a.b.z, a.t) + oz; a.mesh.position.set(x, 0, z); a.mesh.rotation.y = Math.atan2(a.b.x - a.a.x, a.b.z - a.a.z); }
  // tabrakan pemain vs NPC/kendaraan (lingkaran) + jaga tidak pernah masuk tile terhalang
  function collide(ox, oz) {
    const R = 0.28; let x = player.position.x, z = player.position.z;
    const push = a => {
      let cx = a.mesh.position.x, cz = a.mesh.position.z; // kapsul: titik terdekat pada ruas garis kendaraan
      if (a.hl) { const ux = a.b.x - a.a.x, uz = a.b.z - a.a.z, L = Math.hypot(ux, uz) || 1, t = Math.max(-a.hl, Math.min(a.hl, ((x - cx) * ux + (z - cz) * uz) / L)); cx += ux / L * t; cz += uz / L * t; }
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), m = R + a.r; if (d >= m) return;
      const rx = d > 1e-4 ? dx / d : 1, rz = d > 1e-4 ? dz / d : 0;
      // dorong keluar ke titik bebas terdekat di tepi kapsul: arah radial dulu, lalu ±45°, ±90°, ±135°, 180°
      let moved = false; for (const da of [0, 0.785, -0.785, 1.571, -1.571, 2.356, -2.356, 3.1416]) { const c = Math.cos(da), sn = Math.sin(da), ux = rx * c - rz * sn, uz = rx * sn + rz * c, px = cx + ux * m, pz = cz + uz * m; if (clearAt(px, pz, 0.2)) { x = px; z = pz; moved = true; break; } }
      if (!moved) { x = ox; z = oz; return; }
      if (wish) { // menyelip: arah tujuan dikurangi komponen yang menembus aktor (sisa = menyusuri kapsul); bila head-on, pilih sisi yang bebas
        let tx = wish.x - (wish.x * rx + wish.z * rz) * rx, tz = wish.z - (wish.x * rx + wish.z * rz) * rz; const tl = Math.hypot(tx, tz);
        const cand = tl > 0.25 ? [[tx / tl, tz / tl]] : [[-rz, rx], [rz, -rx]], k = curStep * 0.9;
        for (const [ux, uz] of cand) { const sx = x + ux * k, sz = z + uz * k; if (clearAt(sx, sz, 0.2)) { x = sx; z = sz; break; } }
      }
    };
    for (const a of peds) if (!a.hid) push(a); for (const a of cars) if (!a.hid) push(a);
    if (!clearAt(x, z, 0.15)) { x = ox; z = oz; } player.position.x = x; player.position.z = z;
  }
  let openK = 0;
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame); if (opts.power && now - lastDraw < 31) return; lastDraw = now; frameN++;
    const rawDt = (now - last) / 1000; last = now; const dt = Math.min(rawDt, 0.1); t += dt; perf.ms = lerp(perf.ms, rawDt * 1000, 0.1); perf.fps = 1000 / perf.ms; perf.worst = Math.max(perf.worst * 0.995, rawDt * 1000);
    if (perf.slow > 3 && pr > 0.75) { pr = Math.max(0.75, pr - 0.25); perf.slow = 0; resize(); } perf.slow = perf.ms > 40 ? perf.slow + dt : Math.max(0, perf.slow - dt);
    const hour = hourFn(); let speed = 0;
    if (trip.on) { tripFrame(dt, hour); return; }
    // jalan berhenti bila karakter tertidur / mulai beraktivitas di tengah perjalanan (dicek tiap ±0,4 dtk)
    if (moving && (gateT -= dt) <= 0) { gateT = 0.4; if (blocked()) { moving = false; dest.visible = false; setRoute([]); goal = null; pending = null; act = 0; speed = 0; } }
    if (herd.length) updateHerd(t);
    if (act > 0) { act -= dt; animateHuman(player, t, 0, 1); if (act <= 0) { const id = pending; pending = null; if (id && BY_ID[id]) onBuilding?.(BY_ID[id], true); } }
    else if (moving) { const p = route[0], ox = player.position.x, oz = player.position.z, dx = p.x - player.position.x, dz = p.z - player.position.z, d = Math.hypot(dx, dz), step = 3.6 * dt * Math.max(0.3, Math.min(1, speedFn())); speed = 1; wish = d > 1e-6 ? { x: dx / d, z: dz / d } : null; curStep = step;
      if (d <= step) { player.position.x = p.x; player.position.z = p.z; route.shift(); if (!route.length) { moving = false; dest.visible = false; setRoute([]); arrived(); } } else { player.position.x += dx / d * step; player.position.z += dz / d * step; player.rotation.y = Math.atan2(dx, dz); }
      collide(ox, oz); { const mv = Math.hypot(player.position.x - ox, player.position.z - oz); stuck = moving && mv < step * 0.3 ? stuck + dt : 0; okT = mv >= step * 0.6 ? okT + dt : 0; if (okT > 1.5) { tries = 0; okT = 0; } if (stuck > 0.7) { stuck = 0; replan(); } }
      if (moving) { routeLen = 0; let px = player.position.x, pz = player.position.z; for (const q of route) { routeLen += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; } }
      if (moving) { if (routeLen < bestLen - 0.4) { bestLen = routeLen; noProg = 0; } else if ((noProg += dt) > 3) { noProg = 0; replan(); } } // pengawas kemajuan: tidak maju 3 dtk → hitung ulang rute
      animateHuman(player, t, speed); }
    else animateHuman(player, t, 0);
    if (!moving) { wish = null; collide(player.position.x, player.position.z); } // diam pun tidak boleh ditembus NPC/kendaraan
    const near = dyn.npc && Math.hypot(player.position.x - BY_ID.warung.cx, player.position.z - BY_ID.warung.cz) < 7; if (dyn.npc) animateHuman(dyn.npc, t, 0, near ? 1 : 0);
    for (const p of peds) { if (p.hid) continue; moveActor(p, dt, false); animateHuman(p.mesh, t, 1); } for (const c of cars) { if (c.hid) continue; moveActor(c, dt, true); }
    ring.scale.setScalar((1 + Math.sin(t * 4) * 0.06) / 0.62); dest.scale.setScalar(1 + Math.sin(t * 6) * 0.12);
    // objek bergerak
    const wopen = isOpen(BY_ID.warung, hour) ? 1 : 0; openK += (wopen - openK) * Math.min(1, dt * 4); if (dyn.shutter) { const k = Math.max(0.05, 1 - openK); dyn.shutter.scale.y = 1.3 * k; dyn.shutter.position.y = 2.3 - 0.65 * k; }
    if (dyn.awning) dyn.awning.rotation.x = -0.1 - 0.25 * openK; if (dyn.flag) dyn.flag.rotation.y = Math.sin(t * 3) * 0.35; if (dyn.hand) dyn.hand.rotation.z = -((hour % 1) * 2 * Math.PI); if (dyn.ticker) dyn.ticker.material.color.setHex(Math.sin(t * 2) > 0 ? 0x4ade80 : 0xf87171);
    // kamera
    if (follow) { target.x = lerp(target.x, player.position.x, 1 - Math.pow(0.003, dt)); target.z = lerp(target.z, player.position.z, 1 - Math.pow(0.003, dt)); }
    yaw = lerp(yaw, yawT, 1 - Math.pow(0.0005, dt)); zoom = lerp(zoom, zoomT, 1 - Math.pow(0.0008, dt)); const H = 16 / zoom;
    cam.left = -H * aspect; cam.right = H * aspect; cam.top = H; cam.bottom = -H; cam.updateProjectionMatrix();
    cam.position.set(target.x + Math.sin(yaw) * Math.cos(PITCH) * DIST, Math.sin(PITCH) * DIST, target.z + Math.cos(yaw) * Math.cos(PITCH) * DIST); cam.lookAt(target);
    // siang/malam
    const { c, dayF } = skyAt(hour); scene.background = c; hemi.intensity = Math.PI * (0.28 + 0.36 * dayF); sun.intensity = Math.PI * (0.06 + 0.50 * dayF); sun.color.setHex(dayF < 0.5 ? 0x8fa6ff : 0xfff1d0); nightK = lerp(nightK, 1 - dayF, 0.05);
    winMat.emissive.setRGB(1 * nightK, 0.82 * nightK, 0.45 * nightK); winMat.color.setHex(nightK > 0.5 ? 0xffe9a8 : 0xbfe3f2); lampMat.color.setHex(nightK > 0.5 ? 0xffe39a : 0x9aa3ad);
    // suara: langkah menurut permukaan, kendaraan (jarak/jenis/pan layar), pasar & mesin menurut jarak bangunan
    if (moving) { stepAcc += speed * 3.6 * dt; if (stepAcc > 0.85) { stepAcc = 0; audio.step(isRoad(Math.floor(player.position.x), Math.floor(player.position.z)) ? 'hard' : 'soft'); } } else stepAcc = 0.6;
    { const px = player.position.x, pz = player.position.z, dd = id => { const b = BY_ID[id]; return b ? Math.hypot(b.cx - px, b.cz - pz) : 99; };
      audio.update({ dt, dayF, market: Math.min(dd('warung'), dd('minimarket'), dd('umkm'), dd('bursa'), dd('hub')), machine: Math.min(dd('spbu'), dd('terminal')),
        vehicles: cars.filter(c => !c.hid).map(c => { const q = c.mesh.position; tmp.set(q.x, 0, q.z).project(cam); return { kind: c.kind, v: c.v, d: Math.hypot(q.x - px, q.z - pz), pan: tmp.x * 0.9 }; }) }); }
    // jarak render & bayangan (pengaturan)
    if (opts.drawDist) for (const o of [...peds, ...cars]) o.mesh.visible = !o.hid && Math.hypot(o.mesh.position.x - player.position.x, o.mesh.position.z - player.position.z) < opts.drawDist;
    renderer.render(scene, cam); if (frameN % 2 === 0) onFrame?.({ yaw, zoom, hour, route: routeLen, moving, follow });
  }
  const api = {
    start(fn) { if (fn) hourFn = fn; if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }, stop() { running = false; cancelAnimationFrame(raf); },
    get destination() { return dest.visible ? { x: dest.position.x, z: dest.position.z } : null; }, get route() { return route.map(q => ({ x: q.x, z: q.z })); }, get actors() { return { peds, cars }; }, get scene() { return scene; }, audio,
    get options() { return { ...opts }; },
    /** Pengaturan tampilan/kontrol (hanya presentasi): sens (geser kamera), pinch (zoom), drawDist (0 = tak terbatas), shadows, power (hemat baterai: 30 fps, resolusi 1×). */
    setOptions(p = {}) {
      if ('sens' in p) opts.sens = clamp(+p.sens || 1, 0.4, 2.5); if ('pinch' in p) opts.pinch = clamp(+p.pinch || 1, 0.4, 2.5); if ('drawDist' in p) { opts.drawDist = Math.max(0, +p.drawDist || 0); if (!opts.drawDist) for (const o of [...peds, ...cars]) o.mesh.visible = true; }
      if ('shadows' in p) { opts.shadows = !!p.shadows; player.traverse(o => { if (o.userData.isShadow) o.visible = opts.shadows; }); for (const o of peds) o.mesh.traverse(q => { if (q.userData.isShadow) q.visible = opts.shadows; }); }
      if ('power' in p) { opts.power = !!p.power; pr = opts.power ? Math.min(pr, 1) : Math.min(window.devicePixelRatio || 1, PRESETS[preset].pr); resize(); }
    }, get qa() { return { goal, tries, stuck, act, moving, pending }; }, // status internal untuk tes
    enterRegion, startTrip, endTrip, setTripProgress(p) { trip.p = clamp(+p || 0, 0, 1); }, get trip() { return { on: trip.on, p: trip.p, from: trip.from, to: trip.to }; }, get region() { return REGION.id; },
    goBuilding, walkTo, rotate(d = 1) { yawT += d * Math.PI / 2; }, zoomBy(k) { zoomT = clamp(zoomT * k, 0.45, 2.6); }, recenter() { follow = true; }, get follow() { return follow; },
    setQuality(q) { if (!PRESETS[q]) return; preset = q; pr = Math.min(window.devicePixelRatio || 1, PRESETS[q].pr); resize(); spawnActors(); applyWx(); }, setTraffic(idx) { idx = clamp(+idx || 0, 0, 1); trafficK = { idx, frac: clamp(0.3 + 0.9 * idx, 0.3, 1), speed: clamp(1.15 - 0.6 * idx, 0.5, 1.1) }; applyTraffic(); }, get traffic() { return { ...trafficK, shown: cars.filter(c => !c.hid).length, total: cars.length }; }, setWeather(w) { wxk = { speed: w?.rain ? (w.heavy ? 0.7 : 0.85) : 1, shelter: w?.rain ? (w.heavy ? 0.5 : 0.25) : 0 }; applyWx(); }, get quality() { return preset; },
    project(x, y, z) { tmp.set(x, y, z).project(cam); const r = rect(); return { x: (tmp.x * 0.5 + 0.5) * r.width, y: (-tmp.y * 0.5 + 0.5) * r.height, visible: tmp.z < 1 && tmp.z > -1 }; },
    player, camera: cam, canvas, scene, BUILDINGS, target, get zoom() { return zoom; }, get aspect() { return aspect; }, get yaw() { return yaw; }, get routeLength() { return routeLen; },
    stats() { const i = renderer.info; return { fps: Math.round(perf.fps), ms: +perf.ms.toFixed(1), worstMs: +perf.worst.toFixed(1), drawCalls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, pixelRatio: pr, preset, peds: peds.length, pedsOut: peds.filter(q => !q.hid).length, cars: cars.length }; },
    setParked, setHerds, get parked() { return parked.map(p => ({ id: p.id, x: p.mesh.position.x, z: p.mesh.position.z })); }, get herd() { return herd.map(h => ({ sp: h.sp, x: h.mesh.position.x, z: h.mesh.position.z })); },
    /** Ganti seragam/rupa pemain (mis. pekerjaan). role: id peran dari roleForJob; over: opsi tampilan (usia, gender, rambut…). Pose/posisi tetap. */
    setPlayerLook(role = 'warga', over = {}) {
      const next = { ...playerOver, ...over }, key = JSON.stringify([role, next]); if (player.userData.lookKey === key) return player.userData.role; // tak berubah → tidak membangun ulang
      playerOver = next; const n = makePerson(role, 1, playerOver), expr = player.userData.expr;
      for (const c of [...player.children]) player.remove(c); for (const c of [...n.children]) player.add(c);
      player.userData = { ...n.userData, lookKey: key }; if (expr) player.userData.setExpression?.(expr); if (!opts.shadows) player.traverse(o => { if (o.userData.isShadow) o.visible = false; });
      return player.userData.role;
    },
    setPlayerExpr(e) { player.userData.setExpression?.(e); return player.userData.expr; },
    /** fn(seed) → {role, age, female, expr} | null. Warga yang dipetakan ke kontak dibangun ulang di tempat yang sama (posisi/arah/skala/visibilitas dipertahankan); respawn (wilayah/kualitas) ikut memakai fn. */
    setResidentLooks(fn) { lookFn = typeof fn === 'function' ? fn : () => null; let n = 0; for (const p of peds) { const lk = lookFn(p.seed); if (!lk) continue; const old = p.mesh, m = buildPed(p.seed, p.role); m.position.copy(old.position); m.rotation.copy(old.rotation); m.scale.copy(old.scale); m.visible = old.visible; root.remove(old); root.add(m); if (!opts.shadows) m.traverse(q => { if (q.userData.isShadow) q.visible = false; }); p.mesh = m; p.role = lk.role || p.role; p.look = lk; n++; } return n; },
    get residents() { return peds.map(p => ({ seed: p.seed, role: p.role, age: p.mesh.userData.age, style: p.mesh.userData.style, expr: p.mesh.userData.expr })); },
    dispose() { this.stop(); renderer.dispose(); },
  };
  return api;
}
