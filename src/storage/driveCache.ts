import { del, get, set } from 'idb-keyval';

export const DRIVE_CACHE_PREFIX = 'drive-cache:v1:';

export interface DriveCacheStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  del(key: string): Promise<void>;
}

const defaultIdbStore: DriveCacheStore = {
  get: (key) => get(key),
  set: (key, value) => set(key, value),
  del: (key) => del(key),
};

export class MemoryDriveCacheStore implements DriveCacheStore {
  private map = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | undefined> {
    return this.map.get(key) as T | undefined;
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.map.set(key, value);
  }

  async del(key: string): Promise<void> {
    this.map.delete(key);
  }
}

interface CachedJsonEntry<T> {
  kind: 'json';
  modifiedTime: string;
  value: T;
}

interface CachedBlobEntry {
  kind: 'blob';
  modifiedTime: string;
  bytes: ArrayBuffer;
  type: string;
}

export class DriveFileCache {
  private readonly store: DriveCacheStore;

  constructor(store: DriveCacheStore = defaultIdbStore) {
    this.store = store;
  }

  private key(fileId: string): string {
    return `${DRIVE_CACHE_PREFIX}${fileId}`;
  }

  async getJson<T>(fileId: string, modifiedTime: string): Promise<T | null> {
    if (!modifiedTime) return null;
    try {
      const entry = await this.store.get<CachedJsonEntry<T>>(this.key(fileId));
      if (entry && entry.kind === 'json' && entry.modifiedTime === modifiedTime) {
        return entry.value;
      }
      return null;
    } catch {
      return null;
    }
  }

  async setJson<T>(fileId: string, modifiedTime: string, value: T): Promise<void> {
    if (!modifiedTime) return;
    try {
      const entry: CachedJsonEntry<T> = { kind: 'json', modifiedTime, value };
      await this.store.set(this.key(fileId), entry);
    } catch {
      // Cache write failure should never break Drive reads
    }
  }

  async getBlob(fileId: string, modifiedTime: string): Promise<Blob | null> {
    if (!modifiedTime) return null;
    try {
      const entry = await this.store.get<CachedBlobEntry | { modifiedTime: string; blob: Blob }>(
        this.key(fileId),
      );
      if (!entry || entry.modifiedTime !== modifiedTime) {
        return null;
      }
      if ('bytes' in entry && entry.bytes) {
        return new Blob([entry.bytes], { type: entry.type || 'image/png' });
      }
      if ('blob' in entry && entry.blob instanceof Blob) {
        return entry.blob;
      }
      return null;
    } catch {
      return null;
    }
  }

  async setBlob(fileId: string, modifiedTime: string, blob: Blob): Promise<void> {
    if (!modifiedTime) return;
    try {
      const bytes = await blob.arrayBuffer();
      const entry: CachedBlobEntry = {
        kind: 'blob',
        modifiedTime,
        bytes,
        type: blob.type || 'image/png',
      };
      await this.store.set(this.key(fileId), entry);
    } catch {
      // Cache write failure should never break Drive reads
    }
  }

  async invalidate(fileId: string): Promise<void> {
    try {
      await this.store.del(this.key(fileId));
    } catch {
      // Ignore deletion errors
    }
  }
}

export const sharedDriveFileCache = new DriveFileCache();
