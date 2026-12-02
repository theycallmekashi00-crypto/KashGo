import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  X,
} from 'lucide-react';
import { CityName, Driver, Place, PlaceCategory, Ride, SOSAlert } from '../types';
import {
  AJK_ROAD_NODES,
  calculateDistanceKm,
  getPlaceLatLng,
  getShortestRoadPathLatLngs,
  getTownCenterLatLng,
  haversineDistanceKm,
  mapRoadNodeToCity,
  resolveRoadNode,
} from '../utils/helpers';

export interface MapHeatmapPoint {
  id?: string;
  lat: number;
  lng: number;
  weight: number;
  count?: number;
  label?: string;
  town?: string;
}

interface SimulatedMapProps {
  city?: CityName;
  town?: string;
  lang?: 'en' | 'ur';
  pickup?: Place | null;
  dropoff?: Place | null;
  focusPlace?: Place | null;
  highlightedPlace?: Place | null;
  pinMode?: 'pickup' | 'dropoff' | null;
  drivers?: Driver[];
  activeRide?: Ride | null;
  activeRides?: Ride[];
  sosAlerts?: SOSAlert[];
  places?: Place[];
  heatmapPoints?: MapHeatmapPoint[];
  showHeatmap?: boolean;
  fitHeatmapBounds?: boolean;
  onSelectHeatmapPoint?: (point: MapHeatmapPoint) => void;
  heightClass?: string;
  onSelectPlace?: (place: Place) => void;
  onPickCoordinates?: (coords: {
    x: number;
    y: number;
    lat?: number;
    lng?: number;
    nearest?: Place;
  }) => void;
  onConfirmPinnedPlace?: (place: Place, target: 'pickup' | 'dropoff') => void;
  onSwitchPinMode?: (mode: 'pickup' | 'dropoff') => void;
  onCancelPinMode?: () => void;
  showRecenter?: boolean;
}

const CATEGORY_HEX: Record<PlaceCategory, string> = {
  stop: '#94a3b8',
  hospital: '#f43f5e',
  school: '#6366f1',
  hotel: '#f59e0b',
  store: '#10b981',
};

const REGIONAL_HUBS = [
  'Taobat',
  'Sharda',
  'Athmuqam',
  'Muzaffarabad',
  'Hattian Bala',
  'Kohala Bridge',
  'Dhirkot',
  'Bagh',
  'Rawalakot',
  'Abbaspur',
  'Hajira',
  'Palandri',
  'Sehnsa',
  'Kotli',
  'Khui Ratta',
  'Dadyal',
  'Mirpur',
  'Bhimber',
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDriverLatLng(d: Driver): { lat: number; lng: number } {
  const base = AJK_ROAD_NODES[d.city] || AJK_ROAD_NODES.Muzaffarabad;
  return {
    lat: base.lat - (d.y - 50) * 0.00042,
    lng: base.lng + (d.x - 50) * 0.00046,
  };
}

function interpolatePolyline(
  points: Array<[number, number]>,
  t: number
): [number, number] | null {
  if (points.length === 0) return null;
  if (points.length === 1) return points[0];

  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const d = Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1]
    );
    segLens.push(d);
    totalLen += d;
  }
  if (totalLen === 0) return points[0];

  const target = Math.max(0, Math.min(1, t)) * totalLen;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const seg = segLens[i];
    if (acc + seg >= target || i === segLens.length - 1) {
      const localT = seg > 0 ? (target - acc) / seg : 0;
      return [
        points[i][0] + (points[i + 1][0] - points[i][0]) * localT,
        points[i][1] + (points[i + 1][1] - points[i][1]) * localT,
      ];
    }
    acc += seg;
  }
  return points[points.length - 1];
}

const HEATMAP_PALETTE_LUT: Uint8ClampedArray = (() => {
  const lut = new Uint8ClampedArray(256 * 4);
  const stops: Array<{ pos: number; r: number; g: number; b: number }> = [
    { pos: 0.0, r: 16, g: 185, b: 129 },   // Emerald (#10B981)
    { pos: 0.42, r: 245, g: 158, b: 11 },  // Amber (#F59E0B)
    { pos: 0.72, r: 249, g: 115, b: 22 },  // Orange (#F97316)
    { pos: 1.0, r: 220, g: 38, b: 38 },    // Crimson (#DC2626)
  ];

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let lo = stops[0];
    let hi = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (t >= stops[s].pos && t <= stops[s + 1].pos) {
        lo = stops[s];
        hi = stops[s + 1];
        break;
      }
    }
    const span = Math.max(0.0001, hi.pos - lo.pos);
    const local = (t - lo.pos) / span;
    const idx = i * 4;
    lut[idx] = Math.round(lo.r + (hi.r - lo.r) * local);
    lut[idx + 1] = Math.round(lo.g + (hi.g - lo.g) * local);
    lut[idx + 2] = Math.round(lo.b + (hi.b - lo.b) * local);
    lut[idx + 3] = i < 10 ? 0 : Math.min(215, Math.round(Math.pow(t, 0.72) * 215));
  }
  return lut;
})();

class HeatmapCanvasOverlay extends L.Layer {
  private canvas: HTMLCanvasElement | null = null;
  private points: MapHeatmapPoint[] = [];
  private attachedMap: L.Map | null = null;

  setPoints(nextPoints: MapHeatmapPoint[]): void {
    this.points = nextPoints;
    this.redraw();
  }

