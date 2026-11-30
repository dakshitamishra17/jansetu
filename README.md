# JANSETU — Connecting Citizens. Simplifying Governance.

> **Prototype Disclosure**: JANSETU is an independent prototype citizen-governance and civic assistance web application. It is **not** an official government portal, does not submit official forms, and all sample complaints, reference numbers (`JS-2026-XXXX`), and helpline tables are clearly labelled **Prototype**.

---

## Core Modules

1. **Public Portal**
   - `/` — Home (hero, 4 core capabilities, 3-step How It Works, Essential Civic Directory, FAQ)
   - `/services` — Civic Services directory
   - `/track` — Public sanitized grievance tracking by reference number (no private PII exposed)
   - `/schemes` — Government Schemes directory & deterministic Eligibility Navigator
   - `/help` — Municipal & utility helplines (`Prototype Reference`) + troubleshooting guide
   - `/signin` — Role picker entry (`I am a Citizen` → `/auth`, `I am a Department Officer` → `/officer/login`)
   - `/auth` — Public / Citizen sign-in, registration (`citizen` role only, password strength meter, Show Password, optional phone/ward), and Prototype Forgot Password demo reset flow

2. **Citizen Workspace (`/dashboard`)**
   - `/dashboard` — Real-record Citizen Overview (polls every 10 seconds for live updates) with live SLA countdown timers and Overdue escalation indicators
   - `/dashboard/complaints` — File Complaint (JPG/PNG up to 5 MB stored privately on server, Leaflet OpenStreetMap pin or address, Web Speech voice dictation, optional server-side Gemini AI field suggestions labelled **"AI suggestion, verify before use"**, real-time **Duplicate Detection** within 200 m + similar text with **Support Existing** upvote or file new, `JS-2026-XXXX` Prototype reference), My Complaints (6-stage timeline, live SLA countdown, public resolution notes, 1–5 star feedback, reopen request, **Download PDF** summary), and Civic Map (category/status filters, privacy-rounded coordinates, **Heat Map Layer** toggle, and ranked **Hotspots** list)
   - `/dashboard/bills` — Smart Bill Interpreter (Electricity, Water, Property Tax via server-side Gemini structured JSON labelled **"AI suggestion, verify before use"**; flags "worth checking" and unreadable fields; **Read Aloud** speech synthesis; `.txt` & **Download PDF** export) + deterministic **Compare Bills** (`(current - previous) / previous * 100`, handling `previous === 0`) + Bill History
   - `/dashboard/documents` — Official Document Assistant (plain-language breakdown labelled **"AI suggestion, verify before use"**, source references, unreadable-date warnings, **Read Aloud**, persistent interactive checklists & deadlines, and **Download PDF** checklist export)
   - `/dashboard/schemes` — 16-scheme Central & Karnataka State dataset (`Prototype Dataset`), deterministic code-based Eligibility Navigator (`Likely Eligible`, `More Information Required`, `Likely Not Eligible`) with Web Speech voice questionnaire, **Read Aloud** scheme explanations, and persistent document preparation checklists with **Download PDF** export
   - `/dashboard/saved` — Unified view for saved bills, comparisons, documents, and schemes (with **Download PDF** exports)
   - `/dashboard/notifications` — In-app status & SLA escalation notifications with mark-read actions
   - `/dashboard/settings` — Profile management, EN/हिंदी preference, Reduced Motion accessibility toggle, and Delete My Account & Data
   - **JANSETU Assistant** — Floating dashboard chat assistant backed by server-side Gemini (`POST /api/assistant/chat`), strictly grounded in the signed-in citizen's own complaints, saved bills/documents, saved schemes, and the 16-scheme dataset, with cited source pills, uncertainty fallback ("I don't know"), bilingual EN/हिंदी replies, and **"AI suggestion, verify before use"** disclosure

