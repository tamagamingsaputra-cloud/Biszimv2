# AUDIT BERURUT PER FILE PROJECT — BizSim v7.6.6 (13 Nov 2026)
Aturan: urutan file Project, label status V4 (Lampiran B), tanpa klaim selesai tanpa bukti. Semua tes di bawah dijalankan di sandbox (tanpa express/better-sqlite3 → suite server TIDAK bisa dijalankan).

## Baseline tes (Phase 0)
calendar 23 · needs 13 · career-market 7 · world3d (vertical slice) PASS · world3d-path 6 · world3d-input 11 · world3d-audio 12 · world3d-services 50 — semua lulus.
BLOCKED (butuh dependensi): server-db, vercel-db, finance, commerce, market, market2, relation, deployment-config.
Tidak terukur: FPS/memori Android 4 GB, `PUT /api/game` nyata, Turso/Vercel.

## File 1 — V4 Master PRD (posisi sekarang: Phase 0 → Phase 1)
| Titik | Status | Bukti / gap |
|---|---|---|
| Phase 0 Audit & baseline | PARTIAL → laporan ini | baseline tes ada; dependency map = bagian "Peta" di bawah; benchmark perangkat BLOCKED |
| Phase 1 Fondasi (WorldClock, EventBus, FeatureFlags, migrasi, save aman) | PARTIAL | clock: `engine/calendar.js` + klien kirim `clock{day,sec}` (TESTED). Save idempoten `idem` (TESTED server lama). EventBus/FeatureFlags/event record: NOT STARTED |
| Phase 2 NPC & simulasi dunia | PARTIAL | `server/relation.cjs` (kontak, chat, ingatan; 18 tes, tak bisa jalan di sini); NPC 3D = pejalan ambient dipetakan ke kontak (sementara). Jadwal/lokasi/tujuan NPC: NOT STARTED |
| Phase 3 Ekonomi & bisnis | PARTIAL | `finance/commerce/market/seller/mp-economy` + `engine/business.js` (UMKM) IMPLEMENTED; rantai pasok, payroll, pajak, bisnis besar: NOT STARTED |
| Phase 4 Hidup/sosial/pendidikan/kerja | PARTIAL | needs, education, job-market, relasi IMPLEMENTED; kos/properti ada (grep 17/12 file) tapi belum diaudit mendalam; keluarga/olahraga/buku: NOT AUDITED |
| Phase 5 Dunia/bangunan/transport | PARTIAL | 14 bangunan 3D, 8 kendaraan ambient; SPBU/terminal ditandai "belum aktif"; konstruksi, jalan, tol, tiket, ojol: NOT STARTED |
| Phase 6 Pemerintahan/hukum/event | NOT STARTED | pemilu 1 file (mention); kriminal 0 file |
| Phase 7 Media/digital | PARTIAL | Sosial/chat/kontak 3D IMPLEMENTED+TESTED (stub); TV (9 file, 2D saja?), koran 0, browser/app HP: NOT STARTED |
| Phase 8 Presentasi & animasi | PARTIAL | kamera isometrik tunggal, audio, pengaturan, panel 11 bangunan TESTED; Camera/Activity Manager, 920+ animasi + registry: NOT STARTED (registry = 0) |
| Phase 9 Wilayah | NOT STARTED | 1 wilayah (Kampung); grep "region" 7 file belum diaudit |
| Phase 10 Optimasi & rilis | NOT STARTED | preset kualitas Low/Med/High ada (SwiftShader 93–139 draw call); belum ada ukur nyata |

## File 2 — V3 Master PRD
3 wilayah+jeda offline NOT STARTED · inventaris 5 baris+berat+tas NOT STARTED · lemari/kulkas interior NOT STARTED · TV=News feed NOT STARTED · bangunan baru (bioskop, parlemen, Merah Putih, TK–univ) NOT STARTED · 10 mobil + 10 motor (sekarang 1 mobil + 1 motor + 6 lain) PARTIAL · alamat 5 tingkat NOT STARTED · jalan/air/mancing/kriminal/izin NOT STARTED.

## File 3 — V3 Big Update (Audit)
Daftar isi §1–15: §3 kesepakatan desain (isometrik, low-poly) IMPLEMENTED; §6 aset (kendaraan/manusia/bangunan) PARTIAL; §8 interior/animasi NOT STARTED; §9 UI/UX 3D mandiri PARTIAL (11 dari 14 bangunan native; sisa: SPBU, terminal, ibadah belum aktif); §10 optimasi PARTIAL.

## File 4 — V3 Big Update v1.1 Sosial & Smartphone
BizChat/kontak/NPC card PARTIAL (via `/api/rel/*`); nomor telepon fiktif, katalog perangkat, BizCall/Video/Social/Map/Market/News/Bank/Ride/Work: NOT STARTED; Marketplace 3D PARTIAL (checkout 3D belum diuji).

## File 5 — 3D PRD SkillPack (fase 0–8)
Fase 0 audit PARTIAL · Fase 1 shared core TESTED (satu save/saldo) · Fase 2 vertical slice TESTED · fase NPC/interior/3 wilayah NOT STARTED.

## File 6–7 — Catatan serah terima & HANDOFF
Daftar belum selesai (Quick Card/rutinitas NPC, interior, layar pilih mode, panel 3D, kendaraan/BBM/transit, agama, layanan publik, kesehatan lanjutan, holding bisnis, ponsel penuh, QA) — status identik dengan tabel di atas; tidak ada yang berubah.

## File 8 — Workflow UI/UX Anti-AI-Slop
7 tahap dengan gerbang persetujuan: panel 3D mengikuti token `.k-*` yang ada (PARTIAL); tahap riset/moodboard/persetujuan desain formal belum dijalankan per fitur: NOT STARTED.

## Urutan kerja berikutnya (tanpa lompat)
Titik sekarang: **File 1 → Phase 1 (Fondasi V4)**. Satu unit kecil: EventBus + record event + FeatureFlags klien (tanpa tabel baru; disimpan di blob save), dengan tes kontrak 2D/3D. Setelah itu Phase 2 (jadwal & lokasi NPC) — butuh keputusan pemilik soal lokasi NPC (terbuka sejak v7.6.6).
