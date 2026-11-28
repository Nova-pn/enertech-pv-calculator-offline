import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clearStoredActivation, loadStoredActivation, type StoredActivation } from '../license/licenseStorage';
import { createLicenseService, getInstallationIdForActivation, LicenseServiceError, type LicenseFailure } from '../license/licenseService';

export type LicenseStatus = 'loading' | 'absent' | 'active' | 'error';

interface LicenseContextValue {
  status: LicenseStatus;
  activation: StoredActivation | null;
  error: LicenseFailure | null;
  isDemoMode: boolean;
  activate: (licenseKey: string) => Promise<void>;
  deactivateLocally: () => void;
}

const LicenseContext = createContext<LicenseContextValue | null>(null);
const service = createLicenseService();

export function LicenseProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<LicenseStatus>('loading');
  const [activation, setActivation] = useState<StoredActivation | null>(null);
  const [error, setError] = useState<LicenseFailure | null>(null);

  useEffect(() => {
    let cancelled = false;
    const stored = loadStoredActivation();
    if (!stored) {
      setStatus('absent');
      return;
    }
    service.validate(stored).then(() => {
      if (!cancelled) { setActivation(stored); setStatus('active'); }
    }).catch((reason: unknown) => {
      if (!cancelled) {
        setActivation(null);
        setError(reason instanceof LicenseServiceError ? reason.reason : 'network');
        setStatus('error');
      }
    });
    return () => { cancelled = true; };
  }, []);

  const activate = useCallback(async (licenseKey: string) => {
    setError(null);
    try {
      const next = await service.activate({ licenseKey, installationId: getInstallationIdForActivation() });
      setActivation(next);
      setStatus('active');
    } catch (reason: unknown) {
      setError(reason instanceof LicenseServiceError ? reason.reason : 'network');
      setStatus('error');
      throw reason;
    }
  }, []);

  const deactivateLocally = useCallback(() => {
    clearStoredActivation();
    setActivation(null);
    setError(null);
    setStatus('absent');
  }, []);

  const value = useMemo(() => ({ status, activation, error, isDemoMode: service.mode === 'demo', activate, deactivateLocally }), [status, activation, error, activate, deactivateLocally]);
  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>;
}

export function useLicense() {
  const context = useContext(LicenseContext);
  if (!context) throw new Error('useLicense doit être utilisé dans un LicenseProvider');
  return context;
}
