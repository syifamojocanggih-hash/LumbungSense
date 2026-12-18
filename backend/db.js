import mysql from 'mysql2/promise';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const SQLITE_PATH = path.join(DATA_DIR, 'lumbungsense.db');
const LEGACY_JSON_PATH = path.join(DATA_DIR, 'db.json');

const MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD ?? '',
  database: process.env.MYSQL_DATABASE || 'lumbungsense',
};

export const DEFAULT_DB = {
  users: [],
  sessions: {},
  config: {
    rhAmbang: 70,
    deltaMin: 4,
    sampleIntervalSec: 60, // Sensor mengambil data setiap 1 menit (60 detik)
    experimentHours: 1,    // Durasi pengujian default 1 jam (60 sampel)
    adm4: '',
    locationLabel: '',
    bmkgEndpoint: '',
    lastLat: null,
    lastLon: null,
    connectionMode: 'local', // 'local' | 'mqtt' | 'apps_script'
    appsScriptUrl: '',
    mqttBrokerUrl: 'mqtt://broker.emqx.io:1883',
    mqttTelemetryTopic: 'lumbungsense/telemetry',
    mqttDecisionTopic: 'lumbungsense/decision',
    mqttUsername: '',
    mqttPassword: '',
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
  lastDecisionStatus: null,
  manualOverride: { A: null, B: null },
  actions: [],
  incidents: [],
  bmkg: null,
};

let activeEngine = 'sqlite'; // 'mysql' | 'sqlite'
let mysqlPool = null;
let sqliteConn = null;
let memoryDb = null;
let writeQueue = Promise.resolve();

function ensureUniqueIds(items) {
  let lastId = 0;
  return (items || []).map((item, idx) => {
    let id = Number(item.id || idx + 1);
    if (!Number.isFinite(id) || id <= lastId) {
      id = lastId + 1;
    }
    lastId = id;
    return { ...item, id };
  });
}

function normalizeDbShape(raw) {
  const base = structuredClone(DEFAULT_DB);
  return {
    ...base,
    ...raw,
    config: { ...base.config, ...(raw?.config || {}) },
    manualOverride: {
      A: raw?.manualOverride?.A || null,
      B: raw?.manualOverride?.B || null,
    },
    logs: ensureUniqueIds(raw?.logs || base.logs),
    actions: ensureUniqueIds(raw?.actions || []),
    incidents: ensureUniqueIds(raw?.incidents || []),
  };
}

function readLegacySqliteOrJson() {
  if (fs.existsSync(SQLITE_PATH)) {
    try {
      const s = new DatabaseSync(SQLITE_PATH);
      const hasMeta = s.prepare("SELECT 1 FROM meta WHERE key = 'config'").get();
      if (hasMeta) {
        const users = s.prepare('SELECT id, name, email, passwordHash, role, createdAt FROM users').all();
        const sessRows = s.prepare('SELECT token, userId FROM sessions').all();
        const metaRows = s.prepare('SELECT key, value FROM meta').all();
        const metaMap = Object.fromEntries(metaRows.map((m) => [m.key, JSON.parse(m.value)]));
        const logs = s.prepare('SELECT * FROM logs ORDER BY id ASC').all();
        const actions = s.prepare('SELECT * FROM actions ORDER BY id DESC').all();
        const incidents = s.prepare('SELECT * FROM incidents ORDER BY id DESC').all();
        const b = s.prepare('SELECT * FROM bmkg WHERE id = 1').get();
        s.close();
        return normalizeDbShape({
          users: users.map((u) => ({ ...u })),
          sessions: Object.fromEntries(sessRows.map((r) => [r.token, r.userId])),
          config: metaMap.config || {},
          isSampleDataset: metaMap.isSampleDataset ?? true,
          lastDecisionStatus: metaMap.lastDecisionStatus ?? null,
          manualOverride: metaMap.manualOverride ?? null,
          logs: logs.map((l) => ({ ...l })),
          actions: actions.map((a) => ({ ...a })),
          incidents: incidents.map((i) => ({ ...i })),
          bmkg: b
            ? {
                adm4: b.adm4 || '',
                locationLabel: b.locationLabel || '',
                bmkgEndpoint: b.bmkgEndpoint || '',
                rhLuar: b.rhLuar,
                suhuLuar: b.suhuLuar,
                kondisi: b.kondisi || '',
                hujan: Boolean(b.hujan),
                waktuSlot: b.waktuSlot || '',
                slots: b.slotsJson ? JSON.parse(b.slotsJson) : [],
                fetchedAt: b.fetchedAt,
                isSample: Boolean(b.isSample),
              }
            : null,
        });
      }
      s.close();
    } catch {
      // lanjut cek db.json
    }
  }

  if (fs.existsSync(LEGACY_JSON_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LEGACY_JSON_PATH, 'utf8'));
      return normalizeDbShape(parsed);
    } catch {
      // gunakan default
    }
  }

  return normalizeDbShape(DEFAULT_DB);
}

