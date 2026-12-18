/*
 * LumbungSense - ESP8266 + 2x DHT22 + servo + LED
 *
 * Tanggung jawab ESP8266:
 * 1. Menyediakan portal konfigurasi lokal pada 192.168.4.1.
 * 2. Memindai jaringan Wi-Fi dan menyimpan SSID/password ke EEPROM.
 * 3. Membaca dua DHT22.
 * 4. Mengirim telemetri ke topic MQTT EMQX.
 * 5. Menerima keputusan BUKA/TUTUP dari topic MQTT pada servo.
 *
 * Logika ambang RH, delta, BMKG, dan keputusan eksperimen berada di backend
 * LumbungSense. ESP8266 tidak melatih model dan tidak mengambil keputusan
 * sendiri selama backend masih dapat dihubungi.
 *
 * Library Arduino IDE:
 * - DHT sensor library (Adafruit)
 * - Adafruit Unified Sensor
 * - PubSubClient
 */

#include <Arduino.h>
#include <DHT.h>
#include <EEPROM.h>
#include <ESP8266WebServer.h>
#include <ESP8266WiFi.h>
#include <PubSubClient.h>
#include <Servo.h>
#include <DNSServer.h>

// ========================= Pin & timing =========================
constexpr uint8_t DHT_A_PIN = D2;       // GPIO4  - Wadah A
constexpr uint8_t DHT_B_PIN = D5;       // GPIO14 - Wadah B
constexpr uint8_t SERVO_A_PIN = D1;     // GPIO5  - Servo Lumbung A
constexpr uint8_t SERVO_B_PIN = D6;     // GPIO12 - Servo Lumbung B
constexpr uint8_t LED_PIN = D7;         // GPIO13 - LED indikator
constexpr uint8_t DHT_TYPE = DHT22;

// Isi setelah kalibrasi silang 30 menit. Contoh: jika sensor A membaca RH
// 2% lebih tinggi dari sensor referensi, gunakan RH_OFFSET_A = -2.0f.
constexpr float TEMP_OFFSET_A = 0.0f;
constexpr float RH_OFFSET_A = 0.0f;
constexpr float TEMP_OFFSET_B = 0.0f;
constexpr float RH_OFFSET_B = 0.0f;

constexpr uint16_t SERVO_CLOSED_ANGLE = 0;
constexpr uint16_t SERVO_OPEN_ANGLE = 100;
constexpr uint32_t TELEMETRY_INTERVAL_MS = 30UL * 1000UL;
constexpr uint32_t WIFI_RETRY_INTERVAL_MS = 15UL * 1000UL;
constexpr uint32_t WIFI_CONNECT_TIMEOUT_MS = 15UL * 1000UL;
constexpr uint32_t BACKEND_FAILSAFE_MS = 5UL * 60UL * 1000UL;
constexpr uint32_t MQTT_RETRY_INTERVAL_MS = 10UL * 1000UL;
constexpr uint32_t EEPROM_BYTES = 1024;
constexpr uint32_t CONFIG_MAGIC = 0x4C534E32; // LSN2
constexpr uint8_t DNS_PORT = 53;

struct DeviceConfig {
  uint32_t magic;
  char ssid[64];
  char password[64];
  char brokerHost[96];
  uint16_t brokerPort;
  char mqttUsername[64];
  char mqttPassword[64];
  char telemetryTopic[96];
  char decisionTopic[96];
};

DeviceConfig config{};
DHT dhtA(DHT_A_PIN, DHT_TYPE);
DHT dhtB(DHT_B_PIN, DHT_TYPE);
Servo ventServoA;
Servo ventServoB;
ESP8266WebServer webServer(80);
DNSServer dnsServer;
WiFiClient mqttNetwork;
PubSubClient mqttClient(mqttNetwork);

