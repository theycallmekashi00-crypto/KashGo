import React from 'react';
import { KashGoState, playSOSChime } from '../store/KashGoContext';
import {
  ActivityLogEntry,
  Announcement,
  CityName,
  Driver,
  Passenger,
  PaymentMethod,
  Place,
  PricingSettings,
  PromoCode,
  Ride,
  RideOffer,
  RideStatus,
  SOSAlert,
  SupportTicket,
  VehicleType,
  WalletTransaction,
} from '../types';
import { AJK_ROAD_NODES, calculateDistanceKm } from '../utils/helpers';
import { computeSuggestedFare, DRIVER_AVATARS } from '../data/mockData';
import { auth } from '../firebase';
import {
  isLiveCloudUser,
  syncAcceptOfferToCloud,
  syncAdminDriverStatusToCloud,
  syncAdminPassengerStatusToCloud,
  syncAdminSettlePayoutToCloud,
  syncAnnouncementToCloud,
  syncCancelRideToCloud,
  syncChatMessageToCloud,
  syncCreateRideToCloud,
  syncDeclineOfferToCloud,
  syncDirectAcceptRideToCloud,
  syncDriverOnlineToCloud,
  syncDriverRegistrationToCloud,
  syncDriverWalletTopupToCloud,
  syncHandleSOSToCloud,
  syncPricingConfigToCloud,
  syncPromoToCloud,
  syncRaiseFareToCloud,
  syncRateRideToCloud,
  syncReplyTicketToCloud,
  syncRideStatusToCloud,
  syncSOSToCloud,
  syncSubmitOfferToCloud,
  syncTicketToCloud,
  syncUpdateDriverPositionToCloud,
  syncUpdatePassengerProfileToCloud,
  syncVerifyDriverPhoneToCloud,
} from './firebaseSync';

type CloudErrorListener = (message: string) => void;
const cloudErrorListeners = new Set<CloudErrorListener>();

export function subscribeCloudSyncErrors(listener: CloudErrorListener): () => void {
  cloudErrorListeners.add(listener);
  return () => {
    cloudErrorListeners.delete(listener);
  };
}