async function initMysqlTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(190) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role VARCHAR(80) NOT NULL DEFAULT 'Petugas Pemantauan',
      created_at VARCHAR(40) NOT NULL
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token VARCHAR(128) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sessions_user (user_id)
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS config_meta (
      config_key VARCHAR(64) PRIMARY KEY,
      config_value LONGTEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sensor_logs (
      id BIGINT PRIMARY KEY,
      timestamp VARCHAR(40) NOT NULL,
      suhu_A DOUBLE NOT NULL,
      rh_A DOUBLE NOT NULL,
      suhu_B DOUBLE NOT NULL,
      rh_B DOUBLE NOT NULL,
      status_LED TINYINT NOT NULL DEFAULT 0,
      RSSI DOUBLE NULL,
      uptime BIGINT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_logs_timestamp (timestamp)
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS actions (
      id BIGINT PRIMARY KEY,
      waktu VARCHAR(40) NOT NULL,
      timestamp VARCHAR(40) NOT NULL,
      node VARCHAR(40) NOT NULL,
      aksi VARCHAR(32) NOT NULL,
      sumber VARCHAR(40) NOT NULL,
      pencatat VARCHAR(120) NOT NULL,
      catatan TEXT NOT NULL,
      INDEX idx_actions_timestamp (timestamp)
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS incidents (
      id BIGINT PRIMARY KEY,
      waktu VARCHAR(40) NOT NULL,
      timestamp VARCHAR(40) NOT NULL,
      keterangan TEXT NOT NULL
    ) ENGINE=InnoDB
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bmkg_cache (
      id TINYINT PRIMARY KEY,
      adm4 VARCHAR(32) NULL,
      location_label VARCHAR(255) NULL,
      bmkg_endpoint TEXT NULL,
      rh_luar DOUBLE NULL,
      suhu_luar DOUBLE NULL,
      kondisi VARCHAR(120) NULL,
      hujan TINYINT NOT NULL DEFAULT 0,
      waktu_slot VARCHAR(64) NULL,
      slots_json LONGTEXT NULL,
      fetched_at BIGINT NULL,
      is_sample TINYINT NOT NULL DEFAULT 0
    ) ENGINE=InnoDB
  `);
}

async function readFromMysql(pool) {
  const [userRows] = await pool.query(
    'SELECT id, name, email, password_hash AS passwordHash, role, created_at AS createdAt FROM users'
  );
  const [sessionRows] = await pool.query('SELECT token, user_id AS userId FROM sessions');
  const [metaRows] = await pool.query('SELECT config_key, config_value FROM config_meta');
  const [logRows] = await pool.query(
    'SELECT id, timestamp, suhu_A, rh_A, suhu_B, rh_B, status_LED, RSSI, uptime FROM sensor_logs ORDER BY id ASC'
  );
  const [actionRows] = await pool.query(
    'SELECT id, waktu, timestamp, node, aksi, sumber, pencatat, catatan FROM actions ORDER BY id DESC'
  );
  const [incidentRows] = await pool.query(
    'SELECT id, waktu, timestamp, keterangan FROM incidents ORDER BY id DESC'
  );
  const [bmkgRows] = await pool.query('SELECT * FROM bmkg_cache WHERE id = 1');

  const metaMap = Object.fromEntries(metaRows.map((m) => [m.config_key, JSON.parse(m.config_value)]));
  const b = bmkgRows[0];

  return normalizeDbShape({
    users: userRows,
    sessions: Object.fromEntries(sessionRows.map((s) => [s.token, s.userId])),
    config: metaMap.config || {},
    isSampleDataset: metaMap.isSampleDataset ?? true,
    lastDecisionStatus: metaMap.lastDecisionStatus ?? null,
    manualOverride: metaMap.manualOverride ?? null,
    logs: logRows,
    actions: actionRows,
    incidents: incidentRows,
    bmkg: b
      ? {
          adm4: b.adm4 || '',
          locationLabel: b.location_label || '',
          bmkgEndpoint: b.bmkg_endpoint || '',
          rhLuar: b.rh_luar,
          suhuLuar: b.suhu_luar,
          kondisi: b.kondisi || '',
          hujan: Boolean(b.hujan),
          waktuSlot: b.waktu_slot || '',
          slots: b.slots_json ? JSON.parse(b.slots_json) : [],
          fetchedAt: b.fetched_at !== null ? Number(b.fetched_at) : null,
          isSample: Boolean(b.is_sample),
        }
      : null,
  });
}

async function flushToMysql(pool, db) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query('DELETE FROM users');
    if (db.users?.length) {
      const vals = db.users.map((u) => [
        u.id,
        u.name,
        u.email,
        u.passwordHash,
        u.role || 'Petugas Pemantauan',
        u.createdAt || '',
      ]);
      await conn.query(
        'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES ?',
        [vals]
      );
    }

    await conn.query('DELETE FROM sessions');
    const sessEntries = Object.entries(db.sessions || {});
    if (sessEntries.length) {
      await conn.query('INSERT INTO sessions (token, user_id) VALUES ?', [sessEntries]);
    }

    const metaPairs = [
      ['config', JSON.stringify({ ...DEFAULT_DB.config, ...(db.config || {}) })],
      ['isSampleDataset', JSON.stringify(Boolean(db.isSampleDataset))],
      ['lastDecisionStatus', JSON.stringify(db.lastDecisionStatus ?? null)],
      ['manualOverride', JSON.stringify(db.manualOverride ?? { A: null, B: null })],
    ];
    for (const [k, v] of metaPairs) {
      await conn.query(
        'INSERT INTO config_meta (config_key, config_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)',
        [k, v]
      );
    }

    await conn.query('DELETE FROM sensor_logs');
    const logs = ensureUniqueIds(db.logs || []);
    if (logs.length) {
      const vals = logs.map((r) => [
        r.id,
        String(r.timestamp || new Date().toISOString()),
        Number(r.suhu_A),
        Number(r.rh_A),
        Number(r.suhu_B ?? 0),
        Number(r.rh_B ?? 0),
        Number(r.status_LED ?? 0),
        r.RSSI !== null && r.RSSI !== undefined ? Number(r.RSSI) : null,
        r.uptime !== null && r.uptime !== undefined ? Number(r.uptime) : null,
      ]);
      await conn.query(
        'INSERT INTO sensor_logs (id, timestamp, suhu_A, rh_A, suhu_B, rh_B, status_LED, RSSI, uptime) VALUES ?',
        [vals]
      );
    }

    await conn.query('DELETE FROM actions');
    const actions = ensureUniqueIds(db.actions || []);
    if (actions.length) {
      const vals = actions.map((a) => [
        a.id,
        String(a.waktu || ''),
        String(a.timestamp || ''),
        String(a.node || 'Wadah B'),
        String(a.aksi || 'BUKA'),
        String(a.sumber || 'Manual'),
        String(a.pencatat || 'Petugas'),
        String(a.catatan || ''),
      ]);
      await conn.query(
        'INSERT INTO actions (id, waktu, timestamp, node, aksi, sumber, pencatat, catatan) VALUES ?',
        [vals]
      );
    }

    await conn.query('DELETE FROM incidents');
    const incidents = ensureUniqueIds(db.incidents || []);
    if (incidents.length) {
      const vals = incidents.map((i) => [
        i.id,
        String(i.waktu || ''),
        String(i.timestamp || ''),
        String(i.keterangan || ''),
      ]);
      await conn.query('INSERT INTO incidents (id, waktu, timestamp, keterangan) VALUES ?', [vals]);
    }

    await conn.query('DELETE FROM bmkg_cache');
    if (db.bmkg) {
      await conn.query(
        'INSERT INTO bmkg_cache (id, adm4, location_label, bmkg_endpoint, rh_luar, suhu_luar, kondisi, hujan, waktu_slot, slots_json, fetched_at, is_sample) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          db.bmkg.adm4 || '',
          db.bmkg.locationLabel || '',
          db.bmkg.bmkgEndpoint || '',
          db.bmkg.rhLuar ?? null,
          db.bmkg.suhuLuar ?? null,
          db.bmkg.kondisi || '',
          db.bmkg.hujan ? 1 : 0,
          db.bmkg.waktuSlot || '',
          JSON.stringify(db.bmkg.slots || []),
          db.bmkg.fetchedAt ?? null,
          db.bmkg.isSample ? 1 : 0,
        ]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

function initSqliteFallback() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  sqliteConn = new DatabaseSync(SQLITE_PATH);
  sqliteConn.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE, passwordHash TEXT, role TEXT, createdAt TEXT);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, userId TEXT);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS logs (id INTEGER PRIMARY KEY, timestamp TEXT, suhu_A REAL, rh_A REAL, suhu_B REAL, rh_B REAL, status_LED INTEGER, RSSI REAL, uptime INTEGER);
    CREATE TABLE IF NOT EXISTS actions (id INTEGER PRIMARY KEY, waktu TEXT, timestamp TEXT, node TEXT, aksi TEXT, sumber TEXT, pencatat TEXT, catatan TEXT);
    CREATE TABLE IF NOT EXISTS incidents (id INTEGER PRIMARY KEY, waktu TEXT, timestamp TEXT, keterangan TEXT);
    CREATE TABLE IF NOT EXISTS bmkg (id INTEGER PRIMARY KEY CHECK (id = 1), adm4 TEXT, locationLabel TEXT, bmkgEndpoint TEXT, rhLuar REAL, suhuLuar REAL, kondisi TEXT, hujan INTEGER, waktuSlot TEXT, slotsJson TEXT, fetchedAt INTEGER, isSample INTEGER);
  `);
  memoryDb = readLegacySqliteOrJson();
  flushToSqlite(memoryDb);
}

function flushToSqlite(db) {
  if (!sqliteConn) return;
  sqliteConn.exec('BEGIN');
  try {
    sqliteConn.prepare('DELETE FROM users').run();
    const iu = sqliteConn.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)');
    for (const u of db.users || []) iu.run(u.id, u.name, u.email, u.passwordHash, u.role || 'Petugas', u.createdAt || '');

    sqliteConn.prepare('DELETE FROM sessions').run();
    const isess = sqliteConn.prepare('INSERT INTO sessions VALUES (?, ?)');
    for (const [t, uid] of Object.entries(db.sessions || {})) isess.run(t, uid);

    const um = sqliteConn.prepare('INSERT INTO meta VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    um.run('config', JSON.stringify(db.config));
    um.run('isSampleDataset', JSON.stringify(Boolean(db.isSampleDataset)));
    um.run('lastDecisionStatus', JSON.stringify(db.lastDecisionStatus ?? null));
    um.run('manualOverride', JSON.stringify(db.manualOverride ?? { A: null, B: null }));

    sqliteConn.prepare('DELETE FROM logs').run();
    const il = sqliteConn.prepare('INSERT INTO logs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const r of ensureUniqueIds(db.logs || [])) {
      il.run(r.id, r.timestamp, r.suhu_A, r.rh_A, r.suhu_B ?? 0, r.rh_B ?? 0, r.status_LED ?? 0, r.RSSI ?? null, r.uptime ?? null);
    }

    sqliteConn.prepare('DELETE FROM actions').run();
    const ia = sqliteConn.prepare('INSERT INTO actions VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const a of ensureUniqueIds(db.actions || [])) {
      ia.run(a.id, a.waktu, a.timestamp, a.node, a.aksi, a.sumber, a.pencatat, a.catatan);
    }

    sqliteConn.prepare('DELETE FROM incidents').run();
    const ii = sqliteConn.prepare('INSERT INTO incidents VALUES (?, ?, ?, ?)');
    for (const inc of ensureUniqueIds(db.incidents || [])) {
      ii.run(inc.id, inc.waktu, inc.timestamp, inc.keterangan);
    }

    sqliteConn.prepare('DELETE FROM bmkg').run();
    if (db.bmkg) {
      sqliteConn.prepare('INSERT INTO bmkg VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        db.bmkg.adm4 || '',
        db.bmkg.locationLabel || '',
        db.bmkg.bmkgEndpoint || '',
        db.bmkg.rhLuar ?? null,
        db.bmkg.suhuLuar ?? null,
        db.bmkg.kondisi || '',
        db.bmkg.hujan ? 1 : 0,
        db.bmkg.waktuSlot || '',
        JSON.stringify(db.bmkg.slots || []),
        db.bmkg.fetchedAt ?? null,
        db.bmkg.isSample ? 1 : 0
      );
    }
    sqliteConn.exec('COMMIT');
  } catch (err) {
    sqliteConn.exec('ROLLBACK');
    throw err;
  }
}

export async function initDb() {
  try {
    const adminConn = await mysql.createConnection({
      host: MYSQL_CONFIG.host,
      port: MYSQL_CONFIG.port,
      user: MYSQL_CONFIG.user,
      password: MYSQL_CONFIG.password,
    });
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${MYSQL_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await adminConn.end();

    mysqlPool = mysql.createPool({
      ...MYSQL_CONFIG,
      waitForConnections: true,
      connectionLimit: 5,
    });
    await initMysqlTables(mysqlPool);

    const [metaCheck] = await mysqlPool.query("SELECT 1 FROM config_meta WHERE config_key = 'config'");
    if (metaCheck.length === 0) {
      const migrated = readLegacySqliteOrJson();
      await flushToMysql(mysqlPool, migrated);
      memoryDb = migrated;
    } else {
      memoryDb = await readFromMysql(mysqlPool);
    }

    activeEngine = 'mysql';
    console.log(
      `[LumbungSense DB] Terhubung ke MySQL Laragon (${MYSQL_CONFIG.host}:${MYSQL_CONFIG.port}/${MYSQL_CONFIG.database})`
    );
  } catch (err) {
    console.warn(`[LumbungSense DB] MySQL Laragon tidak tersedia (${err.message}), memakai fallback SQLite.`);
    activeEngine = 'sqlite';
    initSqliteFallback();
  }
  return memoryDb;
}

export function loadDb() {
  if (!memoryDb) {
    initSqliteFallback();
  }
  return structuredClone(memoryDb);
}

export function saveDb(db) {
  memoryDb = normalizeDbShape(db);
  if (activeEngine === 'mysql' && mysqlPool) {
    writeQueue = writeQueue
      .then(() => flushToMysql(mysqlPool, memoryDb))
      .catch((err) => {
        console.error('[LumbungSense DB] Gagal simpan ke MySQL:', err.message);
      });
    return writeQueue;
  }
  flushToSqlite(memoryDb);
  return Promise.resolve();
}

export async function waitForDbSync() {
  await writeQueue;
}

export async function closeDb() {
  await writeQueue;
  if (mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
  }
  if (sqliteConn) {
    sqliteConn.close();
    sqliteConn = null;
  }
}

export function getDbInfo() {
  const db = memoryDb || DEFAULT_DB;
  return {
    engine: activeEngine === 'mysql' ? 'MySQL Laragon' : 'SQLite (Fallback)',
    host: activeEngine === 'mysql' ? `${MYSQL_CONFIG.host}:${MYSQL_CONFIG.port}` : 'local',
    database: activeEngine === 'mysql' ? MYSQL_CONFIG.database : 'backend/data/lumbungsense.db',
    logsCount: db.logs?.length ?? 0,
    actionsCount: db.actions?.length ?? 0,
  };
}
