import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Car,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCheck2,
  Globe,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Moon,
  Navigation,
  Package,
  Phone,
  Power,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Sun,
  Upload,
  User,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useKashGo } from '../../store/KashGoContext';
import {
  acceptPassengerFareDirectly,
  cancelRide,
  createSupportTicket,
  ratePassenger,
  registerDriver,
  sendChatMessage,
  submitOffer,
  toggleDriverOnline,
  topUpDriverWallet,
  triggerSOS,
  updateDriverGPSPosition,
  updateRideStatus,
  verifyDriverPhone,
} from '../../services/api';
import { DRIVER_AVATARS, KASHMIR_PLACES } from '../../data/mockData';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { PhoneOtpVerifier } from '../../components/PhoneOtpVerifier';
import { DriverPolicyModal } from '../../components/DriverPolicyModal';
import { EmergencySosModal } from '../../components/EmergencySosModal';
import { CityName, Ride, VehicleType } from '../../types';
import {
  CITIES,
  formatPKR,
  formatShortDateTime,
  getPlaceLatLng,
  vehicleLabel,
} from '../../utils/helpers';
import { t } from '../../utils/i18n';
import { KashGoLogo } from '../../components/KashGoLogo';
import { Avatar } from '../../components/Avatar';
import { SimulatedMap } from '../../components/SimulatedMap';

type DriverTab = 'home' | 'earnings' | 'support' | 'profile';

interface DriverAppProps {
  startInRegistration?: boolean;
  onFinishRegistration?: () => void;
}

