import { COMMODITY_RISKS, RESEARCH_OBJECTIVES } from '../data/lumbungData';

export default function BackgroundPage() {
  return (
    <section id="latar-belakang" className="scroll-mt-24 space-y-6">
      <div className="max-w-2xl">
        <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
          Latar Belakang
        </span>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-[#161815] sm:text-3xl">
          Menjaga Mutu Beras, Gabah, dan Jagung dari Kelembapan
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1">
          {COMMODITY_RISKS.map((item) => (
            <article
              key={item.komoditas}
              className="rounded-3xl border border-[#E5E0D5] bg-white p-5 shadow-xs"
            >
              <h3 className="text-base font-extrabold text-[#161815]">{item.komoditas}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#555852] sm:text-sm">
                {item.masalah}
              </p>
            </article>
          ))}
        </div>

        <div className="flex flex-col justify-between gap-5 rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB]">
            <img
              src="/abstract-grain.jpg"
              alt="Ilustrasi abstrak keseimbangan mikro-iklim dan kontur aliran udara"
              className="h-36 w-full object-cover"
            />
          </div>

          <div>
            <h3 className="text-lg font-black text-[#161815]">Tujuan LumbungSense</h3>
            <ol className="mt-3 space-y-2.5">
              {RESEARCH_OBJECTIVES.map((obj, idx) => (
                <li
                  key={obj}
                  className="flex items-start gap-3 rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] p-3"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#161815] text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <p className="text-xs leading-relaxed text-[#161815]">{obj}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
