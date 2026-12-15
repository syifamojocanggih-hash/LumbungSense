import { useState } from 'react';

const BMKG_OPTIONS = [
  { id: 'cerah', label: 'Cerah', desc: 'Udara luar kering (62%)', rhLuaran: 62, amanBuka: true },
  { id: 'mendung', label: 'Mendung', desc: 'Udara mulai lembap (76%)', rhLuaran: 76, amanBuka: false },
  { id: 'hujan', label: 'Hujan', desc: 'Udara luar basah (88%)', rhLuaran: 88, amanBuka: false },
];

const THRESHOLD_OPTIONS = [65, 68, 70];

export default function SimulatorSection() {
  const [rhWadahB, setRhWadahB] = useState(72);
  const [rhAmbang, setRhAmbang] = useState(68);
  const [cuacaId, setCuacaId] = useState('cerah');

  const cuaca = BMKG_OPTIONS.find((item) => item.id === cuacaId) ?? BMKG_OPTIONS[0];
  const selisihRh = rhWadahB - cuaca.rhLuaran;
  const melewatiAmbang = rhWadahB >= rhAmbang;
  const cukupKeringDiLuar = selisihRh >= 4 && cuaca.amanBuka;
  const ledMenyala = melewatiAmbang && cukupKeringDiLuar;

  let judulStatus = 'Biarkan Wadah Tertutup';
  let alasanKeputusan =
    'Kelembapan di dalam wadah masih aman di bawah batas yang ditentukan.';

  if (melewatiAmbang && !cuaca.amanBuka) {
    judulStatus = 'Tahan Bukaan Wadah';
    alasanKeputusan =
      'Wadah cukup lembap, tetapi cuaca BMKG sedang mendung atau hujan sehingga udara luar lebih basah.';
  } else if (melewatiAmbang && !cukupKeringDiLuar) {
    judulStatus = 'Tahan Bukaan Wadah';
    alasanKeputusan =
      'Selisih kelembapan dengan udara luar terlalu kecil untuk menurunkan kelembapan wadah.';
  } else if (ledMenyala) {
    judulStatus = 'Buka Wadah Sekarang';
    alasanKeputusan =
      'Kelembapan wadah melewati batas aman dan udara luar lebih kering. Lampu menyala memberi sinyal ventilasi.';
  }

  return (
    <div id="simulasi" className="scroll-mt-24 rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs sm:p-8">
      <div className="flex flex-col justify-between gap-2 border-b border-[#E5E0D5] pb-5 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
            Simulasi Interaktif
          </span>
          <h3 className="mt-1 text-xl font-black text-[#161815] sm:text-2xl">
            Coba Cara Kerja Lampu Indikator
          </h3>
        </div>
        <p className="text-xs text-[#555852]">
          Geser kelembapan dan pilih cuaca untuk melihat keputusan sistem.
        </p>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-center">
        {/* Panel Kontrol Kiri */}
        <div className="space-y-6 lg:col-span-7">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="rh-wadah-b" className="text-sm font-bold text-[#161815]">
                Kelembapan Dalam Wadah
              </label>
              <span className="text-2xl font-black text-[#161815]">{rhWadahB}%</span>
            </div>
            <input
              id="rh-wadah-b"
              type="range"
              min={50}
              max={90}
              value={rhWadahB}
              onChange={(e) => setRhWadahB(Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer accent-[#161815]"
            />
            <div className="mt-1.5 flex justify-between text-[11px] font-medium text-[#555852]">
              <span>50% (Kering)</span>
              <span>70%</span>
              <span>90% (Sangat Lembap)</span>
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-[#161815]">Batas Aman Kelembapan</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {THRESHOLD_OPTIONS.map((val) => {
                const active = rhAmbang === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRhAmbang(val)}
                    aria-pressed={active}
                    className={`min-h-[40px] rounded-full px-5 text-xs font-bold transition-colors ${
                      active
                        ? 'bg-[#161815] text-white'
                        : 'border border-[#E5E0D5] bg-[#F5F2EB] text-[#161815] hover:bg-[#EFECE4]'
                    }`}
                  >
                    Maksimal {val}%
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-[#161815]">Prakiraan Cuaca Sekitar (BMKG)</p>
            <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
              {BMKG_OPTIONS.map((opt) => {
                const active = cuacaId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCuacaId(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? 'border-[#161815] bg-[#161815] text-white shadow-xs'
                        : 'border-[#E5E0D5] bg-[#F5F2EB] text-[#161815] hover:border-[#161815]/40'
                    }`}
                  >
                    <p className="text-xs font-extrabold">{opt.label}</p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        active ? 'text-[#E5E0D5]' : 'text-[#555852]'
                      }`}
                    >
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Panel Hasil Visual Kanan */}
        <div
          className={`flex flex-col justify-between rounded-3xl border p-6 transition-colors lg:col-span-5 ${
            ledMenyala
              ? 'border-[#C58315] bg-[#FFF9EE]'
              : 'border-[#E5E0D5] bg-[#F5F2EB]'
          }`}
        >
          <div>
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${
                  ledMenyala
                    ? 'border-[#C58315] bg-[#C58315] text-white'
                    : 'border-[#D4CEC0] bg-white text-[#555852]'
                }`}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.5 1.5 2.4h4.6c.2-.9.8-1.8 1.5-2.4A6 6 0 0 0 12 3Z" />
                </svg>
              </span>
              <div>
                <p className="text-[11px] font-bold tracking-wider text-[#555852] uppercase">
                  {ledMenyala ? 'Lampu Indikator Menyala' : 'Lampu Indikator Padam'}
                </p>
                <p className="text-lg font-black text-[#161815]">{judulStatus}</p>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#343631]">{alasanKeputusan}</p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#E5E0D5] pt-4">
            <div className="rounded-2xl bg-white p-3">
              <p className="text-[11px] font-semibold text-[#555852]">Udara Luar</p>
              <p className="mt-0.5 text-base font-black text-[#161815]">{cuaca.rhLuaran}%</p>
            </div>
            <div className="rounded-2xl bg-white p-3">
              <p className="text-[11px] font-semibold text-[#555852]">Selisih Udara</p>
              <p className="mt-0.5 text-base font-black text-[#161815]">
                {selisihRh > 0 ? `+${selisihRh}%` : `${selisihRh}%`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
