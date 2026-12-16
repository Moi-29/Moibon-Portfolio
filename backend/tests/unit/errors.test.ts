import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError, toActionError, validationError } from "~/errors";

describe("error conventions", () => {
  it("validationError keys field errors by form field (stripping the values wrapper)", () => {
    const schema = z.object({ values: z.object({ title: z.string().min(2), gallery: z.array(z.object({ caption: z.string().max(1) })) }) });
    const r = schema.safeParse({ values: { title: "x", gallery: [{ caption: "long" }] } });
    expect(r.success).toBe(false);
    if (!r.success) {
      const e = validationError(r.error);
      expect(Object.keys(e.fieldErrors ?? {})).toEqual(["title", "gallery.0.caption"]);
    }
  });
  it("never leaks unexpected error details", () => {
    expect(toActionError(new Error("connection string postgres://secret"))).toEqual({ code: "INTERNAL", message: expect.not.stringContaining("secret") });
    expect(toActionError(new AppError("NOT_FOUND", "Gone"))).toMatchObject({ code: "NOT_FOUND", message: "Gone" });
  });
});
