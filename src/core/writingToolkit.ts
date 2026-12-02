import type { StudioIconKey } from './sampleProject.ts';

export interface ConnectorGroup {
  id: string;
  label: string;
  iconKey: StudioIconKey;
  items: string[];
}

export interface EncartaGuideCard {
  id: string;
  iconKey: StudioIconKey;
  title: string;
  subtitle: string;
  summary: string;
  bullets: string[];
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
    subtitle: 'Origen del nombre',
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
    iconKey: 'compass',
    subtitle: 'Lengua y Comunicación III',
    title: 'Las 7 etapas progresivas',
    summary:
      'En lugar de mirar una hoja en blanco gigante, avanzas por 7 pasos ordenados: Tema, Fuentes, Reconsiderar, Organizar, Planear, Escribir y Revisar en APA.',
    bullets: [
      'Primero investigas y entiendes el tema; después ordenas tus ideas en un mapa visual.',
      'Solo al final te concentras en pulir la redacción y descargar tu hoja APA 7.',
    ],
  },
  {
    id: 'own-voice',
    iconKey: 'sparkles',
    subtitle: 'Regla de oro',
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
    iconKey: 'graduation',
    subtitle: 'Sin complicaciones',
    title: 'Normas APA 7 sin dolor de cabeza',
    summary:
      'Cada lectura que guardas desde el buscador ya trae sus datos limpios. Tú solo eliges dónde mencionarla y Essais arma las citas y la bibliografía.',
    bullets: [
      'Cita narrativa: Granic et al. (2014) explican que…',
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
