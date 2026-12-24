const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createChangelogManager } = require('../changelog-manager');
const entries = { '1.6.13': { title: 'Novedades', sections: [] } };
const fixture = () => {
  const files = new Map();
  const storage = { readFileSync: path => { if (!files.has(path)) throw Error(); return files.get(path); },
    writeFileSync: (path, value) => files.set(path, value) };
  return version => createChangelogManager({ getVersion: () => version, getPath: () => '/test' }, { storage, entries });
};
test('fresh install stays quiet, upgrade shows once after acknowledgement and can still be opened manually', () => {
  const open = fixture();
  assert.equal(open('1.6.12').getCurrent().shouldShow, false);
  open('1.6.12').recordPending('1.6.13');
  assert.equal(open('1.6.12').getCurrent().shouldShow, false);
  const upgraded = open('1.6.13');
  assert.equal(upgraded.getCurrent().shouldShow, true);
  assert.equal(open('1.6.13').getCurrent().shouldShow, true);
  upgraded.markSeen();
  assert.equal(open('1.6.13').getCurrent().shouldShow, false);
  assert.equal(open('1.6.13').getCurrent().entry.title, 'Novedades');
});
test('no empty changelog for a release without content or a fresh installation', () => {
  assert.equal(fixture()('1.6.13').getCurrent().shouldShow, false);
  const open = fixture();
  open('1.6.12');
  assert.equal(open('1.6.14').getCurrent().shouldShow, false);
});

test('first rollout recognizes an actual version upgrade from the existing updater log', () => {
  const storage = {
    readFileSync: file => { if (file.endsWith('update.log')) return '[date] updater initialized. version=1.6.12 executable=test'; throw Error(); },
    writeFileSync: () => {},
  };
  const app = { getVersion: () => '1.6.13', getPath: () => '/test' };
  assert.equal(createChangelogManager(app, { storage, entries }).getCurrent().shouldShow, true);
});

test('published version has release notes and shows staff changes once after upgrading', () => {
  const version = require('../package.json').version;
  const lock = require('../package-lock.json');
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  const files = new Map();
  const storage = {
    readFileSync: file => { if (!files.has(file)) throw Error(); return files.get(file); },
    writeFileSync: (file, value) => files.set(file, value),
  };
  const open = next => createChangelogManager({ getVersion: () => next, getPath: () => '/release-test' }, { storage });
  open('1.6.12').recordPending(version);
  const current = open(version);
  assert.equal(current.getCurrent().shouldShow, true);
  assert.ok(current.getCurrent().entry.sections.some(section => section.title === 'Panel de empleados'));
  current.markSeen();
  assert.equal(open(version).getCurrent().shouldShow, false);
});
