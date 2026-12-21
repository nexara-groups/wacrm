export interface ObjectUpload {
  readonly tenantId: string;
  readonly prefix: string;
  readonly contentType: string;
  readonly bytes: ArrayBuffer;
  readonly filename?: string;
}

export interface StoredObject {
  readonly key: string;
  readonly url: string;
}

export interface StoredObjectBody {
  readonly body: ReadableStream | ArrayBuffer;
  readonly contentType: string;
  readonly cacheControl: string;
  readonly etag?: string;
}

export interface StorageProvider {
  readonly name: string;
  putObject(input: ObjectUpload): Promise<StoredObject>;
  get(key: string): Promise<StoredObjectBody | null>;
  delete(key: string): Promise<void>;
  getSignedUrl(key: string, expiresInSeconds?: number): Promise<string>;
}
