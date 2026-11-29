import { formatApaReference, getSortedBibliography } from './apa';
import { EssayProject } from './types';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderParagraphsHtml(text: string): string {
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const wordCount = p.split(/\s+/).length;
      const isLongBlockQuote =
        wordCount >= 40 && (p.startsWith('«') || p.startsWith('"') || p.startsWith('“'));
      if (isLongBlockQuote) {
        const cleanQuote = p.replace(/^[«"“]|[»"”]$/g, '');
        return `<blockquote style="margin: 0 0 0 1.27cm; text-indent: 0; line-height: 2;">${escapeHtml(cleanQuote)}</blockquote>`;
      }
      return `<p style="margin: 0; text-indent: 1.27cm; line-height: 2; text-align: left;">${escapeHtml(p)}</p>`;
    })
    .join('\n');
}

export function exportProjectToWordApa7(project: EssayProject): void {
  const bibliography = project.meta.useApaBibliography ? getSortedBibliography(project) : [];
  const baseTitle = project.meta.title.trim() || 'Mi ensayo';
  const sub = project.meta.subtitle.trim();
  const fullTitle = sub
    ? /[?!.]$/.test(baseTitle)
      ? `${baseTitle} ${sub}`
      : `${baseTitle}: ${sub}`
    : baseTitle;

  const refsHtml = bibliography
    .map((src) => {
      const r = formatApaReference(src);
      const titleHtml = r.italicTitle ? `<i>${escapeHtml(r.title)}</i>` : escapeHtml(r.title);
      const venueHtml = r.venueItalic ? ` <i>${escapeHtml(r.venueItalic)}</i>` : '';
      const restHtml = r.venueRest ? `${escapeHtml(r.venueRest)}` : '';
      const urlHtml = r.url ? ` <a href="${escapeHtml(r.url)}">${escapeHtml(r.url)}</a>` : '';
      return `<p style="margin: 0 0 12pt 1.27cm; text-indent: -1.27cm; line-height: 2;">${escapeHtml(
        r.authorsAndYear
      )} ${titleHtml}${venueHtml}${restHtml}${urlHtml}</p>`;
    })
    .join('\n');

  const bodySections = [
    renderParagraphsHtml(project.intro.content),
    ...project.facets.map((f) => renderParagraphsHtml(f.content)),
    renderParagraphsHtml(project.conclusion.content),
  ]
    .filter(Boolean)
    .join('\n');

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(project.meta.title)}</title>
  <style>
    @page { size: 21.59cm 27.94cm; margin: 2.54cm; }
    body { font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 2; color: #000; }
  </style>
</head>
<body>
  <div style="text-align: center; margin-top: 80pt; page-break-after: always; line-height: 2;">
    <p style="font-weight: bold; margin-bottom: 24pt;">${escapeHtml(fullTitle)}</p>
    <p>${escapeHtml(project.meta.author || 'Autor/a')}</p>
    <p>${escapeHtml(project.meta.institution || '')}</p>
    <p>${escapeHtml(project.meta.course || '')}</p>
    <p>${escapeHtml(project.meta.instructor || '')}</p>
    <p>${escapeHtml(project.meta.date || '')}</p>
  </div>

  <div>
    <p style="text-align: center; font-weight: bold; margin: 0; line-height: 2;">${escapeHtml(fullTitle)}</p>
    ${bodySections}
  </div>

  ${
    bibliography.length > 0
      ? `<div style="page-break-before: always;">
          <p style="text-align: center; font-weight: bold; margin: 0 0 12pt 0; line-height: 2;">Referencias</p>
          ${refsHtml}
        </div>`
      : ''
  }
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug =
    project.meta.title
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñ]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'ensayo-apa7';
  a.href = url;
  a.download = `${slug}-APA7.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportProjectJson(project: EssayProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.meta.title.slice(0, 32).replace(/\s+/g, '_') || 'proyecto'}.essais.json`;
  a.click();
  URL.revokeObjectURL(url);
}
