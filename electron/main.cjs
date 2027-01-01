const { app, BrowserWindow, Menu, dialog, ipcMain, net, shell } = require('electron');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const GITHUB_RELEASES_API_URL = 'https://api.github.com/repos/Nova-pn/enertech-pv-calculator-offline/releases/latest';
const GITHUB_RELEASES_PAGE_URL = 'https://github.com/Nova-pn/enertech-pv-calculator-offline/releases/latest';
const UPDATE_METADATA_URL = 'https://enertech-pv-calculator-offline.vercel.app/updates/latest.json';
const AUTO_CHECK_RETRY_MS = 5 * 60 * 1000;

let promptedVersion = null;
let isChecking = false;
let isDownloading = false;
let mainWindow = null;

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

function sendStatus(window, payload) {
  if (window && !window.isDestroyed() && window.webContents && !window.webContents.isDestroyed()) {
    window.webContents.send('enertech:update-status', payload);
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const fetcher = typeof net?.fetch === 'function' ? net.fetch.bind(net) : fetch;
    return await fetcher(url, {
      ...options,
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromGitHub() {
  const response = await fetchWithTimeout(
    GITHUB_RELEASES_API_URL,
    {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `EnerTech-PV-Calculator/${app.getVersion()}`,
      },
    },
    12000,
  );
  if (!response.ok) {
    throw new Error(`GitHub HTTP ${response.status}`);
  }
  const release = await response.json();
  const version = normalizeVersion(release?.tag_name || release?.name);
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const exeAsset = assets.find(
    (asset) => typeof asset?.name === 'string' && asset.name.toLowerCase().endsWith('.exe'),
  );
  if (!version || !exeAsset?.browser_download_url) {
    return null;
  }
  return {
    version,
    downloadUrl: exeAsset.browser_download_url,
    fileName: exeAsset.name,
    size: typeof exeAsset.size === 'number' ? exeAsset.size : 0,
    notes:
      typeof release.body === 'string' && release.body.trim()
        ? release.body.trim().slice(0, 700)
        : 'Une nouvelle version est prête à être installée.',
    source: 'github',
  };
}

async function fetchFromMetadata() {
  const response = await fetchWithTimeout(
    `${UPDATE_METADATA_URL}?t=${Date.now()}`,
    {
      headers: { 'User-Agent': `EnerTech-PV-Calculator/${app.getVersion()}` },
    },
    12000,
  );
  if (!response.ok) {
    throw new Error(`Vercel HTTP ${response.status}`);
  }
  const metadata = await response.json();
  const version = normalizeVersion(metadata?.version);
  const url = metadata?.windows?.url;
  if (!version || !url) return null;
  return {
    version,
    downloadUrl: url,
    fileName: `EnerTech PV calculator version ${version}.exe`,
    size: typeof metadata?.windows?.size === 'number' ? metadata.windows.size : 0,
    notes: Array.isArray(metadata.releaseNotes)
      ? metadata.releaseNotes.join('\n')
      : 'Une nouvelle version est prête à être installée.',
    source: 'vercel',
  };
}

async function fetchLatestReleaseInfo() {
  const results = await Promise.allSettled([fetchFromGitHub(), fetchFromMetadata()]);
  const candidates = [];
  const errors = [];

  for (const res of results) {
    if (res.status === 'fulfilled' && res.value) {
      candidates.push(res.value);
    } else if (res.status === 'rejected') {
      errors.push(res.reason?.message || String(res.reason));
    }
  }

  if (candidates.length === 0) {
    return { info: null, error: errors.join(' · ') || 'Aucune mise à jour trouvée.' };
  }

  // Pick the highest version; prefer GitHub asset URL on ties because it has the exact filename & size.
  candidates.sort(
    (a, b) => compareVersions(b.version, a.version) || (b.source === 'github' ? 1 : 0) - (a.source === 'github' ? 1 : 0),
  );
  return { info: candidates[0], error: null };
}

async function downloadFileWithProgress(url, destinationPath, expectedSize, onProgress) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10 * 60 * 1000);
  const fetcher = typeof net?.fetch === 'function' ? net.fetch.bind(net) : fetch;

  try {
    const response = await fetcher(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': `EnerTech-PV-Calculator/${app.getVersion()}` },
    });
    if (!response.ok || !response.body) {
      throw new Error(`HTTP ${response.status}`);
    }

    const headerLength = Number.parseInt(response.headers.get('content-length') || '0', 10);
    const totalBytes = headerLength > 0 ? headerLength : expectedSize || 0;

    await fsp.rm(destinationPath, { force: true });
    const fileStream = fs.createWriteStream(destinationPath);
    const reader = response.body.getReader();
    let receivedBytes = 0;
    let lastEmit = 0;

    await new Promise((resolve, reject) => {
      fileStream.on('error', reject);
      fileStream.on('finish', resolve);

      (async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              fileStream.end();
              break;
            }
            if (value) {
              receivedBytes += value.byteLength;
              if (!fileStream.write(Buffer.from(value))) {
                await new Promise((r) => fileStream.once('drain', r));
              }
              const now = Date.now();
              if (now - lastEmit > 150) {
                lastEmit = now;
                const percent = totalBytes > 0 ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100)) : null;
                onProgress(percent, receivedBytes, totalBytes);
              }
            }
          }
        } catch (err) {
          fileStream.destroy(err);
          reject(err);
        }
      })();
    });

    onProgress(100, receivedBytes, totalBytes || receivedBytes);
  } finally {
    clearTimeout(timer);
  }
}

