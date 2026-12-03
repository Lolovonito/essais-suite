import React from 'react';
import { ArrowRight, Check, Crown, X } from 'lucide-react';
import { ModalDialog } from './ui/ModalDialog.tsx';

interface PaidFeatureDialogProps {
  open: boolean;
  featureTitle: string;
  featureDescription?: string;
  onClose: () => void;
  onGoToPlans: () => void;
}

const INCLUDED_BENEFITS = [
  'Análisis automático de rúbricas y guías (.pdf, .docx, .txt, .md) 100% en tu navegador',
  'Estructura APA 7 avanzada para Tesis, Tesina, Reporte APA 7 y Documento con formato',
  'Adaptación dinámica de etapas, secciones sugeridas y plantilla de exportación Word (.docx)',
];

export const PaidFeatureDialog: React.FC<PaidFeatureDialogProps> = ({
  open,
  featureTitle,
  featureDescription,
  onClose,
  onGoToPlans,
}) => {
  return (
    <ModalDialog
      open={open}
      label={`Acceso Pro: ${featureTitle}`}
      onClose={onClose}
    >
      <div className="dialog-surface stack-md paywall-dialog">
        <div className="row-between">
          <div className="row-actions-compact">
            <span className="paywall-icon-frame" aria-hidden="true">
              <Crown size={17} strokeWidth={1.5} />
            </span>
            <div className="stack-xs">
              <span className="doc-pro-badge">Plan de paga</span>
              <h2 className="section-heading">{featureTitle}</h2>
            </div>
          </div>
          <button
            type="button"
            className="icon-action sm"
            onClick={onClose}
            aria-label="Cerrar diálogo de planes"
          >
            <X size={17} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="muted-sm">
          {featureDescription ||
            'Este formato forma parte de los planes de paga de Essais e incluye análisis automático de rúbrica y estructura APA 7 avanzada.'}
        </p>

        <div className="paywall-benefit-well">
          <ul className="plan-feature-list">
            {INCLUDED_BENEFITS.map((benefit) => (
              <li key={benefit}>
                <Check size={15} strokeWidth={1.7} aria-hidden="true" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="muted-xs">
          Tu acceso gratuito siempre incluye el flujo completo de 7 etapas para Ensayos académicos y la exportación local de tus archivos.
        </p>

        <div className="row-end wrap-row">
          <button type="button" className="action-outline" onClick={onClose}>
            Seguir con Ensayo
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onClose();
              onGoToPlans();
            }}
          >
            <span>Ver planes y licencias</span>
            <ArrowRight size={15} strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
