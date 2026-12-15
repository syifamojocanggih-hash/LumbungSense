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
  { value: '48 Jam', label: 'Logging mikro-iklim nonstop' },
  { value: '2x DHT22', label: 'Sensor simetris terkalibrasi' },
  { value: '>= 90%', label: 'Target sampel valid (CP-2)' },
];

export default function HeroSection() {
  const [activePillar, setActivePillar] = useState('dht22');

  return (
    <section id="atas" className="relative w-full overflow-hidden border-b border-[#9DB2BF]/40 bg-[#DDE6ED]">
      {/* Foto lumbung penuh (full-bleed) seperti referensi awal */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: "url('/hero-lumbung.jpg')",
          backgroundPosition: '54% 72%',
        }}
      />

      {/* Gradasi atas #DDE6ED (menyatu dengan palet JagaRuang) dan gelap di bawah untuk teks */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(221,230,237,1) 0%, rgba(221,230,237,0.92) 24%, rgba(221,230,237,0.18) 48%, rgba(221,230,237,0) 70%, rgba(23,33,46,0.88) 100%)',
        }}
      />

      {/* Scrim kiri halus hanya di belakang teks kiri */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-full lg:w-[46%]"
        style={{
          background:
            'linear-gradient(90deg, rgba(221,230,237,0.86) 0%, rgba(221,230,237,0.55) 60%, rgba(221,230,237,0) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-7 pb-9 sm:px-6 md:pt-9 md:pb-12 lg:px-8">
        <p className="text-[11px] font-bold tracking-[0.2em] text-[#526D82] uppercase">
          Sistem AIoT Penyimpanan Komoditas
        </p>

        {/* Wordmark penuh di atas atap lumbung dengan font Plus Jakarta Sans */}
        <div className="mt-1.5 w-full overflow-hidden select-none">
          <span className="block w-full text-[clamp(2rem,7.2vw,6.2rem)] font-black leading-[0.95] tracking-[-0.04em] text-[#27374D] uppercase">
            LumbungSense
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:mt-7 lg:grid-cols-12 lg:items-start">
          {/* Kolom Kiri: Headline + Copy + CTA Pill gaya JagaRuang */}
          <div className="min-w-0 lg:col-span-5">
            <h1 className="text-[clamp(1.65rem,3vw,2.45rem)] font-black leading-[1.15] tracking-tight text-[#27374D]">
              Pantau Mikro-Iklim Lumbung Secara Cerdas!
            </h1>
            <p className="mt-3.5 max-w-md text-sm leading-relaxed font-medium text-[#27374D]/90 sm:text-base">
              Bandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan indikator LED
              NodeMCU (Wadah B) selama 48 jam nonstop dengan konteks cuaca BMKG.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#simulasi"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#526D82] px-7 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#27374D]"
              >
                Uji Simulasi Kontrol
              </a>
              <a
                href="#tiga-pilar"
                className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#9DB2BF] bg-white/95 px-6 py-2.5 text-sm font-bold text-[#27374D] shadow-xs transition-all hover:bg-white"
              >
                Pelajari Sistem
              </a>
            </div>
          </div>

          {/* Kolom Kanan: Kartu ringkas 3 pilar di pojok kanan atas */}
          <aside
            aria-label="Komponen utama sistem LumbungSense"
            className="min-w-0 rounded-3xl border border-[#9DB2BF]/50 bg-white/92 p-4 shadow-md backdrop-blur-sm lg:col-span-4 lg:col-start-9"
          >
            <ul className="divide-y divide-[#9DB2BF]/30">
              {HERO_PILLARS.map((pillar) => {
                const isSelected = activePillar === pillar.id;
                return (
                  <li key={pillar.id} className="py-2 first:pt-0.5 last:pb-0.5">
                    <a
                      href={pillar.href}
                      onMouseEnter={() => setActivePillar(pillar.id)}
                      onFocus={() => setActivePillar(pillar.id)}
                      className="group flex min-h-[44px] items-start gap-3 rounded-2xl p-1.5 transition-colors hover:bg-[#DDE6ED]/50"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-[11px] font-extrabold transition-colors ${
                          isSelected
                            ? 'border-[#526D82] bg-[#526D82] text-white'
                            : 'border-[#9DB2BF]/60 bg-[#DDE6ED] text-[#27374D]'
                        }`}
                      >
                        {pillar.id === 'dht22' ? 'A/B' : pillar.id === 'bmkg' ? '3J' : 'LED'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#27374D] group-hover:text-[#526D82]">
                          {pillar.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-[#526D82]">{pillar.desc}</p>
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>

        {/* Bar Bawah di atas lanskap gelap */}
        <div className="mt-20 flex flex-col justify-between gap-6 border-t border-white/25 pt-5 text-white sm:flex-row sm:items-end lg:mt-28">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-8">
            {HERO_SPECS.map((spec) => (
              <div key={spec.value}>
                <dt className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                  {spec.value}
                </dt>
                <dd className="mt-1 text-xs font-medium text-[#DDE6ED]">{spec.label}</dd>
              </div>
            ))}
          </dl>
          <p className="font-mono-tech text-xs font-semibold tracking-wider text-[#DDE6ED] uppercase">
            INOVASTRA-KU / EKSPERIMEN 48 JAM
          </p>
        </div>
      </div>
    </section>
  );
}
