import React, { useMemo, useState } from 'react';
import { Award, FileCheck2, Printer } from 'lucide-react';
import type { DiagnosticReport, EssayProject } from '../core/types.ts';
import { exportAuthorshipCertificatePdf } from '../services/export/authorshipCertificate.ts';
import { buildAuthorshipSummary } from '../services/metrics/authorshipTracker.ts';

interface AuthorshipProcessPanelProps {
  project: EssayProject;
  diagnostics: DiagnosticReport;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const AuthorshipProcessPanel: React.FC<AuthorshipProcessPanelProps> = ({
  project,
  diagnostics,
  onNotify,
}) => {
  const [exporting, setExporting] = useState(false);
  const [showStages, setShowStages] = useState(false);

  const summary = useMemo(
    () => buildAuthorshipSummary(project, { diagnostics }),
    [project, diagnostics]
  );

  const handleDownloadCertificate = async () => {
    setExporting(true);
    try {
      await exportAuthorshipCertificatePdf(project, { summary, diagnostics });
      onNotify('Registro de Proceso de Autoría listo para guardar como PDF.');
    } catch {
      onNotify('No pudimos preparar el registro PDF en este momento.', { tone: 'error' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <section
      className="surface-well stack-md no-print"
      aria-label="Registro de proceso de autoría"
    >
      <div className="row-between wrap-row">
        <div className="row-actions-compact">
          <Award size={15} strokeWidth={1.6} aria-hidden="true" />
          <h2 className="section-heading">Registro de Proceso de Autoría</h2>
          <span className="role-tag mono-num">{summary.folioCode}</span>
        </div>
        <button
          type="button"
          className="action-outline sm"
          aria-expanded={showStages}
          onClick={() => setShowStages((v) => !v)}
        >
          {showStages ? 'Ocultar etapas' : 'Ver etapas'}
        </button>
      </div>

      <p className="muted-xs">
        Evidencia local y sobria de cómo investigaste, fichaste y redactaste tu documento con voz propia.
      </p>

      <div className="authorship-kpi-grid">
        <div className="authorship-kpi">
          <strong className="mono-num">{summary.totalActiveFormatted}</strong>
          <span>Tiempo activo</span>
        </div>
        <div className="authorship-kpi">
          <strong className="mono-num">
            {summary.consultedSourcesCount}/{summary.registeredSourcesCount}
          </strong>
          <span>Fuentes leídas</span>
        </div>
        <div className="authorship-kpi">
          <strong className="mono-num">{summary.cardsExtractedCount}</strong>
          <span>Fichas creadas</span>
        </div>
        <div className="authorship-kpi">
          <strong className="mono-num">{summary.ownVoicePercent}%</strong>
          <span>Voz propia</span>
        </div>
      </div>

      {showStages && (
        <div className="authorship-stage-list">
          {summary.stageBreakdown.map((item) => (
            <div key={item.stage} className="authorship-stage-row">
              <span className="mono-num authorship-stage-roman">{item.roman}</span>
              <span className="authorship-stage-label">{item.label}</span>
              <div className="meter-track authorship-stage-bar" aria-hidden="true">
                <div
                  className="meter-fill"
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, item.sharePercent / 100))})`,
                  }}
                />
              </div>
              <span className="mono-num muted-xs authorship-stage-time">{item.formatted}</span>
            </div>
          ))}
          <div className="row-between muted-xs">
            <span>Revisiones registradas: {summary.revisionsCount}</span>
            <span className="row-actions-compact">
              <FileCheck2 size={12} strokeWidth={1.6} aria-hidden="true" />
              {summary.apaCitationStatus.isClean ? 'APA 7 sin huérfanas' : 'APA 7 con avisos'}
            </span>
          </div>
        </div>
      )}

      <button
        type="button"
        className="action-outline sm full-w"
        disabled={exporting}
        onClick={handleDownloadCertificate}
      >
        <Printer size={14} strokeWidth={1.6} aria-hidden="true" />
        <span>
          {exporting
            ? 'Preparando registro PDF…'
            : 'Descargar Registro de Proceso de Autoría (PDF)'}
        </span>
      </button>

      <p className="muted-xs">
        Resumen orientativo del flujo de trabajo local. El folio FNV-1a es un identificador de
        trazabilidad interna, no una prueba criptográfica infalsificable.
      </p>
    </section>
  );
};
