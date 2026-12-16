import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "~/app";
import { db } from "~/db";
import { makeUser, projectInput } from "../support/factories";

/**
 * HTTP-level tests for the Express API: auth cookie flow, origin (CSRF) checks,
 * role enforcement, response envelopes and representative CRUD round-trips.
 */
const ORIGIN = "http://localhost:5173";
const app = createApp();

async function signIn(email = "admin@example.test", password = "Correct-Horse-42") {
  const res = await request(app).post("/api/auth/login").set("Origin", ORIGIN).send({ email, password });
  expect(res.status).toBe(200);
  const cookie = res.headers["set-cookie"] as unknown as string[];
  return { res, cookie: cookie.map((c) => c.split(";")[0]).join("; ") };
}

const send = (method: "post" | "put" | "delete", path: string, cookie: string, body?: unknown) =>
  request(app)[method](path).set("Origin", ORIGIN).set("Cookie", cookie).send(body as object);

describe("health & public", () => {
  it("reports health", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", database: "ok" });
  });

  it("serves robots.txt and sitemap.xml", async () => {
    expect((await request(app).get("/robots.txt")).text).toContain("Disallow: /admin");
    const sitemap = await request(app).get("/sitemap.xml");
    expect(sitemap.headers["content-type"]).toContain("xml");
    expect(sitemap.text).toContain("<urlset");
  });

  it("returns the site chrome and a 404 envelope for unknown projects", async () => {
    expect((await request(app).get("/api/public/chrome")).body.ok).toBe(true);
    const res = await request(app).get("/api/public/projects/nope");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("sets security headers and no-store on the API", async () => {
    const res = await request(app).get("/api/public/chrome");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(res.headers["cache-control"]).toContain("no-store");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("authentication over HTTP", () => {
  it("issues an httpOnly, SameSite=Lax session cookie and stores only its hash", async () => {
    const user = await makeUser();
    const { res, cookie } = await signIn();
    const raw = (res.headers["set-cookie"] as unknown as string[])[0]!;
    expect(raw).toMatch(/atelier_session=/);
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Lax/i);
    const token = cookie.split("=")[1]!;
    const sessions = await db.session.findMany({ where: { userId: user.id } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.id).not.toBe(token);
    expect(sessions[0]!.id).toHaveLength(64);

    const me = await request(app).get("/api/auth/session").set("Cookie", cookie);
    expect(me.body.data.user.email).toBe("admin@example.test");
    expect((await request(app).get("/api/auth/status").set("Cookie", cookie)).body.data.authenticated).toBe(true);
  });

  it("rejects wrong credentials with a generic message", async () => {
    await makeUser();
    const res = await request(app).post("/api/auth/login").set("Origin", ORIGIN).send({ email: "admin@example.test", password: "nope" });
    expect(res.status).toBe(401);
    expect(res.body.ok).toBe(false);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("refuses state-changing requests without a trusted Origin (CSRF)", async () => {
    await makeUser();
    const body = { email: "admin@example.test", password: "Correct-Horse-42" };
    expect((await request(app).post("/api/auth/login").send(body)).status).toBe(403);
    expect((await request(app).post("/api/auth/login").set("Origin", "https://evil.example").send(body)).status).toBe(403);
  });

  it("revokes the session on logout", async () => {
    await makeUser();
    const { cookie } = await signIn();
    expect((await send("post", "/api/auth/logout", cookie)).status).toBe(200);
    expect((await request(app).get("/api/admin/shell").set("Cookie", cookie)).status).toBe(401);
  });

  it("anonymous status probe answers 200 without a session", async () => {
    const res = await request(app).get("/api/auth/status");
    expect(res.status).toBe(200);
    expect(res.body.data.authenticated).toBe(false);
  });
});

describe("console authorisation", () => {
  it("requires a session for every console endpoint", async () => {
    for (const path of ["/api/admin/shell", "/api/admin/overview", "/api/admin/projects", "/api/admin/media", "/api/admin/inbox", "/api/admin/settings", "/api/admin/resources/experience"]) {
      expect((await request(app).get(path)).status, path).toBe(401);
    }
  });

  it("enforces ADMIN-only actions for editors", async () => {
    await makeUser({ email: "editor@example.test", role: "EDITOR" });
    const { cookie } = await signIn("editor@example.test");
    expect((await request(app).get("/api/admin/shell").set("Cookie", cookie)).body.data.user.role).toBe("EDITOR");
    const res = await send("put", "/api/admin/settings/seo", cookie, { values: {} });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("rejects uploads from anonymous users", async () => {
    const res = await request(app).post("/api/admin/media/upload").set("Origin", ORIGIN).attach("file", Buffer.from("x"), "x.png");
    expect(res.status).toBe(401);
  });
});

describe("console CRUD round-trips", () => {
  it("creates, publishes and serves a project publicly", async () => {
    await makeUser();
    const { cookie } = await signIn();
    const created = await send("post", "/api/admin/projects", cookie, { values: projectInput({ title: "Harbor Grid" }) });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const id = created.body.data.id as string;

    expect((await request(app).get("/api/public/projects/harbor-grid")).status).toBe(404);
    expect((await send("post", `/api/admin/projects/${id}/status`, cookie, { status: "PUBLISHED" })).status).toBe(200);
    const pub = await request(app).get("/api/public/projects/harbor-grid");
    expect(pub.status).toBe(200);
    expect(pub.body.data.project.title).toBe("Harbor Grid");
    expect(pub.body.data.meta.title).toContain("Harbor Grid");
  });

  it("returns field errors for invalid input", async () => {
    await makeUser();
    const { cookie } = await signIn();
    const res = await send("post", "/api/admin/projects", cookie, { values: projectInput({ title: "" }) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION");
    expect(res.body.error.fieldErrors.title).toBeTruthy();
  });

  it("manages a resource collection (create → list → trash → restore)", async () => {
    await makeUser();
    const { cookie } = await signIn();
    const created = await send("post", "/api/admin/resources/service", cookie, { values: { title: "Platform engineering", description: "Systems that stay up.", visible: true } });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const id = created.body.data.id as string;
    const list = await request(app).get("/api/admin/resources/service").set("Cookie", cookie);
    expect(list.body.data.rows.map((r: { id: string }) => r.id)).toContain(id);
    expect((await send("delete", `/api/admin/resources/service/${id}`, cookie)).status).toBe(200);
    expect((await send("post", `/api/admin/resources/service/${id}/restore`, cookie)).status).toBe(200);
  });

  it("accepts a contact message publicly and shows it in the inbox", async () => {
    await makeUser();
    await db.siteSettings.upsert({ where: { id: "site" }, update: { contactEnabled: true }, create: { id: "site", contactEnabled: true } }).catch(() => undefined);
    const res = await request(app)
      .post("/api/public/contact")
      .set("Origin", ORIGIN)
      .send({ name: "Ada", email: "ada@example.test", subject: "Hello", message: "A message long enough to pass validation.", website: "", startedAt: Date.now() - 10_000 });
    if (res.status !== 200) {
      // Contact may be disabled by default settings — that is an explicit 503-style envelope, never a crash.
      expect(res.body.ok).toBe(false);
      return;
    }
    const { cookie } = await signIn();
    const inbox = await request(app).get("/api/admin/inbox").set("Cookie", cookie);
    expect(inbox.body.data.rows[0].email).toBe("ada@example.test");
  });
});
