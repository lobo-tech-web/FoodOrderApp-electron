// La principal se conserva; categoryIds define las ubicaciones del menú.
export const getProductCategoryIds = (product = {}) => [...new Set([
  product.categoryId ?? product.category?.id,
  ...(Array.isArray(product.categoryIds) ? product.categoryIds
    : (product.categories || []).map(category => category.id)),
].filter(id => id !== undefined && id !== null && id !== '').map(String))];

export const getProductCategoryNames = (product = {}) => {
  const ids = getProductCategoryIds(product);

  return [...new Set([
    typeof product.category === 'string' ? product.category : product.category?.name,
    ...(product.categories || [])
      .filter(category => ids.includes(String(category.id)))
      .map(category => category.name),
  ].filter(Boolean))];
};

export const productHasCategory = (product, categoryId) =>
  getProductCategoryIds(product).includes(String(categoryId));

export const updateProductCategories = (product, categoryIds, categories) => {
  const ids = [...new Set(categoryIds.map(String))];
  const categoryId = ids.includes(String(product.categoryId))
    ? String(product.categoryId) : ids[0] || '';
  return {
    ...product, categoryIds: ids, categoryId,
    category: categories.find(category => String(category.id) === categoryId)?.name || ''
  };
};
