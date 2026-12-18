# Backend LumbungSense

Dokumentasi komponen backend untuk sistem AIoT **LumbungSense**:

1. **`db.js`** — Lapisan persistensi utama ke **MySQL Laragon** (`127.0.0.1:3306`, database `lumbungsense`, skema di `../database/schema.sql`), dilengkapi migrasi otomatis dari data lama (`lumbungsense.db` / `db.json`) serta *fallback* otomatis ke SQLite lokal jika MySQL sedang mati.
2. **`server.js`** — Server HTTP + API (`http://localhost:3010`) yang menangani:
   - Autentikasi petugas (`POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `GET /api/auth/me`)
   - Ingest telemetri interval **1 menit sekali (`sampleIntervalSec: 60`)** dengan durasi uji default **1 jam (`experimentHours: 1`)** melalui `GET /api/log`, **WebSocket Broker**, maupun **MQTT EMQX**
   - Logika terpusat keputusan **`BUKA / TUTUP`** & pencatatan transisi otomatis ke tabel `actions`
   - Konversi koordinat lokasi ke kode wilayah BMKG `adm4` (`POST /api/location/resolve`) & cache prakiraan BMKG 3 jam (`GET /api/bmkg`)
   - Sinkronisasi penuh 2 arah Google Sheets (`POST /api/sync/apps-script` untuk `log`, `bmkg`, `aksi`, serta push aksi manual `?mode=aksi`)
   - Evaluasi AI ringan (`GET /api/ai/evaluate`) & ekspor CSV Colab (`GET /api/export/raw_log_48h.csv`)
3. **`wsBroker.js`** — WebSocket Broker bawaan di port `3010`:
   - `ws://<IP-Laptop>:3010/ws/firmware` (atau `/ws`) untuk komunikasi 2 arah NodeMCU (terima sensor JSON -> langsung balas `decision` & `ledOn`)
   - `/ws/dashboard` untuk pembaruan grafik & status real-time di browser
4. **`mqttBridge.js`** — Bridge MQTT dua arah untuk **EMQX Publik (`mqtt://broker.emqx.io:1883` / `ws://broker.emqx.io:8083/mqtt`)**, **EMQX Cloud**, atau **Broker Lokal (`127.0.0.1:1883`)**.
5. **`apps_script.gs`** — Skrip Google Apps Script untuk pencatatan cadangan ke Google Sheets (`log`, `bmkg`, `aksi`) dengan trigger BMKG setiap 3 jam.

Firmware ESP8266 berada di `../firmware/nodemcu_dht22_logger.ino` dan memakai MQTT EMQX.
Dashboard menyediakan tombol BUKA/TUTUP terpisah untuk servo Lumbung A dan Lumbung B melalui
`POST /api/device/command`. Wiring dan provisioning tersedia di `../firmware/README.md`.

## Menjalankan Backend

Disarankan langsung dari folder utama bersama frontend:

```bash
npm run dev
```

Atau jalankan backend saja:

```bash
npm run server
```
