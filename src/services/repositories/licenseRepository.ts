import {
  createDefaultLicenseState,
  createLicenseStateFromPreset,
  type LicensePreset,
  type LicenseState,
} from '../../config/planConfig.ts';

export interface LicenseRepository {
  getLicenseState(): Promise<LicenseState>;
  saveLicenseState(state: LicenseState): Promise<void>;
  applyPreset(preset: LicensePreset): Promise<LicenseState>;
}

/**
 * Repositorio de acceso para la edición abierta `essais-suite`.
 * Siempre entrega acceso completo y gratuito sin bloqueos ni expiración.
 */
export function createIndexedDbLicenseRepository(): LicenseRepository {
  let memoryState: LicenseState = createDefaultLicenseState();

  return {
    async getLicenseState(): Promise<LicenseState> {
      return memoryState;
    },

    async saveLicenseState(state: LicenseState): Promise<void> {
      memoryState = {
        ...state,
        status: 'active',
        demoMode: false,
        updatedAt: new Date().toISOString(),
      };
    },

    async applyPreset(preset: LicensePreset): Promise<LicenseState> {
      const next = createLicenseStateFromPreset(preset);
      memoryState = next;
      return next;
    },
  };
}

export const defaultLicenseRepository = createIndexedDbLicenseRepository();
