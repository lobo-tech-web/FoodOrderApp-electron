const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { transformSync } = require('esbuild');
const React = require('react');

const root = path.resolve(__dirname, '..', fs.existsSync(path.join(__dirname, '../vendor/client-src')) ? 'vendor/client-src' : 'src');
function load(file, mocks = {}) {
  const filename = path.resolve(root, file);
  const module = { exports: {} };
  const code = transformSync(fs.readFileSync(filename, 'utf8'), {
    loader: filename.endsWith('.jsx') ? 'jsx' : 'js', format: 'cjs', jsx: 'automatic',
    define: { 'import.meta.env': JSON.stringify({
      VITE_API_PRODUCTS_POST_ROUTER: '/products', VITE_API_PRODUCTS_PUT_ROUTER: '/products/update',
    }) },
  }).code;
  new Function('require', 'module', 'exports', code)(id => {
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id.startsWith('@/')) return load(id.slice(2), mocks);
    return require(id);
  }, module, module.exports);
  return module.exports;
}
const helpers = load('utils/productCategories.js');
const categories = [{ id: 'a', name: 'Hamburguesas' }, { id: 'b', name: 'Promociones' }];
const product = { id: 'p', name: 'Combo', price: 100, userId: 'local', status: true,
  categoryId: 'a', categoryIds: ['a', 'b', 'a'], category: categories[0], categories };

test('categorías múltiples y productos antiguos se filtran sin duplicados ni mutar los datos', () => {
  const { getProductCategoryIds, getProductCategoryNames, productHasCategory } = helpers;
  assert.deepEqual(getProductCategoryIds(product), ['a', 'b']);
  assert.deepEqual(getProductCategoryNames(product), ['Hamburguesas', 'Promociones']);
  assert.equal(productHasCategory(product, 'b'), true);
  assert.equal(productHasCategory(product, 'c'), false);
  assert.deepEqual(getProductCategoryIds({ categoryId: 1 }), ['1']);
  assert.deepEqual(getProductCategoryNames({ category: 'Anterior' }), ['Anterior']);
  assert.deepEqual(getProductCategoryIds({ categoryId: 'a', categories }), ['a', 'b']);
  assert.equal([product].filter(p => ['a', 'b'].some(id => productHasCategory(p, id))).length, 1);
  assert.deepEqual(product.categoryIds, ['a', 'b', 'a']);
});

test('al quitar la principal se elige una categoría restante y se permiten limpiar todas antes de validar', () => {
  const next = helpers.updateProductCategories(product, ['b'], categories);
  assert.equal(next.categoryId, 'b');
  assert.equal(next.category, 'Promociones');
  assert.deepEqual(next.categoryIds, ['b']);
  assert.deepEqual(helpers.getProductCategoryNames(next), ['Promociones']);
  const empty = helpers.updateProductCategories(next, [], categories);
  assert.equal(empty.categoryId, '');
  assert.deepEqual(empty.categoryIds, []);
  assert.deepEqual(helpers.getProductCategoryIds(empty), []);
  assert.equal(product.categoryId, 'a');
});

test('crear y editar envían categoryIds como JSON por el cliente autenticado y omiten objetos de respuesta', async () => {
  const calls = [];
  const apiWithToken = Object.fromEntries(['post', 'put'].map(method => [method, async (url, data) => {
    calls.push({ method, url, data }); return { data: { ...product } };
  }]));
  const services = load('services/products.js', { './axiosConfig': { api: {}, apiWithToken } });
  const image = new File(['image'], 'foto.png', { type: 'image/png' });
  const input = { ...product, image, customOptions: [], productCustomOptions: [], linkedCategories: categories };
  await services.addProductService(input);
  await services.updateProductService(input);
  assert.deepEqual(calls.map(c => c.method), ['post', 'put']);
  for (const { data } of calls) {
    assert.deepEqual(JSON.parse(data.get('categoryIds')), product.categoryIds);
    assert.equal(data.get('categoryId'), 'a');
    assert.equal(data.get('image').name, 'foto.png');
    for (const field of ['category', 'categories', 'linkedCategories', 'customOptions', 'productCustomOptions']) {
      assert.equal(data.has(field), false, field);
    }
  }
  const { createProductFormData } = load('utils/productFormData.js');
  assert.equal(createProductFormData({ categoryId: 'a' }).has('categoryIds'), false);
  assert.equal(createProductFormData({ categoryIds: [] }).get('categoryIds'), '[]');
});

test('el formulario carga selecciones y permite cambiar secundarias y categoría principal', () => {
  const components = new Proxy({}, { get: (_, key) => key });
  const { ProductInfo } = load('components/PanelComponents/ModalEditProduct/ProductInfo/ProductInfo.jsx', {
    '@mui/material': components, '@mui/icons-material': components,
  });
  let state = { ...product, categoryIds: ['a', 'b'] };
  const setProduct = update => { state = update(state); };
  const render = () => ProductInfo({ product: state, setProduct, allCategories: categories });
  const find = (element, label) => {
    if (!element) return undefined;
    if (element.props?.inputProps?.['aria-label'] === label) return element;
    for (const child of React.Children.toArray(element.props?.children)) {
      const found = find(child, label); if (found) return found;
    }
  };
  const multi = find(render(), 'Categorías del producto');
  assert.equal(multi.props.multiple, true);
  assert.deepEqual(multi.props.value, ['a', 'b']);
  find(render(), 'Categoría principal del producto').props.onChange({ target: { value: 'b' } });
  assert.equal(state.categoryId, 'b');
  multi.props.onChange({ target: { value: ['a'] } });
  assert.equal(state.categoryId, 'a');
  assert.deepEqual(state.categoryIds, ['a']);
  find(render(), 'Categorías del producto').props.onChange({ target: { value: [] } });
  assert.equal(find(render(), 'Categorías del producto').props.error, true);
  assert.equal(state.categoryId, '');
});

if (fs.existsSync(path.join(root, 'utils/publicMenuVisibility.js'))) {
  test('ocultar la principal conserva el producto en una secundaria visible; oculta productos y categorías vacías', () => {
    const { filterPublicMenu } = load('utils/publicMenuVisibility.js');
    const input = { products: [product], categories: [...categories, { id: 'empty' }] };
    const visible = filterPublicMenu({ ...input, hiddenCategoryIds: ['a'] });
    assert.deepEqual(visible.products.map(p => p.id), ['p']);
    assert.deepEqual(visible.categories.map(c => c.id), ['b']);
    assert.equal(filterPublicMenu({ ...input, hiddenCategoryIds: ['a', 'b'] }).products.length, 0);
    assert.equal(filterPublicMenu({ ...input, hiddenProductIds: ['p'] }).categories.length, 0);
    assert.equal(filterPublicMenu({ ...input, products: [{ ...product, status: false }] }).products.length, 0);
    assert.equal(input.products[0].categoryId, 'a');
  });
}
