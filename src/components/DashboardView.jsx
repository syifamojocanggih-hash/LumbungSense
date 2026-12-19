import { useEffect, useRef, useState } from 'react';
import TelemetryChart from './dashboard/TelemetryChart';
import AiBungSenseTab from './dashboard/AiBungSenseTab';
import DataHealthTab from './dashboard/DataHealthTab';
import LogAuditTab from './dashboard/LogAuditTab';
import DecisionHeroBanner from './dashboard/DecisionHeroBanner';
import { apiClient } from '../utils/apiClient';
import {
  SAMPLE_CSV,
  computeMetrics,
  parseTelemetryCsv,
} from '../utils/telemetryParser';

const NAV_ITEMS = [
  { id: 'live', label: 'Pemantauan', short: 'Pantau' },
  { id: 'ai', label: 'AI BungSense', short: 'BungSense' },
  { id: 'data', label: 'Data & BMKG', short: 'Data' },
  { id: 'aksi', label: 'Log Audit', short: 'Audit' },
  { id: 'pengaturan', label: 'Konfigurasi', short: 'Konfig' },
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
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
          <path d="M12 7.5l.9 2.1L15 10.5l-2.1.9L12 13.5l-.9-2.1L9 10.5l2.1-.9L12 7.5Z" />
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
  const [commandBusyKey, setCommandBusyKey] = useState('');
  const [confirmOpenWadah, setConfirmOpenWadah] = useState('');
  const [selectedTimeIdx, setSelectedTimeIdx] = useState(null);
  const [manualTimeInput, setManualTimeInput] = useState('');
  const [manualTimeNote, setManualTimeNote] = useState('');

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
    if (command === 'OPEN' && confirmOpenWadah !== wadah) {
      setConfirmOpenWadah(wadah);
      return;
    }
    setConfirmOpenWadah('');

    setDataError('');
    setSavedNotice('');
    setCommandBusyKey(`${wadah}-${command}`);
    try {
      const res = await apiClient.deviceCommand(wadah, command);
      if (res.decision) setBackendDecision(res.decision);
      if (res.entry) setActionLogs((prev) => [res.entry, ...prev]);
      setSavedNotice(
        command === 'OPEN'
          ? `Perintah BUKA DARURAT Lumbung ${wadah} terkirim ke ESP8266.`
          : `Perintah TUTUP Lumbung ${wadah} terkirim ke ESP8266.`
      );
      setTimeout(() => setSavedNotice(''), 4000);
    } catch (err) {
      setDataError(err.message);
    } finally {
      setCommandBusyKey('');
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
            <img
              src="/brand/lumbungsense-icon.svg"
              alt="LumbungSense"
              className="h-9 w-9 shrink-0 rounded-xl shadow-[0_2px_8px_rgba(14,52,66,0.18)]"
            />
            <div className="leading-tight">
              <span className="block text-[15px] font-extrabold tracking-tight text-[#161815]">
                Lumbung<span className="text-[#C58315]">Sense</span>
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
            <span className="flex items-center gap-2 text-base font-extrabold tracking-tight text-[#161815] md:hidden">
              <img
                src="/brand/lumbungsense-icon.svg"
                alt="LumbungSense"
                className="h-8 w-8 shrink-0 rounded-lg"
              />
              <span>
                Lumbung<span className="text-[#C58315]">Sense</span>
              </span>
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

          {savedNotice && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-xs font-semibold text-emerald-800"
            >
              {savedNotice}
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
              {(() => {
                const rhPct = Math.min(100, Math.max(0, Number(latest.rhB) || 0));
                const radius = 30;
                const circumference = 2 * Math.PI * radius;
                const dashOffset = circumference * (1 - rhPct / 100);
                const thresholdAngle = (Math.min(100, Math.max(0, Number(rhAmbang) || 70)) / 100) * 360;
                const ringColor = shouldOpenB ? '#E2A84B' : '#D99B38';
                const activeTimeIdx =
                  selectedTimeIdx !== null && selectedTimeIdx >= 0 && selectedTimeIdx < rows.length
                    ? selectedTimeIdx
                    : Math.max(0, rows.length - 1);

                // Bangun hingga 3 pilihan jam genap (kelipatan 1 jam WIB) terbaru yang memiliki data
                const HOUR_MS = 60 * 60 * 1000;
                const rowsWithMs = rows.map((row, idx) => {
                  const raw = row.rawTimestamp;
                  let parsed = raw ? new Date(raw) : null;
                  if (parsed && Number.isNaN(parsed.getTime()) && typeof raw === 'string') {
                    const norm = raw.includes(' ') && !raw.includes('T') ? raw.replace(' ', 'T') : raw;
                    parsed = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(norm) ? `${norm}+07:00` : norm);
                  }
                  const ms = parsed && !Number.isNaN(parsed.getTime()) ? parsed.getTime() : null;
                  return { idx, row, ms };
                });

                const validTimed = rowsWithMs.filter((item) => item.ms !== null);
                const hourlyPresets = [];
                if (validTimed.length > 0) {
                  const maxMs = Math.max(...validTimed.map((x) => x.ms));
                  const minMs = Math.min(...validTimed.map((x) => x.ms));
                  const startHourMs = Math.floor(maxMs / HOUR_MS) * HOUR_MS;

                  for (let hMs = startHourMs; hMs >= minMs - 15 * 60 * 1000 && hourlyPresets.length < 3; hMs -= HOUR_MS) {
                    let best = null;
                    let bestDiff = Infinity;
                    for (const item of validTimed) {
                      const diff = Math.abs(item.ms - hMs);
                      if (diff < bestDiff) {
                        bestDiff = diff;
                        best = item;
                      }
                    }
                    if (best && bestDiff <= 15 * 60 * 1000) {
                      const label = new Date(hMs)
                        .toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'Asia/Jakarta',
                        })
                        .replace(':', '.');
                      hourlyPresets.push({ label, idx: best.idx, hMs });
                    }
                  }
                  hourlyPresets.reverse();
                }

                const getWibMinutes = (item) => {
                  if (item.ms !== null) {
                    const parts = new Date(item.ms)
                      .toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                        timeZone: 'Asia/Jakarta',
                      })
                      .split(':');
                    return Number(parts[0]) * 60 + Number(parts[1]);
                  }
                  return toMinutesOfDay(item.row.waktu);
                };

                const handleCheckManualTime = (e) => {
                  e.preventDefault();
                  const m = String(manualTimeInput || '').trim().match(/^(\d{1,2}):(\d{2})$/);
                  if (!m || rows.length === 0) return;
                  const targetMin = Number(m[1]) * 60 + Number(m[2]);

                  let bestIdx = -1;
                  let bestDiff = Infinity;
                  for (let i = rowsWithMs.length - 1; i >= 0; i--) {
                    const rowMin = getWibMinutes(rowsWithMs[i]);
                    if (rowMin === null) continue;
                    const rawDiff = Math.abs(rowMin - targetMin);
                    const diff = Math.min(rawDiff, 1440 - rawDiff);
                    if (diff < bestDiff) {
                      bestDiff = diff;
                      bestIdx = i;
                    }
                  }

                  if (bestIdx >= 0) {
                    setSelectedTimeIdx(bestIdx);
                    const matchedLabel = rows[bestIdx]?.waktu || '';
                    setManualTimeNote(
                      bestDiff <= 1
                        ? `${matchedLabel} WIB`
                        : `Terdekat: ${matchedLabel} WIB`
                    );
                  }
                };

                return (
                  <div className="space-y-5">
                    {/* 1. CampusFlow-inspired Reactive Decision Hero Banner */}
                    <DecisionHeroBanner
                      latest={latest}
                      bmkg={bmkg}
                      rhAmbang={rhAmbang}
                      shouldOpenB={shouldOpenB}
                      saranAlasan={saranAlasan}
                      onOpenPrediction={() => setActiveTab('data')}
                      onOpenLog={() => setActiveTab('aksi')}
                    />

                    {/* 2. Kontrol Servo Darurat */}
                    <section
                      aria-label="Kontrol servo darurat"
                      className="rounded-2xl border border-[#F0DFBE] bg-[#FDF7EC] p-5 sm:p-6"
                    >
                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <div>
                          <h2 className="text-sm font-extrabold text-[#161815]">
                            Kontrol servo darurat
                          </h2>
                          <p className="mt-0.5 text-xs text-[#555852]">
                            Buka darurat menjadi override sampai ditutup kembali.
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9A630A]">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              mqttStatus?.state === 'connected' ? 'bg-[#C58315]' : 'bg-[#D4CEC0]'
                            }`}
                          />
                          MQTT: {mqttStatus?.state === 'connected' ? 'Terhubung' : 'Belum terhubung'}
                        </span>
                      </div>

                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                        {['A', 'B'].map((wadah) => {
                          const isOpening = commandBusyKey === `${wadah}-OPEN`;
                          const isClosing = commandBusyKey === `${wadah}-CLOSE`;
                          const isAnyBusy = Boolean(commandBusyKey);
                          const isConfirming = confirmOpenWadah === wadah;

                          return (
                            <div
                              key={wadah}
                              className="rounded-xl border border-[#EBE2CF] bg-white p-4"
                            >
                              <div>
                                <p className="text-sm font-bold text-[#161815]">
                                  Lumbung {wadah}
                                </p>
                                <p className="mt-0.5 text-[11px] font-medium text-[#8A867C]">
                                  Servo {wadah === 'A' ? 'D1 / GPIO5' : 'D6 / GPIO12'}
                                </p>
                              </div>

                              <div className="mt-4 grid grid-cols-2 gap-2.5">
                                {isConfirming ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleEmergencyCommand(wadah, 'OPEN')}
                                      disabled={isAnyBusy}
                                      className="min-h-[38px] cursor-pointer rounded-lg bg-[#C05621] px-3 text-[11px] font-bold text-white transition-colors hover:bg-[#9E4518] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {isOpening ? 'Mengirim...' : `Yakin BUKA ${wadah}?`}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmOpenWadah('')}
                                      className="min-h-[38px] cursor-pointer rounded-lg border border-[#D4CEC0] bg-white px-3 text-[11px] font-semibold text-[#555852] hover:border-[#161815]"
                                    >
                                      Batal
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleEmergencyCommand(wadah, 'OPEN')}
                                      disabled={isAnyBusy}
                                      className="min-h-[38px] cursor-pointer rounded-lg border border-[#E5BFB0] bg-[#FDF1EC] px-3 text-[11px] font-bold tracking-wide text-[#B8521E] transition-colors hover:bg-[#FADFD4] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {isOpening ? 'Mengirim...' : `BUKA ${wadah}`}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleEmergencyCommand(wadah, 'CLOSE')}
                                      disabled={isAnyBusy}
                                      className="min-h-[38px] cursor-pointer rounded-lg border border-[#D4CEC0] bg-white px-3 text-[11px] font-bold tracking-wide text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {isClosing ? 'Mengirim...' : `TUTUP ${wadah}`}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    {/* 3. RH Dalam Wadah A vs B + 3 Kartu Ringkasan (T1 & T2) */}
                    <section aria-label="Ringkasan perbandingan Wadah A dan B" className="space-y-3.5 pt-2">
                      <div>
                        <h2 className="text-xl font-extrabold tracking-tight text-[#161815]">
                          RH Dalam Wadah A vs B
                        </h2>
                        <p className="mt-0.5 text-xs font-medium text-[#555852]">
                          Ringkasan seluruh sesi
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <article className="rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
                          <p className="text-xs font-medium text-[#555852]">Rata-rata RH</p>
                          <div className="mt-2.5 grid grid-cols-2 gap-3">
                            <div>
                              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#555852]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#161815]" />
                                Wadah A
                              </span>
                              <span className="text-[28px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                                {metrics.avgRhA}
                                <span className="ml-0.5 text-sm font-bold">%</span>
                              </span>
                            </div>
                            <div className="border-l border-[#EFECE4] pl-3">
                              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#8A6D3B]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#C58315]" />
                                Wadah B
                              </span>
                              <span className="text-[28px] leading-none font-extrabold tracking-tight text-[#B5750D] tabular-nums">
                                {metrics.avgRhB}
                                <span className="ml-0.5 text-sm font-bold">%</span>
                              </span>
                            </div>
                          </div>
                        </article>

                        <article className="rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
                          <p className="text-xs font-medium text-[#555852]">
                            Sampel di atas ambang {rhAmbang}%
                          </p>
                          <div className="mt-2.5 grid grid-cols-2 gap-3">
                            <div>
                              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#555852]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#161815]" />
                                Wadah A
                              </span>
                              <span className="text-[28px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                                {metrics.pctAboveA}
                                <span className="ml-0.5 text-sm font-bold">%</span>
                              </span>
                            </div>
                            <div className="border-l border-[#EFECE4] pl-3">
                              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#8A6D3B]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#C58315]" />
                                Wadah B
                              </span>
                              <span className="text-[28px] leading-none font-extrabold tracking-tight text-[#B5750D] tabular-nums">
                                {metrics.pctAboveB}
                                <span className="ml-0.5 text-sm font-bold">%</span>
                              </span>
                            </div>
                          </div>
                        </article>

                        <article className="rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(22,24,21,0.03)]">
                          <p className="text-xs font-medium text-[#555852]">Aksi buka tercatat</p>
                          <div className="mt-2.5 grid grid-cols-2 gap-3">
                            <div>
                              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#555852]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#161815]" />
                                Wadah A
                              </span>
                              <span className="text-[28px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                                {metrics.ventCountA}
                                <span className="ml-1 text-xs font-semibold text-[#555852]">kali</span>
                              </span>
                            </div>
                            <div className="border-l border-[#EFECE4] pl-3">
                              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#8A6D3B]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#C58315]" />
                                Wadah B
                              </span>
                              <span className="text-[28px] leading-none font-extrabold tracking-tight text-[#B5750D] tabular-nums">
                                {metrics.ventCountB}
                                <span className="ml-1 text-xs font-semibold text-[#8A6D3B]">kali</span>
                              </span>
                            </div>
                          </div>
                        </article>
                      </div>
                    </section>

                    {/* 4. Shared Time Selector Strip: Default Saat ini + 3 jam bulat terbaru + input manual */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#E5E0D5] bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(22,24,21,0.02)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mr-1 shrink-0 text-xs font-semibold text-[#555852]">
                          Pilih jam (WIB)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTimeIdx(null);
                            setManualTimeInput('');
                            setManualTimeNote('');
                          }}
                          className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors ${
                            selectedTimeIdx === null
                              ? 'bg-[#161815] text-white'
                              : 'bg-[#F5F2EB]/80 text-[#555852] hover:bg-[#EAE5D9] hover:text-[#161815]'
                          }`}
                        >
                          Saat ini
                        </button>
                        {hourlyPresets.map((preset) => {
                          const active = selectedTimeIdx === preset.idx;
                          return (
                            <button
                              key={preset.hMs}
                              type="button"
                              onClick={() => {
                                setSelectedTimeIdx(preset.idx);
                                setManualTimeNote('');
                              }}
                              className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-3 text-xs font-semibold tabular-nums transition-colors ${
                                active
                                  ? 'bg-[#161815] text-white'
                                  : 'bg-[#F5F2EB]/80 text-[#555852] hover:bg-[#EAE5D9] hover:text-[#161815]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>

                      <form
                        onSubmit={handleCheckManualTime}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <label htmlFor="manual-wib-time" className="text-[11px] font-medium text-[#756F65]">
                          Cek jam lain:
                        </label>
                        <input
                          id="manual-wib-time"
                          type="time"
                          value={manualTimeInput}
                          onChange={(e) => setManualTimeInput(e.target.value)}
                          aria-label="Masukkan jam WIB manual"
                          className="min-h-[34px] rounded-lg border border-[#E5E0D5] bg-[#FBF9F5] px-2.5 text-xs font-semibold text-[#161815] tabular-nums focus:border-[#C58315] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!manualTimeInput}
                          className="min-h-[34px] cursor-pointer rounded-lg bg-[#161815] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#C58315] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Cek
                        </button>
                        {manualTimeNote && (
                          <span className="text-[11px] font-semibold text-[#9A630A] tabular-nums">
                            {manualTimeNote}
                          </span>
                        )}
                      </form>
                    </div>

                    {/* 5. Dual Charts Grid */}
                    <section className="grid gap-5 lg:grid-cols-12">
                      <div className="lg:col-span-7">
                        {(() => {
                          const rawMinRh = Math.min(...rhChartValues);
                          const rawMaxRh = Math.max(...rhChartValues);
                          const rhSpan = rawMaxRh - rawMinRh;
                          const rhPad = Math.max(2, Math.round(rhSpan * 0.14));
                          const dynMinRh = Math.max(0, Math.floor(rawMinRh - rhPad));
                          const dynMaxRh = Math.min(100, Math.ceil(rawMaxRh + rhPad));
                          const safeMaxRh = dynMaxRh - dynMinRh < 8 ? Math.min(100, dynMinRh + 8) : dynMaxRh;
                          return (
                            <TelemetryChart
                              title="Kelembapan Relatif (RH)"
                              data={chartRows}
                              keyA="rhA"
                              keyB="rhB"
                              keyOutdoor={bmkg ? 'rhLuar' : undefined}
                              unit="%"
                              minAxis={dynMinRh}
                              maxAxis={safeMaxRh}
                              threshold={rhAmbang}
                              showVentMarkers
                              activeIdx={activeTimeIdx}
                              onSelectIdx={setSelectedTimeIdx}
                            />
                          );
                        })()}
                      </div>
                      <div className="lg:col-span-5">
                        {(() => {
                          const tempVals = rows.flatMap((r) => [r.suhuA, r.suhuB]).filter(Number.isFinite);
                          const rawMinT = tempVals.length ? Math.min(...tempVals) : 25;
                          const rawMaxT = tempVals.length ? Math.max(...tempVals) : 33;
                          const centerT = (rawMinT + rawMaxT) / 2;
                          const halfSpanT = Math.max(1.5, (rawMaxT - rawMinT) * 0.8 + 0.6);
                          return (
                            <TelemetryChart
                              title="Suhu"
                              data={rows}
                              keyA="suhuA"
                              keyB="suhuB"
                              unit="°C"
                              minAxis={Number((centerT - halfSpanT).toFixed(1))}
                              maxAxis={Number((centerT + halfSpanT).toFixed(1))}
                              activeIdx={activeTimeIdx}
                              onSelectIdx={setSelectedTimeIdx}
                            />
                          );
                        })()}
                      </div>
                    </section>
                  </div>
                );
              })()}
            </>
          )}

          {activeTab === 'ai' && (
            <AiBungSenseTab
              user={user}
              rows={rows}
              latest={latest}
              metrics={metrics}
              bmkg={bmkg}
              rhAmbang={rhAmbang}
              deltaMin={deltaMin}
              shouldOpenB={shouldOpenB}
              saranAlasan={saranAlasan}
              onNavigateTab={(tabId) => setActiveTab(tabId)}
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
              rhAmbang={rhAmbang}
              deltaMin={deltaMin}
            />
          )}

          {activeTab === 'aksi' && (
            <LogAuditTab
              bmkg={bmkg}
              actionLogs={actionLogs}
              rows={rows}
              incidents={incidents}
              nodeInput={nodeInput}
              setNodeInput={setNodeInput}
              aksiInput={aksiInput}
              setAksiInput={setAksiInput}
              catatanInput={catatanInput}
              setCatatanInput={setCatatanInput}
              onAddAction={handleAddAction}
              onExportCsv={handleExportActionsCsv}
            />
          )}

          {activeTab === 'pengaturan' && (
            <form
              onSubmit={handleSaveSettings}
              className="space-y-6 rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)] sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-base font-bold tracking-tight text-[#161815]">
                  Konfigurasi &amp; Koneksi Data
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
                        className="min-h-[42px] shrink-0 cursor-pointer rounded-xl border border-[#E8C98E] bg-[#FFF9EE] px-4 text-xs font-semibold text-[#9A630A] transition-colors hover:bg-[#FBF3E2]"
                      >
                        {locationState?.status === 'locating' ? 'Mendeteksi...' : 'Gunakan Lokasi Saat Ini'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fetchBmkgForecast(adm4)}
                      className="min-h-[42px] shrink-0 cursor-pointer rounded-xl border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5]"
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
                          className="min-h-[42px] shrink-0 cursor-pointer rounded-xl border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5]"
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
                          className="min-h-[42px] shrink-0 cursor-pointer rounded-xl border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5]"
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
                        className="min-h-[42px] shrink-0 cursor-pointer rounded-xl border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-[#FBF9F5]"
                      >
                        Tarik Data
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-[#161815] px-6 text-xs font-semibold text-white transition-colors hover:bg-[#C58315]"
              >
                Simpan Konfigurasi
              </button>
            </form>
          )}
        </main>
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
