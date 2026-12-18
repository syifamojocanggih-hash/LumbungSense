# Firmware LumbungSense

Sketch utama: [`nodemcu_dht22_logger.ino`](./nodemcu_dht22_logger.ino)

## Pinout NodeMCU ESP8266

| Komponen | Pin komponen | NodeMCU | GPIO | Catatan |
|---|---:|---:|---:|---|
| DHT22 Wadah A | VCC | 3V3 | — | Gunakan 3,3 V |
| DHT22 Wadah A | DATA | D2 | GPIO4 | Pull-up 4,7–10 kΩ ke 3V3 jika modul bukan breakout |
| DHT22 Wadah A | GND | GND | — | Ground bersama |
| DHT22 Wadah B | VCC | 3V3 | — | Gunakan 3,3 V |
| DHT22 Wadah B | DATA | D5 | GPIO14 | Pull-up 4,7–10 kΩ ke 3V3 jika diperlukan |
| DHT22 Wadah B | GND | GND | — | Ground bersama |
| Servo Lumbung A | Signal | D1 | GPIO5 | Sudut tutup 0°, buka 100°; sesuaikan mekanik |
| Servo Lumbung A | VCC | 5V eksternal | — | Jangan mengambil daya servo dari 3V3 ESP8266 |
| Servo Lumbung A | GND | GND ESP8266 | — | Wajib common ground dengan ESP8266 |
| Servo Lumbung B | Signal | D6 | GPIO12 | Sudut tutup 0°, buka 100°; sesuaikan mekanik |
| Servo Lumbung B | VCC | 5V eksternal | — | Jangan mengambil daya servo dari 3V3 ESP8266 |
| Servo Lumbung B | GND | GND ESP8266 | — | Wajib common ground dengan ESP8266 |
| LED indikator | Anoda melalui 220–330 Ω | D7 | GPIO13 | Katoda ke GND; LED menyala saat perintah BUKA |

> Penting: servo sebaiknya memakai catu 5 V eksternal yang stabil. Satukan GND catu servo dengan GND NodeMCU. Gangguan daya servo adalah penyebab umum ESP8266 restart.

## Alur konfigurasi Wi-Fi

1. Unggah sketch ke NodeMCU.
2. Hubungkan ponsel/laptop ke SSID `LumbungSense-Setup`, password `lumbungsense`.
3. Buka `http://192.168.4.1`.
4. Pilih jaringan Wi-Fi utama hasil pemindaian dan isi password.
5. Isi broker EMQX, port MQTT `1883`, topic telemetri, dan topic keputusan. Samakan nilainya dengan Dashboard → Pengaturan → MQTT.
6. Tekan **Simpan & Hubungkan**. ESP8266 tetap memancarkan AP setup agar konfigurasi bisa diulang, dan pada saat yang sama mencoba menjadi client Wi-Fi utama.

Sebelum logging resmi, lakukan kalibrasi silang 30 menit sesuai protokol eksperimen. Masukkan koreksi suhu/RH pada konstanta `*_OFFSET_*` di sketch, lalu unggah ulang firmware.

Portal tersebut adalah **AP + client untuk provisioning**, bukan Wi-Fi repeater/NAT. ESP8266 tidak meneruskan internet; ia hanya memakai Wi-Fi utama untuk mengirim telemetri ke broker MQTT.

## Alur data dan fail-safe

```text
DHT22 A + DHT22 B
        │
        ▼
ESP8266 -- MQTT telemetry --> EMQX <-- MQTT decision -- Backend website
        ▲                                             │
        └------------- JSON BUKA/TUTUP ---------------┘
              │             │
            Servo          LED
```

- ESP8266 publish telemetri ke topic MQTT.
- Backend subscribe telemetri dan mengevaluasi `RH Wadah B`, ambang RH, selisih RH terhadap prakiraan BMKG, serta status hujan.
- Backend publish keputusan ke topic MQTT keputusan dengan target `wadah: "A"` atau `wadah: "B"`.
- Perintah darurat Lumbung A dan Lumbung B dipisahkan; servo yang tidak ditarget tidak bergerak.
- ESP8266 tidak menghitung model/aturan tersebut; ia hanya menerapkan `decision.status` dari backend.
- Jika backend tidak merespons selama lebih dari 5 menit, servo ditutup dan LED dimatikan.
- Interval pengiriman default adalah 30 detik. DHT22 dibaca hanya saat akan mengirim sehingga tetap aman dari pembacaan terlalu cepat.

## Library Arduino IDE

- `DHT sensor library` by Adafruit
- `Adafruit Unified Sensor`
- `PubSubClient`

Sketch ini sengaja tidak memakai `ArduinoJson` agar kompatibel dengan ESP8266 core lama yang tersedia pada Arduino Online Editor.

Board yang dipilih: **NodeMCU 1.0 (ESP-12E Module)**.
