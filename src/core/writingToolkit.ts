import type { StudioIconKey } from './sampleProject.ts';

export interface ConnectorGroup {
  id: string;
  label: string;
  iconKey: StudioIconKey;
  items: string[];
}

export interface EncartaGuideSection {
  heading: string;
  body: string;
  items?: string[];
}

export interface EncartaGuideCard {
  id: string;
  iconKey: StudioIconKey;
  title: string;
  subtitle: string;
  summary: string;
  bullets: string[];
  lead: string;
  sections: EncartaGuideSection[];
  takeaway: string;
}

export const CONNECTOR_GROUPS: ConnectorGroup[] = [
  {
    id: 'inicio',
    label: 'Para arrancar mi idea',
    iconKey: 'rocket',
    items: [
      'Para empezar, vale la pena preguntarnos…',
      'A primera vista podría parecer que…',
      'En nuestra vida diaria solemos pensar que…',
    ],
  },
  {
    id: 'opinion',
    label: 'Para dar mi postura',
    iconKey: 'quote',
    items: [
      'Desde mi punto de vista,',
      'Considero que lo más importante aquí es…',
      'Por esta razón, sostengo que…',
    ],
  },
  {
    id: 'ejemplo',
    label: 'Para ilustrar con un caso',
    iconKey: 'sparkles',
    items: [
      'Esto se entiende mejor con un ejemplo cotidiano:',
      'Un caso muy claro ocurre cuando…',
      'Pensemos por un momento en lo que pasa si…',
    ],
  },
  {
    id: 'dialogo',
    label: 'Para dialogar o mostrar otro ángulo',
    iconKey: 'scale',
    items: [
      'Sin embargo, también hay que tomar en cuenta que…',
      'Por otro lado, algunas personas opinan que…',
      'Aunque es cierto que…, no podemos olvidar que…',
    ],
  },
  {
    id: 'cierre',
    label: 'Para concluir y dejar pensando',
    iconKey: 'flag',
    items: [
      'Al mirar todas estas piezas juntas, queda claro que…',
      'En conclusión, más que una respuesta cerrada…',
      'Quizá la pregunta que deberíamos hacernos ahora es:',
    ],
  },
];

