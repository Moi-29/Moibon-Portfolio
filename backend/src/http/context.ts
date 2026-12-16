import type { CurrentAdmin } from "../auth/session";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Correlates log lines and error responses. */
      requestId: string;
      /** Set by `requireAuth` once the session has been re-validated. */
      admin?: CurrentAdmin;
    }
  }
}

export {};
