# Testing & verification report

Everything below was **executed** in the build environment (Node 22, PostgreSQL 16, Chrome 158). Nothing here is assumed.

## How to run

```bash
npm run lint && npm run typecheck
npm test                                                   # backend unit + frontend component (jsdom)
TEST_DATABASE_URL=postgresql://…/atelier_test npm run test:integration   # services + HTTP API (supertest)
npm run build                                              # API bundle + SPA
E2E_DATABASE_URL=postgresql://…/atelier_e2e npm run test:e2e   # add PLAYWRIGHT_CHROME_PATH to use an installed Chrome
```

The test databases must already be migrated (`cd backend && DATABASE_URL=… npx prisma migrate deploy`), and they are **wiped** on every run. The runners refuse to start unless the database name contains `test`/`e2e`. The e2e run starts the built API on port 4100 and `vite preview` on 3200.

## Results (v2: Express API + Vite SPA)

| Check | Result |
|---|---|
| ESLint (typescript-eslint, react-hooks) | 0 errors, 0 warnings (backend + frontend) |
| TypeScript strict (+ `noUncheckedIndexedAccess`) | 0 errors (shared, backend, frontend) |
| Backend unit (Vitest) | 4 files, 21 tests passed |
| Frontend component (Vitest + Testing Library) | 1 file, 3 tests passed |
| Integration against real PostgreSQL (services) | 5 files, 30 tests passed |
| HTTP API (supertest, real PostgreSQL) | 1 file, 16 tests passed |
| Builds | API bundle (esbuild) and SPA (`tsc` + `vite build`) succeed |
| End-to-end (Playwright, built API + built SPA) | 22 tests passed (desktop + mobile) |
| Accessibility (axe-core, WCAG 2.0/2.1/2.2 A + AA) | 0 violations on 6 public pages (desktop), 3 (mobile) and 7 console pages |
| UI parity (pixel diff vs the Next.js build, 58 screenshots, 1440×900 + 390×844) | 53 identical (0.000 %); home 0.005 % and skills 0.003 % (WebGL anti-aliasing); console overview 0.24–0.47 % and projects list 0.03 % — live data only: the overview's activity feed lists the sign-ins made while testing, and relative times ("4h ago") moved between captures |
| Next.js removed | no `next`, `next-auth`, `@auth/*` or `geist` package in `package-lock.json` / `node_modules`; no Next config files |

Lighthouse figures from v1 (desktop performance 98, CLS 0) were not re-measured; the rendered DOM, CSS and scripts for the page content are the same.

## What is covered

**Authentication & authorization**: sign-in, generic failures (no user enumeration), lockout after 5 failures, per-IP rate limiting, server-side sessions, revocation, single-use hashed reset tokens, a reset that signs out every session, a password change that keeps only the current session, redirects for anonymous console access, 401/403 on API mutations without a session or from another origin, the httpOnly + SameSite=Lax session cookie (only its SHA-256 is stored), editor vs admin permissions, sign-out.

**Database & transactions**: create/update/delete for projects and simple resources, unique slug generation, relation integrity (invalid technology ids persist nothing, because the whole write is one transaction), soft delete → restore → permanent delete only from the trash, ordering, visibility, duplicate-as-draft.

**Publishing**: drafts never reach public queries (API 404, noindex not-found page); publishing appears publicly immediately (tag invalidation verified end-to-end); unpublishing removes it again.

**Content**: profile, site settings and page sections drive the public site, registry defaults apply, unknown sections are rejected, server-side validation catches unsafe URLs and inconsistent dates.

**Media**: content-sniffing rejects SVG/HTML disguised as images and empty files, images are re-encoded to WebP with dimensions, de-duplication by checksum, safe generated keys (path-traversal names neutralised), in-use files cannot be trashed, purge only from the trash, orphan detection, upload through the real UI.

**Contact**: storage plus activity plus notification, an honest email state (`NOT_CONFIGURED`), honeypot and minimum fill time, rate limiting, closed form, end-to-end submission → inbox → archive.

**Analytics**: recorded once per visitor/path per 30 minutes, bots and admin paths ignored, drafts not tracked, external referrer host only, daily-rotating anonymous hash, end-to-end view → console report.

**UI**: accessible client validation; the form confirms only after the server stores the message; mobile navigation opens, navigates and closes; no horizontal overflow at 412 px; keyboard skip link; security headers present.

## Manual visual QA

Rendered and reviewed at 1440×900 and 390×844 (home, projects, case study, experience, skills, contact, console pages) with WebGL on (SwiftShader) and with `prefers-reduced-motion: reduce`. Issues found and fixed during QA: word reveals clipped by their own mask (in-view trigger moved to the container), the hero ribbon not fading in on-demand render mode, the masthead colliding with scrolled content (gradient scrim added), insufficient contrast on console group labels, and accessible-name mismatches on three controls.
