import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Car,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  Flame,
  Globe,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareWarning,
  Moon,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useKashGo } from '../../store/KashGoContext';
import {
  adjustDriverWallet,
  approveDriver,
  cancelRide,
  createPromoCode,
  handleSOS,
  rejectDriver,
  replySupportTicket,
  sendAnnouncement,
  settleDriverPayout,
  suspendDriver,
  togglePassengerBlock,
  togglePromoCode,
  unsuspendDriver,
  updatePricingSettings,
  updateRideStatus,
} from '../../services/api';
import {
  CityName,
  Driver,
  Passenger,
  PricingSettings,
  Ride,
  SupportTicket,
  VehicleType,
} from '../../types';
import { KASHMIR_PLACES } from '../../data/mockData';
import {
  CITIES,
  exportToCSV,
  formatPKR,
  formatShortDateTime,
  formatTimeAgo,
  vehicleLabel,
} from '../../utils/helpers';
import { KashGoLogo } from '../../components/KashGoLogo';
import { Avatar } from '../../components/Avatar';
import { SimulatedMap } from '../../components/SimulatedMap';
import { AdminCharts } from '../../components/AdminCharts';
import { PickupHeatmapPanel } from '../../components/PickupHeatmapPanel';
import { aggregatePickupDemand } from '../../utils/heatmap';
import { isAdminBootstrapEmail } from '../../services/firebaseSync';

type AdminSection =
  | 'dashboard'
  | 'live_map'
  | 'rides'
  | 'drivers'
  | 'passengers'
  | 'sos'
  | 'support'
  | 'payments'
  | 'pricing'
  | 'notifications'
  | 'admin_users'
  | 'activity_log';

