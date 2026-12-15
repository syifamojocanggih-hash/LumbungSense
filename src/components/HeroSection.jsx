import { useState } from 'react';

const SCENARIOS = {
  aman: {
    label: 'Kondisi Stabil',
    wadahA: { rh: '63.4%', suhu: '28.9°C', status: 'Tertutup (Jadwal)' },
    wadahB: { rh: '61.8%', suhu: '28.6°C', status: 'Tertutup (LED Padam)' },
    ledNyala: false,
    bmkg: 'Berawan, 70% RH',
  },
  kritis: {
    label: 'Lembap Kritis',
    wadahA: { rh: '74.2%', suhu: '29.8°C', status: 'Tertutup (Tunggu Jam)' },
    wadahB: { rh: '73.1%', suhu: '29.4°C', status: 'Buka (LED Menyala)' },
    ledNyala: true,
    bmkg: 'Cerah, 64% RH',
  },
};

export default function HeroSection() {
  const [scenarioKey, setScenarioKey] = useState('aman');
  const current = SCENARIOS[scenarioKey];

  return (
    <section
      id="atas"
      className="relative grid grid-cols-1 items-center gap-8 pt-4 sm:pt-8 lg:grid-cols-12 lg:gap-12"
    >
      {/* Kolom Kiri: Tipografi Hero Tebal & CTA Pill (gaya JagaRuang) */}
      <div className="relative z-10 min-w-0 space-y-6 text-left lg:col-span-6">
        <h1 className="text-4xl font-black leading-[1.12] tracking-tight text-[#27374D] sm:text-5xl lg:text-[3.4rem]">
          Pantau Mikro-Iklim Lumbung Dengan Cerdas!
        </h1>

        <p className="max-w-xl text-base leading-relaxed text-[#526D82] sm:text-lg">
          Bandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan indikator LED
          NodeMCU ESP8266 (Wadah B) selama 48 jam nonstop dengan konteks cuaca BMKG.
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <a
            href="#simulasi"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#526D82] px-8 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-[#27374D]"
          >
            Uji Simulasi Kontrol
          </a>
          <a
            href="#tiga-pilar"
            className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#9DB2BF] bg-white px-7 py-3 text-sm font-bold text-[#27374D] shadow-xs transition-all hover:bg-[#DDE6ED]/60"
          >
            Pelajari Sistem
          </a>
        </div>
      </div>

      {/* Kolom Kanan: Visual Lumbung Modern + Panel Telemetri Simulasi */}
      <div className="relative min-w-0 lg:col-span-6">
        <div className="overflow-hidden rounded-3xl border border-[#9DB2BF]/50 bg-white p-3 shadow-lg">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#DDE6ED]/40">
            <img
              src="/hero-lumbung.jpg"
              alt="Ilustrasi lumbung penyimpanan komoditas modern LumbungSense"
              className="h-full w-full object-cover object-center"
            />
          </div>

          <div className="mt-3 rounded-2xl border border-[#9DB2BF]/40 bg-[#DDE6ED]/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tech text-[11px] font-semibold text-[#526D82]">
                [DATA SIMULASI] {current.bmkg}
              </span>
              <div className="flex gap-1.5" role="group" aria-label="Pilih skenario hero">
                <button
                  type="button"
                  onClick={() => setScenarioKey('aman')}
                  aria-pressed={scenarioKey === 'aman'}
                  className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition-colors ${
                    scenarioKey === 'aman'
                      ? 'bg-[#27374D] text-white'
                      : 'border border-[#9DB2BF] bg-white text-[#27374D] hover:bg-[#DDE6ED]'
                  }`}
                >
                  Stabil
                </button>
                <button
                  type="button"
                  onClick={() => setScenarioKey('kritis')}
                  aria-pressed={scenarioKey === 'kritis'}
                  className={`min-h-[36px] rounded-full px-3.5 text-xs font-bold transition-colors ${
                    scenarioKey === 'kritis'
                      ? 'bg-[#C05621] text-white'
                      : 'border border-[#9DB2BF] bg-white text-[#27374D] hover:bg-[#DDE6ED]'
                  }`}
                >
                  Lembap Kritis
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#9DB2BF]/40 bg-white p-3">
                <p className="text-xs font-bold text-[#526D82]">Wadah A (Kontrol)</p>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-mono-tech text-lg font-bold text-[#27374D]">
                    {current.wadahA.rh}
                  </span>
                  <span className="font-mono-tech text-xs text-[#526D82]">
                    {current.wadahA.suhu}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#526D82]">{current.wadahA.status}</p>
              </div>

              <div
                className={`rounded-2xl border p-3 ${
                  current.ledNyala
                    ? 'border-[#C05621]/40 bg-[#FFF5F0]'
                    : 'border-emerald-600/30 bg-emerald-50/70'
                }`}
              >
                <p className="text-xs font-bold text-[#526D82]">Wadah B (AIoT LED)</p>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-mono-tech text-lg font-bold text-[#27374D]">
                    {current.wadahB.rh}
                  </span>
                  <span className="font-mono-tech text-xs text-[#526D82]">
                    {current.wadahB.suhu}
                  </span>
                </div>
                <p
                  className={`mt-1 text-xs font-bold ${
                    current.ledNyala ? 'text-[#C05621]' : 'text-emerald-700'
                  }`}
                >
                  {current.wadahB.status}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
