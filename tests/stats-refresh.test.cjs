const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const React = require('react');
const root = path.resolve(__dirname, '..', 'vendor/client-src');
const tick = () => new Promise(setImmediate);
const sample = label => [{ date: { year: 2026, month: 11, monthName: label, day: 23 }, totalOrders: 1, totalAmount: 100 }];
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function harness(reportType = 'daily') {
  let props = { user: { id: 'restaurant', businessName: 'Local' }, reportType };
  let index = 0, tree;
  const slots = [], effects = [], pending = [], calls = [], alerts = [];
  const useState = initial => {
    const position = index++;
    if (!(position in slots)) slots[position] = typeof initial === 'function' ? initial() : initial;
    return [slots[position], value => { slots[position] = typeof value === 'function' ? value(slots[position]) : value; }];
  };
  const useRef = initial => { const position = index++; return slots[position] ||= { current: initial }; };
  const useMemo = (factory, deps) => {
    const position = index++, previous = slots[position];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) slots[position] = { deps, value: factory() };
    return slots[position].value;
  };
  const useEffect = (fn, deps) => {
    const position = index++, previous = effects[position];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) pending.push(() => {
      previous?.cleanup?.(); effects[position] = { deps, cleanup: fn() };
    });
  };
  const fetch = type => id => { const request = { type, id, ...deferred() }; calls.push(request); return request.promise; };
  const showAlert = (...args) => alerts.push(args);
  const mocks = {
    react: { ...React, useState, useRef, useMemo, useCallback: (fn, deps) => useMemo(() => fn, deps), useEffect },
    '@mui/material': new Proxy({}, { get: (_, key) => String(key) }),
    '@mui/icons-material': { Refresh: 'Refresh', Print: 'Print' },
    '@/hooks/Alert.jsx': { useAlert: () => ({ AlertComponent: null, showAlert }) },
    '@/services/orders.js': { getDailyOrdersStatsServices: fetch('daily'), getMonthlyOrdersServices: fetch('monthly') },
    './CategorySalesReport.jsx': { CategorySalesReport: 'CategorySalesReport' },
    './PrintDailySalesTicket/PrintDailySalesTicket.jsx': { PrintDailySalesTicket: 'PrintDailySalesTicket' },
  };
  const file = path.join(root, 'views/ControlPanel/AdminPanel/StatsPanel/StatsPanel.jsx');
  const code = esbuild.transformSync(fs.readFileSync(file, 'utf8'), { format: 'cjs', loader: 'jsx', jsx: 'automatic' }).code;
  const result = { exports: {} };
  new Function('require', 'module', 'exports', code)(id => Object.hasOwn(mocks, id) ? mocks[id] : require(id), result, result.exports);
  function render(next) {
    props = { ...props, ...next }; index = 0;
    tree = result.exports.StatsPanel(props);
    while (pending.length) pending.shift()();
  }
  function nodes() {
    const found = [];
    function walk(node) {
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (!React.isValidElement(node)) return;
      found.push(node);
      Object.values(node.props).forEach(value => { if (Array.isArray(value) || React.isValidElement(value)) walk(value); });
    }
    walk(tree); return found;
  }
  const find = predicate => { const value = nodes().find(predicate); assert.ok(value, 'Elemento esperado'); return value; };
  render(); render();
  return { calls, alerts, render, nodes, find,
    refresh: () => reportType === 'categories' ? find(node => node.type === 'CategorySalesReport').props.handleRefresh()
      : find(node => node.type === 'IconButton' && node.props['aria-label'] === 'Actualizar ventas').props.onClick(),
    ready: async (rows = [], request = calls.at(-1)) => { request.resolve(rows); await tick(); render(); },
    fail: async () => { calls.at(-1).reject(new Error('Sin conexión')); await tick(); render(); },
  };
}
for (const [reportType, type] of [['daily', 'daily'], ['monthly', 'monthly'], ['categories', 'monthly']]) {
  test(`reporte ${reportType}: carga automática y refresh manual consultan ${type} para el local correcto`, async () => {
    const h = harness(reportType);
    assert.equal(h.calls.length, 1); assert.equal(h.calls[0].type, type); assert.equal(h.calls[0].id, 'restaurant');
    await h.ready(sample('Noviembre'));
    assert.equal(h.alerts.length, 0);
    const refresh = h.refresh(); h.render(); h.refresh();
    assert.equal(h.calls.length, 2); assert.equal(h.calls[1].type, type);
    if (reportType === 'categories') {
      const child = h.find(node => node.type === 'CategorySalesReport');
      assert.equal(child.props.refreshing, true); assert.equal(child.props.monthlyStats[0].date.monthName, 'Noviembre');
    } else {
      assert.equal(h.find(node => node.type === 'IconButton').props.disabled, true);
      assert.ok(h.nodes().some(node => node.type === 'TableBody'));
    }
    await h.ready(sample('Actualizado')); await refresh;
    assert.equal(h.alerts.at(-1)[1], 'success');
  });
  test(`reporte ${reportType}: con cero resultados o fallo permite reintentar`, async () => {
    const h = harness(reportType); await h.ready([]);
    assert.ok(reportType === 'categories' ? h.find(node => node.type === 'CategorySalesReport') : h.find(node => node.type === 'IconButton'));
    h.refresh(); await h.fail();
    assert.ok(h.nodes().some(node => node.type === 'Alert' && node.props.children === 'Sin conexión'));
    h.refresh(); assert.equal(h.calls.length, 3); await h.ready(sample('Recuperado'));
  });
}
test('respuestas tardías de otra vista o local no reemplazan la estadística actual', async () => {
  const h = harness('daily'), old = h.calls[0];
  h.render({ reportType: 'categories' }); h.render();
  await h.ready(sample('Mensual'));
  await h.ready(sample('Diario antiguo'), old);
  assert.equal(h.find(node => node.type === 'CategorySalesReport').props.monthlyStats[0].date.monthName, 'Mensual');
  h.render({ user: { id: 'other' } }); h.render();
  assert.equal(h.calls.at(-1).id, 'other');
  assert.deepEqual(h.find(node => node.type === 'CategorySalesReport').props.monthlyStats, []);
});
