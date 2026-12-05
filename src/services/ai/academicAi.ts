import { countWords } from '../../core/apa.ts';
import type {
  AdvisorFeedbackItem,
  AdvisorGuidelines,
  EssayProject,
} from '../../core/types.ts';
import { extractAuditBlocks, runVoiceAudit } from '../auditor/voiceAuditor.ts';
import {
  AiClientError,
  chatCompletion,
  type ChatCompletionOptions,
  isAiConfigured,
} from './aiClient.ts';

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : raw).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function parseAdvisorGuidelinesLocally(rawInstructions: string): AdvisorGuidelines {
  const text = rawInstructions.trim();
  const lower = text.toLowerCase();

  let wordCountTarget: number | null = null;
  const wordMatch = text.match(/(\d{3,5})\s*(?:palabras|words)/i);
  if (wordMatch) {
    wordCountTarget = Number(wordMatch[1]);
  } else {
    const pagesMatch = text.match(/(\d{1,2})\s*(?:cuartillas|páginas|paginas|hojas)/i);
    if (pagesMatch) {
      wordCountTarget = Number(pagesMatch[1]) * 300;
    }
  }

  const sectionDict: Array<[RegExp, string]> = [
    [/portada|carátula|caratula/i, 'Portada institucional'],
    [/resumen|abstract/i, 'Resumen / Abstract'],
    [/introducci[oó]n|inicio/i, 'Introducción'],
    [/planteamiento|problema|justificaci[oó]n/i, 'Planteamiento del problema'],
    [/objetivos?/i, 'Objetivos'],
    [/marco te[oó]rico|antecedentes|estado del arte/i, 'Marco teórico'],
    [/metodolog[ií]a|m[eé]todo/i, 'Metodología'],
    [/desarrollo|actividades|procedimiento|argument|an[aá]lisis/i, 'Desarrollo y análisis'],
    [/evidencias?|resultados?|hallazgos?/i, 'Resultados y evidencias'],
    [/discusi[oó]n/i, 'Discusión'],
    [/contraargumento|r[eé]plica/i, 'Contraargumento y refutación'],
    [/conclusi[oó]n|conclusiones|cierre/i, 'Conclusiones'],
    [/referencias|bibliograf[ií]a/i, 'Referencias bibliográficas'],
  ];

  const requiredSections = sectionDict
    .filter(([rx]) => rx.test(text))
    .map(([, label]) => label);
  if (requiredSections.length === 0) {
    requiredSections.push('Introducción', 'Desarrollo argumental', 'Conclusión', 'Referencias');
  }

  let tone = 'Académico claro y argumentativo';
  if (/cr[ií]tico|debate|postura/i.test(lower)) tone = 'Crítico y argumentativo en voz propia';
  else if (/objetivo|impersonal|tercera persona/i.test(lower)) tone = 'Formal, objetivo en tercera persona';
  else if (/reflexivo|ensay[ií]stico/i.test(lower)) tone = 'Reflexivo y ensayístico fundamentado';

  let citationRules = 'Citas en texto y referencias en formato APA 7.';
  if (/mla/i.test(lower)) citationRules = 'Citas y obras citadas según estilo MLA.';
  else if (/chicago/i.test(lower)) citationRules = 'Citas y notas según estilo Chicago.';
  else if (/ieee/i.test(lower)) citationRules = 'Referencias numeradas estilo IEEE.';
  else {
    const minSources = text.match(/(\d{1,2})\s*(?:fuentes|art[ií]culos|referencias|autores)/i);
    if (minSources) {
      citationRules = `Formato APA 7 con mínimo ${minSources[1]} fuentes académicas verificables.`;
    }
  }

  const keyConstraints = text
    .split(/\n+|(?<=[.;])\s+/)
    .map((line) => line.replace(/^[-*•\d.)]+\s*/, '').trim())
    .filter((line) => line.length >= 16 && line.length <= 160)
    .slice(0, 5);

  return {
    rawInstructions: text,
    wordCountTarget,
    requiredSections,
    tone,
    citationRules,
    keyConstraints,
    updatedAt: new Date().toISOString(),
  };
}

