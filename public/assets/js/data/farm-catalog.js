// KATALOG PERTANIAN, PETERNAKAN, PERIKANAN (Poin 7). Semua angka = simulasi, bukan data pasar nyata.
// Satuan waktu: hari game (30 hari/bulan). Harga dasar dikalikan faktor pasar harian di engine/farm.js.

export const FACILITIES = {
  sawah:  { id: 'sawah',  name: 'Petak sawah',    kind: 'plot', buy: 25_000_000, rentMonthly: 700_000, max: 6, desc: 'Lahan basah untuk padi.' },
  kebun:  { id: 'kebun',  name: 'Petak kebun',    kind: 'plot', buy: 20_000_000, rentMonthly: 550_000, max: 6, desc: 'Lahan kering untuk sayur, jagung, cabai, singkong.' },
  kandangunggas: { id: 'kandangunggas', name: 'Kandang unggas', kind: 'house', buy: 3_500_000, cap: 100, max: 4, desc: 'Ayam dan bebek (1 slot per ekor).' },
  kandangternak: { id: 'kandangternak', name: 'Kandang ternak besar', kind: 'house', buy: 7_000_000, cap: 12, max: 4, desc: 'Kambing, domba (1 slot), babi (2 slot), sapi (4 slot).' },
  rumahhewan: { id: 'rumahhewan', name: 'Rumah hewan peliharaan', kind: 'house', buy: 600_000, cap: 6, max: 2, desc: 'Kucing dan anjing peliharaan (1 slot per ekor).' },
  kolam:  { id: 'kolam',  name: 'Kolam ikan/udang', kind: 'house', buy: 4_000_000, cap: 3000, max: 4, desc: 'Satu jenis ikan per kolam (kapasitas dalam ekor).' },
  stup:   { id: 'stup',   name: 'Rak stup lebah',  kind: 'house', buy: 1_200_000, cap: 10, max: 4, desc: 'Koloni lebah madu.' },
  rumahkupu: { id: 'rumahkupu', name: 'Rumah kupu-kupu', kind: 'house', buy: 2_500_000, cap: 120, max: 2, desc: 'Penangkaran kupu-kupu untuk wisata edukasi.' },
};

// Produk: satuan & harga dasar (Rp). processed = hasil olahan.
export const PRODUCTS = {
  gabah: { name: 'Gabah', unit: 'kg', base: 6_000, vol: 0.10, cap: 400 },
  beras: { name: 'Beras', unit: 'kg', base: 14_000, vol: 0.08, cap: 250, processed: true },
  jagung: { name: 'Jagung', unit: 'kg', base: 5_500, vol: 0.12, cap: 300 },
  cabai: { name: 'Cabai', unit: 'kg', base: 38_000, vol: 0.30, cap: 120 },
  sawi: { name: 'Sawi', unit: 'kg', base: 9_000, vol: 0.15, cap: 200 },
  tomat: { name: 'Tomat', unit: 'kg', base: 12_000, vol: 0.18, cap: 160 },
  singkong: { name: 'Singkong', unit: 'kg', base: 3_500, vol: 0.08, cap: 500 },
  tepungsingkong: { name: 'Tepung singkong', unit: 'kg', base: 11_000, vol: 0.06, cap: 200, processed: true },
  telurayam: { name: 'Telur ayam', unit: 'butir', base: 2_400, vol: 0.08, cap: 600 },
  telurbebek: { name: 'Telur bebek', unit: 'butir', base: 3_200, vol: 0.08, cap: 400 },
  telurasin: { name: 'Telur asin', unit: 'butir', base: 4_600, vol: 0.06, cap: 300, processed: true },
  sususapi: { name: 'Susu sapi', unit: 'liter', base: 9_500, vol: 0.05, cap: 300 },
  susukambing: { name: 'Susu kambing', unit: 'liter', base: 20_000, vol: 0.06, cap: 60 },
  yogurt: { name: 'Yogurt', unit: 'liter', base: 24_000, vol: 0.05, cap: 80, processed: true },
  dagingayam: { name: 'Daging ayam', unit: 'kg', base: 42_000, vol: 0.10, cap: 80 },
  dagingbebek: { name: 'Daging bebek', unit: 'kg', base: 48_000, vol: 0.10, cap: 60 },
  dagingkambing: { name: 'Daging kambing', unit: 'kg', base: 110_000, vol: 0.10, cap: 40 },
  dagingbabi: { name: 'Daging babi', unit: 'kg', base: 98_000, vol: 0.10, cap: 40 },
  dagingdomba: { name: 'Daging domba', unit: 'kg', base: 105_000, vol: 0.10, cap: 40 },
  dagingsapi: { name: 'Daging sapi', unit: 'kg', base: 135_000, vol: 0.10, cap: 60 },
  ikanlele: { name: 'Ikan lele', unit: 'kg', base: 28_000, vol: 0.12, cap: 150 },
  ikannila: { name: 'Ikan nila', unit: 'kg', base: 32_000, vol: 0.12, cap: 150 },
  udang: { name: 'Udang', unit: 'kg', base: 85_000, vol: 0.18, cap: 60 },
  madu: { name: 'Madu', unit: 'kg', base: 120_000, vol: 0.05, cap: 30 },
};

