# V3 Master PRD — progres per titik (File 2 Project) — v7.6.7, 13 Nov 2026
Label V4: NOT STARTED / IN PROGRESS / PARTIAL / IMPLEMENTED / TESTED / BLOCKED. Urutan = urutan dokumen.

| § | Titik | Status | Bukti / catatan |
|---|---|---|---|
| 1–2 | Aturan dasar, satu Core, 3D mandiri | PARTIAL | panel native 11 bangunan + Tas (TESTED, stub API); SPBU/terminal/ibadah belum aktif |
| 3 | Tiga wilayah, ruang kosong, konstruksi bertahap | NOT STARTED | 1 wilayah |
| 4 | Offline pause, day-night, kalender, save | PARTIAL | waktu hanya jalan saat sesi aktif (Core lama, calendar 23 uji); kalender 360 hari/30 hari-bulan (BUKAN 7×12 — kalender lama dipertahankan sesuai aturan audit); posisi/lokasi belum disimpan |
| 5 | NPC simulasi lokal | PARTIAL | relasi + kartu NPC; rutinitas/lokasi: NOT STARTED |
| 6 | Rumah, bangun, dekorasi, interior, lemari/kulkas | NOT STARTED | panel Rumah ada (kebutuhan, makan, istirahat) tanpa interior 3D |
| **7** | **Inventaris 5 baris, berat, tas, penalti, rusak, transfer** | **TESTED (v7.6.7)** — lihat rincian | `engine/storage.js` + 17 uji murni + 7 uji 3D |
| 8 | Katalog bangunan & instansi | NOT STARTED (kecuali 14 bangunan lama) | |
| 9 | Karier & bisnis | PARTIAL | sistem lama (job-market, UMKM) ada; kas bisnis terpisah/pinjaman: belum diaudit |
| 10 | Investasi | PARTIAL | Bursa + investasi 2D lama; panel 3D hanya Bursa |
| 11 | Pertanian/hewan | NOT STARTED | daftar 10 hewan: UNKNOWN (belum ditemukan) |
| 12 | News/TV/pajak | NOT STARTED | |
| 13 | Jalan/air/kendaraan | PARTIAL | 8 kendaraan ambient; 10 mobil + 10 motor, jalan/air/mancing: NOT STARTED |
| 14 | Model low-poly/animasi/UI | PARTIAL | |

## §7 Inventaris — rincian (dibuktikan)
- 5 baris (CFG.rows=5). **Kolom = 4 (USULAN, belum disetujui pemilik — register V3 §20)**. Audit: sebelumnya inventaris hanya daftar tanpa slot (`S.life.inventory`).
- Berat per satuan (kg) dari tabel `W_KIND`/`item.kg`; kapasitas dasar 10 kg (USULAN); stack 10/slot (USULAN).
- Tas: kain (+4 slot, +5 kg), ransel (+8, +12), ransel gunung (+12, +22). Dijual: SerbaMart (tas kain), Toko Pelita (ransel, ransel gunung) lewat Order Center; dipasang dari panel Tas.
- Penalti gerak: linear 100%→150% beban ⇒ 100%→55% kecepatan (3D: terukur di tes jarak tempuh).
- Tas aus saat beban >100%: −(rasio−1)/0,5 × 6 poin per tick 30 menit (deterministik; RUMUS USULAN). Aus ⇒ kapasitas berat turun hingga 50%. Rusak ⇒ barang berlebih pindah ke **gudang rumah** (tanpa kehilangan; diuji).
- Slot penuh saat membeli ⇒ barang masuk gudang rumah (tidak hilang). Ambil dari gudang bila muat.
- 2D: baris ringkasan slot/kg di Inventori rumah. **Belum**: UI 2D penuh grid/tas/gudang; perbaikan tas (butuh transaksi uang — belum); transfer ke lemari/kulkas/kendaraan/gudang bisnis (belum ada objeknya); animasi.
- Tidak ada tabel DB baru; `stash`/`bag` ikut di blob save (save lama kompatibel, `ensure`).
- Server: katalog `life-catalog.cjs`/`shop-catalog.cjs` + `commerce.cjs` (grant membawa `bag`) — `node --check` lulus, **suite server tidak bisa dijalankan di sandbox**.
