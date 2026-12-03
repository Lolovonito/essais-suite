import { countWords } from '../../core/apa.ts';
import { DOCUMENT_TYPE_META } from '../../core/sampleProject.ts';
import type { DocumentKind, EssayProject } from '../../core/types.ts';

const COMMUNITY_DB_NAME = 'essais_community_db';
const COMMUNITY_DB_VERSION = 1;
const STORE_DOCS = 'public_documents';
const STORE_REPORTS = 'document_reports';

export interface PublicDocumentSection {
  heading: string;
  content: string;
}

export interface PublicDocumentRecord {
  id: string;
  sourceProjectId?: string;
  title: string;
  subtitle?: string;
  documentType: DocumentKind;
  authorDisplayName: string;
  institution?: string;
  publishedAt: string;
  tags: string[];
  summary: string;
  wordCount: number;
  sections: PublicDocumentSection[];
  references: string[];
  isSample?: boolean;
}

export interface DocumentReportRecord {
  id: string;
  documentId: string;
  reason: string;
  details?: string;
  createdAt: string;
}

export interface PublicDocumentFilters {
  documentType?: DocumentKind | 'all';
  query?: string;
}

export interface CommunityRepository {
  listPublicDocuments(filters?: PublicDocumentFilters): Promise<PublicDocumentRecord[]>;
  getPublicDocument(id: string): Promise<PublicDocumentRecord | null>;
  publishDocument(
    project: EssayProject,
    meta?: { authorDisplayName?: string; tags?: string[] }
  ): Promise<PublicDocumentRecord>;
  unpublishDocument(projectId: string): Promise<void>;
  reportDocument(documentId: string, reason: string, details?: string): Promise<DocumentReportRecord>;
  listReports(): Promise<DocumentReportRecord[]>;
}

