import { useEffect, useState } from 'react';

export default function AuthModal({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (mode === 'register' && cleanName.length < 2) {
      setError('Masukkan nama petugas minimal 2 karakter.');
      return;
    }

    const user = {
      name: mode === 'register' ? cleanName : cleanEmail.split('@')[0],
      email: cleanEmail,
      role: 'Petugas Pemantauan',
    };
    localStorage.setItem('lumbungsense_user', JSON.stringify(user));
    onSuccess(user);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161815]/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-[#E5E0D5] bg-white p-6 shadow-xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-[11px] font-bold tracking-wider text-[#C58315] uppercase">
              Akses Dashboard
            </span>
            <h2 id="auth-modal-title" className="mt-1 text-2xl font-black text-[#161815]">
              {mode === 'login' ? 'Masuk ke LumbungSense' : 'Daftar Akun Petugas'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela masuk"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-[#E5E0D5] text-xs font-bold text-[#555852] hover:bg-[#F5F2EB] hover:text-[#161815]"
          >
            Tutup
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-full bg-[#F5F2EB] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`min-h-[38px] rounded-full text-xs font-bold transition-colors ${
              mode === 'login' ? 'bg-[#161815] text-white' : 'text-[#555852] hover:text-[#161815]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`min-h-[38px] rounded-full text-xs font-bold transition-colors ${
              mode === 'register'
                ? 'bg-[#161815] text-white'
                : 'text-[#555852] hover:text-[#161815]'
            }`}
          >
            Daftar Baru
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-bold text-[#161815]">
                Nama Petugas
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap petugas"
                className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm text-[#161815] placeholder:text-[#555852]/70"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-bold text-[#161815]">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@contoh.com"
              className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm text-[#161815] placeholder:text-[#555852]/70"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-bold text-[#161815]">
              Kata Sandi
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E0D5] bg-[#F5F2EB] px-4 text-sm text-[#161815] placeholder:text-[#555852]/70"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-[#FFF5F0] px-4 py-2.5 text-xs font-bold text-[#C05621]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="min-h-[46px] w-full rounded-full bg-[#161815] text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#C58315]"
          >
            {mode === 'login' ? 'Masuk ke Dashboard' : 'Buat Akun & Masuk'}
          </button>

          <p className="text-center text-[11px] text-[#555852]">
            Mode prototipe lokal: sesi disimpan di browser perangkat ini.
          </p>
        </form>
      </div>
    </div>
  );
}
