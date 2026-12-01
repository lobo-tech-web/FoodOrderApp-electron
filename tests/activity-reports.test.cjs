const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const esbuild = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..', 'vendor/client-src');

function loader({ group = 'all', category = null, treeOnly = false } = {}) {
  const cache = new Map();
  function load(file) {
    let filename = path.resolve(root, file);
    if (!path.extname(filename)) filename += fs.existsSync(filename + '.js') ? '.js' : '.jsx';
    if (cache.has(filename)) return cache.get(filename).exports;
    const result = { exports: {} };
    cache.set(filename, result);
    const source = esbuild.transformSync(fs.readFileSync(filename, 'utf8'), {
      format: 'cjs', loader: filename.endsWith('.jsx') ? 'jsx' : 'js', jsx: 'automatic',
    }).code;
    const localRequire = id => {
      if (id === 'react' && treeOnly) return { ...React, useMemo: fn => fn(), useState: initial => [initial === 'all' ? group : initial, () => {}] };
      if (id === '@mui/material' && treeOnly) return new Proxy({}, { get: (_, key) => String(key) });
      if (id === 'react') return { ...React, useState(initial) {
        const [value, setValue] = React.useState(initial);
        if (initial === 'all') return [group, setValue];
        if (initial && typeof initial === 'object' && Object.hasOwn(initial, 'reportCategory')) {
          return [{ ...value, reportCategory: category }, setValue];
        }
        return [value, setValue];
      } };
      if (id === '@/context/Users.jsx') return { useUser: () => ({ userState: { user: { id: 'restaurant', role: 'admin' } } }) };
      if (id === '@/services/customOption.js') return {};
      if (id === '@mui/material') return { ...require(id), Dialog: ({ children }) => React.createElement('div', null, children) };
      if (id.startsWith('@/')) return load(id.slice(2));
      if (id.startsWith('.')) return load(path.resolve(path.dirname(filename), id));
      return require(id);
    };
    new Function('require', 'module', 'exports', source)(localRequire, result, result.exports);
    return result.exports;
  }
  return load;
}
const load = loader();
const { getProductOptionsForUI, getSelectedOptionItems } = load('utils/migrateCustomOptions.js');
const { getSelectedCustomOptionsForOrder } = load('utils/orderCalculations.js');
const { buildModalEditUserPayload } = load('utils/userUtils.js');
const { buildDrinkRows } = load('utils/statsReportUtils.js');
const componentPath = 'views/ControlPanel/AdminPanel/StatsPanel/CategorySalesReport.jsx';
const report = {
  date: { month: 11, year: 2026, monthName: 'Noviembre' }, totalAmount: 3000,
  reportConfig: { summaryGroups: ['fillings'], categories: [{ key: 'fillings', label: 'Rellenos' }] },
  groupedCustomOptionsNormalized: [
    { key: 'fillings', label: 'Rellenos', quantity: 2, rows: [{ name: 'Crema', quantity: 2 }] },
    { key: 'toppings', label: 'Coberturas', quantity: 3, rows: [{ name: 'Chocolate', quantity: 3 }] },
  ],
};
function renderReport(group, monthlyStats = [report]) {
  const { CategorySalesReport } = loader({ group })(componentPath);
  return renderToStaticMarkup(React.createElement(CategorySalesReport, { monthlyStats }));
}

