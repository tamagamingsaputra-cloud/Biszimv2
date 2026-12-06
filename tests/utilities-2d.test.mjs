// Tes browser 2D: halaman Utilitas & Jalan (tagihan, status layanan, kondisi jalan, lapor jalan rusak).
// Stub API minimal; dilewati bila Playwright tidak ada.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const IDENT = createRequire(import.meta.url)('../server/identity-rules.cjs');
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak tersedia'); process.exit(0); } }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PST = { ok: true, charId: 'c1', game: null, edu: { highest: 'Tidak ada', status: 'not-enrolled', wallet: 0, bills: [], reports: [], history: [] }, family: { menengah: { label: 'Menengah', allowance: 0 } }, profile: { name: 'Tes Warga', nickname: 'Tes', seed: 7, birthDate: '2000-07-14', gender: 'L', city: 'Tanjung Asri', province: 'Pesisir Timur', family: 'menengah' } }; // "server" stub: PATCH memakai aturan server asli
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.setHeader('content-type', 'application/json'); const J = o => s.end(JSON.stringify(o));
    const ST = PST;  const _unused = { ok: true, charId: 'c1', game: null, edu: { highest: 'Tidak ada', status: 'not-enrolled', wallet: 0, bills: [], reports: [], history: [] }, family: { menengah: { label: 'Menengah', allowance: 0 } }, profile: { name: 'Tes Warga', nickname: 'Tes', seed: 7, birthDate: '2000-07-14', gender: 'L', city: 'Tanjung Asri', province: 'Pesisir Timur', family: 'menengah' } };
    if (u === '/api/state' || u === '/api/edu/advance') return J(ST);
    if (u === '/api/shop/grants') return J({ ok: true, grants: [] });
    if (u === '/api/shop/summary') return J({ ok: true, arrived: [], ready: [], inDelivery: [], processing: [] });
    if (u === '/api/fin/state' || u === '/api/fin/advance') return J({ ok: true, accounts: [], cards: [], tx: [], statements: [], orders: [], pinSet: false, finSeq: 0, cash: 0, lastDay: 0 });
    let body = ''; q.on('data', d => body += d); return q.on('end', () => { if (u === '/api/profile' && q.method === 'PATCH') { let b = {}; try { b = JSON.parse(body); } catch {} const idn = IDENT.checkIdentity(b); if (idn.error) return J({ ok: false, error: idn.error }); Object.assign(PST.profile, idn.value); return J({ ...PST, changed: Object.keys(idn.value) }); } J({ ok: true }); }); }
  const f = path.join(pub, u === '/' ? 'index.html' : u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; pg.on('pageerror', e => errs.push(String(e) + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' | ')));
let n = 0; const ok = m => { n++; console.log('ok', m); };
try {
  await pg.goto(`http://localhost:${port}/utilities.html?visitor=qa4`); await pg.waitForSelector('.ut-card', { timeout: 30000 });
  const t0 = await pg.evaluate(() => document.body.innerText); assert.ok(/Listrik/.test(t0) && /Air \(PDAM\)/.test(t0) && /Kondisi jalan/.test(t0) && /Jalan pedesaan/.test(t0) && /Jembatan metropolitan/.test(t0) && /Tol antarwilayah/.test(t0) && /patungan 40%/.test(t0), t0.slice(0, 500)); ok('halaman Utilitas & Jalan 2D: layanan, tagihan, jalan tiga wilayah tampil');
  assert.ok(await pg.evaluate(() => /Utilitas & Jalan/.test(document.querySelector('nav, .nav, aside')?.textContent || document.body.textContent))); ok('nav Utilitas & Jalan tampil');
  await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); E.S.player.balance = 1e8; E.S.settings.paused = true; const U = E.S.util; U.bills.push({ id: 'tgQA', svc: 'listrik', unit: 'H1', unitName: 'Rumah QA', month: 1, usage: 100, amount: 175000, issued: 10, due: 24, status: 'terbit', fee: 0 }); E.S.roadsys.roads.pedesaan.cond = 30; E.S.roadsys.roads.tol.cond = 20; });
  await pg.waitForSelector('button[data-act=pay][data-v=tgQA]', { timeout: 8000 }); ok('tagihan muncul dengan tombol Bayar');
  const bal0 = await pg.evaluate(async () => (await import('/assets/js/engine/core.js')).S.player.balance); await pg.click('button[data-act=pay][data-v=tgQA]'); await pg.waitForTimeout(300);
  const bal1 = await pg.evaluate(async () => (await import('/assets/js/engine/core.js')).S.player.balance); assert.equal(bal0 - bal1, 175000); assert.ok(await pg.evaluate(() => !document.querySelector('button[data-act=pay][data-v=tgQA]'))); ok('bayar tagihan memotong saldo tepat sesuai tagihan');
  await pg.waitForSelector('button[data-act=report][data-v=pedesaan]', { timeout: 8000 }); await pg.click('button[data-act=report][data-v=pedesaan]'); await pg.waitForTimeout(300);
  assert.ok(await pg.evaluate(async () => !!(await import('/assets/js/engine/core.js')).S.roadsys.roads.pedesaan.repair)); assert.ok(await pg.evaluate(() => /Perbaikan: \d+ pekerja/.test(document.body.innerText))); ok('lapor jalan rusak → perbaikan dimulai & tampil');
  await pg.waitForSelector('button[data-act=report][data-v=tol]', { timeout: 8000 }); await pg.click('button[data-act=report][data-v=tol]'); await pg.waitForTimeout(300);
  assert.ok(await pg.evaluate(async () => !!(await import('/assets/js/engine/core.js')).S.roadsys.roads.tol.repair)); ok('lapor tol rusak → perbaikan tol dimulai');
  assert.deepEqual(errs, [], 'galat JS: ' + errs.join(' | ')); ok('tanpa galat JS');
} catch (e) { console.log('GAGAL', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.close(); }
console.log(`\n${n} uji halaman Utilitas & Jalan 2D lulus`);
