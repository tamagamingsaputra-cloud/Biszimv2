// Tes browser 2D: halaman Dokumen (KTP/KK/NPWP/ijazah/SIM) tampil & KTP dapat diajukan.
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
  await pg.goto(`http://localhost:${port}/documents.html?visitor=qa4`); await pg.waitForSelector('.dc-card', { timeout: 30000 });
  const t0 = await pg.evaluate(() => document.body.innerText); assert.ok(/KTP/.test(t0) && /Kartu Keluarga/.test(t0) && /NPWP/.test(t0) && /Ijazah/.test(t0) && /SIM C/.test(t0), t0.slice(0, 400)); ok('halaman Dokumen 2D: KTP, KK, NPWP, ijazah, SIM tampil');
  const kk = await pg.evaluate(() => [...document.querySelectorAll('.dc-card')].find(c => /Kartu Keluarga/.test(c.textContent)).textContent); assert.ok(/Terbit/.test(kk) && /9999\d{12}/.test(kk)); ok('KK bawaan terbit dengan nomor fiktif 9999…');
  await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); E.S.player.balance = 1e8; E.S.life.activity = null; E.S.settings.paused = true; E.S.clock.sec = 12 * 3600; });
  const age = await pg.evaluate(async () => (await import('/assets/js/engine/core.js')).ageYears());
  if (age >= 17) { await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); const CAL = await import('/assets/js/engine/calendar.js'), Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.S.settings.paused = true; E.S.clock.g += ((Math.round(12 * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; E.S.clock.sec = 0; E.S.life.activity = null; }); await pg.click('button[data-act=apply][data-v=ktp]'); await pg.waitForTimeout(500); const dbg = await pg.evaluate(() => ({ t: document.querySelector('.toast')?.innerText, st: document.body.innerText.slice(0, 600) })); assert.ok(/Diproses/.test(dbg.st), JSON.stringify(dbg)); ok('KTP diajukan dari UI → status Diproses'); }
  else { assert.ok(await pg.evaluate(() => /Usia minimal 17/.test(document.body.innerText))); ok('usia < 17: KTP ditolak dengan alasan'); }
  assert.deepEqual(errs, [], 'galat JS: ' + errs.join(' | ')); ok('tanpa galat JS');
} catch (e) { console.log('GAGAL', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.close(); }
console.log(`\n${n} uji halaman Dokumen 2D lulus`);