test('el reporte renderiza resúmenes por actividad y grupos sin errores de inicialización', () => {
  const html = renderReport('all');
  assert.ok(html.includes('Rellenos - 2 u.'));
  assert.ok(html.includes('Coberturas - 3 u.'));
  assert.ok(html.includes('Venta total'));
});
test('filtrar personalizaciones conserva los totales y oculta las otras tablas', () => {
  const html = renderReport('fillings');
  assert.ok(html.includes('Rellenos - 2 u.'));
  assert.ok(!html.includes('Coberturas - 3 u.'));
  assert.ok(html.includes('3.000'));
});
test('si el grupo desaparece en un refresco vuelve a Todos y admite reportes vacíos', () => {
  const html = renderReport('missing');
  assert.ok(html.includes('Rellenos - 2 u.'));
  assert.ok(html.includes('Coberturas - 3 u.'));
  assert.ok(renderReport('all', []).includes('NO HAY REPORTES'));
});
test('reportes antiguos sin reportConfig mantienen el resumen de fritas', () => {
  const legacy = { ...report, reportConfig: undefined, groupedCustomOptionsNormalized: [
    { key: 'fries', label: 'Papas fritas', quantity: 4, rows: [{ name: 'Papas', quantity: 4 }] },
  ] };
  assert.ok(renderReport('all', [legacy]).includes('Papas fritas'));
});
test('el selector de categoría existe y admite Automático y una categoría guardada', () => {
  const file = 'components/PanelComponents/ModalCreateCustomOption/ModalCreateCustomOption.jsx';
  for (const category of [null, 'fillings']) {
    const { ModalCreateCustomOption } = loader({ category })(file);
    const html = renderToStaticMarkup(React.createElement(ModalCreateCustomOption, {
      open: true, handleClose() {}, showAlert() {}, onSaved() {},
    }));
    assert.ok(html.includes('CATEGORIA DEL REPORTE MENSUAL'));
    assert.ok(html.includes(category ? 'Rellenos' : 'Automático'));
  }
});
test('reportCategory llega desde el catálogo a la selección y al payload final, también en formato antiguo', () => {
  const option = { id: 'option', name: 'Rellenos', type: 'extra', reportCategory: 'fillings', items: [
    { id: 'item', name: 'Crema', extraCost: 100 },
  ] };
  for (const product of [{ productCustomOptions: [option] }, { customOptions: [option] }]) {
    const options = getProductOptionsForUI(product);
    const selected = getSelectedOptionItems(options, { option: { item: 2 } });
    assert.equal(selected[0].reportCategory, 'fillings');
    assert.equal(getSelectedCustomOptionsForOrder({ customOptions: selected })[0].reportCategory, 'fillings');
  }
});
test('solo dev envía actividad y rutas del menú; al quitar rol admin se limpia actividad', () => {
  const userData = { id: 'restaurant', role: 'admin', activity: 'panaderia', businessUrl: 'https://example.com', businessSlug: 'bakery', customDomain: 'example.com' };
  const admin = buildModalEditUserPayload({ userData, viewerRole: 'admin' });
  for (const field of ['activity', 'businessUrl', 'businessSlug', 'customDomain']) assert.equal(Object.hasOwn(admin, field), false);
  const dev = buildModalEditUserPayload({ userData, viewerRole: 'dev' });
  assert.equal(dev.activity, 'panaderia');
  assert.equal(dev.businessSlug, 'bakery');
  assert.equal(buildModalEditUserPayload({ userData: { ...userData, role: 'user' }, viewerRole: 'dev' }).activity, null);
});
test('bebidas personalizadas no se cuentan dos veces y se conserva respaldo para reportes antiguos', () => {
  const option = { name: 'Coca Cola', quantity: 2, totalCost: 400 };
  const normalized = [{ key: 'drinks', label: 'Bebidas', rows: [option] }];
  const [drink] = buildDrinkRows({ groupedCustomOptionsNormalized: normalized, groupedCustomOptions: [option] });
  assert.equal(drink.quantity, 2);
  assert.equal(drink.totalAmount, 400);
  assert.equal(buildDrinkRows({ groupedCustomOptions: [option] })[0].quantity, 2);
  assert.equal(buildDrinkRows({ groupedCustomOptionsNormalized: [{ key: 'fillings', rows: [option] }], groupedCustomOptions: [option] }).length, 0);
});


test('tablas principales preceden extras y filtro y no se muestra Bebidas por tipo', () => {
  const html = renderReport('all');
  const headings = ['TOP 10 PRODUCTOS DEL MES', '>VENTAS POR CATEGORIA<', 'TOP 10 EXTRAS / OPCIONES', 'custom-option-group-label', 'EXTRAS / OPCIONES VENDIDAS'];
  const positions = headings.map(heading => html.indexOf(heading));
  positions.forEach(position => assert.ok(position >= 0));
  assert.ok(positions[0] < positions[2]);
  assert.ok(positions[1] < positions[2]);
  assert.ok(positions[2] < positions[3]);
  assert.ok(positions[3] < positions[4]);
  assert.ok(!html.includes('BEBIDAS POR TIPO'));
  assert.ok(!html.includes('Tipos de bebida'));
});

