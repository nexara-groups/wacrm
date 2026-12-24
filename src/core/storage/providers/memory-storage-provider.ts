import { AppError } from "../../../shared/errors";
import type {
  ObjectUpload,
  StorageProvider,
  StoredObject,
  StoredObjectBody,
} from "../storage-provider.interface";

export class MemoryStorageProvider implements StorageProvider {
  readonly name = "memory";
  private readonly objects = new Map<string, { bytes: ArrayBuffer; contentType: string }>();

  async putObject(input: ObjectUpload): Promise<StoredObject> {
    if (input.bytes.byteLength < 1) throw AppError.validation("File is empty.");
    const key = `${input.tenantId}/${input.prefix}/${crypto.randomUUID()}`;
    this.objects.set(key, { bytes: input.bytes, contentType: input.contentType });
    return { key, url: `/api/media/${key}` };
  }

  async get(key: string): Promise<StoredObjectBody | null> {
    const object = this.objects.get(key);
    if (!object) return null;
    return {
      body: object.bytes,
      contentType: object.contentType,
      cacheControl: "private, max-age=60",
    };
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  async getSignedUrl(key: string): Promise<string> {
    return `/api/media/${key}`;
  }
}
