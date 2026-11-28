import { FormEvent, useState } from 'react';
import { useI18n } from '../i18n';
import { useLicense } from '../context/LicenseContext';

export default function LicenseGate() {
  const { t } = useI18n();
  const { error, isDemoMode, activate } = useLicense();
  const [licenseKey, setLicenseKey] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!licenseKey.trim()) return;
    setSubmitting(true);
    try { await activate(licenseKey); } catch { /* message rendered from context */ }
    finally { setSubmitting(false); }
  };

  const message = error === 'invalid' ? t('licenseInvalid')
    : error === 'already_active' ? t('licenseAlreadyActive')
    : error === 'network' ? t('licenseNetworkError')
    : error === 'expired' ? t('licenseExpired')
    : error === 'not_configured' ? t('licenseNotConfigured') : null;

  return (
    <main className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <section className="w-full max-w-xl rounded-xl border border-forest-200 bg-white p-6 shadow-sm sm:p-8" aria-labelledby="license-title">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-forest-700">EnerTech PV Calculator</p>
        <h1 id="license-title" className="font-display text-3xl font-semibold text-forest-950">{t('licenseRequired')}</h1>
        <p className="mt-4 leading-7 text-ink/75">{t('licenseDescription')}</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label htmlFor="license-key" className="block text-sm font-medium text-forest-950">{t('licenseKey')}</label>
          <input id="license-key" value={licenseKey} onChange={(event) => setLicenseKey(event.target.value)} autoComplete="off" spellCheck={false} className="w-full rounded-md border border-forest-300 bg-paper px-3 py-3 font-mono-num text-sm uppercase tracking-wide" placeholder={isDemoMode ? 'DEMO-ENERTECH' : 'XXXX-XXXX-XXXX'} />
          <button type="submit" disabled={submitting || !licenseKey.trim()} className="w-full rounded-md bg-forest-900 px-4 py-3 font-medium text-white transition hover:bg-forest-700 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? t('licenseActivating') : t('licenseActivate')}</button>
        </form>
        {message && <p role="alert" className="mt-4 rounded-md border border-alert/30 bg-red-50 px-3 py-3 text-sm text-alert">{message}</p>}
        <div className="mt-6 border-t border-forest-100 pt-5 text-sm leading-6 text-ink/60">
          <p>{t('licenseOfflineNote')}</p>
          {isDemoMode && <p className="mt-2 font-medium text-sun-dark">{t('licenseDemoWarning')}</p>}
        </div>
      </section>
    </main>
  );
}
