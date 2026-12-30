export type Role = 'passenger' | 'driver' | 'admin';

export type Language = 'en' | 'ur';

export type VehicleType = 'bike' | 'rickshaw' | 'car' | 'ac_car';

export type CityName = 'Muzaffarabad' | 'Mirpur' | 'Kotli' | 'Bagh' | 'Rawalakot';

export type RideStatus =
  | 'searching'
  | 'driver_arriving'
  | 'driver_arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type DriverApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Suspended';

export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa';

export type PlaceCategory = 'stop' | 'school' | 'hospital' | 'hotel' | 'store';

export type ServiceType = 'ride' | 'intercity' | 'courier';

export interface CourierDetails {
  parcelType: string;
  packageSize: 'Small' | 'Medium' | 'Large';
  recipientName: string;
  recipientPhone: string;
  fragile?: boolean;
  instructions?: string;
}

export interface IntercityDetails {
  rideShareMode: 'private' | 'shared';
  seats: number;
}

export interface Place {
  id: string;
  name: string;
  nameUr: string;
  town: string;
  city: CityName;
  area: string;
  category?: PlaceCategory;
  x: number; // 0..100 coordinate on simulated map
  y: number; // 0..100 coordinate on simulated map
  lat?: number;
  lng?: number;
}

export interface ChatMessage {
  id: string;
  senderRole: 'passenger' | 'driver';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface RideOffer {
  id: string;
  rideId: string;
  driverId: string;
  driverName: string;
  driverPhoto: string;
  driverRating: number;
  driverTrips: number;
  vehicleType: VehicleType;
  vehicleModel: string;
  plateNumber: string;
  etaMinutes: number;
  offeredFare: number;
  status: 'pending' | 'accepted' | 'declined' | 'expired';
  createdAt: string;
}

export interface RideTimelineEvent {
  label: string;
  timestamp: string;
  actor: string;
}

export interface Ride {
  id: string;
  serviceType?: ServiceType;
  courierDetails?: CourierDetails;
  intercityDetails?: IntercityDetails;
  passengerId: string;
  passengerName: string;
  passengerPhone: string;
  passengerRating: number;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  driverPhoto?: string;
  driverRating?: number;
  vehicleType: VehicleType;
  vehicleModel?: string;
  plateNumber?: string;
  city: CityName;
  pickup: Place;
  dropoff: Place;
  distanceKm: number;
  suggestedFare: number;
  offeredFare: number;
  finalFare: number;
  commissionAmount: number;
  driverPayout: number;
  payoutSettled: boolean;
  paymentMethod: PaymentMethod;
  promoCode?: string;
  discountAmount?: number;
  status: RideStatus;
  cancelReason?: string;
  cancelledBy?: 'passenger' | 'driver' | 'admin';
  passengerRatingGiven?: number;
  passengerComment?: string;
  driverRatingGiven?: number;
  driverComment?: string;
  rideOtp?: string;
  commissionRatePercent?: number;
  commissionTierLabel?: string;
  scheduledAt?: string;
  isRoundTrip?: boolean;
  bookedForName?: string;
  bookedForPhone?: string;
  offers: RideOffer[];
  chatMessages: ChatMessage[];
  timeline: RideTimelineEvent[];
  createdAt: string;
  completedAt?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  phoneVerified?: boolean;
  cnic: string;
  city: CityName;
  vehicleType: VehicleType;
  vehicleModel: string;
  plateNumber: string;
  photo: string;
  licenseDoc: string;
  vehicleDoc: string;
  status: DriverApprovalStatus;
  rejectionReason?: string;
  isOnline: boolean;
  rating: number;
  totalTrips: number;
  totalEarnings: number;
  walletBalance: number;
  x: number;
  y: number;
  joinedAt: string;
  policyAcceptedAt?: string;
}

export interface SavedPlace {
  label: 'Home' | 'Work' | 'Other';
  place: Place;
}

export interface Passenger {
  id: string;
  name: string;
  phone: string;
  phoneVerified?: boolean;
  city: CityName;
  rating: number;
  totalRides: number;
  status: 'Active' | 'Blocked';
  savedPlaces: SavedPlace[];
  joinedAt: string;
}

export interface SOSAlert {
  id: string;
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
  status: 'Active' | 'Handled';
  notes?: string;
  handledBy?: string;
  createdAt: string;
  handledAt?: string;
}

export interface SupportTicket {
  id: string;
  senderRole: 'passenger' | 'driver';
  senderId: string;
  senderName: string;
  senderPhone: string;
  rideId?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehiclePricing {
  vehicleType: VehicleType;
  label: string;
  labelUr: string;
  baseFare: number;
  perKmRate: number;
  minimumFare: number;
  enabled: boolean;
}

export interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  maxDiscountPkr: number;
  enabled: boolean;
  usageCount: number;
}

export interface PricingSettings {
  commissionPercent: number; // Standard commission % (<= premiumThresholdPkr, default 5%)
  premiumCommissionPercent?: number; // Premium commission % (> premiumThresholdPkr, default 10%)
  premiumThresholdPkr?: number; // Default Rs. 1,000
  onboardingZeroCommissionDays?: number; // Default 30 days 0% onboarding offer
  minWalletBalance: number;
  minOfferPercentDelta: number; // e.g. -30 means -30%
  maxOfferPercentDelta: number; // e.g. 50 means +50%
  vehicles: Record<VehicleType, VehiclePricing>;
  serviceAreas: Record<CityName, boolean>;
}

export interface WalletTransaction {
  id: string;
  driverId: string;
  driverName: string;
  type: 'commission_deduction' | 'topup' | 'admin_adjustment';
  method?: 'jazzcash' | 'easypaisa' | 'cash_office';
  amount: number; // negative for deduction, positive for credit
  balanceAfter: number;
  note: string;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  target: 'all' | 'passengers' | 'drivers';
  sentBy: string;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: 'Super Admin' | 'Support Agent';
  active: boolean;
  lastActive: string;
}

export interface ActivityLogEntry {
  id: string;
  category: 'ride' | 'driver' | 'sos' | 'admin' | 'support' | 'payment' | 'promo';
  actor: string;
  action: string;
  timestamp: string;
}
