import { canonCity } from '../data/gamecities.js';
// Tiga wilayah dunia BizSim (3D PRD SkillPack §C1; V3 Big Update §3 "Tiga wilayah final" & §6.3–6.4): Pedesaan, Perkotaan, Metropolitan.
// Data MURNI (tanpa THREE/DOM): peta, bangunan, jalan, tema, NPC & alamat tiap wilayah. SATU Core: saldo, inventori, hubungan, progres tidak dipisah per wilayah.
// Bangunan bertautan ke layanan yang SUDAH ADA (id layanan sama di semua wilayah); fitur yang belum ada ditandai `soon` secara jujur.
const A = (label, href, ic, note) => ({ label, href, ic, note });
export { A };

/** Definisi dasar bangunan (isi/aksi layanan). Wilayah menimpa posisi, nama, ukuran, model & harga sesuai karakternya. */
const BASE = {
  home: { id: 'home', name: 'Rumah Kamu', i: 0, j: 0, w: 5, d: 4, h: 2.4, kind: 'house', cat: 'rumah', col: 0xc2543a, desc: 'Istirahat, mandi, tidur, dan simpan barang di inventaris rumah.', actions: [A('Istirahat & Mandi', 'life.html#istirahat', 'bed', 'Pulihkan energi dan kebersihan'), A('Inventaris Rumah', 'life.html#inventaris', 'box', 'Barang yang sudah diterima'), A('Kebutuhan', 'life.html#kebutuhan', 'heart', 'Lapar, haus, mood, stres')] },
  school: { id: 'school', name: 'Sekolah Kampung', i: 1, j: 0, w: 7, d: 4, h: 3.2, kind: 'school', cat: 'edu', col: 0xd9534f, desc: 'Jadwal sekolah, tugas, ujian, dan nilai semester.', actions: [A('Education', 'education.html#overview', 'school', 'Jadwal, tugas, nilai'), A('Ruang Ujian', 'education.html#exam', 'exam', 'Ikut ujian')] },
  clinic: { id: 'clinic', name: 'Klinik & Apotek', i: 2, j: 0, w: 6, d: 4, h: 3.0, kind: 'hospital', cat: 'sehat', col: 0xe5484d, desc: 'Kesehatan karakter dan pemulihan.', actions: [A('Kesehatan', 'life.html#kesehatan', 'heart', 'Cek dan pulihkan kesehatan')] },
  park: { id: 'park', name: 'Taman & Tempat Ibadah', i: 3, j: 0, w: 6, d: 5, h: 2.6, kind: 'park', cat: 'umum', col: 0x4f9a4a, desc: 'Ruang terbuka warga: duduk atau jalan santai, dan beribadah sesuai agama karakter (dipilih di Profil).', actions: [] },
  spbu: { id: 'spbu', name: 'SPBU & Bengkel', i: 4, j: 0, w: 6, d: 4, h: 3.2, kind: 'spbu', cat: 'transport', col: 0xf59e0b, desc: 'Isi BBM, servis kendaraan, dan perpanjang STNK.', actions: [] },
  warung: { id: 'warung', name: 'Warung Makan Bu Sri', i: 0, j: 1, w: 5, d: 3, h: 2.6, kind: 'warung', cat: 'makan', col: 0xe8833a, hours: [6, 21], npc: { name: 'Bu Sri', say: h => 'Mampir, Nak. Mau makan atau minum apa?' }, desc: 'Nasi rames, mie ayam, dan minuman. Pembayaran dan efek makanan lewat sistem Kehidupan.', actions: [A('Makan & Minum', 'life.html#makan', 'food', 'Pesan makanan dan minuman')] },
  balai: { id: 'balai', name: 'Balai Desa', i: 1, j: 1, w: 7, d: 5, h: 3.2, kind: 'balai', cat: 'umum', col: 0x8a5a3b, desc: 'Pusat warga: kalender, jadwal, kontak, dan pesan.', actions: [A('Kalender & Jadwal', 'calendar.html', 'calendar', 'Agenda dan pengingat'), A('Sosial', 'social.html', 'people', 'Kontak, pesan, utang & janji')] },
  bank: { id: 'bank', name: 'Bank Desa', i: 2, j: 1, w: 6, d: 4, h: 3.2, kind: 'bank', cat: 'uang', col: 0x2563eb, desc: 'Rekening, kartu, dompet digital, top up, dan transfer.', actions: [A('Ringkasan Keuangan', 'finance.html#ringkasan', 'coin', 'Saldo dan arus kas'), A('Rekening Bank', 'finance.html#rekening', 'bank', 'Buka dan kelola rekening'), A('Transfer', 'finance.html#transfer', 'send', 'Kirim uang'), A('Top Up', 'finance.html#topup', 'plus', 'Isi dompet digital'), A('Tagihan Kartu', 'finance.html#tagihan', 'card', 'Bayar tagihan')] },
  minimarket: { id: 'minimarket', name: 'Toko Lokal', i: 3, j: 1, w: 6, d: 4, h: 2.8, kind: 'shop', cat: 'belanja', col: 0x16a34a, desc: 'Belanja kebutuhan harian dan pantau pesanan.', actions: [A('Toko Lokal', 'shop.html#toko', 'cart', 'Belanja barang'), A('Order Center', 'shop.html#pesanan', 'box', 'Lacak pesanan'), A('Reward Belanja', 'shop.html#reward', 'gift', 'Poin dan voucher')] },
  terminal: { id: 'terminal', name: 'Terminal', i: 4, j: 1, w: 7, d: 4, h: 3.0, kind: 'terminal', cat: 'transport', col: 0x64748b, soon: 'Tiket bus/kereta dan perjalanan antarkota belum ada di sistem 2D. Bangunan ini hanya tampilan sementara.', desc: 'Belum aktif.', actions: [] },
  office: { id: 'office', name: 'Balai Kerja', i: 0, j: 2, w: 5, d: 4, h: 5.2, kind: 'office', cat: 'karier', col: 0x0e7490, desc: 'Cari lowongan, kerja, magang, dan payroll.', actions: [A('Lowongan', 'career.html#jobs', 'briefcase', 'Cari pekerjaan'), A('Pekerjaan & Payroll', 'career.html#active', 'task', 'Pekerjaan aktif'), A('Program Magang', 'career.html#internships', 'school', 'Magang')] },
  bursa: { id: 'bursa', name: 'Bursa & Properti', i: 1, j: 2, w: 7, d: 4, h: 4.0, kind: 'bursa', cat: 'invest', col: 0x7c3aed, desc: 'Trading aset, portofolio, emas, tanah, dan deposito.', actions: [A('Asset Market', 'market.html', 'chart', 'Trading aset'), A('Portofolio', 'investments.html#portfolio', 'pie', 'Investasi kamu'), A('Emas', 'investments.html#emas', 'gold', 'Beli/jual emas'), A('Tanah', 'investments.html#tanah', 'land', 'Properti tanah'), A('Deposito', 'investments.html#deposito', 'lock', 'Simpan berjangka')] },
  hub: { id: 'hub', name: 'Pusat Marketplace', i: 2, j: 2, w: 7, d: 4, h: 3.0, kind: 'hub', cat: 'belanja', col: 0xea580c, desc: 'Empat aplikasi marketplace, ekspedisi, dan pelacakan paket.', actions: [A('Marketplace', 'marketplace.html', 'store', 'Shopindo, LazaMall, dan lainnya'), A('Order Center', 'shop.html#pesanan', 'truck', 'Lacak paket')] },
  umkm: { id: 'umkm', name: 'Pusat UMKM & Studio', i: 3, j: 2, w: 7, d: 4, h: 2.8, kind: 'umkm', cat: 'bisnis', col: 0xdb2777, desc: 'Kelola bisnis, toko online, dan karya kreator.', actions: [A('Business', 'business.html', 'business', 'Kelola usaha'), A('Seller Center', 'seller.html', 'store', 'Toko di marketplace'), A('Creator Studio', 'studio.html', 'studio', 'Konten dan karya')] },
  farm: { id: 'farm', name: 'Pusat Tani & Ternak', i: 1, j: 2, w: 6, d: 4, h: 3.0, kind: 'gudang', cat: 'bisnis', col: 0x8a6b3f, desc: 'Kelola sawah, kebun, kandang, kolam, dan hasil tani. Hasil bisa dijual atau dikirim jadi bahan usaha.', actions: [A('Tani & Ternak', 'farm.html', 'leaf', 'Halaman lengkap di 2D')] },
  goldshop: { id: 'goldshop', name: 'Toko Emas Kampung', i: 0, j: 3, w: 6, d: 4, h: 3.0, kind: 'goldshop', cat: 'invest', col: 0xd4a017, hours: [9, 17], desc: 'Beli dan jual emas batangan digital di toko. Harga, saldo, dan kepemilikan memakai sistem Investasi yang sama dengan 2D.', actions: [A('Investasi Emas', 'investments.html#portfolio', 'pie', 'Portofolio emas di 2D')] },
  dealer: { id: 'dealer', name: 'Dealer Kendaraan', i: 1, j: 3, w: 7, d: 4, h: 3.2, kind: 'dealer', cat: 'transport', col: 0x2563eb, desc: 'Beli/jual kendaraan dan ujian SIM.', actions: [] },
  police: { id: 'police', name: 'Kantor Polisi', i: 2, j: 3, w: 6, d: 4, h: 3.0, kind: 'police', cat: 'umum', col: 0x1d4ed8, soon: 'Laporan, pemeriksaan, dan penanganan kejadian belum ada di sistem game (bab E5). Bangunan ini hanya tampilan sementara.', desc: 'Belum aktif.', actions: [] },
  fire: { id: 'fire', name: 'Pos Pemadam', i: 3, j: 3, w: 6, d: 4, h: 3.0, kind: 'fire', cat: 'umum', col: 0xdc2626, soon: 'Panggilan darurat dan penanganan kebakaran belum ada di sistem game (bab E5). Bangunan ini hanya tampilan sementara.', desc: 'Belum aktif.', actions: [] },
};
const at = (id, i, j, over = {}) => ({ ...BASE[id], i, j, ...over });
/** Bangunan hiasan (tidak interaktif, tidak berlabel) — rumah warga, ruko, gedung. Tetap punya alamat bila w>0. */
const deco = (id, i, j, kind, name, over = {}) => ({ id, name, i, j, w: 5, d: 4, h: 2.6, kind, cat: 'rumah', col: 0xc2543a, deco: true, noLabel: true, desc: '', actions: [], ...over });
const field = (id, i, j, look, name) => ({ id, name, i, j, w: 0, d: 0, h: 0, kind: 'field', look, cat: 'umum', col: 0x4f9a4a, noLabel: true, desc: '', actions: [] });

