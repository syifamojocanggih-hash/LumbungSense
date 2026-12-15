import { useState } from 'react';

const INITIAL_LOGS = [
  { id: 1, waktu: '22:00', suhuA: '29.4°C', rhA: '71.2%', suhuB: '29.1°C', rhB: '67.4%', led: 'Padam', rssi: '-61 dBm' },
  { id: 2, waktu: '22:05', suhuA: '29.5°C', rhA: '72.0%', suhuB: '29.2°C', rhB: '68.6%', led: 'Menyala', rssi: '-62 dBm' },
  { id: 3, waktu: '22:10', suhuA: '29.6°C', rhA: '72.5%', suhuB: '28.8°C', rhB: '66.1%', led: 'Padam', rssi: '-60 dBm' },
];

export default function DashboardView({ user, onLogout, onBackHome }) {
  const [activeTab, setActiveTab] = useState('ringkasan');
  const [dataState, setDataState] = useState('siap');
  const [logs] = useState(INITIAL_LOGS);
  const [actions, setActions] = useState([]);
  const [wadahAksi, setWadahAksi] = useState('Wadah B');
  const [tindakanAksi, setTindakanAksi] = useState('Buka');
  const [catatanAksi, setCatatanAksi] = useState('');

  const [rhAmbang, setRhAmbang] = useState(68);
  const [deltaMin, setDeltaMin] = useState(4);
  const [adm4, setAdm4] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const latest = logs[logs.length - 1];

  const handleAddAction = (e) => {
    e.preventDefault();
    const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    setActions((prev) => [
      {
        id: Date.now(),
        waktu: now,
        wadah: wadahAksi,
        tindakan: tindakanAksi,
        petugas: user.name,
        catatan: catatanAksi.trim() || 'Sesuai indikator',
      },
      ...prev,
    ]);
    setCatatanAksi('');
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    setSavedNotice('Pengaturan parameter berhasil disimpan ke sesi lokal.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F2EB] font-sans text-[#161815]">
      {/* Topbar Dashboard */}
      <header className="sticky top-0 z-30 border-b border-[#E5E0D5] bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="text-lg font-black tracking-tight text-[#161815]">LumbungSense.</span>
            <span className="hidden rounded-full bg-[#FFF9EE] px-3 py-1 text-[11px] font-bold text-[#C58315] sm:inline-block">
              Mode Prototipe
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-xs font-semibold text-[#555852] sm:inline">
              Petugas: <strong className="text-[#161815]">{user.name}</strong>
            </span>
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[38px] rounded-full border border-[#E5E0D5] bg-white px-4 text-xs font-bold text-[#161815] hover:bg-[#EFECE4]"
            >
              Landing Page
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[38px] rounded-full bg-[#161815] px-4 text-xs font-bold text-white hover:bg-[#C58315]"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Sidebar Navigasi Dashboard */}
        <aside className="lg:col-span-3">
          <nav aria-label="Menu dashboard" className="flex gap-2 overflow-x-auto lg:flex-col">
            {[
              { id: 'ringkasan', label: 'Ringkasan Keputusan' },
              { id: 'log', label: 'Log Sensor & Aksi' },
              { id: 'pengaturan', label: 'Ambang & Koneksi' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] shrink-0 rounded-2xl px-4 text-left text-xs font-bold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#161815] text-white'
                    : 'border border-[#E5E0D5] bg-white text-[#555852] hover:text-[#161815]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Pemilih State UI (R-27) */}
          <div className="mt-4 rounded-3xl border border-[#E5E0D5] bg-white p-4">
            <p className="text-[11px] font-bold tracking-wider text-[#555852] uppercase">
              Inspeksi Status Data
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {[
                { id: 'siap', label: 'Simulasi' },
                { id: 'memuat', label: 'Memuat' },
                { id: 'kosong', label: 'Kosong' },
                { id: 'galat', label: 'Galat' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setDataState(s.id)}
                  className={`min-h-[34px] rounded-xl text-[11px] font-bold ${
                    dataState === s.id
                      ? 'bg-[#C58315] text-white'
                      : 'bg-[#F5F2EB] text-[#161815] hover:bg-[#EFECE4]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Konten Utama Dashboard */}
        <main className="min-w-0 space-y-6 lg:col-span-9">
          {dataState === 'memuat' && (
            <div role="status" className="rounded-3xl border border-[#E5E0D5] bg-white p-8">
              <p className="text-base font-bold text-[#161815]">
                Mengambil data terbaru dari Google Sheets dan API BMKG...
              </p>
              <p className="mt-1 text-sm text-[#555852]">
                Memeriksa koneksi endpoint dan sinkronisasi pembacaan sensor DHT22.
              </p>
            </div>
          )}

          {dataState === 'kosong' && (
            <div className="rounded-3xl border border-[#E5E0D5] bg-white p-8">
              <p className="text-base font-bold text-[#161815]">
                Belum ada data sensor yang masuk.
              </p>
              <p className="mt-1 text-sm text-[#555852]">
                Hubungkan NodeMCU ESP8266 dan isi URL Apps Script pada tab Ambang &amp; Koneksi.
              </p>
              <button
                type="button"
                onClick={() => setDataState('siap')}
                className="mt-4 min-h-[42px] rounded-full bg-[#161815] px-5 text-xs font-bold text-white"
              >
                Tampilkan Data Simulasi
              </button>
            </div>
          )}

          {dataState === 'galat' && (
            <div role="alert" className="rounded-3xl border border-[#C05621]/40 bg-[#FFF5F0] p-8">
              <p className="text-base font-bold text-[#C05621]">
                Gagal menghubungi endpoint Google Apps Script.
              </p>
              <p className="mt-1 text-sm text-[#161815]">
                Periksa koneksi WiFi perangkat atau pastikan URL deploy Apps Script aktif.
              </p>
              <button
                type="button"
                onClick={() => setDataState('siap')}
                className="mt-4 min-h-[42px] rounded-full bg-[#C05621] px-5 text-xs font-bold text-white"
              >
                Coba Lagi
              </button>
            </div>
          )}

          {dataState === 'siap' && activeTab === 'ringkasan' && (
            <div className="space-y-6">
              {/* Kartu Keputusan Utama */}
              <div className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
                      [DATA SIMULASI] Keputusan Saat Ini
                    </span>
                    <h1 className="mt-1 text-2xl font-black text-[#161815]">
                      {latest.led === 'Menyala'
                        ? 'Buka Wadah B untuk Ventilasi'
                        : 'Pertahankan Wadah B Tertutup'}
                    </h1>
                  </div>
                  <span
                    className={`rounded-full px-4 py-1.5 text-xs font-bold ${
                      latest.led === 'Menyala'
                        ? 'bg-[#C58315] text-white'
                        : 'bg-[#161815] text-white'
                    }`}
                  >
                    LED {latest.led}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#555852]">
                  Batas aman disetel pada <strong className="text-[#161815]">{rhAmbang}% RH</strong>{' '}
                  dengan selisih minimum <strong className="text-[#161815]">{deltaMin}%</strong>.
                </p>
              </div>

              {/* Perbandingan Wadah A vs Wadah B */}
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs">
                  <p className="text-xs font-bold text-[#555852]">Wadah A (Kontrol Jadwal)</p>
                  <p className="mt-2 text-3xl font-black text-[#161815]">{latest.rhA}</p>
                  <p className="mt-1 text-sm font-medium text-[#555852]">Suhu: {latest.suhuA}</p>
                </div>
                <div className="rounded-3xl border-2 border-[#161815] bg-white p-6 shadow-xs">
                  <p className="text-xs font-bold text-[#C58315]">Wadah B (Kendali Cerdas)</p>
                  <p className="mt-2 text-3xl font-black text-[#161815]">{latest.rhB}</p>
                  <p className="mt-1 text-sm font-medium text-[#555852]">Suhu: {latest.suhuB}</p>
                </div>
              </div>
            </div>
          )}

          {dataState === 'siap' && activeTab === 'log' && (
            <div className="space-y-6">
              <div className="overflow-x-auto rounded-3xl border border-[#E5E0D5] bg-white shadow-xs">
                <div className="border-b border-[#E5E0D5] px-6 py-4">
                  <h2 className="text-base font-black text-[#161815]">
                    Riwayat Pembacaan Sensor ([DATA SIMULASI])
                  </h2>
                </div>
                <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#E5E0D5] bg-[#F5F2EB]">
                    <tr>
                      <th className="px-5 py-3 font-bold">Waktu</th>
                      <th className="px-5 py-3 font-bold">Wadah A</th>
                      <th className="px-5 py-3 font-bold">Wadah B</th>
                      <th className="px-5 py-3 font-bold">LED</th>
                      <th className="px-5 py-3 font-bold">Sinyal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5]">
                    {logs.map((row) => (
                      <tr key={row.id}>
                        <td className="font-mono-tech px-5 py-3 font-bold">{row.waktu}</td>
                        <td className="px-5 py-3">{row.rhA} ({row.suhuA})</td>
                        <td className="px-5 py-3 font-semibold">{row.rhB} ({row.suhuB})</td>
                        <td className="px-5 py-3">{row.led}</td>
                        <td className="font-mono-tech px-5 py-3 text-[#555852]">{row.rssi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Catat Aksi Lapangan */}
              <form
                onSubmit={handleAddAction}
                className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs"
              >
                <h2 className="text-base font-black text-[#161815]">Catat Aksi Buka / Tutup</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <select
                    value={wadahAksi}
                    onChange={(e) => setWadahAksi(e.target.value)}
                    aria-label="Pilih wadah"
                    className="min-h-[44px] rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-3 text-xs font-bold"
                  >
                    <option value="Wadah A">Wadah A</option>
                    <option value="Wadah B">Wadah B</option>
                  </select>
                  <select
                    value={tindakanAksi}
                    onChange={(e) => setTindakanAksi(e.target.value)}
                    aria-label="Pilih tindakan"
                    className="min-h-[44px] rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-3 text-xs font-bold"
                  >
                    <option value="Buka">Buka Wadah</option>
                    <option value="Tutup">Tutup Wadah</option>
                  </select>
                  <input
                    type="text"
                    value={catatanAksi}
                    onChange={(e) => setCatatanAksi(e.target.value)}
                    placeholder="Catatan singkat (opsional)"
                    className="min-h-[44px] rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-full bg-[#161815] text-xs font-bold text-white hover:bg-[#C58315]"
                  >
                    Simpan Aksi
                  </button>
                </div>

                {actions.length > 0 && (
                  <ul className="mt-4 divide-y divide-[#E5E0D5] border-t border-[#E5E0D5] pt-2 text-xs">
                    {actions.map((act) => (
                      <li key={act.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                        <span className="font-bold">
                          {act.waktu} · {act.wadah} ({act.tindakan})
                        </span>
                        <span className="text-[#555852]">
                          {act.petugas}: {act.catatan}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </form>
            </div>
          )}

          {dataState === 'siap' && activeTab === 'pengaturan' && (
            <form
              onSubmit={handleSaveSettings}
              className="space-y-5 rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs"
            >
              <h2 className="text-lg font-black text-[#161815]">Pengaturan Ambang &amp; Koneksi</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cfg-rh" className="block text-xs font-bold text-[#161815]">
                    Batas Aman Kelembapan (%)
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
                    Selisih Minimum Udara (%)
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
                    Kode Wilayah BMKG (adm4)
                  </label>
                  <input
                    id="cfg-adm4"
                    type="text"
                    value={adm4}
                    onChange={(e) => setAdm4(e.target.value)}
                    placeholder="Contoh: 32.73.01.1001"
                    className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cfg-url" className="block text-xs font-bold text-[#161815]">
                    URL Endpoint Apps Script
                  </label>
                  <input
                    id="cfg-url"
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/..."
                    className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm"
                  />
                </div>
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
      </div>
    </div>
  );
}
