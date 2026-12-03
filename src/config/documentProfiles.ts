import type {
  AdvisorGuidelines,
  DocumentKind,
  FacetKind,
  PrimaryDocumentKind,
  StageId,
} from '../core/types.ts';

export interface RoleMeta {
  kind: FacetKind;
  label: string;
  shortLabel: string;
  help: string;
}

export interface StageHeaderProfile {
  roman: string;
  stepCaption: string;
  stageName: string;
  title: string;
  subtitle: string;
  why: string;
}

export interface DocumentProfile {
  id: DocumentKind;
  label: string;
  untitledLabel: string;
  stepperLabels: Record<StageId, string>;
  roles: Record<FacetKind, RoleMeta>;
  stageHeaders: Record<StageId, StageHeaderProfile>;
  stage1: {
    starterTopics: Array<{ topic: string; problem: string }>;
    topicLabel: string;
    topicPlaceholder: string;
    problemLabel: string;
    problemPlaceholder: string;
    problemHelper: string;
    motivationLabel: string;
    motivationPlaceholder: string;
    rubricPlaceholder: string;
  };
  stage2: {
    directTabLabel: string;
    directCaptureLabel: string;
    directEmptyDesc: string;
    directBannerText: string;
    directTitlePlaceholder: string;
    directContentPlaceholder: string;
  };
  stage3: {
    missingInitialLabel: string;
    reflectionLabel: string;
    reflectionPlaceholder: string;
    refinedProblemLabel: string;
    refinedProblemPlaceholder: string;
    postureLabel: string;
    posturePlaceholder: string;
  };
  stage4: {
    heading: string;
    subtitle: string;
    quickIdeaPlaceholder: string;
    mapTitle: string;
    indexTitle: string;
    mapEmptyDesc: string;
    guideObsTitle: string;
  };
  stage5: {
    orderHeading: string;
    logicOptions: {
      deductivo: { title: string; desc: string };
      inductivo: { title: string; desc: string };
    };
    titlePlaceholder: string;
    introPlanLabel: string;
    introPlanPlaceholder: string;
    sequenceLabel: string;
    facetTitlePlaceholder: string;
    facetNotePlaceholder: string;
    conclusionPlanLabel: string;
    conclusionPlanPlaceholder: string;
    readerQuestionLabel: string;
    readerQuestionPlaceholder: string;
  };
  stage6: {
    introPlaceholder: string;
    facetPlaceholder: string;
    conclusionPlaceholder: string;
    addBlockBtnLabel: string;
  };
  stage7: {
    listenBtnLabel: string;
    listenEmptyNotice: string;
    readyMessage: string;
    exportDocxSuccess: string;
    exportMdSuccess: string;
    checks: {
      readAloudTitle: string;
      readAloudDesc: string;
      spellingTitle: string;
      spellingDesc: string;
      clearVoiceTitle: string;
      clearVoiceDesc: string;
    };
  };
  diagnostics: {
    needQuestionTitle: string;
    needQuestionMsg: string;
    okQuestionMsg: string;
    addExampleTitle: string;
    addExampleMsg: string;
    addContrastTitle: string;
    addContrastMsg: string;
    reconnectMsg: string;
    longBlockMsg: string;
    onlyEncyclopediaMsg: string;
  };
}