export const ENCARTA_GUIDE_CARDS: EncartaGuideCard[] = [
  {
    id: 'montaigne',
    iconKey: 'feather',
    subtitle: 'Etimología e historia',
    title: '¿Por qué se llama «Essais»?',
    summary:
      'Del latín exagium («pesar en balanza») al francés essayer («probar»), el nombre rinde homenaje al libro con el que Michel de Montaigne inauguró el ensayo moderno en 1580.',
    bullets: [
      'Ensayar significa tantear una idea, pesar razones y pensar con voz propia.',
      'No es un resumen ni un manual rígido: es una exploración argumentada y personal.',
    ],
    lead:
      'La palabra «ensayo» guarda en su propia raíz la actitud de quien investiga y escribe sin fingir certezas absolutas: probar una idea contra la realidad, sopesar argumentos y compartir un criterio propio.',
    sections: [
      {
        heading: 'De la balanza latina al francés antiguo',
        body:
          'Su origen está en el latín tardío exagium, que designaba el acto de pesar algo con precisión en una balanza (y también la prueba de pureza de un metal). Con los siglos pasó al francés antiguo como essai y al verbo essayer: probar, tantear, examinar o intentar.',
        items: [
          'Latín tardío exagium: acto de pesar y comprobar el valor real de una cosa.',
          'Francés antiguo essayer: poner a prueba una hipótesis o experiencia sin dogmatismo.',
          'Español «ensayo»: escrito en prosa donde el autor analiza un tema desde su criterio informado.',
        ],
      },
      {
        heading: 'Michel de Montaigne y 1580 en Burdeos',
        body:
          'En 1580, el escritor y magistrado francés Michel de Montaigne publicó en Burdeos los dos primeros libros de sus Essais. Retirado en la torre de su biblioteca, escribió sobre la amistad, la educación, el miedo o la costumbre mezclando lecturas clásicas con su experiencia cotidiana. No pretendía agotar cada asunto, sino «ensayar su juicio».',
      },
      {
        heading: 'De Francis Bacon a la tradición hispanoamericana',
        body:
          'Poco después, en 1597, el filósofo inglés Francis Bacon adoptó el nombre en sus Essays con un estilo más breve, analítico y sentencioso. En nuestra lengua, el género alcanzó una enorme riqueza gracias a figuras que unieron rigor intelectual con belleza literaria.',
        items: [
          'Alfonso Reyes definió al ensayo como «el centauro de los géneros», mitad reflexión rigurosa y mitad creación literaria.',
          'Octavio Paz lo convirtió en una herramienta para pensar la historia, la poesía y la identidad cultural.',
          'Rosario Castellanos demostró su fuerza crítica para cuestionar la vida social y abrir nuevas miradas.',
        ],
      },
      {
        heading: 'En qué se diferencia de un resumen o un informe técnico',
        body:
          'Un resumen se limita a condensar lo que dijo otro autor y un informe técnico expone datos de forma impersonal. El ensayo, en cambio, parte de una pregunta abierta, dialoga con fuentes verificables y defiende una lectura propia con claridad y responsabilidad.',
      },
    ],
    takeaway:
      'Escribir un ensayo no consiste en sonar solemne ni en acumular citas: consiste en pesar tus razones frente a la evidencia y sostener una mirada propia bien fundamentada.',
  },
  {
    id: 'seven-steps',
    iconKey: 'compass',
    subtitle: 'Método paso a paso',
    title: 'Las 7 etapas progresivas',
    summary:
      'Dividir el ensayo en siete pasos concretos transforma un trabajo intimidante en decisiones claras: primero investigas y ordenas; solo al final redactas y das formato APA 7.',
    bullets: [
      'Cada etapa entrega un insumo útil para la siguiente sin perder el hilo.',
      'Evitas el bloqueo de la hoja en blanco al separar pensar, estructurar y pulir.',
    ],
    lead:
      'El bloqueo frente a la pantalla casi siempre ocurre cuando intentamos investigar, decidir qué opinamos, redactar con elegancia y revisar normas APA al mismo tiempo. Las 7 etapas separan cada tarea en su momento justo.',
    sections: [
      {
        heading: 'I. Tema y II. Fuentes: explorar antes de concluir',
        body:
          'Antes de defender una postura conviene acotar qué te intriga y contrastarlo con fuentes reales.',
        items: [
          'Etapa I — Tema: delimitas un asunto concreto, eliges la modalidad del ensayo y formulas una pregunta viva que invite a investigar.',
          'Etapa II — Fuentes: buscas lecturas confiables, extraes ideas clave en fichas (paráfrasis, citas breves o notas propias) y guardas sus metadatos bibliográficos.',
        ],
      },
      {
        heading: 'III. Postura, IV. Mapa y V. Plan: construir la arquitectura',
        body:
          'Con la información sobre la mesa llega el momento de pensar con orden y decidir cómo convencerás a tu lector.',
        items: [
          'Etapa III — Reconsiderar postura: revisas si tu hipótesis inicial cambió tras leer las fuentes y redactas una tesis clara y defendible.',
          'Etapa IV — Mapa lógico: conectas visualmente opiniones, ejemplos, respaldos documentales y preguntas abiertas para ver huecos o repeticiones.',
          'Etapa V — Plan de escritura: ordenas los bloques de introducción, desarrollo, contraargumento y cierre con los apoyos que usarás en cada párrafo.',
        ],
      },
      {
        heading: 'VI. Prosa y VII. Revisión en APA 7: dar forma final',
        body:
          'Cuando el esqueleto ya es sólido, escribir fluye mucho mejor y la corrección final deja de ser caótica.',
        items: [
          'Etapa VI — Prosa: redactas párrafo a párrafo integrando tus fichas, citas con @, conectores y, si hace falta, tablas o diagramas.',
          'Etapa VII — Revisión y APA 7: auditas la proporción de voz propia, escuchas tu texto en voz alta, revisas las referencias y exportas el manuscrito final.',
        ],
      },
      {
        heading: 'Por qué este orden vence a la hoja en blanco',
        body:
          'Cuando llegas a redactar en la Etapa VI ya sabes qué quieres demostrar, con qué fuentes cuentas y qué idea va en cada apartado. Así concentras tu energía en la claridad y el estilo en lugar de improvisar sobre la marcha.',
      },
    ],
    takeaway:
      'No te saltes el mapa ni el plan: dedicar quince minutos a ordenar tus argumentos ahorra horas de borrar y reescribir párrafos desarticulados.',
  },
  {
    id: 'own-voice',
    iconKey: 'sparkles',
    subtitle: 'Honestidad académica',
    title: 'Tu voz vale más que copiar y pegar',
    summary:
      'Citar a un autor sirve para dialogar con él o respaldar un dato, nunca para rellenar páginas. Aprende a distinguir paráfrasis genuina, cita corta y cita en bloque.',
    bullets: [
      'Tu análisis debe ocupar la mayor parte del ensayo; las citas solo lo acompañan.',
      'El auditor local revisa tu texto sin salir de tu equipo para cuidar tu autoría.',
    ],
    lead:
      'Un buen ensayo se reconoce porque la voz del estudiante lleva el timón del texto. Las fuentes aportan pruebas, conceptos o puntos de contraste, pero eres tú quien interpreta por qué importan.',
    sections: [
      {
        heading: 'Paráfrasis genuina vs. cambio cosmético de palabras',
        body:
          'Parafrasear no es sustituir tres sinónimos manteniendo la misma estructura de la oración original (eso sigue siendo plagio por mosaico). Una paráfrasis auténtica requiere comprender la idea, cerrar la fuente por un momento, explicarla con tu propia sintaxis y dar crédito al autor.',
        items: [
          'Menciona siempre el apellido y el año incluso al parafrasear.',
          'Después de parafrasear, añade al menos una oración tuya que conecte esa idea con tu tesis.',
        ],
      },
      {
        heading: 'Cita textual corta y cita en bloque (APA 7)',
        body:
          'Reserva la cita literal para definiciones exactas, frases memorables o datos cuya redacción original sea indispensable conservar.',
        items: [
          'Cita textual corta (menos de 40 palabras): se integra dentro de tu párrafo entre comillas dobles, con autor, año y número de página si existe.',
          'Cita en bloque (40 palabras o más): va en párrafo aparte, sin comillas, con sangría izquierda de 0.5 pulgadas (1.27 cm) en todo el bloque e interlineado doble.',
        ],
      },
      {
        heading: 'Regla de voz propia predominante y uso del auditor local',
        body:
          'Como referencia práctica, al menos el 75 % a 85 % de tu ensayo debería corresponder a tu propia redacción y análisis, manteniendo las citas textuales por debajo del 15 %–20 %. El auditor integrado en Essais analiza tu borrador localmente para señalar exceso de citas literales, muletillas mecánicas o párrafos sin desarrollo propio.',
      },
    ],
    takeaway:
      'Nunca termines un párrafo con una cita suelta: abre con tu idea, apóyala con la fuente y cierra explicando con tu voz qué demuestra para tu argumento.',
  },
  {
    id: 'apa7',
    iconKey: 'graduation',
    subtitle: 'Formato académico',
    title: 'Normas APA 7 sin dolor de cabeza',
    summary:
      'Conoce las reglas esenciales de la 7.ª edición: hoja Carta, márgenes de 1 pulgada, Times New Roman 12 pt, interlineado doble, citas en texto, sangría francesa, figuras y tablas.',
    bullets: [
      'Aprende cuándo usar cita narrativa, cita parentética y la abreviatura et al.',
      'Essais aplica automáticamente la maquetación APA 7 al exportar a PDF o Word.',
    ],
    lead:
      'Las normas APA 7 existen para que cualquier lector pueda seguir tus argumentos sin distracciones y verificar exactamente de dónde salió cada dato o referencia.',
    sections: [
      {
        heading: 'Formato de página y tipografía',
        body:
          'La presentación académica estándar en APA 7 mantiene proporciones uniformes en todo el documento para facilitar la lectura y las anotaciones docentes.',
        items: [
          'Tamaño de papel: Carta (8.5 × 11 pulgadas / 21.59 × 27.94 cm) con márgenes de 1 pulgada (2.54 cm) en los cuatro lados.',
          'Tipografía legible: Times New Roman a 12 pt (también se admiten fuentes sobrias como Georgia 11 pt o Calibri 11 pt; Essais genera la entrega clásica en Times New Roman 12 pt).',
          'Interlineado doble en todo el manuscrito, alineación a la izquierda (sin justificado forzado) y número de página en la esquina superior derecha.',
          'Sangría de primera línea de 0.5 pulgadas (1.27 cm) en cada párrafo del cuerpo; en la lista de Referencias se usa sangría francesa de 0.5 pulgadas.',
        ],
      },
      {
        heading: 'Citas narrativas, parentéticas y regla de et al.',
        body:
          'En APA 7 la cita en el texto siempre enlaza con una entrada completa en la sección final de Referencias, ordenada alfabéticamente por apellido.',
        items: [
          'Cita narrativa (el autor forma parte de tu oración): Granic et al. (2014) señalan que el juego cooperativo fortalece la autorregulación.',
          'Cita parentética (autor y año al final de la idea): El juego cooperativo fortalece la autorregulación emocional (Granic et al., 2014, p. 72).',
          'Regla de et al.: cuando una fuente tiene 3 o más autores, se escribe el primer apellido seguido de «et al.» desde la primera mención.',
          'Dos autores: se nombran ambos cada vez; usa «y» en cita narrativa y «&» dentro de paréntesis (o «y» de forma consistente si tu plantel lo solicita en español).',
        ],
      },
      {
        heading: 'Tablas y figuras numeradas',
        body:
          'Las tablas comparativas, gráficas o diagramas no son adornos: deben comentarse en el texto y seguir una rotulación consistente.',
        items: [
          'Número en negrita arriba del elemento: «Tabla 1» o «Figura 1» en orden secuencial.',
          'Título breve y descriptivo en cursiva en la línea siguiente.',
          'Debajo del elemento, añade «Nota.» en cursiva cuando necesites aclarar abreviaturas o indicar la fuente de los datos o elaboración propia.',
        ],
      },
    ],
    takeaway:
      'Regla de oro de APA 7: toda fuente citada dentro del ensayo debe aparecer en Referencias, y toda referencia final debe haber sido citada al menos una vez en el texto.',
  },
  {
    id: 'app-features',
    iconKey: 'cpu',
    subtitle: 'Recorrido por la herramienta',
    title: '¿Qué puedes hacer en Essais?',
    summary:
      'Essais reúne investigación en acceso abierto, mapa lógico, redacción guiada, diagramas, lectura en voz alta y exportación APA 7 exacta en un mismo espacio de estudio.',
    bullets: [
      'Formato portable .essai, hasta 2 ensayos locales sin cuenta y hasta 10 en la nube con Google.',
      'Buscador OpenAlex/Crossref, compresión de imágenes y exportación 1:1 a PDF y Word (.docx).',
    ],
    lead:
      'En lugar de repartir tu trabajo entre diez pestañas del navegador, un bloc de notas y un procesador de textos desconfigurado, Essais integra todo el ciclo del ensayo en un solo flujo.',
    sections: [
      {
        heading: 'Tus archivos .essai, cuota local y sincronización en la nube',
        body:
          'Cada ensayo se guarda en el formato estándar .essai (un archivo limpio y portable que puedes respaldar o abrir en otro dispositivo cuando quieras).',
        items: [
          'Sin iniciar sesión: puedes crear y guardar hasta 2 ensayos directamente en tu navegador, además de exportar e importar archivos .essai en cualquier momento.',
          'Con cuenta de Google: amplías tu espacio hasta 10 ensayos sincronizados automáticamente en la nube para continuar desde casa o la escuela.',
          'Compresión automática de imágenes: al adjuntar fotografías o figuras a tu manuscrito, Essais optimiza su peso para mantener tus proyectos ágiles y livianos.',
        ],
      },
      {
        heading: 'Investigación académica y lector integrado',
        body:
          'Desde la Etapa II puedes consultar artículos y libros de acceso abierto sin salir de la aplicación.',
        items: [
          'Buscador académico en tiempo real conectado a OpenAlex y Crossref con metadatos bibliográficos listos para APA 7.',
          'Lector integrado para abrir artículos en acceso abierto, extraer fragmentos limpios y convertirlos en fichas de paráfrasis o cita textual con un clic.',
          'Mapa lógico y fichas vinculadas: visualiza cómo se conectan tus argumentos, ejemplos y fuentes antes de redactar.',
        ],
      },
      {
        heading: 'Redacción asistida, recursos visuales y exportación 1:1',
        body:
          'Durante la escritura y revisión cuentas con utilidades pensadas para cuidar tanto el fondo como la forma.',
        items: [
          'Inserción rápida de citas escribiendo @, banco de conectores lógicos, diagramas estructurados (Mermaid) y tablas con formato APA 7.',
          'Lectura en voz alta integrada para escuchar el ritmo de tus párrafos y auditor local de voz propia para detectar excesos de cita textual.',
          'Exportación 1:1 a PDF (impresión limpia) y a Word (.docx) respetando hoja Carta, Times New Roman 12 pt, interlineado doble, sangrías y referencias.',
        ],
      },
    ],
    takeaway:
      'Haz copias periódicas en formato .essai o inicia sesión con Google para conservar tus fuentes, mapas, tablas y borradores listos en cualquier equipo.',
  },
  {
    id: 'info-sources',
    iconKey: 'book',
    subtitle: 'Criterio documental',
    title: 'Fuentes primarias, secundarias y terciarias',
    summary:
      'No toda información encontrada en internet tiene el mismo peso. Aprende a distinguir los tres niveles de fuentes y a verificar si un documento merece entrar a tu ensayo.',
    bullets: [
      'Combina evidencia primaria con análisis secundarios confiables.',
      'Usa las fuentes terciarias solo como punto de partida para ubicarte en el tema.',
    ],
    lead:
      'La solidez de un ensayo depende directamente de la calidad de las fuentes que respaldan sus argumentos. Reconocer a qué distancia está un documento de los hechos te ayuda a elegir mejor.',
    sections: [
      {
        heading: 'Fuentes primarias: evidencia directa',
        body:
          'Son documentos o datos originales producidos de primera mano, sin intermediarios que los reinterpreten.',
        items: [
          'Artículos científicos con experimentos, encuestas o mediciones originales.',
          'Obras literarias, películas, discursos, entrevistas, cartas, diarios o fotografías históricas.',
          'Leyes, constituciones, censos oficiales y bases de datos estadísticas (como INEGI, OMS o UNESCO).',
        ],
      },
      {
        heading: 'Fuentes secundarias: análisis e interpretación',
        body:
          'Estudian, comentan, comparan o sintetizan fuentes primarias para construir explicaciones más amplias.',
        items: [
          'Revisiones sistemáticas de literatura y metaanálisis en revistas académicas.',
          'Libros especializados, biografías críticas y ensayos publicados por editoriales universitarias.',
          'Reseñas académicas o artículos de divulgación rigurosa que citan estudios verificables.',
        ],
      },
      {
        heading: 'Fuentes terciarias: brújula inicial',
        body:
          'Reúnen y organizan conocimiento ya resumido en fuentes primarias y secundarias. Sirven para entender vocabulario básico y encontrar autores clave, pero rara vez deben ser tu respaldo principal.',
        items: [
          'Enciclopedias generales (como Wikipedia o Britannica), diccionarios y glosarios.',
          'Manuales escolares generales, cronologías, directorios e índices bibliográficos.',
          'Buena práctica: usa la bibliografía al pie de una enciclopedia para saltar hacia las fuentes primarias y secundarias reales.',
        ],
      },
      {
        heading: 'Cuatro filtros rápidos de confiabilidad',
        body:
          'Antes de guardar una lectura en tu biblioteca del ensayo, comprueba cuatro señales mínimas.',
        items: [
          'Autoría identificable: ¿se sabe quién escribe y qué respaldo institucional o trayectoria tiene?',
          'Respaldo editorial o DOI: ¿pertenece a una revista arbitrada, universidad, editorial reconocida u organismo oficial?',
          'Vigencia: ¿la fecha de publicación es adecuada para el tema (crucial en ciencia, salud y tecnología)?',
          'Evidencia trazable: ¿muestra datos, metodología y referencias, o solo afirmaciones sin sustento?',
        ],
      },
    ],
    takeaway:
      'Empieza por una fuente terciaria si necesitas ubicarte, pero construye los argumentos centrales de tu ensayo sobre fuentes primarias y secundarias verificables.',
  },
  {
    id: 'thesis-arguments',
    iconKey: 'scale',
    subtitle: 'Lógica argumentativa',
    title: 'Tesis, argumentos y contraargumentos',
    summary:
      'Un ensayo convence cuando pasa de un tema amplio a una pregunta concreta, sostiene una tesis defendible en párrafos bien armados y responde con honestidad a otras posturas.',
    bullets: [
      'Una buena tesis puede debatirse con razones: no es un dato obvio ni un simple gusto.',
      'Responder a un contraargumento fortalece tu credibilidad en lugar de debilitarla.',
    ],
    lead:
      'Tener mucha información sobre un tema todavía no produce un ensayo. Lo que da columna vertebral al texto es una postura clara, sostenida con argumentos ordenados y puesta a prueba frente a objeciones reales.',
    sections: [
      {
        heading: 'Del tema general a la pregunta viva y la tesis',
        body:
          'Un tema amplio («las redes sociales») es demasiado vago para escribir bien. Acótalo hasta formular una pregunta específica y responde con una afirmación que requiera demostrarse.',
        items: [
          'Tema amplio: «Uso de celulares en la escuela» (todavía no dice qué postura defenderás).',
          'Pregunta viva: «¿Prohibir por completo el celular mejora el aprendizaje o desperdicia una herramienta útil?»',
          'Tesis defendible: «Regular el uso del celular por momentos pedagógicos resulta más eficaz que su prohibición total, porque reduce distracciones sin renunciar a la alfabetización digital».',
        ],
      },
      {
        heading: 'Anatomía de un párrafo argumentativo sólido',
        body:
          'Cada párrafo del desarrollo conviene centrarlo en una sola razón principal desplegada en tres movimientos claros.',
        items: [
          '1. Idea central: una primera oración que anuncia qué argumento vas a defender.',
          '2. Evidencia o ejemplo: un dato, estudio parafraseado, cita breve o caso concreto que respalde esa afirmación.',
          '3. Análisis propio: tu explicación de cómo esa evidencia confirma tu tesis y conecta con el siguiente paso.',
        ],
      },
      {
        heading: 'El valor estratégico del contraargumento',
        body:
          'Ignorar a quienes piensan distinto hace que el ensayo parezca ingenuo o parcial. Dedicar un párrafo a exponer con justicia la mejor objeción contraria —y responderla con evidencia o matices— demuestra dominio del tema.',
        items: [
          'Presenta la objeción sin ridiculizarla («Quienes defienden la prohibición total señalan con razón que…»).',
          'Responde mostrando límites, condiciones o soluciones más completas («Sin embargo, los estudios muestran que…»).',
        ],
      },
    ],
    takeaway:
      'Pon a prueba tu tesis con una pregunta simple: ¿alguien informado podría sostener razonablemente lo contrario? Si la respuesta es sí, tienes una tesis real.',
  },
  {
    id: 'revision-voice',
    iconKey: 'quote',
    subtitle: 'Pulido final',
    title: 'Revisión, estilo y lectura en voz alta',
    summary:
      'El primer borrador sirve para sacar las ideas; la revisión convierte ese borrador en un ensayo claro, fluido y listo para entregarse sin tropiezos de redacción.',
    bullets: [
      'Leer en voz alta detecta oraciones interminables y repeticiones que la vista suele pasar por alto.',
      'Usa conectores con propósito y revisa una lista breve antes de exportar a PDF o Word.',
    ],
    lead:
      'Escribir bien casi siempre es reescribir con calma. Cuando terminas tu borrador conviene tomar distancia unos minutos y revisar el texto como si fueras un lector que lo abre por primera vez.',
    sections: [
      {
        heading: 'Por qué funciona la lectura en voz alta',
        body:
          'Al leer en silencio, el cerebro completa palabras faltantes y perdona frases enredadas porque ya sabe lo que quería decir. Al escuchar el texto —leyéndolo tú mismo o usando la lectura en voz alta integrada en Essais— los tropiezos saltan de inmediato.',
        items: [
          'Si te quedas sin aire antes de llegar al punto, divide esa oración larga en dos frases más claras.',
          'Si repites la misma palabra tres veces en un párrafo, sustitúyela o reorganiza la frase para ganar precisión.',
          'Comprueba que cada párrafo suene natural, directo y libre de rodeos innecesarios.',
        ],
      },
      {
        heading: 'Conectores lógicos sin abuso de muletillas',
        body:
          'Los conectores indican la relación exacta entre dos ideas (causa, contraste, ejemplo o conclusión). Úsalos para guiar al lector, no como adorno al inicio de todas las oraciones.',
        items: [
          'Contraste: «sin embargo», «no obstante», «por el contrario», «aunque».',
          'Causa y consecuencia: «debido a que», «por consiguiente», «de ahí que».',
          'Ejemplificación y síntesis: «en concreto», «un caso ilustrativo es», «en conjunto».',
        ],
      },
      {
        heading: 'Lista final antes de exportar tu manuscrito',
        body:
          'Antes de descargar tu PDF o archivo Word (.docx) desde la Etapa VII, dedica cinco minutos a esta comprobación rápida.',
        items: [
          'Coherencia: ¿el título, la tesis de la introducción y la conclusión responden a la misma pregunta?',
          'Voz propia y citas: ¿todas las ideas ajenas tienen cita en texto y su entrada completa en Referencias?',
          'Ortografía y puntuación: revisa acentos, mayúsculas en nombres propios, comas antes de conectores y concordancia de género y número.',
          'Presentación APA 7: confirma tus datos de portada, la numeración de tablas o figuras y la vista previa de páginas.',
        ],
      },
    ],
    takeaway:
      'Escucha tu ensayo completo una vez antes de exportarlo: si suena claro, ordenado y con ritmo natural al oído, estará listo para entregarse.',
  },
];

