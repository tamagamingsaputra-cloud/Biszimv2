// POIN 3 (lanjutan) — alamat/kontak/kota marketplace, seller & profil: hanya data fiktif dunia game. Aturan murni (tanpa express/DB).
import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import fs from 'node:fs';
const rq = createRequire(import.meta.url), GA = rq('../server/gameaddr.cjs'), GC = rq('../server/gamecities.cjs'), IDR = rq('../server/identity-rules.cjs');
const R = await import('../public/assets/js/world3d/regions.js'), CA = await import('../public/assets/js/ui/gameaddr.js'), OB = await import('../public/assets/js/ui/onboarding.js').catch(() => null);
let n = 0; const t = (m, f) => { f(); n++; console.log('ok', m); };

t('jalan server = jalan klien (regions.js) untuk 3 wilayah', () => { for (const id of ['pedesaan', 'perkotaan', 'metropolitan']) assert.deepEqual(GA.STREETS[id], R.REGIONS[id].streets, id); });
t('provinsi tiap kota (server) = daftar CITIES form karakter (klien)', () => {
  const src = fs.readFileSync(new URL('../public/assets/js/ui/onboarding.js', import.meta.url), 'utf8'), blk = /export const CITIES = \[([\s\S]*?)\n\];/.exec(src)[1];
  const pairs = [...blk.matchAll(/\['([^']+)', '([^']+)'\]/g)].map(m => [m[1], m[2]]); assert.equal(pairs.length, 8);
  for (const [c, p] of pairs) assert.equal(GC.CITY_PROV[c], p, c); assert.equal(Object.keys(GC.CITY_PROV).length, 8);
});
t('alamat valid: jalan milik wilayah kota + "No. n"', () => {
  assert.equal(GA.checkAddress('Tanjung Asri', 'Jl. Kenanga No. 1'), null); assert.equal(GA.checkAddress('Arunika', 'Jl. Niaga Raya No. 25'), null); assert.equal(GA.checkAddress('Adiwangsa', 'Jl. Cakrawala No. 999'), null);
  assert.equal(GA.checkAddress('Pacitan', 'Jl. Kenanga No. 7'), null, 'alias kota lama diterima lewat kanonik');
});
t('alamat dunia nyata / format bebas / jalan wilayah lain / nomor tak valid ditolak', () => {
  for (const [c, a] of [['Tanjung Asri', 'Jl. Merdeka No. 10'], ['Arunika', 'Jl. Sudirman No. 1'], ['Tanjung Asri', 'Jalan Kenanga 5'], ['Tanjung Asri', 'Jl. Kenanga No. 0'], ['Tanjung Asri', 'Jl. Kenanga No. 1000'], ['Tanjung Asri', 'Jl. Kenanga No. 5, RT 02/RW 03'], ['Tanjung Asri', ''], ['Tanjung Asri', 'Jl. Niaga Raya No. 5'], ['Adiwangsa', 'Jl. Kenanga No. 5']]) assert.ok(GA.checkAddress(c, a), `${c} | ${a}`);
  assert.match(GA.checkAddress('Tanjung Asri', 'Jl. Niaga Raya No. 5'), /tidak ada di Tanjung Asri/);
});
t('nomor & email marketplace memakai aturan identitas game (nomor 08… dan email asli ditolak)', () => {
  assert.ok(IDR.checkIdentity({ phone: '081234567890' }).error); assert.ok(IDR.checkIdentity({ email: 'a@gmail.com' }).error); assert.ok(IDR.checkIdentity({ phone: '+6281234567890' }).error);
  assert.ok(!IDR.checkIdentity({ phone: '0000-1234-5678', email: 'budi.santoso@bizsim.test' }).error);
});
t('profil: kota & tempat lahir harus kota game; provinsi diturunkan server (klien tak bisa memalsukan)', () => {
  assert.deepEqual(GC.checkPlaces({ city: 'Arunika' }), { city: 'Arunika', province: 'Pesisir Timur', birthPlace: 'Arunika' });
  assert.deepEqual(GC.checkPlaces({ city: 'Malang', birthPlace: 'Pacitan' }), { city: 'Arunika', province: 'Pesisir Timur', birthPlace: 'Tanjung Asri' });
  assert.deepEqual(GC.checkPlaces({ city: 'Sidomulyo', birthPlace: '' }).birthPlace, 'Sidomulyo');
  for (const bad of [{ city: 'Jakarta' }, { city: '' }, {}, { city: 'Arunika', birthPlace: 'Atlantis' }, { city: 'toString' }, { city: '__proto__' }]) assert.ok(GC.checkPlaces(bad).error, JSON.stringify(bad));
});
t('helper klien: parse/join/default alamat + jalan per kota', () => {
  assert.deepEqual(CA.parseAddr('Jl. Kenanga No. 12'), { jalan: 'Jl. Kenanga', nomor: 12 }); assert.equal(CA.parseAddr('Jl. Merdeka'), null);
  assert.equal(CA.joinAddr('Jl. Kenanga', 3), 'Jl. Kenanga No. 3'); assert.deepEqual(CA.streetsOf('Arunika'), R.REGIONS.perkotaan.streets);
  assert.deepEqual(CA.defaultAddr('Arunika', { kota: 'Arunika', jalan: 'Jl. Stasiun', nomor: 4 }), { jalan: 'Jl. Stasiun', nomor: 4 });
  assert.deepEqual(CA.defaultAddr('Arunika', { kota: 'Tanjung Asri', jalan: 'Jl. Kenanga', nomor: 4 }), { jalan: 'Jl. Niaga Raya', nomor: 1 });
  for (const c of Object.keys(GC.CITY_PROV)) assert.equal(GA.checkAddress(c, CA.defaultAddrText(c)), null, c);
});
t('server: marketplace, seller & profil memakai aturan game (pemeriksaan sumber)', () => {
  const rd = f => fs.readFileSync(new URL('../server/' + f, import.meta.url), 'utf8'), M = rd('market.cjs'), S = rd('seller.cjs'), V = rd('server.cjs');
  assert.match(M, /GA\.checkAddress\(city, address\)/); assert.match(M, /IDR\.checkIdentity/); assert.match(M, /const fixAddr = a =>/); assert.doesNotMatch(M, /\(\\\+62\|62\|0\)8/);
  assert.match(S, /GA\.checkAddress\(/); assert.match(V, /GC\.checkPlaces\(b\)/); assert.doesNotMatch(V, /String\(b\.province/);
});
t('klien: tidak ada input alamat/telepon/email teks bebas bergaya dunia nyata di marketplace, seller, dan 3D', () => {
  const rd = f => fs.readFileSync(new URL('../public/assets/js/' + f, import.meta.url), 'utf8');
  for (const f of ['pages/marketplace.js', 'pages/seller.js', 'world3d/services.js']) { const c = rd(f); assert.match(c, /gameaddr\.js/, f); assert.doesNotMatch(c, /name="address"[^>]*(placeholder|required)/, f + ' input alamat bebas'); assert.doesNotMatch(c, /081234567890|Jalan, nomor, RT\/RW|Nomor telepon 08/, f + ' contoh dunia nyata'); }
  const o = rd('ui/onboarding.js'); assert.doesNotMatch(o, /<input class="input" name="birthPlace"/, 'tempat lahir bukan teks bebas');
});
console.log(`gameaddr: ${n} lulus`);
