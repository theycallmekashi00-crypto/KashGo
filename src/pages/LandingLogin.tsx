import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Globe,
  Lock,
  Moon,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import { KashGoLogo } from '../components/KashGoLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useKashGo } from '../store/KashGoContext';
import { KASHMIR_HERO_IMAGE } from '../data/mockData';
import { Role } from '../types';
import { t } from '../utils/i18n';

export const LandingLogin: React.FC<{
  onStartDriverRegistration: () => void;
  openAdminPrompt?: boolean;
  onCloseAdminPrompt?: () => void;
}> = ({ onStartDriverRegistration, openAdminPrompt = false, onCloseAdminPrompt }) => {
  const {
    state,
    session,
    setSession,
    firebaseUser,
    isCloudConnected,
    signInWithGoogleForRole,
    signOutCloud,
    toggleDarkMode,
    toggleLanguage,
  } = useKashGo();
  const lang = session.language;
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');

  const [selectedRole, setSelectedRole] = useState<Role | null>(
    openAdminPrompt ? 'admin' : null
  );
  const [logoTapCount, setLogoTapCount] = useState(0);

  useEffect(() => {
    if (openAdminPrompt) {
      setSelectedRole('admin');
      setAdminError('');
    }
  }, [openAdminPrompt]);

  // Admin login fields
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminError, setAdminError] = useState('');

  const handleOpenRole = (role: Role) => {
    setSelectedRole(role);
    setAdminError('');
    setGoogleError('');
  };

  const handleGoogleLogin = async (role: Role) => {
    setGoogleError('');
    setGoogleLoading(true);
    const res = await signInWithGoogleForRole(role);
    setGoogleLoading(false);
    if (!res.ok) {
      setGoogleError(res.error || 'Google Sign-In failed');
      return;
    }
    if (role === 'driver' && res.needsDriverSignup) {
      onStartDriverRegistration();
    }
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const enteredUser = adminEmail.trim().toLowerCase();
    if (
      (enteredUser === 'kashikhan01' || enteredUser === 'theycallmekashi00@gmail.com') &&
      adminPassword === '0078699k'
    ) {
      setAdminError('');
      onCloseAdminPrompt?.();
      setSession((s) => ({
        ...s,
        adminAuthEmail: enteredUser,
        activeRole: 'admin',
      }));
    } else {
      setAdminError('Invalid username or password.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
          <div
            onClick={() => {
              const next = logoTapCount + 1;
              if (next >= 5) {
                setLogoTapCount(0);
                handleOpenRole('admin');
              } else {
                setLogoTapCount(next);
              }
            }}
            className="cursor-pointer shrink-0"
            title="KashGo"
          >
            <KashGoLogo size="sm" />
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => handleOpenRole('passenger')}
              className="hover:text-[#16A34A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('passenger', lang)}
            </button>
            <button
              type="button"
              onClick={() => handleOpenRole('driver')}
              className="hover:text-[#16A34A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('driver', lang)}
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton lang={lang} compact />
            <button
              type="button"
              onClick={toggleLanguage}
              className="h-8 sm:h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="w-8 h-8 sm:w-auto sm:h-9 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              aria-label="Toggle theme"
            >
              {session.darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">
                {session.darkMode ? t('lightMode', lang) : t('darkMode', lang)}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-12">
        {!selectedRole ? (
          <div className="space-y-8 sm:space-y-10">
            {/* Hero Split Section */}
            <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-4 sm:space-y-5">
                <p className="text-xs sm:text-sm font-medium text-[#16A34A]">
                  Muzaffarabad · Mirpur · Kotli · Bagh · Rawalakot · Hajira
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                  {t('tagline', lang)}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
                  {lang === 'ur'
                    ? 'مسافر خود کرایہ تجویز کریں، ڈرائیورز پیشکش قبول کریں یا نیا کرایہ دیں۔ آزاد کشمیر کی پہلی فیئر-نیگوشی ایشن رائیڈ ایپ۔'
                    : 'Propose your own fare in PKR, receive live counter-offers from verified local drivers, and track trips in real time across Azad Kashmir.'}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => handleGoogleLogin('passenger')}
                    className="min-h-[46px] px-5 sm:px-6 py-2.5 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span>
                      {googleLoading
                        ? 'Connecting...'
                        : lang === 'ur'
                        ? 'سواری بُک کریں'
                        : 'Book a Ride'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => handleGoogleLogin('driver')}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Car className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{t('driver', lang)}</span>
                  </button>
                </div>
                {googleError && !selectedRole && (
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">{googleError}</p>
                )}
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-56 sm:h-80 lg:h-full min-h-[240px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
                  <img
                    src={KASHMIR_HERO_IMAGE}
                    alt="Muzaffarabad Kashmir valley roads"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-5 sm:p-6">
                    <div className="text-white font-display font-bold text-base sm:text-lg">
                      Chattar · Domel · Hajira · Abbaspur · Kotli
                    </div>
                    <div className="text-xs text-slate-200 mt-1 tabular-nums">
                      {state.drivers.filter((d) => d.status === 'Approved').length} verified drivers ·{' '}
                      {state.rides.length} live rides
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Role Selector Grid */}
            <section aria-labelledby="role-heading" className="space-y-4">
              <h2 id="role-heading" className="text-lg font-bold text-slate-900 dark:text-white">
                {t('selectRole', lang)}
              </h2>
              <div className="grid md:grid-cols-2 gap-4 sm:gap-5">
                {/* Passenger Role Card */}
                <button
                  type="button"
                  onClick={() => handleOpenRole('passenger')}
                  className="text-start p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#16A34A] dark:hover:border-[#16A34A] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-green-50 dark:bg-green-950/60 text-[#16A34A] flex items-center justify-center">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#16A34A] transition-colors">
                        {t('passenger', lang)}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        {t('passengerDesc', lang)}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#16A34A]">
                    Sign in with Google →
                  </span>
                </button>

                {/* Driver Role Card */}
                <button
                  type="button"
                  onClick={() => handleOpenRole('driver')}
                  className="text-start p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#16A34A] dark:hover:border-[#16A34A] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-green-50 dark:bg-green-950/60 text-[#16A34A] flex items-center justify-center">
                      <Car className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#16A34A] transition-colors">
                        {t('driver', lang)}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        {t('driverDesc', lang)}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#16A34A]">
                    Google Login / Registration →
                  </span>
                </button>
              </div>
            </section>
          </div>
        ) : (
          /* Role Login Card */
          <div className="max-w-md mx-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedRole(null);
                onCloseAdminPrompt?.();
              }}
              className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#16A34A] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('back', lang)}</span>
            </button>

            <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-6">
              <div className="flex items-center justify-between">
                <KashGoLogo size="sm" />
                <span className="text-xs font-semibold text-[#16A34A]">
                  {selectedRole === 'passenger'
                    ? t('passenger', lang)
                    : selectedRole === 'driver'
                    ? t('driver', lang)
                    : t('admin', lang)}
                </span>
              </div>

              {selectedRole === 'admin' ? (
                <div className="space-y-4">
                  <form onSubmit={handleAdminSubmit} className="space-y-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                        {t('adminLogin', lang)}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Kashif Farooq · Owner &amp; Admin Portal
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Username
                      </label>
                      <input
                        type="text"
                        autoComplete="username"
                        placeholder="Enter admin username"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t('password', lang)}
                      </label>
                      <input
                        type="password"
                        autoComplete="current-password"
                        placeholder="Enter password"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                        required
                      />
                    </div>

                    {adminError && (
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">{adminError}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Lock className="w-4 h-4" />
                      <span>{t('signIn', lang)}</span>
                    </button>
                  </form>

                  <div className="relative flex py-1 items-center">
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                    <span className="shrink mx-3 text-[11px] text-slate-400">or live cloud sync</span>
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                  </div>

                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => handleGoogleLogin('admin')}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-[#16A34A] text-slate-900 dark:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {googleLoading ? 'Connecting Google...' : 'Sign in with Google (Live Admin)'}
                    </span>
                  </button>
                  {googleError && (
                    <p className="text-xs text-red-600 dark:text-red-400 font-medium">{googleError}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {selectedRole === 'passenger' ? t('passenger', lang) : t('driver', lang)}{' '}
                      {t('signIn', lang)}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Sign in with your Google account for real-time live rides and multi-phone sync across Azad Kashmir.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={googleLoading}
                      onClick={() => handleGoogleLogin(selectedRole)}
                      className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>
                        {googleLoading
                          ? 'Signing in...'
                          : isCloudConnected && firebaseUser
                          ? selectedRole === 'passenger'
                            ? lang === 'ur'
                              ? 'مسافر ایپ کھولیں'
                              : 'Open Passenger App'
                            : lang === 'ur'
                            ? 'ڈرائیور ایپ کھولیں'
                            : 'Open Driver App'
                          : 'Continue with Google (Live Sync)'}
                      </span>
                    </button>
                    {isCloudConnected && (
                      <button
                        type="button"
                        onClick={signOutCloud}
                        className="w-full py-1.5 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        Switch / Sign out Google account
                      </button>
                    )}
                    {googleError && (
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">{googleError}</p>
                    )}
                  </div>

                  {selectedRole === 'driver' && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={googleLoading}
                        onClick={() => handleGoogleLogin('driver')}
                        className="w-full min-h-[44px] rounded-xl border border-dashed border-[#16A34A] text-[#16A34A] hover:bg-green-50 dark:hover:bg-green-950/30 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4 shrink-0" />
                        <span>{t('registerAsDriver', lang)}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Quiet minimal footer without public Admin CTA */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-4 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-xs text-slate-400">
          <span>© {new Date().getFullYear()} KashGo · Azad Kashmir</span>
          <a
            href="#admin"
            onClick={(e) => {
              e.preventDefault();
              handleOpenRole('admin');
            }}
            className="opacity-30 hover:opacity-100 transition-opacity inline-flex items-center gap-1"
            aria-label="Staff Portal"
            title="Ctrl+Shift+A / #admin"
          >
            <Lock className="w-3 h-3" />
          </a>
        </div>
      </footer>
    </div>
  );
};
