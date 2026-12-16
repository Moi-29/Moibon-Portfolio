import { defineConfig } from "prisma/config";

// Prisma 7 does not read .env automatically. Load it for local CLI use;
// in CI/Vercel the variables come from the environment.
try {
  process.loadEnvFile();
} catch {
  /* no .env file — rely on the process environment */
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // `prisma generate` (run on install/build) does not need a database, so a missing
  // DATABASE_URL must not break installs. Migrate commands fail clearly without it.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
