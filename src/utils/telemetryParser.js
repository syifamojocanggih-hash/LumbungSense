export function parseTelemetryCsv(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('File CSV kosong atau tidak memiliki baris data.');
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = {
    timestamp: headers.indexOf('timestamp'),
    suhuA: headers.indexOf('suhu_a'),
    rhA: headers.indexOf('rh_a'),
    suhuB: headers.indexOf('suhu_b'),
    rhB: headers.indexOf('rh_b'),
    led: headers.indexOf('status_led'),
    rssi: headers.indexOf('rssi'),
    uptime: headers.indexOf('uptime'),
  };

  if (idx.rhA === -1 || idx.rhB === -1 || idx.suhuA === -1 || idx.suhuB === -1) {
    throw new Error('Kolom wajib CSV (suhu_A, rh_A, suhu_B, rh_B) tidak ditemukan.');
  }

  const rows = [];
  let invalidCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const suhuA = parseFloat(cols[idx.suhuA]);
    const rhA = parseFloat(cols[idx.rhA]);
    const suhuB = parseFloat(cols[idx.suhuB]);
    const rhB = parseFloat(cols[idx.rhB]);

    const isValid =
      Number.isFinite(suhuA) &&
      Number.isFinite(rhA) &&
      Number.isFinite(suhuB) &&
      Number.isFinite(rhB) &&
      rhA >= 0 &&
      rhA <= 100 &&
      rhB >= 0 &&
      rhB <= 100 &&
      suhuA > -10 &&
      suhuA < 70 &&
      suhuB > -10 &&
      suhuB < 70;

    if (!isValid) {
      invalidCount++;
      continue;
    }

    const rawTs = idx.timestamp !== -1 ? cols[idx.timestamp] : `Baris ${i}`;
    const waktuLabel = formatShortTime(rawTs);
    const ledRaw = idx.led !== -1 ? cols[idx.led] : '0';
    const ledOn = ledRaw === '1' || ledRaw.toLowerCase() === 'true' || ledRaw.toLowerCase() === 'menyala';

    rows.push({
      id: i,
      rawTimestamp: rawTs,
      waktu: waktuLabel,
      suhuA: Number(suhuA.toFixed(1)),
      rhA: Number(rhA.toFixed(1)),
      suhuB: Number(suhuB.toFixed(1)),
      rhB: Number(rhB.toFixed(1)),
      ledOn,
      rssi: idx.rssi !== -1 && Number.isFinite(parseFloat(cols[idx.rssi])) ? parseFloat(cols[idx.rssi]) : null,
      uptimeSec: idx.uptime !== -1 && Number.isFinite(parseFloat(cols[idx.uptime])) ? parseFloat(cols[idx.uptime]) : null,
    });
  }

  if (rows.length === 0) {
    throw new Error('Tidak ada baris data valid di dalam file CSV.');
  }

  return {
    rows,
    totalRows: lines.length - 1,
    invalidCount,
  };
}

function formatShortTime(ts) {
  const date = new Date(ts);
  if (!Number.isNaN(date.getTime())) {
    return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }
  const timeMatch = String(ts).match(/(\d{2}:\d{2})/);
  return timeMatch ? timeMatch[1] : String(ts).slice(0, 10);
}

export function computeMetrics(
  rows,
  totalRows,
  rhAmbang,
  actionLogs,
  sampleIntervalSec = 60,
  experimentHours = 1
) {
  if (!rows || rows.length === 0) return null;

  const avgRhA = (rows.reduce((s, r) => s + r.rhA, 0) / rows.length).toFixed(1);
  const avgRhB = (rows.reduce((s, r) => s + r.rhB, 0) / rows.length).toFixed(1);
  const pctAboveA = Math.round((rows.filter((r) => r.rhA > rhAmbang).length / rows.length) * 100);
  const pctAboveB = Math.round((rows.filter((r) => r.rhB > rhAmbang).length / rows.length) * 100);
  const validPct = ((rows.length / Math.max(totalRows, rows.length)) * 100).toFixed(1);

  let intervalGapCount = 0;
  const interval = Math.max(10, Number(sampleIntervalSec || 60));
  const hours = Math.max(1, Number(experimentHours || 1));
  const maxStepMs = Math.max(60000, interval * 2 * 1000);
  for (let i = 1; i < rows.length; i++) {
    const prevMs = Date.parse(rows[i - 1].rawTimestamp || '');
    const currMs = Date.parse(rows[i].rawTimestamp || '');
    if (Number.isFinite(prevMs) && Number.isFinite(currMs) && currMs - prevMs > maxStepMs) {
      intervalGapCount++;
    }
  }

  const aksiA = actionLogs.filter((a) => a.node === 'Wadah A');
  const aksiB = actionLogs.filter((a) => a.node === 'Wadah B');

  return {
    avgRhA,
    avgRhB,
    pctAboveA,
    pctAboveB,
    validPct,
    validCount: rows.length,
    totalRows: Math.max(totalRows, rows.length),
    gapCount: Math.max(0, totalRows - rows.length) + intervalGapCount,
    sampleIntervalSec: interval,
    experimentHours: hours,
    expectedSamples: Math.round((hours * 3600) / interval),
    ventCountA: aksiA.filter((a) => a.aksi === 'BUKA').length,
    ventCountB: aksiB.filter((a) => a.aksi === 'BUKA').length,
  };
}

