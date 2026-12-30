const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { outputFiles } = require('esbuild').buildSync({
  entryPoints:[path.resolve(__dirname,'../vendor/client-src/utils/kitchenOrderTiming.js')],bundle:true,write:false,platform:'node',format:'cjs',
});
const loaded = {exports:{}};
vm.runInNewContext(outputFiles[0].text,{module:loaded,exports:loaded.exports,require});
const {getKitchenOrderTiming:timing,KITCHEN_OVERDUE_MINUTES} = loaded.exports;
const start = Date.parse('2026-11-01T15:00:00Z');
const order = {status:'PENDIENTE A CONFIRMAR',orderDate:{year:'2026',month:'11',day:'01',hour:'12',minute:'00',second:'00'}};
test('espera desde la creación en Argentina, umbral estricto de 10 minutos y duración con horas',()=>{
 assert.equal(KITCHEN_OVERDUE_MINUTES,10);
 assert.equal(timing(order,start+599000).elapsed,'09:59');
 assert.equal(timing(order,start+600000).isOverdue,false);
 assert.equal(timing(order,start+601000).isOverdue,true);
 assert.equal(timing({...order,status:'EN PREPARACIÓN'},start+601000).elapsed,'10:01');
 assert.equal(timing(order,start+3661000).elapsed,'01:01:01');
 assert.equal(timing(order,start-1000).elapsed,'00:00');
});
test('no alerta por pedidos listos, enviados, cancelados o finalizados, ni fechas inválidas',()=>{
 for(const status of ['LISTO PARA ENTREGAR','EN ENVIO','CANCELADO','FINALIZADO']) assert.equal(timing({...order,status},start+1000000),null);
 assert.equal(timing({status:order.status},start),null);
 assert.equal(timing({...order,orderDate:{...order.orderDate,day:'32'}},start),null);
 assert.equal(timing({...order,orderDate:null,createdAt:'2026-11-01T15:00:00Z'},start+601000).isOverdue,true);
});