3. **Department Officer Portal (`/officer/login`, `/officer`)**
   - Distinct dark-header portal (`Department Officer Portal (Prototype)`) with **Officer Sign In** (`email`, `password`, `department`) and **Request Officer Access** (saved as `Pending`; applicants cannot sign in until approved)
   - Officers are strictly scoped to complaints in their assigned department and receive HTTP `403` on other departments' complaints or Super Admin routes
   - Includes **Overdue SLA** filter & visual highlights, automatic senior escalation audit logging, and **Duplicate Group & Nearby Matches** merge workflow (same department only)

4. **Super Admin Workspace (`/admin/login`, `/admin`, `/admin/officers`)**
   - Multi-department incoming queue filters (`category`, `department`, `priority`, `status`, `Overdue SLA`), strict status transition enforcement (`Submitted -> Under Review -> Assigned -> In Progress -> Resolved`; `Resolved -> Reopened -> Under Review`), public vs internal notes, duplicate group merging, and live SQLite analytics
   - `/admin/officers` — Pending officer access request queue (`Approve` / `Reject` with reason), active/suspended officer controls (`Suspend` / `Reactivate`), and immutable Officer Approval & Status Audit Log

---

## Prototype Demo Accounts

These accounts are seeded in SQLite (`server/db.ts`) for workflow verification and clearly marked **Prototype Demo**:

| Role | Portal Route | Email | Password | Department / Notes |
| --- | --- | --- | --- | --- |
| **Super Admin (Prototype Demo)** | `/admin/login` | `superadmin.demo@jansetu.prototype` | `SuperAdminDemo@2026` | Full multi-department access + `/admin/officers` approval & audit log controls. |
| **Water Officer (Prototype Demo)** | `/officer/login` | `water.officer@jansetu.prototype` | `WaterOfficer@2026` | Department: `Water Supply & Sewerage` (scoped strictly to Water complaints). |
| **Roads Officer (Prototype Demo)** | `/officer/login` | `roads.officer@jansetu.prototype` | `RoadsOfficer@2026` | Department: `Roads & Public Works` (scoped strictly to Roads complaints). |
| **Citizen (Prototype Demo)** | `/auth` | `citizen.demo@jansetu.prototype` | `CitizenDemo@2026` | Pre-seeded with 3 Prototype sample complaints (`JS-2026-0001..0003`). Newly registered citizens start with zero records. |

---

## Environment Variables & Setup

Configure environment variables (see `.env.example`):
- `GEMINI_API_KEY` — Required on the server for Gemini AI complaint suggestions, bill interpretation, and document analysis (`@google/genai`). Never exposed to the browser.
- `APP_URL` — Public service URL (optional for local dev).
- `SESSION_SECRET` — Optional HMAC secret for signing `HttpOnly` session cookies (falls back to a per-process random secret if unset).

### Run Locally
```bash
npm install
npm run dev
```
The Express + Vite full-stack server runs on `http://localhost:3000`.

### Build for Production
```bash
npm run build
npm start
```

---

## Architecture & Security Highlights
- **Database**: Built-in Node 22 SQLite (`node:sqlite`) persisted in `data/jansetu.db` with parameterized queries.
- **Authentication**: `scrypt` password hashing with per-user salts + `HttpOnly` signed session cookie (`SameSite=None; Secure; Partitioned` over HTTPS) + CSRF header/origin checks.
- **File Uploads**: `multer` memory storage with magic-byte MIME verification (`JPG`, `PNG`, `PDF`). Complaint photos are saved privately in `data/uploads/` and served exclusively to the complaint owner or an authenticated admin via `/api/complaints/:id/photo`.
- **Deterministic Calculations & Rules**: Bill comparisons (`shared/billMath.ts`) and welfare scheme eligibility rules (`shared/schemeRules.ts`) run strictly in code rather than LLM guesses.
- **Bilingual Support**: Full English (`EN`) and Hindi (`हिंदी`) interface across public pages, citizen dashboard, and admin workspace.
