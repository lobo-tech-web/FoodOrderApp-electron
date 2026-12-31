const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../vendor/client-src');
const source = fs.readFileSync(path.join(root, 'utils/orderTypes.js'), 'utf8');
const helpers = vm.runInNewContext(source.replaceAll('export ', '') + '\n({normalizeOrderType,isTakeawayOrderType,normalizeEnabledOrderTypes})');

test('new options use PARA LLEVAR and legacy restaurant settings are mapped without mutating the original', () => {
  const oldSettings = ['DELIVERY', 'ESPERA EN LOCAL', 'PARA LLEVAR'];
  assert.deepEqual(Array.from(helpers.normalizeEnabledOrderTypes(oldSettings)), ['DELIVERY', 'PARA LLEVAR']);
  assert.equal(oldSettings[1], 'ESPERA EN LOCAL');
  for (const file of ['utils/components/OrderTypeUtils.jsx', 'components/PanelComponents/ModalCreateOrder/OrderDetailsTab/sections/DeliverySection.jsx']) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(content, /value: ['"]PARA LLEVAR['"]/);
    assert.doesNotMatch(content, /ESPERA EN LOCAL/);
  }
});

test('takeaway retains final status, paid creation, combined payment branch and both print paths', () => {
  const modal = fs.readFileSync(path.join(root, 'components/PanelComponents/ModalCreateOrder/ModalCreateOrder.jsx'), 'utf8');
  const rules = modal.slice(modal.indexOf('const getStatusForOrderType'), modal.indexOf('const wait ='));
  const evaluate = vm.runInNewContext(rules + '\n({getStatusForOrderType,shouldPrintCustomerTicket,shouldPrintKitchenTicket})', { isTakeawayOrderType: helpers.isTakeawayOrderType });
  const paidExpression = modal.match(/const shouldCreatePaid = ([^;]+);/)[1];
  for (const orderType of ['PARA LLEVAR', 'ESPERA EN LOCAL']) {
    assert.equal(evaluate.getStatusForOrderType(orderType, 'PENDIENTE A CONFIRMAR'), 'FINALIZADO');
    assert.equal(evaluate.shouldPrintCustomerTicket(orderType), true);
    assert.equal(evaluate.shouldPrintKitchenTicket(orderType), true);
    assert.equal(vm.runInNewContext(paidExpression, {order:{orderType},isTakeawayOrderType:helpers.isTakeawayOrderType}), true);
  }
  for (const orderType of ['DELIVERY', 'RETIRO EN LOCAL', 'CONSUMIR EN LOCAL']) {
    assert.equal(vm.runInNewContext(paidExpression, {order:{orderType},isTakeawayOrderType:helpers.isTakeawayOrderType}), false);
  }
  assert.match(modal, /shouldCreatePaid[\s\S]*order.paymentMethod === "COMBINADO"/);
});


test('API defaults and submitted settings use the new value without mutating legacy input', () => {
  const { normalizeOrderType, validateEnabledOrderTypes } = require('../../FoodOrderApp-api/src/utils/userValidator.js');
  const original = ['ESPERA EN LOCAL', 'PARA LLEVAR', 'DELIVERY'];
  assert.deepEqual(validateEnabledOrderTypes(original), ['PARA LLEVAR', 'DELIVERY']);
  assert.equal(original[0], 'ESPERA EN LOCAL');
  assert.equal(normalizeOrderType(original[0]), 'PARA LLEVAR');
  assert.ok(!validateEnabledOrderTypes().includes('ESPERA EN LOCAL'));
  assert.ok(validateEnabledOrderTypes().includes('PARA LLEVAR'));
  assert.throws(() => validateEnabledOrderTypes(['INVALIDO']));
});

test('kitchen ticket keeps the takeaway style and prints the actual historical or new value', () => {
  const { outputFiles } = require('esbuild').buildSync({
    entryPoints: [path.join(root, 'utils/printTemplates/orderKitchenTemplate.js')],
    alias: {'@': root}, bundle: true, write: false, platform: 'node', format: 'cjs',
  });
  const module = {exports:{}};
  vm.runInNewContext(outputFiles[0].text, {module,exports:module.exports,require});
  for (const orderType of ['PARA LLEVAR', 'ESPERA EN LOCAL']) {
    const order = {id: 1,orderType,cartItems:[],deliveryReference:'L-01'};
    const html = module.exports.buildOrderKitchenHtml(order);
    assert.match(html, /class="order-type order-type-waiting"/);
    assert.ok(html.includes(orderType));
    assert.equal(order.orderType,orderType);
  }
});
