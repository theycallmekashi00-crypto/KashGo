import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Crosshair,
  Globe,
  HelpCircle,
  History,
  Home,
  Loader2,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Minus,
  Moon,
  Navigation,
  Package,
  Phone,
  Plus,
  Route,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Sun,
  Tag,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useKashGo } from '../../store/KashGoContext';
import {
  acceptOffer,
  cancelRide,
  createRideRequest,
  createSupportTicket,
  declineOffer,
  raiseFareOffer,
  rateRide,
  sendChatMessage,
  triggerSOS,
  updatePassengerProfile,
} from '../../services/api';
import { computeSuggestedFare, KASHMIR_PLACES } from '../../data/mockData';
import {
  CityName,
  PaymentMethod,
  Place,
  PlaceCategory,
  Ride,
  ServiceType,
  VehicleType,
} from '../../types';
import {
  calculateDistanceKm,
  CITIES,
  findNearestRoadNode,
  formatPKR,
  formatShortDateTime,
  formatTravelDuration,
  resolveRoadNode,
  vehicleLabel,
} from '../../utils/helpers';
import { t } from '../../utils/i18n';
import { KashGoLogo } from '../../components/KashGoLogo';
import { Avatar } from '../../components/Avatar';
import { SimulatedMap } from '../../components/SimulatedMap';
import { GooglePinPickerModal } from '../../components/GooglePinPickerModal';
import { VehicleIcon } from '../../components/VehicleIcon';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { PhoneOtpVerifier } from '../../components/PhoneOtpVerifier';
import { EmergencySosModal } from '../../components/EmergencySosModal';

import { ensurePassengerDoc } from '../../services/firebaseSync';

const CATEGORY_LABEL: Record<PlaceCategory, string> = {
  stop: 'Stop',
  school: 'School/College',
  hospital: 'Hospital/Med',
  hotel: 'Hotel',
  store: 'General Store',
};

const CATEGORY_TEXT_CLASS: Record<PlaceCategory, string> = {
  stop: 'text-slate-400',
  school: 'text-indigo-600 dark:text-indigo-400',
  hospital: 'text-rose-600 dark:text-rose-400',
  hotel: 'text-amber-600 dark:text-amber-400',
  store: 'text-emerald-600 dark:text-emerald-400',
};

type PassengerTab = 'home' | 'history' | 'support' | 'profile';

