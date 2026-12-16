# Migration: Next.js → Express backend + Vite/React frontend

Goal: remove Next.js completely while keeping **the same UI pixel for pixel, the same database and data, and every feature working**.

## 1. Inventory (before)

| Next.js feature | Where | Replacement |
|---|---|---|
| Server components that query the DB (`app/**/page.tsx`, layouts) | 35 route files | React Router route modules: a `loader` calls the API, the component renders the same JSX from `useLoaderData()` |
| Server actions (`"use server"`, 9 files, ~45 actions) | `src/server/actions/*` | Express endpoints + frontend `src/api/*` modules exporting functions **with the same names and `ActionResult` return shape**, so calling components only change an import path |
| Route handlers (`app/api/*`, `media/[...key]`, `robots.ts`, `sitemap.ts`) | 6 files | Express routes (same paths) |
| Auth.js (`next-auth`) JWT + DB session row | `src/server/auth/*` | Own opaque session cookie (`httpOnly`, `SameSite=Lax`, `Secure` in production). The cookie holds a random token; the existing `Session` table stores its SHA-256 as the row id. Revocation, expiry and lockout behave as before |
| `middleware.ts` (redirect + CSP nonce) | 1 file | Console guard in the route loader (redirect) + server-side `requireAuth`; helmet headers on the API; static security headers for the frontend host |
| `next/cache` (`unstable_cache`, `revalidateTag`) | `server/cache.ts` | In-process tag cache with the same `cached()` / `invalidate()` API (TTL safety net) |
| `next/headers` (IP, user agent, cookies) | `server/request.ts`, actions | `req.ip` (with `trust proxy`), `req.get()`, `req.cookies` |
| `next/navigation`, `next/link` | 45 client files | `src/lib/router.tsx`: `Link`, `useRouter`, `usePathname`, `useSearchParams` with the same call signatures, backed by React Router |
| `next/image` | 9 files | `src/components/ui/image.tsx`: same props, renders the same `<img>` markup; responsive `srcset` through a backend image endpoint (`/api/image`, sharp) |
| `next/font/local` | `styles/fonts.ts` | `@font-face` rules defining the same CSS variables (`--font-instrument`, `--font-geist-sans`, `--font-geist-mono`) from the same font files |
| `next/dynamic` | `signal-stage.tsx` | `React.lazy` |
| Metadata API, JSON-LD | `server/seo.ts`, pages | Backend computes the same metadata objects; the frontend `<Meta>` component writes `<title>`, description, canonical, robots, Open Graph, Twitter and JSON-LD into `<head>` |
| `error.tsx`, `not-found.tsx`, `loading.tsx` | 6 files | Route `errorElement`s and navigation-state loading, using the same components |
| `instrumentation.ts` | 1 file | Express error-handling middleware (same JSON log line) |

## 2. Target layout

```
shared/     validation schemas, content blocks, page registry, resource definitions, navigation, utils (no framework)
backend/    Node.js + Express API, Prisma schema + the SAME migrations, scripts, backend tests
frontend/   Vite + React 19 + React Router 7 SPA; components, features, styles moved unchanged
tests/e2e/  Playwright suite run against backend + frontend together
```

## 3. Data safety

- `prisma/schema.prisma` and `prisma/migrations/*` move **byte-for-byte** to `backend/prisma`. Migration names in `_prisma_migrations` stay the same, so `prisma migrate deploy` against the existing database applies nothing and resets nothing.
- No schema change is needed: new session rows simply use a hashed token as their id.
- Verified by running the new backend against the existing development database and comparing the rendered pages with screenshots of the Next.js build.

## 4. Frontend ↔ backend communication

- `VITE_API_URL`: the API origin (empty = same origin; the dev server and `vite preview` proxy `/api`, `/media`, `/robots.txt`, `/sitemap.xml`).
- The backend allows only `CORS_ORIGINS` (exact origins, credentials on).
- Every state-changing request must be JSON (or multipart for uploads) **and** carry an `Origin` from `CORS_ORIGINS`. This is the CSRF defence that replaces Next's server-action origin check.
- Recommended production topology: `example.com` (static frontend) + `api.example.com` (Express). They are the same site, so the `SameSite=Lax` session cookie works.

## 5. Verification (executed)

| Check | Result |
|---|---|
| Pixel comparison, 58 screenshots (desktop 1440×900 + mobile 390×844; every public page, sign-in, 20 console views) against the Next.js build on the same database | 53 identical (0.000 %). Home 0.005 %, skills 0.003 % (WebGL anti-aliasing). Console overview 0.24–0.47 % and projects list 0.03 %: live data only (the activity feed lists the sign-ins made while testing; relative times moved between captures) |
| Existing unit + integration suites, now against the Express services | 21 + 30 passed |
| Component test (contact form) | 3 passed |
| New HTTP API tests (supertest): health, robots/sitemap, security headers, cookie flags, hashed session id, CSRF/Origin, 401/403, editor vs admin, project publish round-trip, validation errors, resource CRUD, contact → inbox | 16 passed |
| Playwright end-to-end + axe (built API + built SPA) | 22 passed |
| CSP | no violations in the browser console on public and console pages |
| Next.js removed | `npm ls next next-auth @auth/core geist` → empty; no `next.config.*`, `middleware.ts`, `app/` directory or Next scripts |

## 6. Behaviour notes

- **Same URLs** for every public page and console module, and the same API shapes the components consumed.
- **Sessions**: administrators sign in once after the upgrade (the cookie format changed); nothing else changes.
- **Not-found**: missing projects/pages render the same "no carrier" screen with `noindex`. Because the website is static, the HTML response for an unknown path is 200 (a soft 404 for crawlers); the API returns a real 404.
- **Admin-only endpoints** check the role before validating the request body (an editor gets 403, not a validation error).
- The login page asks `/api/auth/status` (200 with `authenticated: true|false`) instead of a 401-producing probe, so there are no console errors for signed-out visitors.
