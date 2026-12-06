# BizSim — HANDOFF (ringkasan percakapan untuk chat baru)

> Baca file ini PERTAMA saat memulai chat baru. Perbarui di akhir setiap sesi. Bahasa komunikasi dengan pemilik proyek: **Indonesia**.

## 0. FILE UTAMA (sejak v7.6.28)
**`BizSim_Gabungan_Lengkap_V3-V7_Dengan_Gambar_Referensi`** (355 hlm, 12 dokumen) adalah rujukan UTAMA arah produk. Urutan wajib: V3 (dok 1–5) → V4 (6–7) → V5 (8–9) → V6 (10) → V7 (11) → SkillPack 3D (12). **Jangan lompat ke V7 sebelum V3 tuntas & disetujui.** Pelacakan per titik: `docs/V3-PROGRESS.md` (V3), lalu tabel versi berikutnya ditambahkan saat versinya dikerjakan. Gambar halaman 1 = acuan gaya tampilan (bukan aset final). Teks gabungan tersimpan lokal di sesi sebagai `gab/g.txt` (ekstrak ulang dengan `pdftotext -layout` — file berekstensi .docx itu sebenarnya PDF).

## 1. Proyek
BizSim: simulasi kehidupan + bisnis (Indonesia). Express 5 (`server/*.cjs`), frontend vanilla ES-module (`public/`), SQLite lokal / Turso di Vercel (`api/index.js` + rewrite `/api/:path*`).
Identitas: header `x-visitor-id` (QA: `?visitor=X` → `qa-X`, header `x-dev-visitor`). Waktu simulasi: `abs=(day+14)*86400+sec`; klien kirim `clock {day,sec}`; 360 hari/tahun, 30 hari/bulan.
Aturan teknis: binding SQL **positional `?`** saja (libsql/Turso), tidak ada saldo/inventori/pesanan kedua, semua transaksi divalidasi server + idempoten (`idem`), tanpa localStorage untuk data penting, tanpa emoji sebagai ikon, UI konsisten (chip ikon berwarna `--accent-bg`, 32px, ikon 17px).
Cara uji: shim `express`+`better-sqlite3` (di atas node:http/node:sqlite; hanya sandbox, di luar proyek) di `scratchpad/shim/node_modules`; `NODE_PATH=<shim> STRICT_POSITIONAL=1 node tests/<nama>.test.mjs`. Jalankan job panjang di background ke log. Playwright global (`npm root -g`). Jangan `pkill -f`; pakai `fuser -k <port>/tcp`.

## 2. Riwayat rilis
- v7.1.3/7.1.4: perbaikan server + DB (profil, Vercel). v7.2.0: Retail & Commerce (Order Center, kurir, voucher, reward). v7.3.0: Marketplace (Prompt 1–4: 4 marketplace fiktif Shopindo/LazaMall/Tokomart/BelanjaPlus, akun, katalog 108 produk/340 listing, keranjang, voucher, checkout, PayLater).
- **v7.6.0: Kampung 3D layar penuh (Three.js) — lihat docs/3D-WORLD.md.** Repo GitHub pengguna (tamagamingsaputra-cloud/Biszimv2) masih v7.3.0; zip terbaru menggantikannya.
- **v7.4.0: Prompt 5–11 + konsistensi UI + Social Life + hapus duplikat (selesai, lihat §3). Berikutnya: tahap 3D.**

## 3. Status Prompt 5–11 (jujur, v7.4.0)
| Prompt | Status | Catatan |
|---|---|---|
| UI ikon/warna fitur baru | SELESAI | token `.ichip`/`.prod-h .ico` di `bizsim.css` |
| P5 ekspedisi & tracking | SELESAI (tes lulus) | 5 ekspedisi, tracker 8 langkah |
| P6 Seller Center | SELESAI (server + UI `seller.html`, tes + e2e) | toko, produk, stok, pesanan, promo, voucher, ulasan, chat, pelanggan |
| P7 influencer/endorsement/affiliate | SELESAI (`server/social.cjs`, UI di Seller Center) | kampanye deterministik |
| P8 chat/ulasan/retur/refund | SELESAI | chat pembeli-penjual, ulasan sekali per pesanan, retur dua sisi, refund; tes `market2` (23) |
| P9 ekonomi dinamis | SELESAI dengan batas | `dynOf()` di `market.cjs` dipakai katalog, urutan, filter, keranjang, kuotasi, checkout (harga = harga dibayar). Endpoint `/api/mp/:m/pasar` + tab "Pasar". Dampak ke dunia hanya indikator permintaan/harga, belum memengaruhi lapangan kerja |
| P10 notifikasi | SELESAI dengan batas | kind: paid, kirim, retur, `sl_*`, `rl_msg`, `pl-due`, `pl-late`, `flash`, `voucher`. Notifikasi flash/voucher dibuat saat membuka Beranda marketplace (lazy), bukan push latar belakang |
| P11 audit | REGRESI HIJAU; laporan di `docs/AUDIT-v7.4.md` | tidak ada klaim 100% |
| Social Life & Relationship | SELESAI (`server/relation.cjs`, `social.html`, 18 tes) | balasan NPC dari template/aturan, bukan NLP; tanpa chat grup; pesan referral/lowongan informatif saja |
| Hapus fitur duplikat | SELESAI | menu Marketplace digabung, Pesan Antar, sisa Pasarku dihapus |
| 3D | KAMPUNG 3D v7.6.0 (layar penuh isometrik, 14 bangunan terikat fitur 2D) | `docs/3D-WORLD.md`; `public/world3d.html`, `css/world3d.css`, `pages/world3d.js`, `world3d/{city,models,world,ui3d,builders}.js`; tes `tests/world3d.test.mjs` + e2e Playwright; performa hanya terukur di SwiftShader; SPBU/terminal/ibadah ditandai belum aktif |

## 4. File kunci
Server: `server/server.cjs`, `finance.cjs` (core: `creditIn` baru), `commerce.cjs` (`hooks.decorate` baru), `market.cjs`, `market-catalog.cjs`, `seller.cjs`, `mp-economy.cjs`, `shop-catalog.cjs`.
Klien: `public/shop.html` (Order Center), `public/marketplace.html`, `assets/js/pages/{shop,marketplace}.js`, `ui/{tracker,mp-checkout,product-art,ui,shell}.js`, `css/bizsim.css`.
Tes: `tests/{commerce,market,market2,relation}.test.mjs`, skrip `npm test`. Dokumen: `docs/MARKETPLACE.md`.
Pengingat pengguna: regenerasi `package-lock.json` (`npm install`); setelah deploy cek `/api/health`, `/api/fin/catalog`, `/api/shop/catalog`, `/api/mp/launcher`. Icon Magang digambar manual (Canva tidak aktif).

## 5. Rencana 3D (permintaan pemilik)
Sumber: `BizSim_3D_PRD_Workflow_SkillPack_Claude_Free.docx` (PRD, workflow fase 0–8, skill pack). Aturan inti: **2D tetap utuh; 3D = renderer tambahan di atas core yang sama** (satu profil, saldo, inventori, waktu, NPC, event, save). Referensi gaya: kampungsebelah.com/kampung (hanya kamera/rasa eksplorasi; jangan salin aset/kode).
Permintaan pemilik: gunakan **library 3D yang mumpuni — Three.js atau Babylon.js** (bukan canvas buatan sendiri). Rekomendasi saat mulai: Three.js (ringan, ekosistem besar; cocok vertical slice, bundler tanpa build step via ES module/importmap + versi terkunci dari cdnjs/jsdelivr) atau Babylon.js bila perlu navmesh/inspector/physics bawaan; putuskan di Fase 0 setelah audit dan ukur di Android 4 GB. Jangan klaim lancar sebelum diukur. Urutan: Fase 0 audit (AUDIT_REPORT, FEATURE_MATRIX, ARCHITECTURE_CURRENT, RISK_REGISTER) → Fase 1 shared core → Fase 2 vertical slice (satu jalan, satu bangunan, satu NPC, satu objek interaktif, click-to-move) → dst.

## 6. Cara memulai chat baru
1. Baca file ini + `docs/MARKETPLACE.md`. 2. Jalankan `npm test` (atau tes per modul) untuk baseline. 3. Lanjutkan tabel §3 dari baris pertama yang belum SELESAI. 4. Perbarui file ini di akhir sesi.

## 7. Status 3D (v7.6.0)
HUD mengikuti PRD 8 Nov 2026. Berikutnya (urut): ukur di Android 4 GB → NPC Quick Card dari mesin Sosial → interior bangunan prioritas → fitur sistem yang belum ada di 2D (kendaraan/SPBU/terminal, ibadah, layanan publik) dibuat DI 2D dulu lalu dihubungkan ke 3D → model final & audio. Jangan klaim lancar sebelum diukur di perangkat nyata.

## 8. Sesi v7.6.1 — perbaikan 3D tahap 1 (8–9 Nov 2026)
Permintaan pemilik: 10 prioritas perbaikan 3D + 17–20 (audio, ekspresi karakter, pengaturan/aksesibilitas, validasi aset). Tahap 1 = audit lalu perbaikan masalah yang dilaporkan: **tap/gerak tidak sesuai, warna pudar, collision**. Referensi model: `docs/ref/REF-gaya-model-3d.png` (gambar dari pemilik; HANYA acuan gaya, jangan disalin).
**Penyebab & perbaikan (terbukti dengan render/tes nyata):**
- Kunci A* `z*4096+x` rusak untuk koordinat negatif (`T.ox=-28`, `T.oz=-17`): titik jalur bisa jatuh di luar peta (mis. x=4092). Diperbaiki dengan indeks bergeser (`city.js`).
- Titik tujuan di-snap ke tile terdekat dengan urutan cincin (bias -x/-z) dan dest = tengah tile → kini terdekat euklides, berhenti TEPAT di titik ketuk bila bebas; jalur dihaluskan (garis pandang berjari-jari 0,28) bukan zig-zag.
- Ketukan dihitung saat jari MENYENTUH (kamera mengikuti karakter sehingga saat jari diangkat sudah bergeser). Margin kotak ketuk bangunan diperketat.
- Warna: adegan terlalu GELAP (bukan terang): Three r160 memakai satuan cahaya fisik, intensitas lama tidak dikali π. Rumput tampil (99,139,61) padahal (140,192,99); dinding putih tampil abu (119,120,109). Cahaya ×π (`world.js`) + penguatan saturasi seragam `vivid()` k=1,2 (`models.js`). Luminans rata-rata 102→129; saturasi 0,51→0,59.
- Collision runtime: lingkaran vs NPC/kendaraan (`r` per aktor), karakter menyelip saat head-on, dorong keluar ke arah bebas, aktor mengalah ≤1,2 dtk lalu jalan (cegah kebuntuan 4 kendaraan di persimpangan), pengawas kemajuan 3 dtk → replan, menyerah setelah 8 replan dengan toast "Tidak ada jalan ke sana".
**Tes baru:** `tests/world3d-path.test.mjs` (murni Node, 6 uji) dan `tests/world3d-input.test.mjs` (Playwright + server statis sendiri, 10 uji; dilewati bila Playwright tak ada). Keduanya masuk `npm test`.
**Belum dikerjakan (jujur):** model masih primitif (jauh dari referensi), UI 3D masih tautan ke halaman 2D (butir 5), 3 wilayah, NPC Quick Card, interior/objek interaktif, audio, pengaturan 3D lengkap, simpan posisi, simulasi kehidupan (butuh Core kesehatan di 2D). Tes server (express/sqlite) TIDAK bisa dijalankan di sesi ini karena dependensi tidak ada — jalankan `npm install && npm test` di mesin Anda.
**Berikutnya (urut):** UI 3D mandiri bertahap (Rumah, Warung, Bank, Toko) dengan layanan bersama di `engine/`; lalu NPC (butuh keputusan lokasi NPC); lalu kontrak Core + migrasi (posisi/wilayah/simpan); lalu model/animasi sesuai referensi.

