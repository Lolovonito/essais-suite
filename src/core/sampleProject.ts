import type { DocumentKind, EssayModality, EssayProject, UserProfile } from './types.ts';

export interface DocumentTypeSpec {
  id: DocumentKind;
  label: string;
  shortDesc: string;
  problemLabel: string;
  postureLabel: string;
  introLabel: string;
  bodyLabel: string;
  conclusionLabel: string;
  starterFacets: Array<{ title: string; kind: 'juicio_propio' | 'ejemplo_ilustrativo' | 'confrontacion_autores' }>;
}

export const DOCUMENT_TYPE_META: Record<DocumentKind, DocumentTypeSpec> = {
  ensayo: {
    id: 'ensayo',
    label: 'Ensayo',
    shortDesc: 'Reflexión personal dialogada con autores y ejemplos reales.',
    problemLabel: 'Pregunta o problema central',
    postureLabel: 'Tu postura personal o tesis eje',
    introLabel: 'Inicio (Introducción)',
    bodyLabel: 'Desarrollo de argumentos',
    conclusionLabel: 'Cierre (Conclusión)',
    starterFacets: [
      { title: 'Mi primera razón principal', kind: 'juicio_propio' },
      { title: 'Un ejemplo de la vida real', kind: 'ejemplo_ilustrativo' },
    ],
  },
  tesis: {
    id: 'tesis',
    label: 'Tesis',
    shortDesc: 'Investigación extensa con hipótesis, marco teórico y hallazgos.',
    problemLabel: 'Planteamiento del problema',
    postureLabel: 'Hipótesis o tesis central',
    introLabel: 'Capítulo I: Introducción y planteamiento',
    bodyLabel: 'Marco teórico y análisis',
    conclusionLabel: 'Conclusiones y líneas futuras',
    starterFacets: [
      { title: 'Estado de la cuestión', kind: 'confrontacion_autores' },
      { title: 'Sustento metodológico y evidencia', kind: 'juicio_propio' },
    ],
  },
  tesina: {
    id: 'tesina',
    label: 'Tesina',
    shortDesc: 'Monografía académica acotada con revisión bibliográfica focalizada.',
    problemLabel: 'Delimitación del tema',
    postureLabel: 'Objetivo o tesis monográfica',
    introLabel: 'Introducción y delimitación',
    bodyLabel: 'Capítulos monográficos',
    conclusionLabel: 'Conclusiones generales',
    starterFacets: [
      { title: 'Antecedentes conceptuales', kind: 'confrontacion_autores' },
      { title: 'Análisis del caso delimitado', kind: 'ejemplo_ilustrativo' },
    ],
  },
  investigacion: {
    id: 'investigacion',
    label: 'Investigación',
    shortDesc: 'Artículo o reporte empírico con pregunta, método y discusión.',
    problemLabel: 'Pregunta de investigación',
    postureLabel: 'Hipótesis de trabajo',
    introLabel: 'Introducción y propósito',
    bodyLabel: 'Desarrollo, datos y discusión',
    conclusionLabel: 'Discusión final y conclusiones',
    starterFacets: [
      { title: 'Revisión de literatura previa', kind: 'confrontacion_autores' },
      { title: 'Evidencia y análisis de hallazgos', kind: 'juicio_propio' },
    ],
  },
  trabajo_academico: {
    id: 'trabajo_academico',
    label: 'Trabajo académico',
    shortDesc: 'Informe escolar o universitario claro con estructura APA 7.',
    problemLabel: 'Tema o consigna principal',
    postureLabel: 'Idea directriz del trabajo',
    introLabel: 'Introducción',
    bodyLabel: 'Desarrollo por apartados',
    conclusionLabel: 'Síntesis y cierre',
    starterFacets: [
      { title: 'Apartado de contexto', kind: 'confrontacion_autores' },
      { title: 'Análisis y aplicación práctica', kind: 'ejemplo_ilustrativo' },
    ],
  },
};

