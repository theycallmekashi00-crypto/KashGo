import { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { reportIfGoogleQuotaError } from '../utils/googlePlaceResolver';

interface GoogleMapsRouteOverlayProps {
  origin: google.maps.LatLngLiteral | null;
  destination: google.maps.LatLngLiteral | null;
  fitBounds?: boolean;
  strokeColor?: string;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

export function GoogleMapsRouteOverlay({
  origin,
  destination,
  fitBounds = true,
  strokeColor = '#16A34A',
}: GoogleMapsRouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const fitBoundsRef = useRef(fitBounds);
  const strokeColorRef = useRef(strokeColor);

  originRef.current = origin;
  destinationRef.current = destination;
  fitBoundsRef.current = fitBounds;
  strokeColorRef.current = strokeColor;

  const originKey = origin ? `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}` : '';
  const destKey = destination ? `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}` : '';

  useEffect(() => {
    const clearPolylines = () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };

    if (!originKey || !destKey || !map) {
      clearPolylines();
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      return;
    }

    const requestKey = `${originKey}->${destKey}`;

    if (!routesLib) {
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      clearPolylines();
      lastFetchedKeyRef.current = null;
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current!,
        destination: destinationRef.current!,
        travelMode: 'DRIVING',
        fields: ['path', 'viewport', 'distanceMeters', 'durationMillis'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) return;

        const created = primaryRoute.createPolylines();
        created.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: strokeColorRef.current,
            strokeWeight: 5,
            strokeOpacity: 0.92,
            zIndex: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = created;

        if (fitBoundsRef.current && primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 48);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        reportIfGoogleQuotaError(err);

        // Clean geodesic fallback line if Routes API fails
        if (originRef.current && destinationRef.current) {
          const fallbackLine = new google.maps.Polyline({
            path: [originRef.current, destinationRef.current],
            geodesic: true,
            strokeColor: strokeColorRef.current,
            strokeOpacity: 0.75,
            strokeWeight: 4,
            map,
          });
          polylinesRef.current = [fallbackLine];
          if (fitBoundsRef.current) {
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(originRef.current);
            bounds.extend(destinationRef.current);
            map.fitBounds(bounds, 48);
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}