export const SEED_PUBLIC_DOCUMENTS: PublicDocumentRecord[] = [
  {
    id: 'pub-ensayo-algoritmos-lectura',
    title: 'Atención fragmentada y lectura profunda en la universidad contemporánea',
    subtitle: 'Por qué el silencio lector sigue siendo una tecnología vigente',
    documentType: 'ensayo',
    authorDisplayName: 'Valeria Castañeda Ríos',
    institution: 'Universidad Autónoma del Centro',
    publishedAt: '2026-09-18T14:30:00.000Z',
    tags: ['lectura profunda', 'educación superior', 'atención'],
    summary:
      'Reflexión argumentada sobre cómo los entornos de lectura continua y sin notificaciones fortalecen la memoria crítica frente al consumo fragmentado en pantalla.',
    wordCount: 385,
    isSample: true,
    sections: [
      {
        heading: 'Inicio (Introducción)',
        content:
          'Leer un texto extenso sin interrupciones se ha convertido en un gesto casi contracultural. Entre pestañas abiertas y alertas constantes, el hábito de sostener una pregunta durante treinta minutos exige una decisión deliberada. Este ensayo defiende que la lectura profunda no compite con la tecnología digital, pero sí requiere espacios protegidos donde el pensamiento propio pueda madurar sin urgencia.',
      },
      {
        heading: 'El ritmo lento como condición de criterio propio',
        content:
          'Cuando recorremos un argumento complejo a prisa, solemos retener únicamente consignas sueltas. Wolf (2018) advierte que el cerebro lector se adapta al soporte que más frecuenta: si la mayoría de nuestras lecturas son breves y fragmentarias, perdemos entrenamiento para detectar contradicciones sutiles o matices históricos en un autor.',
      },
      {
        heading: 'Prácticas cotidianas en el aula',
        content:
          'En seminarios recientes comprobamos que reservar quince minutos de lectura impresa o en modo sin distracciones antes del debate transforma la calidad de las participaciones. Los estudiantes dejan de repetir definiciones generales y comienzan a citar pasajes precisos con una postura fundamentada.',
      },
      {
        heading: 'Cierre (Conclusión)',
        content:
          'Defender la lectura pausada no implica nostalgia por el pasado, sino cuidado activo de nuestra autonomía intelectual. Si queremos escribir con voz propia, primero necesitamos recuperar el silencio necesario para escuchar con rigor a quienes nos precedieron.',
      },
    ],
    references: [
      'Delgado, P., Vargas, C., Ackerman, R., & Salmerón, L. (2018). Don’t throw away your printed books: A meta-analysis on the effects of reading media on reading comprehension. Educational Research Review, 25, 23–38.',
      'Wolf, M. (2018). Reader, come home: The reading brain in a digital world. HarperCollins.',
    ],
  },
  {
    id: 'pub-investigacion-agua-urbana',
    title: 'Captación pluvial escolar como estrategia de resiliencia hídrica en zonas semiáridas',
    subtitle: 'Evaluación técnica y pedagógica en planteles públicos',
    documentType: 'investigacion',
    authorDisplayName: 'Diego Herrera Navarro',
    institution: 'Instituto Tecnológico Regional',
    publishedAt: '2026-10-04T10:00:00.000Z',
    tags: ['agua urbana', 'sustentabilidad', 'escuelas'],
    summary:
      'Estudio aplicado que documenta la reducción en el consumo de agua potable y el involucramiento comunitario tras instalar sistemas de captación pluvial en tres escuelas públicas.',
    wordCount: 342,
    isSample: true,
    sections: [
      {
        heading: 'Introducción y propósito',
        content:
          'El estrés hídrico en ciudades semiáridas impacta directamente la continuidad escolar durante los meses de estiaje. Esta investigación evalúa el rendimiento de módulos sencillos de captación pluvial de techo y su efecto en los hábitos de cuidado del agua entre estudiantes de nivel medio superior.',
      },
      {
        heading: 'Evidencia y análisis de hallazgos',
        content:
          'Durante la temporada de lluvias se registró un aprovechamiento promedio de 18,400 litros por plantel destinados a limpieza y riego de áreas verdes. Más allá del volumen captado, las bitácoras de mantenimiento elaboradas por los propios grupos mostraron una comprensión más concreta del ciclo urbano del agua.',
      },
      {
        heading: 'Discusión final y conclusiones',
        content:
          'La infraestructura escolar de baja complejidad resulta viable cuando se acompaña de corresponsabilidad estudiantil y mantenimiento preventivo. Integrar mediciones reales al currículo convierte un problema ambiental lejano en una práctica verificable de ciudadanía.',
      },
    ],
    references: [
      'CONAGUA. (2024). Estadísticas del agua en México. Comisión Nacional del Agua.',
      'Gleason Espíndola, J. A. (2020). Sistemas de agua sustentables en las ciudades. Trillas.',
    ],
  },
  {
    id: 'pub-tesina-bibliotecas-barrio',
    title: 'Bibliotecas comunitarias y apropiación del espacio público en colonias periféricas',
    subtitle: 'Una mirada monográfica a tres iniciativas autogestivas',
    documentType: 'tesina',
    authorDisplayName: 'Mariana Solís Delgado',
    institution: 'Facultad de Ciencias Sociales',
    publishedAt: '2026-10-22T16:45:00.000Z',
    tags: ['bibliotecas', 'espacio público', 'comunidad'],
    summary:
      'Monografía comparativa sobre cómo los acervos vecinales abiertos fomentan el intercambio intergeneracional, la lectura en voz alta y la cohesión barrial.',
    wordCount: 320,
    isSample: true,
    sections: [
      {
        heading: 'Introducción y delimitación',
        content:
          'En colonias alejadas de los circuitos culturales céntricos, pequeñas bibliotecas impulsadas por vecinos funcionan como plazas techadas de encuentro. Esta tesina analiza tres experiencias locales entre 2021 y 2025 para comprender qué factores sostienen su continuidad.',
      },
      {
        heading: 'Antecedentes conceptuales',
        content:
          'Desde la sociología urbana, Klinenberg (2018) denomina infraestructura social a los lugares físicos que facilitan vínculos cotidianos sin exigir consumo comercial. Las bibliotecas comunitarias encarnan este principio al combinar préstamo libre de libros con talleres abiertos.',
      },
      {
        heading: 'Conclusiones generales',
        content:
          'Cuando el acervo responde a las preguntas reales del barrio y se gestiona de forma horizontal, la biblioteca trasciende el préstamo de ejemplares para convertirse en un punto estable de aprendizaje mutuo.',
      },
    ],
    references: [
      'Klinenberg, E. (2018). Palaces for the people: How social infrastructure can help fight inequality, polarization, and the decline of civic life. Crown.',
      'Petit, M. (2015). Leer el mundo: Experiencias actuales de transmisión cultural. Fondo de Cultura Económica.',
    ],
  },
];

function openCommunityDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(COMMUNITY_DB_NAME, COMMUNITY_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_DOCS)) {
          db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_REPORTS)) {
          db.createObjectStore(STORE_REPORTS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function projectToPublicDocument(
  project: EssayProject,
  meta?: { authorDisplayName?: string; tags?: string[] }
): PublicDocumentRecord {
  const docType: DocumentKind = project.meta.documentType ?? 'ensayo';
  const spec = DOCUMENT_TYPE_META[docType] ?? DOCUMENT_TYPE_META.ensayo;
  const sections: PublicDocumentSection[] = [];

  if (project.intro.content.trim()) {
    sections.push({ heading: spec.introLabel, content: project.intro.content.trim() });
  }
  project.facets.forEach((f, idx) => {
    if (f.content.trim()) {
      sections.push({
        heading: f.title.trim() || `Apartado ${idx + 1}`,
        content: f.content.trim(),
      });
    }
  });
  if (project.conclusion.content.trim()) {
    sections.push({ heading: spec.conclusionLabel, content: project.conclusion.content.trim() });
  }

  const combinedText = sections.map((s) => s.content).join(' ');
  const references = project.sources.map((src) => {
    const authors = src.authors.map((a) => `${a.family}, ${a.given}`).join('; ') || 'Autor';
    return `${authors} (${src.year ?? 's. f.'}). ${src.title}. ${src.venue}.`;
  });

  const cleanTags = (meta?.tags ?? project.tags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 6);

  return {
    id: `pub-${project.id}`,
    sourceProjectId: project.id,
    title: project.meta.title.trim() || `${spec.label} publicado`,
    subtitle: project.meta.subtitle.trim() || undefined,
    documentType: docType,
    authorDisplayName:
      meta?.authorDisplayName?.trim() ||
      project.authorDisplayName?.trim() ||
      project.meta.author.trim() ||
      'Autor de la comunidad',
    institution: project.meta.institution.trim() || undefined,
    publishedAt: project.publishedAt || new Date().toISOString(),
    tags: cleanTags.length > 0 ? cleanTags : [spec.label.toLowerCase()],
    summary:
      project.etapa3.personalPosture.trim() ||
      project.etapa3.refinedProblem.trim() ||
      project.etapa1.initialProblem.trim() ||
      'Documento compartido desde Essais en modo de lectura abierta.',
    wordCount: countWords(combinedText),
    sections,
    references,
    isSample: false,
  };
}

export function formatPublicDocumentApa7(doc: PublicDocumentRecord): string {
  const year = new Date(doc.publishedAt).getFullYear();
  const safeYear = Number.isFinite(year) ? String(year) : 's. f.';
  const parts = doc.authorDisplayName.trim().split(/\s+/).filter(Boolean);
  let formattedAuthor = doc.authorDisplayName.trim() || 'Autor desconocido';
  if (parts.length >= 2) {
    const family = parts.length >= 3 ? `${parts[parts.length - 2]} ${parts[parts.length - 1]}` : parts[parts.length - 1];
    const initials = parts
      .slice(0, parts.length >= 3 ? parts.length - 2 : parts.length - 1)
      .map((p) => `${p[0].toUpperCase()}.`)
      .join(' ');
    formattedAuthor = `${family}, ${initials}`;
  }
  const typeLabel = DOCUMENT_TYPE_META[doc.documentType]?.label ?? 'Documento académico';
  return `${formattedAuthor} (${safeYear}). ${doc.title} [${typeLabel}]. Biblioteca Pública de Essais.`;
}

function matchesFilters(doc: PublicDocumentRecord, filters?: PublicDocumentFilters): boolean {
  if (!filters) return true;
  if (filters.documentType && filters.documentType !== 'all' && doc.documentType !== filters.documentType) {
    return false;
  }
  const q = filters.query?.trim().toLowerCase();
  if (q) {
    const haystack = [
      doc.title,
      doc.subtitle ?? '',
      doc.summary,
      doc.authorDisplayName,
      ...doc.tags,
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

export function createCommunityRepository(options: { useIndexedDb?: boolean } = {}): CommunityRepository {
  const useDb = options.useIndexedDb ?? true;
  const memoryDocs = new Map<string, PublicDocumentRecord>(
    SEED_PUBLIC_DOCUMENTS.map((d) => [d.id, structuredClone(d)])
  );
  const memoryReports: DocumentReportRecord[] = [];

  async function loadAllDocs(): Promise<PublicDocumentRecord[]> {
    const merged = new Map<string, PublicDocumentRecord>(memoryDocs);
    if (useDb) {
      const db = await openCommunityDb();
      if (db) {
        const stored = await new Promise<PublicDocumentRecord[]>((resolve) => {
          try {
            const tx = db.transaction(STORE_DOCS, 'readonly');
            const req = tx.objectStore(STORE_DOCS).getAll();
            req.onsuccess = () => resolve((req.result as PublicDocumentRecord[]) ?? []);
            req.onerror = () => resolve([]);
          } catch {
            resolve([]);
          }
        });
        for (const item of stored) {
          merged.set(item.id, item);
        }
      }
    }
    return Array.from(merged.values()).sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  return {
    async listPublicDocuments(filters?: PublicDocumentFilters): Promise<PublicDocumentRecord[]> {
      const all = await loadAllDocs();
      return all.filter((doc) => matchesFilters(doc, filters));
    },

    async getPublicDocument(id: string): Promise<PublicDocumentRecord | null> {
      const all = await loadAllDocs();
      return all.find((doc) => doc.id === id) ?? null;
    },

    async publishDocument(
      project: EssayProject,
      meta?: { authorDisplayName?: string; tags?: string[] }
    ): Promise<PublicDocumentRecord> {
      const record = projectToPublicDocument(project, meta);
      memoryDocs.set(record.id, record);
      if (useDb) {
        const db = await openCommunityDb();
        if (db) {
          await new Promise<void>((resolve) => {
            try {
              const tx = db.transaction(STORE_DOCS, 'readwrite');
              tx.objectStore(STORE_DOCS).put(record);
              tx.oncomplete = () => resolve();
              tx.onerror = () => resolve();
            } catch {
              resolve();
            }
          });
        }
      }
      return record;
    },

    async unpublishDocument(projectId: string): Promise<void> {
      const pubId = projectId.startsWith('pub-') ? projectId : `pub-${projectId}`;
      memoryDocs.delete(pubId);
      if (useDb) {
        const db = await openCommunityDb();
        if (db) {
          await new Promise<void>((resolve) => {
            try {
              const tx = db.transaction(STORE_DOCS, 'readwrite');
              tx.objectStore(STORE_DOCS).delete(pubId);
              tx.oncomplete = () => resolve();
              tx.onerror = () => resolve();
            } catch {
              resolve();
            }
          });
        }
      }
    },

    async reportDocument(
      documentId: string,
      reason: string,
      details?: string
    ): Promise<DocumentReportRecord> {
      const report: DocumentReportRecord = {
        id: `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        documentId,
        reason: reason.trim() || 'Motivo no especificado',
        details: details?.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      memoryReports.unshift(report);
      if (useDb) {
        const db = await openCommunityDb();
        if (db) {
          await new Promise<void>((resolve) => {
            try {
              const tx = db.transaction(STORE_REPORTS, 'readwrite');
              tx.objectStore(STORE_REPORTS).put(report);
              tx.oncomplete = () => resolve();
              tx.onerror = () => resolve();
            } catch {
              resolve();
            }
          });
        }
      }
      return report;
    },

    async listReports(): Promise<DocumentReportRecord[]> {
      if (!useDb) return [...memoryReports];
      const db = await openCommunityDb();
      if (!db) return [...memoryReports];
      const stored = await new Promise<DocumentReportRecord[]>((resolve) => {
        try {
          const tx = db.transaction(STORE_REPORTS, 'readonly');
          const req = tx.objectStore(STORE_REPORTS).getAll();
          req.onsuccess = () => resolve((req.result as DocumentReportRecord[]) ?? []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
      const seen = new Map<string, DocumentReportRecord>();
      for (const r of [...stored, ...memoryReports]) seen.set(r.id, r);
      return Array.from(seen.values());
    },
  };
}

export const defaultCommunityRepository = createCommunityRepository();
