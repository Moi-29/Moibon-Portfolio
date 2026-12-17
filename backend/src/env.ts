import { z } from "zod";

/**
 * Server environment, validated once on first access (the server validates it at
 * start-up and refuses to boot with an invalid configuration).
 */
const optionalString = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().url(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
    AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
    /** Public origin of the frontend (canonical URLs, sitemap, emails). */
    SITE_URL: z.string().url().default("http://localhost:5173"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    /** Comma-separated exact origins allowed to call the API with credentials. */
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:5173")
      .transform((v) => v.split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean)),
    /** Public origin of this API, used to build absolute media URLs. Empty = same origin as the frontend (proxy). */
    API_PUBLIC_URL: z
      .string()
      .default("")
      .transform((v) => v.replace(/\/$/, "")),
    /** Number of trusted reverse proxies in front of the API (for client IPs). */
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),
    /** Optional cookie domain (e.g. ".example.com"); leave empty for host-only cookies. */
    COOKIE_DOMAIN: optionalString,

    RESEND_API_KEY: optionalString,
    EMAIL_FROM: optionalString,
    CONTACT_NOTIFY_TO: optionalString,

    STORAGE_DRIVER: z.enum(["s3", "local", "supabase"]).default("local"),
    LOCAL_STORAGE_DIR: z.string().default("./storage"),
    S3_BUCKET: optionalString,
    S3_REGION: optionalString,
    S3_ENDPOINT: optionalString,
    S3_ACCESS_KEY_ID: optionalString,
    S3_SECRET_ACCESS_KEY: optionalString,
    S3_PUBLIC_URL: optionalString,
    S3_FORCE_PATH_STYLE: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    /** Supabase project URL (e.g. https://abc.supabase.co) */
    SUPABASE_URL: optionalString,
    /** Supabase service-role key — server-side only, never sent to the browser */
    SUPABASE_SERVICE_KEY: optionalString,
    /** Supabase Storage bucket name (must be public) */
    SUPABASE_STORAGE_BUCKET: optionalString,

    ANALYTICS_SALT: z.string().min(8).optional(),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === "s3") {
      for (const key of ["S3_BUCKET", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL"] as const) {
        if (!env[key]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: `${key} is required when STORAGE_DRIVER=s3` });
      }
    }
    if (env.STORAGE_DRIVER === "supabase") {
      for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_KEY", "SUPABASE_STORAGE_BUCKET"] as const) {
        if (!env[key]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: `${key} is required when STORAGE_DRIVER=supabase` });
      }
    }
  });

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment — ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Integration status for the console. Reports presence only — never values. */
export function integrationStatus() {
  const e = env();
  return {
    email: {
      configured: Boolean(e.RESEND_API_KEY && e.EMAIL_FROM),
      notifyTarget: Boolean(e.CONTACT_NOTIFY_TO),
    },
    storage: {
      driver: e.STORAGE_DRIVER,
      productionReady: e.STORAGE_DRIVER === "s3" || e.STORAGE_DRIVER === "supabase",
    },
    analytics: { saltConfigured: Boolean(e.ANALYTICS_SALT) },
  };
}
