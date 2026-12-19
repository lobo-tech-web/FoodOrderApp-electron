// La referencia asignada por el servidor no se recalcula al filtrar ni cambiar el tipo.
export const getOrderDisplayNumber = (order = {}, options = {}) =>
  order?.deliveryReference ||
  order?.dailyOrderNumber ||
  options.orderIndex ||
  order?.clientOfflineOrderNumber ||
  order?.orderIndex ||
  order?.orderNumber ||
  order?.number ||
  options.fallback ||
  order?.id ||
  '';

export const hasProvisionalOrderNumber = (order = {}) =>
  Boolean(order?.offlineOrder && !order?.deliveryReference);
