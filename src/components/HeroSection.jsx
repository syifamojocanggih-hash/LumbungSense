export default function HeroSection() {
  return (
    <section
      id="beranda"
      className="relative min-h-[76vh] w-full scroll-mt-16 overflow-hidden bg-[#F5F2EB]"
    >
      {/* Foto lumbung full-bleed */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: "url('/hero-lumbung.jpg')",
          backgroundPosition: '58% 62%',
        }}
      />

      {/* Gradasi menyatu mulus ke atas (#FBF9F5) dan bawah (#F5F2EB) tanpa garis potong */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(251,249,245,0.98) 0%, rgba(251,249,245,0.85) 22%, rgba(251,249,245,0.06) 44%, rgba(245,242,235,0) 68%, rgba(245,242,235,0.92) 93%, #F5F2EB 100%)',
        }}
      />

      {/* Scrim kiri halus hanya di belakang teks kiri */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-full lg:w-[46%]"
        style={{
          background:
            'linear-gradient(90deg, rgba(251,249,245,0.9) 0%, rgba(251,249,245,0.5) 62%, rgba(251,249,245,0) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-10 pb-32 sm:px-6 md:pt-12 md:pb-44 lg:px-8">
        <p className="text-[11px] font-bold tracking-[0.22em] text-[#555852] uppercase">
          Sistem AIoT Penyimpanan Komoditas
        </p>

        {/* Wordmark penuh di atas atap lumbung */}
        <div className="mt-1.5 w-full overflow-hidden select-none">
          <span className="block w-full text-[clamp(2rem,7.2vw,6.2rem)] font-black leading-[0.95] tracking-[-0.04em] text-[#161815] uppercase">
            LumbungSense
          </span>
        </div>

        <div className="mt-8 max-w-lg lg:mt-10">
          <h1 className="text-[clamp(1.75rem,3.2vw,2.65rem)] font-black leading-[1.15] tracking-tight text-[#161815]">
            Pantau Mikro-Iklim Lumbung Secara Cerdas!
          </h1>
          <p className="mt-4 text-sm leading-relaxed font-medium text-[#343631] sm:text-base">
            Bandingkan wadah kontrol berjadwal tetap (Wadah A) dan wadah perlakuan indikator LED
            NodeMCU (Wadah B) selama 48 jam nonstop dengan konteks cuaca BMKG.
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