export const DriverApp: React.FC<DriverAppProps> = ({
  startInRegistration = false,
  onFinishRegistration,
}) => {
  const {
    state,
    setState,
    session,
    setSession,
    firebaseUser,
    isCloudConnected,
    cloudSyncError,
    clearCloudSyncError,
    signOutCloud,
    toggleDarkMode,
    toggleLanguage,
    switchRole,
  } = useKashGo();
  const lang = session.language;

  const hasCloudDriverProfile =
    !isCloudConnected ||
    !firebaseUser ||
    state.drivers.some((d) => d.id === firebaseUser.uid);

  const [showRegistration, setShowRegistration] = useState(
    startInRegistration || !hasCloudDriverProfile
  );
  useEffect(() => {
    if (startInRegistration) {
      setShowRegistration(true);
    } else {
      setShowRegistration(!hasCloudDriverProfile);
    }
  }, [startInRegistration, hasCloudDriverProfile]);

  const driver = useMemo(
    () =>
      state.drivers.find(
        (d) =>
          d.id === session.driverAuthId ||
          (firebaseUser ? d.id === firebaseUser.uid : false)
      ),
    [state.drivers, session.driverAuthId, firebaseUser]
  );

  const driverId = driver?.id || '';

  const [tab, setTab] = useState<DriverTab>('home');
  const [skippedRideIds, setSkippedRideIds] = useState<string[]>([]);
  const [counterPrices, setCounterPrices] = useState<Record<string, string>>({});
  const [countdownTick, setCountdownTick] = useState(45);
  const lastGpsSyncRef = useRef<number>(0);

  // Chat & Call & SOS
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [showCall, setShowCall] = useState(false);
  const [sosMsg, setSosMsg] = useState('');
  const [showSosModal, setShowSosModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Passenger unreachable');
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');
  const [reviewRide, setReviewRide] = useState<Ride | null>(null);
  const [passengerStars, setPassengerStars] = useState(5);
  const [passengerComment, setPassengerComment] = useState('');

  // Support ticket
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSent, setTicketSent] = useState('');

  // Top Up Wallet modal
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpMethod, setTopUpMethod] = useState<'jazzcash' | 'easypaisa'>('jazzcash');
  const [topUpAmount, setTopUpAmount] = useState(1000);
  const [topUpAccount, setTopUpAccount] = useState('0300-5512345');
  const [topUpSuccessMsg, setTopUpSuccessMsg] = useState('');

  // Registration form state
  const [regName, setRegName] = useState(firebaseUser?.displayName || '');
  const [regCnic, setRegCnic] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPhoneVerified, setRegPhoneVerified] = useState(Boolean(firebaseUser?.phoneNumber));
  const [showProfilePhoneVerify, setShowProfilePhoneVerify] = useState(false);
  const [profilePhoneInput, setProfilePhoneInput] = useState('');
  const [regCity, setRegCity] = useState<CityName>('Muzaffarabad');
  const [regVehicleType, setRegVehicleType] = useState<VehicleType>('car');
  const [regModel, setRegModel] = useState('');
  const [regPlate, setRegPlate] = useState('');
  const [regLicenseFile, setRegLicenseFile] = useState('AJK-License-Front.jpg');
  const [regVehicleFile, setRegVehicleFile] = useState('SmartCard-Registration.jpg');
  const [regPhoto, setRegPhoto] = useState(DRIVER_AVATARS[1]);

  // Countdown tick for incoming requests
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownTick((c) => (c <= 1 ? 45 : c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Active assigned ride for this driver
  const activeRide: Ride | undefined = useMemo(
    () =>
      driverId
        ? state.rides.find(
            (r) =>
              r.driverId === driverId &&
              ['driver_arriving', 'driver_arrived', 'in_progress'].includes(r.status)
          )
        : undefined,
    [state.rides, driverId]
  );

  // Real live GPS tracking when driver is online or in an active ride
  const shouldWatchGps = Boolean(
    driver && driver.status === 'Approved' && (driver.isOnline || activeRide)
  );
  useEffect(() => {
    if (!shouldWatchGps || !driverId || !('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastGpsSyncRef.current < 8000) return;
        lastGpsSyncRef.current = now;
        updateDriverGPSPosition(
          setState,
          driverId,
          pos.coords.latitude,
          pos.coords.longitude
        );
      },
      () => {
        // Ignore transient GPS watch warnings
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [shouldWatchGps, driverId, setState]);

  // Incoming searching rides (driver's city prioritized first, then all AJK rides)
  const incomingRequests = useMemo(() => {
    if (!driver || !driver.isOnline || driver.status !== 'Approved' || activeRide) return [];
    return state.rides
      .filter((r) => r.status === 'searching' && !skippedRideIds.includes(r.id))
      .sort((a, b) => {
        const aLocal = a.city === driver.city ? 0 : 1;
        const bLocal = b.city === driver.city ? 0 : 1;
        if (aLocal !== bLocal) return aLocal - bLocal;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [state.rides, driver, activeRide, skippedRideIds]);

  const driverRides = useMemo(
    () => (driverId ? state.rides.filter((r) => r.driverId === driverId) : []),
    [state.rides, driverId]
  );

  const todayStr = new Date().toDateString();
  const todayEarnings = useMemo(
    () =>
      driverRides
        .filter(
          (r) =>
            r.status === 'completed' &&
            new Date(r.completedAt || r.createdAt).toDateString() === todayStr
        )
        .reduce((acc, r) => acc + r.driverPayout, 0),
    [driverRides, todayStr]
  );

  const weekEarnings = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86400000;
    return driverRides
      .filter(
        (r) =>
          r.status === 'completed' &&
          new Date(r.completedAt || r.createdAt).getTime() >= weekAgo
      )
      .reduce((acc, r) => acc + r.driverPayout, 0);
  }, [driverRides]);

  const visibleAnnouncements = useMemo(
    () => state.announcements.filter((a) => a.target === 'all' || a.target === 'drivers'),
    [state.announcements]
  );

  const driverTickets = useMemo(
    () => (driverId ? state.tickets.filter((tk) => tk.senderId === driverId) : []),
    [state.tickets, driverId]
  );

  const driverWalletTx = useMemo(
    () => (driverId ? state.walletTransactions.filter((w) => w.driverId === driverId) : []),
    [state.walletTransactions, driverId]
  );

  const isWalletBlocked = (driver?.walletBalance ?? 0) < state.pricing.minWalletBalance;

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!policyAccepted) {
      setShowPolicyModal(true);
      return;
    }
    const created = registerDriver(setState, {
      name: regName.trim() || 'New Driver',
      cnic: regCnic.trim(),
      phone: regPhone.trim(),
      phoneVerified: regPhoneVerified,
      city: regCity,
      vehicleType: regVehicleType,
      vehicleModel: regModel.trim() || 'Suzuki Alto',
      plateNumber: regPlate.trim() || 'MZD-9901',
      licenseDoc: regLicenseFile,
      vehicleDoc: regVehicleFile,
      photo: regPhoto,
    });
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === created.id ? { ...d, policyAcceptedAt: new Date().toISOString() } : d
      ),
    }));
    setSession((s) => ({ ...s, driverAuthId: created.id, activeRole: 'driver' }));
    setShowRegistration(false);
    onFinishRegistration?.();
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRide || !driver || !chatText.trim()) return;
    sendChatMessage(setState, activeRide.id, 'driver', driver.name, chatText.trim());
    setChatText('');
  };

  const handleDriverSOS = () => {
    if (!activeRide || !driver) return;
    const sosId = triggerSOS(setState, {
      rideId: activeRide.id,
      triggeredBy: 'driver',
      passengerName: activeRide.passengerName,
      passengerPhone: activeRide.passengerPhone,
      driverName: driver.name,
      driverPhone: driver.phone,
      city: activeRide.city,
      locationLabel: `${activeRide.pickup.name} → ${activeRide.dropoff.name}`,
      x: driver.x,
      y: driver.y,
    });
    setSosMsg(`SOS ${sosId} alerted Admin Safety Team!`);
    setTimeout(() => setSosMsg(''), 4000);
  };

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driver || !ticketSubject.trim() || !ticketMessage.trim()) return;
    createSupportTicket(setState, {
      senderRole: 'driver',
      senderId: driver.id,
      senderName: driver.name,
      senderPhone: driver.phone,
      subject: ticketSubject.trim(),
      message: ticketMessage.trim(),
    });
    setTicketSubject('');
    setTicketMessage('');
    setTicketSent('Ticket sent to Safar-e-Kashmir Admin.');
    setTimeout(() => setTicketSent(''), 3500);
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex justify-center sm:py-4">
      <div className="w-full max-w-[420px] min-h-screen sm:min-h-[820px] sm:max-h-[880px] sm:rounded-3xl bg-white dark:bg-slate-900 sm:border border-slate-200 dark:border-slate-800 shadow-lg flex flex-col relative overflow-hidden">
        {/* Top Bar */}
        <header className="h-14 px-2.5 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5 bg-white/95 dark:bg-slate-900/95 shrink-0 z-20">
          <div className="flex items-center gap-1.5 shrink-0">
            <KashGoLogo size="sm" />
            <span className="hidden sm:inline text-[11px] font-bold text-[#16A34A]">
              {t('driver', lang)}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            {!showRegistration && driver && (
              <button
                type="button"
                disabled={driver.status !== 'Approved'}
                onClick={() => {
                  if (!driver.isOnline && isWalletBlocked) {
                    setShowTopUp(true);
                    return;
                  }
                  toggleDriverOnline(setState, driver.id);
                }}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  driver.status !== 'Approved'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : !driver.isOnline && isWalletBlocked
                    ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800'
                    : driver.isOnline
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Power className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {!driver.isOnline && isWalletBlocked
                    ? 'Top Up'
                    : driver.isOnline
                    ? t('online', lang)
                    : t('offline', lang)}
                </span>
              </button>
            )}
            <PWAInstallButton lang={lang} compact />
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle Light or Dark mode"
              title={session.darkMode ? t('lightMode', lang) : t('darkMode', lang)}
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#16A34A] cursor-pointer shrink-0"
            >
              {session.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => switchRole(null)}
              aria-label={t('switchRole', lang)}
              title={t('switchRole', lang)}
              className="w-8 h-8 sm:w-auto sm:px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold hover:border-[#16A34A] inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('switchRole', lang)}</span>
            </button>
          </div>
        </header>

        {/* Registration Screen OR Main Driver Flow */}
        {showRegistration ? (
          <main className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Driver Registration</h2>
              <button
                type="button"
                onClick={() => {
                  onFinishRegistration?.();
                  if (!driver) {
                    switchRole(null);
                  } else {
                    setShowRegistration(false);
                  }
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              {/* Profile photo pick */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Profile Photo
                </label>
                <div className="flex items-center gap-2">
                  {DRIVER_AVATARS.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setRegPhoto(url)}
                      className={`rounded-full p-0.5 border-2 cursor-pointer ${
                        regPhoto === url ? 'border-[#16A34A]' : 'border-transparent'
                      }`}
                    >
                      <Avatar src={url} name={`Driver ${idx + 1}`} size="sm" />
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Full Name (e.g. Raja Adeel)"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                required
              />
              <input
                type="text"
                value={regCnic}
                onChange={(e) => setRegCnic(e.target.value)}
                placeholder="CNIC (e.g. 82201-1234567-1)"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-nums"
                required
              />
              <PhoneOtpVerifier
                phone={regPhone}
                onPhoneChange={(val) => {
                  setRegPhone(val);
                  setRegPhoneVerified(false);
                }}
                verifiedPhone={firebaseUser?.phoneNumber || undefined}
                isVerified={regPhoneVerified}
                lang={lang}
                placeholder="Phone (e.g. 0345-5123456)"
                required
                onVerified={(formatted) => {
                  setRegPhone(formatted);
                  setRegPhoneVerified(true);
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={regCity}
                  onChange={(e) => setRegCity(e.target.value as CityName)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={regVehicleType}
                  onChange={(e) => setRegVehicleType(e.target.value as VehicleType)}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option value="bike">Bike</option>
                  <option value="rickshaw">Rickshaw</option>
                  <option value="car">Car</option>
                  <option value="ac_car">AC Car</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={regModel}
                  onChange={(e) => setRegModel(e.target.value)}
                  placeholder="Vehicle Model (Alto VXR)"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  required
                />
                <input
                  type="text"
                  value={regPlate}
                  onChange={(e) => setRegPlate(e.target.value)}
                  placeholder="Number Plate (MZD-4812)"
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-nums uppercase"
                  required
                />
              </div>

              {/* Document Upload UI */}
              <div className="grid grid-cols-2 gap-2">
                <label className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1 cursor-pointer hover:border-[#16A34A]">
                  <Upload className="w-4 h-4 mx-auto text-[#16A34A]" />
                  <div className="text-[11px] font-semibold">Driving License</div>
                  <div className="text-[10px] text-slate-400 truncate">{regLicenseFile}</div>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) =>
                      setRegLicenseFile(e.target.files?.[0]?.name || 'AJK-License.jpg')
                    }
                  />
                </label>
                <label className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1 cursor-pointer hover:border-[#16A34A]">
                  <Upload className="w-4 h-4 mx-auto text-[#16A34A]" />
                  <div className="text-[11px] font-semibold">Vehicle Docs</div>
                  <div className="text-[10px] text-slate-400 truncate">{regVehicleFile}</div>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) =>
                      setRegVehicleFile(e.target.files?.[0]?.name || 'Vehicle-Reg.jpg')
                    }
                  />
                </label>
              </div>

              {/* Commission Policy & Essential Guidelines Consent (Urdu & English) */}
              <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#0B3B24] dark:text-emerald-300">
                    {lang === 'ur' ? 'کمیشن پالیسی و ہدایات' : 'Commission Policy & Guidelines'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPolicyModal(true)}
                    className="text-[11px] font-bold text-[#16A34A] underline cursor-pointer"
                  >
                    {lang === 'ur' ? 'اردو / English میں پڑھیں' : 'Read UR / EN'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  • First <strong>{state.pricing.onboardingZeroCommissionDays ?? 30} days</strong>: <strong>0%</strong> commission.{' '}
                  • Up to Rs. {state.pricing.premiumThresholdPkr ?? 1000}: <strong>{state.pricing.commissionPercent}%</strong>.{' '}
                  • Above Rs. {state.pricing.premiumThresholdPkr ?? 1000}: <strong>{state.pricing.premiumCommissionPercent ?? 10}%</strong>.
                </p>
                <label className="flex items-start gap-2 text-[11px] font-semibold cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={policyAccepted}
                    onChange={(e) => setPolicyAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#16A34A]"
                    required
                  />
                  <span>
                    {lang === 'ur'
                      ? 'میں نے سفرِ کشمیر کی کمیشن پالیسی اور ڈرائیور ہدایات پڑھ لی ہیں اور متفق ہوں۔'
                      : 'I have read and agree to the Safar-e-Kashmir Commission Policy & Guidelines.'}
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={!policyAccepted}
                className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Submit Application for Approval
              </button>
            </form>
          </main>
        ) : !driver ? (
          <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No active driver profile found. Register your vehicle or sign in with your Google Driver account.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowRegistration(true)}
                className="px-4 py-2.5 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
              >
                Register Vehicle
              </button>
              <button
                type="button"
                onClick={() => switchRole(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          </main>
        ) : (
          <>
            <main className="flex-1 overflow-y-auto p-4 pb-20 space-y-4">
              {cloudSyncError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start justify-between gap-2 text-xs text-red-700 dark:text-red-200">
                  <span>{cloudSyncError}</span>
                  <button
                    type="button"
                    onClick={clearCloudSyncError}
                    className="shrink-0 p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900 cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* TAB 1: Home / Requests */}
              {tab === 'home' && (
                <>
                  {/* Driver identity bar */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar src={driver.photo} name={driver.name} size="sm" />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{driver.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {driver.vehicleModel} · {driver.plateNumber}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                      {driver.city} · ★ {driver.rating}
                    </span>
                  </div>

                  {/* Announcements */}
                  {visibleAnnouncements.length > 0 && (
                    <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900 flex items-start gap-2">
                      <Megaphone className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <p className="font-semibold">{visibleAnnouncements[0].title}</p>
                        <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                          {visibleAnnouncements[0].message}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Approval Gate Banner */}
                  {driver.status !== 'Approved' && (
                    <div
                      className={`p-4 rounded-2xl border space-y-2 ${
                        driver.status === 'Pending'
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                          : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-sm">
                        {driver.status === 'Pending' ? (
                          <Clock className="w-4 h-4 text-amber-600" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-600" />
                        )}
                        <span>
                          {driver.status === 'Pending'
                            ? t('pendingApprovalTitle', lang)
                            : `Account ${driver.status}`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {driver.status === 'Pending'
                          ? t('pendingApprovalBody', lang)
                          : driver.rejectionReason || 'Contact Safar-e-Kashmir Admin for assistance.'}
                      </p>
                      {driver.status === 'Rejected' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRegName(driver.name);
                            setRegCnic(driver.cnic);
                            setRegPhone(driver.phone);
                            setRegCity(driver.city);
                            setRegVehicleType(driver.vehicleType);
                            setRegModel(driver.vehicleModel);
                            setRegPlate(driver.plateNumber);
                            setShowRegistration(true);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                        >
                          Edit &amp; Resubmit Application
                        </button>
                      )}
                    </div>
                  )}

                  {/* Low/Negative Wallet Balance Block Banner */}
                  {driver.status === 'Approved' && isWalletBlocked && (
                    <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Wallet Below Minimum Limit ({formatPKR(state.pricing.minWalletBalance)})</span>
                        </div>
                        <span className="text-xs font-mono-nums font-extrabold text-red-600">
                          {formatPKR(driver.walletBalance)}
                        </span>
                      </div>
                      <p className="text-[11px] text-red-700/90 dark:text-red-200/90">
                        Safar-e-Kashmir: 0% for first {state.pricing.onboardingZeroCommissionDays ?? 30} days, {state.pricing.commissionPercent}% up to Rs. {state.pricing.premiumThresholdPkr ?? 1000}, and {state.pricing.premiumCommissionPercent ?? 10}% above Rs. {state.pricing.premiumThresholdPkr ?? 1000}. Top up via JazzCash or Easypaisa to go Online.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowTopUp(true)}
                        className="w-full min-h-[38px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Top up wallet
                      </button>
                    </div>
                  )}

                  {/* Today's Earnings Summary */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{t('todayEarnings', lang)}</div>
                      <div className="text-lg font-extrabold font-mono-nums text-[#16A34A] mt-0.5">
                        {formatPKR(todayEarnings)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-slate-500">Wallet Balance</div>
                        <div
                          className={`text-lg font-extrabold font-mono-nums mt-0.5 ${
                            driver.walletBalance < state.pricing.minWalletBalance
                              ? 'text-red-600'
                              : ''
                          }`}
                        >
                          {formatPKR(driver.walletBalance)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTopUp(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-green-50 dark:bg-green-950/60 text-[#16A34A] text-[11px] font-bold hover:bg-green-100 cursor-pointer shrink-0"
                      >
                        + Top up
                      </button>
                    </div>
                  </div>

                  {/* Map */}
                  <SimulatedMap
                    city={driver.city}
                    drivers={[driver]}
                    activeRide={activeRide}
                    places={KASHMIR_PLACES}
                    heightClass="h-40"
                  />

                  {/* Active Trip Screen */}
                  {activeRide ? (
                    <div className="p-4 rounded-2xl border border-green-300 dark:border-green-800 bg-green-50/40 dark:bg-green-950/20 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#16A34A] inline-flex items-center gap-1.5">
                          {activeRide.serviceType === 'courier' && <Package className="w-3.5 h-3.5" />}
                          <span>
                            {activeRide.serviceType === 'courier'
                              ? 'Courier Delivery'
                              : activeRide.serviceType === 'intercity'
                              ? 'City-to-City Trip'
                              : 'Active Trip'}{' '}
                            · {activeRide.id}
                          </span>
                        </span>
                        <span className="text-sm font-extrabold font-mono-nums">
                          {formatPKR(activeRide.finalFare)}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="font-semibold">
                          {activeRide.serviceType === 'courier' ? 'Sender' : 'Passenger'}:{' '}
                          {activeRide.passengerName} (★ {activeRide.passengerRating})
                        </div>
                        <div className="text-slate-600 dark:text-slate-300">
                          {activeRide.pickup.name} → {activeRide.dropoff.name} ({activeRide.distanceKm} km)
                        </div>
                        {activeRide.serviceType === 'intercity' && activeRide.intercityDetails && (
                          <div className="text-[11px] font-semibold text-[#16A34A]">
                            Intercity:{' '}
                            {activeRide.intercityDetails.rideShareMode === 'shared'
                              ? `Shared (${activeRide.intercityDetails.seats} seat${activeRide.intercityDetails.seats > 1 ? 's' : ''})`
                              : 'Private Full Car'}
                          </div>
                        )}
                        {activeRide.serviceType === 'courier' && activeRide.courierDetails && (
                          <div className="p-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-green-200 dark:border-green-900 text-[11px] space-y-0.5">
                            <div className="font-semibold text-[#16A34A]">
                              Parcel: {activeRide.courierDetails.parcelType} · {activeRide.courierDetails.packageSize}
                              {activeRide.courierDetails.fragile ? ' · Fragile' : ''}
                            </div>
                            <div className="text-slate-600 dark:text-slate-300">
                              Receiver: {activeRide.courierDetails.recipientName} ({activeRide.courierDetails.recipientPhone})
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Google Maps Navigation */}
                      {(() => {
                        const targetPlace =
                          activeRide.status === 'in_progress'
                            ? activeRide.dropoff
                            : activeRide.pickup;
                        const targetLL = getPlaceLatLng(targetPlace);
                        const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${targetLL.lat},${targetLL.lng}&travelmode=driving`;
                        return (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-2 hover:border-[#16A34A]"
                          >
                            <Navigation className="w-4 h-4 text-[#16A34A]" />
                            <span>
                              Open Maps to{' '}
                              {activeRide.status === 'in_progress' ? 'Drop-off' : 'Pickup'} ({activeRide.distanceKm} km)
                            </span>
                          </a>
                        );
                      })()}

                      {/* Call / Chat / SOS */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCall(true)}
                          className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#16A34A]" />
                          <span>{t('call', lang)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowChat(true)}
                          className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#16A34A]" />
                          <span>
                            {t('chat', lang)} ({activeRide.chatMessages.length})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowSosModal(true)}
                          className="min-h-[42px] rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>SOS / 15</span>
                        </button>
                      </div>

                      {sosMsg && (
                        <div className="p-2 rounded-lg bg-red-100 text-red-700 text-xs font-semibold">
                          {sosMsg}
                        </div>
                      )}

                      {/* OTP Gate when Driver Arrived */}
                      {activeRide.status === 'driver_arrived' && activeRide.rideOtp && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-1.5">
                          <label className="text-[11px] font-bold text-[#0B3B24] dark:text-emerald-200 block">
                            {lang === 'ur'
                              ? 'مسافر سے 4 ہندسوں کا Ride OTP لے کر درج کریں:'
                              : 'Ask passenger for 4-digit Ride OTP:'}
                          </label>
                          <input
                            type="text"
                            maxLength={4}
                            value={otpInput}
                            onChange={(e) => {
                              setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                              setOtpError('');
                            }}
                            placeholder="e.g. 4827"
                            className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center text-sm font-mono-nums font-bold tracking-widest"
                          />
                          {otpError && (
                            <p className="text-[11px] font-semibold text-red-600">{otpError}</p>
                          )}
                        </div>
                      )}

                      {/* Trip Progression CTA */}
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {activeRide.status === 'driver_arriving' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateRideStatus(setState, activeRide.id, 'driver_arrived', driver.name)
                            }
                            className="col-span-2 min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-xs cursor-pointer"
                          >
                            {t('arrived', lang)}
                          </button>
                        )}
                        {activeRide.status === 'driver_arrived' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (activeRide.rideOtp && otpInput.trim() !== activeRide.rideOtp) {
                                setOtpError(
                                  lang === 'ur'
                                    ? 'غلط OTP! براہِ کرم مسافر سے درست کوڈ پوچھیں۔'
                                    : 'Incorrect OTP! Please verify the 4-digit code with passenger.'
                                );
                                return;
                              }
                              setOtpInput('');
                              setOtpError('');
                              updateRideStatus(setState, activeRide.id, 'in_progress', driver.name);
                            }}
                            className="col-span-2 min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-xs cursor-pointer"
                          >
                            {t('startRide', lang)}
                          </button>
                        )}
                        {activeRide.status === 'in_progress' && (
                          <button
                            type="button"
                            onClick={() => {
                              const finishing = activeRide;
                              updateRideStatus(setState, activeRide.id, 'completed', driver.name);
                              setReviewRide(finishing);
                              setPassengerStars(5);
                              setPassengerComment('');
                            }}
                            className="col-span-2 min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-xs cursor-pointer"
                          >
                            {t('completeRide', lang)}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowCancelModal(true)}
                          className="col-span-2 min-h-[44px] rounded-xl border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          {t('cancelRide', lang)}
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Incoming Ride Requests Feed */
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold">
                          Incoming Ride Requests ({incomingRequests.length})
                        </h3>
                        {driver.isOnline && (
                          <span className="text-[11px] font-mono-nums text-slate-500">
                            Timer {countdownTick}s
                          </span>
                        )}
                      </div>

                      {!driver.isOnline ? (
                        <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
                          <p className="text-xs text-slate-500">
                            {driver.status !== 'Approved'
                              ? 'Waiting for Admin approval before going online.'
                              : isWalletBlocked
                              ? `Cannot go online while wallet (${formatPKR(
                                  driver.walletBalance
                                )}) is below ${formatPKR(state.pricing.minWalletBalance)}.`
                              : 'You are currently Offline. Tap Online above to receive ride requests.'}
                          </p>
                          {driver.status === 'Approved' && isWalletBlocked ? (
                            <button
                              type="button"
                              onClick={() => setShowTopUp(true)}
                              className="px-4 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                            >
                              Top up wallet
                            </button>
                          ) : (
                            driver.status === 'Approved' && (
                              <button
                                type="button"
                                onClick={() => toggleDriverOnline(setState, driver.id)}
                                className="px-4 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                              >
                                {t('goOnline', lang)}
                              </button>
                            )
                          )}
                        </div>
                      ) : incomingRequests.length === 0 ? (
                        <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                          Waiting for live passenger requests nearby...
                        </div>
                      ) : (
                        incomingRequests.map((req) => {
                          const alreadyCountered = req.offers.find(
                            (o) => o.driverId === driver.id
                          );
                          const customPrice =
                            counterPrices[req.id] ?? String(req.offeredFare + 40);
                          return (
                            <div
                              key={req.id}
                              className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-xs font-bold inline-flex items-center gap-1.5">
                                    {req.serviceType === 'courier' && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold inline-flex items-center gap-1">
                                        <Package className="w-3 h-3" />
                                        COURIER
                                      </span>
                                    )}
                                    {req.serviceType === 'intercity' && (
                                      <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold">
                                        CITY-TO-CITY
                                      </span>
                                    )}
                                    <span>
                                      {req.passengerName} · ★ {req.passengerRating}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    {req.city} · {vehicleLabel(req.vehicleType, lang)} ·{' '}
                                    {req.distanceKm} km
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-lg font-extrabold font-mono-nums text-[#16A34A]">
                                    {formatPKR(req.offeredFare)}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {req.serviceType === 'courier' ? 'Delivery Offer' : 'Passenger Offer'}
                                  </div>
                                </div>
                              </div>

                              <div className="text-xs space-y-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950">
                                <div>
                                  <span className="text-slate-400">From:</span>{' '}
                                  <strong>{req.pickup.name}</strong>
                                </div>
                                <div>
                                  <span className="text-slate-400">To:</span>{' '}
                                  <strong>{req.dropoff.name}</strong>
                                </div>
                                {req.serviceType === 'courier' && req.courierDetails && (
                                  <div className="pt-1 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                                    <strong>Parcel:</strong> {req.courierDetails.parcelType} ({req.courierDetails.packageSize}
                                    {req.courierDetails.fragile ? ', Fragile' : ''}) ·{' '}
                                    <strong>Receiver:</strong> {req.courierDetails.recipientName}
                                  </div>
                                )}
                              </div>

                              {alreadyCountered && (
                                <p className="text-[11px] font-semibold text-[#16A34A]">
                                  Your offer sent: {formatPKR(alreadyCountered.offeredFare)} (waiting
                                  for passenger)
                                </p>
                              )}

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    acceptPassengerFareDirectly(setState, req.id, driver)
                                  }
                                  className="min-h-[42px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold cursor-pointer"
                                >
                                  {t('acceptOffer', lang)} ({formatPKR(req.offeredFare)})
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSkippedRideIds((ids) => [...ids, req.id])
                                  }
                                  className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                                >
                                  {t('skip', lang)}
                                </button>
                              </div>

                              {/* Counter offer bar */}
                              {(() => {
                                const minCounterFare =
                                  req.serviceType === 'intercity' &&
                                  req.intercityDetails?.rideShareMode === 'shared'
                                    ? 150
                                    : state.pricing.vehicles[req.vehicleType].minimumFare;
                                const counterNum = Number(customPrice);
                                const isCounterInvalid =
                                  customPrice.trim() === '' ||
                                  !Number.isFinite(counterNum) ||
                                  counterNum < minCounterFare;
                                return (
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <input
                                        type="number"
                                        min={minCounterFare}
                                        value={customPrice}
                                        onChange={(e) =>
                                          setCounterPrices((prev) => ({
                                            ...prev,
                                            [req.id]: e.target.value,
                                          }))
                                        }
                                        onBlur={() => {
                                          if (isCounterInvalid) {
                                            setCounterPrices((prev) => ({
                                              ...prev,
                                              [req.id]: String(minCounterFare),
                                            }));
                                          }
                                        }}
                                        className={`flex-1 h-9 px-3 rounded-lg border bg-white dark:bg-slate-950 text-xs font-mono-nums ${
                                          isCounterInvalid
                                            ? 'border-red-500 text-red-600'
                                            : 'border-slate-200 dark:border-slate-700'
                                        }`}
                                      />
                                      <button
                                        type="button"
                                        disabled={isCounterInvalid}
                                        onClick={() =>
                                          submitOffer(
                                            setState,
                                            req.id,
                                            driver,
                                            Math.max(minCounterFare, Math.round(counterNum)),
                                            3
                                          )
                                        }
                                        className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                      >
                                        {t('counterOffer', lang)}
                                      </button>
                                    </div>
                                    {isCounterInvalid && (
                                      <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                                        {lang === 'ur'
                                          ? `کم از کم کرایہ ${formatPKR(minCounterFare)} ہے`
                                          : `Minimum fare is ${formatPKR(minCounterFare)}`}
                                      </p>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: Earnings */}
              {tab === 'earnings' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold">{t('earnings', lang)}</h2>
                    <button
                      type="button"
                      onClick={() => setShowTopUp(true)}
                      className="px-3 py-1.5 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                    >
                      Top up wallet
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">Today</div>
                      <div className="text-lg font-extrabold font-mono-nums text-[#16A34A]">
                        {formatPKR(todayEarnings)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">This Week</div>
                      <div className="text-lg font-extrabold font-mono-nums">
                        {formatPKR(weekEarnings)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">Total Earned</div>
                      <div className="text-lg font-extrabold font-mono-nums">
                        {formatPKR(driver.totalEarnings)}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">
                        Wallet ({state.pricing.commissionPercent}% / {state.pricing.premiumCommissionPercent ?? 10}%)
                      </div>
                      <div
                        className={`text-lg font-extrabold font-mono-nums ${
                          isWalletBlocked ? 'text-red-600' : 'text-[#16A34A]'
                        }`}
                      >
                        {formatPKR(driver.walletBalance)}
                      </div>
                    </div>
                  </div>

                  {/* Commission Policy Quick Banner */}
                  <div className="p-3 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0B3B24] dark:text-emerald-300">
                        Commission: 0% First {state.pricing.onboardingZeroCommissionDays ?? 30}d · {state.pricing.commissionPercent}% (≤ Rs. {state.pricing.premiumThresholdPkr ?? 1000}) · {state.pricing.premiumCommissionPercent ?? 10}% (&gt; Rs. {state.pricing.premiumThresholdPkr ?? 1000})
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Cancelled rides: 0% commission.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPolicyModal(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0B3B24] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      Policy (UR/EN)
                    </button>
                  </div>

                  {/* Wallet Transactions Ledger */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-slate-500">Wallet Commission & Top-ups</h3>
                    {driverWalletTx.length === 0 ? (
                      <p className="text-xs text-slate-400">No wallet transactions yet.</p>
                    ) : (
                      driverWalletTx.slice(0, 8).map((tx) => (
                        <div
                          key={tx.id}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{tx.note}</div>
                            <div className="text-[10px] text-slate-400">
                              {formatShortDateTime(tx.createdAt)} · Bal: {formatPKR(tx.balanceAfter)}
                            </div>
                          </div>
                          <span
                            className={`font-mono-nums font-bold shrink-0 ${
                              tx.amount >= 0 ? 'text-[#16A34A]' : 'text-red-600'
                            }`}
                          >
                            {tx.amount >= 0 ? `+${formatPKR(tx.amount)}` : formatPKR(tx.amount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-slate-500">Completed Trips</h3>
                    {driverRides.filter((r) => r.status === 'completed').length === 0 ? (
                      <p className="text-xs text-slate-400">No completed trips yet.</p>
                    ) : (
                      driverRides
                        .filter((r) => r.status === 'completed')
                        .map((r) => (
                          <div
                            key={r.id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span>
                                {r.pickup.name} → {r.dropoff.name}
                              </span>
                              <span className="font-mono-nums text-[#16A34A]">
                                {formatPKR(r.finalFare)} cash
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono-nums">
                              <span>
                                Commission deducted: -{formatPKR(r.commissionAmount)}
                              </span>
                              <span>Net: {formatPKR(r.driverPayout)}</span>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: Support */}
              {tab === 'support' && (
                <div className="space-y-4">
                  <h2 className="text-base font-bold">{t('support', lang)}</h2>
                  <form
                    onSubmit={handleSupportSubmit}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <input
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="Subject (e.g. Wallet payout / Passenger issue)"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      required
                    />
                    <textarea
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder="Describe your issue..."
                      rows={3}
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      required
                    />
                    {ticketSent && (
                      <p className="text-xs font-semibold text-[#16A34A]">{ticketSent}</p>
                    )}
                    <button
                      type="submit"
                      className="w-full min-h-[44px] rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                    >
                      Submit to Admin Support
                    </button>
                  </form>

                  <div className="space-y-2">
                    {driverTickets.map((tk) => (
                      <div
                        key={tk.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                      >
                        <div className="flex justify-between font-bold">
                          <span>{tk.subject}</span>
                          <span className="text-[#16A34A]">{tk.status}</span>
                        </div>
                        <p className="text-slate-500">{tk.message}</p>
                        {tk.adminReply && (
                          <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-200">
                            <strong>Admin:</strong> {tk.adminReply}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: Profile */}
              {tab === 'profile' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={driver.photo} name={driver.name} size="lg" />
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base font-bold">{driver.name}</h2>
                        <p className="text-xs text-slate-500 font-mono-nums flex flex-wrap items-center gap-1.5">
                          <span>{driver.phone}</span>
                          {driver.phoneVerified ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-[#16A34A]">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              OTP Verified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setProfilePhoneInput(driver.phone);
                                setShowProfilePhoneVerify((v) => !v);
                              }}
                              className="text-[11px] font-sans font-semibold text-amber-600 hover:underline cursor-pointer"
                            >
                              {showProfilePhoneVerify ? 'Close' : 'Verify OTP →'}
                            </button>
                          )}
                        </p>
                        <p className="text-xs font-semibold mt-0.5">
                          ★ {driver.rating} · {driver.totalTrips} trips ·{' '}
                          <span
                            className={
                              driver.status === 'Approved'
                                ? 'text-[#16A34A]'
                                : driver.status === 'Pending'
                                ? 'text-amber-600'
                                : 'text-red-600'
                            }
                          >
                            {driver.status}
                          </span>
                        </p>
                      </div>
                    </div>

                    {showProfilePhoneVerify && (
                      <PhoneOtpVerifier
                        phone={profilePhoneInput}
                        onPhoneChange={setProfilePhoneInput}
                        verifiedPhone={driver.phoneVerified ? driver.phone : undefined}
                        isVerified={Boolean(driver.phoneVerified)}
                        lang={lang}
                        placeholder="03xx-xxxxxxx"
                        onVerified={(formatted) => {
                          verifyDriverPhone(setState, driver.id, formatted);
                          setShowProfilePhoneVerify(false);
                        }}
                      />
                    )}
                  </div>

                  {/* Documents Status */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <h3 className="font-bold text-slate-500">Verification & Documents</h3>
                    <div className="flex justify-between">
                      <span>CNIC</span>
                      <span className="font-mono-nums font-semibold">{driver.cnic}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Driving License</span>
                      <span className="font-mono-nums text-[#16A34A] inline-flex items-center gap-1">
                        <FileCheck2 className="w-3.5 h-3.5" />
                        {driver.licenseDoc}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Vehicle Registration</span>
                      <span className="font-mono-nums text-[#16A34A] inline-flex items-center gap-1">
                        <FileCheck2 className="w-3.5 h-3.5" />
                        {driver.vehicleDoc}
                      </span>
                    </div>
                  </div>

                  {/* Preferences */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <button
                      type="button"
                      onClick={toggleLanguage}
                      className="w-full min-h-[40px] flex items-center justify-between text-sm font-medium cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Globe className="w-4 h-4 text-[#16A34A]" />
                        <span>{t('language', lang)}</span>
                      </span>
                      <span className="text-xs font-bold text-[#16A34A]">
                        {lang === 'en' ? 'English → اردو' : 'اردو → English'}
                      </span>
                    </button>
                    <div className="border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      className="w-full min-h-[40px] flex items-center justify-between text-sm font-medium cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        {session.darkMode ? (
                          <Sun className="w-4 h-4 text-[#16A34A]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#16A34A]" />
                        )}
                        <span>{session.darkMode ? t('lightMode', lang) : t('darkMode', lang)}</span>
                      </span>
                      <span className="text-xs text-slate-500">
                        {session.darkMode ? 'On' : 'Off'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => switchRole('passenger')}
                      className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Switch to Passenger
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void signOutCloud();
                      }}
                      className="min-h-[44px] rounded-xl border border-red-200 dark:border-red-900 text-red-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t('logout', lang)}</span>
                    </button>
                  </div>
                </div>
              )}
            </main>

            {/* Bottom Tab Bar */}
            <nav className="min-h-16 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid grid-cols-4 items-center shrink-0 z-20">
              {(
                [
                  { id: 'home', label: t('requests', lang), icon: Home },
                  { id: 'earnings', label: t('earnings', lang), icon: Wallet },
                  { id: 'support', label: t('support', lang), icon: HelpCircle },
                  { id: 'profile', label: t('profile', lang), icon: User },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      active ? 'text-[#16A34A]' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-[10px] font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </>
        )}

        {/* Chat Drawer */}
        {showChat && activeRide && (
          <div className="absolute inset-0 z-40 bg-black/40 backdrop-blur-xs flex flex-col justify-end">
            <div className="bg-white dark:bg-slate-900 rounded-t-3xl h-[75%] flex flex-col border-t border-slate-200 dark:border-slate-800">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold">Chat with {activeRide.passengerName}</h4>
                  <p className="text-[11px] text-slate-500">{activeRide.pickup.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChat(false)}
                  className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {activeRide.chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[80%] p-2.5 rounded-2xl text-xs ${
                      m.senderRole === 'driver'
                        ? 'ml-auto bg-[#16A34A] text-white rounded-br-xs'
                        : 'mr-auto bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-xs'
                    }`}
                  >
                    <p>{m.text}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={handleSendChat}
                className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Message passenger..."
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="submit"
                  className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Contact Passenger Sheet */}
        {showCall && activeRide && (() => {
          const contactPhone =
            activeRide.passengerPhone || activeRide.courierDetails?.recipientPhone || '';
          return (
            <div className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
              <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 text-center">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#16A34A]">Contact Passenger</span>
                  <button
                    type="button"
                    onClick={() => setShowCall(false)}
                    className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <Avatar name={activeRide.passengerName} size="lg" className="mx-auto" />
                <div>
                  <h3 className="text-base font-bold">{activeRide.passengerName}</h3>
                  <p className="text-xs text-slate-500">{activeRide.pickup.name}</p>
                </div>
                {contactPhone ? (
                  <a
                    href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`}
                    className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call {contactPhone}</span>
                  </a>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Direct phone number is private. Use In-App Chat to reach your passenger.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowCall(false);
                    setShowChat(true);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-[#16A34A] cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-[#16A34A]" />
                  <span>Message Passenger in Chat</span>
                </button>
              </div>
            </div>
          );
        })()}
        {/* Top Up Wallet Modal (JazzCash / Easypaisa) */}
        {showTopUp && driver && (
          <div className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
            <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-base font-bold">Top up wallet</h4>
                  <p className="text-[11px] text-slate-500">
                    Current balance:{' '}
                    <span
                      className={`font-mono-nums font-bold ${
                        isWalletBlocked ? 'text-red-600' : 'text-[#16A34A]'
                      }`}
                    >
                      {formatPKR(driver.walletBalance)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowTopUp(false);
                    setTopUpSuccessMsg('');
                  }}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Payment method */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTopUpMethod('jazzcash')}
                  className={`p-3 rounded-xl border text-xs font-bold text-center cursor-pointer ${
                    topUpMethod === 'jazzcash'
                      ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  JazzCash
                </button>
                <button
                  type="button"
                  onClick={() => setTopUpMethod('easypaisa')}
                  className={`p-3 rounded-xl border text-xs font-bold text-center cursor-pointer ${
                    topUpMethod === 'easypaisa'
                      ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Easypaisa
                </button>
              </div>

              {/* Preset amounts */}
              <div className="grid grid-cols-3 gap-2">
                {[500, 1000, 2000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTopUpAmount(amt)}
                    className={`py-2 rounded-xl border text-xs font-mono-nums font-bold cursor-pointer ${
                      topUpAmount === amt
                        ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Rs. {amt}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                <input
                  type="number"
                  min={50}
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(Number(e.target.value) || 0)}
                  placeholder="Custom Amount (PKR)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-nums"
                />
                <input
                  type="tel"
                  value={topUpAccount}
                  onChange={(e) => setTopUpAccount(e.target.value)}
                  placeholder={`${
                    topUpMethod === 'jazzcash' ? 'JazzCash' : 'Easypaisa'
                  } Mobile Number (03XX-XXXXXXX)`}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-nums"
                />
              </div>

              {topUpSuccessMsg && (
                <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-950/40 text-[#16A34A] text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{topUpSuccessMsg}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (topUpAmount <= 0 || !driver) return;
                  topUpDriverWallet(setState, driver.id, topUpAmount, topUpMethod, topUpAccount);
                  setTopUpSuccessMsg(
                    `Recorded ${formatPKR(topUpAmount)} via ${
                      topUpMethod === 'jazzcash' ? 'JazzCash' : 'Easypaisa'
                    }!`
                  );
                  setTimeout(() => {
                    setShowTopUp(false);
                    setTopUpSuccessMsg('');
                  }, 1200);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Wallet Top-Up ({formatPKR(topUpAmount)})
              </button>
            </div>
          </div>
        )}

        {/* Driver Cancel Reason Modal */}
        {showCancelModal && activeRide && driver && (
          <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 shadow-2xl">
              <h4 className="text-base font-bold">
                {lang === 'ur' ? 'سواری منسوخ کریں؟' : 'Cancel Ride?'}
              </h4>
              <div className="space-y-2">
                {[
                  { value: 'Passenger unreachable', ur: 'مسافر سے رابطہ نہیں ہو رہا' },
                  { value: 'Vehicle issue', ur: 'گاڑی میں مسئلہ آ گیا ہے' },
                  { value: 'Traffic / road blocked', ur: 'ٹریفک یا سڑک بند ہے' },
                  { value: 'Changed availability', ur: 'اس وقت سواری نہیں کر سکتا' },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="driverCancelReason"
                      checked={cancelReason === opt.value}
                      onChange={() => setCancelReason(opt.value)}
                    />
                    <span>{lang === 'ur' ? opt.ur : opt.value}</span>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ur' ? 'نہیں، جاری رکھیں' : 'Keep Ride'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cancelRide(setState, activeRide.id, cancelReason, 'driver', driver.name);
                    setShowCancelModal(false);
                  }}
                  className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  {lang === 'ur' ? 'منسوخی پکی کریں' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Bilingual Driver Commission Policy Modal */}
        <DriverPolicyModal
          open={showPolicyModal}
          initialLang={lang}
          standardPct={state.pricing.commissionPercent}
          premiumPct={state.pricing.premiumCommissionPercent ?? 10}
          thresholdPkr={state.pricing.premiumThresholdPkr ?? 1000}
          onboardingDays={state.pricing.onboardingZeroCommissionDays ?? 30}
          requireAcceptButton={showRegistration && !policyAccepted}
          onAccept={() => setPolicyAccepted(true)}
          onClose={() => setShowPolicyModal(false)}
        />

        {/* Emergency SOS Modal with direct Police 15 call */}
        <EmergencySosModal
          open={showSosModal}
          ride={activeRide ?? null}
          lang={lang}
          role="driver"
          onSendAdminAlert={handleDriverSOS}
          onClose={() => setShowSosModal(false)}
        />

        {/* Post-Ride Passenger Review Modal (Driver -> Passenger) */}
        {reviewRide && (
          <div className="fixed inset-0 z-[1300] bg-black/55 flex items-end sm:items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 shadow-2xl text-center">
              <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto" />
              <div>
                <h4 className="text-base font-bold">
                  {lang === 'ur' ? 'سفر مکمل! مسافر کو ریٹنگ دیں' : 'Ride Completed! Rate Passenger'}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {reviewRide.passengerName} · {formatPKR(reviewRide.finalFare)}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setPassengerStars(star)}
                    className="p-1.5 cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= passengerStars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                value={passengerComment}
                onChange={(e) => setPassengerComment(e.target.value)}
                rows={2}
                placeholder={lang === 'ur' ? 'تبصرہ لکھیں (اختیاری)...' : 'Add a note about passenger (optional)...'}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReviewRide(null)}
                  className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ur' ? 'چھوڑ دیں' : 'Skip'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ratePassenger(setState, reviewRide.id, passengerStars, passengerComment);
                    setReviewRide(null);
                  }}
                  className="min-h-[42px] rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                >
                  {lang === 'ur' ? 'ریٹنگ بھیجیں' : 'Submit Review'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
