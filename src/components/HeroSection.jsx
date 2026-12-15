import { useState } from 'react';

const SCENARIOS = {
  aman: {
    label: 'Kondisi Stabil',
    ringkasan: 'Kelembapan di bawah ambang batas. Wadah B tetap tertutup rapat menjaga kadar air komoditas.',
    wadahA: { suhu: '28.9°C', rh: '63.4%', status: 'Tertutup (Jadwal Tetap)' },
    wadahB: { suhu: '28.6°C', rh: '61.8%', status: 'Tertutup (LED Padam)' },
    ledNyala: false,
    bmkg: 'Berawan, 70% RH (adm4)',
  },
  kritis: {
    label: 'Lembap Kritis',
    ringkasan: 'RH Wadah B melampaui ambang batas dan selisih Delta terpenuhi. LED menyala sebagai sinyal ventilasi.',
    wadahA: { suhu: '29.8°C', rh: '74.2%', status: 'Tertutup (Menunggu Jam Jadwal)' },
    wadahB: { suhu: '29.4°C', rh: '73.1%', status: 'Buka Wadah (LED Menyala)' },
    ledNyala: true,
    bmkg: 'Cerah Berawan, 64% RH (adm4)',
  },
};

export default function HeroSection() {
  const [scenarioKey, setScenarioKey] = useState('aman');
  const current = SCENARIOS[scenarioKey];

  return (
    <section
      id="atas"
      className="border-b border-[var(--border-hair)] px-4 py-12 sm:px-6 md:py-16 lg:px-8 lg:py-20"
    >
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
        <div className="min-w-0 lg:col-span-7">
          <h1 className="font-display text-[clamp(2.15rem,4.5vw,3.6rem)] font-semibold text-[var(--ink-primary)]">
            Kendali mikro-iklim lumbung berbasis sensor ganda dan cuaca BMKG.
          </h1>
          <p className="mt-5 max-w-2xl text-[clamp(1rem,1.4vw,1.125rem)] text-[var(--ink-muted)]">
            LumbungSense membandingkan penyimpanan komoditas beras, gabah, dan jagung selama 48 jam
            tanpa henti: antara wadah kontrol berjadwal statis dan wadah perlakuan yang merespons
            indikator LED NodeMCU ESP8266.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#simulasi"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[var(--paddy-green)] px-5 py-2.5 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[var(--paddy-green-hover)]"
            >
              Uji Simulasi Kontrol
            </a>
            <a
              href="#arsitektur"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--ink-primary)] bg-transparent px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)]"
            >
              Lihat Arsitektur Sistem
            </a>
          </div>
        </div>

        <aside
          aria-label="Pratinjau perbandingan wadah simulasi"
          className="min-w-0 rounded-lg border border-[var(--border-hair)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hair)] pb-3">
            <span className="font-mono-tech text-xs font-medium text-[var(--ink-muted)]">
              [DATA SIMULASI] SKEMA 2x DHT22
            </span>
            <div className="flex gap-1.5" role="group" aria-label="Pilih skenario simulasi">
              <button
                type="button"
                onClick={() => setScenarioKey('aman')}
                aria-pressed={scenarioKey === 'aman'}
                className={`min-h-[44px] rounded px-3 text-xs font-semibold transition-colors ${
                  scenarioKey === 'aman'
                    ? 'bg-[var(--paddy-green)] text-[#F7F3EA]'
                    : 'border border-[var(--border-hair)] bg-[var(--bg-husk)] text-[var(--ink-primary)] hover:bg-white/60'
                }`}
              >
                Kondisi Stabil
              </button>
              <button
                type="button"
                onClick={() => setScenarioKey('kritis')}
                aria-pressed={scenarioKey === 'kritis'}
                className={`min-h-[44px] rounded px-3 text-xs font-semibold transition-colors ${
                  scenarioKey === 'kritis'
                    ? 'bg-[var(--grain-amber)] text-[#F7F3EA]'
                    : 'border border-[var(--border-hair)] bg-[var(--bg-husk)] text-[var(--ink-primary)] hover:bg-white/60'
                }`}
              >
                Lembap Kritis
              </button>
            </div>
          </div>

          <p className="mt-4 text-sm text-[var(--ink-muted)]">{current.ringkasan}</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded border border-[var(--border-hair)] bg-[var(--bg-husk)] p-3.5">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">Wadah A (Kontrol)</p>
              <p className="font-mono-tech mt-1 text-xl font-medium text-[var(--ink-primary)]">
                {current.wadahA.rh}
              </p>
              <p className="font-mono-tech text-xs text-[var(--ink-muted)]">{current.wadahA.suhu}</p>
              <p className="mt-2 text-xs font-medium text-[var(--ink-primary)]">
                {current.wadahA.status}
              </p>
            </div>

            <div
              className={`rounded border p-3.5 ${
                current.ledNyala
                  ? 'border-[var(--grain-amber)] bg-[#F5E7DD]'
                  : 'border-[var(--paddy-green)] bg-[#E7EFE9]'
              }`}
            >
              <p className="text-xs font-semibold text-[var(--ink-muted)]">Wadah B (AIoT)</p>
              <p className="font-mono-tech mt-1 text-xl font-medium text-[var(--ink-primary)]">
                {current.wadahB.rh}
              </p>
              <p className="font-mono-tech text-xs text-[var(--ink-muted)]">{current.wadahB.suhu}</p>
              <p
                className={`mt-2 text-xs font-semibold ${
                  current.ledNyala ? 'text-[var(--grain-amber)]' : 'text-[var(--paddy-green)]'
                }`}
              >
                {current.wadahB.status}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hair)] pt-3 text-xs text-[var(--ink-muted)]">
            <span>Prakiraan BMKG:</span>
            <span className="font-mono-tech font-medium text-[var(--ink-primary)]">
              {current.bmkg}
            </span>
          </div>
        </aside>
      </div>
    </section>
  );
}
