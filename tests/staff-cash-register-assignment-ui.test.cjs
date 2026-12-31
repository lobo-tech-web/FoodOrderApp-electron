const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

test('Empleado ve solo cajas permitidas, una caja bloquea selector y admin asigna predeterminada', {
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
    import {UserContext} from '/vendor/client-src/context/Users.jsx';
    import {CashRegisterGate} from '/vendor/client-src/views/ControlPanel/StaffPanel/CashRegisterGate/CashRegisterGate.jsx';
    import {StaffCashRegisterFields} from '/vendor/client-src/components/PanelComponents/ModalAssignStaffCashRegisters/StaffCashRegisterFields.jsx';
    import {CashRegisterPanel} from '/vendor/client-src/views/ControlPanel/AdminPanel/CashRegisterPanel/CashRegisterPanel.jsx';
    function App(){
      const {lobotechTheme}=useLobotechThemeContext();
      const [selected,setSelected]=useState(null),[session,setSession]=useState(null);
      const [form,setForm]=useState(location.search.includes('inactive')?{allowedCashRegisterIds:['b'],defaultCashRegisterId:'b'}:{allowedCashRegisterIds:[],defaultCashRegisterId:null});
      const panel=location.search.includes('panel');
      const editor=location.search.includes('editor') || panel;
      const user={id:editor?'restaurant':'staff',role:editor?'admin':'staff',restaurantId:'restaurant',staffRole:'cashier',permissions:{cashRegister:{open:true}}};
      return <ThemeProvider theme={lobotechTheme}><UserContext.Provider value={{userState:{user}}}>
        {panel?<CashRegisterPanel user={user}/>:editor?<><StaffCashRegisterFields form={form} onChange={(key,value)=>setForm(prev=>({...prev,[key]:value}))}/><pre id="form">{JSON.stringify(form)}</pre></>:
        <CashRegisterGate user={user} cashSession={session} selectedCashRegisterId={selected} onCashRegisterChange={setSelected} onCashSessionChange={setSession} showAlert={()=>{}} />}
      </UserContext.Provider></ThemeProvider>;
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
  await page.addInitScript(()=>{
    localStorage.clear();localStorage.setItem('user',JSON.stringify({id:'restaurant',role:'admin'}));
    localStorage.setItem('token',`e30.${btoa(JSON.stringify({id:'restaurant',role:'admin',exp:Date.now()/1000+864000}))}.sig`);
    window.secureStorage=localStorage;
  });
  let scenario='one';
  const registers=[{id:'a',name:'CAJA1',code:'CAJA1',isActive:true,isDefault:true},{id:'b',name:'CAJA2',code:'CAJA2',isActive:true,isStaffDefault:true}];
  const writes=[];
  const employees=[{id:'employee1',name:'Lucia',staffRole:'cashier',allowedCashRegisterIds:[],defaultCashRegisterId:null},{id:'chef',name:'Cocina',staffRole:'kitchen',allowedCashRegisterIds:[]}];
  await page.route('**/*',async route=>{
    const request=route.request();if(!['fetch','xhr'].includes(request.resourceType()))return route.continue();
    const staffUrl=server.config.env.VITE_API_RESTAURANT_STAFF_MAIN_ROUTER;
    if(staffUrl && request.url().includes(staffUrl)) return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(employees)});
    if(request.method()==='PUT' && request.url().includes('/assignment')) {
      const data=request.postDataJSON().data;writes.push(data);Object.assign(employees[0],data);
      for(const register of registers)register.assignedStaff=data.allowedCashRegisterIds.includes(register.id)?[{id:'employee1',name:'Lucia',staffRole:'cashier',isDefault:data.defaultCashRegisterId===register.id}]:[];
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(employees[0])});
    }
    const open=server.config.env.VITE_API_CASH_REGISTER_GET_OPEN_SESSIONS;
    const body=open && request.url().includes(open)?null:scenario==='empty'?[]:scenario==='one'?[registers[0]]:registers;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  const url=`http://127.0.0.1:${server.httpServer.address().port}/__staff-filters-test`;
  await page.goto(url);
  const selector=page.getByRole('combobox').first();
  await page.getByText('CAJA1',{exact:true}).first().waitFor();
  assert.equal(await selector.getAttribute('aria-disabled'),'true');
  scenario='multiple';await page.goto(url);
  await page.getByText('CAJA2',{exact:true}).first().waitFor();
  assert.equal(await selector.getAttribute('aria-disabled'),null);
  await selector.click();await page.getByRole('option',{name:/CAJA1/}).click();
  await page.getByText('CAJA1',{exact:true}).first().waitFor();
  scenario='empty';await page.goto(url);
  await page.getByText('No tenés cajas permitidas activas, solicitá la asignación al administrador.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('combobox').count(),0);
  scenario='multiple';await page.goto(url+'?editor');
  const fields=page.getByRole('combobox');
  await fields.first().click();await page.getByRole('option',{name:/CAJA2/}).click();await page.keyboard.press('Escape');
  await fields.nth(1).click();await page.getByRole('option',{name:'CAJA2',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#form').textContent.includes('"defaultCashRegisterId":"b"'));
  assert.deepEqual(JSON.parse(await page.locator('#form').textContent()),{allowedCashRegisterIds:['b'],defaultCashRegisterId:'b'});
  registers[1].isActive=false;
  await page.goto(url+'?editor&inactive');
  await fields.first().click();
  const inactive=page.getByRole('option',{name:/CAJA2/});
  assert.equal(await inactive.getAttribute('aria-disabled'),null);
  await inactive.click();await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.querySelector('#form').textContent.includes('"defaultCashRegisterId":null'));
  assert.deepEqual(JSON.parse(await page.locator('#form').textContent()),{allowedCashRegisterIds:[],defaultCashRegisterId:null});
  await fields.first().click();
  assert.equal(await page.getByRole('option',{name:/CAJA2/}).getAttribute('aria-disabled'),'true');
  await page.keyboard.press('Escape');
  registers[1].isActive=true;
  await page.goto(url+'?panel');
  await page.getByRole('button',{name:'Asignar empleados',exact:true}).click();
  const modal=page.getByRole('dialog');
  await modal.getByRole('combobox',{name:'Empleado',exact:true}).click();
  assert.equal(await page.getByRole('option',{name:/Cocina/}).count(),0);
  await page.getByRole('option',{name:/Lucia/}).click();
  await modal.getByRole('combobox',{name:'Cajas permitidas',exact:true}).click();
  await page.getByRole('option',{name:/CAJA2/}).click();await page.keyboard.press('Escape');
  await modal.getByRole('combobox',{name:'Caja predeterminada',exact:true}).click();
  await page.getByRole('option',{name:'CAJA2',exact:true}).click();
  await modal.getByRole('button',{name:'Guardar asignación',exact:true}).click();
  await modal.waitFor({state:'hidden'});
  await page.getByText('Lucia · Predeterminada',{exact:true}).waitFor();
  assert.deepEqual(writes,[{allowedCashRegisterIds:['b'],defaultCashRegisterId:'b'}]);
  assert.deepEqual(errors,[]);
});
