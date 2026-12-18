import { useEffect, useRef, useState } from 'react';
import TelemetryChart from './dashboard/TelemetryChart';
import AiAnalysisTab from './dashboard/AiAnalysisTab';
import DataHealthTab from './dashboard/DataHealthTab';
import { apiClient } from '../utils/apiClient';
import {
  SAMPLE_CSV,
  computeMetrics,
  parseTelemetryCsv,
} from '../utils/telemetryParser';

const NAV_ITEMS = [
  { id: 'live', label: 'Pemantauan', short: 'Pantau' },
  { id: 'ai', label: 'Prediksi & AI', short: 'AI' },
  { id: 'data', label: 'Data & BMKG', short: 'Data' },
  { id: 'aksi', label: 'Log Aksi', short: 'Aksi' },
  { id: 'pengaturan', label: 'Pengaturan', short: 'Atur' },
];

function SidebarIcon({ id }) {
  const cls = 'h-5 w-5 shrink-0';
  switch (id) {
    case 'live':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
      );
    case 'ai':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19h16M7 15V9m5 6V5m5 10v-4" />
        </svg>
      );
    case 'data':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 20V10m6 10V4M6 20v-4" />
        </svg>
      );
    case 'aksi':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
  }
}

function mapRawLogsToRows(rawLogs) {
  return rawLogs.map((r, i) => {
    const ts = r.timestamp || `Baris ${i + 1}`;
    const d = new Date(ts);
    const waktu = !Number.isNaN(d.getTime())
      ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      : String(ts).slice(0, 10);

    return {
      id: r.id || i + 1,
      rawTimestamp: ts,
      waktu,
      suhuA: Number(r.suhu_A),
      rhA: Number(r.rh_A),
      suhuB: Number(r.suhu_B),
      rhB: Number(r.rh_B),
      ledOn: Number(r.status_LED) === 1,
      rssi: r.RSSI !== null && r.RSSI !== undefined ? Number(r.RSSI) : null,
      uptimeSec: r.uptime !== null && r.uptime !== undefined ? Number(r.uptime) : null,
    };
  });
}

function formatUptimeVerbose(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) {
    return '0 menit';
  }
  const totalMin = Math.max(0, Math.floor(Number(seconds) / 60));
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours > 0) return `${hours} jam ${mins} menit`;
  return `${mins} menit`;
}

function getSignalLevel(rssi) {
  if (rssi === null || rssi === undefined || Number.isNaN(Number(rssi))) return 0;
  const val = Number(rssi);
  if (val >= -65) return 4;
  if (val >= -75) return 3;
  if (val >= -85) return 2;
  return 1;
}

function toMinutesOfDay(str) {
  if (!str) return null;
  const iso = new Date(str);
  if (!Number.isNaN(iso.getTime()) && String(str).includes('T')) {
    return iso.getHours() * 60 + iso.getMinutes();
  }
  const m = String(str).match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function buildEnrichedChartRows(rows, actionLogs, bmkg) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const outdoorRh =
    bmkg && bmkg.rhLuar !== undefined && bmkg.rhLuar !== null && !Number.isNaN(Number(bmkg.rhLuar))
      ? Number(bmkg.rhLuar)
      : undefined;

  const markerByIdx = new Map();
  const actionsB = (actionLogs || []).filter((a) =>
    String(a.node || '').toLowerCase().includes('wadah b')
  );

  for (const act of actionsB) {
    const label = String(act.aksi || '').toUpperCase().includes('BUKA') ? 'Buka' : 'Tutup';
    const actMin = toMinutesOfDay(act.waktu);
    let bestIdx = -1;
    let bestDiff = Infinity;

    rows.forEach((row, idx) => {
      const rowNorm = String(row.waktu || '').replace('.', ':');
      const actNorm = String(act.waktu || '').replace('.', ':');
      if (rowNorm && actNorm && rowNorm === actNorm) {
        bestIdx = idx;
        bestDiff = 0;
        return;
      }
      const rowMin = toMinutesOfDay(row.rawTimestamp) ?? toMinutesOfDay(row.waktu);
      if (actMin !== null && rowMin !== null) {
        const diff = Math.abs(rowMin - actMin);
        if (diff <= 45 && diff < bestDiff) {
          bestDiff = diff;
          bestIdx = idx;
        }
      }
    });

    if (bestIdx >= 0 && !markerByIdx.has(bestIdx)) {
      markerByIdx.set(bestIdx, label);
    }
  }

  return rows.map((row, idx) => ({
    ...row,
    ...(outdoorRh !== undefined ? { rhLuar: outdoorRh } : {}),
    aksiB: markerByIdx.get(idx) ?? null,
  }));
}

function createFallbackDataset() {
  const parsed = parseTelemetryCsv(SAMPLE_CSV);
  return {
    rows: parsed.rows,
    totalRows: parsed.totalRows,
    sourceLabel: 'Data Uji (Simulasi)',
    isSample: true,
  };
}

