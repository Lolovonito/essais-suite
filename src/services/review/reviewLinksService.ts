import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { getDocumentProfile } from '../../config/documentProfiles.ts';
import { getDocumentTypeSpec } from '../../config/documentTypes.ts';
import { hasActiveManualDraft } from '../../core/editorTools.ts';
import { stripUndefinedDeep } from '../../core/essaiFormat.ts';
import type {
  AdvisorFeedbackItem,
  DocumentKind,
  EssayProject,
  ProjectReviewLinkMeta,
} from '../../core/types.ts';
import { db, isFirebaseConfigured } from '../firebase.ts';

export const MIN_REVIEW_TOKEN_LENGTH = 32;
export const MAX_COMMENT_AUTHOR_LENGTH = 80;
export const MIN_COMMENT_BODY_LENGTH = 2;
export const MAX_COMMENT_BODY_LENGTH = 2000;
export const DEFAULT_REVIEW_LINK_TTL_DAYS = 30;

const LOCAL_REVIEW_DB_NAME = 'essais_review_links_db';
const LOCAL_REVIEW_DB_VERSION = 1;
const STORE_LINKS = 'review_links';
const STORE_COMMENTS = 'review_comments';

export interface ReviewLinkSectionSnapshot {
  id: string;
  title: string;
  content: string;
  kindLabel?: string;
}

export interface ReviewLinkSnapshot {
  token: string;
  ownerId: string;
  docId: string;
  docType: DocumentKind;
  title: string;
  subtitle?: string;
  authorName?: string;
  sections: ReviewLinkSectionSnapshot[];
  createdAt: string;
  expiresAt: string;
  isActive: boolean;
  storageMode: 'firestore' | 'local';
}

export interface ReviewLinkComment {
  id: string;
  token: string;
  sectionId: string;
  authorName: string;
  body: string;
  createdAt: string;
  resolved: boolean;
}

export interface CommentValidationResult {
  ok: boolean;
  error?: string;
  value?: {
    sectionId: string;
    authorName: string;
    body: string;
  };
}

/**
 * Genera un token aleatorio criptográficamente seguro (>= 32 caracteres URL-safe).
 */
