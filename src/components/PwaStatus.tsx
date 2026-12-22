import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { updateSW } from '../pwa';

export default function PwaStatus() {
  const { t } = useI18n();
  const [online, setOnline] = useState(() => navigator.onLine);
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    const showUpdate = () => setUpdateAvailable(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener('enertech:pwa-update-available', showUpdate);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('enertech:pwa-update-available', showUpdate);
    };
  }, []);

  if (online && !updateAvailable) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 flex justify-center pointer-events-none">
      <div className="pointer-events-auto flex max-w-xl flex-wrap items-center justify-center gap-3 rounded-md border border-forest-200 bg-white px-4 py-3 text-sm shadow-lg">
        {!online && <span className="text-forest-900">● {t('offlineMode')}</span>}
        {updateAvailable && <>
          <span className="text-ink/80">{t('updateAvailable')}</span>
          <button type="button" onClick={() => void updateSW(true)} className="rounded bg-forest-900 px-3 py-1.5 font-medium text-white hover:bg-forest-700">{t('updateNow')}</button>
        </>}
      </div>
    </div>
  );
}
