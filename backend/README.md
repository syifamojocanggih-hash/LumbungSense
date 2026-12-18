# Backend LumbungSense

Folder ini berisi dua komponen backend yang saling melengkapi:

1. **`apps_script.gs`** — Skrip Google Apps Script untuk pencatatan ke Google Sheets (`log`, `bmkg`, `aksi`) dan sinkronisasi API cuaca BMKG tiap 3 jam.
2. **`server.js`** — Server API lokal berbasis Node.js (`http://localhost:3010`) untuk:
   - Autentikasi petugas (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
   - Ingest & baca telemetri sensor (`GET /api/log` kompatibel dengan HTTP GET NodeMCU, `POST /api/log`, `GET /api/dashboard`)
   - Proxy & cache API cuaca BMKG (`GET /api/bmkg?adm4=...`)
   - Evaluasi & prediksi model AI berbasis regresi OLS + pohon keputusan (`GET /api/ai/evaluate`)
   - Pencatatan aksi lapangan & catatan gangguan (`POST /api/aksi`, `POST /api/incidents`)
   - Ekspor CSV (`GET /api/export/raw_log_48h.csv`, `GET /api/export/aksi.csv`)

## Menjalankan Backend Lokal

```bash
npm run server
```

Server berjalan pada `http://localhost:3010` dan menyimpan data secara persisten di `backend/data/db.json`.
