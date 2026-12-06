// POIN 3 (lanjutan) — E2E nyata: server asli + browser. Daftar akun marketplace & ubah alamat lewat UI memakai alamat/kontak game.
import assert from 'node:assert/strict'; import { spawn, execSync } from 'node:child_process'; import { rmSync } from 'node:fs'; import { createRequire } from 'node:module';
const ROOT = new URL('../', import.meta.url).pathname, PORT = 8812, DB = '/tmp/bizsim-mkaddr.db', V = 'bzv-aaaa1111-bbbb-2222-cccc-333344445555';
const req = createRequire(import.meta.url); let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak ada'); process.exit(0); } }
for (const f of [DB, DB + '-wal', DB + '-shm']) rmSync(f, { force: true });
const srv = spawn('node', ['server.cjs'], { cwd: ROOT + 'server', env: { ...process.env, PORT: String(PORT), BIZSIM_DB: DB }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.on('data', d => /on :/.test(d) && r()));
const api = (m, p, b) => fetch(`http://localhost:${PORT}${p}`, { method: m, headers: { 'content-type': 'application/json', 'x-visitor-id': V }, body: b ? JSON.stringify(b) : undefined }).then(r => r.json());
let n = 0; const t = async (m, f) => { await f(); n++; console.log('ok', m); };
let br;
try {
  assert.ok((await api('POST', '/api/profile', { name: 'Budi Uji', birthDate: '2019-09-01', family: 'menengah', city: 'Arunika', gameDay: 0 })).ok);
  br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(v => { try { localStorage.setItem('bizsim.visitor.v1', v); } catch {} }, V);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(`http://localhost:${PORT}/marketplace.html#shopindo`); await pg.waitForSelector('#auth', { timeout: 20000 });
  await t('form daftar: alamat = pilihan jalan + nomor milik wilayah kota; kontak terisi dari karakter; tidak ada input alamat bebas', async () => {
    const f = await pg.evaluate(() => { const e = document.querySelector('#auth').elements; return { jalan: [...e.jalan.options].map(o => o.value), city: e.city.value, phone: e.phone.value, email: e.email.value, addr: e.address.value, hiddenType: e.address.type }; });
    assert.equal(f.hiddenType, 'hidden'); assert.ok(f.jalan.length >= 3); assert.match(f.addr, /^Jl\. .+ No\. \d+$/); assert.match(f.phone, /^0000-\d{4}-\d{4}$/); assert.match(f.email, /@bizsim\.test$/);
    const regionStreets = { Arunika: ['Jl. Niaga Raya', 'Jl. Pasar Baru', 'Jl. Stasiun', 'Jl. Taman Kota'] }; if (regionStreets[f.city]) assert.deepEqual(f.jalan, regionStreets[f.city]);
  });
  await t('ganti kota → daftar jalan mengikuti wilayah, alamat tersinkron', async () => {
    const cities = await pg.evaluate(() => [...document.querySelector('#auth').elements.city.options].map(o => o.value)); const other = cities.find(c => c === 'Tanjung Asri') || cities[0];
    await pg.selectOption('#auth [name=city]', other); const r = await pg.evaluate(() => { const e = document.querySelector('#auth').elements; return { jalan: [...e.jalan.options].map(o => o.value), addr: e.address.value, prov: e.province.value }; });
    assert.ok(r.jalan.includes('Jl. Kenanga')); assert.ok(r.addr.startsWith(r.jalan[0])); assert.ok(r.prov); await pg.selectOption('#auth [name=city]', 'Arunika');
  });
  await t('daftar lewat UI berhasil; alamat tersimpan di server berformat game & bukan "legacy"', async () => {
    await pg.fill('#auth [name=username]', 'budiuji'); await pg.fill('#auth [name=password]', 'Rahasia123'); await pg.fill('#auth [name=nomor]', '12'); await pg.selectOption('#auth [name=jalan]', 'Jl. Stasiun');
    await pg.click('#auth button[type=submit]'); await pg.waitForFunction(() => !document.querySelector('#auth') || document.querySelector('#auth-err')?.textContent.trim(), null, { timeout: 15000 }); const er = await pg.evaluate(() => document.querySelector('#auth-err')?.textContent.trim() || ''); assert.equal(er, '', 'galat daftar: ' + er);
    const me = await api('GET', '/api/mp/shopindo/me'); const a = (me.addresses || [])[0]; assert.ok(a, JSON.stringify(me).slice(0, 300)); assert.equal(a.address, 'Jl. Stasiun No. 12'); assert.equal(a.city, 'Arunika'); assert.equal(a.legacy, false); assert.match(a.phone, /^0000-/);
  });
  await t('server menolak alamat dunia nyata & nomor 08… lewat API langsung', async () => {
    const bad = await api('POST', '/api/mp/shopindo/address', { op: 'add', label: 'X', name: 'Budi', phone: '081234567890', address: 'Jl. Merdeka No. 10', city: 'Arunika', province: 'Pesisir Timur' }); assert.equal(bad.ok, false);
    const bad2 = await api('POST', '/api/mp/shopindo/address', { op: 'add', label: 'X', name: 'Budi', phone: '0000-1234-5678', address: 'Jl. Merdeka No. 10', city: 'Arunika', province: 'Pesisir Timur' }); assert.equal(bad2.ok, false); assert.match(bad2.error, /alamat game/i);
  });
  await t('alamat game yang valid diterima; alamat lama (kota asli, teks bebas) dibaca sebagai kota game + penanda legacy; checkout dengan alamat legacy ditolak', async () => {
    const ok = await api('POST', '/api/mp/shopindo/address', { op: 'add', label: 'Kantor', name: 'Budi', phone: '0000-1234-5678', address: 'Jl. Taman Kota No. 3', city: 'Sidomulyo', province: 'Tanah Lestari' }); assert.ok(ok.ok, ok.error);
    // sisipkan baris lama lewat DB langsung (alamat dunia nyata dari versi sebelum Poin 3)
    const { DatabaseSync } = await import('node:sqlite'); const d = new DatabaseSync(DB); const me0 = await api('GET', '/api/mp/shopindo/me'); const acc = me0.addresses[0];
    d.prepare("INSERT INTO mp_addresses (id, visitor, market, label, name, phone, address, city, province, is_default, created) VALUES ('adr-legacy', ?, 'shopindo', 'Lama', 'Budi', '081234567890', 'Jl. Merdeka No. 10 RT 2/RW 3', 'Malang', 'Jawa Timur', 0, 1)").run(V); d.close();
    const me = await api('GET', '/api/mp/shopindo/me'), lg = me.addresses.find(x => x.id === 'adr-legacy'); assert.ok(lg); assert.equal(lg.city, 'Arunika'); assert.equal(lg.province, 'Pesisir Timur'); assert.equal(lg.legacy, true);
    assert.equal(me.addresses.find(x => x.id === acc.id).legacy, false);
    const ls = await api('GET', '/api/mp/shopindo/products?sort=murah&min=30000'); const li = (ls.items || []).find(i => i.stock > 5); assert.ok(li, 'ada listing: ' + JSON.stringify(ls).slice(0, 120));
    const ct = await api('POST', '/api/mp/shopindo/cart', { op: 'add', listing: li.id, qty: 1 }); assert.ok(ct.ok, ct.error);
    const co = await api('POST', '/api/mp/shopindo/checkout', { idem: 'idem-legacy-1', ship: 'reguler', address: 'adr-legacy', vouchers: [], method: 'saldo' }); assert.equal(co.ok, false); assert.match(co.error, /format lama|alamat game/i, co.error);
  });
  assert.deepEqual(errs, [], 'tanpa galat halaman: ' + errs.join(' | '));
  console.log(`market-addr-e2e: ${n} lulus`);
} finally { if (br) await br.close(); srv.kill(); }
