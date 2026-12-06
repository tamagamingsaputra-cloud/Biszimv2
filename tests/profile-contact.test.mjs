// Tes browser 2D: profil menampilkan alamat dunia game + kontak fiktif; form menolak data tidak valid dan menyimpan yang valid.
// Stub API minimal; dilewati bila Playwright tidak ada.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const IDENT = createRequire(import.meta.url)('../server/identity-rules.cjs');
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak tersedia'); process.exit(0); } }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PST = { ok: true, charId: 'c1', game: null, edu: { highest: 'Tidak ada', status: 'not-enrolled', wallet: 0, bills: [], reports: [], history: [] }, family: { menengah: { label: 'Menengah', allowance: 0 } }, profile: { name: 'Tes Warga', nickname: 'Tes', seed: 7, birthDate: '2019-07-14', gender: 'L', city: 'Tanjung Asri', province: 'Pesisir Timur', family: 'menengah' } }; // "server" stub: PATCH memakai aturan server asli
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.setHeader('content-type', 'application/json'); const J = o => s.end(JSON.stringify(o));
    const ST = PST;  const _unused = { ok: true, charId: 'c1', game: null, edu: { highest: 'Tidak ada', status: 'not-enrolled', wallet: 0, bills: [], reports: [], history: [] }, family: { menengah: { label: 'Menengah', allowance: 0 } }, profile: { name: 'Tes Warga', nickname: 'Tes', seed: 7, birthDate: '2019-07-14', gender: 'L', city: 'Tanjung Asri', province: 'Pesisir Timur', family: 'menengah' } };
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
  await pg.goto(`http://localhost:${port}/index.html?visitor=qa3`); await pg.waitForSelector('#profile [data-contact]', { timeout: 30000 });
  const t0 = await pg.evaluate(() => document.querySelector('#profile').innerText);
  assert.ok(/Alamat di dunia game/.test(t0) && /Jl\. Kenanga No\. 1/.test(t0) && /Tanjung Asri/.test(t0) && /Nomor HP game/.test(t0) && /@bizsim\.test/.test(t0), t0.slice(0, 400)); ok('profil 2D: alamat dunia game (kota dari biodata) + kontak fiktif tampil');
  const before = await pg.inputValue('#profile [name=phone]');
  await pg.fill('#profile [name=phone]', '081234567890'); await pg.click('#profile [data-contact] button'); await pg.waitForSelector('.toast.error');
  const E1 = await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); return E.contactNow(); }); assert.equal(E1.phone, before); ok('nomor asli/format salah ditolak, data tidak berubah');
  await pg.fill('#profile [name=email]', 'a@gmail.com'); await pg.fill('#profile [name=phone]', before); await pg.click('#profile [data-contact] button'); await pg.waitForTimeout(300);
  const E2 = await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); return E.contactNow(); }); assert.ok(E2.email.endsWith('@bizsim.test') && E2.email !== 'a@gmail.com'); ok('email asli ditolak');
  await pg.fill('#profile [name=phone]', '0000-4321-8765'); await pg.fill('#profile [name=email]', 'Tes.Baru@bizsim.test'); await pg.click('#profile [data-contact] button'); await pg.waitForFunction(() => /0000-4321-8765/.test(document.querySelector('#profile').innerText), null, { timeout: 5000 });
  const E3 = await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); return { c: E.contactNow(), saved: JSON.parse(JSON.stringify(E.S)).contact }; }); assert.deepEqual(E3.c, E3.saved); assert.equal(E3.c.email, 'tes.baru@bizsim.test'); ok('kontak valid tersimpan di save & tampil di profil');
  assert.equal(await pg.locator('#profile select[name=faith] option').count(), 7); await pg.selectOption('#profile select[name=faith]', 'buddha'); await pg.click('#profile [data-contact] button'); await pg.waitForTimeout(400);
  const F1 = await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); return { now: E.faithNow()?.id, saved: JSON.parse(JSON.stringify(E.S)).faith, log: E.S.activity.some(a => a.src === 'faith') }; }); assert.equal(F1.now, 'buddha'); assert.equal(F1.saved.id, 'buddha'); assert.ok(F1.log); assert.equal(await pg.locator('#profile select[name=faith]').inputValue(), 'buddha');
  await pg.selectOption('#profile select[name=faith]', ''); await pg.click('#profile [data-contact] button'); await pg.waitForTimeout(300); assert.equal(await pg.evaluate(async () => (await import('/assets/js/engine/core.js')).faithNow()), null); ok('agama karakter (opsional): 6 pilihan + kosong, tersimpan di save & log, bisa dikosongkan');
  assert.deepEqual(errs, [], 'galat JS: ' + errs.join(' | ')); ok('tanpa galat JS');
} catch (e) { console.log('GAGAL', e.message, errs); process.exitCode = 1; } finally { await b.close(); srv.close(); }
console.log(`\n${n} uji profil 2D (alamat+kontak) lulus`);
