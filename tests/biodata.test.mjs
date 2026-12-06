// POIN 1 — Biodata & registrasi (Android 390×844): kolom lengkap (termasuk agama, email, telepon), validasi, simpan, muat ulang, ubah, bukti penyimpanan.
// "Server" = stub stateful yang memakai aturan server ASLI (server/identity-rules.cjs) dan menyimpan profil + save seperti /api/profile & /api/game.
// Server sungguhan (express+DB) tidak dapat dijalankan di sandbox tanpa jaringan → bagian itu BLOCKED & dinyatakan terpisah.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url), IDENT = req('../server/identity-rules.cjs');
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak tersedia'); process.exit(0); } }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const DB = { profile: null, game: null, posts: [], patches: [] }; // "database" stub — bertahan antar muat ulang halaman
const FAM = { prasejahtera: { label: 'Prasejahtera', perTerm: 100000, allowance: 5000 }, menengah: { label: 'Menengah', perTerm: 500000, allowance: 15000 }, mampu: { label: 'Mampu', perTerm: 1500000, allowance: 30000 } };
const view = () => ({ ok: true, charId: 'CHR-TEST', game: DB.game, profile: DB.profile, family: FAM, edu: { highest: 'Tidak ada', status: 'not-enrolled', wallet: 0, bills: [], reports: [], history: [] } });
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.setHeader('content-type', 'application/json'); const J = (o, c = 200) => { s.statusCode = c; s.end(JSON.stringify(o)); };
    if (u === '/api/state' || u === '/api/edu/advance') return J(DB.profile ? view() : { ok: true, charId: null, profile: null, game: null, family: FAM, edu: null });
    if (u === '/api/shop/grants') return J({ ok: true, grants: [] });
    if (u === '/api/shop/summary') return J({ ok: true, arrived: [], ready: [], inDelivery: [], processing: [] });
    if (u === '/api/fin/state' || u === '/api/fin/advance') return J({ ok: true, accounts: [], cards: [], tx: [], statements: [], orders: [], pinSet: false, finSeq: 0, cash: 0, lastDay: 0 });
    let body = ''; q.on('data', d => body += d); return q.on('end', () => { let b = {}; try { b = JSON.parse(body || '{}'); } catch {}
      if (u === '/api/profile' && q.method === 'POST') { DB.posts.push(b);
        if (String(b.name || '').trim().length < 2) return J({ ok: false, error: 'Nama karakter minimal 2 huruf.' });
        const idn = IDENT.checkIdentity(b); if (idn.error) return J({ ok: false, error: idn.error });
        DB.profile = { name: b.name.trim(), nickname: b.nickname || b.name.split(' ')[0], gender: b.gender === 'P' ? 'P' : 'L', birthDate: b.birthDate, birthPlace: b.birthPlace || b.city, city: b.city, province: b.province || '', guardian: b.guardian || '', aspiration: b.aspiration || '', family: b.family || 'menengah', seed: b.seed, ...idn.value }; DB.game = null; return J(view()); }
      if (u === '/api/profile' && q.method === 'PATCH') { DB.patches.push(b); const idn = IDENT.checkIdentity(b); if (idn.error) return J({ ok: false, error: idn.error }); const changed = [];
        for (const k of ['name', 'nickname', 'birthPlace', 'guardian', 'aspiration', 'city', 'gender']) if (b[k] !== undefined && b[k] !== DB.profile[k]) { DB.profile[k] = b[k]; changed.push(k); }
        for (const [k, v] of Object.entries(idn.value)) if (v !== DB.profile[k]) { DB.profile[k] = v; changed.push(k); } return J({ ...view(), changed }); }
      if (u === '/api/game' && q.method === 'PUT') { DB.game = b.game; return J({ ok: true, savedAt: 1, clock: '00:00' }); }
      return J({ ok: true }); }); return; }
  const f = path.join(pub, u === '/' ? 'index.html' : u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); const errs = [];
