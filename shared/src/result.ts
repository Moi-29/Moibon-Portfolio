/** The response contract between the Express API and the frontend. */
export type ErrorCode =
  | "VALIDATION"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "IN_USE"
  | "UNAVAILABLE"
  | "INTERNAL";

export type FieldErrors = Record<string, string[] | undefined>;
export type ActionError = { code: ErrorCode; message: string; fieldErrors?: FieldErrors };
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError };

export const STATUS_FOR: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  IN_USE: 409,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
  INTERNAL: 500,
};

/** One console search result. */
export type SearchHit = { group: string; title: string; subtitle?: string; href: string };
