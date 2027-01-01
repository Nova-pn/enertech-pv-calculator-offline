/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare global {
  interface DesktopUpdateStatus {
    state: 'idle' | 'checking' | 'available' | 'downloading' | 'launching' | 'error';
    version?: string;
    percent?: number | null;
    message?: string;
  }

  interface EnerTechDesktopBridge {
    isDesktop: boolean;
    getVersion: () => Promise<string>;
    checkForUpdate: () => Promise<{ status: string; currentVersion: string; latestVersion?: string; message?: string }>;
    onUpdateStatus: (callback: (payload: DesktopUpdateStatus) => void) => () => void;
  }

  interface Window {
    enertechDesktop?: EnerTechDesktopBridge;
  }
}

export {};

