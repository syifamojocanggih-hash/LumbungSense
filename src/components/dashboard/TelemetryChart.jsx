import { useId, useRef, useState } from 'react';

function buildSmoothCurvePath(coords, minY, maxY) {
  if (!coords || coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;

  const clampY = (y) => Math.max(minY, Math.min(maxY, y));
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;

  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return d;
}

function buildEvenTicks(minVal, maxVal, count = 4) {
  const span = Math.max(maxVal - minVal, 1);
  const step = span / (count - 1);
  const ticks = [];
  for (let i = 0; i < count; i++) {
    const raw = minVal + i * step;
    ticks.push(span >= 12 ? Math.round(raw) : Number(raw.toFixed(1)));
  }
  return Array.from(new Set(ticks));
}

function separateVerticalLabels(items, minGap, minY, maxY) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].y - sorted[i - 1].y < minGap) {
      sorted[i].y = sorted[i - 1].y + minGap;
    }
  }
  const overflow = sorted.length > 0 ? sorted[sorted.length - 1].y - maxY : 0;
  if (overflow > 0) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      sorted[i].y -= overflow;
    }
  }
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].y < minY) sorted[i].y = minY;
  }
  const out = {};
  for (const item of sorted) out[item.id] = item.y;
  return out;
}

export default function TelemetryChart({
  title,
  data,
  keyA,
  keyB,
  keyOutdoor,
  unit = '%',
  minAxis,
  maxAxis,
  threshold,
  showVentMarkers = false,
  activeIdx,
  onSelectIdx,
}) {
  const [internalIdx, setInternalIdx] = useState(Math.max(0, data.length - 1));
  const [hoverIdx, setHoverIdx] = useState(null);
  const svgRef = useRef(null);
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const areaGradBId = `area-b-${rawUid}`;
  const areaGradAId = `area-a-${rawUid}`;

  const controlled = typeof activeIdx === 'number';
  const baseIdx = controlled ? activeIdx : internalIdx;
  const safeBaseIdx = Math.min(Math.max(0, baseIdx), Math.max(0, data.length - 1));
  const activePos =
    hoverIdx !== null ? Math.min(Math.max(0, hoverIdx), Math.max(0, data.length - 1)) : safeBaseIdx;

  const handleSelect = (idx) => {
    if (onSelectIdx) onSelectIdx(idx);
    if (!controlled) setInternalIdx(idx);
  };

  // Equal visual height across both side-by-side cards
  const width = keyOutdoor ? 620 : 420;
  const height = 240;
  const padLeft = 44;
  const padRight = 34;
  const padTop = 30;
  const padBottom = 34;

  const plotW = Math.max(1, width - padLeft - padRight);
  const plotH = Math.max(1, height - padTop - padBottom);
  const plotBottom = height - padBottom;

  const getX = (idx) => {
    if (data.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (data.length - 1)) * plotW;
  };

  const getY = (val) => {
    const ratio = (val - minAxis) / Math.max(maxAxis - minAxis, 0.5);
    return plotBottom - Math.max(0, Math.min(1, ratio)) * plotH;
  };

  const coordsA = data.map((d, i) => ({ x: getX(i), y: getY(Number(d[keyA])) }));
  const coordsB = data.map((d, i) => ({ x: getX(i), y: getY(Number(d[keyB])) }));
  const coordsOut = keyOutdoor
    ? data.map((d, i) => ({ x: getX(i), y: getY(Number(d[keyOutdoor])) }))
    : [];

  const pathA = buildSmoothCurvePath(coordsA, padTop, plotBottom);
  const pathB = buildSmoothCurvePath(coordsB, padTop, plotBottom);
  const pathOut = keyOutdoor ? buildSmoothCurvePath(coordsOut, padTop, plotBottom) : '';

  const areaB =
    coordsB.length > 0
      ? `${pathB} L ${coordsB[coordsB.length - 1].x.toFixed(2)} ${plotBottom} L ${coordsB[0].x.toFixed(2)} ${plotBottom} Z`
      : '';
  const areaA =
    coordsA.length > 0
      ? `${pathA} L ${coordsA[coordsA.length - 1].x.toFixed(2)} ${plotBottom} L ${coordsA[0].x.toFixed(2)} ${plotBottom} Z`
      : '';

  const thresholdY =
    threshold !== undefined && threshold >= minAxis && threshold <= maxAxis ? getY(threshold) : null;
  const outdoorLatestVal = keyOutdoor ? data[activePos]?.[keyOutdoor] : null;
  const outdoorY =
    outdoorLatestVal !== null &&
    outdoorLatestVal !== undefined &&
    Number.isFinite(Number(outdoorLatestVal)) &&
    Number(outdoorLatestVal) >= minAxis &&
    Number(outdoorLatestVal) <= maxAxis
      ? getY(Number(outdoorLatestVal))
      : null;

  const activePoint = data[activePos] ?? data[data.length - 1];
  const valA = activePoint ? Number(activePoint[keyA]) : 0;
  const valB = activePoint ? Number(activePoint[keyB]) : 0;

  const yTicks = buildEvenTicks(minAxis, maxAxis, 4);
  const lastIdx = Math.max(0, data.length - 1);
  const lastCoordA = coordsA[lastIdx];
  const lastCoordB = coordsB[lastIdx];

  // Collision-free vertical positions for right-edge end labels A & B
  const endLabelY =
    lastCoordA && lastCoordB
      ? separateVerticalLabels(
          [
            { id: 'A', y: lastCoordA.y },
            { id: 'B', y: lastCoordB.y },
          ],
          15,
          padTop + 6,
          plotBottom - 4
        )
      : {};

  // Evenly spaced X-axis indices (max 6 crisp ticks)
  const xTickCount = Math.min(data.length, keyOutdoor ? 6 : 5);
  const xTickIndices =
    xTickCount <= 1
      ? [0]
      : Array.from({ length: xTickCount }, (_, k) =>
          Math.round((k * lastIdx) / (xTickCount - 1))
        ).filter((v, idx, arr) => arr.indexOf(v) === idx);

  // Only show dots on all points for very sparse datasets (<= 14 points); keep smooth pure curves otherwise
  const showAllDots = data.length <= 14;

  // Deduplicate vent markers so badges never stack on top of each other
  const ventMarkers = [];
  if (showVentMarkers) {
    let lastMarkerX = -999;
    for (let i = 0; i < data.length; i++) {
      if (!data[i].aksiB) continue;
      const mx = getX(i);
      if (mx - lastMarkerX >= 68) {
        ventMarkers.push({
          idx: i,
          x: mx,
          clampedX: Math.min(Math.max(mx, padLeft + 26), width - padRight - 26),
          label: data[i].aksiB,
        });
        lastMarkerX = mx;
      }
    }
  }

  const formatTick = (val) => (Number.isInteger(val) ? `${val}` : val.toFixed(1));

  // Avoid placing Threshold label directly on top of BMKG line
  const thresholdLabelAbove =
    outdoorY === null || Math.abs(thresholdY - outdoorY) > 18 || thresholdY > outdoorY;
  const thresholdLabelY = thresholdY !== null ? (thresholdLabelAbove ? thresholdY - 6 : thresholdY + 13) : 0;

  const resolveIndexFromEvent = (e) => {
    const svg = svgRef.current;
    if (!svg || data.length <= 1) return 0;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return safeBaseIdx;
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    const rel = Math.min(Math.max(svgX - padLeft, 0), plotW) / plotW;
    return Math.round(rel * lastIdx);
  };

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03)] sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-bold tracking-tight text-[#161815]">{title}</h3>
          {activePoint && (
            <span className="rounded-md bg-[#F5F2EB] px-2 py-0.5 text-[11px] font-semibold text-[#555852] tabular-nums">
              {activePoint.waktu} WIB
            </span>
          )}
        </div>

        {/* Top KPI Summary Row synced to hovered/selected time */}
        {activePoint && (
          <div
            className={`mt-4 grid gap-4 border-b border-[#EFECE4] pb-4 ${
              keyOutdoor ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#555852]">
                <span className="h-2 w-2 rounded-full bg-[#161815]" />
                <span>Wadah A</span>
              </div>
              <p className="mt-1 text-[24px] leading-none font-extrabold tracking-tight text-[#161815] tabular-nums sm:text-[28px]">
                {valA}
                <span className="ml-0.5 text-sm font-bold">{unit}</span>
              </p>
              {threshold !== undefined && (
                <p
                  className={`mt-1.5 text-[11px] font-semibold ${
                    valA > threshold ? 'text-[#C05621]' : 'text-emerald-700'
                  }`}
                >
                  {valA > threshold ? 'Di atas ambang' : 'Aman'}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#555852]">
                <span className="h-2 w-2 rounded-full bg-[#C58315]" />
                <span>Wadah B</span>
              </div>
              <p className="mt-1 text-[24px] leading-none font-extrabold tracking-tight text-[#B5750D] tabular-nums sm:text-[28px]">
                {valB}
                <span className="ml-0.5 text-sm font-bold">{unit}</span>
              </p>
              {threshold !== undefined && (
                <p
                  className={`mt-1.5 text-[11px] font-semibold ${
                    valB > threshold ? 'text-[#C05621]' : 'text-emerald-700'
                  }`}
                >
                  {valB > threshold ? 'Di atas ambang' : 'Aman'}
                </p>
              )}
            </div>

            {keyOutdoor && outdoorLatestVal !== null && outdoorLatestVal !== undefined && (
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#555852]">
                  <span className="h-2 w-2 rounded-full bg-[#4B6478]" />
                  <span>BMKG luar</span>
                </div>
                <p className="mt-1 text-[24px] leading-none font-extrabold tracking-tight text-[#2C4B66] tabular-nums sm:text-[28px]">
                  {outdoorLatestVal}
                  <span className="ml-0.5 text-sm font-bold">{unit}</span>
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-[#8A867C]">Referensi</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Crisp Interactive SVG Plot */}
      <div className="mt-4 w-full">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full cursor-crosshair select-none"
          role="img"
          aria-label={title}
          onMouseMove={(e) => setHoverIdx(resolveIndexFromEvent(e))}
          onMouseLeave={() => setHoverIdx(null)}
          onClick={(e) => handleSelect(resolveIndexFromEvent(e))}
        >
          <defs>
            <linearGradient id={areaGradBId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C58315" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#C58315" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={areaGradAId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#161815" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#161815" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle Left-Gutter Y-Axis Ticks & Hairline Gridlines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#EFECE4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#8A867C] text-[10px] font-medium tabular-nums"
                >
                  {formatTick(tick)}
                  {unit}
                </text>
              </g>
            );
          })}

          {/* Baseline axis */}
          <line
            x1={padLeft}
            y1={plotBottom}
            x2={width - padRight}
            y2={plotBottom}
            stroke="#DFD9CC"
            strokeWidth="1"
          />

          {/* Threshold reference line (clean right-aligned label, never collides with Y ticks) */}
          {thresholdY !== null && (
            <g>
              <line
                x1={padLeft}
                y1={thresholdY}
                x2={width - padRight}
                y2={thresholdY}
                stroke="#C58315"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                strokeOpacity="0.7"
              />
              <text
                x={width - padRight - 2}
                y={Math.min(plotBottom - 4, Math.max(padTop + 9, thresholdLabelY))}
                textAnchor="end"
                className="fill-[#9A630A] text-[9.5px] font-semibold"
              >
                Ambang {threshold}
                {unit}
              </text>
            </g>
          )}

          {/* BMKG Outdoor Reference Line */}
          {keyOutdoor && pathOut && outdoorY !== null && (
            <g>
              <path
                d={pathOut}
                fill="none"
                stroke="#4B6478"
                strokeWidth="1.5"
                strokeDasharray="5 4"
                opacity="0.85"
              />
              <text
                x={width - padRight - 2}
                y={Math.max(14, outdoorY - 6)}
                textAnchor="end"
                className="fill-[#2C4B66] text-[9.5px] font-semibold"
              >
                BMKG {outdoorLatestVal}
                {unit}
              </text>
            </g>
          )}

          {/* Vent action pin markers anchored cleanly to plot line */}
          {ventMarkers.map((m) => (
            <g key={`vent-${m.idx}`}>
              <line
                x1={m.x}
                y1={padTop - 8}
                x2={m.x}
                y2={plotBottom}
                stroke="#4B6478"
                strokeWidth="1"
                strokeDasharray="2 3"
                strokeOpacity="0.45"
              />
              <g transform={`translate(${m.clampedX}, ${padTop - 16})`}>
                <rect
                  x="-21"
                  y="-8"
                  width="42"
                  height="15"
                  rx="7.5"
                  fill={m.label === 'Buka' ? '#161815' : '#4B6478'}
                />
                <text
                  x="0"
                  y="2.5"
                  textAnchor="middle"
                  className="fill-white text-[8.5px] font-bold"
                >
                  B: {m.label}
                </text>
              </g>
            </g>
          ))}

          {/* Smooth Filled Areas & Crisp Continuous Curves (no dot clutter) */}
          <path d={areaA} fill={`url(#${areaGradAId})`} />
          <path d={areaB} fill={`url(#${areaGradBId})`} />
          <path
            d={pathB}
            fill="none"
            stroke="#C58315"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathA}
            fill="none"
            stroke="#161815"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Sparse dots ONLY when dataset has <= 14 points */}
          {showAllDots &&
            data.map((d, i) => {
              if (i === activePos) return null;
              return (
                <g key={`dot-${d.id ?? i}`}>
                  <circle
                    cx={coordsB[i].x}
                    cy={coordsB[i].y}
                    r="2.8"
                    fill="#FFFFFF"
                    stroke="#C58315"
                    strokeWidth="1.6"
                  />
                  <circle
                    cx={coordsA[i].x}
                    cy={coordsA[i].y}
                    r="2.8"
                    fill="#FFFFFF"
                    stroke="#161815"
                    strokeWidth="1.6"
                  />
                </g>
              );
            })}

          {/* Collision-free end labels A & B */}
          {lastCoordA && (
            <g>
              {Math.abs((endLabelY.A ?? lastCoordA.y) - lastCoordA.y) > 4 && (
                <line
                  x1={lastCoordA.x + 3}
                  y1={lastCoordA.y}
                  x2={lastCoordA.x + 10}
                  y2={endLabelY.A}
                  stroke="#161815"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                />
              )}
              <text
                x={lastCoordA.x + 13}
                y={(endLabelY.A ?? lastCoordA.y) + 3.5}
                className="fill-[#161815] text-[10.5px] font-extrabold"
              >
                A
              </text>
            </g>
          )}
          {lastCoordB && (
            <g>
              {Math.abs((endLabelY.B ?? lastCoordB.y) - lastCoordB.y) > 4 && (
                <line
                  x1={lastCoordB.x + 3}
                  y1={lastCoordB.y}
                  x2={lastCoordB.x + 10}
                  y2={endLabelY.B}
                  stroke="#C58315"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
              )}
              <text
                x={lastCoordB.x + 13}
                y={(endLabelY.B ?? lastCoordB.y) + 3.5}
                className="fill-[#9A630A] text-[10.5px] font-extrabold"
              >
                B
              </text>
            </g>
          )}

          {/* Active Hover / Selected Crosshair & Halo Dots */}
          {coordsA[activePos] && coordsB[activePos] && (
            <g>
              <line
                x1={coordsA[activePos].x}
                y1={padTop}
                x2={coordsA[activePos].x}
                y2={plotBottom}
                stroke="#161815"
                strokeOpacity="0.18"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <circle cx={coordsB[activePos].x} cy={coordsB[activePos].y} r="7" fill="#C58315" opacity="0.18" />
              <circle
                cx={coordsB[activePos].x}
                cy={coordsB[activePos].y}
                r="4"
                fill="#C58315"
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
              <circle cx={coordsA[activePos].x} cy={coordsA[activePos].y} r="7" fill="#161815" opacity="0.14" />
              <circle
                cx={coordsA[activePos].x}
                cy={coordsA[activePos].y}
                r="4"
                fill="#161815"
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
            </g>
          )}

          {/* Clean Evenly-Spaced X-Axis Time Labels */}
          {xTickIndices.map((idx) => {
            const pt = data[idx];
            if (!pt) return null;
            const isActive = idx === activePos;
            const anchor =
              idx === 0 && data.length > 1
                ? 'start'
                : idx === lastIdx && data.length > 1
                  ? 'end'
                  : 'middle';
            return (
              <text
                key={`xt-${pt.id ?? idx}`}
                x={getX(idx)}
                y={height - 10}
                textAnchor={anchor}
                className={`text-[10px] tabular-nums ${
                  isActive ? 'fill-[#161815] font-bold' : 'fill-[#8A867C] font-medium'
                }`}
              >
                {pt.waktu}
              </text>
            );
          })}
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-2.5 text-[11px] text-[#8A867C]">
          <span>Arahkan kursor atau klik grafik untuk memeriksa titik waktu.</span>
          {showVentMarkers && ventMarkers.length > 0 && (
            <span className="font-medium text-[#4B6478]">
              Garis putus vertikal = log aksi Wadah B
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
