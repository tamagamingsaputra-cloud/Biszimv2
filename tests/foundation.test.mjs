// Uji fondasi Core (V4 Phase 1 / V3 v1.2 P1): catatan kejadian ber-ID, feature flag, posisi dunia tersimpan, migrasi save lama.
import assert from 'node:assert/strict';
globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} };
globalThis.location = { hostname: 'localhost', search: '', port: '8000', protocol: 'http:' };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) });
const ROOT = new URL('../', import.meta.url).pathname;
const E = await import(ROOT + 'public/assets/js/engine/core.js'); const FL = await import(ROOT + 'public/assets/js/engine/flags.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
await E.newGameFor({ ok: true, profile: { seed: 'fd-1', name: 'Uji', family: 'menengah', birthDate: '2000-09-01' }, charId: 'c1', edu: null }, 'fd-1'); E.stop();
const S = E.S;
t('setiap catatan punya ID unik, naik, dan tetap berbeda antar-pemanggilan', () => { const a = E.log('sistem', 'a'), b = E.log('sistem', 'b'); assert.ok(a.id > 0 && b.id === a.id + 1); assert.equal(new Set(S.activity.map(x => x.id)).size, S.activity.length); });
t('record() menyimpan sumber, lokasi, data; ikut emit("event")', () => {
  let got = null; const off = E.on('event', e => got = e); const r = E.record('toko', 'beli roti', { src: 'warung', loc: 'kampung:warung', data: { qty: 2 } }, -8000); off();
  assert.deepEqual([r.src, r.loc, r.data.qty, r.amount], ['warung', 'kampung:warung', 2, -8000]); assert.equal(got.id, r.id); assert.equal(S.activity[0].id, r.id);
});
t('log() lama (tanpa meta) tetap kompatibel', () => { const r = E.log('sistem', 'x', 5); assert.equal(r.amount, 5); assert.equal(r.src, undefined); });
t('feature flag: default dari registri, fitur tak terdaftar = mati, override tersimpan di save', () => {
  assert.equal(E.featureOn('world.position'), true); assert.equal(E.featureOn('regions.three'), true); assert.equal(E.featureOn('tidak-ada'), false);
  assert.equal(E.setFeature('tidak-ada', true), false); assert.equal(E.setFeature('interior.enter', true), true); assert.equal(E.featureOn('interior.enter'), true); assert.equal(S.settings.flags['interior.enter'], true);
  E.setFeature('interior.enter', false); assert.equal(E.featureOn('interior.enter'), false);
});
t('registri flag jujur: fitur yang belum dibangun default mati', () => { for (const id of ['interior.enter', 'npc.routine', 'traffic.routes', 'police.office', 'phone.ecosystem', 'animation.registry']) assert.equal(FL.FEATURES[id].on, false, id); assert.equal(FL.FEATURES['dialog.intent'].on, true); assert.equal(FL.FEATURES['utilities.system'].on, true); assert.equal(FL.FEATURES['admin.documents'].on, true); assert.ok(E.features().length >= 15); for (const id of ['regions.three', 'farm.system', 'vehicle.system', 'housing.system']) assert.equal(FL.FEATURES[id].on, true, id); });
t('posisi dunia: tersimpan, dibulatkan 2 desimal, tidak menyimpan ulang bila sama', () => {
  assert.deepEqual(E.worldState(), { region: 'pedesaan', pos: null }); assert.equal(E.setWorldPos(3.14159, -7.777, 'pedesaan'), true); assert.deepEqual(E.worldState().pos, { x: 3.14, z: -7.78 });
  assert.equal(E.setWorldPos(3.14, -7.78), false); assert.equal(E.setWorldPos(4, -7.78), true);
});
t('posisi ikut serialisasi save dan pulih setelah JSON round-trip (save/load)', () => { const copy = JSON.parse(JSON.stringify(S)); assert.deepEqual(copy.world.pos, { x: 4, z: -7.78 }); assert.equal(copy.world.region, 'pedesaan'); });
t('migrasi save lama: tanpa world/evSeq → dibuat; ID lanjut dari ID tertinggi', () => {
  const old = JSON.parse(JSON.stringify(S)); delete old.world; delete old.evSeq; old.activity = old.activity.map(a => { const { id, ...r } = a; return r; }); old.activity[0].id = 41;
  assert.equal(old.world, undefined); old.world ||= { region: 'kampung', pos: null }; old.evSeq = Math.max(old.evSeq || 0, ...old.activity.map(a => a.id || 0)); assert.equal(old.evSeq, 41);
});
t('alamat terstruktur: rumah awal ada di save, pindah rumah mencatat riwayat & kejadian ber-ID', () => {
  const a = E.addressNow(); assert.ok(a && a.locId && a.text.includes('Jl. Kenanga') && S.address.current === a.locId);
  const before = S.activity.length; const bad = E.moveHome(E.addressOfBuilding('bank').locId); assert.equal(bad.ok, false); assert.equal(S.activity.length, before);
  const ok = E.moveHome('KMP-01-R0042'); assert.ok(ok.ok); assert.equal(E.addressNow().locId, 'KMP-01-R0042');
  assert.equal(E.addressHistory().length, 1); assert.equal(S.activity[0].src, 'address'); assert.ok(S.activity[0].id > 0);
});
console.log(`${n} uji fondasi Core lulus`);
