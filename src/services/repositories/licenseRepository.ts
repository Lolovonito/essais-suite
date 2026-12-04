import {
  createDefaultLicenseState,
  createLicenseStateFromPreset,
  DEMO_MODE,
  type LicensePreset,
  type LicenseState,
} from '../../config/planConfig.ts';

const DB_NAME = 'essais_repositories_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv_state';
const LICENSE_KEY = 'essais.licenseState.v2';

export interface LicenseRepository {
  getLicenseState(): Promise<LicenseState>;
  saveLicenseState(state: LicenseState): Promise<void>;
  applyPreset(preset: LicensePreset): Promise<LicenseState>;
}

function openRepoDb(): Promise<IDBDatabase | null> {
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

function readLocalFallback(): LicenseState | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LICENSE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LicenseState;
  } catch {
    return null;
  }
}

function writeLocalFallback(state: LicenseState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LICENSE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function createIndexedDbLicenseRepository(): LicenseRepository {
  let memoryState: LicenseState | null = null;

  return {
    async getLicenseState(): Promise<LicenseState> {
      if (DEMO_MODE) {
        if (memoryState) return memoryState;
        const initialDemo = createDefaultLicenseState(true);
        memoryState = initialDemo;
        return initialDemo;
      }

      const db = await openRepoDb();
      if (db) {
        const stored = await new Promise<LicenseState | null>((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const req = tx.objectStore(STORE_NAME).get(LICENSE_KEY);
            req.onsuccess = () => {
              const record = req.result as { key: string; value?: LicenseState } | undefined;
              resolve(record?.value ?? null);
            };
            req.onerror = () => resolve(null);
          } catch {
            resolve(null);
          }
        });
        if (stored) {
          memoryState = stored;
          return stored;
        }
      }

      const fallback = memoryState ?? readLocalFallback();
      if (fallback) return fallback;
      const initial = createDefaultLicenseState();
      memoryState = initial;
      return initial;
    },

    async saveLicenseState(state: LicenseState): Promise<void> {
      memoryState = state;
      if (DEMO_MODE) return;
      writeLocalFallback(state);
      const db = await openRepoDb();
      if (!db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put({ key: LICENSE_KEY, value: state });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },

    async applyPreset(preset: LicensePreset): Promise<LicenseState> {
      const next = createLicenseStateFromPreset(preset);
      await this.saveLicenseState(next);
      return next;
    },
  };
}

export const defaultLicenseRepository = createIndexedDbLicenseRepository();
