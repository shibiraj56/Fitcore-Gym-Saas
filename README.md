# SR CODE LABS — Premium Multi-Tenant Gym Management SaaS (FitCore)

A modern, scalable, multi-tenant Gym Management SaaS platform built by **SR CODE LABS** for commercial fitness businesses, conditioning studios, and crossfit boxes.

---

## 1. Product Overview

SR CODE LABS Gym SaaS provides gym owners and staff with a unified operating system to manage day-to-day gym workflows while ensuring strict multi-tenant data isolation.

### Demo Tenants Out-of-the-Box
1. **Young Fitness (YF)** — High-Performance Strength & Conditioning facility in Hitech City, Hyderabad.
2. **Young Zone Fitness (YZF)** — Functional Training, CrossFit & Wellness Studio in Jubilee Hills, Hyderabad.

Both tenants run within the same application instance while their member rosters, check-in histories, invoices, staff records, and financial statements are strictly partitioned by tenant ID (`gymId`).

---

## 2. Key Modules & Capabilities

| Module | Core Features |
|---|---|
| **Executive Overview** | Live KPI cards (Members, Active Subscriptions, Today's Check-ins, Monthly Revenue in ₹), revenue trend charts, membership status breakdown, expiring soon watchlist, real-time front desk activity feed. |
| **Members Directory** | Member profile management, collision-free Member ID generation (`YF-1001`, `YZF-2001`), emergency contacts, membership status filters, search by name/ID/phone. |
| **Membership Plans** | Flexible packages (1, 3, 6, 12 months) with INR pricing, included privileges, and active/archived state. |
| **Active Subscriptions** | Member plan assignments, automated validity date calculations, renewal workflows, payment settlement tracking. |
| **Front Desk Attendance** | Ultra-fast check-in terminal designed for busy reception desks. Duplicate entry prevention per session, expiration warnings, and real-time attendance logs. |
| **Payments & Invoicing** | Financial ledger supporting UPI, Cash, Card, and Bank Transfer. Instant GST invoice generation and printable receipt view. |
| **Operating Expenses** | Track facility lease rent, electricity, equipment AMC, staff payroll, and calculate real Net Operating Income. |
| **Staff & Trainers** | Role-aware team directory (Managers, Certified Trainers, Receptionists) with compensation tracking. |
| **Business Audits & Reports** | Financial audits, membership distributions, attendance trends, and **authorized CSV data exports** (no fabricated records). |
| **Facility Settings** | Gym metadata, tax ID (GSTIN), receipt prefixes, address, and branding. |

---

## 3. Architecture & Design Direction

- **Visual Identity**:
  - Primary Sidebar: Deep midnight navy (`#101828`)
  - Main Workspace: Soft neutral canvas (`#F7F8FA`)
  - Cards: Crisp white with subtle borders (`#E4E7EC`)
  - Primary Accent: Refined emerald green (`#10B981`)
  - Typography: Inter sans-serif with 8-point spacing system
- **Icons**: Lucide React
- **Visualizations**: Recharts with custom tooltips and gradient area charts
- **Multi-Tenant Security**:
  - User profiles stored in `users/{uid}`.
  - Authorized tenant ID (`gymId`) loaded only from trusted server profile, never from client-controlled URLs or localStorage.
  - Immutable financial records and privilege escalation blocks implemented in `firestore.rules`.
  - Automated security tests verified in `scripts/test-tenant-isolation.js`.

---

## 4. Getting Started

### Prerequisites
- Node.js (v18+ or v24+)
- npm

### Installation & Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

3. Run the automated tenant isolation security audit:
   ```bash
   node scripts/test-tenant-isolation.js
   ```

4. Build production bundle:
   ```bash
   npm run build
   ```

---

## 5. Instant Demo Credentials

For demonstration, the application includes instant one-click demo credentials on the Login screen:

- **Young Fitness Owner**: `owner@youngfitness.in`
- **Young Zone Fitness Owner**: `owner@youngzone.in`
- Password: any demo password or click either tenant button directly.

---

## 6. Firebase & Production Deployment

To connect live Firebase infrastructure for `sr-code-labs-gym-saas`:
1. Copy `.env.example` to `.env`:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=sr-code-labs-gym-saas.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=sr-code-labs-gym-saas
   VITE_FIREBASE_STORAGE_BUCKET=sr-code-labs-gym-saas.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```
2. Deploy Firestore security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```

---

© 2026 **SR CODE LABS**. All rights reserved.