function extractReadableCloudError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    if (parsed?.error) {
      if (parsed.error.toLowerCase().includes('permission')) {
        return `Database permission denied (${parsed.path || 'sync'}). Please check your sign-in or approval status.`;
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return raw || 'Cloud sync failed. Please check your connection and try again.';
}

const pendingCloudTasks = new Map<string, number>();
function scheduleCloudSync(key: string, task: () => Promise<void>): void {
  if (!isLiveCloudUser()) return;
  const existing = pendingCloudTasks.get(key);
  if (existing) window.clearTimeout(existing);
  const timer = window.setTimeout(() => {
    pendingCloudTasks.delete(key);
    void task().catch((err) => {
      const msg = extractReadableCloudError(err);
      cloudErrorListeners.forEach((fn) => fn(msg));
    });
  }, 30);
  pendingCloudTasks.set(key, timer);
}

/**
 * KashGo Service Layer (/services/api.ts)
 * -----------------------------------------------------------------------------
 * Operates optimistically against shared React state AND syncs to Firebase
 * Firestore in real time whenever signed in with Google Auth.
 */

type SetKashGoState = React.Dispatch<React.SetStateAction<KashGoState>>;

function makeLog(
  category: ActivityLogEntry['category'],
  actor: string,
  action: string
): ActivityLogEntry {
  return {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    category,
    actor,
    action,
    timestamp: new Date().toISOString(),
  };
}

export function isDriverInOnboardingOffer(joinedAt?: string, offerDays = 30): boolean {
  if (!joinedAt || offerDays <= 0) return false;
  const joinedMs = Date.parse(joinedAt);
  if (!Number.isFinite(joinedMs)) return false;
  const ageDays = (Date.now() - joinedMs) / (1000 * 60 * 60 * 24);
  return ageDays >= 0 && ageDays < offerDays;
}

export function computeTieredCommission(
  finalFare: number,
  pricing: PricingSettings,
  driverJoinedAt?: string
): { rate: number; amount: number; tierLabel: string; isOnboarding: boolean } {
  const offerDays = pricing.onboardingZeroCommissionDays ?? 30;
  const standardPct = pricing.commissionPercent ?? 5;
  const premiumPct = pricing.premiumCommissionPercent ?? 10;
  const threshold = pricing.premiumThresholdPkr ?? 1000;

  if (isDriverInOnboardingOffer(driverJoinedAt, offerDays)) {
    return {
      rate: 0,
      amount: 0,
      tierLabel: `0% Onboarding (First ${offerDays} Days)`,
      isOnboarding: true,
    };
  }
  if (finalFare > threshold) {
    return {
      rate: premiumPct,
      amount: Math.round((finalFare * premiumPct) / 100),
      tierLabel: `${premiumPct}% Premium (> Rs. ${threshold.toLocaleString()})`,
      isOnboarding: false,
    };
  }
  return {
    rate: standardPct,
    amount: Math.round((finalFare * standardPct) / 100),
    tierLabel: `${standardPct}% Standard (≤ Rs. ${threshold.toLocaleString()})`,
    isOnboarding: false,
  };
}

function generateRideOtp(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export interface CreateRideInput {
  passenger: Passenger;
  pickup: Place;
  dropoff: Place;
  vehicleType: VehicleType;
  offeredFare: number;
  paymentMethod: PaymentMethod;
  promoCode?: string;
  serviceType?: 'ride' | 'intercity' | 'courier';
  courierDetails?: Ride['courierDetails'];
  intercityDetails?: Ride['intercityDetails'];
  scheduledAt?: string;
  isRoundTrip?: boolean;
  bookedForName?: string;
  bookedForPhone?: string;
}

export function createRideRequest(
  setState: SetKashGoState,
  input: CreateRideInput
): string {
  const isCourier = input.serviceType === 'courier';
  const isIntercity = input.serviceType === 'intercity';
  const prefix = isCourier ? 'KC' : isIntercity ? 'KI' : 'KG';
  const rideId = `${prefix}-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
  const now = new Date().toISOString();
  const distanceKm = calculateDistanceKm(input.pickup, input.dropoff);

  setState((prev) => {
    const suggestedBase = computeSuggestedFare(distanceKm, input.vehicleType, prev.pricing);
    const isSharedIntercity =
      input.serviceType === 'intercity' && input.intercityDetails?.rideShareMode === 'shared';
    const suggestedFare = isSharedIntercity
      ? Math.max(
          150,
          Math.round((suggestedBase * 0.34 * (input.intercityDetails?.seats || 1)) / 10) * 10
        )
      : suggestedBase;
    const minAllowedFare = isSharedIntercity
      ? Math.max(
          150,
          Math.round((suggestedFare * (1 + prev.pricing.minOfferPercentDelta / 100)) / 10) * 10
        )
      : Math.max(
          prev.pricing.vehicles[input.vehicleType].minimumFare,
          Math.round((suggestedFare * (1 + prev.pricing.minOfferPercentDelta / 100)) / 10) * 10
        );
    const maxAllowedFare = Math.round(
      (suggestedFare * (1 + prev.pricing.maxOfferPercentDelta / 100)) / 10
    ) * 10;
    const safeOfferedFare = Math.min(
      maxAllowedFare,
      Math.max(minAllowedFare, Math.round(Number(input.offeredFare) || 0))
    );

    let discountAmount = 0;
    let appliedPromo: string | undefined;
    if (input.promoCode) {
      const promo = prev.promos.find(
        (p) => p.code.toUpperCase() === input.promoCode?.trim().toUpperCase() && p.enabled
      );
      if (promo) {
        discountAmount = Math.min(
          promo.maxDiscountPkr,
          Math.round((safeOfferedFare * promo.discountPercent) / 100)
        );
        appliedPromo = promo.code;
      }
    }

    const newRide: Ride = {
      id: rideId,
      serviceType: input.serviceType || 'ride',
      courierDetails: isCourier ? input.courierDetails : undefined,
      intercityDetails: isIntercity ? input.intercityDetails : undefined,
      passengerId: input.passenger.id,
      passengerName: input.passenger.name,
      passengerPhone: input.passenger.phone,
      passengerRating: input.passenger.rating,
      vehicleType: input.vehicleType,
      city: input.pickup.city,
      pickup: input.pickup,
      dropoff: input.dropoff,
      distanceKm,
      suggestedFare,
      offeredFare: safeOfferedFare,
      finalFare: Math.max(50, safeOfferedFare - discountAmount),
      commissionAmount: 0,
      driverPayout: 0,
      payoutSettled: false,
      paymentMethod: input.paymentMethod,
      promoCode: appliedPromo,
      discountAmount,
      scheduledAt: input.scheduledAt || undefined,
      isRoundTrip: Boolean(input.isRoundTrip),
      bookedForName: input.bookedForName?.trim() || undefined,
      bookedForPhone: input.bookedForPhone?.trim() || undefined,
      status: 'searching',
      offers: [],
      chatMessages: [],
      timeline: [
        {
          label: isCourier
            ? `Courier parcel requested (${input.courierDetails?.parcelType || 'Parcel'} · ${input.courierDetails?.packageSize || 'Small'}) · Offer Rs. ${safeOfferedFare}`
            : isIntercity
            ? `City-to-City requested (${input.intercityDetails?.rideShareMode === 'shared' ? `${input.intercityDetails.seats} seat(s)` : 'Private'}) · ${distanceKm} km · Offer Rs. ${safeOfferedFare}`
            : `Ride requested (${input.vehicleType.toUpperCase()}) · Offer Rs. ${safeOfferedFare}`,
          timestamp: now,
          actor: input.passenger.name,
        },
      ],
      createdAt: now,
    };

    scheduleCloudSync(`create-ride:${rideId}`, () => syncCreateRideToCloud(newRide));

    return {
      ...prev,
      rides: [newRide, ...prev.rides],
      promos: appliedPromo
        ? prev.promos.map((p) =>
            p.code === appliedPromo ? { ...p, usageCount: p.usageCount + 1 } : p
          )
        : prev.promos,
      activityLogs: [
        makeLog(
          'ride',
          input.passenger.name,
          isCourier
            ? `Requested Courier (${input.courierDetails?.parcelType || 'Parcel'}) from ${input.pickup.name} → ${input.dropoff.name} at Rs. ${input.offeredFare}`
            : isIntercity
            ? `Requested City-to-City (${input.pickup.town} → ${input.dropoff.town}, ${distanceKm} km) at Rs. ${input.offeredFare}`
            : `Requested ${input.vehicleType} ride (${input.pickup.name} → ${input.dropoff.name}) at Rs. ${input.offeredFare}`
        ),
        ...prev.activityLogs,
      ],
    };
  });

  return rideId;
}

export function submitOffer(
  setState: SetKashGoState,
  rideId: string,
  driver: Driver,
  offeredFare: number,
  etaMinutes?: number
): void {
  const now = new Date().toISOString();
  const eta = etaMinutes ?? Math.floor(2 + Math.random() * 6);

  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (!ride || ride.status !== 'searching') return prev;

    const minVehicleFare =
      ride.serviceType === 'intercity' && ride.intercityDetails?.rideShareMode === 'shared'
        ? 150
        : prev.pricing.vehicles[ride.vehicleType].minimumFare;
    const safeOfferFare = Math.max(minVehicleFare, Math.round(Number(offeredFare) || 0));

    // Replace existing offer by same driver if present
    const filteredOffers = ride.offers.filter((o) => o.driverId !== driver.id);
    const offer: RideOffer = {
      id: `off-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      rideId,
      driverId: driver.id,
      driverName: driver.name,
      driverPhoto: driver.photo,
      driverRating: driver.rating,
      driverTrips: driver.totalTrips,
      vehicleType: driver.vehicleType,
      vehicleModel: driver.vehicleModel,
      plateNumber: driver.plateNumber,
      etaMinutes: eta,
      offeredFare: safeOfferFare,
      status: 'pending',
      createdAt: now,
    };

    scheduleCloudSync(`offer:${rideId}:${offer.id}`, () =>
      syncSubmitOfferToCloud(rideId, ride.passengerId, offer)
    );

    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              offers: [...filteredOffers, offer],
              timeline: [
                ...r.timeline,
                {
                  label: `Offer Rs. ${safeOfferFare} received (${eta} min away)`,
                  timestamp: now,
                  actor: driver.name,
                },
              ],
            }
          : r
      ),
      activityLogs: [
        makeLog('ride', driver.name, `Submitted offer of Rs. ${safeOfferFare} for ride ${rideId}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function acceptOffer(
  setState: SetKashGoState,
  rideId: string,
  offerId: string
): void {
  const now = new Date().toISOString();

  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (!ride) return prev;
    const offer = ride.offers.find((o) => o.id === offerId);
    if (!offer) return prev;
    const driver = prev.drivers.find((d) => d.id === offer.driverId);

    const discountedFinal = Math.max(
      50,
      offer.offeredFare - (ride.discountAmount || 0)
    );

    const rideOtp = ride.rideOtp || generateRideOtp();

    scheduleCloudSync(`accept-offer:${rideId}:${offerId}`, () =>
      syncAcceptOfferToCloud(rideId, offer, discountedFinal)
    );

    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              status: 'driver_arriving',
              rideOtp,
              driverId: offer.driverId,
              driverName: offer.driverName,
              driverPhone: driver?.phone || '',
              driverPhoto: offer.driverPhoto,
              driverRating: offer.driverRating,
              vehicleModel: offer.vehicleModel,
              plateNumber: offer.plateNumber,
              finalFare: discountedFinal,
              offers: r.offers.map((o) =>
                o.id === offerId
                  ? { ...o, status: 'accepted' }
                  : { ...o, status: 'declined' }
              ),
              timeline: [
                ...r.timeline,
                {
                  label: `Passenger accepted ${offer.driverName}'s offer (Rs. ${discountedFinal})`,
                  timestamp: now,
                  actor: r.passengerName,
                },
              ],
            }
          : r
      ),
      activityLogs: [
        makeLog(
          'ride',
          ride.passengerName,
          `Accepted offer from ${offer.driverName} for ride ${rideId} (Rs. ${discountedFinal})`
        ),
        ...prev.activityLogs,
      ],
    };
  });
}

