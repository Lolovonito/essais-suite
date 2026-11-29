import { EssayProject } from './types';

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

export function createBlankProject(): EssayProject {
  const today = new Date().toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return {
    id: `essais-${Date.now()}`,
    updatedAt: new Date().toISOString(),
    meta: {
      title: '',
      subtitle: '',
      author: '',
      institution: '',
      course: 'Lengua y Comunicación III',
      instructor: '',
      date: today,
      logic: 'deductivo',
      useApaBibliography: true,
    },
    etapa1: {
      generalTopic: '',
      initialProblem: '',
      whyItMatters: '',
    },
    etapa3: {
      reflectionAfterResearch: '',
      refinedProblem: '',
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
    reviewChecks: {
      readAloud: false,
      spellingChecked: false,
      clearVoice: false,
    },
  };
}
