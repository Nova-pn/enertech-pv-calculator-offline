import {
  getOrCreateInstallationId,
  isActivationExpired,
  loadStoredActivation,
  saveStoredActivation,
  type StoredActivation,
} from './licenseStorage';

export type LicenseFailure = 'invalid' | 'already_active' | 'network' | 'not_configured' | 'expired';

export interface LicenseActivationInput {
  licenseKey: string;
  installationId: string;
}

export interface LicenseService {
  readonly mode: 'demo' | 'remote' | 'unconfigured';
  activate(input: LicenseActivationInput): Promise<StoredActivation>;
  validate(activation: StoredActivation): Promise<void>;
}

export class LicenseServiceError extends Error {
  constructor(public readonly reason: LicenseFailure, message: string) {
    super(message);
    this.name = 'LicenseServiceError';
  }
}

/**
 * Adapter temporaire : le service réel devra vérifier la licence côté serveur et
 * retourner un jeton signé. Aucun secret ni générateur de licences ne doit vivre
 * dans le frontend.
 */
export function createLicenseService(): LicenseService {
  const demoEnabled = import.meta.env.DEV && import.meta.env.VITE_LICENSE_DEMO === 'true';
  if (demoEnabled) return createDemoLicenseService();
  return {
    mode: import.meta.env.VITE_LICENSE_API_URL ? 'remote' : 'unconfigured',
    async activate() {
      throw new LicenseServiceError(
        import.meta.env.VITE_LICENSE_API_URL ? 'network' : 'not_configured',
        import.meta.env.VITE_LICENSE_API_URL
          ? 'Le service de licences distant n’est pas encore relié à cette version.'
          : 'Le service de licences n’est pas encore configuré. Aucun accès métier ne peut être accordé localement.',
      );
    },
    async validate() {
      throw new LicenseServiceError('not_configured', 'La validation distante n’est pas encore configurée.');
    },
  };
}

export function createDemoLicenseService(): LicenseService {
  return {
    mode: 'demo',
    async activate({ licenseKey, installationId }) {
      if (licenseKey.trim().toUpperCase() !== 'DEMO-ENERTECH') {
        throw new LicenseServiceError('invalid', 'Clé de démonstration invalide.');
      }
      const existing = loadStoredActivation();
      if (existing && existing.installationId !== installationId) {
        throw new LicenseServiceError('already_active', 'Cette licence de démonstration est déjà activée sur une autre installation.');
      }
      const activation: StoredActivation = {
        licenseKey: licenseKey.trim(),
        installationId,
        activatedAt: new Date().toISOString(),
        expiresAt: null,
        token: `demo-only:${installationId}`,
        mode: 'demo',
      };
      saveStoredActivation(activation);
      return activation;
    },
    async validate(activation) {
      if (activation.mode !== 'demo' || isActivationExpired(activation)) {
        throw new LicenseServiceError('expired', 'La licence enregistrée n’est plus valide.');
      }
    },
  };
}

export function getInstallationIdForActivation(): string {
  return getOrCreateInstallationId();
}
