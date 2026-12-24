const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

test("counter ticket marks the balance as unpaid while paid tickets retain their label", () => {
  const root = path.resolve(__dirname, "..");
  const { outputFiles } = require("esbuild").buildSync({
    entryPoints: [path.join(root, "vendor/client-src/utils/printTemplates/orderTicketTemplate.js")],
    alias: { "@": path.join(root, "vendor/client-src") },
    bundle: true, write: false, platform: "node", format: "cjs",
  });
  const module = { exports: {} };
  vm.runInNewContext(outputFiles[0].text, { module, exports: module.exports, require });
  const build = module.exports.buildOrderTicketPrinterHtml;
  const pending = build({ isPaid: false }, { pendingCounterPayment: true });
  assert.match(pending, /PENDIENTE DE PAGO<br \/>PAGAR EN MOSTRADOR/);
  assert.doesNotMatch(pending, /ticket-paid-label">PAGADO</);
  assert.match(build({ isPaid: true }), /ticket-paid-label">PAGADO</);
});

test("receipt IPC accepts only completed paid orders or completed unpaid counter orders", async () => {
  const source = fs.readFileSync(path.join(__dirname, "../main.js"), "utf8");
  const start = source.indexOf("let printingTotemReceipt = false;");
  const end = source.indexOf("const createWindow =", start);
  let handler, response, printed;
  vm.runInNewContext(source.slice(start, end), {
    ipcMain: { handle: (_channel, callback) => { handler = callback; } },
    isTotemMode: true,
    isAuthorizedTotemEvent: () => true,
    totemManager: { getCheckout: async () => response },
    printerManager: { printHtml: async (data) => { printed = data; return { printed: true }; } },
    require: () => ({ buildOrderTicketPrinterHtml: (_order, options) => JSON.stringify(options) }),
  });
  response = { ok: true, checkout: { status: "COMPLETED", paymentMethod: "EFECTIVO", order: { isPaid: false } } };
  assert.equal((await handler({}, "checkout")).printed, true);
  assert.equal(JSON.parse(printed.html).pendingCounterPayment, true);
  response.checkout.paymentMethod = "MERCADO PAGO";
  assert.equal((await handler({}, "checkout")).printed, false);
  response.checkout.order.isPaid = true;
  assert.equal((await handler({}, "checkout")).printed, true);
  assert.equal(JSON.parse(printed.html).pendingCounterPayment, false);
  response.checkout.status = "PENDING";
  assert.equal((await handler({}, "checkout")).printed, false);
});

test("guest and identified checkout show payment options and both order identifiers", {
  skip: !process.env.PLAYWRIGHT_MODULE_PATH, timeout: 60000,
}, async (t) => {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
  const { preview } = await import("vite");
  const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_BROWSER_PATH });
  t.after(async () => {
    await browser.close();
    server.httpServer.closeAllConnections();
    await new Promise((resolve) => server.httpServer.close(resolve));
  });
  const cases = [390, 1024, 1920].flatMap((width) =>
    ["guest-cash", "guest-point", "identified-point", "identified-redeem", "identified-redeem-insufficient"].map((scenario) => ({ width, scenario })),
  );
  for (const { width, scenario } of cases) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.addInitScript((scenario) => {
      let checkout = null;
      window.totemAPI = {
        getRuntime: async () => ({ ok: true, mode: "totem", totemTheme: "dark" }),
        registerThemes: async () => ({ ok: true }),
        onThemeChanged: () => () => {},
        onRequestExit: () => () => {},
        onBackgroundChanged: () => () => {},
        getStatus: async () => ({ ok: true, linked: true, device: { id: "test", status: "ACTIVE" } }),
        getCatalog: async () => ({ ok: true, catalog: {
          paymentAvailability: { point: !scenario.includes("redeem") && scenario !== "guest-cash" }, restaurant: { businessName: "Test" },
          categories: [], products: [{ id: "coffee", name: "Café",
            displayPrice: scenario.includes("redeem") ? 0 : 1000,
            redeemPoints: scenario.includes("redeem") ? 100 : 0 }],
        } }),
        recoverCheckout: async () => ({ ok: true, checkout }),
        createCheckout: async (payload) => {
          window.__payload = payload;
          checkout = { id: "counter", status: "COMPLETED", paymentMethod: payload.paymentMethod,
            totalAmount: payload.expectedTotal, order: { id: 987, isPaid: payload.paymentMethod !== "EFECTIVO", dailyOrderNumber: 54, deliveryReference: "L-02" } };
          return { ok: true, checkout };
        },
        printReceipt: async () => ({ printed: true }),
        findCustomer: async (cuit) => ({ ok: true, found: true,
          customer: { name: "Cliente identificado", cuit, points: scenario.includes("insufficient") ? 50 : 1000 } }),
        finishCheckout: async () => { checkout = null; return { ok: true }; },
      };
    }, scenario);
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}`);
    await page.getByRole("button", { name: "Para llevar", exact: true }).click();
    await page.getByRole("button", { name: /Café/ }).click();
    await page.getByRole("button", { name: "Agregar al pedido", exact: true }).click();
    await page.getByRole("button", { name: "Ver carrito", exact: true }).click();
    await page.getByRole("button", { name: "Confirmar mi pedido" }).click();
    const identified = scenario.startsWith("identified");
    const redeem = scenario.includes("redeem");
    if (identified) {
      await page.getByRole("button", { name: "¡Identificate y sumá puntos!", exact: true }).click();
      await page.getByRole("textbox", { name: "DNI / CUIT / CUIL", exact: true }).fill("20329642330");
      await page.getByRole("button", { name: "Buscar", exact: true }).click();
      await page.getByText(/Cuenta identificada/).waitFor();
      const name = page.getByRole("textbox", { name: "Tu nombre", exact: true });
      assert.equal(await name.inputValue(), "Cliente identificado");
      assert.equal(await name.getAttribute("readonly"), "");
    } else {
      await page.getByRole("button", { name: "Continuar sin identificarme", exact: true }).click();
      assert.equal(await page.getByRole("textbox").count(), 0);
    }
    const counter = page.getByRole("button", { name: "Pagar con efectivo en mostrador", exact: true });
    const point = page.getByRole("button", { name: redeem ? "Confirmar canje" : "Pagar con Point de Mercado Pago", exact: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (redeem) {
      assert.equal(await counter.count(), 0);
      assert.equal(await point.isDisabled(), scenario.includes("insufficient"));
      if (scenario.includes("insufficient")) {
        await page.close();
        continue;
      }
    } else {
    assert.equal(await point.isDisabled(), scenario === "guest-cash");
    assert.equal(await counter.isEnabled(), true);
    }
    await (scenario === "guest-cash" ? counter : point).click();
    await page.getByText(scenario === "guest-cash" ? "Pedido creado con pago pendiente" : "Pedido creado exitosamente", { exact: true }).waitFor();
    await page.getByText("PEDIDO L - #02", { exact: true }).waitFor();
    await page.getByText("ID del pedido: #987", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.__payload.paymentMethod), scenario === "guest-cash" ? "EFECTIVO" : "MERCADO PAGO");
    assert.equal(await page.evaluate(() => window.__payload.clientName), identified ? "Cliente identificado" : "CREADO DESDE EL TOTEM");
    assert.equal(await page.evaluate(() => window.__payload.cuit), identified ? "20329642330" : "");
    assert.equal(await page.evaluate(() => window.__payload.expectedTotal), redeem ? 0 : 1000);
    await page.getByRole("button", { name: "Finalizar", exact: true }).click();
    await page.getByRole("heading", { name: "¡Hola!", exact: true }).waitFor();
    await page.close();
  }
});
