import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  lang?: 'en' | 'ur';
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang = 'en',
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label =
    lang === 'ur'
      ? isAndroid
        ? 'ایپ انسٹال'
        : 'انسٹال ایپ'
      : isAndroid
      ? 'Install Android App'
      : 'Install App';

  const sizeCls = compact ? 'h-8 px-2' : 'h-10 px-3';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`${sizeCls} rounded-lg bg-[#16A34A] hover:bg-green-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
      >
        <Download className="w-3.5 h-3.5" />
        <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        className={`${sizeCls} rounded-lg border border-green-600/30 dark:border-green-500/30 bg-green-50 dark:bg-green-950/40 text-[#16A34A] dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
        title={label}
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
      </button>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-green-50 dark:bg-green-950/60 text-[#16A34A] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {isIOS ? 'Install Safar-e-Kashmir on iPhone / iPad' : 'Install Safar-e-Kashmir on Android'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Standalone Mobile App &amp; Play Store Ready
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside">
                <li>
                  Open the live Safar-e-Kashmir link in <strong>Safari</strong>.
                </li>
                <li>
                  Tap the <strong>Share</strong> icon in Safari&rsquo;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    1. Direct Android Phone Install (No Play Store needed)
                  </p>
                  <p>
                    Open the published Safar-e-Kashmir URL in <strong>Google Chrome</strong> on Android, tap the{' '}
                    <strong>⋮ menu</strong> at top-right, and choose <strong>Install app</strong> (or{' '}
                    <strong>Add to Home screen</strong>).
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    2. Play Store (.AAB / .APK Package)
                  </p>
                  <p>
                    Copy your published Safar-e-Kashmir URL into <strong>PWABuilder.com</strong> to generate a
                    Play Store Android App Bundle (<code>.aab</code>), or export the project with{' '}
                    <code>capacitor.config.json</code> for Android Studio.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full h-10 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-semibold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
