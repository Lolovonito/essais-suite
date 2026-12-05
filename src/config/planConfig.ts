export const DEMO_MODE = true;

export type PaidPlanTier = 'basic' | 'premium';
export type PlanTier = 'free' | PaidPlanTier;
export type LicenseStatus = 'active' | 'expired' | 'demo' | 'free';
export type LicensePreset = 'demo' | 'free' | 'basic' | 'premium' | 'expired';

export interface PlanDefinition {
  id: PaidPlanTier;
  name: string;
  tagline: string;
  regularPriceMxn: number;
  openingDiscountMxn: number;
  effectivePriceMxn: number;
  billingCycleLabel: string;
  features: string[];
  highlighted?: boolean;
}

export interface LicenseState {
  tier: PlanTier;
  status: LicenseStatus;
  demoMode: boolean;
  expiresAt?: string;
  updatedAt: string;
}

export interface LicensePermissions {
  canEdit: boolean;
  canCreate: boolean;
  canUseAi: boolean;
  canUseProAiReview: boolean;
  canUsePaidDocTypes: boolean;
  canUploadRubric: boolean;
  canPublishPublic: boolean;
  canExport: boolean;
  isReadOnly: boolean;
  badgeLabel: string;
  restrictionReason?: string;
}

export const PLAN_CATALOG: Record<PaidPlanTier, PlanDefinition> = {
  basic: {
    id: 'basic',
    name: 'Básico',
    tagline: 'Para redactar ensayos, tesis, tesinas y reportes académicos con rigor APA 7 sin distracciones.',
    regularPriceMxn: 200,
    openingDiscountMxn: 50,
    effectivePriceMxn: 150,
    billingCycleLabel: 'por trimestre',
    features: [
      'Flujo completo de 7 etapas sin conexión (IndexedDB)',
      'Formatos avanzados: Tesis, Tesina, Reporte APA 7 y Documento con formato',
      'Subida local de archivos de rúbrica (.pdf, .docx, .txt, .md)',
      'Buscador federado abierto (OpenAlex, Crossref, DOAJ, Wikipedia)',
      'Diagramas Mermaid, tablas APA y exportación Word (.docx) / PDF',
    ],
  },
  premium: {
    id: 'premium',
    name: 'Premium',
    tagline: 'Todo lo del plan Básico más la suite de IA académica centrada en tu voz propia.',
    regularPriceMxn: 350,
    openingDiscountMxn: 50,
    effectivePriceMxn: 300,
    billingCycleLabel: 'por trimestre',
    highlighted: true,
    features: [
      'Todo lo incluido en el plan Básico (formatos avanzados y carga de rúbricas)',
      'Análisis automático con IA de indicaciones del docente y rúbricas (Etapa I)',
      'Auditoría accionable de correcciones del asesor párrafo a párrafo (Etapa VII)',
      'Co-redactor académico con IA: pulido de estilo, ritmo y cohesión',
      'Sugerencias asistidas de paráfrasis y citas APA 7',
    ],
  },
};

export const PLAN_LIST: PlanDefinition[] = [PLAN_CATALOG.basic, PLAN_CATALOG.premium];

export function createDefaultLicenseState(demoMode = DEMO_MODE): LicenseState {
  return {
    tier: demoMode ? 'premium' : 'basic',
    status: demoMode ? 'demo' : 'active',
    demoMode,
    updatedAt: new Date().toISOString(),
  };
}

export function createLicenseStateFromPreset(preset: LicensePreset): LicenseState {
  const now = new Date().toISOString();
  if (preset === 'demo') {
    return { tier: 'premium', status: 'demo', demoMode: true, updatedAt: now };
  }
  if (preset === 'free') {
    return { tier: 'free', status: 'free', demoMode: false, updatedAt: now };
  }
  if (preset === 'basic') {
    return { tier: 'basic', status: 'active', demoMode: false, updatedAt: now };
  }
  if (preset === 'premium') {
    return { tier: 'premium', status: 'active', demoMode: false, updatedAt: now };
  }
  return {
    tier: 'basic',
    status: 'expired',
    demoMode: false,
    expiresAt: now,
    updatedAt: now,
  };
}

