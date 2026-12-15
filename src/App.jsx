import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import ArchitectureSection from './components/ArchitectureSection';
import SimulatorSection from './components/SimulatorSection';
import { CHECKPOINTS, COMPARISON_ROWS, SHIFT_SCHEDULE } from './data/lumbungData';

const THREE_PILLARS = [
  {
    num: '1. Kalibrasi & Sensor Ganda',
    desc: 'Dua sensor DHT22 ditempatkan simetris pada Wadah A dan Wadah B setelah kalibrasi silang 30 menit agar titik nol setara.',
    cta: 'Lihat Desain Eksperimen',
    href: '#eksperimen',
    tag: '2x DHT22',
  },
  {
    num: '2. Integrasi Cuaca BMKG',
    desc: 'Google Apps Script menarik prakiraan wilayah adm4 setiap 3 jam ke sheet bmkg sebelum LED memberi sinyal buka wadah.',
    cta: 'Lihat Arsitektur Cloud',
    href: '#arsitektur',
    tag: 'API adm4',
  },
  {
    num: '3. Evaluasi Model & Baseline',
    desc: 'Dataset 48 jam dibersihkan hingga sampel valid >= 90%, lalu dihitung galat MAE dan RMSE terhadap metode naif.',
    cta: 'Coba Simulasi Kontrol',
    href: '#simulasi',
    tag: 'MAE / RMSE',
  },
];

