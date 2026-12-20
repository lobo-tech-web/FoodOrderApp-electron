const { app, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const { autoUpdater } = require('electron-updater');

const INITIAL_UPDATE_CHECK_DELAY_MS = 1000;
const UPDATE_INTERVAL_MS = 4 * 60 * 60 * 1000;
const UPDATE_FEED = {
  provider: 'github',
  owner: 'lobo-tech-web',
  repo: 'FoodOrderApp-electron',
  releaseType: 'release',
};
let initialized = false;
let checkingForUpdates = false;
let activeCheckMode = 'background';
let pendingUpdate = null;
let installing = false;
let manualCheckRequested = false;
let errorReported = false;
let updateWindow = null;
let notifiedVersion = null;

autoUpdater.autoDownload = true;
// Instalar únicamente mediante una confirmación explícita en la interfaz.
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowDowngrade = false;

const writeUpdateLog = (message, error) => {
  try {
    const logPath = path.join(app.getPath('userData'), 'update.log');
    const detail = error ? ` ${error.stack || error.message || error}` : '';
    fs.appendFileSync(
      logPath,
      `[${new Date().toISOString()}] ${message}${detail}\n`,
      'utf8'
    );
  } catch {
    // Logging must never interrupt update checks.
  }
};

autoUpdater.logger = {
  info: (message) => writeUpdateLog(`info: ${message}`),
  warn: (message) => writeUpdateLog(`warn: ${message}`),
  error: (message) => writeUpdateLog(`error: ${message}`),
  debug: (message) => writeUpdateLog(`debug: ${message}`),
};

const showMessage = (mainWindow, options) => {
  if (!mainWindow || mainWindow.isDestroyed()) return Promise.resolve();
  return dialog.showMessageBox(mainWindow, options);
};

const sendUpdateStatus = (mainWindow, payload) => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  mainWindow.webContents.send('update-status', payload);
  return true;
};

const notificationStatePath = () => path.join(app.getPath('userData'), 'update-notifications.json');
const notifyReady = (mainWindow, { manual = false } = {}) => {
  if (!pendingUpdate || installing) return;
  const version = pendingUpdate.version;
  if (!manual && notifiedVersion === version) return;
  const sent = sendUpdateStatus(mainWindow, {
    status: 'ready', mode: manual ? 'manual' : activeCheckMode, version,
    message: `LobotechApp ${version} esta listo para instalar.`,
    detail: 'Puedes actualizar ahora o seguir trabajando. Para instalar mas tarde, usa Aplicacion > Buscar actualizaciones.',
  });
  if (!sent) return;
  notifiedVersion = version;
  try {
    fs.writeFileSync(notificationStatePath(), JSON.stringify({ notifiedVersion: version }), 'utf8');
  } catch (error) {
    writeUpdateLog('could not save update notification state.', error);
  }
};

const reportUpdateError = (error) => {
  writeUpdateLog('updater error.', error);
  const wasInstalling = installing;
  installing = false;
  if (errorReported) return;
  errorReported = true;
  if (wasInstalling || manualCheckRequested) {
    sendUpdateStatus(updateWindow, {
      status: 'error', mode: wasInstalling ? 'manual' : activeCheckMode,
      message: wasInstalling
        ? 'No se pudo iniciar la instalacion. Puedes volver a intentarlo desde Aplicacion > Buscar actualizaciones.'
        : 'No se pudo completar la busqueda o descarga de actualizaciones.',
      detail: error.message,
    });
  }
};

