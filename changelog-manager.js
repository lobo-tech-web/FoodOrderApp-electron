const fs = require('node:fs');
const path = require('node:path');
const changes = require('./changelog.json');

const isNewer = (next, previous) => {
  if (!/^\d+\.\d+\.\d+$/.test(next) || !/^\d+\.\d+\.\d+$/.test(previous || '')) return false;

  const a = next.split('.').map(Number), b = previous.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];

  return false;
};

exports.createChangelogManager = (app, { storage = fs, entries = changes } = {}) => {
  const file = path.join(app.getPath('userData'), 'changelog-state.json');
  let state;

  try { state = JSON.parse(storage.readFileSync(file, 'utf8')); } catch { state = {}; }

  const current = app.getVersion();
  let previous = state.lastRunVersion || state.pendingFromVersion;

  // Migración desde versiones anteriores que ya registraban su versión en update.log.
  if (!previous) {
    try {
      const log = storage.readFileSync(path.join(app.getPath('userData'), 'update.log'), 'utf8');
      previous = [...log.matchAll(/updater initialized\. version=(\d+\.\d+\.\d+)/g)].at(-1)?.[1];
    } catch { /* Una instalación nueva no tiene historial. */ }
  }
  const upgraded = isNewer(current, previous);
  state.lastRunVersion = current;

  if (upgraded) state.unseenVersion = current;
  if (state.seenVersion === current) state.unseenVersion = null;

  const save = () => storage.writeFileSync(file, JSON.stringify(state), 'utf8');

  try {
    save();
  } catch {
    /* La falta de almacenamiento no debe impedir abrir la app. */
  }

  return {
    getCurrent: () => ({
      version: current, entry: entries[current] || null,
      shouldShow: state.unseenVersion === current && state.seenVersion !== current && Boolean(entries[current])
    }),

    markSeen: () => { state.seenVersion = current; state.unseenVersion = null; save(); return { ok: true }; },

    recordPending: (targetVersion) => {
      state.pendingFromVersion = current; state.pendingTargetVersion = targetVersion; save();
    },
  };
};