export const DOCUMENT_TYPE_LIST: DocumentTypeSpec[] = Object.values(DOCUMENT_TYPE_META);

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
      {
        title: 'Polinizadores urbanos: abejas entre edificios',
        wonderFact:
          'Pequeños jardines en azoteas y camellones pueden sostener decenas de especies de abejas nativas y mariposas esenciales para los alimentos.',
        starterTopic: 'Biodiversidad en las ciudades',
        starterQuestion: '¿Deben las ciudades diseñar espacios pensados también para insectos y aves, y no solo para autos?',
        modality: 'argumentativo',
      },
      {
        title: 'Escuelas con energía solar: aprender del techo hacia abajo',
        wonderFact:
          'Generar electricidad limpia en planteles escolares reduce costos y convierte el consumo energético en un laboratorio cotidiano.',
        starterTopic: 'Transición energética en comunidades locales',
        starterQuestion: '¿Cómo cambia la relación con la energía cuando una comunidad produce parte de la que consume?',
        modality: 'expositivo',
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
      {
        title: 'Tu rostro como contraseña: ¿comodidad o vigilancia?',
        wonderFact:
          'A diferencia de una clave escrita, tus datos biométricos (rostro, huella o voz) no se pueden cambiar si alguna vez se filtran.',
        starterTopic: 'Privacidad digital y biometría',
        starterQuestion: '¿Dónde debería estar el límite entre seguridad biométrica y privacidad personal?',
        modality: 'argumentativo',
      },
      {
        title: '¿Qué oficios permanecerán cuando todo se automatice?',
        wonderFact:
          'Cada revolución tecnológica eliminó tareas repetitivas, pero aumentó el valor del juicio ético, el cuidado humano y la creatividad situada.',
        starterTopic: 'Automatización y futuro del trabajo',
        starterQuestion: '¿Qué habilidades humanas se vuelven más valiosas en un mundo con software cada vez más autónomo?',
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
      {
        title: 'Videos de 15 segundos frente a la lectura paciente',
        wonderFact:
          'Saltar entre estímulos breves entrena la búsqueda rápida, pero leer textos largos fortalece la comprensión profunda y la argumentación.',
        starterTopic: 'Hábitos de lectura en la era del video corto',
        starterQuestion: '¿Los formatos ultracortos están cambiando nuestra capacidad para concentrarnos en ideas complejas?',
        modality: 'critico',
      },
      {
        title: 'Listas de reproducción y memoria emocional',
        wonderFact:
          'Las canciones que escuchamos en la adolescencia quedan asociadas de forma duradera con recuerdos y grupos de pertenencia.',
        starterTopic: 'Música, identidad y plataformas de streaming',
        starterQuestion: '¿El streaming amplió nuestro gusto musical o nos encerró en recomendaciones cada vez más parecidas?',
        modality: 'critico',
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
      {
        title: 'Dormir tarde y estudiar cansado: el costo oculto',
        wonderFact:
          'Durante el sueño profundo el cerebro consolida lo aprendido en el día y limpia desechos metabólicos acumulados en vigilia.',
        starterTopic: 'Sueño y rendimiento académico en jóvenes',
        starterQuestion: '¿Deberían ajustarse los horarios escolares a los ritmos biológicos de sueño de los adolescentes?',
        modality: 'argumentativo',
      },
      {
        title: 'Hablar en persona frente a chatear todo el día',
        wonderFact:
          'El tono de voz, los silencios y las expresiones faciales comunican matices que los mensajes escritos suelen volver ambiguos.',
        starterTopic: 'Comunicación digital y empatía',
        starterQuestion: '¿Qué ganamos y qué perdemos cuando la mayoría de nuestras conversaciones ocurren por texto?',
        modality: 'expositivo',
      },
      {
        title: 'Filtros, comparación y presión por parecer perfecto',
        wonderFact:
          'Comparar nuestra vida cotidiana con momentos editados de desconocidos distorsiona la percepción del esfuerzo real.',
        starterTopic: 'Autoestima y cultura de la imagen digital',
        starterQuestion: '¿Cómo influyen los filtros y métricas de aprobación en la forma en que los jóvenes se valoran a sí mismos?',
        modality: 'critico',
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
      {
        title: 'Manga, novela gráfica y cómic: ¿literatura menor o arte propio?',
        wonderFact:
          'La narrativa secuencial combina ritmo visual, elipsis y guion literario para abordar temas históricos y filosóficos complejos.',
        starterTopic: 'Novela gráfica y formación lectora',
        starterQuestion: '¿Deberían incluirse novelas gráficas y cómics en los programas escolares de lectura?',
        modality: 'argumentativo',
      },
      {
        title: 'Cómo la arquitectura de un lugar cambia tu estado de ánimo',
        wonderFact:
          'La luz natural, la proporción de los salones y el contacto con vegetación influyen directamente en la concentración y la calma.',
        starterTopic: 'Diseño de espacios públicos y escuelas',
        starterQuestion: '¿Hasta qué punto el diseño físico de una escuela favorece o frena las ganas de aprender?',
        modality: 'expositivo',
      },
      {
        title: 'El cine como máquina del tiempo cultural',
        wonderFact:
          'Incluso una película ambientada en el futuro retrata las preocupaciones, miedos y esperanzas de la década en que se filmó.',
        starterTopic: 'Cine contemporáneo y sociedad',
        starterQuestion: '¿Qué nos dice el cine de ciencia ficción sobre las inquietudes reales de nuestra época?',
        modality: 'critico',
      },
    ],
  },
  {
    id: 'ciudadania',
    iconKey: 'scale',
    name: 'Ciudadanía y Ética',
    tagline: 'Convivencia pública, consumo, derechos y vida en comunidad.',
    articles: [
      {
        title: 'Transporte público digno frente a ciudades para automóviles',
        wonderFact:
          'Un autobús lleno ocupa una fracción del espacio vial que 40 autos particulares y reduce drásticamente el ruido y las emisiones urbanas.',
        starterTopic: 'Movilidad urbana sostenible',
        starterQuestion: '¿Por qué invertir en transporte público y banquetas seguras transforma la igualdad en una ciudad?',
        modality: 'argumentativo',
      },
      {
        title: 'Moda ultrarrápida: el precio oculto de una camiseta barata',
        wonderFact:
          'Producir una sola prenda de algodón puede requerir miles de litros de agua y generar residuos textiles difíciles de reciclar.',
        starterTopic: 'Consumo responsable e industria textil',
        starterQuestion: '¿Quién tiene mayor responsabilidad frente al impacto de la moda rápida: las empresas o quienes compramos?',
        modality: 'argumentativo',
      },
      {
        title: 'Noticias falsas y el arte de verificar antes de compartir',
        wonderFact:
          'Los titulares diseñados para provocar indignación se comparten mucho más rápido que las aclaraciones basadas en evidencia.',
        starterTopic: 'Desinformación y pensamiento crítico',
        starterQuestion: '¿Cómo podemos distinguir información confiable en redes sin caer en la desconfianza total?',
        modality: 'expositivo',
      },
      {
        title: 'Participación juvenil más allá del voto',
        wonderFact:
          'Colectivos barriales, clubes escolares y proyectos comunitarios demuestran que la ciudadanía se ejerce desde decisiones cotidianas.',
        starterTopic: 'Participación ciudadana de los jóvenes',
        starterQuestion: '¿Qué formas concretas tienen los estudiantes para incidir en los problemas de su entorno inmediato?',
        modality: 'argumentativo',
      },
    ],
  },
  {
    id: 'ciencia',
    iconKey: 'microscope',
    name: 'Ciencia y Salud',
    tagline: 'Cuerpo humano, medicina, deporte y método científico.',
    articles: [
      {
        title: 'Microbiota: el ecosistema vivo que habita en tu cuerpo',
        wonderFact:
          'En nuestro intestino viven billones de microorganismos que participan en la digestión, las defensas y hasta la regulación del ánimo.',
        starterTopic: 'Microbiota intestinal y bienestar',
        starterQuestion: '¿Cómo cambia nuestra idea de salud saber que dependemos de millones de microorganismos beneficiosos?',
        modality: 'expositivo',
      },
      {
        title: 'Resistencia a antibióticos: un reto silencioso',
        wonderFact:
          'Tomar antibióticos sin receta o suspender tratamientos a la mitad acelera la evolución de bacterias resistentes difíciles de tratar.',
        starterTopic: 'Uso responsable de medicamentos',
        starterQuestion: '¿Por qué la automedicación dejó de ser un asunto individual para convertirse en un problema de salud pública?',
        modality: 'argumentativo',
      },
      {
        title: 'Bebidas energizantes en época de exámenes',
        wonderFact:
          'Altas dosis de cafeína y azúcar ocultan temporalmente la fatiga, pero deterioran el sueño y aumentan la ansiedad al día siguiente.',
        starterTopic: 'Hábitos de estudio y consumo de estimulantes',
        starterQuestion: '¿Normalizar bebidas energizantes para estudiar refleja un problema de hábitos o de sobrecarga escolar?',
        modality: 'critico',
      },
      {
        title: 'Movimiento físico como regulador del estrés académico',
        wonderFact:
          'Caminar o practicar deporte con regularidad libera endorfinas y mejora la atención ejecutiva incluso sin buscar alto rendimiento.',
        starterTopic: 'Actividad física y salud mental estudiantil',
        starterQuestion: '¿Por qué la educación física suele tratarse como materia secundaria pese a su impacto en el aprendizaje?',
        modality: 'argumentativo',
      },
    ],
  },
  {
    id: 'cosmos',
    iconKey: 'rocket',
    name: 'Historia y Cosmos',
    tagline: 'Invenciones históricas, lenguas, mapas y fronteras del universo.',
    articles: [
      {
        title: 'De la imprenta de 1580 a internet: cómo cambian las ideas',
        wonderFact:
          'Cuando Michel de Montaigne publicó sus Ensayos en 1580, la imprenta llevaba apenas un siglo democratizando la lectura personal.',
        starterTopic: 'Historia del libro y circulación del conocimiento',
        starterQuestion: '¿Qué similitudes y diferencias existen entre la revolución de la imprenta y la llegada de internet?',
        modality: 'expositivo',
      },
      {
        title: 'Cada lengua que desaparece se lleva una forma de mirar el mundo',
        wonderFact:
          'Las lenguas originarias guardan clasificaciones botánicas, memoria oral y conceptos comunitarios imposibles de traducir literalmente.',
        starterTopic: 'Preservación de lenguas indígenas',
        starterQuestion: '¿Por qué proteger la diversidad lingüística es tan importante como conservar la biodiversidad biológica?',
        modality: 'argumentativo',
      },
      {
        title: 'Mirar el pasado a través de la luz de las estrellas',
        wonderFact:
          'Como la luz viaja a velocidad finita, telescopios como el James Webb observan galaxias tal como eran hace miles de millones de años.',
        starterTopic: 'Astronomía moderna y origen del universo',
        starterQuestion: '¿Qué efecto tiene en nuestra perspectiva cotidiana comprender las escalas del tiempo cósmico?',
        modality: 'expositivo',
      },
      {
        title: 'Ningún mapa es completamente neutral',
        wonderFact:
          'Proyectar una esfera sobre papel plano siempre deforma áreas o distancias: decidir qué va al centro también refleja una época.',
        starterTopic: 'Cartografía, historia y mirada cultural',
        starterQuestion: '¿De qué manera los mapas influyen en cómo imaginamos la importancia de distintos países y culturas?',
        modality: 'critico',
      },
    ],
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

/**
 * Selecciona `count` recomendaciones aleatorias de salas distintas usando una semilla
 * determinista que rota automáticamente cada 12 horas exactas.
 */
export function getTwelveHourRecommendations(
  nowMs: number = Date.now(),
  count = 4
): {
  slot: number;
  msUntilNextRefresh: number;
  items: CuriosityRecommendation[];
} {
  const slot = Math.floor(nowMs / TWELVE_HOURS_MS);
  const nextSlotMs = (slot + 1) * TWELVE_HOURS_MS;
  const msUntilNextRefresh = Math.max(0, nextSlotMs - nowMs);

  const pool: CuriosityRecommendation[] = CURIOSITY_REALMS.flatMap((realm) =>
    realm.articles.map((article) => ({
      realmId: realm.id,
      realmName: realm.name,
      iconKey: realm.iconKey,
      article,
    }))
  );

  // Mezcla determinista por bloque de 12 h (Fisher-Yates con Mulberry32)
  const rng = mulberry32((slot + 1) * 2654435761);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  // Priorizar diversidad de salas en las recomendaciones visibles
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

  return { slot, msUntilNextRefresh, items: picked };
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
  documentType: DocumentKind = 'ensayo'
): EssayProject {
  const today = new Date().toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const docSpec = DOCUMENT_TYPE_META[documentType] ?? DOCUMENT_TYPE_META.ensayo;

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
      documentType,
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
    facets: docSpec.starterFacets.map((item, idx) => ({
      id: `facet-${Date.now() + idx}`,
      title: item.title,
      kind: item.kind,
      planNote: '',
      content: '',
      linkedCardIds: [],
      citedSourceIds: [],
      reconnectsToTheme: true,
    })),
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
    advisorFeedback: [],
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
    advisorGuidelines: raw.advisorGuidelines,
    advisorFeedback: Array.isArray(raw.advisorFeedback) ? raw.advisorFeedback : [],
    visibility: raw.visibility === 'public' ? 'public' : 'private',
    authorDisplayName: raw.authorDisplayName,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    publishedAt: raw.publishedAt,
    reviewChecks: { ...base.reviewChecks, ...(raw.reviewChecks ?? {}) },
  };
}
