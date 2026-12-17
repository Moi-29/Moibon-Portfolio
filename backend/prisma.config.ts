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
  // `prisma generate` does not need a database URL; the fallback prevents install failures.
  // For migrations, use the Supabase direct connection URL in DATABASE_URL.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
