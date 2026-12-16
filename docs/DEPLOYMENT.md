# Deployment guide

v2 runs as **two independent parts** on **one database**:

| Part | What it is | Build | Run |
|---|---|---|---|
| API (`backend/`) | Node.js 20.19+ Express server | `npm run build -w backend` → `backend/dist/server.js` | `npm start -w backend` (or `node backend/dist/server.js`) |
| Website (`frontend/`) | static SPA (HTML, JS, CSS, fonts) | `npm run build -w frontend` → `frontend/dist/` | any static host or CDN |

Plus **managed PostgreSQL** (Neon, Supabase, RDS, …), **S3-compatible storage** (AWS S3 or Cloudflare R2) and **Resend** (email).

Existing installations: point the API's `DATABASE_URL` at the **same database** the previous version used. `npm run db:deploy` finds every migration already applied and changes nothing. All content, media and users carry over; administrators simply sign in again (old Auth.js sessions are not valid cookies for the new API and expire on their own).

---

## 1. Database

1. Create a PostgreSQL 14+ database. Enable **point-in-time recovery / automated backups** on the provider (see §8).
2. Copy two connection strings:
   - a **pooled** URL for the app (`DATABASE_URL`). Serverless functions open many short connections.
   - a **direct** (non-pooled) URL to run migrations, if your provider separates them.
3. Apply migrations from your machine or CI (never from a running app):

   ```bash
   DATABASE_URL="<direct-url>" npm run db:deploy
   ```

`migrate deploy` only applies committed migration files. It never resets data or "pushes" the schema. To change the schema later: edit `backend/prisma/schema.prisma`, run `npm run db:migrate -- --name <change>` against a **development** database, commit the generated SQL, review it, then `migrate deploy` in production.

## 2. Object storage (media)

**Cloudflare R2** (no egress fees):
1. Create a bucket, e.g. `atelier-media`.
2. Enable public access (R2.dev subdomain or a custom domain like `media.your-domain.com`). That URL is `S3_PUBLIC_URL`.
3. Create an API token with *Object Read & Write* on that bucket.
4. Set: `STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_REGION=auto`, `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`.

**AWS S3**: create a bucket, allow public read of objects (bucket policy `s3:GetObject` on `arn:aws:s3:::BUCKET/*`) or put CloudFront in front. Create an IAM user limited to `s3:PutObject`/`s3:DeleteObject` on that bucket. Leave `S3_ENDPOINT` empty.

Uploads go through the API server (validated and re-encoded there), so the bucket needs **no CORS rules** and browsers never get write credentials. Objects are immutable, and each one is uploaded with `Cache-Control: max-age=31536000, immutable`. Set the same `S3_PUBLIC_URL` when building the website so its CSP `img-src` allows that host. Media lives outside the app, so it survives every deployment.

## 3. Email (Resend)

1. Add and verify your domain in Resend (SPF/DKIM DNS records).
2. Create an API key with *sending* access.
3. Set `RESEND_API_KEY`, `EMAIL_FROM="Portfolio <hello@your-domain.com>"`, `CONTACT_NOTIFY_TO=you@your-domain.com`.

Check the status under **Console → Settings → Integrations**. If a send fails, the message is still stored. The inbox shows *Email failed* with the reason, and a notification is raised.

## 4. Topology: one origin (recommended) or two

**A. One origin, reverse proxy (recommended).** The website and API share `https://your-domain.com`; the proxy sends `/api`, `/media`, `/robots.txt` and `/sitemap.xml` to the API. No CORS preflights, host-only cookies.

- Website build: `VITE_API_URL=""`.
- API: `SITE_URL=https://your-domain.com`, `CORS_ORIGINS=https://your-domain.com`, `API_PUBLIC_URL=""`.

nginx example:

```nginx
server {
  listen 443 ssl http2;
  server_name your-domain.com;
  root /srv/atelier/frontend/dist;

  # API, media, robots and sitemap → Express
  location ~ ^/(api|media)/ { proxy_pass http://127.0.0.1:4000; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Proto $scheme; client_max_body_size 30m; }
  location = /robots.txt  { proxy_pass http://127.0.0.1:4000; }
  location = /sitemap.xml { proxy_pass http://127.0.0.1:4000; }

  # SPA: hashed assets are immutable; everything else falls back to index.html
  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location / { try_files $uri /index.html; }

  # Same headers as frontend/dist/_headers
  add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests" always;
  add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Referrer-Policy strict-origin-when-cross-origin always;
  add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
  add_header Cross-Origin-Opener-Policy same-origin always;
}
```

(Add your S3/CDN origin to `img-src` when `STORAGE_DRIVER=s3`.) Static hosts with rewrite rules (Netlify, Cloudflare Pages, Vercel static) work the same: rewrite those four paths to the API URL, everything else to `/index.html`. Netlify/Cloudflare Pages also read the generated `dist/_headers`.

