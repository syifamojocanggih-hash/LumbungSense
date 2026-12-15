import { useEffect, useState } from 'react';

function getStoredAccounts() {
  try {
    const raw = localStorage.getItem('lumbungsense_accounts');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-6.94" />
        <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
        <path d="M1 1l22 22" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function AuthModal({ isOpen, initialMode = 'login', onClose, onSuccess }) {
  const [tab, setTab] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialMode);
      setErrorMessage('');
      setInfoMessage('');
      setShowPassword(false);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLogin = (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const cleanEmail = loginEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMessage('Masukkan alamat email yang valid.');
      return;
    }
    if (!loginPassword) {
      setErrorMessage('Silakan masukkan kata sandi.');
      return;
    }

    const accounts = getStoredAccounts();
    const matched = accounts.find((acc) => acc.email === cleanEmail);
    if (!matched) {
      setErrorMessage('Email belum terdaftar. Silakan daftar akun petugas terlebih dahulu.');
      return;
    }
    if (matched.password !== loginPassword) {
      setErrorMessage('Kata sandi tidak sesuai.');
      return;
    }

    const sessionUser = { name: matched.name, email: matched.email, role: matched.role };
    localStorage.setItem('lumbungsense_user', JSON.stringify(sessionUser));
    onSuccess(sessionUser);
  };

  const handleRegister = (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (cleanName.length < 2 || !cleanEmail || !regPassword) {
      setErrorMessage('Mohon lengkapi nama, email, dan kata sandi.');
      return;
    }
    if (!cleanEmail.includes('@')) {
      setErrorMessage('Format email tidak valid.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMessage('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    const accounts = getStoredAccounts();
    if (accounts.some((acc) => acc.email === cleanEmail)) {
      setErrorMessage('Email sudah terdaftar. Silakan masuk melalui tab Masuk.');
      return;
    }

    const newAccount = {
      name: cleanName,
      email: cleanEmail,
      password: regPassword,
      role: 'Petugas Pemantauan',
    };
    localStorage.setItem('lumbungsense_accounts', JSON.stringify([...accounts, newAccount]));

    const sessionUser = { name: newAccount.name, email: newAccount.email, role: newAccount.role };
    localStorage.setItem('lumbungsense_user', JSON.stringify(sessionUser));
    onSuccess(sessionUser);
  };

  const handleDemoLogin = () => {
    const demoUser = {
      name: 'Petugas Demo',
      email: 'demo@lumbungsense.local',
      role: 'Petugas Pemantauan',
    };
    localStorage.setItem('lumbungsense_user', JSON.stringify(demoUser));
    onSuccess(demoUser);
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl bg-[#F5F2EB]/60 border border-[#E5E0D5] text-xs sm:text-[13px] text-[#161815] placeholder:text-[#555852]/65 focus:outline-none focus:bg-white focus:border-[#161815] transition-all';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161815]/55 p-4 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative grid max-h-[92vh] w-full max-w-[880px] grid-cols-1 overflow-hidden overflow-y-auto rounded-[1.85rem] border border-[#E5E0D5] bg-white shadow-2xl md:h-[620px] md:grid-cols-12 md:overflow-hidden">
        {/* ========================================================
            LEFT BRAND HERO PANEL (CampusFlow Split Style -> LumbungSense)
            ======================================================== */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#161815] p-7 pb-10 text-white sm:p-8 md:col-span-5 md:p-9">
          <div className="relative z-10 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#C58315] text-xs font-black text-white">
                  LS
                </span>
                <span className="text-lg font-extrabold tracking-tight text-white">
                  LumbungSense
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup jendela masuk"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-xs font-bold text-white transition-colors hover:bg-white/25 md:hidden"
              >
                X
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              <h2 className="text-2xl leading-[1.18] font-black tracking-tight text-white sm:text-[1.75rem]">
                Jaga mutu gabah, kendalikan mikro-iklim.
              </h2>
              <p className="hidden text-xs leading-relaxed text-[#E5E0D5]/75 md:block">
                Pemantauan sensor ganda DHT22, indikator LED, dan prakiraan cuaca BMKG selama 48
                jam.
              </p>
            </div>
          </div>

          {/* Desktop Lumbung & Terasering Sunrise SVG + Floating Pill Cards */}
          <div className="pointer-events-none relative mt-4 hidden h-56 select-none md:block">
            <svg viewBox="0 0 320 210" className="h-full w-full overflow-visible" aria-hidden="true">
              {/* Terasering Sawah & Bukit */}
              <path d="M-20 220 Q75 130 190 220 Z" fill="#232621" />
              <path d="M90 220 Q205 110 340 220 Z" fill="#2D302A" />

              {/* Matahari Terbit Emas */}
              <circle cx="242" cy="58" r="24" fill="#C58315" opacity="0.24" />
              <circle cx="242" cy="58" r="15" fill="#C58315" />

              {/* Siluet Atap Lumbung Modern */}
              <path
                d="M168 158 V124 C168 100 186 84 210 84 C234 84 252 100 252 124 V158 Z"
                fill="#1F221D"
                stroke="#F5F2EB"
                strokeOpacity="0.35"
                strokeWidth="2"
              />
              <path
                d="M196 158 V130 C196 121 202 114 210 114 C218 114 224 121 224 130 V158"
                fill="#C58315"
                fillOpacity="0.28"
                stroke="#C58315"
                strokeWidth="2"
              />

              {/* Kurva Aliran Udara & Node Sensor */}
              <path
                d="M 18 188 C 60 156, 112 172, 138 148 C 156 130, 178 118, 210 96"
                fill="none"
                stroke="#F5F2EB"
                strokeWidth="2.2"
                strokeDasharray="4 6"
                strokeLinecap="round"
              />
              <circle cx="138" cy="148" r="9" fill="#C58315" opacity="0.28" />
              <circle cx="138" cy="148" r="4.5" fill="#C58315" stroke="#F5F2EB" strokeWidth="1.5" />
              <circle cx="210" cy="96" r="4" fill="#F5F2EB" />
            </svg>

            {/* Floating Pill 1 */}
            <div className="absolute top-10 left-0 flex items-center gap-2.5 rounded-xl border border-white/80 bg-white/95 px-3 py-2 text-[#161815] shadow-md">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF2DB] text-[11px] font-black text-[#C58315]">
                RH
              </div>
              <div className="leading-tight">
                <span className="block text-[10px] text-[#555852]">
                  {tab === 'login' ? 'Pantau langsung' : 'Langkah awal'}
                </span>
                <strong className="text-xs font-extrabold text-[#161815]">
                  {tab === 'login' ? 'Wadah A & B' : 'Buat akun petugas'}
                </strong>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================
            RIGHT FORM PANEL
            ======================================================== */}
        <div className="relative z-20 -mt-5 flex flex-col rounded-t-3xl bg-white p-5 sm:p-8 md:col-span-7 md:mt-0 md:overflow-y-auto md:rounded-none md:px-11 md:py-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela masuk"
            title="Tutup"
            className="absolute top-6 right-6 hidden h-9 w-9 items-center justify-center rounded-full bg-[#F5F2EB] text-xs font-extrabold text-[#161815] transition-colors hover:bg-[#E5E0D5] md:flex"
          >
            X
          </button>

          <div className="my-auto space-y-4 md:pr-2">
            <div>
              <h3 id="auth-modal-heading" className="text-xl leading-tight font-black text-[#161815] sm:text-[1.5rem]">
                {tab === 'login' ? 'Selamat datang kembali' : 'Daftar Akun Petugas'}
              </h3>
              <p className="mt-1.5 text-xs text-[#555852]">
                {tab === 'login'
                  ? 'Masuk ke LumbungSense untuk membuka dashboard pemantauan.'
                  : 'Daftarkan akun petugas jaga untuk mengakses pemantauan 48 jam.'}
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-[#C05621]/30 bg-[#FFF5F0] p-3 text-xs leading-relaxed font-semibold text-[#C05621]"
              >
                {errorMessage}
              </div>
            )}
            {infoMessage && (
              <div className="rounded-xl border border-[#E5E0D5] bg-[#F5F2EB] p-3 text-xs leading-relaxed font-medium text-[#161815]">
                {infoMessage}
              </div>
            )}

            {/* TAB LOGIN */}
            {tab === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="ls-login-email" className="block text-xs font-bold text-[#161815]">
                    Email Petugas
                  </label>
                  <input
                    id="ls-login-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="email@contoh.com"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="ls-login-pass" className="block text-xs font-bold text-[#161815]">
                      Kata Sandi
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setInfoMessage(
                          'Gunakan tombol Masuk Cepat (Akun Demo) di bawah untuk langsung mencoba dashboard, atau daftar akun baru.'
                        )
                      }
                      className="text-[11px] font-semibold text-[#555852] underline hover:text-[#161815]"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="ls-login-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#555852] transition-colors hover:text-[#161815]"
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#161815] py-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#C58315] sm:text-[13px]"
                >
                  <span>Masuk ke Dashboard</span>
                </button>

                <div className="relative flex items-center justify-center py-1">
                  <div className="w-full border-t border-[#E5E0D5]" />
                  <span className="shrink-0 bg-white px-3 text-[11px] text-[#555852]">atau</span>
                  <div className="w-full border-t border-[#E5E0D5]" />
                </div>

                <button
                  type="button"
                  onClick={handleDemoLogin}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#C58315]/40 bg-[#FFF9EE] px-4 py-3 text-xs font-bold text-[#161815] transition-colors hover:bg-[#FFF2DB] sm:text-[13px]"
                >
                  <span>Masuk Cepat (Akun Demo Petugas)</span>
                </button>

                <p className="pt-1 text-center text-xs text-[#555852]">
                  Belum memiliki akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('register');
                      setErrorMessage('');
                      setInfoMessage('');
                    }}
                    className="font-bold text-[#161815] underline underline-offset-2 hover:text-[#C58315]"
                  >
                    Daftar di sini
                  </button>
                </p>
              </form>
            )}

            {/* TAB REGISTER */}
            {tab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="ls-reg-name" className="block text-xs font-bold text-[#161815]">
                    Nama Lengkap
                  </label>
                  <input
                    id="ls-reg-name"
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nama lengkap petugas"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ls-reg-email" className="block text-xs font-bold text-[#161815]">
                    Email
                  </label>
                  <input
                    id="ls-reg-email"
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="email@contoh.com"
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ls-reg-pass" className="block text-xs font-bold text-[#161815]">
                    Buat Kata Sandi
                  </label>
                  <div className="relative">
                    <input
                      id="ls-reg-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#555852] transition-colors hover:text-[#161815]"
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="mt-1 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#161815] py-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#C58315] sm:text-[13px]"
                >
                  <span>Daftar Akun Baru</span>
                </button>

                <p className="pt-1 text-center text-xs text-[#555852]">
                  Sudah memiliki akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login');
                      setErrorMessage('');
                      setInfoMessage('');
                    }}
                    className="font-bold text-[#161815] underline underline-offset-2 hover:text-[#C58315]"
                  >
                    Masuk di sini
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
