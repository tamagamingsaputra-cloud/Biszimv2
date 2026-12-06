// V3 §3.2 / DIA-001 — pendeteksi intent pesan bebas pemain ke NPC. MURNI & deterministik (tanpa DB, tanpa acak, tanpa AI).
// Menjawab: "halo" → sapaan; pertanyaan lanjutan menjaga topik; pergantian topik dikenali; topik kedaluwarsa → minta klarifikasi;
// tidak ada intent yang cocok → 'unknown' (NPC mengaku tidak paham, tidak mengarang).
'use strict';

/** Topik yang diingat per percakapan. Intent thanks/maaf/transfer/pamit tidak mengubah topik. */
const TOPICS = ['sapa', 'kenal', 'kabar', 'kerja', 'arah', 'harga', 'pribadi', 'uang', 'ajak', 'belajar'];
const TOPIC_LABEL = { sapa: 'sapaan', kenal: 'perkenalan', kabar: 'kabar', kerja: 'pekerjaan', arah: 'arah', harga: 'harga', pribadi: 'info pribadi', uang: 'urusan uang', ajak: 'ajakan', belajar: 'belajar' };
/** Topik dilupakan setelah 3 jam waktu game tanpa pembicaraan → pertanyaan lanjutan = percakapan terputus. */
const TOPIC_TTL = 3 * 3600;
const NO_TOPIC = new Set(['thanks', 'maaf', 'transfer', 'pamit']);

const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s?]/g, ' ').replace(/\s+/g, ' ').trim();

// Urutan = prioritas (spesifik dulu). sapa paling akhir: "Halo, apa kabar?" → kabar.
const RULES = [
  ['pamit', /\b(dadah|sampai jumpa|sampai nanti|bye|duluan ya|aku pamit|pamit dulu|pergi dulu|udah dulu|sudah dulu)\b/],
  ['pribadi', /\b(nomor (hp|telepon|telpon|wa|rekening)|no (hp|telp|wa|rek)|alamat (rumah|kamu|mu)|alamatmu|rumah ?(mu|kamu)|rekening|saldo|gaji ?(mu|kamu)?|agama ?(mu|kamu)?|tabungan|punya uang berapa)\b/],
  ['kenal', /\b(kenalan|kenalin|perkenalkan|nama ?(kamu|mu|anda)|namamu|siapa (kamu|namamu|anda)|kamu siapa|namaku|nama saya|nama aku|umur ?(mu|kamu)|usia ?(mu|kamu)|berapa (umur|usia))\b/],
  ['kerja', /\b(kerja(?! ?sama)|pekerjaan\w*|profesi\w*|kerjaan\w*|bekerja|sekolah di|kuliah di|sekolah ?mu|jurusan)\b/],
  ['harga', /\b(harga\w*|berapa ?(harga|biaya|ongkos|tarif)\w*|berapaan|biaya\w*|ongkos|tarif|mahal|murah)\b/],
  ['kabar', /\b(apa kabar|gimana kabar|bagaimana kabar|kabar ?(mu|kamu)|lagi apa|sedang apa|lagi sibuk|sibuk apa|lagi ngapain)\b/],
  ['arah', /\b(di ?mana|ke ?mana|arah|jalan (ke|menuju)|cara (ke|menuju|pergi)|menuju|letak|lewat mana|tahu tempat)\b/],
  ['thanks', /\b(terima kasih|makasih|thanks|thx|tengkyu)\b/],
  ['maaf', /\b(maaf|sorry|mohon maaf)\b/],
  ['transfer', /\b(transfer|kirim uang|sudah (aku )?bayar)\b/],
  ['uang', /\b(pinjam|utang|hutang|bantu(an)? uang|butuh uang)\b/],
  ['belajar', /\b(belajar|ujian|tugas)\b/],
  ['ajak', /\b(kerja ?sama|ketemu|bertemu|makan|nongkrong|main ke|jalan jalan|ayo)\b/],
  ['sapa', /\b(halo|hallo|helo|hai|hi|hei|hey|pagi|siang|sore|malam|selamat (pagi|siang|sore|malam)|assalamu\w*|permisi|woy|oi|p)\b/],
];
// Pertanyaan lanjutan pendek tanpa topik sendiri.
const FOLLOW = /^(kenapa|kok|terus|trus|lalu|memang(nya)?|serius|masa|benarkah|beneran|oh ya|oh gitu|yang bener|lanjut\w*|dan|bagaimana (dengan )?itu|kalau (itu|begitu|yang itu|yang tadi)|maksudnya|lebih (detail|lengkap)|ceritain|cerita lagi|kamu sendiri|kamu\??$|apa lagi|lagi dong|jelasin|jelaskan)\b/;