export function acceptPassengerFareDirectly(
  setState: SetKashGoState,
  rideId: string,
  driver: Driver
): void {
  const now = new Date().toISOString();

  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (!ride || ride.status !== 'searching') return prev;
    const finalFare = Math.max(50, ride.offeredFare - (ride.discountAmount || 0));

    const directOffer: RideOffer = {
      id: `off-direct-${Date.now()}`,
      rideId,
      driverId: driver.id,
      driverName: driver.name,
      driverPhoto: driver.photo,
      driverRating: driver.rating,
      driverTrips: driver.totalTrips,
      vehicleType: driver.vehicleType,
      vehicleModel: driver.vehicleModel,
      plateNumber: driver.plateNumber,
      etaMinutes: 3,
      offeredFare: ride.offeredFare,
      status: 'accepted',
      createdAt: now,
    };

    const rideOtp = ride.rideOtp || generateRideOtp();

    scheduleCloudSync(`direct-accept:${rideId}`, () =>
      syncDirectAcceptRideToCloud(rideId, driver, finalFare)
    );

    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              status: 'driver_arriving',
              rideOtp,
              driverId: driver.id,
              driverName: driver.name,
              driverPhone: driver.phone,
              driverPhoto: driver.photo,
              driverRating: driver.rating,
              vehicleModel: driver.vehicleModel,
              plateNumber: driver.plateNumber,
              finalFare,
              offers: [directOffer],
              timeline: [
                ...r.timeline,
                {
                  label: `${driver.name} accepted passenger fare Rs. ${finalFare}`,
                  timestamp: now,
                  actor: driver.name,
                },
              ],
            }
          : r
      ),
      activityLogs: [
        makeLog('ride', driver.name, `Accepted ride ${rideId} at Rs. ${finalFare}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function declineOffer(
  setState: SetKashGoState,
  rideId: string,
  offerId: string
): void {
  scheduleCloudSync(`decline-offer:${rideId}:${offerId}`, () =>
    syncDeclineOfferToCloud(rideId, offerId)
  );
  setState((prev) => ({
    ...prev,
    rides: prev.rides.map((r) =>
      r.id === rideId
        ? {
            ...r,
            offers: r.offers.map((o) => (o.id === offerId ? { ...o, status: 'declined' } : o)),
          }
        : r
    ),
  }));
}

export function raiseFareOffer(
  setState: SetKashGoState,
  rideId: string,
  newFare: number
): void {
  const now = new Date().toISOString();
  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (!ride) return prev;
    const minVehicleFare =
      ride.serviceType === 'intercity' && ride.intercityDetails?.rideShareMode === 'shared'
        ? 150
        : prev.pricing.vehicles[ride.vehicleType].minimumFare;
    const safeNewFare = Math.max(
      minVehicleFare,
      ride.offeredFare + 10,
      Math.round(Number(newFare) || 0)
    );
    const nextFinal = Math.max(50, safeNewFare - (ride.discountAmount || 0));
    scheduleCloudSync(`raise-fare:${rideId}`, () =>
      syncRaiseFareToCloud(rideId, safeNewFare, nextFinal)
    );
    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              offeredFare: safeNewFare,
              finalFare: nextFinal,
              offers: [],
              timeline: [
                ...r.timeline,
                { label: `Passenger raised fare offer to Rs. ${safeNewFare}`, timestamp: now, actor: r.passengerName },
              ],
            }
          : r
      ),
      activityLogs: [
        makeLog('ride', 'Passenger', `Raised fare for ride ${rideId} to Rs. ${safeNewFare}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function updateRideStatus(
  setState: SetKashGoState,
  rideId: string,
  status: RideStatus,
  actorName: string
): void {
  const now = new Date().toISOString();
  const labels: Record<RideStatus, string> = {
    searching: 'Searching for drivers',
    driver_arriving: 'Driver is on the way',
    driver_arrived: 'Driver arrived at pickup',
    in_progress: 'Ride started',
    completed: 'Ride completed',
    cancelled: 'Ride cancelled',
  };

  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (!ride) return prev;

    const targetDriver = ride.driverId
      ? prev.drivers.find((d) => d.id === ride.driverId)
      : undefined;

    const commissionInfo =
      status === 'completed'
        ? computeTieredCommission(ride.finalFare, prev.pricing, targetDriver?.joinedAt)
        : null;

    const commissionAmount =
      status === 'completed' && commissionInfo
        ? commissionInfo.amount
        : ride.commissionAmount;
    const driverPayout =
      status === 'completed' ? ride.finalFare - commissionAmount : ride.driverPayout;

    const newWalletBalance =
      status === 'completed' && targetDriver
        ? targetDriver.walletBalance - commissionAmount
        : targetDriver?.walletBalance ?? 0;

    const fellBelowMin =
      status === 'completed' &&
      targetDriver &&
      newWalletBalance < prev.pricing.minWalletBalance;

    const commissionTx: WalletTransaction | null =
      status === 'completed' && targetDriver && commissionInfo
        ? {
            id: `wtx-${Date.now()}-${Math.floor(Math.random() * 999)}`,
            driverId: targetDriver.id,
            driverName: targetDriver.name,
            type: 'commission_deduction',
            amount: -commissionAmount,
            balanceAfter: newWalletBalance,
            note: `${commissionInfo.tierLabel} deducted for ride ${rideId} (Fare Rs. ${ride.finalFare})`,
            createdAt: now,
          }
        : null;

    scheduleCloudSync(`ride-status:${rideId}:${status}`, () =>
      syncRideStatusToCloud({
        rideId,
        status,
        commissionAmount,
        driverPayout,
        driverUid: targetDriver?.id,
        newWalletBalance,
        newTotalEarnings: targetDriver ? targetDriver.totalEarnings + driverPayout : undefined,
        newTotalTrips: targetDriver ? targetDriver.totalTrips + 1 : undefined,
        minWalletBalance: prev.pricing.minWalletBalance,
        commissionTx,
      })
    );

    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              status,
              commissionAmount,
              commissionRatePercent: commissionInfo?.rate ?? r.commissionRatePercent,
              commissionTierLabel: commissionInfo?.tierLabel ?? r.commissionTierLabel,
              driverPayout,
              completedAt: status === 'completed' ? now : r.completedAt,
              timeline: [
                ...r.timeline,
                { label: labels[status], timestamp: now, actor: actorName },
              ],
            }
          : r
      ),
      drivers:
        status === 'completed' && ride.driverId
          ? prev.drivers.map((d) => {
              if (d.id !== ride.driverId) return d;
              const updatedBalance = d.walletBalance - commissionAmount;
              return {
                ...d,
                totalTrips: d.totalTrips + 1,
                totalEarnings: d.totalEarnings + driverPayout,
                walletBalance: updatedBalance,
                isOnline:
                  updatedBalance < prev.pricing.minWalletBalance ? false : d.isOnline,
              };
            })
          : prev.drivers,
      passengers:
        status === 'completed'
          ? prev.passengers.map((p) =>
              p.id === ride.passengerId ? { ...p, totalRides: p.totalRides + 1 } : p
            )
          : prev.passengers,
      walletTransactions: commissionTx
        ? [commissionTx, ...prev.walletTransactions]
        : prev.walletTransactions,
      activityLogs: [
        makeLog(
          'ride',
          actorName,
          `Ride ${rideId} status updated to ${status}${
            status === 'completed'
              ? ` (Rs. ${ride.finalFare}, Commission Rs. ${commissionAmount} deducted from wallet${
                  fellBelowMin ? ' · Driver taken Offline due to low balance' : ''
                })`
              : ''
          }`
        ),
        ...prev.activityLogs,
      ],
    };
  });
}