## 9. Sesi v7.6.2 — model 3D mengikuti referensi (tahap 2, bagian 1)
**Selesai & teruji (render nyata + tes):**
- `world3d/vehicles.js`: 8 kendaraan sesuai referensi (mobil, motor+pengendara, bus kota, ambulans, damkar+tangga, mobil polisi, truk barang, taksi) lengkap roda/hub, kaca, lampu depan/belakang, bumper, lightbar. Lalu lintas ambient memakai ke-8 jenis (preset Low = 2 kendaraan, High = 7).
- `world3d/people.js`: 12 peran (pelajar, pelajar putri, pekerja, pegawai, pedagang, petani, dokter, polisi, pemadam, koki, lansia, warga) dengan pakaian/topi/tas/alat per peran + variasi kulit, rambut, tinggi, lebar tubuh (deterministik dari seed). Wajah: hidung, mulut, alis. Pejalan kaki ambient memakai peran ini.
- Bangunan: jendela berbingkai + sekat silang + ambang.
- Collider kendaraan = KAPSUL (ruas + jari-jari, per jenis: `VEHICLE_R/HL`), karena lingkaran gagal untuk bus (diuji: head-on bus diam kini lolos).
- Ukuran (SwiftShader, bukan HP): Low 93 draw call / 15,6 rb segitiga; Medium 132 / 17,5 rb; High 139 / 17,7 rb; 0 tekstur.
**Masih BELUM sesuai referensi (jujur):** bangunan masih berbentuk kotak tanpa halaman/pagar/pohon di tapaknya (tapak = footprint grid; pagar butuh collider + perluasan footprint), tanpa papan nama bertulisan, tanpa interior; Mall, Pabrik, Proyek Konstruksi, Kafe, Rumah Sakit bertingkat belum ada; hewan, furnitur, animasi aksi (duduk, makan, kerja) belum ada. NPC kantor/warung masih makeHuman lama.
**Belum dikerjakan sama sekali:** UI 3D mandiri (butir 5), 3 wilayah + perjalanan (6), NPC Quick Card & simulasi (4), interaksi objek/interior (3), simulasi kehidupan (8), simpan posisi/progres (9), audio (17), pengaturan/aksesibilitas (19), validasi aset (20). Alasan jujur: semuanya menyentuh API/DB server dan tidak bisa dibuktikan di sandbox ini (tanpa express/sqlite); setiap butir memerlukan sesi sendiri sesuai workflow PRD (satu fase per sesi).

## 10. Sesi v7.6.3 — audio, pengaturan 3D, perbaikan batal-interaksi (9–10 Nov 2026)
**Selesai & teruji (Playwright + stub `/api/state`):**
- `world3d/audio.js`: mesin WebAudio prosedural (tanpa file aset, RNG deterministik). Langkah kaki (keras di jalan/lembut di rumput), ketuk, pintu, klik UI, mesin kendaraan 2 suara (gain `(1-d/16)^2*0.16`, sirene dalam 12 unit), dengung pasar (`(1-d/9)*0.1`), mesin SPBU/terminal (`(1-d/6)*0.05`), jangkrik malam, burung siang, hujan. Terbuka hanya setelah gestur pengguna (kebijakan autoplay).
- Panel **Pengaturan** di menu 3D: volume utama/efek/suasana, bisu, sensitivitas kamera, sensitivitas cubit, ukuran UI, bayangan, jarak render, hemat baterai (batas ~30 fps + pixelRatio 1). Disimpan di blob save yang sudah ada (`settings.w3d` via `E.setPref3D`; tanpa localStorage, tanpa tabel baru).
- Bug nyata ditemukan tes & diperbaiki: mengetuk tempat lain saat jeda interaksi (sudah tiba di bangunan) memicu `onBuilding(undefined)` → `TypeError ... 'hours'`. Kini `walkTo/goBuilding` mereset `act` dan `pending` divalidasi.
- Tes baru: `tests/world3d-audio.test.mjs` (12 uji) + uji "ketukan saat jeda interaksi" di input test (11 uji). Masuk `npm test`.
**Tidak bisa diverifikasi di sandbox:** semua suite server (butuh `express`, `better-sqlite3`), performa di Android 4 GB nyata, `PUT /api/game` nyata (hanya stub).
**Belum dikerjakan:** UI 3D mandiri (butir 5), 3 wilayah (6), NPC Quick Card/simulasi (4,18), interior/objek (3), simulasi kehidupan (8), simpan posisi (9), bangunan sesuai referensi (halaman, pagar, papan nama, Mall/Pabrik/Kafe), validasi aset (20), tombol "tak bisa ditekan" (pengguna belum menyebut tombolnya).

## 11. Sesi v7.6.4 — UI 3D mandiri tahap 1 (11 Nov 2026)
**Aturan dari pemilik (11 Nov):** selesaikan fitur/sistem PRD 3D dulu dan pastikan benar-benar berfungsi; dokumen BizSim V3 Big Update (disimpan di `docs/v3/`) adalah revisi/penambahan UNTUK VERSI BERIKUTNYA, bukan sekarang. Referensi model baru: `docs/ref/REF-bangunan-jalan-ui.png`, `REF-kendaraan-v3.png`, `REF-bangunan-lowpoly-ui.png` (10 mobil, 10 motor, sepeda/becak/andong/delman, bioskop/parlemen/Merah Putih/TK–universitas, jalan aspal/tol/jembatan/tanah/batu, sungai/laut, tas/inventaris, interior rumah, UI 3D).
**Selesai & teruji (`tests/world3d-services.test.mjs`, 19 uji, Playwright + stub API memakai katalog server asli):**
- `world3d/services.js`: panel layanan NATIVE di dunia 3D (tanpa pindah ke halaman 2D) untuk **Rumah** (kebutuhan, makan, istirahat, mandi, inventaris), **Warung**, **Toko Lokal**, **Klinik & Apotek** (katalog + checkout bersama `ui/checkout.js`, efek lewat `NE.start/addInventory`), **Balai Kerja** (lowongan, lamar, shift lepas, evaluasi/interview, terima/tolak tawaran, resign) dan **Bursa** (beli/jual lewat `E.trade`, satu saldo & portofolio). Semua memanggil engine yang sama dengan 2D; tombol yang tak boleh dipakai nonaktif + alasan.
- Bangunan tanpa panel native masih memakai daftar tautan 2D lama (Bank, Balai Desa, Pusat Marketplace, UMKM, Sekolah) — BELUM selesai.
**Belum dikerjakan:** panel native Bank/Balai/Marketplace/UMKM/Sekolah, ponsel/pesan/NPC chat, 3 wilayah, NPC Quick Card, interior, simulasi kehidupan, simpan posisi, model bangunan/kendaraan sesuai referensi baru (10 mobil, 10 motor, sepeda, becak, andong…), ukur Android 4 GB, suite server (butuh `express`, `better-sqlite3`).

## 12. Sesi v7.6.5 — UI 3D mandiri tahap 2 (11 Nov 2026)
Ditambah panel native (tanpa pindah ke 2D), semua lewat engine/endpoint yang sama dengan 2D, 34 uji di `tests/world3d-services.test.mjs`:
- **Bank Desa:** ringkasan, buat PIN (validasi 6 digit), buka rekening, setor/tarik/transfer (`/api/fin/pin|open|transfer`, `cashAdj` menerapkan kas sekali), riwayat.
- **Balai Desa:** jadwal hari ini + agenda 7 hari (`engine/agenda.js`) + jeda/lanjut waktu.
- **Pusat UMKM:** buka usaha (cek syarat/kunci), ubah harga, restock, tutup usaha (`E.openBusiness/setBizParam/restock/closeBiz`).
- **Sekolah:** status/nilai/dana dari `E.EDU` + belajar mandiri (`/api/edu/study`).
**Masih memakai tautan 2D / belum native:** Pusat Marketplace (4 aplikasi + pelacakan paket), ujian/materi/tugas/pendaftaran sekolah, kartu/dompet/kredit di Bank, Seller Center/Studio kreator/pinjaman usaha, Sosial (pesan, kontak, utang).
**Catatan uji:** stub API memakai katalog server asli tetapi logika pembayaran/pendidikan di stub disederhanakan; suite server asli belum bisa dijalankan di sandbox.
**Belum dikerjakan (tetap):** 3 wilayah, NPC Quick Card/simulasi/chat, ponsel, interior/objek, simulasi kehidupan, simpan posisi, model sesuai referensi baru (10 mobil, 10 motor, becak, andong, bioskop…), ukur Android 4 GB.

## 13. Sesi v7.6.6 — UI 3D mandiri tahap 3 + NPC (12 Nov 2026)
50 uji di `tests/world3d-services.test.mjs`. Ditambah:
- **Sosial & Pesan (nav "Sosial")**: daftar kontak NPC, chat (teks + balasan cepat), kartu profil (usia, pekerjaan, minat, kepercayaan, ingatan) lewat `/api/rel/*` (sistem relasi yang sama dengan 2D).
- **Pusat Marketplace**: daftar 4 marketplace, daftar/masuk akun, katalog+cari, detail (variasi/jumlah), keranjang (pilih/ubah/hapus), tombol Checkout memakai dialog `ui/mp-checkout.js` bersama. **Checkout marketplace belum diuji di 3D** (stub tidak memuat `me/vouchers/quote`).
- **Warga ↔ kontak**: ketuk warga di jalan (`world.js` `onNpc`, picking kapsul) → Kartu NPC; warga ke-k memakai kontak ke-(k mod jumlah kontak) (deterministik, tanpa data baru). Peran visual (`ROLE_LIST`) ditampilkan sebagai label. Catatan: ini pemetaan sementara; lokasi/rutinitas NPC sesuai jadwal relasi belum ada (keputusan pemilik soal lokasi NPC masih terbuka).
- `setPointerCapture` dibungkus try/catch (pointer sintetis/lepas).
**Belum ada di panel 3D:** transfer/minta bantuan/utang di Sosial, kartu/dompet/kredit di Bank, ujian/materi/pendaftaran sekolah, Seller Center & Studio kreator, checkout marketplace (belum teruji), Order Center.
**Belum dikerjakan:** 3 wilayah, rutinitas NPC, ponsel, interior/objek, simulasi kehidupan, simpan posisi, model sesuai referensi baru, ukur Android 4 GB, tes server.

