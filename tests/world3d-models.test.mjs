// Tes model 3D: pemetaan pekerjaan → peran (murni), hewan (13 id = katalog, ukuran nyata, wajah sapi), motor (pengendara DUDUK menempel di jok/setang/pijakan, tekstur), kendaraan (20 id = katalog).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} }; globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' }; globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
const { roleForJob, JOB_ROLE_IDS, contactFemale, residentContact, lookOfContact, moodExpr } = await import(pub + '/assets/js/world3d/look.js');
const { ANIMALS } = await import(pub + '/assets/js/data/farm-catalog.js'); const { VEHICLES } = await import(pub + '/assets/js/engine/vehicle.js');
let n = 0; const ok = m => { n++; console.log('ok', m); };
// ——— bagian 1: pekerjaan → peran, kontak → rupa, mood → ekspresi
for (const [t, r] of [['Kurir paket', 'kurir'], ['Kasir minimarket', 'pelayan'], ['Barista', 'pelayan'], ['Developer', 'developer'], ['Dokter umum', 'dokter'], ['Perawat', 'perawat'], ['Guru SD', 'guru'], ['Petani', 'petani'], ['Nelayan', 'petani'], ['Sopir truk', 'sopir'], ['Teknisi', 'teknisi'], ['Operator pabrik', 'pabrik'], ['Penjahit', 'penjahit'], ['Polisi', 'polisi'], ['Pemadam kebakaran', 'pemadam'], ['Koki', 'koki'], ['Admin kantor', 'pegawai'], ['Pelajar', 'pelajar'], ['Pedagang', 'pedagang'], ['Buruh angkut', 'buruh'], [undefined, 'warga'], ['xyz', 'warga']]) assert.equal(roleForJob(t), r, `${t} → ${r}`);
assert.ok(JOB_ROLE_IDS.length >= 15 && JOB_ROLE_IDS.includes("kurir") && JOB_ROLE_IDS.includes("dokter")); ok('roleForJob: judul pekerjaan pemain & NPC → peran visual, tak dikenal → warga');
assert.equal(contactFemale({ kind: 'ibu' }), true); assert.equal(contactFemale({ name: 'Pak Budi' }), false); assert.equal(contactFemale({ id: 'c7', name: 'Sari' }), contactFemale({ id: 'c7', name: 'Sari' }));
const cs = [{ id: 'a', alive: true }, { id: 'b', alive: false }, { id: 'c', alive: true }]; assert.equal(residentContact(1, cs), null); assert.equal(residentContact(3, cs).id, 'c'); assert.equal(residentContact(0, []), null);
const lo = lookOfContact({ job: 'Guru SD', age: 40, kind: 'ibu' }); assert.deepEqual(lo, { role: 'guru', age: 'dewasa', female: true }); ok('kontak relasi → rupa warga (peran, usia, gender turunan), warga ke-3 saja yang dikenal');
assert.equal(moodExpr(90, 10), 'senang'); assert.equal(moodExpr(10, 10), 'sedih'); assert.equal(moodExpr(50, 90), 'marah'); assert.equal(moodExpr(30, 70), 'kaget'); assert.equal(moodExpr(55, 20), 'netral'); ok('mood/stres → ekspresi');
// ——— data: id model = id katalog
const { ANIMAL_IDS } = await import(pub + '/assets/js/world3d/animals.js');
assert.deepEqual([...ANIMAL_IDS].sort(), Object.keys(ANIMALS).sort()); ok('13 model hewan = 13 id katalog farm (10 hewan + 3 ikan/udang)');
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI bagian browser: Playwright tidak ada'); console.log(`${n} tes lulus (tanpa browser)`); process.exit(0); } }
const HARNESS = `<!doctype html><meta charset=utf-8><body><script type=module>
import * as THREE from '/assets/vendor/three/three.module.min.js';
import { makeAnimal, animateAnimal, ANIMAL_IDS, ANIMAL_UNITS, ANIMAL_SIZE } from '/assets/js/world3d/animals.js';
import { makeOwned, OWNED_IDS, OWNED, makeVehicle } from '/assets/js/world3d/vehicles.js';
window.T = { THREE, makeAnimal, animateAnimal, ANIMAL_IDS, ANIMAL_UNITS, ANIMAL_SIZE, makeOwned, OWNED_IDS, OWNED, makeVehicle }; window.READY = 1;
</script>`;
const mime = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/__h.html') { s.setHeader('content-type', 'text/html'); return s.end(HARNESS); } const f = path.join(pub, u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
try {
  await pg.goto(`http://localhost:${port}/__h.html`); await pg.waitForFunction(() => window.READY, null, { timeout: 30000 });
  const R = await pg.evaluate(() => {
    const { THREE, makeAnimal, animateAnimal, ANIMAL_IDS, ANIMAL_UNITS, ANIMAL_SIZE, makeOwned, OWNED_IDS, OWNED, makeVehicle } = window.T, out = {};
    const bb = o => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };
    out.animals = ANIMAL_IDS.map(id => { const a = makeAnimal(id), bx = bb(a), ax = ANIMAL_SIZE[id].axis, len = ax === 'x' ? bx.max.x - bx.min.x : bx.max.z - bx.min.z; return { id, len, want: ANIMAL_UNITS(id), minY: bx.min.y, hover: a.userData.hover, ex: ANIMAL_SIZE[id].exaggerated || 0 }; });
    const cow = makeAnimal('sapi'), parts = {}; cow.userData.rig.head.traverse(o => { const p = o.userData.part; if (p) parts[p] = (parts[p] || 0) + 1; }); out.cowParts = parts; out.cowHeadKids = cow.userData.rig.head.children.length;
    const eyes = []; cow.userData.rig.head.traverse(o => { if (o.userData.part === 'mata') eyes.push(o); }); cow.updateMatrixWorld(true); const hb = new THREE.Box3().setFromObject(cow.userData.rig.head); out.eyeOutside = eyes.every(e => { const p = new THREE.Vector3(); e.getWorldPosition(p); return p.x < hb.max.x && p.x > hb.min.x; });
    const an = makeAnimal('kucing'); animateAnimal(an, 0.4, 1); animateAnimal(an, 1.2, 1); out.animOk = Array.isArray(an.userData.rig.legs) && an.userData.rig.legs.length === 4;
    out.veh = OWNED_IDS.map(id => { const v = makeOwned(id), bx = bb(v); const r = { id, cls: OWNED[id].cls, minY: bx.min.y, len: bx.max.z - bx.min.z, wid: bx.max.x - bx.min.x, hgt: bx.max.y }; if (OWNED[id].cls === 'motor') {
      const s = v.userData.seat, u = v.userData.rider.userData, p = new THREE.Vector3(); r.wheels = (v.userData.wheels || []).length; r.hasRider = !!v.userData.rider; r.seat = !!s;
      if (s) { v.updateMatrixWorld(true); const gap = (x, y, z, side, i) => { const q = new THREE.Vector3(side * x, y, z); return q; };
        r.hand = [u.armL, u.armR].map((a, i) => { a.children[1].getWorldPosition(p); return p.distanceTo(new THREE.Vector3((i ? 1 : -1) * s.grip[2], s.grip[0], s.grip[1])); });
        r.foot = [u.legL, u.legR].map((l, i) => { l.children[1].getWorldPosition(p); return p.distanceTo(new THREE.Vector3((i ? 1 : -1) * s.peg[2], s.peg[0] + 0.02, s.peg[1])); });
        const rb = bb(v.userData.rider); r.riderBot = rb.min.y; r.hipY = s.hip[0]; r.riderTop = rb.max.y; }
      let tex = 0, mats = new Set(); v.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); }); mats.forEach(m => { if (m.map) tex++; }); r.tex = tex; } return r; });
    out.legacy = ['bike', 'car', 'bus'].map(k => { const v = makeVehicle(k); return { k, rider: !!v.userData.rider }; });
    return out;
  });
  for (const a of R.animals) { const tol = a.id === 'udang' || a.id === 'lebah' || a.id === 'kupu' ? 0.35 : 0.2; assert.ok(Math.abs(a.len - a.want) / a.want < tol, `${a.id}: panjang ${a.len.toFixed(3)} vs ${a.want.toFixed(3)}`); if (!a.hover) assert.ok(Math.abs(a.minY) < 0.02, `${a.id} menapak (${a.minY})`); }
  const L = id => R.animals.find(a => a.id === id).len; assert.ok(L('sapi') > L('babi') && L('babi') > L('kambing') && L('kambing') > L('kucing') && L('kucing') > L('ayam')); assert.ok(L('lebah') < L('kucing') && L('lele') > L('nila') && L('nila') > L('udang')); ok('13 hewan: ukuran mengikuti meter nyata ÷ 1,36 (serangga/udang ditandai diperbesar), urutan ukuran masuk akal, menapak tanah');
  assert.ok(R.animals.filter(a => a.ex).map(a => a.id).sort().join() === 'kupu,lebah,udang'); ok('hanya lebah, kupu-kupu, udang yang diperbesar');
  assert.equal(R.cowParts.mata, 2); assert.equal(R.cowParts.telinga, 2); assert.equal(R.cowParts.tanduk, 2); assert.equal(R.cowParts.hidung, 2); assert.equal(R.cowParts.moncong, 1); assert.equal(R.cowParts.mulut, 1); assert.ok(R.cowHeadKids >= 18); assert.ok(R.eyeOutside); ok('sapi punya struktur wajah: 2 mata, 2 telinga, 2 tanduk, moncong, 2 lubang hidung, mulut');
  assert.ok(R.animOk); ok('animasi hewan berjalan');
  assert.deepEqual(R.veh.map(v => v.id).sort(), Object.keys(VEHICLES).sort()); ok('20 model kendaraan = 20 id katalog engine/vehicle.js');
  for (const v of R.veh) { assert.ok(Math.abs(v.minY) < 0.03, `${v.id} menapak (${v.minY})`); assert.ok(v.len > 0.9 && v.len < 3.2, `${v.id} panjang ${v.len}`); } ok('semua kendaraan menapak tanah dan berukuran wajar');
  const mot = R.veh.filter(v => v.cls === 'motor'); assert.equal(mot.length, 10);
  for (const v of mot) { assert.equal(v.wheels, 2); assert.ok(v.hasRider && v.seat, v.id); for (const d of v.hand) assert.ok(d < 0.04, `${v.id} tangan menyentuh setang (${d.toFixed(3)})`); for (const d of v.foot) assert.ok(d < 0.06, `${v.id} kaki menapak pijakan (${d.toFixed(3)})`); assert.ok(v.riderBot >= -0.02, `${v.id} pengendara tidak menembus tanah`); assert.ok(v.riderTop < 1.7, `${v.id} tinggi pengendara wajar ${v.riderTop}`); assert.ok(v.hipY > 0.4 && v.hipY < 0.95); }
  ok('10 motor: pengendara duduk — tangan tepat di setang, kaki tepat di pijakan, tidak melayang/menembus tanah');
  assert.ok(mot.every(v => v.tex >= 4), 'bahan bertekstur (ban, pelek, jok, kilap cat): ' + mot.map(v => v.tex)); ok('semua motor memakai bahan bertekstur prosedural (tapak ban, pelek, jok, kilap cat)');
  assert.ok(R.legacy.find(x => x.k === 'bike').rider && !R.legacy.find(x => x.k === 'car').rider); ok('motor ambient kota memakai model & pengendara baru');
  assert.deepEqual(errs, [], errs.join('\n')); ok('tanpa galat JS');
} finally { await b.close(); srv.close(); }
console.log(`${n} tes lulus`); process.exit(0);
