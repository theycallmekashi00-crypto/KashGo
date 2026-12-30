import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Check,
  Crosshair,
  Layers,
  Loader2,
  MapPin,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { CityName, Driver, Place, Ride, SOSAlert } from '../types';
import { getPlaceLatLng, getTownCenterLatLng } from '../utils/helpers';
import {
  resolveGooglePlaceById,
  resolveGoogleSpotAtCoords,
  spotToAppPlace,
} from '../utils/googlePlaceResolver';
import { GoogleMapsRouteOverlay } from './GoogleMapsRouteOverlay';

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
  onLivePinUpdate?: (place: Place, target: 'pickup' | 'dropoff') => void;
  onConfirmPinnedPlace?: (place: Place, target: 'pickup' | 'dropoff') => void;
  onSwitchPinMode?: (mode: 'pickup' | 'dropoff') => void;
  onCancelPinMode?: () => void;
  showRecenter?: boolean;
}

/** Demand heatmap rendered with layered Google Maps Circles (no deprecated HeatmapLayer / WebGL). */
const HeatmapCirclesLayer: React.FC<{
  points: MapHeatmapPoint[];
  visible: boolean;
}> = ({ points, visible }) => {
  const map = useMap();
  const circlesRef = useRef<google.maps.Circle[]>([]);

  useEffect(() => {
    circlesRef.current.forEach((c) => c.setMap(null));
    circlesRef.current = [];

    if (!map || !visible || points.length === 0) return;

    const maxWeight = Math.max(...points.map((p) => p.weight), 1);
    const created: google.maps.Circle[] = [];

    points.forEach((pt) => {
      const intensity = Math.min(1, Math.max(0.2, pt.weight / maxWeight));
      const baseRadius = 180 + intensity * 360;

      // Soft outer amber/green halo
      created.push(
        new google.maps.Circle({
          map,
          center: { lat: pt.lat, lng: pt.lng },
          radius: baseRadius * 1.45,
          fillColor: intensity > 0.65 ? '#ef4444' : '#f59e0b',
          fillOpacity: 0.16 + intensity * 0.12,
          strokeWeight: 0,
          clickable: false,
          zIndex: 1,
        })
      );

      // Core hot zone
      created.push(
        new google.maps.Circle({
          map,
          center: { lat: pt.lat, lng: pt.lng },
          radius: baseRadius * 0.65,
          fillColor: intensity > 0.65 ? '#dc2626' : intensity > 0.38 ? '#ea580c' : '#16a34a',
          fillOpacity: 0.34 + intensity * 0.22,
          strokeWeight: 0,
          clickable: false,
          zIndex: 2,
        })
      );
    });

    circlesRef.current = created;

    return () => {
      circlesRef.current.forEach((c) => c.setMap(null));
      circlesRef.current = [];
    };
  }, [map, points, visible]);

  return null;
};