export function formatUptime(seconds) {
  if (seconds === null || seconds === undefined) return 'Tidak tersedia';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${hrs}j ${mins}m`;
}

export const SAMPLE_CSV = `timestamp,suhu_A,rh_A,suhu_B,rh_B,status_LED,RSSI,uptime
2026-12-16T08:00:00,27.8,66.2,27.7,66.0,0,-62,3600
2026-12-16T10:00:00,28.6,68.5,28.4,67.1,0,-61,10800
2026-12-16T12:00:00,30.1,71.4,29.7,70.8,1,-63,18000
2026-12-16T14:00:00,30.8,73.2,29.3,67.4,0,-60,25200
2026-12-16T16:00:00,29.9,72.0,29.0,66.8,0,-62,32400
2026-12-16T18:00:00,29.4,73.6,28.9,68.2,0,-61,39600
2026-12-16T20:00:00,29.1,74.8,28.7,71.2,1,-60,46800
2026-12-16T22:00:00,28.9,74.1,28.4,67.6,0,-61,54000`;

export function computeModelReplay(rows) {
  if (!rows || rows.length < 4) {
    return null;
  }

  const errorsNaive = [];
  const errorsLinear = [];
  const errorsSmooth = [];
  const replayPoints = [];

  for (let i = 2; i < rows.length; i++) {
    const actual = rows[i].rhB;
    const prev1 = rows[i - 1].rhB;
    const prev2 = rows[i - 2].rhB;

    const predNaive = prev1;
    const slope = prev1 - prev2;
    const predLinear = Number((prev1 + slope * 0.5).toFixed(1));
    const predSmooth = Number(((prev1 * 0.7 + prev2 * 0.3)).toFixed(1));

    errorsNaive.push(actual - predNaive);
    errorsLinear.push(actual - predLinear);
    errorsSmooth.push(actual - predSmooth);

    replayPoints.push({
      waktu: rows[i].waktu,
      aktual: actual,
      prediksi: predLinear,
    });
  }

  const calcStats = (errs) => {
    const mae = errs.reduce((s, e) => s + Math.abs(e), 0) / errs.length;
    const rmse = Math.sqrt(errs.reduce((s, e) => s + e * e, 0) / errs.length);
    return { mae: mae.toFixed(2), rmse: rmse.toFixed(2) };
  };

  const naiveStats = calcStats(errorsNaive);
  const linearStats = calcStats(errorsLinear);
  const smoothStats = calcStats(errorsSmooth);

  // Proyeksi 60 menit ke depan dari laju perubahan 3 pembacaan terakhir
  const last = rows[rows.length - 1].rhB;
  const prev = rows[rows.length - 2].rhB;
  const stepSlope = Math.max(-2.5, Math.min(2.5, (last - prev) * 0.35));

  const projection60m = [
    { label: 'Sekarang', rh: last },
    { label: '+15 mnt', rh: Number((last + stepSlope * 0.25).toFixed(1)) },
    { label: '+30 mnt', rh: Number((last + stepSlope * 0.5).toFixed(1)) },
    { label: '+45 mnt', rh: Number((last + stepSlope * 0.75).toFixed(1)) },
    { label: '+60 mnt', rh: Number((last + stepSlope).toFixed(1)) },
  ];

  return {
    sampleEvaluated: replayPoints.length,
    models: [
      { name: 'Baseline Naif (Persistence)', mae: `${naiveStats.mae}%`, rmse: `${naiveStats.rmse}%` },
      { name: 'Regresi Tren Linear', mae: `${linearStats.mae}%`, rmse: `${linearStats.rmse}%` },
      { name: 'Smoothing Adaptif', mae: `${smoothStats.mae}%`, rmse: `${smoothStats.rmse}%` },
    ],
    replayPoints,
    projection60m,
  };
}
