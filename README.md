# THE SIGNAL ATELIER

An immersive developer portfolio with a full content-management console, on one database.

- **Public portfolio**: an instrument you tune. Each section is a *channel* (Carrier, Origin, Transmissions, Trace, Spectrum, Archive, Uplink) over a live WebGL environment whose hero ribbon is shaped by the owner's name.
- **Console** (`/admin`): a calm, fast CMS for everything the public site shows: profile, projects and case studies, experience, education, skills, credentials, services, testimonials, page copy, media, contact inbox, analytics, SEO, navigation, settings, sessions and audit log.

There is no mock data. A fresh installation shows honest empty states until you publish content.

> Architecture and design decisions: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · Migration from Next.js: [`docs/MIGRATION.md`](docs/MIGRATION.md) · Deployment: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) · Test results: [`docs/TESTING.md`](docs/TESTING.md) · Checklist: [`docs/CHECKLIST.md`](docs/CHECKLIST.md)

---

## Stack

**Website** (`frontend/`): Vite 6 · React 19 · React Router 7 · TypeScript (strict) · Tailwind CSS 4 · Radix primitives in the shadcn/ui pattern · Motion · GSAP + ScrollTrigger · three.js + React Three Fiber · Lenis.

**API** (`backend/`): Node.js · Express 5 · PostgreSQL · Prisma 7 (driver adapter, no Rust engine at runtime) · Zod · Argon2id · helmet · Resend · S3-compatible storage (AWS SDK v3) · sharp.

**Shared** (`shared/`): validation schemas and content models used by both. **Tests**: Vitest · Testing Library · supertest · Playwright + axe.

## Requirements

- Node.js **20.19+** (22 LTS recommended)
- PostgreSQL **14+** (16 recommended)
- For production: an S3-compatible bucket and (recommended) a Resend account

## Quick start (local)

```bash
# 1. Install (npm workspaces: shared, backend, frontend)
npm install                              # also runs `prisma generate`

# 2. Configure the API
cp backend/.env.example backend/.env     # edit DATABASE_URL and AUTH_SECRET at minimum
#    AUTH_SECRET: openssl rand -base64 48
#    (the website needs no .env locally: Vite proxies /api and /media to http://localhost:4000)

# 3. Create / update the database schema (safe on an existing database: applies nothing new)
npm run db:deploy

# 4. Create your administrator (there is no public sign-up)
npm run admin:create -- --email you@example.com --name "Your Name"
#    You will be prompted for a password (12+ chars). Re-running updates the account.

# 5. Run API (:4000) and website (:5173) together
npm run dev                              # http://localhost:5173  ·  console: /admin
```

Then, in the console:
1. **Profile**: name, title, headline, introduction, calls to action. The public site leaves its standby screen once the profile is saved.
2. **Skills**: add categories and skills. Skills double as the technology list for projects.
3. **Projects**: create a case study, save a draft, publish. It appears publicly straight away.
4. **Experience / Education / Certifications / Services / Testimonials** as needed. Sections without content stay hidden.
5. **Settings**: background intensity, intro, cursor, smooth scroll, contact form, maintenance mode.

## Scripts (from the repository root)

