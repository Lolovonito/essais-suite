import { normalizeProject } from './sampleProject.ts';
import type { AppSettings, EssayProject, UserProfile } from './types.ts';

const DB_NAME = 'essais_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const LEGACY_KEY = 'essais.activeProject.lyc3.v1';
const PROFILE_KEY = 'essais.userProfile.v1';
const SETTINGS_KEY = 'essais.appSettings.v1';
const FALLBACK_PROJECTS_KEY = 'essais.projects.fallback.v1';
const SEEDED_KEY = 'essais.seeded.v1';

const DEFAULT_PROFILE: UserProfile = {
  name: '',
  institution: '',
  course: 'Lengua y Comunicación III',
  instructor: '',
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'cielo',
  lastLightTheme: 'cielo',
  fontScale: 'normal',
};

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

function readFallbackProjects(): EssayProject[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FALLBACK_PROJECTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as Array<Partial<EssayProject>>;
    return Array.isArray(arr) ? arr.map(normalizeProject) : [];
  } catch {
    return [];
  }
}

function writeFallbackProjects(projects: EssayProject[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FALLBACK_PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // Ignorar cuota llena
  }
}

export async function loadAllProjects(): Promise<EssayProject[]> {
  const db = await openDb();
  let projects: EssayProject[] = [];

  if (db) {
    projects = await new Promise<EssayProject[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const raw = (req.result as Array<Partial<EssayProject>>) ?? [];
        resolve(raw.map(normalizeProject));
      };
      req.onerror = () => resolve([]);
    });
  } else {
    projects = readFallbackProjects();
  }

  if (projects.length === 0) {
    const alreadySeeded =
      typeof localStorage !== 'undefined' && localStorage.getItem(SEEDED_KEY) === '1';
    if (alreadySeeded) {
      return [];
    }

    // Migrar ensayo previo si existía en localStorage
    let initial: EssayProject | null = null;
    if (typeof localStorage !== 'undefined') {
      try {
        const legacyRaw = localStorage.getItem(LEGACY_KEY);
        if (legacyRaw) {
          initial = normalizeProject(JSON.parse(legacyRaw) as Partial<EssayProject>);
        }
      } catch {
        initial = null;
      }
    }
    const seed = initial;
    if (seed) {
      await saveProjectToStore(seed);
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(SEEDED_KEY, '1');
        } catch {
          // Ignorar
        }
      }
      return [seed];
    }
    return [];
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SEEDED_KEY, '1');
    } catch {
      // Ignorar
    }
  }

  return projects.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function saveProjectToStore(project: EssayProject): Promise<void> {
  const normalized = normalizeProject(project);
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return;
  }
  const current = readFallbackProjects().filter((p) => p.id !== normalized.id);
  writeFallbackProjects([normalized, ...current]);
}

export async function deleteProjectFromStore(id: string): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    return;
  }
  writeFallbackProjects(readFallbackProjects().filter((p) => p.id !== id));
}

export function duplicateProject(project: EssayProject): EssayProject {
  const now = new Date().toISOString();
  const baseTitle = project.meta.title.trim() || 'Ensayo sin título';
  return {
    ...structuredClone(project),
    id: `essais-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    updatedAt: now,
    meta: {
      ...project.meta,
      title: `${baseTitle} (Copia)`,
    },
  };
}

export function loadUserProfile(): UserProfile {
  if (typeof localStorage === 'undefined') return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Partial<UserProfile>) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignorar
  }
}

export function loadAppSettings(): AppSettings {
  if (typeof localStorage === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      const prefersDark =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      return {
        ...DEFAULT_SETTINGS,
        theme: prefersDark ? 'nocturno' : 'cielo',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      lastLightTheme:
        parsed.lastLightTheme ??
        (parsed.theme && parsed.theme !== 'nocturno' ? parsed.theme : 'cielo'),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignorar
  }
}

export function exportFullBackupJson(
  projects: EssayProject[],
  profile: UserProfile,
  settings: AppSettings
): void {
  const payload = {
    app: 'essais',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    settings,
    projects,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `respaldo-essais-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importFullBackupJson(rawText: string): {
  projects: EssayProject[];
  profile?: UserProfile;
  settings?: AppSettings;
} {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (parsed.format === 'essai' && parsed.project && typeof parsed.project === 'object') {
    return { projects: [normalizeProject(parsed.project as Partial<EssayProject>)] };
  }
  if (Array.isArray(parsed.projects)) {
    return {
      projects: (parsed.projects as Array<Partial<EssayProject>>).map(normalizeProject),
      profile: parsed.profile as UserProfile | undefined,
      settings: parsed.settings as AppSettings | undefined,
    };
  }
  if (parsed.meta && Array.isArray(parsed.facets)) {
    return { projects: [normalizeProject(parsed as Partial<EssayProject>)] };
  }
  throw new Error('Formato de respaldo no reconocido.');
}
