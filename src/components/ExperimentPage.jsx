import SimulatorSection from './SimulatorSection';

const WADAH_A_POINTS = [
  'Dibuka dan ditutup mengikuti jadwal tetap selama pengujian.',
  'Tidak mengecek apakah udara luar sedang lembap atau hujan.',
  'Berperan sebagai pembanding dasar selama uji coba 1 jam.',
];

const WADAH_B_POINTS = [
  'Dibuka hanya saat lampu indikator menyala sesuai kondisi nyata.',
  'Mempertimbangkan prakiraan cuaca BMKG agar udara lembap tidak masuk.',
  'Seluruh pembacaan tercatat otomatis untuk dievaluasi kestabilannya.',
];

export default function ExperimentPage() {
  return (
    <section id="eksperimen" className="scroll-mt-24 space-y-8">
      <div className="max-w-2xl">
        <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
          Uji Coba 1 Jam (60 Sampel)
        </span>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-[#161815] sm:text-3xl">
          Perbandingan Dua Wadah &amp; Simulasi Kontrol
        </h2>
        <p className="mt-2 text-sm text-[#555852]">
          Dua wadah identik diuji bersamaan setiap 1 menit selama 1 jam untuk melihat perbedaan
          cara konvensional dan kendali cerdas LumbungSense.
        </p>
      </div>

      {/* Kartu Perbandingan Berdampingan (Menggantikan Tabel Kaku) */}
      <div className="grid gap-6 md:grid-cols-2">
        <article className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-black text-[#161815]">Wadah A (Kontrol)</h3>
            <span className="rounded-full bg-[#F5F2EB] px-3 py-1 text-xs font-bold text-[#555852]">
              Jadwal Tetap
            </span>
          </div>
          <ul className="mt-5 space-y-3">
            {WADAH_A_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm text-[#555852]">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#D4CEC0]"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-3xl border-2 border-[#161815] bg-white p-6 shadow-xs sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-black text-[#161815]">Wadah B (LumbungSense)</h3>
            <span className="rounded-full bg-[#161815] px-3 py-1 text-xs font-bold text-white">
              Berbasis Sensor &amp; BMKG
            </span>
          </div>
          <ul className="mt-5 space-y-3">
            {WADAH_B_POINTS.map((point) => (
              <li key={point} className="flex items-start gap-3 text-sm font-medium text-[#161815]">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#C58315]"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <SimulatorSection />
    </section>
  );
}