export async function analyzeAdvisorGuidelines(
  rawInstructions: string,
  options: ChatCompletionOptions & { forceLocal?: boolean; documentTypeLabel?: string } = {}
): Promise<{ guidelines: AdvisorGuidelines; usedFallback: boolean; notice?: string }> {
  const clean = rawInstructions.trim();
  if (!clean) {
    throw new Error('Pega primero las instrucciones o rúbrica del docente.');
  }

  if (options.forceLocal || (!isAiConfigured(options.config) && !options.fetchFn)) {
    return {
      guidelines: parseAdvisorGuidelinesLocally(clean),
      usedFallback: true,
      notice: options.forceLocal
        ? 'Criterios extraídos con el analizador estructural local (actualiza a Premium para análisis semántico con IA).'
        : 'Sin clave API de IA configurada: se extrajeron los criterios con el analizador estructural local.',
    };
  }

  const contextPrefix = options.documentTypeLabel
    ? `Tipo de trabajo: ${options.documentTypeLabel}\n\n`
    : '';

  const res = await chatCompletion(
    [
      {
        role: 'system',
        content:
          'Eres un asesor académico. Analiza las instrucciones o rúbrica de un docente y devuelve SOLO un JSON válido con las claves exactas: wordCountTarget (number o null), requiredSections (array de strings), tone (string breve), citationRules (string breve), keyConstraints (array de 2 a 5 strings concretos). Sin texto adicional.',
      },
      { role: 'user', content: `${contextPrefix}${clean}` },
    ],
    { ...options, temperature: 0.2 }
  );

  const parsed = extractJsonObject(res.content);
  if (!parsed) {
    return {
      guidelines: parseAdvisorGuidelinesLocally(clean),
      usedFallback: true,
      notice: 'El modelo devolvió texto libre; se aplicó respaldo estructural local.',
    };
  }

  const localBase = parseAdvisorGuidelinesLocally(clean);
  const wordCountTarget =
    typeof parsed.wordCountTarget === 'number' && Number.isFinite(parsed.wordCountTarget)
      ? Math.round(parsed.wordCountTarget)
      : localBase.wordCountTarget;
  const requiredSections = Array.isArray(parsed.requiredSections)
    ? parsed.requiredSections.map(String).filter(Boolean).slice(0, 8)
    : localBase.requiredSections;
  const keyConstraints = Array.isArray(parsed.keyConstraints)
    ? parsed.keyConstraints.map(String).filter(Boolean).slice(0, 6)
    : localBase.keyConstraints;

  return {
    guidelines: {
      rawInstructions: clean,
      wordCountTarget,
      requiredSections: requiredSections.length > 0 ? requiredSections : localBase.requiredSections,
      tone: typeof parsed.tone === 'string' && parsed.tone.trim() ? parsed.tone.trim() : localBase.tone,
      citationRules:
        typeof parsed.citationRules === 'string' && parsed.citationRules.trim()
          ? parsed.citationRules.trim()
          : localBase.citationRules,
      keyConstraints: keyConstraints.length > 0 ? keyConstraints : localBase.keyConstraints,
      updatedAt: new Date().toISOString(),
    },
    usedFallback: false,
  };
}

export function buildLocalAdvisorAudit(
  project: EssayProject,
  rawComments: string
): AdvisorFeedbackItem[] {
  const blocks = extractAuditBlocks(project);
  const totalWords = blocks.reduce((acc, b) => acc + countWords(b.content), 0);
  const items: AdvisorFeedbackItem[] = [];

  if (project.advisorGuidelines?.wordCountTarget) {
    const target = project.advisorGuidelines.wordCountTarget;
    if (totalWords < Math.round(target * 0.85)) {
      items.push({
        id: `adv-wc-${Date.now()}`,
        paragraphRef: 'Extensión general',
        blockId: project.facets[0]?.id ?? 'intro',
        observation: `La rúbrica pide ~${target} palabras y tu borrador lleva ${totalWords}.`,
        suggestion:
          'Desarrolla con mayor detalle un ejemplo propio o amplía el diálogo con tus fuentes en los apartados centrales.',
        resolved: false,
      });
    }
  }

  const commentLines = rawComments
    .split(/\n+/)
    .map((l) => l.replace(/^[-*•\d.)]+\s*/, '').trim())
    .filter((l) => l.length >= 10);

  commentLines.forEach((obs, idx) => {
    const targetBlock =
      /intro|inicio|planteamiento/i.test(obs)
        ? blocks[0]
        : /conclusi[oó]n|cierre/i.test(obs)
          ? blocks[blocks.length - 1]
          : blocks[Math.min(1 + idx, Math.max(0, blocks.length - 1))];

    items.push({
      id: `adv-note-${Date.now()}-${idx}`,
      paragraphRef: targetBlock?.blockLabel ?? 'Documento general',
      blockId: targetBlock?.blockId,
      observation: obs,
      suggestion:
        'Revisa este apartado aplicando puntualmente la observación del asesor sin perder tu postura original.',
      resolved: false,
    });
  });

  if (items.length === 0) {
    items.push({
      id: `adv-ok-${Date.now()}`,
      paragraphRef: 'Revisión global',
      blockId: 'intro',
      observation: 'No se encontraron desvíos críticos frente a los criterios cargados.',
      suggestion: 'Realiza una última lectura en voz alta y verifica sangrías y citas APA 7.',
      resolved: false,
    });
  }

  return items;
}

