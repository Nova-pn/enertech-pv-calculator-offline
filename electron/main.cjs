const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const GITHUB_RELEASES_API_URL = 'https://api.github.com/repos/Nova-pn/enertech-pv-calculator-offline/releases/latest';
const UPDATE_METADATA_FALLBACK_URL = 'https://enertech-pv-calculator-offline.vercel.app/updates/latest.json';

let promptedVersion = null;

function normalizeVersion(raw) {
  return String(raw || '').trim().replace(/^v/i, '');
}

function compareVersions(left, right) {
  const a = normalizeVersion(left).split('.').map((part) => Number.parseInt(part, 10) || 0);
  const b = normalizeVersion(right).split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) - (b[index] || 0);
  }
  return 0;
}

async function fetchLatestReleaseInfo() {
  try {
    const response = await fetch(GITHUB_RELEASES_API_URL, {
      signal: AbortSignal.timeout(7000),
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'EnerTech-PV-Calculator',
      },
    });
    if (response.ok) {
      const release = await response.json();
      const version = normalizeVersion(release?.tag_name || release?.name);
      const assets = Array.isArray(release?.assets) ? release.assets : [];
      const exeAsset = assets.find((asset) => typeof asset?.name === 'string' && asset.name.toLowerCase().endsWith('.exe'));
      if (version && exeAsset?.browser_download_url) {
        return {
          version,
          downloadUrl: exeAsset.browser_download_url,
          fileName: exeAsset.name,
          notes: typeof release.body === 'string' && release.body.trim()
            ? release.body.trim().slice(0, 600)
            : 'Une nouvelle version est prête à être installée.',
        };
      }
    }
  } catch {
    // Fallback below when GitHub API is unreachable or rate-limited.
  }

  const fallback = await fetch(UPDATE_METADATA_FALLBACK_URL, {
    signal: AbortSignal.timeout(5000),
    cache: 'no-store',
  });
  if (!fallback.ok) return null;
  const metadata = await fallback.json();
  const version = normalizeVersion(metadata?.version);
  const url = metadata?.windows?.url;
  if (!version || !url) return null;
  return {
    version,
    downloadUrl: url,
    fileName: `EnerTech PV calculator version ${version}.exe`,
    notes: Array.isArray(metadata.releaseNotes)
      ? metadata.releaseNotes.join('\n')
      : 'Une nouvelle version est prête à être installée.',
  };
}

async function downloadAndRunInstaller(window, info) {
  const safeName = path.basename(info.fileName || `EnerTech PV calculator version ${info.version}.exe`).replace(/[^a-zA-Z0-9 ._-]/g, '-');
  const tempFilePath = path.join(app.getPath('temp'), safeName);

  try {
    const response = await fetch(info.downloadUrl, {
      redirect: 'follow',
      signal: AbortSignal.timeout(120000),
      headers: { 'User-Agent': 'EnerTech-PV-Calculator' },
    });
    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status}`);
    }

    await fsp.rm(tempFilePath, { force: true });
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(tempFilePath));

    const openError = await shell.openPath(tempFilePath);
    if (openError) {
      throw new Error(openError);
    }

    setTimeout(() => app.quit(), 800);
  } catch {
    // If direct download or launch fails, open the release installer link in the browser.
    await shell.openExternal(info.downloadUrl);
    if (window && !window.isDestroyed()) {
      await dialog.showMessageBox(window, {
        type: 'info',
        title: 'Téléchargement de la mise à jour',
        message: 'Le téléchargement automatique n’a pas pu aboutir. Le lien a été ouvert dans votre navigateur.',
        buttons: ['OK'],
        noLink: true,
      });
    }
  }
}

async function checkForWindowsUpdate(window) {
  if (!app.isPackaged || !window || window.isDestroyed()) return;
  try {
    const info = await fetchLatestReleaseInfo();
    if (!info) return;
    if (compareVersions(info.version, app.getVersion()) <= 0) return;
    if (promptedVersion === info.version) return;
    promptedVersion = info.version;

    const result = await dialog.showMessageBox(window, {
      type: 'question',
      title: 'Mise à jour disponible',
      message: `Une nouvelle version (${info.version}) d’EnerTech PV Calculator est disponible. Voulez-vous mettre à jour maintenant ?`,
      detail: info.notes,
      buttons: ['Oui', 'Non'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (result.response === 0) {
      await downloadAndRunInstaller(window, info);
    }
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
    icon: path.join(app.getAppPath(), 'dist', 'icons', 'icon-512.png'),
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