## 14. Sesi v7.6.7 — V3 Master §7 Inventaris/Tas (13 Nov 2026)
Urutan kerja diubah atas permintaan pemilik: selesaikan V3 dulu (File 2→3→4), baru V4. Audit per file: `docs/AUDIT-V4-PHASE0.md`; progres V3 per titik: `docs/V3-PROGRESS.md`.
- Baru: `engine/storage.js` (slot 5 baris, berat, tas, penalti gerak, keausan, gudang rumah), tab **Tas** di nav 3D (6 tombol), `world.js` opsi `speedFn`, baris ringkasan di Inventori 2D, 3 produk tas di katalog toko.
- Tes: `tests/storage.test.mjs` (17), `world3d-services` 57 (7 baru untuk Tas). Semua tes yang bisa jalan lulus; suite server tidak bisa dijalankan di sandbox.
- USULAN menunggu persetujuan pemilik: 4 kolom, 10 kg dasar, stack 10, rumus aus tas.
- Berikutnya (urutan V3 §6): lemari pakaian & kulkas (interior) memakai gudang/inventaris yang sama.

## 15. Sesi v7.6.8 — Backlog gabungan berurut dependensi + fondasi Core (14 Nov 2026)
Pemilik menambah dokumen (V3 v1.2 Lengkap, V4 Final 2.0, V3 Big Update v1.1) dan meminta urutan kerja **menurut dependensi antar-poin, bukan urutan file**. Acuan tunggal: `docs/MASTER-BACKLOG.md` (Tier 0–9, status jujur, titik sekarang, keputusan pemilik yang dibutuhkan).
- Baru: `E.record()` + ID kejadian (`S.evSeq`, `emit('event')`), `engine/flags.js` (registri fitur jujur), `S.world` (posisi/wilayah) + `startPos` di `world.js`, simpan posisi tiap ±3 dtk saat bergerak.
- Tes: `foundation` 8, `world3d-persist` 3, `world3d-services` 58, `storage` 17. Semua suite yang bisa jalan lulus; server BLOCKED di sandbox.
- Catatan jujur: uji migrasi save lama mencerminkan logika (fungsi `migrate` tidak diekspor); pemulihan posisi lewat server nyata belum teruji.
- Berikutnya berurutan: 1.10 Alamat terstruktur → 1.11 identitas kehidupan → 2.3 matriks objek interaktif → 2.4 interior → 5.2 lemari/kulkas.

## 16. Sesi v7.6.9 — File 1 (3D PRD SkillPack) bab C1 & C2 (14 Nov 2026)
Pemilik: kerjakan file dari kiri ke kanan (File 1 `BizSim_3D_PRD_Workflow_SkillPack_Claude_Free.docx`, lalu File 2 `BizSim_V3_Big_Update_PRD_Workflow_Roadmap_Audit.docx`), tanpa menumpuk/menulis ulang/menghapus. Penelusuran seluruh bab: `docs/TRACE-F1-3D-PRD-SkillPack.md`.
- Baru: `engine/address.js` (alamat terstruktur fiktif; kota/provinsi dari biodata; `S.address`; pindah rumah + riwayat; rumah warga virtual), `engine/contact.js` (nomor `0000-dddd-dddd` & email `@bizsim.test` fiktif, unik, tervalidasi; `S.contact`). Core: `E.addressNow/addressOfBuilding/addressHistory/moveHome/contactNow/setContact`; migrasi lazy di `migrate()`.
- UI: profil 2D (baris Alamat/Nomor/Email + form Simpan kontak), lembar bangunan 3D & layanan 3D menampilkan alamat. Tidak ada kode lama yang dihapus.
- Tes baru: `address` 10, `contact` 7, `foundation` +1 (9), `world3d-services` +1 (59), `profile-contact` 5 (browser 2D). Semua suite klien lulus; server BLOCKED.
- Konflik dokumen dicatat: File 1 C2 minta "nomor telepon & email" sedangkan V1.1 §2 melarang data asli → dipilih nomor/email FIKTIF yang tervalidasi.
- Koreksi: kalender sudah 7×12 (catatan konflik sebelumnya dicabut). Daftar 10 hewan tidak ditemukan di dokumen mana pun.
- Berikutnya: File 1 bab C3 (Kartu NPC Quick→Detail→Full Profile; privasi NPC butuh keputusan pemilik).

## 17. Sesi v7.6.10 — File 1: C3 privasi NPC + D2/D3 kontrak objek & menu gelembung (15 Nov 2026)
- Keputusan pemilik (15 Nov): nomor, alamat, agama, keuangan NPC **tertutup** di kartu; terbuka bila ditanya & cukup percaya/dekat, atau hubungan dekat. Baru: `engine/npcknow.js` (`S.npcKnow`, `S.npcInfo`; data NPC fiktif & unik, bobot agama sementara), `E.npcPrivacy/askNpc`; UI: `privBlock` (3D) dan `privHtml` (2D social.js).
- Interaksi gaya screenshot pemilik: ketuk bangunan (tiba di pintu / tombol "Masuk") atau warga → pil judul + gelembung aksi melingkar. Baru: `engine/objects.js` (kontrak §D2: object_id/object_type/state/allowed_actions/animation_set; aksi: duration/cost/outcome/cooldown/requires; riwayat di `S.objects`; `E.objectOptions/objectPerform/objectAction/objectHistory`), `world3d/bubbles.js` (UI), `world3d/objects3d.js` (kontrak bangunan & warga). Aksi memakai engine yang sama (NE.homeAction, NE.consume, buy/checkout, E.askNpc); "Panel lengkap" tetap membuka sheet lama.
- Perubahan perilaku: ketuk warga kini membuka gelembung (Ngobrol / Kartu / Tanya info), bukan langsung sheet. `services.js`: `buy` mengembalikan true/false, ekspor `buyItem`, `homeMeal`, `merchantMenu`, `fxText`, `npcContact`; `npcPrep(npc, view)`.
- Tes: `objects` 9 (baru), `npcknow` 10, `world3d-services` 67 (browser: privasi kartu, gelembung Rumah/Warung/Bank/NPC, Tanya info). Semua suite klien lulus; server suite BLOCKED (tanpa jaringan/npm). Catatan: proses Chromium sisa membuat tes input 3D timeout — bersihkan dulu sebelum menjalankan regresi.
- Batas jujur: syarat "Butuh level N" didukung tapi belum ada aksi berlevel di data game (tidak ada resep dibuat-buat); animasi state machine D3 belum; interior rumah 3D belum; Taman/SPBU/Terminal masih "belum aktif"; performa Android 4 GB belum terukur.
- Berikutnya (urut File 1): C3 Kartu NPC bertingkat Quick→Detail→Full Profile 8 tab, C4, D1 bangunan nonaktif, E1–E10 …; lalu File 2.

## 18. Sesi v7.6.11 — File 1: C3 Kartu NPC bertingkat (15 Nov 2026)
- Baru `engine/npcprofile.js` (murni): `quick`, `detail`, `tabs` (8 tab: identitas, kebutuhan, emosi, karier, sosial, keuangan, lokasi, riwayat). UI 3D: `profileHtml` di `world3d/services.js` (tombol Ringkas/Detail/Profil lengkap; `data-so="lvl:*"`/`"tab:*"`). Info sensitif (nomor HP, agama → Identitas; keuangan → Keuangan; alamat → Lokasi) tertutup & bisa ditanyakan di tab asalnya; blok "Info pribadi" lama dipindahkan ke tab (privBlock dihapus karena tak terpakai).
- Jujur: tab Kebutuhan, posisi real-time, jadwal/riwayat karier NPC belum ada datanya → catatan, bukan data karangan. 2D tidak diubah.
- Tes: `npcprofile` 8 (baru), `world3d-services` 71. Semua suite klien lulus; server BLOCKED.
- Berikutnya (urut File 1): C4, D1 bangunan nonaktif (SPBU/Bengkel, Terminal, Ibadah, dealer, polisi, pemadam, toko emas), E1–E10 …; lalu File 2.

## 19. Sesi v7.6.12 — File 1: C4 siklus waktu & dunia (15 Nov 2026)
- Audit: kalender & siang/malam sudah ada; cuaca, musim, event berstatus belum ada (mesin suara hujan sudah siap tanpa sumber). Baru `engine/worldcycle.js` (murni): `seasonOf/planOf/weatherAt`, `TEMPLATES` (kerja-bakti, banjir-kecil, listrik-padam, pasar-kaget), `sync/active/at/history/get/respond`; state `S.wevents` (tanpa tabel baru; save lama dimigrasi).
- Core: `E.weatherNow/weatherFor/worldEvents/worldEventsAt/worldEventHistory/respondEvent`; `endOfDay(d)` memanggil `syncWorld(d+1)` → event berkembang/diabaikan/muncul walau 3D tak dibuka. Dampak = efek kebutuhan (`NE.applyFx`) & aktivitas (`NE.start`) yang sama; log bersumber `worldevent`.
- 3D: label cuaca di HUD, efek hujan CSS (mati bila reduced-motion/hemat baterai), `audio.setRain` (hanya saat intensitas berubah), kecepatan jalan × cuaca, bagian "Cuaca & peristiwa" di Menu (+tombol Menuju), gelembung respons di bangunan lokasi event.
- Tes: `worldcycle` 10 (baru), `world3d-services` 75 (+4: hujan HUD/efek/kecepatan, respons lewat gelembung, diabaikan berkembang, menu). Semua suite klien lulus; server BLOCKED. Perbaikan: pemanggilan `setRain` tiap 10 frame sempat menimpa tes audio → kini hanya saat nilai berubah.
- Batas jujur: dampak cuaca ke ekonomi/NPC/transportasi belum; hanya 4 templat event; musim hanya iklim tropis 2 musim.
- Berikutnya (urut File 1): D1 bangunan nonaktif (SPBU/Bengkel, Terminal, Ibadah, dealer, polisi, pemadam, toko emas), E1–E10 …; lalu File 2.

## 20. Sesi v7.6.13 — File 1: D1 bangunan (15–16 Nov 2026)
- Dunia 3D kini 5×4 kavling (T.nz 3→4; baris j=3 = Jl. Dahlia): `goldshop` (aktif), `dealer`, `police`, `fire` (jujur "belum aktif"), `field2`. Model baru di `models.js`; ikon di `ui3d.js`; `STREETS` +1. Jumlah bangunan beralamat 18.
- Toko Emas: `SERVICES.goldshop` (panel) + gelembung beli/jual; memakai `E.invest('emas','EMAS',g)` / `E.divest(hid)` (Investasi 2D yang sama); helper core `investSaleEstimate`, `goldHoldings`; jam buka 09–17 (`city.js` hours).
- Taman & Tempat Ibadah: `engine/publicplaces.js` (FAITHS 6 agama, PARK_ACTIONS, worshipAction, `S.faith`); core `faithNow/worshipNow/setFaith/parkDo` (aktivitas `NE.start`, cek bentrok); Dashboard→Profil: pilihan "Agama karakter (opsional)"; `SERVICES.park`; gelembung park:duduk/jalan/ibadah (terkunci "Pilih agama di Profil" bila kosong). Properti `soon` taman dihapus.
- Tes: `publicplaces` 4 (baru), `world3d-services` 78, `profile-contact` 6, `address` (18 bangunan). Semua suite klien lulus; server BLOCKED.
- Batas jujur: SPBU/Bengkel, Terminal, Dealer menunggu sistem kendaraan/tiket (E1, backlog 4.4/4.5); Polisi/Pemadam menunggu E5 (4.6); kalender hari raya & aktivitas per agama = E3; animasi timbang emas belum.
- Berikutnya (urut File 1): E1 transportasi & kendaraan (membuka SPBU/Bengkel/Dealer/Terminal), E2 pendidikan, E3 agama & kalender sosial, E4 … ; lalu File 2.