export async function auditAdvisorComments(
  project: EssayProject,
  rawComments: string,
  options: ChatCompletionOptions = {}
): Promise<{ items: AdvisorFeedbackItem[]; usedFallback: boolean; notice?: string }> {
  const blocks = extractAuditBlocks(project);

  if (!isAiConfigured(options.config) && !options.fetchFn) {
    return {
      items: buildLocalAdvisorAudit(project, rawComments),
      usedFallback: true,
      notice:
        'Sin clave API configurada: se generó el checklist accionable con análisis local por apartado.',
    };
  }

  const contextSummary = blocks
    .map((b) => `[${b.blockId} | ${b.blockLabel}]: ${b.content.slice(0, 420)}`)
    .join('\n');

  const guidelinesSummary = project.advisorGuidelines
    ? JSON.stringify({
        wordCountTarget: project.advisorGuidelines.wordCountTarget,
        requiredSections: project.advisorGuidelines.requiredSections,
        tone: project.advisorGuidelines.tone,
        citationRules: project.advisorGuidelines.citationRules,
        keyConstraints: project.advisorGuidelines.keyConstraints,
      })
    : 'Sin rúbrica previa';

  const res = await chatCompletion(
    [
      {
        role: 'system',
        content:
          'Eres un revisor académico riguroso. Contrasta el borrador con las observaciones del asesor y la rúbrica sin reescribir el trabajo entero. Devuelve SOLO un JSON válido: {"items":[{"paragraphRef":"string","blockId":"string opcional","observation":"string","suggestion":"string puntual y accionable"}]}. Máximo 6 elementos.',
      },
      {
        role: 'user',
        content: `RÚBRICA:\n${guidelinesSummary}\n\nCOMENTARIOS DEL ASESOR:\n${rawComments || 'Contrastar borrador contra la rúbrica.'}\n\nBORRADOR:\n${contextSummary}`,
      },
    ],
    { ...options, temperature: 0.25 }
  );

  const parsed = extractJsonObject(res.content);
  const rawList = Array.isArray(parsed?.items) ? parsed.items : null;
  if (!rawList || rawList.length === 0) {
    return {
      items: buildLocalAdvisorAudit(project, rawComments),
      usedFallback: true,
      notice: 'Se aplicó respaldo local para estructurar el checklist de observaciones.',
    };
  }

  const items: AdvisorFeedbackItem[] = rawList.slice(0, 6).map((entry, idx) => {
    const obj = (entry ?? {}) as Record<string, unknown>;
    return {
      id: `adv-ai-${Date.now()}-${idx}`,
      paragraphRef: String(obj.paragraphRef || 'Apartado general'),
      blockId: typeof obj.blockId === 'string' ? obj.blockId : undefined,
      observation: String(obj.observation || 'Observación del asesor'),
      suggestion: String(obj.suggestion || 'Ajustar redacción manteniendo tu argumento.'),
      resolved: false,
    };
  });

  return { items, usedFallback: false };
}

