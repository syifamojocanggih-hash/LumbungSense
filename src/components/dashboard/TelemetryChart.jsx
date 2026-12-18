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
  const [activeIdx, setActiveIdx] = useState(Math.max(0, data.length - 1));
  const [isHovering, setIsHovering] = useState(false);
  const [showOutdoor, setShowOutdoor] = useState(Boolean(keyOutdoor));
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const areaGradId = `area-${rawUid}`;

  const safeIdx = Math.min(Math.max(0, activeIdx), Math.max(0, data.length - 1));
  const width = 640;
  const height = 224;
  const padX = 44;
  const padTop = 28;
  const padBottom = 26;

  const getX = (idx) => {
    if (data.length <= 1) return width / 2;
    return padX + (idx / (data.length - 1)) * (width - 2 * padX);
  };

  const getY = (val) =>
    height -
    padBottom -
    ((val - minAxis) / Math.max(maxAxis - minAxis, 1)) * (height - padTop - padBottom);

  const coordsA = data.map((d, i) => ({ x: getX(i), y: getY(d[keyA]) }));
  const coordsB = data.map((d, i) => ({ x: getX(i), y: getY(d[keyB]) }));
  const coordsOut = keyOutdoor ? data.map((d, i) => ({ x: getX(i), y: getY(d[keyOutdoor]) })) : [];

  const pathA = buildSmoothCurvePath(coordsA, padTop - 4, height - padBottom);
  const pathB = buildSmoothCurvePath(coordsB, padTop - 4, height - padBottom);
  const pathOut = keyOutdoor ? buildSmoothCurvePath(coordsOut, padTop - 4, height - padBottom) : '';

  const areaB =
    coordsB.length > 0
      ? `${pathB} L ${coordsB[coordsB.length - 1].x} ${height - padBottom} L ${coordsB[0].x} ${height - padBottom} Z`
      : '';

  const thresholdY = threshold !== undefined ? getY(threshold) : null;
  const activePoint = data[safeIdx] ?? data[data.length - 1];
  const yTicks = [minAxis, Math.round((minAxis + maxAxis) / 2), maxAxis];

  const labelStride = data.length > 12 ? Math.ceil(data.length / 8) : 1;

  const activeX = getX(safeIdx);
  const tooltipW = 148;
  const tooltipX = Math.max(padX, Math.min(width - padX - tooltipW, activeX - tooltipW / 2));

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03),0_4px_12px_rgba(22,24,21,0.02)] sm:p-6">
      {/* Header + Single-row Legend Pills */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">{title}</h2>
            <span className="inline-flex items-center rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-semibold text-[#555852]">
              {badgeLabel}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#555852]">{subtitle}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C98E] bg-[#FFF9EE] px-2.5 py-1 text-[#9A630A]">
            <span className="h-2 w-2 rounded-full bg-[#C58315]" />
            <span>Wadah B</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-[#F5F2EB] px-2.5 py-1 text-[#343631]">
            <span className="h-2 w-2 rounded-full bg-[#161815]" />
            <span>Wadah A</span>
          </span>
          {keyOutdoor && (
            <button
              type="button"
              onClick={() => setShowOutdoor((prev) => !prev)}
              aria-pressed={showOutdoor}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 transition-all duration-150 active:scale-[0.97] ${
                showOutdoor
                  ? 'border-[#CBD5E1] bg-[#EEF3F7] text-[#27374D]'
                  : 'border-[#E5E0D5] bg-white text-[#8A867C] hover:border-[#D4CEC0] hover:text-[#555852]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  showOutdoor ? 'bg-[#526D82]' : 'bg-[#D4CEC0]'
                }`}
              />
              <span>BMKG Luar</span>
            </button>
          )}
        </div>
      </div>

      {/* Slim Single-line Readout Strip */}
      {activePoint && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE4] pb-2.5 text-xs">
          <span className="font-medium text-[#555852] tabular-nums">
            Pukul <span className="font-semibold text-[#161815]">{activePoint.waktu}</span> WIB
          </span>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#555852]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C58315]" />
              B:{' '}
              <strong className="font-bold text-[#9A630A]">
                {activePoint[keyB]}
                {unit}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#555852]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#161815]" />
              A:{' '}
              <strong className="font-bold text-[#161815]">
                {activePoint[keyA]}
                {unit}
              </strong>
            </span>
            {keyOutdoor && showOutdoor && (
              <span className="inline-flex items-center gap-1.5 text-[#555852]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#526D82]" />
                BMKG:{' '}
                <strong className="font-bold text-[#27374D]">
                  {activePoint[keyOutdoor]}
                  {unit}
                </strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* SVG Chart */}
      <div className="mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible select-none"
          role="img"
          aria-label={title}
          onMouseLeave={() => setIsHovering(false)}
        >
          <defs>
            <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C58315" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#F5F2EB" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle Horizontal Gridlines */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#EFECE4" strokeWidth="1" />
                <text
                  x={padX - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#8A867C] text-[10px] font-medium tabular-nums"
                >
                  {tick}
                  {unit}
                </text>
              </g>
            );
          })}

          {/* Ambang RH Zone & Line */}
          {thresholdY !== null && (
            <g>
              <rect
                x={padX}
                y={padTop - 4}
                width={width - 2 * padX}
                height={Math.max(0, thresholdY - (padTop - 4))}
                fill="#C05621"
                fillOpacity="0.05"
              />
              <line
                x1={padX}
                y1={thresholdY}
                x2={width - padX}
                y2={thresholdY}
                stroke="#C05621"
                strokeWidth="1.25"
                strokeDasharray="4 4"
                strokeOpacity="0.75"
              />
              <text
                x={width - padX}
                y={thresholdY - 6}
                textAnchor="end"
                className="fill-[#C05621] text-[10px] font-semibold tabular-nums"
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
              strokeWidth="1.75"
              strokeDasharray="4 4"
              opacity="0.7"
            />
          )}

          {/* Wadah A Curve */}
          <path d={pathA} fill="none" stroke="#161815" strokeWidth="2.1" strokeLinecap="round" strokeOpacity="0.78" />

          {/* Wadah B Area & Smooth Curve */}
          <path d={areaB} fill={`url(#${areaGradId})`} />
          <path d={pathB} fill="none" stroke="#C58315" strokeWidth="2.75" strokeLinecap="round" />

          {/* Vertical Active Cursor Line */}
          {data.length > 0 && (
            <line
              x1={activeX}
              y1={padTop - 4}
              x2={activeX}
              y2={height - padBottom}
              stroke="#8A867C"
              strokeOpacity="0.45"
              strokeDasharray="3 3"
            />
          )}

          {/* Interactive Data Points + Ventilation Action Markers */}
          {data.map((d, i) => {
            const cx = getX(i);
            const cyB = coordsB[i].y;
            const cyA = coordsA[i].y;
            const isActive = i === safeIdx;
            const showLabel = i % labelStride === 0 || i === data.length - 1 || isActive;

            return (
              <g
                key={`${d.id ?? i}-${d.waktu}`}
                className="cursor-pointer"
                onMouseEnter={() => {
                  setActiveIdx(i);
                  setIsHovering(true);
                }}
                onClick={() => setActiveIdx(i)}
              >
                <rect
                  x={cx - 22}
                  y={padTop - 8}
                  width={44}
                  height={height - padTop}
                  fill="transparent"
                />

                {/* Penanda aksi buka/tutup Wadah B dari sheet aksi */}
                {showVentMarkers && d.aksiB && (
                  <g transform={`translate(${cx}, ${padTop - 12})`}>
                    <rect
                      x="-21"
                      y="-9"
                      width="42"
                      height="16"
                      rx="8"
                      fill={d.aksiB === 'Buka' ? '#C58315' : '#161815'}
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      className="fill-white text-[8.5px] font-semibold"
                    >
                      B:{d.aksiB}
                    </text>
                  </g>
                )}

                <circle
                  cx={cx}
                  cy={cyA}
                  r={isActive ? 4.5 : 2.75}
                  fill="#161815"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyB}
                  r={isActive ? 5.5 : 3.25}
                  fill="#C58315"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />

                {showLabel && (
                  <text
                    x={cx}
                    y={height - 5}
                    textAnchor="middle"
                    className={`text-[10px] tabular-nums ${
                      isActive ? 'fill-[#161815] font-bold' : 'fill-[#8A867C] font-medium'
                    }`}
                  >
                    {d.waktu}
                  </text>
                )}
              </g>
            );
          })}

          {/* Floating Interactive Tooltip on Hover */}
          {isHovering && activePoint && (
            <g transform={`translate(${tooltipX}, 4)`} className="pointer-events-none">
              <rect
                x="0"
                y="0"
                width={tooltipW}
                height="24"
                rx="12"
                fill="#161815"
                fillOpacity="0.94"
              />
              <text
                x={tooltipW / 2}
                y="15.5"
                textAnchor="middle"
                className="fill-white text-[10px] font-semibold tabular-nums"
              >
                {activePoint.waktu} · B {activePoint[keyB]}
                {unit} · A {activePoint[keyA]}
                {unit}
              </text>
            </g>
          )}
        </svg>
      </div>
    </article>
  );
}
