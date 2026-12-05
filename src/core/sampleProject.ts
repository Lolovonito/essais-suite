import {
  buildFacetsForDocumentType,
  DOCUMENT_TYPE_LIST,
  DOCUMENT_TYPE_META,
  type DocumentTypeSpec,
} from '../config/documentTypes.ts';
import { normalizeWorkflowMode } from '../config/workflowMode.ts';
import { CURIOSITY_REALMS, TOTAL_CURIOSITY_TOPICS } from './ideaBank.ts';
import { normalizeVersionHistory } from './versionHistory.ts';
import type {
  AdvisorGuidelines,
  DocumentKind,
  EssayModality,
  EssayProject,
  RubricSourceFile,
  UserProfile,
  WorkflowMode,
} from './types.ts';

export { DOCUMENT_TYPE_LIST, DOCUMENT_TYPE_META, type DocumentTypeSpec };
export { CURIOSITY_REALMS, TOTAL_CURIOSITY_TOPICS };

export type StudioIconKey =
  | 'sprout'
  | 'scale'
  | 'microscope'
  | 'film'
  | 'leaf'
  | 'cpu'
  | 'gamepad'
  | 'brain'
  | 'book'
  | 'feather'
  | 'compass'
  | 'sparkles'
  | 'graduation'
  | 'rocket'
  | 'quote'
  | 'flag';

export interface ProjectTemplate {
  id: string;
  modality: EssayModality;
  iconKey: StudioIconKey;
  name: string;
  description: string;
  suggestedTopic: string;
  suggestedQuestion: string;
}

export interface CuriosityRealm {
  id: string;
  iconKey: StudioIconKey;
  name: string;
  tagline: string;
  articles: Array<{
    title: string;
    wonderFact: string;
    starterTopic: string;
    starterQuestion: string;
    modality: EssayModality;
  }>;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl-blank',
    modality: 'argumentativo',
    iconKey: 'sprout',
    name: 'En blanco paso a paso',
    description: 'Empieza desde cero con tu propio tema y la guía progresiva de 7 etapas.',
    suggestedTopic: '',
    suggestedQuestion: '',
  },
  {
    id: 'tpl-arg',
    modality: 'argumentativo',
    iconKey: 'scale',
    name: 'Debate y opinión',
    description: 'Ideal para defender una postura sobre un tema actual con razones y ejemplos.',
    suggestedTopic: 'Uso del celular en la escuela',
    suggestedQuestion: '¿El celular en el salón distrae o puede ayudarnos a aprender mejor?',
  },
  {
    id: 'tpl-exp',
    modality: 'expositivo',
    iconKey: 'microscope',
    name: 'Ciencia y mundo real',
    description: 'Explora cómo funciona un fenómeno y comparte tu propia mirada reflexiva.',
    suggestedTopic: 'El sueño y la memoria en jóvenes',
    suggestedQuestion: '¿Por qué dormir bien cambia tanto nuestra capacidad de recordar y aprender?',
  },
  {
    id: 'tpl-crit',
    modality: 'critico',
    iconKey: 'film',
    name: 'Libro, serie o película',
    description: 'Analiza una historia, sus personajes y el mensaje que deja en quien la ve o lee.',
    suggestedTopic: 'Historias que nos enseñan empatía',
    suggestedQuestion: '¿Qué hace que una película o novela nos cambie la forma de ver a los demás?',
  },
];

