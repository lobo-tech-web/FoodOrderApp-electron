export const getStaffNavigation = (user) => {
  const role = user?.role === 'staff' ? user.staffRole : null;
  const kitchen = role === 'kitchen';
  const manager = role === 'manager';
  const catalog = manager || role === 'cashier';

  return {
    kitchen, manager, catalog,
    allowedTabs: kitchen
      ? [1]
      : catalog
        ? [1, 2, 21, 22, 3, ...(manager ? [11, 4, 41, 42] : [])]
        : [],
  };
};