export function cancelRide(
  setState: SetKashGoState,
  rideId: string,
  reason: string,
  cancelledBy: 'passenger' | 'driver' | 'admin',
  actorName: string
): void {
  const now = new Date().toISOString();
  scheduleCloudSync(`cancel-ride:${rideId}`, () =>
    syncCancelRideToCloud(rideId, reason, cancelledBy)
  );
  setState((prev) => ({
    ...prev,
    rides: prev.rides.map((r) =>
      r.id === rideId
        ? {
            ...r,
            status: 'cancelled',
            cancelReason: reason,
            cancelledBy,
            timeline: [
              ...r.timeline,
              { label: `Cancelled by ${cancelledBy}: ${reason}`, timestamp: now, actor: actorName },
            ],
          }
        : r
    ),
    activityLogs: [
      makeLog('ride', actorName, `Cancelled ride ${rideId} (${reason})`),
      ...prev.activityLogs,
    ],
  }));
}

export function rateRide(
  setState: SetKashGoState,
  rideId: string,
  rating: number,
  comment: string
): void {
  scheduleCloudSync(`rate-ride:${rideId}`, () => syncRateRideToCloud(rideId, rating, comment));
  setState((prev) => ({
    ...prev,
    rides: prev.rides.map((r) =>
      r.id === rideId ? { ...r, passengerRatingGiven: rating, passengerComment: comment } : r
    ),
    activityLogs: [
      makeLog('ride', 'Passenger', `Rated driver ${rating}/5 for ride ${rideId}`),
      ...prev.activityLogs,
    ],
  }));
}

