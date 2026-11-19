# BizSim — BACKLOG GABUNGAN BERURUT DEPENDENSI (14 Nov 2026, v7.6.8)
Dibuat dari **seluruh** file Project (12 dokumen): V3 Master, V3 Master v1.2 Lengkap, V3 Big Update (+Addendum Inventaris/Interior/TV/Bangunan), V3 v1.1 Smartphone (2 salinan), 3D PRD SkillPack, V4 Master, V4 Final 2.0, Catatan Serah Terima, HANDOFF, AUDIT-V4-PHASE0, Workflow UI/UX.
Aturan urutan (atas permintaan pemilik 14 Nov): **urut menurut dependensi antar-poin, bukan urutan file; tidak ada yang dilompati karena "lama"**. Poin yang sudah selesai tetap dicantumkan.
Label: NOT STARTED · IN PROGRESS · PARTIAL · IMPLEMENTED · TESTED · BLOCKED · UNKNOWN. Bukti = file/tes. Suite server tidak dapat dijalankan di sandbox (tanpa express/better-sqlite3) → poin yang bergantung padanya paling tinggi "IMPLEMENTED".

## TIER 0 — Audit & baseline (gerbang semua tier)
| # | Poin | Sumber | Status |
|---|---|---|---|
| 0.1 | Audit tiap file Project + baseline tes | Project instruksi; V4 P0; V3 §16 F0 | TESTED (docs/AUDIT-V4-PHASE0.md; baseline 11 suite lulus) |
| 0.2 | Matriks traceability ID→status→bukti (WRL/ANI/ADM/…) | V3 v1.2 §16,§20 | **IN PROGRESS** — tabel di bawah |
| 0.3 | Ukur FPS/RAM/panas Android 4 GB | semua | BLOCKED (butuh perangkat nyata) |
| 0.4 | Suite server dijalankan | semua | BLOCKED (sandbox) |

## TIER 1 — Fondasi Core (semua tier lain bergantung padanya)
| # | Poin | Sumber | Status / bukti |
|---|---|---|---|
| 1.1 | Satu Core, satu save, 2D=3D data sama (ARC-001) | V3 v1.2 §1; Big Update §3 | TESTED sebagian (services 58 uji; 2D↔3D parity: saldo/inventori/waktu) |
| 1.2 | Waktu dunia tunggal, offline pause | V3 Master §4; V4 §3 | IMPLEMENTED (calendar 23 uji). Kalender **sudah 7 hari/minggu × 12 bulan** (30 hari/bulan, 360 hari/tahun) = standar `BizSim_V3_Master_PRD_Workflow_Roadmap_Complete.docx` §4. Catatan "konflik" sebelumnya KELIRU dan dicabut. Kecepatan usia tidak diubah (dokumen: jangan ubah tanpa persetujuan) |
| 1.3 | Event Bus + catatan kejadian ber-ID, sumber, lokasi | V4 §3/§19 | **TESTED v7.6.8** — `E.record/log` + `emit('event')`; `tests/foundation.test.mjs` |
| 1.4 | Feature flags (fitur belum jadi tidak tampil aktif) | V4 §19; V3 v1.2 §14 | **TESTED v7.6.8** — `engine/flags.js` (registri jujur 12 fitur). Penggunaan di UI tiap fitur: dikerjakan bersama fitur masing-masing |
| 1.5 | Save/load memulihkan posisi & wilayah | V3 BU §4 acc; AT-018 | **TESTED (harness) v7.6.8** — `S.world.pos`, `startPos`, `world3d-persist` 3 uji; end-to-end ke server nyata BLOCKED |
| 1.6 | Save memulihkan aktivitas, dialog, kendaraan, interior | AT-018; V3 v1.2 §15 | NOT STARTED (aktivitas aktif sudah di S.life.activity; sisanya menunggu fitur) |
| 1.7 | Ledger/transaksi tanpa uang tanpa catatan; idempotensi | V3 §2,§9; BU §8 | IMPLEMENTED (server `idem`; tes server BLOCKED) |
| 1.8 | Perpindahan item atomik (inventaris↔tas↔lemari↔kulkas↔kendaraan↔gudang usaha) | BU Addendum §2–3; V3 §7 | PARTIAL — inventaris↔tas↔gudang rumah TESTED (`engine/storage.js`, 17+7 uji); lemari/kulkas/kendaraan/usaha menunggu objeknya (T2) |
| 1.9 | Migrasi data aman + rollback | V4 §19; V3 §15 | PARTIAL — save lama kompatibel (`ensure/migrate`); migrasi server baru: belum ada (tidak ada tabel baru dibuat) |
| 1.10 | Alamat terstruktur wilayah→kota→kecamatan→desa→jalan→nomor→ID lokasi (pemain, rumah, NPC) | 3D PRD §C1; BU §6.4 | **TESTED v7.6.9** — `engine/address.js` (10 uji) + `S.address` + tampil di profil 2D & lembar 3D. Pindah rumah + riwayat: logika TESTED, UI pindah menunggu rumah lain di dunia (PARTIAL). Rumah warga = virtual (belum divisualisasikan). Wilayah Perkotaan/Metropolitan: 2.5 |
| 1.10c | Privasi kartu NPC (tertutup → dibuka lewat tanya/kedekatan) | 3D PRD §C3; keputusan pemilik 15 Nov | **TESTED v7.6.10** — `engine/npcknow.js` (10 uji) + browser 3D |
| 1.10f | D1: Toko Emas, Taman & Tempat Ibadah aktif; Dealer/Polisi/Pemadam hadir | 3D PRD §D1/§E3/§E6 | **TESTED v7.6.13** (dealer/polisi/pemadam = bangunan jujur belum aktif) |
| 1.10e | Kartu NPC bertingkat Ringkas→Detail→Profil lengkap 8 tab | 3D PRD §C3 | **TESTED v7.6.11** — `engine/npcprofile.js` (8 uji) + browser 3D (data kebutuhan/lokasi NPC belum ada → catatan jujur) |
| 1.10d | Kontrak objek interaktif + menu gelembung (bangunan & warga) | 3D PRD §D2/D3; screenshot pemilik | **TESTED v7.6.10** — `engine/objects.js` (9 uji) + `world3d/bubbles.js`, `objects3d.js` + 8 asersi browser |
| 1.10b | Nomor HP & email FIKTIF pemain, unik, tervalidasi | 3D PRD §C2; V1.1 §2 | **TESTED v7.6.9** — `engine/contact.js` (7 uji) + form profil 2D (5 uji browser). Nomor `0000-dddd-dddd`, email `@bizsim.test` (menolak nomor/email asli). Nomor NPC: menunggu 8.3 (`phoneFor` siap dipakai) |
| 1.11 | Identitas kehidupan (kematian mencatat sebab, arsip kehidupan lama, save terpisah) | BU §5 | NOT STARTED |
| 1.12 | Keamanan: auth/otorisasi/rate-limit/secret | V3 §15; V4 §20 | UNKNOWN (butuh audit server; sandbox tak bisa menjalankan) |