## 21. Sesi v7.6.14 — integrasi cuaca + perbaikan ikon/interaksi 3D (16–17 Nov 2026)
- Atas permintaan user ("seluruh sistem harus terintegrasi sesuai dokumen"): cuaca/musim kini memengaruhi ekonomi, perjalanan & dunia 3D (lihat TRACE baris C4 integrasi). Temuan audit: hujan hanya turun jam 12–17 sedangkan perjalanan hanya dihitung saat berangkat → dampak nyaris tak pernah terpicu; ditambah **perjalanan pulang** (`commuteHome`, `life.returnDay`).
- Faktor permintaan dikali bobot 0,35 (hujan ±3,5 jam dari ±10 jam buka). `feasibility` memakai nilai harapan setahun agar sama dengan simulasi harian.
- 3D UI: bubble terkunci kini solid (bukan tembus pandang) dengan lencana kunci & alasan dipotong 2 baris; kontrol peta/aksi disembunyikan saat bubble terbuka (`:has`); bubble tidak lagi menimpa bilah navigasi (clamp 132px); ikon per jenis item (`itemIcon`: cangkir, mangkuk, roti, pil, sabun, air).
- Tes baru: worldcycle +5, needs +1 (pulang kehujanan), services +5 (tampilan bubble, warga berteduh). Server suite tetap BLOCKED (tanpa `express`).
- Catatan: tes `world3d-input` skenario menyelip mobil pernah gagal 1× lalu lulus 2× (flake waktu, bukan regresi).
- Batas jujur: server CJS tidak punya port cuaca (simulasi bisnis server tidak terdampak); butuh keputusan user sebelum mengubah server. Berikutnya: E1 transportasi & kendaraan.

## 22. Poin 1 (master prompt) — biodata, v7.6.15 (17 Nov 2026)
- Kolom baru di form buat karakter (`ui/onboarding.js identityFields`) dan Ubah profil: agama, nomor HP game, email game; saran otomatis dari seed/nama (selama belum diubah manual); `idErr` validasi klien.
- Server: `server/identity-rules.cjs` (PHONE/EMAIL/FAITH) dipakai POST & PATCH `/api/profile`; field opsional → klien lama tetap jalan; profil = JSON di kolom `profile` (tanpa migrasi). `tests/identity-rules.test.mjs` menjaga paritas klien↔server.
- Core: profil server = sumber identitas; `applyIdentity()` (dipanggil di setEdu/newGameFor/migrate) mencerminkan ke `S.contact`/`S.faith`; `saveIdentity()` = PATCH lalu cerminkan; form kontak Dashboard kini lewat `saveIdentity` (satu jalur). `E.setContact` lama dibiarkan (tidak dipakai UI).
- Tes: `biodata` 20, `identity-rules` 5, `profile-contact` 6 (stub PATCH memakai aturan server asli). Server sungguhan BLOCKED.
- Poin 1 disetujui user (17 Nov): yang penting aktivitas agama berjalan → diverifikasi di Poin 2 pada tiga wilayah.


## 23. Poin 2 (master prompt) — tiga wilayah, v7.6.16 (18 Nov 2026)
- Data murni `public/assets/js/world3d/regions.js`: REGIONS {pedesaan, perkotaan, metropolitan} (grid, tema, jalan, bangunan, kepadatan, peran/kendaraan NPC, kode alamat), `regionOfCity` (biodata → wilayah asal), `TRIPS` (rute 3 pasang). Bangunan memakai id layanan yang SAMA dengan 2D (warung, bank, park, …); layanan tiap wilayah = layanan Core yang sama.
- `city.js`: wilayah AKTIF (`setRegion(id, homeId)`); BUILDINGS/BY_ID/trees/paths/nodes dimutasi di tempat, T/W/D/grid live binding. Bangunan `home` di wilayah selain tempat tinggal = "Penginapan" tidak aktif (`soon`, tanpa istirahat/mandi gratis).
- `world.js`: `buildLand()` per wilayah; `enterRegion(id,{at,pos})`; adegan perjalanan `startTrip/setTripProgress/endTrip` (bus di jalan antarwilayah, lanskap berubah dari tema asal ke tujuan). Model baru di `models.js`: townhouse, ruko, pasar, gudang, kandang, tower, apartment, mall, govt.
- Core (`core.js`): `S.world {region,pos,travel}` (migrasi 'kampung'→'pedesaan'), `regionNow/homeRegion/regions/tripFor/travelState/beginTravel/settleTravel`. Perjalanan = aktivitas `travel` (memblokir aksi lain) + `S.world.travel`; tiba otomatis (juga setelah muat ulang/2D).
- Server: `server/life-catalog.cjs` merchant `busantar` + 3 item tiket (harga/durasi dari server; klien tidak menentukan harga). Tidak ada perubahan skema DB.
- `address.js` ditulis ulang per wilayah (pure): `ofBuilding(id,P,region)`, `ofResident(seed,P,region)`, `resolve`, `homeRegion`, `ensure(S,P)`; kota/provinsi biodata hanya di wilayah asal.
- UI: terminal = layanan "Terminal Antarwilayah" (sheet + gelembung tiket per tujuan), HUD wilayah, label & minimap dibangun ulang, peristiwa warga hanya di wilayah tinggal.
- Tes: `tests/regions.test.mjs` (21), `tests/world3d-regions.test.mjs` (12); tes lama disesuaikan (services memakai `Q.useRegionOf/goRegion`, audio di Perkotaan, foundation 'pedesaan').
- Batas jujur: endpoint server & DB sungguhan BLOCKED (tanpa express/jaringan); menyetir kendaraan pribadi bebas (E1) belum ada; harga properti per wilayah ditunda ke Poin 10; peristiwa warga hanya di wilayah tinggal; 10 jenis hewan belum dari dokumen.
- Berikutnya: tunggu persetujuan user Poin 2 → Poin 3 (akun/profil/penyimpanan).

### 23b. Perbaikan lanjutan Poin 2 (19 Nov 2026) — TESTED (browser 13 + node 21 + regresi)
1. Panel "Peta" memuat bagian "Tiga wilayah": wilayah sekarang ("Kamu di sini"), rumah ("Rumahmu"), waktu bus dari terminal, tombol ke terminal.
2. Kondisi perjalanan: paparan hujan (WC.commuteExposure 'bus') kini ikut efek perjalanan (`beginTravel` menggabungkan fx hujan, mencatat `rain`).
3. Profil NPC: baris "Terlihat di" (wilayah — nama) agar lokasi NPC mengikuti wilayah.
4. Model bus terminal digeser (x=2.7) agar tidak menimpa bangunan terminal.
5. Tes: langkah "2b peta wilayah" di `tests/world3d-regions.test.mjs`; sheet ditutup & gelembung terminal dibuka ulang sebelum langkah checkout.
Batas jujur: server/DB suites BLOCKED di sandbox; kendaraan sendiri = E1 mendatang; harga properti per wilayah → Poin 10.

## 24. Poin 3 (master prompt) — akun, profil, penyimpanan, v7.6.17 (19 Nov 2026)
- Audit: identitas = header `x-visitor-id` (ID `bzv-<uuid>` di localStorage; QA `?visitor=X` → `qa-X`). Tidak ada kata sandi/email asli (data fiktif) → "akun" = kode pemulihan.
- Server: `server/session-rules.cjs` (murni): `visitorId` (produksi: wajib valid & bukan `qa-`), `checkCreate` (POST /api/profile pada akun yang sudah punya karakter → 409 `exists` kecuali `replace:true`), `checkSave` (save berisi `charId` format CHR-xxxxxxxx milik karakter lain → 409 `char`; ID non-CHR tidak diperiksa agar fixture uji server lama tetap valid). Dipakai di `server.cjs` (vid, POST /api/profile, PUT /api/game).
- Klien: `ui/api.js` — `?visitor=` hanya di localhost; ID: localStorage → sessionStorage → memori; `uuid()` cadangan (http non-aman); `accountCode/setAccountCode/forgetAccount/accountPersistent`; `E.verifyAccount(code)`; Settings → "Akun & pemulihan" (salin kode, Masuk dengan kode, Keluar); karakter baru dari Settings mengirim `replace:true`; save ditolak `char` → tab berhenti (banner). Avatar localStorage kini try/catch.
- Tes: `session-rules` 7 (murni), `account` 15 (browser; stub per-pengunjung memakai aturan server asli). `tests/server-db.test.mjs` disesuaikan (`replace:true`) — BLOCKED di sandbox, belum dijalankan.
- Batas jujur: kode pemulihan = bearer secret (tanpa kata sandi); endpoint & DB asli BLOCKED; save dengan `version` ≠ 2 direset jadi dunia baru dari profil (bukan dimigrasi) — risiko saat VERSION dinaikkan; bila game blob hilang, data server lain (bank/belanja) tetap ada → bisa tak sinkron; isolasi server hanya diaudit lewat sampel query (semua berfilter `visitor`).
- Berikutnya: tunggu persetujuan user Poin 3 → Poin 4 (pendidikan).

## 25. Perbaikan Poin 1–3 atas temuan pengguna (20 Nov 2026), v7.6.18 — TESTED (klien); server asli BLOCKED
Temuan pengguna (dari layar HP): (1) dropdown "Kota domisili" masih kota asli; (2) karakter tidur/beraktivitas masih bisa berjalan; (3) pilihan interaksi kurang variatif; (4) minta nomor HP langsung diberikan.
1. **Kota/provinsi fiktif**: 8 kota → Tanjung Asri, Arunika, Bandar Nusa, Sidomulyo, Mahardika, Pelita Raya, Giri Kencana, Adiwangsa; 5 provinsi → Pesisir Timur, Tanah Lestari, Pusat Nusa, Giri Barat, Ibu Kota Karsa (Bekasi → Kota Baja). Diganti di klien, server (katalog sekolah, belanja/koordinat, marketplace), data investasi/bisnis, dan tes. Alias data LAMA: `server/gamecities.cjs` + `public/assets/js/data/gamecities.js` (paritas dijaga `regions.test`); profil lama dikonversi saat dibaca (`getPlayer`), `distanceKm` & `regionOfCity` memahami nama lama. ID internal huruf kecil (mis. `pacitan` di business-catalog) tidak diubah (bukan tampilan).
2. **Gerak dikunci**: `NE.moveBlockedReason()` (aktivitas non-perjalanan atau jam tidur 22–05) → `createWorld({moveGate,onBlocked})`; ketuk-jalan/menuju bangunan ditolak dengan alasan, jalan yang berlangsung berhenti saat aktivitas dimulai (cek ±0,4 dtk). Sekolah/kerja sengaja tidak mengunci gerak.
3. **Variasi interaksi**: Rumah → grup "Waktu luang" (baca, olahraga ringan, bersih-bersih, ngobrol keluarga, rawat tanaman; data di `needs-rules.js`), Taman +lari/baca/beri makan burung, NPC dikenal: Sapa, Ngobrol, Tanya kabar sekitar, Kartu, Tanya info; ikon baru `tv`, `wave`.
4. **Nomor HP tidak langsung**: `npcknow` kini butuh "hari bertemu" (nomor 3, agama 2, alamat 4, keuangan 6) + ambang percaya/dekat lebih tinggi (nomor 50/45); `E.meetNpc` (Sapa/Ngobrol, sekali per hari). Hanya 1 dari 3 warga di jalan yang dikenal (`isKnownResident`, seed%3===0); sisanya **warga asing** (`strangerObject`): Sapa, Tanya arah, Tanya kabar, Minta nomor HP (selalu ditolak sopan), tanpa kartu/info pribadi. Hubungan dekat/keluarga tetap otomatis.
- Tes: account 15, session-rules 7, regions 22, world3d-regions 17 (+langkah 12–14), world3d-services 84, npcknow 13, npcprofile 8, publicplaces 4, audio 12, input 11, dll. Server suites BLOCKED.
- Batas jujur: warga asing belum bisa dijadikan kontak (butuh endpoint relasi server); "Tanya arah" memakai bangunan terdekat yang aktif; nama kota asli di teks bebas dokumen/komentar kode tidak dipindai (hanya kode & tes); mp_addresses lama berkota asli tidak dimigrasi (hanya jarak/profil yang memahami alias).

