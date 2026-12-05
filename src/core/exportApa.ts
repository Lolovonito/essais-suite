import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import { buildApa7DocxBytes, buildApa7DocxFromEssai } from './docxBuilder.ts';
import {
  buildEssaiRenderModel,
  ESSAI_FILE_EXTENSION,
  serializeEssaiDocument,
  type EssaiDocument,
} from './essaiFormat.ts';
import {
  groupFiguresByAnchor,
  isFloatedFigure,
  normalizeFigureLayout,
} from './figureLayout.ts';
import { ensureDocxCompatibleImageDataUrl } from './imageCompression.ts';
import type { EssayFigure, EssayProject, UserProfile } from './types.ts';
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

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function prepareEssaiFiguresForDocx(doc: EssaiDocument): Promise<EssaiDocument> {
  const figures = doc.project.figures;
  if (!figures?.length) return doc;
  const prepared: EssayFigure[] = [];

  for (const fig of figures) {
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

  return {
    ...doc,
    project: { ...doc.project, figures: prepared },
  };
}

/**
 * Construye un documento HTML autocontenido directamente desde un `.essai` para imprimir/exportar
 * a PDF con paridad física 1:1 respecto al `.docx` (hoja Carta, márgenes 1 in, Times New Roman 12 pt,
 * doble espacio, colores exactos, centrado, imágenes y tablas APA 7).
 */
export function buildEssaiPrintHtml(
  doc: EssaiDocument,
  options?: { institutionalProfile?: UserProfile | null }
): string {
  const model = buildEssaiRenderModel(doc, options);
  const { layout } = model;
  const fontStack = `'${layout.fontFamily}', Times, 'Liberation Serif', Georgia, serif`;

  const coverLogoHtml = model.coverLogoDataUrl
    ? `<img class="cover-logo" src="${escapeHtml(model.coverLogoDataUrl)}" alt="Escudo institucional" />`
    : '';

  const coverMetaHtml = model.coverLines
    .map((line) => `<p class="cover-line">${escapeHtml(line)}</p>`)
    .join('\n');

  const coverHtml = model.usesInstitutionalCover
    ? `<section class="page-cover is-institutional">
        <div class="cover-zone-top">
          ${coverLogoHtml}
          ${model.coverHeaderLines[0] ? `<p class="cover-institution">${escapeHtml(model.coverHeaderLines[0])}</p>` : ''}
          ${model.coverHeaderLines
            .slice(1)
            .map((line) => `<p class="cover-faculty">${escapeHtml(line)}</p>`)
            .join('\n          ')}
        </div>
        <div class="cover-zone-center">
          ${model.coverDocumentLabel ? `<p class="cover-doctype">${escapeHtml(model.coverDocumentLabel)}</p>` : ''}
          <p class="cover-title">${escapeHtml(model.fullTitle)}</p>
        </div>
        <div class="cover-zone-meta">
          ${model.coverMetaEntries
            .map(
              (entry) =>
                `<p class="cover-meta-row"><strong>${escapeHtml(entry.label)}:</strong> ${escapeHtml(entry.value)}</p>`
            )
            .join('\n          ')}
        </div>
        ${model.coverDateLine ? `<div class="cover-zone-date"><p class="cover-date">${escapeHtml(model.coverDateLine)}</p></div>` : ''}
      </section>`
    : `<section class="page-cover">
        ${coverLogoHtml}
        <p class="cover-title">${escapeHtml(model.fullTitle)}</p>
        ${coverMetaHtml}
      </section>`;

  const abstractSectionHtml = model.abstractText
    ? `<section class="page-abstract">
        <p class="centered-title">${escapeHtml(model.abstractHeading ?? 'Resumen')}</p>
        <p class="abstract-p">${escapeHtml(model.abstractText)}</p>
      </section>`
    : '';

  const validBlockIds = new Set(model.blockOrder);
  const figuresByAnchor = groupFiguresByAnchor(model.figures, validBlockIds);

  const renderHtmlFigure = (fig: EssayFigure): string => {
    const norm = normalizeFigureLayout(fig);
    const media = fig.pngDataUrl
      ? `<img class="fig-media" src="${escapeHtml(fig.pngDataUrl)}" alt="Figura ${fig.number}: ${escapeHtml(fig.title)}" />`
      : fig.svgMarkup
        ? `<div class="fig-media fig-svg">${fig.svgMarkup}</div>`
        : '';
    const note = fig.note.trim()
      ? `<figcaption class="fig-note"><em>Nota.</em> ${escapeHtml(fig.note.trim())}</figcaption>`
      : '';
    return `<figure class="apa-figure is-layout-${norm.layout}${norm.framed ? ' is-framed' : ''}" style="--fig-w: ${norm.widthPercent}%;">
        <p class="fig-num">Figura ${fig.number}</p>
        <p class="fig-title">${escapeHtml(fig.title)}</p>
        ${media}
        ${note}
      </figure>`;
  };

  const renderHtmlParagraph = (p: (typeof model.paragraphs)[number]) =>
    p.isHeading
      ? `<p class="centered-title section-h1"${p.headingLevel === 2 ? ' style="text-align: left;"' : ''}>${escapeHtml(p.text)}</p>`
      : p.isBlockQuote
        ? `<blockquote class="blockquote">${escapeHtml(p.text)}</blockquote>`
        : `<p class="body-p">${escapeHtml(p.text)}</p>`;

  const bodyBlocksHtml = model.blockOrder
    .map((blockId) => {
      const blockParas = model.paragraphs.filter((p) => p.blockId === blockId);
      const anchored = figuresByAnchor.get(blockId) ?? [];
      const floated = anchored.filter((f) => isFloatedFigure(f));
      const stacked = anchored.filter((f) => !isFloatedFigure(f));

      if (blockId === 'manual') {
        const firstBodyIdx = blockParas.findIndex((p) => !p.isHeading);
        const seqParts: string[] = [];
        if (firstBodyIdx === -1) {
          seqParts.push(...floated.map(renderHtmlFigure));
        }
        blockParas.forEach((para, idx) => {
          if (idx === firstBodyIdx) {
            seqParts.push(...floated.map(renderHtmlFigure));
          }
          seqParts.push(renderHtmlParagraph(para));
        });
        if (floated.length > 0) seqParts.push('<div class="apa-float-clear"></div>');
        seqParts.push(...stacked.map(renderHtmlFigure));
        return seqParts.filter(Boolean).join('\n');
      }

      const headings = blockParas.filter((p) => p.isHeading);
      const bodyParas = blockParas.filter((p) => !p.isHeading);

      return [
        ...headings.map(renderHtmlParagraph),
        ...floated.map(renderHtmlFigure),
        ...bodyParas.map(renderHtmlParagraph),
        floated.length > 0 ? '<div class="apa-float-clear"></div>' : '',
        ...stacked.map(renderHtmlFigure),
      ]
        .filter(Boolean)
        .join('\n');
    })
    .filter(Boolean)
    .join('\n');

  const figuresHtml = (figuresByAnchor.get('end') ?? []).map(renderHtmlFigure).join('\n');

  const tablesHtml = model.tables
    .map((tbl) => {
      const head = tbl.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
      const rows = tbl.rows
        .map(
          (row) =>
            `<tr>${tbl.headers.map((_, i) => `<td>${escapeHtml(row[i] ?? '')}</td>`).join('')}</tr>`
        )
        .join('\n');
      const note = tbl.note.trim()
        ? `<p class="fig-note"><em>Nota.</em> ${escapeHtml(tbl.note.trim())}</p>`
        : '';
      return `<div class="apa-table-block">
        <p class="fig-num">Tabla ${tbl.number}</p>
        <p class="fig-title">${escapeHtml(tbl.title)}</p>
        <table class="apa-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>
        ${note}
      </div>`;
    })
    .join('\n');

  const refsSectionHtml =
    model.useApaBibliography && model.references.length > 0
      ? `<section class="page-refs">
          <p class="centered-title">Referencias</p>
          ${model.references
            .map((r) => {
              const titleHtml = r.italicTitle
                ? `<em>${escapeHtml(r.title)}</em>`
                : escapeHtml(r.title);
              const venueItalic = r.venueItalic ? ` <em>${escapeHtml(r.venueItalic)}</em>` : '';
              const venueRest = r.venueRest ? escapeHtml(r.venueRest) : '';
              const urlHtml = r.url
                ? ` <a class="ref-link" href="${escapeHtml(r.url)}">${escapeHtml(r.url)}</a>`
                : '';
              return `<p class="ref-item">${escapeHtml(r.authorsAndYear)} ${titleHtml}${venueItalic}${venueRest}${urlHtml}</p>`;
            })
            .join('\n')}
        </section>`
      : '';

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(model.fullTitle)}</title>
  <style>
    @page {
      size: ${layout.widthIn}in ${layout.heightIn}in;
      margin: ${layout.marginsIn.top}in ${layout.marginsIn.right}in ${layout.marginsIn.bottom}in ${layout.marginsIn.left}in;
      @top-right {
        content: counter(page);
        font-family: ${fontStack};
        font-size: ${layout.fontSizePt}pt;
        color: ${layout.colors.ink};
        vertical-align: bottom;
        padding-bottom: 0.25in;
      }
    }
    * {
      box-sizing: border-box;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: ${layout.colors.paper};
      color: ${layout.colors.ink};
      font-family: ${fontStack};
      font-size: ${layout.fontSizePt}pt;
      line-height: ${layout.lineHeight};
    }
    .page-cover {
      text-align: center;
      padding-top: ${model.coverLogoDataUrl ? '0.6in' : `${layout.coverTopOffsetIn}in`};
      break-after: page;
      page-break-after: always;
    }
    .page-cover.is-institutional {
      min-height: 9in;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      text-align: center;
      padding: 0.25in 0;
    }
    .cover-zone-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4pt;
      width: 100%;
    }
    .cover-institution {
      margin: 0;
      font-size: 13pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      line-height: 1.45;
    }
    .cover-faculty {
      margin: 0;
      font-size: ${layout.fontSizePt}pt;
      line-height: 1.5;
    }
    .cover-zone-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6pt;
      max-width: 5.8in;
    }
    .cover-doctype {
      margin: 0;
      font-size: 11pt;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      line-height: 1.4;
    }
    .page-cover.is-institutional .cover-title {
      margin: 0;
      font-size: 14pt;
      font-weight: 700;
      line-height: 1.55;
    }
    .cover-zone-meta {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2pt;
    }
    .cover-meta-row {
      margin: 0;
      font-size: ${layout.fontSizePt}pt;
      line-height: 1.75;
    }
    .cover-zone-date {
      width: 100%;
    }
    .cover-date {
      margin: 0;
      font-size: ${layout.fontSizePt}pt;
      line-height: 1.5;
    }
    .cover-logo {
      display: block;
      max-width: 1.15in;
      max-height: 1.15in;
      width: auto;
      height: auto;
      margin: 0 auto 0.2in;
      object-fit: contain;
    }
    .cover-title {
      margin: 0 0 ${layout.coverTitleGapIn}in;
      font-weight: 700;
      font-size: ${layout.fontSizePt}pt;
      line-height: ${layout.lineHeight};
    }
    .cover-line {
      margin: 0;
      font-size: ${layout.fontSizePt}pt;
      line-height: ${layout.lineHeight};
    }
    .page-abstract {
      break-after: page;
      page-break-after: always;
    }
    .abstract-p {
      margin: 0;
      text-indent: 0;
      text-align: left;
      overflow-wrap: break-word;
    }
    .section-h1 {
      margin-top: 12pt;
    }
    .centered-title {
      margin: 0;
      text-align: center;
      font-weight: 700;
      font-size: ${layout.fontSizePt}pt;
      line-height: ${layout.lineHeight};
    }
    .body-p {
      margin: 0;
      text-indent: ${layout.indentIn}in;
      text-align: left;
      overflow-wrap: break-word;
    }
    .blockquote {
      margin: 0 0 0 ${layout.indentIn}in;
      text-indent: 0;
      text-align: left;
      overflow-wrap: break-word;
    }
    .apa-figure, .apa-table-block {
      margin: 12pt 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .apa-figure.is-layout-center {
      width: var(--fig-w, 75%);
      max-width: 100%;
      margin: 12pt auto;
    }
    .apa-figure.is-layout-left {
      width: var(--fig-w, 75%);
      max-width: 100%;
      margin: 12pt auto 12pt 0;
    }
    .apa-figure.is-layout-right {
      width: var(--fig-w, 75%);
      max-width: 100%;
      margin: 12pt 0 12pt auto;
    }
    .apa-figure.is-layout-float-left {
      float: left;
      width: var(--fig-w, 50%);
      max-width: 58%;
      margin: 4pt 16pt 12pt 0;
    }
    .apa-figure.is-layout-float-right {
      float: right;
      width: var(--fig-w, 50%);
      max-width: 58%;
      margin: 4pt 0 12pt 16pt;
    }
    .apa-float-clear {
      clear: both;
    }
    .fig-num {
      margin: 0;
      font-weight: 700;
    }
    .fig-title {
      margin: 0 0 6pt;
      font-style: italic;
    }
    .fig-media {
      display: block;
      max-width: ${layout.figureMaxWidthIn}in;
      width: 100%;
      height: auto;
      margin: 6pt auto;
    }
    .apa-figure.is-layout-left .fig-media,
    .apa-figure.is-layout-float-left .fig-media {
      margin: 6pt auto 6pt 0;
    }
    .apa-figure.is-layout-right .fig-media,
    .apa-figure.is-layout-float-right .fig-media {
      margin: 6pt 0 6pt auto;
    }
    .apa-figure.is-framed .fig-media {
      border: 0.75pt solid ${layout.colors.rule};
      padding: 4pt;
    }
    .fig-svg svg {
      display: block;
      max-width: ${layout.figureMaxWidthIn}in;
      height: auto;
      margin: 0 auto;
    }
    .fig-note {
      margin: 6pt 0 0;
    }
    .apa-table {
      width: 100%;
      border-collapse: collapse;
      font-size: ${layout.fontSizePt}pt;
      line-height: 1.5;
      border-top: 0.75pt solid ${layout.colors.rule};
      border-bottom: 0.75pt solid ${layout.colors.rule};
    }
    .apa-table th, .apa-table td {
      padding: 4pt 8pt;
      text-align: left;
      vertical-align: top;
    }
    .apa-table thead th {
      border-bottom: 0.75pt solid ${layout.colors.rule};
      font-weight: 700;
    }
    .page-refs {
      break-before: page;
      page-break-before: always;
    }
    .ref-item {
      margin: 0 0 0 ${layout.indentIn}in;
      text-indent: -${layout.indentIn}in;
      overflow-wrap: anywhere;
    }
    .ref-link {
      color: ${layout.colors.link};
      text-decoration: underline;
    }
  </style>
</head>
<body>
  ${coverHtml}
  ${abstractSectionHtml}
  <section class="page-body">
    <p class="centered-title">${escapeHtml(model.fullTitle)}</p>
    ${bodyBlocksHtml}
    ${figuresHtml}
    <div class="apa-float-clear"></div>
    ${tablesHtml}
  </section>
  ${refsSectionHtml}
</body>
</html>`;
}

/**
 * Genera el PDF directamente desde el `.essai` en un documento aislado (inmune al tema oscuro
 * y a la interfaz de la app) para coincidir 1:1 con el archivo Word (.docx).
 */
export async function exportProjectToPdfFromEssai(
  project: EssayProject,
  options?: { institutionalProfile?: UserProfile | null }
): Promise<void> {
  if (typeof document === 'undefined') return;
  const essaiDoc = serializeEssaiDocument(project);
  const html = buildEssaiPrintHtml(essaiDoc, options);

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };

  try {
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    if (!win || !doc) {
      cleanup();
      window.print();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

    // Esperar a que todas las imágenes embebidas terminen de decodificarse antes de imprimir
    const imgs = Array.from(doc.images);
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              })
      )
    );

    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    window.setTimeout(cleanup, 60_000);
  } catch {
    cleanup();
    window.print();
  }
}

export async function exportProjectToDocxApa7(
  project: EssayProject,
  options?: { institutionalProfile?: UserProfile | null }
): Promise<void> {
  const essaiDoc = await prepareEssaiFiguresForDocx(serializeEssaiDocument(project));
  let bytes: Uint8Array;
  try {
    bytes = await buildApa7DocxFromEssai(essaiDoc, options);
  } catch {
    bytes = buildApa7DocxBytes(essaiDoc.project, options);
  }
  const docSpec = getDocumentTypeSpec(project.meta.documentType);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  triggerDownload(blob, `${slugifyTitle(project.meta.title)}-${docSpec.exportProfile.fileSuffix}.docx`);
}

export function exportProjectToMarkdown(project: EssayProject): void {
  const model = buildEssaiRenderModel(serializeEssaiDocument(project));

  const lines: string[] = [
    `# ${model.fullTitle}`,
    '',
    `*${project.meta.author || 'Estudiante'}*, ${project.meta.institution || 'Essais'} (${project.meta.date})`,
    '',
    '---',
    '',
    ...(model.abstractText
      ? [`## ${model.abstractHeading ?? 'Resumen'}`, '', model.abstractText, '']
      : []),
    ...model.paragraphs.flatMap((p) => [
      p.isHeading ? `## ${p.text}` : p.isBlockQuote ? `> ${p.text}` : p.text,
      '',
    ]),
  ];

  for (const fig of model.figures) {
    lines.push('', `**Figura ${fig.number}**`, `*${fig.title}*`, '');
    if (fig.mermaidCode.trim()) {
      lines.push('```mermaid', fig.mermaidCode, '```');
    } else if (fig.pngDataUrl) {
      lines.push(`![Figura ${fig.number}: ${fig.title}](${fig.pngDataUrl})`);
    }
    if (fig.note.trim()) lines.push(`*Nota.* ${fig.note.trim()}`);
  }

  for (const tbl of model.tables) {
    lines.push('', `**Tabla ${tbl.number}**`, `*${tbl.title}*`, '');
    lines.push(`| ${tbl.headers.join(' | ')} |`);
    lines.push(`| ${tbl.headers.map(() => '---').join(' | ')} |`);
    for (const row of tbl.rows) {
      lines.push(`| ${tbl.headers.map((_, i) => row[i] ?? '').join(' | ')} |`);
    }
    if (tbl.note.trim()) lines.push(`*Nota.* ${tbl.note.trim()}`);
  }

  if (model.useApaBibliography && model.references.length > 0) {
    lines.push('', '## Referencias', '');
    for (const r of model.references) {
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
