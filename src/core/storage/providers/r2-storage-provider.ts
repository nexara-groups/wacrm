import { AppError } from "../../../shared/errors";
import type {
  ObjectUpload,
  StorageProvider,
  StoredObject,
  StoredObjectBody,
} from "../storage-provider.interface";

const MAX_OBJECT_BYTES = 10 * 1024 * 1024;
const CACHE_CONTROL = "private, max-age=300";

interface R2ObjectBody {
  readonly body: ReadableStream;
  readonly etag?: string;
  readonly httpMetadata?: { readonly contentType?: string; readonly cacheControl?: string };
  arrayBuffer?(): Promise<ArrayBuffer>;
}

export interface R2BucketBinding {
  put(
    key: string,
    value: ArrayBuffer,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<void>;
}

export interface R2StorageConfig {
  readonly bucket: R2BucketBinding;
  readonly publicOrigin: string;
}

export class R2StorageProvider implements StorageProvider {
  readonly name = "r2";

  constructor(private readonly config: R2StorageConfig) {}

  async putObject(input: ObjectUpload): Promise<StoredObject> {
    if (input.bytes.byteLength < 1 || input.bytes.byteLength > MAX_OBJECT_BYTES) {
      throw AppError.validation("File must be between 1 byte and 10 MiB.");
    }
    if (!/^[a-zA-Z0-9_-]+$/.test(input.tenantId) || !/^[a-zA-Z0-9/_-]+$/.test(input.prefix)) {
      throw AppError.validation("Invalid media key scope.");
    }
    const extension = extensionFor(input.contentType, input.filename);
    const key = `${input.tenantId}/${input.prefix}/${crypto.randomUUID()}.${extension}`;
    await this.config.bucket.put(key, input.bytes, {
      httpMetadata: { contentType: input.contentType, cacheControl: CACHE_CONTROL },
    });
    return { key, url: await this.getSignedUrl(key) };
  }

  async get(key: string): Promise<StoredObjectBody | null> {
    if (!isSafeKey(key)) return null;
    const object = await this.config.bucket.get(key);
    if (!object) return null;
    return {
      body: object.body,
      contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
      cacheControl: object.httpMetadata?.cacheControl ?? CACHE_CONTROL,
      etag: object.etag,
    };
  }

  async delete(key: string): Promise<void> {
    if (!isSafeKey(key)) return;
    await this.config.bucket.delete(key);
  }

  async getSignedUrl(key: string): Promise<string> {
    const encoded = key.split("/").map(encodeURIComponent).join("/");
    return `${this.config.publicOrigin.replace(/\/$/, "")}/api/media/${encoded}`;
  }
}

function isSafeKey(key: string): boolean {
  return /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9/_-]+\/[0-9a-f-]+\.[a-z0-9]+$/.test(key);
}

function extensionFor(contentType: string, filename?: string): string {
  if (contentType === "image/jpeg") return "jpg";
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  const fromName = filename?.split(".").pop()?.toLowerCase();
  return fromName && /^[a-z0-9]+$/.test(fromName) ? fromName : "bin";
}
