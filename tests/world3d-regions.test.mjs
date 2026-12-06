// Tes browser Poin 2 — TIGA WILAYAH di dunia 3D: peta terpisah per wilayah, perjalanan 3D antarwilayah (tiket → checkout server → adegan bus → tiba), batal/ganda, simpan-muat, ibadah di tiap wilayah.
// Dilewati bila Playwright tidak ada.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak tersedia (tes audio/pengaturan tidak dijalankan).'); process.exit(0); } }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' }, puts = [];
const MKT = { acc: null, loggedIn: false, cart: [], regs: [], logs: [] }, PRODS = [{ id: 'p1', name: 'Kaos Polos Katun', price: 60000, sale: 50000, disc: 17, rating: 4.6, sold: 320, stock: 40, seller: { name: 'Toko Sandang', city: 'Arunika', rating: 4.8 }, variants: [{ id: 'v1', label: 'M', price: 0 }, { id: 'v2', label: 'XL', price: 5000 }], etaReg: 3, etaEks: 1, desc: 'Kaos katun adem.' }, { id: 'p2', name: 'Botol Minum 1L', price: 30000, sale: 30000, disc: 0, rating: 4.4, sold: 90, stock: 0, seller: { name: 'Toko Rumah', city: 'Sidomulyo', rating: 4.5 }, variants: [{ id: 'v1', label: 'Std', price: 0 }], etaReg: 4, etaEks: 2, desc: '' }];
const mkCartView = () => { const items = MKT.cart.map(c => { const p = PRODS.find(x => x.id === c.listing), v = p.variants.find(x => x.id === c.variant); return { listing: c.listing, variant: c.variant, variantLabel: v.label, name: p.name, unit: p.sale + v.price, qty: c.qty, stock: p.stock, selected: c.selected }; }); const sel = items.filter(i => i.selected); return { ok: true, items, count: items.length, selectedCount: sel.length, subtotal: sel.reduce((a, i) => a + i.unit * i.qty, 0) }; };
let SAVED = null; const cat = req('../server/life-catalog.cjs'), fin = { ok: true, accounts: [], cards: [], tx: [], statements: [], orders: [], pinSet: false, finSeq: 0, cash: 0, lastDay: 0 }, rel = { c1: { id: 'c1', name: 'Budi Santoso', cat: 'friend', catLabel: 'Teman', persLabel: 'Ramah', age: 24, job: 'Kurir', interests: ['bola', 'musik'], goal: 'Menabung', finance: 'cukup', trust: 55, close: 40, closeness: 40, msgs: [] }, c2: { id: 'c2', name: 'Sari Wulandari', cat: 'family', catLabel: 'Keluarga', persLabel: 'Hangat', age: 41, job: 'Guru', interests: ['masak'], goal: 'Keluarga sehat', finance: 'stabil', trust: 80, close: 70, closeness: 70, msgs: [] } }, sent = [], pays = [], transfers = [], studies = [], edu = { ok: true, profile: { name: 'Tes', family: 'menengah' }, rules: { maxStudyHours: 3, termDays: 28 }, edu: { status: 'enrolled', highest: 'Tidak ada', stage: 'SD', labelTerm: 'Kelas 1 Semester 1', institution: { name: 'SD Negeri Tes' }, program: 'Reguler', termDay: 5, lastDay: 1, studyLog: {}, attendanceLog: [{ status: 'hadir' }, { status: 'hadir' }, { status: 'alpa' }], tasks: [{ status: 'selesai' }, { status: 'belum' }], wallet: 750000, outstanding: 0, subjects: [{ id: 'mat', name: 'Matematika', current: { mastery: 10 } }, { id: 'ind', name: 'Bahasa Indonesia', current: { mastery: 20 } }] } };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.startsWith('/api/')) { s.setHeader('content-type', 'application/json'); const J = o => s.end(JSON.stringify(o));
    if (u === '/api/state') return J({ ok: true, charId: 'c1', game: SAVED, edu: { highest: 'Tidak ada' }, profile: { name: 'Tes Warga', seed: 7, birth: '1990-09-01', birthDate: '1990-09-01', gender: 'L', city: 'Desa', phone: '081234567890', email: 't@t.id', religion: 'Islam' } });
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
      if (u === '/api/game' && q.method === 'PUT') { SAVED = j && j.game || SAVED; return J({ ok: true }); } return J({ ok: true }); }); }
  const f = path.join(pub, u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const pg = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
let n = 0; const ok = m => { n++; console.log('ok', m); };
try {
  await pg.goto(`http://localhost:${port}/world3d.html?visitor=qa2&q=low`); await pg.waitForFunction(() => window.__bizsimQA && window.__bizsimQA.world, null, { timeout: 40000 }); await pg.waitForTimeout(2500);
  const url0 = pg.url().split('#')[0];
  // set jam ke 12:00 & uang tunai cukup
  await pg.evaluate(async () => { const { E } = window.__bizsimQA, CAL = await import('/assets/js/engine/calendar.js'); E.S.settings.paused = true; const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.S.clock.g += ((Math.round(43200 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; E.S.clock.sec = 0; E.S.player.balance = 500000; });

  const sl = ms => new Promise(r => setTimeout(r, ms)), Q = f => pg.evaluate(f);
  const setHour = h => pg.evaluate(async h => { const { E, NE } = window.__bizsimQA, CAL = await import('/assets/js/engine/calendar.js'); for (let i = 0; i < 6 && NE.activityProgress(); i++) NE.finishNow(); const Tn = Math.round(86400 / CAL.SEC_PER_TICK); E.S.clock.g += ((Math.round(h * 3600 / CAL.SEC_PER_TICK) - E.tickOfDay()) % Tn + Tn) % Tn; E.S.clock.sec = 0; }, h);
  const bubs = () => pg.evaluate(() => [...document.querySelectorAll('.k-bubs .k-bub')].map(b => ({ id: b.dataset.bub, label: b.querySelector('b')?.textContent, sub: b.querySelector('small,.k-sub')?.textContent || b.textContent, locked: b.classList.contains('locked') || b.hasAttribute('data-locked') })));
  // 1) tiga wilayah tampil berbeda
  const info = await pg.evaluate(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'), out = {}, s = ms => new Promise(r => setTimeout(r, ms));
    for (const id of ['pedesaan', 'perkotaan', 'metropolitan']) { Qa.goRegion(id); await s(500); const st = Qa.world.stats(); out[id] = { region: Qa.world.region, nb: C.BUILDINGS.length, maxH: Math.max(...C.BUILDINGS.map(b => b.h)), trees: C.trees.length, W: C.W, peds: st.peds, cars: st.cars, draw: st.drawCalls ?? st.calls ?? 0, lbl: document.querySelectorAll('.k-lbl:not(.me)').length, expLbl: C.BUILDINGS.filter(b => !b.noLabel).length, name: C.REGION.name, mini: document.querySelector('#mm').toDataURL().length, sub: await (async () => { await s(700); return document.querySelector('#p-sub')?.textContent; })(), home: C.BY_ID.home.name, away: !!C.BY_ID.home.away, near: Qa.world.player.position.distanceTo(new (Object.getPrototypeOf(Qa.world.player.position).constructor)(C.BY_ID.terminal.door.x, 0, C.BY_ID.terminal.door.z)) }; }
    Qa.goRegion('pedesaan'); return out; });
  const I = info; assert.deepEqual(Object.keys(I).map(k => I[k].region), ['pedesaan', 'perkotaan', 'metropolitan']);
  assert.ok(I.pedesaan.maxH < 6 && I.metropolitan.maxH >= 20 && I.pedesaan.trees > I.metropolitan.trees * 4, JSON.stringify(I)); assert.ok(I.pedesaan.peds < I.perkotaan.peds && I.perkotaan.peds < I.metropolitan.peds, 'kepadatan warga naik: ' + JSON.stringify([I.pedesaan.peds, I.perkotaan.peds, I.metropolitan.peds]));
  assert.ok(I.pedesaan.cars <= I.perkotaan.cars && I.perkotaan.cars <= I.metropolitan.cars); assert.equal(new Set(Object.values(I).map(x => x.mini)).size, 3, 'minimap berbeda per wilayah'); assert.equal(new Set(Object.values(I).map(x => x.name)).size, 3);
  for (const k of Object.keys(I)) { assert.equal(I[k].lbl, I[k].expLbl, 'label bangunan dibangun ulang per wilayah ' + k); assert.ok(I[k].near < 1.5, 'karakter tiba di pintu terminal ' + k + ' ' + I[k].near); }
  assert.ok(!I.pedesaan.away && I.perkotaan.away && I.metropolitan.away && /Penginapan/.test(I.perkotaan.home)); assert.match(I.metropolitan.sub || '', /Metropolitan/); ok('3 wilayah: peta berbeda (tinggi, pohon, kepadatan warga/kendaraan), label & minimap dibangun ulang, karakter muncul di terminal; rumah hanya di wilayah asal');
  if (process.env.SHOTS) for (const id of ['pedesaan', 'perkotaan', 'metropolitan']) { await pg.evaluate(id => window.__bizsimQA.goRegion(id), id); await sl(1800); await pg.screenshot({ path: process.env.SHOTS + '/' + id + '.png' }); }
  // 2) menu terminal: tiket
  await pg.evaluate(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Qa.goRegion('pedesaan'); Qa.showBuilding(C.BY_ID.terminal); }); await sl(700);
  let B = await bubs(); assert.ok(B.some(b => b.id === 'trip:perkotaan') && B.some(b => b.id === 'trip:metropolitan') && !B.some(b => b.id === 'trip:pedesaan'), JSON.stringify(B)); assert.ok(B.find(b => b.id === 'trip:perkotaan').sub.includes('18.000') && B.find(b => b.id === 'trip:perkotaan').sub.includes('90'), JSON.stringify(B.find(b => b.id === 'trip:perkotaan')));
  ok('terminal: gelembung tiket ke wilayah lain saja, harga & durasi dari katalog server');
  // 2b) peta wilayah: pemain tahu di wilayah mana & bisa melihat ketiganya
  await Q(() => { document.querySelector('[data-nav="peta"], #nav-peta')?.click(); }); await sl(300);
  const pm = await pg.evaluate(async () => { const Qa = window.__bizsimQA; const nav = [...document.querySelectorAll('nav button, .k-nav button')].find(b => /Peta/i.test(b.textContent)); nav?.click(); await new Promise(r => setTimeout(r, 500)); return document.querySelector('.k-sheet')?.textContent || ''; });
  assert.ok(/Pedesaan/.test(pm) && /Perkotaan/.test(pm) && /Metropolitan/.test(pm) && /Kamu di sini/.test(pm) && /Rumahmu/.test(pm) && /menit naik bus/.test(pm), pm.slice(0, 300)); await pg.keyboard.press('Escape').catch(() => {}); await Q(() => { window.__bizsimQA.world; });
  ok('peta: tiga wilayah tampil, wilayah sekarang ("Kamu di sini") dan rumah ("Rumahmu") ditandai, waktu perjalanan ditampilkan');
  // tutup sheet peta lalu buka lagi gelembung terminal (sheet/Escape menutup gelembung sebelumnya)
  await Q(() => { document.querySelectorAll('.k-sheet .k-x').forEach(b => b.click()); }); await sl(300);
  await Q(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Qa.showBuilding(C.BY_ID.terminal); }); await sl(700);
  // 3) batal di checkout → tidak ada transaksi / perjalanan
  const bal0 = await Q(() => window.__bizsimQA.E.S.player.balance);
  await pg.click('[data-bub="trip:perkotaan"]'); await pg.waitForSelector('dialog[open] .checkout', { timeout: 8000 }); await pg.click('dialog[open] button[data-close]'); await sl(500);
  const c0 = await Q(() => ({ ts: window.__bizsimQA.E.travelState(), bal: window.__bizsimQA.E.S.player.balance, trip: window.__bizsimQA.world.trip.on, act: window.__bizsimQA.NE.activityProgress() }));
  assert.equal(pays.length, 0); assert.equal(c0.ts, null); assert.equal(c0.bal, bal0); assert.equal(c0.trip, false); assert.equal(c0.act, null); ok('batal di checkout: tidak ada transaksi, tidak ada perjalanan, saldo & aktivitas tetap');
  // 4) beli tiket → adegan perjalanan 3D
  await Q(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Qa.showBuilding(C.BY_ID.terminal); }); await sl(700);
  await pg.click('[data-bub="trip:perkotaan"]'); await pg.waitForSelector('dialog[open] .checkout'); await pg.click('dialog[open] input[name=m][value=cash]'); await pg.click('dialog[open] [data-pay]'); await pg.waitForSelector('dialog[open] .co-result.ok', { timeout: 8000 });
  assert.equal(pays.length, 1); assert.equal(pays[0].merchant, 'busantar'); assert.ok(JSON.stringify(pays[0]).includes('trip-pedesaan-perkotaan')); await pg.click('dialog[open] button[data-close]').catch(() => {}); await sl(900);
  let T1 = await Q(() => { const Qa = window.__bizsimQA; return { ts: Qa.E.travelState(), on: Qa.world.trip.on, cls: document.querySelector('.k3d').classList.contains('k-trip'), act: Qa.NE.activityProgress()?.label, route: document.querySelector('.k-route')?.textContent, rootVis: Qa.world.scene.children.some(c => c.visible === false) }; });
  assert.ok(T1.ts && T1.ts.to === 'perkotaan' && T1.on && T1.cls && /Perkotaan/.test(T1.act) && /Perjalanan ke Perkotaan/.test(T1.route), JSON.stringify(T1)); ok('beli tiket → 1 transaksi ke merchant busantar; adegan 3D perjalanan aktif, kontrol dunia disembunyikan, aktivitas Core "Perjalanan"');
  if (process.env.SHOTS) { await pg.screenshot({ path: process.env.SHOTS + '/trip.png' }); }
  // 5) transaksi ganda ditolak
  const dbl = await Q(() => window.__bizsimQA.E.beginTravel('metropolitan')); assert.equal(dbl.ok, false); assert.equal(pays.length, 1); ok('perjalanan kedua saat di bus ditolak Core (tanpa tiket ganda)');
  // 6) progres mengikuti jam game
  const pc0 = await Q(() => window.__bizsimQA.E.travelState().pct); await Q(() => window.__bizsimQA.E.advanceSeconds(20 * 60)); await sl(700);
  const T2 = await Q(() => { const Qa = window.__bizsimQA; return { pct: Qa.E.travelState().pct, p: Qa.world.trip.p, route: document.querySelector('.k-route')?.textContent }; }); assert.ok(T2.pct - pc0 >= 20 / 90 - 0.01 && T2.pct < 1 && Math.abs(T2.p - T2.pct) < 0.05 && Math.abs(parseInt(/(\d+)%/.exec(T2.route)[1]) / 100 - T2.pct) < 0.05, JSON.stringify([pc0, T2])); ok('bus bergerak sesuai jam game (maju ≥ 22% setelah +20 menit; adegan & HUD mengikuti Core)');
  // 7) simpan-muat di tengah perjalanan
  await Q(async () => { const { E } = window.__bizsimQA; E.save(); await E.flush(); }); await pg.reload(); await pg.waitForFunction(() => window.__bizsimQA && window.__bizsimQA.world, null, { timeout: 40000 }); await pg.waitForTimeout(2500);
  const T3 = await Q(() => { const Qa = window.__bizsimQA; return { ts: Qa.E.travelState(), on: Qa.world.trip.on, reg: Qa.E.S.world.region }; }); assert.ok(T3.ts && T3.ts.to === 'perkotaan' && T3.on && T3.ts.pct > 0.2 && T3.reg === 'pedesaan', JSON.stringify(T3)); ok('muat ulang di tengah perjalanan: perjalanan & kemajuan dilanjutkan, adegan bus kembali');
  // 8) tiba
  await Q(() => { window.__bizsimQA.E.S.settings.paused = true; window.__bizsimQA.E.advanceSeconds(95 * 60); }); await sl(1200);
  const T4 = await Q(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'), d = C.BY_ID.terminal.door; return { reg: Qa.world.region, sreg: Qa.E.S.world.region, on: Qa.world.trip.on, cls: document.querySelector('.k3d').classList.contains('k-trip'), ts: Qa.E.travelState(), act: Qa.NE.activityProgress(), dist: Math.hypot(Qa.world.player.position.x - d.x, Qa.world.player.position.z - d.z), name: C.REGION.name, away: C.BY_ID.home.away, logs: Qa.E.S.activity.filter(a => a.src === 'travel').length }; });
  assert.deepEqual([T4.reg, T4.sreg, T4.on, T4.cls, T4.ts, T4.act, T4.away], ['perkotaan', 'perkotaan', false, false, null, null, true]); assert.ok(T4.dist < 1.5 && T4.logs >= 1, JSON.stringify(T4)); ok('tiba: peta Perkotaan dibangun, karakter di terminal, aktivitas & perjalanan selesai, tercatat, wilayah tersimpan');
  // 9) rumah di luar wilayah asal: tidak ada istirahat gratis
  await Q(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Qa.showBuilding(C.BY_ID.home); }); await sl(600); B = await bubs(); assert.ok(!B.some(b => /istirahat|makan|bersih/.test(b.id)), 'penginapan tidak memberi aksi: ' + JSON.stringify(B.map(b => b.id)));
  await pg.click('[data-bub="panel"]'); await sl(600); const away = await Q(() => document.querySelector('.k-sheet')?.textContent || ''); assert.ok(/Rumahmu ada di Pedesaan/.test(away), 'alasan jujur ditampilkan ke pemain'); ok('rumah di wilayah lain = penginapan tidak aktif (tanpa istirahat/mandi/tas gratis)');
  // 10) rute kedua: Perkotaan → Metropolitan lalu pulang ke Pedesaan
  await Q(() => { window.__bizsimQA.world; }); await setHour(9);
  for (const [from, to, item] of [['perkotaan', 'metropolitan', 'trip-perkotaan-metropolitan'], ['metropolitan', 'pedesaan', 'trip-pedesaan-metropolitan']]) {
    await setHour(9); await Q(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'); Qa.showBuilding(C.BY_ID.terminal); }); await sl(700);
    await pg.click(`[data-bub="trip:${to}"]`); await pg.waitForSelector('dialog[open] .checkout'); await pg.click('dialog[open] input[name=m][value=cash]'); await pg.click('dialog[open] [data-pay]'); await pg.waitForSelector('dialog[open] .co-result.ok', { timeout: 8000 }); assert.ok(JSON.stringify(pays.at(-1)).includes(item), item); await pg.click('dialog[open] button[data-close]').catch(() => {}); await sl(700);
    assert.equal(await Q(() => window.__bizsimQA.world.trip.on), true, from + '→' + to); await Q(() => window.__bizsimQA.E.advanceSeconds(155 * 60)); await sl(1200);
    assert.equal(await Q(() => window.__bizsimQA.world.region), to); }
  assert.equal(pays.length, 3); ok('rute berantai Pedesaan → Perkotaan → Metropolitan → Pedesaan: tiap tiket 1 transaksi, tiap tiba membangun peta tujuan');
  // 11) ibadah berjalan di tiap wilayah
  await Q(() => { window.__bizsimQA.E.setFaith('islam'); });
  for (const id of ['pedesaan', 'perkotaan', 'metropolitan']) { await setHour(12); const r = await pg.evaluate(async id => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'), s = ms => new Promise(r => setTimeout(r, ms)); Qa.goRegion(id); Qa.showBuilding(C.BY_ID.park); await s(600);
      const ids = [...document.querySelectorAll('.k-bubs .k-bub')].map(b => b.dataset.bub); const worship = ids.find(x => /ibadah/.test(x)); if (!worship) return { ids };
      document.querySelector(`[data-bub="${worship}"]`).click(); await s(500); return { ids, act: Qa.NE.activityProgress()?.label, region: Qa.world.region }; }, id);
    assert.ok(r.act && /ibadah|sholat|salat|doa|Islam/i.test(r.act), id + ' ' + JSON.stringify(r)); }
  ok('aktivitas ibadah (sesuai agama karakter) berjalan di taman/rumah ibadah ketiga wilayah');
  // 12) karakter yang sedang beraktivitas / tidur TIDAK bisa berjalan
  await setHour(12); await Q(() => { const { world } = window.__bizsimQA; world.player.position.set(0, 0, 0); });
  const mv = await pg.evaluate(async () => { const { world, NE, E } = window.__bizsimQA, s = ms => new Promise(r => setTimeout(r, ms)), o = {};
    E.S.life.activity = null; const p0 = () => ({ x: world.player.position.x, z: world.player.position.z }), d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    let a = p0(); o.freeOk = world.walkTo(a.x + 3, a.z); await s(900); o.freeMoved = d(a, p0()) > 0.5; world.walkTo(p0().x, p0().z); await s(200);   // jalan normal tetap bisa
    NE.start({ kind: 'test', label: 'Istirahat 30 menit', min: 30, fx: {} }); a = p0(); o.busyWalk = world.walkTo(a.x + 3, a.z); await s(900); o.busyMoved = d(a, p0()); o.busyToast = document.querySelector('.k-route')?.textContent || '';
    o.busyBuilding = world.goBuilding('bank');
    E.S.life.activity = null; a = p0(); world.walkTo(a.x + 6, a.z); await s(500); const mid = p0(); NE.start({ kind: 'test', label: 'Makan', min: 20, fx: {} }); await s(1200); const after = p0(); o.stoppedMidWalk = d(mid, after) < 1.0;
    E.S.life.activity = null; return o; });
  assert.ok(mv.freeOk && mv.freeMoved, 'tanpa aktivitas: bisa berjalan ' + JSON.stringify(mv));
  assert.ok(mv.busyWalk === false && mv.busyMoved < 0.05 && /sedang istirahat/i.test(mv.busyToast) && mv.busyBuilding === false, 'beraktivitas: tidak bisa berjalan, alasan tampil: ' + JSON.stringify(mv));
  assert.ok(mv.stoppedMidWalk, 'aktivitas dimulai di tengah jalan → berhenti: ' + JSON.stringify(mv)); ok('beraktivitas: ketuk-jalan & menuju bangunan ditolak dengan alasan; jalan yang sedang berlangsung berhenti saat aktivitas dimulai');
  await setHour(23);
  const sl2 = await pg.evaluate(async () => { const { world } = window.__bizsimQA, s = ms => new Promise(r => setTimeout(r, ms)); const a = { x: world.player.position.x, z: world.player.position.z }; const r = world.walkTo(a.x + 3, a.z); await s(800); return { r, moved: Math.hypot(world.player.position.x - a.x, world.player.position.z - a.z), toast: document.querySelector('.k-route')?.textContent || '' }; });
  assert.ok(sl2.r === false && sl2.moved < 0.05 && /tidur/i.test(sl2.toast), 'tidur: tidak bisa berjalan: ' + JSON.stringify(sl2));
  await setHour(12); const wake = await pg.evaluate(async () => { const { world } = window.__bizsimQA, s = ms => new Promise(r => setTimeout(r, ms)), a = { x: world.player.position.x, z: world.player.position.z }; const r = world.walkTo(a.x + 3, a.z); await s(900); return { r, moved: Math.hypot(world.player.position.x - a.x, world.player.position.z - a.z) }; });
  assert.ok(wake.r && wake.moved > 0.5, 'siang hari bisa berjalan lagi: ' + JSON.stringify(wake)); ok('tidur (jam 23:00): tidak bisa berjalan, alasan "tidur" tampil; setelah bangun (12:00) bisa berjalan lagi');

  // 13) warga asing: tidak ada kartu / info pribadi; minta nomor HP ditolak sopan; warga yang sudah dikenal punya Sapa
  await Q(() => { window.__bizsimQA.goRegion('pedesaan'); }); await sl(1200); await setHour(12);
  const st = await pg.evaluate(async () => { const Qa = window.__bizsimQA, s = ms => new Promise(r => setTimeout(r, ms)), o = {}, ids = () => [...document.querySelectorAll('.k-bubs .k-bub')].map(b => b.dataset.bub);
    await Qa.showNpc({ seed: 1, role: 'warga' }); await s(500); o.stranger = ids(); document.querySelector('[data-bub="nomor"]')?.click(); await s(300); o.refuse = document.querySelector('.k-route')?.textContent || '';
    Qa.bub.close(); await s(300); await Qa.showNpc({ seed: 3, role: 'warga' }); await s(500); o.known = ids(); Qa.bub.close(); return o; });
  assert.ok(['sapa', 'grp:arah', 'kabar', 'nomor'].every(x => st.stranger.includes(x)), 'asing: ' + JSON.stringify(st.stranger)); assert.ok(!st.stranger.some(x => /^ask:|grp:ask|card|talk/.test(x)), 'asing tak punya kartu/info pribadi: ' + JSON.stringify(st.stranger));
  assert.match(st.refuse, /kenal|nanti|nyaman/i); assert.ok(!/0000-\d{4}/.test(st.refuse), 'nomor TIDAK diberikan');
  assert.ok(['greet', 'talk', 'kabar', 'card', 'grp:ask'].every(x => st.known.includes(x)), 'dikenal: ' + JSON.stringify(st.known)); ok('warga asing: Sapa/Tanya arah/Tanya kabar/Minta nomor (ditolak sopan, tanpa kartu); warga dikenal: Sapa, Ngobrol, Kabar, Kartu, Tanya info');

  // 14) variasi interaksi: rumah & taman
  const vr = await pg.evaluate(async () => { const Qa = window.__bizsimQA, C = await import('/assets/js/world3d/city.js'), s = ms => new Promise(r => setTimeout(r, ms)), o = {}; Qa.E.S.life.activity = null; Qa.E.setFaith('islam');
    Qa.useRegionOf('home'); await s(800); Qa.showBuilding(C.BY_ID.home); await s(500); document.querySelector('[data-bub="grp:luang"]')?.click(); await s(400); o.luang = [...document.querySelectorAll('.k-bubs .k-bub')].map(b => b.dataset.bub); Qa.bub.close(); await s(300);
    Qa.useRegionOf('park'); await s(800); Qa.showBuilding(C.BY_ID.park); await s(500); o.park = [...document.querySelectorAll('.k-bubs .k-bub')].map(b => b.dataset.bub); Qa.bub.close(); return o; });
  assert.ok(vr.luang.filter(x => x.startsWith('home:')).length >= 5, 'Waktu luang rumah ≥5 aksi: ' + JSON.stringify(vr.luang)); assert.ok(vr.park.filter(x => x.startsWith('park:')).length >= 5 && vr.park.includes('park:lari'), 'taman ≥5 aksi: ' + JSON.stringify(vr.park));
  ok('variasi: Rumah → Waktu luang (baca, olahraga, bersih-bersih, ngobrol keluarga, rawat tanaman); Taman → duduk, jalan, lari, baca, burung, ibadah');
  assert.deepEqual(errs, [], 'tanpa galat JS'); ok('tanpa galat JS');
  console.log(`\n${n} uji tiga wilayah 3D lulus`);
} finally { await b.close(); srv.close(); }
