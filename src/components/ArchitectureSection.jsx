import { useState } from 'react';
import { ARCHITECTURE_TABS } from '../data/lumbungData';

export default function ArchitectureSection() {
  const [activeId, setActiveId] = useState(ARCHITECTURE_TABS[0].id);
  const activeTab = ARCHITECTURE_TABS.find((tab) => tab.id === activeId) ?? ARCHITECTURE_TABS[0];

  return (
    <section
      id="arsitektur"
      className="border-b border-[var(--border-hair)] bg-[var(--bg-surface)] px-4 py-12 sm:px-6 md:py-16 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <h2 className="font-display text-[clamp(1.65rem,3vw,2.35rem)] font-semibold text-[var(--ink-primary)]">
            Tiga lapisan arsitektur yang saling terhubung
          </h2>
          <p className="mt-3 text-base text-[var(--ink-muted)]">
            Setiap komponen dirancang untuk ketahanan logging 48 jam nonstop, mulai dari kalibrasi
            sensor di lapangan hingga evaluasi galat di Google Colab.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Lapisan arsitektur sistem"
          className="mt-8 flex flex-wrap gap-2 border-b border-[var(--border-hair)] pb-3"
        >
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
                className={`min-h-[44px] rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                  selected
                    ? 'bg-[var(--paddy-green)] text-[#F7F3EA]'
                    : 'border border-[var(--border-hair)] bg-[var(--bg-husk)] text-[var(--ink-primary)] hover:bg-white/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`panel-${activeTab.id}`}
          aria-labelledby={`tab-${activeTab.id}`}
          className="mt-6 grid gap-8 lg:grid-cols-12"
        >
          <div className="min-w-0 lg:col-span-5">
            <h3 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
              {activeTab.label}
            </h3>
            <p className="mt-3 text-base text-[var(--ink-muted)]">{activeTab.summary}</p>
            <div className="mt-5 rounded-md border border-[var(--border-hair)] bg-[var(--bg-husk)] px-4 py-3">
              <p className="text-xs font-semibold text-[var(--ink-muted)]">Berkas artefak terkait</p>
              <p className="font-mono-tech mt-1 text-sm text-[var(--ink-primary)]">
                {activeTab.artifact}
              </p>
            </div>
          </div>

          <dl className="min-w-0 divide-y divide-[var(--border-hair)] border-y border-[var(--border-hair)] lg:col-span-7">
            {activeTab.specs.map((spec) => (
              <div key={spec.title} className="py-4">
                <dt className="text-base font-semibold text-[var(--ink-primary)]">{spec.title}</dt>
                <dd className="mt-1 text-sm text-[var(--ink-muted)]">{spec.detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
