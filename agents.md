# AGENTS.md — Panduan Kerja & Arsitektur Sistem AIoT Penyimpanan Komoditas

Dokumen ini menjadi acuan tunggal (*single source of truth*) bagi seluruh anggota tim maupun asisten AI dalam mengeksekusi proyek kompetisi **Inovastra-Ku** berbasis skema **2 Sensor DHT22, 1 NodeMCU ESP8266, LED Indikator, Dua Wadah Identik, dan Logging 48 Jam** (15–20 Desember).

---

## 1. Ringkasan Sistem & Tujuan Eksperimen

Sistem membandingkan efektivitas pengendalian mikro-iklim (kelembapan relatif / RH dan suhu) pada dua wadah penyimpanan komoditas identik (**beras / gabah / jagung**) selama **48 jam** tanpa henti:
* **Wadah A (Kontrol / Jadwal Tetap):** Dibuka dan ditutup berdasarkan jadwal waktu statis yang telah ditentukan sebelum eksperimen dimulai.
* **Wadah B (Perlakuan / Berbasis AIoT & Indikator LED):** Dibuka dan ditutup secara dinamis mengikuti sinyal indikator **LED** dari NodeMCU, yang menyala berdasarkan evaluasi ambang batas kelembapan ($\text{RH}_{\text{ambang}}$), selisih kelembapan antar-wadah/lingkungan ($\Delta$), serta konteks prakiraan cuaca BMKG.

---

## 2. Struktur Repositori & Komponen Wajib Proyek

Seluruh artefak proyek harus terorganisasi dengan struktur berikut agar mudah dikompilasi ke dalam laporan dan lampiran:

```text
inovastraku-commodity-aiot/
├── AGENTS.md                     # Dokumen panduan peran & spesifikasi sistem (file ini)
├── firmware/
│   └── nodemcu_dht22_logger.ino  # Kode Arduino/NodeMCU (baca 2 DHT22, logika LED, watchdog, HTTP GET)
├── backend/
│   └── apps_script.gs            # Google Apps Script (doGet endpoint + trigger API BMKG 3 jam)
├── notebook/
│   └── analysis_and_model.ipynb  # Google Colab (data cleaning, model vs baseline naif, visualisasi)
├── data/
│   ├── raw_log_48h.csv           # Ekspor mentah dari Google Sheets (cadangan wajib)
│   └── clean_dataset_48h.csv     # Dataset bersih dengan sampel valid >= 90%
├── docs/
│   ├── Naskah_Final_InovastraKu.pdf  # Laporan utama (maks 15 hal, TNR 12, spasi 1.15, <= 10 MB)
│   ├── Surat_Orisinalitas.pdf        # Ditandatangani Ketua Tim + Meterai Rp10.000
│   └── Scan_Identitas_Tim.pdf        # KTM / KTP seluruh anggota
└── assets/
    ├── skema_pin_rangkaian.png   # Diagram pengkabelan NodeMCU, 2x DHT22, LED, resistor
    ├── foto_alat_rakitan.jpg     # Dokumentasi fisik perangkat & dua wadah identik
    └── grafik_rh_a_vs_b.png      # Visualisasi hasil eksperimen untuk BAB IV
```

---

## 3. Pembagian Peran & Spesifikasi Tugas Mendalam

### Agent 1: Orang 1 — Hardware, Firmware & Kesehatan Perangkat
**Fokus Utama:** Memastikan seluruh perangkat keras terakit akurat, terkalibrasi, dan mampu mengirim data secara stabil selama 48 jam penuh.

1. **Pengadaan & Perakitan Fisik (15–16 Des):**
   * Menyiapkan 2 unit sensor **DHT22**, 1 unit **NodeMCU ESP8266**, 1 **LED indikator**, resistor ($220\,\Omega$–$330\,\Omega$ untuk LED dan *pull-up* $4.7\,\text{k}\Omega$–$10\,\text{k}\Omega$ jika memakai DHT22 non-modul), *breadboard*, kabel *jumper*, dan **2 wadah penyimpanan identik** (volume, bentuk, dan bahan sama).
   * Memastikan penempatan sensor DHT22 di dalam Wadah A dan Wadah B berada pada ketinggian dan posisi yang simetris untuk mencegah bias pengukuran.
