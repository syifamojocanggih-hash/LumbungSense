import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { href: '#atas', label: 'Beranda' },
  { href: '#tiga-pilar', label: 'Tiga Pilar' },
  { href: '#eksperimen', label: 'Eksperimen' },
  { href: '#arsitektur', label: 'Arsitektur' },
  { href: '#simulasi', label: 'Simulasi 48 Jam' },
  { href: '#protokol', label: 'Protokol' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E0D5] bg-[#FBF9F5]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a
          href="#atas"
          className="inline-flex min-h-[44px] items-center text-lg font-black tracking-tight text-[#161815]"
        >
          LumbungSense.
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-6 text-xs font-semibold text-[#555852] md:flex"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[40px] items-center transition-colors hover:text-[#161815]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <a
            href="#simulasi"
            className="inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#161815] px-5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#C58315]"
          >
            Uji Simulasi
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E0D5] bg-white px-4 text-xs font-bold text-[#161815] md:hidden"
        >
          {menuOpen ? 'Tutup' : 'Menu'}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Navigasi seluler"
          className="border-t border-[#E5E0D5] bg-[#FBF9F5] px-4 py-3 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold text-[#161815] hover:bg-[#EFECE4]"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
