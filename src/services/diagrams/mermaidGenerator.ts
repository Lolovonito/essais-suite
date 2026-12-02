import { formatShortSourceBadge } from '../../core/apa.ts';
import type { EssayProject, FacetKind } from '../../core/types.ts';

export type EssayDiagramVariant = 'mapa' | 'flujo';

export function sanitizeMermaidLabel(raw: string, maxLen = 46): string {
  const clean = raw
    .replace(/[\r\n]+/g, ' ')
    .replace(/["'`[\]{}()<>|;#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'Sin texto';
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

const KIND_CLASS: Record<FacetKind, string> = {
  juicio_propio: 'opinion',
  ejemplo_ilustrativo: 'ejemplo',
  confrontacion_autores: 'fuente',
  digresion_reflexiva: 'curiosidad',
};

const KIND_PREFIX: Record<FacetKind, string> = {
  juicio_propio: 'Opinión',
  ejemplo_ilustrativo: 'Ejemplo',
  confrontacion_autores: 'Lectura',
  digresion_reflexiva: 'Curiosidad',
};

export function generateEssayMermaid(
  project: EssayProject,
  variant: EssayDiagramVariant = 'mapa'
): string {
  const question = sanitizeMermaidLabel(
    project.etapa3.refinedProblem || project.etapa1.initialProblem || 'Pregunta central del ensayo',
    54
  );
  const posture = sanitizeMermaidLabel(
    project.etapa3.personalPosture || project.intro.planHook || 'Postura personal en construcción',
    52
  );
  const conclusionText = sanitizeMermaidLabel(
    project.conclusion.planSynthesis || 'Síntesis y apertura crítica al lector',
    52
  );

  const sourceMap = new Map(project.sources.map((s) => [s.id, s]));
  const cardMap = new Map(project.cards.map((c) => [c.id, c]));

  const lines: string[] = [
    variant === 'flujo' ? 'flowchart LR' : 'flowchart TD',
    `  Q["Pregunta eje: ${question}"]:::eje`,
    `  T["Postura: ${posture}"]:::tesis`,
  ];

  if (project.meta.logic === 'deductivo' || variant === 'mapa') {
    lines.push('  Q --> T');
  }

  let prevId = project.meta.logic === 'deductivo' ? 'T' : 'Q';

  project.facets.forEach((facet, idx) => {
    const nodeId = `F${idx + 1}`;
    const roleLabel = KIND_PREFIX[facet.kind];
    const titleLabel = sanitizeMermaidLabel(facet.title || `Idea ${idx + 1}`, 42);
    const cls = KIND_CLASS[facet.kind];
    lines.push(`  ${nodeId}["${roleLabel}: ${titleLabel}"]:::${cls}`);

    if (variant === 'flujo') {
      lines.push(`  ${prevId} --> ${nodeId}`);
      prevId = nodeId;
    } else {
      lines.push(`  T --> ${nodeId}`);
    }

    const linkedSourceIds = new Set<string>(facet.citedSourceIds);
    facet.linkedCardIds.forEach((cid) => {
      const card = cardMap.get(cid);
      if (card?.sourceId) linkedSourceIds.add(card.sourceId);
    });

    let srcCount = 0;
    linkedSourceIds.forEach((sid) => {
      const src = sourceMap.get(sid);
      if (!src || srcCount >= 2) return;
      srcCount += 1;
      const srcNodeId = `S${idx + 1}_${srcCount}`;
      const badge = sanitizeMermaidLabel(formatShortSourceBadge(src), 32);
      lines.push(`  ${srcNodeId}["Fuente: ${badge}"]:::fuenteRef`);
      lines.push(`  ${nodeId} -.-> ${srcNodeId}`);
    });
  });

  lines.push(`  C["Cierre: ${conclusionText}"]:::cierre`);
  if (variant === 'flujo') {
    if (project.meta.logic === 'inductivo') {
      lines.push(`  ${prevId} --> T`);
      lines.push('  T --> C');
    } else {
      lines.push(`  ${prevId} --> C`);
    }
  } else {
    if (project.facets.length > 0) {
      lines.push(`  F${project.facets.length} --> C`);
    } else {
      lines.push('  T --> C');
    }
  }

  lines.push(
    '  classDef eje fill:#e6f2f4,stroke:#0f5c6e,color:#18232b,stroke-width:2px',
    '  classDef tesis fill:#0f5c6e,stroke:#0b4756,color:#ffffff,stroke-width:1.5px',
    '  classDef opinion fill:#edf4f6,stroke:#0f5c6e,color:#18232b',
    '  classDef ejemplo fill:#ebf5f0,stroke:#1e7a53,color:#18232b',
    '  classDef fuente fill:#edf2f9,stroke:#2a4b7c,color:#18232b',
    '  classDef curiosidad fill:#fbf3e6,stroke:#a65e0b,color:#18232b',
    '  classDef fuenteRef fill:#ffffff,stroke:#536572,stroke-dasharray:4 3,color:#18232b',
    '  classDef cierre fill:#ebf5f0,stroke:#1e7a53,color:#18232b,stroke-width:1.5px'
  );

  return lines.join('\n');
}

export function generateComparisonTableFromProject(project: EssayProject): {
  headers: string[];
  rows: string[][];
} {
  const headers = ['Fuente o faceta', 'Rol en el ensayo', 'Idea o evidencia clave'];
  const sourceMap = new Map(project.sources.map((s) => [s.id, s]));
  const rows: string[][] = [];

  for (const facet of project.facets) {
    const firstSourceId = facet.citedSourceIds[0];
    const src = firstSourceId ? sourceMap.get(firstSourceId) : undefined;
    const sourceCol = src ? formatShortSourceBadge(src) : facet.title || 'Elaboración propia';
    const roleCol = KIND_PREFIX[facet.kind];
    const keyCol =
      facet.planNote.trim() ||
      facet.content.trim().slice(0, 95) ||
      'Desarrollar evidencia en Etapa VI';
    rows.push([sourceCol, roleCol, keyCol]);
  }

  if (rows.length === 0) {
    rows.push(['Fuente 1', 'Respaldo', 'Argumento principal']);
    rows.push(['Fuente 2', 'Contraste', 'Matiz o contraejemplo']);
  }

  return { headers, rows };
}