## TIER 2 — Dunia & kerangka interaksi
| # | Poin | Sumber | Status |
|---|---|---|---|
| 2.1 | Tap-to-move, A*, collision NPC/kendaraan, tap ganda aman | BU §3,§8 | TESTED (path 6, input 11 uji) |
| 2.2 | Collision bangunan, pagar, pohon, furnitur, tepi air, pintu | BU §3; §13 | PARTIAL (bangunan/pohon/NPC/kendaraan ya; pagar/furnitur/air belum ada objeknya) |
| 2.3 | Matriks objek interaktif vs dekoratif 2D/3D | BU Addendum §1 | NOT STARTED |
| 2.4 | Interior framework + masuk/keluar (spawn aman, pulih arah) | V3 v1.2 §7; BU §3 | NOT STARTED (flag `interior.enter` off) |
| 2.5 | Tiga wilayah (Pedesaan/Perkotaan/Metropolitan), ruang kosong, perjalanan sebagai gameplay | WRL-001..003 | NOT STARTED |
| 2.6 | Jalan: aspal/tol/jembatan/tanah/batu, rusak & perbaikan | V3 §13; BU §7 | NOT STARTED |
| 2.7 | Air: sungai/danau/laut/pelabuhan, tepi/area aman | BU §7 | NOT STARTED |
| 2.8 | Konstruksi bertahap (lahan→fondasi→struktur→operasional); zoning | V3 §3; V4 §6 | NOT STARTED |
| 2.9 | Cuaca & musim per iklim; utilitas listrik/air; bencana | v1.2 §2; V4 §5 | **PARTIAL v7.6.14** — dampak ke bisnis/kelayakan/pasokan/perjalanan/warga 3D kini TESTED (klien); server belum. Cuaca+musim (iklim tropis 2 musim) & 4 peristiwa dasar (genangan, listrik padam, dst.) TESTED di `engine/worldcycle.js`; per-iklim lain, utilitas penuh, bencana, dampak ekonomi belum |
| 2.10 | Audio, pengaturan, aksesibilitas 3D | BU §9 | TESTED (audio 12 uji) |

