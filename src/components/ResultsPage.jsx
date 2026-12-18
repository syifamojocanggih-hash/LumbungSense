export default function ResultsPage() {
  return (
    <section id="hasil" className="scroll-mt-24 space-y-6 pb-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
            Hasil Pengujian
          </span>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#161815] sm:text-3xl">
            Ringkasan Evaluasi 1 Jam
          </h2>
          <p className="mt-2 text-sm text-[#555852]">
            Grafik deret waktu dan tabel perbandingan Wadah A vs Wadah B akan ditampilkan di sini
            setelah pengambilan 60 sampel (1 jam) selesai dan lolos verifikasi kelengkapan minimal 90%.
          </p>
        </div>

        <span className="inline-flex w-fit items-center rounded-full border border-[#C58315]/40 bg-[#FFF9EE] px-4 py-1.5 text-xs font-bold text-[#C58315]">
          Status: Belum Ada Data Final
        </span>
      </div>

      <div className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs sm:p-8">
        <h3 className="text-base font-black text-[#161815]">
          Metrik yang Akan Dievaluasi Setelah Pengujian
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-4">
            <p className="text-sm font-extrabold text-[#161815]">Rata-rata RH</p>
            <p className="mt-1 text-xs text-[#555852]">
              Perbandingan kestabilan kelembapan relatif harian antara Wadah A dan Wadah B.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-4">
            <p className="text-sm font-extrabold text-[#161815]">Durasi di Atas Ambang</p>
            <p className="mt-1 text-xs text-[#555852]">
              Persentase waktu wadah berada melewati ambang batas aman selama 1 jam.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-4">
            <p className="text-sm font-extrabold text-[#161815]">Frekuensi Ventilasi</p>
            <p className="mt-1 text-xs text-[#555852]">
              Jumlah dan total durasi pembukaan wadah berdasarkan catatan aksi lapangan.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-4">
            <p className="text-sm font-extrabold text-[#161815]">Kelengkapan Data</p>
            <p className="mt-1 text-xs text-[#555852]">
              Persentase sampel valid terhadap total jadwal logging 1 jam (target minimal 90%).
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
