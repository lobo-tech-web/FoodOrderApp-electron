const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const esbuild = require('esbuild');
const React = require('react');
const root = path.resolve(__dirname, '..', 'vendor/client-src');

function loadUtils() {
  const result = { exports: {} };
  const code = esbuild.transformSync(fs.readFileSync(path.join(root, 'utils/userUtils.js'), 'utf8'), { format: 'cjs' }).code;
  new Function('module', 'exports', code)(result, result.exports);
  return result.exports;
}
const utils = loadUtils();
const profile = (role = 'admin', id = 'restaurant') => ({
  id, role, name: 'Responsable', email: 'test@example.com', cuit: '12345678', phone: '11223344',
  whatsappNumber: '54911223344', address: 'Calle 123', state: 'Buenos Aires', city: 'La Plata', postalCode: '1900',
  businessName: 'Local', activity: 'panaderia', paymentMethods: ['EFECTIVO'], enabledOrderTypes: ['DELIVERY'],
  workingHours: { LUNES: ['12:00-15:00'] },
});
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

// Ejecuta los handlers y efectos reales del modal con servicios simulados.
function harness({ user = profile(), viewerRole = 'dev' } = {}) {
  let props = { show: true, isEditing: true, showUser: user, handleClose() {} };
  let index = 0, tree;
  const slots = [], effects = [], pendingEffects = [], requests = [], saves = [];
  const useState = initial => {
    const position = index++;
    if (!(position in slots)) slots[position] = typeof initial === 'function' ? initial() : initial;
    return [slots[position], value => { slots[position] = typeof value === 'function' ? value(slots[position]) : value; }];
  };
  const useEffect = (fn, deps) => {
    const position = index++;
    const previous = effects[position];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
      pendingEffects.push(() => {
        previous?.cleanup?.();
        effects[position] = { deps, cleanup: fn() };
      });
    }
  };
  const material = new Proxy({ useTheme: () => ({ breakpoints: { down: () => '', up: () => '' } }), useMediaQuery: () => false }, {
    get(target, key) { return Object.hasOwn(target, key) ? target[key] : String(key); },
  });
  const mocks = {
    react: { ...React, useState, useEffect, useMemo: factory => { index++; return factory(); } },
    '@mui/material': material,
    '@/utils/userUtils.js': utils,
    '@/utils/argentinaLocations.js': { provinciasYciudades: { 'Buenos Aires': ['La Plata'] } },
    '@/utils/components/PaymentUtils.jsx': { paymentMethods: ['EFECTIVO', 'TRANSFERENCIA', 'MERCADO PAGO'].map(value => ({ value })) },
    '@/utils/components/OrderTypeUtils.jsx': { orderTypeOptions: ['DELIVERY', 'RETIRO EN LOCAL'].map(value => ({ value })) },
    '@/hooks/Alert.jsx': { useAlert: () => ({ showAlert() {}, AlertComponent: null }) },
    '@/components/LoadingComponent/LoadingComponent.jsx': { LoadingComponent: () => null },
    '@/context/Users.jsx': { useUser: () => ({ userState: { user: { id: 'viewer', role: viewerRole } },
      userModifier: async payload => { saves.push(payload); } }) },
    '@/services/users.js': { deleteUserService: async () => {}, getUserForEditingService: id => {
      const request = { id, ...deferred() }; requests.push(request); return request.promise;
    } },
  };
  const code = esbuild.transformSync(fs.readFileSync(path.join(root, 'components/PanelComponents/ModalEditUser/ModalEditUser.jsx'), 'utf8'), {
    format: 'cjs', loader: 'jsx', jsx: 'automatic',
  }).code;
  const result = { exports: {} };
  new Function('require', 'module', 'exports', code)(id => Object.hasOwn(mocks, id) ? mocks[id]
    : id.startsWith('@mui/icons-material/') ? { __esModule: true, default: 'Icon' } : require(id), result, result.exports);
  const { ModalEditUser } = result.exports;
  function render(nextProps) {
    props = { ...props, ...nextProps };
    index = 0;
    tree = ModalEditUser(props);
    while (pendingEffects.length) pendingEffects.shift()();
    return tree;
  }
  function all() {
    const found = [];
    function walk(node) {
      if (Array.isArray(node)) { node.forEach(walk); return; }
      if (!React.isValidElement(node)) return;
      found.push(node);
      Object.values(node.props).forEach(value => {
        if (Array.isArray(value) || React.isValidElement(value)) walk(value);
      });
    }
    walk(tree);
    return found;
  }
  const find = predicate => { const node = all().find(predicate); assert.ok(node, 'Elemento esperado del modal'); return node; };
  const checkbox = text => find(node => node.type === 'FormControlLabel' && allText(node.props.label).includes(text)).props.control;
  render(); render();
  return { requests, saves, render, all, find, checkbox,
    save: () => find(node => node.type === 'Button' && node.props.children === 'Guardar Cambios'),
    tabs: () => all().filter(node => node.type === 'Tab'),
    choose: value => { find(node => node.type === 'Tabs').props.onChange(null, value); render(); },
    ready: async value => { requests.at(-1).resolve(value); await new Promise(setImmediate); render(); },
    fail: async () => { requests.at(-1).reject(new Error('Sin conexión')); await new Promise(setImmediate); render(); },
  };
}
function allText(node) {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(allText).join(' ');
  return React.isValidElement(node) ? allText(node.props.children) : '';
}

