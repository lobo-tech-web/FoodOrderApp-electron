const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

test('Admin reactiva cancelados en ambos modales; empleados quedan bloqueados', {
  skip: !process.env.PLAYWRIGHT_MODULE_PATH,
  timeout: 120000,
}, async t => {
  const { createServer } = await import('vite');
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
  const harness = `
    import React,{useState} from 'react';
    import {createRoot} from 'react-dom/client';
    import {MemoryRouter} from 'react-router-dom';
    import {ThemeProvider} from '@mui/material';
    import {AdminDesktopProviders} from '/src/providers/AdminDesktopProviders.jsx';
    import {UserContext} from '/vendor/client-src/context/Users.jsx';
    import {useLobotechThemeContext} from '/vendor/client-src/context/lobotechThemeContext.js';
    import {ModalEditOrder} from '/vendor/client-src/components/PanelComponents/ModalEditOrder/ModalEditOrder.jsx';
    import {ModalEditArrayOrders} from '/vendor/client-src/components/PanelComponents/ModalEditArrayOrders/ModalEditArrayOrders.jsx';
    function App(){
      const {lobotechTheme}=useLobotechThemeContext();
      const [mode,setMode]=useState(null),[role,setRole]=useState('admin');
      window.openMode=setMode;window.changeRole=setRole;
      const user={id:'restaurant',restaurantId:'restaurant',role,staffRole:'manager',permissions:{orders:{read:true,edit:true,updateStatus:true,cancel:true}}};
      const selected=[{id:101,status:'CANCELADO'}];
      const props={showAlert:(...args)=>{window.alertLog=args;},cashSession:{id:'session',status:'OPEN'},cashRegisterId:'cash'};
      return <ThemeProvider theme={lobotechTheme}><UserContext.Provider value={{userState:{user}}}>
        {mode==='single' && <ModalEditOrder {...props} show onClose={()=>setMode(null)} showOrder={selected[0]} onOrderUpdated={()=>{}}/>}
        {mode==='bulk' && <ModalEditArrayOrders {...props} show handleClose={()=>setMode(null)} showOrders={selected} refreshOrders={()=>{}}/>}
      </UserContext.Provider></ThemeProvider>;
    }
    createRoot(document.getElementById('root')).render(<MemoryRouter><AdminDesktopProviders><App/></AdminDesktopProviders></MemoryRouter>);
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
  await page.addInitScript(()=>{
    const user={id:'restaurant',role:'admin'};
    localStorage.setItem('user',JSON.stringify(user));
    localStorage.setItem('token',`e30.${btoa(JSON.stringify({...user,exp:Date.now()/1000+864000}))}.sig`);
    window.secureStorage=localStorage;
  });
  const fullOrder={id:101,restaurantId:'restaurant',restaurantName:'Local',status:'CANCELADO',clientName:'Cliente',clientEmail:'client@example.com',orderType:'RETIRO EN LOCAL',paymentMethod:'EFECTIVO',cartItems:[{productId:'product',name:'Producto',quantity:1,price:100,unitPrice:100,customOptions:[]}],totalAmount:100,totalRedeemPoints:0,totalRewardPoints:0};
  const writes=[];
  await page.route('**/*',async route=>{
    const request=route.request();
    if(!['fetch','xhr'].includes(request.resourceType())) return route.continue();
    if(request.method()==='PUT') {
      const body=request.postDataJSON();writes.push(body);
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({order:{...fullOrder,status:body.updateData?.status||body.ordersData?.status}})});
    }
    const detail=server.config.env.VITE_API_ORDERS_ID_ROUTER;
    const data=request.method()==='GET' && detail && request.url().includes(detail+'/101')?fullOrder:[];
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__staff-filters-test`);
  await page.waitForFunction(()=>window.openMode);
  for(const mode of ['single','bulk']) {
    for(const target of ['EN ENVIO','FINALIZADO']) {
      await page.evaluate(mode=>window.openMode(mode),mode);
      const dialog=page.getByRole('dialog');
      const status=dialog.getByRole('button',{name:mode==='bulk'?new RegExp(target==='EN ENVIO'?'EN ENVÍO':target):new RegExp('^'+target+'$')});
      await status.waitFor();assert.equal(await status.isEnabled(),true);
      await status.click();
      await dialog.getByRole('button',{name:'Guardar Cambios',exact:true}).click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(mode==='single'?writes.at(-1).updateData.status:writes.at(-1).ordersData.status,target);
    }
  }
  assert.equal(writes.length,4);
  await page.evaluate(()=>window.changeRole('staff'));
  for(const mode of ['single','bulk']) {
    await page.evaluate(mode=>window.openMode(mode),mode);
    const dialog=page.getByRole('dialog');await dialog.waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Guardar Cambios',exact:true}).isDisabled(),true);
    assert.equal(await dialog.getByRole('button',{name:'EN ENVIO',exact:true}).count(),0);
    await page.evaluate(()=>window.openMode(null));await dialog.waitFor({state:'hidden'});
  }
  assert.equal(writes.length,4);assert.deepEqual(errors,[]);
});
