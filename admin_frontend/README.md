# 🛡️ RideTag Admin & Operations Control Center (`QR_Admin`)

A dedicated, enterprise-grade Admin & Operations Panel built with **React 18, Vite, Tailwind CSS, Lucide Icons, and QR Code Engine** with full static mock data and local storage state persistence.

---

## 🚀 Quick Start

To run the admin panel locally:

```bash
cd QR_Admin
npm run dev
```

The portal will start on: **http://localhost:5176** (configured to not collide with `QR_Website` on port 5175).

---

## 📦 Core Management Modules Included

1. **Dashboard Overview (`OverviewView.jsx`)**
   - KPI metrics: Registered Owners, Active Fleet, Total QR Inventory, Active Dealers, Platform GMV.
   - Live Emergency SOS ticker for instant bystander scan resolution.
   - Interactive SVG activation velocity & sales trend charts.
   - Quick operational triggers: Batch Generate, Add Dealer, Onboard Customer, Print Sheet.

2. **Roles & Permissions RBAC (`RolesPermissionsView.jsx`)**
   - Role hierarchy: Superadmin, Operations Admin, Sales Lead, Field Dealer, Support Dispatcher, Auditor.
   - Fine-grained interactive permissions matrix across 6 operational categories.
   - Internal staff accounts directory with status badges and activity timestamps.

3. **Dealer & Field Seller Network (`SellersView.jsx`)**
   - Manage offline channel partners, car detailing hubs, and accessories shops.
   - Track allocated stock, sold/activated count, in-hand unsold stock, and conversion rate.
   - Commission calculation (e.g. ₹100 per activated sticker) and pending settlement ledger.
   - Interactive modals to register new dealers, allocate additional stock ranges, and view dealer dossiers.

4. **QR Code Engine & Sticker Inventory (`QrEngineView.jsx`)**
   - Batch generator with custom serial prefixes (`MH-`, `RT-`), starting number, quantity, and dealer assignment.
   - Full lifecycle management: `ACTIVE`, `ASSIGNED_TO_SELLER`, `UNCLAIMED`, `INACTIVE`, `SUSPENDED`.
   - Single QR Code inspector: Generates real scannable QR codes, copy scan URL, and download high-resolution PNG.
   - Print sticker sheets (formatted for 2.5" x 2.5" adhesive bumper/windshield vinyl labels).

5. **Customer & Fleet Registry (`CustomersFleetView.jsx`)**
   - Master directory of vehicle owners, verified phone numbers, and linked plates.
   - Vehicle classification: Cars/SUVs, 2-Wheelers, Commercial, EVs.
   - Primary emergency contacts configured for SOS alerts.
   - Document expiry compliance audit: Real-time badges for Insurance and PUC expiry (`Expired`, `Expiring in X days`, `Valid`).

6. **Live Emergency SOS & Incidents (`IncidentsSosView.jsx`)**
   - Live feed of bystander QR scans: Wrong/Blocked Parking, Accident SOS, Towing Alerts, Lights Left On.
   - Bystander action tracking (WhatsApp alert sent, 1-tap call made).
   - One-click incident resolution workflow (`PENDING` -> `RESOLVED`).

7. **Financials, Subscriptions & Payouts (`FinancialsView.jsx`)**
   - Gross Merchandise Value (GMV), dealer commission settlements, and net platform retention.
   - Subscription breakdown: 1-Year Standard (₹499), 3-Year Pro (₹999), Lifetime Safety (₹1,999).
   - Dealer payout settlements table with approval and transaction reference logging.

8. **Settings & System Audit Trail (`SettingsView.jsx`)**
   - Gateways configuration: WhatsApp Cloud API, Fast2SMS Priority Gateway, Twilio Virtual Call Masking.
   - Platform pricing and default dealer commission configuration.
   - Immutable audit trail recording every administrative action.

---

## 💾 Data Architecture & Persistence

All changes made in the UI (generating batches, allocating stock to dealers, changing QR statuses, resolving emergency tickets, and settling payouts) automatically synchronize with `localStorage` via `src/services/adminStorage.js`. 

To reset all data to default demo state at any time, click the **Refresh Icon** in the top header.
