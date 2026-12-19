import { useEffect, useId, useState } from 'react';
import { apiClient } from '../../utils/apiClient';
import { computeModelReplay } from '../../utils/telemetryParser';

function buildSmoothCurvePath(coords, minY, maxY) {
  if (!coords || coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  const clamp = (y) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clamp(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clamp(p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function downsamplePoints(points, maxBuckets = 10) {
  if (!Array.isArray(points) || points.length <= maxBuckets) return points || [];
  const buckets = [];
  const size = points.length / maxBuckets;
  for (let i = 0; i < maxBuckets; i++) {
    const start = Math.floor(i * size);
    const end = i === maxBuckets - 1 ? points.length : Math.floor((i + 1) * size);
    const slice = points.slice(start, Math.max(start + 1, end));
    const avgAkt = slice.reduce((s, p) => s + Number(p.aktual), 0) / slice.length;
    const avgPred = slice.reduce((s, p) => s + Number(p.prediksi), 0) / slice.length;
    const rep = slice[slice.length - 1];
    buckets.push({
      waktu: rep.waktu,
      aktual: Number(avgAkt.toFixed(1)),
      prediksi: Number(avgPred.toFixed(1)),
    });
  }
  return buckets;
}

export default function AiAnalysisTab({
  rows,
  rhAmbang,
  deltaMin,
  outdoorRh,
  outdoorRain = false,
  bmkgKondisi = '',
  middleSlot = null,
}) {
  const [simAmbang, setSimAmbang] = useState(rhAmbang);
  const [simDelta, setSimDelta] = useState(deltaMin);
  const [backendEval, setBackendEval] = useState(null);
  const [evalError, setEvalError] = useState('');
  const [hoverIdx, setHoverIdx] = useState(null);
  const [chartRange, setChartRange] = useState('all'); // '15m' | '1h' | 'all'
  const rawGradId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const areaGradId = `ai-area-${rawGradId}`;

  useEffect(() => {
    setSimAmbang(rhAmbang);
  }, [rhAmbang]);

  useEffect(() => {
    setSimDelta(deltaMin);
  }, [deltaMin]);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .evaluateAi()
      .then((res) => {
        if (!cancelled && res?.evaluation) {
          setBackendEval(res.evaluation);
          setEvalError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setEvalError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [rows.length]);

  const replay = backendEval || computeModelReplay(rows);
  const refOutdoor = outdoorRh ?? 65;

  const triggerCount = rows.filter(
    (r) => r.rhB > simAmbang && r.rhB - refOutdoor >= simDelta
  ).length;
  const triggerPct = rows.length > 0 ? Math.round((triggerCount / rows.length) * 100) : 0;

  if (!replay) {
    return (
      <div className="space-y-6">
        <section
          aria-label="Prediksi dan saran tindakan"
          className="rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_2px_rgba(22,24,21,0.03)]"
        >
          <h1 className="text-base font-bold tracking-tight text-[#161815]">
            Prediksi &amp; Saran Tindakan
          </h1>
          <p className="mt-1.5 text-xs text-[#555852] sm:text-sm">
            {evalError || 'Diperlukan minimal 4 baris pembacaan sensor untuk evaluasi model.'}
          </p>
        </section>
        {middleSlot}
      </div>
    );
  }

  const nowProj = replay.projection60m[0];
  const finalProj = replay.projection60m[replay.projection60m.length - 1];
  const willExceed = finalProj.rh > rhAmbang;
  const deltaTrend = Number((finalProj.rh - nowProj.rh).toFixed(1));
  const trendLabel =
    Math.abs(deltaTrend) < 0.2
      ? 'relatif stabil'
      : deltaTrend > 0
        ? `cenderung naik (+${deltaTrend}%)`
        : `cenderung turun (${deltaTrend}%)`;

  const parseMetricNum = (str) => parseFloat(String(str).replace('%', '')) || 999;
  const bestModel = [...replay.models].sort(
    (a, b) => parseMetricNum(a.rmse) - parseMetricNum(b.rmse)
  )[0];

  const hasOutdoor = outdoorRh !== undefined && outdoorRh !== null && !Number.isNaN(Number(outdoorRh));
  const diffOutdoor = hasOutdoor ? Number((finalProj.rh - Number(outdoorRh)).toFixed(1)) : null;

  const trendWord =
    Math.abs(deltaTrend) < 0.2 ? 'Stabil' : deltaTrend > 0 ? 'Naik' : 'Turun';
  const diffFromThreshold = Number((finalProj.rh - rhAmbang).toFixed(1));
  const thresholdDeltaLabel =
    diffFromThreshold > 0
      ? `+${diffFromThreshold} poin di atas ambang ${rhAmbang}%`
      : diffFromThreshold < 0
        ? `${diffFromThreshold} poin di bawah ambang ${rhAmbang}%`
        : `Tepat di ambang ${rhAmbang}%`;
  const fillPct = Math.max(0, Math.min(100, Number(finalProj.rh) || 0));
  const tickPct = Math.max(6, Math.min(94, Number(rhAmbang) || 70));

  let actionHeadline = 'Kondisi aman, biarkan wadah tertutup';
  let actionBadge = 'Aman · Tetap Tertutup';
  let actionTone = 'safe';
  let actionText = `Proyeksi RH Wadah B (${finalProj.rh}%) masih aman di bawah ambang ${rhAmbang}%. Belum diperlukan ventilasi manual maupun otomatis.`;

  if (willExceed) {
    if (outdoorRain) {
      actionHeadline = 'Jangan buka wadah, tahan tetap tertutup';
      actionBadge = 'Tahan Tertutup · Waspada Hujan';
      actionTone = 'warn';
      actionText = `Meski proyeksi RH Wadah B (${finalProj.rh}%) melewati ambang ${rhAmbang}%, cuaca BMKG sedang ${bmkgKondisi || 'hujan'}${hasOutdoor ? ` dengan RH luar ${outdoorRh}%` : ''}. Udara luar justru menambah kelembapan. Pantau terus sampai hujan reda dan RH luar lebih rendah.`;
    } else if (hasOutdoor && diffOutdoor < deltaMin) {
      actionHeadline = 'Tahan tertutup, udara luar masih lembap';
      actionBadge = 'Tahan Tertutup · Luar Lembap';
      actionTone = 'warn';
      actionText = `Proyeksi RH Wadah B (${finalProj.rh}%) melewati ambang ${rhAmbang}%, tetapi RH luar BMKG saat ini ${outdoorRh}% (selisih ${diffOutdoor}% masih di bawah syarat minimal ${deltaMin}%). Membuka wadah sekarang tidak efektif menurunkan kelembapan.`;
    } else {
      actionHeadline = 'Siapkan ventilasi, buka Wadah B';
      actionBadge = 'Siapkan Ventilasi · Buka';
      actionTone = 'open';
      actionText = `Proyeksi RH Wadah B (${finalProj.rh}%) melewati ambang ${rhAmbang}%${hasOutdoor ? ` dan udara luar BMKG lebih kering (${outdoorRh}%, selisih +${diffOutdoor}%)` : ''}. Pastikan servo atau petugas membuka Wadah B hingga RH kembali di bawah ${rhAmbang}%.`;
    }
  }

  const toneStyles =
    actionTone === 'open'
      ? {
          wrap: 'border-[#EBD2A3] bg-[#FFF8EC]',
          subCardBorder: 'border-[#EFE1C6]',
          divider: 'border-[#EBD2A3]/70',
          label: 'text-[#84622C]',
          badge: 'bg-[#B9770E] text-white',
          deltaText: 'text-[#9A630A]',
          barFill: 'bg-[#C58315]',
          barTrack: 'bg-[#EFE3CC]',
        }
      : actionTone === 'warn'
        ? {
            wrap: 'border-[#E7CFC2] bg-[#FAF3ED]',
            subCardBorder: 'border-[#ECE0D7]',
            divider: 'border-[#E3D1C6]',
            label: 'text-[#6F5C4E]',
            badge: 'bg-[#B24614] text-white',
            deltaText: 'text-[#B24614]',
            barFill: 'bg-[#B24614]',
            barTrack: 'bg-[#EAE0D7]',
          }
        : {
            wrap: 'border-[#BFE0CD] bg-[#EFF8F3]',
            subCardBorder: 'border-[#D4EBDD]',
            divider: 'border-[#CBE5D6]',
            label: 'text-[#3F6A53]',
            badge: 'bg-[#157347] text-white',
            deltaText: 'text-[#157347]',
            barFill: 'bg-[#157347]',
            barTrack: 'bg-[#D7ECE0]',
          };

  const rangeRawPoints =
    chartRange === '15m'
      ? replay.replayPoints.slice(-15)
      : chartRange === '1h'
        ? replay.replayPoints.slice(-60)
        : replay.replayPoints;
  const chartPoints = downsamplePoints(rangeRawPoints, 10);

  const rawStatsVals = rangeRawPoints.map((p) => Number(p.aktual)).filter(Number.isFinite);
  const avgRhChart = rawStatsVals.length
    ? (rawStatsVals.reduce((a, b) => a + b, 0) / rawStatsVals.length).toFixed(1)
    : '-';
  const maxRhChart = rawStatsVals.length ? Math.max(...rawStatsVals).toFixed(1) : '-';
  const minRhChart = rawStatsVals.length ? Math.min(...rawStatsVals).toFixed(1) : '-';

  const pointVals = chartPoints.flatMap((p) => [Number(p.aktual), Number(p.prediksi)]);
  const rawMin = Math.min(...pointVals);
  const rawMax = Math.max(...pointVals);
  const centerY = (rawMin + rawMax) / 2;
  const halfSpan = Math.max(0.7, (rawMax - rawMin) * 0.72);
  const minY = Number((centerY - halfSpan).toFixed(1));
  const maxY = Number((centerY + halfSpan).toFixed(1));
  const midY = Number(centerY.toFixed(1));
  const yTicks = [maxY, midY, minY];

  const padLeft = 46;
  const padRight = 24;
  const padTop = 34;
  const padBottom = 30;
  const svgW = 620;
  const svgH = 210;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const plotBottom = svgH - padBottom;

  const getX = (i) =>
    chartPoints.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (i / (chartPoints.length - 1)) * plotW;
  const getY = (val) =>
    plotBottom - ((val - minY) / Math.max(maxY - minY, 0.1)) * plotH;

  const actualPts = chartPoints.map((p, i) => ({ x: getX(i), y: getY(Number(p.aktual)) }));
  const predPts = chartPoints.map((p, i) => ({ x: getX(i), y: getY(Number(p.prediksi)) }));
  const actualPath = buildSmoothCurvePath(actualPts, padTop, plotBottom);
  const predPath = buildSmoothCurvePath(predPts, padTop, plotBottom);
  const actualArea =
    actualPts.length > 0
      ? `${actualPath} L ${actualPts[actualPts.length - 1].x.toFixed(1)} ${plotBottom} L ${actualPts[0].x.toFixed(1)} ${plotBottom} Z`
      : '';

  const showThresholdLine = rhAmbang >= minY && rhAmbang <= maxY;
  const xLabelStep = chartPoints.length > 8 ? 2 : 1;

  const formatPointLabel = (raw) => {
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime()) && String(raw).includes('T')) {
      return dt.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      });
    }
    const m = String(raw).match(/(\d{1,2}[:.]\d{2})/);
    return m ? m[1].replace(':', '.') : String(raw).slice(0, 6);
  };

  return (
    <section aria-label="Prediksi dan evaluasi model" className="space-y-6">
      {/* Kartu Gabungan Paling Atas: Prediksi & Saran Tindakan */}
      <article
        aria-label="Prediksi dan saran tindakan"
        className={`rounded-2xl border p-6 shadow-[0_1px_2px_rgba(22,24,21,0.03)] sm:p-7 ${toneStyles.wrap}`}
      >
        {/* Top Row: Status Pill */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${toneStyles.badge}`}
          >
            {actionTone === 'warn' ? (
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            ) : actionTone === 'open' ? (
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12m0-12 4 4m-4-4-4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 5 5L20 7" />
              </svg>
            )}
            <span>{actionBadge}</span>
          </span>
        </div>

        {/* Main 2-Column Content */}
        <div className="mt-4 grid gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-6 lg:col-span-8">
            <div className="space-y-2.5">
              <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-[#161815] sm:text-[28px]">
                {actionHeadline}
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#4A433D]">
                {actionText}
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className={`rounded-2xl border bg-white p-4 ${toneStyles.subCardBorder}`}>
                <p className="text-xs font-medium text-[#6F6A62]">RH luar · BMKG</p>
                <p className="mt-1 text-2xl leading-none font-extrabold tracking-tight text-[#161815] tabular-nums">
                  {hasOutdoor ? `${outdoorRh}%` : '-'}
                </p>
              </div>

              <div className={`rounded-2xl border bg-white p-4 ${toneStyles.subCardBorder}`}>
                <p className="text-xs font-medium text-[#6F6A62]">Tren 60 menit</p>
                <p className="mt-1 text-2xl leading-none font-extrabold tracking-tight text-[#161815]">
                  {trendWord}
                </p>
              </div>
            </div>
          </div>

          {/* Right Projection Card with Threshold Bullet Bar */}
          <div
            className={`flex flex-col justify-between gap-8 rounded-2xl border bg-white p-5 lg:col-span-4 ${toneStyles.subCardBorder}`}
          >
            <div>
              <p className="text-xs font-medium text-[#6F6A62]">
                Proyeksi RH Wadah B · +60 mnt
              </p>
              <p className="mt-2 text-[46px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums sm:text-[52px]">
                {finalProj.rh}
                <span className="ml-0.5 text-2xl font-extrabold">%</span>
              </p>
              <p className={`mt-2 text-xs font-bold ${toneStyles.deltaText}`}>
                {thresholdDeltaLabel}
              </p>
            </div>

            <div>
              <div className={`relative h-2.5 w-full rounded-full ${toneStyles.barTrack}`}>
                <div
                  className={`h-full rounded-full transition-all duration-300 ${toneStyles.barFill}`}
                  style={{ width: `${fillPct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 h-5 w-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#161815]"
                  style={{ left: `${tickPct}%` }}
                />
              </div>
              <div className="relative mt-2.5 flex items-center justify-between text-[11px] font-medium text-[#6F6A62] tabular-nums">
                <span>0%</span>
                <span
                  className="absolute -translate-x-1/2 font-bold text-[#161815]"
                  style={{ left: `${tickPct}%` }}
                >
                  Ambang {rhAmbang}%
                </span>
                <span>100%</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      {middleSlot}

      <div className="grid gap-6 lg:grid-cols-12">
        <article className="rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_2px_rgba(22,24,21,0.03)] lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold tracking-tight text-[#161815]">
                Tren Prediksi vs Aktual RH
              </h3>
              <p className="mt-0.5 text-xs text-[#555852]">
                Rata-rata halus per segmen agar mudah dibaca (MAE/RMSE dihitung dari data mentah).
              </p>
            </div>
            <div
              role="group"
              aria-label="Rentang waktu grafik prediksi"
              className="inline-flex shrink-0 rounded-xl border border-[#E5E0D5] bg-[#FBF9F5] p-0.5"
            >
              {[
                { id: '15m', label: '15 mnt' },
                { id: '1h', label: '1 Jam' },
                { id: 'all', label: 'Semua' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setChartRange(opt.id);
                    setHoverIdx(null);
                  }}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    chartRange === opt.id
                      ? 'bg-[#161815] text-white'
                      : 'text-[#555852] hover:text-[#161815]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-auto w-full select-none overflow-visible"
              role="img"
              aria-label="Grafik tren prediksi vs aktual RH"
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C58315" stopOpacity="0.28" />
                  <stop offset="85%" stopColor="#C58315" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#C58315" stopOpacity="0" />
                </linearGradient>
              </defs>

              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgW - padRight}
                      y2={y}
                      stroke="#E5E0D5"
                      strokeOpacity="0.8"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-[#8A867C] text-[10.5px] font-medium tabular-nums"
                    >
                      {tick.toFixed(1)}%
                    </text>
                  </g>
                );
              })}

              {showThresholdLine && (
                <g>
                  <line
                    x1={padLeft}
                    y1={getY(rhAmbang)}
                    x2={svgW - padRight}
                    y2={getY(rhAmbang)}
                    stroke="#C05621"
                    strokeDasharray="4 4"
                    strokeOpacity="0.7"
                  />
                  <text
                    x={svgW - padRight}
                    y={Math.max(padTop + 10, getY(rhAmbang) - 6)}
                    textAnchor="end"
                    className="fill-[#C05621] text-[10px] font-semibold"
                  >
                    Ambang {rhAmbang}%
                  </text>
                </g>
              )}

              {/* Gradient fill & flowing Catmull-Rom curves (SiPIO TempChart style) */}
              <path d={actualArea} fill={`url(#${areaGradId})`} />
              <path
                d={actualPath}
                fill="none"
                stroke="#C58315"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={predPath}
                fill="none"
                stroke="#161815"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.8"
              />

              {/* Interactive dots & floating tooltip pills (SiPIO pattern) */}
              {chartPoints.map((pt, idx) => {
                const x = actualPts[idx].x;
                const y = actualPts[idx].y;
                const yPred = predPts[idx].y;
                const isHovered = hoverIdx === idx;
                const tooltipX = Math.max(padLeft + 58, Math.min(svgW - padRight - 58, x));
                const tooltipY = Math.max(4, Math.min(y, yPred) - 34);
                const showX = idx % xLabelStep === 0 || idx === chartPoints.length - 1 || isHovered;

                return (
                  <g
                    key={`sipio-pt-${pt.waktu}-${idx}`}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onClick={() => setHoverIdx(isHovered ? null : idx)}
                    className="cursor-pointer"
                  >
                    <circle cx={x} cy={y} r="14" fill="transparent" />
                    <circle
                      cx={x}
                      cy={yPred}
                      r={isHovered ? 4 : 2.5}
                      fill={isHovered ? '#FFFFFF' : '#161815'}
                      stroke="#161815"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={isHovered ? 5.5 : 3.5}
                      fill={isHovered ? '#FFFFFF' : '#C58315'}
                      stroke={isHovered ? '#C58315' : '#FFFFFF'}
                      strokeWidth="2"
                    />

                    {showX && (
                      <text
                        x={x}
                        y={svgH - 8}
                        textAnchor="middle"
                        className={`text-[10.5px] tabular-nums ${
                          isHovered ? 'fill-[#161815] font-bold' : 'fill-[#8A867C] font-medium'
                        }`}
                      >
                        {formatPointLabel(pt.waktu)}
                      </text>
                    )}

                    {isHovered && (
                      <g>
                        <rect
                          x={tooltipX - 56}
                          y={tooltipY}
                          width="112"
                          height="24"
                          rx="7"
                          fill="#161815"
                        />
                        <text
                          x={tooltipX}
                          y={tooltipY + 15.5}
                          textAnchor="middle"
                          className="fill-white text-[10.5px] font-semibold tabular-nums"
                        >
                          {pt.aktual.toFixed(1)}% · OLS {pt.prediksi.toFixed(1)}%
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Footer legend + summary stats (SiPIO pattern) */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EFECE4] pt-3 text-xs text-[#555852]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#161815]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C58315]" /> Aktual
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#343631]">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#161815]" /> Prediksi OLS
              </span>
              <div className="ml-auto flex flex-wrap items-center gap-3 tabular-nums">
                <span>
                  Rerata: <strong className="text-[#161815]">{avgRhChart}%</strong>
                </span>
                <span>
                  Tertinggi: <strong className="text-[#161815]">{maxRhChart}%</strong>
                </span>
                <span>
                  Terendah: <strong className="text-[#161815]">{minRhChart}%</strong>
                </span>
              </div>
            </div>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_2px_rgba(22,24,21,0.03)] lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-bold tracking-tight text-[#161815]">
                Perbandingan Galat Model (MAE &amp; RMSE)
              </h3>
              <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-semibold text-[#555852]">
                Analisis Data
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[340px] border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E5E0D5] text-[11px] font-semibold uppercase tracking-wider text-[#555852]">
                  <tr>
                    <th className="py-2.5 pr-3">Model</th>
                    <th className="py-2.5 pr-3 text-right">MAE</th>
                    <th className="py-2.5 text-right">RMSE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {replay.models.map((m) => (
                    <tr key={m.name} className="transition-colors hover:bg-[#FBF9F5]">
                      <td className="py-3 pr-3 font-semibold text-[#161815]">{m.name}</td>
                      <td className="py-3 pr-3 text-right font-semibold text-[#343631] tabular-nums">
                        {m.mae}
                      </td>
                      <td className="py-3 text-right font-bold text-[#9A630A] tabular-nums">
                        {m.rmse}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-5 border-t border-[#EFECE4] pt-4">
            <p className="text-xs font-semibold text-[#555852]">Proyeksi Bertahap 60 Menit ke Depan:</p>
            <div className="mt-2.5 grid grid-cols-5 gap-2 text-center">
              {replay.projection60m.map((p) => (
                <div key={p.label} className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-2.5">
                  <p className="text-[11px] font-medium text-[#555852]">{p.label}</p>
                  <p className="mt-0.5 text-xs font-bold text-[#161815] tabular-nums">{p.rh}%</p>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>

      <article className="rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-[15px] font-bold tracking-tight text-[#161815]">
              Simulasi Sensitivitas Parameter (What-If)
            </h3>
            <p className="mt-0.5 text-xs text-[#555852]">
              Uji pengaruh perubahan ambang RH dan selisih Delta terhadap frekuensi saran BUKA pada
              dataset aktif (asumsi RH luar {refOutdoor}%).
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-[#E8C98E] bg-[#FFF9EE] px-4 py-1.5 text-xs font-bold text-[#9A630A] tabular-nums">
            Saran BUKA: {triggerCount} dari {rows.length} slot ({triggerPct}%)
          </span>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-4">
            <div className="flex justify-between text-xs font-semibold text-[#343631]">
              <label htmlFor="sim-ambang">Uji Ambang Batas RH</label>
              <span className="font-bold text-[#C58315] tabular-nums">{simAmbang}%</span>
            </div>
            <input
              id="sim-ambang"
              type="range"
              min={60}
              max={80}
              value={simAmbang}
              onChange={(e) => setSimAmbang(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-[#C58315]"
            />
          </div>
          <div className="rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-4">
            <div className="flex justify-between text-xs font-semibold text-[#343631]">
              <label htmlFor="sim-delta">Uji Selisih Minimum Delta</label>
              <span className="font-bold text-[#C58315] tabular-nums">{simDelta}%</span>
            </div>
            <input
              id="sim-delta"
              type="range"
              min={1}
              max={12}
              value={simDelta}
              onChange={(e) => setSimDelta(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-[#C58315]"
            />
          </div>
        </div>
      </article>
    </section>
  );
}
