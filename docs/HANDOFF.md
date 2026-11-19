# BizSim — HANDOFF (ringkasan percakapan untuk chat baru)

> Baca file ini PERTAMA saat memulai chat baru. Perbarui di akhir setiap sesi. Bahasa komunikasi dengan pemilik proyek: **Indonesia**.

## 1. Proyek
BizSim: simulasi kehidupan + bisnis (Indonesia). Express 5 (`server/*.cjs`), frontend vanilla ES-module (`public/`), SQLite lokal / Turso di Vercel (`api/index.js` + rewrite `/api/:path*`).
Identitas: header `x-visitor-id` (QA: `?visitor=X` → `qa-X`, header `x-dev-visitor`). Waktu simulasi: `abs=(day+14)*86400+sec`; klien kirim `clock {day,sec}`; 360 hari/tahun, 30 hari/bulan.
Aturan teknis: binding SQL **positional `?`** saja (libsql/Turso), tidak ada saldo/inventori/pesanan kedua, semua transaksi divalidasi server + idempoten (`idem`), tanpa localStorage untuk data penting, tanpa emoji sebagai ikon, UI konsisten (chip ikon berwarna `--accent-bg`, 32px, ikon 17px).
Cara uji: shim sqlite di `scratchpad/shim/node_modules`; `NODE_PATH=<shim> STRICT_POSITIONAL=1 node tests/<nama>.test.mjs`. Jalankan job panjang di background ke log. Playwright global (`npm root -g`). Jangan `pkill -f`; pakai `fuser -k <port>/tcp`.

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
