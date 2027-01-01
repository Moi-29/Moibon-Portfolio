/**
 * Security headers for the static SPA (the API sets its own). Same policy as the former
 * server-rendered site, minus the per-request nonce: the build ships no inline scripts,
 * so `script-src 'self'` is enough.
 *
 * Used by `vite preview` and written to `dist/_headers` at build time (Netlify / Cloudflare
 * Pages format). For nginx, see docs/DEPLOYMENT.md.
 */
export function securityHeaders(opts: { apiUrl?: string; mediaUrl?: string; dev?: boolean }): Record<string, string> {
  const origin = (u?: string) => (u ? new URL(u).origin : "");
  const api = origin(opts.apiUrl);
  const media = origin(opts.mediaUrl);
  const csp = [
    "default-src 'self'",
    `script-src 'self'${opts.dev ? " 'unsafe-inline' 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api} ${media}`.replace(/\s+/g, " ").trim(),
    "font-src 'self'",
    `frame-src 'self' ${api} ${media}`.trim(),
    `connect-src 'self' ${api}${opts.dev ? " ws:" : ""}`.replace(/\s+/g, " ").trim(),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(opts.dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
  return {
    "Content-Security-Policy": csp,
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  };
}
