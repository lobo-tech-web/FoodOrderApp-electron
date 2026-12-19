const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { outputFiles } = require('esbuild').buildSync({
  entryPoints: [path.resolve(__dirname, '../vendor/client-src/utils/orderStatusFilters.js')],
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const loaded = { exports: {} };
vm.runInNewContext(outputFiles[0].text, { module: loaded, exports: loaded.exports });
const { toggleOrderStatus, filterOrdersByStatuses, getOrderStatusesLabel } = loaded.exports;

test('status selection combines states, toggles independently and returns to all when cleared', () => {
  let selected = toggleOrderStatus([], 'PENDIENTE A CONFIRMAR');
  selected = toggleOrderStatus(selected, 'EN ENVIO');
  assert.equal(getOrderStatusesLabel(selected), 'PENDIENTE A CONFIRMAR + EN ENVIO');
  const orders = [
    { id: 1, status: 'PENDIENTE A CONFIRMAR' },
    { id: 2, status: 'FINALIZADO' },
    { id: 3, status: 'EN ENVIO' },
  ];
  assert.equal(JSON.stringify(filterOrdersByStatuses(orders, selected).map(o => o.id)), '[1,3]');
  selected = toggleOrderStatus(selected, 'PENDIENTE A CONFIRMAR');
  assert.equal(JSON.stringify(filterOrdersByStatuses(orders, selected).map(o => o.id)), '[3]');
  selected = toggleOrderStatus(selected, 'EN ENVIO');
  assert.equal(filterOrdersByStatuses(orders, selected), orders);
  assert.equal(getOrderStatusesLabel(selected), 'TODOS');
  assert.equal(getOrderStatusesLabel(toggleOrderStatus(['FINALIZADO'], 'TODOS')), 'TODOS');
});
