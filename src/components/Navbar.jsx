import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { href: '#eksperimen', label: 'Eksperimen' },
  { href: '#arsitektur', label: 'Arsitektur' },
  { href: '#simulasi', label: 'Simulasi 48 Jam' },
  { href: '#protokol', label: 'Protokol Jaga' },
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
    <header className="sticky top-0 z-30 border-b border-[var(--border-hair)] bg-[var(--bg-husk)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#atas"
          className="inline-flex min-h-[44px] items-center font-display text-xl font-semibold tracking-tight text-[var(--ink-primary)]"
        >
          LumbungSense
        </a>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-2 md:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
            >
              {item.label}
            </a>
          ))}
          <a
            href="#simulasi"
            className="ml-2 inline-flex min-h-[44px] items-center rounded-md bg-[var(--paddy-green)] px-4 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[var(--paddy-green-hover)]"
          >
            Uji Simulasi
          </a>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[var(--border-hair)] bg-[var(--bg-surface)] px-3 text-sm font-semibold text-[var(--ink-primary)] md:hidden"
        >
          {menuOpen ? 'Tutup' : 'Menu'}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Navigasi seluler"
          className="border-t border-[var(--border-hair)] bg-[var(--bg-surface)] px-4 py-3 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center rounded-md px-3 text-base font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-husk)]"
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
