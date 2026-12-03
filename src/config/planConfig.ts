export const DEMO_MODE = true;

export type PlanTier = 'basic' | 'premium';
export type LicenseStatus = 'active' | 'expired' | 'demo';
export type LicensePreset = 'demo' | 'basic' | 'premium' | 'expired';

export interface PlanDefinition {
  id: PlanTier;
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
  canPublishPublic: boolean;
  canExport: boolean;
  isReadOnly: boolean;
  badgeLabel: string;
  restrictionReason?: string;
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  basic: {
    id: 'basic',
    name: 'Básico',
    tagline: 'Para redactar ensayos, tesis y trabajos académicos con rigor APA 7 sin distracciones.',
    regularPriceMxn: 200,
    openingDiscountMxn: 50,
    effectivePriceMxn: 150,
    billingCycleLabel: 'por trimestre',
    features: [
      'Flujo completo de 7 etapas sin conexión (IndexedDB)',
      'Buscador federado abierto (OpenAlex, Crossref, DOAJ, Wikipedia)',
      'Visor de lectura limpia y extracción de citas APA 7',
      'Diagramas Mermaid, tablas APA y exportación Word (.docx) / PDF',
      'Auditor local de clichés, ritmo y similitud contra tus fuentes',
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
      'Todo lo incluido en el plan Básico',
      'Asistente de indicaciones del docente y extracción de rúbricas (Etapa I)',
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

export function resolveLicensePermissions(state: LicenseState): LicensePermissions {
  if (state.status === 'expired') {
    return {
      canEdit: false,
      canCreate: false,
      canUseAi: false,
      canPublishPublic: false,
      canExport: true,
      isReadOnly: true,
      badgeLabel: 'Licencia vencida',
      restrictionReason:
        'Tu licencia venció. Puedes consultar y exportar todos tus documentos en Word, PDF o JSON, pero la edición y las herramientas de IA permanecen en pausa hasta renovar.',
    };
  }

  if (state.status === 'demo') {
    return {
      canEdit: true,
      canCreate: true,
      canUseAi: true,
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
    canPublishPublic: true,
    canExport: true,
    isReadOnly: false,
    badgeLabel: 'Plan Básico',
    restrictionReason: 'Las herramientas asistidas por IA están disponibles en el Plan Premium.',
  };
}
