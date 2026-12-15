import { useState } from 'react';
import { ARCHITECTURE_TABS } from '../data/lumbungData';

export default function ArchitectureSection() {
  const [activeId, setActiveId] = useState(ARCHITECTURE_TABS[0].id);
  const activeTab = ARCHITECTURE_TABS.find((tab) => tab.id === activeId) ?? ARCHITECTURE_TABS[0];

  return (
    <section id="arsitektur" className="scroll-mt-24 space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold tracking-wider text-[#526D82] uppercase">
            Spesifikasi Teknis
          </span>
          <h2 className="mt-1 text-2xl font-black text-[#27374D] sm:text-3xl">
            Arsitektur Tiga Lapisan Sistem
          </h2>
        </div>

        <div role="tablist" aria-label="Lapisan arsitektur sistem" className="flex flex-wrap gap-2">
          {ARCHITECTURE_TABS.map((tab) => {
            const selected = tab.id === activeId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveId(tab.id)}
                className={`min-h-[44px] rounded-full px-5 py-2 text-xs font-bold transition-all ${
                  selected
                    ? 'bg-[#526D82] text-white shadow-sm'
                    : 'border border-[#9DB2BF]/60 bg-white text-[#27374D] hover:bg-[#DDE6ED]/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`panel-${activeTab.id}`}
        aria-labelledby={`tab-${activeTab.id}`}
        className="grid gap-6 rounded-3xl border border-[#9DB2BF]/50 bg-white p-6 shadow-xs sm:p-8 lg:grid-cols-12"
      >
        <div className="min-w-0 lg:col-span-5">
          <h3 className="text-xl font-bold text-[#27374D]">{activeTab.label}</h3>
          <p className="mt-3 text-sm leading-relaxed text-[#526D82]">{activeTab.summary}</p>
          <div className="mt-5 rounded-2xl border border-[#9DB2BF]/40 bg-[#DDE6ED]/40 px-4 py-3">
            <p className="text-xs font-bold text-[#526D82]">Berkas Artefak Terkait</p>
            <p className="font-mono-tech mt-1 text-xs font-semibold text-[#27374D]">
              {activeTab.artifact}
            </p>
          </div>
        </div>

        <dl className="min-w-0 divide-y divide-[#9DB2BF]/30 lg:col-span-7">
          {activeTab.specs.map((spec) => (
            <div key={spec.title} className="py-4 first:pt-0 last:pb-0">
              <dt className="text-sm font-bold text-[#27374D]">{spec.title}</dt>
              <dd className="mt-1 text-xs leading-relaxed text-[#526D82]">{spec.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
