import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { db } from "~/db";
import { prepareUpload, purgeMedia, trashMedia, uploadMedia, findOrphans } from "~/services/media.service";
import { saveProfile } from "~/services/site.service";
import { profileSchema } from "@shared/validation/site";
import { makeUser } from "../support/factories";

const png = () => sharp({ create: { width: 64, height: 48, channels: 3, background: "#e9a64b" } }).png().toBuffer();

describe("media", () => {
  it("validates by content, not by name: rejects SVG/HTML disguised as images", async () => {
    await expect(prepareUpload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(prepareUpload(Buffer.from("<html><body>hi</body></html>"))).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(prepareUpload(Buffer.alloc(0))).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("re-encodes images to WebP with dimensions", async () => {
    const out = await prepareUpload(await png());
    expect(out).toMatchObject({ kind: "IMAGE", mimeType: "image/webp", width: 64, height: 48 });
  });

  it("stores uploads, de-duplicates identical files and generates safe keys", async () => {
    const u = await makeUser();
    const bytes = await png();
    const first = await uploadMedia({ name: "../../etc/passwd.png", bytes }, u.id);
    expect(first.duplicate).toBe(false);
    expect(first.asset.key).toMatch(/^images\/\d{4}\/\d{2}\/[a-z0-9]+\.webp$/);
    expect(first.asset.filename).not.toContain("/");
    const second = await uploadMedia({ name: "copy.png", bytes }, u.id);
    expect(second).toMatchObject({ duplicate: true, asset: { id: first.asset.id } });
  });

  it("blocks deleting media that is in use; purges only from the trash", async () => {
    const u = await makeUser();
    const { asset } = await uploadMedia({ name: "portrait.png", bytes: await png() }, u.id);
    await saveProfile(profileSchema.parse({ fullName: "Ada Lovelace", title: "Engineer", bio: [], interests: [], showEmail: false, showPhone: false, availability: "AVAILABLE", portraitId: asset.id }), u.id);
    await expect(trashMedia(asset.id, u.id)).rejects.toMatchObject({ code: "IN_USE" });
    await db.profile.update({ where: { id: "profile" }, data: { portraitId: null } });
    await expect(purgeMedia(asset.id, u.id)).rejects.toThrow(/trash/);
    await trashMedia(asset.id, u.id);
    await purgeMedia(asset.id, u.id);
    expect(await db.mediaAsset.count()).toBe(0);
  });

  it("finds orphaned files (not referenced anywhere)", async () => {
    const u = await makeUser();
    const { asset } = await uploadMedia({ name: "orphan.png", bytes: await png() }, u.id);
    expect(await findOrphans(24)).toHaveLength(0); // fresh uploads are excluded
    await db.mediaAsset.update({ where: { id: asset.id }, data: { createdAt: new Date(Date.now() - 48 * 3600_000) } });
    expect((await findOrphans(24)).map((o) => o.id)).toEqual([asset.id]);
  });
});
