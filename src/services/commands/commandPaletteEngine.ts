import { getDocumentProfile } from '../../config/documentProfiles.ts';
import {
  getVisibleStageIds,
  getWorkflowStageNavLabel,
  normalizeWorkflowMode,
} from '../../config/workflowMode.ts';
import type {
  AuroraTheme,
  EssayProject,
  MaturityLevel,
  StageId,
} from '../../core/types.ts';

export type CommandGroupId =
  | 'Navegación rápida'
  | 'Acciones de estudio'
  | 'Acciones globales'
  | 'Biblioteca de documentos';

export type CommandIconKey =
  | 'roman'
  | 'home'
  | 'globe'
  | 'compass'
  | 'layers'
  | 'book'
  | 'crown'
  | 'settings'
  | 'info'
  | 'at'
  | 'reader'
  | 'bib'
  | 'voice'
  | 'orphan'
  | 'focus'
  | 'docx'
  | 'pdf'
  | 'plus'
  | 'upload'
  | 'theme'
  | 'workflow'
  | 'doc';

export interface CommandDescriptor {
  id: string;
  group: CommandGroupId;
  label: string;
  meta?: string;
  keywords: string[];
  iconKey: CommandIconKey;
  roman?: string;
  stageId?: StageId;
  projectId?: string;
}

export interface CommandCatalogContext {
  viewMode: 'hub' | 'studio';
  activeProject: EssayProject | null;
  projects: EssayProject[];
  stageMaturity?: Record<StageId, MaturityLevel>;
  theme: AuroraTheme;
  focusWriteMode?: boolean;
}

const STAGE_ROMANS: Record<StageId, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
};

const MATURITY_LABEL: Record<MaturityLevel, string> = {
  solido: 'Completa',
  en_curso: 'En curso',
  pendiente: 'Pendiente',
};

export function normalizeCommandSearchText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Puntúa coincidencias fuzzy insensibles a tildes entre la consulta y un comando:
 * prioridad a prefijo exacto > subcadena en etiqueta > tokens múltiples > subsecuencia ordenada.
 */
export function fuzzyScoreCommand(
  rawQuery: string,
  item: Pick<CommandDescriptor, 'label' | 'group' | 'meta' | 'keywords'>
): number {
  const q = normalizeCommandSearchText(rawQuery);
  if (!q) return 1;

  const label = normalizeCommandSearchText(item.label);
  const group = normalizeCommandSearchText(item.group);
  const meta = normalizeCommandSearchText(item.meta ?? '');
  const keywords = item.keywords.map(normalizeCommandSearchText).join(' ');
  const haystack = `${label} ${keywords} ${group} ${meta}`.trim();

  if (label === q) return 1000;
  if (label.startsWith(q)) return 850 - Math.min(100, label.length - q.length);
  if (label.includes(q)) return 700 - Math.min(100, label.indexOf(q));
  if (keywords.includes(q)) return 620;
  if (haystack.includes(q)) return 520;

  // Multi-word token match (every query token appears somewhere in haystack)
  const tokens = q.split(' ').filter(Boolean);
  if (tokens.length > 1 && tokens.every((tok) => haystack.includes(tok))) {
    const labelHits = tokens.filter((tok) => label.includes(tok)).length;
    return 450 + labelHits * 35;
  }

  // Ordered fuzzy subsequence match across label or keywords (e.g. "expw" -> "exportar a word")
  const checkSubsequence = (target: string): number => {
    let qi = 0;
    let consecutive = 0;
    let bonus = 0;
    for (let ti = 0; ti < target.length && qi < q.length; ti++) {
      if (target[ti] === q[qi]) {
        qi += 1;
        consecutive += 1;
        bonus += consecutive * 6;
        if (ti === 0 || target[ti - 1] === ' ') bonus += 15;
      } else {
        consecutive = 0;
      }
    }
    return qi === q.length ? 200 + Math.min(200, bonus) : 0;
  };

  const labelSub = checkSubsequence(label);
  if (labelSub > 0) return labelSub;

  const kwSub = checkSubsequence(keywords);
  if (kwSub > 0) return Math.round(kwSub * 0.85);

  return 0;
}

/**
 * Construye el catálogo completo de comandos contextuales para la paleta `Ctrl + K`.
 * Respeta `workflowMode` (`guided` vs `fast`) y expone acciones de estudio únicamente
 * cuando hay un proyecto abierto / disponible.
 */
