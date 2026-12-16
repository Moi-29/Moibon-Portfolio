# Implementation checklist

Legend: [x] done and verified · [~] done, needs your external configuration

## Phase 1 — Discovery & architecture
- [x] Environment inspected (Node 22, PostgreSQL 16, Chrome; blocked hosts documented)
- [x] Architecture, data model, creative and console direction, component and animation architecture → `docs/ARCHITECTURE.md`

## Phase 2 — Foundation
- [x] TypeScript strict, Tailwind 4, ESLint, Prettier (v1 on Next.js 15; v2 on Vite + React Router and Express — see Phase 10)
- [x] Lazy-validated server env (`backend/src/env.ts`), `backend/.env.example`, `frontend/.env.example`
- [x] Prisma 7 schema (30 models), initial migration, driver-adapter client
- [x] Credentials sign-in + DB-backed sessions (opaque httpOnly cookie, hashed id), role guard, CLI provisioning
- [x] Error conventions (`ActionResult`, `AppError`), structured logger, audit log, rate limiter, cache tags

## Phase 3 — Design system
- [x] Tokens (palette, type scale, motion), self-hosted fonts (Instrument Serif, Geist, Geist Mono)
- [x] UI primitives (shadcn pattern on Radix): button, fields, switch, checkbox, tabs, dialog, confirm, menu, toast, badge, skeleton
- [x] Motion kit: Reveal, SplitReveal, TextScramble, Magnetic, signal cursor, Lenis + GSAP ticker, reduced-motion provider
- [x] SignalField WebGL (one context, quality tiers, pause when hidden, CSS fallback, admin intensity)

## Phase 4 — Public portfolio
- [x] Opening sequence (skippable, cookie-remembered, CSS auto-dismiss without JS)
- [x] Tuner navigation (desktop rail, mobile sheet, active channel, keyboard, direct routes)
- [x] Hero, About, Transmissions + case-study routes, Trace, Spectrum (real usage counts), Archive, Uplink, Footer
- [x] Empty, not-found, error and maintenance states; JSON-LD; dynamic metadata; sitemap; robots

## Phase 5 — Console
- [x] Layout: collapsible grouped sidebar, breadcrumbs, ⌘K search, notifications, profile menu, mobile drawer
- [x] Overview with real metrics and an onboarding checklist
- [x] Profile · Projects (tabbed editor, block case studies, gallery, SEO, publish/draft/feature/order/duplicate/trash)
- [x] Experience · Education · Skills & categories · Certifications & achievements · Services · Testimonials (shared ResourceManager)
- [x] Pages & content · Media library · Inbox · Analytics · SEO · Navigation · Settings · Activity & sessions
- [x] Unsaved-change protection on every editor

## Phase 6 — Integration
- [x] Media storage (S3 driver + local dev driver), upload route, optimisation, replace, orphan cleanup
- [~] Email via Resend: implemented, needs `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_NOTIFY_TO`
- [~] Production media: implemented, needs `STORAGE_DRIVER=s3` + bucket credentials
- [x] Analytics ingestion (cookieless, deduped, bot-filtered, rate-limited)
- [x] Tag-based cache invalidation on every mutation (verified end-to-end)

## Phase 7 — Hardening
- [x] CSP + security headers (site and API), Origin allowlist on every mutation, server-side authorization everywhere
- [x] Responsive layouts (mobile-specific compositions for transmissions, spectrum, inbox, editors)
- [x] Accessibility: axe clean, keyboard, focus states, labelled controls, reduced motion
- [x] Performance: lazy WebGL after load + idle, CSS-only hero entrance, image optimisation, code splitting

## Phase 8 — Testing
- [x] 24 unit/component + 30 integration + 16 HTTP API + 22 end-to-end tests passing → `docs/TESTING.md`

## Phase 9 — Deployment readiness
- [x] README, `docs/DEPLOYMENT.md` (API + static site, reverse proxy, DB, storage, email, monitoring, backups, rollback)
- [x] Health endpoint, structured error logging, CI workflow (`.github/workflows/ci.yml`)
- [~] Your production accounts: database, bucket, Resend, domain (only you can create these)

## Phase 10 — Next.js → Node.js (Express) migration
- [x] Inventory and plan → `docs/MIGRATION.md`
- [x] Express API with every former server action, route handler, page query, robots and sitemap
- [x] Same Prisma schema and migrations; existing data served unchanged (no reset, no schema change)
- [x] Frontend on Vite + React Router; components, styles and fonts unchanged
- [x] Secure communication: `VITE_API_URL`, CORS allowlist with credentials, Origin checks, httpOnly SameSite cookie
- [x] Next.js, Auth.js and their configs removed from code, dependencies and lockfile
- [x] Pixel parity on 58 screenshots, all unit/integration/API/e2e/axe tests green
