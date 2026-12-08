const OMITTED_FIELDS = new Set([
  'customOptions',
  'productCustomOptions',
  'category',
  'categories',
  'linkedCategories',
]);

export const createProductFormData = (product) => {
  const data = new FormData();

  Object.entries(product).forEach(([key, value]) => {
    if (OMITTED_FIELDS.has(key) || value === undefined || value === null) return;
    data.append(key, key === 'categoryIds' ? JSON.stringify(value) : value);
  });

  return data;
};
