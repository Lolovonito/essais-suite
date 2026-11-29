import { collectUsedSourceIds, countWords } from './apa';
import { DiagnosticItem, DiagnosticReport, EssayProject, MaturityLevel, StageId } from './types';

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

  const introWords = countWords(project.intro.content);
  const devWords = project.facets.reduce((acc, f) => acc + countWords(f.content), 0);
  const concWords = countWords(project.conclusion.content);
  const totalWords = introWords + devWords + concWords;

  const fullProse = [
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

  // Madurez progresiva para cada una de las 7 etapas (Lengua y Comunicación III)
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
  const s6: MaturityLevel =
    introWords >= 25 && writtenFacets.length >= 2 && concWords >= 25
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

  // Consejos amigables y claros para jóvenes
  const activeQuestion =
    project.etapa3.refinedProblem.trim() || project.etapa1.initialProblem.trim();
  if (!activeQuestion) {
    items.push({
      id: 'need-question',
      severity: 'atencion',
      stage: 1,
      title: 'Elige una pregunta interesante',
      message: 'Un buen ensayo nace de una duda que invita a pensar, no solo de un tema suelto.',
    });
  } else {
    items.push({
      id: 'ok-question',
      severity: 'logro',
      stage: 3,
      title: '¡Tu pregunta central está lista!',
      message: 'Todas las partes de tu ensayo se conectarán alrededor de esta idea.',
    });
  }

  if (totalWords >= 45 && ownVoicePercent < 68) {
    items.push({
      id: 'more-own-voice',
      severity: 'atencion',
      stage: 6,
      title: `Queremos escuchar más tu voz (${ownVoicePercent}%)`,
      message:
        'Hay muchas frases copiadas entre comillas. Explica con tus propias palabras qué opinas tú.',
    });
  } else if (totalWords >= 70) {
    items.push({
      id: 'good-voice',
      severity: 'logro',
      stage: 6,
      title: `¡Se nota tu propia voz! (${ownVoicePercent}%)`,
      message: 'Equilibras muy bien tus ideas propias con las lecturas que investigaste.',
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
      title: 'Agrega un ejemplo de la vida real',
      message: 'Una historia corta o caso cotidiano hace que quien te lee entienda tu postura al instante.',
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
      title: 'Piensa en otro punto de vista',
      message: 'Incluir qué diría alguien que opina distinto vuelve mucho más fuerte tu ensayo.',
    });
  }

  for (const facet of project.facets) {
    if (facet.kind === 'digresion_reflexiva' && countWords(facet.content) > 0 && !facet.reconnectsToTheme) {
      items.push({
        id: `dig-${facet.id}`,
        severity: 'atencion',
        stage: 6,
        blockId: facet.id,
        title: `Conecta «${facet.title}» de vuelta al tema`,
        message: 'Recuerda explicar al final cómo ese dato curioso responde a tu pregunta principal.',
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

  for (const provider of extraProviders) {
    items.push(...provider.evaluate(project));
  }

  return {
    ownVoicePercent,
    totalWords,
    quotedWords,
    usedSourceIds,
    unusedSourceIds,
    stageMaturity,
    items,
  };
}
