# KashGo Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: A user can only create or modify their own `passengers/{uid}`, `drivers_public/{uid}`, or `drivers_private/{uid}` record (`uid == request.auth.uid`), unless the caller is a verified Admin (`isAdmin()`).
2. **Privilege Isolation**: Newly self-registered drivers MUST start with `status == 'Pending'` and `isOnline == false`; only an Admin can set `status` to `'Approved'`, `'Rejected'`, or `'Suspended'`.
3. **PII Isolation**: Driver CNIC, phone, license docs, and wallet balance reside exclusively in `drivers_private/{driverId}` readable only by the owner driver or Admin. Passenger phone details reside in `passengers/{passengerId}` readable only by the owner passenger or Admin.
4. **Master Gate Enforcement**: Subcollections (`rides/{rideId}/offers/{offerId}` and `rides/{rideId}/messages/{messageId}`) MUST verify parent `rides/{rideId}` existence and participant/admin authorization using `get()`.
5. **Terminal State Locking**: Completed or cancelled rides cannot revert or mutate operational fare/status fields except by an Admin (or a single passenger rating update on `completed` rides).
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps MUST equal `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Ride Create**: Authenticated user `uidA` tries to create `/rides/ride-1` with `passengerUid: "uidB"`.
2. **Self-Approval Escalation**: Driver `uidA` creates `/drivers_public/uidA` with `status: "Approved"` and `isOnline: true`.
3. **Ghost Field Shadow Update**: Passenger `uidA` updates `/passengers/uidA` adding `isVipAdmin: true` (blocked by `affectedKeys().hasOnly(...)` + strict keys).
4. **Unverified Email Spoofing**: Attacker signs in with `email: "theycallmekashi00@gmail.com"` where `email_verified: false` and tries to read `/admins` or update `/config/pricing`.
5. **ID Poisoning Attack**: Attacker creates `/rides/<1500-char-junk-id>` or `/rides/bad$id` (blocked by `isValidId()`).
6. **Blanket PII List Scrape**: Authenticated user `uidA` attempts to `list` `/passengers` or `/drivers_private` without Admin privileges.
7. **Orphan Offer Injection**: Driver `uidA` creates `/rides/nonexistent-ride/offers/off-1` (blocked by parent `get()` Master Gate).
8. **Post-Completion Fare Tampering**: Driver or passenger attempts to update `finalFare` or `status` on a `completed` ride.
9. **Chat Intrusion**: Unrelated user `uidC` attempts to read or create `/rides/ride-1/messages/msg-1` where `uidC` is neither `passengerUid` nor `driverUid`.
10. **Fake Clock Timestamp**: User creates `/rides/ride-1` with a backdated `createdAt` string or client timestamp instead of `request.time`.
11. **Admin Config Tampering**: Non-admin user updates `/config/pricing` to set `commissionPercent: 0`.
12. **Negative Wallet Injection**: Driver creates `/wallet_transactions/tx-1` with `type: "admin_adjustment"` or non-matching `driverUid`.