export interface CuriosityRecommendation {
  realmId: string;
  realmName: string;
  iconKey: StudioIconKey;
  article: CuriosityRealm['articles'][number];
}

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleDiversePool(
  sourceRealms: CuriosityRealm[],
  seed: number,
  count: number
): CuriosityRecommendation[] {
  const pool: CuriosityRecommendation[] = sourceRealms.flatMap((realm) =>
    realm.articles.map((article) => ({
      realmId: realm.id,
      realmName: realm.name,
      iconKey: realm.iconKey,
      article,
    }))
  );

  const rng = mulberry32(seed);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const picked: CuriosityRecommendation[] = [];
  const usedRealms = new Set<string>();
  for (const item of pool) {
    if (picked.length >= count) break;
    if (!usedRealms.has(item.realmId)) {
      picked.push(item);
      usedRealms.add(item.realmId);
    }
  }
  for (const item of pool) {
    if (picked.length >= count) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked;
}

/**
 * Selecciona `count` recomendaciones aleatorias de salas distintas usando una semilla
 * determinista que rota cada 12 horas y permite refrescar al instante con `refreshOffset`.
 */
export function getTwelveHourRecommendations(
  nowMs: number = Date.now(),
  count = 4,
  refreshOffset = 0
): {
  slot: number;
  msUntilNextRefresh: number;
  items: CuriosityRecommendation[];
} {
  const slot = Math.floor(nowMs / TWELVE_HOURS_MS);
  const nextSlotMs = (slot + 1) * TWELVE_HOURS_MS;
  const msUntilNextRefresh = Math.max(0, nextSlotMs - nowMs);
  const baseSeed = ((slot + 1) * 2654435761) >>> 0;
  const seed =
    refreshOffset > 0 ? (baseSeed + refreshOffset * 1013904223) >>> 0 : baseSeed;

  return {
    slot,
    msUntilNextRefresh,
    items: shuffleDiversePool(CURIOSITY_REALMS, seed, count),
  };
}

/**
 * Devuelve un lote fresco de sugerencias del banco de ideas (opcionalmente filtrado por sala)
 * para botones de actualización instantánea en el banco, modales y Etapa I.
 */
export function getStarterTopicBatch(
  count = 6,
  refreshOffset = 0,
  realmId?: string
): CuriosityRecommendation[] {
  const realms =
    realmId && realmId !== 'all'
      ? CURIOSITY_REALMS.filter((r) => r.id === realmId)
      : CURIOSITY_REALMS;
  const targetRealms = realms.length > 0 ? realms : CURIOSITY_REALMS;
  const daySlot = Math.floor(Date.now() / TWELVE_HOURS_MS);
  const seed = ((daySlot + 17) * 2246822519 + (refreshOffset + 1) * 3266489917) >>> 0;
  return shuffleDiversePool(targetRealms, seed, count);
}

export function createSampleProject(): EssayProject {
  const today = new Date().toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return {
    id: 'demo-essais-lyc3',
    updatedAt: new Date().toISOString(),
    meta: {
      title: 'Más que apretar botones: ¿los videojuegos nos unen o nos aíslan?',
      subtitle: 'Los mundos cooperativos como nuevos patios de recreo',
      author: 'Sofía Ramírez',
      institution: 'Preparatoria Horizonte',
      course: 'Lengua y Comunicación III',
      instructor: 'Prof. Marco Vega',
      date: today,
      logic: 'deductivo',
      modality: 'argumentativo',
      documentType: 'ensayo',
      useApaBibliography: true,
    },
    etapa1: {
      generalTopic: 'Los videojuegos y los jóvenes',
      initialProblem: '¿Es verdad que jugar videojuegos nos vuelve solitarios?',
      whyItMatters:
        'Muchos adultos creen que estar frente a una consola es perder el tiempo solos, pero mis amigos y yo convivimos muchísimo jugando en equipo.',
    },
    etapa3: {
      reflectionAfterResearch:
        'Al leer estudios reales descubrí que depende mucho de qué jugamos y cuántas horas: los juegos cooperativos sí fortalecen amistades, pero jugar en exceso afecta el descanso.',
      refinedProblem:
        '¿Realmente los videojuegos nos encierran en una burbuja solitaria, o pueden ser un espacio real para hacer amigos y colaborar si los usamos con equilibrio?',
      personalPosture:
        'Jugados con medida, los videojuegos cooperativos no nos aíslan: funcionan hoy como un nuevo patio de recreo donde practicamos la empatía y resolvemos retos en equipo.',
    },
    intro: {
      planHook:
        'Abrir con la escena típica de alguien con audífonos frente a la pantalla, lanzar la gran pregunta y presentar mi postura.',
      content:
        'Cada vez que alguien ve a un joven frente a una consola con audífonos puestos, suele pensar que está encerrado en su propio mundo sin hablar con nadie. Sin embargo, quienes hemos compartido una partida después de clases sabemos que del otro lado del micrófono hay risas, acuerdos y conversaciones reales. Por eso vale la pena preguntarnos: ¿realmente los videojuegos nos aíslan de los demás, o pueden ser un espacio genuino para convivir y colaborar? Pienso que, jugados con equilibrio, los videojuegos cooperativos funcionan hoy como un nuevo patio de recreo donde fortalecemos amistades y resolvemos retos en equipo.',
      citedSourceIds: [],
    },
    facets: [
      {
        id: 'facet-1',
        title: 'Aprender a trabajar en equipo bajo presión',
        kind: 'confrontacion_autores',
        planNote: 'Explicar que jugar en grupo no es pasivo y sumar el estudio de Granic et al.',
        content:
          'A diferencia de ver televisión sin mover un dedo, un juego cooperativo exige escuchar a los demás, repartir tareas y confiar en tu equipo. Como explican Granic et al. (2014), participar en juegos sociales favorece habilidades para resolver problemas en grupo y ayudar a otros jugadores. No se trata solo de ganar puntos, sino de aprender a ponernos de acuerdo cuando un reto parece difícil.',
        linkedCardIds: ['card-1'],
        citedSourceIds: ['src-granic-2014'],
        reconnectsToTheme: true,
      },
      {
        id: 'facet-2',
        title: 'Un puente cuando un amigo vive lejos',
        kind: 'ejemplo_ilustrativo',
        planNote: 'Contar la experiencia directa de jugar los viernes con mi amigo que se mudó.',
        content:
          'Esto se entiende todavía mejor con un ejemplo de la vida diaria. El año pasado mi mejor amigo se mudó a otra ciudad; al principio casi no sabíamos de qué hablar por mensajes cortos, pero cuando empezamos a construir una ciudad juntos los viernes por la tarde, volvimos a platicar de nuestra semana con la misma confianza de antes. La pantalla no sustituyó los abrazos en persona, pero sí cuidó nuestra amistad a la distancia.',
        linkedCardIds: ['card-2'],
        citedSourceIds: [],
        reconnectsToTheme: true,
      },
      {
        id: 'facet-3',
        title: 'El otro lado de la moneda: cuidar el reloj',
        kind: 'juicio_propio',
        planNote: 'Reconocer el matiz de Kovess-Masfety sobre dormir bien y no excederse.',
        content:
          'Por supuesto, defender lo valioso de jugar en compañía no significa ignorar sus riesgos. Como señalan Kovess-Masfety et al. (2016), el bienestar depende del tiempo dedicado y de no descuidar el sueño ni la escuela. Cuando un juego ocupa todas nuestras tardes, deja de ser un puente y se vuelve un escondite; la diferencia está en que nosotros llevemos el control del tiempo.',
        linkedCardIds: ['card-3'],
        citedSourceIds: ['src-kovess-2016'],
        reconnectsToTheme: true,
      },
    ],
    conclusion: {
      planSynthesis: 'Recordar que el videojuego puede ser muro o puente según cómo lo usemos.',
      readerQuestion:
        '¿Qué pasaría si adultos y jóvenes nos sentáramos una tarde a jugar juntos antes de juzgar desde afuera?',
      content:
        'Al mirar este tema desde distintos ángulos, queda claro que un videojuego puede ser tanto un muro como un puente según cómo decidamos jugarlo. Cuando elegimos experiencias cooperativas y respetamos nuestros tiempos fuera de la pantalla, aprendemos a escuchar, negociar y acompañar a nuestros amigos incluso a kilómetros de distancia. Quizá la próxima vez que veamos a alguien con audífonos frente a un juego, en lugar de suponer que está solo, valga la pena preguntarnos: ¿qué pasaría si nos acercáramos con curiosidad a conocer las historias y amistades que está construyendo ahí dentro?',
      citedSourceIds: [],
    },
    sources: [
      {
        id: 'src-granic-2014',
        title: 'The benefits of playing video games',
        authors: [
          { given: 'Isabela', family: 'Granic' },
          { given: 'Adam', family: 'Lobel' },
          { given: 'Rutger', family: 'Engels' },
        ],
        year: 2014,
        venue: 'American Psychologist',
        volume: '69',
        issue: '1',
        pages: '66-78',
        doi: 'https://doi.org/10.1037/a0034857',
        abstract:
          'Investigación sobre los beneficios sociales, emocionales y creativos de los videojuegos en niños y jóvenes, destacando cómo los juegos cooperativos entrenan la resolución de problemas en equipo y la ayuda mutua.',
        language: 'en',
        sourceType: 'article',
        origin: 'indirecta',
      },
      {
        id: 'src-kovess-2016',
        title:
          'Is time spent playing video games associated with mental health, cognitive and social skills in young children?',
        authors: [
          { given: 'Viviane', family: 'Kovess-Masfety' },
          { given: 'Katherine', family: 'Keyes' },
          { given: 'Ava', family: 'Hamilton' },
        ],
        year: 2016,
        venue: 'Social Psychiatry and Psychiatric Epidemiology',
        volume: '51',
        issue: '3',
        pages: '349-357',
        doi: 'https://doi.org/10.1007/s00127-016-1179-6',
        abstract:
          'Estudio europeo que analiza la relación entre el tiempo moderado de videojuegos, las habilidades sociales con compañeros y el desempeño escolar, subrayando la importancia del equilibrio.',
        language: 'en',
        sourceType: 'article',
        origin: 'indirecta',
      },
    ],
    cards: [
      {
        id: 'card-1',
        kind: 'parafrasis',
        title: 'Jugar en equipo entrena resolver retos juntos',
        sourceId: 'src-granic-2014',
        originalExcerpt:
          'Social play in cooperative games fosters problem-solving skills and helping behaviors among peers.',
        content:
          'Como explican Granic et al. (2014), los juegos cooperativos ayudan a practicar cómo resolver problemas en grupo y apoyarse entre amigos.',
        locator: 'p. 72',
        stance: 'respaldo',
        group: 'confrontacion_autores',
      },
      {
        id: 'card-2',
        kind: 'semilla_propia',
        seedType: 'ejemplo',
        title: 'La ciudad de los viernes con mi amigo',
        content:
          'Construir una ciudad juntos cada viernes nos permitió seguir platicando y mantener viva la amistad a pesar de vivir en ciudades distintas.',
        stance: 'respaldo',
        group: 'ejemplo_ilustrativo',
      },
      {
        id: 'card-3',
        kind: 'parafrasis',
        title: 'El secreto está en jugar con medida',
        sourceId: 'src-kovess-2016',
        originalExcerpt:
          'Moderate video game use is compatible with positive peer relationships when balanced with daily routines.',
        content:
          'Según Kovess-Masfety et al. (2016), jugar un tiempo moderado convive bien con las amistades y la escuela siempre que no descuidemos el descanso.',
        locator: 'p. 354',
        stance: 'contraste',
        group: 'juicio_propio',
      },
    ],
    reviewChecks: {
      readAloud: false,
      spellingChecked: true,
      clearVoice: true,
    },
  };
}

export function createBlankProject(
  profile?: Partial<UserProfile>,
  modality: EssayModality = 'argumentativo',
  seedTopic = '',
  seedQuestion = '',
  documentType: DocumentKind = 'ensayo',
  extras?: {
    rubricFile?: RubricSourceFile;
    advisorGuidelines?: AdvisorGuidelines;
    workflowMode?: WorkflowMode;
  }
): EssayProject {
  const today = new Date().toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const nowTs = Date.now();

  return {
    id: `essais-${nowTs}-${Math.floor(Math.random() * 1000)}`,
    updatedAt: new Date().toISOString(),
    meta: {
      title: '',
      subtitle: '',
      author: profile?.institutionalCover?.studentName?.trim() || profile?.name?.trim() || '',
      institution:
        profile?.institutionalCover?.institution?.trim() || profile?.institution?.trim() || '',
      course:
        profile?.institutionalCover?.subject?.trim() ||
        profile?.course?.trim() ||
        'Lengua y Comunicación III',
      instructor:
        profile?.institutionalCover?.advisorName?.trim() || profile?.instructor?.trim() || '',
      date: today,
      logic: 'deductivo',
      modality,
      documentType,
      useApaBibliography: true,
      useInstitutionalCover: true,
    },
    workflowMode: normalizeWorkflowMode(extras?.workflowMode),
    etapa1: {
      generalTopic: seedTopic,
      initialProblem: seedQuestion,
      whyItMatters: '',
    },
    etapa3: {
      reflectionAfterResearch: '',
      refinedProblem: seedQuestion,
      personalPosture: '',
    },
    intro: {
      planHook: '',
      content: '',
      citedSourceIds: [],
    },
    facets: buildFacetsForDocumentType(documentType, extras?.advisorGuidelines, nowTs),
    conclusion: {
      planSynthesis: '',
      readerQuestion: '',
      content: '',
      citedSourceIds: [],
    },
    sources: [],
    cards: [],
    figures: [],
    tables: [],
    rubricFile: extras?.rubricFile,
    advisorGuidelines: extras?.advisorGuidelines,
    advisorFeedback: [],
    excludedBibliographySourceIds: [],
    visibility: 'private',
    tags: [],
    reviewChecks: {
      readAloud: false,
      spellingChecked: false,
      clearVoice: false,
    },
  };
}

export interface ExampleCatalogItem {
  id: string;
  badge: string;
  summary: string;
  project: EssayProject;
}

export function getExampleCatalog(): ExampleCatalogItem[] {
  const essayExample = createSampleProject();

  const researchExample = createBlankProject(
    { name: 'Carlos Mendoza', institution: 'Facultad de Humanidades', course: 'Metodología de Investigación' },
    'expositivo',
    'Lectura digital vs. impresa en universitarios',
    '¿En qué medida el soporte impreso mejora la comprensión de textos argumentativos frente a la pantalla?',
    'investigacion'
  );
  researchExample.id = 'example-investigacion-lectura';
  researchExample.meta.title = 'Comprensión profunda en soporte impreso frente a lectura en pantalla';
  researchExample.etapa3.personalPosture =
    'La lectura en papel favorece el mapeo espacial del argumento y reduce la fatiga atencional en textos extensos.';
  researchExample.facets = [
    {
      id: 'ex-inv-1',
      title: 'Marco previo sobre lectura en pantalla',
      kind: 'confrontacion_autores',
      planNote: 'Contrastar hallazgos sobre atención sostenida y lectura superficial.',
      content:
        'Diversos estudios comparativos sugieren que los lectores en pantalla tienden a explorar el texto en patrón diagonal, privilegiando palabras aisladas sobre la progresión argumental completa.',
      linkedCardIds: [],
      citedSourceIds: [],
      reconnectsToTheme: true,
    },
    {
      id: 'ex-inv-2',
      title: 'Implicaciones para hábitos de estudio',
      kind: 'juicio_propio',
      planNote: 'Proponer estrategias híbridas sin demonizar lo digital.',
      content:
        'Más que descartar los dispositivos digitales, conviene reservar los momentos de lectura analítica profunda para materiales libres de notificaciones y con anotación marginal activa.',
      linkedCardIds: [],
      citedSourceIds: [],
      reconnectsToTheme: true,
    },
  ];

  const tesinaExample = createBlankProject(
    { name: 'Ana Lucía Ortiz', institution: 'Escuela Nacional Preparatoria', course: 'Seminario de Titulación' },
    'critico',
    'Arquitectura escolar y bienestar estudiantil',
    '¿Cómo incide la iluminación natural y el diseño de áreas verdes en la concentración en el aula?',
    'tesina'
  );
  tesinaExample.id = 'example-tesina-arquitectura';
  tesinaExample.meta.title = 'Luz natural y espacios abiertos como condiciones pedagógicas en la escuela';
  tesinaExample.etapa3.personalPosture =
    'El diseño espacial del plantel no es un adorno arquitectónico, sino una variable activa del aprendizaje cotidiano.';

  return [
    {
      id: essayExample.id,
      badge: 'Ensayo · Completo en 7 etapas',
      summary:
        'Ejemplo resuelto de principio a fin con fuentes verificadas, fichas de paráfrasis, mapa radial y referencias APA 7.',
      project: essayExample,
    },
    {
      id: researchExample.id,
      badge: 'Investigación · Estructura base',
      summary:
        'Plantilla comentada para artículo o reporte empírico con pregunta metodológica y bloques de discusión.',
      project: researchExample,
    },
    {
      id: tesinaExample.id,
      badge: 'Tesina · Esquema monográfico',
      summary:
        'Base organizada para delimitación de tema, capítulos monográficos y revisión bibliográfica.',
      project: tesinaExample,
    },
  ];
}

export function cloneExampleProject(
  example: EssayProject,
  profile?: Partial<UserProfile>
): EssayProject {
  const cloned = normalizeProject(structuredClone(example));
  cloned.id = `essais-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  cloned.updatedAt = new Date().toISOString();
  cloned.visibility = 'private';
  cloned.meta.author = profile?.name?.trim() || cloned.meta.author;
  cloned.meta.institution = profile?.institution?.trim() || cloned.meta.institution;
  cloned.meta.course = profile?.course?.trim() || cloned.meta.course;
  cloned.meta.instructor = profile?.instructor?.trim() || cloned.meta.instructor;
  return cloned;
}

export function normalizeProject(raw: Partial<EssayProject>): EssayProject {
  const base = createBlankProject(
    undefined,
    raw.meta?.modality ?? 'argumentativo',
    '',
    '',
    raw.meta?.documentType ?? 'ensayo'
  );
  return {
    ...base,
    ...raw,
    id: raw.id || base.id,
    updatedAt: raw.updatedAt || base.updatedAt,
    meta: {
      ...base.meta,
      ...(raw.meta ?? {}),
      useInstitutionalCover: raw.meta?.useInstitutionalCover !== false,
    },
    workflowMode: normalizeWorkflowMode(raw.workflowMode),
    composeMode:
      raw.composeMode === 'free' || typeof raw.manualDraft === 'string' ? 'free' : 'guided',
    manualDraft: typeof raw.manualDraft === 'string' ? raw.manualDraft : undefined,
    versionHistory: normalizeVersionHistory(raw.versionHistory),
    etapa1: { ...base.etapa1, ...(raw.etapa1 ?? {}) },
    etapa3: { ...base.etapa3, ...(raw.etapa3 ?? {}) },
    intro: { ...base.intro, ...(raw.intro ?? {}) },
    facets: Array.isArray(raw.facets) && raw.facets.length > 0 ? raw.facets : base.facets,
    conclusion: { ...base.conclusion, ...(raw.conclusion ?? {}) },
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    cards: Array.isArray(raw.cards) ? raw.cards : [],
    figures: Array.isArray(raw.figures) ? raw.figures : [],
    tables: Array.isArray(raw.tables) ? raw.tables : [],
    importedDocument: raw.importedDocument,
    rubricFile: raw.rubricFile,
    advisorGuidelines: raw.advisorGuidelines,
    advisorFeedback: Array.isArray(raw.advisorFeedback) ? raw.advisorFeedback : [],
    documentReview: raw.documentReview,
    excludedBibliographySourceIds: Array.isArray(raw.excludedBibliographySourceIds)
      ? raw.excludedBibliographySourceIds
      : [],
    authorshipMetrics: raw.authorshipMetrics,
    defenseSimulation: raw.defenseSimulation,
    reviewLink: raw.reviewLink,
    visibility: raw.visibility === 'public' ? 'public' : 'private',
    authorDisplayName: raw.authorDisplayName,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    publishedAt: raw.publishedAt,
    reviewChecks: { ...base.reviewChecks, ...(raw.reviewChecks ?? {}) },
  };
}