## 26. Poin 4 — Pendidikan × domisili (v7.6.19)
Audit: jenjang SD→SMP→SMA/SMK→PT, daftar, biaya, beasiswa (prestasi & prasejahtera), kehadiran, nilai, ujian, kelulusan, riwayat. Temuan & perbaikan:
- **F1 (IMPLEMENTED, murni diuji)** Kelayakan & biaya kini sadar domisili. `server/edu-geo.cjs` (+`CITY_REGION` di `server/gamecities.cjs`, paritas dengan `regions.js` diuji): kelas jarak same-city / same-region / other-region. Sekolah SD–SMK di luar wilayah ditolak (alasan + waktu tempuh); kuliah luar wilayah boleh dengan baris biaya **Kos/asrama** Rp900.000/periode + transport ×2; beda kota satu wilayah ×1,5 (sebelumnya ×2 untuk semua beda kota).
- **F2 (IMPLEMENTED)** Katalog +9 institusi (Arunika: SD/SMP/SMA negeri + SMK; Bandar Nusa: SD/SMP/SMA negeri + SMK + Universitas) → tiap wilayah punya jalur lengkap tanpa jalan buntu. Katalog diurutkan: kotamu → wilayah sama → luar wilayah; kartu menampilkan label jarak.
- Perubahan perilaku: warga Tanjung Asri tidak lagi bisa mendaftar SMP Insan Mandiri / SMA Mandiri (Arunika); mereka memilih sekolah di Tanjung Asri.
- (Diperbarui di §27) Kehadiran kini dari kejadian nyata; teman sekelas & guru terikat sekolah. Masih belum: beasiswa hanya prestasi+prasejahtera, tanpa batas usia maksimum.
- Uji: `tests/edu-geo.test.mjs` 9 lulus + `tests/edu.test.mjs` (server nyata, 8 lulus, lihat §27).

## 27. Perbaikan lanjutan Poin 1–4 (22 Nov 2026), v7.6.20 — server NYATA kini DIUJI (shim)
Temuan pengguna: marketplace masih memakai alamat asli. Audit menyeluruh → perbaikan:
- **Alamat/kontak game di marketplace & Seller Center**: `server/gameaddr.cjs` (alamat = "Jl. <jalan wilayah kota> No. n"; jalan per wilayah paritas dengan `regions.js`), nomor/email memakai `identity-rules` (0000-dddd-dddd, @bizsim.test) — nomor 08…/email asli ditolak. Klien: `ui/gameaddr.js` (pilih jalan + nomor, bukan teks bebas) dipakai form daftar & ubah alamat 2D, form daftar 3D, form toko seller; kontak & alamat terisi otomatis dari karakter. Alamat lama (kota asli/teks bebas) dibaca sebagai kota game + penanda `legacy` ("Perlu diperbarui"); checkout menolak alamat legacy sampai diperbarui.
- **Profil**: `gamecities.checkPlaces` — kota & tempat lahir wajib kota game (alias lama dikonversi), provinsi diturunkan server (klien tak bisa memalsukan); tempat lahir kini pilihan (bukan teks bebas). `canonCity` tahan kunci prototipe.
- **Bug lama**: prefill nama di form daftar marketplace tak pernah jalan (`E.S.profile` → `E.P`).
- **Poin 4**: kehadiran dari kejadian NYATA (`server/edu-attend.cjs`; klien mencatat tick jam sekolah di `S.life.attend`, dikirim lewat `/api/edu/advance`): hadir bila ≥ separuh jam sekolah di sekolah, alpa bila jam sekolah tertutup aktivitas/perjalanan, sakit bila kesehatan kritis; hari tak teramati memakai undian seed lama. Teman sekelas (2) & guru/dosen (1) muncul dari sekolah yang benar-benar diikuti (`relation.schoolContacts`, sekali per sekolah+kelas, label sekolah di kartu).
- **Pengujian server nyata**: shim `express`+`better-sqlite3` di atas `node:http`/`node:sqlite` (di luar proyek; hanya sandbox). Suite server kini JALAN: server-db 12, finance, commerce, market 27, market2 24, relation, **edu (baru, 8)**, **market-addr-e2e (baru, 5, browser+server)**. Perbaikan fixture: telepon/email/alamat game, `replace:true`, market2 'reputasi' (jendela pesanan lain). Catatan: shim BUKAN express/SQLite asli → tetap jalankan `npm install && npm test` di mesin Anda.
- Tidak dikerjakan (alasan jujur): warga asing jadi kontak (butuh keputusan desain), beasiswa jenis baru (tak ada di dokumen), reset save versi ≠ 2 (VERSION masih 2), harga properti per wilayah (Poin 10), kendaraan sendiri (E1), nama merek/ticker saham & platform sosial nyata di Investasi/Studio (Poin 14/8, di luar Poin 1–4).

## 28. Poin 5 — NPC & kehidupan (v7.6.21)
- **Audit (sebelum)**: usia NPC statis; tak ada kelahiran/kematian/pewarisan; kebutuhan & aktivitas NPC "belum disimulasikan"; riwayat hanya 12 memori; karier tidak berkembang. Yang SUDAH ada & dipertahankan: identitas+kepribadian (12), keluarga/teman/kolega/teman sekelas/guru + graf relasi, jadwal tidur/sekolah/kerja (`avail`), otonomi pesan (cooldown+batas harian), dialog bertemplat bergantung kepribadian, pinjaman/permintaan uang lewat ledger FINANCE, privasi kartu (`npcknow`).
- **Baru** (`server/relation.cjs`, lazy & deterministik per tick, rentang panjang dihitung sebagai satu lompatan ≤3600 hari): kolom `born_day/alive/died_day` (ALTER aman), tabel `rl_life` (riwayat hidup, 40/kontak).
  - Penuaan: usia dari `born_day`; ulang tahun dicatat; kontak dekat (close≥50) menyapa saat ulang tahun.
  - Karier: bayi→balita→pelajar; pelajar ≥22 lulus & bekerja; kenaikan gaji 3–8%/tahun usia 20–59; pensiun ≥60 (gaji ×0,5).
  - Kematian: ≥60 tahun, hazard tahunan 0,4%·e^((usia−60)/8); permintaan/janji dibatalkan, pinjaman 'dihapus', keluarga/kerabat dekat berduka (mood −12), notifikasi "Kabar duka". Chat/transfer/minta bantuan/bantuan ke NPC wafat ditolak (400).
  - Pewarisan (keluarga): 15% biaya pemakaman, sisanya dibagi rata pemain + keluarga hidup; masuk kas pemain via `creditIn` (idem `rl-inh-<id>`, tercatat di ledger "Warisan dari …").
  - Kelahiran: ibu usia 20–41, ≈5%/tahun, maks 2 adik; terhubung ke keluarga, punya riwayat 'lahir'.
  - Aktivitas/kebutuhan (`lifeState`): kegiatan, tempat, energi/lapar/sosial DITURUNKAN dari jam & jadwal (bukan simulasi per langkah — dinyatakan di UI).
  - Klien: `npcprofile.js` tab Kebutuhan, Riwayat (`life`), status Almarhum.
- **Tes**: `tests/npclife.test.mjs` (8, server nyata via shim) + relation 18, finance 14, commerce 13, market2 23, npcprofile 8 tetap lulus.
- **Batas jujur**: pewarisan hanya untuk kategori keluarga (properti/aset non-kas belum ada → Poin 10); pemain meninggal & ahli waris pemain di luar lingkup; NPC tidak bergerak di peta 3D (posisi hanya teks "tempat"); dialog tetap templat; shim ≠ express/SQLite asli → jalankan `npm install && npm test`.

### 28b. Perbaikan lanjutan Poin 5 (23 Nov 2026)
NPC wafat: chat 2D/3D menampilkan "Sudah meninggal dunia" tanpa form kirim/transfer/opsi cepat (server mengosongkan `quick`); warga 3D tidak lagi dipetakan ke kontak yang sudah wafat. Tes npclife 8 + services 85.

## 29. Poin 6 — distribusi & logistik (v7.6.22)
- **Audit (sebelum)**: ADA — marketplace/Order Center (server `commerce.cjs`): 5 ekspedisi, tracker 8 langkah, estimasi menurut jarak kota, gangguan (cuaca/antrean), paket rusak/hilang → laporan "tidak diterima", retur/refund; usaha: 2 pemasok (harga ×0,92/×1,0, lead 2/1 hari, keandalan 85/98%), keterlambatan karena cuaca, stok memengaruhi penjualan (stok habis = penjualan 0), busuk, restock otomatis. TIDAK ADA — ongkir/jarak pemasok→usaha, kerusakan/kehilangan di perjalanan usaha, kapasitas gudang (stok bisa tak terbatas), biaya terdarat.
- **Baru** `public/assets/js/engine/logistics.js` (murni, deterministik): wilayah tiap lokasi usaha (`LOC_REGION`) × hub pemasok (`HUB`: grosir lokal=Perkotaan, distributor resmi=Metropolitan) → jarak 0/1/2: ongkir 3/6/10% nilai barang, +0/1/2 hari, risiko rusak 0,4/0,8/1,4% × (1+6×(1−keandalan)) × 1,8 saat cuaca buruk. Kapasitas gudang = 3 minggu permintaan dasar (min 30) termasuk pesanan di jalan.
- Core/engine: `restock` & `openBusiness` memakai kuotasi (barang+ongkir = biaya terdarat), menolak melebihi gudang (`code:'capacity'`), restock otomatis dibatasi ruang sisa; `simulateBusinessDay`: unit rusak dikurangi dari stok masuk, kerugian masuk laba harian (`damaged`, `transitLoss`), nilai stok konsisten; pesanan lama (tanpa `dr`) tetap jalan; `leadTime` + hari rute. UI Bisnis: ongkir di daftar pesanan, kuotasi (barang+ongkir, risiko, ruang gudang), tabel rute & ongkir per pemasok.
- Tes: `tests/logistics.test.mjs` 9 (murni) + 1 langkah baru di `world3d-services` (85). Regresi: needs 17, worldcycle 15, career-market 7, foundation 9, storage 17.
- **Batas jujur**: relasi produsen→pabrik→toko→konsumen antar-usaha pemain belum ada (usaha membeli dari pemasok abstrak; Manufaktur tidak memasok usaha lain); stok seller marketplace & pesanan retail tetap di sistem server terpisah dan tidak terhubung ke gudang usaha; biaya simpan gudang belum ada (hanya busuk); rute per-kota (bukan per-wilayah) tidak dimodelkan.