bool portalActive = false;
bool servoOpenA = false;
bool servoOpenB = false;
bool ledOn = false;
bool hasBackendDecision = false;
uint32_t lastTelemetryAt = 0;
uint32_t lastWiFiAttemptAt = 0;
uint32_t wifiAttemptStartedAt = 0;
uint32_t lastMqttAttemptAt = 0;
uint32_t lastBackendSuccessAt = 0;
uint32_t restartAt = 0;
String lastDecision = "TUTUP";
String lastBackendMessage = "Belum ada pengiriman.";

// ========================= Utility =========================

String htmlEscape(const String &value) {
  String result = value;
  result.replace("&", "&amp;");
  result.replace("<", "&lt;");
  result.replace(">", "&gt;");
  result.replace("\"", "&quot;");
  result.replace("'", "&#39;");
  return result;
}

void updateLed() {
  ledOn = servoOpenA || servoOpenB;
  digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
}

void setVentState(bool wadahA, bool shouldOpen, const char *reason) {
  if (wadahA) {
    servoOpenA = shouldOpen;
    ventServoA.write(shouldOpen ? SERVO_OPEN_ANGLE : SERVO_CLOSED_ANGLE);
  } else {
    servoOpenB = shouldOpen;
    ventServoB.write(shouldOpen ? SERVO_OPEN_ANGLE : SERVO_CLOSED_ANGLE);
  }
  updateLed();
  lastDecision = shouldOpen ? "BUKA" : "TUTUP";
  lastBackendMessage = reason;
}

void closeAllVents(const char *reason) {
  servoOpenA = false;
  servoOpenB = false;
  ventServoA.write(SERVO_CLOSED_ANGLE);
  ventServoB.write(SERVO_CLOSED_ANGLE);
  updateLed();
  lastDecision = "TUTUP";
  lastBackendMessage = reason;
}

void saveConfig() {
  config.magic = CONFIG_MAGIC;
  EEPROM.put(0, config);
  EEPROM.commit();
}

void clearConfig() {
  DeviceConfig blank{};
  blank.magic = 0;
  EEPROM.put(0, blank);
  EEPROM.commit();
  config = blank;
}

bool loadConfig() {
  EEPROM.begin(EEPROM_BYTES);
  EEPROM.get(0, config);
  config.ssid[sizeof(config.ssid) - 1] = '\0';
  config.password[sizeof(config.password) - 1] = '\0';
  config.brokerHost[sizeof(config.brokerHost) - 1] = '\0';
  config.mqttUsername[sizeof(config.mqttUsername) - 1] = '\0';
  config.mqttPassword[sizeof(config.mqttPassword) - 1] = '\0';
  config.telemetryTopic[sizeof(config.telemetryTopic) - 1] = '\0';
  config.decisionTopic[sizeof(config.decisionTopic) - 1] = '\0';
  return config.magic == CONFIG_MAGIC && strlen(config.ssid) > 0 && strlen(config.brokerHost) > 0 &&
         config.brokerPort > 0 && strlen(config.telemetryTopic) > 0 && strlen(config.decisionTopic) > 0;
}

String wifiStatusLabel() {
  if (WiFi.status() == WL_CONNECTED) {
    return String("Terhubung ke ") + WiFi.SSID() + " (" + WiFi.localIP().toString() + ")";
  }
  return "Belum terhubung ke Wi-Fi utama";
}

// ========================= Portal Wi-Fi =========================

void startAccessPoint() {
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP("LumbungSense-Setup", "lumbungsense");
  dnsServer.start(DNS_PORT, "*", WiFi.softAPIP());
  portalActive = true;
  Serial.print(F("Portal konfigurasi: http://"));
  Serial.println(WiFi.softAPIP());
}

String scanOptions() {
  String options = "<option value=''>Pilih jaringan Wi-Fi...</option>";
  int count = WiFi.scanNetworks(false, true);
  for (int i = 0; i < count; i++) {
    String ssid = WiFi.SSID(i);
    if (!ssid.length()) continue;
    String security = WiFi.encryptionType(i) == ENC_TYPE_NONE ? "terbuka" : "berpassword";
    options += "<option value='" + htmlEscape(ssid) + "'>";
    options += htmlEscape(ssid) + " (" + String(WiFi.RSSI(i)) + " dBm, " + security + ")";
    options += "</option>";
  }
  WiFi.scanDelete();
  return options;
}