export function ratePassenger(
  setState: SetKashGoState,
  rideId: string,
  rating: number,
  comment: string
): void {
  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (!ride) return prev;
    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId ? { ...r, driverRatingGiven: rating, driverComment: comment } : r
      ),
      passengers: prev.passengers.map((p) => {
        if (p.id !== ride.passengerId) return p;
        const count = Math.max(1, p.totalRides);
        const avg = Math.min(5, Math.max(1, (p.rating * (count - 1) + rating) / count));
        return { ...p, rating: Number(avg.toFixed(2)) };
      }),
      activityLogs: [
        makeLog('ride', ride.driverName || 'Driver', `Rated passenger ${rating}/5 for ride ${rideId}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function sendChatMessage(
  setState: SetKashGoState,
  rideId: string,
  senderRole: 'passenger' | 'driver',
  senderName: string,
  text: string
): void {
  const now = new Date().toISOString();
  const msgId = `msg-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  setState((prev) => {
    const ride = prev.rides.find((r) => r.id === rideId);
    if (ride?.driverId) {
      scheduleCloudSync(`chat:${msgId}`, () =>
        syncChatMessageToCloud({
          rideId,
          passengerUid: ride.passengerId,
          driverUid: ride.driverId!,
          messageId: msgId,
          senderRole,
          senderName,
          text,
        })
      );
    }
    return {
      ...prev,
      rides: prev.rides.map((r) =>
        r.id === rideId
          ? {
              ...r,
              chatMessages: [
                ...r.chatMessages,
                {
                  id: msgId,
                  senderRole,
                  senderName,
                  text,
                  timestamp: now,
                },
              ],
            }
          : r
      ),
    };
  });
}

export interface RegisterDriverInput {
  name: string;
  cnic: string;
  phone: string;
  phoneVerified?: boolean;
  city: CityName;
  vehicleType: VehicleType;
  vehicleModel: string;
  plateNumber: string;
  licenseDoc: string;
  vehicleDoc: string;
  photo: string;
}

export function registerDriver(
  setState: SetKashGoState,
  input: RegisterDriverInput
): Driver {
  const driverId =
    isLiveCloudUser() && auth.currentUser?.uid ? auth.currentUser.uid : `drv-${Date.now()}`;
  const newDriver: Driver = {
    id: driverId,
    name: input.name,
    phone: input.phone,
    phoneVerified: Boolean(input.phoneVerified),
    cnic: input.cnic,
    city: input.city,
    vehicleType: input.vehicleType,
    vehicleModel: input.vehicleModel,
    plateNumber: input.plateNumber.toUpperCase(),
    photo: input.photo || DRIVER_AVATARS[0],
    licenseDoc: input.licenseDoc || 'Uploaded-DL.jpg',
    vehicleDoc: input.vehicleDoc || 'Uploaded-Reg.jpg',
    status: 'Pending',
    isOnline: false,
    rating: 5.0,
    totalTrips: 0,
    totalEarnings: 0,
    walletBalance: 0,
    x: 46,
    y: 48,
    joinedAt: new Date().toISOString(),
  };

  scheduleCloudSync(`drv-reg:${newDriver.id}`, () => syncDriverRegistrationToCloud(newDriver));

  setState((prev) => ({
    ...prev,
    drivers: [newDriver, ...prev.drivers.filter((d) => d.id !== newDriver.id)],
    activityLogs: [
      makeLog('driver', input.name, `Registered as new ${input.vehicleType} driver in ${input.city} (Pending Approval)`),
      ...prev.activityLogs,
    ],
  }));

  return newDriver;
}

export function approveDriver(
  setState: SetKashGoState,
  driverId: string,
  adminName = 'Super Admin'
): void {
  scheduleCloudSync(`drv-status:${driverId}`, () =>
    syncAdminDriverStatusToCloud(driverId, 'Approved')
  );
  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, status: 'Approved', rejectionReason: undefined } : d
      ),
      activityLogs: [
        makeLog('admin', adminName, `Approved driver ${drv.name} (${drv.plateNumber})`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function rejectDriver(
  setState: SetKashGoState,
  driverId: string,
  reason: string,
  adminName = 'Super Admin'
): void {
  scheduleCloudSync(`drv-status:${driverId}`, () =>
    syncAdminDriverStatusToCloud(driverId, 'Rejected', reason)
  );
  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId
          ? { ...d, status: 'Rejected', isOnline: false, rejectionReason: reason }
          : d
      ),
      activityLogs: [
        makeLog('admin', adminName, `Rejected driver ${drv.name}: ${reason}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function suspendDriver(
  setState: SetKashGoState,
  driverId: string,
  adminName = 'Super Admin'
): void {
  scheduleCloudSync(`drv-status:${driverId}`, () =>
    syncAdminDriverStatusToCloud(driverId, 'Suspended')
  );
  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, status: 'Suspended', isOnline: false } : d
      ),
      activityLogs: [
        makeLog('admin', adminName, `Suspended driver ${drv.name}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function unsuspendDriver(
  setState: SetKashGoState,
  driverId: string,
  adminName = 'Super Admin'
): void {
  scheduleCloudSync(`drv-status:${driverId}`, () =>
    syncAdminDriverStatusToCloud(driverId, 'Approved')
  );
  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, status: 'Approved' } : d
      ),
      activityLogs: [
        makeLog('admin', adminName, `Unsuspended driver ${drv.name}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function toggleDriverOnline(setState: SetKashGoState, driverId: string): void {
  setState((prev) => ({
    ...prev,
    drivers: prev.drivers.map((d) => {
      if (d.id !== driverId || d.status !== 'Approved') return d;
      if (!d.isOnline && d.walletBalance < prev.pricing.minWalletBalance) {
        return d;
      }
      const nextOnline = !d.isOnline;
      scheduleCloudSync(`drv-online:${driverId}`, () =>
        syncDriverOnlineToCloud(driverId, nextOnline)
      );
      return { ...d, isOnline: nextOnline };
    }),
  }));
}

export function topUpDriverWallet(
  setState: SetKashGoState,
  driverId: string,
  amount: number,
  method: 'jazzcash' | 'easypaisa',
  accountNumber?: string
): void {
  if (amount <= 0) return;
  const now = new Date().toISOString();
  const ref = `${method === 'jazzcash' ? 'JC' : 'EP'}${Math.floor(100000 + Math.random() * 899999)}`;

  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    const nextBalance = drv.walletBalance + amount;
    const tx: WalletTransaction = {
      id: `wtx-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      driverId,
      driverName: drv.name,
      type: 'topup',
      method,
      amount,
      balanceAfter: nextBalance,
      note: `${method === 'jazzcash' ? 'JazzCash' : 'Easypaisa'} Top-up${
        accountNumber ? ` (${accountNumber})` : ''
      } · Ref #${ref}`,
      createdAt: now,
    };

    scheduleCloudSync(`topup:${tx.id}`, () =>
      syncDriverWalletTopupToCloud(driverId, nextBalance, tx)
    );

    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, walletBalance: nextBalance } : d
      ),
      walletTransactions: [tx, ...prev.walletTransactions],
      activityLogs: [
        makeLog(
          'payment',
          drv.name,
          `Topped up wallet +Rs. ${amount} via ${
            method === 'jazzcash' ? 'JazzCash' : 'Easypaisa'
          } (Balance: Rs. ${nextBalance})`
        ),
        ...prev.activityLogs,
      ],
    };
  });
}

