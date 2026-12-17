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
  // DATABASE_URL      → Supabase transaction pooler (used by the app at runtime)
  // DATABASE_DIRECT_URL → Supabase direct connection (used by prisma migrate deploy)
  // `prisma generate` needs neither; the fallback empty string prevents install failures.
  datasource: {
    url: process.env.DATABASE_URL ?? "",
    directUrl: process.env.DATABASE_DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
