/**
 * Administrator provisioning (the only way to create accounts — there is no public registration).
 *
 *   npm run admin:create -- --email you@example.com --name "Your Name" [--role ADMIN|EDITOR]
 *
 * The password is read from the ADMIN_PASSWORD environment variable or prompted for
 * interactively (input hidden). It is never accepted as a command-line argument,
 * so it cannot leak into shell history.
 */
import { parseArgs } from "node:util";
import { createInterface } from "node:readline";
import { db } from "~/db";
import { hashPassword } from "~/auth/password";
import { newPasswordSchema } from "~/services/auth.service";

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput.bind(rl);
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => write(s.startsWith(question) ? s : "");
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string", default: "ADMIN" } },
  });
  const email = values.email?.trim().toLowerCase();
  const name = values.name?.trim();
  const role = values.role === "EDITOR" ? "EDITOR" : "ADMIN";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
    console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name" [--role ADMIN|EDITOR]');
    process.exit(1);
  }

  let password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) {
    password = await promptHidden("Password (min 12 chars): ");
    const confirm = await promptHidden("Confirm password: ");
    if (password !== confirm) throw new Error("Passwords do not match.");
  }
  const check = newPasswordSchema.safeParse(password);
  if (!check.success) throw new Error(check.error.issues.map((i) => i.message).join(" "));

  const passwordHash = await hashPassword(password);
  const user = await db.user.upsert({
    where: { email },
    create: { email, name, role, passwordHash },
    update: { name, role, passwordHash, isActive: true, failedLogins: 0, lockedUntil: null },
  });
  await db.auditLog.create({ data: { actorId: user.id, action: "admin.provisioned", entity: "User", entityId: user.id, summary: `CLI provisioning (${role})` } });
  console.log(`✔ ${role} account ready: ${user.email}`);
}

main()
  .catch((err) => {
    console.error(`✖ ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