export function adjustDriverWallet(
  setState: SetKashGoState,
  driverId: string,
  amountDelta: number,
  note: string,
  adminName = 'Super Admin'
): void {
  if (amountDelta === 0) return;
  const now = new Date().toISOString();

  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    const nextBalance = drv.walletBalance + amountDelta;
    const tx: WalletTransaction = {
      id: `wtx-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      driverId,
      driverName: drv.name,
      type: 'admin_adjustment',
      method: 'cash_office',
      amount: amountDelta,
      balanceAfter: nextBalance,
      note: note.trim() || (amountDelta > 0 ? 'Admin credit adjustment' : 'Admin debit adjustment'),
      createdAt: now,
    };

    scheduleCloudSync(`adj:${tx.id}`, () =>
      syncDriverWalletTopupToCloud(driverId, nextBalance, tx)
    );

    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId
          ? {
              ...d,
              walletBalance: nextBalance,
              isOnline: nextBalance < prev.pricing.minWalletBalance ? false : d.isOnline,
            }
          : d
      ),
      walletTransactions: [tx, ...prev.walletTransactions],
      activityLogs: [
        makeLog(
          'payment',
          adminName,
          `Adjusted ${drv.name}'s wallet by ${amountDelta > 0 ? '+' : ''}Rs. ${amountDelta} (${
            tx.note
          })`
        ),
        ...prev.activityLogs,
      ],
    };
  });
}

export function togglePassengerBlock(
  setState: SetKashGoState,
  passengerId: string,
  adminName = 'Super Admin'
): void {
  setState((prev) => {
    const psg = prev.passengers.find((p) => p.id === passengerId);
    if (!psg) return prev;
    const nextStatus = psg.status === 'Active' ? 'Blocked' : 'Active';
    scheduleCloudSync(`psg-status:${passengerId}`, () =>
      syncAdminPassengerStatusToCloud(passengerId, nextStatus)
    );
    return {
      ...prev,
      passengers: prev.passengers.map((p) =>
        p.id === passengerId ? { ...p, status: nextStatus } : p
      ),
      activityLogs: [
        makeLog('admin', adminName, `${nextStatus === 'Blocked' ? 'Blocked' : 'Unblocked'} passenger ${psg.name}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function updatePassengerProfile(
  setState: SetKashGoState,
  passengerId: string,
  updates: { name: string; phone: string; city: CityName; phoneVerified?: boolean }
): void {
  const cleaned = {
    name: updates.name.trim() || 'Safar-e-Kashmir Rider',
    phone: updates.phone.trim() || '0300-0000000',
    city: updates.city,
    phoneVerified: Boolean(updates.phoneVerified),
  };
  scheduleCloudSync(`psg-profile:${passengerId}`, () =>
    syncUpdatePassengerProfileToCloud(passengerId, cleaned)
  );
  setState((prev) => ({
    ...prev,
    passengers: prev.passengers.map((p) =>
      p.id === passengerId ? { ...p, ...cleaned } : p
    ),
  }));
}

