import type {
  AcademicSource,
  ClassifiedQuery,
  SearchCacheAdapter,
  SearchProvider,
} from './types.ts';

const DB_NAME = 'essais_search_cache_db';
const DB_VERSION = 1;
const STORE_NAME = 'queries';

export const SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface CacheEntry {
  key: string;
  timestamp: number;
  results: AcademicSource[];
}

export function buildCacheKey(
  classified: ClassifiedQuery,
  providers: SearchProvider[],
  language: string,
  openAccessOnly: boolean
): string {
  const normalizedValue =
    classified.type === 'text'
      ? classified.value.toLowerCase().trim().replace(/\s+/g, ' ')
      : classified.value;
  const sortedProviders = [...providers].sort().join(',');
  return `${classified.type}|${normalizedValue}|${sortedProviders}|${language}|oa:${openAccessOnly ? 1 : 0}`;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function createIndexedDbSearchCache(options?: {
  ttlMs?: number;
  now?: () => number;
}): SearchCacheAdapter {
  const ttlMs = options?.ttlMs ?? SEARCH_CACHE_TTL_MS;
  const now = options?.now ?? (() => Date.now());
  const memoryFallback = new Map<string, CacheEntry>();

  return {
    async get(key: string): Promise<AcademicSource[] | null> {
      const currentTime = now();
      const db = await openCacheDb();

      if (db) {
        const entry = await new Promise<CacheEntry | null>((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get(key);
            req.onsuccess = () => resolve((req.result as CacheEntry | undefined) ?? null);
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });

        if (!entry) return null;
        if (currentTime - entry.timestamp > ttlMs) {
          try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(key);
          } catch {
            // Ignore cleanup failure
          }
          return null;
        }
        return entry.results;
      }

      const memEntry = memoryFallback.get(key);
      if (!memEntry) return null;
      if (currentTime - memEntry.timestamp > ttlMs) {
        memoryFallback.delete(key);
        return null;
      }
      return memEntry.results;
    },

    async set(key: string, results: AcademicSource[]): Promise<void> {
      const entry: CacheEntry = {
        key,
        timestamp: now(),
        results,
      };
      const db = await openCacheDb();

      if (db) {
        await new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put(entry);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
        return;
      }

      memoryFallback.set(key, entry);
    },
  };
}
