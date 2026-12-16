import { describe, expect, it } from "vitest";
import { blocksSchema, blocksToPlainText, parseBlocks, referencedMedia, tokenizeInline } from "@shared/content/blocks";

describe("content blocks", () => {
  it("accepts valid structured content", () => {
    const r = blocksSchema.safeParse([
      { type: "paragraph", text: "Hello **world**" },
      { type: "heading", text: "Section", level: 2 },
      { type: "list", items: ["a", "b"] },
      { type: "image", mediaId: "m1", caption: "Fig" },
    ]);
    expect(r.success).toBe(true);
  });

  it("rejects unknown block types (no raw HTML blocks exist)", () => {
    expect(blocksSchema.safeParse([{ type: "html", html: "<script>alert(1)</script>" }]).success).toBe(false);
  });

  it("parseBlocks degrades invalid stored JSON to an empty document", () => {
    expect(parseBlocks({ not: "an array" })).toEqual([]);
    expect(parseBlocks(null)).toEqual([]);
  });

  it("tokenizes the safe inline syntax", () => {
    expect(tokenizeInline("a **b** *c* `d` [e](https://x.dev)")).toEqual([
      { kind: "text", value: "a " },
      { kind: "bold", value: "b" },
      { kind: "text", value: " " },
      { kind: "italic", value: "c" },
      { kind: "text", value: " " },
      { kind: "code", value: "d" },
      { kind: "text", value: " " },
      { kind: "link", value: "e", href: "https://x.dev" },
    ]);
  });

  it("does not turn javascript: URLs into links", () => {
    const tokens = tokenizeInline("[x](javascript:alert(1))");
    expect(tokens.every((t) => t.kind !== "link")).toBe(true);
  });

  it("finds referenced media and extracts plain text", () => {
    const blocks = parseBlocks([{ type: "paragraph", text: "See [docs](https://a.b)" }, { type: "image", mediaId: "abc" }]);
    expect(referencedMedia(blocks)).toEqual(["abc"]);
    expect(blocksToPlainText(blocks)).toBe("See docs");
  });
});
