import { registerSW } from 'virtual:pwa-register';
import { Capacitor } from '@capacitor/core';

export const updateSW = Capacitor.isNativePlatform()
  ? (_reload = true) => undefined
  : registerSW({
      immediate: true,
      onNeedRefresh() {
        window.dispatchEvent(new Event('enertech:pwa-update-available'));
      },
      onOfflineReady() {
        window.dispatchEvent(new Event('enertech:pwa-offline-ready'));
      },
    });
