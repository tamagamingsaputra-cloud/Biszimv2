# Penelusuran poin — FILE 1: `BizSim_3D_PRD_Workflow_SkillPack_Claude_Free.docx`
Dibuat 14 Nov 2026 (v7.6.9); diperbarui 17 Nov 2026 (v7.6.15). Urutan = urutan bab di dokumen itu sendiri (A1 → A2 → … → Lampiran B). Tiap baris menyebut bab dokumen, status jujur, dan bukti (file/tes).
Label: **TESTED** (ada tes yang lulus) · **IMPLEMENTED** (ada & berjalan, belum seluruhnya diuji) · **PARTIAL** · **NOT STARTED** · **BLOCKED** (butuh perangkat/server/keputusan) · **DECISION** (dokumen sendiri bilang belum diputuskan).
Batas lingkungan: suite server (`express`/`better-sqlite3` tidak ada) dan Android 4 GB tidak bisa dijalankan di sini → ditandai BLOCKED, tidak dilewati.

## A. Ringkasan produk dan visi
| Bab | Poin | Status | Bukti / catatan |
|---|---|---|---|
| A1 | Visi: dunia jelajah, bangunan berfungsi, 2D tetap lengkap | PARTIAL | Kampung 3D 14 bangunan, 11 panel 3D; 3 bangunan "belum aktif" (Taman/Ibadah, SPBU, Terminal) ditandai jujur di UI |
| A2 | Pertahankan seluruh fitur & data 2D | TESTED (klien) | regresi klien hijau v7.6.9: calendar 23, needs 13, career-market 7, storage 17, address 10, contact 7, foundation 9, path 6, input 11, persist 3, audio 12, services 59, profile-contact 5 |
| A2 | Mode 3D terhubung ke sistem inti yang sama | TESTED | `world3d-services` (panel 3D memakai engine yang sama) |
| A2 | Kota hidup: NPC, kendaraan, toko, layanan, event | PARTIAL | warga & kendaraan ambient ada; rutinitas/tujuan belum (→ backlog 3.1, 4.1) |
| A2 | Interaksi fisik dengan animasi kontekstual | PARTIAL | animasi dasar (jalan/lambai); state machine kontekstual belum (→ 3.4) |
| A2 | Berjalan di mobile dengan optimasi bertingkat | PARTIAL | preset Low/Med/High ada; ukuran draw call tercatat (SwiftShader); FPS HP nyata **BLOCKED** |
| A3 | Bukan: game kedua / ganti dashboard / semua NPC aktif / animasi panjang / cerita linear | TESTED | dipatuhi: satu Core, 2D utuh, tidak ada sistem kedua |
| A4 | Platform web Android; RAM 4 GB; tap/click tanpa joystick wajib | PARTIAL | tap-to-move & tap objek TESTED (`world3d-input`); RAM 4 GB **BLOCKED** (perangkat) |
| A4 | Penyimpanan = mekanisme save yang ada | TESTED | `S` blob yang sama; tanpa tabel baru |

## B. Prinsip arsitektur: satu core, dua mode
| Bab | Poin | Status | Bukti / catatan |
|---|---|---|---|
| B1 | 9 kelompok sistem 2D wajib tetap ada | TESTED (klien) / BLOCKED (server) | halaman 2D utuh; suite server tidak bisa jalan di sandbox |
| B2 | Identitas: satu character ID | TESTED | `charId`/`P` sama di 2D & 3D |
| B2 | Uang: satu saldo + satu ledger | IMPLEMENTED | server `idem`; panel 3D memakai `/api/fin/*`; tes server BLOCKED |
| B2 | Inventaris: satu sumber stok | TESTED | `engine/storage.js` (17 uji) + 2D & 3D memakai `S.life` |
| B2 | Trading/Investasi: satu sistem | PARTIAL | 3D "Bursa & Properti" panel ada; trading penuh tetap di 2D (tautan jujur) |
| B2 | Waktu: satu kalender/jam | TESTED | `calendar.js` 23 uji (7 hari/minggu, 12 bulan, 30 hari/bulan) |
| B2 | NPC: identitas/kebutuhan/relasi/event sama | PARTIAL | warga 3D ↔ kontak relasi; kebutuhan/pekerjaan NPC belum |
| B2 | Event: satu event ID | TESTED | `E.log/record` ID naik, `emit('event')` (foundation) |
| B2 | Save: satu state, ganti mode tak menggandakan | TESTED (harness) | `world3d-persist`; round-trip server BLOCKED |
| B3 | Audit dulu, pisah domain/UI, adapter bertahap, migrasi kompatibel, jangan hapus endpoint 2D | TESTED | `docs/AUDIT-V4-PHASE0.md`; migrasi lazy (`ensure/migrate`) |

