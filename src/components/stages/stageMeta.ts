import type { FacetKind, StageId } from '../../core/types.ts';

export const STARTER_TOPICS = [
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
];

export const GROUP_META: Array<{ kind: FacetKind; label: string; help: string }> = [
  {
    kind: 'juicio_propio',
    label: 'Mi opinión',
    help: 'Lo que tú piensas y tus razones propias.',
  },
  {
    kind: 'ejemplo_ilustrativo',
    label: 'Ejemplo real',
    help: 'Una historia o caso cotidiano que hace clara tu postura.',
  },
  {
    kind: 'confrontacion_autores',
    label: 'Lo que leí',
    help: 'Datos o ideas de un autor para respaldar o contrastar tu postura.',
  },
  {
    kind: 'digresion_reflexiva',
    label: 'Dato curioso',
    help: 'Una idea lateral interesante que luego reconectas con tu tema.',
  },
];

export const STAGE_HEADERS: Record<
  StageId,
  { roman: string; stepCaption: string; stageName: string; title: string; subtitle: string; why: string }
> = {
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
    why: 'En Lengua y Comunicación III reconsiderar el tema demuestra aprendizaje real: tu postura madura tras revisar evidencias.',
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
};