| Command | What it does |
|---|---|
| `npm run dev` | API (`tsx watch`, :4000) + website (Vite, :5173) |
| `npm run build` | API bundle (`backend/dist/server.js`) + static site (`frontend/dist/`) |
| `npm start -w backend` · `npm run preview -w frontend` | Run the built API · serve the built site locally (with proxy and security headers) |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript (strict) in every workspace |
| `npm test` | Backend unit + frontend component tests (Vitest) |
| `npm run test:integration` | Service + HTTP API tests against a real PostgreSQL (`TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright end-to-end + accessibility (axe) against the built API and site (`E2E_DATABASE_URL`) |
| `npm run db:deploy` | Apply pending migrations |
| `npm run db:migrate -w backend` | Create/apply a migration in development (`prisma migrate dev`) |
| `npm run admin:create` | Provision or reset an administrator/editor account |
| `npm run media:cleanup -w backend` | Report unused files; `-- --trash-orphans`, `-- --purge-days 30` |

## Project structure

```
shared/src/          validation schemas, content blocks, page registry, resource definitions, ActionResult
backend/
  prisma/            schema.prisma + migrations
  src/routes/        auth · public · files (media, images, analytics, robots, sitemap, health) · admin/*
  src/services/      business logic (unchanged domain services)
  src/http/          middleware: origin check, session + role guards, errors
  src/auth/ storage/ email.ts cache.ts rate-limit.ts audit.ts seo.ts env.ts
  scripts/           admin provisioning, media cleanup
  tests/             unit, integration (services), api (supertest)
frontend/
  src/routes/        site/ (public pages) · admin/ (sign-in + console modules) · shared/ (404, errors)
  src/api/           typed API client used by components and route loaders
  src/components/    ui (primitives), site (public), console (CMS building blocks), motion, signal (WebGL)
  src/features/      console feature UIs (projects editor, media library, inbox, resources, settings)
  src/styles/        globals.css, self-hosted fonts
  tests/             component tests
tests/e2e/           Playwright suite (whole stack)
```

## API overview

| Prefix | Purpose | Auth |
|---|---|---|
| `GET /api/public/*` | chrome, home, about, projects, project, experience, skills, contact (data + page metadata) | public |
| `POST /api/public/contact` | contact form | public, Origin-checked, rate-limited |
| `/api/auth/*` | login, logout, session, status, forgot/reset/change password | Origin-checked |
| `/api/admin/*` | every console module (overview, search, notifications, projects, resources, profile, pages, media, inbox, analytics, settings, SEO, navigation, security) | session cookie + role |
| `POST /api/collect` · `GET /api/image` · `GET /media/*` | analytics beacon · image resizing · local media | public |
| `GET /robots.txt` · `GET /sitemap.xml` · `GET /api/health` | crawlers · uptime | public |

All JSON responses use one envelope: `{ ok: true, data }` or `{ ok: false, error: { code, message, fieldErrors? } }` with a matching HTTP status.

## Security model (summary)

- Admins only, provisioned from the CLI. Argon2id password hashing, lockout after 5 failures, Postgres-backed rate limits on login, password reset, contact, uploads and analytics.
- An opaque **httpOnly, SameSite=Lax** session cookie (Secure in production). Only its SHA-256 is stored as the session id. Every request re-checks the session row, so revocation, expiry, deactivation and password resets take effect immediately. Sessions can be listed and revoked in the console.
- Every API endpoint validates input with Zod and checks the role on the server. State-changing requests must be JSON (or multipart uploads) and carry an `Origin` from `CORS_ORIGINS` (CSRF defence); CORS allows only those exact origins. Frontend redirects are convenience, never the security boundary.
- CSP (`script-src 'self'` on the site, `default-src 'none'` on the API), HSTS, `X-Frame-Options: DENY`, `nosniff`, strict referrer and permissions policies.
- Rich content is stored as validated blocks and rendered by React, never as HTML. Links are scheme-filtered.
- Uploads are validated by magic bytes, never by name or MIME type. SVG is refused. Images are re-encoded, which strips EXIF/GPS. Keys are generated server-side. Files in use cannot be deleted.
- No raw IPs are stored anywhere (salted one-way hashes). Analytics are cookieless and respect Do Not Track / Global Privacy Control.
- Audit log of every administrative mutation.

## Notes & known limitations

- **Media in production**: use S3-compatible storage (`STORAGE_DRIVER=s3`). The `local` driver stores files on the API server's disk, which only works on a single server with a persistent volume.
- **Email** is optional. Without Resend, contact messages are still stored and the console shows that no email was sent. Password-reset emails are unavailable, so use `npm run admin:create` to reset a password.
- Articles/blog and FAQ models were deliberately not built (publishing was not enabled), and neither was an OAuth `Account` table (credentials-only sign-in).
- Notifications are shared by all administrators (fine for a personal site; scope per user if you add a team).
