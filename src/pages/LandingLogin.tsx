import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Car,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  Lock,
  Mail,
  Moon,
  RefreshCw,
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
    signUpWithEmailForRole,
    signInWithEmailForRole,
    resendVerificationEmail,
    refreshEmailVerification,
    sendPasswordReset,
    signOutCloud,
    toggleDarkMode,
    toggleLanguage,
  } = useKashGo();
  const lang = session.language;
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [copiedDomain, setCopiedDomain] = useState(false);

  // Email/password auth state
  const [authTab, setAuthTab] = useState<'signup' | 'signin'>('signup');
  const [fullName, setFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailInfo, setEmailInfo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verifyingCheck, setVerifyingCheck] = useState(false);

  const currentHostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const isUnauthorizedDomainError = googleError.toLowerCase().includes('not authorized');
  const needsEmailVerificationGate = Boolean(firebaseUser && !firebaseUser.emailVerified);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const handleCopyDomain = () => {
    if (!currentHostname) return;
    void navigator.clipboard?.writeText(currentHostname).then(() => {
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    });
  };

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
    setEmailInfo('');
  };

  const handleGoogleLogin = async (role: Role) => {
    setGoogleError('');
    setEmailInfo('');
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

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole || selectedRole === 'admin') return;
    setGoogleError('');
    setEmailInfo('');
    setEmailLoading(true);

    if (authTab === 'signup') {
      const res = await signUpWithEmailForRole(selectedRole, fullName, authEmail, authPassword);
      setEmailLoading(false);
      if (!res.ok) {
        setGoogleError(res.error || 'Account creation failed.');
        return;
      }
      if (res.needsEmailVerification) {
        setResendCooldown(60);
        setEmailInfo(
          lang === 'ur'
            ? 'تصدیقی لنک آپ کی ای میل پر بھیج دیا گیا ہے۔ براہِ کرم Inbox یا Spam چیک کریں۔'
            : 'Verification link sent to your email! Please open your Inbox or Spam folder and verify.'
        );
      }
      return;
    }

    const res = await signInWithEmailForRole(selectedRole, authEmail, authPassword);
    setEmailLoading(false);
    if (!res.ok) {
      setGoogleError(res.error || 'Sign-in failed.');
      return;
    }
    if (res.needsEmailVerification) {
      setEmailInfo(
        lang === 'ur'
          ? 'جاری رکھنے سے پہلے اپنی ای میل پر موجود تصدیقی لنک پر کلک کریں۔'
          : 'Please click the verification link sent to your email before continuing.'
      );
      return;
    }
    if (selectedRole === 'driver' && res.needsDriverSignup) {
      onStartDriverRegistration();
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setGoogleError('');
    setEmailInfo('');
    setEmailLoading(true);
    const res = await resendVerificationEmail();
    setEmailLoading(false);
    if (!res.ok) {
      setGoogleError(res.error || 'Could not resend verification email.');
      return;
    }
    setResendCooldown(60);
    setEmailInfo(
      lang === 'ur'
        ? 'نیا تصدیقی لنک بھیج دیا گیا ہے۔ Inbox یا Spam چیک کریں۔'
        : 'A fresh verification link has been sent to your email.'
    );
  };

  const handleCheckVerified = async () => {
    const targetRole: Role = selectedRole && selectedRole !== 'admin' ? selectedRole : 'passenger';
    setGoogleError('');
    setEmailInfo('');
    setVerifyingCheck(true);
    const res = await refreshEmailVerification(targetRole);
    setVerifyingCheck(false);
    if (!res.ok) {
      setGoogleError(res.error || 'Could not check verification status.');
      return;
    }
    if (!res.verified) {
      setGoogleError(
        res.error ||
          (lang === 'ur'
            ? 'ای میل ابھی تصدیق نہیں ہوئی۔ لنک پر کلک کر کے دوبارہ کوشش کریں۔'
            : 'Email is not verified yet. Open the verification link and try again.')
      );
      return;
    }
    if (targetRole === 'driver' && res.needsDriverSignup) {
      onStartDriverRegistration();
    }
  };

  const handleForgotPassword = async () => {
    setGoogleError('');
    setEmailInfo('');
    setEmailLoading(true);
    const res = await sendPasswordReset(authEmail);
    setEmailLoading(false);
    if (!res.ok) {
      setGoogleError(res.error || 'Could not send password reset email.');
      return;
    }
    setEmailInfo(
      lang === 'ur'
        ? 'پاس ورڈ ری سیٹ لنک آپ کی ای میل پر بھیج دیا گیا ہے۔'
        : 'Password reset link sent to your email address.'
    );
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const enteredUser = adminEmail.trim().toLowerCase();
    if (
      (enteredUser === 'kashikhan01' ||
        enteredUser === 'safarekashmir0@gmail.com' ||
        enteredUser === 'theycallmekashi00@gmail.com') &&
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
            title="Safar-e-Kashmir"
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
        {needsEmailVerificationGate && selectedRole !== 'admin' ? (
          /* Dedicated Email Verification Waiting Screen */
          <div className="max-w-md mx-auto">
            <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5 text-center">
              <div className="flex justify-center">
                <KashGoLogo size="md" />
              </div>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-green-50 dark:bg-green-950/60 text-[#16A34A] flex items-center justify-center">
                <Mail className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {lang === 'ur' ? 'اپنی ای میل کی تصدیق کریں' : 'Verify Your Email'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'ur'
                    ? 'ہم نے آپ کی ای میل پر ایک تصدیقی لنک بھیجا ہے:'
                    : 'We sent a verification link to:'}
                </p>
                <p className="text-sm font-bold text-[#16A34A] break-all">
                  {firebaseUser?.email}
                </p>
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {lang === 'ur'
                    ? 'آفیشل ای میل / سپورٹ: safarekashmir0@gmail.com'
                    : 'Official Sender / Support: safarekashmir0@gmail.com'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'ur'
                    ? 'Inbox یا Spam فولڈر کھول کر لنک پر کلک کریں، پھر نیچے بٹن دبائیں۔'
                    : 'Open your Inbox or Spam folder, tap the verification link, then click Continue below.'}
                </p>
              </div>

              {emailInfo && (
                <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-xs text-green-800 dark:text-green-200 font-medium flex items-start gap-2 text-start">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A34A]" />
                  <span>{emailInfo}</span>
                </div>
              )}

              {googleError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-medium text-start">
                  {googleError}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={verifyingCheck}
                  onClick={handleCheckVerified}
                  className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {verifyingCheck ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {verifyingCheck
                      ? lang === 'ur'
                        ? 'چیک ہو رہا ہے...'
                        : 'Checking...'
                      : lang === 'ur'
                      ? 'میں نے تصدیق کر لی — آگے بڑھیں'
                      : "I've Verified — Continue"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={emailLoading || resendCooldown > 0}
                  onClick={handleResendVerification}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${emailLoading ? 'animate-spin' : ''}`} />
                  <span>
                    {resendCooldown > 0
                      ? lang === 'ur'
                        ? `دوبارہ بھیجیں (${resendCooldown}s)`
                        : `Resend Link (${resendCooldown}s)`
                      : lang === 'ur'
                      ? 'تصدیقی لنک دوبارہ بھیجیں'
                      : 'Resend Verification Link'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={signOutCloud}
                  className="w-full py-2 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  {lang === 'ur'
                    ? 'دوسری ای میل استعمال کریں / لاگ آؤٹ'
                    : 'Use another email / Sign out'}
                </button>
              </div>
            </div>
          </div>
        ) : !selectedRole ? (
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
                    ? 'سفرِ کشمیر — مسافر خود کرایہ تجویز کریں، ڈرائیورز پیشکش قبول کریں یا نیا کرایہ دیں۔ آزاد کشمیر کی پہلی فیئر-نیگوشی ایشن رائیڈ ایپ۔'
                    : 'Safar-e-Kashmir lets you propose your own fare in PKR, receive live counter-offers from verified local drivers, and track trips in real time across Azad Kashmir.'}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => handleOpenRole('passenger')}
                    className="min-h-[46px] px-5 sm:px-6 py-2.5 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span>{lang === 'ur' ? 'سواری بُک کریں' : 'Book a Ride'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={() => handleOpenRole('driver')}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Car className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{t('driver', lang)}</span>
                  </button>
                </div>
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
                    {lang === 'ur' ? 'ای میل یا گوگل سے لاگ ان کریں →' : 'Email / Google Sign In →'}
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
                    {lang === 'ur' ? 'ای میل / گوگل لاگ ان و رجسٹریشن →' : 'Email / Google Login & Signup →'}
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

            <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <KashGoLogo size="sm" />
                <span className="text-xs font-semibold text-[#16A34A] shrink-0">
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
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {authTab === 'signup'
                        ? lang === 'ur'
                          ? `${selectedRole === 'passenger' ? 'مسافر' : 'ڈرائیور'} اکاؤنٹ بنائیں`
                          : `Create ${selectedRole === 'passenger' ? 'Passenger' : 'Driver'} Account`
                        : `${selectedRole === 'passenger' ? t('passenger', lang) : t('driver', lang)} ${t('signIn', lang)}`}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {lang === 'ur'
                        ? 'ای میل سے اکاؤنٹ بنانے پر تصدیقی لنک آپ کی ای میل پر بھیجا جائے گا۔'
                        : 'Create an account with your email to receive a verification link, or continue with Google.'}
                    </p>
                  </div>

                  {isCloudConnected && firebaseUser ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        disabled={googleLoading}
                        onClick={() => handleGoogleLogin(selectedRole)}
                        className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>
                          {googleLoading
                            ? 'Opening...'
                            : selectedRole === 'passenger'
                            ? lang === 'ur'
                              ? 'مسافر ایپ کھولیں'
                              : 'Open Passenger App'
                            : lang === 'ur'
                            ? 'ڈرائیور ایپ کھولیں'
                            : 'Open Driver App'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={signOutCloud}
                        className="w-full py-1.5 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        Signed in as {firebaseUser.email} · Sign out
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Sign Up / Sign In Switcher */}
                      <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('signup');
                            setGoogleError('');
                            setEmailInfo('');
                          }}
                          className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            authTab === 'signup'
                              ? 'bg-white dark:bg-slate-900 text-[#16A34A] shadow-xs'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {lang === 'ur' ? 'نیا اکاؤنٹ بنائیں' : 'Create Account'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('signin');
                            setGoogleError('');
                            setEmailInfo('');
                          }}
                          className={`h-9 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            authTab === 'signin'
                              ? 'bg-white dark:bg-slate-900 text-[#16A34A] shadow-xs'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {lang === 'ur' ? 'سائن ان' : 'Sign In'}
                        </button>
                      </div>

                      <form onSubmit={handleEmailAuthSubmit} className="space-y-3">
                        {authTab === 'signup' && (
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              {lang === 'ur' ? 'پورا نام' : 'Full Name'}
                            </label>
                            <input
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder={lang === 'ur' ? 'اپنا نام لکھیں' : 'Enter your full name'}
                              className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                              required
                            />
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            {t('email', lang)}
                          </label>
                          <input
                            type="email"
                            autoComplete="email"
                            value={authEmail}
                            onChange={(e) => setAuthEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              {t('password', lang)}
                            </label>
                            {authTab === 'signin' && (
                              <button
                                type="button"
                                onClick={handleForgotPassword}
                                className="text-[11px] font-semibold text-[#16A34A] hover:underline cursor-pointer"
                              >
                                {lang === 'ur' ? 'پاس ورڈ بھول گئے؟' : 'Forgot password?'}
                              </button>
                            )}
                          </div>
                          <input
                            type="password"
                            autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder={
                              authTab === 'signup'
                                ? 'Minimum 6 characters'
                                : 'Enter your password'
                            }
                            minLength={6}
                            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={emailLoading}
                          className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {emailLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Mail className="w-4 h-4" />
                          )}
                          <span>
                            {emailLoading
                              ? lang === 'ur'
                                ? 'انتظار کریں...'
                                : 'Please wait...'
                              : authTab === 'signup'
                              ? lang === 'ur'
                                ? 'اکاؤنٹ بنائیں اور تصدیقی لنک بھیجیں'
                                : 'Create Account & Send Link'
                              : t('signIn', lang)}
                          </span>
                        </button>
                      </form>

                      <div className="relative flex py-0.5 items-center">
                        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                        <span className="shrink mx-3 text-[11px] text-slate-400">
                          {lang === 'ur' ? 'یا' : 'or'}
                        </span>
                        <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                      </div>

                      <button
                        type="button"
                        disabled={googleLoading}
                        onClick={() => handleGoogleLogin(selectedRole)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-[#16A34A] text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span>
                          {googleLoading
                            ? 'Connecting Google...'
                            : lang === 'ur'
                            ? 'گوگل کے ساتھ جاری رکھیں'
                            : 'Continue with Google'}
                        </span>
                      </button>
                    </>
                  )}

                  {emailInfo && (
                    <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 text-xs text-green-800 dark:text-green-200 font-medium">
                      {emailInfo}
                    </div>
                  )}

                  {googleError && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 space-y-2">
                      <p className="text-xs text-red-700 dark:text-red-300 font-medium">{googleError}</p>
                      {isUnauthorizedDomainError && currentHostname && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-red-200/70 dark:border-red-800/70 text-[11px] text-red-700 dark:text-red-300">
                          <span>
                            Add <strong className="font-mono-nums">{currentHostname}</strong> in Firebase Console → Authentication → Settings → Authorized domains.
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyDomain}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-red-300 dark:border-red-700 font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedDomain ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedDomain ? 'Copied' : 'Copy Domain'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedRole === 'driver' && !isCloudConnected && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('signup');
                          setGoogleError('');
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-dashed border-[#16A34A] text-[#16A34A] hover:bg-green-50 dark:hover:bg-green-950/30 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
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
          <span>© {new Date().getFullYear()} Safar-e-Kashmir · Azad Kashmir</span>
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