test('papas se muestran en una sola fila sin variedades ni sumar dos veces el total', () => {
  const { buildCustomOptionGroupsForTables } = load('utils/statsReportUtils.js');
  const groups = [{ key: 'fries', label: 'Fritas', quantity: 2000, effectiveQuantity: 2610, totalCost: 8779500,
    rows: [{ name: 'Papas fritas', quantity: 2000, effectiveQuantity: 2610, totalCost: 8779500,
      optionName: 'Total papas vendidas', varieties: ['Con alioli', 'Con fritas sazonadas'] }],
  }];
  const original = structuredClone(groups);
  const [fries] = buildCustomOptionGroupsForTables(groups);
  assert.equal(fries.rows.length, 1);
  assert.equal(fries.rows[0].quantity, 2610);
  assert.equal(fries.rows[0].totalCost, 8779500);
  assert.equal(Object.hasOwn(fries.rows[0], 'varieties'), false);
  assert.deepEqual(groups, original);
  const html = renderReport('all', [{ ...report, groupedCustomOptionsNormalized: groups }]);
  assert.ok(html.includes('PAPAS FRITAS'));
  assert.ok(html.includes('2610'));
  assert.ok(!html.includes('Incluye:'));
  assert.ok(!html.includes('Con alioli'));
  assert.ok(!html.includes('Total papas vendidas'));
});

test('respuestas sin total del grupo suman filas de papas respetando cantidades e importes', () => {
  const { buildCustomOptionGroupsForTables } = load('utils/statsReportUtils.js');
  const [fries] = buildCustomOptionGroupsForTables([{ key: 'fries', rows: [
    { quantity: 2, effectiveQuantity: 4, totalCost: 100 }, { quantity: 3, totalCost: 200 },
  ] }]);
  assert.equal(fries.quantity, 7);
  assert.equal(fries.rows[0].effectiveQuantity, 7);
  assert.equal(fries.totalCost, 300);
});

test('nombres repetidos no generan claves duplicadas y las tablas usan una sola columna', () => {
  const { CategorySalesReport } = loader({ treeOnly: true })(componentPath);
  const monthlyStats = [{ ...report,
    productsSales: [
      { productId: 'one', name: 'Producto repetido', quantity: 2, totalPrice: 200 },
      { productId: 'two', name: 'Producto repetido', quantity: 1, totalPrice: 100 },
    ],
    groupedCustomOptions: [{ name: 'Extra', quantity: 2 }, { name: 'Extra', quantity: 1 }],
    groupedCustomOptionsNormalized: [{ key: 'fillings', label: 'Rellenos', quantity: 3,
      rows: [{ name: 'Crema', quantity: 2 }, { name: 'Crema', quantity: 1 }] }],
  }];
  const tree = CategorySalesReport({ monthlyStats });
  let stackedTables = false;
  function visit(node) {
    if (Array.isArray(node)) {
      const keys = node.filter(React.isValidElement).map(child => child.key).filter(key => key !== null);
      assert.equal(keys.length, new Set(keys).size, `Claves repetidas: ${keys}`);
      node.forEach(visit);
      return;
    }
    if (!React.isValidElement(node)) return;
    if (node.type === 'Stack' && node.props.spacing === 2 && node.props.sx?.width === '100%') stackedTables = true;
    assert.notEqual(node.props.sx?.gridTemplateColumns?.lg, 'repeat(2, minmax(0, 1fr))');
    Object.values(node.props).forEach(value => { if (Array.isArray(value) || React.isValidElement(value)) visit(value); });
  }
  visit(tree);
  assert.equal(stackedTables, true);
});


test('refresh del reporte funciona también sin resultados y se deshabilita mientras actualiza', () => {
  const { CategorySalesReport } = loader({ treeOnly: true })(componentPath);
  for (const monthlyStats of [[], [report]]) {
    let calls = 0;
    const findRefresh = tree => {
      if (Array.isArray(tree)) return tree.map(findRefresh).find(Boolean);
      if (!React.isValidElement(tree)) return null;
      if (tree.type === 'IconButton' && tree.props['aria-label'] === 'Actualizar ventas') return tree;
      return Object.values(tree.props).map(findRefresh).find(Boolean);
    };
    const tree = CategorySalesReport({ monthlyStats, handleRefresh: () => { calls++; } });
    const button = findRefresh(tree); assert.ok(button); assert.equal(button.props.disabled, false);
    button.props.onClick(); assert.equal(calls, 1);
    const pending = CategorySalesReport({ monthlyStats, refreshing: true, handleRefresh() {} });
    assert.equal(findRefresh(pending).props.disabled, true);
  }
});
