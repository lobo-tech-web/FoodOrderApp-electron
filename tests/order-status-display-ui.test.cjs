const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

test('Pantalla de estados filtra pedidos reales y respeta el tema activo', {
  skip: !process.env.PLAYWRIGHT_MODULE_PATH,
  timeout: 120000,
}, async t => {
  const { createServer } = await import('vite');
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
  const harness = `
    import React,{useState} from 'react';
    import {createRoot} from 'react-dom/client';
    import {ThemeProvider} from '@mui/material';
    import {AdminDesktopProviders} from '/src/providers/AdminDesktopProviders.jsx';
    import {useLobotechThemeContext} from '/vendor/client-src/context/lobotechThemeContext.js';
    import {OrderStatusDisplay} from '/src/components/OrderStatusDisplay/OrderStatusDisplay.jsx';
    function App(){
      const {lobotechTheme,setTheme}=useLobotechThemeContext();
      const [orders,setOrders]=useState(undefined);
      window.setDisplayOrders=setOrders; window.changeTheme=setTheme;
      return <ThemeProvider theme={lobotechTheme}><OrderStatusDisplay orders={orders}/></ThemeProvider>;
    }
    createRoot(document.getElementById('root')).render(<AdminDesktopProviders><App/></AdminDesktopProviders>);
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
  const user={id:'staff',restaurantId:'restaurant',role:'staff',staffRole:'kitchen',businessName:'Local de prueba',permissions:{orders:{read:true}}};
  const orders=[];
  for(const orderType of ['RETIRO EN LOCAL','ESPERA EN LOCAL','PARA LLEVAR','CONSUMIR EN LOCAL','DELIVERY'])
    for(const status of ['EN PREPARACIÓN','LISTO PARA ENTREGAR','FINALIZADO','CANCELADO','PENDIENTE A CONFIRMAR','EN ENVIO']) {
      const id=orders.length+1;
      orders.push({id,deliveryReference:`L-${String(id).padStart(2,'0')}`,orderType,status,clientName:'Dato privado'});
    }
  await page.addInitScript(user=>{
    localStorage.setItem('user',JSON.stringify(user));
    localStorage.setItem('token',`e30.${btoa(JSON.stringify({...user,exp:Date.now()/1000+864000}))}.sig`);
    window.secureStorage=localStorage;
  },user);
  let reads=0;
  await page.route('**/*',async route=>{
    const request=route.request();
    if(!['fetch','xhr'].includes(request.resourceType())) return route.continue();
    const endpoint=server.config.env.VITE_API_ORDERS_MAIN_ROUTER;
    const isOrders=endpoint && request.url().includes(endpoint);
    if(isOrders) reads++;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(isOrders?orders:[])});
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__staff-filters-test`);
  const preparing=page.getByRole('region',{name:'EN PREPARACIÓN',exact:true});
  const ready=page.getByRole('region',{name:/^LISTO PARA (ENTREGAR|RETIRAR)$/,exact:true});
  await preparing.getByText('L - #01',{exact:true}).waitFor();
  assert.ok(reads>0);
  for(const [column,status] of [[preparing,'EN PREPARACIÓN'],[ready,'LISTO PARA ENTREGAR']]) {
    for(const order of orders) {
      const expected=order.orderType!=='DELIVERY' && order.status===status;
      assert.equal(await column.getByText(`L - #${String(order.id).padStart(2,'0')}`,{exact:true}).count(),expected?1:0);
    }
  }
  assert.equal(await page.getByText('Dato privado').count(),0);
  const before=await preparing.evaluate(el=>getComputedStyle(el).backgroundColor);
  await page.evaluate(()=>window.changeTheme('light'));
  await page.waitForFunction(before=>getComputedStyle(document.querySelector('section')).backgroundColor!==before,before);
  const next=orders.map(o=>o.id===2?{...o,status:'FINALIZADO'}:o);
  await page.evaluate(next=>window.setDisplayOrders(next),next);
  await ready.getByText('L - #02',{exact:true}).waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
});
