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
  const diffFormatted = String(Math.abs(diffFromThreshold)).replace('.', ',');
  const thresholdDeltaLabel =
    diffFromThreshold > 0
      ? `+${diffFormatted} poin di atas ambang`
      : diffFromThreshold < 0
        ? `-${diffFormatted} poin di bawah ambang`
        : `Tepat di ambang ${rhAmbang}%`;
  const fillPct = Math.max(0, Math.min(100, Number(finalProj.rh) || 0));
  const tickPct = Math.max(6, Math.min(94, Number(rhAmbang) || 70));

  const gaugeR = 72;
  const gaugeCx = 120;
  const gaugeCy = 104;
  const startDeg = 185;
  const endDeg = -5;
  const sweepDeg = startDeg - endDeg;
  const gaugePolar = (deg, radius = gaugeR) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: gaugeCx + radius * Math.cos(rad),
      y: gaugeCy - radius * Math.sin(rad),
    };
  };
  const describeGaugeArc = (fromDeg, toDeg) => {
    const pStart = gaugePolar(fromDeg);
    const pEnd = gaugePolar(toDeg);
    const largeArc = Math.abs(fromDeg - toDeg) > 180 ? 1 : 0;
    return `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${gaugeR} ${gaugeR} 0 ${largeArc} 1 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`;
  };
  const valDeg = startDeg - (fillPct / 100) * sweepDeg;
  const threshDeg = startDeg - (tickPct / 100) * sweepDeg;
  const tickInner = gaugePolar(threshDeg, gaugeR - 11);
  const tickOuter = gaugePolar(threshDeg, gaugeR + 11);
  const tickLabelPos = gaugePolar(threshDeg, gaugeR + 23);

  let actionHeadline = 'Kondisi aman. Biarkan wadah tertutup.';
  let actionTone = 'safe';
  let actionText = `Proyeksi RH Wadah B (${finalProj.rh}%) masih aman di bawah ambang ${rhAmbang}%. Belum diperlukan ventilasi manual maupun otomatis.`;

  if (willExceed) {
    if (outdoorRain) {
      actionHeadline = 'Jangan buka wadah. Tahan tetap tertutup.';
      actionTone = 'warn';
      actionText = `Proyeksi RH Wadah B memang di atas ambang ${rhAmbang}%, tetapi udara luar lebih lembap lagi (${hasOutdoor ? `${outdoorRh}%, ` : ''}BMKG: ${String(bmkgKondisi || 'hujan').toLowerCase()}). Membuka wadah sekarang hanya memasukkan lebih banyak uap air.`;
    } else if (hasOutdoor && diffOutdoor < deltaMin) {
      actionHeadline = 'Tahan tertutup. Udara luar masih lembap.';
      actionTone = 'warn';
      actionText = `Proyeksi RH Wadah B (${finalProj.rh}%) melewati ambang ${rhAmbang}%, tetapi RH luar BMKG saat ini ${outdoorRh}% (selisih ${diffOutdoor}% di bawah syarat minimal ${deltaMin}%). Membuka wadah sekarang tidak efektif menurunkan kelembapan.`;
    } else {
      actionHeadline = 'Siapkan ventilasi. Buka Wadah B.';
      actionTone = 'open';
      actionText = `Proyeksi RH Wadah B (${finalProj.rh}%) melewati ambang ${rhAmbang}%${hasOutdoor ? ` dan udara luar BMKG lebih kering (${outdoorRh}%, selisih +${diffOutdoor}%)` : ''}. Pastikan servo atau petugas membuka Wadah B hingga RH kembali di bawah ${rhAmbang}%.`;
    }
  }

  const toneStyles =
    actionTone === 'open'
      ? {
          bg: 'linear-gradient(135deg, #132D33 0%, #193A40 58%, #0E2429 100%)',
          arcColor: '#E09F2D',
          deltaText: 'text-[#F0BA54]',
        }
      : actionTone === 'warn'
        ? {
            bg: 'linear-gradient(135deg, #0D292F 0%, #103239 58%, #0B2328 100%)',
            arcColor: '#E86B35',
            deltaText: 'text-[#F38C5C]',
          }
        : {
            bg: 'linear-gradient(135deg, #0B2D28 0%, #0F3A33 58%, #08231F 100%)',
            arcColor: '#24B875',
            deltaText: 'text-[#5CE0A4]',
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
      {/* Kartu Gabungan Paling Atas: Prediksi & Saran Tindakan (Dark Teal Hero) */}
      <article
        aria-label="Prediksi dan saran tindakan"
        className="relative overflow-hidden rounded-[22px] px-6 py-7 text-white shadow-[0_6px_22px_rgba(11,35,40,0.14)] sm:px-8 sm:py-8"
        style={{ background: toneStyles.bg }}
      >
        {/* Subtle concentric arc rings behind right gauge */}
        <svg
          aria-hidden="true"
          viewBox="0 0 960 260"
          preserveAspectRatio="xMaxYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <circle cx="805" cy="132" r="145" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="26" />
          <circle cx="805" cy="132" r="228" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="1.5" />
        </svg>

        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-center lg:gap-10">
          {/* Left Column: Headline, Copy & 2 Compact Translucent Tiles */}
          <div className="min-w-0 flex-1 space-y-5">
            <div className="space-y-2.5">
              <h1 className="text-2xl leading-tight font-extrabold tracking-tight text-white sm:text-[32px]">
                {actionHeadline}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#B6CAD0]">
                {actionText}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="min-w-[140px] rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-[2px]">
                <p className="text-[11px] font-medium text-[#A9C1C8]">RH luar (BMKG)</p>
                <p className="mt-1 text-xl leading-none font-extrabold text-white tabular-nums sm:text-2xl">
                  {hasOutdoor ? `${outdoorRh}%` : '-'}
                </p>
              </div>

              <div className="min-w-[140px] rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-[2px]">
                <p className="text-[11px] font-medium text-[#A9C1C8]">Tren 60 menit</p>
                <p className="mt-1 text-xl leading-none font-extrabold text-white sm:text-2xl">
                  {trendWord}
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Semi-circle Horseshoe Gauge + Threshold Tick */}
          <div className="flex shrink-0 flex-col items-center self-center lg:min-w-[270px]">
            <svg
              viewBox="0 0 240 132"
              className="h-auto w-[230px] sm:w-[252px]"
              role="img"
              aria-label={`Proyeksi RH Wadah B 60 menit ke depan ${finalProj.rh}% terhadap ambang ${rhAmbang}%`}
            >
              {/* Background Track */}
              <path
                d={describeGaugeArc(startDeg, endDeg)}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="12"
                strokeLinecap="round"
              />

              {/* Active Value Arc */}
              {fillPct > 0 && (
                <path
                  d={describeGaugeArc(startDeg, valDeg)}
                  fill="none"
                  stroke={toneStyles.arcColor}
                  strokeWidth="12"
                  strokeLinecap="round"
                />
              )}

              {/* Threshold Tick & Label */}
              <line
                x1={tickInner.x.toFixed(1)}
                y1={tickInner.y.toFixed(1)}
                x2={tickOuter.x.toFixed(1)}
                y2={tickOuter.y.toFixed(1)}
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <text
                x={tickLabelPos.x.toFixed(1)}
                y={Math.max(12, tickLabelPos.y).toFixed(1)}
                textAnchor="middle"
                className="fill-[#E7F0F2] text-[10px] font-bold"
              >
                Ambang {rhAmbang}%
              </text>

              {/* Center Big Reading */}
              <text
                x={gaugeCx}
                y={gaugeCy - 2}
                textAnchor="middle"
                className="fill-white text-[36px] font-extrabold tracking-tight tabular-nums"
              >
                {finalProj.rh}
                <tspan dy="-11" className="text-[19px] font-bold">%</tspan>
              </text>
            </svg>

            <p className={`-mt-1 text-center text-xs font-bold ${toneStyles.deltaText}`}>
              {thresholdDeltaLabel}
            </p>
            <p className="mt-1 text-center text-[11px] font-medium text-[#A1B8BE]">
              Proyeksi RH Wadah B, 60 menit ke depan
            </p>
          </div>
        </div>
      </article>

      {middleSlot}

      <div className="grid items-stretch gap-6 lg:grid-cols-12">
        <article className="flex flex-col rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_2px_rgba(22,24,21,0.03)] lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
            <div className="min-w-0">
              <h3 className="text-[17px] font-extrabold tracking-tight text-[#161815]">
                Prediksi vs aktual
              </h3>
              <p className="mt-0.5 text-xs text-[#555852]">
                Dirata-rata per segmen agar mudah dibaca.
              </p>
            </div>
            <div
              role="group"
              aria-label="Rentang waktu grafik prediksi"
              className="inline-flex shrink-0 rounded-full border border-[#E5E0D5] bg-[#F5F2EB] p-0.5"
            >
              {[
                { id: '15m', label: '15 mnt' },
                { id: '1h', label: '1 jam' },
                { id: 'all', label: 'Semua' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setChartRange(opt.id);
                    setHoverIdx(null);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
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

          <div className="mt-3 flex-1">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-auto w-full select-none overflow-visible"
              role="img"
              aria-label="Grafik prediksi vs aktual RH"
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

              {/* Gradient fill & flowing Catmull-Rom curves */}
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
                strokeOpacity="0.82"
              />

              {/* Interactive dots & floating tooltip pills */}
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
                      r={isHovered ? 5.5 : 3.8}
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

            {/* Legend + summary stats */}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#555852]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#161815]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#C58315]" /> Aktual
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#343631]">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#161815]" /> Prediksi OLS
              </span>
              <span className="ml-auto text-xs text-[#555852] tabular-nums">
                Rerata <strong className="text-[#161815]">{avgRhChart}%</strong>
                <span className="mx-1.5 text-[#C8C2B6]">·</span>
                Tertinggi <strong className="text-[#161815]">{maxRhChart}%</strong>
                <span className="mx-1.5 text-[#C8C2B6]">·</span>
                Terendah <strong className="text-[#161815]">{minRhChart}%</strong>
              </span>
            </div>

            {/* 5 Projection Tiles moved into bottom of left card */}
            <div className="mt-4 grid grid-cols-5 gap-2 text-center sm:gap-2.5">
              {replay.projection60m.map((p, idx) => (
                <div
                  key={p.label}
                  className={`rounded-xl px-2 py-2.5 transition-colors sm:px-3 sm:py-3 ${
                    idx === 0
                      ? 'border border-[#EBD2A3] bg-[#F8E9D0]'
                      : 'border border-[#EFECE4] bg-[#F4F2EC]'
                  }`}
                >
                  <p className={`text-[11px] font-medium ${idx === 0 ? 'text-[#7A5414]' : 'text-[#555852]'}`}>
                    {p.label}
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-[#161815] tabular-nums sm:text-[15px]">
                    {p.rh}%
                  </p>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Right Card: Horizontal Bar Comparison (Galat model) */}
        <article className="flex flex-col rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_2px_rgba(22,24,21,0.03)] lg:col-span-5">
          {(() => {
            const parsedModels = replay.models.map((m) => {
              const nameLower = String(m.name || '').toLowerCase();
              let shortName = m.name;
              let subTag = '';
              let isUsed = false;

              if (nameLower.includes('persistence') || nameLower.includes('naif')) {
                shortName = 'Persistence';
                subTag = 'baseline naif';
              } else if (nameLower.includes('ols') || nameLower.includes('linear')) {
                shortName = 'Regresi linear (OLS)';
                isUsed = true;
              } else if (nameLower.includes('stump') || nameLower.includes('pohon')) {
                shortName = 'Pohon keputusan';
                subTag = 'decision stump';
              }

              return {
                ...m,
                shortName,
                subTag,
                isUsed,
                maeNum: parseMetricNum(m.mae),
                rmseNum: parseMetricNum(m.rmse),
              };
            });

            const validRmses = parsedModels.map((m) => m.rmseNum).filter((v) => v < 999);
            const minRmse = validRmses.length ? Math.min(...validRmses) : 0;
            const maxRmse = validRmses.length ? Math.max(...validRmses) : 1;

            const naive = parsedModels.find((m) => m.shortName === 'Persistence');
            const ols = parsedModels.find((m) => m.shortName === 'Regresi linear (OLS)');
            const stump = parsedModels.find((m) => m.shortName === 'Pohon keputusan');

            const maeSummary = parsedModels.map((m) => m.mae).join(', ').replace(/, ([^,]*)$/, ', dan $1');

            let comparisonSentence = '';
            if (naive && ols && stump && minRmse > 0) {
              const ratio = (stump.rmseNum / Math.max(minRmse, 0.0001)).toFixed(1).replace('.', ',');
              const diffNo = Math.abs(naive.rmseNum - ols.rmseNum);
              if (diffNo <= 0.01) {
                comparisonSentence = `Persistence dan OLS sama baiknya, stump ${ratio} kali lebih meleset.`;
              } else if (ols.rmseNum < naive.rmseNum) {
                comparisonSentence = `OLS paling akurat, sedangkan stump ${ratio} kali lebih meleset.`;
              } else {
                comparisonSentence = `Persistence sedikit lebih baik dari OLS, dan stump ${ratio} kali lebih meleset.`;
              }
            } else if (bestModel) {
              comparisonSentence = `${bestModel.name} memiliki galat terendah pada data ini.`;
            }

            return (
              <>
                <div>
                  <h3 className="text-[17px] font-extrabold tracking-tight text-[#161815]">
                    Galat model
                  </h3>
                  <p className="mt-0.5 text-xs text-[#555852]">
                    Makin pendek batang, makin akurat.
                  </p>
                </div>

                <div className="mt-6 space-y-5">
                  {parsedModels.map((m) => {
                    const isBest = m.rmseNum <= minRmse + 0.005;
                    const widthPct =
                      maxRmse > 0 ? Math.max(8, Math.round((m.rmseNum / maxRmse) * 100)) : 8;

                    return (
                      <div key={m.name} className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#161815]">
                              {m.shortName}
                            </span>
                            {m.isUsed ? (
                              <span className="rounded-full bg-[#F8E9D0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#8A5A0A]">
                                dipakai
                              </span>
                            ) : m.subTag ? (
                              <span className="text-xs font-medium text-[#756F65]">
                                {m.subTag}
                              </span>
                            ) : null}
                          </div>
                          <span className="text-sm font-bold text-[#161815] tabular-nums">
                            {m.rmse}
                          </span>
                        </div>

                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isBest ? 'bg-[#1D8A57]' : 'bg-[#5A6E78]'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-6 text-xs leading-relaxed text-[#555852]">
                  Nilai di atas adalah RMSE. MAE: {maeSummary}. {comparisonSentence}
                </p>
              </>
            );
          })()}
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