## TIER 3 — NPC, dialog, animasi
| 3.1 | NPC identitas/lokasi/rutinitas dari Core (bukan duplikat) | v1.2 §3.1; BU §3 | PARTIAL — warga↔kontak (sementara); rutinitas NOT STARTED |
| 3.2 | **Dialog intent + konteks (AT-001..003 "halo")** | v1.2 §3.2 (kritis) | PARTIAL — `server/relation.cjs` FREE regex `halo|hai|hi|selamat|assalam`→sapa + state/ingatan; belum ada tes isi balasan, urutan regex rawan (mis. "halo, apa kabar"→kabar), tak ada "tidak tahu/klarifikasi", tak ada tes terputus. Tidak bisa dijalankan di sandbox |
| 3.3 | Reaksi pemain mendekat (menoleh, sapa, menghindar) | v1.2 §3.3 | NOT STARTED |
| 3.4 | State machine animasi + matriks pemicu→animasi→fallback (ANI-001..010) | v1.2 §4 | NOT STARTED |
| 3.5 | Registry animasi (920+/960 slot) | V4 §18 | NOT STARTED (0) |
| 3.6 | NPC life cycle & ambisi | v1.2 §3; V4 §4.5 | NOT STARTED |
| 3.7 | Model manusia/NPC halus + rig | BU §6.2 | PARTIAL (12 peran prosedural) |

## TIER 4 — Kendaraan, lalu lintas, darurat
| 4.1 | Kendaraan ber-tujuan/rute, bukan berputar | v1.2 §5 | NOT STARTED (sekarang ambient loop) |
| 4.2 | Lampu lalu lintas, zebra cross, antrean, rerouting, deadlock recovery | v1.2 §5; AT-007..009 | PARTIAL (mengalah ≤1,2 dtk; lampu NOT STARTED) |
| 4.3 | 10 mobil + 10 motor berbeda (+bus/truk/ambulans/…/kapal) | BU §6.1 | PARTIAL (1 mobil, 1 motor, 6 lain) |
| 4.4 | Kepemilikan, BBM/SPBU, bengkel, dealer, STNK | V4 §14 | NOT STARTED |
| 4.5 | Transit publik, ojol, tol, pelabuhan, bandara | V4 §14 | NOT STARTED |
| 4.6 | Kantor polisi + laporan + dispatch darurat | v1.2 §6; AT-010 | NOT STARTED |

## TIER 5 — Gedung, interior, administrasi
| 5.1 | Katalog bangunan (hiburan, pemerintahan, TK–universitas, ritel, laut) & persebaran per wilayah | BU Addendum §5–6 | NOT STARTED (14 bangunan lama) |
| 5.2 | Interior fungsional: rumah (lemari pakaian, kulkas, rak), toko, sekolah, kantor, klinik, polisi, bank, pabrik, restoran, ibadah | v1.2 §7; BU Add. §3 | NOT STARTED — **berikutnya setelah 1.10 & 2.4** |
| 5.3 | TV memakai feed News yang sama | BU Add. §4 | NOT STARTED (bergantung 7.1) |
| 5.4 | Panel 3D mandiri semua bangunan | v1.2 §14 | PARTIAL (11/14 + Tas; sisa SPBU/terminal/ibadah; Bank kartu, ujian sekolah, Seller Center, Sosial transfer/utang) |
| 5.5 | KTP, KK, SIM, STNK, ijazah, izin usaha, NPWP, properti (ADM-001..010) | v1.2 §8 | NOT STARTED |
| 5.6 | Sekolah: pendaftaran, seleksi, absensi, ujian, ijazah (ADM-005/006) | v1.2 §8; BU | PARTIAL (belajar mandiri/nilai ada; pendaftaran & ijazah belum) |

## TIER 6 — Bisnis, ekonomi, logistik
| 6.1 | Pendirian bisnis 14 tahap (peluang→tumbuh) | v1.2 §9.1; ECO-001 | PARTIAL (UMKM: buka/harga/restock/tutup) |
| 6.2 | Kas bisnis terpisah, penarikan pemilik, pinjaman, pajak | V3 §9; ECO-002 | UNKNOWN (butuh audit `engine/business.js`) |
| 6.3 | Supply chain, gudang, armada, rute, keterlambatan | LOG-001 | NOT STARTED |
| 6.4 | Investasi (tabungan, saham/IPO, emas, tanah, obligasi, reksa dana) | V3 §10 | PARTIAL (Bursa/trading ada) |
| 6.5 | Real estate, kos/kontrakan, sewa | V4 §6.4 | PARTIAL (kos ada di 2D, belum diaudit) |
| 6.6 | Ekonomi dinamis, perdagangan antarwilayah/negara | V4 §7 | PARTIAL (`mp-economy.cjs`) |
| 6.7 | Bisnis kategori khusus (dealer, pabrik mobil, AI, tech, bandara, bank, hotel…) | V4 §8 | NOT STARTED |

