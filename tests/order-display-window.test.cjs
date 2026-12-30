const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createOrderDisplayWindow}=require('../order-display-window');
function harness(devServerUrl){
 const windows=[],errors=[];
 class Window extends EventEmitter {
  constructor(options){super();this.options=options;this.webContents=new EventEmitter();this.webContents.setWindowOpenHandler=handler=>this.popup=handler;windows.push(this);}
  setMenu(menu){this.menu=menu;}
  isDestroyed(){return !!this.destroyed;}
  isMinimized(){return false;}
  show(){this.shown=true;}
  showInactive(){this.shown=true;}
  focus(){this.focused=true;}
  async loadURL(url){this.url=url;}
  async loadFile(file,options){this.file=file;this.loadOptions=options;}
  close(){this.destroyed=true;this.emit('closed');}
 }
 const manager=createOrderDisplayWindow({BrowserWindow:Window,screen:{getDisplayMatching:()=>({workArea:{x:100,y:0,width:1600,height:900}})},directory:'C:/app',devServerUrl,onError:error=>errors.push(error)});
 return {manager,windows,errors};
}
test('ventana independiente centrada, sin seleccionar monitor, sin privilegios del panel y sin duplicados',async()=>{
 const h=harness('http://localhost:5173/');
 await h.manager.open({getBounds:()=>({})});
 const w=h.windows[0];
 assert.equal(w.url,'http://localhost:5173/#/order-status-display');
 assert.equal(w.options.parent,undefined);
 assert.equal(w.options.x,300);
 assert.equal(w.options.width,1200);
 assert.equal(w.options.webPreferences.nodeIntegration,false);
 assert.equal(w.options.webPreferences.sandbox,true);
 assert.deepEqual(w.options.webPreferences.additionalArguments,['--lobotech-order-display']);
 w.webContents.id=42; w.webContents.mainFrame={};
 assert.equal(h.manager.isAuthorizedEvent({sender:{id:42},senderFrame:w.webContents.mainFrame}),true);
 assert.equal(h.manager.isAuthorizedEvent({sender:{id:43},senderFrame:w.webContents.mainFrame}),false);
 assert.equal(h.manager.isAuthorizedEvent({sender:{id:42},senderFrame:{}}),false);
 assert.deepEqual(w.popup({url:'https://example.com'}),{action:'deny'});
 let prevented=false;
 w.webContents.emit('will-navigate',{preventDefault(){prevented=true;}},'https://example.com');
 assert.equal(prevented,true);
 w.emit('ready-to-show'); assert.equal(w.shown,true);
 await h.manager.open({getBounds:()=>({})});assert.equal(h.windows.length,1);assert.equal(w.focused,true);
 h.manager.close();await h.manager.open({getBounds:()=>({})});assert.equal(h.windows.length,2);
 assert.deepEqual(h.errors,[]);
});
test('la versión empaquetada abre el index compilado con la ruta de estados',async()=>{
 const h=harness();await h.manager.open({getBounds:()=>({})});
 assert.ok(h.windows[0].file.endsWith('index.html'));
 assert.deepEqual(h.windows[0].loadOptions,{hash:'/order-status-display'});
});
