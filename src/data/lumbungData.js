export const NAV_PAGES = [
  { id: 'beranda', label: 'Beranda', mobileLabel: 'Beranda' },
  { id: 'latar-belakang', label: 'Latar Belakang', mobileLabel: 'Masalah' },
  { id: 'sistem', label: 'Sistem', mobileLabel: 'Sistem' },
  { id: 'eksperimen', label: 'Eksperimen', mobileLabel: 'Uji 1J' },
  { id: 'hasil', label: 'Hasil', mobileLabel: 'Hasil' },
];

export const COMMODITY_RISKS = [
  {
    komoditas: 'Beras',
    masalah:
      'Beras mudah menyerap uap air dari udara sekitar. Kelembapan ruang simpan yang tinggi memicu bau apek, penggumpalan, dan jamur permukaan.',
  },
  {
    komoditas: 'Gabah',
    masalah:
      'Sekam gabah tetap bertukar uap air dengan udara ruang. Perubahan suhu harian dapat memicu pengembunan di dalam wadah tertutup.',
  },
  {
    komoditas: 'Jagung',
    masalah:
      'Jagung pipilan rentan mengalami perubahan warna dan kontaminasi jamur bila disimpan pada kondisi hangat dan lembap terlalu lama.',
  },
];

export const RESEARCH_OBJECTIVES = [
  'Memantau suhu dan kelembapan dua wadah penyimpanan secara otomatis setiap 1 menit selama 1 jam penuh (60 sampel).',
  'Memadukan pembacaan sensor di dalam wadah dengan prakiraan cuaca BMKG sebelum memberi sinyal buka wadah.',
  'Membandingkan kestabilan mikro-iklim antara wadah berjadwal tetap dan wadah berbasis sensor cerdas.',
];

export const SYSTEM_FLOW_STEPS = [
  {
    step: '01',
    judul: 'Kalibrasi Sensor Awal',
    detail: 'Dua sensor suhu dan kelembapan disamakan titik nolnya selama 30 menit agar pembacaan kedua wadah adil.',
  },
  {
    step: '02',
    judul: 'Pemantauan Otomatis',
    detail: 'Perangkat membaca kondisi udara di dalam Wadah A dan Wadah B secara berkala dengan koneksi WiFi yang pulih otomatis.',
  },
  {
    step: '03',
    judul: 'Cek Cuaca BMKG',
    detail: 'Sistem mencocokkan kelembapan wadah dengan prakiraan cuaca wilayah setempat agar wadah tidak dibuka saat udara luar lembap.',
  },
  {
    step: '04',
    judul: 'Sinyal Lampu & Pencatatan',
    detail: 'Lampu indikator menyala saat Wadah B aman dibuka untuk ventilasi, sementara seluruh riwayat tersimpan otomatis ke cloud.',
  },
];

export const COMPARISON_ROWS = [
  {
    aspek: 'Cara Buka-Tutup',
    wadahA: 'Mengikuti jadwal jam tetap yang sudah ditentukan.',
    wadahB: 'Mengikuti sinyal lampu indikator sesuai kondisi nyata.',
  },
  {
    aspek: 'Pertimbangan Cuaca',
    wadahA: 'Tidak memperhitungkan kondisi udara luar saat jam buka tiba.',
    wadahB: 'Menahan bukaan wadah bila prakiraan cuaca BMKG sedang lembap atau hujan.',
  },
  {
    aspek: 'Tujuan Pengujian',
    wadahA: 'Menjadi pembanding dasar (kontrol) selama 1 jam.',
    wadahB: 'Menguji seberapa efektif kendali berbasis sensor menjaga kestabilan wadah.',
  },
];

export const RESULT_METRICS_TEMPLATE = [
  { metrik: 'Rata-rata Kelembapan (%)', wadahA: 'Menunggu data 1 jam', wadahB: 'Menunggu data 1 jam' },
  { metrik: 'Kelembapan Tertinggi / Terendah (%)', wadahA: 'Menunggu data 1 jam', wadahB: 'Menunggu data 1 jam' },
  { metrik: 'Durasi di Atas Batas Aman (Menit)', wadahA: 'Menunggu data 1 jam', wadahB: 'Menunggu data 1 jam' },
  { metrik: 'Kelengkapan Data Valid', wadahA: 'Target minimal 90%', wadahB: 'Target minimal 90%' },
];
