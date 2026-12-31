const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(files = new Map(), version = '1.6.10') {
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
    setTimeout: (callback, delay) => { callback.delay = delay; timers.push(callback); return callback; },
    clearTimeout: (callback) => { const index = timers.indexOf(callback); if (index >= 0) timers.splice(index, 1); },
    setInterval: () => {},
    require: (name) => ({
      electron: { app: { isPackaged: true, getVersion: () => version, getPath: () => '/test' }, dialog: {} },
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

test('a stalled check reports an error and keeps one operation until the underlying check settles', async () => {
  const f = fixture(), query = deferred();
  f.updater.check = () => query.promise;
  const check = f.api.checkForUpdates(f.window, { manual: true });
  f.timers.find(timer => timer.delay === 120000)();
  assert.equal(f.messages.at(-1).status, 'error');
  assert.match(f.messages.at(-1).detail, /update.log/);
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(f.messages.at(-1).status, 'error');
  assert.equal(f.checks(), 1);
  let cancelled = false;
  query.resolve({ cancellationToken: { cancel: () => { cancelled = true; } }, downloadPromise: Promise.resolve() });
  await check;
  assert.equal(cancelled, true);
  f.updater.check = () => f.updater.emit('update-not-available');
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(f.checks(), 2);
  assert.equal(f.messages.at(-1).status, 'not-available');
});

test('download progress extends the inactivity deadline only when bytes advance and a stall cancels the download', async () => {
  const f = fixture(), download = deferred();
  let cancelled = false;
  f.updater.check = () => ({
    downloadPromise: download.promise,
    cancellationToken: { cancel: () => { cancelled = true; download.reject(new Error('cancelled')); } },
  });
  const check = f.api.checkForUpdates(f.window, { manual: true });
  await Promise.resolve();
  const firstDeadline = f.timers.find(timer => timer.delay === 180000);
  f.updater.emit('download-progress', { percent: 25, transferred: 25, total: 100, bytesPerSecond: 10 });
  assert.equal(f.messages.at(-1).percent, 25);
  const nextDeadline = f.timers.find(timer => timer.delay === 180000);
  assert.notEqual(firstDeadline, nextDeadline);
  f.updater.emit('download-progress', { percent: 25, transferred: 25, total: 100 });
  assert.equal(f.timers.find(timer => timer.delay === 180000), nextDeadline);
  nextDeadline();
  await check;
  assert.equal(cancelled, true);
  assert.equal(f.messages.filter(message => message.status === 'error').length, 1);
});

test('a manual check joining a background download receives its latest progress', async () => {
  const f = fixture(), download = deferred();
  f.updater.check = () => ({ downloadPromise: download.promise });
  const check = f.api.checkForUpdates(f.window);
  await Promise.resolve();
  f.updater.emit('download-progress', { percent: 60, transferred: 60, total: 100 });
  assert.equal(f.messages.length, 0);
  await f.api.checkForUpdates(f.window, { manual: true });
  assert.equal(f.messages.at(-1).percent, 60);
  assert.equal(f.messages.at(-1).status, 'downloading');
  download.resolve();
  await check;
});

test('after installing the offered version, real library version checks reject it on startup and on manual checks', async () => {
  const { AppUpdater } = require('electron-updater/out/AppUpdater');
  const installed = fixture(new Map(), '1.6.11');
  const comparison = {
    currentVersion: '1.6.11', allowDowngrade: installed.updater.allowDowngrade,
    isUpdateSupported: () => true, isStagingMatch: async () => true,
  };
  installed.updater.check = async () => {
    const info = { version: '1.6.11' };
    assert.equal(await AppUpdater.prototype.isUpdateAvailable.call(comparison, info), false);
    installed.updater.emit('update-not-available', info);
    return { isUpdateAvailable: false, updateInfo: info };
  };
  await installed.timers.shift()();
  await installed.api.checkForUpdates(installed.window, { manual: true });
  installed.updater.emit('update-downloaded', { version: '1.6.11' });
  assert.equal(readyMessages(installed).length, 0);
  assert.equal(installed.api.installDownloadedUpdate().reason, 'not-ready');
  assert.equal(await AppUpdater.prototype.isUpdateAvailable.call(comparison, { version: '1.6.10' }), false);
  assert.equal(await AppUpdater.prototype.isUpdateAvailable.call(comparison, { version: '1.6.12' }), true);
});

test('real updater installer flow requests NSIS relaunch and quits only after accepting the installation', () => {
  const { NsisUpdater } = require('electron-updater/out/NsisUpdater');
  const module = { exports: {} }, scheduled = [], launches = [], events = [];
  let quits = 0;
  const filename = require.resolve('electron-updater/out/BaseUpdater');
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    module, exports: module.exports,
    setImmediate: callback => scheduled.push(callback),
    require: name => name === './AppUpdater'
      ? { AppUpdater: class {} }
      : name === 'electron'
        ? { autoUpdater: { emit: name => events.push(name) } }
        : require(name),
  });
  const { BaseUpdater } = module.exports;
  const instance = new BaseUpdater();
  instance._logger = { info: () => {} };
  instance.app = { quit: () => { quits++; } };
  instance.autoRunAppAfterInstall = fixture().updater.autoRunAppAfterInstall;
  instance.downloadedUpdateHelper = {
    file: 'C:/test/LobotechApp-Setup-1.6.11.exe', downloadedFileInfo: {}, packageFile: null,
  };
  instance.spawnLog = async (file, args) => { launches.push({ file, args }); };
  instance.doInstall = options => NsisUpdater.prototype.doInstall.call(instance, options);
  instance.quitAndInstall(false, true);
  assert.equal(instance.autoRunAppAfterInstall, true);
  assert.equal(launches.length, 1);
  assert.ok(launches[0].args.includes('--updated'));
  assert.ok(launches[0].args.includes('--force-run'));
  assert.equal(launches[0].args.includes('/S'), false);
  assert.equal(quits, 0);
  scheduled.shift()();
  assert.equal(quits, 1);
  assert.equal(events[0], 'before-quit-for-update');
  instance.doInstall = () => false;
  instance.quitAndInstallCalled = false;
  instance.quitAndInstall(false, true);
  assert.equal(scheduled.length, 0);
  assert.equal(quits, 1);
});