export const DOCUMENT_PROFILES: Record<PrimaryDocumentKind, DocumentProfile> = {
  ensayo: {
    id: 'ensayo',
    label: 'Ensayo',
    untitledLabel: 'Ensayo sin título',
    stepperLabels: {
      1: 'Tema',
      2: 'Fuentes',
      3: 'Reconsiderar',
      4: 'Organizar',
      5: 'Planear',
      6: 'Escribir',
      7: 'Revisar',
    },
    roles: {
      juicio_propio: {
        kind: 'juicio_propio',
        label: 'Mi opinión',
        shortLabel: 'Opinión',
        help: 'Lo que tú piensas y tus razones propias.',
      },
      ejemplo_ilustrativo: {
        kind: 'ejemplo_ilustrativo',
        label: 'Ejemplo real',
        shortLabel: 'Ejemplo',
        help: 'Una historia o caso cotidiano que hace clara tu postura.',
      },
      confrontacion_autores: {
        kind: 'confrontacion_autores',
        label: 'Lo que leí',
        shortLabel: 'Lectura',
        help: 'Datos o ideas de un autor para respaldar o contrastar tu postura.',
      },
      digresion_reflexiva: {
        kind: 'digresion_reflexiva',
        label: 'Dato curioso',
        shortLabel: 'Curiosidad',
        help: 'Una idea lateral interesante que luego reconectas con tu tema.',
      },
    },
    stageHeaders: {
      1: {
        roman: 'I',
        stepCaption: 'Etapa I de 7',
        stageName: 'Selección del tema o problema',
        title: '¿Sobre qué pregunta quieres pensar?',
        subtitle: 'Elige un asunto concreto que te importe y formúlalo como una pregunta abierta a debate.',
        why: 'Un ensayo no resume definiciones de diccionario: parte de una pregunta viva con distintas posturas para explorar tu propio criterio.',
      },
      2: {
        roman: 'II',
        stepCaption: 'Etapa II de 7',
        stageName: 'Consulta de fuentes directas e indirectas',
        title: 'Investiga fuentes confiables y guarda fichas',
        subtitle: 'Combina artículos académicos verificados con experiencias reales, entrevistas o lecturas directas.',
        why: 'Leer fuentes reales antes de redactar evita inventar datos y te permite conversar con autores con respaldo APA 7.',
      },
      3: {
        roman: 'III',
        stepCaption: 'Etapa III de 7',
        stageName: 'Reconsideración del tema o problema',
        title: 'Afina tu mirada con lo que investigaste',
        subtitle: 'Contrasta tu duda inicial con los hallazgos de la Etapa II para precisar tu pregunta y tu postura.',
        why: 'Reconsiderar el tema demuestra aprendizaje real: tu postura madura tras revisar evidencias.',
      },
      4: {
        roman: 'IV',
        stepCaption: 'Etapa IV de 7',
        stageName: 'Análisis y organización de ideas',
        title: 'Clasifica tus fichas y arma tu mapa',
        subtitle: 'Asigna un rol a cada ficha (opinión, ejemplo, lectura o curiosidad) y observa cómo rodean tu pregunta.',
        why: 'Visualizar la relación entre ideas antes de redactar elimina el bloqueo frente a la página en blanco.',
      },
      5: {
        roman: 'V',
        stepCaption: 'Etapa V de 7',
        stageName: 'Planeación del ensayo',
        title: 'Diseña el esqueleto de tu texto',
        subtitle: 'Elige el orden narrativo (Directo al punto o Como detective) y ordena tus párrafos de Inicio a Cierre.',
        why: 'Tener el guion de cada párrafo antes de redactar garantiza cohesión y evita repeticiones.',
      },
      6: {
        roman: 'VI',
        stepCaption: 'Etapa VI de 7',
        stageName: 'Composición del ensayo',
        title: 'Redacta con tu propia voz',
        subtitle: 'Convierte tu esqueleto en prosa fluida. Arrastra fichas, inserta conectores o cita en APA con @.',
        why: 'Aquí tu voz personal conduce el ensayo; las citas dialogan contigo sin opacar tu interpretación.',
      },
      7: {
        roman: 'VII',
        stepCaption: 'Etapa VII de 7',
        stageName: 'Revisión y entrega APA 7',
        title: 'Escucha, revisa y descarga tu ensayo',
        subtitle: 'Escucha tu borrador en voz alta, revisa la lista de control y exporta el documento final en Word (.docx) o PDF.',
        why: 'Escuchar tu texto revela frases largas o cortes de ritmo que pasan desapercibidos al leer en silencio.',
      },
    },
    stage1: {
      starterTopics: [
        {
          topic: 'Videojuegos y amistad',
          problem: '¿Los videojuegos nos aíslan o nos ayudan a convivir y trabajar en equipo?',
        },
        {
          topic: 'Celulares en el aula',
          problem: '¿El celular en clase distrae o puede ser una herramienta útil si aprendemos a regularlo?',
        },
        {
          topic: 'IA en las tareas',
          problem: '¿Usar inteligencia artificial en las tareas acelera el aprendizaje o reemplaza el pensamiento propio?',
        },
        {
          topic: 'Cuidado del agua',
          problem: '¿Qué hábitos cotidianos en casa y en la escuela realmente reducen el desperdicio de agua?',
        },
      ],
      topicLabel: '1. Tema general de interés',
      topicPlaceholder: 'Ej. La lectura en voz alta, el uso del celular, el agua en tu ciudad…',
      problemLabel: 'Pregunta o problema central',
      problemPlaceholder: 'Ej. ¿El uso del celular en clase distrae o puede potenciar el aprendizaje?',
      problemHelper: 'Formúlala de modo que admita distintos argumentos.',
      motivationLabel: '3. ¿Por qué elegiste esta pregunta?',
      motivationPlaceholder: 'Anota en dos o tres líneas por qué este tema te genera curiosidad o debate…',
      rubricPlaceholder:
        'Ej. Entregar un ensayo crítico de 1200 palabras con introducción, desarrollo, contraargumento, conclusión y al menos 4 fuentes en APA 7…',
    },
    stage2: {
      directTabLabel: 'Experiencias directas',
      directCaptureLabel: 'Registrar ejemplo real',
      directEmptyDesc: 'Abre una lectura a la izquierda o registra un ejemplo real para empezar tu fichero.',
      directBannerText:
        'Fuentes directas: testimonios, entrevistas, experiencias propias o ejemplos reales que observaste.',
      directTitlePlaceholder: 'Ej. Entrevista a mi maestra o una escena cotidiana…',
      directContentPlaceholder: 'Describe lo que observaste, viviste o te contaron…',
    },
    stage3: {
      missingInitialLabel: 'Aún sin pregunta inicial',
      reflectionLabel: '1. ¿Qué cambió o se precisó después de consultar tus fuentes?',
      reflectionPlaceholder:
        'Ej. Al revisar estudios reales descubrí que importa tanto el contexto como la frecuencia de uso…',
      refinedProblemLabel: 'Pregunta o problema central definitiva',
      refinedProblemPlaceholder: 'Escribe aquí la versión refinada de tu pregunta…',
      postureLabel: 'Tu postura personal o tesis eje',
      posturePlaceholder: 'Resume en una frase clara qué defiendes o propones…',
    },
    stage4: {
      heading: '¿Qué papel cumple cada idea en tu argumento?',
      subtitle: 'Cambia el rol de cada ficha y observa cómo se reorganiza el mapa en tiempo real.',
      quickIdeaPlaceholder: 'Anota otra idea, argumento o ejemplo concreto…',
      mapTitle: 'Mapa de tus ideas',
      indexTitle: 'Índice de ideas',
      mapEmptyDesc:
        'Guarda fichas en la Etapa II o agrega una nota rápida a la izquierda para ver cómo orbitan alrededor de tu pregunta.',
      guideObsTitle: 'Observaciones del guía',
    },
    stage5: {
      orderHeading: '1. Orden de exposición',
      logicOptions: {
        deductivo: {
          title: 'Directo al punto (deductivo)',
          desc: 'Presentas tu postura desde el Inicio y luego la desarrollas con razones y ejemplos.',
        },
        inductivo: {
          title: 'Como detective (inductivo)',
          desc: 'Recorres casos, ejemplos y lecturas paso a paso para revelar tu conclusión al final.',
        },
      },
      titlePlaceholder: 'Escribe un título conciso que invite a leer…',
      introPlanLabel: 'Plan del Inicio (¿cómo abrirás la conversación?)',
      introPlanPlaceholder: 'Ej. Arrancar con una escena cotidiana y lanzar la pregunta guía…',
      sequenceLabel: 'Secuencia de párrafos del Desarrollo',
      facetTitlePlaceholder: 'Idea principal de este párrafo…',
      facetNotePlaceholder: 'Nota breve: ¿qué ejemplo o lectura respalda esta idea?',
      conclusionPlanLabel: 'Plan del Cierre (conclusión principal)',
      conclusionPlanPlaceholder: '¿Con qué síntesis quieres que se quede el lector?',
      readerQuestionLabel: 'Pregunta abierta final para el lector',
      readerQuestionPlaceholder: 'Ej. ¿Qué pasaría si probáramos…?',
    },
    stage6: {
      introPlaceholder:
        'Redacta aquí el inicio presentando tu pregunta guía (escribe @ para citar rápido)…',
      facetPlaceholder:
        'Desarrolla tu idea aquí o arrastra una ficha desde la izquierda (escribe @ para citar)…',
      conclusionPlaceholder:
        'Sintetiza tu recorrido, afirma tu postura y deja una pregunta abierta al lector…',
      addBlockBtnLabel: 'Añadir párrafo de desarrollo',
    },
    stage7: {
      listenBtnLabel: 'Escuchar ensayo',
      listenEmptyNotice: 'Escribe al menos un párrafo en la Etapa VI para escucharlo.',
      readyMessage: 'Ensayo listo para entregar en formato APA 7.',
      exportDocxSuccess: 'Documento Word APA 7 (.docx) generado desde .essai.',
      exportMdSuccess: 'Ensayo descargado en Markdown (.md).',
      checks: {
        readAloudTitle: 'Leído o escuchado en voz alta',
        readAloudDesc: 'Verifiqué ritmo y claridad en cada párrafo.',
        spellingTitle: 'Ortografía y puntuación revisadas',
        spellingDesc: 'Revisé tildes, mayúsculas y signos de interrogación.',
        clearVoiceTitle: 'Voz propia predominante',
        clearVoiceDesc: 'Mi postura se distingue claramente de las citas.',
      },
    },
    diagnostics: {
      needQuestionTitle: 'Elige una pregunta interesante',
      needQuestionMsg: 'Un buen ensayo nace de una duda que invita a pensar, no solo de un tema suelto.',
      okQuestionMsg: 'Todas las secciones del texto se articulan alrededor de esta pregunta.',
      addExampleTitle: 'Agrega un ejemplo de la vida real',
      addExampleMsg:
        'Una historia corta o caso cotidiano hace que quien te lee entienda tu postura al instante.',
      addContrastTitle: 'Piensa en otro punto de vista',
      addContrastMsg:
        'Incluir qué diría alguien que opina distinto vuelve mucho más fuerte tu argumentación.',
      reconnectMsg: 'Recuerda explicar al final cómo ese dato responde a tu pregunta principal.',
      longBlockMsg: 'Este párrafo concentra más del 70% de tu desarrollo. Divídelo o fortalece los demás.',
      onlyEncyclopediaMsg:
        'Las enciclopedias son útiles para empezar, pero tus argumentos lucen más fuertes con al menos un artículo arbitrado o libro.',
    },
  },

  tesis: {
    id: 'tesis',
    label: 'Tesis',
    untitledLabel: 'Tesis sin título',
    stepperLabels: {
      1: 'Planteamiento',
      2: 'Estado del arte',
      3: 'Hipótesis',
      4: 'Marco',
      5: 'Capítulos',
      6: 'Redacción',
      7: 'Entrega APA 7',
    },
    roles: {
      confrontacion_autores: {
        kind: 'confrontacion_autores',
        label: 'Marco teórico',
        shortLabel: 'Marco teórico',
        help: 'Antecedentes, autores de referencia y bases conceptuales.',
      },
      ejemplo_ilustrativo: {
        kind: 'ejemplo_ilustrativo',
        label: 'Metodología',
        shortLabel: 'Metodología',
        help: 'Diseño de investigación, muestra, instrumentos y procedimiento.',
      },
      digresion_reflexiva: {
        kind: 'digresion_reflexiva',
        label: 'Hallazgo / Dato',
        shortLabel: 'Hallazgo / Dato',
        help: 'Datos empíricos, resultados obtenidos o análisis cuantitativo/cualitativo.',
      },
      juicio_propio: {
        kind: 'juicio_propio',
        label: 'Discusión / Cita',
        shortLabel: 'Discusión / Cita',
        help: 'Interpretación de resultados, contrastación y síntesis propia.',
      },
    },
    stageHeaders: {
      1: {
        roman: 'I',
        stepCaption: 'Etapa I de 7',
        stageName: 'Planteamiento del problema',
        title: 'Define el objeto de estudio y su justificación',
        subtitle: 'Delimita la línea de investigación, la pregunta central y la relevancia académica o social de tu tesis.',
        why: 'Una tesis sólida parte de un problema acotado, verificable y justificado frente a un vacío de conocimiento.',
      },
      2: {
        roman: 'II',
        stepCaption: 'Etapa II de 7',
        stageName: 'Estado del arte y fuentes',
        title: 'Construye el estado de la cuestión y registra evidencias',
        subtitle: 'Reúne literatura científica arbitrada y documenta datos de campo o instrumentos metodológicos.',
        why: 'El estado del arte sitúa tu investigación en el diálogo académico actual y respalda cada capítulo en APA 7.',
      },
      3: {
        roman: 'III',
        stepCaption: 'Etapa III de 7',
        stageName: 'Precisión de hipótesis y alcance',
        title: 'Consolida tu pregunta e hipótesis central',
        subtitle: 'Ajusta el planteamiento a partir de la literatura revisada para formular una hipótesis o supuesto contrastable.',
        why: 'Alinear pregunta, hipótesis y objetivos evita desviaciones metodológicas durante el desarrollo de los capítulos.',
      },
      4: {
        roman: 'IV',
        stepCaption: 'Etapa IV de 7',
        stageName: 'Arquitectura del marco y evidencias',
        subtitle: 'Clasifica tus fichas según su función en la tesis y verifica el equilibrio entre teoría, método y hallazgos.',
        title: 'Organiza el marco teórico, metodología y hallazgos',
        why: 'Estructurar las evidencias por capítulo antes de redactar asegura continuidad lógica y rigor demostrativo.',
      },
      5: {
        roman: 'V',
        stepCaption: 'Etapa V de 7',
        stageName: 'Estructura capitular de la tesis',
        title: 'Diseña el índice y secuencia de capítulos',
        subtitle: 'Define el orden expositivo (IMRyD o capitular) y organiza los apartados de portada a conclusiones.',
        why: 'Un capitulado explícito permite sostener documentos extensos sin redundancias ni vacíos argumentales.',
      },
      6: {
        roman: 'VI',
        stepCaption: 'Etapa VI de 7',
        stageName: 'Redacción académica de la tesis',
        title: 'Redacta los capítulos con rigor y voz propia',
        subtitle: 'Desarrolla planteamiento, marco teórico, metodología, resultados y discusión citando en APA 7 con @.',
        why: 'La redacción de tesis articula evidencia empírica y análisis propio con total trazabilidad bibliográfica.',
      },
      7: {
        roman: 'VII',
        stepCaption: 'Etapa VII de 7',
        stageName: 'Revisión y entrega APA 7',
        title: 'Audita, verifica y exporta tu tesis en APA 7',
        subtitle: 'Revisa coherencia, originalidad, tablas, figuras y exporta el manuscrito completo en Word (.docx) o PDF.',
        why: 'La auditoría final garantiza que portada institucional, resumen, capítulos y referencias cumplan APA 7.',
      },
    },
    stage1: {
      starterTopics: [
        {
          topic: 'Alfabetización digital universitaria',
          problem: '¿Cómo influye la formación en lectura crítica sobre la detección de fuentes no arbitradas en licenciatura?',
        },
        {
          topic: 'Resiliencia hídrica urbana',
          problem: '¿Qué impacto tiene la captación pluvial escolar en la reducción de consumo potable en zonas semiáridas?',
        },
        {
          topic: 'Automatización y empleo técnico',
          problem: '¿Qué competencias metodológicas demandan los egresados de ingeniería ante sistemas autónomos en planta?',
        },
        {
          topic: 'Salud mental y carga académica',
          problem: '¿Qué relación existe entre hábitos de sueño y desempeño en evaluaciones de alto rigor en educación superior?',
        },
      ],
      topicLabel: '1. Línea o tema de investigación',
      topicPlaceholder: 'Ej. Comprensión lectora académica, transición energética municipal…',
      problemLabel: 'Planteamiento del problema',
      problemPlaceholder: 'Ej. ¿En qué medida el diseño instruccional híbrido mejora la retención conceptual en primer año?',
      problemHelper: 'Formúlalo con variables claras, población o corpus delimitado y alcance verificable.',
      motivationLabel: '3. Justificación y relevancia del estudio',
      motivationPlaceholder: 'Explica por qué este problema merece investigarse y qué vacío teórico o práctico atiende…',
      rubricPlaceholder:
        'Ej. Tesis de 6000 palabras con portada institucional, resumen, planteamiento, marco teórico, metodología, resultados, discusión, conclusiones y mínimo 10 fuentes APA 7…',
    },
    stage2: {
      directTabLabel: 'Evidencias y datos de campo',
      directCaptureLabel: 'Registrar evidencia / dato de campo',
      directEmptyDesc:
        'Abre una fuente arbitrada a la izquierda o registra una evidencia o dato de campo para iniciar tu fichero.',
      directBannerText:
        'Evidencias directas: registros de campo, encuestas, entrevistas, bitácoras de laboratorio o mediciones primarias.',
      directTitlePlaceholder: 'Ej. Resultado de encuesta piloto o medición de laboratorio…',
      directContentPlaceholder: 'Documenta el dato observado, instrumento aplicado y condiciones de registro…',
    },
    stage3: {
      missingInitialLabel: 'Aún sin planteamiento inicial',
      reflectionLabel: '1. ¿Qué ajustaste tras revisar el estado del arte?',
      reflectionPlaceholder:
        'Ej. La literatura reciente muestra que la variable contextual modera el efecto esperado…',
      refinedProblemLabel: 'Planteamiento del problema definitivo',
      refinedProblemPlaceholder: 'Redacta la versión acotada y definitiva de tu pregunta de investigación…',
      postureLabel: 'Hipótesis o tesis central',
      posturePlaceholder: 'Formula la hipótesis o supuesto principal que guiará la demostración…',
    },
    stage4: {
      heading: '¿Qué función cumple cada ficha en la tesis?',
      subtitle: 'Asigna cada ficha a Marco teórico, Metodología, Hallazgo o Discusión y revisa su distribución.',
      quickIdeaPlaceholder: 'Registra un supuesto teórico, paso metodológico o hallazgo…',
      mapTitle: 'Mapa de capítulos y evidencias',
      indexTitle: 'Índice de capítulos',
      mapEmptyDesc:
        'Guarda fuentes en la Etapa II o agrega un registro metodológico para visualizar la estructura de tu tesis.',
      guideObsTitle: 'Observaciones metodológicas',
    },
    stage5: {
      orderHeading: '1. Arquitectura capitular',
      logicOptions: {
        deductivo: {
          title: 'Estructura IMRyD / Deductiva',
          desc: 'Parte de planteamiento, hipótesis y marco teórico hacia metodología, resultados y discusión.',
        },
        inductivo: {
          title: 'Capitular / Inductiva por hallazgos',
          desc: 'Construye el análisis desde casos, mediciones o corpus empírico hacia la síntesis teórica final.',
        },
      },
      titlePlaceholder: 'Escribe el título académico completo de tu tesis…',
      introPlanLabel: 'Plan del Planteamiento e Introducción',
      introPlanPlaceholder: 'Ej. Contextualizar el problema, definir objetivos y justificar el estudio…',
      sequenceLabel: 'Secuencia de capítulos y apartados',
      facetTitlePlaceholder: 'Título del capítulo o apartado…',
      facetNotePlaceholder: 'Nota metodológica: ¿qué variables, autores o datos cubre este apartado?',
      conclusionPlanLabel: 'Plan de Conclusiones y líneas futuras',
      conclusionPlanPlaceholder: '¿Qué aporte principal se demuestra y qué preguntas quedan abiertas?',
      readerQuestionLabel: 'Línea futura o recomendación abierta',
      readerQuestionPlaceholder: 'Ej. Evaluar en estudios longitudinales el efecto sobre…',
    },
    stage6: {
      introPlaceholder:
        'Redacta el planteamiento del problema, objetivos y justificación (escribe @ para citar en APA 7)…',
      facetPlaceholder:
        'Desarrolla este capítulo integrando marco teórico, metodología o hallazgos (escribe @ para citar)…',
      conclusionPlaceholder:
        'Sintetiza los hallazgos frente a la hipótesis, señala limitaciones y propón líneas futuras…',
      addBlockBtnLabel: 'Añadir capítulo o apartado',
    },
    stage7: {
      listenBtnLabel: 'Escuchar lectura de tesis',
      listenEmptyNotice: 'Redacta al menos un apartado en la Etapa VI para escucharlo.',
      readyMessage: 'Tesis lista para entregar en formato APA 7.',
      exportDocxSuccess: 'Tesis Word APA 7 (.docx) generada desde .essai.',
      exportMdSuccess: 'Tesis descargada en Markdown (.md).',
      checks: {
        readAloudTitle: 'Lectura y coherencia capitular revisadas',
        readAloudDesc: 'Verifiqué continuidad lógica entre planteamiento, método y conclusiones.',
        spellingTitle: 'Ortografía, estilo y citas verificadas',
        spellingDesc: 'Revisé redacción formal, abreviaturas, tablas y figuras.',
        clearVoiceTitle: 'Aporte propio y rigor metodológico claros',
        clearVoiceDesc: 'Mi análisis se distingue con nitidez frente a los autores citados.',
      },
    },
    diagnostics: {
      needQuestionTitle: 'Define el planteamiento del problema',
      needQuestionMsg: 'Toda tesis requiere un problema delimitado y verificable como eje de los capítulos.',
      okQuestionMsg: 'Los capítulos y apartados se articulan alrededor del planteamiento central.',
      addExampleTitle: 'Documenta la metodología o evidencia empírica',
      addExampleMsg: 'Incorpora el diseño metodológico o un caso analizado para sustentar la hipótesis.',
      addContrastTitle: 'Refuerza el marco teórico y la discusión',
      addContrastMsg: 'Contrastar estudios previos fortalece la validez externa de tu tesis.',
      reconnectMsg: 'Conecta este hallazgo explícitamente con la hipótesis o pregunta de investigación.',
      longBlockMsg: 'Este capítulo concentra más del 70% de la extensión. Conviene subdividirlo.',
      onlyEncyclopediaMsg:
        'Las enciclopedias son solo punto de partida; una tesis exige artículos arbitrados y fuentes primarias.',
    },
  },

  tesina: {
    id: 'tesina',
    label: 'Tesina',
    untitledLabel: 'Tesina sin título',
    stepperLabels: {
      1: 'Delimitación',
      2: 'Bibliografía',
      3: 'Objetivo',
      4: 'Ejes',
      5: 'Capítulos',
      6: 'Redacción',
      7: 'Revisión APA 7',
    },
    roles: {
      confrontacion_autores: {
        kind: 'confrontacion_autores',
        label: 'Marco teórico',
        shortLabel: 'Marco teórico',
        help: 'Revisión bibliográfica focalizada y antecedentes conceptuales.',
      },
      ejemplo_ilustrativo: {
        kind: 'ejemplo_ilustrativo',
        label: 'Metodología',
        shortLabel: 'Metodología',
        help: 'Enfoque monográfico, criterios de selección o caso aplicado.',
      },
      digresion_reflexiva: {
        kind: 'digresion_reflexiva',
        label: 'Hallazgo / Dato',
        shortLabel: 'Hallazgo / Dato',
        help: 'Evidencia documental, cifras clave o observación del caso.',
      },
      juicio_propio: {
        kind: 'juicio_propio',
        label: 'Discusión / Cita',
        shortLabel: 'Discusión / Cita',
        help: 'Valoración crítica, síntesis interpretativa y postura monográfica.',
      },
    },
    stageHeaders: {
      1: {
        roman: 'I',
        stepCaption: 'Etapa I de 7',
        stageName: 'Delimitación del tema monográfico',
        title: 'Acota el tema y el enfoque de tu tesina',
        subtitle: 'Define un objeto de estudio manejable, su alcance temporal o espacial y el propósito del análisis.',
        why: 'Una tesina destaca por su profundidad sobre un recorte preciso, no por abarcar temas inabarcables.',
      },
      2: {
        roman: 'II',
        stepCaption: 'Etapa II de 7',
        stageName: 'Revisión bibliográfica focalizada',
        title: 'Reúne bibliografía especializada y evidencias',
        subtitle: 'Selecciona artículos, libros clave y registros directos que respalden el desarrollo monográfico.',
        why: 'La calidad de una tesina depende de la pertinencia y actualidad de su aparato crítico en APA 7.',
      },
      3: {
        roman: 'III',
        stepCaption: 'Etapa III de 7',
        stageName: 'Definición de objetivo y postura',
        title: 'Precisa el objetivo general y la tesis monográfica',
        subtitle: 'Ajusta la delimitación inicial tras explorar la bibliografía y concreta qué demostrará la tesina.',
        why: 'Un objetivo claro evita que la monografía se convierta en un resumen disperso de lecturas.',
      },
      4: {
        roman: 'IV',
        stepCaption: 'Etapa IV de 7',
        stageName: 'Organización de ejes temáticos',
        title: 'Clasifica tus fichas por función analítica',
        subtitle: 'Ordena antecedentes, metodología aplicada, hallazgos y discusión crítica alrededor del objetivo.',
        why: 'Agrupar evidencias por eje temático facilita la transición hacia el capitulado.',
      },
      5: {
        roman: 'V',
        stepCaption: 'Etapa V de 7',
        stageName: 'Planeación de capítulos monográficos',
        title: 'Diseña la estructura de tu tesina',
        subtitle: 'Elige el enfoque de exposición y ordena los apartados desde la delimitación hasta las conclusiones.',
        why: 'Planear la secuencia capitular garantiza equilibrio entre antecedentes y análisis aplicado.',
      },
      6: {
        roman: 'VI',
        stepCaption: 'Etapa VI de 7',
        stageName: 'Redacción de la tesina',
        title: 'Redacta cada apartado con rigor monográfico',
        subtitle: 'Integra tus fichas, dialoga con los autores citados en APA 7 (@) y sostén la línea argumental.',
        why: 'Cada capítulo debe aportar análisis propio apoyado en evidencia verificable.',
      },
      7: {
        roman: 'VII',
        stepCaption: 'Etapa VII de 7',
        stageName: 'Revisión y entrega APA 7',
        title: 'Verifica y exporta tu tesina en APA 7',
        subtitle: 'Revisa estilo, originalidad, citas y genera la versión final en Word (.docx) o PDF.',
        why: 'La revisión integral asegura uniformidad editorial desde la portada hasta las referencias.',
      },
    },
    stage1: {
      starterTopics: [
        {
          topic: 'Bibliotecas comunitarias urbanas',
          problem: '¿Qué factores organizativos sostienen la continuidad de las bibliotecas vecinales autogestivas?',
        },
        {
          topic: 'Arquitectura escolar y luz natural',
          problem: '¿Cómo incide el diseño espacial e iluminación del aula en la atención cotidiana del estudiantado?',
        },
        {
          topic: 'Preservación digital de archivos locales',
          problem: '¿Qué estrategias de catalogación abierta resultan viables para acervos históricos municipales?',
        },
        {
          topic: 'Movilidad ciclista en campus',
          problem: '¿Qué condiciones de infraestructura determinan la adopción del transporte en bicicleta en zonas escolares?',
        },
      ],
      topicLabel: '1. Tema monográfico delimitado',
      topicPlaceholder: 'Ej. Bibliotecas comunitarias en colonias periféricas (2020–2025)…',
      problemLabel: 'Delimitación del tema y pregunta guía',
      problemPlaceholder: 'Ej. ¿Qué factores explican el éxito de tres proyectos de lectura vecinal?',
      problemHelper: 'Especifica el recorte temático, caso o periodo que abordarás.',
      motivationLabel: '3. Pertinencia del estudio monográfico',
      motivationPlaceholder: 'Explica por qué resulta relevante documentar y analizar este caso específico…',
      rubricPlaceholder:
        'Ej. Tesina monográfica de 3500 palabras con portada, resumen, delimitación, antecedentes, análisis aplicado, conclusiones y APA 7…',
    },
    stage2: {
      directTabLabel: 'Evidencias y casos',
      directCaptureLabel: 'Registrar evidencia / dato de campo',
      directEmptyDesc:
        'Abre una lectura especializada a la izquierda o registra un dato del caso analizado.',
      directBannerText:
        'Evidencias directas: entrevistas, documentos de archivo, observaciones de caso o registros propios.',
      directTitlePlaceholder: 'Ej. Registro de entrevista o ficha documental del caso…',
      directContentPlaceholder: 'Describe los datos del caso o documento analizado…',
    },
    stage3: {
      missingInitialLabel: 'Aún sin delimitación inicial',
      reflectionLabel: '1. ¿Cómo se acotó el tema tras revisar la bibliografía?',
      reflectionPlaceholder:
        'Ej. Al consultar estudios previos delimité el análisis a tres experiencias comparables…',
      refinedProblemLabel: 'Delimitación definitiva del tema',
      refinedProblemPlaceholder: 'Formula con precisión el alcance y pregunta de tu tesina…',
      postureLabel: 'Objetivo o tesis monográfica',
      posturePlaceholder: 'Resume el objetivo principal o idea rectora que sostiene la tesina…',
    },
    stage4: {
      heading: '¿Qué papel cumple cada ficha en tu tesina?',
      subtitle: 'Clasifica tus fichas en Marco teórico, Metodología, Hallazgo o Discusión.',
      quickIdeaPlaceholder: 'Anota un eje conceptual, dato de caso o valoración crítica…',
      mapTitle: 'Mapa de ejes de la tesina',
      indexTitle: 'Índice de la tesina',
      mapEmptyDesc:
        'Guarda fuentes en la Etapa II o registra evidencias para visualizar los ejes de tu tesina.',
      guideObsTitle: 'Observaciones del guía',
    },
    stage5: {
      orderHeading: '1. Enfoque de exposición monográfica',
      logicOptions: {
        deductivo: {
          title: 'Marco conceptual a caso aplicado',
          desc: 'Presentas primero los antecedentes teóricos y luego los aplicas al análisis del caso delimitado.',
        },
        inductivo: {
          title: 'Caso aplicado a síntesis teórica',
          desc: 'Expones el estudio de caso paso a paso para construir desde ahí las conclusiones conceptuales.',
        },
      },
      titlePlaceholder: 'Escribe el título académico de tu tesina…',
      introPlanLabel: 'Plan de Introducción y delimitación',
      introPlanPlaceholder: 'Ej. Definir objeto de estudio, recorte espacial/temporal y objetivo…',
      sequenceLabel: 'Secuencia de capítulos monográficos',
      facetTitlePlaceholder: 'Título del capítulo o subtema…',
      facetNotePlaceholder: 'Nota: ¿qué autores o evidencias del caso sustentan este apartado?',
      conclusionPlanLabel: 'Plan de Conclusiones generales',
      conclusionPlanPlaceholder: '¿Qué síntesis y alcances principales arroja el recorrido monográfico?',
      readerQuestionLabel: 'Proyección o recomendación final',
      readerQuestionPlaceholder: 'Ej. ¿Qué líneas de continuidad sugiere este caso para…?',
    },
    stage6: {
      introPlaceholder:
        'Redacta la introducción delimitando el objeto de estudio y objetivo (escribe @ para citar)…',
      facetPlaceholder:
        'Desarrolla este apartado monográfico integrando autores y evidencia (escribe @ para citar)…',
      conclusionPlaceholder:
        'Sintetiza los hallazgos del recorrido monográfico y responde al objetivo planteado…',
      addBlockBtnLabel: 'Añadir apartado monográfico',
    },
    stage7: {
      listenBtnLabel: 'Escuchar tesina',
      listenEmptyNotice: 'Redacta al menos un apartado en la Etapa VI para escucharlo.',
      readyMessage: 'Tesina lista para entregar en formato APA 7.',
      exportDocxSuccess: 'Tesina Word APA 7 (.docx) generada desde .essai.',
      exportMdSuccess: 'Tesina descargada en Markdown (.md).',
      checks: {
        readAloudTitle: 'Lectura y fluidez monográfica revisadas',
        readAloudDesc: 'Verifiqué transición clara entre antecedentes, caso y conclusiones.',
        spellingTitle: 'Ortografía y estilo formal revisados',
        spellingDesc: 'Revisé tildes, puntuación y consistencia terminológica.',
        clearVoiceTitle: 'Análisis propio claramente diferenciado',
        clearVoiceDesc: 'La interpretación monográfica destaca sobre las citas.',
      },
    },
    diagnostics: {
      needQuestionTitle: 'Delimita el tema monográfico',
      needQuestionMsg: 'Una tesina requiere un objeto de estudio acotado y un objetivo claro.',
      okQuestionMsg: 'Todos los apartados responden a la delimitación central de la tesina.',
      addExampleTitle: 'Integra el análisis del caso o aplicación',
      addExampleMsg: 'Incluye el desarrollo metodológico o evidencia aplicada del caso delimitado.',
      addContrastTitle: 'Amplía los antecedentes conceptuales',
      addContrastMsg: 'Contrastar autores en el marco teórico consolida el rigor de la tesina.',
      reconnectMsg: 'Vincula este hallazgo directamente con el objetivo de tu tesina.',
      longBlockMsg: 'Este apartado concentra más del 70% del desarrollo. Evalúa dividirlo en subtemas.',
      onlyEncyclopediaMsg:
        'Una tesina requiere respaldo de artículos arbitrados o libros especializados, no solo enciclopedias.',
    },
  },

  reporte_apa7: {
    id: 'reporte_apa7',
    label: 'Reporte APA 7',
    untitledLabel: 'Reporte APA 7 sin título',
    stepperLabels: {
      1: 'Objetivos',
      2: 'Referencias',
      3: 'Alcance',
      4: 'Evidencias',
      5: 'Secciones',
      6: 'Informe',
      7: 'Entrega APA 7',
    },
    roles: {
      juicio_propio: {
        kind: 'juicio_propio',
        label: 'Objetivo / Alcance',
        shortLabel: 'Objetivo',
        help: 'Metas técnicas, alcance de la práctica y criterios de evaluación.',
      },
      ejemplo_ilustrativo: {
        kind: 'ejemplo_ilustrativo',
        label: 'Actividad / Procedimiento',
        shortLabel: 'Actividad',
        help: 'Pasos ejecutados, herramientas, protocolos y bitácora operativa.',
      },
      confrontacion_autores: {
        kind: 'confrontacion_autores',
        label: 'Evidencia / Resultado',
        shortLabel: 'Evidencia',
        help: 'Mediciones, pruebas, tablas, capturas o resultados verificables.',
      },
      digresion_reflexiva: {
        kind: 'digresion_reflexiva',
        label: 'Referencia técnica',
        shortLabel: 'Referencia',
        help: 'Normas, manuales, estándares o literatura técnica de respaldo.',
      },
    },
    stageHeaders: {
      1: {
        roman: 'I',
        stepCaption: 'Etapa I de 7',
        stageName: 'Propósito y objetivos del reporte',
        title: 'Define el objetivo técnico o de práctica',
        subtitle: 'Especifica la actividad, sistema o práctica evaluada y los objetivos concretos del informe.',
        why: 'Un reporte técnico efectivo establece desde el inicio qué se ejecutó, bajo qué condiciones y con qué meta.',
      },
      2: {
        roman: 'II',
        stepCaption: 'Etapa II de 7',
        stageName: 'Referencias técnicas y evidencias',
        title: 'Reúne respaldo técnico y registra evidencias',
        subtitle: 'Consulta estándares o artículos y registra datos de campo, mediciones y bitácoras de actividad.',
        why: 'Documentar evidencias verificables y normas técnicas evita afirmaciones sin sustento en APA 7.',
      },
      3: {
        roman: 'III',
        stepCaption: 'Etapa III de 7',
        stageName: 'Alcance y conclusión técnica',
        title: 'Ajusta el alcance y el hallazgo principal',
        subtitle: 'Contrasta los objetivos iniciales con las evidencias obtenidas para precisar el alcance real del reporte.',
        why: 'Delimitar el alcance real permite redactar conclusiones técnicas accionables y medibles.',
      },
      4: {
        roman: 'IV',
        stepCaption: 'Etapa IV de 7',
        stageName: 'Organización de evidencias y actividades',
        title: 'Clasifica registros por función en el reporte',
        subtitle: 'Asigna cada ficha a Objetivo, Actividad, Evidencia o Referencia técnica y revisa la cobertura.',
        why: 'Separar procedimientos de resultados y respaldo técnico hace que el informe sea claro y auditable.',
      },
      5: {
        roman: 'V',
        stepCaption: 'Etapa V de 7',
        stageName: 'Estructura del reporte APA 7',
        title: 'Ordena objetivos, desarrollo y evidencias',
        subtitle: 'Elige la secuencia del informe (Cronológico o Técnico-ejecutivo) y organiza cada sección.',
        why: 'Un guion estructurado agiliza la redacción de informes técnicos y prácticas sin omisiones.',
      },
      6: {
        roman: 'VI',
        stepCaption: 'Etapa VI de 7',
        stageName: 'Redacción del informe técnico',
        title: 'Redacta con precisión técnica y trazabilidad',
        subtitle: 'Documenta objetivos, actividades, evidencias y conclusiones integrando tablas, figuras y citas APA 7 (@).',
        why: 'La claridad expositiva y los datos precisos son la base de todo reporte profesional o de laboratorio.',
      },
      7: {
        roman: 'VII',
        stepCaption: 'Etapa VII de 7',
        stageName: 'Revisión y entrega APA 7',
        title: 'Verifica y exporta tu reporte APA 7',
        subtitle: 'Comprueba tablas, figuras, cumplimiento de objetivos y exporta en Word (.docx) o PDF.',
        why: 'La revisión final garantiza que el reporte cumpla formato APA 7 y presente evidencias legibles.',
      },
    },
    stage1: {
      starterTopics: [
        {
          topic: 'Práctica de laboratorio de redes',
          problem: 'Evaluar la latencia y pérdida de paquetes en una subred segmentada bajo carga controlada.',
        },
        {
          topic: 'Mantenimiento preventivo de equipo',
          problem: 'Documentar el protocolo de calibración, hallazgos térmicos y ajustes realizados en estación de prueba.',
        },
        {
          topic: 'Auditoría de accesibilidad web',
          problem: 'Verificar el cumplimiento de contraste, foco de teclado y etiquetas ARIA en un portal académico.',
        },
        {
          topic: 'Práctica de campo ambiental',
          problem: 'Registrar parámetros fisicoquímicos de calidad de agua en tres puntos de muestreo comunitario.',
        },
      ],
      topicLabel: '1. Área, práctica o proyecto reportado',
      topicPlaceholder: 'Ej. Práctica 4: Caracterización de sensores de temperatura en laboratorio…',
      problemLabel: 'Propósito u objetivo de la práctica',
      problemPlaceholder: 'Ej. Medir, validar y documentar el desempeño del sistema bajo condiciones estándar.',
      problemHelper: 'Redáctalo como un propósito operativo claro y verificable.',
      motivationLabel: '3. Contexto y condiciones de ejecución',
      motivationPlaceholder: 'Describe brevemente el entorno, equipo utilizado, fecha o alcance de la práctica…',
      rubricPlaceholder:
        'Ej. Reporte técnico APA 7 de 1800 palabras con objetivos, desarrollo de actividades, evidencias con tabla/figura, conclusiones y referencias…',
    },
    stage2: {
      directTabLabel: 'Evidencias y bitácora',
      directCaptureLabel: 'Registrar evidencia / dato de campo',
      directEmptyDesc:
        'Consulta una referencia técnica a la izquierda o registra una evidencia o dato de campo.',
      directBannerText:
        'Evidencias directas: mediciones, bitácoras de actividad, observaciones técnicas, pruebas y resultados de campo.',
      directTitlePlaceholder: 'Ej. Medición de prueba 2 o registro de actividad en taller…',
      directContentPlaceholder: 'Anota procedimiento ejecutado, valores medidos u observación técnica…',
    },
    stage3: {
      missingInitialLabel: 'Aún sin objetivo inicial',
      reflectionLabel: '1. ¿Qué incidencias o hallazgos surgieron durante la práctica?',
      reflectionPlaceholder:
        'Ej. Durante las mediciones se detectó una variación térmica que requirió recalibrar…',
      refinedProblemLabel: 'Objetivo y alcance definitivo del reporte',
      refinedProblemPlaceholder: 'Precisa el objetivo cumplido y los límites técnicos del reporte…',
      postureLabel: 'Hallazgo o conclusión técnica principal',
      posturePlaceholder: 'Resume el resultado técnico clave que respaldan tus evidencias…',
    },
    stage4: {
      heading: '¿Qué función cumple cada ficha en el reporte?',
      subtitle: 'Clasifica en Objetivo, Actividad, Evidencia o Referencia técnica y revisa la cobertura.',
      quickIdeaPlaceholder: 'Anota una actividad, medición o referencia técnica…',
      mapTitle: 'Mapa de evidencias del reporte',
      indexTitle: 'Índice del reporte',
      mapEmptyDesc:
        'Guarda referencias en la Etapa II o registra datos de campo para visualizar la estructura del informe.',
      guideObsTitle: 'Observaciones técnicas',
    },
    stage5: {
      orderHeading: '1. Orden de exposición del informe',
      logicOptions: {
        deductivo: {
          title: 'Técnico-ejecutivo (resultados al inicio)',
          desc: 'Presentas objetivos y hallazgo principal primero, seguidos de actividades y evidencias detalladas.',
        },
        inductivo: {
          title: 'Cronológico / Secuencia de práctica',
          desc: 'Recorres paso a paso la preparación, ejecución, mediciones y conclusiones finales.',
        },
      },
      titlePlaceholder: 'Escribe el título técnico del reporte (ej. Reporte de práctica: …)…',
      introPlanLabel: 'Plan de Introducción y objetivos',
      introPlanPlaceholder: 'Ej. Indicar objetivo general, metas específicas y contexto de la práctica…',
      sequenceLabel: 'Secuencia de secciones del reporte',
      facetTitlePlaceholder: 'Nombre de la sección (ej. Desarrollo y actividades)…',
      facetNotePlaceholder: 'Nota: ¿qué procedimiento, tabla o evidencia va en esta sección?',
      conclusionPlanLabel: 'Plan de Conclusiones y recomendaciones',
      conclusionPlanPlaceholder: '¿Qué se comprobó respecto al objetivo y qué mejoras técnicas sugieres?',
      readerQuestionLabel: 'Recomendación técnica abierta',
      readerQuestionPlaceholder: 'Ej. Qué ajustes preventivos conviene aplicar en la siguiente jornada…',
    },
    stage6: {
      introPlaceholder:
        'Redacta los objetivos y el contexto técnico de la práctica (escribe @ para citar normas o fuentes)…',
      facetPlaceholder:
        'Documenta actividades, procedimientos o evidencias con precisión (escribe @ para citar)…',
      conclusionPlaceholder:
        'Sintetiza resultados frente a los objetivos planteados y formula recomendaciones técnicas…',
      addBlockBtnLabel: 'Añadir sección del reporte',
    },
    stage7: {
      listenBtnLabel: 'Escuchar reporte',
      listenEmptyNotice: 'Redacta al menos una sección en la Etapa VI para escucharla.',
      readyMessage: 'Reporte APA 7 listo para entregar.',
      exportDocxSuccess: 'Reporte Word APA 7 (.docx) generado desde .essai.',
      exportMdSuccess: 'Reporte descargado en Markdown (.md).',
      checks: {
        readAloudTitle: 'Lectura técnica y claridad verificadas',
        readAloudDesc: 'Verifiqué secuencia clara entre objetivos, procedimientos y evidencias.',
        spellingTitle: 'Ortografía, unidades y formato revisados',
        spellingDesc: 'Revisé tildes, símbolos, unidades de medida y numeración.',
        clearVoiceTitle: 'Resultados propios respaldados con evidencia',
        clearVoiceDesc: 'Los hallazgos se distinguen con claridad de las referencias técnicas.',
      },
    },
    diagnostics: {
      needQuestionTitle: 'Define el objetivo del reporte',
      needQuestionMsg: 'Todo reporte técnico parte de un propósito operativo claro y medible.',
      okQuestionMsg: 'Las secciones del reporte responden directamente al objetivo planteado.',
      addExampleTitle: 'Documenta actividades y evidencias',
      addExampleMsg: 'Incluye el procedimiento ejecutado y al menos una evidencia o dato medido.',
      addContrastTitle: 'Agrega respaldo técnico o normativo',
      addContrastMsg: 'Citar manuales, normas o estudios previos fortalece la validez del reporte.',
      reconnectMsg: 'Explica cómo esta referencia técnica se aplica al objetivo de la práctica.',
      longBlockMsg: 'Esta sección concentra más del 70% del reporte. Divide procedimientos y resultados.',
      onlyEncyclopediaMsg:
        'Sustenta el reporte con artículos técnicos, normas o manuales especializados además de enciclopedias.',
    },
  },

  documento_formato: {
    id: 'documento_formato',
    label: 'Documento con formato',
    untitledLabel: 'Documento sin título',
    stepperLabels: {
      1: 'Rúbrica y tema',
      2: 'Fuentes',
      3: 'Enfoque',
      4: 'Criterios',
      5: 'Secciones',
      6: 'Redacción',
      7: 'Entrega APA 7',
    },
    roles: {
      juicio_propio: {
        kind: 'juicio_propio',
        label: 'Planteamiento',
        shortLabel: 'Planteamiento',
        help: 'Idea rectora, enfoque principal o criterio central solicitado en la guía.',
      },
      ejemplo_ilustrativo: {
        kind: 'ejemplo_ilustrativo',
        label: 'Desarrollo',
        shortLabel: 'Desarrollo',
        help: 'Exposición, aplicación práctica o desglose de los puntos de la rúbrica.',
      },
      confrontacion_autores: {
        kind: 'confrontacion_autores',
        label: 'Evidencia',
        shortLabel: 'Evidencia',
        help: 'Datos, ejemplos o citas de respaldo que sustentan el apartado.',
      },
      digresion_reflexiva: {
        kind: 'digresion_reflexiva',
        label: 'Referencia',
        shortLabel: 'Referencia',
        help: 'Fuentes complementarias, normativas o anotaciones de apoyo.',
      },
    },
    stageHeaders: {
      1: {
        roman: 'I',
        stepCaption: 'Etapa I de 7',
        stageName: 'Rúbrica y tema principal',
        title: 'Configura tu documento desde la rúbrica o guía',
        subtitle: 'Sube el archivo de instrucciones del docente y define el tema y propósito de tu entrega.',
        why: 'Cargar la rúbrica desde el inicio alinea automáticamente secciones, extensión, tono y reglas APA 7.',
      },
      2: {
        roman: 'II',
        stepCaption: 'Etapa II de 7',
        stageName: 'Fuentes y evidencias requeridas',
        title: 'Reúne fuentes y evidencias según tu guía',
        subtitle: 'Busca literatura verificada y registra evidencias o datos de campo acordes a los criterios cargados.',
        why: 'Contar con fuentes y fichas organizadas facilita cumplir el mínimo bibliográfico exigido por la rúbrica.',
      },
      3: {
        roman: 'III',
        stepCaption: 'Etapa III de 7',
        stageName: 'Precisión de enfoque y directriz',
        title: 'Alinea el enfoque con los criterios de evaluación',
        subtitle: 'Ajusta el tema y formula la idea directriz que articulará todas las secciones solicitadas.',
        why: 'Una directriz clara garantiza que cada apartado responda exactamente a lo que evalúa la rúbrica.',
      },
      4: {
        roman: 'IV',
        stepCaption: 'Etapa IV de 7',
        stageName: 'Organización por criterios de rúbrica',
        title: 'Clasifica tus fichas según la estructura requerida',
        subtitle: 'Asigna cada ficha a los ejes del documento y verifica que cubras todos los criterios solicitados.',
        why: 'Distribuir tus evidencias antes de redactar evita omitir apartados obligatorios de la entrega.',
      },
      5: {
        roman: 'V',
        stepCaption: 'Etapa V de 7',
        stageName: 'Planeación de secciones personalizadas',
        title: 'Verifica y ordena las secciones del formato',
        subtitle: 'Elige la lógica de exposición y revisa la secuencia de apartados derivada de tu rúbrica.',
        why: 'Confirmar el esqueleto completo asegura cumplimiento total de extensión y estructura antes de escribir.',
      },
      6: {
        roman: 'VI',
        stepCaption: 'Etapa VI de 7',
        stageName: 'Redacción del documento',
        title: 'Redacta cada sección cumpliendo la guía',
        subtitle: 'Desarrolla los apartados definidos, inserta conectores y cita en APA 7 usando @.',
        why: 'Redactar sobre el esqueleto de la rúbrica mantiene tu voz propia dentro del formato exigido.',
      },
      7: {
        roman: 'VII',
        stepCaption: 'Etapa VII de 7',
        stageName: 'Revisión y entrega APA 7',
        title: 'Audita criterios y exporta tu documento',
        subtitle: 'Contrasta tu borrador contra la rúbrica y descarga la entrega final en Word (.docx) o PDF.',
        why: 'La verificación final confirma que extensión, apartados y referencias cumplen las instrucciones cargadas.',
      },
    },
    stage1: {
      starterTopics: [
        {
          topic: 'Análisis de caso por rúbrica',
          problem: 'Responder a los criterios de diagnóstico, sustento teórico y propuesta solicitados en la guía.',
        },
        {
          topic: 'Proyecto integrador académico',
          problem: 'Articular contexto, metodología aplicada, resultados y conclusiones conforme a la plantilla docente.',
        },
        {
          topic: 'Informe comparativo estructurado',
          problem: 'Contrastar dos enfoques o modelos siguiendo las secciones y extensión de la consigna.',
        },
        {
          topic: 'Protocolo o anteproyecto guiado',
          problem: 'Presentar planteamiento, objetivos, marco referencial y cronograma según la rúbrica.',
        },
      ],
      topicLabel: '1. Tema o proyecto del documento',
      topicPlaceholder: 'Ej. Proyecto integrador sobre eficiencia energética escolar…',
      problemLabel: 'Consigna o tema principal de la guía',
      problemPlaceholder: 'Ej. Desarrollar un análisis estructurado con marco referencial, estudio de caso y propuesta…',
      problemHelper: 'Resume el propósito central solicitado en la rúbrica o plantilla.',
      motivationLabel: '3. Alcance y notas particulares de entrega',
      motivationPlaceholder: 'Anota requisitos especiales del docente, público destinatario o formato esperado…',
      rubricPlaceholder:
        'Sube arriba tu archivo (.pdf, .docx, .txt, .md) o pega aquí la rúbrica completa para adaptar las secciones…',
    },
    stage2: {
      directTabLabel: 'Evidencias y registros',
      directCaptureLabel: 'Registrar evidencia / dato de campo',
      directEmptyDesc:
        'Busca una fuente académica a la izquierda o registra una evidencia directa para cubrir tu guía.',
      directBannerText:
        'Registros directos: observaciones, datos de campo, entrevistas o casos prácticos solicitados por tu guía.',
      directTitlePlaceholder: 'Ej. Evidencia del caso o registro de campo…',
      directContentPlaceholder: 'Describe la evidencia, dato o experiencia relevante para la entrega…',
    },
    stage3: {
      missingInitialLabel: 'Aún sin consigna definida',
      reflectionLabel: '1. ¿Qué criterios clave destacan tras revisar tus fuentes?',
      reflectionPlaceholder:
        'Ej. Las lecturas aportan definiciones precisas para cubrir el apartado teórico de la rúbrica…',
      refinedProblemLabel: 'Consigna o problema central definitivo',
      refinedProblemPlaceholder: 'Precisa el enfoque definitivo que responderá a la rúbrica…',
      postureLabel: 'Idea directriz del documento',
      posturePlaceholder: 'Resume la tesis o línea conductora que unifica todas las secciones…',
    },
    stage4: {
      heading: '¿Qué criterio cubre cada ficha?',
      subtitle: 'Asigna un rol a cada ficha para verificar que toda la estructura de tu guía tenga respaldo.',
      quickIdeaPlaceholder: 'Anota una idea, dato o evidencia para tus secciones…',
      mapTitle: 'Mapa de criterios y secciones',
      indexTitle: 'Índice de secciones',
      mapEmptyDesc:
        'Guarda fuentes en la Etapa II o agrega notas para visualizar cómo cubren los apartados de tu formato.',
      guideObsTitle: 'Observaciones de estructura',
    },
    stage5: {
      orderHeading: '1. Orden de exposición del documento',
      logicOptions: {
        deductivo: {
          title: 'Secuencia directa según rúbrica',
          desc: 'Presentas la directriz desde la introducción y despliegas cada apartado solicitado en orden.',
        },
        inductivo: {
          title: 'Progresivo / De evidencias a síntesis',
          desc: 'Construyes el análisis desde los datos o casos particulares hasta la conclusión integradora.',
        },
      },
      titlePlaceholder: 'Escribe el título formal de tu documento…',
      introPlanLabel: 'Plan de Introducción',
      introPlanPlaceholder: 'Ej. Presentar el propósito del trabajo, contexto y estructura de apartados…',
      sequenceLabel: 'Secuencia de apartados del documento',
      facetTitlePlaceholder: 'Nombre del apartado…',
      facetNotePlaceholder: 'Nota: ¿qué criterio de la rúbrica cubre este apartado?',
      conclusionPlanLabel: 'Plan de Conclusiones y cierre',
      conclusionPlanPlaceholder: '¿Qué síntesis responde integralmente a los criterios de la guía?',
      readerQuestionLabel: 'Proyección o cierre sugerido',
      readerQuestionPlaceholder: 'Ej. Implicaciones prácticas o recomendaciones derivadas del análisis…',
    },
    stage6: {
      introPlaceholder:
        'Redacta la introducción presentando el propósito y los apartados del documento (escribe @ para citar)…',
      facetPlaceholder:
        'Desarrolla este apartado cumpliendo los criterios de tu guía (escribe @ para citar)…',
      conclusionPlaceholder:
        'Sintetiza los hallazgos y cierra respondiendo a los objetivos establecidos en la rúbrica…',
      addBlockBtnLabel: 'Añadir apartado',
    },
    stage7: {
      listenBtnLabel: 'Escuchar documento',
      listenEmptyNotice: 'Redacta al menos un apartado en la Etapa VI para escucharlo.',
      readyMessage: 'Documento listo para entregar en formato APA 7.',
      exportDocxSuccess: 'Documento Word APA 7 (.docx) generado desde .essai.',
      exportMdSuccess: 'Documento descargado en Markdown (.md).',
      checks: {
        readAloudTitle: 'Lectura en voz alta y coherencia revisadas',
        readAloudDesc: 'Verifiqué claridad y cumplimiento de los apartados de la guía.',
        spellingTitle: 'Ortografía, puntuación y formato revisados',
        spellingDesc: 'Revisé tildes, redacción formal y citas APA 7.',
        clearVoiceTitle: 'Voz propia y rigor integrados',
        clearVoiceDesc: 'El análisis propio se distingue con claridad de las citas.',
      },
    },
    diagnostics: {
      needQuestionTitle: 'Define la consigna o tema principal',
      needQuestionMsg: 'Todo documento académico parte de un propósito claro o consigna definida.',
      okQuestionMsg: 'Todas las secciones se articulan alrededor de la consigna definida.',
      addExampleTitle: 'Incluye desarrollo o evidencia práctica',
      addExampleMsg: 'Agrega un apartado de desarrollo o evidencia para sustentar el documento.',
      addContrastTitle: 'Suma fuentes o evidencias de respaldo',
      addContrastMsg: 'Incorporar citas o contraste bibliográfico fortalece la entrega.',
      reconnectMsg: 'Conecta explícitamente esta referencia con el propósito principal del documento.',
      longBlockMsg: 'Este apartado concentra más del 70% del documento. Equilibra la extensión entre secciones.',
      onlyEncyclopediaMsg:
        'Complementa las enciclopedias con al menos un artículo arbitrado o fuente especializada.',
    },
  },
};

