import { rm } from "node:fs/promises";
import { Client } from "pg";
import { hash } from "@node-rs/argon2";

export const E2E_ADMIN = { email: "e2e-admin@example.test", password: "E2E-Passphrase-2026!" };

export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || !/e2e|test/i.test(url)) throw new Error("E2E_DATABASE_URL must point to a disposable database (name containing 'e2e' or 'test').");
  const client = new Client({ connectionString: url });
  await client.connect();
  const { rows } = await client.query<{ tablename: string }>(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`);
  await client.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
  const passwordHash = await hash(E2E_ADMIN.password, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  await client.query(`INSERT INTO "User" (id, email, name, role, "passwordHash", "updatedAt") VALUES ('e2eadmin', $1, 'E2E Admin', 'ADMIN', $2, now())`, [E2E_ADMIN.email, passwordHash]);
  await client.end();
  await rm("backend/.e2e-storage", { recursive: true, force: true });
}
