import { useState } from 'react';

const HERO_PILLARS = [
  {
    id: 'dht22',
    title: 'Sensor Ganda DHT22',
    desc: 'Kalibrasi silang 30 menit menyamakan titik nol Wadah A dan Wadah B.',
    href: '#eksperimen',
  },
  {
    id: 'bmkg',
    title: 'Konteks Cuaca BMKG',
    desc: 'Data wilayah tingkat IV (adm4) ditarik tiap 3 jam sebelum membuka wadah.',
    href: '#arsitektur',
  },
  {
    id: 'led',
    title: 'Sinyal LED NodeMCU',
    desc: 'Menyala saat RH melampaui ambang dan selisih Delta aman untuk ventilasi.',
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
      {/* Background visual lumbung modern dengan gradasi scrim agar teks tetap terbaca jelas */}
      <div className="relative mx-auto max-w-[1440px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/hero-lumbung.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(247,243,234,0.97) 0%, rgba(247,243,234,0.88) 32%, rgba(247,243,234,0.28) 58%, rgba(24,34,26,0.86) 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-full lg:w-3/5"
          style={{
            background:
              'linear-gradient(90deg, rgba(247,243,234,0.92) 0%, rgba(247,243,234,0.68) 55%, rgba(247,243,234,0) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-8 pb-8 sm:px-6 md:pt-10 md:pb-10 lg:px-8">
          <p className="text-xs font-semibold tracking-[0.18em] text-[var(--ink-muted)] uppercase">
            Sistem AIoT Penyimpanan Komoditas
          </p>

          {/* Wordmark raksasa di bagian atas hero */}
          <div className="mt-2 select-none">
            <span className="font-wordmark block text-[clamp(2.1rem,8.4vw,6.6rem)] font-extrabold tracking-tight text-[var(--ink-primary)] uppercase">
              LumbungSense
            </span>
          </div>

          <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-12 lg:items-start">
            {/* Kolom Kiri: Headline + Copy + CTA */}
            <div className="min-w-0 lg:col-span-6">
              <h1 className="font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-semibold text-[var(--ink-primary)]">
                Bernuansa lokal, memantau mikro-iklim wadah secara cerdas.
              </h1>
              <p className="mt-4 max-w-xl text-base text-[var(--ink-primary)]">
                Membandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan berbasis
                indikator LED NodeMCU ESP8266 (Wadah B) selama 48 jam untuk menjaga mutu beras,
                gabah, dan jagung.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#simulasi"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[var(--ink-primary)] px-6 py-2.5 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[var(--paddy-green)]"
                >
                  Uji Simulasi Kontrol
                </a>
                <a
                  href="#eksperimen"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--ink-primary)] bg-[var(--bg-husk)]/90 px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
                >
                  Bandingkan Wadah A &amp; B
                </a>
              </div>
            </div>

            {/* Kolom Kanan: Panel Ringkas 3 Pilar (1 elemen kaca sebagai aksen fokus) */}
            <aside
              aria-label="Komponen utama sistem LumbungSense"
              className="min-w-0 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-husk)]/92 p-4 shadow-sm backdrop-blur-sm sm:p-5 lg:col-span-5 lg:col-start-8"
            >
              <ul className="divide-y divide-[var(--border-hair)]">
                {HERO_PILLARS.map((pillar) => {
                  const isSelected = activePillar === pillar.id;
                  return (
                    <li key={pillar.id} className="py-3 first:pt-1 last:pb-1">
                      <a
                        href={pillar.href}
                        onMouseEnter={() => setActivePillar(pillar.id)}
                        onFocus={() => setActivePillar(pillar.id)}
                        className="group flex min-h-[44px] items-start gap-3 rounded-md p-1.5 transition-colors hover:bg-[var(--bg-surface)]"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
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
                          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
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

          {/* Bar Bawah di atas lanskap gelap: Parameter nyata eksperimen */}
          <div className="mt-14 flex flex-col justify-between gap-6 border-t border-[#F7F3EA]/25 pt-6 text-[#F7F3EA] sm:flex-row sm:items-end lg:mt-24">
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
      </div>
    </section>
  );
}