**B. Two origins, same site.** Website on `https://your-domain.com`, API on `https://api.your-domain.com`.

- Website build: `VITE_API_URL=https://api.your-domain.com` (and `S3_PUBLIC_URL` if used) — the CSP `connect-src`/`img-src` include it automatically.
- API: `SITE_URL=https://your-domain.com`, `CORS_ORIGINS=https://your-domain.com`, `API_PUBLIC_URL=https://api.your-domain.com`.
- Both hosts must be subdomains of the same registrable domain so the `SameSite=Lax` session cookie is sent. robots.txt and sitemap.xml are served by the API; proxy or redirect `/robots.txt` and `/sitemap.xml` on the website to it.

## 5. Run the API

1. Set the variables from `backend/.env.example`: `NODE_ENV=production`, `PORT`, `DATABASE_URL`, `DATABASE_POOL_MAX`, `AUTH_SECRET` (new random value), `SITE_URL`, `CORS_ORIGINS`, `API_PUBLIC_URL`, `TRUST_PROXY` (number of proxies in front), storage, email, `ANALYTICS_SALT`.
2. `npm ci && npm run db:deploy && npm run build -w backend && npm start -w backend` — under a process manager (systemd, PM2, a container). The server shuts down gracefully on SIGTERM.
3. Provision your administrator against the production database:

   ```bash
   cd backend && DATABASE_URL="<production-url>" AUTH_SECRET="<prod-secret>" npm run admin:create -- --email you@your-domain.com --name "Your Name"
   ```

4. Build and publish the website (`frontend/dist`), visit `/admin`, sign in and complete the onboarding checklist.

Set **Console → SEO → Canonical base URL** to the final origin as well.

## 6. Post-deploy checks

- `GET /api/health` returns `{"status":"ok","database":"ok"}` (use it for uptime monitoring).
- `/robots.txt` and `/sitemap.xml` list your production origin.
- Upload an image in the console and confirm its URL points at `S3_PUBLIC_URL`.
- Send yourself a message through the contact form and confirm it reaches the inbox (and your email).

## 7. Monitoring & error reporting

- **Structured logs**: the API writes one JSON line per event to stdout (`level`, `message`, context; secrets redacted). Every unhandled error is logged with its request id, which is also returned in the error response, so a user-reported error can be matched to its log line. Ship stdout to any log service (Datadog, Axiom, Better Stack, …) and alert on `level:error`.
- **Uptime**: point an uptime monitor at `/api/health` (it returns 503 when the database is unreachable).
- **Security events**: Console → Activity & sessions (sign-ins, lockouts, rate limits, every content change).
- To use Sentry, add `@sentry/node` and report from `errorHandler` in `backend/src/http/middleware.ts`.

## 8. Backups

- **Database**: enable your provider's automated backups with PITR (Neon/Supabase/RDS all support it). Keep at least 7 days. For an off-site copy, run a nightly logical dump from CI:

  ```bash
  pg_dump "$DATABASE_URL" --format=custom --no-owner --file="atelier-$(date +%F).dump"
  # restore: pg_restore --clean --no-owner --dbname="$TARGET_URL" atelier-YYYY-MM-DD.dump
  ```

- **Media**: enable bucket versioning (S3) or object lifecycle/replication (R2). Media keys are immutable and only deleted on an explicit permanent delete from the trash.
- Test a restore into a scratch database at least once.

## 9. Rollback

- **Application**: redeploy the previous build of the API and/or the website (both are stateless; keep the last few build artifacts or images).
- **Database**: migrations are forward-only. Write additive migrations (add columns or tables, backfill, then remove later) so the previous deployment keeps working. If a migration must be reverted, write a new corrective migration. For catastrophic cases, restore from PITR to just before the migration.
- **Content**: deleted records go to the trash first and can be restored from the console. Permanent deletion is admin-only.

## 10. Housekeeping (optional cron)

```bash
npm run media:cleanup -- --trash-orphans      # unused files → trash
npm run media:cleanup -- --purge-days 30      # empty media trash older than 30 days (also prunes rate-limit rows)
```

## Security checklist for production

- [ ] New `AUTH_SECRET` and `ANALYTICS_SALT` (not the development values)
- [ ] `DATABASE_URL` uses TLS (`sslmode=require`) and a least-privilege role
- [ ] `STORAGE_DRIVER=s3`; bucket write keys scoped to one bucket
- [ ] Admin password is unique, 12+ characters; extra editors created with `--role EDITOR`
- [ ] Separate databases/buckets for staging vs production
- [ ] `NODE_ENV=production` on the API; `CORS_ORIGINS` lists only your real site origin(s)
- [ ] Website served over HTTPS with the headers from `dist/_headers` (or the nginx block above)
- [ ] Log drain + uptime monitor configured
