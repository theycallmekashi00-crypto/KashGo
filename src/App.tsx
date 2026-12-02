/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { KashGoProvider, useKashGo } from './store/KashGoContext';
import { LandingLogin } from './pages/LandingLogin';
import { PassengerApp } from './pages/passenger/PassengerApp';
import { DriverApp } from './pages/driver/DriverApp';
import { AdminApp } from './pages/admin/AdminApp';
import { DemoSplitMode } from './pages/DemoSplitMode';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';

const AppRouter: React.FC = () => {
  const { session, setSession } = useKashGo();
  const [driverRegistrationRequested, setDriverRegistrationRequested] = useState(false);
  const [adminPromptOpen, setAdminPromptOpen] = useState<boolean>(() => {
    return (
      window.location.hash.toLowerCase() === '#admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1'
    );
  });
  const fourFingerStartYRef = useRef<number | null>(null);
  const fourFingerTriggeredRef = useRef<boolean>(false);

  // Hidden Admin access via URL hash (#admin / ?admin=1), Ctrl+Shift+A, or 4-finger swipe down on mobile
  useEffect(() => {
    const triggerAdminAccess = () => {
      if (session.adminAuthEmail) {
        setSession((s) => ({ ...s, activeRole: 'admin', isDemoMode: false }));
      } else {
        setAdminPromptOpen(true);
        setSession((s) => ({ ...s, activeRole: null, isDemoMode: false }));
      }
    };

    const checkUrlAdmin = () => {
      const wantsAdmin =
        window.location.hash.toLowerCase() === '#admin' ||
        new URLSearchParams(window.location.search).get('admin') === '1';
      if (wantsAdmin) {
        triggerAdminAccess();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        triggerAdminAccess();
      }
    };

    const getAverageTouchY = (touches: TouchList): number => {
      let sum = 0;
      for (let i = 0; i < touches.length; i += 1) {
        sum += touches[i].clientY;
      }
      return touches.length > 0 ? sum / touches.length : 0;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 4) {
        fourFingerStartYRef.current = getAverageTouchY(e.touches);
        fourFingerTriggeredRef.current = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 4) {
        const avgY = getAverageTouchY(e.touches);
        if (fourFingerStartYRef.current === null) {
          fourFingerStartYRef.current = avgY;
          return;
        }
        if (!fourFingerTriggeredRef.current && avgY - fourFingerStartYRef.current >= 45) {
          fourFingerTriggeredRef.current = true;
          triggerAdminAccess();
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        fourFingerStartYRef.current = null;
        fourFingerTriggeredRef.current = false;
      }
    };

    window.addEventListener('hashchange', checkUrlAdmin);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('hashchange', checkUrlAdmin);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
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
    <ErrorBoundary>
      <KashGoProvider>
        <AppRouter />
        <OfflineIndicator />
      </KashGoProvider>
    </ErrorBoundary>
  );
}
