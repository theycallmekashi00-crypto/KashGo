import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  ActivityLogEntry,
  AdminUser,
  Announcement,
  Driver,
  Language,
  Passenger,
  PricingSettings,
  PromoCode,
  Ride,
  Role,
  SOSAlert,
  SupportTicket,
  WalletTransaction,
} from '../types';
import {
  INITIAL_ADMIN_USERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_PRICING_SETTINGS,
  INITIAL_PROMOS,
} from '../data/mockData';
import { auth, db, googleProvider } from '../firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  isAdminBootstrapEmail,
  ensurePassengerDoc,
  seedCloudDefaultsIfNeeded,
  subscribeLiveCloudData,
  subscribeRideSubcollections,
} from '../services/firebaseSync';
import { subscribeCloudSyncErrors } from '../services/api';

export interface KashGoState {
  drivers: Driver[];
  passengers: Passenger[];
  rides: Ride[];
  sosAlerts: SOSAlert[];
  tickets: SupportTicket[];
  pricing: PricingSettings;
  promos: PromoCode[];
  announcements: Announcement[];
  adminUsers: AdminUser[];
  activityLogs: ActivityLogEntry[];
  walletTransactions: WalletTransaction[];
}

export interface SessionState {
  activeRole: Role | null;
  passengerAuthId: string | null;
  driverAuthId: string | null;
  adminAuthEmail: string | null;
  language: Language;
  darkMode: boolean;
}

interface KashGoContextValue {
  state: KashGoState;
  setState: React.Dispatch<React.SetStateAction<KashGoState>>;
  session: SessionState;
  setSession: React.Dispatch<React.SetStateAction<SessionState>>;
  firebaseUser: User | null;
  authReady: boolean;
  isCloudConnected: boolean;
  cloudSyncError: string | null;
  clearCloudSyncError: () => void;
  signInWithGoogleForRole: (role: Role) => Promise<{ ok: boolean; needsDriverSignup?: boolean; error?: string }>;
  signUpWithEmailForRole: (
    role: Role,
    name: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsEmailVerification?: boolean; error?: string }>;
  signInWithEmailForRole: (
    role: Role,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsEmailVerification?: boolean; needsDriverSignup?: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshEmailVerification: (
    role: Role
  ) => Promise<{ ok: boolean; verified?: boolean; needsDriverSignup?: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOutCloud: () => Promise<void>;
  toggleDarkMode: () => void;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
  switchRole: (role: Role | null) => void;
}

const KashGoContext = createContext<KashGoContextValue | undefined>(undefined);

export function playSOSChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [0, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now + offset);
      osc.frequency.exponentialRampToValueAtTime(660, now + offset + 0.16);
      gain.gain.setValueAtTime(0.12, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });
  } catch {
    // Audio playback may be blocked prior to user gesture
  }
}

