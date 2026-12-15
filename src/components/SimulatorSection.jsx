import { useState } from 'react';

const BMKG_OPTIONS = [
  { id: 'cerah', label: 'Cerah / Berawan (Aman ventilasi)', rhLuaran: 62, amanBuka: true },
  { id: 'mendung', label: 'Mendung Lembap (Waspada)', rhLuaran: 76, amanBuka: false },
  { id: 'hujan', label: 'Hujan (Tahan bukaan wadah)', rhLuaran: 88, amanBuka: false },
];

const VIEW_STATES = [
  { id: 'siap', label: 'Data Simulasi Aktif' },
  { id: 'memuat', label: 'Simulasi Memuat' },
  { id: 'kosong', label: 'Simulasi Kosong' },
  { id: 'galat', label: 'Simulasi Galat' },
];

export default function SimulatorSection() {
  const [rhWadahB, setRhWadahB] = useState(72);
  const [rhAmbang, setRhAmbang] = useState(68);
  const [deltaMin, setDeltaMin] = useState(4);
  const [cuacaId, setCuacaId] = useState('cerah');
  const [viewState, setViewState] = useState('siap');

  const cuaca = BMKG_OPTIONS.find((item) => item.id === cuacaId) ?? BMKG_OPTIONS[0];
  const selisihRh = rhWadahB - cuaca.rhLuaran;
  const melewatiAmbang = rhWadahB >= rhAmbang;
  const deltaTerpenuhi = selisihRh >= deltaMin;
  const ledMenyala = melewatiAmbang && deltaTerpenuhi && cuaca.amanBuka;

  let alasanKeputusan = 'Kelembapan wadah masih aman di bawah ambang batas.';
  if (melewatiAmbang && !cuaca.amanBuka) {
    alasanKeputusan =
      'RH wadah tinggi, tetapi udara luar BMKG terlalu lembap/hujan sehingga wadah tetap ditutup.';
  } else if (melewatiAmbang && !deltaTerpenuhi) {
    alasanKeputusan =
      'RH wadah tinggi, tetapi selisih dengan udara luar belum mencapai batas Delta minimum.';
  } else if (ledMenyala) {
    alasanKeputusan =
      'RH melampaui ambang, selisih Delta cukup, dan cuaca BMKG mendukung. LED menyala untuk buka Wadah B.';
  }

  return (
    <section
      id="simulasi"
      className="border-b border-[var(--border-hair)] px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold text-[var(--ink-primary)]">
              Simulasi logika LED dan payload Google Sheets
            </h2>
            <p className="mt-3 text-base text-[var(--ink-muted)]">
              Uji bagaimana parameter RH ambang, selisih Delta, dan konteks prakiraan BMKG menentukan
              status LED. Seluruh angka di bawah adalah{' '}
              <span className="font-mono-tech font-medium text-[var(--ink-primary)]">
                [DATA SIMULASI]
              </span>{' '}
              sebelum logging 48 jam dimulai.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Inspeksi status tampilan data">
            {VIEW_STATES.map((state) => (
              <button
                key={state.id}
                type="button"
                onClick={() => setViewState(state.id)}
                aria-pressed={viewState === state.id}
                className={`min-h-[44px] rounded-md px-3 text-xs font-semibold transition-colors ${
                  viewState === state.id
                    ? 'bg-[var(--ink-primary)] text-[#F7F3EA]'
                    : 'border border-[var(--border-hair)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[#E5DEC9]'
                }`}
              >
                {state.label}
              </button>
            ))}
          </div>
        </div>

        {viewState === 'memuat' && (
          <div
            role="status"
            className="mt-8 rounded-lg border border-[var(--border-hair)] bg-[var(--bg-surface)] p-8"
          >
            <p className="font-semibold text-[var(--ink-primary)]">
              Memuat pembacaan terbaru dari sheet log dan prakiraan BMKG...
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Menunggu respons endpoint Apps Script doGet(e) dan sinkronisasi kode wilayah adm4.
            </p>
          </div>
        )}

        {viewState === 'kosong' && (
          <div className="mt-8 rounded-lg border border-[var(--border-hair)] bg-[var(--bg-surface)] p-8">
            <p className="font-semibold text-[var(--ink-primary)]">
              Belum ada baris log 48 jam yang tercatat.
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Jalankan kalibrasi silang 30 menit dan uji coba burn-in 1 sampai 2 jam untuk mengisi
              baris pertama di tab log.
            </p>
            <button
              type="button"
              onClick={() => setViewState('siap')}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--paddy-green)] px-4 text-sm font-semibold text-[#F7F3EA]"
            >
              Kembali ke Simulator
            </button>
          </div>
        )}

        {viewState === 'galat' && (
          <div
            role="alert"
            className="mt-8 rounded-lg border border-[var(--grain-amber)] bg-[#F5E7DD] p-8"
          >
            <p className="font-semibold text-[var(--grain-amber)]">
              Koneksi ke endpoint Google Apps Script terputus.
            </p>
            <p className="mt-1 text-sm text-[var(--ink-primary)]">
              Periksa kekuatan sinyal WiFi (RSSI) pada NodeMCU ESP8266 dan pastikan URL deploy
              Apps Script memiliki akses aktif.
            </p>
            <button
              type="button"
              onClick={() => setViewState('siap')}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-[var(--grain-amber)] px-4 text-sm font-semibold text-[#F7F3EA]"
            >
              Muat Ulang Simulasi
            </button>
          </div>
        )}

        {viewState === 'siap' && (
          <div className="mt-8 grid gap-8 lg:grid-cols-12">
            <div className="min-w-0 space-y-5 rounded-lg border border-[var(--border-hair)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-6">
              <div>
                <div className="flex justify-between text-sm font-semibold">
                  <label htmlFor="rh-wadah-b">RH Wadah B (Sensor DHT22)</label>
                  <span className="font-mono-tech">{rhWadahB}%</span>
                </div>
                <input
                  id="rh-wadah-b"
                  type="range"
                  min={45}
                  max={95}
                  value={rhWadahB}
                  onChange={(e) => setRhWadahB(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--paddy-green)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold">
                  <label htmlFor="rh-ambang">Parameter RH Ambang Terkunci</label>
                  <span className="font-mono-tech">{rhAmbang}%</span>
                </div>
                <input
                  id="rh-ambang"
                  type="range"
                  min={55}
                  max={80}
                  value={rhAmbang}
                  onChange={(e) => setRhAmbang(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--paddy-green)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold">
                  <label htmlFor="delta-min">Selisih Minimum (Delta)</label>
                  <span className="font-mono-tech">{deltaMin}%</span>
                </div>
                <input
                  id="delta-min"
                  type="range"
                  min={1}
                  max={15}
                  value={deltaMin}
                  onChange={(e) => setDeltaMin(Number(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--paddy-green)]"
                />
              </div>

              <div>
                <label htmlFor="bmkg-select" className="block text-sm font-semibold">
                  Prakiraan Cuaca BMKG (adm4)
                </label>
                <select
                  id="bmkg-select"
                  value={cuacaId}
                  onChange={(e) => setCuacaId(e.target.value)}
                  className="mt-2 min-h-[44px] w-full rounded-md border border-[var(--border-hair)] bg-[var(--bg-husk)] px-3 text-sm font-medium text-[var(--ink-primary)]"
                >
                  {BMKG_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} (RH luar {opt.rhLuaran}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="min-w-0 flex flex-col justify-between rounded-lg border border-[var(--border-hair)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-6">
              <div>
                <div className="flex items-center justify-between border-b border-[var(--border-hair)] pb-4">
                  <span className="text-sm font-semibold text-[var(--ink-muted)]">
                    Keputusan Indikator LED
                  </span>
                  <span
                    className={`rounded px-3 py-1 text-xs font-semibold ${
                      ledMenyala
                        ? 'bg-[var(--grain-amber)] text-[#F7F3EA]'
                        : 'bg-[var(--paddy-green)] text-[#F7F3EA]'
                    }`}
                  >
                    {ledMenyala ? 'LED MENYALA (BUKA WADAH B)' : 'LED PADAM (TAHAN TERTUTUP)'}
                  </span>
                </div>

                <p className="mt-4 text-sm text-[var(--ink-primary)]">{alasanKeputusan}</p>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded border border-[var(--border-hair)] bg-[var(--bg-husk)] p-3">
                    <dt className="text-xs text-[var(--ink-muted)]">RH Udara Luar (BMKG)</dt>
                    <dd className="font-mono-tech mt-1 text-base font-medium">{cuaca.rhLuaran}%</dd>
                  </div>
                  <div className="rounded border border-[var(--border-hair)] bg-[var(--bg-husk)] p-3">
                    <dt className="text-xs text-[var(--ink-muted)]">Selisih Aktual (Delta)</dt>
                    <dd className="font-mono-tech mt-1 text-base font-medium">
                      {selisihRh > 0 ? `+${selisihRh}%` : `${selisihRh}%`}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 rounded border border-[var(--border-hair)] bg-[var(--bg-husk)] p-3.5">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">
                  Contoh Baris Tab log ([DATA SIMULASI])
                </p>
                <pre className="font-mono-tech mt-2 overflow-x-auto text-xs leading-relaxed text-[var(--ink-primary)]">
                  {`suhu_B=29.2 | rh_B=${rhWadahB}.0 | status_LED=${ledMenyala ? 1 : 0} | RSSI=-61 | uptime=3600`}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
