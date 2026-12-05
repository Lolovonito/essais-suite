import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  Sparkles,
} from 'lucide-react';
import { getDocumentProfile } from '../config/documentProfiles.ts';
import type { LicensePermissions, LicenseState } from '../config/planConfig.ts';
import { mapExtractedDocumentToProject } from '../core/documentImporter.ts';
import type {
  AdvisorGuidelines,
  DocumentKind,
  DocumentReviewReport,
  EssayProject,
  RubricSourceFile,
  StageId,
  UserProfile,
} from '../core/types.ts';
import { analyzeAdvisorGuidelines } from '../services/ai/academicAi.ts';
import {
  analyzeDocumentBySections,
  buildLocalDocumentReviewFallback,
} from '../services/ai/documentReviewService.ts';
import { DocumentReviewPanel } from './DocumentReviewPanel.tsx';
import { DocumentTypeSelector } from './DocumentTypeSelector.tsx';
import { RubricDropzone } from './RubricDropzone.tsx';

interface DocumentUploadReviewViewProps {
  profile: UserProfile;
  license: LicenseState;
  permissions: LicensePermissions;
  onImportDocumentProject: (project: EssayProject) => Promise<EssayProject | null>;
  onUpdateProjectById: (
    projectId: string,
    updater: (prev: EssayProject) => EssayProject
  ) => void;
  onOpenProjectAtStage: (projectId: string, stage: StageId) => void;
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
}

