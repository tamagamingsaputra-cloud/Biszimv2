// Tes karakter CHIBI (V7 §07/§25; keputusan pemilik 29 Nov: seluruh karakter bergaya chibi).
// Bagian 1 murni (look.js, tanpa browser). Bagian 2 browser (Playwright + three.js): proporsi, tinggi aman untuk rig, usia, ekspresi, rambut/hijab, aksesori, semua peran.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { ageBand, lookFor, AGE_BANDS } from '../public/assets/js/world3d/look.js';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
let n = 0; const ok = m => { n++; console.log('ok', m); };
// ——— bagian 1: pemetaan profil → rupa (murni)
assert.deepEqual(AGE_BANDS.map(b => b[0]), ['anak', 'remaja', 'dewasamuda', 'dewasa', 'lansia']);
for (const [y, b] of [[6, 'anak'], [12, 'anak'], [13, 'remaja'], [19, 'remaja'], [20, 'dewasamuda'], [35, 'dewasamuda'], [36, 'dewasa'], [50, 'dewasa'], [51, 'lansia'], [90, 'lansia']]) assert.equal(ageBand(y), b, `umur ${y}`);
assert.equal(ageBand(undefined), 'dewasamuda'); assert.equal(ageBand(NaN), 'dewasamuda'); ok('umur → pita usia V7 (Anak 6–12, Remaja 13–19, Dewasa muda 20–35, Dewasa 36–50, Lansia >50), nilai rusak aman');
const lp = lookFor({ gender: 'P', age: 15 }), ll = lookFor({ gender: 'L', age: 70 });
assert.equal(lp.female, true); assert.equal(lp.age, 'remaja'); assert.equal(lp.hijab, null, 'hijab tidak diasumsikan'); assert.equal(lookFor({ gender: 'P', hijab: true }).hijab != null, true); assert.equal(lookFor({ gender: 'L', hijab: true }).hijab, null);
assert.equal(ll.female, false); assert.equal(ll.age, 'lansia'); assert.equal(ll.hairStyle, 'botak'); assert.ok(ll.hair); assert.equal(lookFor({ gender: 'P', glasses: true, headphones: true }).glasses != null, true); assert.equal(lookFor().age, 'dewasamuda'); ok('lookFor: gender/umur/hijab hanya bila dipilih/aksesori');
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI bagian browser: Playwright tidak terpasang'); console.log(`\n${n} tes lulus`); process.exit(0); } }
const HARNESS = `<!doctype html><meta charset=utf-8><body><script type=module>
import * as THREE from '/assets/vendor/three/three.module.min.js';
import { makePerson, ROLE_LIST } from '/assets/js/world3d/people.js';
import { makeHuman, AGES, EXPRESSIONS, HAIR_STYLES, animateHuman, addGlasses, addHeadphones, addCap, addBackpack, addTote, addWatch, addPhone, addSkateboard } from '/assets/js/world3d/builders.js';
window.T = { THREE, makePerson, ROLE_LIST, makeHuman, AGES, EXPRESSIONS, HAIR_STYLES, animateHuman, acc: { addGlasses, addHeadphones, addCap, addBackpack, addTote, addWatch, addPhone, addSkateboard } }; window.READY = 1;</script>`;
const mime = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/__h.html') { s.setHeader('content-type', 'text/html'); return s.end(HARNESS); } const f = path.join(pub, u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
try {
  await pg.goto(`http://localhost:${port}/__h.html`); await pg.waitForFunction(() => window.READY, null, { timeout: 30000 });
  const R = await pg.evaluate(() => {
    const { THREE, makePerson, ROLE_LIST, makeHuman, AGES, EXPRESSIONS, HAIR_STYLES, animateHuman, acc } = window.T, out = {};
    const box = o => { o.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(o); return { h: bx.max.y - bx.min.y, w: bx.max.x - bx.min.x, top: bx.max.y, bot: bx.min.y }; };
    const headBox = g => { const hd = g.userData.head, bx = new THREE.Box3(); hd.children.slice(0, 1).forEach(c => bx.expandByObject(c)); g.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(hd.children[0]); return b2.max.y - b2.min.y; };
    const base = makeHuman({}), bb = box(base); out.base = { ...bb, head: headBox(base) };
    out.ages = {}; for (const a of Object.keys(AGES)) { const g = makeHuman({ age: a }); out.ages[a] = { ...box(g), head: headBox(g) }; }
    out.roles = ROLE_LIST.map(r => { const sizes = []; for (let s = 0; s < 40; s++) { const g = makePerson(r, s * 7 + 1); const bx = box(g); sizes.push([bx.h, bx.bot, g.userData.head ? headBox(g) : 0]); } return { r, minH: Math.min(...sizes.map(x => x[0])), maxH: Math.max(...sizes.map(x => x[0])), minBot: Math.min(...sizes.map(x => x[1])), headRatio: Math.min(...sizes.map(x => x[2] / x[0])) }; });
    const ex = {}; for (const e of EXPRESSIONS) { const g = makeHuman({ expr: e }); const u = g.userData; ex[e] = { mouth: u.mouth.children.map(c => c.visible), brow: u.brows.map(x => +x.rotation.z.toFixed(2)), browY: +u.brows[0].position.y.toFixed(3), eyeY: +u.eyes[0].scale.y.toFixed(2), expr: u.expr }; } out.expr = ex;
    const g0 = makeHuman({}); g0.userData.setExpression('xyz'); out.badExpr = g0.userData.expr;
    const cnt = o => { let c = 0; o.traverse(() => c++); return c; }, c0 = cnt(makeHuman({ female: true, hairStyle: 'botak' })); out.hair = {}; for (const st of HAIR_STYLES) out.hair[st] = cnt(makeHuman({ female: true, hairStyle: st })) - c0; out.hijab = cnt(makeHuman({ female: true, hijab: 0xe11d48 })) - c0;
    out.acc = {}; for (const [k, f] of Object.entries(acc)) { const g = makeHuman({}), n0 = cnt(g); f(g); out.acc[k] = cnt(g) - n0; const bx = box(g); out.acc[k + 'H'] = bx.h; }
    const wk = makeHuman({}), u = wk.userData; animateHuman(wk, 1.3, 1, 0); out.walk = { legs: Math.abs(u.legL.rotation.x) > 0.05 && Math.abs(u.legR.rotation.x) > 0.05, arms: Math.abs(u.armL.rotation.x) > 0.05 }; animateHuman(wk, 1.3, 0, 1); out.wave = u.armR.rotation.x < -1.5;
    const diff = a => JSON.stringify(a); const sigs = new Set(); for (let s = 0; s < 30; s++) { const g = makePerson('warga', s * 13 + 2); sigs.add(diff([g.userData.age, g.userData.style, g.userData.expr])); } out.wargaVariants = sigs.size;
    const flats = []; for (let s = 0; s < 40; s++) { const g = makePerson('pelajarPutri', s * 3 + 1); flats.push(g.userData.style); } out.pelHijab = flats.filter(x => x === 'hijab').length;
    const lan = makePerson('lansia', 4); out.lansia = lan.userData.age; const tr = makeHuman({ age: 'lansia' }); out.stoop = tr.userData.head.rotation.x;
    return out; });
  const H = R.base.h; assert.ok(H > 1.7 && H < 2.0, 'tinggi dasar ' + H); assert.ok(R.base.head / H > 0.38 && R.base.head / H < 0.5, 'rasio kepala chibi ' + R.base.head / H); ok(`proporsi chibi: kepala ${(R.base.head / H * 100).toFixed(0)}% tinggi (≈2,5 kepala), tinggi total ${H.toFixed(2)} (aman bagi radius tabrak/pick yang ada)`);
  const A = R.ages; assert.ok(A.anak.h < A.remaja.h && A.remaja.h < A.dewasamuda.h && A.dewasamuda.h < A.dewasa.h, 'urutan tinggi per usia'); assert.ok(A.anak.head / A.anak.h > A.dewasa.head / A.dewasa.h, 'anak: kepala relatif lebih besar'); for (const [k, a] of Object.entries(A)) assert.ok(a.h > 1.3 && a.h < 2.05 && Math.abs(a.bot) < 0.05, 'tinggi aman/menapak tanah ' + k + JSON.stringify(a)); ok('5 kelompok usia: anak lebih pendek berkepala relatif lebih besar, semua menapak tanah dan dalam batas rig');
  assert.equal(R.roles.length, 22); for (const r of R.roles) { assert.ok(r.minH > 1.4 && r.maxH < 2.6, `${r.r}: ${r.minH}-${r.maxH}`); assert.ok(Math.abs(r.minBot) < 0.06, r.r + ' menapak'); assert.ok(r.headRatio > 0.2, r.r + ' rasio kepala ' + r.headRatio); } ok('22 peran (12 awal + 10 profesi baru) × 40 seed: tinggi aman, menapak tanah, kepala besar (topi/helm dihitung terpisah)');
  assert.deepEqual(Object.keys(R.expr), ['netral', 'senang', 'sedih', 'marah', 'kaget']); const E = R.expr; assert.notDeepEqual(E.senang.mouth, E.netral.mouth); assert.notDeepEqual(E.sedih.brow, E.marah.brow); assert.ok(E.kaget.browY > E.netral.browY); assert.ok(E.senang.eyeY < E.netral.eyeY); assert.equal(R.badExpr, 'netral'); ok('4 ekspresi wajah (+netral): mulut, alis, mata berubah; nilai tak dikenal → netral');
  assert.equal(R.hair.botak, 0); assert.ok(R.hair.pendek > 0 && R.hair.panjang > R.hair.pendek && R.hair.keriting > R.hair.pendek && R.hijab > 0); for (const k of Object.keys(R.hair)) assert.ok(Number.isFinite(R.hair[k])); ok('rambut modular (pendek/lurus/panjang/keriting/ikal/botak) dan hijab membangun bentuk berbeda');
  for (const k of ['addGlasses', 'addHeadphones', 'addCap', 'addBackpack', 'addTote', 'addWatch', 'addPhone', 'addSkateboard']) { assert.ok(R.acc[k] > 0, k); assert.ok(R.acc[k + 'H'] < 2.1, k + ' tinggi'); } ok('8 aksesori modular (kacamata, headphone, topi, ransel, tote, jam, ponsel, skateboard) menempel tanpa merusak tinggi');
  assert.ok(R.walk.legs && R.walk.arms && R.wave); ok('rig animasi jalan & lambai lama tetap bekerja pada model chibi');
  assert.ok(R.wargaVariants >= 6, 'variasi warga ' + R.wargaVariants); assert.ok(R.pelHijab > 5 && R.pelHijab < 35, 'hijab pelajar putri ' + R.pelHijab); assert.equal(R.lansia, 'lansia'); assert.ok(R.stoop > 0.1); ok('identitas NPC beda lewat usia/rambut/ekspresi/hijab (bukan sekadar recolor); lansia membungkuk');
  assert.deepEqual(errs, [], errs.join('|'));
} finally { await b.close(); srv.close(); }
console.log(`\n${n} tes lulus`); process.exit(0);
