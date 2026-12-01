# KashGo — Azad Kashmir Ride-Hailing & Fare Negotiation Prototype

KashGo is an interactive, three-role clickable prototype for ride-hailing across **Muzaffarabad, Mirpur, Kotli, Bagh, and Rawalakot (Azad Kashmir, Pakistan)**. Passengers propose their own fare in PKR (`Rs.`), drivers accept or counter-offer in real time, and the Admin control panel monitors and governs all activity from a single shared global store.

## Project Structure

- `/src/types/index.ts` — Strongly typed domain models (`Ride`, `RideOffer`, `Driver`, `Passenger`, `SOSAlert`, `SupportTicket`, `PricingSettings`, etc.)
- `/src/data/mockData.ts` — Seeded AJK landmarks, 25 drivers, 40 passengers, 80 past/active rides across 14 days, promos, tickets, and logs
- `/src/store/KashGoContext.tsx` — Single shared global React Context store syncing Passenger, Driver, and Admin in real time (plus Dark Mode and English/Urdu RTL)
- `/src/services/api.ts` — Clean backend-like service layer (`createRideRequest`, `submitOffer`, `acceptOffer`, `approveDriver`, `triggerSOS`, etc.) designed for straightforward migration to Firebase, Supabase, or REST + Flutter
- `/src/components/` — Reusable UI (`KashGoLogo`, `SimulatedMap`, `AdminCharts`, `Avatar`, `VehicleIcon`)
- `/src/pages/` — `LandingLogin`, `DemoSplitMode`, `passenger/PassengerApp`, `driver/DriverApp`, `admin/AdminApp`

## What Is Simulated vs. Production Requirements

### Currently Simulated in This Prototype
1. **Database & Realtime Sync**: Stored in a single client-side React Context store (`KashGoContext`) with seeded mock records.
2. **Authentication & OTP**: Any 4-digit OTP logs in passengers/drivers. Admin access is hidden from the main Passenger/Driver screen and can be opened via `/#admin`, `Ctrl + Shift + A` (`Cmd + Shift + A`), or tapping the KashGo logo 5 times (`admin@kashgo.pk` / `admin123`).
3. **Commission & Driver Wallet**: On every completed ride, `fare × commission%` (default `10%`) is automatically deducted from the driver's wallet. Drivers below the Admin-configured minimum wallet limit (default `Rs. 0`) cannot go Online until they top up via simulated JazzCash/Easypaisa or receive an Admin wallet adjustment.
4. **Maps & Geolocation**: `SimulatedMap` renders stylized AJK river/road geometry, local landmarks, moving driver markers, and interpolated route progress.
5. **Driver Offers**: When a passenger requests a ride, nearby approved online drivers automatically generate sequential offers (in addition to live manual offers from the Driver role).
6. **Document Uploads**: License and vehicle registration pickers capture filenames/UI state without uploading binary files to cloud storage.

### Required for Production Deployment
1. **Real Maps & Routing**: Integrate Google Maps Platform (Places Autocomplete, Directions API, Geolocation) or Mapbox with live GPS tracking over mountain terrain.
2. **SMS OTP & Auth**: Integrate Firebase Auth or a local Pakistani SMS gateway (e.g., Jazz/Telenor/Zong corporate SMS APIs) with rate-limiting and JWT sessions.
3. **Backend & Realtime Engine**: Replace `/src/services/api.ts` local state mutations with Firestore / Supabase Realtime / WebSockets for low-latency fare bidding, trip state transitions, and live chat.
4. **Push Notifications**: Integrate Firebase Cloud Messaging (FCM) / APNs for incoming ride requests, counter-offers, chat messages, and SOS alerts.
5. **Payments**: Integrate JazzCash, Easypaisa, and Raast/card gateways with server-side webhook verification and ledger reconciliation.
6. **Driver KYC & Security**: Implement encrypted cloud storage (S3 / Cloud Storage) for CNIC, driving license, and vehicle documents, plus NADRA/Excise verification workflows and role-based server-side authorization rules.
