import React from 'react';
import {
  BookOpen,
  ClipboardList,
  Feather,
  FileText,
  GraduationCap,
  Lock,
  SlidersHorizontal,
} from 'lucide-react';
import {
  canAccessDocumentType,
  getDocumentTypeSpec,
  PRIMARY_DOCUMENT_TYPES,
  type DocumentTypeSpec,
} from '../config/documentTypes.ts';
import type { LicenseState } from '../config/planConfig.ts';
import type { DocumentKind } from '../core/types.ts';

const DOC_TYPE_ICONS: Record<
  DocumentKind,
  React.FC<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }>
> = {
  ensayo: Feather,
  tesis: GraduationCap,
  tesina: BookOpen,
  reporte_apa7: ClipboardList,
  documento_formato: SlidersHorizontal,
  investigacion: FileText,
  trabajo_academico: FileText,
};

interface DocumentTypeSelectorProps {
  value: DocumentKind;
  license: LicenseState;
  label?: string;
  showStructurePreview?: boolean;
  onChange: (next: DocumentKind) => void;
  onLockedSelect?: (spec: DocumentTypeSpec) => void;
}

export const DocumentTypeSelector: React.FC<DocumentTypeSelectorProps> = ({
  value,
  license,
  label = 'Tipo de trabajo',
  showStructurePreview = true,
  onChange,
  onLockedSelect,
}) => {
  const selectedSpec = getDocumentTypeSpec(value);

  const handleSelect = (doc: DocumentTypeSpec) => {
    if (!canAccessDocumentType(doc.id, license)) {
      onLockedSelect?.(doc);
      return;
    }
    onChange(doc.id);
  };

  return (
    <div className="stack-xs">
      {label && <span className="field-label">{label}</span>}
      <div className="doc-type-grid" role="radiogroup" aria-label={label || 'Tipo de documento'}>
        {PRIMARY_DOCUMENT_TYPES.map((doc) => {
          const Icon = DOC_TYPE_ICONS[doc.id];
          const isSelected = value === doc.id;
          const isLocked = doc.requiresPaidPlan && !canAccessDocumentType(doc.id, license);
          return (
            <div
              key={doc.id}
              className={`doc-type-card-shell ${isSelected ? 'is-selected' : ''}`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`doc-type-card ${isLocked ? 'is-locked' : ''}`}
                onClick={() => handleSelect(doc)}
              >
                <div className="doc-type-card-top">
                  <span className="doc-type-card-icon" aria-hidden="true">
                    <Icon size={15} strokeWidth={1.5} />
                  </span>
                  {doc.requiresPaidPlan ? (
                    <span className="doc-pro-badge">
                      {isLocked && <Lock size={10} strokeWidth={1.8} aria-hidden="true" />}
                      <span>{doc.accessBadge ?? 'Pro'}</span>
                    </span>
                  ) : (
                    <span className="doc-base-badge">Base</span>
                  )}
                </div>
                <div className="stack-xs">
                  <span className="doc-type-card-title">{doc.cardTitle}</span>
                  <span className="doc-type-card-desc">{doc.shortDesc}</span>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {showStructurePreview && (
        <div className="doc-structure-preview">
          <span className="muted-xs">
            <strong>Estructura esperada ({selectedSpec.cardTitle}):</strong>{' '}
            {selectedSpec.structureSummary}
          </span>
        </div>
      )}
    </div>
  );
};
