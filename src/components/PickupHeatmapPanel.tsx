import React, { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CityName, Driver, Place, Ride } from '../types';
import { CITIES, formatPKR, formatTimeAgo } from '../utils/helpers';
import {
  aggregatePickupDemand,
  HeatmapServiceFilter,
  HeatmapTimeRange,
  PickupHotspot,
} from '../utils/heatmap';
import { fetchPickupHeatmapRidesFromFirestore } from '../services/firebaseSync';
import { KASHMIR_PLACES } from '../data/mockData';
import { MapHeatmapPoint, SimulatedMap } from './SimulatedMap';

interface PickupHeatmapPanelProps {
  rides: Ride[];
  drivers: Driver[];
  isCloudConnected: boolean;
  onConnectCloud: () => Promise<unknown>;
}

const TIME_RANGE_OPTIONS: Array<{ id: HeatmapTimeRange; label: string }> = [
  { id: '24h', label: '24h' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: 'all', label: 'All' },
];

export const PickupHeatmapPanel: React.FC<PickupHeatmapPanelProps> = ({
  rides,
  drivers,
  isCloudConnected,
  onConnectCloud,
}) => {
  const [timeRange, setTimeRange] = useState<HeatmapTimeRange>('all');
  const [cityFilter, setCityFilter] = useState<CityName | 'all'>('all');
  const [serviceFilter, setServiceFilter] = useState<HeatmapServiceFilter>('all');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showSupplyDrivers, setShowSupplyDrivers] = useState(false);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);

  const [queriedRides, setQueriedRides] = useState<Ride[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Use live Firestore stream rides when available; allow explicit Firestore query refresh on demand
  const handleSyncFirestore = async () => {
    if (!isCloudConnected) return;
    setIsLoading(true);
    setFetchError(null);
    try {
      const docs = await fetchPickupHeatmapRidesFromFirestore('all');
      setQueriedRides(docs);
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : 'Unable to query pickup requests from Firestore.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isCloudConnected) {
      setLastSyncedAt(new Date().toISOString());
    } else {
      setQueriedRides(null);
    }
  }, [isCloudConnected, rides.length]);

  const effectiveRides = useMemo(() => {
    if (rides.length > 0) return rides;
    return queriedRides || [];
  }, [rides, queriedRides]);

  const summary = useMemo(
    () =>
      aggregatePickupDemand(effectiveRides, {
        timeRange,
        city: cityFilter,
        serviceType: serviceFilter,
      }),
    [effectiveRides, timeRange, cityFilter, serviceFilter]
  );

  const selectedHotspot: PickupHotspot | null = useMemo(
    () => summary.hotspots.find((h) => h.id === selectedHotspotId) || null,
    [summary.hotspots, selectedHotspotId]
  );

  const focusPlace: Place | null = useMemo(() => {
    if (!selectedHotspot) return null;
    return {
      id: selectedHotspot.id,
      name: selectedHotspot.label,
      nameUr: selectedHotspot.label,
      town: selectedHotspot.town,
      city: selectedHotspot.city,
      area: selectedHotspot.area,
      x: 50,
      y: 50,
      lat: selectedHotspot.lat,
      lng: selectedHotspot.lng,
    };
  }, [selectedHotspot]);

  const mapCity: CityName =
    cityFilter !== 'all'
      ? cityFilter
      : selectedHotspot?.city || summary.topHotspot?.city || 'Muzaffarabad';

  const mapTown: string | undefined =
    selectedHotspot?.town ||
    (cityFilter !== 'all' ? cityFilter : summary.topHotspot?.town || undefined);

  const filteredOnlineDrivers = useMemo(() => {
    if (!showSupplyDrivers) return [];
    return drivers.filter(
      (d) => d.isOnline && (cityFilter === 'all' || d.city === cityFilter)
    );
  }, [drivers, showSupplyDrivers, cityFilter]);

  const hasActiveFilters =
    timeRange !== 'all' || cityFilter !== 'all' || serviceFilter !== 'all';

  const handleSelectMapPoint = (pt: MapHeatmapPoint) => {
    if (pt.id) {
      setSelectedHotspotId(pt.id);
    }
  };

  return (
    <section
      aria-label="Pickup Demand Heatmap"
      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
    >
      {/* Header + Toolbar Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Pickup Demand Heatmap
            </h2>
            {selectedHotspot && (
              <button
                type="button"
                onClick={() => setSelectedHotspotId(null)}
                className="text-[11px] font-semibold text-[#16A34A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Show All Zones
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums truncate">
            {summary.totalRequests} requests · {summary.uniqueZones} pickup zones ·{' '}
            {summary.activeRequests} active · Peak:{' '}
            {summary.topHotspot
              ? `${summary.topHotspot.label} (${summary.topHotspot.count})`
              : 'None'}
          </p>
        </div>

        {/* Interactive Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Time Range Segmented Control */}
          <div
            role="group"
            aria-label="Heatmap time window"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
          >
            {TIME_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTimeRange(opt.id);
                  setSelectedHotspotId(null);
                }}
                className={`h-7 px-2.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  timeRange === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter heatmap by city"
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value as CityName | 'all');
              setSelectedHotspotId(null);
            }}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="all">All AJK Cities</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter heatmap by service type"
            value={serviceFilter}
            onChange={(e) => {
              setServiceFilter(e.target.value as HeatmapServiceFilter);
              setSelectedHotspotId(null);
            }}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Services</option>
            <option value="ride">City Rides</option>
            <option value="intercity">City-to-City</option>
            <option value="courier">Courier</option>
          </select>

          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showHeatmap
                ? 'bg-[#16A34A] border-[#16A34A] text-white'
                : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>Heatmap {showHeatmap ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSupplyDrivers((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showSupplyDrivers
                ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>Drivers</span>
          </button>

          {isCloudConnected && (
            <button
              type="button"
              onClick={() => void handleSyncFirestore()}
              disabled={isLoading}
              aria-label="Refresh ride data from Firestore"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#16A34A] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {fetchError && (
        <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 flex items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => void handleSyncFirestore()}
            className="font-bold underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Split: Interactive Map + Top Pickup Zones Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Heatmap Map Viewport */}
        <div className="lg:col-span-8 flex flex-col gap-2.5">
          <div className="relative rounded-2xl overflow-hidden">
            <SimulatedMap
              city={mapCity}
              town={mapTown}
              focusPlace={focusPlace}
              drivers={filteredOnlineDrivers}
              places={KASHMIR_PLACES}
              heatmapPoints={summary.points}
              showHeatmap={showHeatmap}
              fitHeatmapBounds={!focusPlace}
              onSelectHeatmapPoint={handleSelectMapPoint}
              heightClass="h-[340px] lg:h-[420px]"
            />

            {/* Unauthenticated Cloud State */}
            {!isCloudConnected && effectiveRides.length === 0 && (
              <div className="absolute inset-0 z-[1050] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4">
                <div className="max-w-sm w-full p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3 shadow-lg">
                  <ShieldCheck className="w-8 h-8 text-[#16A34A] mx-auto" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Connect Firestore for Live Heatmap
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sign in with your authorized Google admin account to aggregate real pickup requests from Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onConnectCloud()}
                    className="h-9 px-4 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Connect Live DB</span>
                  </button>
                </div>
              </div>
            )}

            {/* Empty State when Connected */}
            {isCloudConnected && !isLoading && summary.hotspots.length === 0 && (
              <div className="absolute inset-0 z-[1050] pointer-events-none flex items-center justify-center p-4">
                <div className="pointer-events-auto max-w-xs w-full p-4 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 text-center space-y-2.5 shadow-md">
                  <MapPin className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {hasActiveFilters
                      ? 'No pickup requests match these filters.'
                      : 'No pickup requests recorded in Firestore yet.'}
                  </p>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={() => {
                        setTimeRange('all');
                        setCityFilter('all');
                        setServiceFilter('all');
                      }}
                      className="h-8 px-3 rounded-lg bg-[#16A34A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Filters</span>
                    </button>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Hotspots update automatically whenever passengers submit rides.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Loading overlay on explicit refresh when no cached data yet */}
            {isLoading && effectiveRides.length === 0 && (
              <div className="absolute inset-0 z-[1050] bg-white/70 dark:bg-slate-950/70 flex items-center justify-center">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Loader2 className="w-4 h-4 animate-spin text-[#16A34A]" />
                  <span>Aggregating Firestore pickup demand...</span>
                </div>
              </div>
            )}
          </div>

          {/* Thermal Scale Legend + Sync Timestamp */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2.5">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Pickup Density:
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                <span>Low</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                <span>Moderate</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
                <span>High</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                <span>Peak</span>
              </span>
            </div>
            <span className="font-mono-nums">
              {isCloudConnected && lastSyncedAt
                ? `Firestore live · synced ${formatTimeAgo(lastSyncedAt)}`
                : 'Firestore disconnected'}
            </span>
          </div>
        </div>

        {/* Ranked Pickup Hotspots Panel */}
        <div className="lg:col-span-4 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden bg-slate-50/40 dark:bg-slate-950/40">
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Top Demand Pickup Zones
            </h3>
            <span className="text-[11px] font-mono-nums text-slate-500">
              {summary.hotspots.length} zones
            </span>
          </div>

          {isLoading && effectiveRides.length === 0 ? (
            <div className="p-3.5 space-y-2.5">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-12 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
                />
              ))}
            </div>
          ) : summary.hotspots.length === 0 ? (
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-1.5 text-xs text-slate-500">
              <MapPin className="w-5 h-5 text-slate-400" />
              <p className="font-medium text-slate-600 dark:text-slate-300">
                No demand zones yet
              </p>
              <p className="text-[11px] text-slate-400">
                Completed, active, and searching ride pickups aggregate here by coordinates.
              </p>
            </div>
          ) : (
            <div className="flex-1 max-h-[340px] lg:max-h-[404px] overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800">
              {summary.hotspots.map((spot, idx) => {
                const isSelected = spot.id === selectedHotspotId;
                const tierColorClass =
                  spot.tier === 'High'
                    ? 'text-red-600 dark:text-red-400'
                    : spot.tier === 'Moderate'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-[#16A34A] dark:text-emerald-400';

                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() =>
                      setSelectedHotspotId((curr) => (curr === spot.id ? null : spot.id))
                    }
                    className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-green-50/90 dark:bg-green-950/30'
                        : 'hover:bg-white dark:hover:bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono-nums font-bold text-slate-400">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {spot.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {spot.town}
                          {spot.town !== spot.city ? ` · ${spot.city}` : ''} ·{' '}
                          <span className={`font-semibold ${tierColorClass}`}>
                            {spot.tier} demand
                          </span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono-nums font-extrabold text-slate-900 dark:text-white">
                          {spot.count} {spot.count === 1 ? 'ride' : 'rides'}
                        </div>
                        <div className="text-[10px] font-mono-nums text-slate-500">
                          {spot.sharePercent}% · Avg {formatPKR(spot.avgFare)}
                        </div>
                      </div>
                    </div>

                    {/* Clean Demand Intensity Bar */}
                    <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${Math.round(spot.intensity * 100)}%` }}
                        className={`h-full rounded-full transition-all ${
                          spot.tier === 'High'
                            ? 'bg-red-600'
                            : spot.tier === 'Moderate'
                            ? 'bg-amber-500'
                            : 'bg-[#16A34A]'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