export function verifyDriverPhone(
  setState: SetKashGoState,
  driverId: string,
  formattedPhone: string
): void {
  scheduleCloudSync(`drv-phone:${driverId}`, () =>
    syncVerifyDriverPhoneToCloud(driverId, formattedPhone)
  );
  setState((prev) => ({
    ...prev,
    drivers: prev.drivers.map((d) =>
      d.id === driverId ? { ...d, phone: formattedPhone, phoneVerified: true } : d
    ),
  }));
}

export function updateDriverGPSPosition(
  setState: SetKashGoState,
  driverId: string,
  lat: number,
  lng: number
): void {
  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    const base = AJK_ROAD_NODES[drv.city] || AJK_ROAD_NODES.Muzaffarabad;
    const x = Math.min(95, Math.max(5, 50 + (lng - base.lng) / 0.00046));
    const y = Math.min(95, Math.max(5, 50 - (lat - base.lat) / 0.00042));

    if (drv.status === 'Approved') {
      scheduleCloudSync(`drv-gps:${driverId}`, () =>
        syncUpdateDriverPositionToCloud(driverId, x, y)
      );
    }

    return {
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, x, y } : d)),
    };
  });
}

export function triggerSOS(
  setState: SetKashGoState,
  payload: {
    rideId: string;
    triggeredBy: 'passenger' | 'driver';
    passengerName: string;
    passengerPhone: string;
    driverName?: string;
    driverPhone?: string;
    city: CityName;
    locationLabel: string;
    x: number;
    y: number;
  }
): string {
  const id = `SOS-${Math.floor(300 + Math.random() * 699)}`;
  playSOSChime();

  const alert: SOSAlert = {
    id,
    ...payload,
    status: 'Active',
    createdAt: new Date().toISOString(),
  };

  scheduleCloudSync(`sos:${id}`, () => syncSOSToCloud(alert));

  setState((prev) => ({
    ...prev,
    sosAlerts: [alert, ...prev.sosAlerts],
    activityLogs: [
      makeLog(
        'sos',
        payload.triggeredBy === 'passenger' ? payload.passengerName : payload.driverName || 'Driver',
        `TRIGGERED SOS (${id}) on Ride ${payload.rideId} at ${payload.locationLabel}`
      ),
      ...prev.activityLogs,
    ],
  }));

  return id;
}

export function handleSOS(
  setState: SetKashGoState,
  sosId: string,
  notes: string,
  adminName = 'Super Admin'
): void {
  const now = new Date().toISOString();
  scheduleCloudSync(`sos-handle:${sosId}`, () =>
    syncHandleSOSToCloud(sosId, notes, adminName)
  );
  setState((prev) => ({
    ...prev,
    sosAlerts: prev.sosAlerts.map((a) =>
      a.id === sosId
        ? { ...a, status: 'Handled', notes, handledBy: adminName, handledAt: now }
        : a
    ),
    activityLogs: [
      makeLog('sos', adminName, `Handled SOS alert ${sosId}: ${notes || 'Verified safe'}`),
      ...prev.activityLogs,
    ],
  }));
}