export const CROPS = {
  padi:     { id: 'padi',     name: 'Padi',     plot: 'sawah', days: 100, seed: 450_000, yieldKg: 450, product: 'gabah',    fertUse: 14, season: { hujan: 1.12, kemarau: 0.80 }, pest: 0.012, wet: true },
  jagung:   { id: 'jagung',   name: 'Jagung',   plot: 'kebun', days: 75,  seed: 300_000, yieldKg: 360, product: 'jagung',   fertUse: 11, season: { hujan: 0.95, kemarau: 1.05 }, pest: 0.010 },
  cabai:    { id: 'cabai',    name: 'Cabai',    plot: 'kebun', days: 90,  seed: 650_000, yieldKg: 180, product: 'cabai',    fertUse: 15, season: { hujan: 0.78, kemarau: 1.10 }, pest: 0.022 },
  sawi:     { id: 'sawi',     name: 'Sawi',     plot: 'kebun', days: 35,  seed: 180_000, yieldKg: 150, product: 'sawi',     fertUse: 7,  season: { hujan: 1.00, kemarau: 0.90 }, pest: 0.014 },
  tomat:    { id: 'tomat',    name: 'Tomat',    plot: 'kebun', days: 80,  seed: 500_000, yieldKg: 300, product: 'tomat',    fertUse: 12, season: { hujan: 0.90, kemarau: 1.05 }, pest: 0.016 },
  singkong: { id: 'singkong', name: 'Singkong', plot: 'kebun', days: 150, seed: 220_000, yieldKg: 700, product: 'singkong', fertUse: 6,  season: { hujan: 1.00, kemarau: 1.00 }, pest: 0.006 },
};

export const INPUTS = {
  pupuk:        { name: 'Pupuk', unit: 'kg', price: 8_000 },
  pestisida:    { name: 'Pestisida/PHT', unit: 'botol', price: 60_000 },
  pakanunggas:  { name: 'Pakan unggas', unit: 'kg', price: 7_500 },
  pakanternak:  { name: 'Pakan ternak (hijauan+konsentrat)', unit: 'kg', price: 4_000 },
  pakanhewan:   { name: 'Pakan kucing/anjing', unit: 'kg', price: 22_000 },
  pakanikan:    { name: 'Pakan ikan/udang', unit: 'kg', price: 11_000 },
  sirup:        { name: 'Sirup pakan lebah', unit: 'kg', price: 20_000 },
  nektar:       { name: 'Nektar buatan kupu-kupu', unit: 'kg', price: 15_000 },
  obathewan:    { name: 'Obat hewan (per 20 ekor)', unit: 'dosis', price: 45_000 },
  vaksin:       { name: 'Vaksin (per 20 ekor)', unit: 'dosis', price: 25_000 },
};

