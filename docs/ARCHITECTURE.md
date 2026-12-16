# THE SIGNAL ATELIER — Architecture & Implementation Plan

Phase 1 deliverable. This document is the source of truth for structure, data, design and sequencing.
It is kept current as phases complete (see `docs/CHECKLIST.md`).

---

## 1. Stack

| Layer | Technology |
|---|---|
| Frontend (`frontend/`) | Vite 6 · React 19.1 · React Router 7 (data router: loaders, error elements) · TypeScript strict · Tailwind CSS 4 · Radix primitives in the shadcn/ui pattern · Motion 12 · GSAP 3 + ScrollTrigger · three.js + React Three Fiber 9 · Lenis · self-hosted Geist / Geist Mono / Instrument Serif |
| Backend (`backend/`) | Node.js 20.19+ · Express 5 · helmet · cors · cookie-parser · multer · Zod 3 · Prisma 7 (`@prisma/adapter-pg`, no binary engine at runtime) · @node-rs/argon2 · sharp · file-type · Resend · AWS SDK v3 (S3) |
| Shared (`shared/`) | Zod validation schemas, content blocks, page registry, resource definitions, navigation, analytics helpers, the `ActionResult` envelope — framework-free, used by both sides |
| Database | PostgreSQL 14+ (16 recommended) |
| Tests | Vitest (unit, integration against real Postgres, HTTP API via supertest) · Testing Library · Playwright + axe |

The frontend and backend are independent deployables: a static SPA and a Node.js API.

---

## 2. Application architecture

```
shared/src/
  result.ts             ActionResult / ErrorCode / STATUS_FOR — one error envelope everywhere
  validation/ content/ resources.ts navigation.ts analytics.ts utils.ts

backend/
  prisma/               schema.prisma + migrations (unchanged from v1)
  src/
    server.ts           listen + graceful shutdown
    app.ts              Express app: helmet, CORS allowlist, cookies, routers, error handler
    env.ts              validated environment
    http/               middleware (requestId, requireTrustedOrigin, requireAuth, requireRole,
                        error/404 handlers), handler() (Zod-validated input → ActionResult JSON)
    routes/             auth · public · files (media, image optimiser, collect, robots, sitemap, health)
      admin/            console · resources · projects · site · media · inbox
    auth/               password hashing, opaque session cookie (token → SHA-256 session id)
    services/           domain services: validation → authz → logic → db → audit
    storage/ email.ts cache.ts rate-limit.ts audit.ts logger.ts errors.ts seo.ts db.ts
  scripts/              create-admin.ts, cleanup-media.ts

frontend/
  index.html  vite.config.ts  security-headers.ts
  src/
    main.tsx router.tsx  route table (same URLs as before)
    routes/site/        public routes: loader → API, component renders the page
    routes/admin/       sign-in flows + every console module (loader + page)
    routes/shared/      not-found, global error, boundaries
    api/                typed API client: http.ts (request / load) + one module per domain,
                        exporting the same function names the components call
    lib/router.tsx      Link / useRouter / usePathname / useSearchParams over React Router
    components/         ui · site · console · motion · signal (WebGL)
    features/           console feature UIs (projects editor, media library, inbox, resources, settings)
    styles/             globals.css, fonts.css + font files

tests/e2e/              Playwright against the built API + built SPA
```

**Request pipeline (API).** Every mutation goes through the same steps:

1. `requireTrustedOrigin` (non-GET requests must carry an `Origin` from `CORS_ORIGINS`) →
2. `requireAuth` (re-reads the session row from the DB; minimum role) → 3. `zod.safeParse` →
4. service logic → 5. Prisma (transaction when multi-record) → 6. `audit()` → 7. `invalidate(tags)` →
8. `ActionResult` JSON with the matching HTTP status.

`ActionResult<T> = { ok: true, data: T } | { ok: false, error: { code, message, fieldErrors? } }`. Unexpected
errors are logged as one JSON line with a request id and returned as a generic message.

**Data loading (frontend).** Route loaders call `load()` (`src/api/http.ts`): a 401 from a console endpoint
redirects to `/admin/login?next=…`, a 403 to `/admin?denied=1`, a 404 renders the not-found page. Pages
compute document metadata on the API (`PageMeta`, including JSON-LD) and write it into `<head>`.

