import { useId, useState } from 'react';

function buildSmoothCurvePath(coords, minY, maxY) {
  if (!coords || coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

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

export default function TelemetryChart({
  title,
  subtitle,
  data,
  keyA,
  keyB,
  keyOutdoor,
  unit = '%',
  minAxis,
  maxAxis,
  threshold,
  showVentMarkers = false,
  badgeLabel = 'Data Simulasi',
}) {
  const [activeIdx, setActiveIdx] = useState(data.length - 1);
  const [showOutdoor, setShowOutdoor] = useState(Boolean(keyOutdoor));
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const areaGradId = `area-${rawUid}`;

  const width = 640;
  const height = 210;
  const padX = 42;
  const padY = 24;

  const getX = (idx) => {
    if (data.length <= 1) return width / 2;
    return padX + (idx / (data.length - 1)) * (width - 2 * padX);
  };

  const getY = (val) =>
    height - padY - ((val - minAxis) / Math.max(maxAxis - minAxis, 1)) * (height - 2 * padY);

  const coordsA = data.map((d, i) => ({ x: getX(i), y: getY(d[keyA]) }));
  const coordsB = data.map((d, i) => ({ x: getX(i), y: getY(d[keyB]) }));
  const coordsOut = keyOutdoor ? data.map((d, i) => ({ x: getX(i), y: getY(d[keyOutdoor]) })) : [];

  const pathA = buildSmoothCurvePath(coordsA, padY - 6, height - padY);
  const pathB = buildSmoothCurvePath(coordsB, padY - 6, height - padY);
  const pathOut = keyOutdoor ? buildSmoothCurvePath(coordsOut, padY - 6, height - padY) : '';

  const areaB =
    coordsB.length > 0
      ? `${pathB} L ${coordsB[coordsB.length - 1].x} ${height - padY} L ${coordsB[0].x} ${height - padY} Z`
      : '';

  const thresholdY = threshold !== undefined ? getY(threshold) : null;
  const activePoint = data[activeIdx] ?? data[data.length - 1];
  const yTicks = [minAxis, Math.round((minAxis + maxAxis) / 2), maxAxis];

  return (
    <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-[#161815]">{title}</h2>
            <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-bold text-[#555852]">
              {badgeLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#555852]">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 text-[#161815]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#161815]" /> Wadah B
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#C58315]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C58315]" /> Wadah A
          </span>
          {keyOutdoor && (
            <button
              type="button"
              onClick={() => setShowOutdoor((prev) => !prev)}
              aria-pressed={showOutdoor}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-colors ${
                showOutdoor
                  ? 'border-[#526D82] bg-[#EEF3F7] text-[#27374D]'
                  : 'border-[#E5E0D5] bg-white text-[#555852]'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[#526D82]" />
              <span>BMKG Luar</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Point Readout Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB]/70 px-4 py-2 text-xs">
        <span className="font-mono-tech font-bold text-[#161815]">
          Pukul {activePoint.waktu} WIB
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Wadah B:{' '}
            <strong className="font-mono-tech text-[#161815]">
              {activePoint[keyB]}
              {unit}
            </strong>
          </span>
          <span>
            Wadah A:{' '}
            <strong className="font-mono-tech text-[#C58315]">
              {activePoint[keyA]}
              {unit}
            </strong>
          </span>
          {keyOutdoor && showOutdoor && (
            <span>
              Luar BMKG:{' '}
              <strong className="font-mono-tech text-[#27374D]">
                {activePoint[keyOutdoor]}
                {unit}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* SVG Chart */}
      <div className="mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full overflow-visible"
          role="img"
          aria-label={title}
        >
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#161815" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#F5F2EB" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Y ticks */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="#E5E0D5"
                  strokeDasharray="3 3"
                />
                <text
                  x={padX - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#555852] text-[10px] font-semibold"
                >
                  {tick}
                  {unit}
                </text>
              </g>
            );
          })}

          {/* Ambang RH Horizontal */}
          {thresholdY !== null && (
            <g>
              <rect
                x={padX}
                y={padY - 4}
                width={width - 2 * padX}
                height={Math.max(0, thresholdY - (padY - 4))}
                fill="#C58315"
                fillOpacity="0.06"
              />
              <line
                x1={padX}
                y1={thresholdY}
                x2={width - padX}
                y2={thresholdY}
                stroke="#C58315"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={width - padX}
                y={thresholdY - 5}
                textAnchor="end"
                className="fill-[#C58315] text-[10px] font-bold"
              >
                Ambang {threshold}
                {unit}
              </text>
            </g>
          )}

          {/* Optional BMKG Outdoor Reference */}
          {keyOutdoor && showOutdoor && (
            <path
              d={pathOut}
              fill="none"
              stroke="#526D82"
              strokeWidth="2"
              strokeDasharray="4 4"
              opacity="0.8"
            />
          )}

          {/* Wadah A Curve */}
          <path d={pathA} fill="none" stroke="#C58315" strokeWidth="2.5" strokeLinecap="round" />

          {/* Wadah B Area & Main Curve */}
          <path d={areaB} fill={`url(#${areaGradId})`} />
          <path d={pathB} fill="none" stroke="#161815" strokeWidth="3" strokeLinecap="round" />

          {/* Vertical Active Cursor Line */}
          <line
            x1={getX(activeIdx)}
            y1={padY - 4}
            x2={getX(activeIdx)}
            y2={height - padY}
            stroke="#161815"
            strokeOpacity="0.25"
            strokeDasharray="3 3"
          />

          {/* Interactive Data Points + Ventilation Action Markers */}
          {data.map((d, i) => {
            const cx = getX(i);
            const cyB = coordsB[i].y;
            const cyA = coordsA[i].y;
            const isActive = i === activeIdx;

            return (
              <g key={`${d.id ?? i}-${d.waktu}`} className="cursor-pointer" onClick={() => setActiveIdx(i)}>
                <rect
                  x={cx - 22}
                  y={padY - 8}
                  width={44}
                  height={height - padY}
                  fill="transparent"
                />

                {/* Penanda aksi buka/tutup Wadah B dari sheet aksi */}
                {showVentMarkers && d.aksiB && (
                  <g transform={`translate(${cx}, ${padY - 12})`}>
                    <rect
                      x="-20"
                      y="-10"
                      width="40"
                      height="16"
                      rx="8"
                      fill={d.aksiB === 'Buka' ? '#161815' : '#526D82'}
                    />
                    <text
                      x="0"
                      y="1"
                      textAnchor="middle"
                      className="fill-white text-[9px] font-bold"
                    >
                      B:{d.aksiB}
                    </text>
                  </g>
                )}

                <circle
                  cx={cx}
                  cy={cyA}
                  r={isActive ? 5 : 3}
                  fill="#C58315"
                  stroke="#fff"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyB}
                  r={isActive ? 6 : 3.5}
                  fill="#161815"
                  stroke="#fff"
                  strokeWidth="2"
                />

                <text
                  x={cx}
                  y={height - 4}
                  textAnchor="middle"
                  className={`text-[10px] ${
                    isActive ? 'fill-[#161815] font-extrabold' : 'fill-[#555852] font-medium'
                  }`}
                >
                  {d.waktu}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </article>
  );
}