### 28c. Penyelesaian sisa Poin 5 (v7.6.23)
- **Warisan non-kas**: bagian pemain ≥ Rp2 jt → ±30% berupa **emas pusaka** (kelipatan 0,05 g, acuan Rp1,42 jt/g) lewat grant server `heir_gold` (`CM.addGrant`, bernomor seq → klien wajib memuatnya sebelum save diterima); klien (`core.applyShopGrants`) menambah holding emas `heirloom:true` (idempoten per seq, tampil di Investasi 2D & Toko Emas 3D). Sisanya tunai lewat ledger.
- **Lokasi NPC**: tab Lokasi menampilkan "Sedang di <tempat> — <aktivitas>" (turunan jadwal) + tombol **Menuju Sekolah/Tempat kerja** (`ctx.goTo` → `world.goBuilding`); NPC wafat = "Dimakamkan", tanpa tombol. Bukan pelacakan langsung (dinyatakan di UI).
- Tes: npclife 8 (cek grant emas bila ada), npcprofile 9, services 87.
- **Tetap di luar cakupan (jujur)**: kematian karakter pemain & peralihan ke ahli waris; dialog bukan NLP (template).

### 29b. Penyelesaian sisa Poin 6 (v7.6.23)
- **Rute per kota**: `HUB_LOC` (grosir lokal=Arunika, distributor resmi=Adiwangsa); 4 tingkat: satu kota 2%/0 hari/0,3% · satu wilayah beda kota 3%/0/0,4% · bersebelahan 6%/+1/0,8% · jauh 10%/+2/1,4%.
- **Rantai antar-usaha** (`LG.CHAIN`): Manufaktur Kecil → Warung/Minimarket/Toko Online. Opsi pemasok "Usaha sendiri: …" di Restock; stok sumber berkurang pada biaya rata-rata, tujuan menerima setelah ≥1 hari (+rute); tunai keluar hanya ongkir; barang rusak/hilang berlaku sama; `E.supplierName/internalSources`, `setBizParam('supplier')` memvalidasi.
- **Biaya simpan gudang** 0,04%/hari dari nilai stok (`rec.holding`, mengurangi laba harian); log "rusak/hilang di perjalanan".
- Tes: logistics 13, services 87 (rantai pasok Manufaktur→Warung lewat Core). Regresi hijau: needs 17, worldcycle 15, career 7, foundation 9, storage 17, regions 22, address 10, contact 7, objects 9, npcknow 13, npcprofile 9, publicplaces 4, biodata 20; server (shim): relation 18, finance 14, commerce 13, market 26, market2 23, server-db 11, edu 9, npclife 8.
- **Tetap belum (alasan jujur)**: stok Seller Center marketplace (sistem server terpisah) tidak digabung ke gudang usaha — menggabungkan = dua sumber stok / ubah skema, butuh keputusan Anda; rantai hanya satu produsen (hanya Manufaktur yang menghasilkan barang fisik yang cocok).

## 30. Poin 7 — pertanian, peternakan, perikanan (v7.6.24)
- **Audit awal**: NOT STARTED (hanya bangunan dekor). Dibangun penuh: `data/farm-catalog.js` (fasilitas, 22 produk, 6 tanaman, 10 hewan, resep, saluran jual, ACCEPT), `engine/farm.js` (murni, deterministik, tanpa Math.random), integrasi Core (`S.farm`, `farmDay` di endOfDay, `farm*` API, `farmToBusiness`, migrasi save lama), halaman 2D `farm.html` + `pages/farm.js` (5 tab), bangunan 3D **Pusat Tani & Ternak** (Kampung) dengan `SERVICES.farm`, entri navigasi, peringatan di dashboard.
- **Keterhubungan**: kerja lapangan hanya di Pedesaan + memakan waktu/tenaga (aktivitas Core); beli dari luar kena biaya jarak 5%; harga mengikuti ekonomi; hasil dijual (pasar berkuota ×1,0 / pengepul ×0,82) atau dikirim jadi stok usaha (Warung, dst.) dengan ongkir `LG.routeTier` & gudang; upah buruh Rp50rb/hari & sewa bulanan lewat kas; sewa tak terbayar → lahan sewaan ditarik.
- **Tes**: farm 21, farm-core 12, services 94. Regresi hijau: foundation 9, regions 22, needs 17, relation 18, market 26, market2 23, server-db 11, edu 9, npclife 8, npcprofile 9, logistics 13, world3d-regions 17, world3d/persist/path/input/audio, ui-redesign.
- **Batas jujur**: daftar 10 hewan = rekomendasi saya; stok Seller Center tidak digabung; kematian pemain di luar cakupan; shim bukan express/SQLite asli → jalankan `npm install && npm test` sendiri; belum diuji di perangkat nyata.

### 30b. Penyelesaian sisa Poin 7 (v7.6.25)
- **Stok Seller Center**: `E.farmToSeller(prodId,item,qty)` — hasil tani → stok produk Seller Center (`POST /api/sell/product/:id/stock`). Hanya produk **bermodal Rp0** (barang hasil sendiri) agar tidak dibayar dua kali; stok gudang dikurangi dulu & dikembalikan bila server menolak; idem unik. UI: bagian "Jual lewat Seller Center" di tab Olah & Kirim (2D). Tes farm-core 13 (server distub).
- **Tetap di luar cakupan**: kematian pemain; daftar 10 hewan = rekomendasi (disetujui).

## 31. Poin 8 — bisnis, pekerjaan, ekonomi (v7.6.25)
- **Audit (sebelum)** — bug NYATA dibuktikan dengan probe: (1) `closeBiz` bisa dipanggil berulang → uang ganda tiap kali, bid ngawur crash; (2) `repayDebt(-1e8)` MENAMBAH saldo Rp100 jt; (3) `openBusiness`/`setBizParam` menerima harga 0/1e12, pemasaran negatif/1e12, karyawan 99, stok negatif; (4) `upgradeBiz`/`restock` jalan pada usaha tutup (memotong uang) & crash pada id ngawur; (5) `apply/takeGig/trade` crash pada id ngawur; (6) tutup usaha menambah saldo langsung (tanpa `earn`) dan pesanan di jalan hangus tanpa catatan. TIDAK ADA: perizinan, pajak usaha, persaingan.
- **Baru** `engine/bizrules.js` (murni): perizinan (NIB + izin sektor; biaya Rp0–1,2 jt, 1–14 hari; dibayar saat buka; usaha belum boleh berjualan sampai izin terbit, biaya tetap jalan; save lama tanpa `permitDay` dianggap berizin), pajak usaha (PPh final 0,5% omzet, bebas s.d. Rp500 jt/tahun pajak, dipotong akhir bulan, log `pajak`), persaingan (kepadatan 0,4–1,6 per lokasi×sektor×kuartal; faktor permintaan 0,75–1,05; rating & pemasaran menahan dampak; ikut di kelayakan), `checkParams` (harga 0,25×–5× acuan, pemasaran ≤ Rp2 jt/100× acuan, karyawan bulat dalam min–maks, stok bulat ≥0, pinjaman ≥0).
- **Perbaikan Core**: `liveBiz` (usaha ada & buka) untuk tutup/ubah/restock/ekspansi; `closeBiz` lewat `earn` + pesanan di jalan dihargai 40%; `repayDebt` validasi jumlah; guard id/jenis di `apply`, `takeGig`, `trade`; `setBizParam` menolak parameter tak dikenal & autoRestock tak valid.
- **UI**: dialog buka usaha menampilkan baris Perizinan; panel Operasional menampilkan status izin, tingkat persaingan, dan pajak.
- **Tes**: `bizrules` 14 (murni + Core); regresi hijau: farm 21, farm-core 13, logistics 13, foundation 9, regions 22, needs 17, career-market 7, worldcycle 15, storage 17, npclife 8, relation 18, finance 14, commerce 13, market 26, market2 23, server-db 11, edu 9, services 94, world3d-regions 17, ui-redesign, profile-contact.
- **Batas jujur**: pajak hanya PPh final usaha (bukan PPh 21 gaji/pajak penghasilan pribadi — belum ada di sistem kerja); izin tidak diperpanjang/dicabut; persaingan = indeks agregat (pesaing tidak disimulasikan satu per satu); rumus kelayakan memakai persaingan rata-rata; bunga pinjaman & kredit darurat tidak diubah; investasi/trading diaudit hanya validasi masukan (rumus harga tidak diubah). Shim ≠ express/SQLite asli.

### 31b. Penyelesaian sisa Poin 8 (v7.6.26)
- **PPh 21 gaji**: `BR.pph21(gross)` (PTKP Rp4,5 jt/bln; 5% untuk 5 jt pertama di atas PTKP, 15% sisanya — penyederhanaan, bukan tarif pasal 17 penuh) dipotong dari gaji bulanan penuh waktu di Core (`payIncome` neto) dan tercatat di log. Gig/paruh waktu tidak dipotong.
- **Izin berlaku & diperpanjang**: izin usaha berlaku 360 hari (`PERMIT_VALID_DAYS`), peringatan 14 hari sebelum habis; setelah kedaluwarsa usaha berhenti berjualan sampai `E.renewPermit(bid)` (biaya 50% biaya izin sektor, min Rp100 rb). Tombol "Perpanjang" di panel Operasional (`data-renew`). 
- Tes: `bizrules` 16 (sudah mencakup keduanya).