export function getDocumentProfile(docType?: DocumentKind | null): DocumentProfile {
  if (!docType || docType === 'ensayo') return DOCUMENT_PROFILES.ensayo;
  if (docType === 'tesis') return DOCUMENT_PROFILES.tesis;
  if (docType === 'tesina') return DOCUMENT_PROFILES.tesina;
  if (docType === 'reporte_apa7' || docType === 'investigacion') {
    return DOCUMENT_PROFILES.reporte_apa7;
  }
  return DOCUMENT_PROFILES.documento_formato;
}

const STANDALONE_SECTION_RX =
  /^(portada|car[aá]tula|resumen|abstract|introducci[oó]n|inicio|conclusi[oó]n|conclusiones|cierre|referencias|bibliograf[ií]a)/i;

/**
 * Resuelve los 4 roles de fichas/mapa para un `docType`.
 * En `documento_formato`, adapta dinámicamente los nombres si `advisorGuidelines.requiredSections`
 * aporta secciones específicas, conservando las claves internas legadas (`FacetKind`) para compatibilidad.
 */
export function resolveDocumentRoles(
  docType?: DocumentKind | null,
  guidelines?: AdvisorGuidelines
): Record<FacetKind, RoleMeta> {
  const profile = getDocumentProfile(docType);
  if (docType !== 'documento_formato' || !guidelines?.requiredSections?.length) {
    return profile.roles;
  }

  const bodySections = guidelines.requiredSections
    .map((s) => s.trim())
    .filter((s) => s.length >= 3 && !STANDALONE_SECTION_RX.test(s));

  if (bodySections.length === 0) {
    return profile.roles;
  }

  const order: FacetKind[] = [
    'juicio_propio',
    'ejemplo_ilustrativo',
    'confrontacion_autores',
    'digresion_reflexiva',
  ];

  const resolved: Record<FacetKind, RoleMeta> = {
    juicio_propio: { ...profile.roles.juicio_propio },
    ejemplo_ilustrativo: { ...profile.roles.ejemplo_ilustrativo },
    confrontacion_autores: { ...profile.roles.confrontacion_autores },
    digresion_reflexiva: { ...profile.roles.digresion_reflexiva },
  };

  order.forEach((kind, idx) => {
    const customLabel = bodySections[idx];
    if (customLabel) {
      const compact = customLabel.length > 26 ? `${customLabel.slice(0, 24)}…` : customLabel;
      resolved[kind] = {
        kind,
        label: compact,
        shortLabel: compact.split(/\s+/).slice(0, 2).join(' '),
        help: `Sección detectada en tu rúbrica: ${customLabel}.`,
      };
    }
  });

  return resolved;
}

export function getDocumentRoleList(
  docType?: DocumentKind | null,
  guidelines?: AdvisorGuidelines
): RoleMeta[] {
  const roles = resolveDocumentRoles(docType, guidelines);
  return [
    roles.juicio_propio,
    roles.ejemplo_ilustrativo,
    roles.confrontacion_autores,
    roles.digresion_reflexiva,
  ];
}
