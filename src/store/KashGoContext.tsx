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
  INITIAL_ACTIVITY_LOGS,
  INITIAL_ADMIN_USERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_DRIVERS,
  INITIAL_PASSENGERS,
  INITIAL_PRICING_SETTINGS,
  INITIAL_PROMOS,
  INITIAL_RIDES,
  INITIAL_SOS_ALERTS,
  INITIAL_TICKETS,
  INITIAL_WALLET_TRANSACTIONS,
} from '../data/mockData';
import { auth, db, googleProvider } from '../firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  ensurePassengerDoc,
  seedCloudDefaultsIfNeeded,
  subscribeLiveCloudData,
  subscribeRideSubcollections,
} from '../services/firebaseSync';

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
  isDemoMode: boolean;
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
  signInWithGoogleForRole: (role: Role) => Promise<{ ok: boolean; needsDriverSignup?: boolean; error?: string }>;
  signOutCloud: () => Promise<void>;
  toggleDarkMode: () => void;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
  switchRole: (role: Role | null, demo?: boolean) => void;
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
    drivers: INITIAL_DRIVERS,
    passengers: INITIAL_PASSENGERS,
    rides: INITIAL_RIDES,
    sosAlerts: INITIAL_SOS_ALERTS,
    tickets: INITIAL_TICKETS,
    pricing: INITIAL_PRICING_SETTINGS,
    promos: INITIAL_PROMOS,
    announcements: INITIAL_ANNOUNCEMENTS,
    adminUsers: INITIAL_ADMIN_USERS,
    activityLogs: INITIAL_ACTIVITY_LOGS,
    walletTransactions: INITIAL_WALLET_TRANSACTIONS,
  });

  const [session, setSession] = useState<SessionState>({
    activeRole: null,
    isDemoMode: false,
    passengerAuthId: 'psg-1',
    driverAuthId: 'drv-1',
    adminAuthEmail: null,
    language: 'en',
    darkMode: false,
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const isCloudConnected = Boolean(firebaseUser && firebaseUser.emailVerified);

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

    const isAdminUser = firebaseUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
    if (isAdminUser) {
      void seedCloudDefaultsIfNeeded(
        INITIAL_PRICING_SETTINGS,
        INITIAL_PROMOS,
        INITIAL_ANNOUNCEMENTS
      );
    }

    const unsub = subscribeLiveCloudData(firebaseUser.uid, isAdminUser, {
      onPricing: (pricing) => setState((prev) => ({ ...prev, pricing })),
      onPromos: (cloudPromos) =>
        setState((prev) => {
          const merged = [...cloudPromos];
          prev.promos.forEach((p) => {
            if (!merged.some((cp) => cp.code === p.code)) merged.push(p);
          });
          return { ...prev, promos: merged };
        }),
      onAnnouncements: (cloudAnns) =>
        setState((prev) => ({ ...prev, announcements: cloudAnns })),
      onPassengers: (cloudPassengers) =>
        setState((prev) => {
          const map = new Map(prev.passengers.map((p) => [p.id, p]));
          cloudPassengers.forEach((cp) => map.set(cp.id, cp));
          return { ...prev, passengers: Array.from(map.values()) };
        }),
      onDrivers: (cloudDrivers) =>
        setState((prev) => {
          const map = new Map(prev.drivers.map((d) => [d.id, d]));
          cloudDrivers.forEach((cd) => map.set(cd.id, cd));
          return { ...prev, drivers: Array.from(map.values()) };
        }),
      onRides: (cloudRides) =>
        setState((prev) => {
          const map = new Map(prev.rides.map((r) => [r.id, r]));
          cloudRides.forEach((cr) => {
            const existing = map.get(cr.id);
            map.set(cr.id, {
              ...cr,
              offers: existing?.offers?.length ? existing.offers : cr.offers,
              chatMessages: existing?.chatMessages?.length
                ? existing.chatMessages
                : cr.chatMessages,
              timeline:
                existing?.timeline && existing.timeline.length > cr.timeline.length
                  ? existing.timeline
                  : cr.timeline,
            });
          });
          const list = Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          return { ...prev, rides: list };
        }),
      onWalletTransactions: (cloudTx) =>
        setState((prev) => {
          const map = new Map(prev.walletTransactions.map((t) => [t.id, t]));
          cloudTx.forEach((ct) => map.set(ct.id, ct));
          return { ...prev, walletTransactions: Array.from(map.values()) };
        }),
      onSOS: (cloudAlerts) =>
        setState((prev) => {
          const map = new Map(prev.sosAlerts.map((a) => [a.id, a]));
          cloudAlerts.forEach((ca) => map.set(ca.id, ca));
          return { ...prev, sosAlerts: Array.from(map.values()) };
        }),
      onTickets: (cloudTickets) =>
        setState((prev) => {
          const map = new Map(prev.tickets.map((tk) => [tk.id, tk]));
          cloudTickets.forEach((ct) => map.set(ct.id, ct));
          return { ...prev, tickets: Array.from(map.values()) };
        }),
    });

    return () => unsub();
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
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;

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
          isDemoMode: false,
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
          isDemoMode: false,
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
        isDemoMode: false,
      }));
      return { ok: true, needsDriverSignup: !hasDriverProfile };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Google Sign-In cancelled or failed.',
      };
    }
  };

  const signOutCloud = async (): Promise<void> => {
    await signOut(auth);
    setSession((s) => ({
      ...s,
      activeRole: null,
      isDemoMode: false,
      passengerAuthId: 'psg-1',
      driverAuthId: 'drv-1',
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

  // Gently drift online driver positions every 3.5 seconds so live maps feel alive
  useEffect(() => {
    const interval = setInterval(() => {
      setState((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d, i) => {
          if (!d.isOnline) return d;
          const dx = ((i % 2 === 0 ? 1 : -1) * ((Date.now() / 1000 + i) % 3 - 1)) * 0.8;
          const dy = ((i % 3 === 0 ? -1 : 1) * ((Date.now() / 1200 + i) % 3 - 1)) * 0.8;
          return {
            ...d,
            x: Math.min(90, Math.max(10, d.x + dx)),
            y: Math.min(88, Math.max(12, d.y + dy)),
          };
        }),
      }));
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  const toggleDarkMode = () => setSession((s) => ({ ...s, darkMode: !s.darkMode }));
  const toggleLanguage = () =>
    setSession((s) => ({ ...s, language: s.language === 'en' ? 'ur' : 'en' }));
  const setLanguage = (language: Language) => setSession((s) => ({ ...s, language }));

  const switchRole = (role: Role | null, demo = false) => {
    setSession((s) => ({
      ...s,
      activeRole: role,
      isDemoMode: demo,
    }));
  };

  const value = useMemo(
    () => ({
      state,
      setState,
      session,
      setSession,
      firebaseUser,
      authReady,
      isCloudConnected,
      signInWithGoogleForRole,
      signOutCloud,
      toggleDarkMode,
      toggleLanguage,
      setLanguage,
      switchRole,
    }),
    [state, session, firebaseUser, authReady, isCloudConnected]
  );

  return <KashGoContext.Provider value={value}>{children}</KashGoContext.Provider>;
};

export function useKashGo(): KashGoContextValue {
  const ctx = useContext(KashGoContext);
  if (!ctx) throw new Error('useKashGo must be used within a KashGoProvider');
  return ctx;
}
