const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const { outputFiles } = require('esbuild').buildSync({ entryPoints: [path.resolve(__dirname, '../vendor/client-src/utils/staffNavigation.js')],
  bundle: true, write: false, platform: 'node', format: 'cjs' });
const moduleObject = { exports: {} };
vm.runInNewContext(outputFiles[0].text, { module: moduleObject, exports: moduleObject.exports });
const { getStaffNavigation } = moduleObject.exports;
test('each staff role exposes exactly the requested sections and excludes cash, business, staff and statistics', () => {
  const nav = staffRole => getStaffNavigation({ role: 'staff', staffRole });
  assert.equal(JSON.stringify(nav('kitchen').allowedTabs), '[1]');
  assert.equal(JSON.stringify(nav('cashier').allowedTabs), '[1,2,21,22,3]');
  assert.equal(JSON.stringify(nav('manager').allowedTabs), '[1,2,21,22,3,11,4,41,42]');
  assert.equal(nav('other').allowedTabs.length, 0);
  assert.equal(getStaffNavigation({ role: 'user', staffRole: 'manager' }).allowedTabs.length, 0);
});
