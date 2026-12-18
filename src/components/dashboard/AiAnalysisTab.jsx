import { useEffect, useState } from 'react';
import { apiClient } from '../../utils/apiClient';
import { computeModelReplay } from '../../utils/telemetryParser';

export default function AiAnalysisTab({ rows, rhAmbang, deltaMin, outdoorRh }) {
  const [simAmbang, setSimAmbang] = useState(rhAmbang);
  const [simDelta, setSimDelta] = useState(deltaMin);
  const [backendEval, setBackendEval] = useState(null);
  const [evalError, setEvalError] = useState('');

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
      <section className="rounded-2xl border border-[#E5E0D5] bg-white p-8 shadow-[0_1px_3px_rgba(22,24,21,0.03)]">
        <span className="inline-flex items-center rounded-full border border-[#E8C98E] bg-[#FFF9EE] px-3 py-1 text-[11px] font-semibold text-[#9A630A]">
          Analisis Data · Simulasi (Replay)
        </span>
        <h1 className="mt-3 text-xl font-bold tracking-tight text-[#161815]">
          Data Belum Cukup untuk Evaluasi Model
        </h1>
        <p className="mt-1.5 text-sm text-[#555852]">
          {evalError || 'Diperlukan minimal 4 baris pembacaan sensor untuk evaluasi MAE/RMSE.'}
        </p>
      </section>
    );
  }

  const finalProj = replay.projection60m[replay.projection60m.length - 1];
  const willExceed = finalProj.rh > rhAmbang;

  const minY = Math.min(55, ...replay.replayPoints.map((p) => Math.floor(Math.min(p.aktual, p.prediksi) - 2)));
  const maxY = Math.max(80, ...replay.replayPoints.map((p) => Math.ceil(Math.max(p.aktual, p.prediksi) + 2)));
  const getY = (val) => 130 - ((val - minY) / Math.max(maxY - minY, 1)) * 100 - 15;
  const stepX = 320 / Math.max(replay.replayPoints.length - 1, 1);

  const actualCoords = replay.replayPoints
    .map((p, i) => `${(30 + i * stepX).toFixed(1)},${getY(p.aktual).toFixed(1)}`)
    .join(' ');
  const predCoords = replay.replayPoints
    .map((p, i) => `${(30 + i * stepX).toFixed(1)},${getY(p.prediksi).toFixed(1)}`)
    .join(' ');

  const formatPointLabel = (raw) => {
    const m = String(raw).match(/(\d{2}:\d{2})/);
    return m ? m[1] : String(raw).slice(0, 6);
  };

  return (
    <section aria-label="Prediksi dan evaluasi model AI" className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_3px_rgba(22,24,21,0.03)] sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C98E] bg-[#FFF9EE] px-3 py-1 text-[11px] font-semibold text-[#9A630A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C58315]" />
            Analisis Data · Simulasi (Replay)
          </span>
          <h1 className="text-xl font-bold tracking-tight text-[#161815]">
            Prediksi &amp; Evaluasi Model AI (Wadah B)
          </h1>
          <p className="text-xs leading-relaxed text-[#555852] sm:text-sm">
            Dilatih pada {replay.sampleEvaluated} titik data uji Wadah B via endpoint backend
            {backendEval?.olsParams
              ? ` (OLS slope ${backendEval.olsParams.slope}, intercept ${backendEval.olsParams.intercept}).`
              : '.'}
          </p>
        </div>

        <div className="shrink-0 rounded-2xl border border-[#E5E0D5] bg-[#FBF9F5] px-5 py-3.5 text-left sm:text-right">
          <p className="text-[11px] font-semibold text-[#555852]">Proyeksi +60 Menit</p>
          <p className="mt-0.5 text-2xl font-bold tracking-tight text-[#161815] tabular-nums">
            {finalProj.rh}%
          </p>
          <p
            className={`mt-0.5 text-[11px] font-semibold ${
              willExceed ? 'text-[#C05621]' : 'text-emerald-700'
            }`}
          >
            {willExceed ? `Berpotensi > ambang ${rhAmbang}%` : `Aman di bawah ${rhAmbang}%`}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <article className="rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)] lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
              Prediksi vs Aktual RH (Replay Data Uji)
            </h2>
            <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-semibold text-[#555852]">
              Simulasi (Replay)
            </span>
          </div>
          <p className="mt-1 text-xs text-[#555852]">
            Membandingkan kurva RH aktual Wadah B dengan keluaran model Regresi Linear (OLS).
          </p>

          <div className="mt-4 rounded-xl border border-[#EFECE4] bg-[#FBF9F5] p-4">
            <svg viewBox="0 0 380 140" className="h-44 w-full" role="img" aria-label="Grafik prediksi vs aktual RH">
              <line x1="25" y1={getY(rhAmbang)} x2="355" y2={getY(rhAmbang)} stroke="#C05621" strokeDasharray="4 4" strokeOpacity="0.7" />
              <polyline fill="none" stroke="#161815" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={actualCoords} />
              <polyline fill="none" stroke="#C58315" strokeWidth="2.2" strokeDasharray="5 4" strokeLinecap="round" points={predCoords} />
              {replay.replayPoints.map((pt, idx) => (
                <text
                  key={`${pt.waktu}-${idx}`}
                  x={30 + idx * stepX}
                  y="134"
                  textAnchor="middle"
                  className="fill-[#8A867C] text-[9px] font-medium tabular-nums"
                >
                  {formatPointLabel(pt.waktu)}
                </text>
              ))}
            </svg>
            <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#E5E0D5] pt-2.5 text-[11px] font-semibold text-[#555852]">
              <span className="inline-flex items-center gap-1.5 text-[#161815]">
                <span className="h-2 w-4 rounded-full bg-[#161815]" /> Aktual
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#9A630A]">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#C58315]" /> Prediksi OLS
              </span>
            </div>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-[#E5E0D5] bg-white p-6 shadow-[0_1px_3px_rgba(22,24,21,0.03)] lg:col-span-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
                Perbandingan Galat Model (MAE &amp; RMSE)
              </h2>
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
                  <p className="text-[10px] font-medium text-[#555852]">{p.label}</p>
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
            <h2 className="text-[15px] font-bold tracking-tight text-[#161815]">
              Simulasi Sensitivitas Parameter (What-If)
            </h2>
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
