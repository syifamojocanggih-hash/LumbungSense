import { useMemo } from 'react';

export default function DecisionHeroBanner({
  latest,
  bmkg,
  rhAmbang,
  shouldOpenB,
  saranAlasan,
  onOpenPrediction,
  onOpenLog,
}) {
  const isDay = useMemo(() => {
    const wibHour = Number(
      new Date().toLocaleString('en-US', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    );
    return wibHour >= 6 && wibHour < 18;
  }, []);

  const isRain = Boolean(bmkg?.hujan);
  const kondisiLabel = bmkg?.kondisi || (isRain ? 'Hujan' : 'Cerah Berawan');
  const tempLuar =
    bmkg?.suhuLuar !== undefined && bmkg?.suhuLuar !== null && Number.isFinite(Number(bmkg.suhuLuar))
      ? Math.round(Number(bmkg.suhuLuar))
      : null;

  const rhB = Number(latest?.rhB ?? 0);
  const exceeds = rhB > rhAmbang;
  const clampedRh = Math.max(0, Math.min(100, rhB));
  const clampedThresh = Math.max(5, Math.min(95, Number(rhAmbang) || 70));

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clampedRh / 100) * circumference;
  const thresholdAngle = (clampedThresh / 100) * 360;

  const theme = shouldOpenB
    ? {
        bg: 'linear-gradient(135deg, #FFFBF2 0%, #FDF1D8 56%, #F6E2BA 100%)',
        border: 'border-[#EBD2A3]',
        hill1: '#E6CFA2',
        hill2: '#DEC08A',
        ring: '#C58315',
        track: '#EADCC1',
        accentText: 'text-[#B5750D]',
        pillBg: 'bg-[#C58315] text-white',
        primaryBtn: 'bg-[#161815] text-white hover:bg-[#B5750D]',
      }
    : isRain || exceeds
      ? {
          bg: isDay
            ? 'linear-gradient(135deg, #FAF6F1 0%, #F2E8DD 56%, #E4DDD4 100%)'
            : 'linear-gradient(135deg, #ECEFF3 0%, #DFE5EC 58%, #D3DCE6 100%)',
          border: 'border-[#E2D6C8]',
          hill1: isDay ? '#D9CFC3' : '#C2CDD9',
          hill2: isDay ? '#CEC1B2' : '#B1BFCD',
          ring: '#B24614',
          track: '#E1D6CB',
          accentText: 'text-[#B24614]',
          pillBg: 'bg-[#B24614] text-white',
          primaryBtn: 'bg-[#161815] text-white hover:bg-[#B24614]',
        }
      : {
          bg: isDay
            ? 'linear-gradient(135deg, #F6FAF6 0%, #EAF3EB 56%, #DCEADB 100%)'
            : 'linear-gradient(135deg, #EEF1F5 0%, #E2E7EE 56%, #D6DEE7 100%)',
          border: 'border-[#CFE0CE]',
          hill1: isDay ? '#C9DEC7' : '#C2CDD9',
          hill2: isDay ? '#B8D2B6' : '#B0BECD',
          ring: '#157347',
          track: '#D4E4D3',
          accentText: 'text-[#157347]',
          pillBg: 'bg-[#157347] text-white',
          primaryBtn: 'bg-[#161815] text-white hover:bg-[#157347]',
        };

  return (
    <section
      aria-label="Keputusan saat ini"
      className={`relative overflow-hidden rounded-2xl border px-5 py-5 shadow-[0_2px_12px_rgba(22,24,21,0.05)] sm:px-7 sm:py-6 ${theme.border}`}
      style={{ background: theme.bg }}
    >
      <style>{`
        @keyframes lsGlassCloudFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2.5px); }
        }
        @keyframes lsRainDrop {
          0% { transform: translateY(0px); opacity: 0.78; }
          100% { transform: translateY(14px); opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ls-sky-anim { animation: none !important; }
        }
      `}</style>

      {/* Original LumbungSense Abstract Motif: Terasering Contour & Ridge Silo Lines */}
      <svg
        aria-hidden="true"
        viewBox="0 0 900 220"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Subtle top-right terraced contour arcs (airflow / sawah terasering) */}
        <g fill="none" stroke={theme.hill2} strokeOpacity="0.34" strokeWidth="1.2">
          <path d="M520,220 C560,120 670,40 900,16" />
          <path d="M585,220 C622,135 718,68 900,48" />
          <path d="M650,220 C684,152 764,98 900,82" />
          <path d="M718,220 C746,168 810,130 900,118" />
        </g>

        {/* Minimal geometric granary (lumbung) planes tucked at bottom */}
        <polygon points="0,220 0,186 210,152 385,220" fill={theme.hill1} fillOpacity="0.26" />
        <polygon points="150,220 340,174 540,220" fill={theme.hill2} fillOpacity="0.18" />
        <polygon points="620,220 790,148 900,186 900,220" fill={theme.hill1} fillOpacity="0.22" />

        {/* Delicate stylized rice-grain chevron motif (left bottom accent) */}
        <g fill={theme.hill2} fillOpacity="0.28">
          <ellipse cx="48" cy="196" rx="13" ry="4.5" transform="rotate(-24 48 196)" />
          <ellipse cx="76" cy="204" rx="11" ry="4" transform="rotate(18 76 204)" />
          <ellipse cx="104" cy="194" rx="12" ry="4" transform="rotate(-20 104 194)" />
        </g>

        {/* Crisp fine baseline airflow hairline */}
        <path
          d="M0,192 L240,162 L490,206 L740,158 L900,182"
          fill="none"
          stroke={theme.hill2}
          strokeOpacity="0.32"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
      </svg>

      {/* Main Content Row */}
      <div className="relative z-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
        {/* Left Group: Circular Ring Gauge + Decision Info */}
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
          <div className="relative flex h-24 w-24 shrink-0 items-center justify-center select-none sm:h-28 sm:w-28">
            <svg className="h-full w-full" viewBox="0 0 100 100" aria-hidden="true">
              <g transform="rotate(-90 50 50)">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="rgba(255,255,255,0.72)"
                  stroke={theme.track}
                  strokeWidth="7.5"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={theme.ring}
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
                <line
                  x1={50 + radius - 5.5}
                  y1="50"
                  x2={50 + radius + 5.5}
                  y2="50"
                  stroke="#161815"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  transform={`rotate(${thresholdAngle} 50 50)`}
                />
              </g>
            </svg>
            <div className="absolute text-center">
              <span className="block text-xl leading-none font-extrabold tracking-tight text-[#161815] tabular-nums sm:text-2xl">
                {rhB}
                <span className="text-xs font-bold">%</span>
              </span>
              <span className="mt-1 block text-[10px] font-semibold text-[#555852] tabular-nums">
                Batas {rhAmbang}%
              </span>
            </div>
          </div>

          <div className="min-w-0 space-y-2.5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${theme.pillBg}`}>
                  Keputusan Saat Ini
                </span>
                {bmkg?.locationLabel && (
                  <span className="text-[11px] font-semibold text-[#555852]">
                    {bmkg.locationLabel.split(',')[0]}
                  </span>
                )}
              </div>
              <h2 className="text-2xl leading-tight font-extrabold tracking-tight text-[#161815] sm:text-3xl">
                <span>{shouldOpenB ? 'Buka' : 'Tutup'} </span>
                <span className={theme.accentText}>Wadah B</span>
              </h2>
              <p className="max-w-lg text-xs leading-relaxed font-medium text-[#343631] sm:text-sm">
                {saranAlasan}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={onOpenPrediction}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors ${theme.primaryBtn}`}
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 17 9 11 13 15 21 7" />
                </svg>
                <span>Prediksi &amp; Data</span>
              </button>
              <button
                type="button"
                onClick={onOpenLog}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D4CEC0] bg-white/95 px-4 text-xs font-semibold text-[#161815] transition-colors hover:border-[#161815] hover:bg-white"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span>Catat aksi</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Frosted-Glass Weather Widget (Vertically Centered) */}
        {bmkg && (
          <div className="flex shrink-0 flex-row items-center gap-3 self-start sm:flex-col sm:items-center sm:gap-1 sm:self-center">
            <svg
              viewBox="0 0 120 82"
              className="h-14 w-20 select-none sm:h-[76px] sm:w-[112px]"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="lsSunOrb" cx="42%" cy="38%" r="62%">
                  <stop offset="0%" stopColor="#FFE14D" />
                  <stop offset="48%" stopColor="#FF9E00" />
                  <stop offset="100%" stopColor="#F05A00" />
                </radialGradient>
                <radialGradient id="lsMoonOrb" cx="40%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="65%" stopColor="#CBD5E1" />
                  <stop offset="100%" stopColor="#64748B" />
                </radialGradient>
                <linearGradient id="lsGlassCloud" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#465A69" stopOpacity="0.80" />
                  <stop offset="100%" stopColor="#26333D" stopOpacity="0.88" />
                </linearGradient>
              </defs>

              {/* Glowing Sun / Moon behind translucent cloud */}
              {isDay ? (
                <circle cx="76" cy="30" r="24" fill="url(#lsSunOrb)" />
              ) : (
                <circle cx="76" cy="30" r="22" fill="url(#lsMoonOrb)" />
              )}

              {/* Frosted Glass Cloud with crisp rim */}
              <g className="ls-sky-anim" style={{ animation: 'lsGlassCloudFloat 7s ease-in-out infinite' }}>
                <path
                  d="M28 65 H78 A18 18 0 0 0 80 29.5 A24 24 0 0 0 34 26 A19.5 19.5 0 0 0 28 65 Z"
                  fill="url(#lsGlassCloud)"
                  stroke="#FFFFFF"
                  strokeOpacity="0.88"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Soft top rim gloss */}
                <path
                  d="M36 28 A22 22 0 0 1 73 26"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </g>

              {/* Subtle rain streaks when BMKG marks rain */}
              {isRain && (
                <g stroke="#3B5568" strokeWidth="2.1" strokeLinecap="round">
                  {[36, 51, 66].map((rx, idx) => (
                    <line
                      key={rx}
                      x1={rx}
                      y1={66}
                      x2={rx - 3}
                      y2={74}
                      className="ls-sky-anim"
                      style={{
                        animation: `lsRainDrop 1.3s linear ${idx * 0.28}s infinite`,
                      }}
                    />
                  ))}
                </g>
              )}
            </svg>

            <div className="text-left sm:text-center">
              <p className="text-base leading-tight font-extrabold tracking-tight text-[#161815] sm:text-lg">
                {kondisiLabel}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#555852] tabular-nums">
                {tempLuar !== null ? `Terasa ${tempLuar}°C` : 'BMKG aktif'}
                {bmkg.rhLuar !== undefined ? ` · RH ${bmkg.rhLuar}%` : ''}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
