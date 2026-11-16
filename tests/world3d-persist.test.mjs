// Tes browser: posisi tersimpan dipulihkan saat dunia 3D dibuat (startPos), dan titik tak valid jatuh ke pintu rumah. Server statis sendiri.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), req = createRequire(import.meta.url);
let chromium; try { chromium = req('playwright').chromium; } catch { try { chromium = req(execSync('npm root -g').toString().trim() + '/playwright').chromium; } catch { console.log('DILEWATI: Playwright tidak tersedia.'); process.exit(0); } }
const HARNESS = `<!doctype html><meta charset=utf-8><canvas id=cv width=300 height=200></canvas><script type=module>
import{createWorld}from'/assets/js/world3d/world.js';import*as C from'/assets/js/world3d/city.js';
window.mk=(sp)=>{const w=createWorld(document.getElementById('cv'),{quality:'low',hourFn:()=>12,startPos:sp});const p=w.player.position;const r={x:+p.x.toFixed(2),z:+p.z.toFixed(2)};return r};
window.C=C;window.READY=true;</script>`;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/__h.html') { s.setHeader('content-type', 'text/html'); return s.end(HARNESS); }
  const f = path.join(pub, u); if (!f.startsWith(pub)) { s.statusCode = 403; return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end('nf'); } s.setHeader('content-type', mime[path.extname(f)] || 'application/octet-stream'); s.end(d); }); });
await new Promise(r => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); let n = 0; const ok = m => { n++; console.log('ok', m); };
try {
  await pg.goto(`http://localhost:${port}/__h.html`); await pg.waitForFunction(() => window.READY, null, { timeout: 30000 });
  const R = await pg.evaluate(() => { const C = window.C, home = C.BY_ID.home.door; let spot = null; for (let x = -26; x < 28 && !spot; x += 1.7) for (let z = -15; z < 17 && !spot; z += 1.9) if (C.walkable(Math.floor(x), Math.floor(z)) && C.clearAt(x, z, 0.3) && Math.hypot(x - home.x, z - home.z) > 8) spot = { x: +x.toFixed(2), z: +z.toFixed(2) };
    return { home, spot, saved: window.mk(spot), none: window.mk(null), bad: window.mk({ x: 9999, z: 9999 }), nan: window.mk({ x: NaN, z: 1 }) }; });
  assert.deepEqual(R.saved, R.spot); ok('posisi tersimpan yang valid → karakter muncul tepat di sana');
  for (const k of ['none', 'bad', 'nan']) assert.deepEqual(R[k], { x: +R.home.x.toFixed(2), z: +R.home.z.toFixed(2) }, k); ok('tanpa posisi / di luar peta / NaN → aman jatuh ke pintu rumah');
  assert.deepEqual(errs, []); ok('tanpa galat JS'); console.log(`\n${n} uji pemulihan posisi lulus`);
} finally { await b.close(); srv.close(); }
