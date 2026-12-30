const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

test('Cocina usa tarjetas y guarda solamente el estado; otros roles conservan la tabla', {
  skip: !process.env.PLAYWRIGHT_MODULE_PATH,
  timeout: 120000,
}, async t => {
  const { createServer } = await import('vite');
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
  const harness = `
    import React, { useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { MemoryRouter } from 'react-router-dom';
    import { ThemeProvider } from '@mui/material';
    import { AdminDesktopProviders } from '/src/providers/AdminDesktopProviders.jsx';
    import { useLobotechThemeContext } from '/vendor/client-src/context/lobotechThemeContext.js';
    import { StaffDrawer } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffDrawer/StaffDrawer.jsx';
    import { StaffOrderPanel } from '/vendor/client-src/views/ControlPanel/StaffPanel/StaffOrderPanel/StaffOrderPanel.jsx';
    import { OrderTableFilters } from '/vendor/client-src/views/ControlPanel/AdminPanel/OrderPanel/OrderTableFilters/OrderTableFilters.jsx';
    function App() {
      const [status, setStatus] = useState([]);
      const [type, setType] = useState('TODOS');
      const { lobotechTheme } = useLobotechThemeContext();
      const [staffRole, setStaffRole] = useState('kitchen');
      const [activeTab, setActiveTab] = useState(1);
      window.setStaffRole = setStaffRole;
      const user = {...JSON.parse(localStorage.getItem('user')), staffRole};
      return <ThemeProvider theme={lobotechTheme}>
        {location.pathname.includes('drawer')
          ? <StaffDrawer user={user} activeTab={activeTab} setActiveTab={setActiveTab} onLogout={() => {}} />
          : location.pathname.includes('admin')
          ? <OrderTableFilters statusFilter={status} orderTypeFilter={type} statusCounts={{}} orderTypeCounts={{}}
              totalFilteredOrders={0} onStatusChange={setStatus} onOrderTypeChange={setType}
              onClearFilters={() => {setStatus([]);setType('TODOS');}} />
          : <StaffOrderPanel user={user} cashRegisterId="cash"
              cashSession={{id:'session',cashRegisterId:'cash',status:'OPEN'}} showAlert={() => {}} />}
      </ThemeProvider>;
    }
    createRoot(document.getElementById('root')).render(<MemoryRouter><AdminDesktopProviders><App /></AdminDesktopProviders></MemoryRouter>);
  `;
  const virtual = path.resolve(__dirname, '__virtual_staff_filters.jsx').replaceAll('\\', '/');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, plugins: [{
    name: 'staff-filters-test',
    resolveId(id) { if (id === '/__staff-filters.jsx') return virtual; },
    load(id) { if (id === virtual) return harness; },
    configureServer(vite) {
      for (const endpoint of ['/__staff-filters-test', '/__admin-filters-test', '/__staff-drawer-test']) vite.middlewares.use(endpoint, async (_req, res) => {
        res.setHeader('Content-Type', 'text/html');
        res.end(await vite.transformIndexHtml(endpoint, '<div id="root"></div><script type="module" src="/__staff-filters.jsx"></script>'));
      });
    },
  }] });
  await server.listen(); t.after(() => server.close());
  const browser = await chromium.launch({ headless: true,
    ...(process.env.PLAYWRIGHT_BROWSER_PATH && { executablePath: process.env.PLAYWRIGHT_BROWSER_PATH }),
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  page.setDefaultTimeout(15000);
  await page.clock.setFixedTime(new Date('2026-11-01T15:09:59Z'));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const user = { staffRole: 'kitchen', id: 'staff', restaurantId: 'restaurant', role: 'staff', permissions: { orders: { read: true, updateStatus: true } } };
  const orders = [
    ['DELIVERY', 'PENDIENTE A CONFIRMAR'], ['DELIVERY', 'EN ENVIO'], ['RETIRO EN LOCAL', 'EN PREPARACIÓN'],
    ['ESPERA EN LOCAL', 'EN PREPARACIÓN'], ['CONSUMIR EN LOCAL', 'CANCELADO'], ['RETIRO EN LOCAL', 'FINALIZADO'],
  ].map(([orderType, status], index) => ({ id: String(index + 1), dailyOrderNumber: index + 1, restaurantId: 'restaurant',
    clientName: `Cliente ${index + 1}`, orderType, status, totalAmount: 1000, paymentMethod: 'EFECTIVO', cartItems: [{productId:'coffee',name:'Café doble',quantity:2,customOptions:[{name:'Con leche',quantity:1},{name:'Sin azúcar',quantity:1}],productComment:'Leche tibia, sin espuma'}], comentary:'Entregar todo junto', isPaid: false,
    orderDate: { day: '01', month: '11', year: '2026', hour: '12', minute: '00' } }));
  orders[0].cartItems.push(...Array.from({length:20},(_,i)=>({name:`Producto adicional ${i+1}`,quantity:1})));
  await page.addInitScript(user => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', `e30.${btoa(JSON.stringify({...user,exp:Date.now()/1000+864000}))}.signature`);
    window.secureStorage = localStorage; window.electronAPI = {};
  }, user);
  const writes = [];
  let rejectUpdate = true;
  let rejectDetail = true;
  let detailsRequested = 0;
  await page.route('**/*', async route => {
    const request = route.request();
    if (!['fetch', 'xhr'].includes(request.resourceType())) return route.continue();
    const ordersURL = server.config.env.VITE_API_ORDERS_MAIN_ROUTER;
    const detailURL = server.config.env.VITE_API_ORDERS_ID_ROUTER;
    if (request.method() === 'GET' && detailURL && request.url().includes(detailURL + '/') && /\/\d+$/.test(new URL(request.url()).pathname)) {
      detailsRequested++;
      if (rejectDetail) return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'No se pudo cargar el pedido'})});
      const id = new URL(request.url()).pathname.split('/').at(-1);
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(orders.find(order => order.id === id))});
    }

    if (request.method() === 'PUT') {
      writes.push(request.postDataJSON());
      if (rejectUpdate) return route.fulfill({ status:400, contentType:'application/json', body:JSON.stringify({message:'Estado no disponible'}) });
      orders[0].status = writes.at(-1).updateData.status;
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({order:orders[0]})});
    }
    const body = request.method() === 'GET' && ordersURL && request.url().includes(ordersURL) ? orders.map(({ cartItems, ...summary }) => summary) : [];
    await route.fulfill({ status:200, contentType:'application/json', body:JSON.stringify(body) });
  });
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  await page.goto(`${base}/__staff-filters-test`);
  const panel = page.locator('[data-staff-order-panel]');
  await panel.getByText('Mostrando 4 pedidos', { exact:true }).waitFor();
  const cards = panel.getByRole('article');
  assert.equal(await cards.count(), 4);
  assert.equal(await panel.getByRole('article', {name:'Pedido #6',exact:true}).count(),0);
  assert.equal(await panel.locator('table').count(), 0);
  const card = panel.getByRole('article',{name:'Pedido #1',exact:true});
  await card.getByText('Tiempo de espera: 09:59',{exact:true}).waitFor();
  const normalBorder = await card.evaluate(element => getComputedStyle(element).borderTopColor);
  assert.equal(await card.getByText('Más de 10 min',{exact:true}).count(),0);
  await page.clock.setFixedTime(new Date('2026-11-01T15:10:01Z'));
  await card.getByText('Tiempo de espera: 10:01',{exact:true}).waitFor();
  assert.equal(await card.getByText('Más de 10 min',{exact:true}).count(),1);
  assert.notEqual(await card.evaluate(element => getComputedStyle(element).borderTopColor),normalBorder);

  const todos = panel.getByRole('button',{name:/^Todos/});
  assert.equal(await todos.evaluate(element => getComputedStyle(element).backgroundColor),'rgba(0, 0, 0, 0)');
  await todos.hover();
  assert.equal(await todos.evaluate(element => getComputedStyle(element).backgroundColor),'rgba(0, 0, 0, 0)');

  for (const text of ['PEDIDO #1', 'Cliente 1', 'DELIVERY']) {
    assert.ok((await card.textContent()).includes(text), text);
  }
  assert.ok((await card.textContent()).includes('01/11/2026 · 12:00'));
  assert.equal(detailsRequested, 0);
  assert.equal(await card.getByText(/Café doble|Sin productos detallados/).count(),0);
  assert.equal(await card.getByText(/EFECTIVO|TOTAL|PUNTOS/).count(), 0);
  assert.equal(await panel.getByRole('article',{name:'Pedido #5',exact:true}).count(),0);
  await card.getByRole('button', {name:/Cambiar estado/}).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await dialog.getByText('No se pudo cargar el pedido', {exact:true}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:/^Guardar (estado|cambios)$/}).isDisabled(),true);
  rejectDetail = false;
  await dialog.getByRole('button',{name:'Reintentar'}).click();
  await dialog.getByText('2 × Café doble', {exact:true}).waitFor();
  assert.equal(detailsRequested,2);
  for (const text of ['Cliente 1','DELIVERY','Con leche','Sin azúcar','Leche tibia, sin espuma']) assert.ok((await dialog.textContent()).includes(text),text);
  assert.equal(await dialog.getByRole('combobox').count(), 0);
  assert.equal(await dialog.getByRole('textbox').count(), 0);
  assert.equal(await dialog.getByRole('button', {name:'CANCELADO',exact:true}).count(),0);
  assert.equal(await dialog.getByRole('button', {name:'FINALIZADO',exact:true}).count(),0);
  const productsRegion = dialog.getByRole('region',{name:'Productos del pedido'});
  for(const viewport of [{width:768,height:800},{width:1024,height:768}]) {
    await page.setViewportSize(viewport);
    assert.equal(await productsRegion.evaluate(el=>el.scrollHeight>el.clientHeight),true);
    const before = await dialog.getByRole('button',{name:/^Guardar (estado|cambios)$/,exact:true}).boundingBox();
    await productsRegion.evaluate(el=>{el.scrollTop=el.scrollHeight;});
    const after = await dialog.getByRole('button',{name:/^Guardar (estado|cambios)$/,exact:true}).boundingBox();
    assert.ok(Math.abs(before.y-after.y)<1);
    assert.ok(after.y+after.height<=viewport.height);
    const statusButton = await dialog.getByRole('button',{name:'EN PREPARACIÓN',exact:true}).boundingBox();
    assert.ok(statusButton.y>=0 && statusButton.y+statusButton.height<=viewport.height);
  }

  const prepButton = dialog.getByRole('button',{name:'EN PREPARACIÓN',exact:true});
  await prepButton.click();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="dialog"] button')).some(el=>el.textContent.includes('EN PREPARACIÓN') && getComputedStyle(el).backgroundColor==='rgb(33, 150, 243)'));
  const selectedStyle = await prepButton.evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,icon:getComputedStyle(el.querySelector('svg')).color}));
  assert.deepEqual(selectedStyle,{background:'rgb(33, 150, 243)',color:'rgb(0, 0, 0)',icon:'rgb(0, 0, 0)'});

  await dialog.getByRole('button', {name:/^Guardar (estado|cambios)$/,exact:true}).click();
  await dialog.getByText('Estado no disponible', {exact:true}).waitFor();
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0], {updateData:{status:'EN PREPARACIÓN',cashRegisterId:'cash'}});
  rejectUpdate = false;
  await dialog.getByRole('button', {name:/^Guardar (estado|cambios)$/,exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[1], {updateData:{status:'EN PREPARACIÓN',cashRegisterId:'cash'}});
  await card.getByText('EN PREPARACIÓN', {exact:true}).waitFor();
  await card.getByRole('button',{name:/Cambiar estado/}).click();
  await dialog.getByRole('button',{name:'LISTO PARA ENTREGAR',exact:true}).waitFor();
  const readyButton = dialog.getByRole('button',{name:'LISTO PARA ENTREGAR',exact:true});
  await readyButton.click();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[role="dialog"] button')).some(el=>el.textContent.includes('LISTO PARA ENTREGAR') && getComputedStyle(el).backgroundColor==='rgb(255, 234, 0)'));
  assert.equal(await readyButton.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 234, 0)');
  assert.notEqual(await dialog.getByRole('button',{name:'EN PREPARACIÓN',exact:true}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(33, 150, 243)');

  await dialog.getByRole('button',{name:/^Guardar (estado|cambios)$/,exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.deepEqual(writes.at(-1), {updateData:{status:'LISTO PARA ENTREGAR',cashRegisterId:'cash'}});
  await card.waitFor({state:'hidden'});
  assert.equal(await cards.count(),3);
  await panel.getByRole('button',{name:/^Listos? para entregar/}).click();
  await panel.getByText('NO HAY PEDIDOS CON LOS FILTROS SELECCIONADOS',{exact:true}).waitFor();
  await panel.getByRole('button',{name:'Limpiar filtros'}).click();
  for (const width of [768,1440]) {
    await page.setViewportSize({width,height:1000});
    const rect=await cards.first().boundingBox();
    assert.ok(rect.width<width && rect.width>200);
  }
  await page.evaluate(() => window.setStaffRole('cashier'));
  await panel.locator('tbody tr').first().waitFor();
  assert.equal(await panel.locator('tbody tr').count(), 6);
  assert.equal(await panel.getByRole('article').count(), 0);
  assert.deepEqual(errors, []);
});
