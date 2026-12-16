import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT || 3001);

const DEFAULT_DB = {
  users: [],
  sessions: {},
  config: {
    rhAmbang: 70,
    deltaMin: 4,
    adm4: '32.73.01.1001',
    appsScriptUrl: '',
  },
  logs: [
    { id: 1, timestamp: '2026-12-16T08:00:00.000Z', suhu_A: 27.8, rh_A: 66.2, suhu_B: 27.7, rh_B: 66.0, status_LED: 0, RSSI: -62, uptime: 3600 },
    { id: 2, timestamp: '2026-12-16T10:00:00.000Z', suhu_A: 28.6, rh_A: 68.5, suhu_B: 28.4, rh_B: 67.1, status_LED: 0, RSSI: -61, uptime: 10800 },
    { id: 3, timestamp: '2026-12-16T12:00:00.000Z', suhu_A: 30.1, rh_A: 71.4, suhu_B: 29.7, rh_B: 70.8, status_LED: 1, RSSI: -63, uptime: 18000 },
    { id: 4, timestamp: '2026-12-16T14:00:00.000Z', suhu_A: 30.8, rh_A: 73.2, suhu_B: 29.3, rh_B: 67.4, status_LED: 0, RSSI: -60, uptime: 25200 },
    { id: 5, timestamp: '2026-12-16T16:00:00.000Z', suhu_A: 29.9, rh_A: 72.0, suhu_B: 29.0, rh_B: 66.8, status_LED: 0, RSSI: -62, uptime: 32400 },
    { id: 6, timestamp: '2026-12-16T18:00:00.000Z', suhu_A: 29.4, rh_A: 73.6, suhu_B: 28.9, rh_B: 68.2, status_LED: 0, RSSI: -61, uptime: 39600 },
    { id: 7, timestamp: '2026-12-16T20:00:00.000Z', suhu_A: 29.1, rh_A: 74.8, suhu_B: 28.7, rh_B: 71.2, status_LED: 1, RSSI: -60, uptime: 46800 },
    { id: 8, timestamp: '2026-12-16T22:00:00.000Z', suhu_A: 28.9, rh_A: 74.1, suhu_B: 28.4, rh_B: 67.6, status_LED: 0, RSSI: -61, uptime: 54000 },
  ],
  isSampleDataset: true,
  actions: [],
  incidents: [],
  bmkg: null,
};

function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
    return structuredClone(DEFAULT_DB);
  }
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

function saveDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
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

  if (validLogs.length < 4) {
    return null;
  }

  // Bangun pasangan (fitur t-1 -> target t)
  const samples = [];
  for (let i = 1; i < validLogs.length; i++) {
    const prev = validLogs[i - 1];
    const curr = validLogs[i];
    const prev2 = i >= 2 ? validLogs[i - 2] : prev;
    samples.push({
      waktu: curr.timestamp,
      xRh: Number(prev.rh_B),
      xDelta: Number(prev.rh_B) - Number(prev2.rh_B),
      xSuhu: Number(prev.suhu_B),
      y: Number(curr.rh_B),
    });
  }

  // 1. Latih Regresi Linear Sederhana (y = a * xRh + b) via Ordinary Least Squares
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

  // 2. Latih Pohon Keputusan 2-Level (split pada median RH dan arah tren)
  const sortedX = [...samples].map((s) => s.xRh).sort((a, b) => a - b);
  const splitRh = sortedX[Math.floor(sortedX.length / 2)];
  const lowGroup = samples.filter((s) => s.xRh <= splitRh);
  const highGroup = samples.filter((s) => s.xRh > splitRh);
  const meanLow = lowGroup.length
    ? lowGroup.reduce((s, p) => s + p.y, 0) / lowGroup.length
    : meanY;
  const meanHigh = highGroup.length
    ? highGroup.reduce((s, p) => s + p.y, 0) / highGroup.length
    : meanY;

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

    replayPoints.push({
      waktu: s.waktu,
      aktual: s.y,
      prediksi: predOls,
    });
  }

  const metrics = (errs) => ({
    mae: `${(errs.reduce((a, e) => a + Math.abs(e), 0) / errs.length).toFixed(2)}%`,
    rmse: `${Math.sqrt(errs.reduce((a, e) => a + e * e, 0) / errs.length).toFixed(2)}%`,
  });

  // Proyeksi +60 menit (4 langkah x 15 menit) menggunakan bobot OLS
  const lastRh = validLogs[validLogs.length - 1].rh_B;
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
    // Healthcheck
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'lumbungsense-backend', time: new Date().toISOString() });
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

    // TELEMETRY INGEST (Kompatibel dengan HTTP GET NodeMCU ESP8266)
    if (req.method === 'GET' && pathname === '/api/log' && urlObj.searchParams.has('suhu_A')) {
      const suhu_A = Number(urlObj.searchParams.get('suhu_A'));
      const rh_A = Number(urlObj.searchParams.get('rh_A'));
      const suhu_B = Number(urlObj.searchParams.get('suhu_B') || 0);
      const rh_B = Number(urlObj.searchParams.get('rh_B') || 0);
      const status_LED = Number(urlObj.searchParams.get('status_LED') || 0);
      const RSSI = Number(urlObj.searchParams.get('RSSI') || 0);
      const uptime = Number(urlObj.searchParams.get('uptime') || 0);

      if (!Number.isFinite(suhu_A) || !Number.isFinite(rh_A)) {
        return sendJson(res, 400, { error: 'Parameter suhu_A dan rh_A harus berupa angka.' });
      }

      if (db.isSampleDataset) {
        db.logs = [];
        db.isSampleDataset = false;
      }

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
      saveDb(db);
      return sendJson(res, 201, { ok: true, entry });
    }

    // Protected routes below
    const user = authenticate(req, db);
    if (!user) {
      return sendJson(res, 401, { error: 'Autentikasi diperlukan.' });
    }

    // DASHBOARD BUNDLE
    if (req.method === 'GET' && pathname === '/api/dashboard') {
      return sendJson(res, 200, {
        config: db.config,
        logs: db.logs,
        isSampleDataset: Boolean(db.isSampleDataset),
        actions: db.actions,
        incidents: db.incidents,
        bmkg: db.bmkg,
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
      saveDb(db);
      return sendJson(res, 200, { ok: true, count: db.logs.length });
    }

    // BMKG WEATHER PROXY
    if (req.method === 'GET' && pathname === '/api/bmkg') {
      const adm4 = String(urlObj.searchParams.get('adm4') || db.config.adm4 || '').trim();
      if (!adm4) {
        return sendJson(res, 400, { error: 'Kode wilayah adm4 wajib diisi.' });
      }

      const response = await fetch(
        `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`
      );
      if (!response.ok) {
        return sendJson(res, 502, { error: `API BMKG mengembalikan HTTP ${response.status}.` });
      }
      const json = await response.json();
      const firstEntry = json?.data?.[0]?.cuaca?.flat()?.[0];
      if (!firstEntry) {
        return sendJson(res, 404, { error: 'Slot prakiraan BMKG tidak ditemukan untuk kode ini.' });
      }

      const desc = String(firstEntry.weather_desc || 'Tidak diketahui');
      db.bmkg = {
        adm4,
        rhLuar: Number(firstEntry.hu),
        suhuLuar: Number(firstEntry.t),
        kondisi: desc,
        hujan: desc.toLowerCase().includes('hujan'),
        waktuSlot: firstEntry.local_datetime || 'Slot terdekat',
        fetchedAt: Date.now(),
        isSample: false,
      };
      db.config.adm4 = adm4;
      saveDb(db);

      return sendJson(res, 200, { ok: true, bmkg: db.bmkg });
    }

    // SYNC FROM GOOGLE APPS SCRIPT (?mode=read)
    if (req.method === 'POST' && pathname === '/api/sync/apps-script') {
      const body = await readBody(req);
      const targetUrl = String(body.url || db.config.appsScriptUrl || '').trim();
      if (!targetUrl) {
        return sendJson(res, 400, { error: 'URL Google Apps Script belum diisi.' });
      }

      const sep = targetUrl.includes('?') ? '&' : '?';
      const resSync = await fetch(`${targetUrl}${sep}mode=read`);
      if (!resSync.ok) {
        return sendJson(res, 502, { error: `Apps Script mengembalikan HTTP ${resSync.status}.` });
      }
      const payload = await resSync.json();
      const rawLogs = Array.isArray(payload) ? payload : payload.log || payload.rows || [];
      if (!Array.isArray(rawLogs) || rawLogs.length === 0) {
        return sendJson(res, 404, { error: 'Sheet log masih kosong atau format tidak sesuai.' });
      }

      db.logs = rawLogs.map((r, i) => ({
        id: i + 1,
        timestamp: r.timestamp || new Date().toISOString(),
        suhu_A: Number(r.suhu_A),
        rh_A: Number(r.rh_A),
        suhu_B: Number(r.suhu_B),
        rh_B: Number(r.rh_B),
        status_LED: Number(r.status_LED || 0),
        RSSI: r.RSSI !== undefined ? Number(r.RSSI) : null,
        uptime: r.uptime !== undefined ? Number(r.uptime) : null,
      }));
      db.isSampleDataset = false;
      db.config.appsScriptUrl = targetUrl;
      saveDb(db);
      return sendJson(res, 200, { ok: true, count: db.logs.length });
    }

    // AI MODEL EVALUATION & FORECAST
    if (req.method === 'GET' && pathname === '/api/ai/evaluate') {
      const evaluation = evaluateAiModels(db.logs);
      if (!evaluation) {
        return sendJson(res, 400, { error: 'Minimal 4 titik data dibutuhkan untuk evaluasi AI.' });
      }
      return sendJson(res, 200, { ok: true, evaluation });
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
        pencatat: user.name,
        catatan: String(body.catatan || '').trim() || 'Dicatat petugas jaga',
      };
      db.actions.unshift(entry);
      saveDb(db);
      return sendJson(res, 201, { ok: true, entry });
    }

    // LOG GANGGUAN OPERASIONAL
    if (req.method === 'POST' && pathname === '/api/incidents') {
      const body = await readBody(req);
      const keterangan = String(body.keterangan || '').trim();
      if (!keterangan) return sendJson(res, 400, { error: 'Keterangan gangguan tidak boleh kosong.' });

      const entry = {
        id: Date.now(),
        waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB',
        keterangan,
      };
      db.incidents.unshift(entry);
      saveDb(db);
      return sendJson(res, 201, { ok: true, entry });
    }

    // CONFIG UPDATE
    if (req.method === 'PUT' && pathname === '/api/config') {
      const body = await readBody(req);
      db.config = {
        rhAmbang: Number(body.rhAmbang ?? db.config.rhAmbang),
        deltaMin: Number(body.deltaMin ?? db.config.deltaMin),
        adm4: String(body.adm4 ?? db.config.adm4).trim(),
        appsScriptUrl: String(body.appsScriptUrl ?? db.config.appsScriptUrl).trim(),
      };
      saveDb(db);
      return sendJson(res, 200, { ok: true, config: db.config });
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

server.listen(PORT, () => {
  console.log(`[LumbungSense API] Berjalan di http://localhost:${PORT}`);
});
