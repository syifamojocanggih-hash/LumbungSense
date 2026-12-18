/**
 * LumbungSense - Google Apps Script Backend
 *
 * Sheet yang dibutuhkan (jalankan fungsi setupSheets() sekali untuk membuat otomatis):
 * 1. log  : timestamp, suhu_A, rh_A, suhu_B, rh_B, status_LED, RSSI, uptime
 * 2. bmkg : waktu_tarik, waktu_prakiraan, suhu_bmkg, rh_bmkg, kondisi_cuaca
 * 3. aksi : timestamp_aksi, wadah, tindakan, petugas_jaga, catatan_gangguan
 *
 * Cara Deploy sebagai Web App:
 * Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone
 */

var BMKG_ADM4_CODE = '32.73.01.1001'; // Ganti dengan kode wilayah tingkat IV (kelurahan/desa) eksperimen

function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var specs = {
    log: ['timestamp', 'suhu_A', 'rh_A', 'suhu_B', 'rh_B', 'status_LED', 'RSSI', 'uptime'],
    bmkg: ['waktu_tarik', 'waktu_prakiraan', 'suhu_bmkg', 'rh_bmkg', 'kondisi_cuaca'],
    aksi: ['timestamp_aksi', 'wadah', 'tindakan', 'petugas_jaga', 'catatan_gangguan'],
  };

  Object.keys(specs).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(specs[name]);
    }
  });
}

function doGet(e) {
  var params = (e && e.parameter) || {};
  var mode = params.mode || '';
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // Mode 1: Membaca data JSON untuk Web Dashboard (?mode=read)
  if (mode === 'read') {
    var limit = Math.min(Number(params.limit || 200), 1000);
    return jsonOutput({
      ok: true,
      adm4: BMKG_ADM4_CODE,
      log: readSheetRows_(ss.getSheetByName('log'), limit),
      bmkg: readSheetRows_(ss.getSheetByName('bmkg'), 20),
      aksi: readSheetRows_(ss.getSheetByName('aksi'), 200),
    });
  }

  // Mode 2: Mencatat aksi buka/tutup wadah (?mode=aksi&wadah=Wadah+B&tindakan=BUKA&...)
  if (mode === 'aksi') {
    var aksiSheet = ss.getSheetByName('aksi');
    if (!aksiSheet) {
      setupSheets();
      aksiSheet = ss.getSheetByName('aksi');
    }
    var tsAksi = new Date().toISOString();
    aksiSheet.appendRow([
      tsAksi,
      params.wadah || 'Wadah B',
      params.tindakan || 'BUKA',
      params.petugas_jaga || 'Petugas',
      params.catatan_gangguan || '',
    ]);
    return jsonOutput({ ok: true, saved: 'aksi', timestamp: tsAksi });
  }

  // Mode Default: Webhook penerima data dari NodeMCU ESP8266 ke sheet 'log'
  if (params.suhu_A !== undefined && params.rh_A !== undefined) {
    var logSheet = ss.getSheetByName('log');
    if (!logSheet) {
      setupSheets();
      logSheet = ss.getSheetByName('log');
    }
    var now = new Date().toISOString();
    logSheet.appendRow([
      now,
      Number(params.suhu_A),
      Number(params.rh_A),
      Number(params.suhu_B || 0),
      Number(params.rh_B || 0),
      Number(params.status_LED || 0),
      Number(params.RSSI || 0),
      Number(params.uptime || 0),
    ]);
    return jsonOutput({ ok: true, saved: 'log', timestamp: now });
  }

  return jsonOutput({
    ok: true,
    message: 'LumbungSense Apps Script aktif. Gunakan parameter sensor atau ?mode=read.',
  });
}

/**
 * Hubungkan fungsi ini ke Time-driven Trigger setiap 3 jam di Apps Script.
 */
function fetchBMKG() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var bmkgSheet = ss.getSheetByName('bmkg');
  if (!bmkgSheet) {
    setupSheets();
    bmkgSheet = ss.getSheetByName('bmkg');
  }

  var url = 'https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=' + encodeURIComponent(BMKG_ADM4_CODE);
  var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) {
    throw new Error('Gagal mengambil data BMKG: HTTP ' + response.getResponseCode());
  }

  var data = JSON.parse(response.getContentText());
  var cuacaList = data && data.data && data.data[0] && data.data[0].cuaca;
  if (!cuacaList || !cuacaList.length) {
    throw new Error('Struktur JSON BMKG tidak berisi slot cuaca.');
  }

  var slot = cuacaList[0][0];
  if (!slot) return;

  bmkgSheet.appendRow([
    new Date().toISOString(),
    slot.local_datetime || slot.utc_datetime || '',
    Number(slot.t),
    Number(slot.hu),
    slot.weather_desc || '',
  ]);
}

function readSheetRows_(sheet, limit) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  var values = sheet.getDataRange().getValues();
  var headers = values[0];
  var rows = values.slice(1);
  if (limit && rows.length > limit) {
    rows = rows.slice(rows.length - limit);
  }
  return rows.map(function (row) {
    var obj = {};
    headers.forEach(function (h, idx) {
      obj[String(h)] = row[idx];
    });
    return obj;
  });
}

function jsonOutput(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