void handlePortalRoot() {
  String html;
  html.reserve(7000);
  // Jangan membungkus raw string ini dengan F(...). Macro F() tidak dapat
  // memproses koma yang berada di dalam HTML pada sebagian Arduino Web Editor.
  html += R"HTML(<!doctype html><html lang='id'><head><meta charset='utf-8'>
<meta name='viewport' content='width=device-width,initial-scale=1'>
<title>LumbungSense Setup</title><style>
body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;padding:22px;background:#f5f2eb;color:#161815}
main{background:#fff;padding:22px;border-radius:18px;box-shadow:0 2px 12px #0001}h1{margin-top:0}
label{display:block;font-weight:700;font-size:14px;margin:16px 0 6px}input,select{box-sizing:border-box;width:100%;padding:12px;border:1px solid #d4cec0;border-radius:10px;background:#fbf9f5;font-size:15px}
button{border:0;border-radius:999px;padding:12px 18px;margin-top:18px;background:#161815;color:#fff;font-weight:700;cursor:pointer}.secondary{background:#fff;color:#161815;border:1px solid #d4cec0}
.note{background:#fff9ee;padding:12px;border-radius:12px;font-size:13px;line-height:1.5}.status{font-size:13px;color:#555852;line-height:1.6}small{color:#555852}
</style></head><body><main><h1>LumbungSense · Wi-Fi Setup</h1>
<p class='note'><b>Mode AP + Client:</b> ESP8266 memancarkan portal ini sambil mencoba terhubung ke Wi-Fi utama. Ini adalah portal provisioning, bukan repeater/NAT internet.</p>
)HTML";
  html += "<p class='status'><b>AP lokal:</b> LumbungSense-Setup · kata sandi: lumbungsense<br><b>Status:</b> " + htmlEscape(wifiStatusLabel()) + "<br><b>IP ESP8266:</b> " + WiFi.localIP().toString() + "</p>";
  html += R"HTML(<form method='post' action='/save'>
<label for='ssid'>Jaringan Wi-Fi utama</label><select id='ssid' name='ssid' required>)HTML";
  html += scanOptions();
  html += R"HTML(</select><small>Jika SSID tidak muncul, dekatkan ESP8266 lalu muat ulang halaman.</small>
<label for='password'>Password Wi-Fi</label><input id='password' name='password' type='password' autocomplete='off' placeholder='Kosongkan untuk jaringan terbuka'>
<label for='broker'>Host broker EMQX</label><input id='broker' name='broker' type='text' required value=')HTML";
  html += htmlEscape(String(config.brokerHost[0] ? config.brokerHost : "broker.emqx.io"));
  html += R"HTML(' placeholder='broker.emqx.io'>
<label for='port'>Port MQTT TCP</label><input id='port' name='port' type='number' min='1' max='65535' required value=')HTML";
  html += String(config.brokerPort ? config.brokerPort : 1883);
  html += R"HTML('>
<label for='mqtt_user'>Username MQTT (opsional)</label><input id='mqtt_user' name='mqtt_user' type='text' value=')HTML";
  html += htmlEscape(String(config.mqttUsername));
  html += R"HTML('>
<label for='mqtt_pass'>Password MQTT (opsional)</label><input id='mqtt_pass' name='mqtt_pass' type='password' value=')HTML";
  html += htmlEscape(String(config.mqttPassword));
  html += R"HTML('>
<label for='telemetry_topic'>Topic telemetri</label><input id='telemetry_topic' name='telemetry_topic' type='text' required value=')HTML";
  html += htmlEscape(String(config.telemetryTopic[0] ? config.telemetryTopic : "lumbungsense/telemetry"));
  html += R"HTML('>
<label for='decision_topic'>Topic keputusan servo</label><input id='decision_topic' name='decision_topic' type='text' required value=')HTML";
  html += htmlEscape(String(config.decisionTopic[0] ? config.decisionTopic : "lumbungsense/decision"));
  html += R"HTML('><small>Samakan host, port, username, password, dan kedua topic dengan Dashboard → Pengaturan → MQTT.</small>
<button type='submit'>Simpan &amp; Hubungkan</button></form>
<form method='post' action='/reset'><button class='secondary' type='submit'>Hapus konfigurasi tersimpan</button></form>
<p class='status'><b>Keputusan terakhir:</b> )HTML";
  html += htmlEscape(lastDecision) + " · " + htmlEscape(lastBackendMessage);
  html += R"HTML(</p><p><a href='/'>Pindai ulang jaringan Wi-Fi</a></p></main></body></html>)HTML";
  webServer.send(200, "text/html; charset=utf-8", html);
}

void handleSaveConfig() {
  String ssid = webServer.arg("ssid");
  String password = webServer.arg("password");
  String broker = webServer.arg("broker");
  String port = webServer.arg("port");
  String mqttUser = webServer.arg("mqtt_user");
  String mqttPass = webServer.arg("mqtt_pass");
  String telemetryTopic = webServer.arg("telemetry_topic");
  String decisionTopic = webServer.arg("decision_topic");
  ssid.trim();
  password.trim();
  broker.trim();
  port.trim();
  mqttUser.trim();
  mqttPass.trim();
  telemetryTopic.trim();
  decisionTopic.trim();

  uint32_t brokerPort = port.toInt();

  if (!ssid.length() || !broker.length() || brokerPort < 1 || brokerPort > 65535 ||
      !telemetryTopic.length() || !decisionTopic.length()) {
    webServer.send(400, "text/plain; charset=utf-8", "SSID, broker, port, dan topic MQTT wajib diisi.");
    return;
  }

  memset(&config, 0, sizeof(config));
  config.magic = CONFIG_MAGIC;
  ssid.toCharArray(config.ssid, sizeof(config.ssid));
  password.toCharArray(config.password, sizeof(config.password));
  broker.toCharArray(config.brokerHost, sizeof(config.brokerHost));
  config.brokerPort = (uint16_t)brokerPort;
  mqttUser.toCharArray(config.mqttUsername, sizeof(config.mqttUsername));
  mqttPass.toCharArray(config.mqttPassword, sizeof(config.mqttPassword));
  telemetryTopic.toCharArray(config.telemetryTopic, sizeof(config.telemetryTopic));
  decisionTopic.toCharArray(config.decisionTopic, sizeof(config.decisionTopic));
  saveConfig();

  webServer.send(200, "text/html; charset=utf-8",
                 "<meta name='viewport' content='width=device-width'><h2>Konfigurasi tersimpan.</h2>"
                 "<p>ESP8266 akan mencoba terhubung ke Wi-Fi utama dan broker MQTT. Portal tetap dapat dibuka untuk konfigurasi ulang.</p>");
  restartAt = millis() + 1200;
}

void handleResetConfig() {
  clearConfig();
  closeAllVents("Konfigurasi Wi-Fi dihapus; mode setup aktif.");
  webServer.send(200, "text/html; charset=utf-8",
                 "<meta name='viewport' content='width=device-width'><h2>Konfigurasi dihapus.</h2>"
                 "<p>Muat ulang halaman untuk memilih Wi-Fi lagi.</p>");
  restartAt = millis() + 1200;
}

void handlePortalNotFound() {
  webServer.sendHeader("Location", "/", true);
  webServer.send(302, "text/plain", "Membuka portal konfigurasi...");
}

void setupPortalRoutes() {
  webServer.on("/", HTTP_GET, handlePortalRoot);
  webServer.on("/save", HTTP_POST, handleSaveConfig);
  webServer.on("/reset", HTTP_POST, handleResetConfig);
  webServer.onNotFound(handlePortalNotFound);
  webServer.begin();
}

// ========================= Wi-Fi station =========================

void beginStationConnection() {
  if (!strlen(config.ssid)) return;
  WiFi.begin(config.ssid, config.password);
  wifiAttemptStartedAt = millis();
  lastWiFiAttemptAt = millis();
  Serial.print(F("Menghubungkan ke Wi-Fi: "));
  Serial.println(config.ssid);
}

void maintainWiFi() {
  if (!strlen(config.ssid)) return;
  if (WiFi.status() == WL_CONNECTED) return;

  const uint32_t now = millis();
  if (wifiAttemptStartedAt && now - wifiAttemptStartedAt < WIFI_CONNECT_TIMEOUT_MS) return;
  if (now - lastWiFiAttemptAt < WIFI_RETRY_INTERVAL_MS) return;
  beginStationConnection();
}

// ========================= Telemetry & backend command =========================

String jsonStringField(const String &json, const char *key, const String &fallback) {
  String marker = String("\"") + key + "\"";
  int keyAt = json.indexOf(marker);
  if (keyAt < 0) return fallback;

  int colonAt = json.indexOf(':', keyAt + marker.length());
  if (colonAt < 0) return fallback;
  int valueAt = colonAt + 1;
  while (valueAt < (int)json.length() && isspace(json[valueAt])) valueAt++;
  if (valueAt >= (int)json.length() || json[valueAt] != '"') return fallback;

  valueAt++;
  String value;
  bool escaped = false;
  for (int i = valueAt; i < (int)json.length(); i++) {
    char ch = json[i];
    if (escaped) {
      value += ch;
      escaped = false;
    } else if (ch == '\\') {
      escaped = true;
    } else if (ch == '"') {
      return value;
    } else {
      value += ch;
    }
  }
  return fallback;
}

bool jsonBoolField(const String &json, const char *key, bool fallback) {
  String marker = String("\"") + key + "\"";
  int keyAt = json.indexOf(marker);
  if (keyAt < 0) return fallback;
  int colonAt = json.indexOf(':', keyAt + marker.length());
  if (colonAt < 0) return fallback;
  String value = json.substring(colonAt + 1, colonAt + 8);
  value.trim();
  if (value.startsWith("true")) return true;
  if (value.startsWith("false")) return false;
  return fallback;
}

void applyBackendDecision(const String &body) {
  String target = jsonStringField(body, "wadah", "B");
  bool wadahA = target.equalsIgnoreCase("A");
  String status = jsonStringField(body, "status", "TUTUP");
  bool shouldOpen = status.equalsIgnoreCase("BUKA") || jsonBoolField(body, "servoOpen", false);
  String reason = jsonStringField(body, "alasan", "Keputusan backend diterima.");

  setVentState(wadahA, shouldOpen, reason.c_str());
  lastDecision = shouldOpen ? "BUKA" : "TUTUP";
  hasBackendDecision = true;
  lastBackendSuccessAt = millis();
}

void mqttCallback(char *topic, byte *payload, unsigned int length) {
  if (String(topic) != String(config.decisionTopic)) return;

  String body;
  body.reserve(length + 1);
  for (unsigned int i = 0; i < length; i++) body += (char)payload[i];
  if (body.indexOf("\"status\"") < 0) {
    lastBackendMessage = "Payload keputusan MQTT tidak valid.";
    return;
  }
  applyBackendDecision(body);
  Serial.print(F("Keputusan MQTT diterima: "));
  Serial.println(lastDecision);
}

void maintainMqtt() {
  if (WiFi.status() != WL_CONNECTED || !strlen(config.brokerHost)) return;
  if (mqttClient.connected()) return;

  uint32_t now = millis();
  if (now - lastMqttAttemptAt < MQTT_RETRY_INTERVAL_MS) return;
  lastMqttAttemptAt = now;
  mqttClient.setServer(config.brokerHost, config.brokerPort);

  String clientId = String("lumbungsense-") + String(ESP.getChipId(), HEX);
  bool connected = false;
  if (strlen(config.mqttUsername)) {
    connected = mqttClient.connect(clientId.c_str(), config.mqttUsername, config.mqttPassword);
  } else {
    connected = mqttClient.connect(clientId.c_str());
  }

  if (connected) {
    mqttClient.subscribe(config.decisionTopic, 1);
    lastBackendMessage = "Terhubung ke broker MQTT.";
    Serial.print(F("MQTT terhubung ke "));
    Serial.print(config.brokerHost);
    Serial.print(F(":"));
    Serial.println(config.brokerPort);
  } else {
    lastBackendMessage = "MQTT gagal terhubung, kode " + String(mqttClient.state());
    Serial.print(F("MQTT gagal, kode: "));
    Serial.println(mqttClient.state());
  }
}

void sendTelemetry() {
  if (WiFi.status() != WL_CONNECTED || !mqttClient.connected()) return;

  float tempA = dhtA.readTemperature() + TEMP_OFFSET_A;
  float rhA = dhtA.readHumidity() + RH_OFFSET_A;
  float tempB = dhtB.readTemperature() + TEMP_OFFSET_B;
  float rhB = dhtB.readHumidity() + RH_OFFSET_B;
  if (isnan(tempA) || isnan(rhA) || isnan(tempB) || isnan(rhB)) {
    lastBackendMessage = "Pembacaan DHT22 tidak valid; data tidak dikirim.";
    Serial.println(F("Pembacaan DHT22 tidak valid."));
    return;
  }

  String payload = "{\"suhu_A\":" + String(tempA, 1) +
                   ",\"rh_A\":" + String(rhA, 1) +
                   ",\"suhu_B\":" + String(tempB, 1) +
                   ",\"rh_B\":" + String(rhB, 1) +
                   ",\"status_LED\":" + String(ledOn ? 1 : 0) +
                   ",\"RSSI\":" + String(WiFi.RSSI()) +
                   ",\"uptime\":" + String(millis() / 1000UL) + "}";

  if (!mqttClient.publish(config.telemetryTopic, payload.c_str())) {
    lastBackendMessage = "Gagal publish telemetri MQTT.";
    return;
  }

  lastBackendMessage = "Telemetri MQTT terkirim.";
  Serial.printf("Telemetri terkirim | A %.1fC %.1f%% | B %.1fC %.1f%% | Keputusan %s\n",
                tempA, rhA, tempB, rhB, lastDecision.c_str());
}

void enforceFailsafe() {
  if (hasBackendDecision &&
      (!mqttClient.connected() || millis() - lastBackendSuccessAt > BACKEND_FAILSAFE_MS)) {
    closeAllVents("Fail-safe: broker/backend tidak merespons lebih dari 5 menit.");
    hasBackendDecision = false;
  }
}

// ========================= Arduino lifecycle =========================

void setup() {
  Serial.begin(115200);
  delay(100);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  dhtA.begin();
  dhtB.begin();
  ventServoA.attach(SERVO_A_PIN);
  ventServoB.attach(SERVO_B_PIN);
  closeAllVents("Boot aman: kedua servo berada pada posisi TUTUP.");
  mqttClient.setCallback(mqttCallback);

  bool saved = loadConfig();
  startAccessPoint();
  setupPortalRoutes();
  if (saved) beginStationConnection();
  Serial.println(F("LumbungSense siap. Buka http://192.168.4.1 untuk konfigurasi."));
}

void loop() {
  ESP.wdtFeed();
  dnsServer.processNextRequest();
  webServer.handleClient();

  if (restartAt && (int32_t)(millis() - restartAt) >= 0) {
    ESP.restart();
  }

  maintainWiFi();
  maintainMqtt();
  if (mqttClient.connected()) mqttClient.loop();
  enforceFailsafe();

  if (mqttClient.connected() && millis() - lastTelemetryAt >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryAt = millis();
    sendTelemetry();
  }
  delay(10);
}
