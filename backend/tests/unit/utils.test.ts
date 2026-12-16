import { describe, expect, it } from "vitest";
import { formatBytes, hash32, pad2, safeHref, slugify } from "@shared/utils";
import { deviceFromUserAgent, isBot, referrerHost } from "@shared/analytics";
import { sectionIdForHref } from "@shared/navigation";

describe("utils", () => {
  it("slugify normalises accents, case and symbols", () => {
    expect(slugify("  Oda-Bultum Student Management!  ")).toBe("oda-bultum-student-management");
    expect(slugify("Café Déjà Vu")).toBe("cafe-deja-vu");
  });
  it("safeHref allows only safe schemes and same-site paths", () => {
    expect(safeHref("/projects")).toBe("/projects");
    expect(safeHref("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHref("mailto:a@b.co")).toBe("mailto:a@b.co");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("data:text/html,x")).toBeNull();
  });
  it("hash32 is deterministic", () => {
    expect(hash32("Moibon")).toBe(hash32("Moibon"));
    expect(hash32("a")).not.toBe(hash32("b"));
  });
  it("formats", () => {
    expect(pad2(3)).toBe("03");
    expect(formatBytes(2048)).toBe("2.0 KB");
  });
  it("maps nav hrefs to home sections", () => {
    expect(sectionIdForHref("/")).toBe("top");
    expect(sectionIdForHref("/projects")).toBe("projects");
    expect(sectionIdForHref("https://x.dev")).toBeNull();
  });
});

describe("analytics helpers", () => {
  it("detects bots and missing user agents", () => {
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot("Mozilla/5.0 (Windows NT 10.0) Chrome/130")).toBe(false);
  });
  it("classifies devices", () => {
    expect(deviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17) Mobile")).toBe("MOBILE");
    expect(deviceFromUserAgent("Mozilla/5.0 (iPad; CPU OS 17)")).toBe("TABLET");
    expect(deviceFromUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X)")).toBe("DESKTOP");
  });
  it("keeps only external referrer hosts", () => {
    expect(referrerHost("https://www.linkedin.com/feed?x=1", "example.com")).toBe("linkedin.com");
    expect(referrerHost("https://example.com/about", "example.com")).toBeNull();
    expect(referrerHost("not a url", "example.com")).toBeNull();
  });
});