export function hasPaidPlanAccess(
  state?: LicenseState | null,
  options?: { demoMode?: boolean }
): boolean {
  if (options?.demoMode === true) return true;
  if (!state) return false;
  if (state.status === 'expired' || state.status === 'free' || state.tier === 'free') {
    return false;
  }
  if (state.status === 'demo' || state.demoMode) {
    return options?.demoMode !== false;
  }
  return state.status === 'active' && (state.tier === 'basic' || state.tier === 'premium');
}

/**
 * Control de acceso exclusivo Pro / Premium (o `DEMO_MODE === true`) para funciones de IA avanzada,
 * como el análisis automático de correcciones por apartado al subir un documento.
 */
export function canUseProDocumentReview(
  state?: LicenseState | null,
  options?: { demoMode?: boolean }
): boolean {
  if (options?.demoMode === true) return true;
  if (!state) return false;
  if (state.status === 'expired' || state.status === 'free' || state.tier === 'free') {
    return false;
  }
  if (state.status === 'demo' || state.demoMode) {
    return options?.demoMode !== false;
  }
  return state.status === 'active' && state.tier === 'premium';
}

/**
 * Control de acceso exclusivo Pro / Premium (o `DEMO_MODE === true`) para el Simulador
 * de preguntas del docente / sinodales en la Etapa VII.
 */
export function canUseProDefenseSimulator(
  state?: LicenseState | null,
  options?: { demoMode?: boolean }
): boolean {
  return canUseProDocumentReview(state, options);
}

export function resolveLicensePermissions(state: LicenseState): LicensePermissions {
  if (state.status === 'expired') {
    return {
      canEdit: false,
      canCreate: false,
      canUseAi: false,
      canUseProAiReview: false,
      canUsePaidDocTypes: false,
      canUploadRubric: false,
      canPublishPublic: false,
      canExport: true,
      isReadOnly: true,
      badgeLabel: 'Licencia vencida',
      restrictionReason:
        'Tu licencia venció. Puedes consultar y exportar todos tus documentos en Word, PDF o JSON, pero la edición y las herramientas de IA permanecen en pausa hasta renovar.',
    };
  }

  if (state.status === 'free' || state.tier === 'free') {
    return {
      canEdit: true,
      canCreate: true,
      canUseAi: false,
      canUseProAiReview: false,
      canUsePaidDocTypes: false,
      canUploadRubric: false,
      canPublishPublic: true,
      canExport: true,
      isReadOnly: false,
      badgeLabel: 'Plan Gratuito',
      restrictionReason:
        'El plan gratuito incluye Ensayos académicos en 7 etapas. Tesis, Tesina, Reporte APA 7, Documento con formato y la carga automática de rúbricas requieren un plan de paga.',
    };
  }

  if (state.status === 'demo') {
    return {
      canEdit: true,
      canCreate: true,
      canUseAi: true,
      canUseProAiReview: true,
      canUsePaidDocTypes: true,
      canUploadRubric: true,
      canPublishPublic: true,
      canExport: true,
      isReadOnly: false,
      badgeLabel: 'Modo Demo (Premium activo)',
    };
  }

  if (state.tier === 'premium') {
    return {
      canEdit: true,
      canCreate: true,
      canUseAi: true,
      canUseProAiReview: true,
      canUsePaidDocTypes: true,
      canUploadRubric: true,
      canPublishPublic: true,
      canExport: true,
      isReadOnly: false,
      badgeLabel: 'Plan Premium',
    };
  }

  return {
    canEdit: true,
    canCreate: true,
    canUseAi: false,
    canUseProAiReview: false,
    canUsePaidDocTypes: true,
    canUploadRubric: true,
    canPublishPublic: true,
    canExport: true,
    isReadOnly: false,
    badgeLabel: 'Plan Básico',
    restrictionReason: 'Las herramientas asistidas por IA están disponibles en el Plan Premium.',
  };
}
