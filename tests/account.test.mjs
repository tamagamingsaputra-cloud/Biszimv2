// POIN 3 — akun, profil, penyimpanan, pemulihan sesi (Android 390×844).
// "Server" = stub stateful PER PENGUNJUNG (header x-visitor-id) yang memakai aturan server ASLI (server/session-rules.cjs + identity-rules.cjs).
// Server sungguhan (express + DB) tidak bisa dijalankan di sandbox tanpa jaringan → BLOCKED, dinyatakan terpisah.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url), IDENT = req('../server/identity-rules.cjs'), SR = req('../server/session-rules.cjs');
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak ada'); process.exit(0); } }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const PROD = process.env.STUB_PROD === '1';
const DBS = {}; // visitor → { profile, charId, game, puts }
let seq = 0;
const FAM = { menengah: { label: 'Menengah', perTerm: 500000, allowance: 15000 } };
const view = (v, d) => ({ ok: true, charId: d.charId, game: d.game, profile: d.profile, family: FAM, edu: { highest: 'Tidak ada', status: 'not-enrolled', wallet: 0, bills: [], reports: [], history: [] } });
const seen = []; // visitor header setiap permintaan /api/*
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.setHeader('content-type', 'application/json'); const J = (o, c = 200) => { s.statusCode = c; s.end(JSON.stringify(o)); };
    const v = SR.visitorId(q.headers['x-visitor-id'], { prod: true }) || (PROD ? '' : SR.visitorId(q.headers['x-visitor-id'])); seen.push(q.headers['x-visitor-id'] || '');
    if (!v) return J({ ok: false, error: 'Identitas pengunjung tidak valid. Muat ulang halaman.' }, 400);
    const d = DBS[v] ||= { profile: null, charId: null, game: null, puts: 0 };
    if (u === '/api/state' || u === '/api/edu/advance') return J(d.profile ? view(v, d) : { ok: true, charId: null, profile: null, game: null, family: FAM, edu: null });
    if (u === '/api/shop/grants') return J({ ok: true, grants: [] });
    if (u === '/api/shop/summary') return J({ ok: true, arrived: [], ready: [], inDelivery: [], processing: [] });
    if (u === '/api/fin/state' || u === '/api/fin/advance') return J({ ok: true, accounts: [], cards: [], tx: [], statements: [], orders: [], pinSet: false, finSeq: 0, cash: 0, lastDay: 0 });
    let body = ''; q.on('data', x => body += x); return q.on('end', () => { let b = {}; try { b = JSON.parse(body || '{}'); } catch {}
      if (u === '/api/profile' && q.method === 'POST') {
        const ck = SR.checkCreate(d, b); if (!ck.ok) return J({ ok: false, code: ck.code, error: ck.error }, ck.status);
        if (String(b.name || '').trim().length < 2) return J({ ok: false, error: 'Nama karakter minimal 2 huruf.' }, 400);
        const idn = IDENT.checkIdentity(b); if (idn.error) return J({ ok: false, error: idn.error }, 400);
        d.charId = 'CHR-' + String(++seq).padStart(8, '0').replace(/0/g, 'A'); d.game = null;
        d.profile = { name: b.name.trim(), nickname: b.nickname || b.name.split(' ')[0], gender: b.gender === 'P' ? 'P' : 'L', birthDate: b.birthDate, birthPlace: b.birthPlace || b.city, city: b.city, province: b.province || '', guardian: b.guardian || '', aspiration: b.aspiration || '', family: b.family || 'menengah', seed: b.seed, ...idn.value }; return J(view(v, d)); }
      if (u === '/api/game' && q.method === 'PUT') { const sv = SR.checkSave(d, b.game); if (!sv.ok) return J({ ok: false, code: sv.code, error: sv.error }, sv.status); d.game = b.game; d.puts++; return J({ ok: true, savedAt: 1, clock: '00:00' }); }
      return J({ ok: true }); }); return; }
  const f = path.join(pub, u === '/' ? 'index.html' : u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); }
  fs.readFile(f, (e, dd) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(dd); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const br = await chromium.launch({ args: ['--host-resolver-rules=MAP fake.test 127.0.0.1'] }); const errs = [];
const mk = async (init) => { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); if (init) await ctx.addInitScript(init); const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/404|40[0-9]|Failed to load resource/.test(m.text())) errs.push(m.text()); }); return { ctx, pg }; };
let n = 0; const ok = m => { n++; console.log('ok', m); };
const Q = (pg, fn) => pg.evaluate(async fn => { const E = await import('/assets/js/engine/core.js'); return eval(fn)(E); }, fn.toString());
const base = `http://localhost:${port}/index.html`;
const create = async (pg, name) => { await pg.waitForSelector('.onb form', { timeout: 30000 }); await pg.fill('.onb [name=name]', name); await pg.click('.onb [type=submit]'); await pg.waitForSelector('#profile', { timeout: 40000 }); };
const openSettings = async pg => { await pg.evaluate(() => document.querySelector('[data-settings]').click()); await pg.waitForSelector('#acc-code', { timeout: 8000 }); };
try {
  // 1) Registrasi: akun baru (tanpa ?visitor) → form karakter → profil tersimpan di server di bawah ID bzv-…
  const A = await mk(); const pgA = A.pg; await pgA.goto(base); await create(pgA, 'Sari Wulandari');
  const ids = Object.keys(DBS); assert.equal(ids.length, 1); assert.match(ids[0], /^bzv-[a-f0-9-]{36}$/); assert.equal(DBS[ids[0]].profile.name, 'Sari Wulandari');
  ok('registrasi: akun baru dibuat dengan ID bzv-<uuid>, karakter tersimpan di server di bawah ID itu');
  const idA = ids[0]; await Q(pgA, E => E.forceSave()); await pgA.waitForTimeout(300); assert.ok(DBS[idA].puts >= 1); assert.equal(DBS[idA].game.charId, DBS[idA].charId);
  ok('save pertama milik karakter yang sama (charId cocok)');

  // 2) Refresh: akun & karakter yang sama dipulihkan (tanpa form pendaftaran)
  await pgA.reload(); await pgA.waitForSelector('#profile', { timeout: 40000 }); assert.equal(await pgA.locator('.onb').count(), 0);
  assert.equal(await Q(pgA, E => E.S.player.name), 'Sari Wulandari'); assert.equal(Object.keys(DBS).length, 1);
  ok('refresh: sesi pulih — tanpa form pendaftaran, karakter sama, tidak ada akun baru');

  // 3) Settings → kode pemulihan = ID yang dipakai di header
  await openSettings(pgA); const code = await pgA.inputValue('#acc-code'); assert.equal(code, idA); assert.ok(seen.includes(idA));
  ok('Settings menampilkan kode pemulihan = ID akun yang dikirim ke server');

  // 4) Isolasi: pemain lain (konteks browser lain) tidak melihat data A dan sebaliknya
  const B = await mk(); await B.pg.goto(base); await create(B.pg, 'Budi Santoso'); const idB = Object.keys(DBS).find(k => k !== idA);
  assert.ok(idB && idB !== idA); assert.equal(DBS[idB].profile.name, 'Budi Santoso'); assert.equal(DBS[idA].profile.name, 'Sari Wulandari');
  assert.equal(await Q(B.pg, E => E.S.player.name), 'Budi Santoso'); await Q(B.pg, E => E.forceSave()); await B.pg.waitForTimeout(300);
  assert.equal(DBS[idB].game.charId, DBS[idB].charId); assert.notEqual(DBS[idB].game.charId, DBS[idA].game.charId);
  ok('isolasi: dua pemain, dua akun, dua karakter & save berbeda — data tidak tertukar');

  // 5) Masuk dengan kode: kode tak valid / tak dikenal ditolak; kode A di perangkat B membuka karakter A (B tidak berubah)
  await openSettings(B.pg);
  const tryLogin = async c => { await B.pg.fill('#acc-in', c); await B.pg.click('#acc-login'); await B.pg.waitForTimeout(500); return B.pg.$eval('#acc-err', e => e.hidden ? '' : e.innerText); };
  assert.match(await tryLogin('abc'), /Format kode tidak valid/);
  assert.match(await tryLogin('bzv-' + 'f'.repeat(32)), /Kode tidak ditemukan/); assert.equal(Object.keys(DBS).length, 3, 'verifikasi kode tak boleh membuat akun baru diam-diam (akun uji sementara ada, tapi tanpa karakter)');
  assert.equal(DBS['bzv-' + 'f'.repeat(32)].profile, null);
  await B.pg.fill('#acc-in', idA); await Promise.all([B.pg.waitForNavigation({ timeout: 40000 }), B.pg.click('#acc-login')]); await B.pg.waitForSelector('#profile', { timeout: 40000 });
  assert.equal(await Q(B.pg, E => E.S.player.name), 'Sari Wulandari'); assert.equal(DBS[idB].profile.name, 'Budi Santoso');
  ok('masuk dengan kode: format salah & kode tak dikenal ditolak dengan pesan jelas; kode A membuka karakter A; akun B utuh');

  // 6) Keluar: ID dilupakan → form pendaftaran baru; akun lama tetap di server & bisa dibuka lagi dengan kode
  await openSettings(B.pg); B.pg.once('dialog', d => d.accept()); await Promise.all([B.pg.waitForNavigation({ timeout: 40000 }), B.pg.click('#acc-logout')]);
  await B.pg.waitForSelector('.onb form', { timeout: 40000 }); const stored = await B.pg.evaluate(() => localStorage.getItem('bizsim.visitor.v1')); assert.ok(stored && stored !== idA, 'ID baru dibuat setelah keluar');
  assert.equal(DBS[idA].profile.name, 'Sari Wulandari'); ok('keluar: perangkat kembali ke pendaftaran dengan ID baru; data akun lama tetap di server');
  await A.ctx.close(); await B.ctx.close();

  // 7) Browser tanpa localStorage: ID tetap bertahan saat refresh lewat sessionStorage (bukan akun baru tiap refresh)
  const C = await mk(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
  await C.pg.goto(base); await create(C.pg, 'Tanpa Storage'); const nBefore = Object.keys(DBS).length; await C.pg.reload(); await C.pg.waitForSelector('#profile', { timeout: 40000 });
  assert.equal(Object.keys(DBS).length, nBefore); assert.equal(await Q(C.pg, E => E.S.player.name), 'Tanpa Storage');
  await openSettings(C.pg); assert.match(await C.pg.$eval('.dlg-b', e => e.innerText), /tidak mengizinkan penyimpanan permanen/);
  ok('localStorage diblokir: refresh tetap memulihkan akun (sessionStorage) dan Settings memperingatkan jujur bahwa akun tidak permanen');
  await C.ctx.close();

  // 8) Karakter ganda / tab lama: POST kedua tanpa replace ditolak; save milik karakter lama ditolak setelah karakter baru
  const D = await mk(); await D.pg.goto(base); await create(D.pg, 'Dua Tab'); const idD = Object.keys(DBS).find(k => DBS[k].profile?.name === 'Dua Tab'); await Q(D.pg, E => E.forceSave()); const oldChar = DBS[idD].charId;
  const dup = await D.pg.evaluate(async id => { const r = await fetch('/api/profile', { method: 'POST', headers: { 'content-type': 'application/json', 'x-visitor-id': id }, body: JSON.stringify({ name: 'Penimpa', birthDate: '2019-09-01', city: 'Tanjung Asri', family: 'menengah' }) }); return { s: r.status, j: await r.json() }; }, idD);
  assert.equal(dup.s, 409); assert.equal(dup.j.code, 'exists'); assert.equal(DBS[idD].profile.name, 'Dua Tab'); assert.equal(DBS[idD].charId, oldChar);
  ok('POST /api/profile ke akun yang sudah punya karakter → 409, dunia tidak terhapus');
  await D.pg.evaluate(async id => { await fetch('/api/profile', { method: 'POST', headers: { 'content-type': 'application/json', 'x-visitor-id': id }, body: JSON.stringify({ name: 'Karakter Dua', birthDate: '2019-09-01', city: 'Tanjung Asri', family: 'menengah', replace: true }) }); }, idD);
  assert.notEqual(DBS[idD].charId, oldChar); assert.equal(DBS[idD].game, null);
  await Q(D.pg, E => { E.S.player.balance += 1; return E.forceSave(); }); await D.pg.waitForTimeout(500);
  const st = await Q(D.pg, E => ({ status: E.sync.status, stale: E.isStale(), err: E.sync.error })); assert.equal(st.status, 'stale'); assert.ok(st.stale); assert.match(st.err, /karakter lain/); assert.equal(DBS[idD].game, null, 'save tab lama tidak menimpa dunia karakter baru');
  await D.pg.waitForSelector('#stale-banner', { timeout: 5000 }); ok('tab lama setelah karakter baru: save ditolak (code char), tab berhenti & banner muncul; dunia karakter baru tidak tertimpa');
  await D.pg.reload(); await D.pg.waitForSelector('#profile', { timeout: 40000 }); assert.equal(await Q(D.pg, E => E.S.player.name), 'Karakter Dua'); ok('muat ulang → karakter baru dimuat (bukan yang lama)');
  await D.ctx.close();

  // 9) Dunia tidak lengkap: profil ada tapi save kosong → dunia baru dari profil (tanpa crash), tersimpan dengan charId benar
  const F = await mk(); await F.pg.goto(base); await create(F.pg, 'Save Hilang'); const idF = Object.keys(DBS).find(k => DBS[k].profile?.name === 'Save Hilang'); DBS[idF].game = null; await F.pg.reload(); await F.pg.waitForSelector('#profile', { timeout: 40000 });
  await Q(F.pg, E => E.forceSave()); await F.pg.waitForTimeout(300); assert.equal(await Q(F.pg, E => E.S.player.name), 'Save Hilang'); assert.equal(DBS[idF].game.charId, DBS[idF].charId); ok('save kosong/hilang: dunia baru dibuat dari profil tanpa crash, lalu tersimpan');
  DBS[idF].game = { charId: DBS[idF].charId, version: 999, player: { name: 'x' } }; await F.pg.reload(); await F.pg.waitForSelector('#profile', { timeout: 40000 });
  assert.equal(await Q(F.pg, E => E.S.version), 2); ok('save versi tak dikenal: tidak dipakai mentah; dunia dibangun ulang dari profil (lihat catatan risiko di laporan)');
  await F.ctx.close();

  // 10) ?visitor= hanya untuk localhost; di host lain diabaikan (tak bisa menyamar sebagai ID lain)
  const H = await mk(); await H.pg.goto(`http://fake.test:${port}/index.html?visitor=sari-uji`); await H.pg.waitForSelector('.onb form', { timeout: 40000 });
  const mark0 = seen.length; await H.pg.reload(); await H.pg.waitForSelector('.onb form', { timeout: 40000 }); const sent = [...new Set(seen.slice(mark0))]; assert.ok(sent.every(x => /^bzv-/.test(x)) && !sent.some(x => x.startsWith('qa-')), JSON.stringify(sent));
  await H.pg.waitForTimeout(800); const mark1 = seen.length; await H.pg.goto(`http://localhost:${port}/index.html?visitor=sari-uji`); await H.pg.waitForSelector('.onb form', { timeout: 40000 }); const sent2 = seen.slice(mark1); assert.ok(sent2.length >= 1 && sent2.every(x => x === 'qa-sari-uji'), JSON.stringify(sent2));
  ok('?visitor=X: dipakai di localhost (ID uji qa-…), diabaikan di host lain (selalu ID bzv- acak)'); await H.ctx.close();

  assert.deepEqual(errs, [], 'galat JS: ' + errs.join(' | ')); ok('tanpa galat JS');
} catch (e) { console.log('GAGAL', e.message, e.stack?.split('\n').slice(1, 3).join(' | ')); if (errs.length) console.log(errs); process.exitCode = 1; } finally { await br.close(); srv.close(); }
console.log(`\n${n} uji akun/sesi/simpanan (Poin 3) lulus`);