2. **Kalibrasi Silang Sensor (16 Des — Wajib 30 Menit):**
   * Sebelum dimasukkan ke masing-masing wadah, kedua DHT22 diletakkan berdampingan di lingkungan terbuka yang sama selama **30 menit**.
   * Mencatat selisih pembacaan suhu ($\Delta T_{\text{offset}}$) dan kelembapan ($\Delta \text{RH}_{\text{offset}}$) untuk dijadikan konstanta kompensasi di dalam *firmware* sehingga kedua sensor memiliki titik nol yang setara.
3. **Pengembangan Firmware & Watchdog (15–16 Des):**
   * Membaca data suhu dan RH dari Sensor A dan Sensor B secara periodik (misal setiap 1–5 menit).
   * Mengimplementasikan logika keputusan nyala/mati **LED** berdasarkan parameter $\text{RH}_{\text{ambang}}$ dan $\Delta$ yang telah dikunci bersama Orang 2 dan Orang 3.
   * Menanamkan mekanisme **Watchdog Timer (WDT)** dan *auto-reconnect* WiFi agar NodeMCU otomatis melakukan *reset* jika terjadi *hang* atau putus koneksi jaringan.
   * Mengirimkan payload melalui HTTP `GET` ke URL Google Apps Script beserta metadata kesehatan perangkat (`RSSI` sinyal WiFi dan `uptime` dalam detik).
4. **Uji Ketahanan & Pemantauan 48 Jam (16–18 Des):**
   * Melakukan uji coba *burn-in* selama **1–2 jam** pada 16 Des sebelum *logging* resmi dimulai.
   * Memeriksa kesehatan sistem **2–3 kali sehari** (memantau kekuatan sinyal `RSSI`, `uptime`, dan pertambahan baris di Google Sheets).
   * Pada **18 Des malam**, menghentikan *logging* dan langsung mengekspor seluruh data mentah sebagai cadangan lokal (`raw_log_48h.csv`).
5. **Dokumentasi Lampiran Teknis (19 Des):**
   * Mengambil foto rangkaian fisik yang jelas, menggambar skema pin (*wiring diagram*), merapikan kode `.ino` untuk lampiran, dan membantu Orang 3 mengecek akurasi teknis pada **BAB III**.

---

### Agent 2: Orang 2 — Backend Cloud, Pipeline Data, Pemodelan & BAB IV
**Fokus Utama:** Membangun infrastruktur penyimpanan data *cloud*, mengintegrasikan API cuaca BMKG, mengolah dataset 48 jam, melatih model evaluasi, dan menyusun **BAB IV (Hasil dan Pembahasan)**.

1. **Integrasi Wilayah & API BMKG (15–16 Des):**
   * Menentukan desa/kelurahan lokasi eksperimen dan mencari kode wilayah tingkat IV (`adm4`) resmi BMKG.
   * Menguji endpoint API publik prakiraan cuaca BMKG dan memastikan struktur JSON dapat diparsing dengan benar.
2. **Arsitektur Database Google Sheets & Apps Script (15–16 Des):**
   * Membuat satu spreadsheet utama dengan tiga sheet terpisah:
     * `log`: `timestamp`, `suhu_A`, `rh_A`, `suhu_B`, `rh_B`, `status_LED`, `RSSI`, `uptime`.
     * `bmkg`: `waktu_tarik`, `waktu_prakiraan`, `suhu_bmkg`, `rh_bmkg`, `kondisi_cuaca`.
     * `aksi`: `timestamp_aksi`, `wadah` (A/B), `tindakan` (Buka/Tutup), `petugas_jaga`, `catatan_gangguan`.
   * Menulis **Google Apps Script** yang mencakup:
     * Fungsi `doGet(e)` sebagai *webhook* penerima data dari NodeMCU untuk ditulis ke sheet `log`.
     * Fungsi `fetchBMKG()` yang dihubungkan dengan *Time-driven Trigger* setiap **3 jam** untuk mengisi sheet `bmkg`.
   * *Catatan Beban Kerja:* Mengingat beban perakitan Orang 1 sangat padat pada 16 Des, Orang 2 bertanggung jawab penuh menyelesaikan Apps Script dan membantu uji koneksi dari NodeMCU (serta mengambil alih penulisan *firmware* jika Orang 1 fokus penuh pada perakitan fisik).
