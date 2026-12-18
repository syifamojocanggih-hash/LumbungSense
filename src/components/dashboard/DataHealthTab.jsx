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
    link.download = `raw_log_${metrics.experimentHours || 1}h.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isHealthyPct = Number(metrics.validPct) >= 90;

  return (
    <section aria-label="Kesehatan data dan prakiraan BMKG" className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Kesehatan Data T4 */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)] lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-[15px] font-bold tracking-tight text-[#161815]">
                Kesehatan Data (Target T4)
              </h1>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportRawCsv}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4CEC0] bg-white px-3.5 py-1.5 text-[11px] font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#FBF9F5] active:scale-[0.98]"
                >
                  <svg className="h-3.5 w-3.5 text-[#555852]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>Unduh CSV Colab</span>
                </button>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold tabular-nums ${
                    isHealthyPct
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-[#C05621]/30 bg-[#FFF5F0] text-[#C05621]'
                  }`}
                >
                  {metrics.validPct}% (Target 90%+)
                </span>
              </div>
            </div>
            <p className="mt-1.5 text-xs text-[#555852]">
              Interval pencatatan sensor: 1 kali per {(metrics.sampleIntervalSec || 60) >= 60 ? `${Math.round((metrics.sampleIntervalSec || 60) / 60)} menit` : `${metrics.sampleIntervalSec} detik`} (target {(metrics.expectedSamples || 60).toLocaleString('id-ID')} sampel / {metrics.experimentHours || 1} jam).
            </p>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#F5F2EB]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isHealthyPct ? 'bg-gradient-to-r from-[#D28E1C] to-[#C58315]' : 'bg-[#C05621]'
                }`}
                style={{ width: `${metrics.validPct}%` }}
              />
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3 text-center">
                <dt className="text-[11px] font-medium text-[#555852]">Sampel Valid</dt>
                <dd className="mt-0.5 text-lg font-bold text-[#161815] tabular-nums">
                  {metrics.validCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3 text-center">
                <dt className="text-[11px] font-medium text-[#555852]">Total Baris</dt>
                <dd className="mt-0.5 text-lg font-bold text-[#161815] tabular-nums">
                  {metrics.totalRows}
                </dd>
              </div>
              <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3 text-center">
                <dt className="text-[11px] font-medium text-[#555852]">Gap / Anomali</dt>
                <dd className="mt-0.5 text-lg font-bold text-[#C05621] tabular-nums">
                  {metrics.gapCount}
                </dd>
              </div>
              <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3 text-center">
                <dt className="text-[11px] font-medium text-[#555852]">RSSI Terakhir</dt>
                <dd className="mt-0.5 text-lg font-bold text-[#161815] tabular-nums">
                  {latest.rssi !== null ? `${latest.rssi}` : 'N/A'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#EFECE4] pt-3.5 text-xs text-[#555852]">
            <span>Uptime NodeMCU terakhir:</span>
            <span className="font-semibold text-[#161815] tabular-nums">
              {formatUptime(latest.uptimeSec)} ({rows.length} titik waktu)
            </span>
          </div>
        </article>

        {/* Prakiraan BMKG & Usia Data */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)] lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
                Prakiraan Cuaca BMKG (adm4)
              </h2>
              <button
                type="button"
                onClick={onFetchBmkg}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D4CEC0] bg-white px-4 text-xs font-semibold text-[#161815] shadow-2xs transition-all hover:border-[#161815] hover:bg-[#FBF9F5] active:scale-[0.98]"
              >
                <svg className="h-3.5 w-3.5 text-[#C58315]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="23 4 23 10 17 10" />
                  <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                </svg>
                <span>{bmkgState.status === 'loading' ? 'Memuat...' : 'Segarkan BMKG'}</span>
              </button>
            </div>
            <p className="mt-1 text-xs text-[#555852]">
              Kode wilayah aktif:{' '}
              <span className="font-mono-tech font-semibold text-[#161815]">
                {adm4 || 'Belum diisi'}
              </span>
            </p>

            {bmkg ? (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3.5">
                    <p className="text-[11px] font-medium text-[#555852]">RH Luar</p>
                    <p className="mt-1 text-xl font-bold text-[#161815] tabular-nums">
                      {bmkg.rhLuar}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3.5">
                    <p className="text-[11px] font-medium text-[#555852]">Suhu Luar</p>
                    <p className="mt-1 text-xl font-bold text-[#161815] tabular-nums">
                      {bmkg.suhuLuar}°C
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-3.5">
                    <p className="text-[11px] font-medium text-[#555852]">Usia Data</p>
                    <p
                      className={`mt-1 text-xl font-bold tabular-nums ${
                        isBmkgStale ? 'text-[#C05621]' : 'text-emerald-700'
                      }`}
                    >
                      {bmkgAgeMinutes} mnt
                    </p>
                  </div>
                </div>
                <p className="text-xs font-medium text-[#343631]">
                  Kondisi: <span className="font-semibold text-[#161815]">{bmkg.kondisi}</span> (
                  {bmkg.hujan ? 'Terdeteksi hujan' : 'Tidak hujan'}) ·{' '}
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
            <p role="alert" className="mt-3 text-xs font-semibold text-[#C05621]">
              {bmkgState.error}
            </p>
          )}
        </article>
      </div>

      {/* Catatan Gangguan Operasional (Listrik / WiFi mati) */}
      <article className="rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
        <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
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
            className="min-h-[42px] flex-1 rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] px-4 text-xs text-[#161815] placeholder:text-[#8A867C] focus:border-[#C58315] focus:bg-white focus:outline-none sm:text-sm"
          />
          <button
            type="submit"
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#262924] to-[#161815] px-6 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(22,24,21,0.16)] transition-all hover:from-[#D28E1C] hover:to-[#B5750D] hover:shadow-[0_4px_14px_rgba(197,131,21,0.28)] active:scale-[0.98]"
          >
            Catat Gangguan
          </button>
        </form>

        {incidents.length === 0 ? (
          <p className="mt-4 text-xs text-[#8A867C]">Belum ada catatan gangguan operasional.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#EFECE4] border-t border-[#EFECE4] pt-2 text-xs">
            {incidents.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-2 py-3">
                <span className="font-medium text-[#161815]">{item.keterangan}</span>
                <span className="text-[#555852] tabular-nums">{item.waktu}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