## C. PRD dunia, karakter, NPC
| Bab | Poin | Status | Bukti / catatan |
|---|---|---|---|
| C1 | Tiga wilayah besar, tiap wilayah provinsi/kota/kecamatan/jalan/lingkungan/alamat | PARTIAL | **v7.6.9:** alamat terstruktur untuk kampung (`engine/address.js`; kota+provinsi dari biodata, kecamatan/desa/jalan fiktif). Wilayah Perkotaan & Metropolitan **NOT STARTED** (backlog 2.5) |
| C1 | Tiap lokasi: ID unik, koordinat, jenis kawasan, hubungan jalan | PARTIAL | ID unik, koordinat, kawasan **TESTED** (`address.test` 10). Hubungan jalan: jalan = baris kavling; graf jalan→alamat belum |
| C1 | Bangunan konsisten di peta 2D & dunia 3D | PARTIAL | alamat tampil di profil 2D & lembar 3D; peta 2D bangunan belum ada |
| C1 | Referensi Kampung Sebelah tanpa menyalin aset/kode | TESTED | semua model prosedural orisinal |
| C1 | Dunia dimuat bertahap per area; interior on-demand | NOT STARTED | satu peta kecil; interior belum (backlog 2.4) |
| C2 | Karakter dari biodata lama; tidak dari bayi | TESTED | onboarding & server: usia 6–7 sesuai skenario lama |
| C2 | Umur dari tanggal lahir | TESTED | `core.ageYears` (dashboard) |
| C2 | Pertahankan field biodata lama | TESTED | field tidak diubah |
| C2 | **Tambah nomor telepon & email + validasi format** | **TESTED v7.6.9** | `engine/contact.js` (7 uji) + form profil 2D (`profile-contact` 5 uji). **Catatan konflik dokumen:** V1.1 melarang meminta nomor/email asli → implementasi: nomor FIKTIF `0000-dddd-dddd` & email `…@bizsim.test`, unik, tervalidasi; email/nomor asli ditolak. Tersimpan di `S.contact` (tanpa tabel baru) |
| C2 | Nomor/email = identitas kontak dalam game, bukan layanan eksternal | TESTED | tidak ada SMS/email nyata |
| C2 | Model tubuh/animasi mengikuti usia | NOT STARTED | model pemain tetap |
| C2 | Aktivitas dikendalikan pemain; jadwal = pengingat | PARTIAL | `agenda.js` ada; konsekuensi belum menyeluruh |
| C3 | NPC: identitas/usia/kepribadian/keluarga/relasi/pekerjaan/jadwal/kebutuhan/emosi/aset/riwayat | PARTIAL | `server/relation.cjs` punya sebagian; jadwal/kebutuhan/emosi NPC belum |
| C3 | NPC dapat sekolah/kerja/belanja/transport/ibadah/sakit/menikah/pindah/menua/meninggal | NOT STARTED | backlog 3.6 |
| C3 | NPC jauh abstrak; NPC dekat detail | NOT STARTED | |
| C3 | NPC tidak omniscient; chat sesuai konteks | PARTIAL | dialog intent sebagian; "tidak tahu" belum (AT-003, backlog 3.2) |
| C3 | Quick Card → Detail → Full Profile (8 tab: identitas, kebutuhan, emosi, karier, sosial, keuangan, lokasi, riwayat) | **TESTED v7.6.11** (3D) | `engine/npcprofile.js` (8 uji) + UI 3D `profileHtml` (browser: Ringkas→Detail→8 tab, privasi per tab). **Batas jujur:** tab Kebutuhan NPC & posisi real-time NPC & jadwal/riwayat karier belum ada datanya di sistem relasi → ditampilkan sebagai catatan jujur, bukan data karangan; mode 2D tetap memakai dialog profil lama (tidak diubah) |
| C3 | Privasi NPC & pelacakan ditetapkan sebelum implementasi | **TESTED v7.6.10** (keputusan pemilik 15 Nov) | Nomor HP/alamat/agama/keuangan **tertutup** di kartu NPC; terbuka bila ditanya & cukup percaya+dekat (ambang dipengaruhi kepribadian; cooldown) atau hubungan dekat (teman dekat/sahabat/keluarga/pasangan otomatis). `engine/npcknow.js` (10 uji) + browser 3D (`world3d-services`) + dialog 2D `social.js`. Data NPC (nomor/alamat/agama) dibangkitkan fiktif; bobot agama sementara (E3). **Batas jujur:** keuangan masih dikirim server (penyembunyian hanya di tampilan); pelacakan lokasi NPC belum ada |
| C4 | Satu kalender & jam; cuaca/siang-malam/musim/event memengaruhi aktivitas | **TESTED v7.6.14** (aktivitas, bisnis harian, kelayakan, pasokan, perjalanan, warga 3D) | `engine/worldcycle.js`: musim hujan (bln 11–4)/kemarau (5–10), cuaca deterministik per seed+hari tanpa tabel baru; hujan → jalan lebih lambat (×0.92/×0.82), suara hujan, efek visual, label HUD, prakiraan di Menu. **Batas jujur:** dampak cuaca ke EKONOMI (permintaan bisnis, harga) belum ada — sengaja tidak mengubah rumus ekonomi yang sudah teruji; cuaca belum memengaruhi NPC/transportasi |
| C4 | Integrasi cuaca → ekonomi/NPC/transport (v7.6.14) | **TESTED v7.6.14** | `worldcycle.js`: `demandFactor`/`expectedDemandFactor` (hujan menurunkan permintaan F&B −10/−20%, Ritel, Jasa, Otomotif, Fashion — dikali 0,35 karena hujan hanya ±3,5 jam; E-commerce/B2B/Logistik/Manufaktur tidak terpengaruh), `supplyDelay` (hujan lebat +1 hari kiriman), `commuteExposure`; `business.js` memakainya di simulasi harian, kelayakan (nilai harapan setahun, asumsi sama) & `leadTime`; `needs.js` perjalanan berangkat + **pulang** (jam selesai) kehujanan untuk jalan/sepeda/bus (ojek tertutup; hujan lebat ×1,5) + log 'transport'; `world.js setWeather`: warga 3D berteduh (25%/50%) & lalu lintas melambat. Tes: worldcycle 15, needs 14, world3d-services 83. **Batas jujur:** server CJS belum tahu cuaca (simulasi bisnis server & paritas kalender server tidak berubah) — perlu keputusan sebelum menyentuh `server/*.cjs`. |
| C4 | Event punya pemicu, waktu, lokasi, status, dampak, opsi respons, riwayat | **TESTED v7.6.12** | 4 templat (kerja bakti, genangan air, listrik padam, pasar kaget) di `worldcycle.js`; respons lewat gelembung di lokasi → aktivitas Core; log ber-ID bersumber `worldevent` |
| C4 | Off-screen tetap berubah; event diabaikan tetap berkembang & berkonsekuensi | **TESTED v7.6.12** | `sync()` per pergantian hari (juga saat 3D tidak dibuka): baru → berkembang → diabaikan dengan efek kebutuhan; catch-up ≤60 hari; idempoten (10 uji unit + 4 browser). **Batas jujur:** hanya 4 templat; NPC off-screen belum disimulasikan (C3) |