## 32. Poin 9 — transportasi & lalu lintas (v7.6.26)
- **Audit (sebelum)**: kendaraan pribadi, BBM, bengkel, dealer, SIM/STNK, kecelakaan dan lalu lintas **belum ada** (bangunan `spbu` & `dealer` hanya dekorasi `soon`). Moda komuter hanya jalan/sepeda/bus/ojek.
- **Baru** `engine/vehicle.js` (murni, deterministik via `hrand/hnorm`): 4 kendaraan (motor bebek Rp9 jt, motor matic Rp22 jt, mobil bekas Rp95 jt, mobil baru Rp230 jt), BBM Pertalite/Pertamax (harga fluktuatif bulanan, ±12%), tangki & konsumsi km/L, kondisi & aus (2× bila telat servis), servis berkala, STNK tahunan (denda telat 25%, denda tak ber-STNK), SIM C/A (usia ≥17, biaya, peluang lulus 75%, berlaku 5 tahun), lalu lintas per wilayah/jam/hari/hujan (`traffic()` → lancar/ramai/padat/macet; motor lebih lincah di macet), kecelakaan (ringan/sedang/berat; peluang naik dgn kondisi buruk, hujan, macet, motor; biaya perbaikan, kendaraan masuk bengkel, dampak kesehatan/mood/stres), peringatan.
- **Core**: `S.vehicle` (migrasi malas `VH.ensure`), `vehicles/vehicleBuy/Sell/Refuel/Service/Stnk/Sim/Alerts`, `fuelPriceNow`, `trafficNow`, `driveCommute`. Layanan hanya di Perkotaan/Metropolitan (`code:'away'` di luar), memakan waktu game lewat `NE.start`. Usia tak diketahui tidak mengunci (konvensi `ageLock`).
- **Komuter**: `needs.js` `privateTrip` memakai kendaraan pribadi bila moda `motor`/`mobil`; bila tak bisa (BBM habis, tanpa SIM, di bengkel) otomatis **jatuh ke jalan kaki** dan dicatat. `setCommute` menolak moda tanpa kendaraan; menjual kendaraan terakhir mengembalikan moda ke jalan.
- **UI**: 2D `vehicle.html` + `pages/vehicle.js` (nav "Kendaraan"), blok Motor/Mobil pribadi di Hidup › Transportasi, peringatan dashboard; 3D: `spbu` (isi BBM/servis/STNK) dan `dealer` (beli/jual/ujian SIM) kini aktif, `police`/`fire` tetap `soon`.
- **Tes**: `vehicle` 15 (murni + Core), `world3d-services` 100 (+ langkah Dealer/SPBU/2D). Regresi hijau (node 38 suite, browser 6 suite).
- **Batas jujur**: tanpa asuransi; perjalanan antarwilayah dengan kendaraan sendiri belum ada (tetap tiket terminal); lalu lintas 3D tetap dekoratif (tidak terhubung ke indeks lalu lintas); angka (harga, laju kecelakaan) adalah penyeimbangan simulasi, bukan data nyata; diuji dengan shim (bukan express/SQLite asli) dan Chromium headless, belum di perangkat nyata. Polisi/penindakan penuh → Poin 11/12.

### 32b. Penyelesaian sisa Poin 9 (v7.6.27)
- **Asuransi kendaraan** (`VH.INSURANCE`, `VH.insure`, `E.vehicleInsure`): TLO (1,2% harga/thn; hanya kecelakaan berat, risiko sendiri 10%) dan All-risk (3%; semua kecelakaan, risiko sendiri Rp300 rb). Polis 1 tahun, perpanjang ≤30 hari sebelum habis (menyambung), premi +20% per klaim (maks 3). Mogok dan denda STNK tidak ditanggung. Klaim otomatis saat kecelakaan; log menyebut bagian yang ditanggung. UI: 2D `vehicle.html`, panel 3D SPBU, peringatan masa berlaku.
- **Setir antarwilayah** (`E.driveIntercity(vehId,to)`, `VH.intercityKm`): alternatif tiket bus; memakai BBM/SIM/STNK/kecelakaan/asuransi/lalu lintas yang sama (indeks rata-rata asal-tujuan), waktu perjalanan dari lalu lintas, perjalanan Core `travel` bermoda motor/mobil (adegan 3D memakai model motor/mobil, bukan bus). Kendaraan ikut pemilik (tak ada model "parkir" per wilayah — penyederhanaan). UI: bagian "Setir sendiri" di Terminal (panel + gelembung) dan di `vehicle.html`.
- **Lalu lintas 3D** mengikuti `E.trafficNow()`: `world.setTraffic(idx)` mengatur jumlah kendaraan ambient yang tampil (30–100% dari batas preset) & kecepatan (×0,5–1,1); HUD menampilkan label lalu lintas.
- Tes: `vehicle` 20, `world3d-services` (langkah asuransi, lalu lintas 3D, setir antarwilayah, 2D).

## 33. Poin 10 — bangunan, properti, hunian, interior (v7.6.27)
- **Audit (sebelum)**: (1) `moveHome` tanpa UI & tanpa biaya/kepemilikan (bisa pindah gratis ke rumah warga virtual); (2) tak ada sewa/milik/pajak rumah; (3) "Tanah" & "Properti" hanya instrumen investasi, terputus dari dunia (tak bisa dibangun); (4) tak ada konstruksi, renovasi, perabot/interior — efek aksi rumah tetap; (5) lokasi investasi masih memuat nama asli (`Sidomulyo, DIY`) dan kota di luar kota game (`Kota Baja`); (6) kekayaan bersih tidak memuat kendaraan/tani; (7) interior 3D yang bisa dimasuki: belum ada (NOT STARTED).
- **Baru** `engine/housing.js` (murni, deterministik): 7 tipe hunian di 3 wilayah (harga katalog ±3%/bulan, sewa 0,3–0,5%/bln); sewa (deposit 2 bln + sewa pertama, sewa bulanan via kas, tunggakan 2 bulan = diusir & deposit hangus, akhiri sewa = deposit − kerusakan); beli tunai (BPHTB 5% + notaris 1%, PBB 0,1%/thn bulanan, nilai +4%/thn × kondisi, jual −3,5%); perawatan (kondisi susut ±14/thn; rawat +40); renovasi 4 ruangan × 2 tingkat (milik saja); 8 perabot; bonus interior → pengali efek menguntungkan aksi rumah (maks +45%, kondisi buruk mengurangi) lewat `NE.homeAction`; konstruksi di tanah milik (biaya 55% harga + izin PBG 1%, durasi 45+0,8×m² hari ±10%, batas koefisien dasar bangunan 60%×lantai; tanah terkunci dari penjualan selama ada proyek/rumah); pindah (biaya Rp1,5 jt lintas wilayah; alamat game berpindah lewat `AD.moveTo`; kembali ke rumah keluarga di wilayah asal).
- **Core**: `S.housing` (migrasi malas), `housing/housingRent/Buy/Sell/EndRent/Maintain/Renovate/Furnish/Move/Build`, `landSites`, `housingAlerts`; setiap urusan harus dilakukan di wilayah hunian & memakan waktu (`homeField`); tick harian/bulanan di `endOfDay`; `divest` menolak tanah terkunci; `netWorth` kini memuat `housing`, `vehicle`, `farm`.
- **Data**: lokasi investasi diselaraskan ke kota game (`Sidomulyo, Tanah Lestari`, `Giri Kencana, Giri Barat`).
- **UI**: 2D `housing.html` + `pages/housing.js` (nav "Hunian"), peringatan dashboard; 3D: bagian "Hunian & interior" di panel Rumah, "Properti & hunian" di panel Bursa & Properti; peta 3D otomatis berganti rumah aktif setelah pindah.
- **Tes**: `housing` 16 (murni + Core + simulasi hari), `world3d-services` 110. Regresi: node 38 suite & browser 6 suite hijau.
- **Batas jujur**: tanpa KPR/cicilan (tunai saja); hunian yang dimiliki tapi tidak ditinggali tidak menghasilkan sewa; satu hunian per wilayah (satu bangunan 'home' per wilayah); interior = sistem data (renovasi/perabot) — ruang interior 3D yang bisa dimasuki & penempatan perabot visual BELUM ada; model bangunan rumah di 3D tidak berubah menurut tipe/renovasi; kondisi sewa dirawat penyewa (disederhanakan); shim ≠ express/SQLite asli; belum diuji di perangkat nyata.


## 34. V3 diselesaikan dulu (v7.6.28)
- Perintah pemilik: baca SELURUH versi & poinnya berurutan, V3 dulu. Dok 1–5 dibaca penuh; matriks 24 ID + AT-001..020 + modul 01–13 ada di `docs/V3-PROGRESS.md` (status jujur).
- Kode: (a) **Hunian**: KPR (DP ≥20%, tenor 5/10/15/20 th, 9%/thn anuitas, utang `kind:'kpr'` di `S.debts`, macet 3 bln → disita bank, jual melunasi sisa), **sewakan unit milik** (90% sewa pasar − 10% pengelolaan, kondisi susut 2×, penyewa pergi bila kondisi <30, tak bisa dihuni saat disewakan). API Core: `housingBuy(typeId,{years,dpPct})`, `housingKprQuote`, `housingLoan`, `housingLease`, `housingEndLease`. (b) **Kendaraan**: katalog 10 mobil + 10 motor (kelas berbeda, `cls/seats/cargo/top/risk`), BBM `solar`/`listrik` (`FUEL.unit`), kendaraan hanya memakai BBM yang cocok (`code:'fuel'`). (c) **Flags** dikoreksi: `regions.three` ON; `farm/vehicle/housing.system` ON.
- Belum (antrian V3 §E di V3-PROGRESS): ADM dokumen, DIA intent, jalan/utilitas, memancing, polisi, rute+lampu, interior, berita/TV, ponsel. Model 3D per kelas kendaraan = BLOCKER aset.
- Angka USULAN menunggu keputusan: harga 20 kendaraan, KPR 9%/DP 20%, kolom inventaris 4, daftar 10 hewan.
- Tes: node 38 suite hijau (housing 20, vehicle 21, foundation 9, dll.); browser 7 suite hijau (services 110). Shim ≠ express/SQLite asli; belum diuji di Android.

## 35. Keputusan pemilik 29–30 Nov & karakter chibi (v7.6.29)
- Harga kendaraan: lantai Rp13.000.000 (`motorbebek`), bertingkat per kelas (tes `vehicle` 22). Hewan: 10 pilihan pemilik (+ perikanan); `babi` (ternak 2 slot, `dagingbabi`), `kucing`/`anjing` (kelompok `peliharaan`, rumah hewan, `pakanhewan`; efek mood via `farmDay`; tak bisa dijual/dipotong). Tes `farm` 22.
- **Chibi** (V7 §07): `world3d/builders.js` `makeHuman` ditulis ulang (kepala ≈41% tinggi, tinggi total ≈1,9 sama seperti model lama → radius tabrak/pick tak berubah). Opsi: `age` (anak/remaja/dewasamuda/dewasa/lansia), `hairStyle` (pendek/lurus/panjang/keriting/ikal/botak), `hijab`, `eye`, `glasses`, `headphones`, `expr` (netral/senang/sedih/marah/kaget via `userData.setExpression`). Aksesori `addCap/addBackpack/addTote/addWatch/addPhone/addSkateboard/addGlasses/addHeadphones`. `people.js` memakai variasi per seed (usia, rambut, hijab ±45% peran putri, kacamata, ekspresi). `world3d/look.js` (murni): `ageBand`, `lookFor({gender,age,hijab,...})`; pemain dibuat dari profil (`E.P.gender`, `E.ageYears()`). Tes `world3d-chibi` (10) + render visual Playwright/Chromium (GL perangkat lunak).
- Jujur: pemain belum punya UI kustomisasi (hijab/kacamata/rambut tetap default dari profil); belum ada animasi ekspresi dinamis berdasar emosi; belum ada potret 2D dari model 3D; kulit 7 rona, rambut 6 gaya = awal, belum seluas spesifikasi V7. Tak diuji di Android.
- Render di sini: Chromium + GL perangkat lunak (kelas Mesa) hanya untuk verifikasi visual; model yang dikirim tetap prosedural three.js (tanpa aset pihak ketiga, ringan untuk Android 4 GB).
- Berikutnya (tunggu persetujuan): model 3D kendaraan per kelas mengikuti sheet referensi (20 + lainnya), lalu antrian V3 §E.
- Engine 3D: **Three.js r160** (lokal, `public/assets/vendor/three`); Babylon.js TIDAK dipakai. Kompleksitas sistem ada di Core bersama 2D/3D, bukan di renderer, sehingga tidak ada alasan berpindah.