export const KashGoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<KashGoState>({
    drivers: [],
    passengers: [],
    rides: [],
    sosAlerts: [],
    tickets: [],
    pricing: INITIAL_PRICING_SETTINGS,
    promos: INITIAL_PROMOS,
    announcements: [],
    adminUsers: INITIAL_ADMIN_USERS,
    activityLogs: [],
    walletTransactions: [],
  });

  const [session, setSession] = useState<SessionState>({
    activeRole: null,
    passengerAuthId: null,
    driverAuthId: null,
    adminAuthEmail: null,
    language: 'en',
    darkMode: false,
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [emailVerifiedTick, setEmailVerifiedTick] = useState(0);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const isEmailVerified = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isCloudConnected = isEmailVerified;

  useEffect(() => {
    return subscribeCloudSyncErrors((msg) => {
      setCloudSyncError(msg);
    });
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        setSession((prev) => ({
          ...prev,
          passengerAuthId: user.uid,
          driverAuthId: user.uid,
          adminAuthEmail:
            isAdminBootstrapEmail(user.email) ? user.email || null : prev.adminAuthEmail,
        }));
      }
    });
    return () => unsub();
  }, []);

  // Attach real-time Firestore listeners only after Firebase Auth is confirmed & email verified
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;

    let cancelled = false;
    let unsubCloud: (() => void) | null = null;

    const startListeners = async () => {
      let isAdminUser = isAdminBootstrapEmail(firebaseUser.email);
      if (!isAdminUser) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
          isAdminUser = adminSnap.exists();
        } catch {
          isAdminUser = false;
        }
      }
      if (cancelled) return;

      if (isAdminUser) {
        void seedCloudDefaultsIfNeeded(
          INITIAL_PRICING_SETTINGS,
          INITIAL_PROMOS,
          INITIAL_ANNOUNCEMENTS
        );
      }

      unsubCloud = subscribeLiveCloudData(firebaseUser.uid, isAdminUser, {
        onPricing: (pricing) => setState((prev) => ({ ...prev, pricing })),
        onPromos: (cloudPromos) =>
          setState((prev) => ({ ...prev, promos: cloudPromos })),
        onAnnouncements: (cloudAnns) =>
          setState((prev) => ({ ...prev, announcements: cloudAnns })),
        onPassengers: (cloudPassengers) =>
          setState((prev) => ({ ...prev, passengers: cloudPassengers })),
        onDrivers: (cloudDrivers) =>
          setState((prev) => ({ ...prev, drivers: cloudDrivers })),
        onRides: (cloudRides) =>
          setState((prev) => {
            const prevMap = new Map(prev.rides.map((r) => [r.id, r]));
            const nextRides = cloudRides.map((cr) => {
              const existing = prevMap.get(cr.id);
              return {
                ...cr,
                offers: existing?.offers?.length ? existing.offers : cr.offers,
                chatMessages: existing?.chatMessages?.length
                  ? existing.chatMessages
                  : cr.chatMessages,
                timeline:
                  existing?.timeline && existing.timeline.length > cr.timeline.length
                    ? existing.timeline
                    : cr.timeline,
              };
            });
            return { ...prev, rides: nextRides };
          }),
        onWalletTransactions: (cloudTx) =>
          setState((prev) => ({ ...prev, walletTransactions: cloudTx })),
        onSOS: (cloudAlerts) =>
          setState((prev) => ({ ...prev, sosAlerts: cloudAlerts })),
        onTickets: (cloudTickets) =>
          setState((prev) => ({ ...prev, tickets: cloudTickets })),
      });
    };

    void startListeners();

    return () => {
      cancelled = true;
      unsubCloud?.();
    };
  }, [authReady, firebaseUser, isEmailVerified, emailVerifiedTick]);

  // Real-time subcollection listeners (offers + chat messages) for active/searching cloud rides
  const trackedRideKey = useMemo(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return '';
    const isAdminUser = isAdminBootstrapEmail(firebaseUser.email);
    return state.rides
      .filter(
        (r) =>
          ['searching', 'driver_arriving', 'driver_arrived', 'in_progress'].includes(r.status) &&
          (isAdminUser ||
            r.passengerId === firebaseUser.uid ||
            r.driverId === firebaseUser.uid ||
            (r.status === 'searching' && !/^KG-10\d{2}$/.test(r.id)))
      )
      .map((r) => `${r.id}:${r.status}:${r.passengerId}:${r.driverId || ''}`)
      .join('|');
  }, [authReady, firebaseUser, state.rides]);

  useEffect(() => {
    if (!trackedRideKey || !firebaseUser || !firebaseUser.emailVerified) return;
    const isAdminUser = isAdminBootstrapEmail(firebaseUser.email);
    const activeCloudRides = state.rides.filter(
      (r) =>
        ['searching', 'driver_arriving', 'driver_arrived', 'in_progress'].includes(r.status) &&
        (isAdminUser ||
          r.passengerId === firebaseUser.uid ||
          r.driverId === firebaseUser.uid ||
          (r.status === 'searching' && !/^KG-10\d{2}$/.test(r.id)))
    );

    const unsubs = activeCloudRides.map((ride) =>
      subscribeRideSubcollections(
        ride,
        firebaseUser.uid,
        isAdminUser,
        (rideId, cloudOffers) => {
          setState((prev) => ({
            ...prev,
            rides: prev.rides.map((r) => {
              if (r.id !== rideId) return r;
              // Keep latest offer per driverId from cloud
              const byDriver = new Map(cloudOffers.map((o) => [o.driverId, o]));
              r.offers.forEach((localOff) => {
                if (!byDriver.has(localOff.driverId) && !cloudOffers.length) {
                  byDriver.set(localOff.driverId, localOff);
                }
              });
              const merged = Array.from(byDriver.values()).sort(
                (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
              );
              return { ...r, offers: merged };
            }),
          }));
        },
        (rideId, cloudMessages) => {
          setState((prev) => ({
            ...prev,
            rides: prev.rides.map((r) =>
              r.id === rideId ? { ...r, chatMessages: cloudMessages } : r
            ),
          }));
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [trackedRideKey, firebaseUser]);

  const signInWithGoogleForRole = async (
    role: Role
  ): Promise<{ ok: boolean; needsDriverSignup?: boolean; error?: string }> => {
    try {
      const current = auth.currentUser;
      const canReuseCurrent =
        Boolean(current && current.emailVerified) &&
        (role !== 'admin' || isAdminBootstrapEmail(current?.email));
      const user = canReuseCurrent
        ? current!
        : (await signInWithPopup(auth, googleProvider)).user;

      if (!user.emailVerified) {
        return { ok: false, error: 'Google account email must be verified.' };
      }

      if (role === 'admin') {
        const isBootstrap = isAdminBootstrapEmail(user.email);
        let isDelegatedAdmin = false;
        if (!isBootstrap) {
          try {
            const snap = await getDoc(doc(db, 'admins', user.uid));
            isDelegatedAdmin = snap.exists();
          } catch {
            isDelegatedAdmin = false;
          }
        }
        if (!isBootstrap && !isDelegatedAdmin) {
          return {
            ok: false,
            error: `Access restricted. Sign in with ${ADMIN_BOOTSTRAP_EMAIL} for Admin access.`,
          };
        }
        setSession((s) => ({
          ...s,
          adminAuthEmail: user.email || ADMIN_BOOTSTRAP_EMAIL,
          activeRole: 'admin',
        }));
        return { ok: true };
      }

      if (role === 'passenger') {
        await ensurePassengerDoc({
          uid: user.uid,
          name: user.displayName || 'Safar-e-Kashmir Rider',
          phone: user.phoneNumber || '0300-6200000',
          city: 'Muzaffarabad',
        });
        setSession((s) => ({
          ...s,
          passengerAuthId: user.uid,
          activeRole: 'passenger',
        }));
        return { ok: true };
      }

      // Driver role
      let hasDriverProfile = false;
      try {
        const drvSnap = await getDoc(doc(db, 'drivers_public', user.uid));
        hasDriverProfile = drvSnap.exists();
      } catch {
        hasDriverProfile = false;
      }

      setSession((s) => ({
        ...s,
        driverAuthId: user.uid,
        activeRole: 'driver',
      }));
      return { ok: true, needsDriverSignup: !hasDriverProfile };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google Sign-In cancelled or failed.';
      if (msg.includes('auth/unauthorized-domain')) {
        return {
          ok: false,
          error: `Domain "${window.location.hostname}" is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.`,
        };
      }
      return {
        ok: false,
        error: msg,
      };
    }
  };

  const mapEmailAuthError = (error: unknown): string => {
    const code = (error as { code?: string })?.code || '';
    const raw = error instanceof Error ? error.message : '';
    const combined = `${code} ${raw}`.toLowerCase();
    if (combined.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not enabled yet. Enable it in Firebase Console → Authentication → Sign-in method → Email/Password.';
    }
    if (combined.includes('auth/email-already-in-use')) {
      return 'This email is already registered. Please switch to Sign In or reset your password.';
    }
    if (combined.includes('auth/invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (combined.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (
      combined.includes('auth/invalid-credential') ||
      combined.includes('auth/wrong-password') ||
      combined.includes('auth/user-not-found')
    ) {
      return 'Incorrect email or password. Please check and try again.';
    }
    if (combined.includes('auth/too-many-requests')) {
      return 'Too many attempts. Please wait a few minutes before trying again.';
    }
    if (combined.includes('auth/unauthorized-domain')) {
      return `Domain "${window.location.hostname}" is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    return raw || 'Authentication failed. Please try again.';
  };

  const completeRoleEntryForUser = async (
    user: User,
    role: Role
  ): Promise<{ ok: boolean; needsDriverSignup?: boolean; error?: string }> => {
    if (role === 'admin') {
      const isBootstrap = isAdminBootstrapEmail(user.email);
      let isDelegatedAdmin = false;
      if (!isBootstrap) {
        try {
          const snap = await getDoc(doc(db, 'admins', user.uid));
          isDelegatedAdmin = snap.exists();
        } catch {
          isDelegatedAdmin = false;
        }
      }
      if (!isBootstrap && !isDelegatedAdmin) {
        return {
          ok: false,
          error: `Access restricted. Sign in with ${ADMIN_BOOTSTRAP_EMAIL} for Admin access.`,
        };
      }
      setSession((s) => ({
        ...s,
        adminAuthEmail: user.email || ADMIN_BOOTSTRAP_EMAIL,
        activeRole: 'admin',
      }));
      return { ok: true };
    }

    if (role === 'passenger') {
      await ensurePassengerDoc({
        uid: user.uid,
        name: user.displayName || 'Safar-e-Kashmir Rider',
        phone: user.phoneNumber || '0300-6200000',
        city: 'Muzaffarabad',
      });
      setSession((s) => ({
        ...s,
        passengerAuthId: user.uid,
        activeRole: 'passenger',
      }));
      return { ok: true };
    }

    let hasDriverProfile = false;
    try {
      const drvSnap = await getDoc(doc(db, 'drivers_public', user.uid));
      hasDriverProfile = drvSnap.exists();
    } catch {
      hasDriverProfile = false;
    }

    setSession((s) => ({
      ...s,
      driverAuthId: user.uid,
      activeRole: 'driver',
    }));
    return { ok: true, needsDriverSignup: !hasDriverProfile };
  };

  const signUpWithEmailForRole = async (
    role: Role,
    name: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; needsEmailVerification?: boolean; error?: string }> => {
    if (role === 'admin') {
      return { ok: false, error: 'Admin signup is disabled.' };
    }
    try {
      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      if (trimmedName) {
        await updateProfile(cred.user, { displayName: trimmedName });
      }
      await sendEmailVerification(cred.user, {
        url: window.location.origin,
      });
      setFirebaseUser(cred.user);
      setEmailVerifiedTick((n) => n + 1);
      return { ok: true, needsEmailVerification: true };
    } catch (error) {
      return { ok: false, error: mapEmailAuthError(error) };
    }
  };

  const signInWithEmailForRole = async (
    role: Role,
    email: string,
    password: string
  ): Promise<{
    ok: boolean;
    needsEmailVerification?: boolean;
    needsDriverSignup?: boolean;
    error?: string;
  }> => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await cred.user.reload();
      const refreshedUser = auth.currentUser || cred.user;
      setFirebaseUser(refreshedUser);
      setEmailVerifiedTick((n) => n + 1);
      if (!refreshedUser.emailVerified) {
        return { ok: true, needsEmailVerification: true };
      }
      return await completeRoleEntryForUser(refreshedUser, role);
    } catch (error) {
      return { ok: false, error: mapEmailAuthError(error) };
    }
  };

  const resendVerificationEmail = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'No active account found. Please sign in again.' };
    }
    try {
      await sendEmailVerification(auth.currentUser, {
        url: window.location.origin,
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapEmailAuthError(error) };
    }
  };

  const refreshEmailVerification = async (
    role: Role
  ): Promise<{ ok: boolean; verified?: boolean; needsDriverSignup?: boolean; error?: string }> => {
    if (!auth.currentUser) {
      return { ok: false, error: 'No active account found. Please sign in again.' };
    }
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const user = auth.currentUser;
      setFirebaseUser(user);
      setEmailVerifiedTick((n) => n + 1);
      if (!user.emailVerified) {
        return {
          ok: true,
          verified: false,
          error: 'Email is not verified yet. Open the verification link sent to your Inbox or Spam folder.',
        };
      }
      setSession((prev) => ({
        ...prev,
        passengerAuthId: user.uid,
        driverAuthId: user.uid,
      }));
      const entry = await completeRoleEntryForUser(user, role);
      if (!entry.ok) return { ok: false, error: entry.error };
      return { ok: true, verified: true, needsDriverSignup: entry.needsDriverSignup };
    } catch (error) {
      return { ok: false, error: mapEmailAuthError(error) };
    }
  };

  const sendPasswordReset = async (email: string): Promise<{ ok: boolean; error?: string }> => {
    const trimmed = email.trim();
    if (!trimmed) {
      return { ok: false, error: 'Enter your email address first to reset your password.' };
    }
    try {
      await sendPasswordResetEmail(auth, trimmed, {
        url: window.location.origin,
      });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: mapEmailAuthError(error) };
    }
  };

  const signOutCloud = async (): Promise<void> => {
    await signOut(auth);
    setSession((s) => ({
      ...s,
      activeRole: null,
      passengerAuthId: null,
      driverAuthId: null,
      adminAuthEmail: null,
    }));
  };

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (session.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [session.darkMode]);

  // Sync Urdu RTL direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dir = session.language === 'ur' ? 'rtl' : 'ltr';
    root.lang = session.language;
  }, [session.language]);

  const toggleDarkMode = () => setSession((s) => ({ ...s, darkMode: !s.darkMode }));
  const toggleLanguage = () =>
    setSession((s) => ({ ...s, language: s.language === 'en' ? 'ur' : 'en' }));
  const setLanguage = (language: Language) => setSession((s) => ({ ...s, language }));

  const switchRole = (role: Role | null) => {
    setSession((s) => ({
      ...s,
      activeRole: role,
    }));
  };

  const clearCloudSyncError = () => setCloudSyncError(null);

  const value = useMemo(
    () => ({
      state,
      setState,
      session,
      setSession,
      firebaseUser,
      authReady,
      isCloudConnected,
      cloudSyncError,
      clearCloudSyncError,
      signInWithGoogleForRole,
      signUpWithEmailForRole,
      signInWithEmailForRole,
      resendVerificationEmail,
      refreshEmailVerification,
      sendPasswordReset,
      signOutCloud,
      toggleDarkMode,
      toggleLanguage,
      setLanguage,
      switchRole,
    }),
    [state, session, firebaseUser, authReady, isCloudConnected, emailVerifiedTick, cloudSyncError]
  );

  return <KashGoContext.Provider value={value}>{children}</KashGoContext.Provider>;
};

export function useKashGo(): KashGoContextValue {
  const ctx = useContext(KashGoContext);
  if (!ctx) throw new Error('useKashGo must be used within a KashGoProvider');
  return ctx;
}
