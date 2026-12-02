import type { EssayModality, EssayProject, UserProfile } from './types.ts';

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

export const CURIOSITY_REALMS: CuriosityRealm[] = [
  {
    id: 'planeta',
    iconKey: 'leaf',
    name: 'Planeta Vivo',
    tagline: 'Naturaleza, agua, clima y los secretos de los seres vivos.',
    articles: [
      {
        title: '¿Cómo se comunican los árboles bajo la tierra?',
        wonderFact:
          'A través de redes de hongos microscópicos en sus raíces, muchos árboles comparten nutrientes y envían señales de alerta cuando hay plagas.',
        starterTopic: 'La cooperación en los bosques',
        starterQuestion: '¿Qué podemos aprender los humanos de cómo cooperan los árboles en un bosque?',
        modality: 'expositivo',
      },
      {
        title: 'El viaje invisible del agua en tu ciudad',
        wonderFact:
          'Cada gota que llega a la llave recorrió kilómetros de ríos, mantos subterráneos o plantas potabilizadoras antes de tocar tu vaso.',
        starterTopic: 'Cuidado del agua en mi comunidad',
        starterQuestion: '¿Qué cambios pequeños en casa y en la escuela realmente ayudan a cuidar el agua?',
        modality: 'argumentativo',
      },
    ],
  },
  {
    id: 'futuro',
    iconKey: 'cpu',
    name: 'Futuro y Tecnología',
    tagline: 'Inteligencia artificial, inventos y cómo cambian nuestra vida.',
    articles: [
      {
        title: '¿Ayuda o atajo? La IA en las tareas escolares',
        wonderFact:
          'Las inteligencias artificiales predicen palabras usando millones de textos, pero no sienten curiosidad ni viven experiencias reales como tú.',
        starterTopic: 'Inteligencia artificial y aprendizaje',
        starterQuestion: '¿Usar inteligencia artificial en la escuela nos hace más capaces o nos quita el hábito de pensar?',
        modality: 'argumentativo',
      },
      {
        title: 'Robots que exploran donde no llegamos',
        wonderFact:
          'Desde el fondo del océano hasta la superficie de Marte, sondas robóticas envían fotos y datos sin arriesgar vidas humanas.',
        starterTopic: 'Exploración espacial con robots',
        starterQuestion: '¿Por qué sigue siendo importante invertir en explorar el espacio si tenemos problemas en la Tierra?',
        modality: 'expositivo',
      },
    ],
  },
  {
    id: 'cultura',
    iconKey: 'gamepad',
    name: 'Cultura, Juegos y Redes',
    tagline: 'Videojuegos, redes sociales, música y amistad digital.',
    articles: [
      {
        title: 'Mundos virtuales como nuevos patios de recreo',
        wonderFact:
          'Millones de jóvenes conversan, negocian y resuelven retos en equipo dentro de juegos cooperativos después de clases.',
        starterTopic: 'Videojuegos cooperativos y amistad',
        starterQuestion: '¿Los videojuegos nos encierran en una burbuja o pueden fortalecer amistades reales?',
        modality: 'argumentativo',
      },
      {
        title: 'El algoritmo detrás de lo que ves en pantalla',
        wonderFact:
          'Las plataformas eligen qué video mostrarte midiendo cuántos segundos te detienes a mirar, no necesariamente si te hace bien.',
        starterTopic: 'Atención y redes sociales',
        starterQuestion: '¿Elegimos libremente lo que vemos en redes sociales o los algoritmos deciden por nosotros?',
        modality: 'argumentativo',
      },
    ],
  },
  {
    id: 'mente',
    iconKey: 'brain',
    name: 'Mente y Convivencia',
    tagline: 'Emociones, descanso, respeto y cómo pensamos juntos.',
    articles: [
      {
        title: 'El superpoder oculto de aburrirse un rato',
        wonderFact:
          'Cuando dejas el teléfono y te aburres unos minutos, el cerebro activa su «red por defecto», clave para imaginar ideas originales.',
        starterTopic: 'Descanso mental y creatividad',
        starterQuestion: '¿Por qué necesitamos momentos sin pantallas para que se nos ocurran mejores ideas?',
        modality: 'expositivo',
      },
    ],
  },
  {
    id: 'historias',
    iconKey: 'book',
    name: 'Historias y Arte',
    tagline: 'Libros, cine, pintura y por qué nos emocionan las historias.',
    articles: [
      {
        title: '¿Por qué lloramos o reímos con personajes inventados?',
        wonderFact:
          'Leer ficción activa áreas del cerebro ligadas a la empatía: practicar ponerse en los zapatos de un personaje entrena entender a personas reales.',
        starterTopic: 'El valor de leer historias y ver cine',
        starterQuestion: '¿Para qué sirve leer novelas o ver películas si cuentan historias que no ocurrieron en la vida real?',
        modality: 'critico',
      },
    ],
  },
];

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
  seedQuestion = ''
): EssayProject {
  const today = new Date().toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return {
    id: `essais-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    updatedAt: new Date().toISOString(),
    meta: {
      title: '',
      subtitle: '',
      author: profile?.name?.trim() || '',
      institution: profile?.institution?.trim() || '',
      course: profile?.course?.trim() || 'Lengua y Comunicación III',
      instructor: profile?.instructor?.trim() || '',
      date: today,
      logic: 'deductivo',
      modality,
      useApaBibliography: true,
    },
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
    facets: [
      {
        id: `facet-${Date.now()}`,
        title: 'Mi primera razón principal',
        kind: 'juicio_propio',
        planNote: '',
        content: '',
        linkedCardIds: [],
        citedSourceIds: [],
        reconnectsToTheme: true,
      },
      {
        id: `facet-${Date.now() + 1}`,
        title: 'Un ejemplo de la vida real',
        kind: 'ejemplo_ilustrativo',
        planNote: '',
        content: '',
        linkedCardIds: [],
        citedSourceIds: [],
        reconnectsToTheme: true,
      },
    ],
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
    reviewChecks: {
      readAloud: false,
      spellingChecked: false,
      clearVoice: false,
    },
  };
}

export function normalizeProject(raw: Partial<EssayProject>): EssayProject {
  const base = createBlankProject();
  return {
    ...base,
    ...raw,
    id: raw.id || base.id,
    updatedAt: raw.updatedAt || base.updatedAt,
    meta: { ...base.meta, ...(raw.meta ?? {}) },
    etapa1: { ...base.etapa1, ...(raw.etapa1 ?? {}) },
    etapa3: { ...base.etapa3, ...(raw.etapa3 ?? {}) },
    intro: { ...base.intro, ...(raw.intro ?? {}) },
    facets: Array.isArray(raw.facets) && raw.facets.length > 0 ? raw.facets : base.facets,
    conclusion: { ...base.conclusion, ...(raw.conclusion ?? {}) },
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    cards: Array.isArray(raw.cards) ? raw.cards : [],
    figures: Array.isArray(raw.figures) ? raw.figures : [],
    tables: Array.isArray(raw.tables) ? raw.tables : [],
    reviewChecks: { ...base.reviewChecks, ...(raw.reviewChecks ?? {}) },
  };
}
