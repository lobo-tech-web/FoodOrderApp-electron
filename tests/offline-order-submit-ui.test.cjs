const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

test('Electron retains the original request after a lost HTTP response and syncs the same order', {
  skip: !process.env.PLAYWRIGHT_MODULE_PATH, timeout: 60000,
}, async t => {
  const { createServer } = await import('vite');
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
  const virtual = path.resolve(__dirname, '__offline_submit.jsx').replaceAll('\\', '/');
  const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, plugins: [{
    name: 'offline-submit-test', resolveId: id => id === '/__offline_submit.jsx' ? virtual : null,
    load: id => id === virtual ? `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {OrderProvider,useOrders} from '/vendor/client-src/context/Orders.jsx';
      function App(){ window.ordersAPI=useOrders();return <div>Ready</div>; }
      createRoot(document.getElementById('root')).render(<OrderProvider><App/></OrderProvider>);
    ` : null,
    configureServer(vite) { vite.middlewares.use('/__offline-submit', async (_req, res) => {
      res.setHeader('Content-Type','text/html');
      res.end(await vite.transformIndexHtml('/__offline-submit','<div id="root"></div><script type="module" src="/__offline_submit.jsx"></script>'));
    }); },
  }] });
  await server.listen();
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_BROWSER_PATH });
  t.after(async () => { await browser.close(); await server.close(); });
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const user = { id: 'shop', role: 'admin', businessName: 'Local' };
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', `e30.${btoa(JSON.stringify({ ...user, exp: Date.now()/1000+864000 }))}.signature`);
    window.secureStorage = localStorage;
  });
  let original, synchronized, succeed = false, loseSyncResponse = true;
  await page.route('**/*', async route => {
    const req = route.request();
    if (!['fetch','xhr'].includes(req.resourceType())) return route.continue();
    if (req.method() === 'POST' && req.url().endsWith('/sync')) {
      const [input] = req.postDataJSON().ordersData;
      synchronized = input;
      if (loseSyncResponse) {
        loseSyncResponse = false;
        return route.abort('connectionreset');
      }
      return route.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({
        syncedOrders: [{ clientOfflineId: input.clientOfflineId, order: {
          ...input, id:99, deliveryReference:'L-08', dailyOrderNumber:42,
        } }], failedOrders:[],
      }) });
    }
    if (req.method() === 'POST') {
      original = req.postDataJSON().orderData;
      if (succeed) return route.fulfill({ status:201, contentType:'application/json', body: JSON.stringify({
        ...original, id:100, deliveryReference:'L-09', dailyOrderNumber:43,
      }) });
      // El servidor lo habría guardado, pero el cliente pierde la respuesta.
      return route.abort('connectionreset');
    }
    return route.fulfill({ status:200, contentType:'application/json', body:'[]' });
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__offline-submit`);
  await page.waitForFunction(() => Boolean(window.ordersAPI));
  const offline = await page.evaluate(() => window.ordersAPI.addOrder({ restaurantId:'shop', clientName:'Test',
    cartItems:[{productId:'coffee',quantity:1}], paymentMethod:'EFECTIVO', orderType:'RETIRO EN LOCAL' }));
  assert.ok(offline.offlineOrder);
  assert.equal(offline.clientOfflineOrderNumber, 1);
  assert.equal(offline.clientRequestId, original.clientRequestId);
  assert.equal(original.clientOfflineOrderNumber, undefined);
  await assert.rejects(page.evaluate(() => window.ordersAPI.syncOfflineOrders()));
  const afterFailure = await page.evaluate(async () => (await import('/vendor/client-src/utils/offlineStorage.js')).getPendingOfflineOrders());
  assert.equal(afterFailure.length, 1);
  assert.equal(afterFailure[0].clientOfflineOrderNumber, 1);
  assert.equal(afterFailure[0].clientRequestId, original.clientRequestId);
  const synced = await page.evaluate(() => window.ordersAPI.syncOfflineOrders());
  assert.equal(synchronized.clientRequestId, original.clientRequestId);
  assert.equal(synchronized.clientOfflineOrderNumber, offline.clientOfflineOrderNumber);
  assert.equal(synced[0].order.deliveryReference, 'L-08');
  assert.equal(synced[0].order.clientOfflineOrderNumber, offline.clientOfflineOrderNumber);
  const pending = await page.evaluate(async () => (await import('/vendor/client-src/utils/offlineStorage.js')).getPendingOfflineOrders());
  assert.equal(pending.length, 0);
  succeed = true;
  const online = await page.evaluate(() => window.ordersAPI.addOrder({ restaurantId:'shop', clientName:'Online',
    cartItems:[{productId:'coffee',quantity:1}], paymentMethod:'EFECTIVO', orderType:'RETIRO EN LOCAL' }));
  assert.equal(online.clientOfflineOrderNumber, undefined);
  succeed = false;
  const nextOffline = await page.evaluate(() => window.ordersAPI.addOrder({ restaurantId:'shop', clientName:'Offline again',
    cartItems:[{productId:'coffee',quantity:1}], paymentMethod:'EFECTIVO', orderType:'RETIRO EN LOCAL' }));
  assert.equal(nextOffline.clientOfflineOrderNumber, 2);
});
