import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  MapMouseEvent,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { CityName, Place } from '../types';
import { getPlaceLatLng, getTownCenterLatLng } from '../utils/helpers';
import {
  reportIfGoogleQuotaError,
  resolveGooglePlaceById,
  resolveGoogleSpotAtCoords,
  spotToAppPlace,
} from '../utils/googlePlaceResolver';

interface GooglePinPickerModalProps {
  mode: 'pickup' | 'dropoff';
  city: CityName;
  town: string;
  lang: 'en' | 'ur';
  initialPlace?: Place | null;
  onConfirm: (place: Place, mode: 'pickup' | 'dropoff') => void;
  onClose: () => void;
}

const PickerCameraBridge: React.FC<{
  mapRef: React.MutableRefObject<google.maps.Map | null>;
  onDragStart: () => void;
  onIdleCenter: (lat: number, lng: number) => void;
}> = ({ mapRef, onDragStart, onIdleCenter }) => {
  const map = useMap();
  const dragRef = useRef(onDragStart);
  const idleRef = useRef(onIdleCenter);

  dragRef.current = onDragStart;
  idleRef.current = onIdleCenter;

  useEffect(() => {
    mapRef.current = map;
    return () => {
      mapRef.current = null;
    };
  }, [map, mapRef]);

  useEffect(() => {
    if (!map) return;
    const dListener = map.addListener('dragstart', () => dragRef.current());
    const iListener = map.addListener('idle', () => {
      const c = map.getCenter();
      if (c) idleRef.current(c.lat(), c.lng());
    });
    return () => {
      google.maps.event.removeListener(dListener);
      google.maps.event.removeListener(iListener);
    };
  }, [map]);

  return null;
};

