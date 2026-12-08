# Light of Science · Jalpaiguri Unit Workspace
**Breakthrough Science Society (BSS) — Unified Unit Management & Field Operations Platform**

A responsive, database-backed progressive web platform built with Next.js (App Router), React, Tailwind CSS, PostgreSQL, Drizzle ORM, and Better Auth for **Light of Science (Breakthrough Science Society, Jalpaiguri Unit, West Bengal)**.

> 📄 **Specification:** See [PRD.md](./PRD.md) for the Product Requirements Document and schema background.

---

## Design System & Unit Identity

- **Palette**: Forest green (`#1b4332`, hover `#112a20`) and muted sage (`#3e4a33`) on warm newsprint paper (`#f3efe4`), with charcoal ink (`#11170d`).
- **Typography**: `DM Sans` for UI copy, `JetBrains Mono` for ledgers, serials, and metadata, plus `Noto Sans Bengali` for native-script (`বিজ্ঞান`) UI and translations.
- **Official Society Identity**: Registered under the West Bengal Societies Registration Act, 1961 · Regd. No. `S/86180 of 1996–97`. Headquarters: `8A, Creek Lane, Kolkata 700014, West Bengal`. Unit: Jalpaiguri Unit.

---

## Core Modules

### Module A: Membership Dues & Treasury Ledger
- **Baseline Minimum**: `CHECK` constraint enforces ₹20 minimum per member per month with no upper cap.
- **Multi-Month Auto-Allocation**: Lump-sum payments distribute across consecutive upcoming unpaid months on the ledger matrix.
- **6-Month Inactivity Rule**: Automatically flags accounts with 6 consecutive unpaid months as inactive on unit rosters.
- **12-Month Treasury Matrix & CSV Export**: Continuous ledger grid with collector attribution and UTF-8 CSV download.

### Module B: Donation Register & Verified Receipts
- **Collector-Gated Entry**: Recording contributions and issuing official digital receipts (`addDonation`) is restricted to signed-in unit collectors (`admin`, `organizer`, `volunteer`). Unauthenticated visitors see official unit contact/support details instead of minting unverified receipts.
- **Verifiable Receipt Architecture (`/receipts/[id]`)**: Includes official society registration (`S/86180 of 1996–97`), circular SVG unit seal, authorized signatory block, printable archive view, WhatsApp/Telegram sharing, and optional Fast2SMS / MSG91 dispatch tracking.

### Module C: Event Procurement & Peer Verification
- **3-Stage Workflow**: `needed` -> `purchased` -> `verified`, with `URGENT` flagging for events within 48 hours.
- **Anti-Collusion Enforcement**: PostgreSQL constraint `CHECK (verified_by != purchased_by)` prevents buyers from self-verifying their own purchases.

### Module D: Notifications & Offline Queue
- Role-scoped in-app activity stream and Web Push alerts (VAPID) with IndexedDB offline action queuing.

### Module E: Field Repertoire & Campaigns
- Interactive anti-superstition demonstration scripts with materials and safety protocols, plus campaign reports, sky-watching guides, and circulars.

---

## Bengali (`বাংলা`) Support

The **EN | বাং** switch toggles the workspace between English and Bengali while persisting the preference per device.

- **Client strings (`src/lib/i18n-bn.ts`)**: Lookup dictionary via `useI18n()` (`t`, `tx`, `num`, `money`, `fmtDate`).
- **Server templates (`BN_SERVER` + `src/lib/i18n-server-messages.ts`)**: Pattern-matched translations for dynamic API responses and activity logs.
- **App seed content (`src/lib/localize-content.ts`)**: Translates built-in campaigns and circulars while keeping member-entered content verbatim.

---

## Local Setup & Validation

1. Copy `.env.example` to `.env.local` and configure `DATABASE_URL` (PostgreSQL), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` (optional: `NEXT_PUBLIC_UNIT_UPI_ID`, SMS provider keys, VAPID keys).
2. Create or reset the initial executive invite code:
   ```bash
   npm run setup:admin
   ```
3. Start development or validate the build:
   ```bash
   npm run dev
   npm run typecheck
   npm run lint
   npm run build
   npm test
   ```
   Optional live HTTP checks against a running server:
   ```bash
   TEST_BASE_URL=http://localhost:3000 npm test
   ```