## D. Bangunan, objek, interaksi
| Bab | Bangunan (D1) | Status panel 3D |
|---|---|---|
| D1 | Warung | IMPLEMENTED (panel `warung`) |
| D1 | Minimarket | IMPLEMENTED (`minimarket` = "Toko Lokal") |
| D1 | Warung makan/restoran | PARTIAL (warung makan Bu Sri; meja/pesanan belum) |
| D1 | Bengkel, SPBU/pom mini | NOT STARTED (ketergantungan jujur) — bangunan ada & ditandai "belum aktif"; butuh sistem kendaraan/BBM (E1, backlog 4.4) |
| D1 | Dealer | **PARTIAL v7.6.13** — bangunan 3D ada (Jl. Dahlia) & ditandai jujur "belum aktif"; fungsi (showroom, test drive, transaksi) menunggu sistem kendaraan (E1, backlog 4.4) |
| D1 | Apotek, Rumah sakit | PARTIAL (`clinic` Klinik & Apotek; rawat inap/operasi belum) |
| D1 | Toko emas | **TESTED v7.6.13** — bangunan + model 3D + panel + gelembung (beli 0,1/0,5/1 g, jual); memakai `E.invest/E.divest` (mesin Investasi 2D yang sama, harga beli-kembali, jam buka 09–17). Batas: timbang/konfirmasi animasi belum |
| D1 | Kantor | IMPLEMENTED (`office` Balai Kerja) |
| D1 | Sekolah | PARTIAL (`school`; pendaftaran/ijazah belum) |
| D1 | Kantor polisi, Pemadam | **PARTIAL v7.6.13** — bangunan 3D ada & ditandai jujur "belum aktif"; laporan/investigasi/dispatch menunggu E5 (backlog 4.6) |
| D1 | Tempat ibadah | **TESTED v7.6.13 (dasar)** — Taman & Tempat Ibadah aktif: pilih agama karakter (6 agama, opsional, Dashboard→Profil, `engine/publicplaces.js` 4 uji + browser), aksi ibadah sesuai agama (mis. Islam "Salat & berdoa" di masjid) via aktivitas Core. Batas jujur: kalender hari raya, azan/berjamaah/event, aktivitas rinci per agama = E3 (belum) |
| D1 | Terminal/stasiun | NOT STARTED (ketergantungan jujur) — ditandai belum aktif; butuh tiket/jadwal/perjalanan (E1, backlog 4.5) |
| D2 | Kontrak data objek interaktif: object_id, object_type, state, allowed_actions, animation_set, duration, cost, outcome, cooldown, event history | **TESTED v7.6.10** | `engine/objects.js` (9 uji: validasi, level "Butuh level N", kondisi, bentrok aktivitas, cooldown, state, riwayat `S.objects`); dibangun untuk bangunan & warga di `world3d/objects3d.js`. **Batas jujur:** belum ada resep/aksi berlevel di data game (syarat level didukung tapi belum dipakai) |
| D2 | 9 objek rumah (tidur, kulkas, kompor, TV/komputer, pintu, shower, pot, kendaraan, mesin) | PARTIAL | **v7.6.10:** menu gelembung Rumah (Makan & minum/Camilan dari inventori/Kebersihan/Istirahat/Tas) memakai aksi Core yang sama; objek fisik terpisah di dalam rumah belum ada (tidak ada interior 3D) |
| D3 | Menu aksi bergelembung (judul + opsi melingkar, sublabel jumlah/harga, terkunci beralasan, submenu/Kembali, ketuk luar menutup) — sesuai screenshot pemilik | **TESTED v7.6.10** | `world3d/bubbles.js` + `world3d-services` (bangunan: Rumah/Warung/Bank; warga: Ngobrol/Kartu/Tanya info). Toko & klinik: barang dari katalog dengan harga |
| D3 | State machine idle→approach→interact→outcome→exit; dapat dibatalkan; fallback low | PARTIAL | tap-to-move + hadap pintu + gelembung + sheet ada; state machine ANIMASI (approach/interact/exit) belum |