export default function DashboardView({ user, onLogout, locationState, onDetectLocation }) {
  const [activeTab, setActiveTab] = useState('live');
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  const [dataset, setDataset] = useState(createFallbackDataset);
  const [dataError, setDataError] = useState('');
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [bmkgState, setBmkgState] = useState(() => ({
    status: 'ready',
    data: {
      rhLuar: 65,
      suhuLuar: 27.4,
      kondisi: 'Cerah Berawan',
      hujan: false,
      waktuSlot: 'Slot contoh',
      fetchedAt: Date.now() - 42 * 60 * 1000,
      isSample: true,
    },
    error: '',
  }));

  const [rhAmbang, setRhAmbang] = useState(70);
  const [deltaMin, setDeltaMin] = useState(4);
  const [sampleIntervalSec, setSampleIntervalSec] = useState(60);
  const [experimentHours, setExperimentHours] = useState(1);
  const [dbInfo, setDbInfo] = useState(null);
  const [deviceStatus, setDeviceStatus] = useState(null);
  const [adm4, setAdm4] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [bmkgEndpoint, setBmkgEndpoint] = useState('');
  const [connectionMode, setConnectionMode] = useState('local');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [mqttBrokerUrl, setMqttBrokerUrl] = useState('mqtt://broker.emqx.io:1883');
  const [mqttTelemetryTopic, setMqttTelemetryTopic] = useState('lumbungsense/telemetry');
  const [mqttDecisionTopic, setMqttDecisionTopic] = useState('lumbungsense/decision');
  const [mqttUsername, setMqttUsername] = useState('');
  const [mqttPassword, setMqttPassword] = useState('');
  const [mqttStatus, setMqttStatus] = useState(null);
  const [mqttTesting, setMqttTesting] = useState(false);
  const [wsStatus, setWsStatus] = useState(null);
  const [localIngestUrl, setLocalIngestUrl] = useState('');
  const [backendDecision, setBackendDecision] = useState(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedWsUrl, setCopiedWsUrl] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [commandBusy, setCommandBusy] = useState(false);

  const [actionLogs, setActionLogs] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [nodeInput, setNodeInput] = useState('Wadah B');
  const [aksiInput, setAksiInput] = useState('BUKA');
  const [catatanInput, setCatatanInput] = useState('');

  const applyDashboardPayload = (data) => {
    if (data.config) {
      setRhAmbang(data.config.rhAmbang ?? 70);
      setDeltaMin(data.config.deltaMin ?? 4);
      setSampleIntervalSec(data.config.sampleIntervalSec ?? 60);
      setExperimentHours(data.config.experimentHours ?? 1);
      setAdm4(data.config.adm4 ?? '');
      setLocationLabel(data.config.locationLabel ?? data.bmkg?.locationLabel ?? '');
      setBmkgEndpoint(
        data.config.bmkgEndpoint ??
          data.bmkg?.bmkgEndpoint ??
          (data.config.adm4
            ? `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${data.config.adm4}`
            : '')
      );
      setConnectionMode(data.config.connectionMode || 'local');
      setWebhookUrl(data.config.appsScriptUrl ?? '');
      setMqttBrokerUrl(data.config.mqttBrokerUrl || 'mqtt://broker.emqx.io:1883');
      setMqttTelemetryTopic(data.config.mqttTelemetryTopic || 'lumbungsense/telemetry');
      setMqttDecisionTopic(data.config.mqttDecisionTopic || 'lumbungsense/decision');
      setMqttUsername(data.config.mqttUsername ?? '');
      setMqttPassword(data.config.mqttPassword ?? '');
    }
    if (data.mqttStatus) {
      setMqttStatus(data.mqttStatus);
    }
    if (data.database) {
      setDbInfo(data.database);
    }
    if (data.deviceStatus) {
      setDeviceStatus(data.deviceStatus);
    }
    if (data.wsStatus) {
      setWsStatus(data.wsStatus);
    }
    if (data.localIngestUrl) {
      setLocalIngestUrl(data.localIngestUrl);
    }
    if (data.decision) {
      setBackendDecision(data.decision);
    }
    if (Array.isArray(data.logs) && data.logs.length > 0) {
      const mapped = mapRawLogsToRows(data.logs);
      setDataset({
        rows: mapped,
        totalRows: mapped.length,
        sourceLabel: data.isSampleDataset ? 'Backend (Data Uji)' : 'Backend (Live)',
        isSample: Boolean(data.isSampleDataset),
      });
    }
    if (Array.isArray(data.actions)) setActionLogs(data.actions);
    if (Array.isArray(data.incidents)) setIncidents(data.incidents);
    if (data.bmkg) {
      setBmkgState({ status: 'ready', data: data.bmkg, error: '' });
    }
    if (data.bmkgError) {
      setBmkgState((prev) => ({ ...prev, status: 'error', error: data.bmkgError }));
    }
  };

  const loadDashboardFromBackend = async ({ silent = false, syncCloud = false } = {}) => {
    if (!silent) setIsLoadingData(true);
    try {
      if (syncCloud && connectionMode === 'apps_script' && webhookUrl.trim()) {
        await apiClient.syncAppsScript(webhookUrl.trim());
      }
      const data = await apiClient.getDashboard();
      applyDashboardPayload(data);
      setDataError('');
    } catch (err) {
      setDataError(err.message);
    } finally {
      if (!silent) setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadDashboardFromBackend();
  }, []);

  useEffect(() => {
    if (locationState?.status === 'ready' && locationState.adm4) {
      setAdm4(locationState.adm4);
      setLocationLabel(locationState.locationLabel || '');
      setBmkgEndpoint(locationState.bmkgEndpoint || '');
      if (locationState.bmkg) {
        setBmkgState({ status: 'ready', data: locationState.bmkg, error: '' });
      }
      if (locationState.decision) {
        setBackendDecision(locationState.decision);
      }
    }
  }, [locationState]);

  useEffect(() => {
    const timer = setInterval(() => {
      loadDashboardFromBackend({ silent: true, syncCloud: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [connectionMode, webhookUrl]);

  useEffect(() => {
    let closed = false;
    let socket = null;
    let retryTimer = null;

    const connectWs = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${proto}//${window.location.host}/ws/dashboard`);
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg?.type === 'telemetry_update') {
            loadDashboardFromBackend({ silent: true });
          }
        } catch {
          // abaikan payload non-JSON
        }
      };
      socket.onclose = () => {
        if (!closed) {
          retryTimer = setTimeout(connectWs, 4000);
        }
      };
    };

    connectWs();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (socket) socket.close();
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const fetchBmkgForecast = async (targetAdm4 = adm4) => {
    const code = targetAdm4.trim();
    if (!code) {
      setBmkgState((prev) => ({
        ...prev,
        status: 'error',
        error: 'Masukkan kode wilayah tingkat IV (adm4) terlebih dahulu.',
      }));
      return;
    }

    setBmkgState((prev) => ({ ...prev, status: 'loading', error: '' }));
    try {
      const res = await apiClient.fetchBmkg(code);
      setBmkgState({ status: 'ready', data: res.bmkg, error: '' });
      if (res.bmkg?.locationLabel) setLocationLabel(res.bmkg.locationLabel);
      if (res.bmkg?.bmkgEndpoint) setBmkgEndpoint(res.bmkg.bmkgEndpoint);
      if (res.decision) setBackendDecision(res.decision);
    } catch (err) {
      setBmkgState((prev) => ({
        ...prev,
        status: 'error',
        error: err.message,
      }));
    }
  };

  const handleFetchEndpoint = async () => {
    const url = webhookUrl.trim();
    if (!url) {
      setDataError('Masukkan URL endpoint Google Apps Script terlebih dahulu.');
      return;
    }
    setDataError('');
    setIsLoadingData(true);
    try {
      await apiClient.syncAppsScript(url);
      await loadDashboardFromBackend();
      setActiveTab('live');
    } catch (err) {
      setDataError(err.message);
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleAddAction = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.addAction({
        node: nodeInput,
        aksi: aksiInput,
        catatan: catatanInput.trim() || 'Dicatat petugas jaga',
      });
      setActionLogs((prev) => [res.entry, ...prev]);
      setCatatanInput('');
    } catch (err) {
      setDataError(err.message);
    }
  };

  const handleAddIncident = async (item) => {
    try {
      const res = await apiClient.addIncident(item.keterangan);
      setIncidents((prev) => [res.entry, ...prev]);
    } catch (err) {
      setDataError(err.message);
    }
  };

  const handleEmergencyCommand = async (wadah, command) => {
    if (command === 'OPEN') {
      const confirmed = window.confirm(
        `Buka servo Lumbung ${wadah} sekarang? Pastikan tindakan ini aman untuk kondisi gudang.`
      );
      if (!confirmed) return;
    }

    setDataError('');
    setCommandBusy(true);
    try {
      const res = await apiClient.deviceCommand(wadah, command);
      if (res.decision) setBackendDecision(res.decision);
      if (res.entry) setActionLogs((prev) => [res.entry, ...prev]);
      setSavedNotice(command === 'OPEN'
        ? `Perintah BUKA DARURAT Lumbung ${wadah} terkirim ke ESP8266.`
        : `Perintah TUTUP Lumbung ${wadah} terkirim ke ESP8266.`);
      setTimeout(() => setSavedNotice(''), 3500);
    } catch (err) {
      setDataError(err.message);
    } finally {
      setCommandBusy(false);
    }
  };

  const handleExportActionsCsv = () => {
    const header = 'timestamp_aksi,wadah,tindakan,petugas_jaga,catatan_gangguan';
    const body = actionLogs
      .map(
        (a) =>
          `"${a.waktu}","${a.node}","${a.aksi}","${a.pencatat}","${a.catatan.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aksi_log.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.saveConfig({
        rhAmbang,
        deltaMin,
        sampleIntervalSec,
        experimentHours,
        adm4,
        connectionMode,
        appsScriptUrl: webhookUrl,
        mqttBrokerUrl,
        mqttTelemetryTopic,
        mqttDecisionTopic,
        mqttUsername,
        mqttPassword,
      });
      if (res.decision) setBackendDecision(res.decision);
      if (res.bmkg) setBmkgState({ status: 'ready', data: res.bmkg, error: '' });
      if (res.mqttStatus) setMqttStatus(res.mqttStatus);
      if (res.wsStatus) setWsStatus(res.wsStatus);
      setSavedNotice('Konfigurasi disimpan ke backend.');
      setTimeout(() => setSavedNotice(''), 2500);
    } catch (err) {
      setDataError(err.message);
    }
  };

  const handleTestMqtt = async () => {
    setDataError('');
    setMqttTesting(true);
    try {
      await apiClient.saveConfig({
        rhAmbang,
        deltaMin,
        adm4,
        connectionMode: 'mqtt',
        appsScriptUrl: webhookUrl,
        mqttBrokerUrl,
        mqttTelemetryTopic,
        mqttDecisionTopic,
        mqttUsername,
        mqttPassword,
      });
      await new Promise((r) => setTimeout(r, 800));
      const res = await apiClient.testMqtt();
      if (res.mqttStatus) setMqttStatus(res.mqttStatus);
      await loadDashboardFromBackend({ silent: true });
      setSavedNotice('Uji kirim MQTT berhasil melalui broker.');
      setTimeout(() => setSavedNotice(''), 3000);
    } catch (err) {
      setDataError(err.message);
    } finally {
      setMqttTesting(false);
    }
  };

  const handleCopyLocalUrl = async () => {
    if (!localIngestUrl) return;
    try {
      await navigator.clipboard.writeText(localIngestUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setDataError('Gagal menyalin URL ke clipboard.');
    }
  };

  const handleCopyWsUrl = async () => {
    const wsUrl = wsStatus?.localWsUrl || 'ws://localhost:3010/ws/firmware';
    try {
      await navigator.clipboard.writeText(wsUrl);
      setCopiedWsUrl(true);
      setTimeout(() => setCopiedWsUrl(false), 2000);
    } catch {
      setDataError('Gagal menyalin URL WebSocket ke clipboard.');
    }
  };

  const rows = dataset.rows;
  const latest = rows[rows.length - 1];
  const metrics = computeMetrics(rows, dataset.totalRows, rhAmbang, actionLogs, sampleIntervalSec, experimentHours);
  const initial = user?.name ? user.name.slice(0, 1).toUpperCase() : 'P';

  const bmkg = bmkgState.data;
  const bmkgAgeMinutes =
    bmkg?.usiaMenit !== undefined && bmkg?.usiaMenit !== null
      ? bmkg.usiaMenit
      : bmkg
        ? Math.max(0, Math.round((Date.now() - bmkg.fetchedAt) / 60000))
        : null;

  const chartRows = buildEnrichedChartRows(rows, actionLogs, bmkg);
  const rhChartValues = chartRows.flatMap((r) =>
    [r.rhA, r.rhB, r.rhLuar].filter((v) => typeof v === 'number' && !Number.isNaN(v))
  );

  let saranLabel = backendDecision?.status ?? 'TUTUP';
  let saranAlasan =
    backendDecision?.alasan ??
    `RH dalam Wadah B ${latest.rhB}% berada di bawah ambang ${rhAmbang}%.`;
  let shouldOpenB = backendDecision ? Boolean(backendDecision.ledOn) : false;

  if (!backendDecision && latest.rhB > rhAmbang) {
    if (bmkg?.hujan) {
      saranAlasan = `RH dalam ${latest.rhB}% > ambang ${rhAmbang}%, tetapi BMKG menandai hujan.`;
    } else if (bmkg && latest.rhB - bmkg.rhLuar < deltaMin) {
      saranAlasan = `RH dalam ${latest.rhB}% > ambang ${rhAmbang}%, selisih terhadap RH luar (${bmkg.rhLuar}%) kurang dari ${deltaMin}%.`;
    } else {
      shouldOpenB = true;
      saranLabel = 'BUKA';
      saranAlasan = bmkg
        ? `RH dalam ${latest.rhB}% > ambang ${rhAmbang}%, RH luar prakiraan ${bmkg.rhLuar}%, tidak ada hujan.`
        : `RH dalam ${latest.rhB}% > ambang ${rhAmbang}%.`;
    }
  }

  const activeNavItem = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-[#F5F2EB] font-sans text-[#161815] antialiased">
      {/* Sidebar Desktop (5 Menu) */}
      <aside
        aria-label="Navigasi dashboard"
        className="hidden shrink-0 flex-col justify-between border-r border-[#E5E0D5] bg-[#FBF9F5] px-4 py-5 text-[#161815] md:sticky md:top-0 md:flex md:h-screen md:w-60"
      >
        <div className="space-y-7">
          <div className="flex items-center gap-2.5 px-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#D28E1C] to-[#B5750D] text-xs font-extrabold text-white shadow-[0_2px_8px_rgba(197,131,21,0.28)]">
              LS
            </span>
            <div className="leading-tight">
              <span className="block text-[15px] font-bold tracking-tight text-[#161815]">
                LumbungSense
              </span>
              <span className="block text-[10px] font-medium text-[#555852]">
                AIoT Mikro-Iklim
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#8A867C]">
              Menu Utama
            </p>
            <nav className="space-y-1" aria-label="Menu utama dashboard">
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`group relative flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition-all duration-150 ${
                      isActive
                        ? 'bg-[#FFF9EE] font-semibold text-[#9A630A]'
                        : 'font-medium text-[#555852] hover:bg-[#F5F2EB] hover:text-[#161815]'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#C58315]"
                      />
                    )}
                    <span
                      className={
                        isActive
                          ? 'text-[#C58315]'
                          : 'text-[#8A867C] transition-colors group-hover:text-[#161815]'
                      }
                    >
                      <SidebarIcon id={item.id} />
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="border-t border-[#E5E0D5] pt-4">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-[#555852] transition-colors hover:bg-[#F5F2EB] hover:text-red-700"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Keluar dari Sesi</span>
          </button>
        </div>
      </aside>

      {/* Kolom Konten */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E5E0D5] bg-[#FBF9F5]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-2 text-base font-bold tracking-tight text-[#161815] md:hidden">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#D28E1C] to-[#B5750D] text-[10px] font-extrabold text-white">
                LS
              </span>
              LumbungSense
            </span>
            <div className="hidden items-center gap-2.5 md:flex">
              <h1 className="text-lg font-extrabold tracking-tight text-[#161815]">
                {activeNavItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              title={deviceStatus?.lastSeenAt ? `Telemetri terakhir: ${deviceStatus.lastSeenAt}` : 'Belum ada telemetri dari perangkat'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1.5 text-[10px] font-bold sm:gap-2 sm:px-3 sm:text-[11px] ${
                deviceStatus?.active
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-[#E5E0D5] bg-white text-[#8A867C]'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${deviceStatus?.active ? 'bg-emerald-500' : 'bg-[#B8B3A8]'}`} />
              {deviceStatus?.active ? 'Alat aktif' : 'Alat tidak aktif'}
              {deviceStatus?.ageSec !== null && deviceStatus?.ageSec !== undefined && (
                <span className="font-medium opacity-80">
                  · {deviceStatus.ageSec < 60 ? `${deviceStatus.ageSec} dtk` : `${Math.floor(deviceStatus.ageSec / 60)} mnt`}
                </span>
              )}
            </span>
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                aria-expanded={profileOpen}
                className="flex cursor-pointer items-center gap-2 rounded-full border border-[#E5E0D5] bg-white py-1 pr-3 pl-1 shadow-2xs transition-all hover:border-[#161815] active:scale-[0.98]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#161815] text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden text-xs font-semibold text-[#161815] sm:inline">
                  {user.name}
                </span>
                <svg className="hidden h-3.5 w-3.5 text-[#8A867C] sm:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {profileOpen && (
                <div className="absolute top-full right-0 z-40 mt-2 w-56 rounded-2xl border border-[#E5E0D5] bg-white p-2 shadow-[0_10px_25px_rgba(22,24,21,0.08)]">
                  <div className="border-b border-[#EFECE4] px-3 py-2.5">
                    <p className="truncate text-xs font-bold text-[#161815]">{user.name}</p>
                    <p className="truncate text-[11px] text-[#555852]">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="mt-1 flex w-full cursor-pointer items-center rounded-xl px-3 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    Keluar dari Sesi
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 pb-24 sm:p-6 md:pb-10 lg:p-8">
          {dataError && (
            <div
              role="alert"
              className="rounded-2xl border border-[#C05621]/30 bg-[#FFF5F0] px-5 py-3.5 text-xs font-semibold text-[#C05621]"
            >
              {dataError}
            </div>
          )}

          {isLoadingData && (
            <div
              role="status"
              className="rounded-2xl border border-[#E5E0D5] bg-white p-5 text-sm font-semibold text-[#161815] shadow-[0_1px_3px_rgba(22,24,21,0.03)]"
            >
              Memuat dan memvalidasi data sensor...
            </div>
          )}

          {activeTab === 'live' && latest && metrics && (
            <>
              <section aria-label="Panel status saat ini" className="space-y-5">
                {/* Banner Saran Aksi Gelap dengan Gauge RH */}
                {(() => {
                  const rhPct = Math.min(100, Math.max(0, Number(latest.rhB) || 0));
                  const radius = 28;
                  const circumference = 2 * Math.PI * radius;
                  const dashOffset = circumference * (1 - rhPct / 100);
                  const thresholdAngle = (Math.min(100, Math.max(0, Number(rhAmbang) || 70)) / 100) * 360;
                  const ringColor = shouldOpenB ? '#E2A84B' : '#D99B38';
                  const shortReason =
                    Number(latest.rhB) <= rhAmbang
                      ? `RH ${latest.rhB}% di bawah ambang ${rhAmbang}% · update ${latest.waktu}`
                      : `${saranAlasan.replace(/\.$/, '')} · update ${latest.waktu}`;

                  return (
                    <div className="relative flex flex-col justify-between gap-5 overflow-hidden rounded-3xl bg-[#161815] px-6 py-5 text-white shadow-[0_6px_24px_rgba(22,24,21,0.12)] sm:flex-row sm:items-center sm:px-8 sm:py-6">
                      {/* Dekorasi Lengkung Halus */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full border border-[#C58315]/15"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-10 -right-24 h-72 w-72 rounded-full border border-[#C58315]/10"
                      />

                      <div className="relative flex items-center gap-5">
                        {/* Circular RH Gauge */}
                        <div className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center">
                          <svg className="h-full w-full" viewBox="0 0 72 72" aria-hidden="true">
                            <g transform="rotate(-90 36 36)">
                              <circle
                                cx="36"
                                cy="36"
                                r={radius}
                                fill="none"
                                stroke="#343631"
                                strokeWidth="6"
                              />
                              <circle
                                cx="36"
                                cy="36"
                                r={radius}
                                fill="none"
                                stroke={ringColor}
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray={circumference}
                                strokeDashoffset={dashOffset}
                              />
                              <line
                                x1={36 + radius - 4.5}
                                y1="36"
                                x2={36 + radius + 4.5}
                                y2="36"
                                stroke="#FFFFFF"
                                strokeWidth="2"
                                strokeLinecap="round"
                                transform={`rotate(${thresholdAngle} 36 36)`}
                              />
                            </g>
                          </svg>
                          <span className="absolute text-sm font-extrabold tracking-tight text-white tabular-nums">
                            {latest.rhB}
                            <span className="text-[10px] font-bold text-[#E5E0D5]">%</span>
                          </span>
                        </div>

                        <div className="min-w-0 space-y-1">
                          <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-[28px] sm:leading-tight">
                            <span>{shouldOpenB ? 'Buka' : 'Tutup'} </span>
                            <span className="text-[#E2A84B]">Wadah B</span>
                          </h2>
                          <p className="text-xs font-medium text-[#B8B3A8] sm:text-[13px]">
                            {shortReason}
                          </p>
                        </div>
                      </div>

                      <div className="relative flex shrink-0 flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setActiveTab('ai')}
                          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 text-xs font-semibold text-white transition-all hover:border-white/35 hover:bg-white/10 active:scale-[0.98]"
                        >
                          <svg className="h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 17 9 11 13 15 21 7" />
                          </svg>
                          <span>Prediksi AI</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('aksi')}
                          className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-[#F5F2EB] px-5 text-xs font-bold text-[#161815] transition-all hover:bg-white active:scale-[0.98]"
                        >
                          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                            <path d="M12 5v14M5 12h14" />
                          </svg>
                          <span>Catat aksi</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}

                <section
                  aria-label="Kontrol servo darurat"
                  className="rounded-3xl border border-[#E8C98E] bg-[#FFF9EE] p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03)] sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="text-sm font-extrabold text-[#161815]">Kontrol servo darurat</h2>
                      <p className="mt-1 text-xs text-[#555852]">
                        Setiap tombol hanya mengendalikan servo lumbung yang dipilih. Buka darurat menjadi override sampai ditutup kembali.
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#9A630A]">
                      MQTT: {mqttStatus?.state === 'connected' ? 'Terhubung' : 'Belum terhubung'}
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {['A', 'B'].map((wadah) => (
                      <div key={wadah} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8C98E]/80 bg-white p-4">
                        <div>
                          <p className="text-xs font-bold text-[#161815]">Lumbung {wadah}</p>
                          <p className="mt-1 text-[11px] text-[#8A867C]">Servo {wadah === 'A' ? 'D1 / GPIO5' : 'D6 / GPIO12'}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleEmergencyCommand(wadah, 'OPEN')}
                            disabled={commandBusy}
                            className="min-h-[38px] cursor-pointer rounded-full border border-[#C05621] bg-[#FFF5F0] px-3.5 text-[11px] font-bold text-[#C05621] transition-colors hover:bg-[#FDE7DD] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {commandBusy ? 'Mengirim...' : `BUKA ${wadah}`}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEmergencyCommand(wadah, 'CLOSE')}
                            disabled={commandBusy}
                            className="min-h-[38px] cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-3.5 text-[11px] font-bold text-[#161815] transition-colors hover:border-[#161815] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            TUTUP {wadah}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 4 Kartu Metrik Utama (KPI Cards) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* Wadah A (Kontrol) */}
                  {(() => {
                    const overA = latest.rhA > rhAmbang;
                    const pctA = Math.min(100, Math.max(0, Number(latest.rhA) || 0));
                    const thrPos = Math.min(96, Math.max(4, Number(rhAmbang) || 70));
                    return (
                      <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EB] text-[#161815]">
                              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                <line x1="12" y1="22.08" x2="12" y2="12" />
                              </svg>
                            </span>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-sm font-bold text-[#161815]">Wadah A</span>
                              <span className="text-xs font-medium text-[#8A867C]">kontrol</span>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-[#8A867C] tabular-nums">
                            {latest.waktu}
                          </span>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2">
                          <span className="text-[36px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                            {latest.rhA}
                            <span className="ml-0.5 text-lg font-bold">%</span>
                          </span>
                          <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#161815] tabular-nums">
                            {latest.suhuA}°C
                          </span>
                        </div>

                        <div className="mt-5">
                          <div className="relative h-2 w-full rounded-full bg-[#F5F2EB]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                overA ? 'bg-[#C85A1E]' : 'bg-[#C58315]'
                              }`}
                              style={{ width: `${pctA}%` }}
                            />
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 -bottom-1 w-[1.5px] bg-[#161815]"
                              style={{ left: `${thrPos}%` }}
                            />
                          </div>
                          <p className="mt-2 text-center text-[11px] font-medium text-[#8A867C] tabular-nums">
                            ambang {rhAmbang}%
                          </p>
                        </div>
                      </article>
                    );
                  })()}

                  {/* Wadah B (Perlakuan) */}
                  {(() => {
                    const overB = latest.rhB > rhAmbang;
                    const pctB = Math.min(100, Math.max(0, Number(latest.rhB) || 0));
                    const thrPos = Math.min(96, Math.max(4, Number(rhAmbang) || 70));
                    return (
                      <article className="flex flex-col justify-between rounded-3xl border border-[#E3B86A] bg-white p-5 shadow-[0_1px_3px_rgba(197,131,21,0.07)]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF6E5] text-[#C58315]">
                              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                <line x1="12" y1="22.08" x2="12" y2="12" />
                              </svg>
                            </span>
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-sm font-bold text-[#161815]">Wadah B</span>
                              <span className="text-xs font-semibold text-[#C58315]">perlakuan</span>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-[#8A867C] tabular-nums">
                            {latest.waktu}
                          </span>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2">
                          <span className="text-[36px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                            {latest.rhB}
                            <span className="ml-0.5 text-lg font-bold">%</span>
                          </span>
                          <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#161815] tabular-nums">
                            {latest.suhuB}°C
                          </span>
                        </div>

                        <div className="mt-5">
                          <div className="relative h-2 w-full rounded-full bg-[#F5F2EB]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                overB ? 'bg-[#C85A1E]' : 'bg-[#C58315]'
                              }`}
                              style={{ width: `${pctB}%` }}
                            />
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 -bottom-1 w-[1.5px] bg-[#161815]"
                              style={{ left: `${thrPos}%` }}
                            />
                          </div>
                          <p className="mt-2 text-center text-[11px] font-medium text-[#8A867C] tabular-nums">
                            ambang {rhAmbang}%
                          </p>
                        </div>
                      </article>
                    );
                  })()}

                  {/* Cuaca BMKG */}
                  <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EB] text-[#161815]">
                          {bmkg?.hujan ? (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M20 16.2A4.5 4.5 0 0 0 17.5 8h-1.8A7 7 0 1 0 4 14.9" />
                              <path d="M8 19v2m4-3v2m4-1v2" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                            </svg>
                          )}
                        </span>
                        <span className="text-sm font-bold text-[#161815]">Cuaca</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => fetchBmkgForecast()}
                        title={`Perbarui BMKG (${bmkgAgeMinutes ?? 0} menit lalu)`}
                        className="cursor-pointer text-xs font-medium text-[#8A867C] transition-colors hover:text-[#C58315]"
                      >
                        {bmkgState.status === 'loading' ? 'Memuat...' : 'BMKG'}
                      </button>
                    </div>

                    {bmkg && (
                      <>
                        <div className="mt-5 flex items-center justify-between gap-2">
                          <span className="text-[36px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                            {bmkg.rhLuar}
                            <span className="ml-0.5 text-lg font-bold">%</span>
                          </span>
                          <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#161815] tabular-nums">
                            {bmkg.suhuLuar}°C
                          </span>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 border-t border-dashed border-[#E5E0D5] pt-3 text-xs">
                          <button
                            type="button"
                            onClick={onDetectLocation}
                            title={locationLabel || bmkg.locationLabel || adm4}
                            className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 font-medium text-[#343631] hover:text-[#C58315]"
                          >
                            <svg className="h-3.5 w-3.5 shrink-0 text-[#555852]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                            <span className="truncate">
                              {(locationLabel || bmkg.locationLabel || (adm4 ? `Wilayah ${adm4}` : 'Lokasi contoh'))
                                .split(',')[0]
                                .trim()}
                            </span>
                          </button>
                          <span className="shrink-0 text-[11px] font-medium text-[#8A867C] tabular-nums">
                            {bmkgAgeMinutes} mnt
                          </span>
                        </div>
                      </>
                    )}
                  </article>

                  {/* Sensor (RSSI & Uptime) */}
                  {(() => {
                    const signalLevel = getSignalLevel(latest.rssi);
                    const barHeights = ['h-2', 'h-3.5', 'h-5', 'h-6.5'];
                    return (
                      <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EB] text-[#161815]">
                              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                                <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                                <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                                <circle cx="12" cy="20" r="1" fill="currentColor" />
                              </svg>
                            </span>
                            <span className="text-sm font-bold text-[#161815]">Sensor</span>
                          </div>
                        </div>

                        <div className="mt-5 flex items-end justify-between gap-2">
                          <span className="text-[36px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                            {latest.rssi !== null ? latest.rssi : 'N/A'}
                            {latest.rssi !== null && (
                              <span className="ml-1 text-lg font-bold text-[#8A867C]">dBm</span>
                            )}
                          </span>
                          <div className="flex items-end gap-1 pb-0.5" aria-label={`Sinyal ${signalLevel} dari 4 bar`}>
                            {barHeights.map((hCls, idx) => (
                              <span
                                key={hCls}
                                className={`w-1.5 rounded-full ${hCls} ${
                                  idx < signalLevel ? 'bg-[#C58315]' : 'bg-[#E5E0D5]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <p className="mt-5 pt-3 text-xs font-medium text-[#8A867C]">
                          Menyala {formatUptimeVerbose(latest.uptimeSec)}
                        </p>
                      </article>
                    );
                  })()}
                </div>
              </section>

              <section className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <TelemetryChart
                    title="RH Dalam Wadah A vs B"
                    subtitle="Deret waktu kelembapan relatif, ambang batas, penanda aksi B, dan RH luar BMKG."
                    data={chartRows}
                    keyA="rhA"
                    keyB="rhB"
                    keyOutdoor={bmkg ? 'rhLuar' : undefined}
                    unit="%"
                    minAxis={Math.min(50, ...rhChartValues.map((v) => Math.floor(v - 3)))}
                    maxAxis={Math.max(85, ...rhChartValues.map((v) => Math.ceil(v + 3)))}
                    threshold={rhAmbang}
                    showVentMarkers
                    badgeLabel={dataset.isSample ? 'Contoh Uji' : 'Data Terukur'}
                  />
                </div>
                <div className="lg:col-span-5">
                  <TelemetryChart
                    title="Suhu Dalam Wadah A vs B"
                    subtitle="Grafik suhu pendukung pembacaan RH."
                    data={rows}
                    keyA="suhuA"
                    keyB="suhuB"
                    unit="°C"
                    minAxis={Math.min(20, ...rows.map((r) => Math.floor(Math.min(r.suhuA, r.suhuB) - 2)))}
                    maxAxis={Math.max(36, ...rows.map((r) => Math.ceil(Math.max(r.suhuA, r.suhuB) + 2)))}
                    badgeLabel={dataset.isSample ? 'Contoh Uji' : 'Data Terukur'}
                  />
                </div>
              </section>

              <article className="overflow-x-auto rounded-2xl border border-[#E5E0D5] bg-white shadow-[0_1px_3px_rgba(22,24,21,0.03),0_4px_12px_rgba(22,24,21,0.02)]">
                <div className="flex items-center justify-between border-b border-[#EFECE4] px-6 py-4">
                  <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
                    Ringkasan Perbandingan (T1 &amp; T2)
                  </h2>
                  <span className="text-[11px] font-medium text-[#8A867C]">
                    {rows.length} titik pengamatan
                  </span>
                </div>
                <table className="w-full min-w-[420px] border-collapse text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#E5E0D5] bg-[#FBF9F5] text-[11px] font-semibold uppercase tracking-wider text-[#555852]">
                    <tr>
                      <th className="px-6 py-3.5">Metrik</th>
                      <th className="px-6 py-3.5 text-right">A (Kontrol)</th>
                      <th className="px-6 py-3.5 text-right text-[#9A630A]">B (Perlakuan)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    <tr className="transition-colors hover:bg-[#FBF9F5]/80">
                      <th scope="row" className="px-6 py-4 font-medium text-[#343631]">
                        Rata-rata RH
                      </th>
                      <td className="px-6 py-4 text-right font-semibold text-[#161815] tabular-nums">
                        {metrics.avgRhA}%
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-[#9A630A] tabular-nums">
                        {metrics.avgRhB}%
                      </td>
                    </tr>
                    <tr className="transition-colors hover:bg-[#FBF9F5]/80">
                      <th scope="row" className="px-6 py-4 font-medium text-[#343631]">
                        % sampel di atas ambang ({rhAmbang}%)
                      </th>
                      <td className="px-6 py-4 text-right font-semibold text-[#161815] tabular-nums">
                        {metrics.pctAboveA}%
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-[#9A630A] tabular-nums">
                        {metrics.pctAboveB}%
                      </td>
                    </tr>
                    <tr className="transition-colors hover:bg-[#FBF9F5]/80">
                      <th scope="row" className="px-6 py-4 font-medium text-[#343631]">
                        Aksi buka tercatat (Log Aksi)
                      </th>
                      <td className="px-6 py-4 text-right font-semibold text-[#161815] tabular-nums">
                        {metrics.ventCountA} kali
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-[#9A630A] tabular-nums">
                        {metrics.ventCountB} kali
                      </td>
                    </tr>
                  </tbody>
                </table>
              </article>
            </>
          )}

          {activeTab === 'ai' && (
            <AiAnalysisTab
              rows={rows}
              rhAmbang={rhAmbang}
              deltaMin={deltaMin}
              outdoorRh={bmkg?.rhLuar}
            />
          )}

          {activeTab === 'data' && latest && metrics && (
            <DataHealthTab
              rows={rows}
              metrics={metrics}
              latest={latest}
              bmkgState={bmkgState}
              adm4={adm4}
              onFetchBmkg={() => fetchBmkgForecast()}
              incidents={incidents}
              onAddIncident={handleAddIncident}
            />
          )}

          {activeTab === 'aksi' && (
            <section className="space-y-6">
              <form
                onSubmit={handleAddAction}
                className="rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)]"
              >
                <h1 className="text-base font-bold tracking-tight text-[#161815]">
                  Catat Aksi Buka / Tutup
                </h1>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <select
                    value={nodeInput}
                    onChange={(e) => setNodeInput(e.target.value)}
                    aria-label="Pilih wadah"
                    className="min-h-[42px] rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-3.5 text-xs font-semibold text-[#161815] focus:border-[#C58315] focus:bg-white focus:outline-none"
                  >
                    <option value="Wadah A">Wadah A</option>
                    <option value="Wadah B">Wadah B</option>
                  </select>
                  <select
                    value={aksiInput}
                    onChange={(e) => setAksiInput(e.target.value)}
                    aria-label="Pilih tindakan"
                    className="min-h-[42px] rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-3.5 text-xs font-semibold text-[#161815] focus:border-[#C58315] focus:bg-white focus:outline-none"
                  >
                    <option value="BUKA">BUKA</option>
                    <option value="TUTUP">TUTUP</option>
                  </select>
                  <input
                    type="text"
                    value={catatanInput}
                    onChange={(e) => setCatatanInput(e.target.value)}
                    placeholder="Catatan singkat atau gangguan..."
                    className="min-h-[42px] rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-3.5 text-xs text-[#161815] placeholder:text-[#8A867C] focus:border-[#C58315] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#262924] to-[#161815] px-5 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(22,24,21,0.16)] transition-all hover:from-[#D28E1C] hover:to-[#B5750D] hover:shadow-[0_4px_14px_rgba(197,131,21,0.28)] active:scale-[0.98]"
                  >
                    Simpan Aksi
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto rounded-2xl border border-[#E5E0D5] bg-white shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
                <div className="flex items-center justify-between border-b border-[#EFECE4] px-6 py-4">
                  <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
                    Riwayat Aksi
                  </h2>
                  {actionLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportActionsCsv}
                      className="cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-4 py-1.5 text-xs font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#F5F2EB]/60 active:scale-[0.98]"
                    >
                      Ekspor CSV
                    </button>
                  )}
                </div>

                {actionLogs.length === 0 ? (
                  <p className="p-6 text-sm text-[#555852]">
                    Belum ada aksi buka/tutup yang dicatat pada sesi ini.
                  </p>
                ) : (
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                    <thead className="border-b border-[#E5E0D5] bg-[#FBF9F5] text-[11px] font-semibold uppercase tracking-wider text-[#555852]">
                      <tr>
                        <th className="px-6 py-3.5">Waktu</th>
                        <th className="px-6 py-3.5">Wadah</th>
                        <th className="px-6 py-3.5">Aksi</th>
                        <th className="px-6 py-3.5">Pencatat</th>
                        <th className="px-6 py-3.5">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE4]">
                      {actionLogs.map((row) => (
                        <tr key={row.id} className="transition-colors hover:bg-[#FBF9F5]">
                          <td className="px-6 py-3.5 font-semibold text-[#161815] tabular-nums">
                            {row.waktu}
                          </td>
                          <td className="px-6 py-3.5 font-medium text-[#343631]">{row.node}</td>
                          <td className="px-6 py-3.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                String(row.aksi).toUpperCase().includes('BUKA')
                                  ? 'bg-[#FFF9EE] text-[#9A630A]'
                                  : 'bg-[#F5F2EB] text-[#555852]'
                              }`}
                            >
                              {row.aksi}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-[#555852]">{row.pencatat}</td>
                          <td className="px-6 py-3.5 text-[#555852]">{row.catatan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          )}

          {activeTab === 'pengaturan' && (
            <form
              onSubmit={handleSaveSettings}
              className="space-y-6 rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)] sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-base font-bold tracking-tight text-[#161815]">
                  Pengaturan &amp; Koneksi Data
                </h1>
                {dbInfo && (
                  <span className="rounded-full border border-[#E5E0D5] bg-[#FBF9F5] px-3 py-1 text-[11px] font-semibold text-[#555852]">
                    DB: {dbInfo.engine} ({dbInfo.database})
                  </span>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="cfg-rh" className="block text-xs font-semibold text-[#343631]">
                    Ambang Batas RH (%)
                  </label>
                  <input
                    id="cfg-rh"
                    type="number"
                    min={50}
                    max={85}
                    value={rhAmbang}
                    onChange={(e) => setRhAmbang(Number(e.target.value))}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-sm font-semibold text-[#161815] tabular-nums focus:border-[#C58315] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-delta" className="block text-xs font-semibold text-[#343631]">
                    Selisih Minimum Delta (%)
                  </label>
                  <input
                    id="cfg-delta"
                    type="number"
                    min={1}
                    max={15}
                    value={deltaMin}
                    onChange={(e) => setDeltaMin(Number(e.target.value))}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-sm font-semibold text-[#161815] tabular-nums focus:border-[#C58315] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-interval" className="block text-xs font-semibold text-[#343631]">
                    Interval Sensor (detik)
                  </label>
                  <input
                    id="cfg-interval"
                    type="number"
                    min={10}
                    max={600}
                    value={sampleIntervalSec}
                    onChange={(e) => setSampleIntervalSec(Number(e.target.value))}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-sm font-semibold text-[#161815] tabular-nums focus:border-[#C58315] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-hours" className="block text-xs font-semibold text-[#343631]">
                    Durasi Uji (jam)
                  </label>
                  <input
                    id="cfg-hours"
                    type="number"
                    min={1}
                    max={72}
                    value={experimentHours}
                    onChange={(e) => setExperimentHours(Number(e.target.value))}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-sm font-semibold text-[#161815] tabular-nums focus:border-[#C58315] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="col-span-full">
                  <label htmlFor="cfg-adm4" className="block text-xs font-semibold text-[#343631]">
                    Kode Wilayah BMKG (adm4) &amp; Lokasi Saat Ini
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-2.5">
                    <input
                      id="cfg-adm4"
                      type="text"
                      value={adm4}
                      onChange={(e) => setAdm4(e.target.value)}
                      placeholder="Otomatis dari lokasi atau isi manual"
                      className="min-h-[42px] min-w-[180px] flex-1 rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-sm text-[#161815] placeholder:text-[#8A867C] focus:border-[#C58315] focus:bg-white focus:outline-none"
                    />
                    {onDetectLocation && (
                      <button
                        type="button"
                        onClick={onDetectLocation}
                        className="min-h-[42px] shrink-0 cursor-pointer rounded-full border border-[#E8C98E] bg-[#FFF9EE] px-4 text-xs font-semibold text-[#9A630A] transition-all hover:bg-[#FBF3E2] active:scale-[0.98]"
                      >
                        {locationState?.status === 'locating' ? 'Mendeteksi...' : 'Gunakan Lokasi Saat Ini'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fetchBmkgForecast(adm4)}
                      className="min-h-[42px] shrink-0 cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#F5F2EB]/60 active:scale-[0.98]"
                    >
                      Cek BMKG
                    </button>
                  </div>
                  {locationState?.error && (
                    <p className="mt-1.5 text-xs font-semibold text-[#C05621]">{locationState.error}</p>
                  )}
                  {bmkgState.status === 'error' && (
                    <p className="mt-1.5 text-xs font-semibold text-[#C05621]">{bmkgState.error}</p>
                  )}
                  {bmkgEndpoint && (
                    <p className="font-mono-tech mt-1.5 truncate text-[11px] font-medium text-[#555852]" title={bmkgEndpoint}>
                      Endpoint aktif: {bmkgEndpoint}
                    </p>
                  )}
                  {bmkgState.status === 'ready' && bmkg && !bmkg.isSample && (
                    <p className="mt-1 text-xs font-semibold text-emerald-700">
                      BMKG aktif ({locationLabel || bmkg.locationLabel || adm4}): {bmkg.kondisi}, RH luar {bmkg.rhLuar}%
                    </p>
                  )}
                </div>
                <div className="col-span-full">
                  <p className="text-xs font-semibold text-[#343631]">
                    Jalur Komunikasi NodeMCU
                  </p>
                  <p className="mt-0.5 text-xs text-[#555852]">
                    Pilih jalur kirim data sensor. Boleh dibiarkan ke Backend Lokal dahulu atau dikosongkan sampai Apps Script siap.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={() => setConnectionMode('local')}
                      className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                        connectionMode === 'local'
                          ? 'border-[#C58315] bg-[#FFF9EE]'
                          : 'border-[#E5E0D5] bg-[#FBF9F5] hover:border-[#161815]/40'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#161815]">
                        Backend Lokal (HTTP &amp; WS)
                      </p>
                      <p className="mt-1 text-[11px] text-[#555852]">
                        NodeMCU kirim lewat HTTP GET atau WebSocket langsung ke port 3010.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectionMode('mqtt')}
                      className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                        connectionMode === 'mqtt'
                          ? 'border-[#C58315] bg-[#FFF9EE]'
                          : 'border-[#E5E0D5] bg-[#FBF9F5] hover:border-[#161815]/40'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#161815]">
                        MQTT (EMQX / Broker)
                      </p>
                      <p className="mt-1 text-[11px] text-[#555852]">
                        Komunikasi dua arah real-time via EMQX Cloud/Publik atau Mosquitto lokal.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectionMode('apps_script')}
                      className={`cursor-pointer rounded-xl border p-4 text-left transition-all ${
                        connectionMode === 'apps_script'
                          ? 'border-[#C58315] bg-[#FFF9EE]'
                          : 'border-[#E5E0D5] bg-[#FBF9F5] hover:border-[#161815]/40'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#161815]">
                        Google Sheets (Apps Script)
                      </p>
                      <p className="mt-1 text-[11px] text-[#555852]">
                        NodeMCU mencatat ke Google Sheets, lalu dashboard sinkronisasi otomatis.
                      </p>
                    </button>
                  </div>
                </div>

                {connectionMode === 'local' && (
                  <div className="col-span-full space-y-3 rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] p-4">
                    <div>
                      <label htmlFor="cfg-local-url" className="block text-xs font-semibold text-[#343631]">
                        Alamat Ingest HTTP NodeMCU Lokal
                      </label>
                      <div className="mt-1.5 flex gap-2.5">
                        <input
                          id="cfg-local-url"
                          type="text"
                          readOnly
                          value={localIngestUrl || 'http://localhost:3010/api/log'}
                          className="font-mono-tech min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-white px-4 text-xs font-medium text-[#161815]"
                        />
                        <button
                          type="button"
                          onClick={handleCopyLocalUrl}
                          className="min-h-[42px] shrink-0 cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#F5F2EB]/60 active:scale-[0.98]"
                        >
                          {copiedUrl ? 'Tersalin' : 'Salin URL'}
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor="cfg-ws-url" className="block text-xs font-semibold text-[#343631]">
                          Alamat WebSocket Broker Firmware (2 Arah Real-Time)
                        </label>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#555852]">
                          Firmware aktif: {wsStatus?.firmwareClients ?? 0} | Pesan: {wsStatus?.messageCount ?? 0}
                        </span>
                      </div>
                      <div className="mt-1.5 flex gap-2.5">
                        <input
                          id="cfg-ws-url"
                          type="text"
                          readOnly
                          value={wsStatus?.localWsUrl || 'ws://localhost:3010/ws/firmware'}
                          className="font-mono-tech min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-white px-4 text-xs font-medium text-[#161815]"
                        />
                        <button
                          type="button"
                          onClick={handleCopyWsUrl}
                          className="min-h-[42px] shrink-0 cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#F5F2EB]/60 active:scale-[0.98]"
                        >
                          {copiedWsUrl ? 'Tersalin' : 'Salin WS'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {connectionMode === 'mqtt' && (
                  <div className="col-span-full space-y-4 rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#161815]">Konfigurasi Broker EMQX / MQTT</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            mqttStatus?.state === 'connected'
                              ? 'bg-emerald-50 text-emerald-700'
                              : mqttStatus?.state === 'error'
                                ? 'bg-[#FFF5F0] text-[#C05621]'
                                : 'bg-white text-[#555852]'
                          }`}
                        >
                          {mqttStatus?.state === 'connected'
                            ? `Terhubung (${mqttStatus.messageCount || 0} pesan)`
                            : mqttStatus?.state === 'connecting'
                              ? 'Menghubungkan...'
                              : mqttStatus?.state === 'error'
                                ? 'Gagal terhubung'
                                : 'Belum aktif (simpan dulu)'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setMqttBrokerUrl('mqtt://broker.emqx.io:1883')}
                          className="cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-3 py-1 text-[11px] font-semibold text-[#161815] hover:border-[#161815]"
                        >
                          EMQX TCP (1883)
                        </button>
                        <button
                          type="button"
                          onClick={() => setMqttBrokerUrl('ws://broker.emqx.io:8083/mqtt')}
                          className="cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-3 py-1 text-[11px] font-semibold text-[#161815] hover:border-[#161815]"
                        >
                          EMQX WebSocket (8083)
                        </button>
                        <button
                          type="button"
                          onClick={() => setMqttBrokerUrl('mqtt://127.0.0.1:1883')}
                          className="cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-3 py-1 text-[11px] font-semibold text-[#161815] hover:border-[#161815]"
                        >
                          Broker Lokal (1883)
                        </button>
                        <button
                          type="button"
                          onClick={handleTestMqtt}
                          disabled={mqttTesting}
                          className="cursor-pointer rounded-full border border-[#E8C98E] bg-[#FFF9EE] px-3 py-1 text-[11px] font-bold text-[#9A630A] hover:bg-[#FBF3E2] disabled:opacity-60"
                        >
                          {mqttTesting ? 'Menguji...' : 'Uji Kirim MQTT'}
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="cfg-mqtt-url" className="block text-[11px] font-semibold text-[#343631]">
                          URL Broker MQTT (EMQX Publik / EMQX Cloud / Lokal)
                        </label>
                        <input
                          id="cfg-mqtt-url"
                          type="text"
                          value={mqttBrokerUrl}
                          onChange={(e) => setMqttBrokerUrl(e.target.value)}
                          placeholder="mqtt://broker.emqx.io:1883"
                          className="font-mono-tech mt-1 min-h-[40px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 text-xs text-[#161815]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-mqtt-sub" className="block text-[11px] font-semibold text-[#343631]">
                          Topic Telemetri (Subscribe)
                        </label>
                        <input
                          id="cfg-mqtt-sub"
                          type="text"
                          value={mqttTelemetryTopic}
                          onChange={(e) => setMqttTelemetryTopic(e.target.value)}
                          className="font-mono-tech mt-1 min-h-[40px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 text-xs text-[#161815]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-mqtt-pub" className="block text-[11px] font-semibold text-[#343631]">
                          Topic Keputusan LED (Publish)
                        </label>
                        <input
                          id="cfg-mqtt-pub"
                          type="text"
                          value={mqttDecisionTopic}
                          onChange={(e) => setMqttDecisionTopic(e.target.value)}
                          className="font-mono-tech mt-1 min-h-[40px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 text-xs text-[#161815]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-mqtt-user" className="block text-[11px] font-semibold text-[#343631]">
                          Username MQTT (Opsional, untuk EMQX Cloud)
                        </label>
                        <input
                          id="cfg-mqtt-user"
                          type="text"
                          value={mqttUsername}
                          onChange={(e) => setMqttUsername(e.target.value)}
                          placeholder="Kosongkan jika broker publik/lokal"
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 text-xs text-[#161815]"
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-mqtt-pass" className="block text-[11px] font-semibold text-[#343631]">
                          Password MQTT (Opsional)
                        </label>
                        <input
                          id="cfg-mqtt-pass"
                          type="password"
                          value={mqttPassword}
                          onChange={(e) => setMqttPassword(e.target.value)}
                          placeholder="••••••••"
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 text-xs text-[#161815]"
                        />
                      </div>
                    </div>

                    {mqttStatus?.error && (
                      <p className="text-xs font-semibold text-[#C05621]">{mqttStatus.error}</p>
                    )}
                  </div>
                )}

                {connectionMode === 'apps_script' && (
                  <div className="col-span-full">
                    <label htmlFor="cfg-url" className="block text-xs font-semibold text-[#343631]">
                      URL Endpoint Google Apps Script (Opsional)
                    </label>
                    <div className="mt-1.5 flex gap-2.5">
                      <input
                        id="cfg-url"
                        type="url"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/..."
                        className="min-h-[42px] w-full rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-sm text-[#161815] placeholder:text-[#8A867C] focus:border-[#C58315] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleFetchEndpoint}
                        className="min-h-[42px] shrink-0 cursor-pointer rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#F5F2EB]/60 active:scale-[0.98]"
                      >
                        Tarik Data
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {savedNotice && (
                <p className="rounded-xl border border-[#E8C98E] bg-[#FFF9EE] px-4 py-2.5 text-xs font-semibold text-[#9A630A]">
                  {savedNotice}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-full bg-gradient-to-b from-[#262924] to-[#161815] px-6 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(22,24,21,0.16)] transition-all hover:from-[#D28E1C] hover:to-[#B5750D] hover:shadow-[0_4px_14px_rgba(197,131,21,0.28)] active:scale-[0.98]"
              >
                Simpan Pengaturan
              </button>
            </form>
          )}
        </main>

        <footer className="mt-auto border-t border-[#E5E0D5]/80 px-4 py-3.5 pb-20 text-[11px] text-[#8A867C] sm:px-6 md:pb-4 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-1.5 sm:flex-row sm:items-center">
            <p className="font-medium text-[#555852]">Sumber data prakiraan: BMKG</p>
            <p>Studi pendahuluan, skala model, bukan gudang sungguhan</p>
          </div>
        </footer>
      </div>

      {/* Bottom Nav Mobile PWA (5 Menu) */}
      <nav
        aria-label="Navigasi dashboard seluler"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E0D5] bg-[#FBF9F5]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="grid grid-cols-5 px-1 py-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[50px] w-full flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold transition-colors ${
                    active ? 'bg-[#FFF9EE] text-[#9A630A]' : 'text-[#555852]'
                  }`}
                >
                  <SidebarIcon id={item.id} />
                  <span>{item.short}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