export default function App() {
  return (
    <div className="flex min-h-screen flex-col bg-[#DDE6ED] font-sans text-[#27374D] antialiased">
      <Navbar />

      <HeroSection />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-20 px-4 py-10 sm:px-6 lg:px-8">

        {/* METRICS & SPEC BAR (gaya JagaRuang) */}
        <section
          aria-label="Ringkasan parameter eksperimen"
          className="rounded-3xl border border-[#9DB2BF]/50 bg-white p-6 shadow-xs sm:p-8"
        >
          <div className="grid grid-cols-2 gap-6 divide-y divide-[#9DB2BF]/30 text-center md:grid-cols-4 md:divide-x md:divide-y-0">
            <div className="p-2">
              <p className="text-3xl font-black text-[#27374D] sm:text-4xl">48 Jam</p>
              <p className="mt-1 text-xs font-semibold text-[#526D82] sm:text-sm">Logging Nonstop</p>
            </div>
            <div className="p-2 pt-4 md:pt-2">
              <p className="text-3xl font-black text-[#27374D] sm:text-4xl">2x DHT22</p>
              <p className="mt-1 text-xs font-semibold text-[#526D82] sm:text-sm">
                Sensor Terkalibrasi
              </p>
            </div>
            <div className="p-2 pt-4 md:pt-2">
              <p className="text-3xl font-black text-[#27374D] sm:text-4xl">3 Jam</p>
              <p className="mt-1 text-xs font-semibold text-[#526D82] sm:text-sm">
                Trigger Cuaca BMKG
              </p>
            </div>
            <div className="p-2 pt-4 md:pt-2">
              <p className="text-3xl font-black text-emerald-600 sm:text-4xl">&gt;= 90%</p>
              <p className="mt-1 text-xs font-semibold text-[#526D82] sm:text-sm">
                Target Sampel Valid
              </p>
            </div>
          </div>
        </section>

        {/* TIGA PILAR UTAMA (gaya JagaRuang) */}
        <section id="tiga-pilar" className="scroll-mt-24 space-y-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <span className="text-xs font-bold tracking-wider text-[#526D82] uppercase">
              Pendekatan Sistem
            </span>
            <h2 className="text-2xl font-black text-[#27374D] sm:text-3xl">
              Tiga Pilar LumbungSense
            </h2>
            <p className="text-sm text-[#526D82]">
              Sinergi perangkat keras terkalibrasi, integrasi prakiraan cuaca BMKG, dan evaluasi
              dataset 48 jam.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            {THREE_PILLARS.map((pillar) => (
              <div
                key={pillar.num}
                className="group flex flex-col justify-between rounded-3xl border border-[#9DB2BF]/50 bg-white p-7 shadow-xs transition-all hover:border-[#526D82] hover:shadow-md"
              >
                <div className="space-y-4">
                  <div className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#9DB2BF]/60 bg-[#DDE6ED] px-3.5 text-xs font-extrabold text-[#27374D] transition-colors group-hover:bg-[#526D82] group-hover:text-white">
                    {pillar.tag}
                  </div>
                  <h3 className="text-lg font-bold text-[#27374D]">{pillar.num}</h3>
                  <p className="text-xs leading-relaxed text-[#526D82]">{pillar.desc}</p>
                </div>
                <div className="pt-6">
                  <a
                    href={pillar.href}
                    className="block w-full rounded-full bg-[#526D82] py-2.5 text-center text-xs font-bold text-white transition-colors hover:bg-[#27374D]"
                  >
                    {pillar.cta}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* PERBANDINGAN WADAH A VS WADAH B */}
        <section id="eksperimen" className="scroll-mt-24 space-y-6">
          <div className="max-w-2xl">
            <span className="text-xs font-bold tracking-wider text-[#526D82] uppercase">
              Desain Eksperimen
            </span>
            <h2 className="mt-1 text-2xl font-black text-[#27374D] sm:text-3xl">
              Komparasi Dua Wadah Identik Selama 48 Jam
            </h2>
            <p className="mt-2 text-sm text-[#526D82]">
              Kedua wadah memiliki volume, bentuk, bahan, dan isi komoditas yang sama untuk
              menguji efektivitas kendali mikro-iklim berbasis AIoT.
            </p>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-[#9DB2BF]/50 bg-white shadow-xs">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead className="border-b border-[#9DB2BF]/40 bg-[#DDE6ED]/40 text-[#27374D]">
                <tr>
                  <th className="px-5 py-4 text-xs font-extrabold tracking-wider uppercase">
                    Aspek Pembanding
                  </th>
                  <th className="px-5 py-4 text-xs font-extrabold tracking-wider uppercase">
                    Wadah A (Kontrol)
                  </th>
                  <th className="px-5 py-4 text-xs font-extrabold tracking-wider uppercase">
                    Wadah B (Perlakuan AIoT)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#9DB2BF]/30">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.aspek}>
                    <th scope="row" className="px-5 py-4 font-bold text-[#27374D]">
                      {row.aspek}
                    </th>
                    <td className="px-5 py-4 text-[#526D82]">{row.wadahA}</td>
                    <td className="px-5 py-4 font-medium text-[#27374D]">{row.wadahB}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <ArchitectureSection />

        <SimulatorSection />

        {/* PROTOKOL JAGA 48 JAM & CHECKPOINT */}
        <section id="protokol" className="scroll-mt-24 space-y-10 pb-8">
          <div className="space-y-4">
            <div>
              <span className="text-xs font-bold tracking-wider text-[#526D82] uppercase">
                Operasional Tim
              </span>
              <h2 className="mt-1 text-2xl font-black text-[#27374D] sm:text-3xl">
                Protokol Jaga 48 Jam &amp; Checkpoint
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#526D82]">
                Tiga shift berdurasi 8 jam dirotasi antar anggota tim agar setiap aksi buka-tutup dan
                kesehatan perangkat terpantau penuh.
              </p>
            </div>

            <div className="overflow-x-auto rounded-3xl border border-[#9DB2BF]/50 bg-white shadow-xs">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead className="border-b border-[#9DB2BF]/40 bg-[#DDE6ED]/40 text-[#27374D]">
                  <tr>
                    <th className="px-5 py-3.5 text-xs font-extrabold uppercase">Shift (8 Jam)</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold uppercase">Hari ke-1</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold uppercase">Hari ke-2</th>
                    <th className="px-5 py-3.5 text-xs font-extrabold uppercase">
                      Tugas Wajib Petugas Jaga
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#9DB2BF]/30">
                  {SHIFT_SCHEDULE.map((item) => (
                    <tr key={item.shift}>
                      <td className="font-mono-tech px-5 py-3.5 font-bold text-[#27374D]">
                        {item.shift}
                      </td>
                      <td className="px-5 py-3.5 font-semibold">{item.hari1}</td>
                      <td className="px-5 py-3.5 font-semibold">{item.hari2}</td>
                      <td className="px-5 py-3.5 text-[#526D82]">{item.tugas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CHECKPOINTS.map((cp) => (
              <div
                key={cp.kode}
                className="rounded-3xl border border-[#9DB2BF]/50 bg-white p-6 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#DDE6ED] px-3 py-1 text-xs font-extrabold text-[#27374D]">
                    {cp.kode}
                  </span>
                  <span className="text-xs font-bold text-[#526D82]">{cp.tenggat}</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#27374D]">{cp.judul}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#526D82]">{cp.syarat}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t border-[#9DB2BF]/40 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-[#526D82] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-xl leading-relaxed">
            LumbungSense · Sistem AIoT Pemantauan Mikro-Iklim Penyimpanan Komoditas (Inovastra-Ku).
          </p>
          <a
            href="#atas"
            className="shrink-0 font-bold text-[#27374D] underline underline-offset-4 hover:text-[#526D82]"
          >
            Kembali ke atas
          </a>
        </div>
      </footer>
    </div>
  );
}
