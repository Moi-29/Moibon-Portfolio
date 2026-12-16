/**
 * Media housekeeping (safe by default — reports only).
 *
 *   npm run media:cleanup                     # report unused files and old trash
 *   npm run media:cleanup -- --trash-orphans  # move unused files (older than 24h) to the trash
 *   npm run media:cleanup -- --purge-days 30  # permanently delete files trashed more than 30 days ago
 *
 * Files that are referenced anywhere are never touched. Suitable for a scheduled job.
 */
import { parseArgs } from "node:util";
import { db } from "~/db";
import { findOrphans, purgeMedia, trashMedia } from "~/services/media.service";
import { pruneRateLimits } from "~/rate-limit";

async function main() {
  const { values } = parseArgs({ options: { "trash-orphans": { type: "boolean", default: false }, "purge-days": { type: "string" } } });
  const orphans = await findOrphans(24);
  console.log(`Unused files (older than 24h): ${orphans.length}`);
  for (const o of orphans) console.log(`  - ${o.filename} (${o.id})`);
  if (values["trash-orphans"]) {
    for (const o of orphans) await trashMedia(o.id, null);
    console.log(`Moved ${orphans.length} file(s) to the trash.`);
  }
  if (values["purge-days"]) {
    const days = Number(values["purge-days"]);
    if (!Number.isFinite(days) || days < 7) throw new Error("--purge-days must be a number of days ≥ 7");
    const old = await db.mediaAsset.findMany({ where: { deletedAt: { lt: new Date(Date.now() - days * 86_400_000) } }, select: { id: true, filename: true } });
    let purged = 0;
    for (const m of old) {
      try {
        await purgeMedia(m.id, null);
        purged++;
      } catch (err) {
        console.warn(`  ! kept ${m.filename}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    console.log(`Permanently deleted ${purged} file(s) trashed more than ${days} days ago.`);
  }
  await pruneRateLimits();
}

main()
  .catch((err) => {
    console.error(`✖ ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
