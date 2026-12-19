import { useEffect, useState } from 'react';
import { NAV_PAGES } from '../data/lumbungData';

function NavIcon({ id }) {
  const cls = 'h-5 w-5';
  switch (id) {
    case 'beranda':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z" />
        </svg>
      );
    case 'latar-belakang':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 6.5c-2.5-1.5-6-1.5-8 0v12c2-1.5 5.5-1.5 8 0m0-12c2.5-1.5 6-1.5 8 0v12c-2-1.5-5.5-1.5-8 0m0-12v12" />
        </svg>
      );
    case 'sistem':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="7" y="7" width="10" height="10" rx="2" />
          <path d="M9 3v4m6-4v4M9 17v4m6-4v4M3 9h4m-4 6h4m10-6h4m-4 6h4" />
        </svg>
      );
    case 'eksperimen':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 3h6m-5 0v5l-5 8.5A2 2 0 0 0 6.7 19h10.6a2 2 0 0 0 1.7-2.5L14 8V3" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19h16M7 15v-4m5 4V7m5 8v-6" />
        </svg>
      );
  }
}

export default function Navbar({ onOpenLogin }) {
  const [activeSection, setActiveSection] = useState('beranda');

  useEffect(() => {
    let ticking = false;

    const updateActiveSection = () => {
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveSection(NAV_PAGES[NAV_PAGES.length - 1].id);
        ticking = false;
        return;
      }

      const offset = 150;
      let current = NAV_PAGES[0].id;
      for (const page of NAV_PAGES) {
        const el = document.getElementById(page.id);
        if (el && el.getBoundingClientRect().top <= offset) {
          current = page.id;
        }
      }
      setActiveSection(current);
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateActiveSection);
        ticking = true;
      }
    };

    updateActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E5E0D5] bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="#beranda"
            onClick={() => setActiveSection('beranda')}
            aria-label="Beranda LumbungSense"
            className="inline-flex min-h-[44px] items-center gap-2.5"
          >
            <img
              src="/brand/lumbungsense-icon.svg"
              alt=""
              className="h-9 w-9 shrink-0 rounded-xl shadow-[0_2px_8px_rgba(14,52,66,0.16)]"
            />
            <span className="text-lg font-extrabold tracking-tight text-[#161815]">
              Lumbung<span className="text-[#C58315]">Sense</span>
            </span>
          </a>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-2 md:flex">
            {NAV_PAGES.map((page) => {
              const isActive = activeSection === page.id;
              return (
                <a
                  key={page.id}
                  href={`#${page.id}`}
                  onClick={() => setActiveSection(page.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`inline-flex min-h-[40px] items-center rounded-full px-4 text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[#161815] text-white'
                      : 'text-[#555852] hover:bg-[#EFECE4] hover:text-[#161815]'
                  }`}
                >
                  {page.label}
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#161815] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#C58315]"
          >
            Masuk
          </button>
        </div>
      </header>

      {/* Bottom Navigation Bar 5 Menu untuk Mobile / PWA */}
      <nav
        aria-label="Navigasi bawah PWA"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E5E0D5] bg-[#FBF9F5]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV_PAGES.map((page) => {
            const isActive = activeSection === page.id;
            return (
              <li key={page.id}>
                <a
                  href={`#${page.id}`}
                  onClick={() => setActiveSection(page.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-bold transition-colors ${
                    isActive ? 'text-[#161815]' : 'text-[#555852]'
                  }`}
                >
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-[#161815] text-white' : 'bg-transparent'
                    }`}
                  >
                    <NavIcon id={page.id} />
                  </span>
                  <span className="truncate leading-none">{page.mobileLabel}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
