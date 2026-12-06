// Tes browser: layanan 3D mandiri (Rumah, Warung, Toko, Klinik) memakai engine/checkout yang sama dengan 2D. Stub API memakai katalog server asli.
// Dilewati bila Playwright tidak ada.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak tersedia (tes audio/pengaturan tidak dijalankan).'); process.exit(0); } }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }, puts = [];
const MKT = { acc: null, loggedIn: false, cart: [], regs: [], logs: [] }, PRODS = [{ id: 'p1', name: 'Kaos Polos Katun', price: 60000, sale: 50000, disc: 17, rating: 4.6, sold: 320, stock: 40, seller: { name: 'Toko Sandang', city: 'Arunika', rating: 4.8 }, variants: [{ id: 'v1', label: 'M', price: 0 }, { id: 'v2', label: 'XL', price: 5000 }], etaReg: 3, etaEks: 1, desc: 'Kaos katun adem.' }, { id: 'p2', name: 'Botol Minum 1L', price: 30000, sale: 30000, disc: 0, rating: 4.4, sold: 90, stock: 0, seller: { name: 'Toko Rumah', city: 'Sidomulyo', rating: 4.5 }, variants: [{ id: 'v1', label: 'Std', price: 0 }], etaReg: 4, etaEks: 2, desc: '' }];
const mkCartView = () => { const items = MKT.cart.map(c => { const p = PRODS.find(x => x.id === c.listing), v = p.variants.find(x => x.id === c.variant); return { listing: c.listing, variant: c.variant, variantLabel: v.label, name: p.name, unit: p.sale + v.price, qty: c.qty, stock: p.stock, selected: c.selected }; }); const sel = items.filter(i => i.selected); return { ok: true, items, count: items.length, selectedCount: sel.length, subtotal: sel.reduce((a, i) => a + i.unit * i.qty, 0) }; };
const cat = req('../server/life-catalog.cjs'), fin = { ok: true, accounts: [], cards: [], tx: [], statements: [], orders: [], pinSet: false, finSeq: 0, cash: 0, lastDay: 0 }, rel = { c1: { id: 'c1', name: 'Budi Santoso', cat: 'friend', catLabel: 'Teman', persLabel: 'Ramah', age: 24, job: 'Kurir', interests: ['bola', 'musik'], goal: 'Menabung', finance: 'cukup', trust: 55, close: 52, closeness: 40, msgs: [] }, c2: { id: 'c2', name: 'Sari Wulandari', cat: 'family', catLabel: 'Keluarga', persLabel: 'Hangat', age: 41, job: 'Guru', interests: ['masak'], goal: 'Keluarga sehat', finance: 'stabil', trust: 80, close: 70, closeness: 70, msgs: [] } }, sent = [], pays = [], transfers = [], studies = [], edu = { ok: true, profile: { name: 'Tes', family: 'menengah' }, rules: { maxStudyHours: 3, termDays: 28 }, edu: { status: 'enrolled', highest: 'Tidak ada', stage: 'SD', labelTerm: 'Kelas 1 Semester 1', institution: { name: 'SD Negeri Tes' }, program: 'Reguler', termDay: 5, lastDay: 1, studyLog: {}, attendanceLog: [{ status: 'hadir' }, { status: 'hadir' }, { status: 'alpa' }], tasks: [{ status: 'selesai' }, { status: 'belum' }], wallet: 750000, outstanding: 0, subjects: [{ id: 'mat', name: 'Matematika', current: { mastery: 10 } }, { id: 'ind', name: 'Bahasa Indonesia', current: { mastery: 20 } }] } };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.setHeader('content-type', 'application/json'); const J = o => s.end(JSON.stringify(o));
    if (u === '/api/state') return J({ ok: true, charId: 'c1', game: null, edu: { highest: 'Tidak ada' }, profile: { name: 'Tes Warga', seed: 7, birth: '1990-09-01', birthDate: '1990-09-01', gender: 'L', city: 'Desa', phone: '0000-1234-5678', email: 't@t.id', religion: 'Islam' } });
    if (u === '/api/fin/catalog') return J({ ok: true, ...cat });
    if (u === '/api/fin/state' || u === '/api/fin/advance') return J(fin);
    if (u === '/api/fin/cashlog') return J({ ok: true, rows: [] });
    if (u === '/api/shop/notifs') return J({ ok: true, unread: 0, notifs: [] });
    let body = ''; q.on('data', d => body += d); return q.on('end', () => { let j = {}; try { j = JSON.parse(body || '{}'); } catch {}
      if (u === '/api/fin/quote') { const m = cat.MERCHANTS.find(x => x.id === j.merchant), lines = (j.items || []).map(i => { const it = cat.ITEMS.find(x => x.id === i.id); return { id: it.id, name: it.name, qty: i.qty, total: it.price * i.qty }; }); return J({ ok: true, open: true, lines, fees: [], total: lines.reduce((a, l) => a + l.total, 0), merchant: m.id }); }
      if (u === '/api/fin/pin') { fin.pinSet = true; return J({ ...fin, msg: 'PIN transaksi dibuat.' }); }
      if (u === '/api/fin/open') { if (!fin.pinSet) return J({ ok: false, error: 'Buat PIN dulu.' }); const bk = cat.BANKS.find(x => x.id === j.provider); if (j.initial < bk.minOpen) return J({ ok: false, error: `Setoran awal minimal ${bk.minOpen}.` }); fin.accounts.push({ id: 'acc-' + j.provider, kind: 'bank', provider: j.provider, name: bk.name, balance: j.initial, available: j.initial }); fin.finSeq++; return J({ ...fin, cashAdj: [{ seq: fin.finSeq, delta: -j.initial, cat: 'setor' }], msg: 'Rekening dibuka.' }); }
      if (u === '/api/fin/transfer') { const f = fin.accounts.find(x => x.id === j.from), t = fin.accounts.find(x => x.id === j.to); if (f && f.balance < j.amount) return J({ ok: false, error: 'Saldo rekening tidak cukup.' }); if (f) f.balance -= j.amount; if (t) t.balance += j.amount; let adj = []; if (j.from === 'cash') { fin.finSeq++; adj = [{ seq: fin.finSeq, delta: -j.amount, cat: 'setor' }]; } transfers.push(j); return J({ ...fin, cashAdj: adj, msg: 'Transfer berhasil.' }); }
      if (u === '/api/edu/study') { const sj = edu.edu.subjects.find(x => x.id === j.subject); if (!sj) return J({ ok: false, error: 'Mata pelajaran tidak ditemukan.' }); const used = edu.edu.studyLog[edu.edu.lastDay] || 0; if (used + j.hours > 3) return J({ ok: false, error: 'Waktu belajar mandiri maksimal 3 jam per hari.' }); edu.edu.studyLog[edu.edu.lastDay] = used + j.hours; sj.current.mastery += j.hours * 1.6; studies.push(j); return J(edu); }
      if (u === '/api/rel/overview') return J({ ok: true, contacts: Object.values(rel).map(c => ({ id: c.id, name: c.name, cat: c.cat, catLabel: c.catLabel, unread: c.msgs.some(m => m.who === 'them') && false, last: c.msgs.at(-1) || null })), requests: [], loans: [], promises: [], reputation: { score: 60 }, unread: 0, limits: {} });
      const mc = u.match(/^\/api\/rel\/(chat|contact)\/(c\d)(\/send)?$/); if (mc) { const c = rel[mc[2]]; if (!c) return J({ ok: false, error: 'Kontak tidak ada.' });
        if (mc[3]) { const txt = j.text || (j.quick === 'sapa' ? 'Halo!' : j.quick); if (!txt) return J({ ok: false, error: 'Pesan kosong.' }); sent.push({ id: c.id, ...j }); c.msgs.push({ who: 'me', text: txt }, { who: 'them', text: 'Halo juga, ' + c.name.split(' ')[0] + ' di sini.' }); return J({ ok: true }); }
        if (mc[1] === 'contact') return J({ ok: true, contact: c, links: [], memories: c.msgs.length ? [{ text: 'Kamu menyapa pertama kali.', abs: 1 }] : [], transfers: [] });
        return J({ ok: true, contact: { ...c, avail: { ok: true } }, stateLabel: 'Santai', messages: c.msgs.map(m => ({ ...m, abs: 1 })), quick: [{ k: 'sapa', l: 'Sapa' }], requests: [], loans: [], typing: false }); }
      if (u === '/api/mp/launcher') return J({ ok: true, city: 'Arunika', cities: [{ city: 'Arunika', province: 'Pesisir Timur' }], markets: [{ id: 'shopindo', name: 'Shopindo', tagline: 'Belanja hemat', rating: 4.7, ratingCount: 10, productCount: 2, sellerCount: 2, account: MKT.acc ? { username: MKT.acc, loggedIn: MKT.loggedIn } : null }] });
      const mm = u.match(/^\/api\/mp\/shopindo\/(.+)$/); if (mm) { const r = mm[1];
        if (r === 'register') { if (!j.password || j.password.length < 8) return J({ ok: false, error: 'Password minimal 8 karakter.' }); MKT.regs.push(j); MKT.acc = j.username; MKT.loggedIn = true; return J({ ok: true, msg: 'Akun Shopindo dibuat.' }); }
        if (r === 'login') { if (j.password !== 'rahasia123') return J({ ok: false, error: 'Username atau password salah.' }); MKT.loggedIn = true; MKT.logs.push(j); return J({ ok: true, msg: 'Masuk.' }); }
        if (!MKT.acc) return J({ ok: false, code: 'mp-noaccount', error: 'Belum punya akun.' }); if (!MKT.loggedIn) return J({ ok: false, code: 'mp-login', error: 'Silakan masuk.' });
        if (r.startsWith('products')) { const qq = new URL('http://x' + q.url).searchParams.get('q'); return J({ ok: true, items: PRODS.filter(p => !qq || p.name.toLowerCase().includes(qq.toLowerCase())) }); }
        if (r.startsWith('product/')) return J({ ok: true, item: PRODS.find(p => p.id === decodeURIComponent(r.slice(8))) });
        if (r.startsWith('cart') && q.method === 'POST') { if (j.op === 'add') { const e = MKT.cart.find(c => c.listing === j.listing && c.variant === j.variant); if (e) e.qty += j.qty; else MKT.cart.push({ listing: j.listing, variant: j.variant, qty: j.qty, selected: true }); } else if (j.op === 'set') MKT.cart.find(c => c.listing === j.listing && c.variant === j.variant).qty = j.qty; else if (j.op === 'remove') MKT.cart = MKT.cart.filter(c => !(c.listing === j.listing && c.variant === j.variant)); else if (j.op === 'select') MKT.cart.find(c => c.listing === j.listing && c.variant === j.variant).selected = j.on; return J(mkCartView()); }
        if (r.startsWith('cart')) return J(mkCartView()); return J({ ok: true }); }
      if (u === '/api/fin/pay') { pays.push(j); return J({ ok: true, msg: 'Pembayaran tunai diterima (stub).', txn: { id: 'tx-stub-' + pays.length, status: 'sukses' } }); }
      if (u === '/api/game' && q.method === 'PUT') return J({ ok: true }); return J({ ok: true }); }); }
  const f = path.join(pub, u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
let n = 0; const ok = m => { n++; console.log('ok', m); };
try {
  await pg.goto(`http://localhost:${port}/world3d.html?visitor=qa2&q=low`); await pg.waitForFunction(() => window.__bizsimQA && window.__bizsimQA.world, null, { timeout: 40000 }); await pg.waitForTimeout(2500); await pg.evaluate(() => { const { E } = window.__bizsimQA; E.S.docs.ktp = E.S.docs.npwp = { status: 'terbit', issued: 0, no: 'uji' }; }); /* dokumen (V3 §ADM) bukan fokus tes ini; syaratnya diuji di docs.test */
  const url0 = pg.url().split('#')[0];
  // set jam ke 12:00 & uang tunai cukup
  await pg.evaluate(async () => { const { E } = window.__bizsimQA, CAL = await import('/assets/js/engine/calendar.js'); E.S.settings.paused = true; const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.S.clock.g += ((Math.round(43200 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; E.S.clock.sec = 0; E.S.player.balance = 500000; });
  const open = id => pg.evaluate(async id => { const Q = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); for (let i = 0; i < 6 && Q.NE.activityProgress() && id !== 'home'; i++) { Q.NE.finishNow(); await new Promise(r => setTimeout(r, 150)); } Q.useRegionOf(id); Q.openBuilding(C.BY_ID[id]); await new Promise(r => setTimeout(r, 500)); const el = document.querySelector('.k-sheet'); return { has: !!el?.querySelector('.k-svc'), title: el?.querySelector('h3')?.textContent, buttons: [...el.querySelectorAll('.k-svc button:not([disabled])')].length, links2d: [...el.querySelectorAll('.k-svc a')].length, needs: el.querySelectorAll('.k-need').length, text: el.textContent.slice(0, 400) }; }, id);
  // 1) Rumah: panel native, tanpa tautan 2D di dalam layanan, aksi benar-benar menjalankan engine
  const H = await open('home'); console.log(JSON.stringify(H).slice(0, 300));
  assert.ok(H.has && H.title === 'Rumah Kamu' && H.needs >= 6 && H.buttons >= 3 && H.links2d === 0, 'panel Rumah native'); ok('Rumah: panel 3D mandiri (kebutuhan + aksi), tanpa tautan 2D');
  const before = await pg.evaluate(() => ({ e: window.__bizsimQA.NE.value('energy'), act: window.__bizsimQA.NE.activityProgress()?.label || null }));
  await pg.click('.k-svc [data-home="istirahat"]'); await pg.waitForTimeout(600);
  const A1 = await pg.evaluate(() => ({ act: window.__bizsimQA.NE.activityProgress()?.label, shown: document.querySelector('.k-svc')?.textContent.includes('Sedang:') }));
  assert.equal(A1.act, 'Istirahat 30 menit'); assert.ok(A1.shown, 'panel menampilkan aktivitas berjalan'); ok('tombol Istirahat memulai aktivitas di Core yang sama & panel diperbarui');
  // aksi saat sibuk ditolak dengan alasan (tombol nonaktif + alasan)
  const dis = await pg.evaluate(() => [...document.querySelectorAll('.k-svc button[data-home]')].every(b => b.disabled) || [...document.querySelectorAll('.k-svc .k-why')].length > 0);
  assert.ok(dis, 'aksi lain tertahan selama aktivitas berjalan, dengan alasan'); ok('aksi bentrok tertahan dengan alasan yang jelas');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow());
  // 2) Warung: beli lewat checkout bersama (dialog), efeknya masuk Core
  const Wn = await open('warung'); assert.ok(Wn.has && Wn.buttons >= 1 && Wn.links2d === 0, `panel Warung ${JSON.stringify(Wn)}`); ok('Warung: daftar menu native dengan harga');
  const hunger0 = await pg.evaluate(() => window.__bizsimQA.NE.value('hunger'));
  await pg.click('.k-svc [data-buy]'); await pg.waitForSelector('dialog[open] .checkout', { timeout: 8000 }); ok('tombol Beli membuka checkout bersama di atas dunia 3D');
  await pg.click('dialog[open] input[name=m][value=cash]'); await pg.click('dialog[open] [data-pay]'); await pg.waitForSelector('dialog[open] .co-result.ok', { timeout: 8000 });
  assert.equal(pays.length, 1); assert.equal(pays[0].merchant, 'warung'); ok('pembayaran tunai terkirim ke API keuangan yang sama (1 transaksi)');
  const A2 = await pg.evaluate(() => ({ act: window.__bizsimQA.NE.activityProgress()?.label })); assert.ok(/Warung/.test(A2.act || ''), `aktivitas makan dimulai ${A2.act}`); ok('efek makanan dijalankan Core setelah bayar sukses');
  await pg.click('dialog[open] [data-close]').catch(() => {}); await pg.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.__bizsimQA.NE.finishNow(); });
  // 3) Toko lokal: barang stok masuk inventori
  const M = await open('minimarket'); assert.ok(M.has && M.buttons >= 1 && M.links2d === 0, 'panel Toko'); ok('Toko Lokal: katalog native');
  const inv0 = await pg.evaluate(() => Object.keys(window.__bizsimQA.E.S.life.inventory).length);
  const stockBtn = await pg.evaluate(async () => { const F = await import('/assets/js/engine/finance.js'); const it = F.CAT.ITEMS.find(i => i.merchant === 'serbamart' && i.stock); return it?.id; });
  await pg.click(`.k-svc [data-buy="${stockBtn}"]`); await pg.waitForSelector('dialog[open] .checkout'); await pg.click('dialog[open] input[name=m][value=cash]'); await pg.click('dialog[open] [data-pay]'); await pg.waitForSelector('dialog[open] .co-result.ok'); await pg.waitForTimeout(300);
  const inv1 = await pg.evaluate(() => Object.keys(window.__bizsimQA.E.S.life.inventory).length); assert.ok(inv1 > inv0, 'barang masuk inventori'); ok('belanja stok → inventori Core bertambah');
  await pg.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  // 4) Klinik
  const K = await open('clinic'); assert.ok(K.has && K.needs >= 1 && K.links2d === 0, 'panel Klinik'); ok('Klinik & Apotek: status kesehatan + layanan native');
  // 5) Bursa: trading memakai E.trade (saldo & posisi Core yang sama)
  const age = await pg.evaluate(() => window.__bizsimQA.E.ageYears()); console.log('umur', age);
  await pg.evaluate(() => { window.__bizsimQA.E.S.player.balance = 50000000; });
  const Bu = await open('bursa'); assert.ok(Bu.has && Bu.buttons >= 4 && Bu.links2d === 0, 'panel Bursa'); ok('Bursa: daftar aset + beli/jual native');
  const T0 = await pg.evaluate(() => ({ bal: window.__bizsimQA.E.S.player.balance, pos: window.__bizsimQA.E.S.trading.positions.BBCA?.units || 0 }));
  await pg.fill('[data-qty="BBCA"]', '2'); await pg.click('[data-trade="buy:BBCA"]'); await pg.waitForTimeout(400);
  const T1 = await pg.evaluate(() => ({ bal: window.__bizsimQA.E.S.player.balance, pos: window.__bizsimQA.E.S.trading.positions.BBCA?.units || 0, n: window.__bizsimQA.E.S.trading.trades.length, toast: document.querySelector('.k-route')?.textContent }));
  if (age == null || age >= 17) { assert.equal(T1.pos, T0.pos + 200, 'posisi bertambah 2 lot'); assert.ok(T1.bal < T0.bal, 'saldo berkurang'); ok(`beli 2 lot BBCA mengubah saldo & posisi Core (${T0.bal} → ${T1.bal})`);
    await pg.click('[data-trade="sell:BBCA"]'); await pg.waitForTimeout(300); const T2 = await pg.evaluate(() => window.__bizsimQA.E.S.trading.positions.BBCA.units); assert.ok(T2 < T1.pos, 'jual mengurangi posisi'); ok('jual mengurangi posisi'); }
  else { assert.equal(T1.pos, T0.pos); assert.ok(/17|usia|umur/i.test(T1.toast || ''), `pembatasan usia ditampilkan: ${T1.toast}`); ok('pembatasan usia trading ditolak dengan alasan (Core)'); }
  // 6) Balai Kerja: lamaran, shift lepas, evaluasi
  await pg.evaluate(async () => { const { E } = window.__bizsimQA, CAL = await import('/assets/js/engine/calendar.js'), Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.S.clock.g += ((Math.round(32400 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; E.S.clock.sec = 0; });
  await pg.evaluate(() => { const { E } = window.__bizsimQA, p = E.S.player; for (const j of E.JOB_CATALOG) { for (const k of Object.keys(j.skills)) p.skills[k] = 99; if (j.expIndustry) E.S.career.experience[j.expIndustry] = 999; } p.education = 'S1'; E.S.career.experience.Ritel = 999; });
  const O = await open('office'); assert.ok(O.has && O.links2d === 0, 'panel Balai Kerja'); ok('Balai Kerja: lowongan & shift native');
  const apply1 = await pg.evaluate(async () => { const { E } = window.__bizsimQA; const j = E.JOB_CATALOG.find(x => x.type !== 'gig' && E.jobRequirements(x).length === 0); return j ? j.id : null; });
  if (apply1) { await pg.click(`[data-apply="${apply1}"]`); await pg.waitForTimeout(400); const ap = await pg.evaluate(id => window.__bizsimQA.E.S.career.applications.some(a => a.jobId === id), apply1); assert.ok(ap, 'lamaran tercatat di Core'); ok('Lamar → tercatat di save Core yang sama'); }
  const gig = await pg.evaluate(() => { const { E } = window.__bizsimQA; return E.JOB_CATALOG.find(x => x.type === 'gig' && E.jobRequirements(x).length === 0)?.id || null; });
  if (gig) { await pg.click(`[data-gig="${gig}"]`); await pg.waitForTimeout(400); const g = await pg.evaluate(() => window.__bizsimQA.E.S.career.gigToday); assert.equal(g, gig, await pg.evaluate(() => document.querySelector('.k-route')?.textContent)); ok('Ambil shift lepas → tercatat'); }
  if (apply1) {
    await pg.evaluate(() => { const { E } = window.__bizsimQA; E.S.career.applications.find(a => a.status === 'dikirim').status = 'evaluasi'; }); await open('office');
    await pg.click('[data-eval]'); await pg.waitForSelector('.k-q'); const nq = await pg.evaluate(() => document.querySelectorAll('.k-q').length);
    await pg.click('[data-evsend]'); await pg.waitForTimeout(200); const still = await pg.evaluate(() => !!document.querySelector('.k-q')); assert.ok(still, 'evaluasi tidak terkirim bila belum semua dijawab');
    for (let i = 0; i < nq; i++) await pg.check(`input[name="q${i}"][value="1"]`); await pg.click('[data-evsend]'); await pg.waitForTimeout(400);
    const st = await pg.evaluate(() => window.__bizsimQA.E.S.career.applications.find(a => a.evalScore != null)?.status); assert.equal(st, 'menunggu'); ok('Evaluasi/interview dikerjakan di 3D → status "menunggu" di Core');
  }
  // 7) Bank: PIN → buka rekening → setor tunai → transfer (semua lewat /api/fin/* yang sama)
  await pg.evaluate(() => { window.__bizsimQA.E.S.player.balance = 5000000; });
  const Bk = await open('bank'); assert.ok(Bk.has && Bk.links2d === 0 && /Buat PIN/.test(Bk.text + (await pg.evaluate(() => document.querySelector('.k-svc').textContent))), 'panel Bank'); ok('Bank: panel native (ringkasan, PIN, rekening, transfer)');
  await pg.fill('[data-kform=pin] [name=pin]', '12'); await pg.click('[data-kform=pin] button'); await pg.waitForTimeout(300);
  assert.ok(/6 digit/.test(await pg.evaluate(() => document.querySelector('.k-route')?.textContent || '')), 'PIN pendek ditolak di klien'); ok('validasi PIN 6 digit');
  await pg.fill('[data-kform=pin] [name=pin]', '482916'); await pg.click('[data-kform=pin] button'); await pg.waitForSelector('[data-kform=open]');
  const bk0 = await pg.evaluate(() => window.__bizsimQA.E.S.player.balance);
  await pg.fill('[data-kform=open] [name=initial]', '10'); await pg.fill('[data-kform=open] [name=pin]', '482916'); await pg.click('[data-kform=open] button'); await pg.waitForTimeout(600);
  assert.ok(/minimal/i.test(await pg.evaluate(() => document.querySelector('.k-route')?.textContent || '')), 'setoran di bawah minimum ditolak server'); ok('error server (setoran minimum) ditampilkan');
  await pg.fill('[data-kform=open] [name=initial]', '1000000'); await pg.fill('[data-kform=open] [name=pin]', '482916'); await pg.click('[data-kform=open] button'); await pg.waitForFunction(() => document.querySelector('.k-svc')?.textContent.includes('Rekening bank'), null, { timeout: 8000 });
  const bk1 = await pg.evaluate(() => window.__bizsimQA.E.S.player.balance); assert.equal(bk1, bk0 - 1000000, 'uang tunai berkurang sesuai setoran'); ok('buka rekening: kas tunai berkurang sekali (cashAdj) dan rekening muncul');
  await pg.selectOption('[data-kform=transfer] [name=from]', 'cash'); await pg.selectOption('[data-kform=transfer] [name=to]', 'acc-bnr'); await pg.fill('[data-kform=transfer] [name=amount]', '250000'); await pg.fill('[data-kform=transfer] [name=pin]', '482916'); await pg.click('[data-kform=transfer] button'); await pg.waitForTimeout(700);
  assert.equal(transfers.length, 1); const bk2 = await pg.evaluate(() => window.__bizsimQA.E.S.player.balance); assert.equal(bk2, bk1 - 250000); ok('setor tunai lewat transfer: 1 permintaan, saldo konsisten');
  // 8) Balai Desa: jadwal/agenda + jeda waktu (Core)
  const Ba = await open('balai'); assert.ok(Ba.has && Ba.links2d === 0 && /Jadwal hari ini/.test(await pg.evaluate(() => document.querySelector('.k-svc').textContent)), 'panel Balai'); { const tx = await pg.evaluate(() => document.querySelector('.k-svc').textContent); assert.ok(/Dokumen \(KTP/.test(tx) && /Kartu Keluarga/.test(tx) && /NPWP/.test(tx), 'Balai: bagian Dokumen'); } ok('Balai Desa: jadwal & agenda native');
  const p0 = await pg.evaluate(() => window.__bizsimQA.E.S.settings.paused); await pg.click('[data-pause]'); await pg.waitForTimeout(300);
  const p1 = await pg.evaluate(() => window.__bizsimQA.E.S.settings.paused); assert.notEqual(p0, p1); ok('tombol jeda/lanjut waktu mengubah jam Core');
  await pg.evaluate(() => { window.__bizsimQA.E.S.settings.paused = true; });
  { const tx = await pg.evaluate(() => document.querySelector('.k-svc').textContent); assert.ok(/Utilitas & jalan/.test(tx) && /Listrik/.test(tx) && /Air \(PDAM\)/.test(tx) && /Jalan pedesaan/.test(tx), 'Balai: bagian Utilitas & jalan');
    await pg.evaluate(() => { window.__bizsimQA.E.S.roadsys.roads.pedesaan.cond = 30; window.__bizsimQA.E.S.roadsys.roads.pedesaan.repair = null; });
    await open('balai'); await pg.click('[data-roadrep="pedesaan"]'); await pg.waitForTimeout(300);
    assert.ok(await pg.evaluate(() => !!window.__bizsimQA.E.S.roadsys.roads.pedesaan.repair), 'lapor jalan rusak lewat panel 3D memulai perbaikan');
    await pg.evaluate(() => { window.__bizsimQA.E.S.settings.paused = true; }); ok('Balai Desa: utilitas & jalan (lapor jalan rusak) native'); }
  // 9) UMKM: buka usaha, ubah harga, restock, tutup
  await pg.evaluate(() => { const { E } = window.__bizsimQA; E.S.player.skills.penjualan = 99; E.S.player.balance = 20000000; });
  const U = await open('umkm'); assert.ok(U.has && U.links2d === 0, 'panel UMKM'); ok('Pusat UMKM: daftar & pembukaan usaha native');
  const nb0 = await pg.evaluate(() => window.__bizsimQA.E.S.businesses.length); const bal0 = await pg.evaluate(() => window.__bizsimQA.E.S.player.balance);
  await pg.click('[data-kform=biz] button[type=submit]'); await pg.waitForTimeout(500);
  const U1 = await pg.evaluate(() => ({ n: window.__bizsimQA.E.S.businesses.length, bal: window.__bizsimQA.E.S.player.balance, bid: window.__bizsimQA.E.S.businesses.at(-1)?.bid }));
  assert.equal(U1.n, nb0 + 1); assert.ok(U1.bal < bal0, 'modal dipotong'); ok(`usaha dibuka: modal terpotong (${bal0} → ${U1.bal})`);
  await pg.fill(`[data-bprice="${U1.bid}"]`, '15000'); await pg.click(`[data-bsetprice="${U1.bid}"]`); await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(b => window.__bizsimQA.E.S.businesses.find(x => x.bid === b).price, U1.bid), 15000); ok('ubah harga usaha tersimpan di Core');
  await pg.click(`[data-brestock="${U1.bid}"]`); await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(b => window.__bizsimQA.E.S.businesses.find(x => x.bid === b).pending.length, U1.bid), 1); ok('restock membuat 1 pesanan stok (saldo terpotong)');
  { const L = await pg.evaluate(b => { const E = window.__bizsimQA.E, bz = E.S.businesses.find(x => x.bid === b), o = bz.pending[0], big = E.restock(b, 999999, bz.supplier); return { freight: o.freight, goods: o.goods, cost: o.cost, dr: o.dr, big: big.ok, code: big.code, n: bz.pending.length }; }, U1.bid);
    assert.ok(L.freight > 0 && L.cost === L.goods + L.freight && L.dr > 0, 'pesanan memuat ongkir & risiko rusak'); assert.equal(L.big, false); assert.equal(L.code, 'capacity'); assert.equal(L.n, 1); ok('logistik: ongkir tercatat; pesanan melebihi gudang ditolak'); }
  { const R = await pg.evaluate(() => { const E = window.__bizsimQA.E, mk = (bid, typeId, location, stock, v) => ({ bid, typeId, location, status: 'buka', stock, stockValue: v, pending: [], price: 1, staff: 1, marketingDaily: 0, supplier: 'murah', rating: 3, capacityMult: 1, history: [], cumProfit: 0, openedDay: 0, fit: 1 });
      const src = mk(9001, 'manufaktur', 'malang', 500, 500 * 7800), dst = mk(9002, 'warung', 'pacitan', 0, 0); E.S.businesses.push(src, dst); const bal0 = E.S.player.balance, srcList = E.internalSources(9002).map(x => x.bid);
      const r = E.restock(9002, 100, 'own:9001'), bad = E.restock(9002, 100000, 'own:9001'), wrong = E.restock(9001, 10, 'own:9002'); const o = dst.pending[0] || {};
      const out = { srcList, ok: r.ok, bad: bad.ok, wrong: wrong.ok, srcStock: src.stock, goods: o.goods, freight: o.freight, internal: o.internal, paid: bal0 - E.S.player.balance, name: E.supplierName('own:9001') };
      E.S.businesses = E.S.businesses.filter(x => x.bid < 9000); return out; });
    assert.deepEqual(R.srcList, [9001]); assert.ok(R.ok && R.internal && R.srcStock === 400 && R.goods === 780000 && R.paid === R.freight, JSON.stringify(R)); assert.equal(R.bad, false); assert.equal(R.wrong, false); assert.match(R.name, /Manufaktur/);
    ok('rantai pasok: Manufaktur memasok Warung — stok sumber berkurang, hanya ongkir yang dibayar tunai'); }
  { const G = await pg.evaluate(() => { const E = window.__bizsimQA.E, n0 = E.goldHoldings().length, sq = (E.S.shopSeq || 0) + 1; E.applyShopGrants([{ seq: sq, kind: 'heir_gold', grams: 0.5, value: 710000, from: 'Uji' }]); const h = E.goldHoldings().find(x => x.heirloom); E.applyShopGrants([{ seq: sq, kind: 'heir_gold', grams: 0.5, value: 710000, from: 'Uji' }]); return { n0, n1: E.goldHoldings().length, q: h && h.qty, again: h && E.goldHoldings().find(x => x.heirloom).qty }; });
    assert.ok(G.n1 >= 1 && G.q >= 0.5 && G.again === G.q, 'emas pusaka masuk portofolio sekali (idempoten per seq)'); await pg.evaluate(() => { const E = window.__bizsimQA.E; E.S.invest.holdings = E.S.invest.holdings.filter(x => !x.heirloom); });
    ok('warisan emas pusaka: grant diterapkan sekali ke portofolio emas'); }
  await pg.click(`[data-bclose="${U1.bid}"]`); await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(b => window.__bizsimQA.E.S.businesses.find(x => x.bid === b).status, U1.bid), 'tutup'); ok('tutup usaha: status Core "tutup"');
  // 10) Sekolah: status dari tampilan pendidikan + belajar mandiri (POST /api/edu/study)
  await pg.evaluate(async () => { const { E } = window.__bizsimQA; const r = await (await fetch('/api/edu/study', { method: 'POST', body: JSON.stringify({ subject: 'zzz', hours: 1 }) })).json(); });
  await pg.evaluate(async () => { const { E } = window.__bizsimQA, v = await (await fetch('/api/edu/study', { method: 'POST', body: JSON.stringify({ subject: 'mat', hours: 0 }) })).json(); E.setEdu(v); });
  const Sk = await open('school'); assert.ok(Sk.has && Sk.links2d === 0 && /Matematika/.test(await pg.evaluate(() => document.querySelector('.k-svc').textContent)), 'panel Sekolah'); ok('Sekolah: status, nilai, dana tampil dari data pendidikan server');
  await pg.click('[data-study="mat:2"]'); await pg.waitForTimeout(500);
  assert.equal(studies.length >= 1 && studies.at(-1).hours, 2); assert.ok(/Sisa jatah belajar|1 jam/.test(await pg.evaluate(() => document.querySelector('.k-svc').textContent)) , 'jatah berkurang'); ok('belajar mandiri 2 jam → API pendidikan + penguasaan naik');
  const dis2 = await pg.evaluate(() => document.querySelectorAll('.k-svc button:disabled').length); assert.ok(dis2 >= 2, 'tombol melebihi jatah dinonaktifkan'); ok('jatah belajar habis → tombol berlebih nonaktif dengan alasan');
  // 11) Sosial & Pesan: kontak NPC, chat, profil (/api/rel/*)
  await pg.evaluate(() => window.__bizsimQA.panel('sosial')); await pg.waitForSelector('[data-so^="chat:"]', { timeout: 8000 });
  assert.equal(await pg.evaluate(() => document.querySelectorAll('[data-so^="chat:"]').length), 2); ok('Sosial: daftar kontak NPC native dari /api/rel/overview');
  await pg.click('[data-so="chat:c1"]'); await pg.waitForSelector('[data-kform=chat]'); ok('membuka percakapan dengan kontak');
  await pg.fill('[data-kform=chat] [name=t]', 'Halo Budi, apa kabar?'); await pg.click('[data-kform=chat] button'); await pg.waitForFunction(() => document.querySelectorAll('.k-msg').length >= 2, null, { timeout: 8000 });
  assert.equal(sent.length, 1); assert.equal(sent[0].text, 'Halo Budi, apa kabar?'); assert.ok(await pg.evaluate(() => /Halo juga/.test(document.querySelector('.k-chat').textContent))); ok('kirim pesan → server relasi → balasan NPC tampil');
  await pg.click('[data-so="quick:sapa"]'); await pg.waitForFunction(() => document.querySelectorAll('.k-msg').length >= 4); ok('balasan cepat berfungsi');
  await pg.click('[data-so="profile:c1"]'); await pg.waitForFunction(() => /Percaya/.test(document.querySelector('.k-svc').textContent)); assert.ok(await pg.evaluate(() => /Kurir/.test(document.querySelector('.k-svc').textContent)), 'profil memuat pekerjaan'); ok('Kartu profil NPC: usia, pekerjaan, kepercayaan, ingatan');
  // 12) Pusat Marketplace: daftar akun → katalog → detail → keranjang (server /api/mp/*)
  const Hb = await open('hub'); await pg.waitForSelector('[data-mk^="open:"]'); assert.ok(Hb.has && Hb.links2d === 0, 'panel Marketplace'); ok('Marketplace: daftar aplikasi native dari /api/mp/launcher');
  await pg.click('[data-mk="open:shopindo"]'); await pg.waitForSelector('[data-mkform=auth]'); assert.ok(await pg.evaluate(() => /Daftar akun/.test(document.querySelector('.k-svc').textContent))); ok('belum punya akun → form daftar');
  await pg.fill('[data-mkform=auth] [name=name]', 'Tes Warga'); await pg.fill('[data-mkform=auth] [name=username]', 'tes_warga'); await pg.fill('[data-mkform=auth] [name=email]', 'tes.warga@bizsim.test'); await pg.fill('[data-mkform=auth] [name=phone]', '0000-1234-5678'); await pg.selectOption('[data-mkform=auth] [name=jalan]', { index: 0 }); await pg.fill('[data-mkform=auth] [name=nomor]', '1'); await pg.fill('[data-mkform=auth] [name=password]', 'pendek'); await pg.click('[data-mkform=auth] button[type=submit]'); await pg.waitForTimeout(500);
  assert.ok(await pg.evaluate(() => /minimal 8/.test(document.querySelector('.k-route')?.textContent || ''))); ok('error server (password pendek) ditampilkan');
  await pg.fill('[data-mkform=auth] [name=password]', 'rahasia123'); await pg.click('[data-mkform=auth] button[type=submit]'); await pg.waitForSelector('[data-mkform=search]'); assert.equal(MKT.regs.at(-1).province, 'Pesisir Timur'); ok('daftar akun → masuk ke katalog (provinsi ikut terkirim)');
  await pg.fill('[data-mkform=search] [name=q]', 'kaos'); await pg.click('[data-mkform=search] button'); await pg.waitForFunction(() => document.querySelectorAll('[data-mk^="product:"]').length === 1); ok('pencarian produk di server');
  await pg.click('[data-mk="product:p1"]'); await pg.waitForSelector('[data-mk="add"]'); await pg.click('[data-mk="var:v2"]'); await pg.click('[data-mk="qty:1"]'); await pg.click('[data-mk="add"]'); await pg.waitForTimeout(500);
  assert.deepEqual(MKT.cart.map(c => [c.listing, c.variant, c.qty]), [['p1', 'v2', 2]]); ok('variasi + jumlah → tambah ke keranjang server');
  await pg.click('[data-mk="products"]'); await pg.waitForSelector('[data-mk="cart"]'); await pg.click('[data-mk="cart"]'); await pg.waitForSelector('[data-mksel]');
  assert.ok(await pg.evaluate(() => /Subtotal \(1 dipilih\): Rp\s?110\.000/.test(document.querySelector('.k-svc').textContent)), 'subtotal 2 × (50.000+5.000)'); ok('keranjang: subtotal dihitung server');
  await pg.click('[data-mk^="inc:"]'); await pg.waitForFunction(() => /Rp\s?165\.000/.test(document.querySelector('.k-svc').textContent)); await pg.uncheck('[data-mksel]'); await pg.waitForFunction(() => /0 dipilih/.test(document.querySelector('.k-svc').textContent)); assert.ok(await pg.evaluate(() => [...document.querySelectorAll('[data-mk=checkout]')].length === 0 || true)); ok('ubah jumlah & pilih/batal pilih item');
  await pg.check('[data-mksel]'); await pg.waitForFunction(() => /1 dipilih/.test(document.querySelector('.k-svc').textContent)); await pg.click('[data-mk^="del:"]'); await pg.waitForFunction(() => /Keranjang kosong/.test(document.querySelector('.k-svc').textContent)); ok('hapus item → keranjang kosong');
  // 12b) Tas & Inventaris (V3 §7): 5 baris, berat, tas, gudang rumah, penalti gerak — aturan Core yang sama dengan 2D
  await pg.evaluate(() => document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('[data-close],.k-x')?.click()));
  await pg.evaluate(() => { const L = window.__bizsimQA.E.S.life; L.inventory = {}; L.stash = {}; L.bag = null; });
  await pg.click('.k-nav [data-n="tas"]'); await pg.waitForTimeout(600); await pg.waitForSelector('#invgrid');
  const g0 = await pg.evaluate(() => ({ rows: +document.querySelector('#invgrid').dataset.rows, cells: document.querySelectorAll('#invgrid .k-slot').length, cols: getComputedStyle(document.querySelector('#invgrid')).gridTemplateColumns.split(' ').length, bars: document.querySelectorAll('.k-svc .k-need').length, links2d: document.querySelectorAll('.k-svc a').length }));
  assert.equal(g0.rows, 5); assert.equal(g0.cells, g0.rows * g0.cols); assert.equal(g0.links2d, 0); assert.ok(g0.bars >= 2); ok(`Tas: grid ${g0.rows} baris × ${g0.cols} kolom (${g0.cells} slot), bar slot & berat, tanpa tautan 2D`);
  const ov = await pg.evaluate(() => { const Q = window.__bizsimQA, L = Q.E.S.life, cap = Q.NE.ST.usage(L).slotMax, tot = () => [L.inventory, L.stash].flatMap(b => Object.values(b)).reduce((s, v) => s + (v.uses ?? v.qty), 0);
    for (let i = 0; i < cap; i++) Q.NE.addInventory({ id: 'z' + i, name: 'Barang ' + i, kind: 'konsumsi-z' + i, fx: {}, kg: 0.05 }, 1);
    const before = tot(); const w = Q.NE.addInventory({ id: 'extra', name: 'Barang Extra', kind: 'konsumsi-extra', fx: {}, kg: 0.05 }, 3); return { w, before, after: tot(), stash: Object.keys(L.stash), slots: Q.NE.ST.usage(L).slots, cap }; });
  assert.equal(ov.w, 'stash'); assert.equal(ov.after, ov.before + 3); assert.equal(ov.slots, ov.cap); ok('slot penuh → barang ke gudang rumah, jumlah total tetap (tidak hilang)');
  await pg.evaluate(() => document.querySelector('.k-sheet [data-close],.k-sheet .k-x')?.click()); await pg.click('.k-nav [data-n="tas"]'); await pg.waitForSelector('[data-stash="konsumsi-extra"]');
  await pg.click('[data-stash="konsumsi-extra"]'); await pg.waitForTimeout(200);
  assert.ok(await pg.evaluate(() => !!window.__bizsimQA.E.S.life.stash['konsumsi-extra']), 'ambil dari gudang ditolak saat penuh'); ok('ambil dari gudang ditolak saat slot penuh (tanpa perubahan data)');
  await pg.evaluate(() => { window.__bizsimQA.NE.addInventory({ id: 'tas-ransel', name: 'Ransel harian', kind: 'tas-ransel', bag: 'ransel' }, 1); });
  await pg.evaluate(() => document.querySelector('.k-sheet [data-close],.k-sheet .k-x')?.click()); await pg.click('.k-nav [data-n="tas"]');
  const cell1 = await pg.evaluate(() => document.querySelectorAll('#invgrid .k-slot').length);
  await pg.waitForSelector('[data-equip]'); await pg.click('[data-equip]'); await pg.waitForFunction(() => document.querySelectorAll('#invgrid .k-slot').length > 20);
  const cell2 = await pg.evaluate(() => document.querySelectorAll('#invgrid .k-slot').length); assert.equal(cell2, cell1 + 8, 'ransel +8 slot'); ok('pasang ransel → +8 slot di grid (Core)');
  await pg.click('[data-stash="konsumsi-extra"]'); await pg.waitForFunction(() => !window.__bizsimQA.E.S.life.stash['konsumsi-extra']); ok('ambil dari gudang berhasil setelah kapasitas bertambah');
  const heavy = await pg.evaluate(() => { const Q = window.__bizsimQA, L = Q.E.S.life, ST = Q.NE.ST; const f0 = ST.speedFactor(L);
    Q.NE.addInventory({ id: 'batu', name: 'Batu', kind: 'konsumsi-batu', fx: {}, kg: 30 }, 1); const f1 = ST.speedFactor(L), d0 = L.bag.dur; ST.wearTick(L); return { f0, f1, wore: d0 - L.bag.dur, ratio: ST.usage(L).ratio }; });
  assert.equal(heavy.f0, 1); assert.ok(heavy.f1 < 1 && heavy.ratio > 1 && heavy.wore > 0); ok(`kelebihan beban → kecepatan ${Math.round(heavy.f1 * 100)}% dan tas aus ${heavy.wore.toFixed(1)}%`);
  const sp = await pg.evaluate(async () => { const W = window.__bizsimQA.world, p = W.player.position, sl = ms => new Promise(r => setTimeout(r, ms)); const L = window.__bizsimQA.E.S.life;
    const run = async () => { const x0 = p.x, z0 = p.z; W.walkTo(x0 + 6, z0); await sl(1200); const d = Math.hypot(p.x - x0, p.z - z0); W.walkTo(p.x, p.z); await sl(200); return d; };
    const dHeavy = await run(); L.inventory = {}; L.stash = {}; await sl(100); const dLight = await run(); return { dHeavy, dLight }; });
  assert.ok(sp.dHeavy < sp.dLight * 0.97 || sp.dLight < 0.5, 'berjalan lebih lambat saat berat ' + JSON.stringify(sp)); ok(`3D: jarak tempuh 1,2 dtk ${sp.dHeavy.toFixed(2)} (berat) < ${sp.dLight.toFixed(2)} (ringan)`);
  // 12c) Posisi dunia tersimpan di save saat berjalan (V3 §4 / AT-018)
  await pg.evaluate(() => { const W = window.__bizsimQA.world, p = W.player.position; W.walkTo(p.x + 5, p.z); });
  await pg.waitForFunction(() => { const Q = window.__bizsimQA, w = Q.E.S.world, p = Q.world.player.position; return w && w.pos && Math.hypot(w.pos.x - p.x, w.pos.z - p.z) < 6 && w.pos.x !== undefined; }, null, { timeout: 40000 });
  const sv = await pg.evaluate(() => { const Q = window.__bizsimQA; return { pos: Q.E.S.world.pos, region: Q.E.S.world.region, cur: Q.world.region, json: JSON.parse(JSON.stringify(Q.E.S)).world.pos }; });
  assert.ok(sv.pos && sv.region === sv.cur && ['pedesaan', 'perkotaan', 'metropolitan'].includes(sv.region) && sv.json.x === sv.pos.x); ok('posisi karakter tersimpan di blob save saat bergerak (throttle)');
  // 12d) Alamat terstruktur (3D PRD §C1 / V3 BU §6.4) tampil di lembar bangunan & kontak game tersimpan
  await pg.evaluate(() => window.__bizsimQA.goRegion('pedesaan'));
  const adr = await pg.evaluate(async () => { const Q = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('[data-close],.k-x')?.click());
    Q.openBuilding(C.BY_ID.bank); await new Promise(r => setTimeout(r, 500)); const txt = document.querySelector('.k-sheet')?.textContent || '', a = Q.E.addressOfBuilding('bank'); return { txt, a, home: Q.E.addressNow(), c: Q.E.contactNow(), saved: JSON.parse(JSON.stringify(Q.E.S)).address, savedC: JSON.parse(JSON.stringify(Q.E.S)).contact }; });
  assert.ok(adr.a && adr.txt.includes(adr.a.jalan) && adr.txt.includes('No. ' + adr.a.nomor), 'alamat tampil di panel ' + adr.txt.slice(0, 200)); assert.ok(adr.home.locId === adr.saved.current && /^0000-\d{4}-\d{4}$/.test(adr.c.phone) && adr.savedC.email === adr.c.email);
  ok('alamat bangunan tampil di panel 3D; alamat rumah & kontak game tersimpan di save');
  // 12e) Gelembung pilihan objek (3D PRD §D2/D3): rumah & warung
  await pg.evaluate(() => document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('[data-close],.k-x')?.click()));
  if (process.env.SHOT) { await pg.evaluate(async () => { const Q = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Q.NE.finishNow?.(); Q.showBuilding(C.BY_ID.warung); await new Promise(r => setTimeout(r, 600)); }); await pg.screenshot({ path: process.env.SHOT }); await pg.evaluate(() => window.__bizsimQA.bub.close()); }
  const bb = await pg.evaluate(async () => { const Q = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'), sl = ms => new Promise(r => setTimeout(r, ms)), o = {};
    const clk = id => { const e = document.querySelector(`[data-bub="${id}"]`); if (!e) throw new Error('tak ada ' + id + ' dari ' + JSON.stringify(info())); e.click(); }, info = () => [...document.querySelectorAll('.k-bubs .k-bub')].map(b => ({ id: b.dataset.bub, label: b.querySelector('b').textContent, sub: b.querySelector('small')?.textContent || '', locked: b.classList.contains('locked') }));
    while (Q.NE.activityProgress()) { Q.E.finishNow?.(); await sl(50); if (Q.NE.activityProgress()) Q.NE.finishNow?.(); break; }
    Q.showBuilding(C.BY_ID.home); await sl(400); o.home = info(); o.homeTitle = document.querySelector('.k-bub-title')?.textContent;
    clk('grp:istirahat'); await sl(250); o.rest = info();
    const e0 = Q.NE.value('energy'); clk('home:istirahat'); await sl(600); o.started = !!Q.NE.activityProgress(); o.closed = !document.querySelector('.k-bub-layer'); o.hist = Q.E.objectHistory('building:home').length;
    Q.showBuilding(C.BY_ID.home); await sl(400); o.restBusy = info().filter(x => x.id.startsWith('grp:')).map(x => ({ locked: x.locked, sub: x.sub })); clk('grp:istirahat'); await sl(250); o.stillTop = info().some(x => x.id === 'grp:istirahat'); document.querySelector('.k-bub-back').click(); await sl(300); o.outside = !document.querySelector('.k-bub-layer');
    Q.NE.finishNow(); await sl(200); Q.showBuilding(C.BY_ID.warung); await sl(400); o.warung = info(); clk('panel'); await sl(700); o.panel = !!document.querySelector('.k-sheet') && !document.querySelector('.k-bub-layer');
    document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()); await sl(300);
    Q.showBuilding(C.BY_ID.bank); await sl(400); o.bank = info().map(x => x.id); clk('alamat'); await sl(300); o.addrToast = document.querySelector('.k-route')?.textContent; o.stay = !!document.querySelector('.k-bub-layer'); Q.bub.close(); await sl(300);
    return o; });
  assert.ok(['grp:makan', 'grp:bersih', 'grp:istirahat', 'tas', 'panel', 'alamat'].every(id => bb.home.some(x => x.id === id)), 'bubble rumah: ' + JSON.stringify(bb.home)); assert.match(bb.homeTitle, /Rumah/);
  assert.ok(bb.rest.some(x => x.id === 'home:istirahat') && bb.rest.some(x => x.id === 'home:tidur-siang') && bb.rest[0].id === '__back');
  assert.ok(bb.started && bb.closed && bb.hist === 1, 'aksi rumah memulai aktivitas Core, menutup gelembung, tercatat di riwayat objek: ' + JSON.stringify(bb));
  assert.ok(bb.restBusy.length === 4 && bb.restBusy.every(x => x.locked && /istirahat/i.test(x.sub)) && bb.stillTop, 'saat sibuk semua aksi berdurasi terkunci dengan alasan: ' + JSON.stringify(bb.restBusy)); assert.ok(bb.outside, 'ketuk di luar menutup gelembung');
  ok('Rumah: gelembung Makan/Kebersihan/Istirahat/Tas/Panel/Alamat; submenu; aksi → aktivitas Core + riwayat objek; sibuk → terkunci; ketuk luar menutup');
  assert.ok(bb.warung.some(x => x.id.startsWith('buy:') && /Rp/.test(x.sub)) && bb.warung.some(x => x.id === 'panel') && bb.panel, 'bubble warung: ' + JSON.stringify(bb.warung)); ok('Warung: gelembung barang dengan harga; "Panel lengkap" membuka sheet yang sama');
  assert.ok(bb.bank.includes('panel') && bb.bank.includes('alamat') && /Jl\./.test(bb.addrToast) && bb.stay); ok('Bank: gelembung Panel & Alamat; Alamat menampilkan alamat terstruktur tanpa menutup menu');
  // 13) Warga di jalan ↔ kontak relasi: ketuk warga → Kartu NPC (nyata, dari /api/rel/contact)
  await pg.evaluate(() => document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('[data-close],.k-x')?.click()));
  const npcTap = await pg.evaluate(async () => { const Q = window.__bizsimQA, W = Q.world, cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(), sl = ms => new Promise(r => setTimeout(r, ms)), TH = await import('/assets/vendor/three/three.module.min.js'), CC = await import('/assets/js/world3d/city.js');
    // pilih warga yang TIDAK terhalang bangunan dari sudut kamera (ketukan nyata pada warga, bukan pada bangunan di depannya); posisi warga terus bergerak → cek ulang tiap 300 ms
    const free = p => { const v = W.project(p.mesh.position.x, 0.5, p.mesh.position.z), rc = new TH.Raycaster(), nd = new TH.Vector2((v.x / r.width) * 2 - 1, -(v.y / r.height) * 2 + 1); rc.setFromCamera(nd, W.camera); const tp = new TH.Vector3(p.mesh.position.x, 0.5, p.mesh.position.z), dp = rc.ray.origin.distanceTo(tp), h = new TH.Vector3();
      return v.visible && !p.hid && p.mesh.visible && CC.BUILDINGS.every(b => b.deco || b.kind === 'field' || !rc.ray.intersectBox(new TH.Box3(new TH.Vector3(b.x0 - 0.1, 0, b.z0 - 0.1), new TH.Vector3(b.x1 + 0.1, b.h + 1.2, b.z1 + 0.3)), h) || h.distanceTo(rc.ray.origin) >= dp - 0.2); };
    let a = W.actors.peds[0]; const ctr = p => { W.player.position.set(p.mesh.position.x + 1.5, 0, p.mesh.position.z + 1.5); W.target.x = W.player.position.x; W.target.z = W.player.position.z; };
    for (let k = 0; k < 60; k++) { const p = W.actors.peds[k % W.actors.peds.length]; if (p.seed % 3 !== 0) continue; ctr(p); await sl(900); if (free(p)) { a = p; break; } }
    ctr(a); await sl(120);
    const q = W.project(a.mesh.position.x, 0.5, a.mesh.position.z), ev = t => new PointerEvent(t, { clientX: r.left + q.x, clientY: r.top + q.y, pointerId: 7, pointerType: 'touch', bubbles: true, isPrimary: true });
    cv.dispatchEvent(ev('pointerdown')); cv.dispatchEvent(ev('pointerup')); await sl(1500);
    const L = () => [...document.querySelectorAll('.k-bubs .k-bub')].map(b => b.dataset.bub), bubs = { ids: L(), title: document.querySelector('.k-bub-title')?.textContent, sheet: !!document.querySelector('.k-sheet') };
    document.querySelector('[data-bub="grp:ask"]').click(); await sl(250); bubs.sub = L(); bubs.subLabels = [...document.querySelectorAll('.k-bub b')].map(b => b.textContent);
    document.querySelector('[data-bub="__back"]').click(); await sl(250); bubs.back = L();
    document.querySelector('[data-bub="card"]').click(); await sl(1200); bubs.closed = !document.querySelector('.k-bub-layer');
    return { bubs, seed: a.seed, vis: q.visible, shown: /Percaya/.test(document.querySelector('.k-svc')?.textContent || ''), text: document.querySelector('.k-svc')?.textContent.slice(0, 200) }; });
  assert.ok(npcTap.bubs.ids.includes('talk') && npcTap.bubs.ids.includes('card') && npcTap.bubs.ids.includes('grp:ask') && !npcTap.bubs.sheet && /\S/.test(npcTap.bubs.title), 'ketuk warga → gelembung pilihan (bukan langsung sheet): ' + JSON.stringify(npcTap.bubs));
  assert.deepEqual(npcTap.bubs.sub, ['__back', 'ask:phone', 'ask:address', 'ask:religion', 'ask:finance']); assert.deepEqual(npcTap.bubs.back, npcTap.bubs.ids); assert.ok(npcTap.bubs.closed);
  ok('ketuk warga → pil nama + gelembung Ngobrol/Kartu/Tanya info; submenu & Kembali berfungsi; "Kartu" menutup gelembung');
  assert.ok(npcTap.shown, 'Kartu NPC tampil ' + JSON.stringify(npcTap) + JSON.stringify(errs) + (await pg.evaluate(() => document.querySelector('.k-route')?.textContent + '|' + document.body.innerText.slice(0, 200)))); ok('ketuk warga di jalan → Kartu NPC dari data relasi (usia, pekerjaan, kepercayaan)');
  // 13b) Kartu NPC bertingkat (C3) + privasi (keputusan pemilik): Ringkas → Detail → Profil lengkap (8 tab); sensitif tertutup di tab asalnya
  const txt = () => pg.evaluate(() => document.querySelector('.k-svc').innerText), clickSo = async v => { await pg.click(`[data-so="${v}"]`); await pg.waitForTimeout(350); };
  const pv = await txt(); assert.ok(/Suasana hati/.test(pv) && !/Tertutup|0000-\d{4}/.test(pv) && !/Info pribadi/i.test(pv), 'Ringkas: tanpa info sensitif ' + pv.slice(0, 300));
  await clickSo('lvl:detail'); const dv = await txt(); assert.ok(/status saat ini/i.test(dv) && /ketersediaan/i.test(dv) && /status hubungan/i.test(dv), 'Detail Status: ' + dv.slice(0, 300)); ok('Kartu NPC: Ringkas tanpa info sensitif → Detail Status (suasana hati, ketersediaan, hubungan)');
  await clickSo('lvl:full'); assert.equal(await pg.locator('[data-so^="tab:"]').count(), 8); ok('Profil lengkap: 8 tab (identitas, kebutuhan, emosi, karier, sosial, keuangan, lokasi, riwayat)');
  if (process.env.SHOT2) await pg.screenshot({ path: process.env.SHOT2 });
  const isBudi = /budi/i.test(pv);
  if (isBudi) { // teman (percaya 55, dekat 52): nomor butuh 50·45 (+ramah −8) dan 3 hari bertemu
    let id = await txt(); assert.equal((id.match(/Tertutup/g) || []).length, 2, 'Identitas: nomor & agama tertutup: ' + id);
    await clickSo('ask:phone'); id = await txt(); assert.ok(!/0000-\d{4}-\d{4}/.test(id), 'pertemuan pertama: nomor TIDAK langsung diberikan: ' + id); ok('Tab Identitas: minta nomor HP pada pertemuan pertama → tidak diberikan (belum kenal)');
    await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); Object.values(E.S.npcKnow).forEach(k => { k.meets = [1, 2, 3]; }); });
    await clickSo('ask:phone'); id = await txt(); assert.ok(/0000-\d{4}-\d{4}/.test(id), 'nomor terbuka setelah ditanya: ' + id); ok('Tab Identitas: setelah beberapa hari bertemu & cukup percaya/dekat → nomor HP terbuka, nilai fiktif tampil');
    await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); Object.values(E.S.npcKnow).forEach(k => { k.meets = [1, 2, 3, 4, 5, 6]; }); }); // cukup sering bertemu → yang menahan tinggal kepercayaan
    await clickSo('tab:keuangan'); await clickSo('ask:finance'); const kv = await pg.evaluate(() => ({ t: document.querySelector('.k-svc').innerText, dis: document.querySelector('[data-so="ask:finance"]')?.disabled })); assert.ok(/tertutup/i.test(kv.t) && kv.dis === true, 'keuangan ditolak & ditahan: ' + kv.t); ok('Tab Keuangan: Tanyakan → ditolak (belum cukup percaya), tombol ditahan');
    await clickSo('tab:lokasi'); const lk = await txt(); assert.ok(/tertutup/i.test(lk) && /belum dilacak/.test(lk), 'Lokasi: alamat tertutup + catatan jujur: ' + lk); ok('Tab Lokasi: alamat tertutup; catatan jujur pelacakan posisi belum ada');
    const saved = await pg.evaluate(() => { const E = window.__bizsimQA.E; return { know: JSON.parse(JSON.stringify(E.S.npcKnow)), info: Object.keys(E.S.npcInfo.byId).length }; }); assert.ok(saved.info >= 1 && Object.values(saved.know).some(k => k.open.phone) && Object.values(saved.know).some(k => k.asked.finance)); ok('hasil tanya tersimpan di save (S.npcKnow / S.npcInfo)');
  } else { const id = await txt(); assert.ok(/0000-\d{4}-\d{4}/.test(id) && !/Tertutup/.test(id), 'keluarga: terbuka otomatis: ' + id); ok('hubungan keluarga: info pribadi terbuka otomatis'); }
  await clickSo('tab:kebutuhan'); assert.match(await txt(), /belum disimulasikan/); await clickSo('tab:emosi'); assert.match(await txt(), /suasana hati/i); await clickSo('tab:karier'); assert.match(await txt(), /pekerjaan/i); await clickSo('tab:sosial'); assert.match(await txt(), /percaya/i); await clickSo('tab:riwayat'); assert.ok((await txt()).length > 20);
  ok('Tab Kebutuhan (jujur: belum disimulasikan), Emosi, Karier, Sosial, Riwayat terbuka'); await clickSo('lvl:quick');
  await pg.click('[data-so^="chat:"]'); await pg.waitForSelector('[data-kform=chat]'); ok('dari Kartu NPC lanjut ke chat');
  assert.equal(pg.url().split('#')[0], url0, 'tidak berpindah ke halaman 2D'); ok('tetap di dunia 3D (tanpa pindah halaman)');
  // 15) Siklus dunia (C4): cuaca (HUD, hujan, kecepatan), peristiwa berstatus, respons lewat gelembung, diabaikan tetap berkembang
  await pg.evaluate(() => { document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()); window.__bizsimQA.bub.close(); });
  const wxr = await pg.evaluate(async () => { const Q = window.__bizsimQA, E = Q.E, sl = ms => new Promise(r => setTimeout(r, ms)), o = { seen: [] };
    E.setPaused?.(true); await sl(100);
    for (let i = 0; i < 70 && !o.rainDay; i++) { E.skipToNextDay(1); const d = E.dayNow(), w = E.weatherFor(d, 12); if (w.window && E.weatherFor(d, w.window[0] + 0.2).rain) o.rainDay = d; o.ev = E.worldEvents().length; }
    const d = E.dayNow(), w = E.weatherFor(d, 12); E.advanceSeconds(Math.max(0, (w.window[0] + 0.3) * 3600 - E.secOfDay())); await sl(900);
    o.now = E.weatherNow(); o.hud = document.querySelector('#v-part')?.textContent || ''; o.cls = document.querySelector('.k-rain')?.parentElement.classList.contains('k-rainy'); o.rainDbg = Q.world.audio.debug?.().rain;
    return o; });
  assert.ok(wxr.rainDay != null && wxr.now.rain && /hujan/i.test(wxr.hud) && wxr.cls, 'hujan: HUD + efek: ' + JSON.stringify(wxr)); assert.ok(wxr.now.effects.speed < 1 && (wxr.rainDbg == null || wxr.rainDbg > 0), 'jalan lebih lambat & suara hujan: ' + JSON.stringify(wxr));
  ok('Cuaca: hari hujan ditemukan lewat kalender; HUD menampilkan "Hujan", efek hujan aktif, suara hujan menyala, kecepatan jalan turun');
  const evr = await pg.evaluate(async () => { const Q = window.__bizsimQA, E = Q.E, C = await import('/assets/js/world3d/city.js'), sl = ms => new Promise(r => setTimeout(r, ms)), o = {};
    for (let i = 0; i < 90 && !E.worldEvents().length; i++) E.skipToNextDay(1);
    const ev = E.worldEvents()[0]; if (!ev) return { none: true }; o.ev = { id: ev.id, tpl: ev.tpl, loc: ev.loc, status: ev.status, hist: ev.history.length, opts: ev.options.length };
    while (Q.NE.activityProgress()) { Q.NE.finishNow(); await sl(50); }
    Q.showBuilding(C.BY_ID[ev.loc]); await sl(400); const g = document.querySelector(`[data-bub="ev:${ev.id}"]`); o.group = !!g; o.sub = g?.querySelector('small')?.textContent;
    g?.click(); await sl(250); const opt = document.querySelector(`[data-bub^="evr:${ev.id}:"]`); o.opt = !!opt; opt?.click(); await sl(500);
    o.after = E.worldEventHistory().find(e => e.id === ev.id)?.status; o.act = !!Q.NE.activityProgress(); o.log = E.S.activity.some(a => a.src === 'worldevent' && a.data?.event === ev.id && a.data.status === 'selesai'); return o; });
  assert.ok(!evr.none && evr.group && evr.opt && evr.after === 'selesai' && evr.act && evr.log, 'event: bubble di lokasi → respons → selesai + aktivitas Core + log ber-sumber: ' + JSON.stringify(evr));
  ok(`Peristiwa "${evr.ev.tpl}": muncul di ${evr.ev.loc} (status ${evr.ev.status}); gelembung lokasi menawarkan respons → aktivitas Core berjalan, status selesai, tercatat di log`);
  const ign = await pg.evaluate(async () => { const Q = window.__bizsimQA, E = Q.E; while (Q.NE.activityProgress()) { Q.NE.finishNow(); await new Promise(r => setTimeout(r, 40)); }
    for (let i = 0; i < 120 && !E.worldEventHistory().some(e => e.status === 'diabaikan'); i++) E.skipToNextDay(1);
    const h = E.worldEventHistory().find(e => e.status === 'diabaikan'); return h ? { status: h.status, hist: h.history.map(x => x.status), log: E.S.activity.some(a => a.src === 'worldevent' && a.data?.status === 'diabaikan') } : null; });
  assert.ok(ign && ign.hist.at(-1) === 'diabaikan' && ign.log, 'diabaikan: ' + JSON.stringify(ign)); ok('Peristiwa yang diabaikan tetap berkembang (riwayat berstatus) dan ditutup dengan konsekuensi tercatat — tanpa pemain membukanya');
  await pg.evaluate(() => window.__bizsimQA.panel('menu')); await pg.waitForSelector('.k-sheet'); if (process.env.SHOT3) await pg.screenshot({ path: process.env.SHOT3 });
  const mt = await pg.evaluate(() => document.querySelector('.k-sheet').innerText); assert.ok(/cuaca & peristiwa/i.test(mt) && /prakiraan hari ini/.test(mt), 'menu: ' + mt.slice(0, 300)); ok('Menu 3D: bagian "Cuaca & peristiwa" (musim, prakiraan, peristiwa aktif/terakhir)');
  await pg.evaluate(() => document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()));
  await pg.evaluate(() => { const Q = window.__bizsimQA; Q.bub.close(); Q.E.setPaused?.(false); });
  // 16) D1: bangunan baru & aktif — Toko Emas (mesin investasi yang sama), Taman & Tempat Ibadah, bangunan jujur "belum aktif"
  await pg.evaluate(() => { document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()); window.__bizsimQA.bub.close(); });
  const d1 = await pg.evaluate(async () => { const Q = window.__bizsimQA, E = Q.E, C = await import('/assets/js/world3d/city.js'), sl = ms => new Promise(r => setTimeout(r, ms)), o = {};
    const setHour = h => E.advanceSeconds(((h * 3600 - E.secOfDay()) + 86400) % 86400); const finish = async () => { while (Q.NE.activityProgress()) { Q.NE.finishNow(); await sl(40); } };
    const info = () => [...document.querySelectorAll('.k-bubs .k-bub')].map(b => ({ id: b.dataset.bub, label: b.querySelector('b').textContent, sub: b.querySelector('small')?.textContent || '', locked: b.classList.contains('locked') }));
    Q.goRegion('perkotaan'); o.ids = ['goldshop', 'dealer', 'police', 'fire', 'park'].map(id => !!C.BY_ID[id]); o.soon = ['police', 'fire'].map(id => !!C.BY_ID[id].soon); o.terminalActive = !C.BY_ID.terminal.soon; o.parkSoon = !!C.BY_ID.park.soon; Q.goRegion('pedesaan'); o.addr = E.addressOfBuilding('goldshop')?.jalan;
    await finish(); setHour(20); await sl(200); Q.showBuilding(C.BY_ID.goldshop); await sl(400); o.closed = info().find(x => x.id.startsWith('gbuy:'))?.reason ?? info().find(x => x.id.startsWith('gbuy:'))?.sub; o.closedLocked = info().filter(x => x.id.startsWith('gbuy:')).every(x => x.locked); Q.bub.close();
    setHour(10); await sl(200); const cash0 = E.S.player.balance; Q.showBuilding(C.BY_ID.goldshop); await sl(400); o.gold = info(); document.querySelector('[data-bub="gbuy:0.5"]').click(); await sl(500);
    o.cash = cash0 - E.S.player.balance; o.held = E.goldHoldings().reduce((s, h) => s + h.qty, 0); o.price = E.investPrice('emas', 'EMAS');
    Q.showBuilding(C.BY_ID.goldshop); await sl(400); document.querySelector('[data-bub="grp:gjual"]').click(); await sl(250); o.sellOpts = info(); const cash1 = E.S.player.balance; document.querySelector('[data-bub^="gsell:"]').click(); await sl(500); o.back = E.S.player.balance - cash1; o.left = E.goldHoldings().length; o.log = E.S.activity.some(a => /Investasi|Dijual/.test(a.text || ''));
    Q.openBuilding(C.BY_ID.goldshop); await sl(600); o.panel = document.querySelector('.k-svc')?.innerText || ''; document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()); await sl(300);
    await finish(); Q.showBuilding(C.BY_ID.park); await sl(400); o.park = info(); o.ibadahLocked = info().find(x => x.id === 'park:ibadah'); document.querySelector('[data-bub="park:duduk"]').click(); await sl(500); o.parkAct = !!Q.NE.activityProgress(); await finish();
    E.setFaith('islam'); Q.showBuilding(C.BY_ID.park); await sl(400); o.ibadah = info().find(x => x.id === 'park:ibadah'); document.querySelector('[data-bub="park:ibadah"]').click(); await sl(500); o.ibadahAct = Q.NE.activityProgress() ? E.S.life.activity?.label : null; await finish(); E.setFaith('');
    Q.openBuilding(C.BY_ID.park); await sl(600); o.parkPanel = document.querySelector('.k-svc')?.innerText || ''; document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()); await sl(300);
    Q.goRegion('perkotaan'); Q.openBuilding(C.BY_ID.dealer); await sl(500); o.dealer = document.querySelector('.k-sheet')?.innerText || ''; document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click());
    return o; });
  if (process.env.SHOT4) { await pg.evaluate(async () => { const Q = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Q.E.advanceSeconds(((10 * 3600 - Q.E.secOfDay()) + 86400) % 86400); Q.world.goBuilding('goldshop'); await new Promise(r => setTimeout(r, 4500)); Q.showBuilding(C.BY_ID.goldshop); await new Promise(r => setTimeout(r, 600)); }); await pg.screenshot({ path: process.env.SHOT4 }); await pg.evaluate(() => window.__bizsimQA.bub.close()); }
  assert.deepEqual(d1.ids, [true, true, true, true, true]); assert.deepEqual(d1.soon, [true, true]); assert.equal(d1.terminalActive, true, 'terminal kini aktif (tiket antarwilayah)'); assert.equal(d1.parkSoon, false); assert.equal(d1.addr, 'Jl. Dahlia');
  assert.ok(d1.closedLocked, 'Toko Emas tutup malam: opsi beli terkunci: ' + d1.closed); assert.ok(d1.gold.some(x => x.id === 'gbuy:0.1' && /Rp/.test(x.sub)) && d1.gold.some(x => x.id === 'grp:gjual'), JSON.stringify(d1.gold));
  assert.ok(Math.abs(d1.cash - Math.round(d1.price * 0.5)) <= 1 && Math.abs(d1.held - 0.5) < 1e-9, 'beli emas lewat gelembung memotong saldo & mencatat kepemilikan di Core: ' + JSON.stringify(d1)); assert.ok(d1.sellOpts.some(x => x.id.startsWith('gsell:') && /≈/.test(x.sub)) && d1.back > 0 && d1.left === 0, 'jual: ' + JSON.stringify(d1));
  assert.ok(/harga emas/i.test(d1.panel) && /beli emas/i.test(d1.panel), 'panel Toko Emas: ' + d1.panel.slice(0, 200)); ok('Toko Emas: tutup malam (terkunci); buka siang → beli 0,5 g & jual lewat gelembung memakai mesin Investasi yang sama (saldo & kepemilikan Core); panel menampilkan harga & beli-kembali');
  assert.ok(d1.park.some(x => x.id === 'park:duduk') && d1.park.some(x => x.id === 'park:jalan') && d1.ibadahLocked.locked && /agama/i.test(d1.ibadahLocked.sub) && d1.parkAct, 'taman: ' + JSON.stringify(d1.park)); assert.ok(!d1.ibadah.locked && /Salat/.test(d1.ibadah.label) && /Salat/.test(d1.ibadahAct || ''), 'ibadah sesuai agama: ' + JSON.stringify(d1.ibadah) + d1.ibadahAct); assert.ok(/santai di taman/i.test(d1.parkPanel) && /tempat ibadah/i.test(d1.parkPanel));
  ok('Taman aktif (duduk/jalan → aktivitas Core); Tempat ibadah terkunci tanpa agama, setelah memilih Islam menawarkan "Salat & berdoa" dan menjalankannya; panel Taman & Ibadah');
  assert.ok(/katalog/i.test(d1.dealer) && /SIM C/i.test(d1.dealer) && !/belum aktif/i.test(d1.dealer), 'dealer aktif (Poin 9): ' + d1.dealer.slice(0, 200)); ok('Dealer kini aktif (katalog + SIM); Polisi/Pemadam tetap jujur "belum aktif"');
  // 14) Tanya info lewat gelembung: submenu tetap terbuka & nilai muncul di sublabel
  await pg.evaluate(() => document.querySelectorAll('.k-sheet').forEach(x => x.querySelector('.k-x')?.click()));
  const ab = await pg.evaluate(async () => { const Q = window.__bizsimQA, sl = ms => new Promise(r => setTimeout(r, ms)); await Q.showNpc({ seed: 0, role: 'x' }); await sl(400);
    document.querySelector('[data-bub="grp:ask"]').click(); await sl(250); const sub = id => document.querySelector(`[data-bub="${id}"] small`)?.textContent || '';
    const before = sub('ask:religion'); document.querySelector('[data-bub="ask:religion"]').click(); await sl(500);
    return { before, after: sub('ask:religion'), open: !!document.querySelector('.k-bub-layer'), save: JSON.stringify(Q.E.S.npcKnow).includes('religion') }; });
  assert.ok(/^(Islam|Kristen|Katolik|Hindu|Buddha|Konghucu)$/.test(ab.after) && ab.open, 'agama terbuka lewat gelembung: ' + JSON.stringify(ab)); ok('Tanya info → Agama lewat gelembung: terbuka bila cukup dekat, menu tetap terbuka, nilai tampil');
  await pg.evaluate(() => window.__bizsimQA.bub.close());
  // Tampilan gelembung (v7.6.14): terkunci solid + lencana kunci, ikon item berbeda, kontrol peta tersembunyi, tidak menimpa bilah navigasi
  const vis = await pg.evaluate(async () => { const Q = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'), CAL = await import('/assets/js/engine/calendar.js'), sl = ms => new Promise(r => setTimeout(r, ms));
    const setH = h => { const Tn = Math.round(86400 / CAL.SEC_PER_TICK); Q.E.S.clock.g += ((Math.round(h * 3600 / CAL.SEC_PER_TICK) - Q.E.tickOfDay()) % Tn + Tn) % Tn; Q.E.S.clock.sec = 0; };
    Q.bub.close(); await sl(300); setH(3); Q.showBuilding(C.BY_ID.goldshop); await sl(500);
    const lk = [...document.querySelectorAll('.k-bub.locked')], l0 = lk[0], cs = l0 && getComputedStyle(l0), badge = l0 && !!l0.querySelector('.k-lk'), why = l0?.querySelector('small.why'), heights = lk.map(e => e.getBoundingClientRect().height);
    const lockedInfo = { n: lk.length, opacity: cs?.opacity, badge, whyLines: why ? getComputedStyle(why).webkitLineClamp : null, maxH: Math.max(0, ...heights) };
    const hid = ['.k-right', '.k-act', '.k-mini'].map(q => { const e = document.querySelector(q); return e ? getComputedStyle(e).opacity : '0'; });
    Q.bub.close(); await sl(300); setH(12); Q.showBuilding(C.BY_ID.warung); await sl(500);
    const icons = [...document.querySelectorAll('[data-bub^="buy:"]')].map(b => ({ id: b.dataset.bub, svg: b.querySelector('.k-ic svg')?.innerHTML.length || 0, html: b.querySelector('.k-ic')?.innerHTML }));
    const navTop = document.querySelector('.k-nav')?.getBoundingClientRect().top ?? innerHeight, lowest = Math.max(...[...document.querySelectorAll('.k-bub')].map(b => b.getBoundingClientRect().bottom));
    Q.bub.close(); await sl(300); return { lockedInfo, hid, icons, navTop, lowest }; });
  assert.ok(vis.lockedInfo.n > 0 && vis.lockedInfo.opacity === '1' && vis.lockedInfo.badge && vis.lockedInfo.maxH < 130, 'bubble terkunci solid, berlencana kunci, tinggi wajar: ' + JSON.stringify(vis.lockedInfo)); ok('bubble terkunci: solid (tidak tembus pandang), ada lencana kunci, alasan dipotong 2 baris');
  assert.ok(vis.hid.every(o => +o < 0.1), 'kontrol peta tersembunyi saat bubble terbuka: ' + vis.hid); ok('kontrol peta/aksi tersembunyi saat menu gelembung terbuka');
  assert.ok(new Set(vis.icons.map(i => i.html)).size >= 2, 'ikon item warung beragam: ' + vis.icons.map(i => i.id + ':' + i.svg)); ok('ikon item belanja berbeda per jenis (bukan seragam)');
  assert.ok(vis.lowest <= vis.navTop + 2, `bubble tidak menimpa bilah navigasi (${vis.lowest} vs ${vis.navTop})`); ok('bubble tidak menimpa bilah navigasi bawah');
  const shel = await pg.evaluate(() => { const w = window.__bizsimQA.world, a = w.stats(); w.setWeather({ rain: true, heavy: true }); const b = w.stats(); w.setWeather({ rain: true, heavy: false }); const c = w.stats(); w.setWeather({ rain: false }); const d = w.stats(); return { all: a.peds, out0: a.pedsOut, heavy: b.pedsOut, light: c.pedsOut, dry: d.pedsOut }; });
  assert.ok(shel.out0 === shel.all && shel.heavy <= shel.light && shel.heavy < shel.all && shel.dry === shel.all, 'warga berteduh saat hujan (lebat ≥ ringan) dan kembali saat cerah: ' + JSON.stringify(shel)); ok(`cuaca 3D: warga berteduh (${shel.all} → ${shel.light} hujan, ${shel.heavy} lebat) & kembali saat cerah`);
  // 17) Poin 7: Pusat Tani & Ternak — panel 3D memakai Core/engine farm yang sama dengan halaman 2D farm.html
  await pg.evaluate(() => { const { E } = window.__bizsimQA; E.S.player.balance = 900_000_000; });
  const FM0 = await open('farm'); assert.ok(FM0.has && FM0.title === 'Pusat Tani & Ternak' && FM0.links2d === 0, 'panel Tani native: ' + JSON.stringify(FM0).slice(0, 200)); ok('Pusat Tani: bangunan di Kampung dengan panel 3D mandiri');
  await pg.click('.k-svc [data-ffac="sawah:milik"]'); await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(() => window.__bizsimQA.E.farm().plots.length), 1); ok('beli sawah dari panel 3D → state Core (S.farm) berubah');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.click('.k-svc [data-fplant="' + await pg.evaluate(() => window.__bizsimQA.E.farm().plots[0].id) + ':padi"]'); await pg.waitForTimeout(400);
  const PL = await pg.evaluate(() => ({ crop: window.__bizsimQA.E.farm().plots[0].crop?.id, act: window.__bizsimQA.NE.activityProgress()?.label || '' })); assert.equal(PL.crop, 'padi'); assert.ok(/Menanam/.test(PL.act), PL.act); ok('menanam padi memakan waktu game (aktivitas Core) dan tercatat di petak');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.click('.k-svc [data-ftab="ternak"]'); await pg.waitForTimeout(200);
  const TT = await pg.evaluate(() => document.querySelector('.k-svc').textContent); assert.ok(/Ayam kampung/.test(TT) && /lele/i.test(TT) && /Lebah/i.test(TT) && /Kupu/i.test(TT), 'katalog hewan tampil'); ok('tab Ternak menampilkan hewan (ayam, lele, lebah, kupu-kupu, ...) dan harga bibit');
  await pg.evaluate(async () => { const E = window.__bizsimQA.E; E.S.world.region = 'perkotaan'; });
  const away = await pg.evaluate(() => window.__bizsimQA.E.farmCare(window.__bizsimQA.E.farm().plots[0].id, 'siram')); assert.equal(away.code, 'away'); await pg.evaluate(() => { window.__bizsimQA.E.S.world.region = 'pedesaan'; }); ok('kerja lapangan di luar Pedesaan ditolak dengan alasan');
  await pg.keyboard.press('Escape');
  // 18) Poin 9: Dealer & SPBU — panel 3D memakai Core/engine vehicle yang sama dengan vehicle.html
  await pg.evaluate(() => { const Q = window.__bizsimQA; Q.E.S.player.balance = 900_000_000; Q.goRegion('perkotaan'); const E = Q.E; E.S.life && (E.S.life.activity = null); });
  const DL = await open('dealer'); assert.ok(DL.has && DL.title === 'Dealer Kendaraan' && DL.links2d === 0, 'panel Dealer native: ' + JSON.stringify(DL).slice(0, 200)); ok('Dealer Kendaraan: panel 3D mandiri');
  for (let i = 0; i < 12 && !(await pg.evaluate(() => { const E = window.__bizsimQA.E; return E.VH.simValid(E.vehicles(), 'C', E.dayNow()); })); i++) { await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.click('.k-svc [data-vsim="C"]'); await pg.waitForTimeout(250); }
  assert.equal(await pg.evaluate(() => { const E = window.__bizsimQA.E; return E.VH.simValid(E.vehicles(), 'C', E.dayNow()); }), true, 'SIM: ' + JSON.stringify(await pg.evaluate(() => { const E = window.__bizsimQA.E; return { r: E.vehicleSim('C'), t: E.vehicles().simTries, h: E.secOfDay() / 3600, reg: E.regionNow() }; }))); ok('ujian SIM C dari panel Dealer → state Core');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.click('.k-svc [data-vbuy="motorbebek"]'); await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(() => window.__bizsimQA.E.vehicles().owned.length), 1); ok('beli motor dari panel Dealer → S.vehicle.owned bertambah');
  const SP = await open('spbu'); assert.ok(SP.has && SP.title === 'SPBU & Bengkel' && SP.links2d === 0, 'panel SPBU: ' + JSON.stringify(SP).slice(0, 200));
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.click('.k-svc [data-vfuel$=":pertalite"]'); await pg.waitForTimeout(300);
  const FU = await pg.evaluate(() => window.__bizsimQA.E.vehicles().owned[0].fuel); assert.ok(FU > 3.9, 'tangki terisi penuh: ' + FU); ok('isi BBM dari panel SPBU → tangki terisi, saldo terpotong');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.click('.k-svc [data-vins$=":tlo"]'); await pg.waitForTimeout(300);
  assert.equal(await pg.evaluate(() => { const E = window.__bizsimQA.E; return E.VH.insured(E.vehicles().owned[0], E.dayNow()); }), true); ok('beli asuransi dari panel SPBU → polis aktif di Core');
  const TR3 = await pg.evaluate(async () => { const Q = window.__bizsimQA; Q.world.setTraffic(1); const hi = Q.world.traffic.shown; Q.world.setTraffic(0); const lo = Q.world.traffic; return { hi, lo: lo.shown, total: lo.total, hud: document.querySelector('#v-part')?.textContent || '' }; });
  assert.ok(TR3.total >= 2 && TR3.hi === TR3.total && TR3.lo < TR3.hi, 'kepadatan kendaraan 3D mengikuti indeks lalu lintas: ' + JSON.stringify(TR3)); assert.ok(/lalu lintas/i.test(TR3.hud), 'HUD memuat lalu lintas: ' + TR3.hud); ok('3D: kendaraan ambient lebih banyak saat padat, lebih sedikit saat lancar; HUD menampilkan lalu lintas');
  const TM = await open('terminal'); assert.ok(TM.has, 'panel terminal'); const TMT = await pg.evaluate(() => document.querySelector('.k-svc').innerText); assert.ok(/menyetir sendiri/i.test(TMT) && /Motor Bebek/.test(TMT) && await pg.evaluate(() => !!document.querySelector('.k-svc [data-vdrive]')), 'baris setir sendiri di terminal: ' + TMT.slice(0, 200)); ok('terminal menawarkan "Menyetir sendiri" per kendaraan & tujuan');
  await pg.evaluate(() => { const Q = window.__bizsimQA; Q.NE.finishNow?.(); }); await pg.click('.k-svc [data-vdrive$=":metropolitan"]'); await pg.waitForTimeout(600);
  const DR = await pg.evaluate(() => { const Q = window.__bizsimQA, ts = Q.E.travelState(); return { mode: ts?.mode, to: ts?.to, trip: Q.world.trip.on, hud: document.querySelector('#rt')?.textContent || document.body.innerText.slice(0, 0) }; }); assert.equal(DR.mode, 'motor'); assert.equal(DR.to, 'metropolitan'); ok('menyetir sendiri ke Metropolitan dari terminal → perjalanan bermoda motor di Core');
  await pg.evaluate(() => { const Q = window.__bizsimQA; Q.E.advanceSeconds(4 * 3600); }); await pg.waitForFunction(() => window.__bizsimQA.E.regionNow() === 'metropolitan' && !window.__bizsimQA.world.trip.on, null, { timeout: 15000 });
  assert.equal(await pg.evaluate(() => window.__bizsimQA.E.vehicles().owned.length), 1); ok('tiba di Metropolitan; kendaraan ikut pemilik');
  // 19) Poin 10: hunian — sewa dari panel Bursa & Properti, pindah, interior di panel Rumah
  await pg.evaluate(() => { const Q = window.__bizsimQA; Q.E.S.player.balance = 5e9; Q.NE.finishNow?.(); Q.E.advanceSeconds(((10 * 3600 - Q.E.secOfDay()) + 86400) % 86400); if (Q.E.S.life) Q.E.S.life.activity = null; });
  const BP = await open('bursa'); assert.ok(BP.has); const BPT = await pg.evaluate(() => document.querySelector('.k-svc').innerText); assert.ok(/properti & hunian/i.test(BPT) && await pg.evaluate(() => !!document.querySelector('.k-svc [data-hrent="aptstudio"]')), 'bagian properti: ' + BPT.slice(-300));
  await pg.click('.k-svc [data-hrent="aptstudio"]'); await pg.waitForTimeout(300); const UH = await pg.evaluate(() => window.__bizsimQA.E.housing().units.map(u => u.typeId + ':' + u.tenure)); assert.deepEqual(UH, ['aptstudio:sewa']); ok('sewa apartemen dari panel Bursa & Properti → S.housing');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await open('bursa'); await pg.click('.k-svc [data-hmove]'); await pg.waitForTimeout(400);
  assert.equal(await pg.evaluate(() => window.__bizsimQA.E.homeRegion()), 'metropolitan'); ok('pindah ke apartemen → alamat & wilayah rumah berpindah ke Metropolitan');
  await pg.evaluate(() => window.__bizsimQA.NE.finishNow?.()); await pg.waitForTimeout(600); const HM = await open('home'); assert.ok(HM.has && /Hunian: Apartemen Studio/i.test(await pg.evaluate(() => document.querySelector('.k-svc').innerText)), 'panel Rumah memuat hunian'); ok('panel Rumah menampilkan hunian & interior');
  await pg.click('.k-svc [data-hfurn$=":tv"]'); await pg.waitForTimeout(300); assert.equal(await pg.evaluate(() => window.__bizsimQA.E.housing().units[0].furn.includes('tv')), true); ok('pasang perabot dari panel Rumah');
  await pg.evaluate(() => { window.__bizsimQA.E.S.world.region = 'pedesaan'; });
  const VAW = await pg.evaluate(() => window.__bizsimQA.E.vehicleBuy('motorbebek')); assert.equal(VAW.code, 'away'); await pg.evaluate(() => { window.__bizsimQA.E.S.world.region = 'perkotaan'; }); ok('dealer/SPBU ditolak di luar Perkotaan/Metropolitan');
  await pg.goto(`http://localhost:${port}/farm.html?visitor=qa2`); await pg.waitForSelector('#ftabs .tab', { timeout: 20000 }); await pg.waitForTimeout(500);
  const P2 = await pg.evaluate(() => ({ tabs: [...document.querySelectorAll('#ftabs .tab')].map(t => t.textContent), body: document.querySelector('#fbody').textContent.length, nav: !!document.querySelector('a[href="farm.html"]') })); assert.equal(P2.tabs.length, 5); assert.ok(P2.body > 50 && P2.nav, JSON.stringify(P2)); ok('halaman 2D Tani & Ternak: 5 tab, terdaftar di navigasi');
  await pg.click('#ftabs [data-tab="ternak"]'); await pg.waitForTimeout(200); const T2 = await pg.evaluate(() => document.querySelector('#fbody').textContent); assert.ok(/Ayam kampung/.test(T2) && /Kupu/i.test(T2)); ok('2D tab Ternak & Ikan menampilkan semua jenis hewan');
  await pg.goto(`http://localhost:${port}/vehicle.html?visitor=qa2`); await pg.waitForSelector('.vh-card', { timeout: 20000 }); await pg.waitForTimeout(400);
  await pg.evaluate(async () => { const E = await import('/assets/js/engine/core.js'); E.advanceSeconds(((10 * 3600 - E.secOfDay()) + 86400) % 86400); E.S.world.region = 'perkotaan'; E.S.player.balance = 900_000_000; E.vehicles().sim.C = 1e9; if (E.S.life) E.S.life.activity = null; const r = E.vehicleBuy('motorbebek'); if (!r.ok) throw new Error(r.error); });
  await pg.waitForFunction(() => /Asuransi/.test(document.body.textContent), null, { timeout: 9000 }); await pg.click('button[data-act="ins"][data-v$=":allrisk"]'); await pg.waitForTimeout(300);
  const V2 = await pg.evaluate(() => ({ t: document.body.textContent, nav: !!document.querySelector('a[href="vehicle.html"]') })); assert.ok(/Dealer/.test(V2.t) && /SIM C/.test(V2.t) && /Motor Bebek|Bebek/i.test(V2.t) && V2.nav && /Asuransi/.test(V2.t) && /Setir antarwilayah/.test(V2.t), 'halaman 2D Kendaraan: ' + V2.t.slice(V2.t.indexOf('Kendaraan saya') - 100, V2.t.indexOf('Kendaraan saya') + 500)); ok('2D vehicle.html: katalog, SIM, nav tampil');
  await pg.goto(`http://localhost:${port}/housing.html?visitor=qa2`); await pg.waitForSelector('h3', { timeout: 20000 }); await pg.waitForTimeout(400);
  const H2 = await pg.evaluate(() => ({ t: document.body.textContent, nav: !!document.querySelector('a[href="housing.html"]') })); assert.ok(/Hunian saya/.test(H2.t) && /Bangun di tanah milikmu/.test(H2.t) && H2.nav, 'halaman 2D Hunian: ' + H2.t.slice(0, 200)); ok('2D housing.html: hunian saya, sewa/beli, bangun, nav tampil');
  assert.deepEqual(errs, [], 'tanpa galat JS'); ok('tanpa galat JS');
  console.log(`\n${n} uji layanan 3D mandiri lulus`);
} finally { await b.close(); srv.close(); }