## E. PRD sistem utama
| Bab | Cakupan | Status |
|---|---|---|
| E1 | Ojek online, bus, kereta, kendaraan pribadi, BBM berjenis | NOT STARTED (backlog 4.4/4.5) |
| E2 | Pendidikan lama dipertahankan; diantar/jalan; uang saku; guru/siswa; guided; minigame | PARTIAL (belajar/ujian/nilai 2D & panel Sekolah 3D ada; sisanya belum) |
| E3 | Agama di biodata (6 agama), bangunan ibadah, kalender sosial, privasi | NOT STARTED; **DECISION** privasi |
| E4 | Belanja offline, pedagang keliling, produk berefek kebutuhan | PARTIAL (belanja warung/toko ada; pedagang keliling belum) |
| E5 | Sakit/cedera, RS, ambulans, layanan publik | PARTIAL (kebutuhan/kesehatan dasar) |
| E6 | Trading/IPO/emas/tanah dipertahankan; gedung IPO terlihat | IMPLEMENTED di 2D; 3D PARTIAL |
| E7 | Profesi berskill & kontrol berbeda | PARTIAL (karier 2D) |
| E8 | Pemerintahan, pajak terbaca, news berdampak | PARTIAL (Balai Desa; news engine NOT STARTED) |
| E9 | Ponsel, tukar nomor, chat kontekstual, NPC memulai, video call ringan | PARTIAL (kontak+chat ada; nomor game kini ada; sisanya backlog 8.3) |
| E10 | Bangun/renovasi rumah 3D, taman, hewan peliharaan, objek rumah | NOT STARTED |