export function generateReviewToken(byteLength = 32): string {
  const bytes = new Uint8Array(Math.max(24, byteLength));
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');

  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isValidReviewToken(token: string): boolean {
  return (
    typeof token === 'string' &&
    token.length >= MIN_REVIEW_TOKEN_LENGTH &&
    token.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(token)
  );
}

/**
 * Valida y normaliza un comentario enviado por un asesor (con nombre por defecto «Asesor»).
 */
export function validateReviewCommentInput(input: {
  sectionId: string;
  authorName?: string;
  body: string;
}): CommentValidationResult {
  const sectionId = (input.sectionId ?? '').trim();
  if (!sectionId || sectionId.length > 120) {
    return { ok: false, error: 'Selecciona un apartado válido del documento.' };
  }

  const rawName = (input.authorName ?? '').trim();
  const authorName = (rawName || 'Asesor').slice(0, MAX_COMMENT_AUTHOR_LENGTH);

  const body = (input.body ?? '').trim();
  if (body.length < MIN_COMMENT_BODY_LENGTH) {
    return {
      ok: false,
      error: 'Escribe una observación más detallada (mínimo 2 caracteres).',
    };
  }
  if (body.length > MAX_COMMENT_BODY_LENGTH) {
    return {
      ok: false,
      error: `El comentario no puede superar los ${MAX_COMMENT_BODY_LENGTH} caracteres.`,
    };
  }

  return {
    ok: true,
    value: { sectionId, authorName, body },
  };
}

function buildManualDraftReviewSections(manualDraft: string): ReviewLinkSectionSnapshot[] {
  const normalized = manualDraft.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [
      {
        id: 'manual',
        title: 'Editor manual',
        content: '',
        kindLabel: 'Escritura libre',
      },
    ];
  }

  const lines = normalized.split('\n');
  const sections: ReviewLinkSectionSnapshot[] = [];
  let currentTitle = 'Editor manual';
  let currentKind = 'Escritura libre';
  let currentLines: string[] = [];

  const flushCurrent = () => {
    const content = currentLines.join('\n').trim();
    if (!content && sections.length > 0) return;
    const idx = sections.length;
    sections.push({
      id: idx === 0 && currentTitle === 'Editor manual' ? 'manual' : `manual-sec-${idx + 1}`,
      title: currentTitle.slice(0, 120),
      content,
      kindLabel: currentKind,
    });
  };

  for (const rawLine of lines) {
    const headingMatch = rawLine.trim().match(/^(#{2,3})\s+(.+)$/);
    if (headingMatch) {
      if (currentLines.some((l) => l.trim().length > 0)) {
        flushCurrent();
      }
      currentTitle = headingMatch[2].trim();
      currentKind = headingMatch[1] === '###' ? 'Subapartado' : 'Apartado';
      currentLines = [];
      continue;
    }
    currentLines.push(rawLine);
  }

  if (currentLines.some((l) => l.trim().length > 0) || sections.length === 0) {
    flushCurrent();
  }

  return sections.slice(0, 58);
}

/**
 * Construye una instantánea de solo lectura por apartados a partir del proyecto activo.
 */
export function buildReviewLinkSnapshot(
  project: EssayProject,
  ownerId: string,
  options?: {
    token?: string;
    nowIso?: string;
    ttlDays?: number;
    storageMode?: 'firestore' | 'local';
  }
): ReviewLinkSnapshot {
  const docType: DocumentKind = project.meta.documentType ?? 'ensayo';
  const spec = getDocumentTypeSpec(docType);
  const profile = getDocumentProfile(docType);
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const nowDate = new Date(nowIso);
  const ttlMs = (options?.ttlDays ?? DEFAULT_REVIEW_LINK_TTL_DAYS) * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(nowDate.getTime() + ttlMs).toISOString();

  let sections: ReviewLinkSectionSnapshot[];
  if (hasActiveManualDraft(project)) {
    sections = buildManualDraftReviewSections(project.manualDraft ?? '');
  } else {
    sections = [];
    sections.push({
      id: 'intro',
      title: spec.introLabel,
      content: project.intro.content.trim(),
      kindLabel: 'Apertura',
    });

    project.facets.slice(0, 56).forEach((facet, idx) => {
      sections.push({
        id: facet.id,
        title: facet.title.trim() || `Apartado ${idx + 1}`,
        content: facet.content.trim(),
        kindLabel: profile.roles[facet.kind]?.label,
      });
    });

    sections.push({
      id: 'conclusion',
      title: spec.conclusionLabel,
      content: project.conclusion.content.trim(),
      kindLabel: 'Cierre',
    });
  }

  const token = options?.token && isValidReviewToken(options.token)
    ? options.token
    : generateReviewToken();

  return {
    token,
    ownerId,
    docId: project.id,
    docType,
    title: (project.meta.title.trim() || profile.untitledLabel).slice(0, 300),
    subtitle: project.meta.subtitle.trim().slice(0, 300) || undefined,
    authorName: project.meta.author.trim().slice(0, 120) || undefined,
    sections,
    createdAt: nowIso,
    expiresAt,
    isActive: true,
    storageMode: options?.storageMode ?? 'local',
  };
}

/**
 * Convierte una fecha ISO o Date en un `Timestamp` de Firestore para validar
 * `request.time < resource.data.expiresAt` directamente en `firestore.rules`.
 */
export function toFirestoreExpiresAtTimestamp(expiresAt: string | Date): Timestamp {
  const dt = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  if (Number.isNaN(dt.getTime())) {
    const fallbackMs = Date.now() + DEFAULT_REVIEW_LINK_TTL_DAYS * 24 * 60 * 60 * 1000;
    return Timestamp.fromDate(new Date(fallbackMs));
  }
  return Timestamp.fromDate(dt);
}

/**
 * Normaliza un valor de fecha leído desde Firestore (`Timestamp`, `Date` o ISO string)
 * a cadena ISO estándar para la UI y el respaldo local.
 */
export function normalizeReviewTimestampToIso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object') {
    const candidate = value as { toDate?: () => Date; seconds?: number; nanoseconds?: number };
    if (typeof candidate.toDate === 'function') {
      const dt = candidate.toDate();
      if (!Number.isNaN(dt.getTime())) return dt.toISOString();
    }
    if (typeof candidate.seconds === 'number') {
      const ms = candidate.seconds * 1000 + Math.floor((candidate.nanoseconds ?? 0) / 1e6);
      return new Date(ms).toISOString();
    }
  }
  return '';
}

