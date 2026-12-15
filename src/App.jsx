import { useState } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import BackgroundPage from './components/BackgroundPage';
import SystemPage from './components/SystemPage';
import ExperimentPage from './components/ExperimentPage';
import ResultsPage from './components/ResultsPage';
import AuthModal from './components/AuthModal';
import DashboardView from './components/DashboardView';
import { NAV_PAGES } from './data/lumbungData';

function getStoredUser() {
  try {
    const raw = localStorage.getItem('lumbungsense_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(getStoredUser);
  const [viewMode, setViewMode] = useState('landing');
  const [authOpen, setAuthOpen] = useState(false);

  const handleAuthSuccess = (loggedUser) => {
    setUser(loggedUser);
    setAuthOpen(false);
    setViewMode('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('lumbungsense_user');
    setUser(null);
    setViewMode('landing');
  };

  if (viewMode === 'dashboard' && user) {
    return (
      <DashboardView
        user={user}
        onLogout={handleLogout}
        onBackHome={() => setViewMode('landing')}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F2EB] font-sans text-[#161815] antialiased">
      <Navbar
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenDashboard={() => setViewMode('dashboard')}
      />

      <HeroSection />

      <main className="relative z-20 mx-auto -mt-14 w-full max-w-7xl flex-1 space-y-16 px-4 pb-12 sm:px-6 lg:px-8">
        {/* Kartu Ringkasan Menyambung dengan Hero */}
        <section
          aria-label="Ringkasan parameter proyek"
          className="rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-sm sm:p-7"
        >
          <div className="grid grid-cols-2 gap-6 divide-y divide-[#E5E0D5] text-center md:grid-cols-4 md:divide-x md:divide-y-0">
            <div className="p-2">
              <p className="text-3xl font-black text-[#161815]">48 Jam</p>
              <p className="mt-1 text-xs font-semibold text-[#555852]">Pemantauan Nonstop</p>
            </div>
            <div className="p-2 pt-4 md:pt-2">
              <p className="text-3xl font-black text-[#161815]">2 Sensor</p>
              <p className="mt-1 text-xs font-semibold text-[#555852]">DHT22 Terkalibrasi</p>
            </div>
            <div className="p-2 pt-4 md:pt-2">
              <p className="text-3xl font-black text-[#161815]">3 Jam</p>
              <p className="mt-1 text-xs font-semibold text-[#555852]">Trigger Cuaca BMKG</p>
            </div>
            <div className="p-2 pt-4 md:pt-2">
              <p className="text-3xl font-black text-[#C58315]">90%+</p>
              <p className="mt-1 text-xs font-semibold text-[#555852]">Target Sampel Valid</p>
            </div>
          </div>
        </section>

        <BackgroundPage />
        <SystemPage />
        <ExperimentPage />
        <ResultsPage />
      </main>

      <footer className="mt-auto border-t border-[#E5E0D5] bg-white pb-20 md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-[#555852] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-xl leading-relaxed">
            LumbungSense · Sistem AIoT Pemantauan Mikro-Iklim Penyimpanan Komoditas (Inovastra-Ku).
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {NAV_PAGES.map((page) => (
              <a
                key={page.id}
                href={`#${page.id}`}
                className="font-bold text-[#161815] hover:text-[#C58315]"
              >
                {page.label}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
