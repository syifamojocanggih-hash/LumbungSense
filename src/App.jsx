import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import ArchitectureSection from './components/ArchitectureSection';
import SimulatorSection from './components/SimulatorSection';
import { CHECKPOINTS, COMPARISON_ROWS, SHIFT_SCHEDULE } from './data/lumbungData';

export default function App() {
  return (
    <div className="min-h-screen bg-[var(--bg-husk)] text-[var(--ink-primary)]">
      <Navbar />

      <main>
        <HeroSection />

        <section
          id="eksperimen"
          className="border-b border-[var(--border-hair)] px-4 py-12 sm:px-6 md:py-16 lg:px-8"
        >
          <div className="mx-auto max-w-6xl">
            <div className="max-w-2xl">
              <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold text-[var(--ink-primary)]">
                Desain eksperimen dua wadah identik selama 48 jam
              </h2>
              <p className="mt-3 text-base text-[var(--ink-muted)]">
                Kedua wadah memiliki volume, bentuk, bahan, serta isi komoditas yang sama untuk
                menguji efektivitas pengendalian mikro-iklim berbasis AIoT secara adil.
              </p>
            </div>

            <div className="mt-8 overflow-x-auto rounded-lg border border-[var(--border-hair)]">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead className="bg-[var(--bg-surface)] text-[var(--ink-primary)]">
                  <tr className="border-b border-[var(--border-hair)]">
                    <th className="px-4 py-3.5 font-semibold">Aspek Pembanding</th>
                    <th className="px-4 py-3.5 font-semibold">Wadah A (Kontrol)</th>
                    <th className="px-4 py-3.5 font-semibold">Wadah B (Perlakuan AIoT)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hair)] bg-[var(--bg-husk)]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.aspek}>
                      <th scope="row" className="px-4 py-3.5 font-semibold text-[var(--ink-primary)]">
                        {row.aspek}
                      </th>
                      <td className="px-4 py-3.5 text-[var(--ink-muted)]">{row.wadahA}</td>
                      <td className="px-4 py-3.5 text-[var(--ink-primary)]">{row.wadahB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <ArchitectureSection />

        <SimulatorSection />

        <section
          id="protokol"
          className="border-b border-[var(--border-hair)] bg-[var(--bg-surface)] px-4 py-12 sm:px-6 md:py-16 lg:px-8"
        >
          <div className="mx-auto max-w-6xl space-y-12">
            <div>
              <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold text-[var(--ink-primary)]">
                Protokol jaga 48 jam dan target checkpoint
              </h2>
              <p className="mt-3 max-w-2xl text-base text-[var(--ink-muted)]">
                Tiga shift berdurasi 8 jam dirotasi antar anggota tim agar setiap aksi buka-tutup dan
                kesehatan perangkat terpantau penuh.
              </p>

              <div className="mt-6 overflow-x-auto rounded-lg border border-[var(--border-hair)]">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead className="bg-[var(--bg-husk)]">
                    <tr className="border-b border-[var(--border-hair)]">
                      <th className="px-4 py-3 font-semibold">Shift (8 Jam)</th>
                      <th className="px-4 py-3 font-semibold">Hari ke-1</th>
                      <th className="px-4 py-3 font-semibold">Hari ke-2</th>
                      <th className="px-4 py-3 font-semibold">Tugas Wajib Petugas Jaga</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hair)] bg-[var(--bg-surface)]">
                    {SHIFT_SCHEDULE.map((item) => (
                      <tr key={item.shift}>
                        <td className="font-mono-tech px-4 py-3 font-medium">{item.shift}</td>
                        <td className="px-4 py-3">{item.hari1}</td>
                        <td className="px-4 py-3">{item.hari2}</td>
                        <td className="px-4 py-3 text-[var(--ink-muted)]">{item.tugas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
                Titik Periksa Inovastra-Ku (15 sampai 20 Desember)
              </h3>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {CHECKPOINTS.map((cp) => (
                  <li
                    key={cp.kode}
                    className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-husk)] p-4"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono-tech text-xs font-semibold text-[var(--paddy-green)]">
                        {cp.kode}
                      </span>
                      <span className="text-xs font-medium text-[var(--ink-muted)]">
                        {cp.tenggat}
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-semibold text-[var(--ink-primary)]">
                      {cp.judul}
                    </h4>
                    <p className="mt-1.5 text-sm text-[var(--ink-muted)]">{cp.syarat}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>

      <footer className="px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              LumbungSense
            </p>
            <p className="text-sm text-[var(--ink-muted)]">
              Sistem AIoT Pemantauan Mikro-Iklim Penyimpanan Komoditas (Inovastra-Ku).
            </p>
          </div>
          <a
            href="#atas"
            className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--border-hair)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[#E5DEC9]"
          >
            Kembali ke atas
          </a>
        </div>
      </footer>
    </div>
  );
}
