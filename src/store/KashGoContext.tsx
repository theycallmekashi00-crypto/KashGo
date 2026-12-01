import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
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
  toggleDarkMode: () => void;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
  switchRole: (role: Role | null, demo?: boolean) => void;
}

const KashGoContext = createContext<KashGoContextValue | undefined>(undefined);

export function playSOSChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    passengerAuthId: 'psg-1', // Default ready for quick demo
    driverAuthId: 'drv-1',
    adminAuthEmail: null,
    language: 'en',
    darkMode: false,
  });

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
      toggleDarkMode,
      toggleLanguage,
      setLanguage,
      switchRole,
    }),
    [state, session]
  );

  return <KashGoContext.Provider value={value}>{children}</KashGoContext.Provider>;
};

export function useKashGo(): KashGoContextValue {
  const ctx = useContext(KashGoContext);
  if (!ctx) throw new Error('useKashGo must be used within a KashGoProvider');
  return ctx;
}
