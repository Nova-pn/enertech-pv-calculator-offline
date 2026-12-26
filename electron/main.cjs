const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const path = require('node:path');

const UPDATE_METADATA_URL = 'https://enertech-pv-calculator-offline.vercel.app/updates/latest.json';

function compareVersions(left, right) {
  const a = String(left).split('.').map((part) => Number.parseInt(part, 10) || 0);
  const b = String(right).split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) - (b[index] || 0);
  }
  return 0;
}

async function checkForWindowsUpdate(window) {
  if (!app.isPackaged || !window || window.isDestroyed()) return;
  try {
    const response = await fetch(UPDATE_METADATA_URL, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) return;
    const metadata = await response.json();
    if (!metadata?.version || !metadata?.windows?.url) return;
    if (compareVersions(metadata.version, app.getVersion()) <= 0) return;

    const result = await dialog.showMessageBox(window, {
      type: 'info',
      title: 'Mise à jour disponible',
      message: `La version ${metadata.version} d’EnerTech PV Calculator est disponible.`,
      detail: Array.isArray(metadata.releaseNotes) ? metadata.releaseNotes.join('\n') : 'Une nouvelle version peut être téléchargée.',
      buttons: ['Télécharger maintenant', 'Plus tard'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (result.response === 0) await shell.openExternal(metadata.windows.url);
  } catch {
    // La connexion est facultative : une erreur de réseau ne doit jamais empêcher l’utilisation hors ligne.
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 700,
    backgroundColor: '#f6f5ef',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.once('ready-to-show', () => window.show());
  Menu.setApplicationMenu(null);

  // app.getAppPath() points to the installed application (including app.asar),
  // never to the checkout folder or a temporary extraction directory.
  window.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  return window;
}

if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
    app.setAppUserModelId('com.enertech.pvcalculator');
    const window = createWindow();
    setTimeout(() => void checkForWindowsUpdate(window), 4000);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