## F. Grafik, model, animasi, audio, performa
| Bab | Poin | Status |
|---|---|---|
| F1 | Stylized bersih, karakter/bangunan/kendaraan/jalan/interior/lingkungan | PARTIAL (12 peran manusia, 8 kendaraan, jalan+marka; interior NOT STARTED) |
| F2 | Paket model & animasi minimum 8 kategori | PARTIAL (karakter ✓ dasar; sisanya sebagian/NOT STARTED) |
| F3 | Pakai-ulang animasi sah | TESTED (rig tangan/kaki sama dipakai ulang) |
| F4 | LOD, streaming, preset Low/Med/High, uji Android 4 GB | PARTIAL; pengukuran **BLOCKED** |
| F5 | Kamera zoom/rotasi, tap gerak, tap objek, indikator tujuan, bottom sheet NPC | TESTED (`world3d-input`, `-services`) |

## G–K. Workflow, skill pack, QA, handoff (proses)
| Bab | Poin | Status |
|---|---|---|
| G1 Fase 0 audit | AUDIT_REPORT/FEATURE_MATRIX/ARCHITECTURE_CURRENT/RISK_REGISTER | PARTIAL — setara ada: `AUDIT-V4-PHASE0.md`, `MASTER-BACKLOG.md`, `HANDOFF.md`; file bernama persis dokumen belum dibuat |
| G2 Fase 1 shared core | batas domain, kontrak, adapter, penyimpanan posisi/objek/lokasi | PARTIAL (posisi ✓, alamat ✓, event ID ✓; objek/state interaksi belum) |
| G3 Fase 2 vertical slice | scene kecil, kamera, click-to-move, objek+animasi, 2D↔3D tanpa gandakan saldo | TESTED (`world3d` PASS); ukur perangkat BLOCKED |
| G4 Fase 3 dunia/bangunan | lokasi, jalan, alamat ✓, streaming ✗, interior ✗, aset modular | PARTIAL |
| G5–G9 Fase 4–8 | NPC aktivitas; transport; pendidikan/agama/kesehatan; ponsel; konten lanjutan | NOT STARTED / PARTIAL sesuai E |
| G10 Fase 9 | profil, regresi 2D, integritas data, feature flags | PARTIAL — flags ✓ (`engine/flags.js`), regresi klien ✓, profil perangkat BLOCKED |
| G11, H1–H10, I1–I9, K1–K3 | aturan sesi/skill/prompt/handoff | Dipatuhi sebagai cara kerja: audit→rencana→patch kecil→tes→handoff (`docs/HANDOFF.md`) |
| J1–J4 | acceptance, regresi, risiko, DoD | PARTIAL — tiap poin dinilai di atas; DoD belum terpenuhi penuh |
| Lampiran A1–A4 | alur event lintas mode, isi bensin, IPO, chat NPC | A1 PARTIAL; A2 NOT STARTED; A3 PARTIAL; A4 PARTIAL |
| Lampiran B | 10 hal belum diputuskan (bentuk dunia, simulasi NPC, bangun oleh siapa, lokasi nyata/fiktif, kriminalitas, multiplayer, privasi NPC, kepribadian, medis, stack) | **DECISION** — tidak saya asumsikan final; stack 3D sudah Three.js r160 lokal (keputusan lama proyek) |