export const GooglePinPickerModal: React.FC<GooglePinPickerModalProps> = ({
  mode,
  city,
  town,
  lang,
  initialPlace,
  onConfirm,
  onClose,
}) => {
  const placesLib = useMapsLibrary('places');
  const mapRef = useRef<google.maps.Map | null>(null);
  const lookupTimerRef = useRef<number | null>(null);
  const reqSeqRef = useRef(0);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastSearchKeyRef = useRef('');

  const initialCenter = useMemo(() => {
    if (initialPlace) {
      const ll = getPlaceLatLng(initialPlace);
      return { lat: ll.lat, lng: ll.lng };
    }
    const c = getTownCenterLatLng(town, city);
    return { lat: c.lat, lng: c.lng };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [isDragging, setIsDragging] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [resolvedPlace, setResolvedPlace] = useState<Place | null>(initialPlace || null);

  // Search box using modern Places API (New) AutocompleteSuggestion
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const resolveCenterSpot = useCallback(
    (lat: number, lng: number) => {
      const seq = ++reqSeqRef.current;
      if (lookupTimerRef.current) window.clearTimeout(lookupTimerRef.current);
      setIsResolving(true);
      lookupTimerRef.current = window.setTimeout(async () => {
        if (!placesLib) {
          const fallback: Place = {
            id: `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
            name: `${town} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            nameUr: `${town} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            town,
            city,
            area: town,
            category: 'stop',
            x: 50,
            y: 50,
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
          };
          if (seq === reqSeqRef.current) {
            setResolvedPlace(fallback);
            setIsResolving(false);
          }
          return;
        }
        const spot = await resolveGoogleSpotAtCoords(placesLib, lat, lng, city, town);
        if (seq !== reqSeqRef.current) return;
        setResolvedPlace(spotToAppPlace(spot));
        setIsResolving(false);
      }, 280);
    },
    [placesLib, city, town]
  );

  // Debounced Places API (New) Autocomplete
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!placesLib || trimmed.length < 2) {
      lastSearchKeyRef.current = '';
      setSuggestions([]);
      setSearching(false);
      setSearchError('');
      return;
    }
    const key = `${trimmed}::${city}`;
    if (lastSearchKeyRef.current === key) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastSearchKeyRef.current = key;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      setSearching(true);
      setSearchError('');

      const center = mapRef.current?.getCenter();
      const bias = center
        ? { lat: center.lat(), lng: center.lng() }
        : initialCenter;

      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['pk'],
        locationBias: {
          center: bias,
          radius: 40000,
        },
      })
        .then((res) => {
          if (cancelled) return;
          setSuggestions(res.suggestions || []);
          setSearching(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          reportIfGoogleQuotaError(err);
          setSuggestions([]);
          setSearching(false);
          setSearchError('Search unavailable right now. Drag the map pin to pick your exact spot.');
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, searchQuery, city, initialCenter]);

  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    const pred = suggestion.placePrediction;
    if (!pred || !placesLib) return;
    setSuggestions([]);
    setSearchQuery('');
    sessionTokenRef.current = null;
    lastSearchKeyRef.current = '';

    try {
      const place = pred.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'plusCode', 'viewport'],
      });
      const loc = place.location;
      if (!loc) return;
      const lat = loc.lat();
      const lng = loc.lng();
      if (mapRef.current) {
        if (place.viewport) {
          mapRef.current.fitBounds(place.viewport);
        } else {
          mapRef.current.panTo({ lat, lng });
          mapRef.current.setZoom(18);
        }
      }
      const label =
        place.displayName ||
        pred.mainText?.text ||
        pred.text?.text ||
        `${town} Spot`;
      setResolvedPlace({
        id: place.id ? `gp-${place.id}` : `pin-${lat.toFixed(5)}-${lng.toFixed(5)}`,
        name: label,
        nameUr: label,
        town,
        city,
        area: place.formattedAddress?.split(',')[0]?.trim() || town,
        category: 'stop',
        x: 50,
        y: 50,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      });
      setIsResolving(false);
    } catch (err: unknown) {
      reportIfGoogleQuotaError(err);
    }
  };

  const handleMapClick = async (ev: MapMouseEvent) => {
    const map = mapRef.current;
    if (!map) return;

    const poiPlaceId = ev.detail.placeId;
    if (poiPlaceId && placesLib) {
      ev.stop();
      setIsResolving(true);
      const seq = ++reqSeqRef.current;
      const spot = await resolveGooglePlaceById(placesLib, poiPlaceId, city, town);
      if (seq === reqSeqRef.current && spot) {
        map.panTo({ lat: spot.lat, lng: spot.lng });
        if ((map.getZoom() ?? 16) < 17) map.setZoom(18);
        setResolvedPlace(spotToAppPlace(spot));
        setIsResolving(false);
      } else {
        setIsResolving(false);
      }
      return;
    }

    if (ev.detail.latLng) {
      map.panTo(ev.detail.latLng);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLocatingGps(false);
        if (mapRef.current) {
          mapRef.current.panTo({ lat, lng });
          mapRef.current.setZoom(18);
        }
        resolveCenterSpot(lat, lng);
      },
      () => {
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="fixed inset-0 z-[1500] bg-white dark:bg-slate-950 flex flex-col">
      {/* Full-viewport smooth Google Map */}
      <div className="relative flex-1 w-full h-full">
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={initialCenter}
          defaultZoom={17}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="greedy"
          disableDefaultUI={true}
          clickableIcons={true}
          onClick={(ev) => void handleMapClick(ev)}
        >
          <PickerCameraBridge
            mapRef={mapRef}
            onDragStart={() => {
              if (lookupTimerRef.current) window.clearTimeout(lookupTimerRef.current);
              reqSeqRef.current += 1;
              setIsDragging(true);
            }}
            onIdleCenter={(lat, lng) => {
              setIsDragging(false);
              resolveCenterSpot(lat, lng);
            }}
          />
        </GoogleMap>

        {/* Top Floating Controls matching user's screenshots */}
        <div className="absolute top-3 inset-x-3 z-[30] space-y-2.5 max-w-lg mx-auto">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="w-11 h-11 rounded-full bg-white shadow-lg border border-slate-100 flex items-center justify-center text-[#0B3B24] shrink-0 cursor-pointer hover:bg-slate-50"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0 px-4 py-2.5 rounded-3xl bg-white shadow-lg border border-slate-100">
              <p className="text-sm font-extrabold text-slate-900 leading-tight truncate">
                {mode === 'pickup'
                  ? lang === 'ur'
                    ? 'پک اپ کی جگہ پر پن رکھیں'
                    : 'Pin pickup spot'
                  : lang === 'ur'
                  ? 'منزل کی جگہ پر پن رکھیں'
                  : 'Pin destination spot'}
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {lang === 'ur' ? `دکھایا جا رہا ہے ${town}، ${city}` : `Showing ${town}, ${city}`}
              </p>
            </div>
          </div>

          {/* Search bar using Places API (New) */}
          <div className="relative">
            <div className="flex items-center gap-2 px-3.5 h-12 rounded-full bg-white shadow-lg border border-slate-100">
              <Search className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'ur'
                    ? 'کوئی جگہ، گلی، روڈ یا علاقہ تلاش کریں'
                    : 'Search a place, road or area'
                }
                className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSuggestions([]);
                  }}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-full text-slate-400 hover:text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#0B3B24] text-white flex items-center justify-center shrink-0">
                  {searching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                </div>
              )}
            </div>

            {searchError && (
              <div className="mt-1.5 px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 shadow-sm">
                {searchError}
              </div>
            )}

            {suggestions.length > 0 && (
              <ul className="mt-1.5 rounded-2xl bg-white shadow-xl border border-slate-100 divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {suggestions.map((s) => {
                  const pred = s.placePrediction;
                  if (!pred) return null;
                  return (
                    <li key={pred.placeId || pred.text.text}>
                      <button
                        type="button"
                        onClick={() => void handleSelectSuggestion(s)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-green-50/70 flex items-start gap-2.5 cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 text-[#0B3B24] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {pred.mainText?.text || pred.text.text}
                          </p>
                          {pred.secondaryText?.text && (
                            <p className="text-[11px] text-slate-500 truncate">
                              {pred.secondaryText.text}
                            </p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Exact-center Fixed Dark-Green Pin matching user's screenshots */}
        <div className="pointer-events-none absolute inset-0 z-[20]">
          <div
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-1.5 rounded-full bg-black/35 blur-[0.5px] transition-all duration-150 ${
              isDragging ? 'scale-75 opacity-45' : 'scale-100 opacity-85'
            }`}
          />
          <div
            className={`absolute bottom-1/2 left-1/2 -translate-x-1/2 flex flex-col items-center transition-transform duration-150 ${
              isDragging ? '-translate-y-3 scale-105' : 'translate-y-0'
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-[#0B3B24] shadow-xl flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-white" />
            </div>
            <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[12px] border-t-[#0B3B24] -mt-1" />
          </div>
        </div>

        {/* Bottom-right circular GPS recenter button */}
        <button
          type="button"
          onClick={handleUseMyLocation}
          aria-label="Use current GPS location"
          className="absolute right-3.5 bottom-[148px] z-[30] w-11 h-11 rounded-2xl bg-white shadow-lg border border-slate-100 flex items-center justify-center text-[#0B3B24] cursor-pointer hover:bg-slate-50"
        >
          {locatingGps ? (
            <Loader2 className="w-5 h-5 animate-spin text-[#16A34A]" />
          ) : (
            <Crosshair className="w-5 h-5" />
          )}
        </button>

        {/* Bottom Floating Confirm Sheet matching user's screenshots */}
        <div className="absolute bottom-0 inset-x-0 z-[30] bg-white rounded-t-3xl shadow-[0_-8px_30px_rgba(0,0,0,0.12)] px-4 pt-4 pb-6 max-w-lg mx-auto">
          <div className="flex items-start gap-2.5 mb-3.5 min-h-[28px]">
            {isResolving ? (
              <Loader2 className="w-5 h-5 text-[#0B3B24] animate-spin shrink-0 mt-0.5" />
            ) : (
              <MapPin className="w-5 h-5 text-[#0B3B24] shrink-0 mt-0.5" />
            )}
            <p className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
              {isDragging
                ? lang === 'ur'
                  ? 'جگہ چننے کے لیے نقشہ گھمائیں...'
                  : 'Move map to adjust pin...'
                : isResolving
                ? lang === 'ur'
                  ? 'اصل لوکیشن نکالی جا رہی ہے...'
                  : 'Finding exact spot...'
                : resolvedPlace?.name || `Showing ${town}, ${city}`}
            </p>
          </div>
          <button
            type="button"
            disabled={isDragging || !resolvedPlace}
            onClick={() => {
              if (!resolvedPlace) return;
              onConfirm(resolvedPlace, mode);
            }}
            className="w-full h-13 rounded-full bg-[#0B3B24] hover:bg-[#16A34A] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {lang === 'ur' ? 'یہ جگہ پکی کریں' : 'Confirm this spot'}
          </button>
        </div>
      </div>
    </div>
  );
};