---

## 3. Database model

Conventions: `cuid()` ids, `createdAt/updatedAt`, `deletedAt` soft delete on content that matters
(projects, experience, education, credentials, services, testimonials, media, messages), explicit
`sortOrder` integers, `status` enums for publishable content. Hard delete only from the trash, and only
by ADMIN. Indexes on every foreign key and every list filter.

**Auth & authorization** — `User` (role: `ADMIN | EDITOR`, argon2id `passwordHash`, `isActive`,
`failedLogins`, `lockedUntil`), `Session` (DB-backed session record; its id is the SHA-256 of the opaque cookie token;
lets the console list and revoke sessions and lets a password reset kill every session),
`VerificationToken` (SHA-256 hashed password-reset tokens, single use, 30 min).
*Account* is not created: there is no OAuth provider; add it with the provider if ever needed.
No public registration: admins are provisioned by `npm run admin:create` (CLI, server only).

**Identity** — `Profile` (singleton: name, title, headline, positioning, bio blocks, philosophy,
approach, interests, location, public email/phone, availability, portrait & CV media),
`SocialLink`, `SiteSettings` (singleton: site name, intro on/off, background mode, contact toggles,
footer text, section visibility), `NavigationItem`, `SeoSettings` (singleton: global title template,
description, OG image, canonical base, indexing).

**Professional content** — `Project` (+ case-study fields stored as validated content blocks, SEO
fields, status DRAFT/PUBLISHED, featured, sortOrder), `ProjectCategory`, `ProjectTechnology` (join
Project ↔ Skill — the skill catalogue doubles as the technology catalogue so the Spectrum can show
*real* usage counts), `ProjectMedia` (ordered gallery join to MediaAsset), `Experience`, `Education`,
`Certification`, `Achievement`, `Service`, `SkillCategory`, `Skill`, `Testimonial`.

**Content** — `Page` (key: home/about/projects/experience/skills/contact; title, meta), `PageSection`
(typed by `key`; heading, eyebrow, body, CTA, visible, sortOrder). A fixed code registry defines which
sections exist and validates them — a typed content model, not a page builder.
*Article* and *FAQ* are not created: publishing is not enabled and no FAQ surface is specified.

**Media** — `MediaAsset` (storage key, kind IMAGE/DOCUMENT, mime (sniffed), bytes, width, height,
alt, title, checksum, `deletedAt`). Metadata lives on the asset row (1:1, so a separate table would
only add a join). Usage is derived from FK references, which powers "in use" guards and orphan cleanup.

**Contact** — `ContactMessage` (status enum NEW/READ/ARCHIVED = ContactStatus, email delivery state,
ip hash, ua), `ContactActivity` (received, email sent/failed, read, unread, archived, restored).

**Analytics** — `AnalyticsEvent` (type PAGE_VIEW/PROJECT_VIEW/NAV_CLICK/CONTACT_SUBMIT, path,
projectId?, referrer host, device, country-free, daily-rotating visitor hash, createdAt). Page and
project views are event types of one table — one ingestion path, one dedupe rule, indexed by
`(type, createdAt)` and `(projectId, createdAt)`.

**System** — `AuditLog` (actor, action, entity, entityId, diff summary, ip hash), `Notification`
(new message, email failure), `SystemConfig` (key/value non-secret config, e.g. analytics salt
epoch), `RateLimit` (key, window start, count).

Deletion policy: soft delete → "Trash" filter → restore or permanent delete (ADMIN). Media referenced by
any record cannot be deleted. Deleting a category nulls the project FK (SetNull); deleting a project
cascades its joins only.

---

## 4. Creative direction — public portfolio

**Thesis:** *a developer is a signal, not a résumé.* The site is an instrument you tune. Each section is
a **channel**; the developer's identity is a **carrier wave** whose shape is derived deterministically
from their name, so no two installations look the same.

