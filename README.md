# LumbungSense

Sistem AIoT pemantauan mikro-iklim (suhu dan kelembapan relatif / RH) untuk dua wadah penyimpanan komoditas identik (**Wadah A kontrol** vs **Wadah B perlakuan LED**) selama **48 jam nonstop**, terintegrasi prakiraan cuaca **BMKG**, database **MySQL Laragon**, **WebSocket Broker**, **MQTT (EMQX)**, dan **Google Apps Script**.

---

## Fitur Utama

- **Pemantauan Real-Time & Interval 1 Menit:**
  - Sensor mengambil dan mengirim data setiap **1 menit sekali (`60 detik`)** dengan target **60 sampel** selama **1 jam** (dapat disesuaikan hingga 48+ jam lewat menu Pengaturan, ambang kelengkapan Target T4 $\ge 90\%$).
  - Mendukung komunikasi **HTTP GET** (`/api/log`), **WebSocket Broker 2 arah** (`ws://<IP-Laptop>:3010/ws/firmware`), **MQTT EMQX / Mosquitto** (`backend/mqttBridge.js`), dan **Google Sheets** (`backend/apps_script.gs`).
- **Database MySQL Laragon (`lumbungsense`):**
  - Seluruh data tersimpan langsung di **MySQL Laragon** (`127.0.0.1:3306`, database `lumbungsense`), siap diakses lewat **phpMyAdmin** atau **HeidiSQL** (dengan *fallback* otomatis ke SQLite lokal jika MySQL tidak aktif).
- **Deteksi Lokasi Otomatis & BMKG (`adm4`):**
  - Saat membuka web, browser meminta izin lokasi untuk menentukan kode wilayah `adm4` dan endpoint prakiraan cuaca BMKG setempat secara otomatis (diperbarui tiap 3 jam).
- **Logika Keputusan & Analisis AI:**
  - Penentu aksi **`BUKA / TUTUP`** berjalan terpusat di backend dan otomatis mencatat transisi ke `actions`.
  - Evaluasi model **Baseline Naif vs Regresi Linear vs Decision Tree** tersedia di dashboard serta di `notebook/analysis_and_model.ipynb` untuk laporan **BAB IV**.
- **PWA Installable:**
  - Dilengkapi `manifest.webmanifest`, ikon PNG `192x192` & `512x512`, dan `sw.js` agar dashboard dapat di-install ke *Home Screen* HP petugas jaga.

---

## Prasyarat

1. **Node.js v22+** (direkomendasikan v24/v25+)
2. **Laragon** dengan layanan **MySQL** aktif di port `3306` (`user: root`, password kosong — dapat disesuaikan via environment variable)

---

## Cara Menjalankan (Sekali Jalan)

1. **Install dependensi:**
   ```bash
   npm install
   ```
2. **Pastikan MySQL di Laragon berjalan** (database `lumbungsense` dan seluruh 7 tabel di [schema.sql](database/schema.sql) akan dibuat otomatis oleh backend saat pertama kali dijalankan; atau dapat diimpor manual ke phpMyAdmin/HeidiSQL).
3. **Jalankan Backend + Frontend sekaligus:**
   ```bash
   npm run dev
   ```
   - **Frontend Web / PWA:** `http://localhost:5190/`
   - **Backend REST API & WebSocket Broker:** `http://localhost:3010` (`ws://<IP-Laptop>:3010/ws/firmware`)

### Variabel Lingkungan Opsional (Database MySQL)

Jika konfigurasi MySQL Laragon Anda berbeda dari default, atur variabel berikut sebelum menjalankan `npm run dev`:

```bash
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=lumbungsense
```

---

## Struktur Database MySQL (`lumbungsense`)

Skema lengkap tersedia di [database/schema.sql](database/schema.sql) dengan 7 tabel utama:

| Tabel | Fungsi |
| :--- | :--- |
| `users` | Data akun petugas pemantauan |
| `sessions` | Token sesi autentikasi aktif |
| `config_meta` | Konfigurasi (`rhAmbang`, `deltaMin`, `sampleIntervalSec=60`, `experimentHours=1`, `adm4`, jalur komunikasi, MQTT) |
| `sensor_logs` | Telemetri sensor tiap 1 menit (`timestamp`, `suhu_A`, `rh_A`, `suhu_B`, `rh_B`, `status_LED`, `RSSI`, `uptime`) |
| `actions` | Riwayat buka/tutup wadah (manual petugas & saran otomatis sistem) |
| `incidents` | Catatan gangguan lapangan (listrik/WiFi) |
| `bmkg_cache` | Cache prakiraan cuaca BMKG + slot 3-jam terakhir |

---

## Struktur Direktori Utama

```text
LumbungSense/
├── backend/
│   ├── db.js                 # Konektor MySQL Laragon + fallback SQLite & migrasi otomatis
│   ├── server.js             # REST API, evaluasi keputusan BUKA/TUTUP, geolokasi BMKG, sync Apps Script
│   ├── wsBroker.js           # WebSocket Broker (/ws/firmware & /ws/dashboard)
│   ├── mqttBridge.js         # Klien MQTT (EMQX Publik / EMQX Cloud / Mosquitto lokal)
│   ├── apps_script.gs        # Webhook & trigger BMKG Google Sheets (opsional)
│   └── README.md             # Dokumentasi detail backend & endpoint
├── database/
│   └── schema.sql            # Skema DDL MySQL untuk phpMyAdmin / HeidiSQL
├── notebook/
│   ├── analysis_and_model.ipynb  # Notebook Google Colab pembersihan 48h & model BAB IV
│   └── models/               # Model terlatih (.joblib)
├── data/                     # Cadangan CSV & ringkasan evaluasi
├── assets/                   # Grafik hasil eksperimen untuk laporan
├── public/                   # manifest.webmanifest, sw.js, ikon PWA PNG, aset statis
├── scripts/
│   └── dev.js                # Launcher gabungan backend (3010) + Vite (5190)
└── src/                      # Aplikasi frontend React + Tailwind CSS
```

---

## Skrip NPM Tersedia

| Perintah | Keterangan |
| :--- | :--- |
| `npm run dev` | Menjalankan **Backend API + WebSocket (`3010`)** dan **Frontend Vite (`5190`)** bersamaan |
| `npm run server` | Menjalankan backend Node.js saja |
| `npm run dev:web` | Menjalankan frontend Vite saja |
| `npm run build` | Build produksi frontend ke folder `dist/` |
| `npm run preview` | Preview hasil build produksi di port `4190` |
