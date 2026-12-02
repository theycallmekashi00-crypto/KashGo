import { CityName, Ride } from '../types';
import { getPlaceLatLng, haversineDistanceKm } from './helpers';

export type HeatmapTimeRange = '24h' | '7d' | '30d' | 'all';
export type HeatmapServiceFilter = 'all' | 'ride' | 'intercity' | 'courier';

export interface HeatmapPoint {
  id: string;
  lat: number;
  lng: number;
  weight: number;
  count: number;
  label: string;
  area: string;
  town: string;
  city: CityName;
}

export interface PickupHotspot {
  id: string;
  label: string;
  area: string;
  town: string;
  city: CityName;
  lat: number;
  lng: number;
  count: number;
  activeCount: number;
  completedCount: number;
  cancelledCount: number;
  avgFare: number;
  sharePercent: number;
  intensity: number;
  tier: 'High' | 'Moderate' | 'Low';
  lastRequestedAt: string;
}

export interface PickupHeatmapSummary {
  totalRequests: number;
  activeRequests: number;
  uniqueZones: number;
  topHotspot: PickupHotspot | null;
  topTown: string | null;
  hotspots: PickupHotspot[];
  points: HeatmapPoint[];
}

export interface HeatmapFilters {
  timeRange: HeatmapTimeRange;
  city: CityName | 'all';
  serviceType: HeatmapServiceFilter;
}

interface InternalCluster {
  id: string;
  latSum: number;
  lngSum: number;
  lat: number;
  lng: number;
  count: number;
  activeCount: number;
  completedCount: number;
  cancelledCount: number;
  fareSum: number;
  city: CityName;
  townCounts: Record<string, number>;
  labelCounts: Record<string, { count: number; area: string }>;
  lastRequestedAt: string;
}

function getCutoffTimestamp(timeRange: HeatmapTimeRange): number {
  const now = Date.now();
  if (timeRange === '24h') return now - 24 * 60 * 60 * 1000;
  if (timeRange === '7d') return now - 7 * 24 * 60 * 60 * 1000;
  if (timeRange === '30d') return now - 30 * 24 * 60 * 60 * 1000;
  return 0;
}

