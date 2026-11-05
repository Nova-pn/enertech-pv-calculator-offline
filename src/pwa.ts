import { registerSW } from 'virtual:pwa-register';

export const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new Event('enertech:pwa-update-available'));
  },
  onOfflineReady() {
    window.dispatchEvent(new Event('enertech:pwa-offline-ready'));
  },
});