3. **Pipeline Google Colab & Pra-pemodelan (16–18 Des):**
   * Mengunci parameter ambang $\text{RH}$ dan $\Delta$ bersama Orang 3 pada 16 Des sebelum *logging* dimulai.
   * Menyusun *notebook* Python di Google Colab selama eksperimen berjalan dan melatih model pada **data parsial (12 jam pertama)** agar alur kode siap digunakan begitu data penuh masuk.
4. **Data Cleaning & Validasi Kualitas Sampel (18 Des Malam):**
   * Menerima data mentah 48 jam, mengecek kontinuitas *timestamp*, dan menyaring nilai anomali (seperti pembacaan `NaN`, suhu di luar batas fisik, atau RH $> 100\%$).
   * Menghitung metrik kelengkapan data (**Target Titik Periksa T4: sampel valid $\ge 90\%$**).
5. **Analisis Statistik, Pemodelan & Penulisan BAB IV (19 Des):**
   * Membuat grafik deret waktu (*time-series*) perbandingan RH dan suhu **Wadah A vs Wadah B** serta tabel ringkasan statistik (rata-rata, standar deviasi, nilai minimum/maksimum, durasi di atas ambang kritis).
   * Menghitung galat prediksi/keputusan model (**MAE** dan **RMSE**) dan membandingkannya dengan **metode naif** (*baseline*).
   * Menulis **BAB IV (Hasil dan Pembahasan)** secara objektif. Jika secara statistik hasil Wadah A dan B tidak menunjukkan perbedaan signifikan, analisis tetap disajikan secara jujur dengan membedah faktor penyebabnya (misal kondisi cuaca ambien atau responsivitas buka-tutup), karena bobot penilaian utama terletak pada ketepatan metodologi.

---

### Agent 3: Orang 3 — Naskah Ilmiah, Kajian Literatur & Administrasi Kompetisi
**Fokus Utama:** Mengorkestrasi penyusunan laporan ilmiah dari BAB I hingga daftar pustaka, menjaga kepatuhan format template, serta menyelesaikan seluruh syarat administratif pendaftaran Inovastra-Ku.

1. **Inisiasi Administrasi & Kajian Pustaka (15 Des):**
   * Memimpin pemilihan **Ketua Tim** hari ini (Ketua wajib menandatangani surat orisinalitas).
   * Mendaftarkan akun tim pada portal **Inovastra-Ku** dan mengunduh seluruh template resmi (template naskah dan format surat orisinalitas).
   * Mengumpulkan **8–10 jurnal ilmiah** bereputasi (5–10 tahun terakhir) yang relevan dengan penyimpanan komoditas (beras/gabah/jagung), kadar air kesetimbangan, dan ambang batas kelembapan ($\text{RH}$) pemicu jamur/kerusakan, serta menyusun daftar pustaka dalam format **APA 7th Edition**.
2. **Penulisan BAB I & Penguncian Parameter (16 Des):**
   * Bersama Orang 2, mengunci nilai parameter ambang $\text{RH}$ dan $\Delta$ berdasarkan rujukan jurnal sebelum *logging* dimulai.
   * Menyusun **BAB I (Pendahuluan)** yang mencakup latar belakang masalah penyimpanan komoditas, rumusan masalah, tujuan penelitian, dan kebaruan sistem AIoT yang diusulkan.
3. **Penulisan BAB II, BAB III & Kelengkapan Berkas (16–18 Des):**
   * Menyusun **BAB II (Tinjauan Pustaka)** berdasarkan 8–10 jurnal yang telah dikumpulkan.
   * Menyusun **BAB III (Metode Penelitian)** yang merinci arsitektur perangkat keras, skema kalibrasi silang 30 menit, desain eksperimen komparatif Wadah A vs Wadah B selama 48 jam, serta metrik evaluasi model.
   * Menyiapkan **ringkasan / abstrak maksimal 250 kata** dan mengumpulkan *scan* kartu identitas (KTM/KTP) seluruh anggota tim.
   * Pada **18 Des malam**, merekap seluruh catatan gangguan operasional (pemadaman listrik, gangguan WiFi, atau keterlambatan buka-tutup wadah) dari sheet `aksi` untuk diserahkan ke Orang 2 sebagai bahan pembahasan di BAB IV.
