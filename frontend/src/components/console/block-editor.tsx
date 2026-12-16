
import * as React from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/field";
import { Menu, MenuContent, MenuItem, MenuTrigger, Switch } from "@/components/ui/primitives";
import { MediaField, type PickedMedia } from "./media-picker";
import { BLOCK_LABELS, type Block, type BlockType } from "@/lib/content/blocks";

type Preview = { url: string; filename: string; kind: "IMAGE" | "DOCUMENT" };

const EMPTY: Record<BlockType, Block> = {
  paragraph: { type: "paragraph", text: "" },
  heading: { type: "heading", text: "", level: 3 },
  list: { type: "list", ordered: false, items: [""] },
  quote: { type: "quote", text: "" },
  code: { type: "code", code: "" },
  callout: { type: "callout", text: "" },
  image: { type: "image", mediaId: "" },
};

/**
 * Structured content editor. Produces validated blocks (no HTML), so content
 * cannot inject markup. Inline formatting: **bold**, *italic*, `code`, [label](https://…).
 */
export function BlockEditor({
  id,
  value,
  onChange,
  previews,
  onPreview,
  label,
}: {
  id: string;
  value: Block[];
  onChange: (blocks: Block[]) => void;
  previews: Record<string, Preview>;
  onPreview: (m: PickedMedia) => void;
  label: string;
}) {
  const update = (i: number, patch: Partial<Block>) => onChange(value.map((b, j) => (j === i ? ({ ...b, ...patch } as Block) : b)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const add = (t: BlockType) => onChange([...value, structuredClone(EMPTY[t])]);

  return (
    <div id={id} className="flex flex-col gap-2" role="group" aria-label={label}>
      {value.length === 0 && <p className="rounded-sm border border-dashed border-line-strong px-4 py-5 text-center text-xs text-muted">No content yet. Add a block to start writing — empty sections stay hidden on the public site.</p>}
      {value.map((b, i) => (
        <div key={i} className="rounded-sm border border-line bg-obsidian/40">
          <div className="flex items-center justify-between gap-2 border-b border-line px-2.5 py-1.5">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-muted">{BLOCK_LABELS[b.type]}</span>
            <div className="flex items-center gap-0.5">
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move block up"><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="Move block down"><ArrowDown /></Button>
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove block"><Trash2 /></Button>
            </div>
          </div>
          <div className="p-2.5">
            {(b.type === "paragraph" || b.type === "callout") && (
              <Textarea aria-label={`${BLOCK_LABELS[b.type]} text`} rows={3} value={b.text} onChange={(e) => update(i, { text: e.target.value })} className="border-transparent bg-transparent" />
            )}
            {b.type === "heading" && (
              <div className="flex gap-2">
                <NativeSelect aria-label="Heading level" className="w-28" value={b.level} onChange={(e) => update(i, { level: Number(e.target.value) as 2 | 3 })}>
                  <option value={2}>Large</option>
                  <option value={3}>Small</option>
                </NativeSelect>
                <Input aria-label="Heading text" value={b.text} onChange={(e) => update(i, { text: e.target.value })} />
              </div>
            )}
            {b.type === "list" && (
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-xs text-muted">
                  <Switch checked={b.ordered} onCheckedChange={(v) => update(i, { ordered: v })} /> Numbered list
                </label>
                <Textarea aria-label="List items, one per line" rows={4} value={b.items.join("\n")} onChange={(e) => update(i, { items: e.target.value.split("\n") })} placeholder="One item per line" />
              </div>
            )}
            {b.type === "quote" && (
              <div className="flex flex-col gap-2">
                <Textarea aria-label="Quote" rows={2} value={b.text} onChange={(e) => update(i, { text: e.target.value })} />
                <Input aria-label="Attribution" placeholder="Attribution (optional)" value={b.cite ?? ""} onChange={(e) => update(i, { cite: e.target.value || undefined })} />
              </div>
            )}
            {b.type === "code" && (
              <div className="flex flex-col gap-2">
                <Input aria-label="Language" placeholder="Language (e.g. ts, sql)" value={b.language ?? ""} onChange={(e) => update(i, { language: e.target.value || undefined })} className="w-48" />
                <Textarea aria-label="Code" rows={6} value={b.code} onChange={(e) => update(i, { code: e.target.value })} className="font-mono text-xs" spellCheck={false} />
              </div>
            )}
            {b.type === "image" && (
              <div className="flex flex-col gap-2">
                <MediaField
                  id={`${id}-img-${i}`}
                  accept="image"
                  value={b.mediaId || null}
                  preview={b.mediaId ? (previews[b.mediaId] ?? null) : null}
                  onChange={(mid, m) => {
                    if (m) onPreview(m);
                    update(i, { mediaId: mid ?? "" });
                  }}
                />
                <Input aria-label="Caption" placeholder="Caption (optional)" value={b.caption ?? ""} onChange={(e) => update(i, { caption: e.target.value || undefined })} />
              </div>
            )}
          </div>
        </div>
      ))}
      <Menu>
        <MenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="w-fit">
            <Plus /> Add block
          </Button>
        </MenuTrigger>
        <MenuContent align="start">
          {(Object.keys(EMPTY) as BlockType[]).map((t) => (
            <MenuItem key={t} onSelect={() => add(t)}>{BLOCK_LABELS[t]}</MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </div>
  );
}

/** Drop incomplete blocks before saving (empty paragraphs, list blanks, images without a file). */
export function cleanBlocks(blocks: Block[]): Block[] {
  return blocks
    .map((b) => (b.type === "list" ? { ...b, items: b.items.map((s) => s.trim()).filter(Boolean) } : b))
    .filter((b) => {
      switch (b.type) {
        case "list":
          return b.items.length > 0;
        case "image":
          return Boolean(b.mediaId);
        case "code":
          return b.code.trim().length > 0;
        default:
          return b.text.trim().length > 0;
      }
    });
}