/** Ambil nama tempat/benda setelah kata tunjuk arah/harga (untuk jawaban "tidak tahu" yang menyebut yang ditanya). */
function placeOf(n) {
  const clean = x => (x || '').replace(/\b(itu|ini|nya|ya|sih|dong|saja|aja|gimana|bagaimana|sekarang|dari sini|yang|tadi|kah)\b/g, ' ').replace(/\s+/g, ' ').trim() || null;
  let m = n.match(/\b(?:di ?mana|dimana|ke|menuju|harga|letak)\s+([a-z0-9 ]{2,24}?)(?:\?|$)/); if (m && clean(m[1])) return clean(m[1]);
  m = n.match(/^(?:tahu |ada )?([a-z0-9 ]{2,24}?)\s+(?:di ?mana|dimana)\b/); return clean(m && m[1]);
}

/**
 * @param {string} text pesan pemain
 * @param {{lastTopic?:string|null, topicAbs?:number|null, abs?:number}} ctx topik terakhir percakapan & kapan (detik game)
 * @returns {{intent:string, topic:string|null, follow:boolean, changed:boolean, lost:boolean, place:string|null}}
 *   intent: salah satu RULES | 'follow' | 'lost' | 'unknown'. changed = topik baru berbeda dari topik segar sebelumnya.
 */
function detect(text, ctx = {}) {
  const n = norm(text), words = n.replace(/\?/g, '').split(' ').filter(Boolean);
  const fresh = !!ctx.lastTopic && ctx.topicAbs != null && ctx.abs != null && ctx.abs - ctx.topicAbs <= TOPIC_TTL && ctx.abs >= ctx.topicAbs;
  const last = fresh ? ctx.lastTopic : null;
  let intent = null;
  for (const [k, re] of RULES) { if (re.test(n)) { intent = k; break; } }
  // "p" sendirian = sapaan gaul; kata 'p' di tengah kalimat tidak boleh memicu sapaan.
  if (intent === 'sapa' && words.length > 4 && !/^(halo|hallo|helo|hai|hi|hei|hey|selamat|assalamu\w*|pagi|siang|sore|malam)\b/.test(n)) intent = null;
  if (!intent) {
    if (words.length <= 7 && FOLLOW.test(n)) {
      if (last) return { intent: 'follow', topic: last, follow: true, changed: false, lost: false, place: null };
      return { intent: 'lost', topic: null, follow: true, changed: false, lost: true, place: null };
    }
    return { intent: 'unknown', topic: null, follow: false, changed: false, lost: false, place: null };
  }
  const topic = NO_TOPIC.has(intent) ? null : intent;
  return { intent, topic, follow: false, changed: !!(topic && last && topic !== last && topic !== 'sapa'), lost: false, place: intent === 'arah' || intent === 'harga' ? placeOf(n) : null };
}

const topicCode = t => TOPICS.indexOf(t) + 1;
const topicName = i => TOPICS[i - 1] || null;
module.exports = { detect, norm, TOPICS, TOPIC_LABEL, TOPIC_TTL, topicCode, topicName };