## TIER 7 — Pertanian, hewan, kesehatan, media, pemerintahan, riset
| 7.1 | News/Event engine tunggal → TV, koran, notifikasi, NPC | V3 §12; V4 §15 | NOT STARTED (belum ada news engine) |
| 7.2 | Pertanian, peternakan, perikanan, **10 hewan (hanya kupu-kupu & lebah terkonfirmasi — 8 UNKNOWN)** | v1.2 §10 | NOT STARTED; daftar hewan BLOCKED keputusan pemilik |
| 7.3 | Kesehatan lanjutan, kecelakaan, cedera, penyakit, kematian | BU §5; v1.2 §12 | PARTIAL (kebutuhan/kesehatan ada; kecelakaan dst. NOT STARTED) |
| 7.4 | Pemerintahan, pemilu, kepercayaan publik, hukum, kriminal, izin rumah | v1.2 §6,§12; BU §8 | NOT STARTED |
| 7.5 | Riset & inovasi; olahraga & stadion; film/artis/bioskop | V4 §15–16 | NOT STARTED |

## TIER 8 — UI/UX & smartphone
| 8.1 | UI 2D diperbaiki tanpa merusak fungsi | v1.2 §14 | PARTIAL (token `.ichip`; belum audit tiap halaman) |
| 8.2 | HUD/menu/peta 3D mandiri, tanpa redirect 2D | v1.2 §14; AT-017 | PARTIAL (masih ada tautan 2D di Menu/Ponsel/Bisnis; flag UI3-001) |
| 8.3 | Smartphone: nomor fiktif, katalog HP, kontak setelah tukar nomor, BizChat/Call/Video/Social/Map/Market/News/Bank/Ride/Work, privasi, notifikasi | v1.1 §1–12 | PARTIAL — kontak+chat ada (`relation.cjs`); nomor, perangkat, tukar nomor, panggilan, video, status NOT STARTED. Urutan implementasi dari dokumen: identitas/nomor/alamat → perangkat → tukar nomor → chat/grup → suara → video → status/feed → aplikasi lain → notifikasi |
| 8.4 | Camera Manager/Activity Manager/UI Manager | V4 §17 | NOT STARTED |
| 8.5 | Workflow UI/UX anti-AI-slop (7 tahap, gerbang persetujuan) | Workflow doc | NOT STARTED per fitur |

## TIER 9 — Optimasi, QA, rilis
| 9.1 | Android profiling, dynamic quality, streaming aset | semua | BLOCKED (perangkat) |
| 9.2 | Regresi 2D, keamanan, save/load, backup/rollback | semua | PARTIAL |
| 9.3 | Persetujuan rilis; deploy hanya dengan izin | semua | menunggu pemilik |

## Titik sekarang
Selesai pada v7.6.9: 0.1, 1.3, 1.4, 1.5, 1.10, 1.10b (+ inventaris 1.8 sebagian dari v7.6.7). **Urutan kerja sekarang mengikuti perintah pemilik 14 Nov 20:38: file dikerjakan dari kiri ke kanan (File 1 = `BizSim_3D_PRD_Workflow_SkillPack_Claude_Free.docx`, File 2 = `BizSim_V3_Big_Update_PRD_Workflow_Roadmap_Audit.docx`); penelusuran per bab: `docs/TRACE-F1-3D-PRD-SkillPack.md`.** Berikutnya di File 1: C3 Kartu NPC bertingkat → C4 event → D1 bangunan belum aktif → D2/D3 objek & animasi. (Urutan dependensi lama: 1.11 identitas kehidupan → 2.3 matriks objek interaktif → 2.4 interior framework → 5.2 lemari/kulkas (menyelesaikan 1.8) → …** Tidak ada poin dilompati; poin BLOCKED menunggu perangkat/keputusan pemilik dan dilaporkan.
## Keputusan pemilik yang dibutuhkan (menghalangi poin tertentu)
1. ~~Kalender~~ — SELESAI: sudah 7×12 (lihat 1.2).
2. Daftar 10 hewan — dicari ulang di semua dokumen & repo: TIDAK ADA (hanya kupu-kupu & lebah; V4 Final 2.0 §9.2 hanya "minimal 10" tanpa nama). Pemilik diminta memberi daftar. (7.2)
3. Kolom inventaris (usulan 4), berat dasar 10 kg, rumus aus tas. (1.8)
4. Lokasi NPC & rutinitas: model data (tempat tinggal/tempat kerja dari alamat 1.10). (3.1)
