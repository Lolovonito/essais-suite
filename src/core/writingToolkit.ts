export interface ConnectorGroup {
  id: string;
  label: string;
  emoji: string;
  items: string[];
}

export interface EncartaGuideCard {
  id: string;
  emoji: string;
  title: string;
  badge: string;
  summary: string;
  bullets: string[];
}

export const CONNECTOR_GROUPS: ConnectorGroup[] = [
  {
    id: 'inicio',
    label: 'Para arrancar mi idea',
    emoji: '🚀',
    items: [
      'Para empezar, vale la pena preguntarnos...',
      'A primera vista podría parecer que...',
      'En nuestra vida diaria solemos pensar que...',
    ],
  },
  {
    id: 'opinion',
    label: 'Para dar mi postura',
    emoji: '💭',
    items: [
      'Desde mi punto de vista,',
      'Considero que lo más importante aquí es...',
      'Por esta razón, sostengo que...',
    ],
  },
  {
    id: 'ejemplo',
    label: 'Para ilustrar con un caso',
    emoji: '🌟',
    items: [
      'Esto se entiende mejor con un ejemplo cotidiano:',
      'Un caso muy claro ocurre cuando...',
      'Pensemos por un momento en lo que pasa si...',
    ],
  },
  {
    id: 'dialogo',
    label: 'Para dialogar o mostrar otro ángulo',
    emoji: '⚖️',
    items: [
      'Sin embargo, también hay que tomar en cuenta que...',
      'Por otro lado, algunas personas opinan que...',
      'Aunque es cierto que..., no podemos olvidar que...',
    ],
  },
  {
    id: 'cierre',
    label: 'Para concluir y dejar pensando',
    emoji: '🏁',
    items: [
      'Al mirar todas estas piezas juntas, queda claro que...',
      'En conclusión, más que una respuesta cerrada...',
      'Quizá la pregunta que deberíamos hacernos ahora es:',
    ],
  },
];

export const ENCARTA_GUIDE_CARDS: EncartaGuideCard[] = [
  {
    id: 'montaigne',
    emoji: '🪶',
    badge: 'Origen del nombre',
    title: '¿Por qué se llama «Essais»?',
    summary:
      'En 1580, Michel de Montaigne publicó un libro llamado Essais («Ensayos»). En francés antiguo, essayer significa probar, pesar, explorar y atreverse a pensar por uno mismo.',
    bullets: [
      'Un ensayo no busca sonar como un robot ni copiar definiciones de diccionario.',
      'Es una conversación inteligente donde mezclas lo que investigaste con tu propia mirada.',
    ],
  },
  {
    id: 'seven-steps',
    emoji: '🧭',
    badge: 'Lengua y Comunicación III',
    title: 'Las 7 etapas progresivas',
    summary:
      'En lugar de mirar una hoja en blanco gigante, avanzas por 7 pasos claros: Tema → Fuentes → Reconsiderar → Organizar → Planear → Escribir → Revisar y APA.',
    bullets: [
      'Primero investigas y entiendes el tema; después ordenas tus ideas en un mapa visual.',
      'Solo al final te concentras en pulir la redacción y descargar tu hoja APA 7.',
    ],
  },
  {
    id: 'own-voice',
    emoji: '✨',
    badge: 'Regla de oro',
    title: 'Tu voz vale más que copiar y pegar',
    summary:
      'Citar a un autor sirve para conversar con él o respaldar una idea, nunca para llenar páginas con texto ajeno.',
    bullets: [
      'Prefiere explicar lo que entendiste «con tus propias palabras» (paráfrasis).',
      'Usa el medidor de «Tu propia voz» para comprobar que tú conduces el ensayo.',
    ],
  },
  {
    id: 'apa7',
    emoji: '🎓',
    badge: 'Sin complicaciones',
    title: 'Normas APA 7 sin dolor de cabeza',
    summary:
      'Cada lectura que guardas desde el buscador ya trae sus datos limpios. Tú solo eliges dónde mencionarla y Essais arma las citas y la bibliografía.',
    bullets: [
      'Cita narrativa: Granic et al. (2014) explican que...',
      'Cita al final: (Granic et al., 2014, p. 72).',
    ],
  },
];

export function insertAtCursor(
  text: string,
  snippet: string,
  selStart?: number | null,
  selEnd?: number | null
): { nextText: string; nextCursor: number } {
  const start = selStart !== undefined && selStart !== null ? Math.max(0, Math.min(selStart, text.length)) : text.length;
  const end = selEnd !== undefined && selEnd !== null ? Math.max(start, Math.min(selEnd, text.length)) : start;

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
