// Los pedidos históricos conservan su valor; las opciones nuevas usan PARA LLEVAR.
export const normalizeOrderType = (value) =>
  value === 'ESPERA EN LOCAL' ? 'PARA LLEVAR' : value;

export const isTakeawayOrderType = (value) => normalizeOrderType(value) === 'PARA LLEVAR';

export const normalizeEnabledOrderTypes = (values) =>
  [...new Set(values.map(normalizeOrderType))];
