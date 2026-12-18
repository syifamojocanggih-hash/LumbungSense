import { useEffect, useRef, useState } from 'react';
import TelemetryChart from './dashboard/TelemetryChart';
import AiAnalysisTab from './dashboard/AiAnalysisTab';
import DataHealthTab from './dashboard/DataHealthTab';
import { apiClient } from '../utils/apiClient';
import {
  SAMPLE_CSV,
  computeMetrics,
  formatUptime,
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
  const cls = 'h-4 w-4 shrink-0';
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
  const fileInputRef = useRef(null);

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
  const [adm4, setAdm4] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [bmkgEndpoint, setBmkgEndpoint] = useState('');
  const [connectionMode, setConnectionMode] = useState('local');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [localIngestUrl, setLocalIngestUrl] = useState('');
  const [backendDecision, setBackendDecision] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const [actionLogs, setActionLogs] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [nodeInput, setNodeInput] = useState('Wadah B');
  const [aksiInput, setAksiInput] = useState('BUKA');
  const [catatanInput, setCatatanInput] = useState('');

  const applyDashboardPayload = (data) => {
    if (data.config) {
      setRhAmbang(data.config.rhAmbang ?? 70);
      setDeltaMin(data.config.deltaMin ?? 4);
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
    setLastRefreshedAt(
      new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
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
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      loadDashboardFromBackend({ silent: true, syncCloud: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [autoRefresh, connectionMode, webhookUrl]);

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

  const handleCsvUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setDataError('');
    setIsLoadingData(true);
    try {
      const text = await file.text();
      const parsed = parseTelemetryCsv(text);
      await apiClient.importLogs(parsed.rows);
      setDataset({
        rows: parsed.rows,
        totalRows: parsed.totalRows,
        sourceLabel: file.name,
        isSample: false,
      });
      setActiveTab('live');
    } catch (err) {
      setDataError(err.message);
    } finally {
      setIsLoadingData(false);
      event.target.value = '';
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
        adm4,
        connectionMode,
        appsScriptUrl: webhookUrl,
      });
      if (res.decision) setBackendDecision(res.decision);
      if (res.bmkg) setBmkgState({ status: 'ready', data: res.bmkg, error: '' });
      setSavedNotice('Konfigurasi disimpan ke backend.');
      setTimeout(() => setSavedNotice(''), 2500);
    } catch (err) {
      setDataError(err.message);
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

  const rows = dataset.rows;
  const latest = rows[rows.length - 1];
  const metrics = computeMetrics(rows, dataset.totalRows, rhAmbang, actionLogs);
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

  return (
    <div className="flex min-h-screen bg-[#F5F2EB] font-sans text-[#161815] antialiased">
      {/* Sidebar Desktop (5 Menu) */}
      <aside
        aria-label="Navigasi dashboard"
        className="hidden shrink-0 flex-col justify-between border-r border-[#2A2C27] bg-[#161815] text-white md:sticky md:top-0 md:flex md:h-screen md:w-60"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 shrink-0 items-center border-b border-white/10 px-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C58315] text-xs font-black text-white">
                LS
              </span>
              <span className="text-base font-extrabold tracking-tight text-white">
                LumbungSense
              </span>
            </div>
          </div>

          <nav className="space-y-1.5 p-3.5" aria-label="Menu utama dashboard">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    isActive
                      ? 'border border-white/15 bg-white/12 text-white'
                      : 'text-[#E5E0D5]/75 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <SidebarIcon id={item.id} />
                    <span>{item.label}</span>
                  </span>
                  {isActive && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#C58315]" />}
                </button>
              );
            })}
          </nav>

          <div className="flex-1" />

          <div className="border-t border-white/10 p-3.5">
            <button
              type="button"
              onClick={onLogout}
              className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-white/8 px-3 text-xs font-bold text-red-300 transition-colors hover:bg-red-950/60 hover:text-red-200"
            >
              Keluar dari Sesi
            </button>
          </div>
        </div>
      </aside>

      {/* Kolom Konten */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E5E0D5] bg-[#FBF9F5]/95 px-4 backdrop-blur-md sm:px-6 lg:px-7">
          <div className="flex items-center gap-2.5">
            <span className="text-base font-black text-[#161815] md:hidden">LumbungSense.</span>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                dataset.isSample
                  ? 'bg-[#FFF9EE] text-[#C58315]'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {dataset.sourceLabel}
            </span>
            <span className="hidden rounded-full bg-[#F5F2EB] px-3 py-1 text-[11px] font-bold text-[#555852] lg:inline-flex">
              Jalur: {connectionMode === 'apps_script' ? 'Google Sheets' : 'Backend Lokal'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              aria-pressed={autoRefresh}
              title={lastRefreshedAt ? `Pembaruan terakhir: ${lastRefreshedAt}` : 'Auto-refresh tiap 30 detik'}
              className={`hidden min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors sm:inline-flex ${
                autoRefresh
                  ? 'border-[#C58315] bg-[#FFF9EE] text-[#161815]'
                  : 'border-[#D4CEC0] bg-white text-[#555852]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  autoRefresh ? 'bg-[#C58315]' : 'bg-[#D4CEC0]'
                }`}
              />
              Auto 30d
            </button>
            <button
              type="button"
              onClick={() => loadDashboardFromBackend({ syncCloud: true })}
              className="hidden min-h-[38px] items-center rounded-full border border-[#D4CEC0] bg-white px-3.5 text-xs font-bold text-[#161815] hover:border-[#161815] sm:inline-flex"
            >
              Segarkan
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hidden min-h-[38px] items-center rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-bold text-[#161815] hover:border-[#161815] sm:inline-flex"
            >
              Impor CSV
            </button>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                aria-expanded={profileOpen}
                className="flex items-center gap-2 rounded-full border border-[#E5E0D5] bg-white py-1 pr-3.5 pl-1 hover:border-[#161815]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#161815] text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden text-xs font-bold text-[#161815] sm:inline">
                  {user.name}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute top-full right-0 z-40 mt-2 w-52 rounded-2xl border border-[#E5E0D5] bg-white p-2 shadow-xl">
                  <div className="border-b border-[#E5E0D5] px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#161815]">{user.name}</p>
                    <p className="truncate text-[11px] text-[#555852]">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="mt-1 flex w-full rounded-xl px-3 py-2 text-left text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 pb-24 sm:p-6 md:pb-8 lg:p-7">
          {dataError && (
            <div role="alert" className="rounded-2xl border border-[#C05621]/40 bg-[#FFF5F0] px-5 py-3 text-xs font-bold text-[#C05621]">
              {dataError}
            </div>
          )}

          {isLoadingData && (
            <div role="status" className="rounded-3xl border border-[#E5E0D5] bg-white p-6 text-sm font-bold text-[#161815]">
              Memuat dan memvalidasi data sensor...
            </div>
          )}

          {activeTab === 'live' && latest && metrics && (
            <>
              <section aria-label="Panel status saat ini" className="space-y-4">
                <div
                  className={`flex flex-col justify-between gap-4 rounded-3xl border p-5 shadow-xs sm:flex-row sm:items-center sm:p-6 ${
                    shouldOpenB ? 'border-[#C58315] bg-[#FFF9EE]' : 'border-[#E5E0D5] bg-white'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${
                          shouldOpenB ? 'bg-[#C58315] text-white' : 'bg-[#161815] text-white'
                        }`}
                      >
                        SARAN WADAH B: {saranLabel}
                      </span>
                      <span className="font-mono-tech text-[11px] font-semibold text-[#555852]">
                        Update: {latest.waktu} · Ambang {rhAmbang}%
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#161815]">{saranAlasan}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('ai')}
                      className="min-h-[42px] rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-bold text-[#161815] hover:bg-[#F5F2EB]"
                    >
                      Lihat Prediksi AI
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('aksi')}
                      className="min-h-[42px] rounded-full bg-[#161815] px-5 text-xs font-bold text-white hover:bg-[#C58315]"
                    >
                      Catat Aksi
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#555852]">Wadah A (Kontrol)</span>
                      <span className="text-[11px] font-semibold text-[#555852]">{latest.waktu}</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="font-mono-tech text-3xl font-black text-[#161815]">
                        {latest.rhA}%
                      </span>
                      <span className="font-mono-tech text-sm font-bold text-[#555852]">
                        {latest.suhuA}°C
                      </span>
                    </div>
                    <p className="mt-3 border-t border-[#F5F2EB] pt-2.5 text-[11px] font-bold text-[#555852]">
                      {latest.rhA > rhAmbang ? 'Melewati ambang RH' : 'Di bawah ambang RH'}
                    </p>
                  </article>

                  <article className="flex flex-col justify-between rounded-3xl border-2 border-[#161815] bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#161815]">Wadah B (Perlakuan)</span>
                      <span className="text-[11px] font-semibold text-[#555852]">{latest.waktu}</span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="font-mono-tech text-3xl font-black text-[#161815]">
                        {latest.rhB}%
                      </span>
                      <span className="font-mono-tech text-sm font-bold text-[#555852]">
                        {latest.suhuB}°C
                      </span>
                    </div>
                    <p className="mt-3 border-t border-[#F5F2EB] pt-2.5 text-[11px] font-bold text-[#161815]">
                      LED NodeMCU: {latest.ledOn ? 'Menyala' : 'Padam'}
                    </p>
                  </article>

                  <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#555852]">Prakiraan BMKG</span>
                      <div className="flex items-center gap-2">
                        {onDetectLocation && (
                          <button
                            type="button"
                            onClick={onDetectLocation}
                            className="text-[11px] font-bold text-[#555852] hover:text-[#161815] hover:underline"
                          >
                            {locationState?.status === 'locating' ? 'Mendeteksi...' : 'Lokasi Saya'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => fetchBmkgForecast()}
                          className="text-[11px] font-bold text-[#C58315] hover:underline"
                        >
                          {bmkgState.status === 'loading' ? 'Memuat...' : 'Perbarui'}
                        </button>
                      </div>
                    </div>
                    {bmkg && (
                      <>
                        <div className="mt-3 flex items-baseline justify-between">
                          <span className="font-mono-tech text-3xl font-black text-[#161815]">
                            {bmkg.rhLuar}%
                          </span>
                          <span className="font-mono-tech text-sm font-bold text-[#555852]">
                            {bmkg.suhuLuar}°C
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[11px] font-semibold text-[#161815]" title={locationLabel || bmkg.locationLabel || adm4}>
                          {locationLabel || bmkg.locationLabel || (adm4 ? `Wilayah ${adm4}` : 'Lokasi contoh')}
                        </p>
                        <p className="mt-2 border-t border-[#F5F2EB] pt-2 text-[11px] font-semibold text-[#555852]">
                          {bmkg.hujan ? 'Hujan' : 'Tidak hujan'} · Usia data {bmkgAgeMinutes} mnt
                          {bmkg.isStale ? ' (Perlu pembaruan)' : ''}
                        </p>
                      </>
                    )}
                  </article>

                  <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#555852]">Status Sistem Node</span>
                      <span className="text-[11px] font-bold text-[#161815]">
                        {rows.length} baris
                      </span>
                    </div>
                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="font-mono-tech text-2xl font-black text-[#161815]">
                        {latest.rssi !== null ? `${latest.rssi} dBm` : 'N/A'}
                      </span>
                      <span className="font-mono-tech text-xs font-bold text-[#555852]">
                        Up {formatUptime(latest.uptimeSec)}
                      </span>
                    </div>
                    <p className="mt-3 border-t border-[#F5F2EB] pt-2.5 text-[11px] font-semibold text-[#555852]">
                      Sampel terakhir: {latest.waktu}
                    </p>
                  </article>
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

              <article className="overflow-x-auto rounded-3xl border border-[#E5E0D5] bg-white shadow-xs">
                <div className="border-b border-[#E5E0D5] px-6 py-4">
                  <h2 className="text-base font-extrabold text-[#161815]">
                    Ringkasan Perbandingan (T1 &amp; T2)
                  </h2>
                </div>
                <table className="w-full min-w-[400px] border-collapse text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#E5E0D5] bg-[#F5F2EB]">
                    <tr>
                      <th className="px-6 py-3 font-extrabold">Metrik</th>
                      <th className="px-6 py-3 font-extrabold">A (Kontrol)</th>
                      <th className="px-6 py-3 font-extrabold">B (Perlakuan)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5]">
                    <tr>
                      <th scope="row" className="px-6 py-3 font-semibold">Rata-rata RH</th>
                      <td className="font-mono-tech px-6 py-3 font-bold">{metrics.avgRhA}%</td>
                      <td className="font-mono-tech px-6 py-3 font-bold">{metrics.avgRhB}%</td>
                    </tr>
                    <tr>
                      <th scope="row" className="px-6 py-3 font-semibold">
                        % sampel di atas ambang ({rhAmbang}%)
                      </th>
                      <td className="font-mono-tech px-6 py-3 font-bold">{metrics.pctAboveA}%</td>
                      <td className="font-mono-tech px-6 py-3 font-bold">{metrics.pctAboveB}%</td>
                    </tr>
                    <tr>
                      <th scope="row" className="px-6 py-3 font-semibold">
                        Aksi buka tercatat (Log Aksi)
                      </th>
                      <td className="font-mono-tech px-6 py-3 font-bold">
                        {metrics.ventCountA} kali
                      </td>
                      <td className="font-mono-tech px-6 py-3 font-bold">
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
                className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs"
              >
                <h1 className="text-lg font-black text-[#161815]">Catat Aksi Buka / Tutup</h1>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <select
                    value={nodeInput}
                    onChange={(e) => setNodeInput(e.target.value)}
                    aria-label="Pilih wadah"
                    className="min-h-[44px] rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-3 text-xs font-bold"
                  >
                    <option value="Wadah A">Wadah A</option>
                    <option value="Wadah B">Wadah B</option>
                  </select>
                  <select
                    value={aksiInput}
                    onChange={(e) => setAksiInput(e.target.value)}
                    aria-label="Pilih tindakan"
                    className="min-h-[44px] rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-3 text-xs font-bold"
                  >
                    <option value="BUKA">BUKA</option>
                    <option value="TUTUP">TUTUP</option>
                  </select>
                  <input
                    type="text"
                    value={catatanInput}
                    onChange={(e) => setCatatanInput(e.target.value)}
                    placeholder="Catatan singkat atau gangguan..."
                    className="min-h-[44px] rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-full bg-[#161815] text-xs font-bold text-white hover:bg-[#C58315]"
                  >
                    Simpan Aksi
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto rounded-3xl border border-[#E5E0D5] bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-[#E5E0D5] px-6 py-4">
                  <h2 className="text-base font-black text-[#161815]">Riwayat Aksi</h2>
                  {actionLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportActionsCsv}
                      className="rounded-full border border-[#D4CEC0] px-4 py-1.5 text-xs font-bold text-[#161815] hover:bg-[#F5F2EB]"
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
                    <thead className="border-b border-[#E5E0D5] bg-[#F5F2EB]">
                      <tr>
                        <th className="px-5 py-3 font-bold">Waktu</th>
                        <th className="px-5 py-3 font-bold">Wadah</th>
                        <th className="px-5 py-3 font-bold">Aksi</th>
                        <th className="px-5 py-3 font-bold">Pencatat</th>
                        <th className="px-5 py-3 font-bold">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D5]">
                      {actionLogs.map((row) => (
                        <tr key={row.id}>
                          <td className="font-mono-tech px-5 py-3 font-bold">{row.waktu}</td>
                          <td className="px-5 py-3 font-semibold">{row.node}</td>
                          <td className="px-5 py-3 font-bold">{row.aksi}</td>
                          <td className="px-5 py-3 text-[#555852]">{row.pencatat}</td>
                          <td className="px-5 py-3 text-[#555852]">{row.catatan}</td>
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
              className="space-y-5 rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs sm:p-8"
            >
              <h1 className="text-lg font-black text-[#161815]">Pengaturan &amp; Koneksi Data</h1>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cfg-rh" className="block text-xs font-bold text-[#161815]">
                    Ambang Batas RH (%)
                  </label>
                  <input
                    id="cfg-rh"
                    type="number"
                    min={50}
                    max={85}
                    value={rhAmbang}
                    onChange={(e) => setRhAmbang(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-delta" className="block text-xs font-bold text-[#161815]">
                    Selisih Minimum Delta (%)
                  </label>
                  <input
                    id="cfg-delta"
                    type="number"
                    min={1}
                    max={15}
                    value={deltaMin}
                    onChange={(e) => setDeltaMin(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-adm4" className="block text-xs font-bold text-[#161815]">
                    Kode Wilayah BMKG (adm4) &amp; Lokasi Saat Ini
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <input
                      id="cfg-adm4"
                      type="text"
                      value={adm4}
                      onChange={(e) => setAdm4(e.target.value)}
                      placeholder="Otomatis dari lokasi atau isi manual"
                      className="min-h-[44px] min-w-[180px] flex-1 rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm"
                    />
                    {onDetectLocation && (
                      <button
                        type="button"
                        onClick={onDetectLocation}
                        className="min-h-[44px] shrink-0 rounded-2xl border border-[#C58315] bg-[#FFF9EE] px-4 text-xs font-bold text-[#161815] hover:bg-[#C58315] hover:text-white"
                      >
                        {locationState?.status === 'locating' ? 'Mendeteksi...' : 'Gunakan Lokasi Saat Ini'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fetchBmkgForecast(adm4)}
                      className="min-h-[44px] shrink-0 rounded-2xl border border-[#D4CEC0] px-4 text-xs font-bold hover:bg-[#F5F2EB]"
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
                    <p className="font-mono-tech mt-1.5 truncate text-[11px] font-semibold text-[#555852]" title={bmkgEndpoint}>
                      Endpoint aktif: {bmkgEndpoint}
                    </p>
                  )}
                  {bmkgState.status === 'ready' && bmkg && !bmkg.isSample && (
                    <p className="mt-1 text-xs font-semibold text-emerald-700">
                      BMKG aktif ({locationLabel || bmkg.locationLabel || adm4}): {bmkg.kondisi}, RH luar {bmkg.rhLuar}%
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-bold text-[#161815]">
                    Jalur Komunikasi NodeMCU
                  </p>
                  <p className="mt-0.5 text-xs text-[#555852]">
                    Pilih jalur kirim data sensor. Boleh dibiarkan ke Backend Lokal dahulu atau dikosongkan sampai Apps Script siap.
                  </p>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setConnectionMode('local')}
                      className={`rounded-2xl border p-4 text-left transition-colors ${
                        connectionMode === 'local'
                          ? 'border-[#161815] bg-[#FFF9EE]'
                          : 'border-[#E5E0D5] bg-[#F5F2EB]/60 hover:border-[#161815]/40'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[#161815]">
                        Backend Lokal (WiFi Satu Jaringan)
                      </p>
                      <p className="mt-1 text-[11px] text-[#555852]">
                        NodeMCU kirim langsung ke laptop melalui port 3001 dan langsung menerima keputusan LED.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConnectionMode('apps_script')}
                      className={`rounded-2xl border p-4 text-left transition-colors ${
                        connectionMode === 'apps_script'
                          ? 'border-[#161815] bg-[#FFF9EE]'
                          : 'border-[#E5E0D5] bg-[#F5F2EB]/60 hover:border-[#161815]/40'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[#161815]">
                        Google Sheets (Apps Script)
                      </p>
                      <p className="mt-1 text-[11px] text-[#555852]">
                        NodeMCU mencatat ke Google Sheets, lalu auto-refresh dashboard menyinkronkan tab log, bmkg, dan aksi.
                      </p>
                    </button>
                  </div>
                </div>

                {connectionMode === 'local' ? (
                  <div className="sm:col-span-2">
                    <label htmlFor="cfg-local-url" className="block text-xs font-bold text-[#161815]">
                      Alamat Ingest NodeMCU Lokal (Otomatis Terdeteksi)
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        id="cfg-local-url"
                        type="text"
                        readOnly
                        value={localIngestUrl || 'http://localhost:3001/api/log'}
                        className="font-mono-tech min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-xs font-semibold text-[#161815]"
                      />
                      <button
                        type="button"
                        onClick={handleCopyLocalUrl}
                        className="min-h-[44px] shrink-0 rounded-2xl border border-[#D4CEC0] px-4 text-xs font-bold hover:bg-[#F5F2EB]"
                      >
                        {copiedUrl ? 'Tersalin' : 'Salin URL'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="cfg-url" className="block text-xs font-bold text-[#161815]">
                      URL Endpoint Google Apps Script (Opsional)
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        id="cfg-url"
                        type="url"
                        value={webhookUrl}
                        onChange={(e) => setWebhookUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/..."
                        className="min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleFetchEndpoint}
                        className="min-h-[44px] shrink-0 rounded-2xl border border-[#D4CEC0] px-4 text-xs font-bold hover:bg-[#F5F2EB]"
                      >
                        Tarik Data
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {savedNotice && (
                <p className="rounded-2xl bg-[#FFF9EE] px-4 py-2.5 text-xs font-bold text-[#C58315]">
                  {savedNotice}
                </p>
              )}

              <button
                type="submit"
                className="min-h-[44px] rounded-full bg-[#161815] px-6 text-xs font-bold text-white hover:bg-[#C58315]"
              >
                Simpan Pengaturan
              </button>
            </form>
          )}
        </main>

        <footer className="mt-auto border-t border-[#E5E0D5] bg-white px-4 py-4 pb-20 text-xs text-[#555852] sm:px-6 md:pb-4 lg:px-7">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p className="font-semibold text-[#161815]">Sumber data prakiraan: BMKG</p>
            <p>Studi pendahuluan, skala model, bukan gudang sungguhan</p>
          </div>
        </footer>
      </div>

      {/* Bottom Nav Mobile PWA (5 Menu) */}
      <nav
        aria-label="Navigasi dashboard seluler"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E0D5] bg-[#FBF9F5]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[54px] w-full flex-col items-center justify-center gap-1 px-1 text-[10px] font-bold ${
                    active ? 'bg-[#161815] text-white' : 'text-[#555852]'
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
