import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  Announcement,
  CityName,
  Driver,
  Passenger,
  PricingSettings,
  PromoCode,
  Ride,
  ChatMessage,
  RideOffer,
  SOSAlert,
  SupportTicket,
  VehicleType,
  WalletTransaction,
} from '../types';
import { KASHMIR_PLACES, DRIVER_AVATARS } from '../data/mockData';
import { getPlaceLatLng } from '../utils/helpers';

export const OFFICIAL_APP_EMAIL = 'safarekashmir0@gmail.com';
export const ADMIN_BOOTSTRAP_EMAIL = 'safarekashmir0@gmail.com';
export const ADMIN_BOOTSTRAP_EMAILS = [
  'safarekashmir0@gmail.com',
  'theycallmekashi00@gmail.com',
] as const;

export function isAdminBootstrapEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.toLowerCase();
  return (ADMIN_BOOTSTRAP_EMAILS as readonly string[]).includes(lower);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'id';
}

function clip(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return (s || fallback).slice(0, max);
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function validCity(c: unknown): CityName {
  const allowed: CityName[] = ['Muzaffarabad', 'Mirpur', 'Kotli', 'Bagh', 'Rawalakot'];
  return allowed.includes(c as CityName) ? (c as CityName) : 'Muzaffarabad';
}

function validVehicle(v: unknown): VehicleType {
  const allowed: VehicleType[] = ['bike', 'rickshaw', 'car', 'ac_car'];
  return allowed.includes(v as VehicleType) ? (v as VehicleType) : 'car';
}

export function isLiveCloudUser(): boolean {
  return Boolean(auth.currentUser?.uid && auth.currentUser?.emailVerified);
}

export async function ensurePassengerDoc(passenger: {
  uid: string;
  name: string;
  phone: string;
  city: CityName;
}): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(passenger.uid);
  const path = `passengers/${uid}`;
  try {
    const ref = doc(db, 'passengers', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        name: clip(passenger.name, 80, 'Safar-e-Kashmir Rider'),
        phone: clip(passenger.phone, 24, '0300-0000000'),
        phoneVerified: Boolean(auth.currentUser?.phoneNumber),
        city: validCity(passenger.city),
        rating: 5.0,
        totalRides: 0,
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUpdatePassengerProfileToCloud(
  passengerUidRaw: string,
  updates: { name: string; phone: string; city: CityName; phoneVerified?: boolean }
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(passengerUidRaw);
  const path = `passengers/${uid}`;
  try {
    const verifiedFlag = Boolean(updates.phoneVerified && auth.currentUser?.phoneNumber);
    await updateDoc(doc(db, 'passengers', uid), {
      name: clip(updates.name, 80, 'Safar-e-Kashmir Rider'),
      phone: clip(updates.phone, 24, '0300-0000000'),
      phoneVerified: verifiedFlag,
      city: validCity(updates.city),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncVerifyDriverPhoneToCloud(
  driverUidRaw: string,
  phone: string
): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser?.phoneNumber) return;
  const uid = sanitizeId(driverUidRaw);
  const path = `drivers_private/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'drivers_private', uid));
    if (snap.exists()) {
      await updateDoc(doc(db, 'drivers_private', uid), {
        phone: clip(phone, 24, '0345-0000000'),
        phoneVerified: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncDriverRegistrationToCloud(driver: Driver): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const uid = sanitizeId(auth.currentUser.uid);
  const pubPath = `drivers_public/${uid}`;
  const privPath = `drivers_private/${uid}`;
  try {
    const pubRef = doc(db, 'drivers_public', uid);
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists() && pubSnap.data()?.status === 'Rejected') {
      await updateDoc(pubRef, {
        name: clip(driver.name, 80, 'Safar-e-Kashmir Driver'),
        city: validCity(driver.city),
        vehicleType: validVehicle(driver.vehicleType),
        vehicleModel: clip(driver.vehicleModel, 80, 'Suzuki Alto'),
        plateNumber: clip(driver.plateNumber.toUpperCase().length >= 2 ? driver.plateNumber.toUpperCase() : 'AJK-1000', 24, 'AJK-1000'),
        photo: clip(driver.photo, 500, DRIVER_AVATARS[0]),
        status: 'Pending',
        isOnline: false,
        updatedAt: serverTimestamp(),
      });
    } else if (!pubSnap.exists()) {
      await setDoc(pubRef, {
        uid,
        name: clip(driver.name, 80, 'Safar-e-Kashmir Driver'),
        city: validCity(driver.city),
        vehicleType: validVehicle(driver.vehicleType),
        vehicleModel: clip(driver.vehicleModel, 80, 'Suzuki Alto'),
        plateNumber: clip(driver.plateNumber.toUpperCase().length >= 2 ? driver.plateNumber.toUpperCase() : 'AJK-1000', 24, 'AJK-1000'),
        photo: clip(driver.photo, 500, DRIVER_AVATARS[0]),
        status: 'Pending',
        isOnline: false,
        rating: 5.0,
        totalTrips: 0,
        x: Number(driver.x) || 50,
        y: Number(driver.y) || 50,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const privRef = doc(db, 'drivers_private', uid);
    const privSnap = await getDoc(privRef);
    const safePhone = driver.phone.trim().length >= 4 ? driver.phone : '0345-0000000';
    const verifiedFlag = Boolean(driver.phoneVerified && auth.currentUser?.phoneNumber);
    if (!privSnap.exists()) {
      const safeCnic = driver.cnic.trim().length >= 5 ? driver.cnic : '82201-0000000-1';
      await setDoc(privRef, {
        uid,
        phone: clip(safePhone, 24, '0345-0000000'),
        phoneVerified: verifiedFlag,
        cnic: clip(safeCnic, 24, '82201-0000000-1'),
        licenseDoc: clip(driver.licenseDoc, 120, 'Uploaded-DL.jpg'),
        vehicleDoc: clip(driver.vehicleDoc, 120, 'Uploaded-Reg.jpg'),
        walletBalance: 0,
        totalEarnings: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privRef, {
        phone: clip(safePhone, 24, '0345-0000000'),
        phoneVerified: verifiedFlag,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${pubPath} / ${privPath}`);
  }
}

export async function syncCreateRideToCloud(ride: Ride): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const uid = sanitizeId(auth.currentUser.uid);
  const rideId = sanitizeId(ride.id);
  const path = `rides/${rideId}`;
  const pickupCoords = getPlaceLatLng(ride.pickup);
  const dropoffCoords = getPlaceLatLng(ride.dropoff);
  try {
    const payload: Record<string, unknown> = {
      id: rideId,
      serviceType: ride.serviceType || 'ride',
      passengerUid: uid,
      passengerName: clip(ride.passengerName, 80, 'Safar-e-Kashmir Rider'),
      passengerRating: Math.min(5, Math.max(1, Number(ride.passengerRating) || 5)),
      vehicleType: validVehicle(ride.vehicleType),
      city: validCity(ride.city),
      pickupName: clip(ride.pickup.name, 140, 'Pickup'),
      pickupTown: clip(ride.pickup.town, 80, ride.city || 'Muzaffarabad'),
      pickupArea: clip(ride.pickup.area, 140, ride.pickup.town || ride.city || 'Muzaffarabad'),
      pickupLat: Number(pickupCoords.lat),
      pickupLng: Number(pickupCoords.lng),
      dropoffName: clip(ride.dropoff.name, 140, 'Dropoff'),
      dropoffTown: clip(ride.dropoff.town, 80, ride.city || 'Muzaffarabad'),
      dropoffArea: clip(ride.dropoff.area, 140, ride.dropoff.town || ride.city || 'Muzaffarabad'),
      dropoffLat: Number(dropoffCoords.lat),
      dropoffLng: Number(dropoffCoords.lng),
      distanceKm: Math.max(0, Number(ride.distanceKm) || 1),
      suggestedFare: Math.max(0, Number(ride.suggestedFare) || 100),
      offeredFare: Math.max(50, Number(ride.offeredFare) || 100),
      finalFare: Math.max(50, Number(ride.finalFare) || 100),
      commissionAmount: 0,
      driverPayout: 0,
      payoutSettled: false,
      paymentMethod: ride.paymentMethod || 'cash',
      status: 'searching',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (ride.promoCode) payload.promoCode = clip(ride.promoCode, 24);
    if (typeof ride.discountAmount === 'number') payload.discountAmount = Math.max(0, ride.discountAmount);
    if (ride.courierDetails) {
      payload.courierType = clip(ride.courierDetails.parcelType, 80, 'Parcel');
      payload.courierSize = ride.courierDetails.packageSize;
      payload.courierRecipientName = clip(ride.courierDetails.recipientName, 80, 'Receiver');
      payload.courierFragile = Boolean(ride.courierDetails.fragile);
    }
    if (ride.intercityDetails) {
      payload.intercityMode = ride.intercityDetails.rideShareMode;
      payload.intercitySeats = Math.min(8, Math.max(1, ride.intercityDetails.seats));
    }
    await setDoc(doc(db, 'rides', rideId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncSubmitOfferToCloud(
  rideIdRaw: string,
  passengerUidRaw: string,
  offer: RideOffer
): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const rideId = sanitizeId(rideIdRaw);
  const offerId = sanitizeId(offer.id);
  const driverUid = sanitizeId(auth.currentUser.uid);
  const passengerUid = sanitizeId(passengerUidRaw);
  const path = `rides/${rideId}/offers/${offerId}`;
  try {
    await setDoc(doc(db, 'rides', rideId, 'offers', offerId), {
      rideId,
      passengerUid,
      driverUid,
      driverName: clip(offer.driverName, 80, 'Driver'),
      driverPhoto: clip(offer.driverPhoto, 500, DRIVER_AVATARS[0]),
      driverRating: Math.min(5, Math.max(1, Number(offer.driverRating) || 5)),
      driverTrips: Math.max(0, Number(offer.driverTrips) || 0),
      vehicleType: validVehicle(offer.vehicleType),
      vehicleModel: clip(offer.vehicleModel, 80, 'Car'),
      plateNumber: clip(offer.plateNumber, 24, 'AJK-100'),
      etaMinutes: Math.min(180, Math.max(1, Number(offer.etaMinutes) || 3)),
      offeredFare: Math.max(50, Number(offer.offeredFare) || 100),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncAcceptOfferToCloud(
  rideIdRaw: string,
  offer: RideOffer,
  finalFare: number
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const rideId = sanitizeId(rideIdRaw);
  const offerId = sanitizeId(offer.id);
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      status: 'driver_arriving',
      driverUid: sanitizeId(offer.driverId),
      driverName: clip(offer.driverName, 80, 'Driver'),
      driverPhoto: clip(offer.driverPhoto, 500, DRIVER_AVATARS[0]),
      driverRating: Math.min(5, Math.max(1, Number(offer.driverRating) || 5)),
      vehicleModel: clip(offer.vehicleModel, 80, 'Car'),
      plateNumber: clip(offer.plateNumber, 24, 'AJK-100'),
      finalFare: Math.max(50, Number(finalFare) || 100),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'rides', rideId, 'offers', offerId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncDeclineOfferToCloud(
  rideIdRaw: string,
  offerIdRaw: string
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const rideId = sanitizeId(rideIdRaw);
  const offerId = sanitizeId(offerIdRaw);
  const path = `rides/${rideId}/offers/${offerId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId, 'offers', offerId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncDirectAcceptRideToCloud(
  rideIdRaw: string,
  driver: Driver,
  finalFare: number
): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const rideId = sanitizeId(rideIdRaw);
  const driverUid = sanitizeId(auth.currentUser.uid);
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      status: 'driver_arriving',
      driverUid,
      driverName: clip(driver.name, 80, 'Driver'),
      driverPhoto: clip(driver.photo, 500, DRIVER_AVATARS[0]),
      driverRating: Math.min(5, Math.max(1, Number(driver.rating) || 5)),
      vehicleModel: clip(driver.vehicleModel, 80, 'Car'),
      plateNumber: clip(driver.plateNumber, 24, 'AJK-100'),
      finalFare: Math.max(50, Number(finalFare) || 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncRaiseFareToCloud(
  rideIdRaw: string,
  offeredFare: number,
  finalFare: number
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const rideId = sanitizeId(rideIdRaw);
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      offeredFare: Math.max(50, offeredFare),
      finalFare: Math.max(50, finalFare),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncRideStatusToCloud(params: {
  rideId: string;
  status: Ride['status'];
  commissionAmount: number;
  driverPayout: number;
  driverUid?: string;
  newWalletBalance?: number;
  newTotalEarnings?: number;
  newTotalTrips?: number;
  minWalletBalance?: number;
  commissionTx?: WalletTransaction | null;
}): Promise<void> {
  if (!isLiveCloudUser()) return;
  const rideId = sanitizeId(params.rideId);
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      status: params.status,
      commissionAmount: Math.max(0, params.commissionAmount),
      driverPayout: Math.max(0, params.driverPayout),
      updatedAt: serverTimestamp(),
    });
    if (params.status === 'completed' && params.driverUid) {
      const drvUid = sanitizeId(params.driverUid);
      if (typeof params.newWalletBalance === 'number' && typeof params.newTotalEarnings === 'number') {
        await updateDoc(doc(db, 'drivers_private', drvUid), {
          walletBalance: params.newWalletBalance,
          totalEarnings: Math.max(0, params.newTotalEarnings),
          updatedAt: serverTimestamp(),
        });
      }
      if (typeof params.newTotalTrips === 'number') {
        await updateDoc(doc(db, 'drivers_public', drvUid), {
          totalTrips: Math.max(0, params.newTotalTrips),
          isOnline:
            typeof params.newWalletBalance === 'number' &&
            typeof params.minWalletBalance === 'number' &&
            params.newWalletBalance < params.minWalletBalance
              ? false
              : true,
          updatedAt: serverTimestamp(),
        });
      }
      if (params.commissionTx) {
        const txId = sanitizeId(params.commissionTx.id);
        await setDoc(doc(db, 'wallet_transactions', txId), {
          driverUid: drvUid,
          driverName: clip(params.commissionTx.driverName, 80, 'Driver'),
          type: 'commission_deduction',
          amount: params.commissionTx.amount,
          balanceAfter: params.commissionTx.balanceAfter,
          note: clip(params.commissionTx.note, 240, 'Commission deducted'),
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncCancelRideToCloud(
  rideIdRaw: string,
  reason: string,
  cancelledBy: 'passenger' | 'driver' | 'admin'
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const rideId = sanitizeId(rideIdRaw);
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      status: 'cancelled',
      cancelReason: clip(reason, 240, 'Cancelled'),
      cancelledBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncRateRideToCloud(
  rideIdRaw: string,
  rating: number,
  comment: string
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const rideId = sanitizeId(rideIdRaw);
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      passengerRatingGiven: Math.min(5, Math.max(1, rating)),
      passengerComment: clip(comment, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncChatMessageToCloud(params: {
  rideId: string;
  passengerUid: string;
  driverUid: string;
  messageId: string;
  senderRole: 'passenger' | 'driver';
  senderName: string;
  text: string;
}): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const rideId = sanitizeId(params.rideId);
  const msgId = sanitizeId(params.messageId);
  const path = `rides/${rideId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'rides', rideId, 'messages', msgId), {
      passengerUid: sanitizeId(params.passengerUid),
      driverUid: sanitizeId(params.driverUid),
      senderUid: sanitizeId(auth.currentUser.uid),
      senderRole: params.senderRole,
      senderName: clip(params.senderName, 80, 'User'),
      text: clip(params.text, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncDriverOnlineToCloud(driverUidRaw: string, isOnline: boolean): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(driverUidRaw);
  const path = `drivers_public/${uid}`;
  try {
    await updateDoc(doc(db, 'drivers_public', uid), {
      isOnline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncUpdateDriverPositionToCloud(
  driverUidRaw: string,
  x: number,
  y: number
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(driverUidRaw);
  const path = `drivers_public/${uid}`;
  try {
    await updateDoc(doc(db, 'drivers_public', uid), {
      x: Math.min(100, Math.max(0, Number(x.toFixed(2)))),
      y: Math.min(100, Math.max(0, Number(y.toFixed(2)))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncAdminSettlePayoutToCloud(
  driverUidRaw: string,
  driverName: string,
  settledAmount: number,
  txIdRaw: string
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(driverUidRaw);
  const txId = sanitizeId(txIdRaw);
  const path = `drivers_private/${uid}`;
  try {
    await updateDoc(doc(db, 'drivers_private', uid), {
      walletBalance: 0,
      updatedAt: serverTimestamp(),
    });
    if (settledAmount !== 0) {
      await setDoc(doc(db, 'wallet_transactions', txId), {
        driverUid: uid,
        driverName: clip(driverName, 80, 'Driver'),
        type: 'admin_adjustment',
        method: 'cash_office',
        amount: -settledAmount,
        balanceAfter: 0,
        note: clip(`Payout settled (Rs. ${settledAmount})`, 240, 'Payout settled'),
        createdAt: serverTimestamp(),
      });
    }
    const ridesSnap = await getDocs(
      query(
        collection(db, 'rides'),
        where('driverUid', '==', uid),
        where('status', '==', 'completed')
      )
    );
    await Promise.all(
      ridesSnap.docs.map((rideDoc) =>
        updateDoc(rideDoc.ref, {
          payoutSettled: true,
          updatedAt: serverTimestamp(),
        })
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncDriverWalletTopupToCloud(
  driverUidRaw: string,
  nextBalance: number,
  tx: WalletTransaction
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(driverUidRaw);
  const txId = sanitizeId(tx.id);
  const path = `drivers_private/${uid}`;
  try {
    await updateDoc(doc(db, 'drivers_private', uid), {
      walletBalance: nextBalance,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'wallet_transactions', txId), {
      driverUid: uid,
      driverName: clip(tx.driverName, 80, 'Driver'),
      type: tx.type,
      method: tx.method || 'jazzcash',
      amount: tx.amount,
      balanceAfter: nextBalance,
      note: clip(tx.note, 240, 'Wallet transaction'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncSOSToCloud(alert: SOSAlert): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const alertId = sanitizeId(alert.id);
  const path = `sos_alerts/${alertId}`;
  try {
    await setDoc(doc(db, 'sos_alerts', alertId), {
      reporterUid: sanitizeId(auth.currentUser.uid),
      rideId: sanitizeId(alert.rideId),
      triggeredBy: alert.triggeredBy,
      passengerName: clip(alert.passengerName, 80, 'Passenger'),
      driverName: clip(alert.driverName, 80, 'Driver'),
      city: validCity(alert.city),
      locationLabel: clip(alert.locationLabel, 160, alert.city),
      x: Number(alert.x) || 50,
      y: Number(alert.y) || 50,
      status: 'Active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncTicketToCloud(ticket: SupportTicket): Promise<void> {
  if (!isLiveCloudUser() || !auth.currentUser) return;
  const ticketId = sanitizeId(ticket.id);
  const path = `support_tickets/${ticketId}`;
  try {
    const payload: Record<string, unknown> = {
      senderUid: sanitizeId(auth.currentUser.uid),
      senderRole: ticket.senderRole,
      senderName: clip(ticket.senderName, 80, 'User'),
      subject: clip(ticket.subject, 140, 'Support Inquiry'),
      message: clip(ticket.message, 1000, 'Details'),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (ticket.rideId) payload.rideId = sanitizeId(ticket.rideId);
    await setDoc(doc(db, 'support_tickets', ticketId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncAdminDriverStatusToCloud(
  driverUidRaw: string,
  status: Driver['status'],
  reason?: string
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(driverUidRaw);
  const path = `drivers_public/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'Rejected' || status === 'Suspended') {
      payload.isOnline = false;
    }
    if (reason) payload.rejectionReason = clip(reason, 240);
    await updateDoc(doc(db, 'drivers_public', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncPricingConfigToCloud(pricing: PricingSettings): Promise<void> {
  if (!isLiveCloudUser()) return;
  const path = 'config/pricing';
  try {
    await setDoc(doc(db, 'config', 'pricing'), {
      commissionPercent: pricing.commissionPercent,
      minWalletBalance: pricing.minWalletBalance,
      minOfferPercentDelta: pricing.minOfferPercentDelta,
      maxOfferPercentDelta: pricing.maxOfferPercentDelta,
      vehicles: pricing.vehicles,
      serviceAreas: pricing.serviceAreas,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPromoToCloud(promo: PromoCode): Promise<void> {
  if (!isLiveCloudUser()) return;
  const id = sanitizeId(promo.id);
  const path = `promos/${id}`;
  try {
    await setDoc(doc(db, 'promos', id), {
      code: clip(promo.code.toUpperCase().replace(/[^A-Z0-9_-]/g, ''), 24, 'KASHGO'),
      discountPercent: Math.min(90, Math.max(1, promo.discountPercent)),
      maxDiscountPkr: Math.max(10, promo.maxDiscountPkr),
      enabled: Boolean(promo.enabled),
      usageCount: Math.max(0, promo.usageCount || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAnnouncementToCloud(ann: Announcement): Promise<void> {
  if (!isLiveCloudUser()) return;
  const id = sanitizeId(ann.id);
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: clip(ann.title, 120, 'Update'),
      message: clip(ann.message, 600, 'Announcement'),
      target: ann.target,
      sentBy: clip(ann.sentBy, 80, 'Super Admin'),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncAdminPassengerStatusToCloud(
  passengerUidRaw: string,
  status: Passenger['status']
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const uid = sanitizeId(passengerUidRaw);
  const path = `passengers/${uid}`;
  try {
    await updateDoc(doc(db, 'passengers', uid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncHandleSOSToCloud(
  sosIdRaw: string,
  notes: string,
  handledBy: string
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const sosId = sanitizeId(sosIdRaw);
  const path = `sos_alerts/${sosId}`;
  try {
    await updateDoc(doc(db, 'sos_alerts', sosId), {
      status: 'Handled',
      notes: clip(notes, 300, 'Verified safe'),
      handledBy: clip(handledBy, 80, 'Kashif Farooq (Owner)'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncReplyTicketToCloud(
  ticketIdRaw: string,
  adminReply: string,
  status: SupportTicket['status']
): Promise<void> {
  if (!isLiveCloudUser()) return;
  const ticketId = sanitizeId(ticketIdRaw);
  const path = `support_tickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'support_tickets', ticketId), {
      adminReply: clip(adminReply, 1000, 'Reviewed by Admin'),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedCloudDefaultsIfNeeded(
  pricing: PricingSettings,
  promos: PromoCode[],
  announcements: Announcement[]
): Promise<void> {
  if (!isLiveCloudUser()) return;
  try {
    const pricingSnap = await getDoc(doc(db, 'config', 'pricing'));
    if (!pricingSnap.exists()) {
      await syncPricingConfigToCloud(pricing);
      for (const promo of promos) {
        await syncPromoToCloud(promo);
      }
      for (const ann of announcements) {
        await syncAnnouncementToCloud(ann);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'config/pricing');
  }
}

export function subscribeRideSubcollections(
  ride: { id: string; passengerId: string; driverId?: string; status: Ride['status'] },
  uid: string,
  isAdminUser: boolean,
  onOffers: (rideId: string, offers: RideOffer[]) => void,
  onMessages: (rideId: string, messages: ChatMessage[]) => void
): () => void {
  const rideId = sanitizeId(ride.id);
  const unsubs: Array<() => void> = [];

  const offersQ = isAdminUser
    ? collection(db, 'rides', rideId, 'offers')
    : ride.passengerId === uid
    ? query(collection(db, 'rides', rideId, 'offers'), where('passengerUid', '==', uid))
    : query(collection(db, 'rides', rideId, 'offers'), where('driverUid', '==', uid));

  unsubs.push(
    onSnapshot(
      offersQ,
      (snap) => {
        const list: RideOffer[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              rideId: String(data.rideId || rideId),
              driverId: String(data.driverUid || ''),
              driverName: String(data.driverName || 'Driver'),
              driverPhoto: String(data.driverPhoto || DRIVER_AVATARS[0]),
              driverRating: Number(data.driverRating || 5),
              driverTrips: Number(data.driverTrips || 0),
              vehicleType: validVehicle(data.vehicleType),
              vehicleModel: String(data.vehicleModel || 'Car'),
              plateNumber: String(data.plateNumber || 'AJK-100'),
              etaMinutes: Number(data.etaMinutes || 3),
              offeredFare: Number(data.offeredFare || 100),
              status: (data.status as RideOffer['status']) || 'pending',
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        onOffers(rideId, list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `rides/${rideId}/offers`)
    )
  );

  if (isAdminUser || ride.passengerId === uid || ride.driverId === uid) {
    const msgsQ = isAdminUser
      ? collection(db, 'rides', rideId, 'messages')
      : ride.passengerId === uid
      ? query(collection(db, 'rides', rideId, 'messages'), where('passengerUid', '==', uid))
      : query(collection(db, 'rides', rideId, 'messages'), where('driverUid', '==', uid));

    unsubs.push(
      onSnapshot(
        msgsQ,
        (snap) => {
          const list: ChatMessage[] = snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                senderRole: (data.senderRole as 'passenger' | 'driver') || 'passenger',
                senderName: String(data.senderName || 'User'),
                text: String(data.text || ''),
                timestamp: toIso(data.createdAt),
              };
            })
            .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
          onMessages(rideId, list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `rides/${rideId}/messages`)
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

function mapRideDoc(id: string, d: Record<string, unknown>): Ride {
  return {
    id,
    serviceType: (d.serviceType as Ride['serviceType']) || 'ride',
    courierDetails: d.courierType
      ? {
          parcelType: String(d.courierType),
          packageSize: (d.courierSize as 'Small' | 'Medium' | 'Large') || 'Small',
          recipientName: d.courierRecipientName ? String(d.courierRecipientName) : 'Receiver',
          recipientPhone: '',
          fragile: Boolean(d.courierFragile),
        }
      : undefined,
    intercityDetails: d.intercityMode
      ? {
          rideShareMode: d.intercityMode as 'private' | 'shared',
          seats: Number(d.intercitySeats || 1),
        }
      : undefined,
    passengerId: String(d.passengerUid || ''),
    passengerName: String(d.passengerName || 'Rider'),
    passengerPhone: '',
    passengerRating: Number(d.passengerRating || 5),
    driverId: d.driverUid ? String(d.driverUid) : undefined,
    driverName: d.driverName ? String(d.driverName) : undefined,
    driverPhoto: d.driverPhoto ? String(d.driverPhoto) : undefined,
    driverRating: d.driverRating ? Number(d.driverRating) : undefined,
    vehicleType: validVehicle(d.vehicleType),
    vehicleModel: d.vehicleModel ? String(d.vehicleModel) : undefined,
    plateNumber: d.plateNumber ? String(d.plateNumber) : undefined,
    city: validCity(d.city),
    pickup: {
      id: `p-${id}`,
      name: String(d.pickupName || 'Pickup'),
      nameUr: String(d.pickupName || 'Pickup'),
      town: String(d.pickupTown || d.city || 'Muzaffarabad'),
      city: validCity(d.city),
      area: String(d.pickupArea || 'City'),
      x: 50,
      y: 50,
      lat: Number(d.pickupLat || 34.37),
      lng: Number(d.pickupLng || 73.47),
    },
    dropoff: {
      id: `d-${id}`,
      name: String(d.dropoffName || 'Dropoff'),
      nameUr: String(d.dropoffName || 'Dropoff'),
      town: String(d.dropoffTown || d.city || 'Muzaffarabad'),
      city: validCity(d.city),
      area: String(d.dropoffArea || 'City'),
      x: 50,
      y: 50,
      lat: Number(d.dropoffLat || 34.38),
      lng: Number(d.dropoffLng || 73.48),
    },
    distanceKm: Number(d.distanceKm || 1),
    suggestedFare: Number(d.suggestedFare || 100),
    offeredFare: Number(d.offeredFare || 100),
    finalFare: Number(d.finalFare || 100),
    commissionAmount: Number(d.commissionAmount || 0),
    driverPayout: Number(d.driverPayout || 0),
    payoutSettled: Boolean(d.payoutSettled),
    paymentMethod: (d.paymentMethod as Ride['paymentMethod']) || 'cash',
    promoCode: d.promoCode ? String(d.promoCode) : undefined,
    discountAmount: typeof d.discountAmount === 'number' ? d.discountAmount : undefined,
    status: (d.status as Ride['status']) || 'searching',
    cancelReason: d.cancelReason ? String(d.cancelReason) : undefined,
    cancelledBy: d.cancelledBy as Ride['cancelledBy'] | undefined,
    passengerRatingGiven:
      typeof d.passengerRatingGiven === 'number' ? d.passengerRatingGiven : undefined,
    passengerComment: d.passengerComment ? String(d.passengerComment) : undefined,
    offers: [],
    chatMessages: [],
    timeline: [
      {
        label: `Ride ${String(d.status || 'searching')}`,
        timestamp: toIso(d.updatedAt),
        actor: String(d.passengerName || 'System'),
      },
    ],
    createdAt: toIso(d.createdAt),
  };
}

export async function fetchPickupHeatmapRidesFromFirestore(
  cityFilter: CityName | 'all' = 'all'
): Promise<Ride[]> {
  if (!isLiveCloudUser()) return [];
  const ridesPath = 'rides';
  try {
    const q =
      cityFilter === 'all'
        ? collection(db, ridesPath)
        : query(collection(db, ridesPath), where('city', '==', cityFilter));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapRideDoc(d.id, d.data()))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ridesPath);
  }
}

export interface LiveCloudCallbacks {
  onPricing: (pricing: PricingSettings) => void;
  onPromos: (promos: PromoCode[]) => void;
  onAnnouncements: (anns: Announcement[]) => void;
  onPassengers: (passengers: Passenger[]) => void;
  onDrivers: (drivers: Driver[]) => void;
  onRides: (rides: Ride[]) => void;
  onWalletTransactions: (txs: WalletTransaction[]) => void;
  onSOS: (alerts: SOSAlert[]) => void;
  onTickets: (tickets: SupportTicket[]) => void;
}

export function subscribeLiveCloudData(
  uid: string,
  isAdminUser: boolean,
  callbacks: LiveCloudCallbacks
): () => void {
  const unsubs: Array<() => void> = [];

  // Pricing doc
  unsubs.push(
    onSnapshot(
      doc(db, 'config', 'pricing'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<PricingSettings>;
          if (typeof d.commissionPercent === 'number' && d.vehicles && d.serviceAreas) {
            callbacks.onPricing(d as PricingSettings);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'config/pricing')
    )
  );

  // Promos
  const promosQ = isAdminUser
    ? collection(db, 'promos')
    : query(collection(db, 'promos'), where('enabled', '==', true));
  unsubs.push(
    onSnapshot(
      promosQ,
      (snap) => {
        const list: PromoCode[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            code: String(data.code || ''),
            discountPercent: Number(data.discountPercent || 10),
            maxDiscountPkr: Number(data.maxDiscountPkr || 100),
            enabled: Boolean(data.enabled),
            usageCount: Number(data.usageCount || 0),
          };
        });
        if (list.length > 0 || isAdminUser) callbacks.onPromos(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'promos')
    )
  );

  // Announcements
  const annQ = query(
    collection(db, 'announcements'),
    where('target', 'in', ['all', 'passengers', 'drivers'])
  );
  unsubs.push(
    onSnapshot(
      annQ,
      (snap) => {
        const list: Announcement[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title || ''),
              message: String(data.message || ''),
              target: (data.target as Announcement['target']) || 'all',
              sentBy: String(data.sentBy || 'Admin'),
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callbacks.onAnnouncements(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
    )
  );

  // Passengers (admin gets all, user gets own doc)
  const psgQ = isAdminUser
    ? collection(db, 'passengers')
    : query(collection(db, 'passengers'), where('uid', '==', uid));
  unsubs.push(
    onSnapshot(
      psgQ,
      (snap) => {
        const list: Passenger[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || 'Rider'),
            phone: String(data.phone || ''),
            phoneVerified: Boolean(data.phoneVerified),
            city: validCity(data.city),
            rating: Number(data.rating || 5),
            totalRides: Number(data.totalRides || 0),
            status: (data.status as Passenger['status']) || 'Active',
            savedPlaces: [
              { label: 'Home', place: KASHMIR_PLACES[0] },
              { label: 'Work', place: KASHMIR_PLACES[4] },
            ],
            joinedAt: toIso(data.createdAt),
          };
        });
        callbacks.onPassengers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'passengers')
    )
  );

  // Drivers public + private merge (separate maps per query so suspensions/removals update cleanly)
  let adminPubMap: Record<string, Record<string, unknown>> = {};
  let approvedPubMap: Record<string, Record<string, unknown>> = {};
  let ownPubMap: Record<string, Record<string, unknown>> = {};
  let privMap: Record<string, Record<string, unknown>> = {};

  const emitDrivers = () => {
    const pubSource = isAdminUser ? adminPubMap : { ...approvedPubMap, ...ownPubMap };
    const merged: Driver[] = Object.entries(pubSource).map(([id, p]) => {
      const priv = privMap[id] || {};
      return {
        id,
        name: String(p.name || 'Driver'),
        phone: String(priv.phone || ''),
        phoneVerified: Boolean(priv.phoneVerified),
        cnic: String(priv.cnic || ''),
        city: validCity(p.city),
        vehicleType: validVehicle(p.vehicleType),
        vehicleModel: String(p.vehicleModel || 'Car'),
        plateNumber: String(p.plateNumber || 'AJK-100'),
        photo: String(p.photo || DRIVER_AVATARS[0]),
        licenseDoc: String(priv.licenseDoc || ''),
        vehicleDoc: String(priv.vehicleDoc || ''),
        status: (p.status as Driver['status']) || 'Pending',
        rejectionReason: p.rejectionReason ? String(p.rejectionReason) : undefined,
        isOnline: Boolean(p.isOnline),
        rating: Number(p.rating || 5),
        totalTrips: Number(p.totalTrips || 0),
        totalEarnings: Number(priv.totalEarnings || 0),
        walletBalance: Number(priv.walletBalance || 0),
        x: Number(p.x || 50),
        y: Number(p.y || 50),
        joinedAt: toIso(p.createdAt),
      };
    });
    callbacks.onDrivers(merged);
  };

  if (isAdminUser) {
    unsubs.push(
      onSnapshot(
        collection(db, 'drivers_public'),
        (snap) => {
          adminPubMap = {};
          snap.docs.forEach((d) => {
            adminPubMap[d.id] = d.data();
          });
          emitDrivers();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'drivers_public')
      )
    );
    unsubs.push(
      onSnapshot(
        collection(db, 'drivers_private'),
        (snap) => {
          privMap = {};
          snap.docs.forEach((d) => {
            privMap[d.id] = d.data();
          });
          emitDrivers();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'drivers_private')
      )
    );
  } else {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'drivers_public'), where('status', '==', 'Approved')),
        (snap) => {
          approvedPubMap = {};
          snap.docs.forEach((d) => {
            approvedPubMap[d.id] = d.data();
          });
          emitDrivers();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'drivers_public')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'drivers_public'), where('uid', '==', uid)),
        (snap) => {
          ownPubMap = {};
          snap.docs.forEach((d) => {
            ownPubMap[d.id] = d.data();
          });
          emitDrivers();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'drivers_public')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'drivers_private'), where('uid', '==', uid)),
        (snap) => {
          privMap = {};
          snap.docs.forEach((d) => {
            privMap[d.id] = d.data();
          });
          emitDrivers();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'drivers_private')
      )
    );
  }

  // Rides (separate per-query maps so claimed/completed searching rides disappear immediately)
  let adminRideMap: Record<string, Ride> = {};
  let psgRidesMap: Record<string, Ride> = {};
  let searchingRidesMap: Record<string, Ride> = {};
  let drvRidesMap: Record<string, Ride> = {};

  const emitRides = () => {
    const mergedMap = isAdminUser
      ? adminRideMap
      : { ...searchingRidesMap, ...psgRidesMap, ...drvRidesMap };
    const arr = Object.values(mergedMap).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    callbacks.onRides(arr);
  };

  if (isAdminUser) {
    unsubs.push(
      onSnapshot(
        collection(db, 'rides'),
        (snap) => {
          adminRideMap = {};
          snap.docs.forEach((d) => {
            adminRideMap[d.id] = mapRideDoc(d.id, d.data());
          });
          emitRides();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rides')
      )
    );
  } else {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'rides'), where('passengerUid', '==', uid)),
        (snap) => {
          psgRidesMap = {};
          snap.docs.forEach((d) => {
            psgRidesMap[d.id] = mapRideDoc(d.id, d.data());
          });
          emitRides();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rides')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'rides'), where('status', '==', 'searching')),
        (snap) => {
          searchingRidesMap = {};
          snap.docs.forEach((d) => {
            searchingRidesMap[d.id] = mapRideDoc(d.id, d.data());
          });
          emitRides();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rides')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'rides'), where('driverUid', '==', uid)),
        (snap) => {
          drvRidesMap = {};
          snap.docs.forEach((d) => {
            drvRidesMap[d.id] = mapRideDoc(d.id, d.data());
          });
          emitRides();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rides')
      )
    );
  }

  // Wallet transactions
  const wtxQ = isAdminUser
    ? collection(db, 'wallet_transactions')
    : query(collection(db, 'wallet_transactions'), where('driverUid', '==', uid));
  unsubs.push(
    onSnapshot(
      wtxQ,
      (snap) => {
        const list: WalletTransaction[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              driverId: String(data.driverUid || ''),
              driverName: String(data.driverName || 'Driver'),
              type: (data.type as WalletTransaction['type']) || 'topup',
              method: data.method as WalletTransaction['method'],
              amount: Number(data.amount || 0),
              balanceAfter: Number(data.balanceAfter || 0),
              note: String(data.note || ''),
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callbacks.onWalletTransactions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wallet_transactions')
    )
  );

  // SOS Alerts
  const sosQ = isAdminUser
    ? collection(db, 'sos_alerts')
    : query(collection(db, 'sos_alerts'), where('reporterUid', '==', uid));
  unsubs.push(
    onSnapshot(
      sosQ,
      (snap) => {
        const list: SOSAlert[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              rideId: String(data.rideId || ''),
              triggeredBy: (data.triggeredBy as 'passenger' | 'driver') || 'passenger',
              passengerName: String(data.passengerName || 'Passenger'),
              passengerPhone: '',
              driverName: data.driverName ? String(data.driverName) : undefined,
              city: validCity(data.city),
              locationLabel: String(data.locationLabel || ''),
              x: Number(data.x || 50),
              y: Number(data.y || 50),
              status: (data.status as 'Active' | 'Handled') || 'Active',
              notes: data.notes ? String(data.notes) : undefined,
              handledBy: data.handledBy ? String(data.handledBy) : undefined,
              createdAt: toIso(data.createdAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callbacks.onSOS(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sos_alerts')
    )
  );

  // Support Tickets
  const tktQ = isAdminUser
    ? collection(db, 'support_tickets')
    : query(collection(db, 'support_tickets'), where('senderUid', '==', uid));
  unsubs.push(
    onSnapshot(
      tktQ,
      (snap) => {
        const list: SupportTicket[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              senderRole: (data.senderRole as 'passenger' | 'driver') || 'passenger',
              senderId: String(data.senderUid || ''),
              senderName: String(data.senderName || 'User'),
              senderPhone: '',
              rideId: data.rideId ? String(data.rideId) : undefined,
              subject: String(data.subject || ''),
              message: String(data.message || ''),
              status: (data.status as SupportTicket['status']) || 'Open',
              adminReply: data.adminReply ? String(data.adminReply) : undefined,
              createdAt: toIso(data.createdAt),
              updatedAt: toIso(data.updatedAt),
            };
          })
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callbacks.onTickets(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'support_tickets')
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}
