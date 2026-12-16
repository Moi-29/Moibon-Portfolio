import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { securityHeaders } from "./security-headers";

/**
 * The SPA talks to the Express API at VITE_API_URL. When that is empty (development
 * and `vite preview`), API, media, robots and sitemap requests are proxied to
 * API_PROXY_TARGET so everything is same-origin. `vite preview` serves the production
 * security headers (without upgrade-insecure-requests, since preview is plain HTTP).
 */
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.API_PROXY_TARGET || "http://localhost:4000";
  const proxy = Object.fromEntries(["/api", "/media", "/robots.txt", "/sitemap.xml"].map((p) => [p, { target, changeOrigin: false, xfwd: true }]));
  const prodHeaders = securityHeaders({ apiUrl: env.VITE_API_URL, mediaUrl: env.S3_PUBLIC_URL });

  /** Emits dist/_headers so static hosts serve the same security headers as `vite preview`. */
  const headersFile: Plugin = {
    name: "atelier-security-headers",
    apply: "build",
    closeBundle() {
      const lines = Object.entries(prodHeaders).map(([k, v]) => `  ${k}: ${v}`);
      writeFileSync(resolve("dist/_headers"), `/*\n${lines.join("\n")}\n/admin/*\n  X-Robots-Tag: noindex, nofollow\n`);
    },
  };

  return {
    plugins: [tsconfigPaths(), react(), tailwindcss(), headersFile],
    server: { port: 5173, strictPort: true, proxy, headers: command === "serve" ? { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY" } : undefined },
    preview: { port: Number(env.PREVIEW_PORT || 4173), strictPort: true, proxy, headers: { ...prodHeaders, "Content-Security-Policy": prodHeaders["Content-Security-Policy"]!.replace("; upgrade-insecure-requests", "") } },
    build: { target: "es2022", sourcemap: true, chunkSizeWarningLimit: 1200 },
  };
});
