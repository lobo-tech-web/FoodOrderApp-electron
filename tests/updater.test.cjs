const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(files = new Map()) {
  const updater = new EventEmitter();
  let checks = 0, installs = 0;
  updater.setFeedURL = () => {};
  updater.checkForUpdates = async () => { checks++; return updater.check?.(); };
  updater.quitAndInstall = () => { installs++; updater.install?.(); };
  const messages = [], timers = [];
  const window = { isDestroyed: () => false, webContents: { send: (_channel, data) => messages.push(data) } };
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../updater.js'), 'utf8'), {
    module, process: { execPath: 'C:/app/LobotechApp.exe' },
    setTimeout: (callback) => timers.push(callback), setInterval: () => {},
    require: (name) => ({
      electron: { app: { isPackaged: true, getVersion: () => '1.6.10', getPath: () => '/test' }, dialog: {} },
      'electron-updater': { autoUpdater: updater }, path,
      fs: { appendFileSync: () => {}, readFileSync: (file) => {
        if (!files.has(file)) throw new Error('missing'); return files.get(file);
      }, writeFileSync: (file, data) => files.set(file, data) },
    })[name],
  });
  const api = module.exports;
  api.setupAutoUpdater(window);
  return { api, updater, window, messages, timers, files, checks: () => checks, installs: () => installs };
}
const readyMessages = (f) => f.messages.filter(message => message.status === 'ready');
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

test('startup download never installs automatically and duplicate events/background checks do not repeat the notice', async () => {
  const f = fixture();
  f.updater.check = () => { f.updater.emit('update-downloaded', { version: '1.6.11' }); };
  await f.timers.shift()();
  assert.equal(readyMessages(f).length, 1);
  assert.equal(f.updater.autoInstallOnAppQuit, false);
  assert.equal(f.installs(), 0);
  assert.equal(f.timers.length, 0);
  f.updater.emit('update-downloaded', { version: '1.6.11' });
  await f.api.checkForUpdates(f.window);
  assert.equal(f.checks(), 1);
  assert.equal(readyMessages(f).length, 1);
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(readyMessages(f).length, 2);
  assert.equal(f.checks(), 1);
});

test('a pending update is offered again on the next startup, ignoring the old persistent notice state', async () => {
  const f = fixture();
  f.updater.check = () => f.updater.emit('update-downloaded', { version: '1.6.11' });
  await f.timers.shift()();
  assert.equal(readyMessages(f).length, 1);
  f.files.set(path.join('/test', 'update-notifications.json'), JSON.stringify({ notifiedVersion: '1.6.11' }));
  const restarted = fixture(f.files);
  restarted.updater.check = () => restarted.updater.emit('update-downloaded', { version: '1.6.11' });
  await restarted.timers.shift()();
  assert.equal(readyMessages(restarted).length, 1);
  assert.equal(restarted.installs(), 0);
  await restarted.api.checkForUpdates(restarted.window);
  assert.equal(readyMessages(restarted).length, 1);
  await restarted.api.checkForUpdates(restarted.window, { manual: true });
  assert.equal(readyMessages(restarted).length, 2);
  restarted.updater.emit('update-downloaded', { version: '1.6.12' });
  assert.equal(readyMessages(restarted).length, 2);
});

test('an update first downloaded during background work stays silent until manually requested or the next startup', async () => {
  const f = fixture();
  f.updater.check = () => f.updater.emit('update-not-available');
  await f.timers.shift()();
  f.updater.check = () => f.updater.emit('update-downloaded', { version: '1.6.11' });
  await f.api.checkForUpdates(f.window);
  assert.equal(readyMessages(f).length, 0);
  assert.equal(f.installs(), 0);
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(readyMessages(f).length, 1);
});

test('check lock covers the entire download and manual checks join without changing startup into automatic installation', async () => {
  const f = fixture(), download = deferred();
  f.updater.check = () => ({ downloadPromise: download.promise });
  const check = f.api.checkForUpdates(f.window, { mode: 'startup' });
  await Promise.resolve();
  await f.api.checkForUpdates(f.window, { manual: true });
  await f.api.checkForUpdates(f.window);
  assert.equal(f.checks(), 1);
  f.updater.emit('update-downloaded', { version: '1.6.11' });
  f.updater.emit('update-downloaded', { version: '1.6.11' });
  download.resolve();
  await check;
  assert.equal(readyMessages(f).length, 1);
  assert.equal(readyMessages(f)[0].mode, 'manual');
  assert.equal(f.installs(), 0);
});

test('installation requires a downloaded update and explicit user request, and ignores double clicks', () => {
  const f = fixture();
  assert.equal(f.api.installDownloadedUpdate().reason, 'not-ready');
  f.updater.emit('update-downloaded', { version: '1.6.11' });
  f.timers.shift(); // The scheduled startup check is not relevant here.
  assert.equal(f.api.installDownloadedUpdate().installing, true);
  f.api.installDownloadedUpdate();
  assert.equal(f.timers.length, 1);
  f.timers.shift()();
  assert.equal(f.installs(), 1);
});

test('installation errors are reported and allow requesting another attempt', () => {
  const f = fixture();
  f.updater.emit('update-downloaded', { version: '1.6.11' });
  f.timers.shift();
  f.updater.install = () => f.updater.emit('error', new Error('Installer failed'));
  f.api.installDownloadedUpdate();
  f.timers.shift()();
  assert.equal(f.messages.at(-1).status, 'error');
  assert.match(f.messages.at(-1).message, /instalacion/);
  assert.equal(f.api.installDownloadedUpdate().installing, true);
});

test('failed downloads release the lock, report one error and can be retried', async () => {
  const f = fixture();
  f.updater.check = () => {
    const error = new Error('Download failed');
    f.updater.emit('error', error);
    return { downloadPromise: Promise.reject(error) };
  };
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(f.messages.filter(message => message.status === 'error').length, 1);
  f.updater.check = () => f.updater.emit('update-not-available');
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(f.checks(), 2);
  assert.equal(f.messages.at(-1).status, 'not-available');
});

test('download events for the running version are ignored', () => {
  const f = fixture();
  f.updater.emit('update-downloaded', { version: 'v1.6.10' });
  assert.equal(readyMessages(f).length, 0);
  assert.equal(f.api.installDownloadedUpdate().reason, 'not-ready');
});
