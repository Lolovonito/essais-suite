import type { AuditBlock, ClicheCategory, ClicheMatch } from './types.ts';

interface ClicheRule {
  phrase: string;
  pattern: string;
  category: ClicheCategory;
  replacement: string;
  suggestion: string;
}

const CLICHE_RULES: ClicheRule[] = [
  {
    phrase: 'en el panorama actual',
    pattern: 'en el panorama actual',
    category: 'apertura',
    replacement: 'hoy',
    suggestion: 'Sustituye por «hoy» o nombra el contexto concreto de tu tema.',
  },
  {
    phrase: 'en la era digital actual',
    pattern: 'en la era digital actual',
    category: 'apertura',
    replacement: 'actualmente',
    suggestion: 'Evita aperturas genéricas; describe el hecho cotidiano directamente.',
  },
  {
    phrase: 'a lo largo de la historia',
    pattern: 'a lo largo de la historia',
    category: 'apertura',
    replacement: 'desde hace décadas',
    suggestion: 'Precisa el periodo o caso concreto en lugar de una frase vaga.',
  },
  {
    phrase: 'es crucial destacar',
    pattern: 'es crucial destacar(?: que)?',
    category: 'enfasis',
    replacement: '',
    suggestion: 'Elimina el preámbulo y afirma tu idea directamente.',
  },
  {
    phrase: 'cabe resaltar',
    pattern: 'cabe resaltar(?: que)?',
    category: 'enfasis',
    replacement: '',
    suggestion: 'Suprime la muletilla y ve directo al punto.',
  },
  {
    phrase: 'es importante señalar',
    pattern: 'es importante senalar(?: que)?',
    category: 'enfasis',
    replacement: '',
    suggestion: 'Comunica directamente por qué importa en lugar de anunciarlo.',
  },
  {
    phrase: 'es menester señalar',
    pattern: 'es menester senalar(?: que)?',
    category: 'enfasis',
    replacement: '',
    suggestion: 'Cambia el tono acartonado por tu propia voz natural.',
  },
  {
    phrase: 'resulta imperativo',
    pattern: 'resulta imperativo',
    category: 'enfasis',
    replacement: 'conviene',
    suggestion: 'Usa un verbo sencillo como «conviene» o «necesitamos».',
  },
  {
    phrase: 'desempeña un papel fundamental',
    pattern: 'desempena un papel fundamental',
    category: 'enfasis',
    replacement: 'influye directamente',
    suggestion: 'Explica qué hace exactamente en lugar de usar esta muletilla.',
  },
  {
    phrase: 'un tapiz complejo',
    pattern: 'un tapiz complejo',
    category: 'metafora',
    replacement: 'una red de factores',
    suggestion: 'Evita metáforas traducidas de IA; usa palabras claras.',
  },
  {
    phrase: 'un arma de doble filo',
    pattern: 'un arma de doble filo',
    category: 'metafora',
    replacement: 'una herramienta con ventajas y riesgos',
    suggestion: 'Nombra los beneficios y riesgos reales en vez de un lugar común.',
  },
  {
    phrase: 'sin lugar a dudas',
    pattern: 'sin lugar a dudas',
    category: 'enfasis',
    replacement: 'claramente',
    suggestion: 'Un ensayo dialoga e invita a pensar; evita afirmaciones absolutas vacías.',
  },
  {
    phrase: 'en última instancia',
    pattern: 'en ultima instancia',
    category: 'cierre',
    replacement: 'al final',
    suggestion: 'Reemplaza por «al final» o «en el fondo».',
  },
  {
    phrase: 'a modo de conclusión',
    pattern: 'a modo de conclusion',
    category: 'cierre',
    replacement: 'para cerrar',
    suggestion: 'Usa un cierre propio menos formulista.',
  },
  {
    phrase: 'profundizar en las complejidades',
    pattern: 'profundizar en las complejidades',
    category: 'metafora',
    replacement: 'examinar a fondo',
    suggestion: 'Prefiere verbos concretos como «analizar» o «examinar».',
  },
];

function stripAccentsLowerWithMap(input: string): { normalized: string; indexMap: number[] } {
  let normalized = '';
  const indexMap: number[] = [];

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (let j = 0; j < base.length; j++) {
      normalized += base[j];
      indexMap.push(i);
    }
  }

  return { normalized, indexMap };
}

export function detectAiCliches(blocks: AuditBlock[]): ClicheMatch[] {
  const matches: ClicheMatch[] = [];

  for (const block of blocks) {
    if (!block.content.trim()) continue;
    const { normalized, indexMap } = stripAccentsLowerWithMap(block.content);

    for (const rule of CLICHE_RULES) {
      const rx = new RegExp(`(?<![a-z0-9])${rule.pattern}(?![a-z0-9])`, 'g');
      let m: RegExpExecArray | null;
      while ((m = rx.exec(normalized)) !== null) {
        const startOrig = indexMap[m.index] ?? m.index;
        const endNorm = m.index + m[0].length - 1;
        const endOrig = (indexMap[endNorm] ?? endNorm) + 1;
        const matchedText = block.content.slice(startOrig, endOrig);

        matches.push({
          id: `cliche-${block.blockId}-${startOrig}-${rule.phrase}`,
          phrase: rule.phrase,
          matchedText,
          index: startOrig,
          blockId: block.blockId,
          blockLabel: block.blockLabel,
          suggestion: rule.suggestion,
          replacement: rule.replacement,
          category: rule.category,
        });
      }
    }
  }

  return matches.sort((a, b) => a.index - b.index);
}
