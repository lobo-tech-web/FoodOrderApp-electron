export const normalizeOrderStatuses = (selection) =>
  [...new Set((Array.isArray(selection) ? selection : [selection])
    .filter((status) => status && status !== "TODOS"))];

export const toggleOrderStatus = (selection, status) => {
  if (status === "TODOS") return [];
  const statuses = normalizeOrderStatuses(selection);
  return statuses.includes(status)
    ? statuses.filter((value) => value !== status)
    : [...statuses, status];
};

export const filterOrdersByStatuses = (orders, selection) => {
  const statuses = normalizeOrderStatuses(selection);
  return statuses.length
    ? orders.filter((order) => statuses.includes(order.status))
    : orders;
};

export const getOrderStatusesLabel = (selection) =>
  normalizeOrderStatuses(selection).join(" + ") || "TODOS";
