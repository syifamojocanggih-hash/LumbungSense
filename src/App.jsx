import { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import BackgroundPage from './components/BackgroundPage';
import SystemPage from './components/SystemPage';
import ExperimentPage from './components/ExperimentPage';
import ResultsPage from './components/ResultsPage';
import AuthModal from './components/AuthModal';
import DashboardView from './components/DashboardView';
import { NAV_PAGES } from './data/lumbungData';
import { apiClient, getAuthToken, setAuthToken } from './utils/apiClient';

function getStoredUser() {
  try {
    const token = getAuthToken();
    if (!token) return null;
    const raw = localStorage.getItem('lumbungsense_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(getStoredUser);
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });
  const [locationState, setLocationState] = useState({
    status: 'idle',
    adm4: '',
    locationLabel: '',
    bmkgEndpoint: '',
    error: '',
  });

  const detectLocationAndEndpoint = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationState((prev) => ({
        ...prev,
        status: 'error',
        error: 'Browser tidak mendukung fitur lokasi (Geolocation).',
      }));
      return;
    }

    setLocationState((prev) => ({ ...prev, status: 'locating', error: '' }));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await apiClient.resolveLocation(pos.coords.latitude, pos.coords.longitude);
          setLocationState({
            status: 'ready',
            adm4: res.adm4 || '',
            locationLabel: res.locationLabel || '',
            bmkgEndpoint: res.bmkgEndpoint || '',
            error: '',
            bmkg: res.bmkg || null,
            decision: res.decision || null,
          });
        } catch (err) {
          setLocationState((prev) => ({
            ...prev,
            status: 'error',
            error: err.message || 'Gagal menentukan kode wilayah BMKG dari lokasi saat ini.',
          }));
        }
      },
      (geoErr) => {
        const denied = geoErr?.code === 1;
        setLocationState((prev) => ({
          ...prev,
          status: denied ? 'denied' : 'error',
          error: denied
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi browser atau isi kode adm4 manual.'
            : 'Gagal membaca koordinat lokasi saat ini.',
        }));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60 * 1000 }
    );
  }, []);

  useEffect(() => {
    detectLocationAndEndpoint();
  }, [detectLocationAndEndpoint]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;
    apiClient
      .me()
      .then((res) => {
        if (res?.user) {
          setUser(res.user);
          localStorage.setItem('lumbungsense_user', JSON.stringify(res.user));
        }
      })
      .catch(() => {
        setAuthToken('');
        localStorage.removeItem('lumbungsense_user');
        setUser(null);
      });
  }, []);

  const handleAuthSuccess = (loggedUser) => {
    setUser(loggedUser);
    setAuthModal({ open: false, mode: 'login' });
    window.history.replaceState(null, '', '/');
    window.scrollTo({ top: 0 });
  };

  const handleLogout = async () => {
    await apiClient.logout();
    setAuthToken('');
    localStorage.removeItem('lumbungsense_user');
    setUser(null);
    window.history.replaceState(null, '', '/');
    window.scrollTo({ top: 0 });
  };

  if (user) {
    return (
      <DashboardView
        user={user}
        onLogout={handleLogout}
        locationState={locationState}
        onDetectLocation={detectLocationAndEndpoint}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F2EB] font-sans text-[#161815] antialiased">
      <Navbar onOpenLogin={() => setAuthModal({ open: true, mode: 'login' })} />

      <HeroSection />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-16 px-4 py-10 sm:px-6 lg:px-8">
        <BackgroundPage />
        <SystemPage />
        <ExperimentPage />
        <ResultsPage />
      </main>

      <footer className="mt-auto border-t border-[#E5E0D5] bg-white pb-20 md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-[#555852] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="max-w-xl leading-relaxed">
            LumbungSense · Studi pendahuluan, skala model, bukan gudang sungguhan · Sumber data
            prakiraan: BMKG.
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
        isOpen={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