async function downloadAndRunInstaller(window, info) {
  if (isDownloading) return;
  isDownloading = true;
  const safeName = path
    .basename(info.fileName || `EnerTech PV calculator version ${info.version}.exe`)
    .replace(/[^a-zA-Z0-9 ._-]/g, '-');
  const tempFilePath = path.join(app.getPath('temp'), safeName);

  try {
    sendStatus(window, { state: 'downloading', version: info.version, percent: 0 });
    if (window && !window.isDestroyed()) window.setProgressBar(0.02);

    await downloadFileWithProgress(info.downloadUrl, tempFilePath, info.size, (percent) => {
      sendStatus(window, { state: 'downloading', version: info.version, percent });
      if (window && !window.isDestroyed() && typeof percent === 'number') {
        window.setProgressBar(Math.max(0.02, percent / 100));
      }
    });

    if (window && !window.isDestroyed()) window.setProgressBar(-1);
    sendStatus(window, { state: 'launching', version: info.version, percent: 100 });

    const openError = await shell.openPath(tempFilePath);
    if (openError) {
      shell.showItemInFolder(tempFilePath);
      throw new Error(openError);
    }

    setTimeout(() => app.quit(), 2500);
  } catch (err) {
    if (window && !window.isDestroyed()) window.setProgressBar(-1);
    sendStatus(window, {
      state: 'error',
      version: info.version,
      message: err?.message || 'Téléchargement interrompu.',
    });
    await shell.openExternal(info.downloadUrl);
    if (window && !window.isDestroyed()) {
      await dialog.showMessageBox(window, {
        type: 'info',
        title: 'Téléchargement de la mise à jour',
        message: 'Le téléchargement automatique n’a pas pu aboutir. Le lien de téléchargement direct a été ouvert dans votre navigateur.',
        buttons: ['OK'],
        noLink: true,
      });
    }
  } finally {
    isDownloading = false;
  }
}

async function checkForWindowsUpdate(window, { manual = false } = {}) {
  if (!window || window.isDestroyed() || isChecking || isDownloading) {
    return { status: 'busy', currentVersion: app.getVersion() };
  }
  if (!app.isPackaged && !manual) {
    return { status: 'dev', currentVersion: app.getVersion() };
  }

  isChecking = true;
  if (manual) {
    promptedVersion = null;
    sendStatus(window, { state: 'checking' });
  }

  try {
    const currentVersion = app.getVersion();
    const { info, error } = await fetchLatestReleaseInfo();

    if (!info) {
      sendStatus(window, { state: 'idle' });
      if (manual) {
        const res = await dialog.showMessageBox(window, {
          type: 'warning',
          title: 'Vérification des mises à jour',
          message: 'Impossible de vérifier les mises à jour pour le moment.',
          detail: `Vérifiez votre connexion Internet puis réessayez.\n(${error || 'Serveur inaccessible'})`,
          buttons: ['Ouvrir la page de téléchargement', 'Fermer'],
          defaultId: 1,
          cancelId: 1,
          noLink: true,
        });
        if (res.response === 0) await shell.openExternal(GITHUB_RELEASES_PAGE_URL);
      }
      return { status: 'error', currentVersion, message: error || 'Serveur inaccessible.' };
    }

    if (compareVersions(info.version, currentVersion) <= 0) {
      sendStatus(window, { state: 'idle' });
      if (manual) {
        await dialog.showMessageBox(window, {
          type: 'info',
          title: 'Logiciel à jour',
          message: `Vous utilisez déjà la dernière version d’EnerTech PV Calculator (${currentVersion}).`,
          buttons: ['OK'],
          noLink: true,
        });
      }
      return { status: 'up-to-date', currentVersion, latestVersion: info.version };
    }

    if (!manual && promptedVersion === info.version) {
      sendStatus(window, { state: 'idle' });
      return { status: 'available', currentVersion, latestVersion: info.version };
    }
    promptedVersion = info.version;
    sendStatus(window, { state: 'available', version: info.version });

    const result = await dialog.showMessageBox(window, {
      type: 'question',
      title: 'Mise à jour disponible',
      message: `Une nouvelle version (${info.version}) d’EnerTech PV Calculator est disponible.\nVersion actuelle : ${currentVersion}\n\nVoulez-vous télécharger et installer la mise à jour maintenant ?`,
      detail: info.notes,
      buttons: ['Oui, mettre à jour', 'Non'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (result.response === 0) {
      void downloadAndRunInstaller(window, info);
    } else {
      sendStatus(window, { state: 'idle' });
    }
    return { status: 'available', currentVersion, latestVersion: info.version };
  } catch (err) {
    sendStatus(window, { state: 'idle' });
    return { status: 'error', currentVersion: app.getVersion(), message: err?.message || 'Erreur réseau.' };
  } finally {
    isChecking = false;
  }
}

ipcMain.handle('enertech:get-version', () => app.getVersion());
ipcMain.handle('enertech:check-update', () => checkForWindowsUpdate(mainWindow, { manual: true }));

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
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow = window;
  window.once('ready-to-show', () => window.show());
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });
  window.webContents.once('did-finish-load', () => {
    setTimeout(() => void checkForWindowsUpdate(window, { manual: false }), 3000);
  });
  Menu.setApplicationMenu(null);

  window.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  return window;
}

if (gotSingleInstanceLock) {
  app.whenReady().then(() => {
    app.setAppUserModelId('com.enertech.pvcalculator');
    createWindow();
    setInterval(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        void checkForWindowsUpdate(mainWindow, { manual: false });
      }
    }, AUTO_CHECK_RETRY_MS);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
