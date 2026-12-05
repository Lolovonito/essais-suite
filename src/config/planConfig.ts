/**
 * Configuración de acceso de `essais-suite` (Edición Abierta y 100% Gratuita).
 * Todas las funciones, formatos académicos, carga de rúbricas, revisión por apartados
 * y simulador de sinodales permanecen permanentemente abiertos sin paywalls ni expiración.
 */

export const OPEN_EDITION = true;
export const DEMO_MODE = false;

export type PaidPlanTier = 'basic' | 'premium';
export type PlanTier = 'free' | PaidPlanTier;
export type LicenseStatus = 'active' | 'expired' | 'demo' | 'free';
export type LicensePreset = 'demo' | 'free' | 'basic' | 'premium' | 'expired';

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

export const OPEN_EDITION_PERMISSIONS: Readonly<LicensePermissions> = Object.freeze({
  canEdit: true,
  canCreate: true,
  canUseAi: true,
  canUseProAiReview: true,
  canUsePaidDocTypes: true,
  canUploadRubric: true,
  canPublishPublic: true,
  canExport: true,
  isReadOnly: false,
  badgeLabel: 'Edición Abierta',
});

export function createDefaultLicenseState(_demoMode = DEMO_MODE): LicenseState {
  return {
    tier: 'free',
    status: 'active',
    demoMode: false,
    updatedAt: new Date().toISOString(),
  };
}

export function createLicenseStateFromPreset(preset: LicensePreset): LicenseState {
  const now = new Date().toISOString();
  if (preset === 'demo') {
    return { tier: 'free', status: 'demo', demoMode: false, updatedAt: now };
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
    tier: 'free',
    status: 'expired',
    demoMode: false,
    expiresAt: now,
    updatedAt: now,
  };
}

/**
 * En la edición abierta `essais-suite`, todas las herramientas están habilitadas
 * sin cobros, licencias ni dependencias de `DEMO_MODE`.
 */
export function hasPaidPlanAccess(
  _state?: LicenseState | null,
  _options?: { demoMode?: boolean }
): boolean {
  return true;
}

/**
 * La revisión por apartados con IA (BYOK + respaldo local) está abierta para todos los usuarios.
 */
export function canUseProDocumentReview(
  _state?: LicenseState | null,
  _options?: { demoMode?: boolean }
): boolean {
  return true;
}

/**
 * El simulador de preguntas del docente y sinodales está abierto para todos los usuarios.
 */
export function canUseProDefenseSimulator(
  _state?: LicenseState | null,
  _options?: { demoMode?: boolean }
): boolean {
  return true;
}

export function resolveLicensePermissions(_state?: LicenseState | null): LicensePermissions {
  return { ...OPEN_EDITION_PERMISSIONS };
}
