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
      <section className="rounded-3xl border border-[#E5E0D5] bg-white p-8 shadow-xs">
        <span className="inline-block rounded-full bg-[#FFF9EE] px-3 py-1 text-[11px] font-bold text-[#C58315]">
          Analisis Data · Simulasi (Replay)
        </span>
        <h1 className="mt-2 text-xl font-black text-[#161815]">
          Data Belum Cukup untuk Evaluasi Model
        </h1>
        <p className="mt-1 text-sm text-[#555852]">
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
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#C58315]/40 bg-[#FFF9EE] p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div>
          <span className="inline-block rounded-full bg-[#C58315] px-3 py-0.5 text-[11px] font-extrabold text-white">
            Analisis Data · Simulasi (Replay)
          </span>
          <h1 className="mt-2 text-xl font-black text-[#161815]">
            Prediksi &amp; Evaluasi Model AI (Wadah B)
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#555852] sm:text-sm">
            Dilatih pada {replay.sampleEvaluated} titik data uji Wadah B via endpoint backend
            {backendEval?.olsParams
              ? ` (OLS slope ${backendEval.olsParams.slope}, intercept ${backendEval.olsParams.intercept}).`
              : '.'}
          </p>
        </div>

        <div className="shrink-0 rounded-2xl border border-[#E5E0D5] bg-white px-4 py-3 text-left sm:text-right">
          <p className="text-[11px] font-bold text-[#555852]">Proyeksi +60 Menit</p>
          <p className="font-mono-tech mt-0.5 text-2xl font-black text-[#161815]">
            {finalProj.rh}%
          </p>
          <p className={`text-[11px] font-bold ${willExceed ? 'text-[#C05621]' : 'text-emerald-700'}`}>
            {willExceed ? `Berpotensi > ambang ${rhAmbang}%` : `Aman di bawah ${rhAmbang}%`}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <article className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#161815]">
              Prediksi vs Aktual RH (Replay Data Uji)
            </h2>
            <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-bold text-[#555852]">
              Simulasi (Replay)
            </span>
          </div>
          <p className="mt-1 text-xs text-[#555852]">
            Membandingkan kurva RH aktual Wadah B dengan keluaran model Regresi Linear (OLS).
          </p>

          <div className="mt-4 rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-4">
            <svg viewBox="0 0 380 140" className="h-40 w-full" role="img" aria-label="Grafik prediksi vs aktual RH">
              <line x1="25" y1={getY(rhAmbang)} x2="355" y2={getY(rhAmbang)} stroke="#C58315" strokeDasharray="4 4" />
              <polyline fill="none" stroke="#161815" strokeWidth="2.8" points={actualCoords} />
              <polyline fill="none" stroke="#C58315" strokeWidth="2.4" strokeDasharray="5 4" points={predCoords} />
              {replay.replayPoints.map((pt, idx) => (
                <text
                  key={`${pt.waktu}-${idx}`}
                  x={30 + idx * stepX}
                  y="134"
                  textAnchor="middle"
                  className="fill-[#555852] text-[9px] font-semibold"
                >
                  {formatPointLabel(pt.waktu)}
                </text>
              ))}
            </svg>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-bold text-[#555852]">
              <span className="inline-flex items-center gap-1.5 text-[#161815]">
                <span className="h-2 w-4 rounded-full bg-[#161815]" /> Aktual
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#C58315]">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#C58315]" /> Prediksi OLS
              </span>
            </div>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs lg:col-span-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#161815]">
                Perbandingan Galat Model (MAE &amp; RMSE)
              </h2>
              <span className="rounded-full bg-[#F5F2EB] px-2.5 py-0.5 text-[10px] font-bold text-[#555852]">
                Analisis Data
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[340px] border-collapse text-left text-xs sm:text-sm">
                <thead className="border-b border-[#E5E0D5] text-[#555852]">
                  <tr>
                    <th className="py-2.5 pr-3 font-bold">Model</th>
                    <th className="py-2.5 pr-3 font-bold">MAE</th>
                    <th className="py-2.5 font-bold">RMSE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E0D5]">
                  {replay.models.map((m) => (
                    <tr key={m.name}>
                      <td className="py-3 pr-3 font-bold text-[#161815]">{m.name}</td>
                      <td className="font-mono-tech py-3 pr-3 font-bold">{m.mae}</td>
                      <td className="font-mono-tech py-3 font-bold text-[#C58315]">{m.rmse}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 border-t border-[#E5E0D5] pt-4">
            <p className="text-xs font-bold text-[#161815]">Proyeksi Bertahap 60 Menit ke Depan:</p>
            <div className="mt-2.5 grid grid-cols-5 gap-2 text-center">
              {replay.projection60m.map((p) => (
                <div key={p.label} className="rounded-xl bg-[#F5F2EB] p-2">
                  <p className="text-[10px] font-semibold text-[#555852]">{p.label}</p>
                  <p className="font-mono-tech mt-0.5 text-xs font-black text-[#161815]">{p.rh}%</p>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>

      <article className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-extrabold text-[#161815]">
              Simulasi Sensitivitas Parameter (What-If)
            </h2>
            <p className="text-xs text-[#555852]">
              Uji pengaruh perubahan ambang RH dan selisih Delta terhadap frekuensi saran BUKA pada
              dataset aktif (asumsi RH luar {refOutdoor}%).
            </p>
          </div>
          <span className="font-mono-tech rounded-full bg-[#161815] px-4 py-1.5 text-xs font-bold text-white">
            Saran BUKA: {triggerCount} dari {rows.length} slot ({triggerPct}%)
          </span>
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs font-bold">
              <label htmlFor="sim-ambang">Uji Ambang Batas RH</label>
              <span className="font-mono-tech">{simAmbang}%</span>
            </div>
            <input
              id="sim-ambang"
              type="range"
              min={60}
              max={80}
              value={simAmbang}
              onChange={(e) => setSimAmbang(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#161815]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold">
              <label htmlFor="sim-delta">Uji Selisih Minimum Delta</label>
              <span className="font-mono-tech">{simDelta}%</span>
            </div>
            <input
              id="sim-delta"
              type="range"
              min={1}
              max={12}
              value={simDelta}
              onChange={(e) => setSimDelta(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#161815]"
            />
          </div>
        </div>
      </article>
    </section>
  );
}