export const PassengerApp: React.FC = () => {
  const {
    state,
    setState,
    session,
    firebaseUser,
    isCloudConnected,
    cloudSyncError,
    clearCloudSyncError,
    signOutCloud,
    toggleDarkMode,
    toggleLanguage,
    switchRole,
  } = useKashGo();
  const lang = session.language;

  const passenger = useMemo(() => {
    const found = state.passengers.find((p) => p.id === session.passengerAuthId);
    if (found) return found;
    if (isCloudConnected && firebaseUser) {
      return {
        id: firebaseUser.uid,
        name: firebaseUser.displayName || 'Safar-e-Kashmir Rider',
        phone: firebaseUser.phoneNumber || '',
        city: 'Muzaffarabad' as CityName,
        rating: 5.0,
        totalRides: 0,
        status: 'Active' as const,
        savedPlaces: [
          { label: 'Home' as const, place: KASHMIR_PLACES[0] },
          { label: 'Work' as const, place: KASHMIR_PLACES[4] },
        ],
        joinedAt: new Date().toISOString(),
      };
    }
    return undefined;
  }, [state.passengers, session.passengerAuthId, isCloudConnected, firebaseUser]);

  const passengerId = passenger?.id || '';

  useEffect(() => {
    if (!isCloudConnected || !firebaseUser) return;
    const existsInCloud = state.passengers.some((p) => p.id === firebaseUser.uid);
    if (!existsInCloud) {
      void ensurePassengerDoc({
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || 'Safar-e-Kashmir Rider',
        phone: firebaseUser.phoneNumber || '0300-6200000',
        city: 'Muzaffarabad',
      }).catch(() => {
        // Handled by Firestore logging if needed
      });
    }
  }, [isCloudConnected, firebaseUser, state.passengers]);

  const [tab, setTab] = useState<PassengerTab>('home');
  const [city, setCity] = useState<CityName>(passenger?.city || 'Muzaffarabad');

  const cityPlaces = useMemo(() => KASHMIR_PLACES.filter((p) => p.city === city), [city]);
  const [pickup, setPickup] = useState<Place>(() => cityPlaces[0] || KASHMIR_PLACES[0]);
  const [dropoff, setDropoff] = useState<Place>(() => cityPlaces[4] || cityPlaces[1] || KASHMIR_PLACES[4]);
  const [activeTown, setActiveTown] = useState<string>(() => (cityPlaces[0] || KASHMIR_PLACES[0]).town);
  const [dropoffTouched, setDropoffTouched] = useState(false);
  const [pickupQuery, setPickupQuery] = useState(pickup.name);
  const [dropoffQuery, setDropoffQuery] = useState(dropoff.name);
  const [focusedField, setFocusedField] = useState<'pickup' | 'dropoff' | null>(null);
  const [pinMode, setPinMode] = useState<'pickup' | 'dropoff' | null>(null);
  const [focusPlace, setFocusPlace] = useState<Place | null>(null);
  const [liveSearchPlaces, setLiveSearchPlaces] = useState<Place[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState('');
  const liveSearchCacheRef = useRef<Record<string, Place[]>>({});

  const [serviceType, setServiceType] = useState<ServiceType>('ride');
  const [intercityShareMode, setIntercityShareMode] = useState<'private' | 'shared'>('private');
  const [intercitySeats, setIntercitySeats] = useState<number>(1);
  // Smart booking options
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [bookForFamily, setBookForFamily] = useState(false);
  const [familyName, setFamilyName] = useState('');
  const [familyPhone, setFamilyPhone] = useState('');
  const [parcelType, setParcelType] = useState('Documents / Small Box');
  const [packageSize, setPackageSize] = useState<'Small' | 'Medium' | 'Large'>('Small');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [fragileParcel, setFragileParcel] = useState(false);

  const [vehicleType, setVehicleType] = useState<VehicleType>('car');
  const [offeredFare, setOfferedFare] = useState<number>(360);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoMsg, setAppliedPromoMsg] = useState('');

  // Active ride tracking
  const [activeRideId, setActiveRideId] = useState<string | null>(() => {
    const existing = state.rides.find(
      (r) =>
        r.passengerId === passengerId &&
        ['searching', 'driver_arriving', 'driver_arrived', 'in_progress'].includes(r.status)
    );
    return existing?.id || null;
  });

  const activeRide: Ride | undefined = useMemo(
    () => state.rides.find((r) => r.id === activeRideId),
    [state.rides, activeRideId]
  );

  // Restore active synced ride from Firestore if it arrives after mount
  useEffect(() => {
    if (activeRideId || !passengerId) return;
    const synced = state.rides.find(
      (r) =>
        r.passengerId === passengerId &&
        ['searching', 'driver_arriving', 'driver_arrived', 'in_progress'].includes(r.status)
    );
    if (synced) {
      setActiveRideId(synced.id);
    }
  }, [activeRideId, state.rides, passengerId]);

  const availableTowns = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ town: string; city: CityName }> = [];
    KASHMIR_PLACES.forEach((p) => {
      if (!state.pricing.serviceAreas[p.city]) return;
      if (!seen.has(p.town)) {
        seen.add(p.town);
        list.push({ town: p.town, city: p.city });
      }
    });
    return list;
  }, [state.pricing.serviceAreas]);

  const handleSelectTown = (nextTown: string) => {
    const townPlaces = KASHMIR_PLACES.filter((p) => p.town === nextTown);
    if (townPlaces.length === 0) return;
    const first = townPlaces[0];
    const second = townPlaces[1] || townPlaces[0];
    setCity(first.city);
    setActiveTown(nextTown);
    setPickup(first);
    setDropoff(second);
    setPickupQuery(first.name);
    setDropoffQuery(second.name);
    setDropoffTouched(false);
    setFocusedField(null);
  };

  const distanceKm = useMemo(() => calculateDistanceKm(pickup, dropoff), [pickup, dropoff]);
  const isCrossCityRoute = useMemo(
    () => resolveRoadNode(pickup) !== resolveRoadNode(dropoff),
    [pickup, dropoff]
  );
  const suggestedFare = useMemo(() => {
    const base = computeSuggestedFare(distanceKm, vehicleType, state.pricing);
    if (serviceType === 'intercity' && intercityShareMode === 'shared') {
      return Math.max(150, Math.round((base * 0.34 * intercitySeats) / 10) * 10);
    }
    return base;
  }, [distanceKm, vehicleType, state.pricing, serviceType, intercityShareMode, intercitySeats]);

  const minAllowedFare = useMemo(
    () =>
      Math.max(
        state.pricing.vehicles[vehicleType].minimumFare,
        Math.round((suggestedFare * (1 + state.pricing.minOfferPercentDelta / 100)) / 10) * 10
      ),
    [suggestedFare, state.pricing, vehicleType]
  );
  const maxAllowedFare = useMemo(
    () =>
      Math.round((suggestedFare * (1 + state.pricing.maxOfferPercentDelta / 100)) / 10) * 10,
    [suggestedFare, state.pricing]
  );

  const isFareTooLow = !Number.isFinite(offeredFare) || offeredFare < minAllowedFare;
  const isFareTooHigh = Number.isFinite(offeredFare) && offeredFare > maxAllowedFare;
  const isFareInvalid = isFareTooLow || isFareTooHigh;

  useEffect(() => {
    setOfferedFare(suggestedFare);
  }, [suggestedFare]);

  // Modals / Drawers
  const [showChat, setShowChat] = useState(false);
  const [chatText, setChatText] = useState('');
  const [showCallOverlay, setShowCallOverlay] = useState(false);
  const [showSosModal, setShowSosModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Driver took too long');
  const [shareToast, setShareToast] = useState('');
  const [sosToast, setSosToast] = useState('');
  const [raiseFareInput, setRaiseFareInput] = useState('');

  // Rating screen
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');

  // History detail modal
  const [selectedHistoryRide, setSelectedHistoryRide] = useState<Ride | null>(null);

  // Support form
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportRideId, setSupportRideId] = useState('');
  const [supportSuccess, setSupportSuccess] = useState('');

  // Profile edit & Phone OTP verification
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(passenger?.name || '');
  const [profilePhone, setProfilePhone] = useState(passenger?.phone || '');
  const [profileCity, setProfileCity] = useState<CityName>(passenger?.city || 'Muzaffarabad');
  const [profilePhoneVerified, setProfilePhoneVerified] = useState(
    Boolean(passenger?.phoneVerified || firebaseUser?.phoneNumber)
  );
  const [showHomePhoneVerify, setShowHomePhoneVerify] = useState(false);
  const [homeVerifyPhone, setHomeVerifyPhone] = useState(passenger?.phone || '');

  const passengerRides = useMemo(
    () => state.rides.filter((r) => r.passengerId === passengerId),
    [state.rides, passengerId]
  );

  const passengerTickets = useMemo(
    () => state.tickets.filter((tk) => tk.senderId === passengerId),
    [state.tickets, passengerId]
  );

  const visibleAnnouncements = useMemo(
    () => state.announcements.filter((a) => a.target === 'all' || a.target === 'passengers'),
    [state.announcements]
  );

  const filteredSuggestions = (query: string, currentPlace?: Place) => {
    const q = query.trim().toLowerCase();
    const enabledPlaces = KASHMIR_PLACES.filter((p) => state.pricing.serviceAreas[p.city]);

    // When empty or unchanged from current field value, prioritize active town stops first
    if (!q || (currentPlace && q === currentPlace.name.toLowerCase())) {
      const townFirst = enabledPlaces.filter((p) => p.town === activeTown);
      const others = enabledPlaces.filter((p) => p.town !== activeTown).slice(0, 12);
      return [...townFirst, ...others];
    }

    const matches = enabledPlaces.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.nameUr.includes(q) ||
        p.town.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
    );

    return matches.sort((a, b) => {
      const score = (p: Place) => {
        const tLower = p.town.toLowerCase();
        const nLower = p.name.toLowerCase();
        if (tLower === q) return 0;
        if (tLower.startsWith(q)) return 1;
        if (tLower.includes(q)) return 2;
        if (nLower.startsWith(q)) return 3;
        if (nLower.includes(q)) return 4;
        return 5;
      };
      return score(a) - score(b);
    });
  };

  const searchedTownPreview = useMemo(() => {
    const raw =
      focusedField === 'pickup'
        ? pickupQuery
        : focusedField === 'dropoff'
        ? dropoffQuery
        : '';
    const q = raw.trim().toLowerCase();
    if (q.length < 3) return null;
    return (
      availableTowns.find(
        (item) =>
          item.town.toLowerCase() === q ||
          (q.length >= 4 && item.town.toLowerCase().startsWith(q))
      ) || null
    );
  }, [focusedField, pickupQuery, dropoffQuery, availableTowns]);

  useEffect(() => {
    if (!focusedField) {
      setIsSearchingLive(false);
      return;
    }

    const raw = focusedField === 'pickup' ? pickupQuery : dropoffQuery;
    const current = focusedField === 'pickup' ? pickup : dropoff;
    const q = raw.trim();
    const qLower = q.toLowerCase();

    if (q.length < 3 || qLower === current.name.toLowerCase()) {
      setLiveSearchPlaces([]);
      setIsSearchingLive(false);
      return;
    }

    const cached = liveSearchCacheRef.current[qLower];
    if (cached) {
      setLiveSearchPlaces(cached);
      setIsSearchingLive(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingLive(true);

    const timer = window.setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
          `${q}, Azad Kashmir`
        )}&viewbox=73.15,32.70,75.10,35.10&bounded=1&countrycodes=pk&addressdetails=1&limit=6&accept-language=en`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Live map search failed');
        const items = (await res.json()) as Array<{
          place_id: number | string;
          lat: string;
          lon: string;
          name?: string;
          display_name?: string;
          type?: string;
          class?: string;
          address?: Record<string, string | undefined>;
        }>;

        const mapped: Place[] = [];
        for (const item of items) {
          const lat = parseFloat(item.lat);
          const lng = parseFloat(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

          const addr = item.address || {};
          const rawName =
            item.name ||
            addr.amenity ||
            addr.shop ||
            addr.tourism ||
            addr.village ||
            addr.hamlet ||
            addr.suburb ||
            addr.road ||
            (item.display_name ? item.display_name.split(',')[0].trim() : q);

          if (!rawName) continue;

          const nearest = findNearestRoadNode(lat, lng);
          const inferredTown =
            nearest.distanceKm <= 12
              ? nearest.nodeName
              : addr.town || addr.city || addr.county || nearest.nodeName;
          const areaPart =
            addr.suburb ||
            addr.neighbourhood ||
            addr.road ||
            addr.village ||
            addr.county ||
            inferredTown;

          let category: PlaceCategory = 'stop';
          const typeStr = `${item.class || ''} ${item.type || ''} ${rawName}`.toLowerCase();
          if (typeStr.includes('hospital') || typeStr.includes('clinic') || typeStr.includes('pharmacy')) {
            category = 'hospital';
          } else if (typeStr.includes('school') || typeStr.includes('college') || typeStr.includes('university')) {
            category = 'school';
          } else if (typeStr.includes('hotel') || typeStr.includes('guest_house') || typeStr.includes('motel')) {
            category = 'hotel';
          } else if (typeStr.includes('shop') || typeStr.includes('supermarket') || typeStr.includes('store')) {
            category = 'store';
          }

          const placeObj: Place = {
            id: `osm-${item.place_id}`,
            name: rawName,
            nameUr: rawName,
            town: inferredTown,
            city: nearest.city,
            area: areaPart || inferredTown,
            category,
            x: 50,
            y: 50,
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
          };

          const existsLocal = KASHMIR_PLACES.some(
            (lp) => lp.name.toLowerCase() === placeObj.name.toLowerCase()
          );
          const existsMapped = mapped.some(
            (mp) => mp.name.toLowerCase() === placeObj.name.toLowerCase()
          );
          if (!existsLocal && !existsMapped && state.pricing.serviceAreas[placeObj.city]) {
            mapped.push(placeObj);
          }
        }

        liveSearchCacheRef.current[qLower] = mapped;
        setLiveSearchPlaces(mapped);
      } catch {
        if (!controller.signal.aborted) {
          setLiveSearchPlaces([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingLive(false);
        }
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [focusedField, pickupQuery, dropoffQuery, pickup, dropoff, state.pricing.serviceAreas]);

  const highlightedSearchPlace = useMemo(() => {
    if (!focusedField) return null;
    const raw = focusedField === 'pickup' ? pickupQuery : dropoffQuery;
    const current = focusedField === 'pickup' ? pickup : dropoff;
    const q = raw.trim().toLowerCase();
    if (q.length < 2 || q === current.name.toLowerCase()) return null;
    const matches = filteredSuggestions(raw, current);
    return matches[0] || liveSearchPlaces[0] || null;
  }, [focusedField, pickupQuery, dropoffQuery, pickup, dropoff, state.pricing.serviceAreas, liveSearchPlaces]);

  const mapCity =
    highlightedSearchPlace?.city || searchedTownPreview?.city || city;
  const mapTown = activeRide
    ? activeRide.pickup.town
    : highlightedSearchPlace?.town || searchedTownPreview?.town || activeTown;

  const handleUseCurrentLocation = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatusMsg('GPS not available on this device. Please search or pin on map.');
      return;
    }
    setLocatingGps(true);
    setGpsStatusMsg('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const nearest = findNearestRoadNode(lat, lng);
        let label = `${nearest.nodeName} GPS Location`;
        let area = nearest.nodeName;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`
          );
          if (res.ok) {
            const data = await res.json();
            const addr = (data?.address || {}) as Record<string, string | undefined>;
            const primary =
              addr.amenity ||
              addr.road ||
              addr.neighbourhood ||
              addr.suburb ||
              addr.village ||
              (typeof data?.name === 'string' && data.name.trim() ? data.name.trim() : '');
            if (primary) {
              label = primary;
              area = addr.suburb || addr.road || nearest.nodeName;
            }
          }
        } catch {
          // Keep node fallback label when reverse geocoder is unreachable
        }
        const gpsPlace: Place = {
          id: `gps-${Date.now()}`,
          name: label,
          nameUr: label,
          town: nearest.nodeName,
          city: nearest.city,
          area,
          category: 'stop',
          x: 50,
          y: 50,
          lat,
          lng,
        };
        setCity(gpsPlace.city);
        setActiveTown(gpsPlace.town);
        setPickup(gpsPlace);
        setPickupQuery(gpsPlace.name);
        setFocusPlace(gpsPlace);
        setPinMode(null);
        setFocusedField(null);
        setLocatingGps(false);
      },
      (err) => {
        setLocatingGps(false);
        setGpsStatusMsg(
          err.code === 1
            ? 'Location permission denied. Enable GPS or pin on map.'
            : 'Unable to detect GPS location. Try pinning on map.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  };

  const handleApplyPromo = () => {
    const found = state.promos.find(
      (p) => p.code.toUpperCase() === promoInput.trim().toUpperCase() && p.enabled
    );
    if (found) {
      setAppliedPromoMsg(`${found.code}: ${found.discountPercent}% off (up to Rs. ${found.maxDiscountPkr})`);
    } else {
      setAppliedPromoMsg('Invalid or disabled promo code');
    }
  };

  const handleRequestRide = () => {
    if (!passenger || isFareInvalid) return;
    const clampedFare = Math.min(maxAllowedFare, Math.max(minAllowedFare, Math.round(offeredFare)));
    const newId = createRideRequest(setState, {
      passenger,
      pickup,
      dropoff,
      vehicleType,
      offeredFare: clampedFare,
      paymentMethod,
      promoCode: promoInput,
      serviceType,
      intercityDetails:
        serviceType === 'intercity'
          ? {
              rideShareMode: intercityShareMode,
              seats: intercityShareMode === 'shared' ? intercitySeats : 4,
            }
          : undefined,
      courierDetails:
        serviceType === 'courier'
          ? {
              parcelType: parcelType.trim() || 'Parcel',
              packageSize,
              recipientName: recipientName.trim() || 'Receiver',
              recipientPhone: recipientPhone.trim() || passenger.phone,
              fragile: fragileParcel,
            }
          : undefined,
      scheduledAt: isScheduled && scheduledAt ? scheduledAt : undefined,
      isRoundTrip,
      bookedForName: bookForFamily ? familyName.trim() : undefined,
      bookedForPhone: bookForFamily ? familyPhone.trim() : undefined,
    });
    setActiveRideId(newId);
    setRatingStars(5);
    setRatingComment('');
  };

  const handleTriggerSOS = () => {
    if (!activeRide || !passenger) return;
    const sosId = triggerSOS(setState, {
      rideId: activeRide.id,
      triggeredBy: 'passenger',
      passengerName: passenger.name,
      passengerPhone: passenger.phone,
      driverName: activeRide.driverName,
      driverPhone: activeRide.driverPhone,
      city: activeRide.city,
      locationLabel: `${activeRide.pickup.name} → ${activeRide.dropoff.name}`,
      x: (activeRide.pickup.x + activeRide.dropoff.x) / 2,
      y: (activeRide.pickup.y + activeRide.dropoff.y) / 2,
    });
    setSosToast(`SOS Alert ${sosId} sent to Safar-e-Kashmir Safety Admin!`);
    setTimeout(() => setSosToast(''), 4000);
  };

  const handleShareTrip = async () => {
    if (!activeRide) return;
    const shareUrl = `${window.location.origin}/?ride=${encodeURIComponent(activeRide.id)}`;
    const shareText = `Safar-e-Kashmir Live Ride ${activeRide.id}: ${activeRide.pickup.name} → ${activeRide.dropoff.name}${
      activeRide.driverName ? ` (Driver: ${activeRide.driverName} · ${activeRide.plateNumber || ''})` : ''
    }`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Safar-e-Kashmir Live Trip', text: shareText, url: shareUrl });
        setShareToast('Trip details shared');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} — ${shareUrl}`);
        setShareToast('Trip details copied to clipboard');
      } else {
        setShareToast(shareText);
      }
    } catch {
      setShareToast('Share cancelled');
    }
    setTimeout(() => setShareToast(''), 3000);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRide || !passenger || !chatText.trim()) return;
    sendChatMessage(setState, activeRide.id, 'passenger', passenger.name, chatText.trim());
    setChatText('');
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passenger || !supportSubject.trim() || !supportMessage.trim()) return;
    createSupportTicket(setState, {
      senderRole: 'passenger',
      senderId: passenger.id,
      senderName: passenger.name,
      senderPhone: passenger.phone,
      rideId: supportRideId || undefined,
      subject: supportSubject.trim(),
      message: supportMessage.trim(),
    });
    setSupportSubject('');
    setSupportMessage('');
    setSupportRideId('');
    setSupportSuccess('Ticket submitted to Safar-e-Kashmir Support.');
    setTimeout(() => setSupportSuccess(''), 3500);
  };

  const activeCities = CITIES.filter((c) => state.pricing.serviceAreas[c]);

  if (!passenger) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-sm w-full p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
          <KashGoLogo size="sm" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Please sign in to book live rides on Safar-e-Kashmir.
          </p>
          <button
            type="button"
            onClick={() => switchRole(null)}
            className="w-full min-h-[44px] rounded-xl bg-[#16A34A] text-white text-sm font-bold cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex justify-center sm:py-4">
      <div className="w-full max-w-[420px] min-h-screen sm:min-h-[820px] sm:max-h-[880px] sm:rounded-3xl bg-white dark:bg-slate-900 sm:border border-slate-200 dark:border-slate-800 shadow-lg flex flex-col relative overflow-hidden">
        {/* Top App Bar */}
        <header className="h-14 px-2.5 sm:px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm shrink-0 z-20">
          <KashGoLogo size="sm" />
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
            <select
              value={activeTown}
              onChange={(e) => handleSelectTown(e.target.value)}
              aria-label="Select Town or City"
              className="h-8 max-w-[106px] sm:max-w-[144px] px-1.5 sm:px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-200 truncate"
            >
              {activeCities.map((c) => (
                <optgroup key={c} label={c}>
                  {availableTowns
                    .filter((item) => item.city === c)
                    .map((item) => (
                      <option key={item.town} value={item.town}>
                        {item.town}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <PWAInstallButton lang={lang} compact />
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle Light or Dark mode"
              title={session.darkMode ? t('lightMode', lang) : t('darkMode', lang)}
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#16A34A] cursor-pointer shrink-0"
            >
              {session.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => switchRole(null)}
              aria-label={t('switchRole', lang)}
              title={t('switchRole', lang)}
              className="w-8 h-8 sm:w-auto sm:px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#16A34A] inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('switchRole', lang)}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-y-auto p-4 pb-20 space-y-4">
          {cloudSyncError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 flex items-start justify-between gap-2 text-xs text-red-700 dark:text-red-200">
              <span>{cloudSyncError}</span>
              <button
                type="button"
                onClick={clearCloudSyncError}
                className="shrink-0 p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900 cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Logged-in Passenger Identity Bar */}
          {tab === 'home' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar name={passenger.name} size="sm" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {passenger.name}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {passenger.city} · ★ {passenger.rating}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-[#16A34A] shrink-0">
                  {activeRide
                    ? activeRide.id
                    : `${state.drivers.filter((d) => d.status === 'Approved' && d.isOnline).length} drivers online`}
                </span>
              </div>

              {!activeRide &&
                isCloudConnected &&
                !passenger.phoneVerified &&
                !firebaseUser?.phoneNumber && (
                  <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-900 dark:text-amber-200">
                        {lang === 'ur'
                          ? 'OTP کے ذریعے اپنا موبائل نمبر تصدیق کریں'
                          : 'Verify your mobile number via SMS OTP'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setHomeVerifyPhone(
                            passenger.phone && passenger.phone !== '0300-6200000'
                              ? passenger.phone
                              : ''
                          );
                          setShowHomePhoneVerify((v) => !v);
                        }}
                        className="text-[11px] font-bold text-[#16A34A] hover:underline cursor-pointer shrink-0"
                      >
                        {showHomePhoneVerify
                          ? lang === 'ur'
                            ? 'بند کریں'
                            : 'Hide'
                          : lang === 'ur'
                          ? 'نمبر تصدیق کریں'
                          : 'Verify Number'}
                      </button>
                    </div>
                    {showHomePhoneVerify && (
                      <PhoneOtpVerifier
                        phone={homeVerifyPhone}
                        onPhoneChange={setHomeVerifyPhone}
                        verifiedPhone={passenger.phone}
                        isVerified={Boolean(passenger.phoneVerified || firebaseUser?.phoneNumber)}
                        lang={lang}
                        placeholder="03xx-xxxxxxx"
                        onVerified={(formatted) => {
                          updatePassengerProfile(setState, passenger.id, {
                            name: passenger.name,
                            phone: formatted,
                            city: passenger.city,
                            phoneVerified: true,
                          });
                          setShowHomePhoneVerify(false);
                        }}
                      />
                    )}
                  </div>
                )}
            </div>
          )}

          {/* Announcements Banner */}
          {tab === 'home' && visibleAnnouncements.length > 0 && !activeRide && (
            <div className="p-3 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900 flex items-start gap-2.5">
              <Megaphone className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {visibleAnnouncements[0].title}
                </p>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  {visibleAnnouncements[0].message}
                </p>
              </div>
            </div>
          )}

          {tab === 'home' && (
            <>
              {/* Map */}
              <SimulatedMap
                city={mapCity}
                town={mapTown}
                lang={lang}
                pickup={activeRide ? activeRide.pickup : pickup}
                dropoff={activeRide ? activeRide.dropoff : dropoff}
                focusPlace={focusPlace}
                highlightedPlace={highlightedSearchPlace}
                pinMode={null}
                drivers={state.drivers.filter((d) => d.city === mapCity)}
                activeRide={activeRide}
                places={KASHMIR_PLACES}
                heightClass={activeRide ? 'h-56' : 'h-72'}
                onSwitchPinMode={(mode) => setPinMode(mode)}
                onCancelPinMode={() => setPinMode(null)}
                onLivePinUpdate={(pinned, target) => {
                  setCity(pinned.city);
                  setActiveTown(pinned.town);
                  if (target === 'pickup') {
                    setPickup(pinned);
                    setPickupQuery(pinned.name);
                  } else {
                    setDropoff(pinned);
                    setDropoffQuery(pinned.name);
                    setDropoffTouched(true);
                  }
                }}
                onConfirmPinnedPlace={(pinned, target) => {
                  setCity(pinned.city);
                  setActiveTown(pinned.town);
                  setFocusPlace(pinned);
                  if (target === 'pickup') {
                    setPickup(pinned);
                    setPickupQuery(pinned.name);
                  } else {
                    setDropoff(pinned);
                    setDropoffQuery(pinned.name);
                    setDropoffTouched(true);
                  }
                  setPinMode(null);
                  setFocusedField(null);
                }}
                onPickCoordinates={({ x, y, lat, lng, nearest }) => {
                  const isClose = nearest && Math.hypot(nearest.x - x, nearest.y - y) <= 5;
                  const pinned: Place = isClose
                    ? nearest
                    : {
                        id: `pin-${Date.now()}`,
                        name: nearest
                          ? `Near ${nearest.name} (Pinned)`
                          : `${mapTown} Pin (${x}, ${y})`,
                        nameUr: nearest
                          ? `قریب ${nearest.nameUr} (پن)`
                          : `${mapTown} پن (${x}, ${y})`,
                        town: nearest?.town || mapTown,
                        city: nearest?.city || mapCity,
                        area: nearest?.area || mapTown,
                        category: 'stop',
                        x,
                        y,
                        lat,
                        lng,
                      };
                  setCity(pinned.city);
                  setActiveTown(pinned.town);
                  setFocusPlace(pinned);
                  if (pinMode === 'pickup') {
                    setPickup(pinned);
                    setPickupQuery(pinned.name);
                  } else {
                    setDropoff(pinned);
                    setDropoffQuery(pinned.name);
                    setDropoffTouched(true);
                  }
                  setPinMode(null);
                  setFocusedField(null);
                }}
                onSelectPlace={(pl) => {
                  if (activeRide) return;
                  setCity(pl.city);
                  setActiveTown(pl.town);
                  setFocusPlace(pl);
                  if (focusedField === 'pickup') {
                    setPickup(pl);
                    setPickupQuery(pl.name);
                  } else {
                    setDropoff(pl);
                    setDropoffQuery(pl.name);
                    setDropoffTouched(true);
                  }
                  setFocusedField(null);
                }}
              />

              {pinMode && (
                <GooglePinPickerModal
                  mode={pinMode}
                  city={mapCity}
                  town={mapTown}
                  lang={lang}
                  initialPlace={pinMode === 'pickup' ? pickup : dropoff}
                  onClose={() => setPinMode(null)}
                  onConfirm={(pinned, target) => {
                    setCity(pinned.city);
                    setActiveTown(pinned.town);
                    setFocusPlace(pinned);
                    if (target === 'pickup') {
                      setPickup(pinned);
                      setPickupQuery(pinned.name);
                    } else {
                      setDropoff(pinned);
                      setDropoffQuery(pinned.name);
                      setDropoffTouched(true);
                    }
                    setPinMode(null);
                    setFocusedField(null);
                  }}
                />
              )}

              {/* STATE 1: Booking Form */}
              {!activeRide && (
                <div className="space-y-4">
                  {/* Service Switcher: Ride vs City to City vs Courier */}
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    <button
                      type="button"
                      onClick={() => {
                        setServiceType('ride');
                        if (vehicleType === 'bike') setVehicleType('car');
                      }}
                      className={`h-9 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        serviceType === 'ride'
                          ? 'bg-white dark:bg-slate-900 text-[#16A34A] shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Car className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('rideService', lang)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setServiceType('intercity');
                        if (vehicleType === 'bike' || vehicleType === 'rickshaw') {
                          setVehicleType('car');
                        }
                        if (resolveRoadNode(pickup) === resolveRoadNode(dropoff)) {
                          const targetId = pickup.town === 'Hajira' ? 'pl-3' : 'pl-23';
                          const dest =
                            KASHMIR_PLACES.find((p) => p.id === targetId) ||
                            KASHMIR_PLACES.find((p) => p.town !== pickup.town) ||
                            KASHMIR_PLACES[2];
                          setDropoff(dest);
                          setDropoffQuery(dest.name);
                          setDropoffTouched(true);
                        }
                      }}
                      className={`h-9 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        serviceType === 'intercity'
                          ? 'bg-white dark:bg-slate-900 text-[#16A34A] shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Route className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('intercityService', lang)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setServiceType('courier');
                        setVehicleType('bike');
                      }}
                      className={`h-9 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        serviceType === 'courier'
                          ? 'bg-white dark:bg-slate-900 text-[#16A34A] shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Package className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('courierService', lang)}</span>
                    </button>
                  </div>

                  {/* Popular City-to-City Quick Routes (when Intercity mode is active) */}
                  {serviceType === 'intercity' && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {[
                        { label: 'Hajira → Islamabad', fromId: 'pl-100', toId: 'pk-isb-1' },
                        { label: 'Rawalakot → Islamabad', fromId: 'pl-23', toId: 'pk-isb-1' },
                        { label: 'MZD → Islamabad', fromId: 'pl-5', toId: 'pk-isb-1' },
                        { label: 'Mirpur → Islamabad', fromId: 'pl-11', toId: 'pk-isb-1' },
                        { label: 'Bagh → Islamabad', fromId: 'pl-20', toId: 'pk-isb-1' },
                        { label: 'Kotli → Rawalpindi', fromId: 'pl-16', toId: 'pk-rwp-2' },
                        { label: 'Islamabad → Lahore', fromId: 'pk-isb-1', toId: 'pk-lhr-1' },
                        { label: 'Hajira → Kohala', fromId: 'pl-100', toId: 'pl-3' },
                        { label: 'Hajira → Rawalakot', fromId: 'pl-100', toId: 'pl-23' },
                        { label: 'Hajira → Kotli', fromId: 'pl-100', toId: 'pl-16' },
                      ].map((rt) => (
                        <button
                          key={rt.label}
                          type="button"
                          onClick={() => {
                            const fromP = KASHMIR_PLACES.find((p) => p.id === rt.fromId);
                            const toP = KASHMIR_PLACES.find((p) => p.id === rt.toId);
                            if (!fromP || !toP) return;
                            setPickup(fromP);
                            setDropoff(toP);
                            setPickupQuery(fromP.name);
                            setDropoffQuery(toP.name);
                            setCity(fromP.city);
                            setActiveTown(fromP.town);
                            setDropoffTouched(true);
                            setFocusedField(null);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#16A34A] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {rt.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {/* Pickup & Dropoff */}
                  <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
                    {/* Pickup */}
                    <div className="relative">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {serviceType === 'courier' ? 'Parcel Pickup Location' : t('pickupLocation', lang)}
                        </label>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setPinMode(pinMode === 'pickup' ? null : 'pickup')}
                            className={`text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              pinMode === 'pickup'
                                ? 'text-amber-600 dark:text-amber-400 underline'
                                : 'text-slate-600 dark:text-slate-300 hover:text-[#16A34A]'
                            }`}
                          >
                            <MapPin className="w-3 h-3" />
                            <span>{t('pinOnMap', lang)}</span>
                          </button>
                          <button
                            type="button"
                            disabled={locatingGps}
                            onClick={handleUseCurrentLocation}
                            className="text-[11px] font-semibold text-[#16A34A] inline-flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-60"
                          >
                            {locatingGps ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Crosshair className="w-3 h-3" />
                            )}
                            <span>{locatingGps ? 'Locating...' : t('useCurrentLocation', lang)}</span>
                          </button>
                        </div>
                      </div>
                      {gpsStatusMsg && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mb-1">
                          {gpsStatusMsg}
                        </p>
                      )}
                      <div className="relative">
                        <input
                          type="text"
                          value={pickupQuery}
                          onFocus={() => setFocusedField('pickup')}
                          onChange={(e) => {
                            setPickupQuery(e.target.value);
                            setFocusedField('pickup');
                          }}
                          className="w-full h-11 pl-3 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                          placeholder="Search city, school, hospital, hotel, medical or general store..."
                        />
                        {pickupQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setPickupQuery('');
                              setFocusedField('pickup');
                            }}
                            aria-label="Clear pickup search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {focusedField === 'pickup' && (() => {
                        const localMatches = filteredSuggestions(pickupQuery, pickup);
                        const hasLive = liveSearchPlaces.length > 0;
                        return (
                          <div className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 z-30 relative">
                            {localMatches.map((pl) => {
                              const cat = pl.category || 'stop';
                              return (
                                <button
                                  key={pl.id}
                                  type="button"
                                  onClick={() => {
                                    setPickup(pl);
                                    setPickupQuery(pl.name);
                                    setCity(pl.city);
                                    setActiveTown(pl.town);
                                    setFocusPlace(pl);
                                    if (!dropoffTouched && dropoff.town !== pl.town) {
                                      const altStop =
                                        KASHMIR_PLACES.find(
                                          (other) => other.town === pl.town && other.id !== pl.id
                                        ) || pl;
                                      setDropoff(altStop);
                                      setDropoffQuery(altStop.name);
                                    }
                                    setFocusedField(null);
                                  }}
                                  className="w-full text-start px-3 py-2 text-xs hover:bg-green-50 dark:hover:bg-green-950/30 flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">
                                      {lang === 'ur' ? pl.nameUr : pl.name}
                                    </div>
                                    <div className={`text-[10px] font-semibold ${CATEGORY_TEXT_CLASS[cat]}`}>
                                      {CATEGORY_LABEL[cat]} · {pl.area}
                                    </div>
                                  </div>
                                  <span className="text-[11px] text-slate-400 shrink-0">
                                    {pl.town}
                                    {pl.town !== pl.city ? ` · ${pl.city}` : ''}
                                  </span>
                                </button>
                              );
                            })}

                            {isSearchingLive && (
                              <div className="px-3 py-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                                <Loader2 className="w-3 h-3 animate-spin text-[#16A34A]" />
                                <span>Searching Azad Kashmir map...</span>
                              </div>
                            )}

                            {hasLive && (
                              <>
                                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-800/60">
                                  Azad Kashmir Map Results
                                </div>
                                {liveSearchPlaces.map((pl) => {
                                  const cat = pl.category || 'stop';
                                  return (
                                    <button
                                      key={pl.id}
                                      type="button"
                                      onClick={() => {
                                        setPickup(pl);
                                        setPickupQuery(pl.name);
                                        setCity(pl.city);
                                        setActiveTown(pl.town);
                                        setFocusPlace(pl);
                                        setFocusedField(null);
                                      }}
                                      className="w-full text-start px-3 py-2 text-xs hover:bg-green-50 dark:hover:bg-green-950/30 flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-medium truncate">{pl.name}</div>
                                        <div className={`text-[10px] font-semibold ${CATEGORY_TEXT_CLASS[cat]}`}>
                                          AJK Map · {pl.area}
                                        </div>
                                      </div>
                                      <span className="text-[11px] text-slate-400 shrink-0">
                                        {pl.town}
                                        {pl.town !== pl.city ? ` · ${pl.city}` : ''}
                                      </span>
                                    </button>
                                  );
                                })}
                              </>
                            )}

                            {localMatches.length === 0 && !hasLive && !isSearchingLive && (
                              <div className="px-3 py-3 text-xs text-slate-500 text-center">
                                No matching place found — tap &ldquo;{t('pinOnMap', lang)}&rdquo; above to mark it directly on the map!
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Swap + Saved places */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 overflow-x-auto">
                        {passenger.savedPlaces.map((sp) => (
                          <button
                            key={sp.label}
                            type="button"
                            onClick={() => {
                              setDropoff(sp.place);
                              setDropoffQuery(sp.place.name);
                              setCity(sp.place.city);
                              setActiveTown(sp.place.town);
                              setFocusPlace(sp.place);
                              setDropoffTouched(true);
                              setFocusedField(null);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#16A34A] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Bookmark className="w-3 h-3 text-[#16A34A]" />
                            <span>
                              {sp.label}: {sp.place.name}
                            </span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const prevP = pickup;
                          setPickup(dropoff);
                          setDropoff(prevP);
                          setPickupQuery(dropoff.name);
                          setDropoffQuery(prevP.name);
                          setActiveTown(dropoff.town);
                          setCity(dropoff.city);
                          setFocusPlace(dropoff);
                        }}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-500 hover:text-[#16A34A] shrink-0 cursor-pointer"
                        title="Swap pickup and drop-off"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Dropoff */}
                    <div className="relative">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {serviceType === 'courier' ? 'Delivery / Receiver Location' : t('dropoffLocation', lang)}
                        </label>
                        <button
                          type="button"
                          onClick={() => setPinMode(pinMode === 'dropoff' ? null : 'dropoff')}
                          className={`text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            pinMode === 'dropoff'
                              ? 'text-amber-600 dark:text-amber-400 underline'
                              : 'text-slate-600 dark:text-slate-300 hover:text-[#16A34A]'
                          }`}
                        >
                          <MapPin className="w-3 h-3" />
                          <span>{t('pinOnMap', lang)}</span>
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          value={dropoffQuery}
                          onFocus={() => setFocusedField('dropoff')}
                          onChange={(e) => {
                            setDropoffQuery(e.target.value);
                            setFocusedField('dropoff');
                          }}
                          className="w-full h-11 pl-3 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
                          placeholder="Search hotel, medical store, school, college or stop..."
                        />
                        {dropoffQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setDropoffQuery('');
                              setFocusedField('dropoff');
                            }}
                            aria-label="Clear dropoff search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {focusedField === 'dropoff' && (() => {
                        const localMatches = filteredSuggestions(dropoffQuery, dropoff);
                        const hasLive = liveSearchPlaces.length > 0;
                        return (
                          <div className="mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 z-30 relative">
                            {localMatches.map((pl) => {
                              const cat = pl.category || 'stop';
                              return (
                                <button
                                  key={pl.id}
                                  type="button"
                                  onClick={() => {
                                    setDropoff(pl);
                                    setDropoffQuery(pl.name);
                                    setDropoffTouched(true);
                                    setCity(pl.city);
                                    setActiveTown(pl.town);
                                    setFocusPlace(pl);
                                    setFocusedField(null);
                                  }}
                                  className="w-full text-start px-3 py-2 text-xs hover:bg-green-50 dark:hover:bg-green-950/30 flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="font-medium truncate">
                                      {lang === 'ur' ? pl.nameUr : pl.name}
                                    </div>
                                    <div className={`text-[10px] font-semibold ${CATEGORY_TEXT_CLASS[cat]}`}>
                                      {CATEGORY_LABEL[cat]} · {pl.area}
                                    </div>
                                  </div>
                                  <span className="text-[11px] text-slate-400 shrink-0">
                                    {pl.town}
                                    {pl.town !== pl.city ? ` · ${pl.city}` : ''}
                                  </span>
                                </button>
                              );
                            })}

                            {isSearchingLive && (
                              <div className="px-3 py-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                                <Loader2 className="w-3 h-3 animate-spin text-[#16A34A]" />
                                <span>Searching Azad Kashmir map...</span>
                              </div>
                            )}

                            {hasLive && (
                              <>
                                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-slate-800/60">
                                  Azad Kashmir Map Results
                                </div>
                                {liveSearchPlaces.map((pl) => {
                                  const cat = pl.category || 'stop';
                                  return (
                                    <button
                                      key={pl.id}
                                      type="button"
                                      onClick={() => {
                                        setDropoff(pl);
                                        setDropoffQuery(pl.name);
                                        setDropoffTouched(true);
                                        setCity(pl.city);
                                        setActiveTown(pl.town);
                                        setFocusPlace(pl);
                                        setFocusedField(null);
                                      }}
                                      className="w-full text-start px-3 py-2 text-xs hover:bg-green-50 dark:hover:bg-green-950/30 flex items-center justify-between gap-2 cursor-pointer"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-medium truncate">{pl.name}</div>
                                        <div className={`text-[10px] font-semibold ${CATEGORY_TEXT_CLASS[cat]}`}>
                                          AJK Map · {pl.area}
                                        </div>
                                      </div>
                                      <span className="text-[11px] text-slate-400 shrink-0">
                                        {pl.town}
                                        {pl.town !== pl.city ? ` · ${pl.city}` : ''}
                                      </span>
                                    </button>
                                  );
                                })}
                              </>
                            )}

                            {localMatches.length === 0 && !hasLive && !isSearchingLive && (
                              <div className="px-3 py-3 text-xs text-slate-500 text-center">
                                No matching place found — tap &ldquo;{t('pinOnMap', lang)}&rdquo; above to mark it directly on the map!
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{isCrossCityRoute ? 'Road distance (Intercity)' : 'Est. distance'}</span>
                      </span>
                      <span className="font-mono-nums font-semibold text-slate-800 dark:text-slate-200">
                        {distanceKm} km · {formatTravelDuration(distanceKm)}
                      </span>
                    </div>
                  </div>

                  {/* Intercity Options Card (Private Car vs Shared Seat) */}
                  {serviceType === 'intercity' && (
                    <div className="p-3.5 rounded-2xl border border-green-200 dark:border-green-900/70 bg-green-50/40 dark:bg-green-950/20 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#16A34A] inline-flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          <span>City-to-City Booking Type</span>
                        </span>
                        <span className="text-[11px] font-mono-nums text-slate-500">
                          {pickup.town} → {dropoff.town}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setIntercityShareMode('private')}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                            intercityShareMode === 'private'
                              ? 'border-[#16A34A] bg-[#16A34A] text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                          }`}
                        >
                          Private Car
                        </button>
                        <button
                          type="button"
                          onClick={() => setIntercityShareMode('shared')}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                            intercityShareMode === 'shared'
                              ? 'border-[#16A34A] bg-[#16A34A] text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                          }`}
                        >
                          Shared Seat
                        </button>
                      </div>
                      {intercityShareMode === 'shared' && (
                        <div className="flex items-center justify-between text-xs pt-0.5">
                          <span className="text-slate-600 dark:text-slate-300 font-medium">
                            Seats needed:
                          </span>
                          <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setIntercitySeats(n)}
                                className={`w-7 h-7 rounded-lg border text-xs font-mono-nums font-bold cursor-pointer ${
                                  intercitySeats === n
                                    ? 'border-[#16A34A] bg-[#16A34A] text-white'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Courier Parcel Details Card (when Courier service selected) */}
                  {serviceType === 'courier' && (
                    <div className="p-3.5 rounded-2xl border border-green-200 dark:border-green-900/70 bg-green-50/40 dark:bg-green-950/20 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#16A34A] inline-flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5" />
                          <span>{t('parcelDetails', lang)}</span>
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fragileParcel}
                            onChange={(e) => setFragileParcel(e.target.checked)}
                            className="accent-[#16A34A]"
                          />
                          <span>Fragile</span>
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {['Documents', 'Medicine', 'Grocery / Store', 'Food', 'Box / Gift'].map(
                          (item) => (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setParcelType(item)}
                              className={`px-2 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                                parcelType === item
                                  ? 'border-[#16A34A] bg-white dark:bg-slate-900 text-[#16A34A]'
                                  : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {item}
                            </button>
                          )
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {(['Small', 'Medium', 'Large'] as const).map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => setPackageSize(sz)}
                            className={`py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              packageSize === sz
                                ? 'border-[#16A34A] bg-[#16A34A] text-white'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder="Receiver Name"
                          className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          type="tel"
                          value={recipientPhone}
                          onChange={(e) => setRecipientPhone(e.target.value)}
                          placeholder="Receiver 03xx-..."
                          className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-nums"
                        />
                      </div>
                    </div>
                  )}

                  {/* Ride Type Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t('chooseRideType', lang)}
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['bike', 'rickshaw', 'car', 'ac_car'] as VehicleType[]).map((vt) => {
                        const cfg = state.pricing.vehicles[vt];
                        const approx = computeSuggestedFare(distanceKm, vt, state.pricing);
                        const selected = vehicleType === vt;
                        return (
                          <button
                            key={vt}
                            type="button"
                            disabled={!cfg.enabled}
                            onClick={() => setVehicleType(vt)}
                            className={`p-2 sm:p-2.5 rounded-xl border text-center transition-colors flex flex-col items-center gap-1 cursor-pointer ${
                              !cfg.enabled
                                ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-800'
                                : selected
                                ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                            }`}
                          >
                            <VehicleIcon type={vt} className="w-5 h-5 shrink-0" />
                            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              {vehicleLabel(vt, lang)}
                            </span>
                            <span className="text-[10px] font-mono-nums text-slate-500 dark:text-slate-400">
                              ~Rs.{approx}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fare Offer */}
                  <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {t('yourFareOffer', lang)}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono-nums">
                        {t('suggestedFare', lang)}: {formatPKR(suggestedFare)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={offeredFare <= minAllowedFare}
                        onClick={() => {
                          const step = suggestedFare >= 1000 ? 100 : 20;
                          setOfferedFare((f) => Math.max(minAllowedFare, f - step));
                        }}
                        className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Decrease fare"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <div className="flex-1 relative">
                        <span className="absolute left-3 top-3 text-xs font-semibold text-slate-400">
                          Rs.
                        </span>
                        <input
                          type="number"
                          value={offeredFare || ''}
                          min={minAllowedFare}
                          max={maxAllowedFare}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setOfferedFare(raw === '' ? 0 : Math.round(Number(raw)));
                          }}
                          onBlur={() => {
                            setOfferedFare((f) =>
                              !Number.isFinite(f) || f < minAllowedFare
                                ? minAllowedFare
                                : f > maxAllowedFare
                                ? maxAllowedFare
                                : f
                            );
                          }}
                          className={`w-full h-12 pl-9 pr-3 rounded-xl border bg-white dark:bg-slate-950 text-center text-lg font-bold font-mono-nums focus:outline-none focus:ring-2 ${
                            isFareInvalid
                              ? 'border-red-500 text-red-600 focus:ring-red-400'
                              : 'border-slate-200 dark:border-slate-700 focus:ring-[#16A34A]'
                          }`}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={offeredFare >= maxAllowedFare}
                        onClick={() => {
                          const step = suggestedFare >= 1000 ? 100 : 20;
                          setOfferedFare((f) => Math.min(maxAllowedFare, f + step));
                        }}
                        className="w-12 h-12 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Increase fare"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    {isFareTooLow ? (
                      <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 text-center font-mono-nums">
                        {lang === 'ur'
                          ? `کم از کم کرایہ ${formatPKR(minAllowedFare)} ہے، اس سے کم نہیں لکھ سکتے`
                          : `Minimum fare is ${formatPKR(minAllowedFare)} — you cannot offer less`}
                      </p>
                    ) : isFareTooHigh ? (
                      <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 text-center font-mono-nums">
                        {lang === 'ur'
                          ? `زیادہ سے زیادہ کرایہ ${formatPKR(maxAllowedFare)} ہے`
                          : `Maximum allowed fare is ${formatPKR(maxAllowedFare)}`}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 text-center font-mono-nums">
                        Allowed range: {formatPKR(minAllowedFare)} – {formatPKR(maxAllowedFare)}
                      </p>
                    )}

                    {/* Promo Code */}
                    <div className="flex items-center gap-2 pt-1">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value)}
                          placeholder="Promo code (e.g. KASHMIR20)"
                          className="w-full h-9 pl-8 pr-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs uppercase"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#16A34A] cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                    {appliedPromoMsg && (
                      <p className="text-[11px] text-[#16A34A] font-medium">{appliedPromoMsg}</p>
                    )}

                    {/* Payment Method */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[11px] font-medium text-slate-500">
                        {t('paymentMethod', lang)}
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setPaymentMethod('cash')}
                          className={`py-2 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                            paymentMethod === 'cash'
                              ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>{t('cashOnly', lang)}</span>
                        </button>
                        <button
                          type="button"
                          disabled
                          className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-800 opacity-55 text-center cursor-not-allowed"
                        >
                          <div className="text-[11px] font-semibold">JazzCash</div>
                          <div className="text-[9px] text-slate-500">{t('comingSoon', lang)}</div>
                        </button>
                        <button
                          type="button"
                          disabled
                          className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-800 opacity-55 text-center cursor-not-allowed"
                        >
                          <div className="text-[11px] font-semibold">Easypaisa</div>
                          <div className="text-[9px] text-slate-500">{t('comingSoon', lang)}</div>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Smart Booking Options: Schedule, Round-Trip, Family Member */}
                  <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                      <span>{lang === 'ur' ? 'سمارٹ بکنگ آپشنز' : 'Smart Booking Options'}</span>
                      <span className="text-[#16A34A] font-bold">
                        {lang === 'ur' ? 'اندازاً آمد: ~4 منٹ' : 'Est. arrival: ~4 min'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsScheduled((v) => !v)}
                        className={`h-8 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          isScheduled
                            ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {lang === 'ur' ? 'شیڈول' : 'Schedule'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRoundTrip((v) => !v)}
                        className={`h-8 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          isRoundTrip
                            ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {lang === 'ur' ? 'آنا جانا' : 'Round-Trip'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookForFamily((v) => !v)}
                        className={`h-8 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          bookForFamily
                            ? 'border-[#16A34A] bg-green-50 dark:bg-green-950/40 text-[#16A34A]'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {lang === 'ur' ? 'فیملی ممبر' : 'For Family'}
                      </button>
                    </div>
                    {isScheduled && (
                      <input
                        type="datetime-local"
                        value={scheduledAt}
                        onChange={(e) => setScheduledAt(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    )}
                    {bookForFamily && (
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={familyName}
                          onChange={(e) => setFamilyName(e.target.value)}
                          placeholder={lang === 'ur' ? 'رشتہ دار کا نام' : 'Passenger Name'}
                          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          type="tel"
                          value={familyPhone}
                          onChange={(e) => setFamilyPhone(e.target.value)}
                          placeholder={lang === 'ur' ? 'فون نمبر' : 'Phone Number'}
                          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-nums"
                        />
                      </div>
                    )}
                  </div>

                  {/* Primary Find Drivers / Intercity / Courier Button */}
                  <button
                    type="button"
                    disabled={isFareInvalid}
                    onClick={handleRequestRide}
                    className="w-full min-h-[48px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {serviceType === 'courier'
                      ? t('findCouriers', lang)
                      : serviceType === 'intercity'
                      ? t('findIntercity', lang)
                      : t('findDrivers', lang)}{' '}
                    · {formatPKR(Math.max(minAllowedFare, offeredFare || 0))}
                  </button>
                </div>
              )}

              {/* STATE 2: Searching & Driver Offers */}
              {activeRide && activeRide.status === 'searching' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl border border-green-200 dark:border-green-900 bg-green-50/70 dark:bg-green-950/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#16A34A] inline-flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-ping" />
                        <span>
                          {activeRide.serviceType === 'courier'
                            ? `Courier (${activeRide.courierDetails?.parcelType || 'Parcel'}) · `
                            : activeRide.serviceType === 'intercity'
                            ? `City-to-City (${activeRide.intercityDetails?.rideShareMode === 'shared' ? `${activeRide.intercityDetails.seats} seat` : 'Private'}) · `
                            : ''}
                          {t('searchingDrivers', lang)}
                        </span>
                      </span>
                      <span className="text-xs font-mono-nums font-bold">
                        {formatPKR(activeRide.offeredFare)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {activeRide.pickup.name} → {activeRide.dropoff.name} · {activeRide.distanceKm} km
                    </p>

                    {/* Raise fare */}
                    {(() => {
                      const trimmedRaise = raiseFareInput.trim();
                      const raiseVal = Number(trimmedRaise);
                      const isRaiseTooLow =
                        trimmedRaise !== '' &&
                        (!Number.isFinite(raiseVal) || raiseVal <= activeRide.offeredFare);
                      return (
                        <div className="space-y-2 pt-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={activeRide.offeredFare + 10}
                              value={raiseFareInput}
                              onChange={(e) => setRaiseFareInput(e.target.value)}
                              placeholder={`Raise (>${activeRide.offeredFare})`}
                              className={`flex-1 h-9 px-3 rounded-lg border bg-white dark:bg-slate-900 text-xs font-mono-nums ${
                                isRaiseTooLow
                                  ? 'border-red-500 text-red-600'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            />
                            <button
                              type="button"
                              disabled={isRaiseTooLow}
                              onClick={() => {
                                const next =
                                  trimmedRaise !== '' && Number(trimmedRaise) > activeRide.offeredFare
                                    ? Math.round(Number(trimmedRaise))
                                    : activeRide.offeredFare + 50;
                                raiseFareOffer(setState, activeRide.id, next);
                                setRaiseFareInput('');
                              }}
                              className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {t('raiseFare', lang)}
                            </button>
                          </div>
                          {isRaiseTooLow && (
                            <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
                              {lang === 'ur'
                                ? `کرایہ ${formatPKR(activeRide.offeredFare)} سے زیادہ لکھیں`
                                : `Enter a fare higher than ${formatPKR(activeRide.offeredFare)}`}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowCancelModal(true)}
                            className="w-full min-h-[42px] rounded-xl border border-red-300 dark:border-red-900 bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            {t('cancelRide', lang)}
                          </button>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Driver Offers List */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {t('driverOffers', lang)} ({activeRide.offers.filter((o) => o.status === 'pending').length})
                      </h3>
                    </div>

                    {activeRide.offers.filter((o) => o.status === 'pending').length === 0 ? (
                      <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 space-y-1">
                        <p>
                          Live request sent to online Safar-e-Kashmir drivers in {activeRide.city}. Waiting for offers...
                        </p>
                        <p className="text-[11px] font-medium text-[#16A34A]">
                          {state.drivers.filter((d) => d.status === 'Approved' && d.isOnline).length} online driver(s) active across AJK
                        </p>
                      </div>
                    ) : (
                      activeRide.offers
                        .filter((o) => o.status === 'pending')
                        .map((offer) => (
                          <div
                            key={offer.id}
                            className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <Avatar src={offer.driverPhoto} name={offer.driverName} size="md" />
                                <div className="min-w-0">
                                  <div className="text-sm font-bold truncate">
                                    {offer.driverName}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {offer.vehicleModel} · {offer.plateNumber}
                                  </div>
                                  <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                    <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold">
                                      <Star className="w-3 h-3 fill-amber-500" />
                                      {offer.driverRating}
                                    </span>
                                    <span>·</span>
                                    <span>{offer.driverTrips} trips</span>
                                    <span>·</span>
                                    <span>{offer.etaMinutes} min</span>
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-lg font-extrabold font-mono-nums text-[#16A34A]">
                                  {formatPKR(offer.offeredFare)}
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => declineOffer(setState, activeRide.id, offer.id)}
                                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {t('decline', lang)}
                              </button>
                              <button
                                type="button"
                                onClick={() => acceptOffer(setState, activeRide.id, offer.id)}
                                className="min-h-[42px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold cursor-pointer"
                              >
                                {t('accept', lang)}
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}

              {/* STATE 3: Ride in Progress */}
              {activeRide &&
                ['driver_arriving', 'driver_arrived', 'in_progress'].includes(activeRide.status) && (
                  <div className="space-y-4">
                    {/* Status Stepper */}
                    <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#16A34A]">
                          {activeRide.status === 'driver_arriving'
                            ? 'Driver is arriving'
                            : activeRide.status === 'driver_arrived'
                            ? 'Driver has arrived at pickup'
                            : 'Ride in progress'}
                        </span>
                        <span className="text-xs font-mono-nums font-bold">
                          {formatPKR(activeRide.finalFare)}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { key: 'driver_arriving', label: 'Arriving' },
                          { key: 'driver_arrived', label: 'Arrived' },
                          { key: 'in_progress', label: 'Started' },
                          { key: 'completed', label: 'Done' },
                        ].map((step, i) => {
                          const order = ['driver_arriving', 'driver_arrived', 'in_progress', 'completed'];
                          const currentIdx = order.indexOf(activeRide.status);
                          const active = i <= currentIdx;
                          return (
                            <div key={step.key} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full ${
                                  active ? 'bg-[#16A34A]' : 'bg-slate-200 dark:bg-slate-800'
                                }`}
                              />
                              <div
                                className={`text-[10px] text-center font-medium ${
                                  active ? 'text-[#16A34A]' : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Driver Details Card */}
                    <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={activeRide.driverPhoto}
                            name={activeRide.driverName || 'Driver'}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">
                              {activeRide.driverName}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {activeRide.vehicleModel} ·{' '}
                              <span className="font-mono-nums font-semibold text-slate-700 dark:text-slate-300">
                                {activeRide.plateNumber}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-amber-500 shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-500" />
                          <span>{activeRide.driverRating || 4.8}</span>
                        </div>
                      </div>

                      {/* Unique 4-digit Ride OTP for Driver Verification */}
                      {activeRide.rideOtp && ['driver_arriving', 'driver_arrived'].includes(activeRide.status) && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#0B3B24] dark:text-emerald-200">
                            {lang === 'ur'
                              ? 'سفر شروع کرنے کے لیے ڈرائیور کو یہ OTP بتائیں:'
                              : 'Share OTP with driver to start ride:'}
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-[#0B3B24] text-white text-sm font-extrabold font-mono-nums tracking-widest">
                            {activeRide.rideOtp}
                          </span>
                        </div>
                      )}

                      {/* Call, Chat, Share, SOS */}
                      <div className="grid grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCallOverlay(true)}
                          className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Phone className="w-4 h-4 text-[#16A34A]" />
                          <span>{t('call', lang)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowChat(true)}
                          className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 relative cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4 text-[#16A34A]" />
                          <span>
                            {t('chat', lang)} ({activeRide.chatMessages.length})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleShareTrip}
                          className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                          <span>{t('shareTrip', lang)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowSosModal(true)}
                          className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold shadow-sm cursor-pointer"
                        >
                          <ShieldAlert className="w-4 h-4" />
                          <span>SOS / 15</span>
                        </button>
                      </div>

                      {shareToast && (
                        <div className="p-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] text-center">
                          {shareToast}
                        </div>
                      )}
                      {sosToast && (
                        <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-200 text-xs font-semibold flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>{sosToast}</span>
                        </div>
                      )}
                    </div>

                    {/* Cancel Ride */}
                    <button
                      type="button"
                      onClick={() => setShowCancelModal(true)}
                      className="w-full min-h-[44px] rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      {t('cancelRide', lang)}
                    </button>
                  </div>
                )}

              {/* STATE 4: Ride Completed */}
              {activeRide && activeRide.status === 'completed' && (
                <div className="p-4 rounded-2xl border border-green-200 dark:border-green-900 bg-green-50/40 dark:bg-green-950/20 space-y-4">
                  <div className="text-center space-y-1">
                    <CheckCircle2 className="w-10 h-10 text-[#16A34A] mx-auto" />
                    <h3 className="text-lg font-bold">{t('rideComplete', lang)}</h3>
                    <p className="text-2xl font-extrabold font-mono-nums text-[#16A34A]">
                      {formatPKR(activeRide.finalFare)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {activeRide.pickup.name} → {activeRide.dropoff.name}
                    </p>
                  </div>

                  <div className="space-y-2 text-center">
                    <label className="text-xs font-semibold">{t('rateDriver', lang)}</label>
                    <div className="flex items-center justify-center gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingStars(star)}
                          className="p-1.5 cursor-pointer"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-7 h-7 ${
                              star <= ratingStars
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-center gap-1.5">
                    {['Polite driver', 'Clean vehicle', 'Safe driving', 'On time'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setRatingComment((prev) => (prev ? `${prev}, ${tag}` : tag))
                        }
                        className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium hover:border-[#16A34A] cursor-pointer"
                      >
                        + {tag}
                      </button>
                    ))}
                  </div>

                  <textarea
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder={
                      lang === 'ur'
                        ? 'ڈرائیور کے بارے میں اپنا تبصرہ لکھیں (اختیاری)...'
                        : 'Add a comment about your driver (optional)...'
                    }
                    rows={2}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        rateRide(setState, activeRide.id, ratingStars, ratingComment);
                        setActiveRideId(null);
                      }}
                      className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white font-bold text-sm cursor-pointer"
                    >
                      {t('submitFeedback', lang)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSupportRideId(activeRide.id);
                        setSupportSubject(`Issue on Ride ${activeRide.id}`);
                        setActiveRideId(null);
                        setTab('support');
                      }}
                      className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      {t('reportProblem', lang)}
                    </button>
                  </div>
                </div>
              )}

              {/* Cancelled state reset */}
              {activeRide && activeRide.status === 'cancelled' && (
                <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50/40 dark:bg-red-950/20 text-center space-y-3">
                  <p className="text-sm font-bold text-red-600">Ride Cancelled</p>
                  <p className="text-xs text-slate-500">{activeRide.cancelReason}</p>
                  <button
                    type="button"
                    onClick={() => setActiveRideId(null)}
                    className="px-5 py-2.5 rounded-xl bg-[#16A34A] text-white text-xs font-bold cursor-pointer"
                  >
                    Book Another Ride
                  </button>
                </div>
              )}
            </>
          )}

          {/* TAB 2: History */}
          {tab === 'history' && (
            <div className="space-y-3">
              <h2 className="text-base font-bold">{t('history', lang)}</h2>
              {passengerRides.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  No rides yet. Request your first ride on Home!
                </div>
              ) : (
                passengerRides.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedHistoryRide(r)}
                    className="w-full text-start p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#16A34A] space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono-nums font-bold text-slate-500">
                        {r.id} · {vehicleLabel(r.vehicleType, lang)}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          r.status === 'completed'
                            ? 'text-[#16A34A]'
                            : r.status === 'cancelled'
                            ? 'text-red-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {r.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-sm font-semibold">
                      {r.pickup.name} → {r.dropoff.name}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{formatShortDateTime(r.createdAt)}</span>
                      <span className="font-mono-nums font-bold text-slate-900 dark:text-white">
                        {formatPKR(r.finalFare)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {/* TAB 3: Support */}
          {tab === 'support' && (
            <div className="space-y-4">
              <h2 className="text-base font-bold">{t('submitTicket', lang)}</h2>
              <form
                onSubmit={handleSubmitTicket}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <input
                  type="text"
                  value={supportRideId}
                  onChange={(e) => setSupportRideId(e.target.value)}
                  placeholder="Ride ID (optional, e.g. KG-1080)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <input
                  type="text"
                  value={supportSubject}
                  onChange={(e) => setSupportSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  required
                />
                <textarea
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  placeholder="Describe your issue or complaint..."
                  rows={3}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  required
                />
                {supportSuccess && (
                  <p className="text-xs font-semibold text-[#16A34A]">{supportSuccess}</p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-bold cursor-pointer"
                >
                  {t('send', lang)}
                </button>
              </form>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-500">Your Support Tickets</h3>
                {passengerTickets.length === 0 ? (
                  <p className="text-xs text-slate-400">No tickets submitted yet.</p>
                ) : (
                  passengerTickets.map((tk) => (
                    <div
                      key={tk.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{tk.subject}</span>
                        <span className="font-semibold text-[#16A34A]">{tk.status}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">{tk.message}</p>
                      {tk.adminReply && (
                        <div className="mt-2 p-2 rounded-lg bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-200">
                          <strong>Admin Reply:</strong> {tk.adminReply}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Profile */}
          {tab === 'profile' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <Avatar name={passenger.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    {editingProfile ? (
                      <div className="space-y-2">
                        <input
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          placeholder="Full Name"
                          className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-950"
                        />
                        <PhoneOtpVerifier
                          phone={profilePhone}
                          onPhoneChange={(val) => {
                            setProfilePhone(val);
                            setProfilePhoneVerified(false);
                          }}
                          verifiedPhone={passenger.phoneVerified ? passenger.phone : firebaseUser?.phoneNumber || undefined}
                          isVerified={Boolean(
                            profilePhoneVerified ||
                              (passenger.phoneVerified && profilePhone === passenger.phone)
                          )}
                          lang={lang}
                          placeholder="Phone (03xx-xxxxxxx)"
                          onVerified={(formatted) => {
                            setProfilePhone(formatted);
                            setProfilePhoneVerified(true);
                            updatePassengerProfile(setState, passenger.id, {
                              name: profileName || passenger.name,
                              phone: formatted,
                              city: profileCity,
                              phoneVerified: true,
                            });
                          }}
                        />
                        <div className="flex items-center gap-1.5">
                          <select
                            value={profileCity}
                            onChange={(e) => setProfileCity(e.target.value as CityName)}
                            className="flex-1 h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs bg-white dark:bg-slate-950"
                          >
                            {CITIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const phoneUnchangedAndVerified =
                                Boolean(passenger.phoneVerified || firebaseUser?.phoneNumber) &&
                                profilePhone.trim() === passenger.phone.trim();
                              updatePassengerProfile(setState, passenger.id, {
                                name: profileName,
                                phone: profilePhone,
                                city: profileCity,
                                phoneVerified: profilePhoneVerified || phoneUnchangedAndVerified,
                              });
                              setEditingProfile(false);
                            }}
                            className="h-8 px-3 rounded-lg bg-[#16A34A] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h2 className="text-base font-bold truncate">{passenger.name}</h2>
                        <p className="text-xs text-slate-500 font-mono-nums flex flex-wrap items-center gap-1.5">
                          <span>{passenger.phone || 'Add phone number in Edit'} · {passenger.city}</span>
                          {passenger.phoneVerified || firebaseUser?.phoneNumber ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-[#16A34A]">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              OTP Verified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setProfileName(passenger.name);
                                setProfilePhone(
                                  passenger.phone === '0300-6200000' ? '' : passenger.phone
                                );
                                setProfileCity(passenger.city);
                                setProfilePhoneVerified(false);
                                setEditingProfile(true);
                              }}
                              className="text-[11px] font-sans font-semibold text-amber-600 hover:underline cursor-pointer"
                            >
                              Verify OTP →
                            </button>
                          )}
                        </p>
                        <p className="text-xs text-amber-500 font-semibold mt-0.5">
                          ★ {passenger.rating} · {passenger.totalRides} rides
                        </p>
                      </>
                    )}
                  </div>
                </div>
                {!editingProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileName(passenger.name);
                      setProfilePhone(passenger.phone);
                      setProfileCity(passenger.city);
                      setProfilePhoneVerified(
                        Boolean(passenger.phoneVerified || firebaseUser?.phoneNumber)
                      );
                      setEditingProfile(true);
                    }}
                    className="text-xs font-semibold text-[#16A34A] cursor-pointer shrink-0"
                  >
                    Edit
                  </button>
                )}
              </div>

              {/* Saved Places */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-500">{t('savedPlaces', lang)}</h3>
                {passenger.savedPlaces.map((sp) => (
                  <div key={sp.label} className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{sp.label}</span>
                    <select
                      value={sp.place.id}
                      onChange={(e) => {
                        const chosen = KASHMIR_PLACES.find((p) => p.id === e.target.value);
                        if (!chosen) return;
                        setState((prev) => ({
                          ...prev,
                          passengers: prev.passengers.map((p) =>
                            p.id === passenger.id
                              ? {
                                  ...p,
                                  savedPlaces: p.savedPlaces.map((item) =>
                                    item.label === sp.label ? { ...item, place: chosen } : item
                                  ),
                                }
                              : p
                          ),
                        }));
                      }}
                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      {KASHMIR_PLACES.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name} ({pl.town}{pl.town !== pl.city ? `, ${pl.city}` : ''})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {/* Preferences */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="w-full min-h-[44px] flex items-center justify-between text-sm font-medium cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#16A34A]" />
                    <span>{t('language', lang)}</span>
                  </span>
                  <span className="text-xs font-bold text-[#16A34A]">
                    {lang === 'en' ? 'English → اردو' : 'اردو → English'}
                  </span>
                </button>
                <div className="border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="w-full min-h-[44px] flex items-center justify-between text-sm font-medium cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    {session.darkMode ? (
                      <Sun className="w-4 h-4 text-[#16A34A]" />
                    ) : (
                      <Moon className="w-4 h-4 text-[#16A34A]" />
                    )}
                    <span>{session.darkMode ? t('lightMode', lang) : t('darkMode', lang)}</span>
                  </span>
                  <span className="text-xs text-slate-500">
                    {session.darkMode ? 'On' : 'Off'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => switchRole('driver')}
                  className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#16A34A] cursor-pointer"
                >
                  Switch to Driver
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void signOutCloud();
                  }}
                  className="min-h-[44px] rounded-xl border border-red-200 dark:border-red-900 text-red-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('logout', lang)}</span>
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Tab Bar */}
        <nav className="min-h-16 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid grid-cols-4 items-center shrink-0 z-20">
          {(
            [
              { id: 'home', label: t('home', lang), icon: Home },
              { id: 'history', label: t('history', lang), icon: History },
              { id: 'support', label: t('support', lang), icon: HelpCircle },
              { id: 'profile', label: t('profile', lang), icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active ? 'text-[#16A34A]' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Chat Drawer */}
        {showChat && activeRide && (
          <div className="absolute inset-0 z-40 bg-black/40 backdrop-blur-xs flex flex-col justify-end">
            <div className="bg-white dark:bg-slate-900 rounded-t-3xl h-[75%] flex flex-col border-t border-slate-200 dark:border-slate-800">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold">Chat with {activeRide.driverName}</h4>
                  <p className="text-[11px] text-slate-500">{activeRide.plateNumber}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChat(false)}
                  className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {activeRide.chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center pt-6">
                    Send a message to coordinate your pickup spot.
                  </p>
                ) : (
                  activeRide.chatMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[80%] p-2.5 rounded-2xl text-xs ${
                        m.senderRole === 'passenger'
                          ? 'ml-auto bg-[#16A34A] text-white rounded-br-xs'
                          : 'mr-auto bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-xs'
                      }`}
                    >
                      <p>{m.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={handleSendChat}
                className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
                <button
                  type="submit"
                  className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Contact Driver Sheet */}
        {showCallOverlay && activeRide && (
          <div className="absolute inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
            <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 text-center">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#16A34A]">Contact Driver</span>
                <button
                  type="button"
                  onClick={() => setShowCallOverlay(false)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <Avatar src={activeRide.driverPhoto} name={activeRide.driverName || 'Driver'} size="lg" className="mx-auto" />
              <div>
                <h3 className="text-base font-bold">{activeRide.driverName}</h3>
                <p className="text-xs text-slate-500">
                  {activeRide.vehicleModel} · {activeRide.plateNumber}
                </p>
              </div>
              {activeRide.driverPhone ? (
                <a
                  href={`tel:${activeRide.driverPhone.replace(/[^+\d]/g, '')}`}
                  className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call {activeRide.driverPhone}</span>
                </a>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Direct phone number is kept private. Use In-App Chat to coordinate with your driver.
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowCallOverlay(false);
                  setShowChat(true);
                }}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-[#16A34A] cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#16A34A]" />
                <span>Message Driver in Chat</span>
              </button>
            </div>
          </div>
        )}

        {/* Cancel Reason Modal */}
        {showCancelModal && activeRide && (
          <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-4">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4 border border-slate-200 dark:border-slate-800 shadow-2xl">
              <h4 className="text-base font-bold">
                {lang === 'ur' ? 'سواری منسوخ کریں؟' : 'Cancel Ride?'}
              </h4>
              <div className="space-y-2">
                {[
                  { value: 'Driver took too long', ur: 'ڈرائیور زیادہ دیر لگا رہا ہے' },
                  { value: 'Changed my plans', ur: 'میرا پلان بدل گیا ہے' },
                  { value: 'Driver asked for extra fare', ur: 'ڈرائیور زیادہ کرایہ مانگ رہا ہے' },
                  { value: 'Booked by mistake', ur: 'غلطی سے بک ہو گئی' },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="cancelReason"
                      checked={cancelReason === opt.value}
                      onChange={() => setCancelReason(opt.value)}
                    />
                    <span>{lang === 'ur' ? opt.ur : opt.value}</span>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ur' ? 'نہیں، جاری رکھیں' : 'Keep Ride'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cancelRide(setState, activeRide.id, cancelReason, 'passenger', passenger.name);
                    setShowCancelModal(false);
                    setActiveRideId(null);
                  }}
                  className="min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                >
                  {lang === 'ur' ? 'منسوخی پکی کریں' : 'Confirm Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Ride History Detail Modal */}
        {selectedHistoryRide && (
          <div className="absolute inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
            <div className="w-full bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-3 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold font-mono-nums">{selectedHistoryRide.id}</h4>
                <button
                  type="button"
                  onClick={() => setSelectedHistoryRide(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs space-y-1.5">
                <p>
                  <strong>Route:</strong> {selectedHistoryRide.pickup.name} →{' '}
                  {selectedHistoryRide.dropoff.name} ({selectedHistoryRide.distanceKm} km)
                </p>
                <p>
                  <strong>Driver:</strong> {selectedHistoryRide.driverName || 'Unassigned'} (
                  {selectedHistoryRide.plateNumber || '-'})
                </p>
                <p>
                  <strong>Fare:</strong> {formatPKR(selectedHistoryRide.finalFare)} (
                  {selectedHistoryRide.paymentMethod.toUpperCase()})
                </p>
                <p>
                  <strong>Status:</strong> {selectedHistoryRide.status}
                </p>
                {selectedHistoryRide.passengerComment && (
                  <p>
                    <strong>Your review:</strong> “{selectedHistoryRide.passengerComment}”
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSupportRideId(selectedHistoryRide.id);
                  setSupportSubject(`Help with Ride ${selectedHistoryRide.id}`);
                  setSelectedHistoryRide(null);
                  setTab('support');
                }}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#16A34A] cursor-pointer"
              >
                {t('reportProblem', lang)}
              </button>
            </div>
          </div>
        )}
        {/* Emergency SOS Modal with direct Police 15 call */}
        <EmergencySosModal
          open={showSosModal}
          ride={activeRide ?? null}
          lang={lang}
          role="passenger"
          onSendAdminAlert={handleTriggerSOS}
          onShareLocation={handleShareTrip}
          onClose={() => setShowSosModal(false)}
        />
      </div>
    </div>
  );
};