export async function polishAcademicParagraph(
  paragraph: string,
  options: ChatCompletionOptions & { tone?: string } = {}
): Promise<{ polishedText: string; notes: string[]; usedFallback: boolean }> {
  const clean = paragraph.trim();
  if (!clean) {
    throw new Error('Escribe primero un párrafo para poder pulirlo.');
  }

  if (!isAiConfigured(options.config) && !options.fetchFn) {
    throw new AiClientError(
      'NO_API_KEY',
      'Configura tu clave API (BYOK en Perfil → Configuración de IA) o VITE_AI_PROXY_URL para usar el pulido asistido por IA.'
    );
  }

  const res = await chatCompletion(
    [
      {
        role: 'system',
        content:
          'Eres un editor de estilo académico en español. Pule el párrafo del estudiante conservando estrictamente sus ideas, postura y citas APA. Elimina muletillas genéricas ("en el panorama actual", "es crucial destacar", "cabe resaltar", "en última instancia"), alterna oraciones cortas y elaboradas para lograr ritmo natural, y refuerza la cohesión académica. Devuelve SOLO JSON válido: {"polishedText":"string","notes":["cambio breve 1","cambio breve 2"]}.',
      },
      {
        role: 'user',
        content: `${options.tone ? `Tono solicitado: ${options.tone}\n` : ''}Párrafo a pulir:\n${clean}`,
      },
    ],
    { ...options, temperature: 0.4 }
  );

  const parsed = extractJsonObject(res.content);
  if (parsed && typeof parsed.polishedText === 'string' && parsed.polishedText.trim()) {
    return {
      polishedText: parsed.polishedText.trim(),
      notes: Array.isArray(parsed.notes)
        ? parsed.notes.map(String).filter(Boolean).slice(0, 4)
        : ['Estilo y cohesión académica refinados conservando tus argumentos.'],
      usedFallback: false,
    };
  }

  return {
    polishedText: res.content.trim(),
    notes: ['Redacción pulida preservando tu postura y citas.'],
    usedFallback: false,
  };
}

export async function suggestApaParaphrase(
  excerpt: string,
  sourceCitation: string,
  options: ChatCompletionOptions = {}
): Promise<{ paraphrase: string; usedFallback: boolean }> {
  const clean = excerpt.trim();
  if (!clean) {
    throw new Error('Selecciona o indica un fragmento para parafrasear.');
  }

  if (!isAiConfigured(options.config) && !options.fetchFn) {
    return {
      paraphrase: `Según ${sourceCitation}, la idea central de este fragmento puede sintetizarse con tus propias palabras retomando únicamente el hallazgo esencial y evitando repetir la redacción literal.`,
      usedFallback: true,
    };
  }

  const res = await chatCompletion(
    [
      {
        role: 'system',
        content:
          'Redacta una paráfrasis académica breve en español que reformule por completo la sintaxis del fragmento original, conserve el significado exacto e integre de forma natural la cita APA 7 indicada. Devuelve solo el texto de la paráfrasis.',
      },
      {
        role: 'user',
        content: `Cita APA: ${sourceCitation}\nFragmento original:\n${clean}`,
      },
    ],
    { ...options, temperature: 0.35 }
  );

  return {
    paraphrase: res.content.trim(),
    usedFallback: false,
  };
}

export interface OriginalityGuardReport {
  similarityPercent: number;
  quotedPercent: number;
  unquotedOverlapPercent: number;
  unquotedMatchesCount: number;
  totalWords: number;
  level: 'ok' | 'caution' | 'warning';
  thresholdPercent: number;
  summary: string;
}

export function evaluateOriginalityGuard(project: EssayProject): OriginalityGuardReport {
  const voice = runVoiceAudit(project);
  const unquotedMatches = voice.matches.filter((m) => m.status === 'possible_copy');
  const unquotedWords = unquotedMatches.reduce((acc, m) => acc + countWords(m.matchedText), 0);

  const unquotedOverlapPercent =
    voice.totalWords === 0 ? 0 : Math.min(100, Math.round((unquotedWords / voice.totalWords) * 100));
  const similarityPercent = Math.min(100, voice.quotedPercent + unquotedOverlapPercent);

  let level: 'ok' | 'caution' | 'warning' = 'ok';
  let summary =
    'Originalidad saludable: predominan tus propias ideas y las citas textuales se mantienen por debajo del 20%.';

  if (similarityPercent > 25) {
    level = 'warning';
    summary = `Advertencia de originalidad (${similarityPercent}% > 25%): reduce citas extensas o parafrasea los fragmentos coincidentes para proteger tu autoría.`;
  } else if (similarityPercent >= 20) {
    level = 'caution';
    summary = `Alerta preventiva (${similarityPercent}%): te acercas al umbral recomendado del 25% entre citas literales y coincidencias con tus fuentes.`;
  } else if (unquotedMatches.length > 0) {
    level = 'caution';
    summary = `Detectamos ${unquotedMatches.length} coincidencia(s) literal(es) sin comillas o sin atribución APA 7. Conviértelas en cita o parafraséalas.`;
  }

  return {
    similarityPercent,
    quotedPercent: voice.quotedPercent,
    unquotedOverlapPercent,
    unquotedMatchesCount: unquotedMatches.length,
    totalWords: voice.totalWords,
    level,
    thresholdPercent: 25,
    summary,
  };
}