test('estado de edición respeta listas exactas, vacías y JSON sin heredar opciones por defecto', () => {
  const source = profile();
  const form = utils.buildUserEditState(source);
  assert.deepEqual(form.paymentMethods, ['EFECTIVO']);
  assert.deepEqual(form.enabledOrderTypes, ['DELIVERY']);
  form.paymentMethods.push('TARJETA');
  assert.deepEqual(source.paymentMethods, ['EFECTIVO']);
  assert.deepEqual(utils.buildUserEditState({ paymentMethods: [], enabledOrderTypes: [] }).paymentMethods, []);
  assert.deepEqual(utils.buildUserEditState({}).enabledOrderTypes, []);
  assert.deepEqual(utils.buildUserEditState({ paymentMethods: '["EFECTIVO"]' }).paymentMethods, ['EFECTIVO']);
});
test('las tres pestañas existen; las del local están deshabilitadas para un user aunque lo edite dev', async () => {
  const user = profile('user');
  const h = harness({ user });
  await h.ready(user);
  assert.deepEqual(h.tabs().map(node => node.props.label), ['Información general', 'Datos del local', 'Horarios del local']);
  assert.equal(h.tabs()[1].props.disabled, true);
  assert.equal(h.tabs()[2].props.disabled, true);
  h.choose(1);
  assert.equal(h.find(node => node.props.id === 'edit-user-panel-0').props.hidden, false);
});
test('carga el perfil privado vigente y marca solo pagos y entregas activos', async () => {
  const h = harness({ user: { ...profile(), paymentMethods: ['TRANSFERENCIA'], enabledOrderTypes: ['RETIRO EN LOCAL'] } });
  assert.equal(h.requests[0].id, 'restaurant');
  assert.equal(h.save().props.disabled, true);
  await h.ready(profile());
  assert.equal(h.save().props.disabled, false);
  assert.equal(h.checkbox('EFECTIVO').props.checked, true);
  assert.equal(h.checkbox('TRANSFERENCIA').props.checked, false);
  assert.equal(h.checkbox('DELIVERY').props.checked, true);
  assert.equal(h.checkbox('RETIRO EN LOCAL').props.checked, false);
});
test('cambiar de pestaña conserva pagos, datos del local y horarios hasta guardar', async () => {
  const h = harness();
  await h.ready(profile());
  h.choose(1);
  h.checkbox('TRANSFERENCIA').props.onChange(); h.render();
  h.find(node => node.type === 'TextField' && node.props.name === 'businessName').props.onChange({ target: { name: 'businessName', value: 'Nuevo local' } }); h.render();
  h.choose(2);
  h.find(node => node.type === 'TextField' && node.props.value === '12:00-15:00').props.onChange({ target: { value: '10:00-14:00' } }); h.render();
  h.choose(0);
  await h.save().props.onClick();
  assert.equal(h.saves.length, 1);
  assert.equal(h.saves[0].businessName, 'Nuevo local');
  assert.deepEqual(h.saves[0].paymentMethods, ['EFECTIVO', 'TRANSFERENCIA']);
  assert.deepEqual(h.saves[0].enabledOrderTypes, ['DELIVERY']);
  assert.deepEqual(h.saves[0].workingHours.LUNES, ['10:00-14:00']);
});
test('admin puede abrir ambas pestañas del local y editar horarios', async () => {
  const h = harness({ viewerRole: 'admin' }); await h.ready(profile());
  assert.equal(h.tabs()[1].props.disabled, false);
  assert.equal(h.tabs()[2].props.disabled, false);
  h.choose(2);
  assert.equal(h.find(node => node.props.id === 'edit-user-panel-2').props.hidden, false);
  assert.ok(h.all().some(node => node.type === 'TextField' && node.props.value === '12:00-15:00'));
});
test('un fallo de carga bloquea el guardado y permite reintentar', async () => {
  const h = harness(); await h.fail();
  assert.equal(h.save().props.disabled, true);
  await h.save().props.onClick();
  assert.equal(h.saves.length, 0);
  h.find(node => node.type === 'Button' && node.props.children === 'Reintentar').props.onClick(); h.render();
  assert.equal(h.requests.length, 2);
  await h.ready(profile());
  assert.equal(h.save().props.disabled, false);
});
test('una respuesta anterior no sobrescribe al cambiar de usuario', async () => {
  const h = harness(); const old = h.requests[0];
  const next = profile('user', 'next');
  h.render({ showUser: next }); h.render();
  await h.ready(next);
  old.resolve(profile()); await new Promise(setImmediate); h.render();
  assert.equal(h.tabs()[1].props.disabled, true);
});
test('al quitar rol admin se deshabilitan pestañas y se omite configuración comercial', async () => {
  const h = harness(); await h.ready(profile());
  h.choose(1);
  h.find(node => node.type === 'Select' && node.props.name === 'role').props.onChange({ target: { name: 'role', value: 'user' } }); h.render();
  assert.equal(h.tabs()[1].props.disabled, true);
  assert.equal(h.find(node => node.props.id === 'edit-user-panel-0').props.hidden, false);
  await h.save().props.onClick();
  assert.equal(h.saves[0].activity, null);
  assert.equal(h.saves[0].businessSlug, null);
  assert.equal(Object.hasOwn(h.saves[0], 'paymentMethods'), false);
});
