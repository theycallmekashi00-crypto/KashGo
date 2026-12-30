import { CityName, Place } from '../types';
import {
  AJK_ROAD_NODES,
  haversineDistanceKm,
  mapRoadNodeToCity,
} from './helpers';

export interface ResolvedGoogleSpot {
  placeId?: string;
  name: string;
  area: string;
  town: string;
  city: CityName;
  plusCode?: string;
  formattedAddress?: string;
  lat: number;
  lng: number;
}

const spotCache: Record<string, ResolvedGoogleSpot> = {};

export function reportIfGoogleQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object' && err !== null
      ? JSON.stringify(err)
      : String(err ?? '');
  const upper = msg.toUpperCase();
  if (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTAEXCEEDEDERROR') ||
    upper.includes('OVERQUOTAMAPERROR') ||
    upper.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

export function inferNearestAjkTownCity(
  lat: number,
  lng: number,
  fallbackCity: CityName,
  fallbackTown: string
): { town: string; city: CityName } {
  let closestNode = fallbackTown;
  let closestKm = Infinity;
  for (const [nodeName, meta] of Object.entries(AJK_ROAD_NODES)) {
    const km = haversineDistanceKm({ lat, lng }, { lat: meta.lat, lng: meta.lng });
    if (km < closestKm) {
      closestKm = km;
      closestNode = nodeName;
    }
  }
  return {
    town: closestNode || fallbackTown,
    city: mapRoadNodeToCity(closestNode, fallbackCity),
  };
}

function parseAddressParts(
  formattedAddress?: string | null,
  compoundPlusCode?: string | null,
  fallbackTown?: string
): { shortPlus: string; street: string; locality: string } {
  const shortPlus = compoundPlusCode ? compoundPlusCode.split(' ')[0]?.trim() || '' : '';
  const parts = (formattedAddress || '')
    .split(',')
    .map((s) => s.trim())
    .filter(
      (s) =>
        s.length > 0 &&
        !/^pakistan$/i.test(s) &&
        !/^azad (jammu and )?kashmir$/i.test(s) &&
        !/^\d{5}$/.test(s)
    );

  // Strip leading plus code token if duplicated in formattedAddress
  const cleanedParts = parts.filter((p) => !/^[A-Z0-9]{4}\+[A-Z0-9]{2,3}/i.test(p));
  const street = cleanedParts[0] || '';
  const locality =
    cleanedParts[cleanedParts.length - 1] ||
    (compoundPlusCode ? compoundPlusCode.replace(/^[A-Z0-9+]+\s*/i, '').trim() : '') ||
    fallbackTown ||
    '';

  return { shortPlus, street, locality };
}

function buildPlaceFromGoogle(
  place: google.maps.places.Place,
  lat: number,
  lng: number,
  fallbackCity: CityName,
  fallbackTown: string,
  distanceMeters: number
): ResolvedGoogleSpot {
  const { town: inferredTown, city: inferredCity } = inferNearestAjkTownCity(
    lat,
    lng,
    fallbackCity,
    fallbackTown
  );
  const displayName = (place.displayName || '').trim();
  const compoundPlus = place.plusCode?.compoundCode || place.plusCode?.globalCode || '';
  const { shortPlus, street, locality } = parseAddressParts(
    place.formattedAddress,
    compoundPlus,
    inferredTown
  );

  const town = locality || inferredTown;
  const area = street && street.toLowerCase() !== town.toLowerCase() ? street : town;

  let name = '';
  if (distanceMeters <= 75 && displayName) {
    if (street && !displayName.toLowerCase().includes(street.toLowerCase()) && street.toLowerCase() !== town.toLowerCase()) {
      name = `${displayName}, ${street}`;
    } else if (town && !displayName.toLowerCase().includes(town.toLowerCase())) {
      name = `${displayName}, ${town}`;
    } else {
      name = displayName;
    }
  } else if (shortPlus && street && street.toLowerCase() !== town.toLowerCase()) {
    name = `${shortPlus}, ${street}, ${town}`;
  } else if (displayName && distanceMeters <= 320) {
    name = `Near ${displayName} (${Math.round(distanceMeters)}m), ${town}`;
  } else if (street) {
    name = shortPlus ? `${shortPlus}, ${street}` : `${street}, ${town}`;
  } else if (shortPlus) {
    name = `${shortPlus}, ${town}`;
  } else {
    name = `${town} (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }

  return {
    placeId: place.id,
    name,
    area,
    town,
    city: inferredCity,
    plusCode: shortPlus || undefined,
    formattedAddress: place.formattedAddress || undefined,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export function spotToAppPlace(spot: ResolvedGoogleSpot): Place {
  return {
    id: spot.placeId ? `gp-${spot.placeId}` : `pin-${spot.lat.toFixed(5)}-${spot.lng.toFixed(5)}`,
    name: spot.name,
    nameUr: spot.name,
    town: spot.town,
    city: spot.city,
    area: spot.area,
    category: 'stop',
    x: 50,
    y: 50,
    lat: spot.lat,
    lng: spot.lng,
  };
}

export async function resolveGoogleSpotAtCoords(
  placesLib: google.maps.PlacesLibrary,
  lat: number,
  lng: number,
  fallbackCity: CityName,
  fallbackTown: string
): Promise<ResolvedGoogleSpot> {
  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = spotCache[cacheKey];
  if (cached) {
    return {
      ...cached,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
  }

  const { town, city } = inferNearestAjkTownCity(lat, lng, fallbackCity, fallbackTown);
  const coordsFallback: ResolvedGoogleSpot = {
    name: `${town} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    area: town,
    town,
    city,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };

  try {
    const request: google.maps.places.SearchNearbyRequest = {
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'plusCode'],
      locationRestriction: {
        center: { lat, lng },
        radius: 250,
      },
      maxResultCount: 5,
      rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
    };

    const { places } = await placesLib.Place.searchNearby(request);
    if (!places || places.length === 0) {
      // Expand search once for rural/mountain roads
      const wider = await placesLib.Place.searchNearby({
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'plusCode'],
        locationRestriction: {
          center: { lat, lng },
          radius: 800,
        },
        maxResultCount: 3,
        rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
      });
      const firstWider = wider.places?.[0];
      if (!firstWider) {
        return coordsFallback;
      }
      const loc = firstWider.location;
      const distM = loc
        ? haversineDistanceKm({ lat, lng }, { lat: loc.lat(), lng: loc.lng() }) * 1000
        : 500;
      const resolved = buildPlaceFromGoogle(firstWider, lat, lng, fallbackCity, fallbackTown, distM);
      spotCache[cacheKey] = resolved;
      return resolved;
    }

    const best = places[0];
    const loc = best.location;
    const distM = loc
      ? haversineDistanceKm({ lat, lng }, { lat: loc.lat(), lng: loc.lng() }) * 1000
      : 100;
    const resolved = buildPlaceFromGoogle(best, lat, lng, fallbackCity, fallbackTown, distM);
    spotCache[cacheKey] = resolved;
    return resolved;
  } catch (err: unknown) {
    reportIfGoogleQuotaError(err);
    return coordsFallback;
  }
}

export async function resolveGooglePlaceById(
  placesLib: google.maps.PlacesLibrary,
  placeId: string,
  fallbackCity: CityName,
  fallbackTown: string
): Promise<ResolvedGoogleSpot | null> {
  try {
    const place = new placesLib.Place({ id: placeId });
    await place.fetchFields({
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'plusCode'],
    });
    const loc = place.location;
    if (!loc) return null;
    const lat = loc.lat();
    const lng = loc.lng();
    const resolved = buildPlaceFromGoogle(place, lat, lng, fallbackCity, fallbackTown, 0);
    spotCache[`${lat.toFixed(4)},${lng.toFixed(4)}`] = resolved;
    return resolved;
  } catch (err: unknown) {
    reportIfGoogleQuotaError(err);
    return null;
  }
}