// Hewan (daftar 10 dari pemilik, 29 Nov 2026): kucing, anjing, sapi, kambing, domba, babi, kupu-kupu, lebah, ayam, bebek. Ditambah perikanan budidaya (lele, nila, udang) sebagai kelompok 'ikan' terpisah.
// group 'peliharaan' (kucing, anjing): tidak dipotong/dijual, memberi mood harian bila sehat & diberi makan (`pet`).
// house = id fasilitas; slot = slot per ekor; baby = harga anakan/ekor; liveKg = harga hidup/kg; marketKg = bobot panen;
// matureDays = hari menuju bobot panen; feed = {id, kgPerDay per ekor}; meat = {product, carcass}; lay/milk/honey = produksi harian per ekor dewasa;
// breed = {minAge, cycle, per} anak per ekor dewasa per siklus (dibatasi kapasitas); mort = kematian dasar/hari; life = umur maksimum (hari).
export const ANIMALS = {
  ayam:   { id: 'ayam', name: 'Ayam kampung', group: 'ternak', house: 'kandangunggas', slot: 1, baby: 15_000, liveKg: 30_000, marketKg: 1.6, matureDays: 75, feed: { id: 'pakanunggas', kg: 0.045 }, meat: { product: 'dagingayam', carcass: 0.72 }, lay: { product: 'telurayam', perDay: 0.35, minAge: 150 }, breed: { minAge: 150, cycle: 30, per: 0.25 }, mort: 0.0006, life: 900, sick: 0.004 },
  bebek:  { id: 'bebek', name: 'Bebek', group: 'ternak', house: 'kandangunggas', slot: 1, baby: 22_000, liveKg: 34_000, marketKg: 2.0, matureDays: 85, feed: { id: 'pakanunggas', kg: 0.07 }, meat: { product: 'dagingbebek', carcass: 0.70 }, lay: { product: 'telurbebek', perDay: 0.40, minAge: 160 }, breed: { minAge: 160, cycle: 30, per: 0.20 }, mort: 0.0006, life: 900, sick: 0.004 },
  kambing:{ id: 'kambing', name: 'Kambing', group: 'ternak', house: 'kandangternak', slot: 1, baby: 700_000, liveKg: 75_000, marketKg: 28, matureDays: 270, feed: { id: 'pakanternak', kg: 0.9 }, meat: { product: 'dagingkambing', carcass: 0.48 }, milk: { product: 'susukambing', perDay: 0.35, minAge: 300 }, breed: { minAge: 300, cycle: 150, per: 0.45 }, mort: 0.0004, life: 3000, sick: 0.003 },
  domba:  { id: 'domba', name: 'Domba', group: 'ternak', house: 'kandangternak', slot: 1, baby: 600_000, liveKg: 70_000, marketKg: 24, matureDays: 260, feed: { id: 'pakanternak', kg: 0.8 }, meat: { product: 'dagingdomba', carcass: 0.46 }, breed: { minAge: 280, cycle: 150, per: 0.45 }, mort: 0.0004, life: 3000, sick: 0.003 },
  sapi:   { id: 'sapi', name: 'Sapi', group: 'ternak', house: 'kandangternak', slot: 4, baby: 7_000_000, liveKg: 58_000, marketKg: 400, matureDays: 540, feed: { id: 'pakanternak', kg: 7 }, meat: { product: 'dagingsapi', carcass: 0.52 }, milk: { product: 'sususapi', perDay: 4.5, minAge: 420 }, breed: { minAge: 560, cycle: 290, per: 0.4 }, mort: 0.0003, life: 5000, sick: 0.0025 },
  babi:   { id: 'babi', name: 'Babi', group: 'ternak', house: 'kandangternak', slot: 2, baby: 1_100_000, liveKg: 36_000, marketKg: 100, matureDays: 180, feed: { id: 'pakanternak', kg: 2.4 }, meat: { product: 'dagingbabi', carcass: 0.75 }, breed: { minAge: 240, cycle: 150, per: 1.0 }, mort: 0.0005, life: 3500, sick: 0.004 },
  kucing: { id: 'kucing', name: 'Kucing', group: 'peliharaan', pet: { mood: 0.6 }, house: 'rumahhewan', slot: 1, baby: 300_000, liveKg: 0, marketKg: 0, matureDays: 240, feed: { id: 'pakanhewan', kg: 0.07 }, mort: 0.0001, life: 6000, sick: 0.002 },
  anjing: { id: 'anjing', name: 'Anjing', group: 'peliharaan', pet: { mood: 0.9 }, house: 'rumahhewan', slot: 1, baby: 700_000, liveKg: 0, marketKg: 0, matureDays: 300, feed: { id: 'pakanhewan', kg: 0.25 }, mort: 0.0001, life: 5000, sick: 0.002 },
  lele:   { id: 'lele', name: 'Ikan lele', group: 'ikan', house: 'kolam', slot: 1, baby: 400, liveKg: 24_000, marketKg: 0.12, matureDays: 70, feed: { id: 'pakanikan', kg: 0.0017 }, meat: { product: 'ikanlele', carcass: 1 }, mort: 0.002, life: 400, sick: 0.006, water: true },
  nila:   { id: 'nila', name: 'Ikan nila', group: 'ikan', house: 'kolam', slot: 1, baby: 600, liveKg: 27_000, marketKg: 0.30, matureDays: 110, feed: { id: 'pakanikan', kg: 0.0028 }, meat: { product: 'ikannila', carcass: 1 }, mort: 0.0015, life: 500, sick: 0.005, water: true },
  udang:  { id: 'udang', name: 'Udang', group: 'ikan', house: 'kolam', slot: 1, baby: 120, liveKg: 70_000, marketKg: 0.025, matureDays: 100, feed: { id: 'pakanikan', kg: 0.0004 }, meat: { product: 'udang', carcass: 1 }, mort: 0.004, life: 300, sick: 0.01, water: true },
  lebah:  { id: 'lebah', name: 'Lebah madu (koloni)', group: 'serangga', house: 'stup', slot: 1, baby: 450_000, liveKg: 0, marketKg: 0, matureDays: 60, feed: { id: 'sirup', kg: 0.01 }, honey: { product: 'madu', perDay: 0.017, minAge: 60 }, breed: { minAge: 120, cycle: 90, per: 0.25 }, mort: 0.0005, life: 1500, sick: 0.004 },
  kupu:   { id: 'kupu', name: 'Kupu-kupu', group: 'serangga', house: 'rumahkupu', slot: 1, baby: 3_500, liveKg: 0, marketKg: 0, matureDays: 5, feed: { id: 'nektar', kg: 0.0015 }, tour: { perDay: 220, minAge: 5 }, mort: 0.003, life: 28, sick: 0.003 },
};

