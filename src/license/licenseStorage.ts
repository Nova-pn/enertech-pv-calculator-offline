export const LICENSE_STORAGE_KEY = 'enertech-license-activation-v1';

export interface StoredActivation {
  licenseKey: string;
  installationId: string;
  activatedAt: string;
  expiresAt: string | null;
  token: string;
  mode: 'demo' | 'remote';
}

export function loadStoredActivation(): StoredActivation | null {
  try {
    const raw = localStorage.getItem(LICENSE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredActivation>;
    if (
      typeof parsed.licenseKey !== 'string' ||
      typeof parsed.installationId !== 'string' ||
      typeof parsed.activatedAt !== 'string' ||
      typeof parsed.token !== 'string' ||
      (parsed.expiresAt !== null && typeof parsed.expiresAt !== 'string') ||
      (parsed.mode !== 'demo' && parsed.mode !== 'remote')
    ) return null;
    return parsed as StoredActivation;
  } catch {
    return null;
  }
}

export function saveStoredActivation(activation: StoredActivation): void {
  localStorage.setItem(LICENSE_STORAGE_KEY, JSON.stringify(activation));
}

export function clearStoredActivation(): void {
  localStorage.removeItem(LICENSE_STORAGE_KEY);
}

export function isActivationExpired(activation: StoredActivation, now = Date.now()): boolean {
  return activation.expiresAt !== null && Date.parse(activation.expiresAt) <= now;
}

export function getOrCreateInstallationId(): string {
  const key = 'enertech-license-installation-id-v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
