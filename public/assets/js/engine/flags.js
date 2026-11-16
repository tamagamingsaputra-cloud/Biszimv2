// BIZSIM FEATURE FLAGS (V4 §19 Core / V3 v1.2 P1). Fitur yang belum selesai TIDAK boleh tampil aktif (NO FAKE FEATURE):
// setiap fitur baru didaftarkan di sini dengan status jujur; UI membaca isOn() sebelum menampilkan. Nilai override pemain disimpan di save (S.settings.flags).
export const FEATURES = {
  'inventory.bag':      { label: 'Inventaris 5 baris, berat, tas, gudang rumah', on: true,  ref: 'V3 Master §7' },
  'world.position':     { label: 'Posisi & wilayah tersimpan',                 on: true,  ref: 'V3 Big Update §4; V3 v1.2 §15 save/load' },
  'events.record':      { label: 'Catatan kejadian ber-ID',                     on: true,  ref: 'V4 §3 Event Bus' },
  'regions.three':      { label: 'Tiga wilayah + perjalanan',                   on: false, ref: 'V3 WRL-001..003' },
  'interior.enter':     { label: 'Interior 3D (masuk/keluar gedung)',           on: false, ref: 'V3 v1.2 §7' },
  'npc.routine':        { label: 'Rutinitas & lokasi NPC dari Core',            on: false, ref: 'V3 v1.2 §3; V4 §4' },
  'dialog.intent':      { label: 'Dialog berbasis intent & konteks',            on: false, ref: 'V3 v1.2 §3.2 (AT-001..003)' },
  'traffic.routes':     { label: 'Kendaraan ber-rute + lampu lalu lintas',      on: false, ref: 'V3 v1.2 §5' },
  'police.office':      { label: 'Kantor polisi & laporan',                     on: false, ref: 'V3 v1.2 §6' },
  'admin.documents':    { label: 'KTP/KK/SIM/STNK/Ijazah',                      on: false, ref: 'V3 v1.2 §8' },
  'phone.ecosystem':    { label: 'Smartphone & aplikasi sosial',                on: false, ref: 'V3 v1.1 Smartphone' },
  'animation.registry': { label: 'Registry animasi 920+',                       on: false, ref: 'V4 §18' },
};
export const known = id => Object.prototype.hasOwnProperty.call(FEATURES, id);
export function isOn(settings, id) {
  if (!known(id)) return false;                       // fitur tak terdaftar = mati
  const o = settings?.flags?.[id]; return typeof o === 'boolean' ? o : FEATURES[id].on;
}
export function setFlag(settings, id, on) { if (!known(id)) return false; (settings.flags ||= {})[id] = !!on; return true; }
export const list = settings => Object.entries(FEATURES).map(([id, f]) => ({ id, label: f.label, ref: f.ref, on: isOn(settings, id), default: f.on }));
