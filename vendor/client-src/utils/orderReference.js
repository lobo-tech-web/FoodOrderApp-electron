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

export const getOfflineOrderReference = (order = {}) =>
  order?.clientOfflineOrderNumber ? `OFF-${order.clientOfflineOrderNumber}` : '';

export const formatOrderReference = (order = {}, options = {}) => {
  const reference = order?.deliveryReference;

  if (reference && /^[DL]-\d+$/.test(reference)) {
    const [prefix, number] = reference.split('-');
    return `${prefix} - #${number}`;
  }

  if (hasProvisionalOrderNumber(order)) {
    return getOfflineOrderReference(order) || `OFF-${getOrderDisplayNumber(order, options)}`;
  }

  return `#${getOrderDisplayNumber(order, options)}`;
};
