import { formatApaReference, getSortedBibliography } from './apa.ts';
import { buildApa7DocxBytes, buildApa7DocxWithLibrary } from './docxBuilder.ts';
import type { EssayProject } from './types.ts';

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

export async function exportProjectToDocxApa7(project: EssayProject): Promise<void> {
  let bytes: Uint8Array;
  try {
    bytes = await buildApa7DocxWithLibrary(project);
  } catch {
    bytes = buildApa7DocxBytes(project);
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
    lines.push('', `**Figura ${fig.number}**`, `*${fig.title}*`, '', '```mermaid', fig.mermaidCode, '```');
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

export function exportProjectJson(project: EssayProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(
    blob,
    `${project.meta.title.slice(0, 32).replace(/\s+/g, '_') || 'proyecto'}.essais.json`
  );
}
