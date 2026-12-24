const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

test('paneles propios de staff: consultas del local, edición por permiso e ingreso a cierres', {
  skip: !process.env.PLAYWRIGHT_MODULE_PATH, timeout: 120000,
}, async t => {
  const { createServer } = await import('vite');
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
  const harness = `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router-dom';
    import { ThemeProvider } from '@mui/material';
    import { AdminDesktopProviders } from '/src/providers/AdminDesktopProviders.jsx';
    import { useLobotechThemeContext } from '/vendor/client-src/context/lobotechThemeContext.js';
    import { StaffProductsPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffProductsPanel/StaffProductsPanel.jsx';
    import { StaffCategoriesPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffCategoriesPanel/StaffCategoriesPanel.jsx';
    import { StaffCustomOptionsPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffCustomOptionsPanel/StaffCustomOptionsPanel.jsx';
    import { StaffClientsPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffClientsPanel/StaffClientsPanel.jsx';
    import { StaffRidersPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffRidersPanel/StaffRidersPanel.jsx';
    import { StaffOrderAuditPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffOrderAuditPanel/StaffOrderAuditPanel.jsx';
    function App() {
      const { lobotechTheme } = useLobotechThemeContext();
      const user = JSON.parse(localStorage.getItem('user'));
      const Component = {products:StaffProductsPanel,categories:StaffCategoriesPanel,custom:StaffCustomOptionsPanel,clients:StaffClientsPanel,riders:StaffRidersPanel,audit:StaffOrderAuditPanel}[new URLSearchParams(location.search).get('panel')];
      return <ThemeProvider theme={lobotechTheme}><Component user={user} view={new URLSearchParams(location.search).get("view") || "riders"}/></ThemeProvider>;
    }
    createRoot(document.getElementById('root')).render(<MemoryRouter><AdminDesktopProviders><App/></AdminDesktopProviders></MemoryRouter>);
  `;
  const virtual = path.resolve(__dirname, '__virtual_staff_panels.jsx').replaceAll('\\', '/');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, plugins: [{
    name: 'staff-panels-test',
    resolveId(id) { if (id === '/__staff-panel-entry.jsx') return virtual; },
    load(id) { if (id === virtual) return harness; },
    configureServer(vite) { vite.middlewares.use('/__staff-panels', async (_req, res) => {
      res.setHeader('Content-Type', 'text/html');
      res.end(await vite.transformIndexHtml('/__staff-panels', '<div id="root"></div><script type="module" src="/__staff-panel-entry.jsx"></script>'));
    }); },
  }] });
  await server.listen(); t.after(() => server.close());
  const browser = await chromium.launch({ headless: true,
    ...(process.env.PLAYWRIGHT_BROWSER_PATH && { executablePath: process.env.PLAYWRIGHT_BROWSER_PATH }),
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(15000);
  const errors = [], requests = [];
  t.after(async () => { if (!t.passed) console.error({ errors, requests, text: await page.locator('body').innerText().catch(() => '') }); });
  page.on('pageerror', error => errors.push(error.message));
  const user = { id: 'employee', restaurantId: 'restaurant', role: 'staff', staffRole: 'cashier',
    permissions: { products: { read: true, update: false }, categories: { read: true }, clients: { read: true }, orders: { readAudit: true, markPaid: true }, cashRegister: { movements: true } } };
  await page.addInitScript(user => {
    if (!localStorage.getItem('user')) localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', `e30.${btoa(JSON.stringify({...user,exp:Date.now()/1000+864000}))}.signature`);
    window.secureStorage = localStorage; window.electronAPI = {};
  }, user);
  const product = { id: 'product', userId: 'restaurant', categoryId: 'category', name: 'Café prueba', price: 1200, status: true, image: '', productCustomOptions: [] };
  const env = server.config.env;
  let closed = false, failDraft = true, closeAttempt = 0, openSession = true;
  let draft = { initialCash: 0, cashDelivered: 0, notes: '' };
  await page.route('**/*', async route => {
    const request = route.request();
    if (!['fetch', 'xhr'].includes(request.resourceType())) return route.continue();
    const url = new URL(request.url());
    requests.push({ path: url.pathname, params: Object.fromEntries(url.searchParams), method: request.method(), body: request.postData() });
    const match = key => env[key] && url.pathname === env[key];
    let body = [], status = 200;
    if (match('VITE_API_PRODUCTS_MAIN_ROUTER')) body = [product,
      { ...product, id: 'tea', name: 'Té prueba', image: 'data:image/png;base64,broken' },
      { ...product, id: 'juice', name: 'Jugo prueba', image: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="orange"/></svg>') },
    ];
    if (match('VITE_API_PRODUCTS_PUT_ROUTER')) body = product;
    if (match('VITE_API_CATEGORY_MAIN_ROUTER')) body = [{ id: 'category', name: 'Cafetería', position: 1 }];
    if (match('VITE_API_CUSTOM_OPTION_GET_ROUTER')) body = [{ id: 'option', name: 'Leche', type: 'unique', items: [{ id: 'item', name: 'Con almendras', extraCost: 300 }] }];
    if (match('VITE_API_POINTS_USER_MAIN_ROUTER')) body = [{ id: 'points', user: { id: 'client', name: 'Cliente prueba', email: 'cliente@example.com' }, points: 50 }];
    if (match('VITE_API_RIDERS_GET_BY_RESTAURANT_ROUTER')) body = [{ id: 'rider', name: 'Cadete prueba', phone: '1234' }];
    if (match('VITE_API_RIDER_CASH_CLOSURE_GET_PENDING_DELIVERIES_ROUTER')) body = { rows: closed ? [] : [{ dateKey: '2026-11-01', dateLabel: '01/11/2026', riders: [{ riderId: 'rider', name: 'Cadete prueba', trips: 3, cashCollected: 2000, deliveryFeeTotal: 500,
      deliveries: Array.from({ length: 30 }, (_, index) => ({ id: `trip-${index}`, orderId: 123 + index, clientName: index ? `Cliente ${index}` : 'Cliente repartido', deliveryAddress: 'Calle 123', paymentMethod: 'EFECTIVO', orderTotal: 2000, deliveryCost: 500 })) }] },
      { dateKey: '2026-10-31', dateLabel: '31/10/2026', riders: [{ riderId: 'rider-2', name: 'Otro cadete', trips: 2, cashCollected: 1000, deliveryFeeTotal: 300, deliveries: [] }] },
    ] };
    if (match('VITE_API_CASH_REGISTER_MAIN_ROUTER')) body = [{ id: 'register', name: 'Mostrador', isActive: true }];
    if (match('VITE_API_CASH_REGISTER_GET_OPEN_SESSIONS')) body = openSession ? { id: 'session', status: 'OPEN', cashRegisterId: 'register' } : null;
    if (match('VITE_API_RIDER_CASH_CLOSURE_PUT_UPDATE_ROUTER') && !failDraft) draft = { ...draft, ...request.postDataJSON() };
    if (match('VITE_API_RIDER_CASH_CLOSURE_POST_OPEN_ROUTER') || match('VITE_API_RIDER_CASH_CLOSURE_PUT_UPDATE_ROUTER')) body = { closure: { id: 'closure', status: 'OPEN', ...draft }, deliveries: [{ id: 'delivery', orderId: 123, order: { id: 123, totalAmount: 2000, status: 'FINALIZADO', paymentMethod: 'EFECTIVO' }, riderCashAmount: 2000, deliveryCost: 500 }] };
    if (match('VITE_API_RIDER_CASH_CLOSURE_GET_BY_RESTAURANT_ROUTER')) body = [{ id: 'closure', closureDateKey: '2026-11-01', status: 'CLOSED', rider: { name: 'Cadete prueba' }, cashDelivered: 2000, expectedCashToAdmin: 2000, riderShouldKeep: 500 }];
    if (match('VITE_API_RIDER_CASH_CLOSURE_GET_BY_ID_ROUTER')) body = { id: 'closure', status: 'CLOSED', rider: { name: 'Cadete prueba' }, deliveries: [], adjustments: [] };
    if (match('VITE_API_RIDER_CASH_CLOSURE_PUT_UPDATE_ROUTER') && failDraft) {
      failDraft = false; status = 409; body = { message: 'Error de borrador de prueba' };
    }
    if (match('VITE_API_RIDER_CASH_CLOSURE_POST_CLOSE_ROUTER')) {
      closeAttempt++;
      if (closeAttempt === 1) { status = 409; body = { message: 'Error de cierre de prueba' }; }
      else if (closeAttempt === 2) { status = 409; body = { code: 'RIDER_PENDING_ORDERS', message: 'Hay pedidos pendientes', pendingOrders: [{ id: 999, deliveryReference: 'D-99', clientName: 'Pedido pendiente', status: 'EN ENVIO' }] }; }
      else { closed = true; body = { closure: { id: 'closure', status: 'CLOSED' } }; }
    }
    if (url.pathname === `${env.VITE_API_GET_ORDER_AUDIT}/daily`) body = { orders: [{ orderId: 123, clientName: 'Cliente auditado', currentStatus: 'FINALIZADO', actionCounts: { UPDATE: 1 } }] };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
  const base = `http://127.0.0.1:${server.httpServer.address().port}/__staff-panels`;
  await page.goto(`${base}?panel=products`);
  await page.getByText('Café prueba', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Editar producto' }).count(), 0);
  await page.locator('tbody').getByTestId('FastfoodIcon').nth(1).waitFor();
  assert.equal(await page.locator('tbody').getByTestId('FastfoodIcon').count(), 2);
  await page.getByRole('img', { name: 'Jugo prueba', exact: true }).waitFor();
  const search = page.getByRole('textbox', { name: 'Buscar en el listado' });
  const label = page.locator('label', { hasText: /^Buscar$/ });
  const checkSearchAlignment = async () => {
    const text = await label.boundingBox(), field = await search.boundingBox();
    assert.ok(Math.abs(text.y + text.height / 2 - field.y - field.height / 2) < 2);
  };
  await checkSearchAlignment();
  await page.setViewportSize({ width: 390, height: 844 });
  await checkSearchAlignment();
  await page.setViewportSize({ width: 1366, height: 900 });
  await search.fill('Té prueba');
  assert.equal(await page.locator('tbody tr').count(), 3);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  assert.equal(await page.locator('tbody tr').count(), 1);
  await page.getByText('Té prueba', { exact: true }).waitFor();
  await search.fill('Café prueba');
  await search.press('Enter');
  await page.getByText('Café prueba', { exact: true }).waitFor();
  assert.equal(await page.locator('tbody tr').count(), 1);
  await search.fill('');
  assert.equal(await page.locator('tbody tr').count(), 3);
  const beforeRefresh = requests.filter(request => request.path === env.VITE_API_PRODUCTS_MAIN_ROUTER).length;
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await page.getByText('Café prueba', { exact: true }).waitFor();
  assert.equal(requests.filter(request => request.path === env.VITE_API_PRODUCTS_MAIN_ROUTER).length, beforeRefresh + 1);
  await page.evaluate(() => { const user = JSON.parse(localStorage.user); user.staffRole = 'manager'; user.permissions.products.update = true; localStorage.user = JSON.stringify(user); });
  await page.reload();
  await page.getByRole('button', { name: 'Editar producto' }).first().click();
  await page.getByRole('dialog').waitFor();
  await page.waitForFunction(() => document.body.innerText.includes('EDITAR PRODUCTO'));
  assert.equal(await page.getByRole('button', { name: 'Eliminar', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Guardar Cambios' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.ok(requests.some(request => request.method === 'PUT' && request.path === env.VITE_API_PRODUCTS_PUT_ROUTER));
  assert.ok(requests.filter(request => request.path === env.VITE_API_CUSTOM_OPTION_GET_ROUTER).every(request => request.params.userId === 'restaurant'));
  await page.goto(`${base}?panel=categories`);
  await page.getByText('Cafetería', { exact: true }).waitFor();
  await page.goto(`${base}?panel=custom`);
  await page.getByText(/Con almendras/).waitFor();
  assert.match(await page.locator('tbody').innerText(), /300/);
  await page.goto(`${base}?panel=clients`);
  await page.getByText('Cliente prueba', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Ver historial' }).click();
  await page.getByText('HISTORIAL DE PUNTOS', { exact: true }).waitFor();
  await page.goto(`${base}?panel=riders`);
  await page.getByText('Cadete prueba', { exact: true }).waitFor();
  assert.equal(await page.getByRole('combobox', { name: 'Vista' }).count(), 0);
  await page.goto(`${base}?panel=riders&view=pending`);
  await page.getByRole('tablist', { name: 'Fechas de cierres' }).waitFor();
  await page.getByRole('tablist', { name: 'Cadetes por cerrar turno' }).waitFor();
  const scrollArea = page.getByRole('region', { name: 'Contenido de cierres pendientes' });
  for (const viewport of [{ width: 1024, height: 700 }, { width: 1366, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(() => {
      const node = document.querySelector('[aria-label="Contenido de cierres pendientes"]');
      return node && node.scrollHeight > node.clientHeight && node.getBoundingClientRect().bottom <= innerHeight - 8;
    });
    assert.equal(await scrollArea.evaluate(node => getComputedStyle(node).overflowY), 'auto');
    await scrollArea.evaluate(node => { node.scrollTop = node.scrollHeight; });
    const action = await page.getByRole('button', { name: 'Cerrar turno', exact: true }).boundingBox();
    const bounds = await scrollArea.boundingBox();
    assert.ok(action.y >= bounds.y && action.y + action.height <= bounds.y + bounds.height + 1);
    assert.ok(await scrollArea.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    await scrollArea.evaluate(node => { node.scrollTop = 0; });
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  const dates = page.getByRole('tablist', { name: 'Fechas de cierres' });
  assert.equal(await dates.getByRole('tab').count(), 2);
  await dates.getByRole('tab', { name: /31\/10\/2026/ }).click();
  await page.getByRole('tablist', { name: 'Cadetes por cerrar turno' }).getByRole('tab', { name: /Otro cadete/ }).waitFor();
  await dates.getByRole('tab', { name: /01\/11\/2026/ }).click();
  await page.evaluate(() => { const user = JSON.parse(localStorage.user); user.permissions.orders.markPaid = false; localStorage.user = JSON.stringify(user); });
  await page.reload();
  assert.equal(await page.getByRole('button', { name: 'Modificar', exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Cerrar turno', exact: true }).isDisabled(), true);
  await page.evaluate(() => { const user = JSON.parse(localStorage.user); user.permissions.orders.markPaid = true; localStorage.user = JSON.stringify(user); });
  await page.reload();
  await page.getByText('PEDIDOS REPARTIDOS', { exact: true }).waitFor();
  await page.getByText('Cliente repartido - Calle 123', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Modificar', exact: true }).click();
  const receivedCash = page.getByRole('spinbutton', { name: 'Efectivo entregado por el rider' });
  await receivedCash.fill('2000');
  await page.getByRole('button', { name: 'Guardar Borrador' }).click();
  await page.getByText('Error de borrador de prueba', { exact: true }).waitFor();
  assert.equal(await receivedCash.inputValue(), '2000');
  assert.equal(await page.getByRole('dialog').isVisible(), true);
  await page.getByRole('button', { name: 'Guardar Borrador' }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(Number(draft.cashDelivered), 2000);
  openSession = false;
  await page.getByRole('button', { name: 'Cerrar turno', exact: true }).click();
  await page.getByRole('button', { name: 'Realizar cierre' }).click();
  await page.getByText('Debes seleccionar una caja abierta para confirmar el cierre del delivery', { exact: true }).waitFor();
  assert.equal(closeAttempt, 0);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  openSession = true;
  await page.getByRole('button', { name: 'Cerrar turno', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  assert.ok(requests.some(request => request.path === env.VITE_API_RIDER_CASH_CLOSURE_POST_OPEN_ROUTER && JSON.parse(request.body).closureDateKey === '2026-11-01'));
  await page.getByRole('button', { name: 'Realizar cierre' }).click();
  await page.getByRole('button', { name: 'Confirmar cierre', exact: true }).click();
  await page.getByText('Error de cierre de prueba', { exact: true }).waitFor();
  assert.equal(closed, false);
  await page.getByRole('button', { name: 'Confirmar cierre', exact: true }).click();
  await page.getByText(/EL RIDER TIENE 1 PEDIDO/).waitFor();
  await page.getByRole('button', { name: 'Cerrar igualmente', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByText('No hay cierres pendientes', { exact: true }).waitFor();
  const closes = requests.filter(request => request.path === env.VITE_API_RIDER_CASH_CLOSURE_POST_CLOSE_ROUTER);
  assert.equal(closes.length, 3);
  assert.equal(JSON.parse(closes.at(-1).body).confirmPendingOrders, true);
  assert.equal(JSON.parse(closes[0].body).cashRegisterId, 'register');
  assert.equal(closes[0].params.closureId, 'closure');
  await page.goto(`${base}?panel=riders&view=history`);
  await page.getByRole('columnheader', { name: 'PAGADO AL CADETE', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Ver detalle', exact: true }).click();
  await page.getByRole('dialog').waitFor();
  assert.ok(requests.some(request => request.path === env.VITE_API_RIDER_CASH_CLOSURE_GET_BY_ID_ROUTER && request.params.closureId === 'closure'));
  await page.goto(`${base}?panel=audit`);
  await page.getByText('Cliente auditado', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Ver auditoría' }).click();
  await page.getByRole('dialog').waitFor();
  await page.evaluate(() => { const user = JSON.parse(localStorage.user); user.staffRole = 'kitchen'; localStorage.user = JSON.stringify(user); });
  const count = requests.length;
  await page.goto(`${base}?panel=products`);
  await page.getByText('No tenés permisos para consultar esta sección.', { exact: true }).waitFor();
  assert.equal(requests.slice(count).filter(request => request.path === env.VITE_API_PRODUCTS_MAIN_ROUTER).length, 0);
  assert.deepEqual(errors, []);
});