## 36. Model 3D motor, hewan & peran profesi (v7.6.30)
- `world3d/motors.js` (BARU): `moto(g,c,type)` untuk underbone/scooter/electric/sport/naked/trail/touring. Roda = ban torus bertapak + pelek bertekstur (alloy/wire/disc) + spakbor; garpu/rangka/knalpot berupa batang (`rod`), tangki/jok/penutup berupa kapsul (`pill`). Tekstur = `CanvasTexture` prosedural (tanpa berkas gambar; di luar browser jatuh ke warna polos).
- Pengendara `rider()` memakai chibi `makeHuman` skala 0,45 dengan pinggul di jok; lengan & tungkai diarahkan ke titik setang/pijakan lewat kuaternion dan diregangkan (maks 2,4×) agar tepat menyentuh. Titik kontak disimpan di `group.userData.seat` dan diuji (`world3d-models`: jarak tangan < 0,04, kaki < 0,06).
- `vehicles.js` kini memanggil `moto()`; motor ambient `bike` memakai model yang sama.
- `animals.js`: sapi diberi struktur wajah (mata sklera+pupil+kilau, kelopak, telinga, tanduk, jambul, moncong, 2 lubang hidung, garis mulut) — bagian ditandai `userData.part` untuk tes.
- Tes baru `tests/world3d-models.test.mjs` (14, masuk rantai `npm test`); `world3d-chibi` diperbarui ke 22 peran (12 + 10 profesi).
- Jujur: kendaraan 'lainnya' pada sheet referensi, bangunan, interior, UI kustomisasi karakter belum dikerjakan; render verifikasi memakai GL perangkat lunak, belum diuji di HP.

## 37. ADM — dokumen berstatus (v7.6.31)
- `engine/docs.js` (murni): KTP (usia ≥17, Rp30 rb, 3 hari, seumur hidup), KK (bawaan keluarga; jadi *perlu diperbarui* bila alamat berubah; Rp20 rb, 2 hari), NPWP (usia ≥18, butuh KTP terbit, gratis, 2 hari), ijazah = baris dari catatan kelulusan server (`EDU.records`) + legalisir Rp15 rb/1 hari, ringkasan SIM/STNK dari modul Kendaraan. Nomor fiktif deterministik berawalan `9999…` / `99.xxx…` (bukan format nyata). State `S.docs` (migrasi lazy `DC.ensure`).
- Core: `docsList/docStatus/docApply/docLegalize/docSurcharge`; hanya di wilayah tempat tinggal; memakan 45 menit game (aktivitas) & dicatat di log `dokumen`; proses selesai lazy + tiap `endOfDay`. Konsekuensi nyata: tanpa NPWP (usia ≥18) PPh 21 gaji +20% dan PPh final usaha ×2 (`bizTax`, payroll).
- UI: 2D `documents.html` (nav "Dokumen"), 3D bagian "Dokumen" di panel Balai Desa. Flag `admin.documents` ON.
- Tes: `docs` 11, `documents-2d` 4 (browser), `world3d-services` 110 (+ asersi Balai), `foundation` 9 (flag diperbarui). Regresi 48 suite hijau.
- **v7.6.32 — syarat dokumen:** `DC.need(S,env,ids)` + `DC.REQUIRE`; `jobRequirements` (non-gig → KTP), `businessLocks` (KTP+NPWP), `vehicleSim` & `housingRent/Buy` (KTP, `fail(...,'docs')`); dokumen di bawah `minAge` tidak diwajibkan. Save lama: `docEnv().legacy` → KTP/NPWP terbit otomatis (grandfather); game baru `legacy:false`. `payrollTax(gross)` dipakai gaji bulanan (teruji di helper). Tes yang butuh dokumen memberi grant di awal.
- Jujur: surcharge payroll teruji di tingkat engine, belum lewat simulasi gaji bulanan penuh; KTP tanpa foto/QR; tidak ada kedaluwarsa KTP. Shim ≠ express/SQLite asli; belum diuji di perangkat nyata.

## 38. DIA — dialog berbasis intent (v7.6.33)
- `server/dialog-intent.cjs` (murni, deterministik): `detect(text,{lastTopic,topicAbs,abs})` → intent (pamit, pribadi, kenal, kerja, harga, kabar, arah, thanks, maaf, transfer, uang, belajar, ajak, sapa) | `follow` | `lost` | `unknown`; `changed` bila topik baru ≠ topik segar. Topik diingat di `rl_ev` (`topic:<kontak>`, kode = indeks `TOPICS`), kedaluwarsa `TOPIC_TTL` = 3 jam game.
- `relation.cjs`: `FREE` (regex lama) diganti `DI.detect`; intent lama (thanks/maaf/transfer/uang/kabar/ajak/belajar/sapa) tetap lewat kasus `free_*`; intent baru lewat kasus `dlg` (kenal/kerja/arah/harga/pribadi/pamit/follow/lost/unknown) dengan templat per suara kepribadian (`TXT`). NPC hanya menyebut yang ia tahu (nama, umur, pekerjaan/sekolah, tujuan); arah & harga → "tidak tahu, lihat Peta/cek toko"; tak dikenali → minta diulang; nomor/alamat/rekening → arahkan ke Tanya info.
- Sibuk: balasan tertunda (jadwal `avail`) kini diawali alasan ("tadi aku sedang tidur"). **Perbaikan bug lama**: `replyAt` untuk jam 22–06 menjadwalkan balasan segera (karena `until` hari ini sudah lewat) → kini besok pagi.
- Flag `dialog.intent` ON (`foundation` diperbarui). `/api/rel/info` diperbarui. Tes `dialog` 16 (4 detektor murni + 12 HTTP) di rantai `npm test` (49 suite hijau).
- Jujur: aturan kata kunci, bukan NLP/AI; NPC tak punya pengetahuan peta/harga (jawab tidak tahu); satu topik per percakapan; UI tidak diubah (kolom teks bebas sudah ada); shim ≠ express/SQLite asli.

## 39. DIA sisa + UTL-001 utilitas & jalan (v7.6.34)
- **DIA sisa**: NPC menjawab "berapa harga X" dari katalog server (`life-catalog.cjs` `ITEMS`, mis. nasi rames Rp15.000) lewat templat `harga_tahu`; barang yang tidak ada di katalog tetap "tidak tahu". Tes `dialog` 16.
- **`engine/utilities.js`** (murni): `SERVICES` listrik (Rp1.500/kWh + Rp25rb) & air (Rp7.000/m³ + Rp15rb, progresif ×1,5 di atas 20 m³); `usageFor` (m², perabot ac/tv/kulkas/pemanas, kemarau); `issue` (akhir bulan; bulan pertama dihuni tidak ditagih; hanya hunian aktif milik/sewa, bukan rumah keluarga); `settle` (telat +2% sekali; diputus bila >14 hari lewat jatuh tempo); `pay`/`payQuote` (tepat sesuai tagihan; tagihan terakhir layanan terputus + Rp50rb sambung kembali); `outageOf/outageNow` (deterministik; pedesaan 3,5%/hari listrik, metropolitan 0,8%; hujan lebat ×2; 2–9 jam, mulai 06–18); `businessFactor` (penjualan usaha −maks 45% saat pemadaman wilayahnya, dipakai di `business.simulateBusinessDay`); `blockReason` (aksi rumah). State `S.util` (migrasi lazy `UT.ensure`).
- **`engine/roads.js`** (murni): `S.roadsys.roads[wilayah]` {cond, repair, ...}; aus harian (tanah 0,22, aspal 0,12/0,10; hujan ×2; lalu lintas); rusak <45; `report` (warga, perbaikan mulai besok) / inspeksi otomatis (cond<38 selama 10 hari); perbaikan ±7 poin/hari oleh 4–10 pekerja, anggaran daerah informasional, satu lajur ditutup; `effects` → risk/wear/slow dipakai `VH.drive` (`ctx.roadRisk/roadWear`), `trafficNow`, `vehicleTrip`, `driveIntercity` (rata-rata dua wilayah).
- Core: `utilitiesDay(d, monthEnd)` di `endOfDay`; `utilStatus/utilAlerts/utilPay/utilPayAll/roadStatus/roadReport`; `homeBlock` hook di `needs.homeAction`. UI: `utilities.html` + `pages/utilities.js` (nav "Utilitas & Jalan", ikon tool), peringatan dashboard, bagian "Utilitas & jalan" di Balai Desa 3D. Flag `utilities.system` ON.
- Tes: `utilities` 15, `utilities-2d` 6, `world3d-services` 111 (+ lapor jalan lewat panel 3D); rantai `npm test` 51 suite. `relation.test` diberi fallback jam (kerapuhan lama: sync mundur dari save server pada alur acak).
- Jujur: tarif seragam (V6/V7 menyusul); tagihan usaha terpisah belum ada; tol/jembatan/jenis jalan lain, visual jalan rusak & kru perbaikan di 3D, internet/telekomunikasi, air bersih/sungai: NOT STARTED; shim ≠ express/SQLite asli; belum diuji di perangkat nyata.

## 40. UTL-001 sisa (v7.6.35)
- `utilities.js`: tagihan per **unit** (`kind` live/family/vacant/biz). `S.util.occ[unit][bulan]` = hari dihuni (`occupy`, dicatat tiap `endOfDay`) → prorata `frac`; save lama tanpa catatan = sebulan penuh. Rumah keluarga: ×`FAMILY.share` 0,4 dan **tidak pernah diputus**. Unit milik/sewa yang tidak ditinggali & tidak disewakan: abonemen (biaya tetap). Unit `lease`: penyewa membayar (tidak ditagih). Usaha `biz:<bid>`: `bizUsage(seed,bid,sektor,karyawan,bulan)`, `bizCutFactor` (listrik putus ×0,5, air ×0,85) → `b.utilFactor` di `businessDay` → `business.js` mengalikan permintaan.
- Pemutusan kini per unit+layanan (`S.util.cut['listrik:<unit>']`); kunci lama otomatis dimigrasi di `ensure`. `blockReason` memakai `env.unitId` (unit yang ditinggali atau 'keluarga').
- `roads.js`: aset `KEYS` = 3 jalan (kunci = nama wilayah, kompatibel) + 3 `jembatan-<wilayah>` + `tol`. Jembatan rusak menambah risiko ×(1+0,5·cacat) dan hambatan wilayahnya (`effects`). `tolInfo(S,kind)`: hanya mobil, Rp900/km (dibulatkan Rp1.000), waktu ×0,72, risiko ×0,6; ditutup bila kondisi <25 atau saat dilarang motor. Core `driveIntercity(vehId,to,{tol:true})` memotong tarif (`tol`, log), `E.tolInfo(kind)`. UI: tombol "via tol" di `vehicle.html`, panel Terminal 3D; kartu jembatan/tol di Utilitas & Jalan (2D+3D) dengan tombol lapor.
- Tes: `utilities` 21 (engine: prorata, keluarga, abonemen, usaha, migrasi, jembatan/tol; Core: keluarga tidak diputus, sewa, putus/bayar, usaha diputus→penjualan turun, unit kosong, tol bayar & lebih cepat & ditutup).
- Jujur: angka patungan 40%, tarif tol, pengali usaha = USULAN penyeimbangan game; tarif per daerah = V6/V7; visual jalan rusak/kru/jembatan/gerbang tol di 3D belum; internet/telekomunikasi, sungai/air bersih/kereta belum; shim ≠ express/SQLite asli.
