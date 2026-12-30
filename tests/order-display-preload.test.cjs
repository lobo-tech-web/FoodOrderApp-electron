const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
test('preload de pantalla expone secureStorage de solo lectura, sin credenciales de login ni APIs del panel',()=>{
 const exposed={},reads=[],listeners=new Map();
 const ipcRenderer={sendSync:(channel,key)=>{reads.push({channel,key});return 'test-value';},on:(name,listener)=>listeners.set(name,listener),removeListener:(name)=>listeners.delete(name)};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../preload.js'),'utf8'),{
  process:{argv:['--lobotech-order-display']},require:()=>({contextBridge:{exposeInMainWorld:(name,value)=>exposed[name]=value},ipcRenderer}),
 });
 assert.equal(exposed.orderDisplayAPI.isDisplay,true);
 assert.equal(exposed.secureStorage.getItem('token'),'test-value');
 assert.equal(exposed.secureStorage.getItem('user'),'test-value');
 assert.equal(exposed.secureStorage.getItem('loginCredentials'),null);
 assert.equal(exposed.secureStorage.setItem('token','changed'),false);
 assert.equal(exposed.secureStorage.removeItem('token'),false);
 assert.equal(reads.length,2);
 assert.equal(exposed.electronAPI,undefined);
 assert.equal(exposed.totemAPI,undefined);
 let changes=0;const off=exposed.orderDisplayAPI.onSessionChanged(()=>changes++);
 listeners.get('order-display:session-changed')();assert.equal(changes,1);
 off();assert.equal(listeners.size,0);
});
