import { mkdir, readFile, rm, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { StorageClient } from "@supabase/storage-js";
import { env } from "../env";

/**
 * Object storage behind one interface.
 *  - supabase: Supabase Storage (recommended for production with Supabase backend).
 *  - s3:       any S3-compatible service (AWS S3, Cloudflare R2, Backblaze B2, MinIO).
 *  - local:    files on disk under LOCAL_STORAGE_DIR, served by GET /media/*. Development only —
 *              serverless file systems are ephemeral, so uploads would not persist across deployments.
 */
export interface StorageDriver {
  readonly name: "s3" | "local" | "supabase";
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  publicUrl(key: string): string;
}

/** Keys are generated server-side only: `<kind>/<yyyy>/<mm>/<cuid>.<ext>` — never from user filenames. */
export function assertSafeKey(key: string) {
  if (!/^[a-z]+\/\d{4}\/\d{2}\/[a-z0-9]+\.[a-z0-9]+$/.test(key)) throw new Error("Unsafe storage key");
}

class S3Driver implements StorageDriver {
  readonly name = "s3" as const;
  private client: S3Client;
  constructor(private bucket: string, private base: string) {
    const e = env();
    this.client = new S3Client({
      region: e.S3_REGION,
      endpoint: e.S3_ENDPOINT,
      forcePathStyle: e.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: e.S3_ACCESS_KEY_ID!, secretAccessKey: e.S3_SECRET_ACCESS_KEY! },
    });
  }
  async put(key: string, body: Buffer, contentType: string) {
    assertSafeKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
        ContentDisposition: contentType === "application/pdf" ? "inline" : undefined,
      }),
    );
  }
  async delete(key: string) {
    assertSafeKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
  publicUrl(key: string) {
    return `${this.base.replace(/\/$/, "")}/${key}`;
  }
}

class LocalDriver implements StorageDriver {
  readonly name = "local" as const;
  constructor(private root: string) {}
  private resolve(key: string) {
    assertSafeKey(key);
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root) + path.sep)) throw new Error("Path escape");
    return full;
  }
  async put(key: string, body: Buffer) {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
  }
  async delete(key: string) {
    await rm(this.resolve(key), { force: true });
  }
  publicUrl(key: string) {
    // Served by this API (GET /media/*). Absolute when the frontend is on another origin.
    return `${env().API_PUBLIC_URL}/media/${key}`;
  }
  async read(key: string) {
    const full = this.resolve(key);
    const info = await stat(full);
    return { body: await readFile(full), size: info.size };
  }
}

class SupabaseStorageDriver implements StorageDriver {
  readonly name = "supabase" as const;
  private client: ReturnType<InstanceType<typeof StorageClient>["from"]>;
  private baseUrl: string;

  constructor(url: string, serviceKey: string, bucket: string) {
    const storageClient = new StorageClient(`${url}/storage/v1`, {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    });
    this.client = storageClient.from(bucket);
    // Public URL pattern: {url}/storage/v1/object/public/{bucket}/{key}
    this.baseUrl = `${url}/storage/v1/object/public/${bucket}`;
  }

  async put(key: string, body: Buffer, contentType: string) {
    assertSafeKey(key);
    const { error } = await this.client.upload(key, body, {
      contentType,
      cacheControl: "31536000",
      upsert: true,
    });
    if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  async delete(key: string) {
    assertSafeKey(key);
    const { error } = await this.client.remove([key]);
    if (error) throw new Error(`Supabase Storage delete failed: ${error.message}`);
  }

  publicUrl(key: string) {
    return `${this.baseUrl}/${key}`;
  }
}

let driver: StorageDriver | undefined;
export function storage(): StorageDriver {
  if (driver) return driver;
  const e = env();
  if (e.STORAGE_DRIVER === "supabase") {
    driver = new SupabaseStorageDriver(e.SUPABASE_URL!, e.SUPABASE_SERVICE_KEY!, e.SUPABASE_STORAGE_BUCKET!);
  } else if (e.STORAGE_DRIVER === "s3") {
    driver = new S3Driver(e.S3_BUCKET!, e.S3_PUBLIC_URL!);
  } else {
    driver = new LocalDriver(path.resolve(e.LOCAL_STORAGE_DIR));
  }
  return driver;
}

export function localDriver(): LocalDriver | null {
  const d = storage();
  return d instanceof LocalDriver ? d : null;
}

export type PublicMedia = { id: string; url: string; alt: string; width: number | null; height: number | null; mimeType: string };

export function toPublicMedia<T extends { id: string; key: string; alt: string | null; title?: string | null; filename: string; width: number | null; height: number | null; mimeType: string }>(m: T | null | undefined): PublicMedia | null {
  if (!m) return null;
  return { id: m.id, url: storage().publicUrl(m.key), alt: m.alt ?? "", width: m.width, height: m.height, mimeType: m.mimeType };
}