/**
 * Construye el payload listo para `setDoc` en `reviewLinks/{token}` asegurando que
 * `expiresAt` sea una instancia real de Firestore `Timestamp` (sin aplanarse por `stripUndefinedDeep`).
 */
export function buildFirestoreReviewLinkPayload(
  snapshot: ReviewLinkSnapshot
): Record<string, unknown> & { expiresAt: Timestamp } {
  const basePayload = stripUndefinedDeep({
    ownerId: snapshot.ownerId,
    docId: snapshot.docId,
    docType: snapshot.docType,
    title: snapshot.title,
    subtitle: snapshot.subtitle,
    authorName: snapshot.authorName,
    sections: snapshot.sections,
    createdAt: snapshot.createdAt,
    isActive: snapshot.isActive,
  });

  return {
    ...basePayload,
    expiresAt: toFirestoreExpiresAtTimestamp(snapshot.expiresAt),
  };
}

export function isReviewLinkExpired(
  link: { expiresAt: string | Date | Timestamp | { toDate?: () => Date; seconds?: number } },
  nowMs: number = Date.now()
): boolean {
  const iso = normalizeReviewTimestampToIso(link.expiresAt);
  const expMs = new Date(iso).getTime();
  return Number.isFinite(expMs) && expMs < nowMs;
}

export function buildReviewLinkUrl(token: string, baseHref?: string): string {
  if (baseHref) {
    const clean = baseHref.split('#')[0];
    return `${clean}#/revision/${encodeURIComponent(token)}`;
  }
  if (typeof window !== 'undefined') {
    const clean = window.location.href.split('#')[0];
    return `${clean}#/revision/${encodeURIComponent(token)}`;
  }
  return `https://essais-estudio.web.app/#/revision/${encodeURIComponent(token)}`;
}

/**
 * Sincroniza comentarios recibidos desde `reviewLinks/{token}/comments` dentro del
 * checklist `advisorFeedback` de la Etapa VII, preservando ítems de IA / simulador
 * y evitando duplicados.
 */
export function mergeReviewCommentsIntoFeedback(
  existing: AdvisorFeedbackItem[],
  comments: ReviewLinkComment[],
  sections: Array<{ id: string; title: string }>
): AdvisorFeedbackItem[] {
  const sectionTitles = new Map(sections.map((s) => [s.id, s.title]));
  const nonReviewItems = existing.filter((item) => item.source !== 'review_link');

  const mappedComments: AdvisorFeedbackItem[] = comments
    .slice()
    .sort((a, b) => (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0))
    .map((c) => {
      const secTitle = sectionTitles.get(c.sectionId) ?? 'Apartado del manuscrito';
      return {
        id: `review-comment-${c.id}`,
        paragraphRef: `${secTitle} · ${c.authorName}`,
        blockId: c.sectionId,
        observation: c.body,
        suggestion: 'Observación enviada por tu asesor desde el enlace de revisión.',
        resolved: Boolean(c.resolved),
        source: 'review_link',
        reviewCommentId: c.id,
        authorName: c.authorName,
        createdAt: c.createdAt,
      };
    });

  return [...mappedComments, ...nonReviewItems];
}

function openLocalReviewDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(LOCAL_REVIEW_DB_NAME, LOCAL_REVIEW_DB_VERSION);
      req.onupgradeneeded = () => {
        const idb = req.result;
        if (!idb.objectStoreNames.contains(STORE_LINKS)) {
          idb.createObjectStore(STORE_LINKS, { keyPath: 'token' });
        }
        if (!idb.objectStoreNames.contains(STORE_COMMENTS)) {
          const store = idb.createObjectStore(STORE_COMMENTS, { keyPath: 'id' });
          store.createIndex('by_token', 'token', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export interface ReviewLinksService {
  createReviewLink(
    project: EssayProject,
    options?: { ownerId?: string | null; preferCloud?: boolean }
  ): Promise<{ snapshot: ReviewLinkSnapshot; meta: ProjectReviewLinkMeta }>;
  getReviewLink(token: string): Promise<ReviewLinkSnapshot | null>;
  revokeReviewLink(
    token: string,
    options?: { storageMode?: 'firestore' | 'local' }
  ): Promise<void>;
  listReviewComments(
    token: string,
    options?: { storageMode?: 'firestore' | 'local' }
  ): Promise<ReviewLinkComment[]>;
  addReviewComment(
    token: string,
    input: { sectionId: string; authorName?: string; body: string },
    options?: { storageMode?: 'firestore' | 'local' }
  ): Promise<ReviewLinkComment>;
  setReviewCommentResolved(
    token: string,
    commentId: string,
    resolved: boolean,
    options?: { storageMode?: 'firestore' | 'local' }
  ): Promise<void>;
  subscribeReviewComments(
    token: string,
    onUpdate: (comments: ReviewLinkComment[]) => void,
    options?: { storageMode?: 'firestore' | 'local' }
  ): () => void;
}

export function createReviewLinksService(config?: {
  useFirestore?: boolean;
  useIndexedDb?: boolean;
}): ReviewLinksService {
  const allowFirestore = config?.useFirestore ?? Boolean(isFirebaseConfigured && db);
  const allowIndexedDb = config?.useIndexedDb ?? true;

  const memoryLinks = new Map<string, ReviewLinkSnapshot>();
  const memoryComments = new Map<string, ReviewLinkComment[]>();
  const localListeners = new Map<string, Set<(comments: ReviewLinkComment[]) => void>>();

  function emitLocalComments(token: string, list: ReviewLinkComment[]) {
    const subs = localListeners.get(token);
    if (!subs) return;
    for (const cb of subs) {
      cb(list.slice());
    }
  }

  async function saveLocalLink(snapshot: ReviewLinkSnapshot): Promise<void> {
    memoryLinks.set(snapshot.token, snapshot);
    if (!allowIndexedDb) return;
    const idb = await openLocalReviewDb();
    if (!idb) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = idb.transaction(STORE_LINKS, 'readwrite');
        tx.objectStore(STORE_LINKS).put(snapshot);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async function loadLocalLink(token: string): Promise<ReviewLinkSnapshot | null> {
    const mem = memoryLinks.get(token);
    if (mem) return mem;
    if (!allowIndexedDb) return null;
    const idb = await openLocalReviewDb();
    if (!idb) return null;
    return new Promise<ReviewLinkSnapshot | null>((resolve) => {
      try {
        const tx = idb.transaction(STORE_LINKS, 'readonly');
        const req = tx.objectStore(STORE_LINKS).get(token);
        req.onsuccess = () => {
          const found = (req.result as ReviewLinkSnapshot | undefined) ?? null;
          if (found) memoryLinks.set(token, found);
          resolve(found);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function loadLocalComments(token: string): Promise<ReviewLinkComment[]> {
    const merged = new Map<string, ReviewLinkComment>();
    for (const c of memoryComments.get(token) ?? []) {
      merged.set(c.id, c);
    }
    if (allowIndexedDb) {
      const idb = await openLocalReviewDb();
      if (idb) {
        const stored = await new Promise<ReviewLinkComment[]>((resolve) => {
          try {
            const tx = idb.transaction(STORE_COMMENTS, 'readonly');
            const idx = tx.objectStore(STORE_COMMENTS).index('by_token');
            const req = idx.getAll(token);
            req.onsuccess = () => resolve((req.result as ReviewLinkComment[]) ?? []);
            req.onerror = () => resolve([]);
          } catch {
            resolve([]);
          }
        });
        for (const c of stored) merged.set(c.id, c);
      }
    }
    const list = Array.from(merged.values()).sort(
      (a, b) => (new Date(a.createdAt).getTime() || 0) - (new Date(b.createdAt).getTime() || 0)
    );
    memoryComments.set(token, list);
    return list;
  }

  async function saveLocalComment(comment: ReviewLinkComment): Promise<void> {
    const existing = (await loadLocalComments(comment.token)).filter((c) => c.id !== comment.id);
    const next = [...existing, comment].sort(
      (a, b) => (new Date(a.createdAt).getTime() || 0) - (new Date(b.createdAt).getTime() || 0)
    );
    memoryComments.set(comment.token, next);
    if (allowIndexedDb) {
      const idb = await openLocalReviewDb();
      if (idb) {
        await new Promise<void>((resolve) => {
          try {
            const tx = idb.transaction(STORE_COMMENTS, 'readwrite');
            tx.objectStore(STORE_COMMENTS).put(comment);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        });
      }
    }
    emitLocalComments(comment.token, next);
  }

  return {
    async createReviewLink(project, options) {
      const uid = options?.ownerId?.trim() || null;
      const shouldUseCloud = Boolean(
        allowFirestore && db && uid && options?.preferCloud !== false
      );

      if (shouldUseCloud && db && uid) {
        const snapshot = buildReviewLinkSnapshot(project, uid, { storageMode: 'firestore' });
        const linkRef = doc(db, 'reviewLinks', snapshot.token);
        const firestorePayload = buildFirestoreReviewLinkPayload(snapshot);
        await setDoc(linkRef, firestorePayload);
        await saveLocalLink(snapshot);
        return {
          snapshot,
          meta: {
            token: snapshot.token,
            createdAt: snapshot.createdAt,
            expiresAt: snapshot.expiresAt,
            isActive: true,
            storageMode: 'firestore',
          },
        };
      }

      const localSnapshot = buildReviewLinkSnapshot(project, uid || 'local-author', {
        storageMode: 'local',
      });
      await saveLocalLink(localSnapshot);
      return {
        snapshot: localSnapshot,
        meta: {
          token: localSnapshot.token,
          createdAt: localSnapshot.createdAt,
          expiresAt: localSnapshot.expiresAt,
          isActive: true,
          storageMode: 'local',
        },
      };
    },

    async getReviewLink(token) {
      if (!isValidReviewToken(token)) return null;

      if (allowFirestore && db) {
        try {
          const snap = await getDoc(doc(db, 'reviewLinks', token));
          if (snap.exists()) {
            const raw = snap.data() as Record<string, unknown>;
            const data = raw as Omit<ReviewLinkSnapshot, 'token' | 'storageMode'>;
            return {
              ...data,
              createdAt: normalizeReviewTimestampToIso(raw.createdAt) || data.createdAt,
              expiresAt: normalizeReviewTimestampToIso(raw.expiresAt),
              token,
              storageMode: 'firestore',
            };
          }
        } catch {
          // Si Firestore rechaza por inactivo o sin red, probar respaldo local
        }
      }

      return loadLocalLink(token);
    },

    async revokeReviewLink(token, options) {
      if (!isValidReviewToken(token)) return;
      const local = await loadLocalLink(token);

      if ((options?.storageMode === 'firestore' || local?.storageMode === 'firestore') && allowFirestore && db) {
        try {
          await updateDoc(doc(db, 'reviewLinks', token), { isActive: false });
        } catch {
          // Continuar actualizando estado local
        }
      }

      if (local) {
        await saveLocalLink({ ...local, isActive: false });
      }
    },

    async listReviewComments(token, options) {
      if (!isValidReviewToken(token)) return [];
      const useCloud = options?.storageMode !== 'local' && allowFirestore && db;

      if (useCloud && db) {
        try {
          const q = query(
            collection(db, 'reviewLinks', token, 'comments'),
            orderBy('createdAt', 'asc')
          );
          const snap = await getDocs(q);
          const list: ReviewLinkComment[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data() as Omit<ReviewLinkComment, 'id' | 'token'>;
            list.push({
              id: docSnap.id,
              token,
              sectionId: d.sectionId,
              authorName: d.authorName,
              body: d.body,
              createdAt: d.createdAt,
              resolved: Boolean(d.resolved),
            });
          });
          return list;
        } catch {
          // Fallback local si no existe en Firestore
        }
      }

      return loadLocalComments(token);
    },

    async addReviewComment(token, input, options) {
      if (!isValidReviewToken(token)) {
        throw new Error('Enlace de revisión inválido.');
      }

      const validation = validateReviewCommentInput(input);
      if (!validation.ok || !validation.value) {
        throw new Error(validation.error ?? 'Comentario inválido.');
      }

      const createdAt = new Date().toISOString();
      const payload = {
        sectionId: validation.value.sectionId,
        authorName: validation.value.authorName,
        body: validation.value.body,
        createdAt,
        resolved: false,
      };

      const useCloud = options?.storageMode === 'firestore' && allowFirestore && db;
      if (useCloud && db) {
        const ref = await addDoc(collection(db, 'reviewLinks', token, 'comments'), payload);
        return {
          id: ref.id,
          token,
          ...payload,
        };
      }

      const link = await loadLocalLink(token);
      if (!link || !link.isActive || isReviewLinkExpired(link)) {
        throw new Error('Este enlace de revisión ya no está activo o ha expirado.');
      }

      const localComment: ReviewLinkComment = {
        id: `cmt-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        token,
        ...payload,
      };
      await saveLocalComment(localComment);
      return localComment;
    },

    async setReviewCommentResolved(token, commentId, resolved, options) {
      if (!isValidReviewToken(token) || !commentId) return;

      if (options?.storageMode === 'firestore' && allowFirestore && db) {
        try {
          await updateDoc(doc(db, 'reviewLinks', token, 'comments', commentId), {
            resolved: Boolean(resolved),
          });
          return;
        } catch {
          // Continuar con actualización local si aplica
        }
      }

      const existing = await loadLocalComments(token);
      const target = existing.find((c) => c.id === commentId);
      if (target) {
        await saveLocalComment({ ...target, resolved: Boolean(resolved) });
      }
    },

    subscribeReviewComments(token, onUpdate, options) {
      if (!isValidReviewToken(token)) return () => {};

      if (options?.storageMode === 'firestore' && allowFirestore && db) {
        const q = query(
          collection(db, 'reviewLinks', token, 'comments'),
          orderBy('createdAt', 'asc')
        );
        return onSnapshot(
          q,
          (snap) => {
            const list: ReviewLinkComment[] = [];
            snap.forEach((docSnap) => {
              const d = docSnap.data() as Omit<ReviewLinkComment, 'id' | 'token'>;
              list.push({
                id: docSnap.id,
                token,
                sectionId: d.sectionId,
                authorName: d.authorName,
                body: d.body,
                createdAt: d.createdAt,
                resolved: Boolean(d.resolved),
              });
            });
            onUpdate(list);
          },
          () => {
            // Silenciar errores transitorios de permiso o red
          }
        );
      }

      let subs = localListeners.get(token);
      if (!subs) {
        subs = new Set();
        localListeners.set(token, subs);
      }
      subs.add(onUpdate);
      void loadLocalComments(token).then((list) => onUpdate(list));

      return () => {
        localListeners.get(token)?.delete(onUpdate);
      };
    },
  };
}

export const defaultReviewLinksService = createReviewLinksService();
