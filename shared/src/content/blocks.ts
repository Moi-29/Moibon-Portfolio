import { z } from "zod";

/**
 * Structured rich content. Stored as JSON, validated on every write, rendered by
 * React components — never as HTML — so stored content cannot inject markup or scripts.
 * Inline text supports a tiny safe syntax: **bold**, *italic*, `code`, [label](https://…).
 */
const text = z.string().trim().max(8000);

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("paragraph"), text: text.min(1) }),
  z.object({ type: z.literal("heading"), text: z.string().trim().min(1).max(200), level: z.union([z.literal(2), z.literal(3)]).default(3) }),
  z.object({ type: z.literal("list"), ordered: z.boolean().default(false), items: z.array(z.string().trim().min(1).max(1000)).min(1).max(50) }),
  z.object({ type: z.literal("quote"), text: text.min(1), cite: z.string().trim().max(200).optional() }),
  z.object({ type: z.literal("code"), code: z.string().max(10000).min(1), language: z.string().trim().max(30).optional() }),
  z.object({ type: z.literal("callout"), text: text.min(1) }),
  z.object({ type: z.literal("image"), mediaId: z.string().min(1), caption: z.string().trim().max(300).optional() }),
]);

export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block["type"];

export const blocksSchema = z.array(blockSchema).max(200);

/** Parse stored JSON defensively — invalid content renders as nothing rather than crashing a page. */
export function parseBlocks(value: unknown): Block[] {
  const parsed = blocksSchema.safeParse(value ?? []);
  return parsed.success ? parsed.data : [];
}

export function blocksToPlainText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "list":
          return b.items.join(" ");
        case "code":
        case "image":
          return "";
        default:
          return b.text;
      }
    })
    .filter(Boolean)
    .join(" ")
    .replace(/\*\*|\*|`|\[([^\]]+)\]\([^)]+\)/g, (m, label) => label ?? "");
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  paragraph: "Paragraph",
  heading: "Heading",
  list: "List",
  quote: "Quote",
  code: "Code",
  callout: "Callout",
  image: "Image",
};

/** Media ids referenced by a set of blocks (used for in-use checks). */
export function referencedMedia(blocks: Block[]): string[] {
  return blocks.flatMap((b) => (b.type === "image" ? [b.mediaId] : []));
}

export type InlineToken =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "italic"; value: string }
  | { kind: "code"; value: string }
  | { kind: "link"; value: string; href: string };

const INLINE = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(((?:https?:\/\/|mailto:|\/)[^)\s]+)\))/g;

export function tokenizeInline(input: string): InlineToken[] {
  const out: InlineToken[] = [];
  let last = 0;
  for (const m of input.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ kind: "text", value: input.slice(last, idx) });
    if (m[2]) out.push({ kind: "bold", value: m[2] });
    else if (m[4]) out.push({ kind: "italic", value: m[4] });
    else if (m[6]) out.push({ kind: "code", value: m[6] });
    else if (m[8] && m[9]) out.push({ kind: "link", value: m[8], href: m[9] });
    last = idx + m[0].length;
  }
  if (last < input.length) out.push({ kind: "text", value: input.slice(last) });
  return out;
}