export function aggregatePickupDemand(
  rides: Ride[],
  filters: HeatmapFilters
): PickupHeatmapSummary {
  const cutoff = getCutoffTimestamp(filters.timeRange);

  const filtered = rides.filter((ride) => {
    if (filters.city !== 'all' && ride.city !== filters.city) return false;
    const svc = ride.serviceType || 'ride';
    if (filters.serviceType !== 'all' && svc !== filters.serviceType) return false;
    if (cutoff > 0) {
      const ts = new Date(ride.createdAt).getTime();
      if (!Number.isFinite(ts) || ts < cutoff) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return {
      totalRequests: 0,
      activeRequests: 0,
      uniqueZones: 0,
      topHotspot: null,
      topTown: null,
      hotspots: [],
      points: [],
    };
  }

  const clusters: InternalCluster[] = [];
  const townTotals: Record<string, number> = {};
  let activeRequests = 0;

  // Cluster pickup points within 0.45 km radius so adjacent pins in the same bazaar/stop merge
  const CLUSTER_RADIUS_KM = 0.45;

  for (const ride of filtered) {
    const ll = getPlaceLatLng(ride.pickup);
    if (!Number.isFinite(ll.lat) || !Number.isFinite(ll.lng)) continue;

    const isActive = ['searching', 'driver_arriving', 'driver_arrived', 'in_progress'].includes(
      ride.status
    );
    const isCompleted = ride.status === 'completed';
    const isCancelled = ride.status === 'cancelled';

    if (isActive) activeRequests += 1;

    const townName = ride.pickup.town || ride.city;
    townTotals[townName] = (townTotals[townName] || 0) + 1;

    const pickupLabel = (ride.pickup.name || townName).trim();
    const pickupArea = (ride.pickup.area || townName).trim();
    const fare = Number(ride.finalFare || ride.offeredFare || ride.suggestedFare || 0);

    let matchedCluster: InternalCluster | null = null;
    let nearestDist = Infinity;

    for (const c of clusters) {
      const d = haversineDistanceKm(ll, { lat: c.lat, lng: c.lng });
      if (d <= CLUSTER_RADIUS_KM && d < nearestDist) {
        nearestDist = d;
        matchedCluster = c;
      }
    }

    if (matchedCluster) {
      matchedCluster.count += 1;
      matchedCluster.latSum += ll.lat;
      matchedCluster.lngSum += ll.lng;
      matchedCluster.lat = matchedCluster.latSum / matchedCluster.count;
      matchedCluster.lng = matchedCluster.lngSum / matchedCluster.count;
      if (isActive) matchedCluster.activeCount += 1;
      if (isCompleted) matchedCluster.completedCount += 1;
      if (isCancelled) matchedCluster.cancelledCount += 1;
      matchedCluster.fareSum += fare;
      matchedCluster.townCounts[townName] = (matchedCluster.townCounts[townName] || 0) + 1;
      const prevLabel = matchedCluster.labelCounts[pickupLabel];
      matchedCluster.labelCounts[pickupLabel] = {
        count: (prevLabel?.count || 0) + 1,
        area: pickupArea,
      };
      if (
        new Date(ride.createdAt).getTime() >
        new Date(matchedCluster.lastRequestedAt).getTime()
      ) {
        matchedCluster.lastRequestedAt = ride.createdAt;
      }
    } else {
      clusters.push({
        id: `hz-${clusters.length + 1}-${ll.lat.toFixed(4)}-${ll.lng.toFixed(4)}`,
        latSum: ll.lat,
        lngSum: ll.lng,
        lat: ll.lat,
        lng: ll.lng,
        count: 1,
        activeCount: isActive ? 1 : 0,
        completedCount: isCompleted ? 1 : 0,
        cancelledCount: isCancelled ? 1 : 0,
        fareSum: fare,
        city: ride.city,
        townCounts: { [townName]: 1 },
        labelCounts: { [pickupLabel]: { count: 1, area: pickupArea } },
        lastRequestedAt: ride.createdAt,
      });
    }
  }

  clusters.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return new Date(b.lastRequestedAt).getTime() - new Date(a.lastRequestedAt).getTime();
  });

  const maxCount = Math.max(1, clusters[0]?.count || 1);
  const totalRequests = filtered.length;

  const hotspots: PickupHotspot[] = clusters.map((c) => {
    const sortedLabels = Object.entries(c.labelCounts).sort(
      (a, b) => b[1].count - a[1].count
    );
    const primaryLabel = sortedLabels[0]?.[0] || c.city;
    const primaryArea = sortedLabels[0]?.[1].area || c.city;
    const primaryTown =
      Object.entries(c.townCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || c.city;

    const intensity = Math.max(0.18, Math.min(1, c.count / maxCount));
    const tier: PickupHotspot['tier'] =
      intensity >= 0.7 ? 'High' : intensity >= 0.35 ? 'Moderate' : 'Low';

    return {
      id: c.id,
      label: primaryLabel,
      area: primaryArea,
      town: primaryTown,
      city: c.city,
      lat: Number(c.lat.toFixed(6)),
      lng: Number(c.lng.toFixed(6)),
      count: c.count,
      activeCount: c.activeCount,
      completedCount: c.completedCount,
      cancelledCount: c.cancelledCount,
      avgFare: Math.round(c.fareSum / Math.max(1, c.count)),
      sharePercent: Math.round((c.count / Math.max(1, totalRequests)) * 1000) / 10,
      intensity,
      tier,
      lastRequestedAt: c.lastRequestedAt,
    };
  });

  const points: HeatmapPoint[] = hotspots.map((h) => ({
    id: h.id,
    lat: h.lat,
    lng: h.lng,
    weight: h.intensity,
    count: h.count,
    label: h.label,
    area: h.area,
    town: h.town,
    city: h.city,
  }));

  const topTown =
    Object.entries(townTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  return {
    totalRequests,
    activeRequests,
    uniqueZones: hotspots.length,
    topHotspot: hotspots[0] || null,
    topTown,
    hotspots,
    points,
  };
}