/** Camera controller synchronizing focus, city changes, heatmap bounds, and pin center lookups. */
const MapCameraController: React.FC<{
  displayTown: string;
  displayCity: CityName;
  effectivePickup: Place | null | undefined;
  effectiveDropoff: Place | null | undefined;
  focusPlace: Place | null | undefined;
  highlightedPlace: Place | null | undefined;
  pinMode: 'pickup' | 'dropoff' | null;
  showHeatmap: boolean;
  fitHeatmapBounds: boolean;
  heatmapPoints: MapHeatmapPoint[];
  onIdleAtCenter: (lat: number, lng: number) => void;
  onDragStartPin: () => void;
  mapInstanceRef: React.MutableRefObject<google.maps.Map | null>;
}> = ({
  displayTown,
  displayCity,
  effectivePickup,
  effectiveDropoff,
  focusPlace,
  highlightedPlace,
  pinMode,
  showHeatmap,
  fitHeatmapBounds,
  heatmapPoints,
  onIdleAtCenter,
  onDragStartPin,
  mapInstanceRef,
}) => {
  const map = useMap();
  const lastCameraKeyRef = useRef('');
  const onIdleRef = useRef(onIdleAtCenter);
  const onDragRef = useRef(onDragStartPin);
  const pinModeRef = useRef(pinMode);

  onIdleRef.current = onIdleAtCenter;
  onDragRef.current = onDragStartPin;
  pinModeRef.current = pinMode;

  useEffect(() => {
    mapInstanceRef.current = map;
    return () => {
      mapInstanceRef.current = null;
    };
  }, [map, mapInstanceRef]);

  // Listen to map dragstart & idle for smooth center-pin lookup
  useEffect(() => {
    if (!map) return;
    const dragListener = map.addListener('dragstart', () => {
      if (pinModeRef.current) onDragRef.current();
    });
    const idleListener = map.addListener('idle', () => {
      if (!pinModeRef.current) return;
      const c = map.getCenter();
      if (c) {
        onIdleRef.current(c.lat(), c.lng());
      }
    });
    return () => {
      google.maps.event.removeListener(dragListener);
      google.maps.event.removeListener(idleListener);
    };
  }, [map]);

  // Smart camera framing when NOT actively dragging pin
  useEffect(() => {
    if (!map || pinMode) return;

    if (highlightedPlace) {
      const key = `hl:${highlightedPlace.id}`;
      if (lastCameraKeyRef.current !== key) {
        lastCameraKeyRef.current = key;
        const ll = getPlaceLatLng(highlightedPlace);
        map.panTo({ lat: ll.lat, lng: ll.lng });
        map.setZoom(16);
      }
      return;
    }

    if (effectivePickup && effectiveDropoff) {
      const key = `route:${effectivePickup.id}:${effectiveDropoff.id}`;
      if (lastCameraKeyRef.current !== key) {
        lastCameraKeyRef.current = key;
        const pLL = getPlaceLatLng(effectivePickup);
        const dLL = getPlaceLatLng(effectiveDropoff);
        const bounds = new google.maps.LatLngBounds();
        bounds.extend(pLL);
        bounds.extend(dLL);
        map.fitBounds(bounds, 44);
      }
      return;
    }

    if (focusPlace) {
      const key = `focus:${focusPlace.id}:${focusPlace.lat ?? focusPlace.x}:${focusPlace.lng ?? focusPlace.y}`;
      if (lastCameraKeyRef.current !== key) {
        lastCameraKeyRef.current = key;
        const ll = getPlaceLatLng(focusPlace);
        map.panTo({ lat: ll.lat, lng: ll.lng });
        if ((map.getZoom() ?? 14) < 15) map.setZoom(16);
      }
      return;
    }

    if (fitHeatmapBounds && showHeatmap && heatmapPoints.length > 0) {
      const hmKey = `hm:${heatmapPoints.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join('|')}`;
      if (lastCameraKeyRef.current !== hmKey) {
        lastCameraKeyRef.current = hmKey;
        if (heatmapPoints.length === 1) {
          map.panTo({ lat: heatmapPoints[0].lat, lng: heatmapPoints[0].lng });
          map.setZoom(14);
        } else {
          const bounds = new google.maps.LatLngBounds();
          heatmapPoints.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
          map.fitBounds(bounds, 48);
        }
      }
      return;
    }

    const townKey = `town:${displayTown}:${displayCity}`;
    if (lastCameraKeyRef.current !== townKey) {
      lastCameraKeyRef.current = townKey;
      const center = getTownCenterLatLng(displayTown, displayCity);
      map.panTo({ lat: center.lat, lng: center.lng });
      map.setZoom(fitHeatmapBounds ? 9 : 15);
    }
  }, [
    map,
    pinMode,
    highlightedPlace?.id,
    effectivePickup?.id,
    effectiveDropoff?.id,
    focusPlace?.id,
    focusPlace?.lat,
    focusPlace?.lng,
    focusPlace?.x,
    focusPlace?.y,
    displayTown,
    displayCity,
    fitHeatmapBounds,
    showHeatmap,
    heatmapPoints,
  ]);

  return null;
};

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
  heatmapPoints = [],
  showHeatmap = false,
  fitHeatmapBounds = false,
  onSelectHeatmapPoint,
  heightClass = 'h-56',
  onPickCoordinates,
  onLivePinUpdate,
  onConfirmPinnedPlace,
  onSwitchPinMode,
  onCancelPinMode,
  showRecenter = true,
}) => {
  const placesLib = useMapsLibrary('places');
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const geocodeTimerRef = useRef<number | null>(null);
  const activeReqSeqRef = useRef(0);

  const [mapLayer, setMapLayer] = useState<'street' | 'satellite'>('street');
  const [isPanningPin, setIsPanningPin] = useState(false);
  const [isGeocodingPin, setIsGeocodingPin] = useState(false);
  const [pinCandidate, setPinCandidate] = useState<Place | null>(null);

  const effectivePickup = activeRide?.pickup || pickup;
  const effectiveDropoff = activeRide?.dropoff || dropoff;
  const displayTown = town || activeRide?.pickup.town || pickup?.town || dropoff?.town || city;
  const displayCity = activeRide?.city || city;

  const initialCenter = useMemo(() => {
    const c = getTownCenterLatLng(displayTown, displayCity);
    return { lat: c.lat, lng: c.lng };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pickupLatLng = useMemo(
    () => (effectivePickup ? getPlaceLatLng(effectivePickup) : null),
    [effectivePickup?.id, effectivePickup?.lat, effectivePickup?.lng, effectivePickup?.x, effectivePickup?.y] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const dropoffLatLng = useMemo(
    () => (effectiveDropoff ? getPlaceLatLng(effectiveDropoff) : null),
    [effectiveDropoff?.id, effectiveDropoff?.lat, effectiveDropoff?.lng, effectiveDropoff?.x, effectiveDropoff?.y] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const resolveAtCenter = (lat: number, lng: number) => {
    if (!pinMode) return;
    const seq = ++activeReqSeqRef.current;
    if (geocodeTimerRef.current) window.clearTimeout(geocodeTimerRef.current);

    setIsGeocodingPin(true);
    geocodeTimerRef.current = window.setTimeout(async () => {
      if (!placesLib) {
        const fallbackPlace: Place = {
          id: `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
          name: `${displayTown} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          nameUr: `${displayTown} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          town: displayTown,
          city: displayCity,
          area: displayTown,
          category: 'stop',
          x: 50,
          y: 50,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        };
        if (seq === activeReqSeqRef.current) {
          setPinCandidate(fallbackPlace);
          setIsGeocodingPin(false);
          onLivePinUpdate?.(fallbackPlace, pinMode);
        }
        return;
      }

      const spot = await resolveGoogleSpotAtCoords(
        placesLib,
        lat,
        lng,
        displayCity,
        displayTown
      );
      if (seq !== activeReqSeqRef.current) return;
      const appPlace = spotToAppPlace(spot);
      setPinCandidate(appPlace);
      setIsGeocodingPin(false);
      onLivePinUpdate?.(appPlace, pinMode);
    }, 300);
  };

  useEffect(() => {
    if (!pinMode) {
      setIsPanningPin(false);
      setIsGeocodingPin(false);
      setPinCandidate(null);
      if (geocodeTimerRef.current) window.clearTimeout(geocodeTimerRef.current);
      return;
    }
    const map = mapInstanceRef.current;
    if (!map) return;
    const c = map.getCenter();
    if (c) {
      resolveAtCenter(c.lat(), c.lng());
    }
  }, [pinMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleMapClick = async (ev: MapMouseEvent) => {
    const map = mapInstanceRef.current;
    if (!pinMode || !map) return;

    const poiPlaceId = ev.detail.placeId;
    if (poiPlaceId && placesLib) {
      ev.stop();
      setIsGeocodingPin(true);
      const seq = ++activeReqSeqRef.current;
      const spot = await resolveGooglePlaceById(placesLib, poiPlaceId, displayCity, displayTown);
      if (seq === activeReqSeqRef.current && spot) {
        map.panTo({ lat: spot.lat, lng: spot.lng });
        const appPlace = spotToAppPlace(spot);
        setPinCandidate(appPlace);
        setIsGeocodingPin(false);
        onLivePinUpdate?.(appPlace, pinMode);
      } else {
        setIsGeocodingPin(false);
      }
      return;
    }

    if (ev.detail.latLng) {
      map.panTo(ev.detail.latLng);
    }
  };

  const handleResetView = (e: React.MouseEvent) => {
    e.stopPropagation();
    const map = mapInstanceRef.current;
    if (!map) return;
    if (pickupLatLng && dropoffLatLng) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(pickupLatLng);
      bounds.extend(dropoffLatLng);
      map.fitBounds(bounds, 44);
      return;
    }
    const center = getTownCenterLatLng(displayTown, displayCity);
    map.panTo({ lat: center.lat, lng: center.lng });
    map.setZoom(15);
  };

  const openAlerts = sosAlerts.filter((a) => a.status === 'Active');

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border transition-colors ${
        pinMode
          ? 'border-[#16A34A] ring-2 ring-[#16A34A]/40'
          : 'border-slate-200 dark:border-slate-800'
      } bg-[#EEF4EE] dark:bg-slate-900 select-none`}
    >
      <div className="absolute inset-0 w-full h-full">
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={initialCenter}
          defaultZoom={fitHeatmapBounds ? 9 : 15}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="greedy"
          disableDefaultUI={true}
          clickableIcons={true}
          mapTypeId={mapLayer === 'satellite' ? 'hybrid' : 'roadmap'}
          onClick={(ev) => void handleMapClick(ev)}
        >
          <MapCameraController
            displayTown={displayTown}
            displayCity={displayCity}
            effectivePickup={effectivePickup}
            effectiveDropoff={effectiveDropoff}
            focusPlace={focusPlace}
            highlightedPlace={highlightedPlace}
            pinMode={pinMode}
            showHeatmap={showHeatmap}
            fitHeatmapBounds={fitHeatmapBounds}
            heatmapPoints={heatmapPoints}
            onIdleAtCenter={(lat, lng) => {
              setIsPanningPin(false);
              resolveAtCenter(lat, lng);
            }}
            onDragStartPin={() => {
              if (geocodeTimerRef.current) window.clearTimeout(geocodeTimerRef.current);
              activeReqSeqRef.current += 1;
              setIsPanningPin(true);
            }}
            mapInstanceRef={mapInstanceRef}
          />

          {/* Routes API real road path */}
          {!pinMode && pickupLatLng && dropoffLatLng && (
            <GoogleMapsRouteOverlay
              origin={pickupLatLng}
              destination={dropoffLatLng}
              fitBounds={true}
              strokeColor="#16A34A"
            />
          )}

          {/* Heatmap circles for Admin Demand View */}
          <HeatmapCirclesLayer points={heatmapPoints} visible={showHeatmap} />

          {/* Clickable Heatmap Demand Count Badges */}
          {showHeatmap &&
            heatmapPoints.map((pt, idx) => (
              <AdvancedMarker
                key={pt.id || `hm-${idx}`}
                position={{ lat: pt.lat, lng: pt.lng }}
                onClick={() => onSelectHeatmapPoint?.(pt)}
                zIndex={20}
              >
                <button
                  type="button"
                  title={pt.label || `${pt.count || pt.weight} rides`}
                  className="px-1.5 py-0.5 rounded-full bg-slate-900/90 text-white text-[10px] font-bold border border-white shadow-md cursor-pointer"
                >
                  {pt.count ?? Math.round(pt.weight)}
                </button>
              </AdvancedMarker>
            ))}

          {/* Active multi-ride pins for Admin Live Map */}
          {activeRides.map((r) => {
            const p = getPlaceLatLng(r.pickup);
            return (
              <AdvancedMarker
                key={`ar-${r.id}`}
                position={p}
                title={`${r.id}: ${r.pickup.name} → ${r.dropoff.name}`}
                zIndex={12}
              >
                <div className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold border border-white shadow-sm">
                  {r.id}
                </div>
              </AdvancedMarker>
            );
          })}

          {/* Pickup marker */}
          {!pinMode && pickupLatLng && (
            <AdvancedMarker position={pickupLatLng} title={effectivePickup?.name || 'Pickup'} zIndex={30}>
              <div className="w-5 h-5 rounded-full bg-[#16A34A] border-2 border-white shadow-lg flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
            </AdvancedMarker>
          )}

          {/* Dropoff marker */}
          {!pinMode && dropoffLatLng && (
            <AdvancedMarker position={dropoffLatLng} title={effectiveDropoff?.name || 'Destination'} zIndex={30}>
              <div className="w-5 h-5 rounded-full bg-red-600 border-2 border-white shadow-lg flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
            </AdvancedMarker>
          )}

          {/* Highlighted search result pin */}
          {!pinMode && highlightedPlace && (
            <AdvancedMarker position={getPlaceLatLng(highlightedPlace)} title={highlightedPlace.name} zIndex={35}>
              <div className="w-6 h-6 rounded-full bg-amber-500 border-2 border-white shadow-lg flex items-center justify-center">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
            </AdvancedMarker>
          )}

          {/* Online Drivers */}
          {drivers
            .filter((d) => d.isOnline && d.status === 'Approved')
            .map((drv) => {
              const drvLL = getPlaceLatLng({
                name: drv.name,
                town: drv.city,
                city: drv.city,
                area: drv.city,
                x: drv.x,
                y: drv.y,
              });
              return (
                <AdvancedMarker
                  key={drv.id}
                  position={drvLL}
                  title={`${drv.name} · ${drv.vehicleModel}`}
                  zIndex={18}
                >
                  <div className="px-1.5 py-0.5 rounded-full bg-white border border-[#16A34A] shadow-md text-[10px] font-bold text-[#0B3B24] whitespace-nowrap">
                    {drv.vehicleType === 'bike' ? 'Bike' : drv.vehicleType === 'rickshaw' ? 'Auto' : 'Car'}
                  </div>
                </AdvancedMarker>
              );
            })}

          {/* Open SOS Alerts */}
          {openAlerts.map((alert) => {
            const alertLL = getPlaceLatLng({
              name: alert.locationLabel,
              town: alert.city,
              city: alert.city,
              area: alert.city,
              x: alert.x,
              y: alert.y,
            });
            return (
              <AdvancedMarker key={alert.id} position={alertLL} title={`SOS: ${alert.passengerName}`} zIndex={40}>
                <div className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold border-2 border-white shadow-lg animate-pulse">
                  SOS
                </div>
              </AdvancedMarker>
            );
          })}
        </GoogleMap>
      </div>

      {/* Layer toggle + Zoom + Recenter controls */}
      {showRecenter && !pinMode && (
        <div className="absolute top-2.5 right-2.5 z-[20] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMapLayer((l) => (l === 'street' ? 'satellite' : 'street'));
            }}
            className="h-8 px-2 rounded-lg bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-800 dark:text-slate-100 shadow-sm inline-flex items-center gap-1 cursor-pointer"
            title="Toggle Street / Satellite map"
          >
            <Layers className="w-3.5 h-3.5 text-[#16A34A]" />
            <span>{mapLayer === 'street' ? 'Sat' : 'Map'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const m = mapInstanceRef.current;
              if (m) m.setZoom((m.getZoom() ?? 15) + 1);
            }}
            className="w-8 h-8 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer"
            aria-label="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const m = mapInstanceRef.current;
              if (m) m.setZoom((m.getZoom() ?? 15) - 1);
            }}
            className="w-8 h-8 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer"
            aria-label="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="w-8 h-8 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-100 shadow-sm cursor-pointer"
            aria-label="Recenter map"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick trigger to open full-screen smooth Pin Picker */}
      {!pinMode && !activeRide && onSwitchPinMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSwitchPinMode('pickup');
          }}
          className="absolute bottom-2.5 left-2.5 z-[20] h-8 px-3 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B3B24] dark:text-slate-100 shadow-md hover:border-[#16A34A] cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
          <span>{lang === 'ur' ? 'نقشے سے جگہ چنیں' : 'Pin on Map'}</span>
        </button>
      )}

      {/* Exact-center Fixed Pin inside inline map */}
      {pinMode && (
        <div className="pointer-events-none absolute inset-0 z-[20]">
          <div
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-1 rounded-full bg-black/40 transition-transform ${
              isPanningPin ? 'scale-75 opacity-50' : 'scale-100 opacity-90'
            }`}
          />
          <div
            className={`absolute bottom-1/2 left-1/2 -translate-x-1/2 flex flex-col items-center transition-transform duration-150 ${
              isPanningPin ? '-translate-y-2.5 scale-105' : 'translate-y-0'
            }`}
          >
            <div className="w-9 h-9 rounded-full bg-[#0B3B24] border-2 border-white shadow-lg flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-white" />
            </div>
            <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[9px] border-t-[#0B3B24] -mt-0.5" />
          </div>
        </div>
      )}

      {/* Inline Pin Confirm bar */}
      {pinMode && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-2 inset-x-2.5 z-[25] p-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-xl space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#0B3B24] dark:text-green-400">
              {pinMode === 'pickup' ? 'Pin pickup spot' : 'Pin destination spot'}
            </span>
            <button
              type="button"
              onClick={() => onCancelPinMode?.()}
              aria-label="Close pin picker"
              className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate min-w-0 flex-1 inline-flex items-center gap-1.5">
              {isGeocodingPin && <Loader2 className="w-3 h-3 animate-spin shrink-0 text-[#16A34A]" />}
              <span className="truncate">
                {isPanningPin
                  ? 'Move map under pin...'
                  : pinCandidate?.name || `Showing ${displayTown}`}
              </span>
            </p>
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
              className="h-8 px-3 rounded-lg bg-[#0B3B24] hover:bg-[#16A34A] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Confirm</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
