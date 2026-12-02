import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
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
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const isCloudConnected = Boolean(firebaseUser && firebaseUser.emailVerified);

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
            user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL ? user.email : prev.adminAuthEmail,
        }));
      }
    });
    return () => unsub();
  }, []);

  // Attach real-time Firestore listeners only after Firebase Auth is confirmed
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;

    let cancelled = false;
    let unsubCloud: (() => void) | null = null;

    const startListeners = async () => {
      let isAdminUser = firebaseUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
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
  }, [authReady, firebaseUser]);

  // Real-time subcollection listeners (offers + chat messages) for active/searching cloud rides
  const trackedRideKey = useMemo(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return '';
    const isAdminUser = firebaseUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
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
    const isAdminUser = firebaseUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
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
        (role !== 'admin' || current?.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL);
      const user = canReuseCurrent
        ? current!
        : (await signInWithPopup(auth, googleProvider)).user;

      if (!user.emailVerified) {
        return { ok: false, error: 'Google account email must be verified.' };
      }

      if (role === 'admin') {
        const isBootstrap = user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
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
          name: user.displayName || 'KashGo Rider',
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
      signOutCloud,
      toggleDarkMode,
      toggleLanguage,
      setLanguage,
      switchRole,
    }),
    [state, session, firebaseUser, authReady, isCloudConnected, cloudSyncError]
  );

  return <KashGoContext.Provider value={value}>{children}</KashGoContext.Provider>;
};

export function useKashGo(): KashGoContextValue {
  const ctx = useContext(KashGoContext);
  if (!ctx) throw new Error('useKashGo must be used within a KashGoProvider');
  return ctx;
}
