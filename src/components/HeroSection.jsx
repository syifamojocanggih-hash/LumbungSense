const HERO_SPECS = [
  { value: '48 Jam', label: 'Pemantauan penuh tanpa jeda' },
  { value: '2 Sensor', label: 'Pembanding dua wadah identik' },
  { value: '90%+', label: 'Target kelengkapan data valid' },
];

export default function HeroSection() {
  return (
    <section id="atas" className="relative w-full overflow-hidden border-b border-[#E5E0D5] bg-[#F5F2EB]">
      {/* Foto lumbung full-bleed tanpa kartu penghalang di kanan */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: "url('/hero-lumbung.jpg')",
          backgroundPosition: '58% 68%',
        }}
      />

      {/* Gradasi ivory hangat di atas dan gelap merata di bawah */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(251,249,245,0.98) 0%, rgba(251,249,245,0.88) 25%, rgba(251,249,245,0.12) 48%, rgba(251,249,245,0) 64%, rgba(22,24,21,0.9) 100%)',
        }}
      />

      {/* Scrim kiri halus hanya di belakang teks kiri */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-full lg:w-[46%]"
        style={{
          background:
            'linear-gradient(90deg, rgba(251,249,245,0.88) 0%, rgba(251,249,245,0.52) 60%, rgba(251,249,245,0) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-8 pb-10 sm:px-6 md:pt-10 md:pb-12 lg:px-8">
        <p className="text-[11px] font-bold tracking-[0.22em] text-[#555852] uppercase">
          Sistem AIoT Penyimpanan Komoditas
        </p>

        {/* Wordmark penuh di atas atap lumbung */}
        <div className="mt-1.5 w-full overflow-hidden select-none">
          <span className="block w-full text-[clamp(2rem,7.2vw,6.2rem)] font-black leading-[0.95] tracking-[-0.04em] text-[#161815] uppercase">
            LumbungSense
          </span>
        </div>

        {/* Konten kiri bersih; area kanan dibiarkan terbuka menampilkan lumbung */}
        <div className="mt-7 max-w-lg lg:mt-8">
          <h1 className="text-[clamp(1.7rem,3vw,2.5rem)] font-black leading-[1.15] tracking-tight text-[#161815]">
            Pantau Mikro-Iklim Lumbung Secara Cerdas!
          </h1>
          <p className="mt-3.5 text-sm leading-relaxed font-medium text-[#343631] sm:text-base">
            Bandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan indikator LED
            NodeMCU (Wadah B) selama 48 jam nonstop dengan konteks cuaca BMKG.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="#simulasi"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#161815] px-7 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#C58315]"
            >
              Uji Simulasi Kontrol
            </a>
            <a
              href="#tiga-pilar"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#D4CEC0] bg-white/95 px-6 py-2.5 text-sm font-bold text-[#161815] shadow-xs transition-all hover:bg-white"
            >
              Pelajari Sistem
            </a>
          </div>
        </div>

        {/* Bar Bawah di atas lanskap gelap */}
        <div className="mt-24 border-t border-white/25 pt-5 text-white lg:mt-32">
          <dl className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-8">
            {HERO_SPECS.map((spec) => (
              <div key={spec.value}>
                <dt className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                  {spec.value}
                </dt>
                <dd className="mt-1 text-xs font-medium text-[#E5E0D5]">{spec.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
