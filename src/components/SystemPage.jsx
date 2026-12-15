import { SYSTEM_FLOW_STEPS } from '../data/lumbungData';

export default function SystemPage() {
  return (
    <section id="sistem" className="scroll-mt-24 space-y-6">
      <div className="max-w-2xl">
        <span className="text-xs font-bold tracking-wider text-[#C58315] uppercase">
          Cara Kerja Sistem
        </span>
        <h2 className="mt-1 text-2xl font-black tracking-tight text-[#161815] sm:text-3xl">
          Dari Sensor Wadah hingga Sinyal Lampu Pintar
        </h2>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {SYSTEM_FLOW_STEPS.map((item) => (
          <div
            key={item.step}
            className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xs"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F2EB] text-xs font-black text-[#161815]">
              {item.step}
            </span>
            <h3 className="mt-3 text-base font-bold text-[#161815]">{item.judul}</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#555852]">{item.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
