import { beforeEach, describe, expect, it } from 'vitest';
import { clearStoredActivation, loadStoredActivation } from './licenseStorage';
import { createDemoLicenseService } from './licenseService';

function installLocalStorage() {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  } });
}

describe('license adapter', () => {
  beforeEach(() => { installLocalStorage(); clearStoredActivation(); });

  it('active une licence de démonstration localement sans toucher aux projets', async () => {
    const activation = await createDemoLicenseService().activate({ licenseKey: 'DEMO-ENERTECH', installationId: 'installation-1' });
    expect(activation.mode).toBe('demo');
    expect(loadStoredActivation()?.installationId).toBe('installation-1');
  });

  it('refuse une clé invalide', async () => {
    await expect(createDemoLicenseService().activate({ licenseKey: 'FAUSSE-CLE', installationId: 'installation-1' }))
      .rejects.toMatchObject({ reason: 'invalid' });
  });

  it('valide une activation locale puis refuse une activation expirée', async () => {
    const service = createDemoLicenseService();
    const activation = await service.activate({ licenseKey: 'DEMO-ENERTECH', installationId: 'installation-1' });
    await expect(service.validate(activation)).resolves.toBeUndefined();
    await expect(service.validate({ ...activation, expiresAt: '2000-01-01T00:00:00.000Z' }))
      .rejects.toMatchObject({ reason: 'expired' });
  });
});