export const RECIPES = {
  giling:   { id: 'giling',   name: 'Giling gabah → beras',           from: 'gabah',      to: 'beras',          ratio: 0.62, fee: 500,   days: 1 },
  tepung:   { id: 'tepung',   name: 'Olah singkong → tepung',          from: 'singkong',   to: 'tepungsingkong', ratio: 0.30, fee: 800,   days: 1 },
  asin:     { id: 'asin',     name: 'Peram telur bebek → telur asin',  from: 'telurbebek', to: 'telurasin',      ratio: 1.0,  fee: 700,   days: 3 },
  yogurt:   { id: 'yogurt',   name: 'Fermentasi susu sapi → yogurt',   from: 'sususapi',   to: 'yogurt',         ratio: 0.9,  fee: 1_500, days: 2 },
};

// Saluran penjualan: pengepul (cepat, murah, tanpa batas), pasar desa (harga penuh, kuota harian per produk).
export const CHANNELS = { pengepul: { id: 'pengepul', name: 'Pengepul', mult: 0.82, capped: false }, pasar: { id: 'pasar', name: 'Pasar desa', mult: 1.0, capped: true } };

// Produk yang diterima tiap jenis usaha pemain sebagai bahan baku (rantai tani → usaha, Poin 6/7).
export const ACCEPT = {
  warung: ['beras', 'telurayam', 'telurbebek', 'telurasin', 'jagung', 'sawi', 'cabai', 'tomat', 'singkong', 'tepungsingkong', 'dagingayam', 'ikanlele'],
  minimarket: ['beras', 'telurayam', 'telurbebek', 'telurasin', 'sawi', 'cabai', 'tomat', 'sususapi', 'susukambing', 'yogurt', 'madu', 'tepungsingkong'],
  restoran: ['beras', 'telurayam', 'telurbebek', 'dagingayam', 'dagingbebek', 'dagingkambing', 'dagingdomba', 'dagingbabi', 'dagingsapi', 'ikanlele', 'ikannila', 'udang', 'sawi', 'cabai', 'tomat', 'jagung'],
  coffee: ['sususapi', 'susukambing', 'madu', 'yogurt'],
  tokoonline: Object.keys(PRODUCTS),
};
export const FARM_REGION = 'pedesaan';
export const FARM_LOC = 'pacitan'; // lokasi usaha asal rute logistik (Tanjung Asri, Pedesaan)
export const HIRE_DAILY = 50_000;