export const REGION_IDS = ['pedesaan', 'perkotaan', 'metropolitan'];
export const DEFAULT_REGION = 'pedesaan';
const NPCSAY = { pedesaan: 'Mampir, Nak. Mau makan atau minum apa?', perkotaan: 'Selamat datang. Mau pesan apa hari ini?', metropolitan: 'Selamat datang di food court. Silakan pilih menu Anda.' };

export const REGIONS = {
  pedesaan: {
    id: 'pedesaan', code: 'KMP', wilayah: 'Pedesaan', name: 'Kampung BizSim', icon: 'tree', blurb: 'Desa dengan sawah, kebun, kandang, warung, dan jalan tanah. Sepi dan tenang.',
    grid: { nx: 5, nz: 4, ox: -28, oz: -17 }, kecamatan: 'Kec. Tanah Hijau', kodeKec: '01', desa: 'Desa Kampung BizSim', kota: 'Kab. Tanah Hijau', provinsi: 'Prov. Nusa Asri',
    streets: ['Jl. Kenanga', 'Jl. Melati', 'Jl. Anggrek', 'Jl. Dahlia'],
    theme: { ground: 0x7db356, roadCol: 0xb59b78, roadLine: false, curb: false, blocks: [0x8cc063, 0x93c868], treeK: 1, lamps: 1, sky: 1 },
    density: { peds: 0.6, cars: 0.5 }, roles: ['warga', 'petani', 'ibu', 'pelajar', 'warga', 'pedagang'], vehicles: ['bike', 'truck', 'motorbebek', 'car', 'pickup', 'trail150'], seedBase: 0,
    gate: 'terminal',
    buildings: [
      at('home', 0, 0, { homeSlot: true }), at('school', 1, 0, { name: 'Sekolah Kampung' }), at('clinic', 2, 0), at('park', 3, 0, { name: 'Taman & Tempat Ibadah' }), field('sawah', 4, 0, 'sawah', 'Sawah'),
      at('warung', 0, 1, { npc: { name: 'Bu Sri', say: () => NPCSAY.pedesaan } }), at('balai', 1, 1), at('bank', 2, 1), at('minimarket', 3, 1), at('terminal', 4, 1, { name: 'Terminal Desa', desc: 'Terminal bus antarwilayah. Beli tiket menuju Perkotaan atau Metropolitan; perjalanan ditampilkan di jalan antarwilayah.', soon: undefined, hours: [5, 22] }),
      deco('rumah-a', 0, 2, 'house', 'Rumah Warga', { w: 4, d: 3 }), at('farm', 1, 2), deco('rumah-b', 2, 2, 'house', 'Rumah Warga', { w: 4, d: 3 }), at('umkm', 3, 2, { name: 'Pusat UMKM Desa' }), field('hutan', 4, 2, 'hutan', 'Hutan Kecil'),
      at('goldshop', 0, 3, { name: 'Toko Emas Kampung' }), deco('rumah-c', 1, 3, 'house', 'Rumah Warga', { w: 4, d: 3 }), deco('kandang', 2, 3, 'kandang', 'Kandang Ternak', { w: 6, d: 4, h: 2.6, col: 0x9a6b3a, cat: 'umum' }), deco('rumah-d', 3, 3, 'house', 'Rumah Warga', { w: 4, d: 3 }), field('kebun', 4, 3, 'kebun', 'Kebun Kecil'),
    ],
  },
  perkotaan: {
    id: 'perkotaan', code: 'KTA', wilayah: 'Perkotaan', name: 'Kota Mekar Jaya', icon: 'school', blurb: 'Kota menengah: rumah padat, ruko, pasar, sekolah, rumah sakit, kantor, bank, terminal, dan SPBU.',
    grid: { nx: 6, nz: 4, ox: -34, oz: -17 }, kecamatan: 'Kec. Pusat Niaga', kodeKec: '02', desa: 'Kel. Sukamaju', kota: 'Kota Mekar Jaya', provinsi: 'Prov. Nusa Tengah',
    streets: ['Jl. Niaga Raya', 'Jl. Pasar Baru', 'Jl. Stasiun', 'Jl. Taman Kota'],
    theme: { ground: 0x9fb48a, roadCol: 0x555b63, roadLine: true, curb: true, blocks: [0xbfc5b4, 0xb4bba8], treeK: 0.45, lamps: 1, sky: 1 },
    density: { peds: 1, cars: 1 }, roles: ['warga', 'pekerja', 'pelajar', 'pedagang', 'ibu', 'pekerja'], vehicles: ['car', 'bus', 'bike', 'taxi', 'hatchback', 'truck', 'motormatic', 'van', 'sport150'], seedBase: 100,
    gate: 'terminal',
    buildings: [
      at('home', 0, 0, { homeSlot: true, kind: 'townhouse', h: 5.4, name: 'Rumah Kamu', w: 5, d: 4 }), at('school', 1, 0, { name: 'Sekolah Menengah Kota', h: 3.6 }), at('clinic', 2, 0, { name: 'Rumah Sakit Kota', h: 4.6, w: 7 }), at('park', 3, 0, { name: 'Taman Kota & Rumah Ibadah' }), at('spbu', 4, 0, { name: 'SPBU & Bengkel Kota' }), at('terminal', 5, 0, { name: 'Terminal & Stasiun Kota', desc: 'Terminal bus antarwilayah. Beli tiket menuju Pedesaan atau Metropolitan.', soon: undefined, hours: [5, 22] }),
      at('warung', 0, 1, { name: 'Rumah Makan Kota', npc: { name: 'Pak Anto', say: () => NPCSAY.perkotaan } }), at('bank', 1, 1, { name: 'Bank Kota', h: 4.2 }), at('minimarket', 2, 1, { name: 'Minimarket Kota' }), deco('ruko-a', 3, 1, 'ruko', 'Ruko', { w: 7, d: 4, h: 5.6, col: 0xd97706, cat: 'makan' }), deco('ruko-b', 4, 1, 'ruko', 'Ruko', { w: 7, d: 4, h: 5.6, col: 0x0e7490, cat: 'belanja' }), at('goldshop', 5, 1, { name: 'Toko Emas Kota' }),
      at('office', 0, 2, { name: 'Balai Kerja Kota', h: 7 }), at('hub', 1, 2, { name: 'Pusat Marketplace' }), at('umkm', 2, 2, { name: 'Pusat UMKM & Studio Kota' }), at('dealer', 3, 2, { name: 'Dealer Kendaraan Kota' }), at('police', 4, 2, { name: 'Kantor Polisi Kota' }), at('fire', 5, 2, { name: 'Pos Pemadam Kota' }),
      deco('rumah-a', 0, 3, 'townhouse', 'Rumah Padat', { h: 5.2 }), deco('rumah-b', 1, 3, 'townhouse', 'Rumah Padat', { h: 5.2 }), deco('pasar', 2, 3, 'pasar', 'Pasar Kota', { w: 7, d: 4, h: 3, col: 0xe8833a, cat: 'belanja' }), deco('rumah-c', 3, 3, 'townhouse', 'Rumah Padat', { h: 5.2 }), deco('rumah-d', 4, 3, 'townhouse', 'Rumah Padat', { h: 5.2 }), deco('ruko-c', 5, 3, 'ruko', 'Ruko', { w: 7, d: 4, h: 5.6, col: 0x7c3aed, cat: 'belanja' }),
    ],
  },
  metropolitan: {
    id: 'metropolitan', code: 'MTR', wilayah: 'Metropolitan', name: 'Metropolitan Nusa Sentral', icon: 'chart', blurb: 'Pusat bisnis: gedung pencakar langit, apartemen, mal, hotel, rumah sakit besar, dan stasiun pusat.',
    grid: { nx: 6, nz: 4, ox: -34, oz: -17 }, kecamatan: 'Kec. Menara Selatan', kodeKec: '03', desa: 'Kel. Cakra Sentral', kota: 'Metropolitan Nusa Sentral', provinsi: 'Prov. Nusa Sentral',
    streets: ['Jl. Menara Raya', 'Jl. Cakrawala', 'Jl. Sentral Bisnis', 'Jl. Lintas Layang'],
    theme: { ground: 0x8f98a3, roadCol: 0x3f444c, roadLine: true, curb: true, blocks: [0xaeb4bd, 0xa3aab4], treeK: 0.12, lamps: 1, sky: 0.9 },
    density: { peds: 1.5, cars: 1.6 }, roles: ['pekerja', 'pekerja', 'warga', 'pelajar', 'pedagang', 'pekerja'], vehicles: ['car', 'taxi', 'bus', 'suvkompak', 'bike', 'ambulance', 'mobillistrik', 'sportscoupe', 'motormatic', 'naked400'], seedBase: 200,
    gate: 'terminal',
    buildings: [
      at('home', 0, 0, { homeSlot: true, kind: 'apartment', h: 10, name: 'Apartemen Kamu', w: 5, d: 4, col: 0x6d7f95 }), at('school', 1, 0, { name: 'Kampus Metropolitan', h: 4.6, w: 8, d: 5 }), at('clinic', 2, 0, { name: 'RS Besar Metropolitan', h: 7, w: 7 }), at('park', 3, 0, { name: 'Taman Plaza & Rumah Ibadah' }), deco('hotel', 4, 0, 'tower', 'Hotel Bintang Lima', { w: 6, d: 5, h: 13, col: 0xb45309, cat: 'umum', style: 'hotel' }), at('terminal', 5, 0, { name: 'Stasiun Pusat Metropolitan', desc: 'Stasiun & terminal bus antarwilayah. Beli tiket menuju Pedesaan atau Perkotaan.', soon: undefined, hours: [5, 22], w: 8 }),
      at('warung', 0, 1, { name: 'Food Court Metropolitan', npc: { name: 'Chef Dewi', say: () => NPCSAY.metropolitan } }), at('bank', 1, 1, { name: 'Bank Pusat', kind: 'tower', style: 'bank', h: 12, w: 6, d: 5, col: 0x1d4ed8 }), at('minimarket', 2, 1, { name: 'Mal BizSim', kind: 'mall', h: 6, w: 8, d: 5 }), deco('menara-a', 3, 1, 'tower', 'Menara Perkantoran', { w: 6, d: 5, h: 17, col: 0x0369a1, cat: 'karier', style: 'office' }), deco('menara-b', 4, 1, 'tower', 'Menara Perkantoran', { w: 6, d: 5, h: 20, col: 0x475569, cat: 'karier', style: 'office' }), at('goldshop', 5, 1, { name: 'Toko Emas Plaza' }),
      at('office', 0, 2, { name: 'Menara Karier', kind: 'tower', style: 'office', h: 15, w: 6, d: 5 }), at('bursa', 1, 2, { name: 'Bursa & Properti', kind: 'tower', style: 'bursa', h: 18, w: 7, d: 5 }), at('hub', 2, 2, { name: 'Marketplace HQ', kind: 'tower', style: 'office', h: 10, w: 7, d: 5 }), at('umkm', 3, 2, { name: 'Creator & UMKM Hub', kind: 'tower', style: 'office', h: 8, w: 7, d: 5 }), deco('pemerintah', 4, 2, 'govt', 'Kompleks Pemerintahan', { w: 8, d: 5, h: 6, col: 0xb7791f, cat: 'umum', noLabel: false, soon: 'Kompleks pemerintahan hanya landmark tampilan; layanan pemerintahan belum dirancang (V3 §Pemerintahan).', desc: 'Belum aktif.' }), deco('menara-c', 5, 2, 'tower', 'Menara Perkantoran', { w: 6, d: 5, h: 22, col: 0x0f766e, cat: 'karier', style: 'office' }),
      at('dealer', 0, 3, { name: 'Dealer Kendaraan Metropolitan' }), at('police', 1, 3, { name: 'Markas Polisi Metropolitan' }), at('fire', 2, 3, { name: 'Pos Pemadam Metropolitan' }), deco('apt-a', 3, 3, 'apartment', 'Apartemen', { w: 6, d: 4, h: 11, col: 0x7c8ea6 }), deco('apt-b', 4, 3, 'apartment', 'Apartemen', { w: 6, d: 4, h: 13, col: 0x8d7f6b }), deco('menara-d', 5, 3, 'tower', 'Menara Perkantoran', { w: 6, d: 5, h: 15, col: 0x64748b, cat: 'karier', style: 'office' }),
    ],
  },
};