pg.on('pageerror', e => errs.push(String(e) + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' | '))); pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
let n = 0; const ok = m => { n++; console.log('ok', m); }; const url = `http://localhost:${port}/index.html?visitor=bio1`;
const Q = async fn => pg.evaluate(async fn => { const E = await import('/assets/js/engine/core.js'); return eval(fn)(E); }, fn.toString());
try {
  // 1) FORM BUAT KARAKTER — semua kolom wajib muncul & terjangkau di layar HP
  await pg.goto(url); await pg.waitForSelector('.onb form', { timeout: 30000 });
  const names = await pg.$$eval('.onb form [name]', els => [...new Set(els.map(e => e.name))]);
  for (const k of ['name', 'nickname', 'gender', 'birthDate', 'birthPlace', 'city', 'guardian', 'aspiration', 'seed', 'religion', 'phone', 'email', 'family']) assert.ok(names.includes(k), 'kolom hilang: ' + k + ' (ada: ' + names + ')');
  ok(`form buat karakter memuat 13 kolom biodata (${names.length} nama field), termasuk agama, email, nomor HP`);
  const rel = await pg.$$eval('.onb select[name=religion] option', o => o.map(x => x.textContent)); assert.deepEqual(rel, ['Belum dipilih', 'Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu']); ok('pilihan agama: Islam, Kristen Protestan, Katolik, Hindu, Buddha, Konghucu (+ belum dipilih)');
  const pre = await pg.evaluate(() => ({ p: document.querySelector('.onb [name=phone]').value, e: document.querySelector('.onb [name=email]').value, ov: document.documentElement.scrollWidth })); assert.match(pre.p, /^0000-\d{4}-\d{4}$/); assert.match(pre.e, /@bizsim\.test$/); assert.ok(pre.ov <= 391, 'overflow horizontal ' + pre.ov); ok('nomor & email terisi otomatis (fiktif, valid) dan tidak ada scroll horizontal di 390px');
  await pg.fill('.onb [name=name]', 'Sari Wulandari'); await pg.waitForTimeout(100); const em2 = await pg.inputValue('.onb [name=email]'); assert.ok(em2.startsWith('sari.'), 'saran email mengikuti nama: ' + em2); ok('saran email mengikuti nama panggilan/nama (selama belum diubah manual)');
  const reach = await pg.evaluate(() => { const r = [...document.querySelectorAll('.onb [name=religion],.onb [name=phone],.onb [name=email]')].map(e => { e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.height >= 30; }); return r; }); assert.deepEqual(reach, [true, true, true]); ok('kolom agama/email/telepon dapat digulir & muat di lebar layar, tinggi sentuh ≥30px');
  // 2) VALIDASI — data tidak masuk akal ditolak, tidak ada POST
  const submit = async () => { await pg.click('.onb [type=submit]'); await pg.waitForTimeout(250); }; const errTxt = () => pg.$eval('.onb [data-err]', e => e.hidden ? '' : e.textContent);
  await pg.fill('.onb [name=phone]', '081234567890'); await submit(); assert.match(await errTxt(), /0000-1234-5678/); assert.equal(DB.posts.length, 0); ok('nomor asli (0812…) ditolak dengan pesan jelas; tidak ada permintaan ke server');
  await pg.fill('.onb [name=phone]', '0000-3141-5926'); await pg.fill('.onb [name=email]', 'sari@gmail.com'); await submit(); assert.match(await errTxt(), /@bizsim\.test/); assert.equal(DB.posts.length, 0); ok('email asli (gmail) ditolak; tidak ada permintaan ke server');
  await pg.fill('.onb [name=email]', 'sari.w@bizsim.test'); await pg.fill('.onb [name=name]', 'S'); await submit(); assert.match(await errTxt(), /minimal 2/); assert.equal(DB.posts.length, 0); ok('nama < 2 huruf ditolak');
  await pg.fill('.onb [name=name]', 'Sari Wulandari');
  // 3) SIMPAN
  await pg.selectOption('.onb [name=religion]', 'katolik'); await pg.fill('.onb [name=guardian]', 'Ibu Rahma'); await pg.selectOption('.onb [name=birthPlace]', 'Arunika'); await submit();
  await pg.waitForSelector('#profile [data-contact]', { timeout: 30000 }); assert.equal(DB.posts.length, 1);
  assert.deepEqual({ p: DB.profile.phone, e: DB.profile.email, r: DB.profile.religion, g: DB.profile.guardian, bp: DB.profile.birthPlace }, { p: '0000-3141-5926', e: 'sari.w@bizsim.test', r: 'katolik', g: 'Ibu Rahma', bp: 'Arunika' }); ok('simpan: server menerima & menyimpan agama, email, nomor HP + biodata lama (wali, tempat lahir)');
  const c1 = await Q(E => ({ c: E.contactNow(), f: E.faithNow()?.id, p: E.P.religion })); assert.deepEqual(c1, { c: { phone: '0000-3141-5926', email: 'sari.w@bizsim.test' }, f: 'katolik', p: 'katolik' }); ok('Core langsung memakai identitas dari profil (kontak + agama), bukan nilai acak');
  await pg.waitForTimeout(2500); assert.ok(DB.game && DB.game.contact?.phone === '0000-3141-5926' && DB.game.faith?.id === 'katolik', 'save tersimpan: ' + JSON.stringify(DB.game?.contact)); ok('save ke server memuat kontak & agama yang sama');
  // 4) MUAT ULANG — data tidak hilang
  await pg.reload(); await pg.waitForSelector('#profile [data-contact]', { timeout: 30000 });
  const c2 = await Q(E => ({ c: E.contactNow(), f: E.faithNow()?.id })); assert.deepEqual(c2, { c: { phone: '0000-3141-5926', email: 'sari.w@bizsim.test' }, f: 'katolik' }); assert.equal(DB.posts.length, 1, 'tidak membuat karakter baru'); ok('muat ulang halaman: data tetap, tidak ada karakter/POST ganda');
  const shown = await pg.$eval('#profile', e => e.innerText); assert.ok(/0000-3141-5926/.test(shown) && /sari\.w@bizsim\.test/.test(shown)); assert.equal(await pg.inputValue('#profile select[name=faith]'), 'katolik'); ok('profil menampilkan kembali nomor, email, agama');
  // 5) UBAH BIODATA — dialog terisi nilai tersimpan; validasi; PATCH
  await pg.click('#profile [data-edit-profile]'); await pg.waitForSelector('#pf-form [name=religion]');
  const ed = await pg.evaluate(() => ({ r: document.querySelector('#pf-form [name=religion]').value, p: document.querySelector('#pf-form [name=phone]').value, e: document.querySelector('#pf-form [name=email]').value })); assert.deepEqual(ed, { r: 'katolik', p: '0000-3141-5926', e: 'sari.w@bizsim.test' }); ok('dialog Ubah profil terisi nilai tersimpan (agama, nomor, email)');
  await pg.fill('#pf-form [name=phone]', '12345'); await pg.click('#pf-form [type=submit]'); await pg.waitForTimeout(200); assert.match(await pg.$eval('#pf-form [data-err]', e => e.textContent), /0000-1234-5678/); assert.equal(DB.patches.length, 0); ok('ubah profil: nomor tidak valid ditolak sebelum dikirim');
  await pg.fill('#pf-form [name=phone]', '0000-2718-2818'); await pg.selectOption('#pf-form [name=religion]', 'hindu'); await pg.click('#pf-form [type=submit]'); await pg.waitForFunction(() => !document.querySelector('#pf-form'), null, { timeout: 5000 });
  assert.equal(DB.patches.length, 1); assert.deepEqual({ p: DB.profile.phone, r: DB.profile.religion }, { p: '0000-2718-2818', r: 'hindu' }); const c3 = await Q(E => ({ c: E.contactNow().phone, f: E.faithNow()?.id })); assert.deepEqual(c3, { c: '0000-2718-2818', f: 'hindu' }); ok('ubah profil: tersimpan di server (PATCH) dan Core ikut berubah');
  // 6) Form cepat di profil → melewati server juga
  await pg.fill('#profile [name=email]', 'sari.baru@bizsim.test'); await pg.selectOption('#profile select[name=faith]', ''); await pg.click('#profile [data-contact] button');
  await pg.waitForTimeout(500); assert.equal(DB.profile.email, 'sari.baru@bizsim.test'); assert.equal(DB.profile.religion, ''); ok('form kontak cepat di Dashboard juga menyimpan ke server (email baru, agama dikosongkan)');
  // 7) Penolakan server (lapisan kedua): permintaan langsung dengan data buruk
  const bad = await pg.evaluate(async () => { const r = await fetch('/api/profile?visitor=bio1', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ religion: 'xyz', email: 'a@gmail.com' }) }); return r.json(); }); assert.equal(bad.ok, false); assert.equal(DB.profile.religion, ''); ok('aturan server menolak data buruk walau klien dilewati; data tidak berubah');
  // 8) Muat ulang terakhir
  await pg.reload(); await pg.waitForSelector('#profile [data-contact]', { timeout: 30000 }); const c4 = await Q(E => ({ c: E.contactNow(), f: E.faithNow() })); assert.deepEqual(c4, { c: { phone: '0000-2718-2818', email: 'sari.baru@bizsim.test' }, f: null }); ok('muat ulang akhir: perubahan terakhir bertahan');
  assert.deepEqual(errs, [], 'galat JS: ' + errs.join(' | ')); ok('tanpa galat JS');
} catch (e) { console.log('GAGAL', e.message); if (errs.length) console.log(errs); process.exitCode = 1; } finally { await b.close(); srv.close(); }
console.log(`\n${n} uji biodata (Poin 1) lulus`);
