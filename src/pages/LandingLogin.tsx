import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Columns3,
  Globe,
  Lock,
  Moon,
  Phone,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import { KashGoLogo } from '../components/KashGoLogo';
import { useKashGo } from '../store/KashGoContext';
import { KASHMIR_HERO_IMAGE, KASHMIR_PLACES } from '../data/mockData';
import { Role } from '../types';
import { t } from '../utils/i18n';

export const LandingLogin: React.FC<{
  onStartDriverRegistration: () => void;
  openAdminPrompt?: boolean;
  onCloseAdminPrompt?: () => void;
}> = ({ onStartDriverRegistration, openAdminPrompt = false, onCloseAdminPrompt }) => {
  const { state, setState, session, setSession, toggleDarkMode, toggleLanguage, switchRole } =
    useKashGo();
  const lang = session.language;

  const [selectedRole, setSelectedRole] = useState<Role | null>(
    openAdminPrompt ? 'admin' : null
  );
  const [logoTapCount, setLogoTapCount] = useState(0);

  useEffect(() => {
    if (openAdminPrompt) {
      setSelectedRole('admin');
    }
  }, [openAdminPrompt]);
  const [phone, setPhone] = useState('0300-6200000');
  const [passengerName, setPassengerName] = useState('Ayesha Farooq');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  // Admin login fields
  const [adminEmail, setAdminEmail] = useState('admin@kashgo.pk');
  const [adminPassword, setAdminPassword] = useState('admin123');
  const [adminError, setAdminError] = useState('');

  const handleOpenRole = (role: Role) => {
    setSelectedRole(role);
    setOtpSent(false);
    setOtp('');
    setOtpError('');
    setAdminError('');
    if (role === 'passenger') {
      setPhone('0300-6200000');
      setPassengerName('Ayesha Farooq');
    } else if (role === 'driver') {
      setPhone('0345-5100000');
    }
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.trim().length < 7) {
      setOtpError(lang === 'ur' ? 'درست فون نمبر درج کریں' : 'Enter a valid Pakistani phone number');
      return;
    }
    setOtpError('');
    setOtpSent(true);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(otp.trim())) {
      setOtpError(
        lang === 'ur' ? 'براہ کرم 4 ہندسوں کا OTP درج کریں' : 'Please enter any 4-digit OTP (e.g. 1234)'
      );
      return;
    }

    if (selectedRole === 'passenger') {
      const existing = state.passengers.find(
        (p) => p.phone.replace(/\D/g, '') === phone.replace(/\D/g, '')
      );
      if (existing) {
        if (existing.status === 'Blocked') {
          setOtpError('This passenger account is blocked by Admin.');
          return;
        }
        setSession((s) => ({
          ...s,
          passengerAuthId: existing.id,
          activeRole: 'passenger',
          isDemoMode: false,
        }));
      } else {
        const newId = `psg-${Date.now()}`;
        const newPsg = {
          id: newId,
          name: passengerName.trim() || 'KashGo Rider',
          phone: phone.trim(),
          city: 'Muzaffarabad' as const,
          rating: 5.0,
          totalRides: 0,
          status: 'Active' as const,
          savedPlaces: [
            { label: 'Home' as const, place: KASHMIR_PLACES[0] },
            { label: 'Work' as const, place: KASHMIR_PLACES[4] },
          ],
          joinedAt: new Date().toISOString(),
        };
        setState((prev) => ({ ...prev, passengers: [newPsg, ...prev.passengers] }));
        setSession((s) => ({
          ...s,
          passengerAuthId: newId,
          activeRole: 'passenger',
          isDemoMode: false,
        }));
      }
    } else if (selectedRole === 'driver') {
      const existing = state.drivers.find(
        (d) => d.phone.replace(/\D/g, '') === phone.replace(/\D/g, '')
      );
      if (existing) {
        setSession((s) => ({
          ...s,
          driverAuthId: existing.id,
          activeRole: 'driver',
          isDemoMode: false,
        }));
      } else {
        // Default to first approved driver or direct to registration
        setSession((s) => ({
          ...s,
          driverAuthId: state.drivers[0]?.id || null,
          activeRole: 'driver',
          isDemoMode: false,
        }));
      }
    }
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminEmail.trim().toLowerCase() === 'admin@kashgo.pk' && adminPassword === 'admin123') {
      setAdminError('');
      setSession((s) => ({
        ...s,
        adminAuthEmail: adminEmail.trim(),
        activeRole: 'admin',
        isDemoMode: false,
      }));
    } else {
      setAdminError('Invalid credentials. Use admin@kashgo.pk / admin123');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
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
            className="cursor-pointer"
            title="KashGo"
          >
            <KashGoLogo size="md" />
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'en' ? 'اردو' : 'English'}</span>
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {!selectedRole ? (
          <div className="space-y-10">
            {/* Hero Split Section */}
            <div className="grid lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
                <p className="text-sm font-medium text-[#16A34A]">
                  Muzaffarabad · Mirpur · Kotli · Bagh · Rawalakot
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                  {t('tagline', lang)}
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
                  {lang === 'ur'
                    ? 'مسافر خود کرایہ تجویز کریں، ڈرائیورز پیشکش قبول کریں یا نیا کرایہ دیں۔ آزاد کشمیر کی پہلی فیئر-نیگوشی ایشن رائیڈ ایپ۔'
                    : 'Propose your own fare in PKR, receive live counter-offers from verified local drivers, and monitor operations in real time across Azad Kashmir.'}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => switchRole('passenger', true)}
                    className="min-h-[48px] px-6 py-3 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center gap-2.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Columns3 className="w-4 h-4" />
                    <span>{t('demoMode', lang)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenRole('passenger')}
                    className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('passenger', lang)} Login
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t('demoModeDesc', lang)}
                </p>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800">
                  <img
                    src={KASHMIR_HERO_IMAGE}
                    alt="Muzaffarabad Kashmir valley roads"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-6">
                    <div className="text-white font-display font-bold text-lg">
                      Chattar · Domel · Chowk Shaheedan · Kotli
                    </div>
                    <div className="text-xs text-slate-200 mt-1 tabular-nums">
                      {state.drivers.filter((d) => d.status === 'Approved').length} verified drivers ·{' '}
                      {state.rides.length} synced trips in store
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
              <div className="grid md:grid-cols-2 gap-5">
                {/* Passenger Role Card */}
                <button
                  type="button"
                  onClick={() => handleOpenRole('passenger')}
                  className="text-start p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#16A34A] dark:hover:border-[#16A34A] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-green-50 dark:bg-green-950/60 text-[#16A34A] flex items-center justify-center">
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
                    Phone + OTP Login →
                  </span>
                </button>

                {/* Driver Role Card */}
                <button
                  type="button"
                  onClick={() => handleOpenRole('driver')}
                  className="text-start p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#16A34A] dark:hover:border-[#16A34A] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-green-50 dark:bg-green-950/60 text-[#16A34A] flex items-center justify-center">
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
                    Driver Login / Signup →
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
                <form onSubmit={handleAdminSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {t('adminLogin', lang)}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Demo credentials: admin@kashgo.pk / admin123
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t('email', lang)}
                    </label>
                    <input
                      type="email"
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
              ) : (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {selectedRole === 'passenger' ? t('passenger', lang) : t('driver', lang)}{' '}
                      {t('phoneLogin', lang)}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Simulated OTP — enter any 4 digits (e.g. 1234)
                    </p>
                  </div>

                  {/* Quick-select existing profiles for testing */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Quick-pick test account
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {selectedRole === 'passenger' ? (
                        state.passengers.slice(0, 3).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setPhone(p.phone);
                              setPassengerName(p.name);
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-[#16A34A] text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {p.name}
                          </button>
                        ))
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setPhone(state.drivers[0].phone)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-[#16A34A] text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {state.drivers[0].name} (Approved)
                          </button>
                          {state.drivers.find((d) => d.status === 'Pending') && (
                            <button
                              type="button"
                              onClick={() =>
                                setPhone(state.drivers.find((d) => d.status === 'Pending')!.phone)
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300 cursor-pointer"
                            >
                              {state.drivers.find((d) => d.status === 'Pending')!.name} (Pending)
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {!otpSent ? (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                      {selectedRole === 'passenger' && (
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            Name
                          </label>
                          <input
                            type="text"
                            value={passengerName}
                            onChange={(e) => setPassengerName(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                            placeholder="Ayesha Farooq"
                          />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {t('phoneLogin', lang)}
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                            placeholder="0300-6200000"
                            required
                          />
                        </div>
                      </div>

                      {otpError && (
                        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{otpError}</p>
                      )}

                      <button
                        type="submit"
                        className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                      >
                        {t('sendOtp', lang)}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                      <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900 text-xs text-green-800 dark:text-green-200">
                        Simulated SMS sent to <span className="font-mono-nums font-semibold">{phone}</span>.
                        Enter any 4 digits below.
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {t('enterOtp', lang)}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                          placeholder="1234"
                          className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-center text-xl tracking-[0.5em] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                          autoFocus
                        />
                      </div>

                      {otpError && (
                        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{otpError}</p>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setOtp('1234')}
                          className="px-4 min-h-[46px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          Fill 1234
                        </button>
                        <button
                          type="submit"
                          className="flex-1 min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                        >
                          {t('verifyLogin', lang)}
                        </button>
                      </div>
                    </form>
                  )}

                  {selectedRole === 'driver' && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={onStartDriverRegistration}
                        className="w-full min-h-[44px] rounded-xl border border-dashed border-[#16A34A] text-[#16A34A] hover:bg-green-50 dark:hover:bg-green-950/30 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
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
