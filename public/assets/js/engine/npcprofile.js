// Kartu NPC bertingkat (3D PRD SkillPack §C3): Quick Card → Detail Status → Full Profile (8 tab).
// Modul MURNI: menyusun model tampilan dari payload /api/rel/contact/:id + baris privasi (engine/npcknow.js). Tidak ada data baru:
// bagian yang datanya belum ada di sistem relasi diberi label jujur ("belum disimulasikan"), bukan diisi data karangan.
export const TABS = Object.freeze([
  ['identitas', 'Identitas'], ['kebutuhan', 'Kebutuhan'], ['emosi', 'Emosi'], ['karier', 'Karier'],
  ['sosial', 'Sosial'], ['keuangan', 'Keuangan'], ['lokasi', 'Lokasi'], ['riwayat', 'Riwayat'],
].map(([id, label]) => Object.freeze({ id, label })));

const rp = n => 'Rp ' + Math.round(n || 0).toLocaleString('id-ID');
export const moodLabel = m => m == null ? '—' : m >= 75 ? 'Senang' : m >= 55 ? 'Tenang' : m >= 35 ? 'Biasa saja' : m >= 20 ? 'Murung' : 'Tertekan';
const closeOf = c => c.close ?? c.closeness ?? 0;
const row = (label, value) => ({ label, value: value == null || value === '' ? '—' : String(value) });
const priv = (rows, key) => { const r = rows.find(x => x.key === key); return r ? { label: r.label, value: r.open ? r.value : null, closed: !r.open, ask: r.open ? null : r.key, canAsk: !!r.canAsk, how: r.how } : null; };

/** Tingkat 1 — Quick Card: ringkas, aman dibaca sekilas. */
export const quick = c => ({ name: c.name, catLabel: c.catLabel, persLabel: c.persLabel, age: c.age, job: c.job, mood: c.mood, moodLabel: moodLabel(c.mood), trust: Math.round(c.trust ?? 0), close: Math.round(closeOf(c)), available: c.avail ? c.avail.ok !== false : true });

/** Tingkat 2 — Detail Status: kondisi relasi & ketersediaan saat ini. */
export function detail(prof) {
  const c = prof.contact;
  return [row('Suasana hati', `${moodLabel(c.mood)} (${Math.round(c.mood ?? 0)})`), row('Ketersediaan', c.avail?.ok === false ? (c.avail.why || 'Sedang tidak tersedia') : 'Bisa dihubungi'),
    row('Status hubungan', c.stateLabel), row('Reputasi', c.rep != null ? Math.round(c.rep) + '/100' : null), row('Interaksi denganmu', c.nInt != null ? c.nInt + ' kali' : null)];
}

/** Tingkat 3 — Full Profile: 8 tab. Baris `ask` = info tertutup (bisa ditanyakan); `note` = penjelasan jujur bila data belum ada. */
export function tabs(prof, privRows = [], seen = null) {
  const c = prof.contact, links = prof.links || [], loans = prof.loans || [], xf = prof.transfers || [], tl = prof.timeline || prof.memories || [];
  const out = {};
  out.identitas = { rows: [row('Nama', c.name), row('Usia', c.age != null ? c.age + ' tahun' : null), row('Status', c.alive === false ? 'Almarhum/ah (hari ke-' + ((c.diedDay ?? 0) + 1) + ')' : 'Hidup'), row('Kategori', c.catLabel), row('Kepribadian', c.persLabel), row('Minat', (c.interests || []).join(', ')), row('Tujuan', c.goal), row('Pertama bertemu', c.metDay != null ? 'Hari ke-' + c.metDay : null)], priv: [priv(privRows, 'phone'), priv(privRows, 'religion')].filter(Boolean) };
  out.kebutuhan = c.needs ? { rows: [row('Kegiatan sekarang', c.activity), row('Tempat', c.place), row('Energi', c.needs.energi + '/100'), row('Rasa lapar', c.needs.lapar + '/100'), row('Butuh teman bicara', c.needs.sosial + '/100')], note: 'Diturunkan dari jam dan jadwal NPC (bukan simulasi per langkah).' } : { rows: c.activity ? [row('Kegiatan', c.activity)] : [], note: c.alive === false ? 'NPC ini sudah meninggal.' : 'Kebutuhan harian NPC belum disimulasikan untuk data ini (server tidak menyertakannya).' };
  out.emosi = { rows: [row('Suasana hati', `${moodLabel(c.mood)} (${Math.round(c.mood ?? 0)})`), row('Kepribadian', c.persLabel), row('Keadaan percakapan', c.stateLabel)] };
  out.karier = { rows: [row('Pekerjaan', c.job)], note: 'Jadwal kerja rinci NPC belum tercatat; perubahan karier (lulus, pensiun) ada di tab Riwayat.' };
  out.sosial = { rows: [row('Hubungan', c.catLabel), row('Percaya', Math.round(c.trust ?? 0) + '/100'), row('Dekat', Math.round(closeOf(c)) + '/100'), row('Reputasi', c.rep != null ? Math.round(c.rep) + '/100' : null), row('Ketersediaan', c.avail?.ok === false ? (c.avail.why || 'Tidak tersedia') : 'Bisa dihubungi'), row('Terhubung dengan', links.map(l => l.name + (l.type ? ` (${l.type})` : '')).join(', ') || 'Belum ada tautan')] };
  out.keuangan = { rows: [row('Pinjaman denganmu', loans.length ? loans.map(l => `${l.dir === 'owed_me' ? 'dia berutang' : 'kamu berutang'} sisa ${rp(l.remaining)}${l.status ? ' · ' + l.status : ''}`).join('; ') : 'Tidak ada'), row('Transfer terakhir', xf.length ? xf.slice(0, 3).map(x => `${x.dir === 'in' ? 'masuk' : 'keluar'} ${rp(x.amount)}`).join('; ') : 'Belum ada')], priv: [priv(privRows, 'finance')].filter(Boolean) };
  const PLACE_BLD = { Sekolah: 'school', 'Tempat kerja': 'office' }, bid = c.alive === false ? null : PLACE_BLD[c.place];
  out.lokasi = { go: bid ? { id: bid, label: c.place } : null, rows: [...(c.alive === false ? [row('Dimakamkan', 'Sudah meninggal dunia')] : c.place ? [row('Sedang di', c.place + (c.activity ? ' — ' + c.activity : ''))] : []), ...(seen ? [row('Terlihat di', seen)] : [])], priv: [priv(privRows, 'address')].filter(Boolean), note: c.place ? 'Posisi diturunkan dari jam dan jadwal NPC (sekolah, kerja, rumah), bukan pelacakan langsung.' : 'Posisi NPC secara langsung belum dilacak; yang diketahui hanya alamat tinggal dan wilayah tempat kamu terakhir bertemu dengannya.' };
  out.riwayat = { rows: [...(prof.life || []).map(l => ({ label: 'Hari ke-' + ((l.day ?? 0) + 1), value: l.text })), ...tl.slice(0, 12).map(t => ({ label: t.kind || 'Kejadian', value: t.text }))].slice(0, 20), note: (prof.life || []).length || tl.length ? '' : 'Belum ada kejadian penting.' };
  return out;
}
