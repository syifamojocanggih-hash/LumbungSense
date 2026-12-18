export default function HeroSection() {
  return (
    <section
      id="beranda"
      className="relative min-h-[76vh] w-full scroll-mt-16 overflow-hidden bg-[#F5F2EB]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: "url('/hero-lumbung.jpg')",
          backgroundPosition: '58% 62%',
        }}
      />

      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(251,249,245,0.98) 0%, rgba(251,249,245,0.85) 22%, rgba(251,249,245,0.06) 44%, rgba(245,242,235,0) 68%, rgba(245,242,235,0.92) 93%, #F5F2EB 100%)',
        }}
      />

      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-full lg:w-[46%]"
        style={{
          background:
            'linear-gradient(90deg, rgba(251,249,245,0.9) 0%, rgba(251,249,245,0.5) 62%, rgba(251,249,245,0) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-12 pb-28 sm:px-6 md:pt-14 md:pb-36 lg:px-8">
        <div className="w-full overflow-hidden select-none">
          <span className="block w-full text-[clamp(2rem,7.2vw,6.2rem)] font-black leading-[0.95] tracking-[-0.04em] text-[#161815] uppercase">
            LumbungSense
          </span>
        </div>

        <div className="mt-7 max-w-lg lg:mt-9">
          <h1 className="text-[clamp(1.75rem,3.2vw,2.65rem)] font-black leading-[1.15] tracking-tight text-[#161815]">
            Pantau Mikro-Iklim Lumbung Secara Cerdas!
          </h1>
          <p className="mt-4 text-sm leading-relaxed font-medium text-[#343631] sm:text-base">
            Bandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan indikator LED
            berbasis sensor serta prakiraan cuaca BMKG selama 1 jam (60 sampel).
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#eksperimen"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-[#161815] px-7 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#C58315]"
            >
              Lihat Desain Eksperimen
            </a>
            <a
              href="#sistem"
              className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#D4CEC0] bg-white/95 px-6 py-2.5 text-sm font-bold text-[#161815] shadow-xs transition-all hover:bg-white"
            >
              Pelajari Sistem
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
