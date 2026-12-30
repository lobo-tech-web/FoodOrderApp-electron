const path = require('node:path');
const { pathToFileURL } = require('node:url');

const createOrderDisplayWindow = ({ BrowserWindow, screen, devServerUrl, directory, onError }) => {
  let window;

  const close = () => { if (window && !window.isDestroyed()) window.close(); };
  const open = async (mainWindow) => {
    if (window && !window.isDestroyed()) {
      if (window.isMinimized()) window.restore();
      window.show(); window.focus(); return;
    }

    const display = screen.getDisplayMatching(mainWindow.getBounds());
    const area = display.workArea;
    const width = Math.min(1200, area.width);
    const height = Math.min(850, area.height);
    const bounds = { width, height, x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2) };

    const created = new BrowserWindow({
      ...bounds, show: false, title: 'Estado de pedidos', autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(directory, 'preload.js'), additionalArguments: ['--lobotech-order-display'],
        contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
      },
    });

    window = created;
    created.setMenu(null);
    created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

    const entry = devServerUrl || pathToFileURL(path.join(directory, 'dist', 'index.html')).href;

    created.webContents.on('will-navigate', (event, url) => {
      const destination = new URL(url || event.url);
      const allowed = new URL(entry);
      if (destination.origin !== allowed.origin || destination.pathname !== allowed.pathname) event.preventDefault();
    });

    created.on('closed', () => { if (window === created) window = null; });

    created.once('ready-to-show', () => {
      if (created.isDestroyed()) return;
      created.showInactive();
      // La ventana principal conserva el foco de trabajo.
    });

    try {
      if (devServerUrl) {
        const url = new URL(devServerUrl); url.hash = '/order-status-display';
        await created.loadURL(url.href);
      } else await created.loadFile(path.join(directory, 'dist', 'index.html'), { hash: '/order-status-display' });
    } catch (error) {
      if (!created.isDestroyed()) created.destroy();
      onError(error);
    }
  };

  const isAuthorizedEvent = event => Boolean(window && !window.isDestroyed() &&
    event.sender.id === window.webContents.id && event.senderFrame === window.webContents.mainFrame);
  const notifySessionChanged = () => { if (window && !window.isDestroyed()) window.webContents.send('order-display:session-changed'); };
  return { open, close, isAuthorizedEvent, notifySessionChanged };
};

module.exports = { createOrderDisplayWindow };