## Urutan kerja berikutnya (File 1, tanpa melompat)
1. ✅ C1 alamat terstruktur · ✅ C2 nomor/email fiktif (v7.6.9) · ✅ C3 privasi NPC · ✅ D2 kontrak objek + D3 menu gelembung (v7.6.10) · ✅ C3 Kartu NPC bertingkat 8 tab (v7.6.11) · ✅ C4 cuaca/musim/event (v7.6.12) · ✅ D1 Toko Emas + Taman/Ibadah aktif, Dealer/Polisi/Pemadam hadir (v7.6.13)
2. ~~C3 Kartu NPC bertingkat~~ ✅ v7.6.11
3. **C4** status/dampak/opsi respons event
4. ~~D1~~ v7.6.13: Toko Emas & Taman/Ibadah aktif; Dealer/Polisi/Pemadam hadir sebagai bangunan jujur belum aktif; SPBU/Bengkel/Terminal menunggu E1
5. **D2/D3** kontrak objek interaktif + state machine animasi
6. E1…E10, F, G… sesuai dokumen.

## Master prompt audit (user, 17 Nov 2026) — gerbang persetujuan per poin
| Poin | Status | Bukti / catatan |
|---|---|---|
| 1 Biodata & registrasi | **TESTED (klien + aturan server) v7.6.15 — menunggu persetujuan user**; DB server asli BLOCKED | Form buat karakter & Ubah profil kini memuat agama (6 + belum dipilih), email, nomor HP fiktif; validasi klien = server (`server/identity-rules.cjs`, paritas teruji); disimpan di profil server (JSON, tanpa ubah skema), dicerminkan ke Core (`applyIdentity`, `saveIdentity`); tes `biodata` 20 + `identity-rules` 5 di viewport 390×844 termasuk muat ulang & penolakan. **Belum terverifikasi:** endpoint `/api/profile` pada server+DB sungguhan (butuh `express`/DB; sandbox tanpa jaringan). |
| 2 Tiga wilayah | **TESTED (klien 3D + Core + alamat; endpoint/DB server asli BLOCKED) v7.6.16 — menunggu persetujuan user** | Tiga peta TERPISAH (`world3d/regions.js`): Pedesaan 5×4 (jalan tanah, sawah/kebun/hutan, gudang, kandang, pohon rapat), Perkotaan 6×4 (aspal, ruko, rumah padat, pasar, RS, SPBU, dealer, polisi, pemadam), Metropolitan 6×4 (menara 10–22 lantai, apartemen, mal, hotel, kompleks pemerintahan = landmark `soon`). `city.js` menyimpan wilayah aktif (`setRegion`), `world.js` membangun ulang peta/aktor per wilayah. Perjalanan antarwilayah via terminal: tiket katalog server (merchant `busantar`) → checkout bersama → aktivitas Core `travel` → adegan 3D bus di jalan antarwilayah, kemajuan = jam game, tersimpan di save (`S.world.travel`), tiba di terminal tujuan. Alamat berjenjang per wilayah (wilayah→kota→provinsi→kecamatan→desa/kel→jalan→nomor→ID unik). Tes: `regions` 21, `world3d-regions` 12 + regresi (services 80, audio 12, address 10, foundation 9). Kendaraan pribadi/menyetir bebas = E1 (versi mendatang), belum ada. Harga properti per wilayah ditunda (Poin 10). Peristiwa warga hanya di wilayah tempat tinggal. |
| 3 Akun, profil, penyimpanan | **TESTED (klien + aturan server murni; endpoint/DB server asli BLOCKED) v7.6.17 — menunggu persetujuan user** | Temuan audit: (a) tidak ada login/logout/pemulihan — akun = ID acak di localStorage; (b) `PUT /api/game` tak memeriksa pemilik save → tab lama menimpa karakter baru; (c) `POST /api/profile` bisa mereset dunia tanpa konfirmasi; (d) `?visitor=` aktif di produksi → bisa menyamar; (e) tanpa localStorage ID berubah tiap refresh; (f) `crypto.randomUUID` crash di http non-HTTPS; (g) avatar `localStorage` tanpa try/catch. Perbaikan: `server/session-rules.cjs` (visitorId/checkCreate/checkSave), kode pemulihan + Masuk dengan kode + Keluar di Settings, cadangan sessionStorage, uuid cadangan, `?visitor=` hanya localhost. Tes: `session-rules` 7, `account` 15. Batas: tanpa kata sandi/email asli (kode = rahasia); server nyata BLOCKED; save versi lama direset (bukan dimigrasi). |
| Perbaikan 22 Nov (v7.6.20) | **TESTED (server nyata via shim + browser)** | Marketplace/Seller/3D: alamat, nomor, email FIKTIF game (`gameaddr`, `ui/gameaddr.js`), alamat lama → kota game + legacy; profil: kota/tempat lahir wajib kota game, provinsi dari server. Uji: gameaddr 9, market-addr-e2e 5, market 27, market2 24, server-db 12. HANDOFF §27. |
| Poin 5 NPC & kehidupan (v7.6.21) | **TESTED (server nyata via shim)** | Penuaan, karier, kematian, pewarisan kas, kelahiran, riwayat hidup (`rl_life`), aktivitas/kebutuhan turunan jam; `tests/npclife.test.mjs` 8. Belum: aset non-kas, pergerakan NPC di peta 3D. Menunggu persetujuan sebelum Poin 6. |
| Perbaikan 20 Nov (v7.6.18) | **TESTED (klien)** | Kota/provinsi fiktif di seluruh kode + alias data lama; gerak dikunci saat tidur/beraktivitas; Rumah "Waktu luang" (5 aksi), Taman 6 aksi, NPC: Sapa/Kabar; nomor HP butuh ≥3 hari bertemu + ambang 50/45; warga asing tanpa kartu & menolak nomor. Lihat HANDOFF §25. |
| 4 Pendidikan | **TESTED di server NYATA (shim) v7.6.20 — menunggu persetujuan user** | Domisili: kelayakan & biaya (`edu-geo`), 9 institusi lokal, katalog urut kotamu. Kehadiran dari kejadian nyata (`edu-attend`: hadir/alpa/sakit dari tick jam sekolah klien). Teman sekelas & guru dari sekolah yang diikuti. Uji: edu 8, edu-geo 9, needs 18. Belum: beasiswa hanya prestasi+prasejahtera, tanpa batas usia maks. HANDOFF §26–27. |
| 5 NPC & kehidupan | **TESTED di server NYATA (shim) v7.6.21 — menunggu persetujuan user** | Lihat baris "Poin 5" di atas & HANDOFF §28, §28b–c (v7.6.23: warisan emas pusaka, tombol Menuju tempat NPC). |
| 6 Distribusi & logistik | **TESTED (klien murni + Core via browser) v7.6.22 — menunggu persetujuan user** | `engine/logistics.js`: ongkir/waktu/risiko rusak menurut rute hub→lokasi, kapasitas gudang, kerugian transit masuk laba, nilai stok terdarat. logistics 9 + services 85. v7.6.23: rute per kota (4 tingkat), rantai Manufaktur→Warung/Minimarket/Toko Online, biaya simpan 0,04%/hari. logistics 13 + services 87. Belum: gabung stok Seller Center (butuh keputusan). HANDOFF §29, §29b. |
| 7 Pertanian, peternakan, perikanan | **TESTED (engine + Core + UI browser) v7.6.24 — menunggu persetujuan user** | Lihat baris "Poin 7" di bawah & HANDOFF §30. |
| 8 Bisnis, pekerjaan, ekonomi | **TESTED (Core murni + browser) v7.6.25 — menunggu persetujuan user** | Bug uang ganda (tutup 2×), utang negatif, parameter tanpa batas, crash id ngawur diperbaiki; baru: perizinan, pajak usaha PPh final, persaingan. `tests/bizrules.test.mjs` 14. HANDOFF §31. |
| 9 Transportasi & lalu lintas | **TESTED (engine + Core + UI browser) v7.6.26 — menunggu persetujuan user** | Kendaraan pribadi, BBM, servis, STNK, SIM, lalu lintas, kecelakaan; dealer & SPBU aktif (3D) + `vehicle.html`. `tests/vehicle.test.mjs` 15; HANDOFF §32. |
| 9 sisa (v7.6.27) | **TESTED** | Asuransi kendaraan, setir antarwilayah, lalu lintas 3D mengikuti indeks (HANDOFF §32b). |
| 10 Bangunan, properti, hunian, interior | **TESTED (engine + Core + UI browser) v7.6.27 — menunggu persetujuan user**; interior 3D yang bisa dimasuki NOT STARTED | Sewa/milik/bangun/renovasi/perabot/pindah; `tests/housing.test.mjs` 16; HANDOFF §33. |
| 10 sisa (v7.6.28) | TESTED | KPR + sewakan unit milik (`housing` 20 uji). |
| ADM dokumen berstatus (v7.6.31) | TESTED | KTP/KK/NPWP/ijazah+legalisir/SIM-STNK ringkas; `docs` 11, `documents-2d` 4, Balai Desa 3D. Syarat dokumen di kerja/usaha/rumah/kendaraan: TESTED v7.6.32 (`docs` 15). |
| Model motor/hewan/peran (v7.6.30) | TESTED | 10 motor dengan pengendara duduk menempel (kontak tangan/kaki diukur), tekstur prosedural, wajah sapi, 13 hewan ukuran nyata (`world3d-models` 14); `world3d-chibi` 10 (22 peran). Kendaraan 'lainnya', bangunan, interior: NOT STARTED. |
| Keputusan pemilik 29–30 Nov (v7.6.29) | TESTED | Harga kendaraan min Rp13 jt (`vehicle` 22); 10 hewan + babi/kucing/anjing (`farm` 22); karakter CHIBI seluruh manusia 3D (`world3d-chibi` 10 + render visual). Dual mata uang B/BK = V5 (belum). Engine 3D tetap Three.js r160. |
| V3 (file gabungan, dok 1–5) | PARTIAL | Lihat `docs/V3-PROGRESS.md`; katalog 10+10 kendaraan TESTED (`vehicle` 21). |
| 11–15 | NOT STARTED (audit belum dilakukan) | Menunggu gerbang. |
| Poin 8 sisa (v7.6.26) | **TESTED** | PPh 21 gaji progresif + izin usaha berlaku 360 hari & perpanjangan (HANDOFF §31b). |
| Poin 7 Pertanian, peternakan, perikanan (v7.6.24) | **TESTED (engine + Core + UI via browser)** | Sebelumnya NOT STARTED (hanya dekorasi). Kini: lahan (sawah/kebun milik/sewa) & kesuburan, tanam→panen (6 tanaman, cuaca/hama/air), 10 hewan (ayam, bebek, kambing, domba, sapi, lele, nila, udang, lebah madu, kupu-kupu), kandang/kolam/stup, pakan, tumbuh, berkembang biak, penyakit/vaksin, kematian (sakit/pakan/usia), produksi telur/susu/daging/ikan/madu/wisata, olah hasil, jual (pasar berkuota / pengepul), kirim ke usaha pemain (rantai pasok + ongkir), buruh tani, sewa gagal bayar → lahan ditarik. `tests/farm.test.mjs` 21, `farm-core.test.mjs` 12, services 94 (panel 3D + halaman 2D). Daftar 10 hewan = rekomendasi (disetujui pemilik). v7.6.25: hasil tani → stok Seller Center (`farmToSeller`, produk modal Rp0). |
| DIA dialog intent (v7.6.33) | TESTED | Sapaan/perkenalan/kabar/arah/pekerjaan/harga, lanjutan & ganti topik, NPC sibuk, tidak tahu, percakapan terputus; `dialog` 16. AT-001..003 lulus. |
| UTL-001 utilitas & jalan (v7.6.34) | TESTED | Tagihan listrik/air, tunggakan→putus, gangguan/pemadaman, jalan rusak→lapor→perbaikan, dampak ke rumah/usaha/kendaraan; `utilities` 15, `utilities-2d` 6, services 111. Tarif per daerah → V6/V7. |
| UTL-001 sisa (v7.6.35) | TESTED | Prorata hari dihuni, patungan rumah keluarga (tidak diputus), abonemen unit kosong, tagihan usaha (diputus → penjualan turun), jembatan per wilayah, tol antarwilayah (mobil saja, berbayar, lebih cepat/aman, ditutup bila rusak). `utilities` 21. |
