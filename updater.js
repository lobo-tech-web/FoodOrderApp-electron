const { app, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');

const fs = require('fs');
const path = require('path');

const INITIAL_UPDATE_CHECK_DELAY_MS = 1000;
const UPDATE_INTERVAL_MS = 4 * 60 * 60 * 1000;
const UPDATE_CHECK_TIMEOUT_MS = 2 * 60 * 1000;
const DOWNLOAD_STALL_TIMEOUT_MS = 3 * 60 * 1000;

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
let startupNoticeShown = false;
let activeOperation = null;

const armUpdateTimeout = (operation, delay) => {
  clearTimeout(operation.timer);
  operation.timer = setTimeout(() => {
    if (activeOperation !== operation || pendingUpdate) return;
    operation.failure = new Error(
      'La actualizacion dejo de responder. Cierra y vuelve a abrir la aplicacion para reintentar. ' +
      'Si persiste, instala la version completa desde GitHub y comparte el archivo update.log de la carpeta de datos de la aplicacion.'
    );
    writeUpdateLog(`update timed out. phase=${operation.phase}`, operation.failure);
    reportUpdateError(operation.failure);
    operation.cancellationToken?.cancel();
  }, delay);
};

autoUpdater.autoDownload = true;
// Instalar únicamente mediante una confirmación explícita en la interfaz.
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.autoRunAppAfterInstall = true;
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

const notifyReady = (mainWindow, { manual = false, mode = activeCheckMode } = {}) => {
  if (!pendingUpdate || installing) return;
  const version = pendingUpdate.version;

  // Un aviso por inicio. Las comprobaciones posteriores no interrumpen el trabajo.
  if (!manual && (mode !== 'startup' || startupNoticeShown)) return;

  const sent = sendUpdateStatus(mainWindow, {
    status: 'ready', mode: manual ? 'manual' : mode, version,
    message: `LobotechApp ${version} esta listo para instalar.`,
    detail: 'Puedes actualizar ahora o seguir trabajando. Te lo recordaremos al volver a abrir la aplicacion, o puedes usar Aplicacion > Buscar actualizaciones.',
  });

  if (!sent) return;
  startupNoticeShown = true;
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
    if (manual || mode === 'startup') notifyReady(mainWindow, { manual, mode });
    return null;
  }

  if (checkingForUpdates) {
    if (manual) {
      manualCheckRequested = true;
      sendUpdateStatus(mainWindow, {
        status: activeOperation?.failure ? 'error' : activeOperation?.phase === 'downloading' ? 'downloading' : 'checking',
        mode: 'manual',
        message: activeOperation?.failure
          ? 'La actualizacion dejo de responder.'
          : 'Ya hay una busqueda o descarga de actualizaciones en curso.',
        detail: activeOperation?.failure?.message,
        ...(!activeOperation?.failure && activeOperation?.progress),
      });
    }
    return null;
  }

  activeCheckMode = mode;
  manualCheckRequested = manual;
  errorReported = false;
  checkingForUpdates = true;
  const operation = { phase: 'checking', timer: null, transferred: 0 };
  activeOperation = operation;
  armUpdateTimeout(operation, UPDATE_CHECK_TIMEOUT_MS);
  writeUpdateLog(`checking for updates. mode=${mode} currentVersion=${app.getVersion()}`);

  if (manual) {
    sendUpdateStatus(mainWindow, { status: 'checking', mode, message: 'Buscando actualizaciones...' });
  }

  try {
    const result = await autoUpdater.checkForUpdates();
    operation.cancellationToken = result?.cancellationToken;
    // Una consulta tardia puede iniciar la descarga despues del aviso de timeout.
    if (operation.failure) operation.cancellationToken?.cancel();
    else if (result?.downloadPromise) {
      operation.phase = 'downloading';
      armUpdateTimeout(operation, DOWNLOAD_STALL_TIMEOUT_MS);
    }

    // La consulta finaliza antes de la descarga. Mantener el bloqueo hasta completarla.
    await result?.downloadPromise;
    return result;
  } catch (error) {
    reportUpdateError(error);
    return null;
  } finally {
    clearTimeout(operation.timer);
    activeOperation = null;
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

  try {
    require('./changelog-manager.js').createChangelogManager(app).recordPending(pendingUpdate.version);
  } catch (error) {
    writeUpdateLog('could not save pending changelog version.', error);
  }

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

  autoUpdater.on('download-progress', (progress) => {
    const operation = activeOperation;
    if (!operation || operation.failure) return;
    const percent = Math.min(100, Math.max(0, Number(progress.percent) || 0));
    operation.progress = {
      percent, transferred: progress.transferred, total: progress.total,
      bytesPerSecond: progress.bytesPerSecond,
    };
    if (progress.transferred > operation.transferred) {
      operation.transferred = progress.transferred;
      operation.phase = 'downloading';
      armUpdateTimeout(operation, DOWNLOAD_STALL_TIMEOUT_MS);
    }
    if (manualCheckRequested) {
      sendUpdateStatus(updateWindow, {
        status: 'downloading', mode: 'manual', ...operation.progress,
        message: `Descargando actualizacion: ${Math.floor(percent)}%`,
      });
    }
  });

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
