import { db } from "./db";
import { logger } from "./logger";
import type { Prisma } from "~/generated/prisma/client";

type AuditInput = {
  actorId?: string | null;
  action: string; // e.g. "project.publish"
  entity: string; // e.g. "Project"
  entityId?: string | null;
  summary?: string;
  ipHash?: string | null;
};

/** Records an audit entry. Never throws — auditing must not break the mutation it describes. */
export async function audit(entry: AuditInput, tx?: Prisma.TransactionClient) {
  try {
    await (tx ?? db).auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        summary: entry.summary?.slice(0, 500),
        ipHash: entry.ipHash ?? null,
      },
    });
  } catch (err) {
    logger.error("audit.write_failed", { action: entry.action, err });
  }
}
