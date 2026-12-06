// Taman & tempat ibadah (3D PRD §D1/§E3): aktivitas ruang publik + pilihan agama karakter (6 agama yang diakui administrasi Indonesia).
// Modul MURNI. Agama hanya pilihan karakter di dunia game (opsional, bisa diubah); tidak ada penilaian spiritual/dosa-pahala di sini.
// Efek memakai kebutuhan Core yang sama (NE.start); tidak ada ekonomi baru. Kalender hari raya & aktivitas rinci per agama = E3 (belum).
export const FAITHS = Object.freeze([
  { id: 'islam', label: 'Islam', place: 'Masjid', rite: 'Salat & berdoa' },
  { id: 'kristen', label: 'Kristen Protestan', place: 'Gereja', rite: 'Ibadah & berdoa' },
  { id: 'katolik', label: 'Katolik', place: 'Gereja', rite: 'Doa & misa' },
  { id: 'hindu', label: 'Hindu', place: 'Pura', rite: 'Sembahyang' },
  { id: 'buddha', label: 'Buddha', place: 'Vihara', rite: 'Meditasi & puja bakti' },
  { id: 'konghucu', label: 'Konghucu', place: 'Klenteng', rite: 'Sembahyang' },
]);
export const faithById = id => FAITHS.find(f => f.id === id) || null;

export const PARK_ACTIONS = Object.freeze([
  { id: 'duduk', label: 'Duduk santai', min: 30, fx: { mood: 4, stress: -3 }, note: 'Menikmati udara taman.' },
  { id: 'jalan', label: 'Jalan santai', min: 45, fx: { energy: -4, mood: 5, health: 1, stress: -2 }, note: 'Jalan keliling taman.' },
  { id: 'lari', label: 'Lari pagi', min: 40, fx: { energy: -10, health: 3, mood: 5, thirst: -10, hygiene: -5, stress: -4 }, note: 'Berlari mengelilingi taman.' },
  { id: 'baca-taman', label: 'Baca di bangku taman', min: 40, fx: { mood: 3, stress: -5 }, note: 'Membaca di bawah pohon.' },
  { id: 'burung', label: 'Beri makan burung', min: 15, fx: { mood: 3, stress: -2 }, note: 'Menabur remah untuk burung.' },
]);
/** Aksi ibadah sesuai agama karakter; null bila belum memilih agama. */
export const worshipAction = f => f ? { id: 'ibadah', label: f.rite, min: 20, fx: { stress: -5, mood: 3 }, note: `Di ${f.place.toLowerCase()}.` } : null;

/** Pastikan S.faith ada (save lama dimigrasi tanpa tabel baru). */
export function ensure(S) { const f = S.faith ||= { id: null, since: null }; return f; }
export const current = S => faithById(ensure(S).id);
/** Set agama karakter (null = kosongkan). Hanya id yang dikenal. */
export function setFaith(S, id, day = 0) {
  if (id === '' || id == null) { const f = ensure(S); f.id = null; f.since = null; return { ok: true, faith: null }; }
  if (!faithById(id)) return { ok: false, error: 'Agama tidak dikenal.' };
  const f = ensure(S); if (f.id !== id) { f.id = id; f.since = day; } return { ok: true, faith: faithById(id) };
}