| Channel | Plain label (always visible) | Treatment |
|---|---|---|
| CH 00 Carrier | Home | Hero: name resolves out of noise; metallic 3D signal ribbon as focal point |
| CH 01 Origin | About | Editorial two-column essay, pull quotes, portrait in a "scan" frame |
| CH 02 Transmissions | Projects | Numbered TX-01… editorial index, cursor-led preview plate, case-study routes |
| CH 03 Trace | Experience | A waveform line drawn by scroll; roles are nodes on the trace |
| CH 04 Spectrum | Skills | Frequency-spectrum chart: bar height = number of published projects that used the skill (real join data); no fake percentages |
| CH 05 Archive | Credentials etc. | Certifications, achievements, services, testimonials — only rendered when published |
| CH 06 Uplink | Contact | Transmission console form with honest delivery states |

**Palette** (tokens): obsidian `#090A0D`, graphite `#111318`, surface `#191C22`, ivory `#F0EEE8`,
muted `#92949B`, silver `#B9BEC7`, amber `#E9A64B` (accent only: active channel, focus, primary CTA).

**Type**: *Instrument Serif* (display, editorial italics) · *Geist* (UI/body) · *Geist Mono*
(metadata: channel codes, dates, coordinates). Fluid scale with `clamp()`, display sizes only in hero and
section openers.

**Background — SignalField**: one fixed WebGL canvas (R3F) rendering a full-screen fragment shader:
domain-warped liquid metallic ribbons, atmospheric light, fine grain, vignette; very slow time base;
scroll adds parallax. The hero ribbon lives in the same canvas (one GL context). Quality tiers: high
(DPR ≤ 2), medium (DPR 1, fewer octaves), static (one frame), CSS fallback (no WebGL /
reduced-motion / Save-Data / low memory). Rendering pauses when the tab is hidden or the canvas is
off-screen. The admin can choose `full | calm | static` in Settings.

**Navigation — the Tuner**: desktop: fixed right rail of channel ticks; the active tick carries a tiny
amber oscillation; hover/focus expands labels. Mobile: a bottom "tuner pill" showing the current channel,
opening a full-screen channel sheet (focus-trapped, closes on navigation and Esc). Items come from
`NavigationItem`. Works as plain links without JS.

**Opening — Acquisition** (≤ 1.6 s): noise → waveform locks → name decodes. Skippable (button + Esc);
remembered with an httpOnly-free preference cookie (`atelier_intro=seen`, not storage). Rendered
server-side only when the cookie is absent and the admin enabled it; it auto-dismisses through pure CSS,
so it cannot trap visitors if JavaScript fails.

---

## 5. Dashboard direction — the Console

A calm productivity tool, deliberately not the portfolio's spectacle: graphite surfaces, ivory text,
1px hairlines, 14px Geist, mono for ids/timestamps, amber only on the primary action and focus ring.
Collapsible grouped sidebar (Workspace · Content · Assets · Site · Security), breadcrumb topbar, global
search (⌘K / Ctrl K, server-side), notifications, profile menu. Every list: server pagination,
search, filters, empty state with a next action. Editors use tabs (Project: Basics · Case study ·
Media · Links & SEO) with unsaved-change guards.

Simple entities (experience, education, certifications, achievements, services, testimonials, social
links, skill categories, skills, navigation) share one typed **ResourceManager** driven by a field
schema + Zod schema + service — one implementation, no duplicated CRUD screens.

---

## 6. Component architecture

- `components/ui` — Button, Input, Textarea, Label, Select (native), Switch, Checkbox, Dialog,
  AlertDialog, DropdownMenu, Tabs, Badge, Tooltip-free hints, Skeleton, Toast (Radix-free, aria-live).
- `components/console` — Sidebar, Topbar, CommandSearch, PageHeader, DataTable, Pagination,
  FilterBar, EmptyState, FormField, ResourceManager, BlockEditor, MediaPicker, UnsavedGuard, Chart (SVG).
- `components/site` — Tuner, ChannelHeader, Hero, Transmissions, CaseStudy, Trace, Spectrum,
  Archive, UplinkForm, Footer, Intro, EmptyChannel.
- `components/motion` — Reveal, SplitReveal, TextScramble, Magnetic, Cursor, PageTransition, SmoothScroll.
- `components/signal` — SignalCanvas (lazy, dynamic import, ssr:false), FieldShader, HeroRibbon,
  SignalFallback, quality detection.

## 7. Animation architecture

