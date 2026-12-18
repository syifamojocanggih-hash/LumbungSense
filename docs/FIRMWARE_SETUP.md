# Integrasi Firmware–Website LumbungSense

## Kontrak komunikasi MQTT

Firmware memakai broker MQTT EMQX. Nilai default untuk uji:

```text
Broker    : broker.emqx.io
Port      : 1883
Telemetri : lumbungsense/telemetry
Keputusan : lumbungsense/decision
```

ESP8266 publish telemetri JSON ke topic telemetri. Backend website subscribe topic tersebut, menyimpan data, mengevaluasi aturan, lalu publish JSON keputusan ke topic keputusan.

```json
{
  "ok": true,
  "decision": {
    "status": "BUKA",
    "ledOn": true,
    "servoOpen": true,
    "command": "OPEN",
    "rhB": 74.2,
    "rhAmbang": 70,
    "deltaMin": 4,
    "alasan": "..."
  }
}
```

`status=BUKA` menggerakkan servo ke sudut buka dan menyalakan LED. Selain itu servo ditutup. Dengan begitu aturan tidak dibebankan ke RAM/CPU ESP8266 dan tetap dapat diubah dari Pengaturan website.

## Logika keputusan di website

Saat pembacaan baru masuk, backend melakukan urutan berikut:

1. Validasi dan simpan suhu/RH kedua wadah beserta RSSI dan uptime.
2. Ambil prakiraan BMKG yang sudah tersimpan/segarkan maksimum setiap 3 jam.
3. Jika `RH Wadah B <= RH ambang`, keputusan `TUTUP`.
4. Jika `RH Wadah B > RH ambang`, keputusan `TUTUP` bila BMKG memprakirakan hujan atau selisih `RH B - RH luar < delta minimum`.
5. Selain itu keputusan `BUKA`; keputusan dan alasannya dikirim kembali ke ESP8266.

Nilai bawaan website adalah ambang RH `70%` dan delta minimum `4%`, serta dapat diubah dari dashboard sebelum eksperimen dimulai. Riwayat perubahan keputusan dicatat sebagai aksi otomatis.

## Urutan menjalankan sistem

1. Jalankan `npm run server` agar backend dan MQTT bridge aktif.
2. Jalankan website dengan `npm run dev` dan masuk ke Dashboard.
3. Buka Pengaturan → MQTT, pilih `broker.emqx.io:1883`, lalu samakan kedua topic dengan portal ESP8266.
4. Upload firmware dan lakukan konfigurasi melalui `LumbungSense-Setup`.
5. Pastikan laptop/server dan ESP8266 berada pada jaringan Wi-Fi utama yang sama.
6. Pantau jumlah baris telemetri, status firmware, RSSI, uptime, servo, dan LED dari dashboard.

Jika memakai broker publik EMQX, gunakan topic unik milik tim dan username/password EMQX bila tersedia agar telemetri tidak bercampur dengan perangkat lain.