export const DocumentUploadReviewView: React.FC<DocumentUploadReviewViewProps> = ({
  profile,
  license,
  permissions,
  onImportDocumentProject,
  onUpdateProjectById,
  onOpenProjectAtStage,
  onNotify,
}) => {
  const [selectedDocType, setSelectedDocType] = useState<DocumentKind>('ensayo');
  const [uploadedDoc, setUploadedDoc] = useState<RubricSourceFile | null>(null);

  const [showRubricPanel, setShowRubricPanel] = useState(false);
  const [rubricFile, setRubricFile] = useState<RubricSourceFile | null>(null);
  const [rubricText, setRubricText] = useState('');
  const [advisorGuidelines, setAdvisorGuidelines] = useState<AdvisorGuidelines | undefined>(
    undefined
  );
  const [analyzingRubric, setAnalyzingRubric] = useState(false);

  const [importedProjectId, setImportedProjectId] = useState<string | null>(null);
  const [reviewReport, setReviewReport] = useState<DocumentReviewReport | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const activeProfile = getDocumentProfile(selectedDocType);

  const resolveGuidelines = async (
    rawText: string,
    docType: DocumentKind
  ): Promise<AdvisorGuidelines | undefined> => {
    const clean = rawText.trim();
    if (!clean) return advisorGuidelines;
    setAnalyzingRubric(true);
    try {
      const res = await analyzeAdvisorGuidelines(clean, {
        documentTypeLabel: getDocumentProfile(docType).label,
      });
      setAdvisorGuidelines(res.guidelines);
      return res.guidelines;
    } catch {
      return advisorGuidelines;
    } finally {
      setAnalyzingRubric(false);
    }
  };

  const runSectionReview = async (
    targetProjectId: string,
    parsedFile: RubricSourceFile,
    docType: DocumentKind,
    guidelines?: AdvisorGuidelines,
    forceLocal = false
  ) => {
    setReviewLoading(true);
    setReviewError(null);
    try {
      const report = await analyzeDocumentBySections(
        {
          docType,
          sourceFileName: parsedFile.sourceFileName,
          extractedText: parsedFile.extractedText,
          advisorGuidelines: guidelines,
        },
        {
          license,
          forceLocal,
        }
      );
      setReviewReport(report);
      onUpdateProjectById(targetProjectId, (prev) => ({
        ...prev,
        documentReview: report,
      }));
      onNotify(
        `Revisión por apartados completada (${report.detectedSections.length} secciones evaluadas).`
      );
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : 'No pudimos completar el análisis de correcciones con IA en este momento.'
      );
    } finally {
      setReviewLoading(false);
    }
  };

  const handleDocumentParsed = async (parsed: RubricSourceFile) => {
    setUploadedDoc(parsed);
    setReviewReport(null);
    setReviewError(null);

    const effectiveGuidelines = rubricText.trim()
      ? await resolveGuidelines(rubricText, selectedDocType)
      : advisorGuidelines;

    const draftProject = mapExtractedDocumentToProject({
      parsedFile: parsed,
      docType: selectedDocType,
      profile,
      rubricFile: rubricFile ?? undefined,
      advisorGuidelines: effectiveGuidelines,
    });

    const saved = await onImportDocumentProject(draftProject);
    if (!saved) return;

    setImportedProjectId(saved.id);
    onNotify(
      `Documento «${parsed.sourceFileName}» importado como ${activeProfile.label} y guardado en tu biblioteca.`
    );

    await runSectionReview(saved.id, parsed, selectedDocType, effectiveGuidelines);
  };

  const handleToggleCorrection = (
    sectionId: string,
    correctionId: string,
    resolved: boolean
  ) => {
    setReviewReport((prev) => {
      if (!prev) return prev;
      const updated: DocumentReviewReport = {
        ...prev,
        detectedSections: prev.detectedSections.map((sec) =>
          sec.id !== sectionId
            ? sec
            : {
                ...sec,
                corrections: sec.corrections.map((c) =>
                  c.id === correctionId ? { ...c, resolved } : c
                ),
              }
        ),
      };
      if (importedProjectId) {
        onUpdateProjectById(importedProjectId, (proj) => ({
          ...proj,
          documentReview: updated,
        }));
      }
      return updated;
    });
  };

  const handleRubricFileParsed = async (parsed: RubricSourceFile) => {
    setRubricFile(parsed);
    setRubricText(parsed.extractedText);
    const nextGuidelines = await resolveGuidelines(parsed.extractedText, selectedDocType);
    if (importedProjectId && nextGuidelines) {
      onUpdateProjectById(importedProjectId, (prev) => ({
        ...prev,
        rubricFile: parsed,
        advisorGuidelines: nextGuidelines,
      }));
    }
    onNotify(`Rúbrica cargada: «${parsed.sourceFileName}».`);
  };

  const handleUseLocalFallback = () => {
    if (!uploadedDoc || !importedProjectId) return;
    const localReport = buildLocalDocumentReviewFallback({
      docType: selectedDocType,
      sourceFileName: uploadedDoc.sourceFileName,
      extractedText: uploadedDoc.extractedText,
      advisorGuidelines,
    });
    setReviewError(null);
    setReviewReport(localReport);
    onUpdateProjectById(importedProjectId, (prev) => ({
      ...prev,
      documentReview: localReport,
    }));
  };

  return (
    <div className="stack-lg institutional-shell">
      <div className="section-intro">
        <div className="row-between wrap-row">
          <h1 className="display-sub">Subir y revisar documento existente</h1>
          <span className="role-tag tag-example">Revisión por apartados activa</span>
        </div>
        <p className="muted-sm">
          Importa un borrador previo (<code>.pdf</code>, <code>.docx</code>, <code>.txt</code> o <code>.md</code>) para estructurarlo en las 7 etapas, conservar tus ediciones en local o nube y obtener correcciones accionables por apartado.
        </p>
      </div>

      <section className="surface-sheet stack-md" aria-label="Configurar tipo de documento y archivo">
        <DocumentTypeSelector
          value={selectedDocType}
          license={license}
          label="1. Elige el tipo de trabajo del documento que vas a subir"
          onChange={(nextType) => {
            setSelectedDocType(nextType);
            if (importedProjectId) {
              onUpdateProjectById(importedProjectId, (prev) => ({
                ...prev,
                meta: { ...prev.meta, documentType: nextType },
              }));
            }
          }}
        />

        <div className="stack-xs">
          <span className="field-label">
            2. Sube tu {activeProfile.label.toLowerCase()} (extracción 100% en cliente, máx. 10 MB)
          </span>
          <RubricDropzone
            value={uploadedDoc}
            disabled={reviewLoading}
            emptyTitle={`Arrastra tu ${activeProfile.label.toLowerCase()} aquí o selecciónalo`}
            helperText="Formatos aceptados: .pdf, .docx, .txt y .md (máx. 10 MB). El texto se organiza por apartados y se guarda en tu biblioteca."
            selectLabel="Subir documento"
            replaceLabel="Subir otro"
            ariaLabel={`Subir archivo de ${activeProfile.label}`}
            onParsed={handleDocumentParsed}
            onClear={() => {
              setUploadedDoc(null);
              setImportedProjectId(null);
              setReviewReport(null);
              setReviewError(null);
            }}
          />
        </div>

        <div className="surface-well stack-sm">
          <div className="row-between wrap-row">
            <div className="row-actions-compact">
              <ClipboardCheck size={15} strokeWidth={1.6} aria-hidden="true" />
              <span className="meta-label">
                Cruzar contra rúbrica o indicaciones del docente (opcional)
              </span>
            </div>
            <button
              type="button"
              className="action-outline sm"
              aria-expanded={showRubricPanel}
              onClick={() => setShowRubricPanel((v) => !v)}
            >
              {showRubricPanel ? (
                <>
                  <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" /> Ocultar rúbrica
                </>
              ) : (
                <>
                  <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" /> Adjuntar o pegar rúbrica
                </>
              )}
            </button>
          </div>

          {showRubricPanel && (
            <div className="stack-sm">
              <RubricDropzone
                compact
                value={rubricFile}
                disabled={analyzingRubric || reviewLoading}
                emptyTitle="Adjunta el archivo de rúbrica del docente (opcional)"
                helperText="Si adjuntas o pegas la rúbrica, la revisión por apartados verificará extensión, secciones y reglas APA 7 contra esos criterios."
                onParsed={handleRubricFileParsed}
                onClear={() => {
                  setRubricFile(null);
                  setRubricText('');
                  setAdvisorGuidelines(undefined);
                }}
              />

              <label className="clean-field">
                <span className="field-label">O pega las indicaciones del docente</span>
                <textarea
                  className="app-textarea"
                  rows={3}
                  placeholder={activeProfile.stage1.rubricPlaceholder}
                  value={rubricText}
                  onChange={(e) => setRubricText(e.target.value)}
                />
              </label>

              {rubricText.trim() && (
                <div className="row-end">
                  <button
                    type="button"
                    className="action-outline sm tone-accent"
                    disabled={analyzingRubric}
                    onClick={async () => {
                      const next = await resolveGuidelines(rubricText, selectedDocType);
                      if (importedProjectId && next) {
                        onUpdateProjectById(importedProjectId, (prev) => ({
                          ...prev,
                          advisorGuidelines: next,
                        }));
                        onNotify('Rúbrica vinculada al documento. Pulsa «Re-analizar» para cruzar criterios.');
                      }
                    }}
                  >
                    <Sparkles size={13} strokeWidth={1.5} aria-hidden="true" />
                    {analyzingRubric ? 'Extrayendo criterios…' : 'Aplicar rúbrica'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {importedProjectId && uploadedDoc && (
          <div className="editorial-note tone-success row-between wrap-row" role="status">
            <span className="row-actions-compact">
              <FileCheck2 size={16} strokeWidth={1.6} className="editorial-note-icon" aria-hidden="true" />
              <span>
                <strong>Guardado en tu biblioteca:</strong> «{uploadedDoc.sourceFileName}» mapeado a{' '}
                {activeProfile.label}.
              </span>
            </span>
            <div className="row-actions-compact wrap-row">
              <button
                type="button"
                className="action-outline sm"
                onClick={() => onOpenProjectAtStage(importedProjectId, 6)}
              >
                Abrir en Etapa VI (Escribir)
              </button>
              <button
                type="button"
                className="btn-primary sm"
                onClick={() => onOpenProjectAtStage(importedProjectId, 7)}
              >
                <span>Abrir en estudio</span>
                <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {uploadedDoc && (
        <DocumentReviewPanel
          review={reviewReport}
          loading={reviewLoading}
          error={reviewError}
          isReadOnly={permissions.isReadOnly}
          onToggleCorrection={handleToggleCorrection}
          onReanalyze={
            importedProjectId && uploadedDoc
              ? () => {
                  void (async () => {
                    const g = rubricText.trim()
                      ? await resolveGuidelines(rubricText, selectedDocType)
                      : advisorGuidelines;
                    await runSectionReview(importedProjectId, uploadedDoc, selectedDocType, g);
                  })();
                }
              : undefined
          }
          onUseLocalFallback={handleUseLocalFallback}
          onOpenInStudio={
            importedProjectId ? () => onOpenProjectAtStage(importedProjectId, 6) : undefined
          }
        />
      )}
    </div>
  );
};
