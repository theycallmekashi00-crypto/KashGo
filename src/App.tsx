/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { KashGoProvider, useKashGo } from './store/KashGoContext';
import { LandingLogin } from './pages/LandingLogin';
import { PassengerApp } from './pages/passenger/PassengerApp';
import { DriverApp } from './pages/driver/DriverApp';
import { AdminApp } from './pages/admin/AdminApp';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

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
        setSession((s) => ({ ...s, activeRole: 'admin' }));
      } else {
        setAdminPromptOpen(true);
        setSession((s) => ({ ...s, activeRole: null }));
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
        setSession((s) => ({ ...s, activeRole: 'driver' }));
      }}
    />
  );
};

export default function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  return (
    <ErrorBoundary>
      <APIProvider apiKey={GOOGLE_MAPS_API_KEY} region="PK" language="en">
        <KashGoProvider>
          {gmpQuotaExceeded && (
            <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-[2000] shadow-sm">
              <span>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-amber-950 hover:text-amber-800"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}
          <AppRouter />
          <OfflineIndicator />
        </KashGoProvider>
      </APIProvider>
    </ErrorBoundary>
  );
}
