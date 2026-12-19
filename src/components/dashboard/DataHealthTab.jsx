import { formatUptime } from '../../utils/telemetryParser';
import AiAnalysisTab from './AiAnalysisTab';

function getRssiBars(rssi) {
  if (rssi === null || rssi === undefined || !Number.isFinite(Number(rssi))) return 0;
  const val = Number(rssi);
  if (val >= -55) return 4;
  if (val >= -67) return 3;
  if (val >= -75) return 2;
  return 1;
}

export default function DataHealthTab({
  rows,
  metrics,
  latest,
  bmkgState,
  adm4,
  onFetchBmkg,
  rhAmbang = 70,
  deltaMin = 4,
}) {
  const bmkg = bmkgState.data;
  const bmkgAgeMinutes = bmkg
    ? Math.max(0, Math.round((Date.now() - bmkg.fetchedAt) / 60000))
    : null;
  const isBmkgStale = bmkgAgeMinutes !== null && bmkgAgeMinutes > 180;
  const freshnessPct =
    bmkgAgeMinutes !== null ? Math.max(4, Math.min(100, Math.round(100 - (bmkgAgeMinutes / 180) * 100))) : 0;

  const isHealthyPct = Number(metrics.validPct) >= 90;
  const validCount = Number(metrics.validCount ?? 0);
  const totalRows = Number(metrics.totalRows ?? 0);
  const gapCount = Number(metrics.gapCount ?? 0);
  const hasGap = gapCount > 0;
  const rssiBars = getRssiBars(latest?.rssi);
  const isRain = Boolean(bmkg?.hujan);
  const isLoadingBmkg = bmkgState.status === 'loading';

  const ratioTotal = Math.max(1, validCount + gapCount);
  const validFlex = validCount / ratioTotal;
  const gapWidthPct = hasGap ? Math.max(2, (gapCount / ratioTotal) * 100) : 0;

  // Semi-circle RH gauge (arc length ~= 219.9 for r=70)
  const rhOuter = bmkg && Number.isFinite(Number(bmkg.rhLuar)) ? Math.max(0, Math.min(100, Number(bmkg.rhLuar))) : 0;
  const gaugeArc = 219.9;
  const gaugeOffset = gaugeArc * (1 - rhOuter / 100);

  const statusBadgeText =
    !hasGap && isHealthyPct
      ? 'Semua baris terbaca'
      : isHealthyPct
        ? 'Target T4 tercapai'
        : 'Perlu cek data';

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

  const healthAndBmkgRow = (
    <div className="grid gap-5 lg:grid-cols-2">
      <style>{`
        @keyframes lsBmkgRainFall {
          to { transform: translateY(460px); }
        }
        @keyframes lsBmkgSpin {
          to { transform: rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ls-bmkg-drop { animation: none !important; top: 40% !important; }
          .ls-bmkg-spin { animation: none !important; }
        }
      `}</style>

      {/* Kartu 1: Kesehatan Data (Target T4) */}
      <article className="flex min-w-0 flex-col justify-between gap-3.5 rounded-2xl border border-[#DCE5EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,36,46,0.04)]">
        <div className="flex flex-col gap-3.5">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap">
            <div className="min-w-0">
              <h2 className="text-base leading-tight font-extrabold tracking-tight text-[#10242E]">
                Kesehatan data (target T4)
              </h2>
              <p className="mt-0.5 text-xs text-[#5B7280]">
                Sensor mencatat 1 kali per{' '}
                {(metrics.sampleIntervalSec || 60) >= 60
                  ? `${Math.round((metrics.sampleIntervalSec || 60) / 60)} menit`
                  : `${metrics.sampleIntervalSec} detik`}
                , target {(metrics.expectedSamples || 60).toLocaleString('id-ID')} sampel per{' '}
                {metrics.experimentHours || 1} jam.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportRawCsv}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#DCE5EB] bg-transparent px-3 py-1.5 text-xs font-semibold text-[#10242E] transition-colors hover:bg-[#F3F7F9]"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12m0 0-4-4m4 4 4-4M4 20h16" />
              </svg>
              <span>Unduh CSV Colab</span>
            </button>
          </div>

          {/* Hero Metric */}
          <div className="flex flex-wrap items-end justify-between gap-2.5">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[36px] leading-none font-extrabold tracking-[-0.03em] text-[#10242E] tabular-nums sm:text-[42px]">
                {validCount}
              </span>
              <span className="text-sm font-bold text-[#5B7280] sm:text-base">sampel valid</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isHealthyPct
                  ? 'bg-[#E1F3EC] text-[#12805C]'
                  : 'bg-[#FBE7E3] text-[#C93B27]'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {statusBadgeText}
            </span>
          </div>

          {/* Ratio Bar */}
          <div>
            <div
              className="flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-[#F3F7F9]"
              role="img"
              aria-label={`${validCount} sampel valid, ${gapCount} gap`}
            >
              <span
                className={`block bg-[#0F7C8A] ${hasGap ? 'rounded-l-full rounded-r' : 'rounded-full'}`}
                style={{ flex: validFlex || 1 }}
              />
              {hasGap && (
                <span
                  className="block rounded-l rounded-r-full bg-[#C93B27]"
                  style={{ width: `${gapWidthPct}%`, minWidth: '8px' }}
                />
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#5B7280] tabular-nums">
              <span>
                <strong className="font-semibold text-[#10242E]">{validCount}</strong> valid dari{' '}
                {totalRows} baris
              </span>
              <span>
                <strong className="font-semibold text-[#10242E]">{gapCount}</strong> gap
              </span>
            </div>
          </div>

          {/* 2x2 Metric Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-0.5 rounded-xl bg-[#F3F7F9] px-3.5 py-2.5">
              <div className="text-[11.5px] text-[#5B7280]">Total baris</div>
              <div className="text-xl leading-tight font-extrabold tracking-tight text-[#10242E] tabular-nums">
                {totalRows}
              </div>
            </div>

            <div
              className={`flex flex-col gap-0.5 rounded-xl px-3.5 py-2.5 ${
                hasGap ? 'bg-[#FBE7E3]' : 'bg-[#F3F7F9]'
              }`}
            >
              <div className="flex items-center justify-between text-[11.5px] text-[#5B7280]">
                <span>Gap / anomali</span>
                {hasGap && (
                  <svg className="h-4 w-4 text-[#C93B27]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                  </svg>
                )}
              </div>
              <div
                className={`text-xl leading-tight font-extrabold tracking-tight tabular-nums ${
                  hasGap ? 'text-[#C93B27]' : 'text-[#10242E]'
                }`}
              >
                {gapCount}
              </div>
            </div>

            <div className="flex flex-col gap-0.5 rounded-xl bg-[#F3F7F9] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[11.5px] text-[#5B7280]">
                <span>RSSI terakhir</span>
                <span className="flex h-3.5 items-end gap-[2.5px]" aria-hidden="true">
                  {[5, 8, 11, 14].map((h, i) => (
                    <i
                      key={h}
                      className={`block w-[3px] rounded-[1.5px] ${
                        i < rssiBars ? 'bg-[#12805C]' : 'bg-[#DCE5EB]'
                      }`}
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </span>
              </div>
              <div className="text-xl leading-tight font-extrabold tracking-tight text-[#10242E] tabular-nums">
                {latest.rssi !== null && latest.rssi !== undefined ? (
                  <>
                    {latest.rssi}
                    <small className="ml-1 text-[11.5px] font-medium text-[#5B7280]">dBm</small>
                  </>
                ) : (
                  'N/A'
                )}
              </div>
            </div>

            <div className="flex flex-col gap-0.5 rounded-xl bg-[#F3F7F9] px-3.5 py-2.5">
              <div className="text-[11.5px] text-[#5B7280]">Uptime NodeMCU</div>
              <div className="text-xl leading-tight font-extrabold tracking-tight text-[#10242E] tabular-nums">
                {formatUptime(latest.uptimeSec)}
              </div>
            </div>
          </div>
        </div>

        {/* Dashed Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#DCE5EB] pt-3 text-xs text-[#5B7280]">
          <span>Uptime NodeMCU terakhir</span>
          <strong className="font-semibold text-[#10242E] tabular-nums">
            {formatUptime(latest.uptimeSec)} ({rows.length} titik waktu)
          </strong>
        </div>
      </article>

      {/* Kartu 2: Prakiraan Cuaca BMKG (Dark Teal Weather Card) */}
      <article
        className="relative flex min-w-0 flex-col justify-between gap-3.5 overflow-hidden rounded-2xl p-5 text-[#EAF7FA]"
        style={{
          background: isRain
            ? 'linear-gradient(160deg, #0E3442 0%, #145A6C 100%)'
            : 'linear-gradient(160deg, #134454 0%, #1B6C80 100%)',
        }}
      >
        {/* Subtle Animated Rain Drops (only when BMKG detects rain) */}
        {isRain && (
          <div className="pointer-events-none absolute inset-0 z-0 opacity-45" aria-hidden="true">
            {[
              { left: '8%', delay: '-0.2s', h: 22 },
              { left: '19%', delay: '-1.1s', h: 16 },
              { left: '31%', delay: '-0.6s', h: 22 },
              { left: '44%', delay: '-1.4s', h: 18 },
              { left: '57%', delay: '-0.9s', h: 22 },
              { left: '69%', delay: '-0.1s', h: 16 },
              { left: '81%', delay: '-1.3s', h: 22 },
              { left: '92%', delay: '-0.5s', h: 18 },
            ].map((d) => (
              <i
                key={d.left}
                className="ls-bmkg-drop absolute -top-[30px] w-[2px] rounded-[2px]"
                style={{
                  left: d.left,
                  height: `${d.h}px`,
                  background: 'linear-gradient(transparent, #9FE3EE)',
                  animation: `lsBmkgRainFall 1.6s linear ${d.delay} infinite`,
                }}
              />
            ))}
          </div>
        )}

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap">
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-base leading-tight font-extrabold tracking-tight text-white">
              <span>Prakiraan cuaca BMKG</span>
              <span className="rounded-full bg-white/12 px-2 py-0.5 text-[11px] font-semibold text-[#EAF7FA]">
                adm4
              </span>
            </h2>
            <p className="mt-1 text-xs text-[#A9D0D9]">
              Kode wilayah aktif{' '}
              <span className="font-mono-tech inline-block rounded-md bg-black/25 px-1.5 py-0.5 text-[11px] text-white">
                {adm4 || 'Belum diisi'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onFetchBmkg}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/28 bg-transparent px-3 py-1.5 text-xs font-semibold text-[#EAF7FA] transition-colors hover:bg-white/10"
          >
            <svg
              className={`h-3.5 w-3.5 ${isLoadingBmkg ? 'ls-bmkg-spin' : ''}`}
              style={isLoadingBmkg ? { animation: 'lsBmkgSpin 0.9s linear infinite' } : undefined}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-3-6.7L21 8m0-5v5h-5" />
            </svg>
            <span>{isLoadingBmkg ? 'Memperbarui' : 'Segarkan BMKG'}</span>
          </button>
        </div>

        {bmkg ? (
          <>
            {/* Hero Weather Row: Compact Temp + Half-Circle RH Gauge */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[48px] leading-[0.95] font-extrabold tracking-[-0.04em] text-white tabular-nums sm:text-[56px]">
                  {Number.isFinite(Number(bmkg.suhuLuar)) ? Math.round(Number(bmkg.suhuLuar)) : '-'}
                  <sup className="relative top-1.5 ml-0.5 align-top text-2xl font-medium text-[#A9D0D9] sm:text-[26px]">
                    °C
                  </sup>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-white">
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {isRain ? (
                      <path d="M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.3M8 19v2m4-2v2m4-2v2" />
                    ) : (
                      <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                    )}
                  </svg>
                  <span>{bmkg.kondisi}</span>
                </div>
              </div>

              <div
                className="relative w-[136px] pb-4 sm:w-[148px]"
                role="img"
                aria-label={`Kelembapan luar ${rhOuter} persen`}
              >
                <svg viewBox="0 0 180 96" className="block w-full">
                  <path
                    d="M20 90A70 70 0 0 1 160 90"
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <path
                    d="M20 90A70 70 0 0 1 160 90"
                    fill="none"
                    stroke="#7FE3F0"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={gaugeArc}
                    strokeDashoffset={gaugeOffset}
                  />
                </svg>
                <div className="absolute right-0 bottom-4 left-0 text-center text-[24px] leading-none font-extrabold text-white tabular-nums sm:text-[26px]">
                  {rhOuter}%
                </div>
                <div className="absolute right-0 bottom-0 left-0 text-center text-[11px] text-[#A9D0D9]">
                  RH luar
                </div>
              </div>
            </div>

            {/* 2 Translucent Tiles */}
            <div className="relative z-10 grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-0.5 rounded-xl bg-white/[0.09] px-3.5 py-2.5">
                <div className="text-[11.5px] text-[#A9D0D9]">Suhu luar</div>
                <div className="text-xl leading-tight font-extrabold tracking-tight text-white tabular-nums">
                  {bmkg.suhuLuar}°C
                </div>
              </div>
              <div className="flex flex-col gap-0.5 rounded-xl bg-white/[0.09] px-3.5 py-2.5">
                <div className="text-[11.5px] text-[#A9D0D9]">Usia data</div>
                <div
                  className={`text-xl leading-tight font-extrabold tracking-tight tabular-nums ${
                    isBmkgStale ? 'text-[#FF9E8A]' : 'text-[#5BE0A8]'
                  }`}
                >
                  {bmkgAgeMinutes} mnt
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full ${
                      isBmkgStale ? 'bg-[#FF8A76]' : 'bg-[#5BE0A8]'
                    }`}
                    style={{ width: `${freshnessPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Footer Source Line */}
            <div className="relative z-10 flex items-center gap-2 border-t border-dashed border-white/20 pt-3 text-xs text-[#CBE6EC]">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  bmkg.isSample
                    ? 'bg-[#F6B647] shadow-[0_0_0_4px_rgba(246,182,71,0.22)]'
                    : 'bg-[#5BE0A8] shadow-[0_0_0_4px_rgba(91,224,168,0.25)]'
                }`}
              />
              <span>
                <strong className="text-white">
                  {isRain ? 'Terdeteksi hujan.' : 'Tidak hujan.'}
                </strong>{' '}
                {bmkg.isSample ? 'Data contoh awal.' : 'Data dari API BMKG langsung.'}
              </span>
            </div>
          </>
        ) : (
          <div className="relative z-10 rounded-2xl bg-white/[0.09] p-5 text-sm text-[#CBE6EC]">
            {bmkgState.error || 'Isi kode adm4 di menu Konfigurasi untuk menarik data BMKG.'}
          </div>
        )}

        {bmkgState.status === 'error' && (
          <p role="alert" className="relative z-10 text-xs font-semibold text-[#FFB4A6]">
            {bmkgState.error}
          </p>
        )}
      </article>
    </div>
  );

  return (
    <section aria-label="Prediksi, kesehatan data, dan prakiraan BMKG" className="space-y-6">
      <AiAnalysisTab
        rows={rows}
        rhAmbang={rhAmbang}
        deltaMin={deltaMin}
        outdoorRh={bmkg?.rhLuar}
        outdoorRain={Boolean(bmkg?.hujan)}
        bmkgKondisi={bmkg?.kondisi}
        middleSlot={healthAndBmkgRow}
      />
    </section>
  );
}
