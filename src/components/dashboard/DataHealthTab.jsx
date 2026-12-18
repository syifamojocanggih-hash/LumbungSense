import { useState } from 'react';
import { formatUptime } from '../../utils/telemetryParser';

export default function DataHealthTab({
  rows,
  metrics,
  latest,
  bmkgState,
  adm4,
  onFetchBmkg,
  incidents,
  onAddIncident,
}) {
  const [incidentText, setIncidentText] = useState('');
  const bmkg = bmkgState.data;
  const bmkgAgeMinutes = bmkg
    ? Math.max(0, Math.round((Date.now() - bmkg.fetchedAt) / 60000))
    : null;
  const isBmkgStale = bmkgAgeMinutes !== null && bmkgAgeMinutes > 180;

  const handleSubmitIncident = (e) => {
    e.preventDefault();
    if (!incidentText.trim()) return;
    const now = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    onAddIncident({
      id: Date.now(),
      waktu: `${now} WIB`,
      keterangan: incidentText.trim(),
    });
    setIncidentText('');
  };

  const handleExportRawCsv = () => {
    const header = 'timestamp,suhu_A,rh_A,suhu_B,rh_B,status_LED,RSSI,uptime';
    const body = rows
      .map(
        (r) =>
          `"${r.rawTimestamp || r.waktu}",${r.suhuA},${r.rhA},${r.suhuB},${r.rhB},${r.ledOn ? 1 : 0},${r.rssi ?? ''},${r.uptimeSec ?? ''}`
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'raw_log_48h.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Kesehatan data dan prakiraan BMKG" className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kesehatan Data T4 */}
        <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-lg font-black text-[#161815]">Kesehatan Data (Target T4)</h1>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportRawCsv}
                  className="rounded-full border border-[#D4CEC0] bg-white px-3 py-1 text-[11px] font-bold text-[#161815] hover:bg-[#F5F2EB]"
                >
                  Unduh CSV Colab
                </button>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    Number(metrics.validPct) >= 90
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-[#FFF5F0] text-[#C05621]'
                  }`}
                >
                  {metrics.validPct}% (Target 90%+)
                </span>
              </div>
            </div>
            <p className="mt-1 text-xs text-[#555852]">
              Persentase sampel valid terhadap total baris masuk pada periode pemantauan.
            </p>

            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#F5F2EB]">
              <div
                className="h-full rounded-full bg-[#161815]"
                style={{ width: `${metrics.validPct}%` }}
              />
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-[#F5F2EB] p-3 text-center">
                <dt className="text-[10px] font-semibold text-[#555852]">Sampel Valid</dt>
                <dd className="font-mono-tech mt-0.5 text-base font-black">{metrics.validCount}</dd>
              </div>
              <div className="rounded-2xl bg-[#F5F2EB] p-3 text-center">
                <dt className="text-[10px] font-semibold text-[#555852]">Total Baris</dt>
                <dd className="font-mono-tech mt-0.5 text-base font-black">{metrics.totalRows}</dd>
              </div>
              <div className="rounded-2xl bg-[#F5F2EB] p-3 text-center">
                <dt className="text-[10px] font-semibold text-[#555852]">Gap / Anomali</dt>
                <dd className="font-mono-tech mt-0.5 text-base font-black text-[#C05621]">
                  {metrics.gapCount}
                </dd>
              </div>
              <div className="rounded-2xl bg-[#F5F2EB] p-3 text-center">
                <dt className="text-[10px] font-semibold text-[#555852]">RSSI Terakhir</dt>
                <dd className="font-mono-tech mt-0.5 text-base font-black">
                  {latest.rssi !== null ? `${latest.rssi}` : 'N/A'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#E5E0D5] pt-3 text-xs text-[#555852]">
            <span>Uptime NodeMCU terakhir:</span>
            <span className="font-mono-tech font-bold text-[#161815]">
              {formatUptime(latest.uptimeSec)} ({rows.length} titik waktu)
            </span>
          </div>
        </article>

        {/* Prakiraan BMKG & Usia Data */}
        <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-black text-[#161815]">Prakiraan Cuaca BMKG (adm4)</h2>
              <button
                type="button"
                onClick={onFetchBmkg}
                className="min-h-[36px] rounded-full border border-[#D4CEC0] px-4 text-xs font-bold text-[#161815] hover:bg-[#F5F2EB]"
              >
                {bmkgState.status === 'loading' ? 'Memuat...' : 'Segarkan BMKG'}
              </button>
            </div>
            <p className="mt-1 text-xs text-[#555852]">
              Kode wilayah aktif: <span className="font-mono-tech font-bold">{adm4 || 'Belum diisi'}</span>
            </p>

            {bmkg ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-[#F5F2EB] p-3.5">
                    <p className="text-[11px] font-semibold text-[#555852]">RH Luar</p>
                    <p className="font-mono-tech mt-1 text-xl font-black">{bmkg.rhLuar}%</p>
                  </div>
                  <div className="rounded-2xl bg-[#F5F2EB] p-3.5">
                    <p className="text-[11px] font-semibold text-[#555852]">Suhu Luar</p>
                    <p className="font-mono-tech mt-1 text-xl font-black">{bmkg.suhuLuar}°C</p>
                  </div>
                  <div className="rounded-2xl bg-[#F5F2EB] p-3.5">
                    <p className="text-[11px] font-semibold text-[#555852]">Usia Data</p>
                    <p
                      className={`font-mono-tech mt-1 text-xl font-black ${
                        isBmkgStale ? 'text-[#C05621]' : 'text-emerald-700'
                      }`}
                    >
                      {bmkgAgeMinutes} mnt
                    </p>
                  </div>
                </div>
                <p className="text-xs font-semibold text-[#161815]">
                  Kondisi: {bmkg.kondisi} ({bmkg.hujan ? 'Terdeteksi hujan' : 'Tidak hujan'}) ·{' '}
                  {bmkg.isSample ? 'Data contoh' : 'API BMKG langsung'}
                </p>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#555852]">
                {bmkgState.error || 'Isi kode adm4 di menu Pengaturan untuk menarik data BMKG.'}
              </p>
            )}
          </div>

          {bmkgState.status === 'error' && (
            <p role="alert" className="mt-3 text-xs font-bold text-[#C05621]">
              {bmkgState.error}
            </p>
          )}
        </article>
      </div>

      {/* Catatan Gangguan Operasional (Listrik / WiFi mati) */}
      <article className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs">
        <h2 className="text-base font-black text-[#161815]">
          Catatan Gangguan Operasional (Listrik / WiFi)
        </h2>
        <p className="mt-1 text-xs text-[#555852]">
          Catat pemadaman listrik, gangguan WiFi, atau kendala sensor untuk konteks pembahasan data.
        </p>

        <form onSubmit={handleSubmitIncident} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={incidentText}
            onChange={(e) => setIncidentText(e.target.value)}
            placeholder="Contoh: Router WiFi sempat restart pukul 15.10 WIB..."
            className="min-h-[44px] flex-1 rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-xs sm:text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-full bg-[#161815] px-6 text-xs font-bold text-white hover:bg-[#C58315]"
          >
            Catat Gangguan
          </button>
        </form>

        {incidents.length === 0 ? (
          <p className="mt-4 text-xs text-[#555852]">Belum ada catatan gangguan operasional.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#E5E0D5] border-t border-[#E5E0D5] pt-2 text-xs">
            {incidents.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2.5">
                <span className="font-semibold text-[#161815]">{item.keterangan}</span>
                <span className="font-mono-tech text-[#555852]">{item.waktu}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
