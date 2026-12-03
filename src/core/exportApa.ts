import { formatApaReference, getSortedBibliography } from './apa.ts';
import { buildApa7DocxBytes, buildApa7DocxWithLibrary } from './docxBuilder.ts';
import { ESSAI_FILE_EXTENSION, serializeEssaiDocument } from './essaiFormat.ts';
import { ensureDocxCompatibleImageDataUrl } from './imageCompression.ts';
import type { EssayFigure, EssayProject } from './types.ts';
import { svgToHighResPng } from '../services/diagrams/mermaidRenderer.ts';

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'ensayo-apa7'
  );
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function prepareProjectFiguresForDocx(project: EssayProject): Promise<EssayProject> {
  if (!project.figures?.length) return project;
  const prepared: EssayFigure[] = [];

  for (const fig of project.figures) {
    if (fig.pngDataUrl) {
      try {
        const compat = await ensureDocxCompatibleImageDataUrl(fig.pngDataUrl);
        prepared.push({ ...fig, pngDataUrl: compat.dataUrl });
      } catch {
        prepared.push(fig);
      }
      continue;
    }

    if (fig.svgMarkup) {
      try {
        const png = await svgToHighResPng(fig.svgMarkup, 2);
        prepared.push({
          ...fig,
          pngDataUrl: png.dataUrl,
          width: png.width,
          height: png.height,
        });
      } catch {
        prepared.push(fig);
      }
      continue;
    }

    prepared.push(fig);
  }

  return { ...project, figures: prepared };
}

export async function exportProjectToDocxApa7(project: EssayProject): Promise<void> {
  const readyProject = await prepareProjectFiguresForDocx(project);
  let bytes: Uint8Array;
  try {
    bytes = await buildApa7DocxWithLibrary(readyProject);
  } catch {
    bytes = buildApa7DocxBytes(readyProject);
  }
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  triggerDownload(blob, `${slugifyTitle(project.meta.title)}-APA7.docx`);
}

export function exportProjectToMarkdown(project: EssayProject): void {
  const bibliography = project.meta.useApaBibliography ? getSortedBibliography(project) : [];
  const baseTitle = project.meta.title.trim() || 'Mi ensayo';
  const fullTitle = project.meta.subtitle.trim()
    ? `${baseTitle}: ${project.meta.subtitle.trim()}`
    : baseTitle;

  const lines: string[] = [
    `# ${fullTitle}`,
    '',
    `*${project.meta.author || 'Estudiante'}*, ${project.meta.institution || 'Essais'} (${project.meta.date})`,
    '',
    '---',
    '',
    project.intro.content.trim(),
    '',
    ...project.facets.map((f) => f.content.trim()).filter(Boolean),
    '',
    project.conclusion.content.trim(),
  ];

  for (const fig of project.figures ?? []) {
    lines.push('', `**Figura ${fig.number}**`, `*${fig.title}*`, '');
    if (fig.mermaidCode.trim()) {
      lines.push('```mermaid', fig.mermaidCode, '```');
    } else if (fig.pngDataUrl) {
      lines.push(`![Figura ${fig.number}: ${fig.title}](${fig.pngDataUrl})`);
    }
    if (fig.note.trim()) lines.push(`*Nota.* ${fig.note.trim()}`);
  }

  for (const tbl of project.tables ?? []) {
    lines.push('', `**Tabla ${tbl.number}**`, `*${tbl.title}*`, '');
    lines.push(`| ${tbl.headers.join(' | ')} |`);
    lines.push(`| ${tbl.headers.map(() => '---').join(' | ')} |`);
    for (const row of tbl.rows) {
      lines.push(`| ${tbl.headers.map((_, i) => row[i] ?? '').join(' | ')} |`);
    }
    if (tbl.note.trim()) lines.push(`*Nota.* ${tbl.note.trim()}`);
  }

  if (bibliography.length > 0) {
    lines.push('', '## Referencias', '');
    for (const src of bibliography) {
      const r = formatApaReference(src);
      lines.push(
        `- ${r.authorsAndYear} ${r.italicTitle ? `*${r.title}*` : r.title}${
          r.venueItalic ? ` *${r.venueItalic}*` : ''
        }${r.venueRest}${r.url ? ` ${r.url}` : ''}`
      );
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, `${slugifyTitle(project.meta.title)}.md`);
}

export function exportProjectEssai(project: EssayProject): void {
  const doc = serializeEssaiDocument(project);
  const blob = new Blob([JSON.stringify(doc, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `${slugifyTitle(project.meta.title)}${ESSAI_FILE_EXTENSION}`);
}

/** Alias retrocompatible para exportar en formato estándar `.essai`. */
export const exportProjectJson = exportProjectEssai;