export const AdminApp: React.FC = () => {
  const {
    state,
    setState,
    session,
    setSession,
    firebaseUser,
    isCloudConnected,
    signInWithGoogleForRole,
    signOutCloud,
    toggleDarkMode,
    toggleLanguage,
    switchRole,
  } = useKashGo();

  const needsAdminGoogleAuth =
    !isCloudConnected ||
    !isAdminBootstrapEmail(firebaseUser?.email);

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [liveMapHeatmapEnabled, setLiveMapHeatmapEnabled] = useState(true);

  const liveHeatmapSummary = useMemo(
    () =>
      aggregatePickupDemand(state.rides, {
        timeRange: 'all',
        city: 'all',
        serviceType: 'all',
      }),
    [state.rides]
  );

  // Rides filters
  const [rideStatusFilter, setRideStatusFilter] = useState<string>('all');
  const [rideCityFilter, setRideCityFilter] = useState<string>('all');
  const [rideVehicleFilter, setRideVehicleFilter] = useState<string>('all');
  const [rideDateFilter, setRideDateFilter] = useState<string>('');
  const [selectedRide, setSelectedRide] = useState<Ride | null>(null);

  // Drivers filters & detail
  const [driverStatusFilter, setDriverStatusFilter] = useState<string>('all');
  const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
  const [rejectReason, setRejectReason] = useState('Unclear CNIC / license document');

  // Passenger detail
  const [selectedPassenger, setSelectedPassenger] = useState<Passenger | null>(null);

  // SOS notes
  const [sosNotes, setSosNotes] = useState<Record<string, string>>({});

  // Support reply
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('all');

  // Pricing local draft
  const [pricingDraft, setPricingDraft] = useState<PricingSettings>(state.pricing);
  const [pricingSavedMsg, setPricingSavedMsg] = useState('');
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoDiscount, setNewPromoDiscount] = useState(15);
  const [newPromoMax, setNewPromoMax] = useState(120);

  // Announcements
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTarget, setAnnTarget] = useState<'all' | 'drivers' | 'passengers'>('all');
  const [annSentMsg, setAnnSentMsg] = useState('');

  // Admin Users add form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'Super Admin' | 'Support Agent'>('Support Agent');

  // Manual wallet adjustment modal
  const [walletDriverTarget, setWalletDriverTarget] = useState<Driver | null>(null);
  const [walletAdjustMode, setWalletAdjustMode] = useState<'add' | 'deduct'>('add');
  const [walletAdjustAmount, setWalletAdjustAmount] = useState(500);
  const [walletAdjustNote, setWalletAdjustNote] = useState('');

  // KPI calculations
  const todayStr = new Date().toDateString();
  const activeRides = useMemo(
    () =>
      state.rides.filter((r) =>
        ['searching', 'driver_arriving', 'driver_arrived', 'in_progress'].includes(r.status)
      ),
    [state.rides]
  );
  const completedToday = useMemo(
    () =>
      state.rides.filter(
        (r) =>
          r.status === 'completed' &&
          new Date(r.completedAt || r.createdAt).toDateString() === todayStr
      ),
    [state.rides, todayStr]
  );
  const cancelledToday = useMemo(
    () =>
      state.rides.filter(
        (r) => r.status === 'cancelled' && new Date(r.createdAt).toDateString() === todayStr
      ),
    [state.rides, todayStr]
  );
  const todayRevenue = useMemo(
    () => completedToday.reduce((sum, r) => sum + r.finalFare, 0),
    [completedToday]
  );
  const totalCommission = useMemo(
    () =>
      state.rides
        .filter((r) => r.status === 'completed')
        .reduce((sum, r) => sum + r.commissionAmount, 0),
    [state.rides]
  );
  const activeSOSAlerts = useMemo(
    () => state.sosAlerts.filter((a) => a.status === 'Active'),
    [state.sosAlerts]
  );
  const pendingDriversCount = useMemo(
    () => state.drivers.filter((d) => d.status === 'Pending').length,
    [state.drivers]
  );

  // Filtered rides
  const filteredRides = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.rides.filter((r) => {
      if (rideStatusFilter !== 'all' && r.status !== rideStatusFilter) return false;
      if (rideCityFilter !== 'all' && r.city !== rideCityFilter) return false;
      if (rideVehicleFilter !== 'all' && r.vehicleType !== rideVehicleFilter) return false;
      if (rideDateFilter && !r.createdAt.startsWith(rideDateFilter)) return false;
      if (
        q &&
        !r.id.toLowerCase().includes(q) &&
        !r.passengerName.toLowerCase().includes(q) &&
        !(r.driverName || '').toLowerCase().includes(q) &&
        !r.pickup.name.toLowerCase().includes(q) &&
        !r.dropoff.name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    state.rides,
    rideStatusFilter,
    rideCityFilter,
    rideVehicleFilter,
    rideDateFilter,
    globalSearch,
  ]);

  // Filtered drivers (Pending sorted first so highlighted!)
  const filteredDrivers = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return [...state.drivers]
      .sort((a, b) => (a.status === 'Pending' ? -1 : 1) - (b.status === 'Pending' ? -1 : 1))
      .filter((d) => {
        if (driverStatusFilter !== 'all' && d.status !== driverStatusFilter) return false;
        if (
          q &&
          !d.name.toLowerCase().includes(q) &&
          !d.plateNumber.toLowerCase().includes(q) &&
          !d.city.toLowerCase().includes(q) &&
          !d.phone.includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [state.drivers, driverStatusFilter, globalSearch]);

  // Filtered passengers
  const filteredPassengers = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return state.passengers.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.city.toLowerCase().includes(q)
    );
  }, [state.passengers, globalSearch]);

  const navItems: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'live_map', label: 'Live Map & Rides', icon: Map, badge: activeRides.length || undefined },
    { id: 'rides', label: 'Rides', icon: Car },
    { id: 'drivers', label: 'Drivers', icon: ShieldCheck, badge: pendingDriversCount || undefined },
    { id: 'passengers', label: 'Passengers', icon: Users },
    { id: 'sos', label: 'SOS & Safety', icon: ShieldAlert, badge: activeSOSAlerts.length || undefined },
    {
      id: 'support',
      label: 'Complaints & Support',
      icon: MessageSquareWarning,
      badge: state.tickets.filter((t) => t.status !== 'Resolved').length || undefined,
    },
    { id: 'payments', label: 'Payments & Commission', icon: CreditCard },
    { id: 'pricing', label: 'Pricing & Settings', icon: Settings },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'admin_users', label: 'Admin Users & Roles', icon: Users },
    { id: 'activity_log', label: 'Activity Log', icon: ClipboardList },
  ];

  // Live selected driver synced with store
  const currentSelectedDriver = selectedDriver
    ? state.drivers.find((d) => d.id === selectedDriver.id) || null
    : null;
  const currentSelectedRide = selectedRide
    ? state.rides.find((r) => r.id === selectedRide.id) || null
    : null;

  return (
    <div className="h-full min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } fixed lg:static inset-y-0 left-0 z-40 w-60 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 shrink-0`}
      >
        <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <KashGoLogo size="sm" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#16A34A] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-nums font-bold ${
                      item.id === 'sos'
                        ? 'bg-red-600 text-white'
                        : active
                        ? 'bg-white/20 text-white'
                        : 'bg-green-100 dark:bg-green-950 text-[#16A34A]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={() => switchRole(null)}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#16A34A] cursor-pointer"
          >
            Switch Role
          </button>
          <button
            type="button"
            onClick={() => {
              void signOutCloud();
              setSession((s) => ({ ...s, activeRole: null, adminAuthEmail: null }));
            }}
            className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 px-3 sm:px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative w-32 sm:w-56 md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-2.5 sm:top-3" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search rides, drivers, plates..."
                className="w-full h-8 sm:h-9 pl-7 sm:pl-8 pr-2.5 sm:pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
              />
            </div>
          </div>

          {/* Live DB Connect + Language + Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            {needsAdminGoogleAuth && (
              <button
                type="button"
                onClick={() => void signInWithGoogleForRole('admin')}
                className="h-8 px-2 sm:px-2.5 rounded-lg bg-[#16A34A] hover:bg-green-700 text-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Connect Live DB</span>
                <span className="sm:hidden">Live DB</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleLanguage}
              className="h-8 px-2 sm:px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold cursor-pointer"
            >
              {session.language === 'en' ? 'اردو' : 'EN'}
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Toggle theme"
            >
              {session.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Live Red SOS Alert Banner */}
        {activeSOSAlerts.length > 0 && (
          <div className="px-4 py-2.5 bg-red-600 text-white flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0 animate-bounce" />
              <span>
                LIVE SOS ALERT ({activeSOSAlerts[0].id}): {activeSOSAlerts[0].passengerName} at{' '}
                {activeSOSAlerts[0].locationLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSection('sos')}
              className="px-3 py-1 rounded-lg bg-white text-red-600 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Respond Now
            </button>
          </div>
        )}

        {/* Active Section Body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* 1. DASHBOARD */}
          {section === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-extrabold">Operations Overview</h1>
                <span className="text-xs text-slate-500">Live synchronized state</span>
              </div>

              {/* 9 KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: 'Total Rides', value: state.rides.length },
                  { label: 'Active Rides Now', value: activeRides.length, accent: true },
                  { label: 'Completed Today', value: completedToday.length },
                  { label: 'Cancelled Today', value: cancelledToday.length },
                  {
                    label: 'Online Drivers',
                    value: state.drivers.filter((d) => d.isOnline).length,
                    accent: true,
                  },
                  { label: 'Total Drivers', value: state.drivers.length },
                  { label: 'Total Passengers', value: state.passengers.length },
                  { label: "Today's Revenue", value: formatPKR(todayRevenue), accent: true },
                  { label: 'Commission Earned', value: formatPKR(totalCommission) },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="text-[11px] font-medium text-slate-500">{kpi.label}</div>
                    <div
                      className={`text-xl font-extrabold font-mono-nums mt-1 ${
                        kpi.accent ? 'text-[#16A34A]' : ''
                      }`}
                    >
                      {kpi.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Pickup Demand Heatmap (Firestore Ride Aggregation) */}
              <PickupHeatmapPanel
                rides={state.rides}
                drivers={state.drivers}
                isCloudConnected={isCloudConnected}
                onConnectCloud={() => signInWithGoogleForRole('admin')}
              />

              {/* 4 Charts */}
              <AdminCharts rides={state.rides} />

              {/* Live Activity Feed */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#16A34A]" />
                    <span>Live Activity Feed</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSection('activity_log')}
                    className="text-xs font-semibold text-[#16A34A] hover:underline cursor-pointer"
                  >
                    View Full Log →
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.activityLogs.slice(0, 8).map((log) => (
                    <div
                      key={log.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span
                          className={`font-bold mr-1.5 ${
                            log.category === 'sos' ? 'text-red-600' : 'text-[#16A34A]'
                          }`}
                        >
                          [{log.category.toUpperCase()}]
                        </span>
                        <span className="font-semibold">{log.actor}:</span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{log.action}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono-nums whitespace-nowrap">
                        {formatTimeAgo(log.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. LIVE MAP & ACTIVE RIDES */}
          {section === 'live_map' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-extrabold">Live Map & Active Rides</h1>
                  <p className="text-xs font-mono-nums text-slate-500">
                    {state.drivers.filter((d) => d.isOnline).length} online drivers ·{' '}
                    {activeRides.length} active rides · {liveHeatmapSummary.uniqueZones} demand zones
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLiveMapHeatmapEnabled((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    liveMapHeatmapEnabled
                      ? 'bg-[#16A34A] border-[#16A34A] text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>Pickup Heatmap {liveMapHeatmapEnabled ? 'On' : 'Off'}</span>
                </button>
              </div>

              <SimulatedMap
                city="Muzaffarabad"
                drivers={state.drivers}
                activeRides={activeRides}
                sosAlerts={state.sosAlerts}
                places={KASHMIR_PLACES}
                heatmapPoints={liveHeatmapSummary.points}
                showHeatmap={liveMapHeatmapEnabled}
                heightClass="h-80"
              />

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
                  Active Rides ({activeRides.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                      <tr>
                        <th className="text-left p-3">Ride ID</th>
                        <th className="text-left p-3">Passenger</th>
                        <th className="text-left p-3">Driver</th>
                        <th className="text-left p-3">Route</th>
                        <th className="text-right p-3">Fare</th>
                        <th className="text-left p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeRides.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-slate-400">
                            No active rides right now. Live rides from passengers will appear here automatically.
                          </td>
                        </tr>
                      ) : (
                        activeRides.map((r) => (
                          <tr
                            key={r.id}
                            onClick={() => setSelectedRide(r)}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                          >
                            <td className="p-3 font-mono-nums font-bold text-[#16A34A]">
                              {r.id}
                              {r.serviceType === 'courier' && (
                                <span className="ml-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                  COURIER
                                </span>
                              )}
                              {r.serviceType === 'intercity' && (
                                <span className="ml-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                                  INTERCITY
                                </span>
                              )}
                            </td>
                            <td className="p-3">{r.passengerName}</td>
                            <td className="p-3">{r.driverName || 'Searching...'}</td>
                            <td className="p-3">
                              {r.pickup.name} → {r.dropoff.name}
                            </td>
                            <td className="p-3 text-right font-mono-nums font-bold">
                              {formatPKR(r.finalFare)}
                            </td>
                            <td className="p-3 font-semibold capitalize">
                              {r.status.replace('_', ' ')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 3. RIDES */}
          {section === 'rides' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-extrabold">All Rides ({filteredRides.length})</h1>
                <button
                  type="button"
                  onClick={() =>
                    exportToCSV(
                      'kashgo-rides.csv',
                      filteredRides.map((r) => ({
                        ID: r.id,
                        Date: r.createdAt,
                        City: r.city,
                        Passenger: r.passengerName,
                        Driver: r.driverName || 'Unassigned',
                        Vehicle: r.vehicleType,
                        Pickup: r.pickup.name,
                        Dropoff: r.dropoff.name,
                        DistanceKm: r.distanceKm,
                        FarePKR: r.finalFare,
                        CommissionPKR: r.commissionAmount,
                        Status: r.status,
                      }))
                    )
                  }
                  className="h-9 px-3.5 rounded-xl bg-[#16A34A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>

              {/* Filters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <select
                  value={rideStatusFilter}
                  onChange={(e) => setRideStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="searching">Searching</option>
                  <option value="driver_arriving">Driver Arriving</option>
                  <option value="driver_arrived">Driver Arrived</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select
                  value={rideCityFilter}
                  onChange={(e) => setRideCityFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="all">All Cities</option>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={rideVehicleFilter}
                  onChange={(e) => setRideVehicleFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                >
                  <option value="all">All Vehicles</option>
                  <option value="bike">Bike</option>
                  <option value="rickshaw">Rickshaw</option>
                  <option value="car">Car</option>
                  <option value="ac_car">AC Car</option>
                </select>
                <input
                  type="date"
                  value={rideDateFilter}
                  onChange={(e) => setRideDateFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">ID</th>
                      <th className="text-left p-3">City</th>
                      <th className="text-left p-3">Passenger</th>
                      <th className="text-left p-3">Driver</th>
                      <th className="text-left p-3">Vehicle</th>
                      <th className="text-right p-3">Fare</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-right p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRides.slice(0, 40).map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td
                          onClick={() => setSelectedRide(r)}
                          className="p-3 font-mono-nums font-bold text-[#16A34A] cursor-pointer hover:underline"
                        >
                          {r.id}
                          {r.serviceType === 'courier' && (
                            <span className="ml-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              COURIER
                            </span>
                          )}
                          {r.serviceType === 'intercity' && (
                            <span className="ml-1.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                              INTERCITY
                            </span>
                          )}
                        </td>
                        <td className="p-3">{r.city}</td>
                        <td className="p-3">{r.passengerName}</td>
                        <td className="p-3">{r.driverName || '—'}</td>
                        <td className="p-3">{vehicleLabel(r.vehicleType, 'en')}</td>
                        <td className="p-3 text-right font-mono-nums font-bold">
                          {formatPKR(r.finalFare)}
                        </td>
                        <td className="p-3 font-semibold capitalize">
                          {r.status.replace('_', ' ')}
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          {r.status !== 'completed' && r.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  updateRideStatus(setState, r.id, 'completed', 'Admin')
                                }
                                className="px-2 py-1 rounded bg-green-50 dark:bg-green-950 text-[#16A34A] font-semibold cursor-pointer"
                              >
                                Resolve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  cancelRide(
                                    setState,
                                    r.id,
                                    'Cancelled by Admin',
                                    'admin',
                                    'Super Admin'
                                  )
                                }
                                className="px-2 py-1 rounded bg-red-50 dark:bg-red-950 text-red-600 font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedRide(r)}
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4. DRIVERS */}
          {section === 'drivers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-xl font-extrabold">
                  Drivers ({filteredDrivers.length})
                </h1>
                <div className="flex items-center gap-1.5">
                  {['all', 'Pending', 'Approved', 'Suspended', 'Rejected'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDriverStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        driverStatusFilter === st
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">Driver</th>
                      <th className="text-left p-3">City & Plate</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-right p-3">Trips</th>
                      <th className="text-right p-3">Rating</th>
                      <th className="text-right p-3">Wallet</th>
                      <th className="text-right p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredDrivers.map((d) => (
                      <tr
                        key={d.id}
                        className={
                          d.status === 'Pending'
                            ? 'bg-amber-50/70 dark:bg-amber-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={d.photo} name={d.name} size="sm" />
                            <div>
                              <div className="font-bold">{d.name}</div>
                              <div className="text-[11px] text-slate-500 font-mono-nums">
                                {d.phone}{' '}
                                {d.phoneVerified && (
                                  <span className="text-[#16A34A] font-sans font-semibold">· OTP ✓</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <div>{d.city}</div>
                          <div className="text-[11px] text-slate-500 font-mono-nums">
                            {d.vehicleModel} · {d.plateNumber}
                          </div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`font-bold ${
                              d.status === 'Approved'
                                ? 'text-[#16A34A]'
                                : d.status === 'Pending'
                                ? 'text-amber-600'
                                : 'text-red-600'
                            }`}
                          >
                            {d.status}
                          </span>
                          <div className="text-[10px] text-slate-500">
                            {d.isOnline ? 'Online' : 'Offline'}
                          </div>
                        </td>
                        <td className="p-3 text-right font-mono-nums">{d.totalTrips}</td>
                        <td className="p-3 text-right font-mono-nums">★ {d.rating}</td>
                        <td
                          className={`p-3 text-right font-mono-nums font-semibold ${
                            d.walletBalance < state.pricing.minWalletBalance ? 'text-red-600' : ''
                          }`}
                        >
                          {formatPKR(d.walletBalance)}
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          {d.status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => approveDriver(setState, d.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#16A34A] text-white font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedDriver(d)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. PASSENGERS */}
          {section === 'passengers' && (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold">
                Passengers ({filteredPassengers.length})
              </h1>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">Name</th>
                      <th className="text-left p-3">Phone</th>
                      <th className="text-left p-3">City</th>
                      <th className="text-right p-3">Rides</th>
                      <th className="text-right p-3">Rating</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-right p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredPassengers.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-bold">{p.name}</td>
                        <td className="p-3 font-mono-nums">
                          {p.phone}{' '}
                          {p.phoneVerified && (
                            <span className="text-[#16A34A] font-sans font-semibold">· OTP ✓</span>
                          )}
                        </td>
                        <td className="p-3">{p.city}</td>
                        <td className="p-3 text-right font-mono-nums">{p.totalRides}</td>
                        <td className="p-3 text-right font-mono-nums">★ {p.rating}</td>
                        <td className="p-3">
                          <span
                            className={`font-bold ${
                              p.status === 'Active' ? 'text-[#16A34A]' : 'text-red-600'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedPassenger(p)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                          >
                            History
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePassengerBlock(setState, p.id)}
                            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                              p.status === 'Active'
                                ? 'bg-red-50 dark:bg-red-950 text-red-600'
                                : 'bg-green-50 dark:bg-green-950 text-[#16A34A]'
                            }`}
                          >
                            {p.status === 'Active' ? 'Block' : 'Unblock'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. SOS & SAFETY */}
          {section === 'sos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-extrabold">SOS & Safety Alerts</h1>
              </div>

              <div className="space-y-3">
                {state.sosAlerts.map((a) => (
                  <div
                    key={a.id}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      a.status === 'Active'
                        ? 'bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldAlert
                          className={`w-5 h-5 ${
                            a.status === 'Active' ? 'text-red-600' : 'text-slate-400'
                          }`}
                        />
                        <span className="font-mono-nums font-bold text-sm">{a.id}</span>
                        <span className="text-xs text-slate-500">
                          Ride {a.rideId} · {formatShortDateTime(a.createdAt)}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          a.status === 'Active' ? 'text-red-600' : 'text-[#16A34A]'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <strong>Passenger:</strong> {a.passengerName} ({a.passengerPhone})
                      </div>
                      <div>
                        <strong>Driver:</strong> {a.driverName || 'N/A'} ({a.driverPhone || '-'})
                      </div>
                      <div>
                        <strong>Location:</strong> {a.locationLabel}
                      </div>
                    </div>

                    {a.status === 'Active' ? (
                      <div className="flex flex-wrap gap-2">
                        <input
                          value={sosNotes[a.id] || ''}
                          onChange={(e) =>
                            setSosNotes((prev) => ({ ...prev, [a.id]: e.target.value }))
                          }
                          placeholder="Resolution notes (e.g. Called passenger, confirmed safe)..."
                          className="flex-1 min-w-[200px] h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleSOS(
                              setState,
                              a.id,
                              sosNotes[a.id] || 'Verified safe with passenger & driver'
                            )
                          }
                          className="h-9 px-4 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                        >
                          Mark as Handled
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        <strong>Handled Notes:</strong> {a.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. COMPLAINTS & SUPPORT */}
          {section === 'support' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-extrabold">Complaints & Support Tickets</h1>
                <div className="flex gap-1.5">
                  {['all', 'Open', 'In Progress', 'Resolved'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTicketStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        ticketStatusFilter === st
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {state.tickets
                  .filter((tk) => ticketStatusFilter === 'all' || tk.status === ticketStatusFilter)
                  .map((tk) => (
                    <div
                      key={tk.id}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-mono-nums font-bold text-[#16A34A] mr-2">
                            {tk.id}
                          </span>
                          <span className="text-sm font-bold">{tk.subject}</span>
                          <span className="text-xs text-slate-500 ml-2">
                            ({tk.senderRole}: {tk.senderName} · {tk.senderPhone})
                          </span>
                        </div>
                        <span className="text-xs font-bold">{tk.status}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{tk.message}</p>
                      {tk.adminReply && (
                        <p className="text-xs p-2.5 rounded-xl bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-200">
                          <strong>Current Reply:</strong> {tk.adminReply}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <input
                          value={ticketReplies[tk.id] ?? tk.adminReply ?? ''}
                          onChange={(e) =>
                            setTicketReplies((prev) => ({ ...prev, [tk.id]: e.target.value }))
                          }
                          placeholder="Write reply to user..."
                          className="flex-1 min-w-[200px] h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                        />
                        {(['In Progress', 'Resolved'] as SupportTicket['status'][]).map((nextSt) => (
                          <button
                            key={nextSt}
                            type="button"
                            onClick={() =>
                              replySupportTicket(
                                setState,
                                tk.id,
                                ticketReplies[tk.id] || 'Resolved by Safar-e-Kashmir Support.',
                                nextSt
                              )
                            }
                            className={`h-9 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                              nextSt === 'Resolved'
                                ? 'bg-[#16A34A] text-white'
                                : 'border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            Mark {nextSt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 8. PAYMENTS & COMMISSION */}
          {section === 'payments' && (
            <div className="space-y-5">
              <h1 className="text-xl font-extrabold">Payments, Commission & Wallet Dues</h1>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">Cash Rides Total</div>
                  <div className="text-xl font-extrabold font-mono-nums mt-1">
                    {formatPKR(
                      state.rides
                        .filter((r) => r.status === 'completed')
                        .reduce((s, r) => s + r.finalFare, 0)
                    )}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">
                    Safar-e-Kashmir Commission ({state.pricing.commissionPercent}% /{' '}
                    {state.pricing.premiumCommissionPercent ?? 10}%)
                  </div>
                  <div className="text-xl font-extrabold font-mono-nums text-[#16A34A] mt-1">
                    {formatPKR(totalCommission)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 font-mono-nums">
                    ≤ Rs. {state.pricing.premiumThresholdPkr ?? 1000}: {state.pricing.commissionPercent}% · &gt; Rs. {state.pricing.premiumThresholdPkr ?? 1000}: {state.pricing.premiumCommissionPercent ?? 10}%
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">
                    Drivers Below Limit ({formatPKR(state.pricing.minWalletBalance)})
                  </div>
                  <div className="text-xl font-extrabold font-mono-nums text-red-600 mt-1">
                    {
                      state.drivers.filter(
                        (d) => d.walletBalance < state.pricing.minWalletBalance
                      ).length
                    }
                  </div>
                </div>
              </div>

              {/* Pending Commission Dues (Negative or Low Balance Drivers) */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/70 overflow-x-auto">
                <div className="p-4 border-b border-red-100 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/20 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-red-700 dark:text-red-300">
                      Pending Commission Dues (Negative / Low Wallet Balance)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Drivers below {formatPKR(state.pricing.minWalletBalance)} cannot go Online until topped up or adjusted.
                    </p>
                  </div>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">Driver</th>
                      <th className="text-left p-3">City & Phone</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-right p-3">Wallet Balance</th>
                      <th className="text-right p-3">Manual Adjustment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {state.drivers
                      .filter((d) => d.walletBalance <= Math.max(200, state.pricing.minWalletBalance))
                      .sort((a, b) => a.walletBalance - b.walletBalance)
                      .map((d) => (
                        <tr key={d.id}>
                          <td className="p-3 font-bold">{d.name}</td>
                          <td className="p-3">
                            {d.city} · <span className="font-mono-nums">{d.phone}</span>
                          </td>
                          <td className="p-3">
                            <span
                              className={
                                d.walletBalance < state.pricing.minWalletBalance
                                  ? 'text-red-600 font-bold'
                                  : 'text-amber-600 font-semibold'
                              }
                            >
                              {d.walletBalance < state.pricing.minWalletBalance
                                ? 'Blocked (Dues Pending)'
                                : 'Low Balance'}
                            </span>
                          </td>
                          <td
                            className={`p-3 text-right font-mono-nums font-extrabold ${
                              d.walletBalance < 0 ? 'text-red-600' : 'text-amber-600'
                            }`}
                          >
                            {formatPKR(d.walletBalance)}
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setWalletDriverTarget(d);
                                setWalletAdjustMode('add');
                                setWalletAdjustAmount(Math.max(500, Math.abs(d.walletBalance)));
                                setWalletAdjustNote('Cash commission received at office');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#16A34A] text-white font-bold cursor-pointer"
                            >
                              Add / Deduct
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Driver Wallet Balances */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
                  All Driver Wallets & Manual Controls
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">Driver</th>
                      <th className="text-left p-3">City</th>
                      <th className="text-right p-3">Total Earned</th>
                      <th className="text-right p-3">Wallet Balance</th>
                      <th className="text-right p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {state.drivers.slice(0, 18).map((d) => (
                      <tr key={d.id}>
                        <td className="p-3 font-semibold">{d.name}</td>
                        <td className="p-3">{d.city}</td>
                        <td className="p-3 text-right font-mono-nums">
                          {formatPKR(d.totalEarnings)}
                        </td>
                        <td
                          className={`p-3 text-right font-mono-nums font-bold ${
                            d.walletBalance < state.pricing.minWalletBalance
                              ? 'text-red-600'
                              : 'text-[#16A34A]'
                          }`}
                        >
                          {formatPKR(d.walletBalance)}
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setWalletDriverTarget(d);
                              setWalletAdjustMode('add');
                              setWalletAdjustAmount(500);
                              setWalletAdjustNote('');
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold hover:border-[#16A34A] cursor-pointer"
                          >
                            Adjust +/-
                          </button>
                          {d.walletBalance > 0 && (
                            <button
                              type="button"
                              onClick={() => settleDriverPayout(setState, d.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#16A34A] text-white font-bold cursor-pointer"
                            >
                              Settle
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Recent Wallet Transactions Ledger */}
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 font-bold text-sm">
                  Recent Wallet Ledger ({state.walletTransactions.length})
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">Driver</th>
                      <th className="text-left p-3">Type</th>
                      <th className="text-left p-3">Note</th>
                      <th className="text-right p-3">Amount</th>
                      <th className="text-right p-3">Balance After</th>
                      <th className="text-right p-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {state.walletTransactions.slice(0, 15).map((tx) => (
                      <tr key={tx.id}>
                        <td className="p-3 font-semibold">{tx.driverName}</td>
                        <td className="p-3 capitalize">{tx.type.replace('_', ' ')}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-300">{tx.note}</td>
                        <td
                          className={`p-3 text-right font-mono-nums font-bold ${
                            tx.amount >= 0 ? 'text-[#16A34A]' : 'text-red-600'
                          }`}
                        >
                          {tx.amount >= 0 ? `+${formatPKR(tx.amount)}` : formatPKR(tx.amount)}
                        </td>
                        <td className="p-3 text-right font-mono-nums">
                          {formatPKR(tx.balanceAfter)}
                        </td>
                        <td className="p-3 text-right font-mono-nums text-slate-400">
                          {formatShortDateTime(tx.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 9. PRICING & SETTINGS */}
          {section === 'pricing' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-extrabold">Pricing, Service Areas & Promos</h1>
                <button
                  type="button"
                  onClick={() => {
                    updatePricingSettings(setState, pricingDraft);
                    setPricingSavedMsg('Settings saved & synced live!');
                    setTimeout(() => setPricingSavedMsg(''), 3000);
                  }}
                  className="h-9 px-4 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                >
                  Save Pricing Settings
                </button>
              </div>
              {pricingSavedMsg && (
                <p className="text-xs font-bold text-[#16A34A]">{pricingSavedMsg}</p>
              )}

              {/* Commission, Wallet Floor & Negotiation Range */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid sm:grid-cols-3 lg:grid-cols-7 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Standard Comm (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={pricingDraft.commissionPercent}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        commissionPercent: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Premium Comm (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={pricingDraft.premiumCommissionPercent ?? 10}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        premiumCommissionPercent: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Threshold (PKR)</label>
                  <input
                    type="number"
                    min={100}
                    value={pricingDraft.premiumThresholdPkr ?? 1000}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        premiumThresholdPkr: Number(e.target.value) || 1000,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">0% Offer (Days)</label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={pricingDraft.onboardingZeroCommissionDays ?? 30}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        onboardingZeroCommissionDays: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Min Wallet Limit (PKR)</label>
                  <input
                    type="number"
                    value={pricingDraft.minWalletBalance}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        minWalletBalance: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Min Fare Delta (%)</label>
                  <input
                    type="number"
                    value={pricingDraft.minOfferPercentDelta}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        minOfferPercentDelta: Number(e.target.value) || -30,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Max Fare Delta (%)</label>
                  <input
                    type="number"
                    value={pricingDraft.maxOfferPercentDelta}
                    onChange={(e) =>
                      setPricingDraft((p) => ({
                        ...p,
                        maxOfferPercentDelta: Number(e.target.value) || 50,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                  />
                </div>
              </div>

              {/* Vehicle Pricing */}
              <div className="grid sm:grid-cols-2 gap-3">
                {(['bike', 'rickshaw', 'car', 'ac_car'] as VehicleType[]).map((vt) => {
                  const v = pricingDraft.vehicles[vt];
                  return (
                    <div
                      key={vt}
                      className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">{v.label}</span>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={v.enabled}
                            onChange={(e) =>
                              setPricingDraft((p) => ({
                                ...p,
                                vehicles: {
                                  ...p.vehicles,
                                  [vt]: { ...v, enabled: e.target.checked },
                                },
                              }))
                            }
                          />
                          <span>{v.enabled ? 'Enabled' : 'Disabled'}</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-500">Base (Rs)</span>
                          <input
                            type="number"
                            value={v.baseFare}
                            onChange={(e) =>
                              setPricingDraft((p) => ({
                                ...p,
                                vehicles: {
                                  ...p.vehicles,
                                  [vt]: { ...v, baseFare: Number(e.target.value) || 0 },
                                },
                              }))
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500">Per Km</span>
                          <input
                            type="number"
                            value={v.perKmRate}
                            onChange={(e) =>
                              setPricingDraft((p) => ({
                                ...p,
                                vehicles: {
                                  ...p.vehicles,
                                  [vt]: { ...v, perKmRate: Number(e.target.value) || 0 },
                                },
                              }))
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500">Min Fare</span>
                          <input
                            type="number"
                            value={v.minimumFare}
                            onChange={(e) =>
                              setPricingDraft((p) => ({
                                ...p,
                                vehicles: {
                                  ...p.vehicles,
                                  [vt]: { ...v, minimumFare: Number(e.target.value) || 0 },
                                },
                              }))
                            }
                            className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono-nums"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Service Areas */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-sm font-bold">Service Areas (AJK Cities)</h3>
                <div className="flex flex-wrap gap-3">
                  {CITIES.map((city) => (
                    <label
                      key={city}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={pricingDraft.serviceAreas[city]}
                        onChange={(e) =>
                          setPricingDraft((p) => ({
                            ...p,
                            serviceAreas: { ...p.serviceAreas, [city]: e.target.checked },
                          }))
                        }
                      />
                      <span>{city}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Promo Codes */}
              <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold">Promo Codes</h3>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={newPromoCode}
                    onChange={(e) => setNewPromoCode(e.target.value)}
                    placeholder="Code (e.g. AJK30)"
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs uppercase"
                  />
                  <input
                    type="number"
                    value={newPromoDiscount}
                    onChange={(e) => setNewPromoDiscount(Number(e.target.value) || 10)}
                    placeholder="% Off"
                    className="w-24 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-nums"
                  />
                  <input
                    type="number"
                    value={newPromoMax}
                    onChange={(e) => setNewPromoMax(Number(e.target.value) || 100)}
                    placeholder="Max PKR"
                    className="w-28 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPromoCode.trim()) return;
                      createPromoCode(setState, newPromoCode, newPromoDiscount, newPromoMax);
                      setNewPromoCode('');
                    }}
                    className="h-9 px-4 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                  >
                    + Add Promo
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {state.promos.map((pr) => (
                    <div key={pr.id} className="py-2 flex items-center justify-between">
                      <div>
                        <span className="font-mono-nums font-bold">{pr.code}</span> ·{' '}
                        {pr.discountPercent}% off (max {formatPKR(pr.maxDiscountPkr)}) · Used{' '}
                        {pr.usageCount}x
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePromoCode(setState, pr.id)}
                        className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                          pr.enabled
                            ? 'bg-green-50 dark:bg-green-950 text-[#16A34A]'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {pr.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 10. NOTIFICATIONS */}
          {section === 'notifications' && (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold">Announcements & Broadcasts</h1>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!annTitle.trim() || !annMessage.trim()) return;
                  sendAnnouncement(setState, annTitle.trim(), annMessage.trim(), annTarget);
                  setAnnTitle('');
                  setAnnMessage('');
                  setAnnSentMsg('Broadcast sent! Visible immediately in selected apps.');
                  setTimeout(() => setAnnSentMsg(''), 3500);
                }}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement Title"
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                    required
                  />
                  <select
                    value={annTarget}
                    onChange={(e) =>
                      setAnnTarget(e.target.value as 'all' | 'drivers' | 'passengers')
                    }
                    className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  >
                    <option value="all">All Users (Passengers & Drivers)</option>
                    <option value="passengers">Passengers Only</option>
                    <option value="drivers">Drivers Only</option>
                  </select>
                </div>
                <textarea
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Write announcement message..."
                  rows={3}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  required
                />
                {annSentMsg && <p className="text-xs font-bold text-[#16A34A]">{annSentMsg}</p>}
                <button
                  type="submit"
                  className="h-10 px-5 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                >
                  Send Broadcast
                </button>
              </form>

              <div className="space-y-2.5">
                {state.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold">
                      <span>{a.title}</span>
                      <span className="text-[#16A34A] uppercase">{a.target}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{a.message}</p>
                    <p className="text-[11px] text-slate-400">{formatShortDateTime(a.createdAt)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. ADMIN USERS & ROLES */}
          {section === 'admin_users' && (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold">Admin Users & Roles</h1>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newAdminName.trim() || !newAdminEmail.trim()) return;
                  setState((prev) => ({
                    ...prev,
                    adminUsers: [
                      ...prev.adminUsers,
                      {
                        id: `adm-${Date.now()}`,
                        name: newAdminName.trim(),
                        email: newAdminEmail.trim(),
                        role: newAdminRole,
                        active: true,
                        lastActive: new Date().toISOString(),
                      },
                    ],
                  }));
                  setNewAdminName('');
                  setNewAdminEmail('');
                }}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-2.5"
              >
                <input
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Staff Name"
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  required
                />
                <input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="Email (e.g. safarekashmir0@gmail.com)"
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  required
                />
                <select
                  value={newAdminRole}
                  onChange={(e) =>
                    setNewAdminRole(e.target.value as 'Super Admin' | 'Support Agent')
                  }
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                >
                  <option value="Super Admin">Super Admin</option>
                  <option value="Support Agent">Support Agent</option>
                </select>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                >
                  + Add Admin User
                </button>
              </form>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500">
                    <tr>
                      <th className="text-left p-3">Name</th>
                      <th className="text-left p-3">Email</th>
                      <th className="text-left p-3">Role</th>
                      <th className="text-left p-3">Status</th>
                      <th className="text-right p-3">Toggle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {state.adminUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="p-3 font-bold">{u.name}</td>
                        <td className="p-3 font-mono-nums">{u.email}</td>
                        <td className="p-3 font-semibold text-[#16A34A]">{u.role}</td>
                        <td className="p-3">{u.active ? 'Active' : 'Disabled'}</td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                adminUsers: prev.adminUsers.map((au) =>
                                  au.id === u.id ? { ...au, active: !au.active } : au
                                ),
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold cursor-pointer"
                          >
                            {u.active ? 'Disable' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 12. ACTIVITY LOG */}
          {section === 'activity_log' && (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold">System Activity Log</h1>
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {state.activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span
                        className={`font-bold mr-2 ${
                          log.category === 'sos' ? 'text-red-600' : 'text-[#16A34A]'
                        }`}
                      >
                        [{log.category.toUpperCase()}]
                      </span>
                      <strong>{log.actor}</strong> — {log.action}
                    </div>
                    <span className="text-[11px] font-mono-nums text-slate-400 whitespace-nowrap">
                      {formatShortDateTime(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Driver Detail & Approval Drawer */}
      {currentSelectedDriver && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full overflow-y-auto p-6 space-y-5 border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Driver Review</h2>
              <button
                type="button"
                onClick={() => setSelectedDriver(null)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <Avatar src={currentSelectedDriver.photo} name={currentSelectedDriver.name} size="lg" />
              <div>
                <h3 className="text-base font-bold">{currentSelectedDriver.name}</h3>
                <p className="text-xs text-slate-500 font-mono-nums">
                  {currentSelectedDriver.phone} · {currentSelectedDriver.city}
                </p>
                <p className="text-xs font-bold text-[#16A34A] mt-0.5">
                  Status: {currentSelectedDriver.status}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">CNIC Number</span>
                <span className="font-mono-nums font-bold">{currentSelectedDriver.cnic}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle</span>
                <span className="font-semibold">
                  {currentSelectedDriver.vehicleModel} ({currentSelectedDriver.plateNumber})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Driving License</span>
                <span className="font-mono-nums text-[#16A34A]">
                  {currentSelectedDriver.licenseDoc}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Vehicle Reg Doc</span>
                <span className="font-mono-nums text-[#16A34A]">
                  {currentSelectedDriver.vehicleDoc}
                </span>
              </div>
            </div>

            {/* Uploaded Document Preview Boxes */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1">
                <FileText className="w-6 h-6 mx-auto text-[#16A34A]" />
                <div className="font-semibold">CNIC & License Scan</div>
                <div className="text-[10px] text-slate-400">{currentSelectedDriver.licenseDoc}</div>
              </div>
              <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-1">
                <FileText className="w-6 h-6 mx-auto text-[#16A34A]" />
                <div className="font-semibold">Registration SmartCard</div>
                <div className="text-[10px] text-slate-400">{currentSelectedDriver.vehicleDoc}</div>
              </div>
            </div>

            {/* Admin Moderation Buttons */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => approveDriver(setState, currentSelectedDriver.id)}
                  className="min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold cursor-pointer"
                >
                  Approve Driver
                </button>
                {currentSelectedDriver.status === 'Suspended' ? (
                  <button
                    type="button"
                    onClick={() => unsuspendDriver(setState, currentSelectedDriver.id)}
                    className="min-h-[44px] rounded-xl border border-[#16A34A] text-[#16A34A] text-xs font-bold cursor-pointer"
                  >
                    Unsuspend
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => suspendDriver(setState, currentSelectedDriver.id)}
                    className="min-h-[44px] rounded-xl border border-amber-300 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    Suspend Driver
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Rejection reason..."
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="button"
                  onClick={() => rejectDriver(setState, currentSelectedDriver.id, rejectReason)}
                  className="w-full min-h-[40px] rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 text-xs font-bold border border-red-200 dark:border-red-900 cursor-pointer"
                >
                  Reject with Reason
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ride Detail & Timeline Modal */}
      {currentSelectedRide && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold font-mono-nums">
                Ride {currentSelectedRide.id}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRide(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <strong>Passenger:</strong> {currentSelectedRide.passengerName}
              </div>
              <div>
                <strong>Driver:</strong> {currentSelectedRide.driverName || 'Searching'}
              </div>
              <div>
                <strong>Pickup:</strong> {currentSelectedRide.pickup.name}
              </div>
              <div>
                <strong>Drop-off:</strong> {currentSelectedRide.dropoff.name}
              </div>
              <div>
                <strong>Fare:</strong> {formatPKR(currentSelectedRide.finalFare)}
              </div>
              <div>
                <strong>Status:</strong> {currentSelectedRide.status}
              </div>
              {currentSelectedRide.serviceType === 'courier' && currentSelectedRide.courierDetails && (
                <div className="col-span-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 space-y-0.5">
                  <div>
                    <strong>Service:</strong> Courier Parcel ({currentSelectedRide.courierDetails.parcelType} ·{' '}
                    {currentSelectedRide.courierDetails.packageSize}
                    {currentSelectedRide.courierDetails.fragile ? ' · Fragile' : ''})
                  </div>
                  <div>
                    <strong>Receiver:</strong> {currentSelectedRide.courierDetails.recipientName} (
                    {currentSelectedRide.courierDetails.recipientPhone})
                  </div>
                </div>
              )}
              {currentSelectedRide.serviceType === 'intercity' && currentSelectedRide.intercityDetails && (
                <div className="col-span-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                  <strong>Service:</strong> City-to-City ({currentSelectedRide.distanceKm} km ·{' '}
                  {currentSelectedRide.intercityDetails.rideShareMode === 'shared'
                    ? `Shared ${currentSelectedRide.intercityDetails.seats} seat(s)`
                    : 'Private Car'}
                  )
                </div>
              )}
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-500">Ride Timeline</h4>
              <div className="space-y-1.5 text-xs">
                {currentSelectedRide.timeline.map((ev, i) => (
                  <div
                    key={i}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950 flex justify-between gap-2"
                  >
                    <span>
                      <strong>{ev.actor}:</strong> {ev.label}
                    </span>
                    <span className="font-mono-nums text-slate-400">
                      {formatShortDateTime(ev.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Passenger Ride History Modal */}
      {selectedPassenger && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{selectedPassenger.name} — Ride History</h3>
              <button
                type="button"
                onClick={() => setSelectedPassenger(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {state.rides
                .filter((r) => r.passengerId === selectedPassenger.id)
                .map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex justify-between"
                  >
                    <div>
                      <div className="font-bold">
                        {r.id}: {r.pickup.name} → {r.dropoff.name}
                      </div>
                      <div className="text-slate-500">
                        {formatShortDateTime(r.createdAt)} · {r.status}
                      </div>
                    </div>
                    <div className="font-mono-nums font-bold">{formatPKR(r.finalFare)}</div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
      {/* Manual Wallet Adjustment Modal */}
      {walletDriverTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Adjust Driver Wallet</h3>
                <p className="text-xs text-slate-500">
                  {walletDriverTarget.name} · Current:{' '}
                  <span className="font-mono-nums font-bold">
                    {formatPKR(
                      state.drivers.find((d) => d.id === walletDriverTarget.id)?.walletBalance ??
                        walletDriverTarget.walletBalance
                    )}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalletDriverTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWalletAdjustMode('add')}
                className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  walletAdjustMode === 'add'
                    ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                + Add Balance
              </button>
              <button
                type="button"
                onClick={() => setWalletAdjustMode('deduct')}
                className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  walletAdjustMode === 'deduct'
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-600'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                - Deduct Balance
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="text-xs font-semibold block mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  min={1}
                  value={walletAdjustAmount}
                  onChange={(e) => setWalletAdjustAmount(Number(e.target.value) || 0)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Note / Reason</label>
                <input
                  type="text"
                  value={walletAdjustNote}
                  onChange={(e) => setWalletAdjustNote(e.target.value)}
                  placeholder="e.g. Cash collected at Muzaffarabad office"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWalletDriverTarget(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (walletAdjustAmount <= 0) return;
                  const delta =
                    walletAdjustMode === 'add' ? walletAdjustAmount : -walletAdjustAmount;
                  adjustDriverWallet(
                    setState,
                    walletDriverTarget.id,
                    delta,
                    walletAdjustNote ||
                      (walletAdjustMode === 'add'
                        ? 'Manual credit by Admin'
                        : 'Manual deduction by Admin')
                  );
                  setWalletDriverTarget(null);
                }}
                className={`min-h-[42px] rounded-xl text-white text-xs font-bold cursor-pointer ${
                  walletAdjustMode === 'add' ? 'bg-[#16A34A]' : 'bg-red-600'
                }`}
              >
                {walletAdjustMode === 'add' ? 'Add' : 'Deduct'} {formatPKR(walletAdjustAmount)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
