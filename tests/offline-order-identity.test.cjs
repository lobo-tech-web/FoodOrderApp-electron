const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { resolveOfflineCreator, validateRequestIdentity, attachOfflineIdentity } = require('../../FoodOrderApp-api/src/utils/offlineOrderIdentity');

test('creator is resolved from restaurant membership, never from an unverified client name', async () => {
  const input = { data: { clientOfflineId: 'offline-1', offlineCreator: { id: 'staff', role: 'staff', name: 'Forged' } },
    authUser: { id: 'shop', role: 'admin' }, restaurantId: 'shop', transaction: {}, actorData: { type: 'ADMIN' },
    RestaurantStaff: { findOne: async ({ where }) => where.restaurantId === 'shop' ? { id: 'staff', name: 'Lucía' } : null } };
  assert.equal((await resolveOfflineCreator(input)).name, 'Lucía');
  await assert.rejects(resolveOfflineCreator({ ...input, RestaurantStaff: { findOne: async () => null } }), e => e.status === 403);
  await assert.rejects(resolveOfflineCreator({ ...input, authUser: { role: 'staff', id: 'other' } }), e => e.status === 403);
});
test('retry attaches the printed offline identity once without changing paid totals or the delivery reference', async () => {
  const order = { id: 99, isPaid: true, totalAmount: 1200, deliveryReference: 'L-08',
    async update(data) { Object.assign(this, data); } };
  const data = { clientOfflineId: 'offline-23', clientOfflineOrderNumber: 23 };
  await attachOfflineIdentity({ order, data, authUser: { role: 'admin' }, transaction: {} });
  await attachOfflineIdentity({ order, data, authUser: { role: 'admin' }, transaction: {} });
  assert.equal(order.deliveryReference, 'L-08');
  assert.equal(order.isPaid, true);
  assert.equal(order.totalAmount, 1200);
  assert.equal(order.clientOfflineOrderNumber, 23);
  await assert.rejects(attachOfflineIdentity({ order, data: { ...data, clientOfflineOrderNumber: 24 }, authUser: { role: 'admin' } }), e => e.status === 409);
});
test('request identifiers are validated and forbidden for public/totem input', () => {
  const data = { clientRequestId: randomUUID() };
  validateRequestIdentity({ data, authUser: { role: 'admin' } });
  assert.throws(() => validateRequestIdentity({ data, authUser: { role: 'user' } }), e => e.status === 403);
  assert.throws(() => validateRequestIdentity({ data: { clientRequestId: 'bad' }, authUser: { role: 'admin' } }), e => e.status === 400);
});

test('offline outbox is persisted before sending, survives a restart, and merges with the matching server order', () => {
  const vm = require('node:vm'), path = require('node:path');
  const { outputFiles } = require('esbuild').buildSync({ entryPoints: [path.resolve(__dirname, '../vendor/client-src/utils/offlineStorage.js')],
    bundle: true, write: false, platform: 'node', format: 'cjs' });
  const files = new Map();
  const window = { navigator: { onLine: true }, crypto: { randomUUID }, dispatchEvent: () => {},
    localStorage: { getItem: k => files.get(k), setItem: (k, v) => files.set(k, v) } };
  window.localStorage.setItem('user', JSON.stringify({ id: 'staff', role: 'staff', name: 'Lucía', restaurantId: 'shop' }));
  const load = () => {
    const module = { exports: {} };
    vm.runInNewContext(outputFiles[0].text, { module, exports: module.exports, window, CustomEvent: class {}, console });
    return module.exports;
  };
  window.secureStorage = { getItem: () => null };
  const initial = load();
  assert.equal(initial.getOfflineCreator().id, 'staff');
  const staged = initial.createOfflineOrder({ restaurantId: 'shop' }, { submitting: true });
  assert.equal(initial.getPendingOfflineOrders().length, 0);
  assert.equal(staged.offlineCreator.id, 'staff');
  assert.ok(staged.clientRequestId);
  assert.equal('clientOfflineOrderNumber' in staged, false);
  // Una solicitud online exitosa no reserva ni consume un número OFF.
  initial.discardOfflineSubmission(staged.clientOfflineId);
  const day = { year: '2026', month: '12', day: '21' };
  files.set('lobotech:offline:restaurant:shop', JSON.stringify({ ordersByDate: { '2026-12-21': Array(50).fill({ dailyOrderNumber: 50 }) } }));
  const first = initial.createOfflineOrder({ restaurantId: 'shop', orderDate: day });
  assert.equal(first.clientOfflineOrderNumber, 1);
  initial.markOfflineOrderSynced(first.id, { id: 90, deliveryReference: 'L-08' });
  const second = initial.createOfflineOrder({ restaurantId: 'shop', orderDate: day }, { submitting: true });
  assert.equal('clientOfflineOrderNumber' in second, false);
  const queued = initial.queueOfflineSubmission(second.id);
  assert.equal(queued.clientOfflineOrderNumber, 2);
  assert.equal(initial.queueOfflineSubmission(second.id).clientOfflineOrderNumber, 2);
  assert.equal(initial.createOfflineOrder({ restaurantId: 'shop', orderDate: { ...day, day: '22' } }).clientOfflineOrderNumber, 1);
  assert.equal(initial.createOfflineOrder({ restaurantId: 'another-shop', orderDate: day }).clientOfflineOrderNumber, 1);
  const interrupted = initial.createOfflineOrder({ restaurantId: 'shop', orderDate: day }, { submitting: true });
  const restarted = load();
  const recovered = restarted.getPendingOfflineOrders().find(order => order.clientRequestId === interrupted.clientRequestId);
  assert.equal(recovered.clientOfflineOrderNumber, 3);
  assert.equal(recovered.clientRequestId, interrupted.clientRequestId);
  const server = { id: 99, clientRequestId: interrupted.clientRequestId, deliveryReference: 'L-08' };
  assert.equal(restarted.mergeOrdersWithOffline([server], 'shop').filter(order => order.clientRequestId === interrupted.clientRequestId).length, 1);
  window.localStorage.setItem = () => { throw Error('Quota exceeded'); };
  assert.throws(() => restarted.createOfflineOrder({ restaurantId: 'shop' }), /Quota/);
});
