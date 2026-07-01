# JT 360 — PRD (Product Requirements Document)

## Original Problem Statement
Build a Progressive Web App (PWA) called "JT 360" — a video event management system that can be installed on iPhone and Android home screens. Tagline: **GRAVE. EDITE. COMPARTILHE. EM 360°**. The app uses a Google Sheets backend (mocked with MongoDB for MVP), JWT-based custom auth, and follows the user's explicit purple/black brand identity (#6A00FF + #0D0D0D).

## Personas
- **Admin** — Full access. Manages all events and creates new users.
- **User** — Limited access. Sees and manages only their own events.

## Architecture
- **Backend:** FastAPI + Motor (async MongoDB) + bcrypt + PyJWT. Routes under `/api`.
- **Frontend:** React 19 + react-router v7 + Tailwind + shadcn/ui + sonner + lucide-react.
- **PWA:** `manifest.json`, `service-worker.js` (cache-first static, network-first navigations), `apple-mobile-web-app-*` meta tags, theme-color and standalone display.
- **Auth:** JWT (7d) in `Authorization: Bearer`, stored in `localStorage` (`jt360_token`). Admin user seeded from `.env` on startup (idempotent).
- **Design:** Dark theme only, brand colors `#6A00FF` (neon purple), `#2B0038` (deep purple surface), `#0D0D0D` (background). Fonts: Rajdhani (display) + Plus Jakarta Sans (body) + Orbitron (mono-tech accents).

## Core Requirements (static)
- Installable PWA (Add to Home Screen on iOS and Android)
- Login/auth with admin role flag
- Events CRUD scoped by ownership (admin sees all)
- Public shareable link per event (`/s/{token}`)
- Mobile-first responsive UI with bottom-nav on mobile + sidebar on desktop

## Implemented (2026-02 — MVP + Recording)
- ✅ JWT auth (login, /me, register-by-admin) with bcrypt + admin seeding
- ✅ Events CRUD with ownership scoping + status (upcoming/live/completed) — labels PT-BR
- ✅ Events stats summary (`/api/events/stats/summary`)
- ✅ Public share endpoint `/api/share/{token}` + share page `/s/:token` (shows recordings)
- ✅ User management (admin can create users + list users)
- ✅ PWA manifest, service worker, custom SVG icon, iOS standalone tags
- ✅ Login, Dashboard (stats + recent), Events list (search + filter), Create/Edit/Detail pages
- ✅ Bottom navigation (mobile) + sidebar (desktop) + PWA install banner (iOS + Android)
- ✅ Dark purple neon brand identity matching user-provided logo
- ✅ **Video recording** in-browser (MediaRecorder API, front/back camera switch, mic toggle, preview, retake/upload)
- ✅ **Emergent Object Storage integration** — videos uploaded to cloud storage, served via `/api/media/{rec_id}`, soft-delete pattern

## Backlog (prioritized)
### P0 — Next iteration
- Real **Google Sheets** integration (read/write users + events) with Service Account
- **Google Drive** media upload integration (videos/photos per event)
- File upload UI in Event Detail (gallery view)

### P1
- Forgot password flow
- Real-time event status updates (websocket or polling)
- Bulk media operations
- QR code generation for share links
- Event templates / duplicate event

### P2
- 360° video player embed
- Email notifications (Resend/SendGrid)
- Analytics on shared links (views, devices)
- Branded share landing pages per event
- Mobile camera capture integration

## Test Credentials
See `/app/memory/test_credentials.md`.

## Mocked Integrations (Important)
- 🟡 **MOCKED**: Google Sheets backend (using MongoDB instead — same data model)
- 🟡 **NOT YET INTEGRATED**: Google Drive (only `cover_url` string field exists; no upload)