const checkForUpdates = async (
  mainWindow,
  { manual = false, mode = manual ? 'manual' : 'background' } = {}
) => {
  if (!app.isPackaged) {
    if (manual) {
      await showMessage(mainWindow, {
        type: 'info',
        title: 'Actualizaciones',
        message: 'Las actualizaciones se comprueban en la aplicacion instalada.',
        detail: 'El modo de desarrollo no descarga actualizaciones.',
      });
    }
    return null;
  }

  if (installing) return null;
  if (pendingUpdate) {
    // El instalador ya está descargado: no volver a consultar ni descargar.
    if (manual) notifyReady(mainWindow, { manual: true });
    return null;
  }
  if (checkingForUpdates) {
    if (manual) {
      manualCheckRequested = true;
      sendUpdateStatus(mainWindow, {
        status: 'downloading', mode: 'manual',
        message: 'Ya hay una busqueda o descarga de actualizaciones en curso.',
      });
    }
    return null;
  }

  activeCheckMode = mode;
  manualCheckRequested = manual;
  errorReported = false;
  checkingForUpdates = true;
  writeUpdateLog(`checking for updates. mode=${mode} currentVersion=${app.getVersion()}`);
  if (manual) {
    sendUpdateStatus(mainWindow, { status: 'checking', mode, message: 'Buscando actualizaciones...' });
  }
  try {
    const result = await autoUpdater.checkForUpdates();
    // La consulta finaliza antes de la descarga. Mantener el bloqueo hasta completarla.
    await result?.downloadPromise;
    return result;
  } catch (error) {
    reportUpdateError(error);
    return null;
  } finally {
    checkingForUpdates = false;
    manualCheckRequested = false;
    activeCheckMode = 'background';
  }
};

const installDownloadedUpdate = () => {
  writeUpdateLog('install update requested from renderer.');
  if (!app.isPackaged) return { installing: false, reason: 'not-packaged' };
  if (installing) return { installing: true };
  if (!pendingUpdate) return { installing: false, reason: 'not-ready' };
  installing = true;
  errorReported = false;
  setTimeout(() => {
    try {
      autoUpdater.quitAndInstall(false, true);
    } catch (error) {
      reportUpdateError(error);
    }
  }, 250);
  return { installing: true };
};

const setupAutoUpdater = (mainWindow) => {
  if (initialized || !app.isPackaged) return;
  initialized = true;
  updateWindow = mainWindow;
  try {
    notifiedVersion = JSON.parse(fs.readFileSync(notificationStatePath(), 'utf8')).notifiedVersion || null;
  } catch {
    notifiedVersion = null;
  }
  autoUpdater.setFeedURL(UPDATE_FEED);
  writeUpdateLog(
    `updater initialized. version=${app.getVersion()} executable=${process.execPath} feed=${UPDATE_FEED.owner}/${UPDATE_FEED.repo}`
  );

  autoUpdater.on('update-not-available', () => {
    writeUpdateLog('update not available.');
    if (manualCheckRequested) {
      sendUpdateStatus(updateWindow, {
        status: 'not-available', mode: 'manual',
        message: 'Ya tienes la version mas reciente.',
      });
    }
  });

  autoUpdater.on('update-available', (info) => {
    writeUpdateLog(`update available. version=${info.version}`);
    if (manualCheckRequested) {
      sendUpdateStatus(updateWindow, {
        status: 'downloading', mode: 'manual', version: info.version,
        message: `Descargando LobotechApp ${info.version}...`,
      });
    }
  });

  autoUpdater.on('error', reportUpdateError);

  autoUpdater.on('update-downloaded', (info) => {
    const version = String(info.version || '').replace(/^v/, '');
    if (!version || version === app.getVersion().replace(/^v/, '')) {
      writeUpdateLog(`ignoring downloaded event for current/invalid version: ${info.version}`);
      if (manualCheckRequested) sendUpdateStatus(updateWindow, { status: 'idle' });
      return;
    }
    writeUpdateLog(`update downloaded. currentVersion=${app.getVersion()} targetVersion=${version}`);
    const alreadyDownloaded = pendingUpdate?.version === version;
    pendingUpdate = { ...info, version };
    if (!alreadyDownloaded) notifyReady(updateWindow, { manual: manualCheckRequested });
  });

  setTimeout(
    () => checkForUpdates(mainWindow, { mode: 'startup' }),
    INITIAL_UPDATE_CHECK_DELAY_MS
  );
  setInterval(() => {
    checkForUpdates(mainWindow, { mode: 'background' });
  }, UPDATE_INTERVAL_MS);
};

module.exports = {
  checkForUpdates,
  installDownloadedUpdate,
  setupAutoUpdater,
};
