# Referencias, sincronización offline y novedades

## Despliegue

1. Detener las instancias de FoodOrderApp-api.
2. En pgAdmin comprobar claves offline duplicadas:

```sql
SELECT "restaurantId", "clientOfflineId", COUNT(*)
FROM public.orders
WHERE "clientOfflineId" IS NOT NULL
GROUP BY "restaurantId", "clientOfflineId"
HAVING COUNT(*) > 1;
```

Debe devolver cero filas. Si devuelve filas, revisar esos pedidos antes de crear el índice; no borrarlos automáticamente.

3. Ejecutar completo `FoodOrderApp-api/sql/offline-order-idempotency.sql` en una sola pestaña. Incluye `BEGIN` y `COMMIT`. Si falla, ejecutar `ROLLBACK` y revisar el error. Las verificaciones deben mostrar dos índices.
4. Desplegar el backend actualizado y luego Electron. La nueva columna `clientRequestId` debe existir antes de iniciar la API nueva.

## Referencias

`deliveryReference` sigue guardándose como `L-08` o `D-02`. La interfaz y la impresión la presentan como `PEDIDO L - #08` o `PEDIDO D - #02`.

Los tickets sin sincronizar muestran `OFF-23`. Después de sincronizar, el panel y las reimpresiones conservan `Ticket original: OFF-23`. El número OFF no es único entre computadoras. La identidad interna se mantiene mediante la clave de solicitud UUID y el identificador offline original.

Los pedidos se guardan localmente antes de enviarlos. Una respuesta perdida conserva la misma clave para el siguiente intento; el backend recupera el pedido existente y adjunta su identidad offline sin volver a cobrar ni consumir puntos.

El creador se captura al crear offline y el servidor valida su pertenencia al local. Un empleado solo sincroniza sus propios pedidos; Admin/Dev pueden resolver creadores del local. La auditoría mantiene al usuario que efectivamente sincronizó.

Los pedidos offline antiguos sin información de creador no permiten reconstruirlo: conservan el comportamiento anterior, atribuido al usuario que los sincroniza.

## Changelog

El contenido se edita en `changelog.json`, usando como clave la versión exacta de la release. Se preparó contenido para **1.6.13**. Si se publica otra versión, cambiar/agregar la clave correspondiente antes de compilar.

El proceso principal guarda en `userData/changelog-state.json` la versión ejecutada y las novedades vistas. Después de una actualización real abre el modal una vez, hasta que se confirma “Entendido”. Si no hay contenido para la versión, no muestra un modal vacío. Una instalación nueva establece su versión inicial sin aviso automático.

Para migrar desde versiones sin este registro se utiliza la última versión anotada en `update.log`, si existe. Sin historial previo no se puede distinguir una instalación nueva de una actualización, y se establece una primera referencia silenciosa.

El menú `Aplicación > Novedades de esta versión` permite volver a consultar el contenido. No requiere conexión ni cambios en la base de datos.

## Archivos de esta tarea

### Backend

- `src/models/Orders.js`
- `src/controllers/orderController.js`
- `src/utils/offlineOrderIdentity.js` (nuevo)
- `sql/offline-order-idempotency.sql` (nuevo)

### Electron

- `main.js`
- `preload.js`
- `menu.js`
- `updater.js`
- `package.json`
- `changelog-manager.js` (nuevo)
- `changelog.json` (nuevo)
- `src/AdminDesktopApp.jsx`
- `src/components/ChangelogDialog.jsx` (nuevo)
- `src/components/LocalOrders/steps/SuccessStep.jsx`
- `src/components/TotemDevicesPanel/TotemCatalog/steps/TotemPaymentStep.jsx`
- `src/components/OrderStatusDisplay/OrderStatusDisplay.jsx`
- `vendor/client-src/context/Orders.jsx`
- `vendor/client-src/utils/offlineStorage.js`
- `vendor/client-src/utils/orderReference.js`
- `vendor/client-src/utils/printTemplates/orderTicketTemplate.js`
- `vendor/client-src/utils/printTemplates/orderKitchenTemplate.js`
- `vendor/client-src/views/ControlPanel/AdminPanel/OrderPanel/OrderInfo/OrderInfo.jsx`
- `vendor/client-src/components/PanelComponents/ModalRiderCashClosure/ModalConfirmCashClosure/ModalConfirmCashClosure.jsx`

### Pruebas

- `tests/order-delivery-reference.test.cjs`
- `tests/totem-order-transaction.test.cjs`
- `tests/totem-counter-payment.test.cjs`
- `tests/totem-ui.test.cjs`
- `tests/changelog.test.cjs` (nuevo)
- `tests/offline-order-identity.test.cjs` (nuevo)
- `tests/offline-order-submit-ui.test.cjs` (nuevo)
