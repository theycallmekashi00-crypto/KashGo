/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { KashGoProvider, useKashGo } from './store/KashGoContext';
import { LandingLogin } from './pages/LandingLogin';
import { PassengerApp } from './pages/passenger/PassengerApp';
import { DriverApp } from './pages/driver/DriverApp';
import { AdminApp } from './pages/admin/AdminApp';
import { DemoSplitMode } from './pages/DemoSplitMode';

const AppRouter: React.FC = () => {
  const { session, setSession } = useKashGo();
  const [driverRegistrationRequested, setDriverRegistrationRequested] = useState(false);
  const [adminPromptOpen, setAdminPromptOpen] = useState<boolean>(() => {
    return (
      window.location.hash.toLowerCase() === '#admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1'
    );
  });

  // Hidden Admin access via URL hash (#admin / ?admin=1) or Ctrl+Shift+A / Cmd+Shift+A
  useEffect(() => {
    const checkUrlAdmin = () => {
      const wantsAdmin =
        window.location.hash.toLowerCase() === '#admin' ||
        new URLSearchParams(window.location.search).get('admin') === '1';
      if (wantsAdmin) {
        if (session.adminAuthEmail) {
          setSession((s) => ({ ...s, activeRole: 'admin', isDemoMode: false }));
        } else {
          setAdminPromptOpen(true);
          setSession((s) => ({ ...s, activeRole: null, isDemoMode: false }));
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (session.adminAuthEmail) {
          setSession((s) => ({ ...s, activeRole: 'admin', isDemoMode: false }));
        } else {
          setAdminPromptOpen(true);
          setSession((s) => ({ ...s, activeRole: null, isDemoMode: false }));
        }
      }
    };

    window.addEventListener('hashchange', checkUrlAdmin);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', checkUrlAdmin);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [session.adminAuthEmail, setSession]);

  if (session.isDemoMode) {
    return <DemoSplitMode />;
  }

  if (session.activeRole === 'passenger') {
    return <PassengerApp />;
  }

  if (session.activeRole === 'driver') {
    return (
      <DriverApp
        startInRegistration={driverRegistrationRequested}
        onFinishRegistration={() => setDriverRegistrationRequested(false)}
      />
    );
  }

  if (session.activeRole === 'admin') {
    return <AdminApp />;
  }

  return (
    <LandingLogin
      openAdminPrompt={adminPromptOpen}
      onCloseAdminPrompt={() => {
        setAdminPromptOpen(false);
        if (window.location.hash.toLowerCase() === '#admin') {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      }}
      onStartDriverRegistration={() => {
        setDriverRegistrationRequested(true);
        setSession((s) => ({ ...s, activeRole: 'driver', isDemoMode: false }));
      }}
    />
  );
};

export default function App() {
  return (
    <KashGoProvider>
      <AppRouter />
    </KashGoProvider>
  );
}
