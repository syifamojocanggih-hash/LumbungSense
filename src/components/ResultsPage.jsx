const RESULT_CARDS = [
  {
    title: 'Rata-rata Kelembapan',
    desc: 'Membandingkan kestabilan kelembapan harian antara Wadah A dan Wadah B.',
  },
  {
    title: 'Puncak Kelembapan',
    desc: 'Melihat angka kelembapan tertinggi yang terjadi selama 48 jam pengujian.',
  },
  {
    title: 'Durasi Zona Lembap',
    desc: 'Total waktu wadah berada di atas batas aman yang berisiko memicu jamur.',
  },
  {
    title: 'Kelengkapan Data',
    desc: 'Target minimal 90% pembacaan valid selama pemantauan berlangsung.',
  },
];

export default function ResultsPage() {
  return (
    <section id="hasil" className="scroll-mt-24 space-y-6 pb-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
            Hasil Pengujian
          </span>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-[#161815] sm:text-3xl">
            Ringkasan Evaluasi 48 Jam
          </h2>
          <p className="mt-2 text-sm text-[#555852]">
            Grafik dan angka perbandingan akhir akan ditampilkan setelah pengujian 48 jam selesai.
          </p>
        </div>

        <span className="inline-flex w-fit items-center rounded-full border border-[#C58315]/40 bg-[#FFF9EE] px-4 py-1.5 text-xs font-bold text-[#C58315]">
          Status: Menunggu Data 48 Jam
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Visual Ilustrasi Grafik */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs lg:col-span-6">
          <div>
            <h3 className="text-base font-black text-[#161815]">
              Kurva Kelembapan Wadah A vs Wadah B
            </h3>
            <p className="mt-1 text-xs text-[#555852]">
              Ilustrasi area grafik perbandingan selama 48 jam pemantauan.
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-5">
            <svg
              viewBox="0 0 400 130"
              className="h-36 w-full"
              role="img"
              aria-label="Ilustrasi kerangka grafik perbandingan kelembapan"
            >
              <line x1="0" y1="35" x2="400" y2="35" stroke="#D4CEC0" strokeDasharray="4 4" />
              <line x1="0" y1="80" x2="400" y2="80" stroke="#E5E0D5" />
              <path
                d="M 10 92 Q 70 40, 140 62 T 270 48 T 390 74"
                fill="none"
                stroke="#9A9B95"
                strokeWidth="2.5"
                strokeDasharray="5 5"
              />
              <path
                d="M 10 88 Q 80 72, 150 76 T 280 68 T 390 70"
                fill="none"
                stroke="#C58315"
                strokeWidth="3"
              />
            </svg>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#555852]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-full bg-[#C58315]" /> Target Wadah B (Stabil)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[#9A9B95]" /> Pembanding
                Wadah A
              </span>
            </div>
          </div>
        </div>

        {/* 4 Kartu Indikator Evaluasi */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
          {RESULT_CARDS.map((card) => (
            <div
              key={card.title}
              className="flex flex-col justify-between rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-xs"
            >
              <div>
                <h3 className="text-sm font-extrabold text-[#161815]">{card.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#555852]">{card.desc}</p>
              </div>
              <p className="mt-4 text-xs font-bold text-[#C58315]">Menunggu hasil 48 jam</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
