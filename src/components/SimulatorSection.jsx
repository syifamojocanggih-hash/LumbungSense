import { useState } from 'react';

const BMKG_OPTIONS = [
  { id: 'cerah', label: 'Cerah / Berawan (Aman ventilasi)', rhLuaran: 62, amanBuka: true },
  { id: 'mendung', label: 'Mendung Lembap (Waspada)', rhLuaran: 76, amanBuka: false },
  { id: 'hujan', label: 'Hujan (Tahan bukaan wadah)', rhLuaran: 88, amanBuka: false },
];

const VIEW_STATES = [
  { id: 'siap', label: 'Data Simulasi Aktif' },
  { id: 'memuat', label: 'Memuat' },
  { id: 'kosong', label: 'Kosong' },
  { id: 'galat', label: 'Galat' },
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
      'RH wadah tinggi, tetapi udara luar BMKG terlalu lembap atau hujan sehingga wadah tetap ditutup.';
  } else if (melewatiAmbang && !deltaTerpenuhi) {
    alasanKeputusan =
      'RH wadah tinggi, tetapi selisih dengan udara luar belum mencapai batas Delta minimum.';
  } else if (ledMenyala) {
    alasanKeputusan =
      'RH melampaui ambang, selisih Delta cukup, dan cuaca BMKG mendukung. LED menyala untuk buka Wadah B.';
  }

  return (
    <section id="simulasi" className="scroll-mt-24 space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="text-xs font-bold tracking-wider text-[#526D82] uppercase">
            Simulasi Keputusan
          </span>
          <h2 className="mt-1 text-2xl font-black text-[#27374D] sm:text-3xl">
            Simulator Logika LED &amp; Payload Sheets
          </h2>
          <p className="mt-2 text-sm text-[#526D82]">
            Uji bagaimana parameter RH ambang, selisih Delta, dan prakiraan BMKG menentukan status
            LED. Seluruh angka di bawah adalah{' '}
            <span className="font-mono-tech font-bold text-[#27374D]">[DATA SIMULASI]</span>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Inspeksi status tampilan data">
          {VIEW_STATES.map((state) => (
            <button
              key={state.id}
              type="button"
              onClick={() => setViewState(state.id)}
              aria-pressed={viewState === state.id}
              className={`min-h-[40px] rounded-full px-4 text-xs font-bold transition-colors ${
                viewState === state.id
                  ? 'bg-[#27374D] text-white'
                  : 'border border-[#9DB2BF]/60 bg-white text-[#27374D] hover:bg-[#DDE6ED]/60'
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
          className="rounded-3xl border border-[#9DB2BF]/50 bg-white p-8 shadow-xs"
        >
          <p className="text-base font-bold text-[#27374D]">
            Memuat pembacaan terbaru dari sheet log dan prakiraan BMKG...
          </p>
          <p className="mt-1 text-sm text-[#526D82]">
            Menunggu respons endpoint Apps Script doGet(e) dan sinkronisasi kode wilayah adm4.
          </p>
        </div>
      )}

      {viewState === 'kosong' && (
        <div className="rounded-3xl border border-[#9DB2BF]/50 bg-white p-8 shadow-xs">
          <p className="text-base font-bold text-[#27374D]">
            Belum ada baris log 48 jam yang tercatat.
          </p>
          <p className="mt-1 text-sm text-[#526D82]">
            Jalankan kalibrasi silang 30 menit dan uji coba burn-in 1 sampai 2 jam untuk mengisi
            baris pertama di tab log.
          </p>
          <button
            type="button"
            onClick={() => setViewState('siap')}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#526D82] px-6 text-xs font-bold text-white hover:bg-[#27374D]"
          >
            Kembali ke Simulator
          </button>
        </div>
      )}

      {viewState === 'galat' && (
        <div
          role="alert"
          className="rounded-3xl border border-[#C05621]/50 bg-[#FFF5F0] p-8 shadow-xs"
        >
          <p className="text-base font-bold text-[#C05621]">
            Koneksi ke endpoint Google Apps Script terputus.
          </p>
          <p className="mt-1 text-sm text-[#27374D]">
            Periksa kekuatan sinyal WiFi (RSSI) pada NodeMCU ESP8266 dan pastikan URL deploy Apps
            Script memiliki akses aktif.
          </p>
          <button
            type="button"
            onClick={() => setViewState('siap')}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-[#C05621] px-6 text-xs font-bold text-white"
          >
            Muat Ulang Simulasi
          </button>
        </div>
      )}

      {viewState === 'siap' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-5 rounded-3xl border border-[#9DB2BF]/50 bg-white p-6 shadow-xs sm:p-7 lg:col-span-6">
            <div>
              <div className="flex justify-between text-sm font-bold text-[#27374D]">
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
                className="mt-2 h-2 w-full cursor-pointer accent-[#526D82]"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm font-bold text-[#27374D]">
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
                className="mt-2 h-2 w-full cursor-pointer accent-[#526D82]"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm font-bold text-[#27374D]">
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
                className="mt-2 h-2 w-full cursor-pointer accent-[#526D82]"
              />
            </div>

            <div>
              <label htmlFor="bmkg-select" className="block text-sm font-bold text-[#27374D]">
                Prakiraan Cuaca BMKG (adm4)
              </label>
              <select
                id="bmkg-select"
                value={cuacaId}
                onChange={(e) => setCuacaId(e.target.value)}
                className="mt-2 min-h-[44px] w-full rounded-2xl border border-[#9DB2BF]/60 bg-[#DDE6ED]/30 px-4 text-sm font-semibold text-[#27374D]"
              >
                {BMKG_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} (RH luar {opt.rhLuaran}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="min-w-0 flex flex-col justify-between rounded-3xl border border-[#9DB2BF]/50 bg-white p-6 shadow-xs sm:p-7 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#9DB2BF]/30 pb-4">
                <span className="text-sm font-bold text-[#526D82]">Keputusan Indikator LED</span>
                <span
                  className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                    ledMenyala ? 'bg-[#C05621] text-white' : 'bg-emerald-600 text-white'
                  }`}
                >
                  {ledMenyala ? 'LED MENYALA (BUKA WADAH B)' : 'LED PADAM (TAHAN TERTUTUP)'}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#27374D]">{alasanKeputusan}</p>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl border border-[#9DB2BF]/40 bg-[#DDE6ED]/35 p-3.5">
                  <dt className="text-xs font-semibold text-[#526D82]">RH Udara Luar (BMKG)</dt>
                  <dd className="font-mono-tech mt-1 text-base font-bold text-[#27374D]">
                    {cuaca.rhLuaran}%
                  </dd>
                </div>
                <div className="rounded-2xl border border-[#9DB2BF]/40 bg-[#DDE6ED]/35 p-3.5">
                  <dt className="text-xs font-semibold text-[#526D82]">Selisih Aktual (Delta)</dt>
                  <dd className="font-mono-tech mt-1 text-base font-bold text-[#27374D]">
                    {selisihRh > 0 ? `+${selisihRh}%` : `${selisihRh}%`}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 rounded-2xl border border-[#9DB2BF]/40 bg-[#DDE6ED]/35 p-4">
              <p className="text-xs font-bold text-[#526D82]">Contoh Baris Tab log ([DATA SIMULASI])</p>
              <pre className="font-mono-tech mt-2 overflow-x-auto text-xs leading-relaxed text-[#27374D]">
                {`suhu_B=29.2 | rh_B=${rhWadahB}.0 | status_LED=${ledMenyala ? 1 : 0} | RSSI=-61 | uptime=3600`}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
