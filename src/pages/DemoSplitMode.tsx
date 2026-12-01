import React from 'react';
import { ArrowLeft, Globe, Moon, Sun } from 'lucide-react';
import { useKashGo } from '../store/KashGoContext';
import { KashGoLogo } from '../components/KashGoLogo';
import { PassengerApp } from './passenger/PassengerApp';
import { DriverApp } from './driver/DriverApp';
import { AdminApp } from './admin/AdminApp';
import { t } from '../utils/i18n';

export const DemoSplitMode: React.FC = () => {
  const { session, toggleDarkMode, toggleLanguage, switchRole } = useKashGo();
  const lang = session.language;

  return (
    <div className="h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Compact Demo Top Bar */}
      <header className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <KashGoLogo size="sm" />
          <span className="hidden md:inline text-xs font-medium text-slate-500 truncate">
            Live Split-Screen Demo · Request ride on Left → Accept/Counter in Middle → Monitor in Admin on Right
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'اردو' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
            aria-label="Toggle theme"
          >
            {session.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => switchRole(null, false)}
            className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('exitDemo', lang)}</span>
          </button>
        </div>
      </header>

      {/* 3-Column Real-Time Split View */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-3">
        <div className="h-full flex gap-3 min-w-[1260px]">
          {/* Left: Passenger Phone */}
          <section className="w-[370px] shrink-0 h-full flex flex-col rounded-3xl border-2 border-slate-300 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 shadow-md">
            <div className="px-4 py-1.5 bg-slate-900 text-white text-[11px] font-bold flex items-center justify-between shrink-0">
              <span>1. {t('passenger', lang)} App</span>
              <span className="text-green-400">Live Sync</span>
            </div>
            <div className="flex-1 min-h-0">
              <PassengerApp compactDemo />
            </div>
          </section>

          {/* Middle: Driver Phone */}
          <section className="w-[370px] shrink-0 h-full flex flex-col rounded-3xl border-2 border-slate-300 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 shadow-md">
            <div className="px-4 py-1.5 bg-slate-900 text-white text-[11px] font-bold flex items-center justify-between shrink-0">
              <span>2. {t('driver', lang)} App</span>
              <span className="text-green-400">Live Sync</span>
            </div>
            <div className="flex-1 min-h-0">
              <DriverApp compactDemo />
            </div>
          </section>

          {/* Right: Admin Panel */}
          <section className="flex-1 min-w-[500px] h-full flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 shadow-md">
            <div className="px-4 py-1.5 bg-[#16A34A] text-white text-[11px] font-bold flex items-center justify-between shrink-0">
              <span>3. {t('admin', lang)} Control Panel</span>
              <span>Shared Global Store</span>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <AdminApp compactDemo />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