4. **Kompilasi Naskah Final & Legalitas Dokumen (19 Des):**
   * Menggabungkan BAB I–III (dari Orang 3), BAB IV beserta grafik (dari Orang 2), dan Lampiran teknis (dari Orang 1) ke dalam satu naskah utuh.
   * Memeriksa kepatuhan format secara ketat: **Times New Roman ukuran 12, spasi 1,15, margin 4-3-3-3 cm, maksimal 15 halaman**, lalu mengekspor ke **PDF berukuran $\le 10\,\text{MB}$**.
   * Mencetak **Surat Pernyataan Orisinalitas**, menempelkan **meterai Rp10.000**, memintakan tanda tangan Ketua Tim, lalu memindainya (*scan*) ke format PDF yang jernih.
5. **Finalisasi Pembayaran & Unggah Berkas (20 Des — Target Sebelum Pukul 15.00):**
   * Melakukan pembayaran biaya pendaftaran sebesar **Rp45.000** dan menyimpan bukti transfer.
   * Mengunggah seluruh berkas ke portal Inovastra-Ku, memastikan status berubah menjadi **Terkirim**, dan mencatat **nomor registrasi** sebagai bukti sah pendaftaran.

---

## 4. Protokol Operasional Jaga 48 Jam (Tugas Bersama)

Selama periode *logging* 48 jam (16 Des sore/malam hingga 18 Des sore/malam), seluruh anggota tim berbagi jadwal jaga dalam **3 shift berdurasi 8 jam** yang dirotasi setiap hari:

| Shift (8 Jam) | Hari ke-1 (16–17 Des) | Hari ke-2 (17–18 Des) | Tugas Wajib Petugas Jaga |
| :--- | :--- | :--- | :--- |
| **06.00 – 14.00** | Orang 2 | Orang 3 | Pantau status LED, buka/tutup Wadah B sesuai LED, buka/tutup Wadah A sesuai jadwal tetap, catat waktu pasti di sheet `aksi`. |
| **14.00 – 22.00** | Orang 1 | Orang 2 | Sama seperti di atas + cek apakah baris data baru terus masuk di sheet `log`. |
| **22.00 – 06.00** | Orang 3 | Orang 1 | Sama seperti di atas + pastikan perangkat tidak terputus dari daya/WiFi selama malam hari. |

**Aturan Operasional Lapangan:**
* Jam mulai shift disesuaikan dengan waktu aktual dimulainya *logging* pada 16 Des sore/malam.
* Setiap tindakan membuka atau menutup wadah **wajib** langsung dicatat pada Google Sheets tab `aksi`.
* **Opsi Pengurangan Bias Posisi:** Jika kondisi lapangan memungkinkan, tukar peran fisik Wadah A dan Wadah B pada paruh kedua eksperimen (**jam ke-24**) beserta pemindahan sensornya agar faktor posisi wadah terhadap sirkulasi ruangan tereliminasi.

---

## 5. Titik Periksa (Checkpoints) & Kriteria Lolos

| Checkpoint | Tenggat Waktu | Syarat Wajib Lolos (Definition of Done) |
| :--- | :--- | :--- |
| **CP-1: Izin Mulai Logging** | **16 Des Sore** | Uji coba 1–2 jam lolos tanpa *crash*, kalibrasi silang 30 menit selesai, kode `adm4` & Apps Script aktif, serta parameter $\text{RH}$ dan $\Delta$ **terkunci** (dilarang diubah selama 48 jam ke depan). |
| **CP-2: Kelengkapan Data** | **18 Des Malam** | *Logging* 48 jam dihentikan, data mentah dicadangkan, pembersihan selesai, dan persentase sampel valid mencapai **$\ge 90\%$** (target T4). |
| **CP-3: Draf Naskah Final** | **19 Des 18.00** | Seluruh bab, grafik, dan lampiran tergabung rapi (maks 15 halaman, $\le 10\,\text{MB}$) sehingga malam harinya tersedia waktu untuk *review* silang dan tanda tangan bermeterai. |
| **CP-4: Submission Selesai** | **20 Des 15.00** | Pembayaran Rp45.000 lunas, seluruh berkas terunggah dengan status **Terkirim**, dan nomor registrasi sudah diamankan. |
