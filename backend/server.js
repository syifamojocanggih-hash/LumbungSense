import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import { createMqttBridge } from './mqttBridge.js';
import { attachWsBroker } from './wsBroker.js';
import { getDbInfo, initDb, loadDb, saveDb } from './db.js';
import { buildSystemPrompt, generateLlmReply, getLlmConfig } from './llmService.js';

const PORT = Number(process.env.PORT || 3010);
const BMKG_TTL_MS = 3 * 60 * 60 * 1000; // 3 jam

function getLocalIpAddress() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

function getDeviceStatus(db) {
  const latest = db.logs?.[db.logs.length - 1] || null;
  const sampleIntervalSec = Math.max(10, Number(db.config?.sampleIntervalSec || 30));
  const timeoutSec = Math.max(90, sampleIntervalSec * 3);
  const lastSeenMs = latest?.timestamp ? Date.parse(latest.timestamp) : NaN;
  const ageSec = Number.isFinite(lastSeenMs)
    ? Math.max(0, Math.round((Date.now() - lastSeenMs) / 1000))
    : null;
  const active = ageSec !== null && ageSec <= timeoutSec;

  return {
    active,
    state: active ? 'active' : 'inactive',
    lastSeenAt: Number.isFinite(lastSeenMs) ? new Date(lastSeenMs).toISOString() : null,
    ageSec,
    timeoutSec,
    sampleIntervalSec,
    source: 'telemetry',
  };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash).split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload terlalu besar.'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Format JSON tidak valid.'));
      }
    });
    req.on('error', reject);
  });
}

function authenticate(req, db) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !db.sessions[token]) return null;
  const userId = db.sessions[token];
  return db.users.find((u) => u.id === userId) || null;
}

const wilayahCache = new Map();

async function fetchWilayahList(urlPath) {
  if (wilayahCache.has(urlPath)) {
    return wilayahCache.get(urlPath);
  }
  const response = await fetch(`https://wilayah.id/api/${urlPath}`);
  if (!response.ok) {
    throw new Error(`Gagal mengambil data wilayah (${response.status}).`);
  }
  const json = await response.json();
  const list = Array.isArray(json?.data) ? json.data : [];
  wilayahCache.set(urlPath, list);
  return list;
}

