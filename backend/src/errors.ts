import { Prisma } from "~/generated/prisma/client";
import type { ZodError } from "zod";

import type { ActionError, ErrorCode, FieldErrors } from "@shared/result";

export type { ActionError, ActionResult, ErrorCode, FieldErrors } from "@shared/result";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly fieldErrors?: FieldErrors,
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * Field errors keyed by field path. A wrapping "values" object (used by console
 * actions) is stripped so keys match form field names, e.g. "title" or "gallery.0.caption".
 */
export function validationError(error: ZodError, message = "Please correct the highlighted fields."): AppError {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const path = issue.path.filter((p, i) => !(i === 0 && p === "values"));
    const key = path.length ? path.join(".") : "_form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return new AppError("VALIDATION", fieldErrors._form?.[0] ?? message, fieldErrors);
}

/** Map any thrown value to a safe, user-presentable error. Internal details never leak. */
export function toActionError(err: unknown): ActionError {
  if (err instanceof AppError) return { code: err.code, message: err.message, fieldErrors: err.fieldErrors };
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = (err.meta?.target as string[] | string | undefined) ?? "value";
      const field = Array.isArray(target) ? target.join(", ") : String(target);
      return { code: "CONFLICT", message: `That ${field} is already in use.` };
    }
    if (err.code === "P2025") return { code: "NOT_FOUND", message: "The record no longer exists." };
    if (err.code === "P2003") return { code: "IN_USE", message: "This record is referenced by other content." };
  }
  return { code: "INTERNAL", message: "Something went wrong on our side. The error has been logged." };
}
