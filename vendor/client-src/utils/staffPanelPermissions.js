export const getStaffRestaurantId = user => user?.role === 'staff' ? user.restaurantId : user?.id;

export const canStaffUse = (user, module, action = 'read') =>
  user?.role === 'staff' && Boolean(user.restaurantId) && ['cashier', 'manager'].includes(user.staffRole) && user.permissions?.[module]?.[action] === true;

export const canStaffCloseRiders = user => user?.role === 'staff' && Boolean(user.restaurantId) && user.staffRole === 'manager' &&
  user.permissions?.orders?.markPaid === true && user.permissions?.cashRegister?.movements === true;