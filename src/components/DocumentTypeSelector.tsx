import React from 'react';
import {
  BookOpen,
  ClipboardList,
  Feather,
  FileText,
  GraduationCap,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getDocumentTypeSpec,
  PRIMARY_DOCUMENT_TYPES,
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
  license?: LicenseState;
  label?: string;
  showStructurePreview?: boolean;
  onChange: (next: DocumentKind) => void;
}

export const DocumentTypeSelector: React.FC<DocumentTypeSelectorProps> = ({
  value,
  label = 'Tipo de trabajo',
  showStructurePreview = true,
  onChange,
}) => {
  const selectedSpec = getDocumentTypeSpec(value);

  return (
    <div className="stack-xs">
      {label && <span className="field-label">{label}</span>}
      <div className="doc-type-grid" role="radiogroup" aria-label={label || 'Tipo de documento'}>
        {PRIMARY_DOCUMENT_TYPES.map((doc) => {
          const Icon = DOC_TYPE_ICONS[doc.id];
          const isSelected = value === doc.id;
          return (
            <div
              key={doc.id}
              className={`doc-type-card-shell ${isSelected ? 'is-selected' : ''}`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                className="doc-type-card"
                onClick={() => onChange(doc.id)}
              >
                <div className="doc-type-card-top">
                  <span className="doc-type-card-icon" aria-hidden="true">
                    <Icon size={15} strokeWidth={1.5} />
                  </span>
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
