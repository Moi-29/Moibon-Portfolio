import { db } from "~/db";
import { hashPassword } from "~/auth/password";

export async function makeUser(overrides: { email?: string; role?: "ADMIN" | "EDITOR"; password?: string } = {}) {
  return db.user.create({
    data: { email: overrides.email ?? "admin@example.test", name: "Test Admin", role: overrides.role ?? "ADMIN", passwordHash: await hashPassword(overrides.password ?? "Correct-Horse-42") },
  });
}

export const emptyCaseStudy = { overview: [], problem: [], objectives: [], architecture: [], decisions: [], implementation: [], features: [], challenges: [], outcomes: [] };

export function projectInput(overrides: Record<string, unknown> = {}) {
  return {
    title: "Atlas Platform",
    summary: "A dependable platform for a real organisation.",
    status: "DRAFT",
    state: "LIVE",
    featured: false,
    year: 2025,
    technologyIds: [],
    gallery: [],
    noIndex: false,
    ...emptyCaseStudy,
    ...overrides,
  };
}