| Engine | Owns | Never used for |
|---|---|---|
| Motion | component-level: menus, sheets, hover, magnetic, form states, route transitions, reveal-on-view | scroll-scrubbed timelines |
| GSAP + ScrollTrigger | scroll choreography: Trace line drawing, Transmissions stagger, hero parallax handoff | simple hovers / mount animations |
| R3F / three | SignalField + hero ribbon only | any UI element |
| Lenis | smooth wheel scrolling on desktop public site, driving ScrollTrigger; off for reduced motion & touch | dashboard |

All engines read one `MotionPreference` context (system reduced-motion + admin background mode).
Only transforms/opacity are animated; WebGL disposes on unmount; one RAF (Lenis → gsap.ticker).

## 8. External services

| Service | Purpose | Required env |
|---|---|---|
| PostgreSQL (Neon / Supabase / RDS) | primary DB | `DATABASE_URL` |
| API (Express) | sessions, CORS, URLs | `AUTH_SECRET`, `SITE_URL`, `CORS_ORIGINS`, `API_PUBLIC_URL` |
| Website (static) | API location | `VITE_API_URL` |
| Resend | contact notifications, password reset | `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_NOTIFY_TO` |
| S3-compatible (S3 / R2 / B2) | media | `STORAGE_DRIVER=s3`, `S3_*` |
| Any Node host + any static host | hosting | — |
| Error monitoring | structured JSON logs on stdout (ship to any log service) | — |

When an integration is not configured the app says so (Settings → Integrations status, contact message
marked "email not configured"); it never pretends delivery happened.

## 9. Caching & sync

Public reads go through an in-process tag cache (`backend/src/cache.ts`) with tags (`profile`, `projects`,
`project:<slug>`, `skills`, `experience`, `pages`, `navigation`, `settings`, `seo`, `archive`). Every successful
mutation invalidates the affected tags; a TTL (`PUBLIC_CACHE_TTL_MS`, default 30 s) bounds staleness when
several API instances run. Queries only select `status = PUBLISHED AND deletedAt IS NULL`
so drafts cannot leak. No WebSockets: nothing public needs sub-second liveness; the inbox
badge refreshes on navigation/focus.

## 10. Phase roadmap

1. Discovery & architecture (this document)
2. Foundation — scaffold, config, Prisma schema + first migration, sessions + guards, utilities
3. Design system — tokens, fonts, primitives, motion kit, SignalField + fallback
4. Public portfolio — all channels, routes, empty states, contact pipeline
5. Console — layout + every module (CRUD, editor, media, inbox, analytics, SEO, nav, settings, security)
6. Integration — storage, email, analytics ingestion, cache invalidation
7. Hardening — CSP/headers, rate limits, a11y, responsive, performance
8. Testing — Vitest unit/integration against real Postgres, Playwright E2E on Chrome
9. Deployment — README, `.env.example`, hosting/DB/S3/Resend guides, backups, monitoring, rollback
10. Migration to Express + Vite (v2) — see `docs/MIGRATION.md`

---

## 11. Decisions taken during implementation

- **Prisma 7** with `@prisma/adapter-pg`: no binary query engine at runtime. The generated client lives in `backend/src/generated/prisma` (git-ignored, produced by `prisma generate` on install/build).
- **Opaque session cookie** (`atelier_session`, httpOnly, SameSite=Lax, Secure in production, 8 h). Only the token's SHA-256 is stored, so a database leak does not yield usable sessions.
- **CSRF**: JSON-only bodies plus an exact `Origin` allowlist on every state-changing request; together with SameSite=Lax this blocks cross-site form posts and fetches.
- **`SITE_URL` stays on the API**; the frontend only needs `VITE_API_URL` (empty when the host proxies `/api` and `/media`).
- **Static SPA security headers** (CSP `script-src 'self'`, HSTS, `X-Frame-Options: DENY`, …) come from `frontend/security-headers.ts`, served by `vite preview` and written to `dist/_headers` at build time.
- **Not-found pages** render the same "no carrier" screen with `robots: noindex`. A static host answers 200 for client-side routes; the API answers 404 for missing records, and crawlers treat the noindex page as a soft 404.
- **Icons are passed by name** between modules, never as components.
- **Hero name entrance is CSS-only**, because a JS text effect delayed the LCP. The decoding effect is kept for the opening sequence.
