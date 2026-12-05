import type { DiagnosticReport, EssayProject } from '../../core/types.ts';
import type { OrphanCitationReport } from '../apa/orphanCitationChecker.ts';
import {
  buildAuthorshipSummary,
  type AuthorshipSummary,
} from '../metrics/authorshipTracker.ts';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIsoDateEs(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Construye el HTML autocontenido de 1 página con estética editorial sobria (Carta US Letter)
 * para imprimir o guardar como PDF el Registro de Proceso de Autoría Académica.
 */
export function buildAuthorshipCertificateHtml(
  project: EssayProject,
  options?: {
    summary?: AuthorshipSummary;
    diagnostics?: DiagnosticReport;
    orphanReport?: OrphanCitationReport;
    generatedAt?: string;
  }
): string {
  const summary =
    options?.summary ??
    buildAuthorshipSummary(project, {
      diagnostics: options?.diagnostics,
      orphanReport: options?.orphanReport,
      generatedAt: options?.generatedAt,
    });

  const metaDetails = [
    { label: 'Autoría', value: summary.author },
    { label: 'Tipo de documento', value: `${summary.docTypeLabel} (${summary.docType})` },
    { label: 'Fecha de emisión', value: formatIsoDateEs(summary.generatedAt) },
    ...(summary.institution ? [{ label: 'Institución', value: summary.institution }] : []),
    ...(summary.course ? [{ label: 'Asignatura', value: summary.course }] : []),
    ...(summary.instructor ? [{ label: 'Docente / Asesor', value: summary.instructor }] : []),
  ];

  const stageRowsHtml = summary.stageBreakdown
    .map(
      (item) => `
      <tr>
        <td class="col-folio">${escapeHtml(item.roman)}</td>
        <td class="col-stage">${escapeHtml(item.label)}</td>
        <td class="col-bar">
          <div class="bar-track">
            <div class="bar-fill" style="width: ${Math.max(item.seconds > 0 ? 4 : 0, Math.min(100, item.sharePercent))}%"></div>
          </div>
        </td>
        <td class="col-time">${escapeHtml(item.formatted)}</td>
        <td class="col-pct">${item.sharePercent}%</td>
      </tr>`
    )
    .join('\n');

  const apaStatusLabel = summary.apaCitationStatus.isClean
    ? 'Verificación APA 7 sin citas huérfanas'
    : 'Observaciones pendientes en citas APA 7';
  const apaBadgeClass = summary.apaCitationStatus.isClean ? 'status-ok' : 'status-warn';

  const metaRowsHtml = metaDetails
    .map(
      (m) => `
      <div class="meta-cell">
        <span class="meta-k">${escapeHtml(m.label)}</span>
        <span class="meta-v">${escapeHtml(m.value)}</span>
      </div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Registro de Proceso de Autoría — ${escapeHtml(summary.title)}</title>
  <style>
    @page {
      size: 8.5in 11in;
      margin: 0.58in 0.68in;
    }
    * {
      box-sizing: border-box;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #FAF9F6;
      color: #1B2430;
      font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 9.5pt;
      line-height: 1.45;
    }
    .cert-sheet {
      width: 100%;
      background: #FFFFFF;
      border: 1px solid #D3D0C7;
      padding: 26pt 28pt 22pt;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .masthead {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-bottom: 12pt;
      border-bottom: 1.5pt solid #1B2430;
    }
    .brand-wordmark {
      font-family: 'EB Garamond', Georgia, 'Times New Roman', serif;
      font-size: 16pt;
      font-weight: 500;
      letter-spacing: -0.015em;
      color: #1B2430;
    }
    .brand-sub {
      font-size: 8.5pt;
      color: #54606E;
      margin-top: 2pt;
    }
    .folio-block {
      text-align: right;
      font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
      font-size: 8pt;
      color: #54606E;
      line-height: 1.4;
    }
    .folio-code {
      font-weight: 600;
      color: #1E4D7B;
      font-size: 8.5pt;
    }
    .title-block {
      padding: 16pt 0 14pt;
      border-bottom: 1px solid #DCD9D0;
    }
    .doc-kind-tag {
      display: inline-block;
      padding: 2pt 7pt;
      border: 1px solid #9FB4C9;
      background: #EDF3F8;
      color: #1E4D7B;
      font-size: 8pt;
      font-weight: 600;
      border-radius: 3px;
      margin-bottom: 6pt;
    }
    .work-title {
      margin: 0;
      font-family: 'EB Garamond', Georgia, 'Times New Roman', serif;
      font-size: 18pt;
      font-weight: 500;
      line-height: 1.18;
      color: #1B2430;
    }
    .work-subtitle {
      margin: 4pt 0 0;
      font-size: 9.5pt;
      color: #4A5563;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8pt 14pt;
      padding: 12pt 0;
      border-bottom: 1px solid #DCD9D0;
    }
    .meta-cell {
      display: flex;
      flex-direction: column;
      gap: 2pt;
    }
    .meta-k {
      font-size: 7.5pt;
      color: #5C6775;
    }
    .meta-v {
      font-size: 9pt;
      font-weight: 600;
      color: #1B2430;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8pt;
      padding: 14pt 0;
    }
    .kpi-card {
      border: 1px solid #DCD9D0;
      background: #FAF9F6;
      border-radius: 3px;
      padding: 9pt 10pt;
    }
    .kpi-num {
      font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
      font-size: 13.5pt;
      font-weight: 600;
      color: #1B2430;
      line-height: 1.2;
    }
    .kpi-label {
      font-size: 7.5pt;
      color: #54606E;
      margin-top: 3pt;
    }
    .section-block {
      padding: 11pt 0;
      border-top: 1px solid #DCD9D0;
    }
    .section-title {
      margin: 0 0 8pt;
      font-family: 'EB Garamond', Georgia, 'Times New Roman', serif;
      font-size: 12pt;
      font-weight: 500;
      color: #1B2430;
    }
    .voice-split-bar {
      display: flex;
      width: 100%;
      height: 8pt;
      border-radius: 2px;
      overflow: hidden;
      background: #E7E4DC;
      border: 1px solid #D3D0C7;
    }
    .voice-own {
      background: #1E4D7B;
      height: 100%;
    }
    .voice-quoted {
      background: #A98952;
      height: 100%;
    }
    .voice-legend {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 6pt;
      font-size: 8.3pt;
      color: #404B59;
    }
    .mono {
      font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
      font-variant-numeric: tabular-nums;
    }
    .stage-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.5pt;
    }
    .stage-table td {
      padding: 4.5pt 4pt;
      border-bottom: 1px solid #ECEAE3;
      vertical-align: middle;
    }
    .stage-table tr:last-child td {
      border-bottom: none;
    }
    .col-folio {
      width: 28pt;
      font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
      font-weight: 600;
      color: #1E4D7B;
    }
    .col-stage {
      width: 132pt;
      color: #1B2430;
      font-weight: 500;
    }
    .col-bar {
      width: auto;
      padding-inline: 8pt;
    }
    .bar-track {
      width: 100%;
      height: 5pt;
      background: #ECEAE3;
      border-radius: 2px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      background: #1E4D7B;
    }
    .col-time {
      width: 68pt;
      text-align: right;
      font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
      color: #1B2430;
    }
    .col-pct {
      width: 34pt;
      text-align: right;
      font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
      color: #54606E;
    }
    .apa-box {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12pt;
      padding: 9pt 11pt;
      border: 1px solid #DCD9D0;
      border-radius: 3px;
      background: #FAF9F6;
    }
    .status-ok {
      display: inline-block;
      padding: 2pt 7pt;
      border-radius: 3px;
      background: #E8F3EC;
      border: 1px solid #9EC4AA;
      color: #215732;
      font-size: 7.8pt;
      font-weight: 600;
      white-space: nowrap;
    }
    .status-warn {
      display: inline-block;
      padding: 2pt 7pt;
      border-radius: 3px;
      background: #FBF2E1;
      border: 1px solid #D3B070;
      color: #7A5110;
      font-size: 7.8pt;
      font-weight: 600;
      white-space: nowrap;
    }
    .apa-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 12pt;
      margin-top: 5pt;
      font-size: 8pt;
      color: #4A5563;
    }
    .colophon {
      margin-top: 12pt;
      padding-top: 10pt;
      border-top: 1px solid #D3D0C7;
      display: flex;
      justify-content: space-between;
      gap: 12pt;
      font-size: 7.5pt;
      color: #5C6775;
    }
  </style>
</head>
<body>
  <main class="cert-sheet">
    <header class="masthead">
      <div>
        <div class="brand-wordmark">Essais</div>
        <div class="brand-sub">Registro de Proceso de Autoría Académica</div>
      </div>
      <div class="folio-block">
        <div class="folio-code">Folio ${escapeHtml(summary.folioCode)}</div>
        <div>Registro local de trazabilidad</div>
      </div>
    </header>

    <section class="title-block">
      <span class="doc-kind-tag">${escapeHtml(summary.docTypeLabel)}</span>
      <h1 class="work-title">${escapeHtml(summary.title)}</h1>
      ${summary.subtitle ? `<p class="work-subtitle">${escapeHtml(summary.subtitle)}</p>` : ''}
    </section>

    <section class="meta-grid" aria-label="Metadatos del documento">
      ${metaRowsHtml}
    </section>

    <section class="kpi-grid" aria-label="Indicadores del proceso de elaboración">
      <div class="kpi-card">
        <div class="kpi-num">${escapeHtml(summary.totalActiveFormatted)}</div>
        <div class="kpi-label">Tiempo activo registrado</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-num">${summary.consultedSourcesCount} / ${summary.registeredSourcesCount}</div>
        <div class="kpi-label">Fuentes consultadas / guardadas</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-num">${summary.cardsExtractedCount}</div>
        <div class="kpi-label">Fichas y evidencias creadas</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-num">${summary.revisionsCount}</div>
        <div class="kpi-label">Revisiones registradas</div>
      </div>
    </section>

    <section class="section-block" aria-label="Balance de voz propia frente a citas textuales">
      <h2 class="section-title">Balance de voz propia y originalidad</h2>
      <div class="voice-split-bar" role="presentation">
        <div class="voice-own" style="width: ${summary.ownVoicePercent}%"></div>
        <div class="voice-quoted" style="width: ${summary.quotedPercent}%"></div>
      </div>
      <div class="voice-legend">
        <span><strong>Voz propia:</strong> <span class="mono">${summary.ownVoicePercent}%</span> (${summary.totalWords - summary.quotedWords} palabras)</span>
        <span><strong>Citas textuales:</strong> <span class="mono">${summary.quotedPercent}%</span> (${summary.quotedWords} palabras de ${summary.totalWords})</span>
      </div>
    </section>

    <section class="section-block" aria-label="Desglose de tiempo activo por etapa">
      <h2 class="section-title">Desglose de tiempo activo por etapa (I a VII)</h2>
      <table class="stage-table">
        <tbody>
          ${stageRowsHtml}
        </tbody>
      </table>
    </section>

    <section class="section-block" aria-label="Estado del verificador de citas APA 7">
      <h2 class="section-title">Estado del verificador de citas APA 7</h2>
      <div class="apa-box">
        <div>
          <div>${escapeHtml(summary.apaCitationStatus.summary)}</div>
          <div class="apa-metrics mono">
            <span>Citas detectadas: ${summary.apaCitationStatus.totalInTextCitations}</span>
            <span>Coincidentes: ${summary.apaCitationStatus.matchedCitationsCount}</span>
            <span>Sin referencia: ${summary.apaCitationStatus.missingInBibliographyCount}</span>
            <span>Referencias no citadas: ${summary.apaCitationStatus.uncitedReferencesCount}</span>
          </div>
        </div>
        <span class="${apaBadgeClass}">${escapeHtml(apaStatusLabel)}</span>
      </div>
    </section>

    <footer class="colophon">
      <span>Resumen orientativo del flujo de trabajo local en Essais. El folio FNV-1a es un identificador de trazabilidad interna, no una prueba criptográfica infalsificable.</span>
      <span class="mono">${escapeHtml(summary.documentDate)}</span>
    </footer>
  </main>
</body>
</html>`;
}

/**
 * Abre el cuadro de impresión/guardado PDF aislado (1 página exacta) con el
 * Registro de Proceso de Autoría del documento activo.
 */
export async function exportAuthorshipCertificatePdf(
  project: EssayProject,
  options?: {
    summary?: AuthorshipSummary;
    diagnostics?: DiagnosticReport;
    orphanReport?: OrphanCitationReport;
  }
): Promise<void> {
  if (typeof document === 'undefined') return;
  const html = buildAuthorshipCertificateHtml(project, options);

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

    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    window.setTimeout(cleanup, 60_000);
  } catch {
    cleanup();
    window.print();
  }
}