export function insertAtCursor(
  text: string,
  snippet: string,
  selStart?: number | null,
  selEnd?: number | null
): { nextText: string; nextCursor: number } {
  const start =
    selStart !== undefined && selStart !== null
      ? Math.max(0, Math.min(selStart, text.length))
      : text.length;
  const end =
    selEnd !== undefined && selEnd !== null
      ? Math.max(start, Math.min(selEnd, text.length))
      : start;

  const before = text.slice(0, start);
  const after = text.slice(end);
  const needsLeadSpace = before.length > 0 && !/[\s\n(«"“]$/.test(before);
  const needsTrailSpace = after.length > 0 && !/^[\s\n.,;:!?»"”)]/.test(after);

  const inserted = `${needsLeadSpace ? ' ' : ''}${snippet}${needsTrailSpace ? ' ' : ''}`;
  const nextText = `${before}${inserted}${after}`;
  return {
    nextText,
    nextCursor: before.length + inserted.length,
  };
}

/**
 * Inserts a citation snippet at the cursor, cleanly stripping an active `@`
 * trigger character immediately preceding the cursor so `@Granic (2014)` never occurs.
 */
export function insertCitationReplacingTrigger(
  text: string,
  snippet: string,
  selStart?: number | null,
  selEnd?: number | null,
  atIndex?: number | null
): { nextText: string; nextCursor: number } {
  if (atIndex !== undefined && atIndex !== null && text[atIndex] === '@') {
    const end = Math.max(atIndex + 1, selEnd ?? atIndex + 1);
    return insertAtCursor(text, snippet, atIndex, Math.min(end, text.length));
  }
  const start =
    selStart !== undefined && selStart !== null
      ? Math.max(0, Math.min(selStart, text.length))
      : text.length;
  if (start > 0 && text[start - 1] === '@') {
    return insertAtCursor(text, snippet, start - 1, Math.max(start, selEnd ?? start));
  }
  return insertAtCursor(text, snippet, selStart, selEnd);
}
