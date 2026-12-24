const assert = require("node:assert/strict");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const { getNextDeliveryReference } = require("../../FoodOrderApp-api/src/utils/orderDeliveryReference.js");

test("delivery references use independent daily restaurant counters, including cancellations and changed types", async () => {
  const rows = [];
  const transaction = {};
  const Orders = { sequelize: { query: async (sql, options) => {
    assert.equal(options.transaction, transaction);
    assert.match(sql, /MAX\(SUBSTRING\("deliveryReference" FROM 3\)::BIGINT\)/);
    const { restaurantId, dailyOrderDate, pattern } = options.replacements;
    const max = rows.filter((row) => row.restaurantId === restaurantId &&
      row.dailyOrderDate === dailyOrderDate && new RegExp(pattern).test(row.deliveryReference))
      .reduce((last, row) => Math.max(last, Number(row.deliveryReference.slice(2))), 0);
    return [[{ nextNumber: String(max + 1) }]];
  } } };
  const create = async (orderType, overrides = {}) => {
    const data = { restaurantId: "shop", dailyOrderDate: "2026-12-17", orderType, ...overrides };
    const deliveryReference = await getNextDeliveryReference({ Orders, ...data, transaction });
    rows.push({ ...data, deliveryReference });
    return deliveryReference;
  };
  assert.equal(await create("CONSUMIR EN LOCAL"), "L-01");
  assert.equal(await create("DELIVERY"), "D-01");
  assert.equal(await create("DELIVERY"), "D-02");
  assert.equal(await create("PARA LLEVAR"), "L-02");
  rows[1].orderType = "CONSUMIR EN LOCAL";
  rows[2].status = "CANCELADO";
  assert.equal(await create("DELIVERY"), "D-03");
  assert.equal(await create("ESPERA EN LOCAL"), "L-03");
  assert.equal(await create("RETIRO EN LOCAL"), "L-04");
  assert.equal(await create("DELIVERY", { dailyOrderDate: "2026-12-18" }), "D-01");
  assert.equal(await create("DELIVERY", { restaurantId: "other-shop" }), "D-01");
  rows.push({ restaurantId: "shop", dailyOrderDate: "2026-12-17", deliveryReference: "D-99" });
  assert.equal(await create("DELIVERY"), "D-100");
  await assert.rejects(getNextDeliveryReference({ Orders, dailyOrderDate: "2026-12-17" }), /transacción/);
});

const loadFrontend = (file) => {
  const root = path.resolve(__dirname, "..");
  const { outputFiles } = require("esbuild").buildSync({
    entryPoints: [path.join(root, "vendor/client-src", file)],
    alias: { "@": path.join(root, "vendor/client-src") },
    bundle: true, write: false, platform: "node", format: "cjs",
  });
  const module = { exports: {} };
  vm.runInNewContext(outputFiles[0].text, { module, exports: module.exports, require });
  return module.exports;
};

test("display reference is stable regardless of delivery type, filters, original number or print override", () => {
  const { getOrderDisplayNumber: display, hasProvisionalOrderNumber: provisional } = loadFrontend("utils/orderReference.js");
  const order = { id: 702, deliveryReference: "D-03", dailyOrderNumber: 21, orderType: "CONSUMIR EN LOCAL" };
  assert.equal(display(order, { orderIndex: 999 }), "D-03");
  assert.equal(display({ id: 702, dailyOrderNumber: 21 }), 21);
  assert.equal(display({ id: "offline-1", orderIndex: 22, offlineOrder: true }), 22);
  assert.equal(provisional({ offlineOrder: true }), true);
  assert.equal(provisional(order), false);
});

test("customer ticket and kitchen slip print the same assigned reference, with provisional offline labels", () => {
  const { buildOrderTicketHtml: ticket } = loadFrontend("utils/printTemplates/orderTicketTemplate.js");
  const kitchen = loadFrontend("utils/printTemplates/orderKitchenTemplate.js");
  const buildKitchen = kitchen.buildOrderKitchenHtml;
  assert.equal(typeof buildKitchen, "function");
  const order = { id: 702, dailyOrderNumber: 21, deliveryReference: "L-02", clientOfflineOrderNumber: 23, cartItems: [], orderType: "RETIRO EN LOCAL" };
  for (const build of [ticket, buildKitchen]) {
    assert.match(build(order, { orderIndex: 999 }), /PEDIDO L - #02/);
    assert.match(build(order), /Ticket original: OFF-23/);
    assert.match(build({ id: "offline-1", orderIndex: 22, offlineOrder: true }), /PROVISORIO/);
  }
});