export function createSupportTicket(
  setState: SetKashGoState,
  input: {
    senderRole: 'passenger' | 'driver';
    senderId: string;
    senderName: string;
    senderPhone: string;
    rideId?: string;
    subject: string;
    message: string;
  }
): string {
  const id = `TKT-${Math.floor(400 + Math.random() * 599)}`;
  const now = new Date().toISOString();
  const ticket: SupportTicket = {
    id,
    ...input,
    status: 'Open',
    createdAt: now,
    updatedAt: now,
  };

  scheduleCloudSync(`ticket:${id}`, () => syncTicketToCloud(ticket));

  setState((prev) => ({
    ...prev,
    tickets: [ticket, ...prev.tickets],
    activityLogs: [
      makeLog('support', input.senderName, `Opened support ticket ${id}: ${input.subject}`),
      ...prev.activityLogs,
    ],
  }));

  return id;
}

export function replySupportTicket(
  setState: SetKashGoState,
  ticketId: string,
  reply: string,
  status: SupportTicket['status'],
  adminName = 'Support Agent'
): void {
  const now = new Date().toISOString();
  scheduleCloudSync(`ticket-reply:${ticketId}`, () =>
    syncReplyTicketToCloud(ticketId, reply, status)
  );
  setState((prev) => ({
    ...prev,
    tickets: prev.tickets.map((t) =>
      t.id === ticketId ? { ...t, adminReply: reply, status, updatedAt: now } : t
    ),
    activityLogs: [
      makeLog('support', adminName, `Updated ticket ${ticketId} to ${status}`),
      ...prev.activityLogs,
    ],
  }));
}

export function settleDriverPayout(
  setState: SetKashGoState,
  driverId: string,
  adminName = 'Super Admin'
): void {
  const now = new Date().toISOString();
  setState((prev) => {
    const drv = prev.drivers.find((d) => d.id === driverId);
    if (!drv) return prev;
    const settledAmount = drv.walletBalance;
    const txId = `wtx-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const settleTx: WalletTransaction | null =
      settledAmount !== 0
        ? {
            id: txId,
            driverId,
            driverName: drv.name,
            type: 'admin_adjustment',
            method: 'cash_office',
            amount: -settledAmount,
            balanceAfter: 0,
            note: `Payout settled (${settledAmount})`,
            createdAt: now,
          }
        : null;

    scheduleCloudSync(`settle:${driverId}`, () =>
      syncAdminSettlePayoutToCloud(driverId, drv.name, settledAmount, txId)
    );

    return {
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, walletBalance: 0 } : d
      ),
      rides: prev.rides.map((r) =>
        r.driverId === driverId && r.status === 'completed' ? { ...r, payoutSettled: true } : r
      ),
      walletTransactions: settleTx
        ? [settleTx, ...prev.walletTransactions]
        : prev.walletTransactions,
      activityLogs: [
        makeLog('payment', adminName, `Settled wallet payout Rs. ${settledAmount} to ${drv.name}`),
        ...prev.activityLogs,
      ],
    };
  });
}

export function updatePricingSettings(
  setState: SetKashGoState,
  pricing: PricingSettings,
  adminName = 'Super Admin'
): void {
  scheduleCloudSync('config:pricing', () => syncPricingConfigToCloud(pricing));
  setState((prev) => ({
    ...prev,
    pricing,
    activityLogs: [
      makeLog('admin', adminName, `Updated pricing & commission settings (${pricing.commissionPercent}%)`),
      ...prev.activityLogs,
    ],
  }));
}

export function createPromoCode(
  setState: SetKashGoState,
  code: string,
  discountPercent: number,
  maxDiscountPkr: number,
  adminName = 'Super Admin'
): void {
  const promo: PromoCode = {
    id: `prm-${Date.now()}`,
    code: code.trim().toUpperCase(),
    discountPercent,
    maxDiscountPkr,
    enabled: true,
    usageCount: 0,
  };
  scheduleCloudSync(`promo:${promo.id}`, () => syncPromoToCloud(promo));
  setState((prev) => ({
    ...prev,
    promos: [promo, ...prev.promos],
    activityLogs: [
      makeLog('promo', adminName, `Created promo code ${promo.code} (${discountPercent}% off)`),
      ...prev.activityLogs,
    ],
  }));
}

export function togglePromoCode(
  setState: SetKashGoState,
  promoId: string,
  adminName = 'Super Admin'
): void {
  setState((prev) => ({
    ...prev,
    promos: prev.promos.map((p) => {
      if (p.id !== promoId) return p;
      const updated = { ...p, enabled: !p.enabled };
      scheduleCloudSync(`promo:${promoId}`, () => syncPromoToCloud(updated));
      return updated;
    }),
    activityLogs: [
      makeLog('promo', adminName, `Toggled promo code status`),
      ...prev.activityLogs,
    ],
  }));
}

export function sendAnnouncement(
  setState: SetKashGoState,
  title: string,
  message: string,
  target: Announcement['target'],
  sentBy = 'Super Admin'
): void {
  const ann: Announcement = {
    id: `ann-${Date.now()}`,
    title,
    message,
    target,
    sentBy,
    createdAt: new Date().toISOString(),
  };
  scheduleCloudSync(`ann:${ann.id}`, () => syncAnnouncementToCloud(ann));
  setState((prev) => ({
    ...prev,
    announcements: [ann, ...prev.announcements],
    activityLogs: [
      makeLog('admin', sentBy, `Sent announcement "${title}" to ${target}`),
      ...prev.activityLogs,
    ],
  }));
}
