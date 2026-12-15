export const COMPARISON_ROWS = [
  {
    aspek: 'Mekanisme Buka-Tutup',
    wadahA: 'Jadwal waktu statis yang ditetapkan sebelum eksperimen dimulai.',
    wadahB: 'Dinamis mengikuti sinyal indikator LED dari NodeMCU ESP8266.',
  },
  {
    aspek: 'Parameter Keputusan',
    wadahA: 'Interval jam tetap tanpa membaca kondisi mikro-iklim aktual.',
    wadahB: 'Evaluasi RH ambang batas, selisih antar-wadah (Delta), dan prakiraan cuaca BMKG.',
  },
  {
    aspek: 'Pencatatan Lapangan',
    wadahA: 'Waktu buka/tutup dicatat petugas jaga pada Google Sheets tab aksi.',
    wadahB: 'Status LED terekam otomatis di tab log, aksi fisik dicatat di tab aksi.',
  },
  {
    aspek: 'Kontrol Bias Posisi',
    wadahA: 'Tukar posisi fisik dengan Wadah B pada jam ke-24 (opsional lapangan).',
    wadahB: 'Sensor DHT22 diposisikan simetris dan dikalibrasi silang 30 menit di awal.',
  },
];

export const ARCHITECTURE_TABS = [
  {
    id: 'hardware',
    label: 'Perangkat Keras & Firmware',
    summary: 'Dua sensor DHT22 simetris, NodeMCU ESP8266, indikator LED, serta proteksi Watchdog Timer.',
    specs: [
      {
        title: 'Kalibrasi Silang 30 Menit',
        detail: 'Kedua DHT22 diletakkan berdampingan di udara terbuka sebelum masuk wadah untuk mencatat offset suhu dan RH.',
      },
      {
        title: 'Stabilitas 48 Jam',
        detail: 'Watchdog Timer (WDT) dan auto-reconnect WiFi memastikan perangkat pulih otomatis bila terjadi hang atau putus jaringan.',
      },
      {
        title: 'Telemetri Kesehatan',
        detail: 'Setiap payload HTTP GET menyertakan RSSI sinyal WiFi dan uptime perangkat dalam detik untuk pemantauan harian.',
      },
    ],
    artifact: 'firmware/nodemcu_dht22_logger.ino',
  },
  {
    id: 'backend',
    label: 'Backend Cloud & API BMKG',
    summary: 'Google Apps Script menerima log sensor dan menarik prakiraan cuaca wilayah tingkat IV (adm4) tiap 3 jam.',
    specs: [
      {
        title: 'Endpoint Webhook doGet(e)',
        detail: 'Menerima pembacaan suhu_A, rh_A, suhu_B, rh_B, status_LED, RSSI, dan uptime langsung ke sheet log.',
      },
      {
        title: 'Sinkronisasi Cuaca BMKG',
        detail: 'Time-driven trigger fetchBMKG() berjalan setiap 3 jam untuk mencatat suhu_bmkg, rh_bmkg, dan kondisi_cuaca.',
      },
      {
        title: 'Tiga Tab Terstruktur',
        detail: 'Pemisahan data pada sheet log (sensor), bmkg (cuaca), dan aksi (catatan buka/tutup serta gangguan operasional).',
      },
    ],
    artifact: 'backend/apps_script.gs',
  },
  {
    id: 'analysis',
    label: 'Pipeline Data & Evaluasi',
    summary: 'Pembersihan dataset 48 jam di Google Colab dan perbandingan galat model terhadap metode naif.',
    specs: [
      {
        title: 'Validasi Sampel >= 90%',
        detail: 'Menyaring anomali pembacaan NaN, suhu di luar batas fisik, dan RH > 100% dari ekspor raw_log_48h.csv.',
      },
      {
        title: 'Metrik MAE & RMSE',
        detail: 'Mengukur akurasi prediksi/keputusan model AIoT dibandingkan dengan baseline metode naif secara objektif.',
      },
      {
        title: 'Analisis Deret Waktu',
        detail: 'Membandingkan durasi di atas ambang kritis, rata-rata, dan standar deviasi antara Wadah A dan Wadah B.',
      },
    ],
    artifact: 'notebook/analysis_and_model.ipynb',
  },
];

export const SHIFT_SCHEDULE = [
  {
    shift: '06.00 - 14.00',
    hari1: 'Orang 2',
    hari2: 'Orang 3',
    tugas: 'Pantau status LED, buka/tutup Wadah B sesuai LED, jalankan jadwal tetap Wadah A, catat di tab aksi.',
  },
  {
    shift: '14.00 - 22.00',
    hari1: 'Orang 1',
    hari2: 'Orang 2',
    tugas: 'Lakukan prosedur buka/tutup dan verifikasi baris data baru terus masuk di tab log.',
  },
  {
    shift: '22.00 - 06.00',
    hari1: 'Orang 3',
    hari2: 'Orang 1',
    tugas: 'Jaga kontinuitas daya dan koneksi WiFi selama malam hari serta catat bila ada gangguan.',
  },
];

export const CHECKPOINTS = [
  {
    kode: 'CP-1',
    judul: 'Izin Mulai Logging',
    tenggat: '16 Des Sore',
    syarat: 'Uji coba 1 sampai 2 jam tanpa crash, kalibrasi silang 30 menit selesai, kode adm4 aktif, parameter RH dan Delta terkunci.',
  },
  {
    kode: 'CP-2',
    judul: 'Kelengkapan Data',
    tenggat: '18 Des Malam',
    syarat: 'Logging 48 jam dihentikan, cadangan raw_log_48h.csv aman, dan sampel valid mencapai minimal 90%.',
  },
  {
    kode: 'CP-3',
    judul: 'Draf Naskah Final',
    tenggat: '19 Des 18.00',
    syarat: 'BAB I sampai IV, grafik, dan lampiran tergabung rapi (maksimal 15 halaman, ukuran file maksimal 10 MB).',
  },
  {
    kode: 'CP-4',
    judul: 'Submission Selesai',
    tenggat: '20 Des 15.00',
    syarat: 'Pembayaran pendaftaran lunas, seluruh berkas terunggah dengan status Terkirim, nomor registrasi tercatat.',
  },
];