/** Domisili biodata (kota) → wilayah awal karakter. Alamat awal & rumah mengikuti wilayah ini. */
const CITY_REGION = { 'Tanjung Asri': 'pedesaan', 'Sidomulyo': 'perkotaan', 'Arunika': 'perkotaan', 'Mahardika': 'perkotaan', 'Pelita Raya': 'perkotaan', 'Bandar Nusa': 'metropolitan', 'Giri Kencana': 'metropolitan', 'Adiwangsa': 'metropolitan' };
export const regionOfCity = city => CITY_REGION[city] || CITY_REGION[canonCity(city)] || DEFAULT_REGION;
export const regionById = id => REGIONS[id] || null;
/** Tiket antarwilayah: id katalog server (life-catalog) + jarak. Dua arah. */
export const TRIPS = [
  { a: 'pedesaan', b: 'perkotaan', item: 'trip-pedesaan-perkotaan', min: 90 },
  { a: 'perkotaan', b: 'metropolitan', item: 'trip-perkotaan-metropolitan', min: 60 },
  { a: 'pedesaan', b: 'metropolitan', item: 'trip-pedesaan-metropolitan', min: 150 },
];
export const tripBetween = (x, y) => TRIPS.find(t => (t.a === x && t.b === y) || (t.a === y && t.b === x)) || null;
