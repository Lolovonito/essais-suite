import { getDocumentProfile } from '../config/documentProfiles.ts';
import { collectUsedSourceIds, countWords } from './apa.ts';
import { hasActiveManualDraft } from './editorTools.ts';
import type {
  DiagnosticItem,
  DiagnosticReport,
  EssayProject,
  MaturityLevel,
  StageId,
} from './types.ts';

export interface DiagnosticProvider {
  id: string;
  evaluate(project: EssayProject): DiagnosticItem[];
}

function estimateQuotedWords(text: string): number {
  const matches = text.match(/[«"“]([^»"”]{12,})[»"”]/g);
  if (!matches) return 0;
  return matches.reduce((acc, m) => acc + countWords(m), 0);
}

export function evaluateEssayDiagnostics(
  project: EssayProject,
  extraProviders: DiagnosticProvider[] = []
): DiagnosticReport {
  const items: DiagnosticItem[] = [];

  const isManualDraft = hasActiveManualDraft(project);
  const introWords = countWords(project.intro.content);
  const facetWordsList = project.facets.map((f) => countWords(f.content));
  const devWords = facetWordsList.reduce((a, b) => a + b, 0);
  const concWords = countWords(project.conclusion.content);
  const totalWords = isManualDraft
    ? countWords(project.manualDraft ?? '')
    : introWords + devWords + concWords;

  const fullProse = isManualDraft
    ? (project.manualDraft ?? '')
    : [
        project.intro.content,
        ...project.facets.map((f) => f.content),
        project.conclusion.content,
      ].join('\n');

  const quotedWords = Math.min(totalWords, estimateQuotedWords(fullProse));
  const ownVoicePercent =
    totalWords === 0
      ? 100
      : Math.max(0, Math.round(((totalWords - quotedWords) / totalWords) * 100));

  const usedSet = collectUsedSourceIds(project);
  const usedSourceIds = Array.from(usedSet);
  const unusedSourceIds = project.sources.filter((s) => !usedSet.has(s.id)).map((s) => s.id);

  const s1: MaturityLevel =
    project.etapa1.generalTopic.trim() && project.etapa1.initialProblem.trim().length >= 12
      ? 'solido'
      : project.etapa1.generalTopic.trim() || project.etapa1.initialProblem.trim()
        ? 'en_curso'
        : 'pendiente';

  const s2: MaturityLevel =
    project.sources.length >= 1 && project.cards.length >= 2
      ? 'solido'
      : project.sources.length > 0 || project.cards.length > 0
        ? 'en_curso'
        : 'pendiente';

  const s3: MaturityLevel =
    project.etapa3.refinedProblem.trim().length >= 12 &&
    project.etapa3.personalPosture.trim().length >= 12
      ? 'solido'
      : project.etapa3.refinedProblem.trim() || project.etapa3.personalPosture.trim()
        ? 'en_curso'
        : 'pendiente';

  const distinctGroups = new Set(project.cards.map((c) => c.group));
  const s4: MaturityLevel =
    project.cards.length >= 2 && distinctGroups.size >= 2
      ? 'solido'
      : project.cards.length > 0
        ? 'en_curso'
        : 'pendiente';

  const plannedFacets = project.facets.filter((f) => f.title.trim().length >= 4);
  const s5: MaturityLevel =
    plannedFacets.length >= 2 &&
    (project.intro.planHook.trim().length > 0 || project.conclusion.planSynthesis.trim().length > 0)
      ? 'solido'
      : plannedFacets.length >= 1
        ? 'en_curso'
        : 'pendiente';

  const writtenFacets = project.facets.filter((f) => countWords(f.content) >= 20);
  const s6: MaturityLevel = isManualDraft
    ? totalWords >= 90
      ? 'solido'
      : totalWords > 0
        ? 'en_curso'
        : 'pendiente'
    : introWords >= 25 && writtenFacets.length >= 2 && concWords >= 25
      ? 'solido'
      : totalWords > 0
        ? 'en_curso'
        : 'pendiente';

  const checksDone =
    Number(project.reviewChecks.readAloud) +
    Number(project.reviewChecks.spellingChecked) +
    Number(project.reviewChecks.clearVoice);
  const s7: MaturityLevel =
    s6 === 'solido' && checksDone >= 2 ? 'solido' : totalWords >= 40 ? 'en_curso' : 'pendiente';

  const stageMaturity: Record<StageId, MaturityLevel> = {
    1: s1,
    2: s2,
    3: s3,
    4: s4,
    5: s5,
    6: s6,
    7: s7,
  };

  const scoreMap: Record<MaturityLevel, number> = {
    pendiente: 0,
    en_curso: 0.5,
    solido: 1,
  };
  const readinessPercent = Math.round(
    (Object.values(stageMaturity).reduce((acc, m) => acc + scoreMap[m], 0) / 7) * 100
  );

  const docProfile = getDocumentProfile(project.meta.documentType);
  const diagCopy = docProfile.diagnostics;

  const activeQuestion =
    project.etapa3.refinedProblem.trim() || project.etapa1.initialProblem.trim();
  if (!activeQuestion) {
    items.push({
      id: 'need-question',
      severity: 'atencion',
      stage: 1,
      title: diagCopy.needQuestionTitle,
      message: diagCopy.needQuestionMsg,
    });
  } else {
    items.push({
      id: 'ok-question',
      severity: 'logro',
      stage: 3,
      title: 'Eje central definido',
      message: diagCopy.okQuestionMsg,
    });
  }

  if (totalWords >= 45 && ownVoicePercent < 68) {
    items.push({
      id: 'more-own-voice',
      severity: 'atencion',
      stage: 6,
      title: `Refuerza tu propia voz (${ownVoicePercent}%)`,
      message:
        'Hay demasiadas frases textuales entre comillas. Explica con tus palabras qué postura sostienes.',
    });
  } else if (totalWords >= 70) {
    items.push({
      id: 'good-voice',
      severity: 'logro',
      stage: 6,
      title: `Equilibrio sólido de voz propia (${ownVoicePercent}%)`,
      message: 'Tu postura personal se distingue con claridad frente a las fuentes citadas.',
    });
  }

  const hasExample =
    project.facets.some((f) => f.kind === 'ejemplo_ilustrativo' && countWords(f.content) >= 12) ||
    project.cards.some((c) => c.group === 'ejemplo_ilustrativo');
  if (devWords >= 50 && !hasExample) {
    items.push({
      id: 'add-example',
      severity: 'sugerencia',
      stage: 6,
      title: diagCopy.addExampleTitle,
      message: diagCopy.addExampleMsg,
    });
  }

  const hasContraste =
    project.cards.some((c) => c.stance === 'contraste') ||
    project.facets.some((f) => f.kind === 'confrontacion_autores');
  if (project.sources.length > 0 && !hasContraste) {
    items.push({
      id: 'add-contrast',
      severity: 'sugerencia',
      stage: 4,
      title: diagCopy.addContrastTitle,
      message: diagCopy.addContrastMsg,
    });
  }

  for (let i = 0; i < project.facets.length; i++) {
    const facet = project.facets[i];
    const w = facetWordsList[i];
    if (facet.kind === 'digresion_reflexiva' && w > 0 && !facet.reconnectsToTheme) {
      items.push({
        id: `dig-${facet.id}`,
        severity: 'atencion',
        stage: 6,
        blockId: facet.id,
        title: `Conecta «${facet.title}» con el eje central`,
        message: diagCopy.reconnectMsg,
      });
    }
    if (devWords >= 120 && project.facets.length >= 2 && w > devWords * 0.7) {
      items.push({
        id: `balance-${facet.id}`,
        severity: 'sugerencia',
        stage: 6,
        blockId: facet.id,
        title: `Apartado muy extenso: «${facet.title}»`,
        message: diagCopy.longBlockMsg,
      });
    }
  }

  if (concWords >= 20 && !project.conclusion.readerQuestion.trim()) {
    items.push({
      id: 'reader-opening',
      severity: 'sugerencia',
      stage: 6,
      title: 'Deja pensando a tu lector al final',
      message: 'Cierra con una pregunta o reflexión abierta para invitar a seguir conversando.',
    });
  }

  if (project.meta.useApaBibliography && unusedSourceIds.length > 0) {
    items.push({
      id: 'unused-src',
      severity: 'sugerencia',
      stage: 7,
      title: `${unusedSourceIds.length} lectura(s) guardada(s) sin citar`,
      message: 'En APA 7 solo aparecen en Referencias las lecturas que realmente mencionas en tu texto.',
    });
  }

  const missingLocator = project.cards.filter(
    (c) => c.kind === 'cita_textual' && !c.locator?.trim()
  );
  if (project.meta.useApaBibliography && missingLocator.length > 0) {
    items.push({
      id: 'missing-locator',
      severity: 'sugerencia',
      stage: 2,
      title: 'Falta página en una frase exacta',
      message: 'Cuando guardes una cita literal entre comillas, anota la página o párrafo (ej. p. 14).',
    });
  }

  const usedSources = project.sources.filter((s) => usedSet.has(s.id));
  if (
    project.meta.useApaBibliography &&
    usedSources.length > 0 &&
    usedSources.every((s) => s.sourceType === 'encyclopedia')
  ) {
    items.push({
      id: 'only-encyclopedia',
      severity: 'sugerencia',
      stage: 2,
      title: `Suma un artículo arbitrado a tu ${docProfile.label.toLowerCase()}`,
      message: diagCopy.onlyEncyclopediaMsg,
    });
  }

  for (const provider of extraProviders) {
    items.push(...provider.evaluate(project));
  }

  return {
    ownVoicePercent,
    readinessPercent,
    totalWords,
    quotedWords,
    usedSourceIds,
    unusedSourceIds,
    stageMaturity,
    items,
  };
}
