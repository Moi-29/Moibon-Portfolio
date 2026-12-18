// Production bundles built with esbuild — npm packages stay external (installed at deploy).
import { build } from "esbuild";

const shared = {
  bundle: true,
  platform: "node",
  target: "node26",
  format: "esm",
  packages: "external",
  tsconfig: "tsconfig.json",
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  logLevel: "info",
};

// Standalone server for local/Docker/non-Vercel deployment.
await build({
  ...shared,
  entryPoints: ["src/server.ts"],
  outfile: "dist/server.js",
  sourcemap: true,
});

// Vercel Serverless Function — bundle all JS packages into the file; only keep native
// addons external (sharp, argon2). api/package.json installs those at function runtime.
await build({
  ...shared,
  packages: undefined,
  external: ["sharp", "@node-rs/argon2"],
  entryPoints: ["src/vercel-entry.ts"],
  outfile: "../api/index.mjs",
  sourcemap: false,
});