export function buildCommandCatalog(ctx: CommandCatalogContext): CommandDescriptor[] {
  const targetProject = ctx.activeProject ?? ctx.projects[0] ?? null;
  const workflowMode = normalizeWorkflowMode(targetProject?.workflowMode);
  const list: CommandDescriptor[] = [];

  // 1) Navegación rápida: etapas visibles del proyecto activo + salas principales del vestíbulo
  if (targetProject) {
    const visibleStages = getVisibleStageIds(workflowMode);
    const docProfile = getDocumentProfile(targetProject.meta.documentType);

    for (const stageId of visibleStages) {
      const roman = STAGE_ROMANS[stageId];
      const label =
        workflowMode === 'fast'
          ? stageId === 2
            ? 'Fuentes y referencias (II)'
            : stageId === 6
              ? 'Editor de redacción (VI)'
              : 'Revisión y entrega APA 7 (VII)'
          : docProfile.stageHeaders[stageId]?.stageName ??
            getWorkflowStageNavLabel(stageId, targetProject.meta.documentType, workflowMode);
      const mat = ctx.stageMaturity?.[stageId];

      list.push({
        id: `stage-${stageId}`,
        group: 'Navegación rápida',
        label: `Etapa ${roman}: ${label}`,
        meta: mat ? MATURITY_LABEL[mat] : `Etapa ${roman}`,
        keywords: [
          `etapa ${stageId}`,
          `etapa ${roman.toLowerCase()}`,
          label,
          getWorkflowStageNavLabel(stageId, targetProject.meta.documentType, workflowMode),
          stageId === 2 ? 'fuentes bibtex ris' : '',
          stageId === 6 ? 'editor escribir redactar prosa' : '',
          stageId === 7 ? 'revisar entrega apa exportar' : '',
        ].filter(Boolean),
        iconKey: 'roman',
        roman,
        stageId,
        projectId: targetProject.id,
      });
    }
  }

  list.push(
    {
      id: 'nav-inicio',
      group: 'Navegación rápida',
      label: 'Ir a Mesa de trabajo',
      meta: ctx.viewMode === 'hub' ? 'Vestíbulo' : 'Inicio',
      keywords: ['mesa', 'inicio', 'vestibulo', 'hub', 'escritorio', 'home'],
      iconKey: 'home',
    },
    {
      id: 'nav-explorar',
      group: 'Navegación rápida',
      label: 'Explorar biblioteca pública',
      meta: 'Comunidad',
      keywords: ['explorar', 'biblioteca', 'publica', 'comunidad', 'documentos'],
      iconKey: 'globe',
    },
    {
      id: 'nav-ejemplos',
      group: 'Navegación rápida',
      label: 'Ver ejemplos y plantillas',
      meta: 'Referencia',
      keywords: ['ejemplos', 'plantillas', 'muestra', 'clonar'],
      iconKey: 'layers',
    },
    {
      id: 'nav-ajustes',
      group: 'Navegación rápida',
      label: 'Perfil institucional y ambiente',
      meta: 'Perfil',
      keywords: ['perfil', 'ajustes', 'portada', 'institucional', 'escudo', 'matricula', 'configuracion'],
      iconKey: 'settings',
    },
    {
      id: 'nav-planes',
      group: 'Navegación rápida',
      label: 'Planes y licencias',
      meta: 'Pro',
      keywords: ['planes', 'licencias', 'pro', 'premium', 'suscripcion', 'demo'],
      iconKey: 'crown',
    },
    {
      id: 'nav-curiosidad',
      group: 'Navegación rápida',
      label: 'Ideas para tu ensayo',
      meta: 'Temas',
      keywords: ['ideas', 'curiosidad', 'temas', 'inspiracion'],
      iconKey: 'compass',
    },
    {
      id: 'nav-guia',
      group: 'Navegación rápida',
      label: 'Guía del ensayista',
      meta: 'Referencia',
      keywords: ['guia', 'ayuda', 'manual', 'apa'],
      iconKey: 'book',
    }
  );

  // 2) Acciones de estudio (contextuales al proyecto abierto)
  if (targetProject) {
    list.push(
      {
        id: 'studio-insert-cite',
        group: 'Acciones de estudio',
        label: 'Insertar cita @',
        meta: 'Editor VI',
        keywords: ['insertar', 'cita', '@', 'apa', 'referencia', 'autor', 'parentetica', 'narrativa'],
        iconKey: 'at',
      },
      {
        id: 'studio-open-reader',
        group: 'Acciones de estudio',
        label: 'Abrir visor de fuentes',
        meta: `${targetProject.sources.length} fuente(s)`,
        keywords: ['abrir', 'visor', 'fuentes', 'lectura', 'pdf', 'subrayar', 'fichas'],
        iconKey: 'reader',
      },
      {
        id: 'studio-import-bib',
        group: 'Acciones de estudio',
        label: 'Importar .bib / .ris',
        meta: 'Zotero / Mendeley',
        keywords: ['importar', 'bib', 'bibtex', 'ris', 'zotero', 'mendeley', 'referencias'],
        iconKey: 'bib',
      },
      {
        id: 'studio-voice-audit',
        group: 'Acciones de estudio',
        label: 'Ejecutar auditor de voz propia y clichés',
        meta: 'Etapa VII',
        keywords: ['auditor', 'voz propia', 'cliches', 'muletillas', 'originalidad', 'plagio', 'ritmo'],
        iconKey: 'voice',
      },
      {
        id: 'studio-orphan-citations',
        group: 'Acciones de estudio',
        label: 'Verificar citas huérfanas',
        meta: 'APA 7',
        keywords: ['verificar', 'citas', 'huerfanas', 'bibliografia', 'apa', 'sin referencia'],
        iconKey: 'orphan',
      },
      {
        id: 'studio-toggle-focus',
        group: 'Acciones de estudio',
        label: ctx.focusWriteMode
          ? 'Desactivar Modo Enfoque'
          : 'Alternar Modo Enfoque',
        meta: 'Editor VI',
        keywords: ['enfoque', 'focus', 'sin distracciones', 'pantalla', 'editor'],
        iconKey: 'focus',
      },
      {
        id: 'studio-export-docx',
        group: 'Acciones de estudio',
        label: 'Exportar a Word (.docx APA 7)',
        meta: '.docx',
        keywords: ['exportar', 'word', 'docx', 'descargar', 'apa', 'portada'],
        iconKey: 'docx',
      },
      {
        id: 'studio-export-pdf',
        group: 'Acciones de estudio',
        label: 'Exportar PDF',
        meta: 'PDF APA 7',
        keywords: ['exportar', 'pdf', 'imprimir', 'descargar', 'apa', 'portada'],
        iconKey: 'pdf',
      }
    );
  }

  // 3) Acciones globales
  list.push(
    {
      id: 'global-new-work',
      group: 'Acciones globales',
      label: 'Nuevo trabajo',
      meta: 'Crear',
      keywords: ['nuevo', 'trabajo', 'crear', 'ensayo', 'tesis', 'tesina', 'reporte'],
      iconKey: 'plus',
    },
    {
      id: 'global-upload-doc',
      group: 'Acciones globales',
      label: 'Subir documento',
      meta: '.docx / .pdf',
      keywords: ['subir', 'documento', 'importar', 'archivo', 'corregir', 'revisar'],
      iconKey: 'upload',
    },
    {
      id: 'global-toggle-theme',
      group: 'Acciones globales',
      label:
        ctx.theme === 'nocturno'
          ? 'Cambiar tema a modo claro'
          : 'Cambiar tema a modo oscuro',
      meta: ctx.theme === 'nocturno' ? 'Claro' : 'Oscuro',
      keywords: ['cambiar', 'tema', 'claro', 'oscuro', 'nocturno', 'dark', 'light', 'ambiente'],
      iconKey: 'theme',
    }
  );

  if (targetProject) {
    list.push({
      id: 'global-toggle-workflow',
      group: 'Acciones globales',
      label:
        workflowMode === 'fast'
          ? 'Alternar a Modo Guiado (7 etapas)'
          : 'Alternar a Modo Rápido (3 vistas)',
      meta: workflowMode === 'fast' ? 'Actualmente Rápido' : 'Actualmente Guiado',
      keywords: ['alternar', 'modo', 'rapido', 'guiado', 'flujo', 'directo', 'etapas', 'fast', 'guided'],
      iconKey: 'workflow',
    });
  }

  // 4) Biblioteca de documentos recientes
  for (const proj of ctx.projects.slice(0, 6)) {
    const profile = getDocumentProfile(proj.meta.documentType);
    list.push({
      id: `proj-${proj.id}`,
      group: 'Biblioteca de documentos',
      label: proj.meta.title.trim() || profile.untitledLabel,
      meta: proj.workflowMode === 'fast' ? `${profile.label} · Rápido` : profile.label,
      keywords: [proj.meta.title, profile.label, proj.meta.documentType ?? 'ensayo', 'abrir documento'],
      iconKey: 'doc',
      projectId: proj.id,
    });
  }

  return list;
}

export function filterCommands(
  catalog: CommandDescriptor[],
  query: string
): CommandDescriptor[] {
  if (!query.trim()) return catalog;
  return catalog
    .map((item, idx) => ({ item, score: fuzzyScoreCommand(query, item), idx }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((entry) => entry.item);
}