  onAdd(map: L.Map): this {
    this.attachedMap = map;
    const canvas = L.DomUtil.create('canvas', 'leaflet-heatmap-layer') as HTMLCanvasElement;
    canvas.style.position = 'absolute';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '220';
    this.canvas = canvas;
    map.getPanes().overlayPane.appendChild(canvas);
    map.on('moveend zoomend viewreset resize', this.redraw, this);
    this.redraw();
    return this;
  }

  onRemove(map: L.Map): this {
    map.off('moveend zoomend viewreset resize', this.redraw, this);
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.attachedMap = null;
    return this;
  }

  private redraw = (): void => {
    const map = this.attachedMap;
    const canvas = this.canvas;
    if (!map || !canvas) return;

    const size = map.getSize();
    if (size.x <= 0 || size.y <= 0) return;

    const topLeft = map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(canvas, topLeft);
    if (canvas.width !== size.x) canvas.width = size.x;
    if (canvas.height !== size.y) canvas.height = size.y;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, size.x, size.y);

    if (this.points.length === 0) return;

    const zoom = map.getZoom();
    const radius = Math.max(22, Math.min(54, Math.round(20 + (zoom - 9) * 3.8)));

    const offscreen = document.createElement('canvas');
    offscreen.width = size.x;
    offscreen.height = size.y;
    const octx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!octx) return;

    for (const pt of this.points) {
      const cp = map.latLngToContainerPoint([pt.lat, pt.lng]);
      if (
        cp.x < -radius ||
        cp.y < -radius ||
        cp.x > size.x + radius ||
        cp.y > size.y + radius
      ) {
        continue;
      }
      const w = Math.max(0.2, Math.min(1, pt.weight));
      const grad = octx.createRadialGradient(cp.x, cp.y, 0, cp.x, cp.y, radius);
      grad.addColorStop(0, `rgba(0, 0, 0, ${0.42 + w * 0.54})`);
      grad.addColorStop(0.45, `rgba(0, 0, 0, ${0.18 + w * 0.34})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      octx.fillStyle = grad;
      octx.beginPath();
      octx.arc(cp.x, cp.y, radius, 0, Math.PI * 2);
      octx.fill();
    }

    const img = octx.getImageData(0, 0, size.x, size.y);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha > 0) {
        const lutIdx = alpha * 4;
        data[i] = HEATMAP_PALETTE_LUT[lutIdx];
        data[i + 1] = HEATMAP_PALETTE_LUT[lutIdx + 1];
        data[i + 2] = HEATMAP_PALETTE_LUT[lutIdx + 2];
        data[i + 3] = HEATMAP_PALETTE_LUT[lutIdx + 3];
      }
    }
    ctx.putImageData(img, 0, 0);
  };
}

export const SimulatedMap: React.FC<SimulatedMapProps> = ({
  city = 'Muzaffarabad',
  town,
  lang = 'en',
  pickup,
  dropoff,
  focusPlace,
  highlightedPlace,
  pinMode = null,
  drivers = [],
  activeRide,
  activeRides = [],
  sosAlerts = [],
  places = [],
  heatmapPoints = [],
  showHeatmap = false,
  fitHeatmapBounds = false,
  onSelectHeatmapPoint,
  heightClass = 'h-56',
  onSelectPlace,
  onPickCoordinates,
  onConfirmPinnedPlace,
  onSwitchPinMode,
  onCancelPinMode,
  showRecenter = true,
}) => {
  const [rideProgress, setRideProgress] = useState(0.22);
  const [currentZoom, setCurrentZoom] = useState(15);
  const [viewportTick, setViewportTick] = useState(0);
  const [mapLayer, setMapLayer] = useState<'street' | 'satellite'>('street');
  const [isPanningPin, setIsPanningPin] = useState(false);
  const [isGeocodingPin, setIsGeocodingPin] = useState(false);
  const [pinCandidate, setPinCandidate] = useState<Place | null>(null);

  const mapNodeRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const streetTileRef = useRef<L.TileLayer | null>(null);
  const satelliteTileRef = useRef<L.TileLayer | null>(null);

  const stopsLayerRef = useRef<L.LayerGroup | null>(null);
  const heatmapOverlayRef = useRef<HeatmapCanvasOverlay | null>(null);
  const heatmapMarkersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const driversLayerRef = useRef<L.LayerGroup | null>(null);
  const sosLayerRef = useRef<L.LayerGroup | null>(null);

  const lastCameraKeyRef = useRef<string>('');
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const geocodeTimerRef = useRef<number | null>(null);
  const geocodeCacheRef = useRef<Record<string, { name: string; area: string; town: string }>>({});

  const effectivePickup = activeRide?.pickup || pickup;
  const effectiveDropoff = activeRide?.dropoff || dropoff;

  const isIntercityView = Boolean(
    effectivePickup &&
      effectiveDropoff &&
      resolveRoadNode(effectivePickup) !== resolveRoadNode(effectiveDropoff) &&
      !pinMode &&
      !highlightedPlace
  );

  const displayTown = town || activeRide?.pickup.town || pickup?.town || dropoff?.town || city;
  const displayCity = activeRide?.city || city;

  const latestPropsRef = useRef({
    pinMode,
    places,
    displayTown,
    displayCity,
    onPickCoordinates,
    onConfirmPinnedPlace,
    onSelectPlace,
    onSelectHeatmapPoint,
  });
  latestPropsRef.current = {
    pinMode,
    places,
    displayTown,
    displayCity,
    onPickCoordinates,
    onConfirmPinnedPlace,
    onSelectPlace,
    onSelectHeatmapPoint,
  };

  const resolvePinAtCenter = (center: { lat: number; lng: number }) => {
    const {
      pinMode: mode,
      places: allPlaces,
      displayTown: fallbackTown,
      displayCity: fallbackCity,
    } = latestPropsRef.current;
    if (!mode) return;

    let nearest: Place | undefined;
    let minKm = Infinity;
    for (const pl of allPlaces) {
      const plLL = getPlaceLatLng(pl);
      const km = haversineDistanceKm(center, plLL);
      if (km < minKm) {
        minKm = km;
        nearest = pl;
      }
    }

    let closestNode = fallbackTown;
    let closestNodeKm = Infinity;
    for (const [nodeName, meta] of Object.entries(AJK_ROAD_NODES)) {
      const km = haversineDistanceKm(center, { lat: meta.lat, lng: meta.lng });
      if (km < closestNodeKm) {
        closestNodeKm = km;
        closestNode = nodeName;
      }
    }

    const resolvedCity: CityName =
      nearest && minKm <= 12
        ? nearest.city
        : mapRoadNodeToCity(closestNode, fallbackCity);
    const resolvedTown =
      nearest && minKm <= 6 ? nearest.town : closestNode;

    // Immediate local landmark match if directly on a known KashGo stop
    if (nearest && minKm <= 0.09) {
      setIsGeocodingPin(false);
      setPinCandidate({
        ...nearest,
        lat: Number(center.lat.toFixed(6)),
        lng: Number(center.lng.toFixed(6)),
      });
      return;
    }

    const immediateFallbackName =
      nearest && minKm <= 2.5
        ? `Near ${nearest.name}`
        : `${resolvedTown} Street`;
    const immediateFallbackNameUr =
      nearest && minKm <= 2.5
        ? `قریب ${nearest.nameUr}`
        : `${resolvedTown}`;

    const basePin: Place = {
      id: `pin-${Date.now()}`,
      name: immediateFallbackName,
      nameUr: immediateFallbackNameUr,
      town: resolvedTown,
      city: resolvedCity,
      area: nearest && minKm <= 3 ? nearest.area : resolvedTown,
      category: 'stop',
      x: nearest?.x ?? 50,
      y: nearest?.y ?? 50,
      lat: Number(center.lat.toFixed(6)),
      lng: Number(center.lng.toFixed(6)),
    };
    setPinCandidate(basePin);

    const cacheKey = `${center.lat.toFixed(4)},${center.lng.toFixed(4)}`;
    const cached = geocodeCacheRef.current[cacheKey];
    if (cached) {
      setIsGeocodingPin(false);
      setPinCandidate({
        ...basePin,
        name: cached.name,
        nameUr: cached.name,
        area: cached.area,
        town: cached.town || resolvedTown,
      });
      return;
    }

    if (geocodeTimerRef.current) window.clearTimeout(geocodeTimerRef.current);
    if (geocodeAbortRef.current) geocodeAbortRef.current.abort();

    setIsGeocodingPin(true);
    geocodeTimerRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      geocodeAbortRef.current = controller;
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${center.lat}&lon=${center.lng}&zoom=18&addressdetails=1&accept-language=en`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error('Reverse geocode failed');
        const data = await res.json();
        const addr = (data?.address || {}) as Record<string, string | undefined>;
        const primary =
          addr.amenity ||
          addr.shop ||
          addr.tourism ||
          addr.hospital ||
          addr.school ||
          addr.college ||
          addr.university ||
          addr.building ||
          (typeof data?.name === 'string' && data.name.trim() ? data.name.trim() : undefined) ||
          addr.road ||
          addr.pedestrian ||
          addr.residential ||
          addr.neighbourhood ||
          addr.suburb ||
          addr.quarter ||
          addr.village ||
          addr.hamlet;

        const locality =
          addr.suburb ||
          addr.neighbourhood ||
          addr.village ||
          addr.town ||
          addr.city ||
          resolvedTown;

        let formattedName = immediateFallbackName;
        if (primary && locality && !primary.toLowerCase().includes(locality.toLowerCase())) {
          formattedName = `${primary}, ${locality}`;
        } else if (primary) {
          formattedName = primary;
        } else if (typeof data?.display_name === 'string' && data.display_name.trim()) {
          formattedName = data.display_name
            .split(',')
            .slice(0, 2)
            .map((s: string) => s.trim())
            .filter(Boolean)
            .join(', ');
        }

        const resolvedArea = addr.road || addr.suburb || addr.neighbourhood || basePin.area;
        const finalTown = addr.town || addr.village || addr.city || resolvedTown;
        geocodeCacheRef.current[cacheKey] = {
          name: formattedName,
          area: resolvedArea,
          town: finalTown,
        };

        if (!controller.signal.aborted && latestPropsRef.current.pinMode) {
          setPinCandidate({
            ...basePin,
            name: formattedName,
            nameUr: formattedName,
            area: resolvedArea,
            town: finalTown,
          });
        }
      } catch {
        // Keep clean local fallback name on network error or abort
      } finally {
        if (!controller.signal.aborted) {
          setIsGeocodingPin(false);
        }
      }
    }, 220);
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = mapNodeRef.current;
    if (!el || mapRef.current) return;

    const initialCenter = getTownCenterLatLng(displayTown, displayCity);

    const map = L.map(el, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: 15,
      minZoom: 8,
      maxZoom: 18,
      zoomSnap: 1,
      zoomDelta: 1,
      wheelPxPerZoomLevel: 85,
      zoomControl: false,
      scrollWheelZoom: true,
      touchZoom: true,
      dragging: true,
      doubleClickZoom: true,
      attributionControl: true,
    });

    const streetLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      maxNativeZoom: 18,
      attribution: '&copy; OpenStreetMap',
    });

    let osmErrorCount = 0;
    let switchedFallback = false;
    streetLayer.on('tileerror', () => {
      osmErrorCount += 1;
      if (!switchedFallback && osmErrorCount >= 2) {
        switchedFallback = true;
        streetLayer.setUrl(
          'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
        );
      }
    });

    const satelliteLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{x}/{y}',
      {
        maxZoom: 18,
        maxNativeZoom: 18,
        attribution: '&copy; Esri',
      }
    );

    streetLayer.addTo(map);
    streetTileRef.current = streetLayer;
    satelliteTileRef.current = satelliteLayer;

    stopsLayerRef.current = L.layerGroup().addTo(map);
    heatmapOverlayRef.current = new HeatmapCanvasOverlay().addTo(map);
    heatmapMarkersLayerRef.current = L.layerGroup().addTo(map);
    driversLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    sosLayerRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => {
      setCurrentZoom(Math.round(map.getZoom()));
      setViewportTick((t) => t + 1);
    });

    map.on('movestart', () => {
      if (latestPropsRef.current.pinMode) {
        setIsPanningPin(true);
      }
    });

    map.on('moveend', () => {
      setViewportTick((t) => t + 1);
      if (latestPropsRef.current.pinMode) {
        setIsPanningPin(false);
        const c = map.getCenter();
        resolvePinAtCenter({ lat: c.lat, lng: c.lng });
      }
    });

    // Tapping anywhere in pinMode smoothly moves the map under the center pin
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!latestPropsRef.current.pinMode) return;
      map.panTo(e.latlng, { animate: true, duration: 0.3 });
    });

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);

    mapRef.current = map;
    setCurrentZoom(Math.round(map.getZoom()));

    return () => {
      ro.disconnect();
      if (geocodeTimerRef.current) window.clearTimeout(geocodeTimerRef.current);
      if (geocodeAbortRef.current) geocodeAbortRef.current.abort();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Activate/refresh inDrive-style center pin lookup whenever pinMode turns on or switches
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pinMode) {
      setIsPanningPin(false);
      setIsGeocodingPin(false);
      setPinCandidate(null);
      if (geocodeTimerRef.current) window.clearTimeout(geocodeTimerRef.current);
      if (geocodeAbortRef.current) geocodeAbortRef.current.abort();
      return;
    }

    // Stop any active flyTo animation and ensure container size & tiles stay synced
    map.stop();
    map.invalidateSize({ animate: false });

    const targetPlace = pinMode === 'pickup' ? effectivePickup : effectiveDropoff;
    if (targetPlace) {
      const targetLL = getPlaceLatLng(targetPlace);
      const distFromCurrentCenter = haversineDistanceKm(map.getCenter(), targetLL);
      if (distFromCurrentCenter > 3) {
        const safeZoom = Math.min(16, Math.max(15, Math.round(map.getZoom())));
        map.setView([targetLL.lat, targetLL.lng], safeZoom, { animate: false });
        setCurrentZoom(safeZoom);
      }
    }

    const c = map.getCenter();
    resolvePinAtCenter({ lat: c.lat, lng: c.lng });
  }, [pinMode]);

  // Switch between OpenStreetMap Street (streets/galis/roads) and Satellite view
  useEffect(() => {
    const map = mapRef.current;
    const street = streetTileRef.current;
    const satellite = satelliteTileRef.current;
    if (!map || !street || !satellite) return;

    if (mapLayer === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(satellite)) satellite.addTo(map);
    } else {
      if (map.hasLayer(satellite)) map.removeLayer(satellite);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [mapLayer]);

  // Animate moving car along active route
  useEffect(() => {
    if (!activeRide || !['driver_arriving', 'in_progress'].includes(activeRide.status)) {
      return;
    }
    const timer = setInterval(() => {
      setRideProgress((p) => (p >= 0.94 ? 0.14 : p + 0.04));
    }, 800);
    return () => clearInterval(timer);
  }, [activeRide?.id, activeRide?.status]);

  // Smart camera framing for city zoom, search focus, and intercity routes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || pinMode) return;

    if (highlightedPlace) {
      const key = `highlight:${highlightedPlace.id}`;
      if (lastCameraKeyRef.current !== key) {
        lastCameraKeyRef.current = key;
        const ll = getPlaceLatLng(highlightedPlace);
        map.stop();
        map.flyTo([ll.lat, ll.lng], 16, { duration: 0.55 });
      }
      return;
    }

    if (effectivePickup && effectiveDropoff) {
      const key = `route:${effectivePickup.id}:${effectiveDropoff.id}`;
      if (lastCameraKeyRef.current !== key) {
        lastCameraKeyRef.current = key;
        const pts = getShortestRoadPathLatLngs(effectivePickup, effectiveDropoff);
        const bounds = L.latLngBounds(pts);
        map.stop();
        map.fitBounds(bounds, { padding: [38, 38], maxZoom: 15, animate: true });
      }
      return;
    }

    if (focusPlace) {
      const key = `focus:${focusPlace.id}:${focusPlace.lat ?? focusPlace.x}:${focusPlace.lng ?? focusPlace.y}`;
      if (lastCameraKeyRef.current !== key) {
        lastCameraKeyRef.current = key;
        const ll = getPlaceLatLng(focusPlace);
        map.stop();
        map.flyTo([ll.lat, ll.lng], Math.min(16, Math.max(Math.round(map.getZoom()), 15)), {
          duration: 0.5,
        });
      }
      return;
    }

    if (fitHeatmapBounds && showHeatmap && heatmapPoints.length > 0) {
      const hmKey = `hm:${heatmapPoints.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join('|')}`;
      if (lastCameraKeyRef.current !== hmKey) {
        lastCameraKeyRef.current = hmKey;
        map.stop();
        if (heatmapPoints.length === 1) {
          map.flyTo([heatmapPoints[0].lat, heatmapPoints[0].lng], 14, { duration: 0.55 });
        } else {
          const bounds = L.latLngBounds(heatmapPoints.map((p) => [p.lat, p.lng] as [number, number]));
          map.fitBounds(bounds, { padding: [44, 44], maxZoom: 14, animate: true });
        }
      }
      return;
    }

    const townKey = `town:${displayTown}:${displayCity}`;
    if (lastCameraKeyRef.current !== townKey) {
      lastCameraKeyRef.current = townKey;
      const center = getTownCenterLatLng(displayTown, displayCity);
      map.stop();
      map.flyTo([center.lat, center.lng], fitHeatmapBounds ? 9 : 15, { duration: 0.55 });
    }
  }, [
    highlightedPlace?.id,
    effectivePickup?.id,
    effectiveDropoff?.id,
    focusPlace?.id,
    focusPlace?.x,
    focusPlace?.y,
    focusPlace?.lat,
    focusPlace?.lng,
    displayTown,
    displayCity,
    pinMode,
    fitHeatmapBounds,
    showHeatmap,
    heatmapPoints,
  ]);

  // Render town hubs (when zoomed out) and visible local street/gali/POI stops
  useEffect(() => {
    const map = mapRef.current;
    const layer = stopsLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const zoom = map.getZoom();
    const bounds = map.getBounds().pad(0.25);

    if (zoom < 12.2) {
      REGIONAL_HUBS.forEach((hubName) => {
        const node = AJK_ROAD_NODES[hubName];
        if (!node) return;
        const icon = L.divIcon({
          className: 'kashgo-div-icon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<button type="button" style="transform:translate(-50%,-50%)" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 dark:bg-slate-800/95 text-[10px] font-bold text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-600 shadow-sm whitespace-nowrap hover:border-[#16A34A] hover:text-[#16A34A] cursor-pointer"><span style="width:6px;height:6px;border-radius:9999px;background:#16A34A;display:inline-block;"></span><span>${escapeHtml(hubName)}</span></button>`,
        });
        const marker = L.marker([node.lat, node.lng], { icon });
        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          map.stop();
          map.flyTo([node.lat, node.lng], 15, { duration: 0.6 });
        });
        marker.addTo(layer);
      });
      return;
    }

    const inViewPlaces = places
      .filter((pl) => {
        if (
          pl.id === effectivePickup?.id ||
          pl.id === effectiveDropoff?.id ||
          pl.id === highlightedPlace?.id
        ) {
          return false;
        }
        const ll = getPlaceLatLng(pl);
        return bounds.contains([ll.lat, ll.lng]);
      })
      .slice(0, zoom >= 15 ? 40 : 22);

    inViewPlaces.forEach((pl) => {
      const ll = getPlaceLatLng(pl);
      const cat: PlaceCategory = pl.category || 'stop';
      const label = lang === 'ur' ? pl.nameUr : pl.name;
      const dotColor = CATEGORY_HEX[cat];

      const icon = L.divIcon({
        className: 'kashgo-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<button type="button" title="${escapeHtml(pl.name)} · ${escapeHtml(pl.area)}" style="transform:translate(-50%,-50%);max-width:118px;" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/92 dark:bg-slate-800/92 text-[9px] font-medium text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700 shadow-xs whitespace-nowrap hover:border-[#16A34A] hover:text-[#16A34A] cursor-pointer"><span style="width:6px;height:6px;border-radius:9999px;background:${dotColor};flex-shrink:0;display:inline-block;"></span><span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(label)}</span></button>`,
      });

      const marker = L.marker([ll.lat, ll.lng], { icon });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        const { pinMode: mode, onSelectPlace: selectCb } = latestPropsRef.current;
        if (mode) {
          map.panTo([ll.lat, ll.lng], { animate: true, duration: 0.35 });
        } else {
          selectCb?.(pl);
        }
      });
      marker.addTo(layer);
    });
  }, [
    places,
    lang,
    viewportTick,
    effectivePickup?.id,
    effectiveDropoff?.id,
    highlightedPlace?.id,
  ]);

  // Render highlighted search place, pickup, dropoff, route polyline & moving active car
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (effectivePickup && effectiveDropoff) {
      const pathPts = getShortestRoadPathLatLngs(effectivePickup, effectiveDropoff);
      L.polyline(pathPts, {
        color: '#16A34A',
        weight: 4,
        opacity: 0.9,
        dashArray: '8, 6',
      }).addTo(layer);

      if (activeRide && ['driver_arriving', 'in_progress'].includes(activeRide.status)) {
        const carPt = interpolatePolyline(pathPts, rideProgress);
        if (carPt) {
          const carIcon = L.divIcon({
            className: 'kashgo-div-icon',
            iconSize: [32, 32],
            iconAnchor: [16, 16],
            html: `<div class="w-8 h-8 rounded-full bg-[#16A34A] text-white border-2 border-white shadow-lg flex items-center justify-center"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg></div>`,
          });
          L.marker(carPt, { icon: carIcon, zIndexOffset: 500 }).addTo(layer);
        }
      }
    }

    if (highlightedPlace) {
      const ll = getPlaceLatLng(highlightedPlace);
      const label = lang === 'ur' ? highlightedPlace.nameUr : highlightedPlace.name;
      const hiIcon = L.divIcon({
        className: 'kashgo-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div style="transform:translate(-50%,-85%)" class="flex flex-col items-center cursor-pointer"><span class="px-2 py-0.5 mb-1 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold whitespace-nowrap shadow-md">${escapeHtml(label)}</span><span class="relative flex h-4 w-4"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span><span class="relative inline-flex rounded-full h-4 w-4 bg-amber-500 border-2 border-white shadow"></span></span></div>`,
      });
      const hiMarker = L.marker([ll.lat, ll.lng], { icon: hiIcon, zIndexOffset: 450 });
      hiMarker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        latestPropsRef.current.onSelectPlace?.(highlightedPlace);
      });
      hiMarker.addTo(layer);
    }

    if (effectivePickup) {
      const ll = getPlaceLatLng(effectivePickup);
      const label = lang === 'ur' ? effectivePickup.nameUr : effectivePickup.name;
      const pIcon = L.divIcon({
        className: 'kashgo-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div style="transform:translate(-50%,-100%)" class="flex flex-col items-center pointer-events-none"><span class="px-1.5 py-0.5 mb-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-semibold whitespace-nowrap shadow max-w-[150px] truncate">${escapeHtml(label)}</span><div class="w-4 h-4 rounded-full bg-[#16A34A] border-2 border-white shadow"></div></div>`,
      });
      L.marker([ll.lat, ll.lng], { icon: pIcon, zIndexOffset: 400 }).addTo(layer);
    }

    if (effectiveDropoff) {
      const ll = getPlaceLatLng(effectiveDropoff);
      const label = lang === 'ur' ? effectiveDropoff.nameUr : effectiveDropoff.name;
      const dIcon = L.divIcon({
        className: 'kashgo-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div style="transform:translate(-50%,-100%)" class="flex flex-col items-center pointer-events-none"><span class="px-1.5 py-0.5 mb-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-semibold whitespace-nowrap shadow max-w-[150px] truncate">${escapeHtml(label)}</span><div class="w-4 h-4 rounded-full bg-red-600 border-2 border-white shadow"></div></div>`,
      });
      L.marker([ll.lat, ll.lng], { icon: dIcon, zIndexOffset: 400 }).addTo(layer);
    }
  }, [
    effectivePickup,
    effectiveDropoff,
    highlightedPlace,
    activeRide?.id,
    activeRide?.status,
    rideProgress,
    lang,
  ]);

  // Render online drivers & admin active rides
  useEffect(() => {
    const layer = driversLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    drivers
      .filter((d) => d.isOnline)
      .slice(0, 14)
      .forEach((d) => {
        const ll = getDriverLatLng(d);
        const icon = L.divIcon({
          className: 'kashgo-div-icon',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          html: `<div title="${escapeHtml(d.name)} · ${escapeHtml(d.vehicleModel)}" class="w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-[#16A34A] shadow-sm flex items-center justify-center text-[#16A34A]"><svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg></div>`,
        });
        L.marker([ll.lat, ll.lng], { icon, zIndexOffset: 250 }).addTo(layer);
      });

    activeRides.forEach((r) => {
      const pLL = getPlaceLatLng(r.pickup);
      const dLL = getPlaceLatLng(r.dropoff);
      const midLat = (pLL.lat + dLL.lat) / 2;
      const midLng = (pLL.lng + dLL.lng) / 2;
      const badge = L.divIcon({
        className: 'kashgo-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div style="transform:translate(-50%,-50%)" title="${escapeHtml(r.id)}: ${escapeHtml(r.pickup.name)} → ${escapeHtml(r.dropoff.name)}" class="px-2 py-0.5 rounded-md bg-[#16A34A] text-white text-[10px] font-mono font-semibold shadow-md flex items-center gap-1 whitespace-nowrap">${escapeHtml(r.id)}</div>`,
      });
      L.marker([midLat, midLng], { icon: badge, zIndexOffset: 320 }).addTo(layer);
    });
  }, [drivers, activeRides]);

  // Render active SOS alerts
  useEffect(() => {
    const layer = sosLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    sosAlerts
      .filter((a) => a.status === 'Active')
      .forEach((a) => {
        const base = AJK_ROAD_NODES[a.city] || AJK_ROAD_NODES.Muzaffarabad;
        const lat = base.lat - (a.y - 50) * 0.00042;
        const lng = base.lng + (a.x - 50) * 0.00046;
        const icon = L.divIcon({
          className: 'kashgo-div-icon',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `<div style="transform:translate(-50%,-50%)" class="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold shadow-lg flex items-center gap-1 animate-bounce whitespace-nowrap">SOS · ${escapeHtml(a.id)}</div>`,
        });
        L.marker([lat, lng], { icon, zIndexOffset: 600 }).addTo(layer);
      });
  }, [sosAlerts]);

  // Render thermal pickup demand heatmap overlay + interactive hotspot count badges
  useEffect(() => {
    const map = mapRef.current;
    const overlay = heatmapOverlayRef.current;
    const markersLayer = heatmapMarkersLayerRef.current;
    if (!map || !overlay || !markersLayer) return;

    markersLayer.clearLayers();
    if (!showHeatmap || heatmapPoints.length === 0) {
      overlay.setPoints([]);
      return;
    }

    overlay.setPoints(heatmapPoints);

    heatmapPoints.slice(0, 35).forEach((pt) => {
      const count = pt.count ?? Math.max(1, Math.round(pt.weight * 10));
      const bg =
        pt.weight >= 0.7
          ? '#DC2626'
          : pt.weight >= 0.35
          ? '#D97706'
          : '#16A34A';
      const titleText = pt.label
        ? `${pt.label}${pt.town ? ` · ${pt.town}` : ''} (${count})`
        : `${count} requests`;

      const icon = L.divIcon({
        className: 'kashgo-div-icon',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<button type="button" title="${escapeHtml(titleText)}" style="transform:translate(-50%,-50%);background:${bg};" class="h-6 min-w-6 px-1.5 rounded-full text-white text-[10px] font-mono font-bold border-2 border-white shadow-md flex items-center justify-center whitespace-nowrap cursor-pointer hover:scale-110 transition-transform">${count}</button>`,
      });
      const marker = L.marker([pt.lat, pt.lng], { icon, zIndexOffset: 380 });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        map.stop();
        map.flyTo([pt.lat, pt.lng], Math.max(14, Math.round(map.getZoom())), { duration: 0.45 });
        latestPropsRef.current.onSelectHeatmapPoint?.(pt);
      });
      marker.addTo(markersLayer);
    });
  }, [showHeatmap, heatmapPoints]);

  const handleResetView = () => {
    const map = mapRef.current;
    if (!map) return;
    map.stop();
    if (!pinMode && effectivePickup && effectiveDropoff) {
      const pts = getShortestRoadPathLatLngs(effectivePickup, effectiveDropoff);
      map.fitBounds(L.latLngBounds(pts), { padding: [38, 38], maxZoom: 15, animate: true });
      return;
    }
    if (highlightedPlace || focusPlace) {
      const target = highlightedPlace || focusPlace!;
      const ll = getPlaceLatLng(target);
      map.flyTo([ll.lat, ll.lng], 15, { duration: 0.55 });
      return;
    }
    if (fitHeatmapBounds && showHeatmap && heatmapPoints.length > 0) {
      if (heatmapPoints.length === 1) {
        map.flyTo([heatmapPoints[0].lat, heatmapPoints[0].lng], 14, { duration: 0.55 });
      } else {
        const bounds = L.latLngBounds(heatmapPoints.map((p) => [p.lat, p.lng] as [number, number]));
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 14, animate: true });
      }
      return;
    }
    const center = getTownCenterLatLng(displayTown, displayCity);
    map.flyTo([center.lat, center.lng], fitHeatmapBounds ? 9 : 15, { duration: 0.55 });
  };

  const routeDistanceKm =
    effectivePickup && effectiveDropoff ? calculateDistanceKm(effectivePickup, effectiveDropoff) : 0;

  return (
    <div
      className={`relative w-full ${heightClass} overflow-hidden rounded-2xl border ${
        pinMode
          ? 'kashgo-pin-mode border-[#16A34A] ring-2 ring-[#16A34A]/40'
          : 'border-slate-200 dark:border-slate-800'
      } ${mapLayer === 'street' ? 'kashgo-osm-tiles' : ''} bg-[#EEF4EE] dark:bg-slate-900 select-none`}
    >
      {/* Real Interactive OpenStreetMap / Satellite Container (static className so React never overwrites Leaflet's .leaflet-container classes) */}
      <div ref={mapNodeRef} className="relative w-full h-full" />

      {/* Town / Intercity watermark label */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-2 left-2.5 z-[1000] inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700 text-[10px] sm:text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-xs max-w-[46%] sm:max-w-[60%] truncate"
      >
        <Navigation className="w-3 h-3 text-[#16A34A] shrink-0" />
        {pinMode && pinCandidate ? (
          <span className="truncate">
            {pinCandidate.town}
            {pinCandidate.town !== pinCandidate.city ? ` · ${pinCandidate.city}` : ''}, AJK
          </span>
        ) : isIntercityView && effectivePickup && effectiveDropoff ? (
          <span className="truncate font-mono-nums">
            {effectivePickup.town} → {effectiveDropoff.town} · {routeDistanceKm} km
          </span>
        ) : currentZoom < 12.2 ? (
          <span className="truncate">Azad Kashmir · Tap any city to zoom</span>
        ) : (
          <span className="truncate">
            {displayTown}
            {displayTown !== displayCity ? ` · ${displayCity}` : ''}, AJK
          </span>
        )}
        <span className="text-[10px] font-mono-nums text-[#16A34A] ml-0.5 shrink-0">
          z{Math.round(currentZoom)}
        </span>
      </div>

      {/* Zoom, Layer & Recenter controls */}
      {showRecenter && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2 right-2.5 z-[1000] flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => setMapLayer((prev) => (prev === 'street' ? 'satellite' : 'street'))}
            className={`h-8 sm:h-7 px-2 rounded-lg backdrop-blur-sm border flex items-center gap-1 text-[10px] font-bold cursor-pointer ${
              mapLayer === 'satellite'
                ? 'bg-[#16A34A] text-white border-[#16A34A]'
                : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800'
            }`}
            title={mapLayer === 'street' ? 'Switch to Satellite view' : 'Switch to Street & Gali map'}
            aria-label="Toggle map layer"
          >
            <Layers className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">
              {mapLayer === 'street' ? 'Sat' : 'Map'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn(1)}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            title="Zoom in (streets & galis)"
            aria-label="Zoom in"
          >
            <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut(1)}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            title="Center on selected city / route"
            aria-label="Reset map view"
          >
            <Crosshair className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      )}

      {/* Quick trigger to enter inDrive-style Center Pin mode directly from map */}
      {!pinMode && !activeRide && onSwitchPinMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSwitchPinMode('pickup');
          }}
          className="absolute bottom-2.5 left-2.5 z-[1000] h-8 px-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-slate-100 shadow-md hover:border-[#16A34A] hover:text-[#16A34A] cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
          <span>{lang === 'ur' ? 'نقشے سے جگہ چنیں' : 'Pin on Map'}</span>
        </button>
      )}

      {/* inDrive-style Fixed Center Pin + Live Street/Destination Label */}
      {pinMode && (
        <div className="pointer-events-none absolute inset-0 z-[950] flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            {/* Floating live address bubble above pin */}
            <div
              className={`absolute bottom-full mb-2 px-2.5 py-1 rounded-lg shadow-lg border text-[11px] font-bold whitespace-nowrap max-w-[230px] flex items-center gap-1.5 ${
                pinMode === 'pickup'
                  ? 'bg-slate-900 text-white border-[#16A34A]/60 dark:bg-white dark:text-slate-900'
                  : 'bg-slate-900 text-white border-red-500/60 dark:bg-white dark:text-slate-900'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  pinMode === 'pickup' ? 'bg-[#16A34A]' : 'bg-red-500'
                }`}
              />
              {isPanningPin ? (
                <span>{lang === 'ur' ? 'پن سیٹ کرنے کے لیے نقشہ گھمائیں' : 'Move map under pin...'}</span>
              ) : isGeocodingPin ? (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span className="truncate">
                    {pinCandidate?.name || (lang === 'ur' ? 'جگہ تلاش ہو رہی ہے...' : 'Finding street...')}
                  </span>
                </span>
              ) : (
                <span className="truncate">
                  {pinCandidate?.name || (lang === 'ur' ? 'جگہ منتخب کریں' : 'Drop pin on street')}
                </span>
              )}
            </div>

            {/* Pin head + stem (lifts slightly while dragging) */}
            <div
              className={`flex flex-col items-center transition-transform duration-150 ${
                isPanningPin ? '-translate-y-2 scale-105' : '-translate-y-4'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full border-2 border-white shadow-lg flex items-center justify-center ${
                  pinMode === 'pickup' ? 'bg-[#16A34A]' : 'bg-red-600'
                }`}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-white" />
              </div>
              <div
                className={`w-0.5 h-3.5 -mt-0.5 rounded-b ${
                  pinMode === 'pickup' ? 'bg-[#16A34A]' : 'bg-red-600'
                }`}
              />
            </div>

            {/* Ground shadow dot at exact center */}
            <div
              className={`w-3 h-1.5 -mt-3.5 rounded-full bg-slate-950/40 dark:bg-black/60 blur-[0.5px] transition-transform duration-150 ${
                isPanningPin ? 'scale-75 opacity-60' : 'scale-100 opacity-90'
              }`}
            />
          </div>
        </div>
      )}

      {/* inDrive-style Confirm Location Bottom Sheet */}
      {pinMode && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-2 inset-x-2.5 z-[1000] p-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-xl space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            {onSwitchPinMode ? (
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => onSwitchPinMode('pickup')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                    pinMode === 'pickup'
                      ? 'bg-[#16A34A] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'ur' ? 'پک اپ' : 'Pickup'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchPinMode('dropoff')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                    pinMode === 'dropoff'
                      ? 'bg-red-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'ur' ? 'منزل' : 'Destination'}
                </button>
              </div>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                {pinMode === 'pickup' ? 'Set Pickup' : 'Set Destination'}
              </span>
            )}
            <button
              type="button"
              onClick={() => onCancelPinMode?.()}
              aria-label="Close pin picker"
              className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {isPanningPin
                  ? lang === 'ur'
                    ? 'جگہ پر پن رکھیں...'
                    : 'Move map to adjust pin...'
                  : pinCandidate?.name || `${displayTown} Street`}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {pinCandidate
                  ? `${pinCandidate.area} · ${pinCandidate.town}`
                  : `${displayTown}, AJK`}
              </p>
            </div>
            <button
              type="button"
              disabled={isPanningPin || !pinCandidate}
              onClick={() => {
                if (!pinCandidate || !pinMode) return;
                if (onConfirmPinnedPlace) {
                  onConfirmPinnedPlace(pinCandidate, pinMode);
                } else if (onPickCoordinates) {
                  onPickCoordinates({
                    x: pinCandidate.x,
                    y: pinCandidate.y,
                    lat: pinCandidate.lat,
                    lng: pinCandidate.lng,
                    nearest: pinCandidate,
                  });
                }
              }}
              className={`h-8 px-3 rounded-lg text-[11px] font-bold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50 ${
                pinMode === 'pickup'
                  ? 'bg-[#16A34A] hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {pinMode === 'pickup'
                  ? lang === 'ur'
                    ? 'پک اپ پکا کریں'
                    : 'Confirm Pickup'
                  : lang === 'ur'
                    ? 'منزل پکی کریں'
                    : 'Confirm Dest'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
