import { useState } from 'react';

const HERO_PILLARS = [
  {
    id: 'dht22',
    title: 'Sensor Ganda DHT22',
    desc: 'Kalibrasi silang 30 menit menyamakan titik nol.',
    href: '#eksperimen',
  },
  {
    id: 'bmkg',
    title: 'Konteks Cuaca BMKG',
    desc: 'Data adm4 ditarik tiap 3 jam sebelum buka wadah.',
    href: '#arsitektur',
  },
  {
    id: 'led',
    title: 'Sinyal LED NodeMCU',
    desc: 'Menyala saat RH dan Delta aman untuk ventilasi.',
    href: '#simulasi',
  },
];

const HERO_SPECS = [
  { value: '48 Jam', label: 'Logging mikro-iklim tanpa henti' },
  { value: '2x DHT22', label: 'Sensor simetris terkalibrasi' },
  { value: '>= 90%', label: 'Target sampel valid (CP-2)' },
];

export default function HeroSection() {
  const [activePillar, setActivePillar] = useState('dht22');

  return (
    <section
      id="atas"
      className="relative overflow-hidden border-b border-[var(--border-hair)] bg-[var(--bg-husk)]"
    >
      {/* Background full-bleed agar tidak ada tepi terpotong di layar lebar */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: "url('/hero-lumbung.jpg')",
          backgroundPosition: '56% 72%',
        }}
      />

      {/* Scrim atas: menjaga area wordmark bersih di langit krem, membiarkan lumbung di tengah tetap tajam */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(247,243,234,1) 0%, rgba(247,243,234,0.92) 24%, rgba(247,243,234,0.12) 46%, rgba(247,243,234,0) 70%, rgba(18,28,20,0.88) 100%)',
        }}
      />

      {/* Scrim kiri halus hanya di belakang blok teks kiri agar kontras tetap tinggi */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-full lg:w-[46%]"
        style={{
          background:
            'linear-gradient(90deg, rgba(247,243,234,0.88) 0%, rgba(247,243,234,0.62) 60%, rgba(247,243,234,0) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-7 pb-8 sm:px-6 md:pt-9 md:pb-10 lg:px-8">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-[var(--ink-muted)] uppercase">
          Sistem AIoT Penyimpanan Komoditas
        </p>

        {/* Wordmark muat penuh 100% di dalam kontainer tanpa terpotong */}
        <div className="mt-1.5 w-full overflow-hidden select-none">
          <span className="font-wordmark block w-full text-[clamp(1.6rem,5.55vw,4.75rem)] font-extrabold tracking-[-0.04em] text-[var(--ink-primary)] uppercase">
            LumbungSense
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:mt-7 lg:grid-cols-12 lg:items-start">
          {/* Kolom Kiri: Headline + Copy + CTA */}
          <div className="min-w-0 lg:col-span-5">
            <h1 className="font-display text-[clamp(1.65rem,2.9vw,2.45rem)] font-semibold text-[var(--ink-primary)]">
              Bernuansa lokal, memantau mikro-iklim wadah secara cerdas.
            </h1>
            <p className="mt-3.5 max-w-md text-sm leading-relaxed text-[var(--ink-primary)] sm:text-base">
              Bandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan indikator LED
              NodeMCU (Wadah B) selama 48 jam untuk menjaga mutu beras, gabah, dan jagung.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#simulasi"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[var(--ink-primary)] px-5 py-2.5 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[var(--paddy-green)]"
              >
                Uji Simulasi Kontrol
              </a>
              <a
                href="#eksperimen"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--ink-primary)] bg-[var(--bg-husk)]/95 px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
              >
                Bandingkan Wadah A &amp; B
              </a>
            </div>
          </div>

          {/* Kolom Kanan: Panel ringkas di pojok kanan atas agar bangunan lumbung di tengah tetap terbuka */}
          <aside
            aria-label="Komponen utama sistem LumbungSense"
            className="min-w-0 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-husk)]/92 p-3.5 shadow-sm backdrop-blur-sm lg:col-span-4 lg:col-start-9"
          >
            <ul className="divide-y divide-[var(--border-hair)]">
              {HERO_PILLARS.map((pillar) => {
                const isSelected = activePillar === pillar.id;
                return (
                  <li key={pillar.id} className="py-2 first:pt-0.5 last:pb-0.5">
                    <a
                      href={pillar.href}
                      onMouseEnter={() => setActivePillar(pillar.id)}
                      onFocus={() => setActivePillar(pillar.id)}
                      className="group flex min-h-[44px] items-start gap-2.5 rounded-md p-1.5 transition-colors hover:bg-[var(--bg-surface)]"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition-colors ${
                          isSelected
                            ? 'border-[var(--paddy-green)] bg-[var(--paddy-green)] text-[#F7F3EA]'
                            : 'border-[var(--border-hair)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                        }`}
                      >
                        {pillar.id === 'dht22' ? 'A/B' : pillar.id === 'bmkg' ? '3J' : 'LED'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--ink-primary)] group-hover:text-[var(--paddy-green)]">
                          {pillar.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-[var(--ink-muted)]">
                          {pillar.desc}
                        </p>
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>

        {/* Bar Bawah di atas lanskap gelap */}
        <div className="mt-20 flex flex-col justify-between gap-6 border-t border-[#F7F3EA]/30 pt-5 text-[#F7F3EA] sm:flex-row sm:items-end lg:mt-28">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-8">
            {HERO_SPECS.map((spec) => (
              <div key={spec.value}>
                <dt className="font-wordmark text-2xl font-bold tracking-tight text-[#F7F3EA] sm:text-3xl">
                  {spec.value}
                </dt>
                <dd className="mt-1 text-xs font-medium text-[#EFE9DC]">{spec.label}</dd>
              </div>
            ))}
          </dl>
          <p className="font-mono-tech text-xs font-medium tracking-wider text-[#EFE9DC] uppercase">
            INOVASTRA-KU / EKSPERIMEN 48 JAM
          </p>
        </div>
      </div>
    </section>
  );
}