function normalizeWilayahText(text, { stripPrefixes = true } = {}) {
  let out = String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (stripPrefixes) {
    out = out
      .replace(/\b(daerah istimewa|daerah khusus ibukota|dki|di)\b/g, ' ')
      .replace(/\b(provinsi|kabupaten|kab\.?|kota|administrasi|adm\.?|kecamatan|kec\.?|kelurahan|kel\.?|desa)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return out;
}

function compactWilayahText(text) {
  return normalizeWilayahText(text, { stripPrefixes: true }).replace(/[^a-z0-9]/g, '');
}

function findBestWilayahItem(items, candidates, { preferKota = false, preferKabupaten = false } = {}) {
  const validCandidates = [...new Set(candidates.map((c) => String(c || '').trim()).filter(Boolean))];
  if (validCandidates.length === 0 || !Array.isArray(items) || items.length === 0) return null;

  let bestItem = null;
  let bestScore = -1;

  for (const item of items) {
    const rawName = String(item.name || '');
    const lowerName = rawName.toLowerCase();
    const normName = normalizeWilayahText(rawName);
    const compName = compactWilayahText(rawName);

    for (let cIdx = 0; cIdx < validCandidates.length; cIdx++) {
      const cand = validCandidates[cIdx];
      const lowerCand = cand.toLowerCase();
      const normCand = normalizeWilayahText(cand);
      const compCand = compactWilayahText(cand);
      if (!compCand) continue;

      let score = 0;
      if (lowerName === lowerCand) score = 100;
      else if (normName === normCand) score = 90;
      else if (compName === compCand) score = 85;
      else if (compName.includes(compCand) || compCand.includes(compName)) score = 60;

      if (score === 0) continue;

      // Prioritaskan kandidat yang muncul lebih awal (lebih spesifik/sesuai level)
      score -= cIdx * 2;
      if (preferKota && lowerName.startsWith('kota')) score += 12;
      if (preferKabupaten && lowerName.startsWith('kabupaten')) score += 12;

      if (score > bestScore) {
        bestScore = score;
        bestItem = { ...item, matchedCandidate: cand };
      }
    }
  }

  return bestItem;
}

/**
 * Mengonversi koordinat GPS (lat, lon) menjadi kode wilayah BMKG adm4 via Nominatim + wilayah.id.
 */
async function resolveCoordinatesToAdm4(lat, lon) {
  const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=jsonv2&accept-language=id&addressdetails=1`;
  const geoRes = await fetch(nomUrl, {
    headers: { 'User-Agent': 'LumbungSense/1.0 (https://lumbungsense.local)' },
  });
  if (!geoRes.ok) {
    throw new Error(`Layanan geocoding mengembalikan HTTP ${geoRes.status}.`);
  }
  const geo = await geoRes.json();
  const addr = geo?.address;
  if (!addr) {
    throw new Error('Alamat tidak ditemukan untuk koordinat tersebut.');
  }
  if (addr.country_code && addr.country_code.toLowerCase() !== 'id') {
    throw new Error('Lokasi berada di luar Indonesia. Endpoint BMKG hanya mendukung wilayah Indonesia.');
  }

  const provinces = await fetchWilayahList('provinces.json');
  const provCandidates = [
    addr.state,
    addr.province,
    addr.region,
    addr.city,
    ...(addr['ISO3166-2-lvl4'] === 'ID-JK' ? ['DKI Jakarta'] : []),
  ];
  const province = findBestWilayahItem(provinces, provCandidates);
  if (!province) {
    throw new Error(`Provinsi tidak cocok untuk lokasi: ${addr.state || geo.display_name || '-'}`);
  }

  const regencies = await fetchWilayahList(`regencies/${province.code}.json`);
  const regCandidates = [
    addr.city,
    addr.county,
    addr.city_district,
    addr.town,
    addr.municipality,
    addr.regency,
    addr.state_district,
  ];
  const regency = findBestWilayahItem(regencies, regCandidates, {
    preferKota: Boolean(addr.city && !addr.county),
    preferKabupaten: Boolean(addr.county && !addr.city),
  });
  if (!regency) {
    throw new Error(`Kabupaten/Kota tidak ditemukan di ${province.name}.`);
  }

  const districts = await fetchWilayahList(`districts/${regency.code}.json`);
  const displayParts = String(geo.display_name || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !/^\d+$/.test(s) && !/^indonesia$/i.test(s));
  const areaCandidates = [
    addr.subdistrict,
    addr.district,
    addr.city_district,
    addr.village,
    addr.suburb,
    addr.town,
    addr.neighbourhood,
    addr.quarter,
    addr.hamlet,
    ...displayParts,
  ];
  const district = findBestWilayahItem(districts, areaCandidates) || districts[0];
  if (!district) {
    throw new Error(`Kecamatan tidak ditemukan di ${regency.name}.`);
  }

  const villages = await fetchWilayahList(`villages/${district.code}.json`);
  const villageCandidates = areaCandidates.filter(
    (c) => c && compactWilayahText(c) !== compactWilayahText(district.matchedCandidate || district.name)
  );
  const village = findBestWilayahItem(villages, villageCandidates) || villages[0];
  if (!village) {
    throw new Error(`Kelurahan/Desa tidak ditemukan di ${district.name}.`);
  }

  const adm4 = village.code;
  const locationLabel = `${village.name}, ${district.name}, ${regency.name}, ${province.name}`;
  const bmkgEndpoint = `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${adm4}`;

  return { adm4, locationLabel, bmkgEndpoint };
}

/**
 * Menarik prakiraan BMKG dari API resmi dan menyimpannya ke db.bmkg.
 */
async function fetchAndStoreBmkg(db, targetAdm4) {
  const adm4 = String(targetAdm4 || db.config.adm4 || '').trim();
  if (!adm4) {
    return { ok: false, error: 'Kode wilayah adm4 belum diisi.' };
  }

  const bmkgEndpoint = `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`;
  const response = await fetch(bmkgEndpoint);
  if (!response.ok) {
    return { ok: false, error: `API BMKG mengembalikan HTTP ${response.status}.` };
  }
  const json = await response.json();
  const flatSlots = json?.data?.[0]?.cuaca?.flat() || [];
  const firstEntry = flatSlots[0];
  if (!firstEntry) {
    return { ok: false, error: 'Slot prakiraan BMKG tidak ditemukan untuk kode ini.' };
  }

  const lok = json?.lokasi;
  const apiLocationLabel = lok
    ? [lok.desa, lok.kecamatan, lok.kotkab, lok.provinsi].filter(Boolean).join(', ')
    : '';
  const locationLabel = apiLocationLabel || db.config.locationLabel || adm4;

  const desc = String(firstEntry.weather_desc || 'Tidak diketahui');
  db.bmkg = {
    adm4,
    locationLabel,
    bmkgEndpoint,
    rhLuar: Number(firstEntry.hu),
    suhuLuar: Number(firstEntry.t),
    kondisi: desc,
    hujan: desc.toLowerCase().includes('hujan'),
    waktuSlot: firstEntry.local_datetime || 'Slot terdekat',
    slots: flatSlots.slice(0, 6).map((s) => ({
      waktuSlot: s.local_datetime || '',
      rhLuar: Number(s.hu),
      suhuLuar: Number(s.t),
      kondisi: String(s.weather_desc || ''),
    })),
    fetchedAt: Date.now(),
    isSample: false,
  };
  db.config.adm4 = adm4;
  db.config.locationLabel = locationLabel;
  db.config.bmkgEndpoint = bmkgEndpoint;
  return { ok: true, bmkg: db.bmkg };
}

/**
 * Menjaga kesegaran data BMKG otomatis (refresh jika belum ada, sampel, atau usia >= 3 jam).
 */
async function ensureFreshBmkg(db) {
  if (!db.config.adm4) return { refreshed: false, error: null };

  const ageMs = db.bmkg?.fetchedAt ? Date.now() - db.bmkg.fetchedAt : Infinity;
  const needsRefresh = !db.bmkg || db.bmkg.isSample || ageMs >= BMKG_TTL_MS || db.bmkg.adm4 !== db.config.adm4;
  if (!needsRefresh) return { refreshed: false, error: null };

  try {
    const result = await fetchAndStoreBmkg(db, db.config.adm4);
    return { refreshed: result.ok, error: result.ok ? null : result.error };
  } catch (err) {
    return { refreshed: false, error: err.message };
  }
}

function decorateBmkg(bmkg) {
  if (!bmkg) return null;
  const usiaMenit = bmkg.fetchedAt ? Math.max(0, Math.round((Date.now() - bmkg.fetchedAt) / 60000)) : null;
  return {
    ...bmkg,
    usiaMenit,
    isStale: usiaMenit !== null ? usiaMenit > 180 : true,
  };
}

/**
 * Logika Penentu Aksi (Rule-Based) Terpusat di Backend (Single Source of Truth)
 */
function evaluateDecision(db, { recordTransition = false } = {}) {
  const latest = db.logs.length > 0 ? db.logs[db.logs.length - 1] : null;
  const { rhAmbang, deltaMin } = db.config;
  const bmkg = db.bmkg;

  const manualB = db.manualOverride?.B || null;
  if (manualB?.status) {
    const status = manualB.status === 'BUKA' ? 'BUKA' : 'TUTUP';
    return {
      wadah: 'B',
      status,
      ledOn: status === 'BUKA',
      servoOpen: status === 'BUKA',
      command: status === 'BUKA' ? 'OPEN' : 'CLOSE',
      alasan: manualB.alasan || 'Override manual perangkat aktif.',
      rhB: latest ? Number(latest.rh_B) : null,
      rhAmbang,
      deltaMin,
      sampleIntervalSec: Number(db.config.sampleIntervalSec || 60),
      experimentHours: Number(db.config.experimentHours || 1),
      manualOverride: true,
      evaluatedAt: new Date().toISOString(),
    };
  }

  if (!latest) {
    return {
      wadah: 'B',
      status: 'TUTUP',
      ledOn: false,
      servoOpen: false,
      command: 'CLOSE',
      alasan: 'Belum ada data pembacaan sensor.',
      evaluatedAt: new Date().toISOString(),
    };
  }

  const rhB = Number(latest.rh_B);
  let status = 'TUTUP';
  let ledOn = false;
  let alasan = `RH dalam Wadah B ${rhB}% berada di bawah ambang ${rhAmbang}%.`;

  if (rhB > rhAmbang) {
    if (bmkg?.hujan) {
      alasan = `RH dalam ${rhB}% > ambang ${rhAmbang}%, tetapi BMKG menandai hujan sehingga wadah ditahan tertutup.`;
    } else if (bmkg && rhB - bmkg.rhLuar < deltaMin) {
      alasan = `RH dalam ${rhB}% > ambang ${rhAmbang}%, selisih terhadap RH luar (${bmkg.rhLuar}%) kurang dari ${deltaMin}%.`;
    } else {
      status = 'BUKA';
      ledOn = true;
      alasan = bmkg
        ? `RH dalam ${rhB}% > ambang ${rhAmbang}%, RH luar prakiraan ${bmkg.rhLuar}%, tidak ada hujan.`
        : `RH dalam ${rhB}% > ambang ${rhAmbang}% (kode adm4 belum disetel).`;
    }
  }

  if (recordTransition && !db.isSampleDataset && db.lastDecisionStatus !== status) {
    db.lastDecisionStatus = status;
    db.actions.unshift({
      id: Date.now(),
      waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
      timestamp: new Date().toISOString(),
      node: 'Wadah B',
      aksi: status,
      sumber: 'Saran Sistem',
      pencatat: 'Sistem Backend (Otomatis)',
      catatan: alasan,
    });
  } else if (db.lastDecisionStatus === null) {
    db.lastDecisionStatus = status;
  }

  return {
    status,
    ledOn,
    alasan,
    rhB,
    rhAmbang,
    deltaMin,
    wadah: 'B',
    servoOpen: status === 'BUKA',
    command: status === 'BUKA' ? 'OPEN' : 'CLOSE',
    sampleIntervalSec: Number(db.config.sampleIntervalSec || 60),
    experimentHours: Number(db.config.experimentHours || 1),
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Evaluasi & Pelatihan AI Ringan di Backend (OLS Linear Regression & Decision Tree Stump vs Baseline Naif)
 */
function evaluateAiModels(logs) {
  const validLogs = logs.filter(
    (r) =>
      Number.isFinite(Number(r.rh_B)) &&
      Number.isFinite(Number(r.suhu_B)) &&
      Number(r.rh_B) >= 0 &&
      Number(r.rh_B) <= 100
  );

  if (validLogs.length < 4) return null;

  const samples = [];
  for (let i = 1; i < validLogs.length; i++) {
    const prev = validLogs[i - 1];
    const curr = validLogs[i];
    samples.push({
      waktu: curr.timestamp,
      xRh: Number(prev.rh_B),
      y: Number(curr.rh_B),
    });
  }

  const n = samples.length;
  const meanX = samples.reduce((s, p) => s + p.xRh, 0) / n;
  const meanY = samples.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const s of samples) {
    num += (s.xRh - meanX) * (s.y - meanY);
    den += (s.xRh - meanX) ** 2;
  }
  const slope = den > 1e-6 ? num / den : 0.85;
  const intercept = meanY - slope * meanX;

  const sortedX = [...samples].map((s) => s.xRh).sort((a, b) => a - b);
  const splitRh = sortedX[Math.floor(sortedX.length / 2)];
  const lowGroup = samples.filter((s) => s.xRh <= splitRh);
  const highGroup = samples.filter((s) => s.xRh > splitRh);
  const meanLow = lowGroup.length ? lowGroup.reduce((s, p) => s + p.y, 0) / lowGroup.length : meanY;
  const meanHigh = highGroup.length ? highGroup.reduce((s, p) => s + p.y, 0) / highGroup.length : meanY;

  const errsNaive = [];
  const errsOls = [];
  const errsTree = [];
  const replayPoints = [];

  for (const s of samples) {
    const predNaive = s.xRh;
    const predOls = Number((slope * s.xRh + intercept).toFixed(2));
    const predTree = Number((s.xRh <= splitRh ? meanLow : meanHigh).toFixed(2));

    errsNaive.push(s.y - predNaive);
    errsOls.push(s.y - predOls);
    errsTree.push(s.y - predTree);

    replayPoints.push({ waktu: s.waktu, aktual: s.y, prediksi: predOls });
  }

  const metrics = (errs) => ({
    mae: `${(errs.reduce((a, e) => a + Math.abs(e), 0) / errs.length).toFixed(2)}%`,
    rmse: `${Math.sqrt(errs.reduce((a, e) => a + e * e, 0) / errs.length).toFixed(2)}%`,
  });

  const lastRh = Number(validLogs[validLogs.length - 1].rh_B);
  const stepPred = Number((slope * lastRh + intercept).toFixed(1));
  const delta60 = Math.max(-3, Math.min(3, stepPred - lastRh));

  const projection60m = [
    { label: 'Sekarang', rh: Number(lastRh.toFixed(1)) },
    { label: '+15 mnt', rh: Number((lastRh + delta60 * 0.25).toFixed(1)) },
    { label: '+30 mnt', rh: Number((lastRh + delta60 * 0.5).toFixed(1)) },
    { label: '+45 mnt', rh: Number((lastRh + delta60 * 0.75).toFixed(1)) },
    { label: '+60 mnt', rh: Number((lastRh + delta60).toFixed(1)) },
  ];

  return {
    sampleEvaluated: samples.length,
    trainedAt: new Date().toISOString(),
    olsParams: { slope: Number(slope.toFixed(4)), intercept: Number(intercept.toFixed(4)) },
    treeSplitRh: Number(splitRh.toFixed(1)),
    models: [
      { name: 'Baseline Naif (Persistence)', ...metrics(errsNaive) },
      { name: 'Regresi Linear (OLS)', ...metrics(errsOls) },
      { name: 'Pohon Keputusan (Decision Stump)', ...metrics(errsTree) },
    ],
    replayPoints,
    projection60m,
  };
}

/**
 * Menyimpan 1 pembacaan sensor (dipakai bersama oleh HTTP GET /api/log dan subscriber MQTT/EMQX).
 */
async function ingestSensorReading(db, raw) {
  const suhu_A = Number(raw.suhu_A ?? raw.suhuA);
  const rh_A = Number(raw.rh_A ?? raw.rhA);
  const suhu_B = Number(raw.suhu_B ?? raw.suhuB ?? 0);
  const rh_B = Number(raw.rh_B ?? raw.rhB ?? 0);
  const status_LED = Number(raw.status_LED ?? (raw.ledOn ? 1 : 0));
  const RSSI = Number(raw.RSSI ?? raw.rssi ?? 0);
  const uptime = Number(raw.uptime ?? raw.uptimeSec ?? 0);

  if (!Number.isFinite(suhu_A) || !Number.isFinite(rh_A)) {
    throw new Error('Parameter suhu_A dan rh_A harus berupa angka.');
  }

  const readings = [suhu_A, rh_A, suhu_B, rh_B];
  if (
    readings.some((value) => !Number.isFinite(value)) ||
    suhu_A < -40 || suhu_A > 80 || suhu_B < -40 || suhu_B > 80 ||
    rh_A < 0 || rh_A > 100 || rh_B < 0 || rh_B > 100
  ) {
    throw new Error('Nilai DHT22 di luar rentang fisik yang diizinkan.');
  }

  if (db.isSampleDataset) {
    db.logs = [];
    db.isSampleDataset = false;
    db.lastDecisionStatus = null;
  }

  await ensureFreshBmkg(db);

  const entry = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    suhu_A,
    rh_A,
    suhu_B,
    rh_B,
    status_LED,
    RSSI,
    uptime,
  };
  db.logs.push(entry);

  const decision = evaluateDecision(db, { recordTransition: true });
  await saveDb(db);
  mqttBridge?.publishDecision(decision);
  wsBroker?.broadcastDecision(decision);
  wsBroker?.broadcastDashboardUpdate({ entry, decision });
  return { entry, decision };
}

/**
 * Mendorong aksi/gangguan baru ke Google Apps Script (?mode=aksi) saat mode Apps Script aktif.
 */
async function pushActionToAppsScript(config, { wadah, tindakan, petugas, catatan }) {
  const targetUrl = String(config?.appsScriptUrl || '').trim();
  if (config?.connectionMode !== 'apps_script' || !targetUrl) {
    return false;
  }
  const sep = targetUrl.includes('?') ? '&' : '?';
  const qs = new URLSearchParams({
    mode: 'aksi',
    wadah: String(wadah || 'Wadah B'),
    tindakan: String(tindakan || 'BUKA'),
    petugas_jaga: String(petugas || 'Petugas'),
    catatan_gangguan: String(catatan || ''),
  });
  try {
    const res = await fetch(`${targetUrl}${sep}${qs.toString()}`);
    return res.ok;
  } catch {
    return false;
  }
}

let wsBroker = null;

const mqttBridge = createMqttBridge({
  onTelemetry: async (payload) => {
    const db = loadDb();
    return ingestSensorReading(db, payload);
  },
});

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    });
    return res.end();
  }

  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;
  const db = loadDb();

  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'lumbungsense-backend',
        database: getDbInfo(),
        localIp: getLocalIpAddress(),
        port: PORT,
        time: new Date().toISOString(),
      });
    }

    // AUTH: Register
    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readBody(req);
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (name.length < 2) return sendJson(res, 400, { error: 'Nama petugas minimal 2 karakter.' });
      if (!email.includes('@')) return sendJson(res, 400, { error: 'Format email tidak valid.' });
      if (password.length < 6) return sendJson(res, 400, { error: 'Kata sandi minimal 6 karakter.' });
      if (db.users.some((u) => u.email === email)) {
        return sendJson(res, 409, { error: 'Email sudah terdaftar. Silakan masuk.' });
      }

      const newUser = {
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash: hashPassword(password),
        role: 'Petugas Pemantauan',
        createdAt: new Date().toISOString(),
      };
      db.users.push(newUser);
      const token = crypto.randomBytes(32).toString('hex');
      db.sessions[token] = newUser.id;
      saveDb(db);

      return sendJson(res, 201, {
        token,
        user: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role },
      });
    }

    // AUTH: Login
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const matched = db.users.find((u) => u.email === email);
      if (!matched) {
        return sendJson(res, 401, { error: 'Email belum terdaftar. Silakan daftar terlebih dahulu.' });
      }
      if (!verifyPassword(password, matched.passwordHash)) {
        return sendJson(res, 401, { error: 'Kata sandi tidak sesuai.' });
      }

      const token = crypto.randomBytes(32).toString('hex');
      db.sessions[token] = matched.id;
      saveDb(db);

      return sendJson(res, 200, {
        token,
        user: { id: matched.id, name: matched.name, email: matched.email, role: matched.role },
      });
    }

    // AUTH: Demo Quick Login
    if (req.method === 'POST' && pathname === '/api/auth/demo') {
      let demo = db.users.find((u) => u.email === 'demo@lumbungsense.local');
      if (!demo) {
        demo = {
          id: crypto.randomUUID(),
          name: 'Petugas Demo',
          email: 'demo@lumbungsense.local',
          passwordHash: hashPassword('demo123456'),
          role: 'Petugas Pemantauan',
          createdAt: new Date().toISOString(),
        };
        db.users.push(demo);
      }
      const token = crypto.randomBytes(32).toString('hex');
      db.sessions[token] = demo.id;
      saveDb(db);

      return sendJson(res, 200, {
        token,
        user: { id: demo.id, name: demo.name, email: demo.email, role: demo.role },
      });
    }

    // AUTH: Logout
    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      const auth = req.headers.authorization || '';
      const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      if (token && db.sessions[token]) {
        delete db.sessions[token];
        saveDb(db);
      }
      return sendJson(res, 200, { ok: true });
    }

    // AUTH: Me
    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const user = authenticate(req, db);
      if (!user) return sendJson(res, 401, { error: 'Sesi tidak valid.' });
      return sendJson(res, 200, {
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      });
    }

    // TELEMETRY INGEST (HTTP GET dari NodeMCU ESP8266 -> mengembalikan keputusan BUKA/TUTUP & LED)
    if (req.method === 'GET' && pathname === '/api/log' && urlObj.searchParams.has('suhu_A')) {
      try {
        const result = await ingestSensorReading(db, {
          suhu_A: urlObj.searchParams.get('suhu_A'),
          rh_A: urlObj.searchParams.get('rh_A'),
          suhu_B: urlObj.searchParams.get('suhu_B'),
          rh_B: urlObj.searchParams.get('rh_B'),
          status_LED: urlObj.searchParams.get('status_LED'),
          RSSI: urlObj.searchParams.get('RSSI'),
          uptime: urlObj.searchParams.get('uptime'),
        });
        mqttBridge.publishDecision(result.decision);
        return sendJson(res, 201, { ok: true, ...result });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }

    // GEOLOCATION -> KODE WILAYAH ADM4 & ENDPOINT BMKG
    if (req.method === 'POST' && pathname === '/api/location/resolve') {
      const body = await readBody(req);
      const lat = Number(body.lat);
      const lon = Number(body.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        return sendJson(res, 400, { error: 'Koordinat lat dan lon tidak valid.' });
      }

      try {
        const resolved = await resolveCoordinatesToAdm4(lat, lon);
        db.config.adm4 = resolved.adm4;
        db.config.locationLabel = resolved.locationLabel;
        db.config.bmkgEndpoint = resolved.bmkgEndpoint;
        db.config.lastLat = Number(lat.toFixed(6));
        db.config.lastLon = Number(lon.toFixed(6));

        const bmkgRes = await fetchAndStoreBmkg(db, resolved.adm4);
        const decision = evaluateDecision(db, { recordTransition: false });
        saveDb(db);

        return sendJson(res, 200, {
          ok: true,
          adm4: db.config.adm4,
          locationLabel: db.config.locationLabel,
          bmkgEndpoint: db.config.bmkgEndpoint,
          lat: db.config.lastLat,
          lon: db.config.lastLon,
          bmkg: bmkgRes.ok ? decorateBmkg(bmkgRes.bmkg) : decorateBmkg(db.bmkg),
          bmkgError: bmkgRes.ok ? null : bmkgRes.error,
          decision,
        });
      } catch (err) {
        return sendJson(res, 422, { error: err.message });
      }
    }

    // Protected routes below
    const user = authenticate(req, db);
    if (!user) {
      return sendJson(res, 401, { error: 'Autentikasi diperlukan.' });
    }

    // DASHBOARD BUNDLE (auto-checks BMKG freshness + returns backend-evaluated decision & local IP)
    if (req.method === 'GET' && pathname === '/api/dashboard') {
      const bmkgCheck = await ensureFreshBmkg(db);
      const decision = evaluateDecision(db, { recordTransition: false });
      if (bmkgCheck.refreshed) saveDb(db);

      const localIp = getLocalIpAddress();
      return sendJson(res, 200, {
        config: db.config,
        database: getDbInfo(),
        deviceStatus: getDeviceStatus(db),
        localIngestUrl: `http://${localIp}:${PORT}/api/log`,
        mqttStatus: mqttBridge.getStatus(),
        wsStatus: wsBroker.getStatus(),
        logs: db.logs,
        isSampleDataset: Boolean(db.isSampleDataset),
        actions: db.actions,
        incidents: db.incidents,
        bmkg: decorateBmkg(db.bmkg),
        bmkgError: bmkgCheck.error,
        decision,
      });
    }

    // UPLOAD CSV / BULK REPLACE LOGS
    if (req.method === 'POST' && pathname === '/api/logs/import') {
      const body = await readBody(req);
      if (!Array.isArray(body.rows) || body.rows.length === 0) {
        return sendJson(res, 400, { error: 'Data baris tidak boleh kosong.' });
      }
      db.logs = body.rows.map((r, i) => ({
        id: i + 1,
        timestamp: r.rawTimestamp || r.timestamp || new Date().toISOString(),
        suhu_A: Number(r.suhuA ?? r.suhu_A),
        rh_A: Number(r.rhA ?? r.rh_A),
        suhu_B: Number(r.suhuB ?? r.suhu_B),
        rh_B: Number(r.rhB ?? r.rh_B),
        status_LED: r.ledOn ? 1 : Number(r.status_LED || 0),
        RSSI: r.rssi ?? r.RSSI ?? null,
        uptime: r.uptimeSec ?? r.uptime ?? null,
      }));
      db.isSampleDataset = false;
      db.lastDecisionStatus = null;
      const decision = evaluateDecision(db, { recordTransition: true });
      saveDb(db);
      return sendJson(res, 200, { ok: true, count: db.logs.length, decision });
    }

    // BMKG WEATHER PROXY (Manual Refresh)
    if (req.method === 'GET' && pathname === '/api/bmkg') {
      const adm4 = String(urlObj.searchParams.get('adm4') || db.config.adm4 || '').trim();
      const result = await fetchAndStoreBmkg(db, adm4);
      if (!result.ok) {
        return sendJson(res, 400, { error: result.error });
      }
      const decision = evaluateDecision(db, { recordTransition: false });
      saveDb(db);
      return sendJson(res, 200, { ok: true, bmkg: decorateBmkg(result.bmkg), decision });
    }

    // SYNC PENUH DARI GOOGLE APPS SCRIPT (log + bmkg + aksi)
    if (req.method === 'POST' && pathname === '/api/sync/apps-script') {
      const body = await readBody(req);
      const targetUrl = String(body.url || db.config.appsScriptUrl || '').trim();
      if (!targetUrl) {
        return sendJson(res, 400, { error: 'URL Google Apps Script belum diisi.' });
      }

      const sep = targetUrl.includes('?') ? '&' : '?';
      const resSync = await fetch(`${targetUrl}${sep}mode=read&limit=1000`);
      if (!resSync.ok) {
        return sendJson(res, 502, { error: `Apps Script mengembalikan HTTP ${resSync.status}.` });
      }
      const payload = await resSync.json();
      const rawLogs = Array.isArray(payload) ? payload : payload.log || payload.rows || [];
      const validLogs = Array.isArray(rawLogs)
        ? rawLogs.filter(
            (r) => Number.isFinite(Number(r.suhu_A)) && Number.isFinite(Number(r.rh_A))
          )
        : [];

      if (validLogs.length > 0) {
        db.logs = validLogs.map((r, i) => ({
          id: i + 1,
          timestamp: r.timestamp || new Date().toISOString(),
          suhu_A: Number(r.suhu_A),
          rh_A: Number(r.rh_A),
          suhu_B: Number(r.suhu_B || 0),
          rh_B: Number(r.rh_B || 0),
          status_LED: Number(r.status_LED || 0),
          RSSI: r.RSSI !== undefined && r.RSSI !== '' ? Number(r.RSSI) : null,
          uptime: r.uptime !== undefined && r.uptime !== '' ? Number(r.uptime) : null,
        }));
        db.isSampleDataset = false;
      }

      if (payload?.adm4 && !db.config.adm4) {
        db.config.adm4 = String(payload.adm4).trim();
      }

      // Sinkronkan sheet bmkg bila tersedia
      const rawBmkg = Array.isArray(payload?.bmkg) ? payload.bmkg : [];
      const validBmkg = rawBmkg.filter(
        (b) => Number.isFinite(Number(b.rh_bmkg)) && Number.isFinite(Number(b.suhu_bmkg))
      );
      if (validBmkg.length > 0) {
        const lastB = validBmkg[validBmkg.length - 1];
        const parsedTime = Date.parse(lastB.waktu_tarik);
        const bmkgAdm4 = String(payload?.adm4 || db.config.adm4 || 'Google Sheets').trim();
        db.bmkg = {
          adm4: bmkgAdm4,
          locationLabel: db.config.locationLabel || `Google Sheets (${bmkgAdm4})`,
          bmkgEndpoint: db.config.bmkgEndpoint || targetUrl,
          rhLuar: Number(lastB.rh_bmkg),
          suhuLuar: Number(lastB.suhu_bmkg),
          kondisi: String(lastB.kondisi_cuaca || ''),
          hujan: String(lastB.kondisi_cuaca || '').toLowerCase().includes('hujan'),
          waktuSlot: String(lastB.waktu_prakiraan || ''),
          slots: validBmkg.slice(-6).map((b) => ({
            waktuSlot: String(b.waktu_prakiraan || b.waktu_tarik || ''),
            rhLuar: Number(b.rh_bmkg),
            suhuLuar: Number(b.suhu_bmkg),
            kondisi: String(b.kondisi_cuaca || ''),
          })),
          fetchedAt: Number.isFinite(parsedTime) ? parsedTime : Date.now(),
          isSample: false,
        };
      }

      // Sinkronkan sheet aksi & gangguan bila tersedia
      const rawAksi = Array.isArray(payload?.aksi) ? payload.aksi : [];
      const validAksi = rawAksi.filter(
        (a) => a && (String(a.timestamp_aksi || '').trim() || String(a.tindakan || '').trim())
      );

      let syncedActionsCount = 0;
      let syncedIncidentsCount = 0;

      if (validAksi.length > 0) {
        const sheetActions = [];
        const sheetIncidents = [];

        validAksi.forEach((a, idx) => {
          const tsRaw = String(a.timestamp_aksi || '');
          const d = new Date(tsRaw);
          const waktu = !Number.isNaN(d.getTime())
            ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'
            : tsRaw;
          const tindakan = String(a.tindakan || 'BUKA').trim().toUpperCase();
          const catatan = String(a.catatan_gangguan || '').trim();

          if (tindakan === 'GANGGUAN') {
            if (catatan) {
              sheetIncidents.push({ id: idx + 1, waktu, timestamp: tsRaw, keterangan: catatan });
            }
            return;
          }

          sheetActions.push({
            id: idx + 1,
            waktu,
            timestamp: tsRaw,
            node: String(a.wadah || 'Wadah B'),
            aksi: tindakan,
            sumber: 'Google Sheets',
            pencatat: String(a.petugas_jaga || 'Petugas'),
            catatan: catatan || 'Tercatat di Google Sheets',
          });
        });

        const seenKeys = new Set(
          sheetActions.map((s) => `${s.timestamp}|${s.node}|${s.aksi}`)
        );
        const unpushedLocal = db.actions.filter(
          (l) => l.sumber !== 'Google Sheets' && !seenKeys.has(`${l.timestamp}|${l.node}|${l.aksi}`)
        );
        db.actions = [...unpushedLocal, ...sheetActions.reverse()];
        syncedActionsCount = sheetActions.length;

        if (sheetIncidents.length > 0) {
          const seenInc = new Set(sheetIncidents.map((i) => `${i.timestamp}|${i.keterangan}`));
          const localInc = db.incidents.filter((l) => !seenInc.has(`${l.timestamp || ''}|${l.keterangan}`));
          db.incidents = [...localInc, ...sheetIncidents.reverse()];
          syncedIncidentsCount = sheetIncidents.length;
        }
      }

      db.config.appsScriptUrl = targetUrl;
      db.config.connectionMode = 'apps_script';
      const decision = evaluateDecision(db, { recordTransition: true });
      saveDb(db);
      wsBroker?.broadcastDecision(decision);
      wsBroker?.broadcastDashboardUpdate({ entry: db.logs[db.logs.length - 1] || null, decision });

      return sendJson(res, 200, {
        ok: true,
        count: db.logs.length,
        bmkgCount: validBmkg.length,
        aksiCount: syncedActionsCount,
        incidentCount: syncedIncidentsCount,
        bmkg: decorateBmkg(db.bmkg),
        actions: db.actions,
        incidents: db.incidents,
        decision,
      });
    }

    // AI MODEL EVALUATION & FORECAST
    if (req.method === 'GET' && pathname === '/api/ai/evaluate') {
      const evaluation = evaluateAiModels(db.logs);
      if (!evaluation) {
        return sendJson(res, 400, { error: 'Minimal 4 titik data dibutuhkan untuk evaluasi AI.' });
      }
      return sendJson(res, 200, { ok: true, evaluation });
    }

    // LLM ASSISTANT STATUS (tanpa mengekspos API key)
    if (req.method === 'GET' && pathname === '/api/llm/status') {
      const cfg = await getLlmConfig();
      return sendJson(res, 200, {
        ok: true,
        ready: cfg.ready,
        provider: cfg.provider,
        label: cfg.label,
        model: cfg.model,
        isForeignHint: Boolean(cfg.isForeignHint),
      });
    }

    // LLM RINGKASAN ANALISIS OTOMATIS
    if (req.method === 'POST' && pathname === '/api/llm/analyze') {
      const decision = evaluateDecision(db, { recordTransition: false });
      const evaluation = evaluateAiModels(db.logs);
      const bmkg = decorateBmkg(db.bmkg);
      const systemPrompt = buildSystemPrompt({ db, decision, evaluation, bmkg });
      try {
        const result = await generateLlmReply({
          systemPrompt,
          messages: [
            {
              role: 'user',
              content:
                'Buat ringkasan analisis mikro-iklim Wadah A vs Wadah B saat ini dalam 3 bagian singkat: (1) Kondisi & Risiko Komoditas, (2) Rekomendasi Tindakan untuk Wadah B beserta alasannya, dan (3) Catatan Kualitas Data & Model ML.',
            },
          ],
        });
        return sendJson(res, 200, { ok: true, ...result });
      } catch (err) {
        return sendJson(res, 503, { error: err.message });
      }
    }

    // LLM CHAT TANYA-JAWAB TERGROUNDING DATA AKTUAL
    if (req.method === 'POST' && pathname === '/api/llm/chat') {
      const body = await readBody(req);
      const message = String(body.message || '').trim();
      if (!message) {
        return sendJson(res, 400, { error: 'Pertanyaan tidak boleh kosong.' });
      }
      const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
      const history = rawHistory
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && String(h.content || '').trim())
        .map((h) => ({ role: h.role, content: String(h.content).slice(0, 1200) }));

      const decision = evaluateDecision(db, { recordTransition: false });
      const evaluation = evaluateAiModels(db.logs);
      const bmkg = decorateBmkg(db.bmkg);
      const systemPrompt = buildSystemPrompt({ db, decision, evaluation, bmkg });

      try {
        const result = await generateLlmReply({
          systemPrompt,
          messages: [...history, { role: 'user', content: message.slice(0, 1200) }],
        });
        return sendJson(res, 200, { ok: true, ...result });
      } catch (err) {
        return sendJson(res, 503, { error: err.message });
      }
    }

    // LOG AKSI MANUAL
    if (req.method === 'POST' && pathname === '/api/aksi') {
      const body = await readBody(req);
      const entry = {
        id: Date.now(),
        waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
        timestamp: new Date().toISOString(),
        node: String(body.node || 'Wadah B'),
        aksi: String(body.aksi || 'BUKA'),
        sumber: 'Manual',
        pencatat: user.name,
        catatan: String(body.catatan || '').trim() || 'Dicatat petugas jaga',
      };
      db.actions.unshift(entry);
      saveDb(db);
      const sheetSynced = await pushActionToAppsScript(db.config, {
        wadah: entry.node,
        tindakan: entry.aksi,
        petugas: entry.pencatat,
        catatan: entry.catatan,
      });
      return sendJson(res, 201, { ok: true, entry, sheetSynced });
    }

    // PERINTAH DARURAT SERVO (publish retained MQTT command ke ESP8266)
    if (req.method === 'POST' && pathname === '/api/device/command') {
      const body = await readBody(req);
      const command = String(body.command || '').trim().toUpperCase();
      const wadah = String(body.wadah || 'B').trim().toUpperCase();
      if (!['OPEN', 'CLOSE'].includes(command)) {
        return sendJson(res, 400, { error: 'Perintah perangkat harus OPEN atau CLOSE.' });
      }
      if (!['A', 'B'].includes(wadah)) {
        return sendJson(res, 400, { error: 'Wadah perangkat harus A atau B.' });
      }

      const status = command === 'OPEN' ? 'BUKA' : 'TUTUP';
      const latest = db.logs[db.logs.length - 1] || {};
      const decision = {
        wadah,
        status,
        ledOn: command === 'OPEN',
        servoOpen: command === 'OPEN',
        command,
        alasan: command === 'OPEN'
          ? `Perintah BUKA DARURAT Lumbung ${wadah} dari ${user.name}.`
          : `Perintah TUTUP Lumbung ${wadah} dari ${user.name}.`,
        rhB: Number.isFinite(Number(latest.rh_B)) ? Number(latest.rh_B) : null,
        rhAmbang: db.config.rhAmbang,
        deltaMin: db.config.deltaMin,
        sampleIntervalSec: Number(db.config.sampleIntervalSec || 60),
      experimentHours: Number(db.config.experimentHours || 1),
        manualOverride: command === 'OPEN',
        evaluatedAt: new Date().toISOString(),
      };

      const published = mqttBridge.publishDecision(decision);
      if (!published) {
        return sendJson(res, 503, {
          error: 'Perintah belum terkirim. MQTT broker belum terhubung atau mode MQTT belum aktif.',
          mqttStatus: mqttBridge.getStatus(),
        });
      }

      const entry = {
        id: Date.now(),
        waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
        timestamp: new Date().toISOString(),
        node: `Wadah ${wadah}`,
        aksi: status,
        sumber: 'Darurat Dashboard',
        pencatat: user.name,
        catatan: command === 'OPEN'
          ? `Servo Wadah ${wadah} dibuka melalui tombol darurat.`
          : `Servo Wadah ${wadah} ditutup kembali melalui dashboard.`,
      };
      db.actions.unshift(entry);
      if (!db.manualOverride || typeof db.manualOverride !== 'object' || Array.isArray(db.manualOverride)) {
        db.manualOverride = { A: null, B: null };
      }
      db.manualOverride[wadah] = command === 'OPEN'
        ? { status: 'BUKA', alasan: `Override BUKA DARURAT Wadah ${wadah} oleh ${user.name}.` }
        : null;
      if (wadah === 'B') db.lastDecisionStatus = status;
      await saveDb(db);
      const sheetSynced = await pushActionToAppsScript(db.config, {
        wadah: entry.node,
        tindakan: entry.aksi,
        petugas: entry.pencatat,
        catatan: entry.catatan,
      });
      wsBroker.broadcastDecision(decision);
      return sendJson(res, 200, {
        ok: true,
        decision,
        entry,
        sheetSynced,
        mqttStatus: mqttBridge.getStatus(),
      });
    }

    // LOG GANGGUAN OPERASIONAL
    if (req.method === 'POST' && pathname === '/api/incidents') {
      const body = await readBody(req);
      const keterangan = String(body.keterangan || '').trim();
      if (!keterangan) return sendJson(res, 400, { error: 'Keterangan gangguan tidak boleh kosong.' });

      const entry = {
        id: Date.now(),
        waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
        timestamp: new Date().toISOString(),
        keterangan,
      };
      db.incidents.unshift(entry);
      saveDb(db);
      const sheetSynced = await pushActionToAppsScript(db.config, {
        wadah: 'Sistem',
        tindakan: 'GANGGUAN',
        petugas: user.name,
        catatan: keterangan,
      });
      return sendJson(res, 201, { ok: true, entry, sheetSynced });
    }

    // MQTT TEST PUBLISH (Menguji round-trip publish -> subscribe lewat broker aktif)
    if (req.method === 'POST' && pathname === '/api/mqtt/test') {
      const latest = db.logs[db.logs.length - 1] || {
        suhu_A: 29.2,
        rh_A: 72.1,
        suhu_B: 28.8,
        rh_B: 71.4,
        status_LED: 1,
        RSSI: -61,
        uptime: 1200,
      };
      try {
        await mqttBridge.publishTestTelemetry({
          suhu_A: Number(latest.suhu_A),
          rh_A: Number(latest.rh_A),
          suhu_B: Number(latest.suhu_B),
          rh_B: Number(latest.rh_B),
          status_LED: Number(latest.status_LED || 0),
          RSSI: Number(latest.RSSI ?? -61),
          uptime: Number((latest.uptime || 0) + 60),
        });
        await new Promise((r) => setTimeout(r, 400));
        return sendJson(res, 200, { ok: true, mqttStatus: mqttBridge.getStatus() });
      } catch (err) {
        return sendJson(res, 400, { error: err.message, mqttStatus: mqttBridge.getStatus() });
      }
    }

    // CONFIG UPDATE
    if (req.method === 'PUT' && pathname === '/api/config') {
      const body = await readBody(req);
      const allowedModes = ['local', 'mqtt', 'apps_script'];
      const nextMode = allowedModes.includes(body.connectionMode) ? body.connectionMode : db.config.connectionMode;
      db.config = {
        ...db.config,
        rhAmbang: Number(body.rhAmbang ?? db.config.rhAmbang),
        deltaMin: Number(body.deltaMin ?? db.config.deltaMin),
        sampleIntervalSec: Math.max(10, Math.min(600, Number(body.sampleIntervalSec ?? db.config.sampleIntervalSec ?? 60))),
        experimentHours: Math.max(1, Math.min(72, Number(body.experimentHours ?? db.config.experimentHours ?? 1))),
        adm4: String(body.adm4 ?? db.config.adm4).trim(),
        connectionMode: nextMode,
        appsScriptUrl: String(body.appsScriptUrl ?? db.config.appsScriptUrl).trim(),
        mqttBrokerUrl: String(body.mqttBrokerUrl ?? db.config.mqttBrokerUrl).trim(),
        mqttTelemetryTopic: String(body.mqttTelemetryTopic ?? db.config.mqttTelemetryTopic).trim(),
        mqttDecisionTopic: String(body.mqttDecisionTopic ?? db.config.mqttDecisionTopic).trim(),
        mqttUsername: String(body.mqttUsername ?? db.config.mqttUsername).trim(),
        mqttPassword: String(body.mqttPassword ?? db.config.mqttPassword),
      };
      await ensureFreshBmkg(db);
      const decision = evaluateDecision(db, { recordTransition: false });
      saveDb(db);
      mqttBridge.syncConfig(db.config);
      mqttBridge.publishDecision(decision);
      wsBroker.broadcastDecision(decision);
      return sendJson(res, 200, {
        ok: true,
        config: db.config,
        mqttStatus: mqttBridge.getStatus(),
        wsStatus: wsBroker.getStatus(),
        bmkg: decorateBmkg(db.bmkg),
        decision,
      });
    }

    // EXPORT CSV
    if (req.method === 'GET' && pathname === '/api/export/raw_log_48h.csv') {
      const header = 'timestamp,suhu_A,rh_A,suhu_B,rh_B,status_LED,RSSI,uptime';
      const lines = db.logs.map(
        (r) =>
          `${r.timestamp},${r.suhu_A},${r.rh_A},${r.suhu_B},${r.rh_B},${r.status_LED},${r.RSSI ?? ''},${r.uptime ?? ''}`
      );
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="raw_log_48h.csv"',
      });
      return res.end(`${header}\n${lines.join('\n')}`);
    }

    return sendJson(res, 404, { error: 'Endpoint tidak ditemukan.' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Terjadi kesalahan pada server.' });
  }
});

wsBroker = attachWsBroker({
  server,
  onTelemetry: async (payload) => {
    const db = loadDb();
    return ingestSensorReading(db, payload);
  },
  getLatestDecision: () => evaluateDecision(loadDb(), { recordTransition: false }),
  getLocalWsUrl: () => `ws://${getLocalIpAddress()}:${PORT}/ws/firmware`,
});

initDb()
  .then((initialDb) => {
    server.listen(PORT, '0.0.0.0', () => {
      const localIp = getLocalIpAddress();
      console.log(`[LumbungSense API] Berjalan di http://localhost:${PORT} (LAN: http://${localIp}:${PORT})`);
      console.log(`[LumbungSense WS]  Broker firmware siap di ws://${localIp}:${PORT}/ws/firmware`);
      mqttBridge.syncConfig(initialDb.config);
    });
  })
  .catch((err) => {
    console.error('[LumbungSense] Gagal menginisialisasi database:', err);
    process.exit(1);
  });
