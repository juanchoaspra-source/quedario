import test from 'node:test';
import assert from 'node:assert/strict';
import { Auth } from '../src/auth.js';

const storage = map => ({ get: async k => structuredClone(map.get(k)), put: async (k, v) => map.set(k, structuredClone(v)), delete: async k => Array.isArray(k) ? k.filter(key => map.delete(key)).length : map.delete(k), list: async () => new Map([...map].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, structuredClone(v)])) });
const raw = async (auth, path, body) => (await auth.fetch(new Request('https://auth' + path, { method: 'POST', body: JSON.stringify(body) }))).json();
// Al entrar se da el permiso, como hace la pantalla de consentimiento.
const call = async (auth, path, body) => { const result = await raw(auth, path, body); if (path === '/login') await raw(auth, '/consent', { session: result.raw, birthDate: '1990-05-10', accept: true }); return result; };

test('la misma persona ve siempre sus grupos, entre con el proveedor que entre', async () => {
  const auth = new Auth({ storage: storage(new Map()) });
  const google = await call(auth, '/login', { provider: 'google', subject: 'g-1', email: 'Ana@Example.com', name: 'Ana' });
  await call(auth, '/remember', { accountId: google.account.id, groupId: 'grupo-1', name: 'Los del viernes', slug: 'los-del-viernes' });
  // Otro dispositivo y otro proveedor con el mismo correo: misma cuenta y mismos grupos.
  const facebook = await call(auth, '/login', { provider: 'facebook', subject: 'f-9', email: 'ana@example.com', name: 'Ana G.' });
  assert.equal(facebook.account.id, google.account.id);
  assert.deepEqual(facebook.account.providers, ['google', 'facebook']);
  assert.deepEqual((await call(auth, '/groups', { session: facebook.raw })).groups, [{ id: 'grupo-1', name: 'Los del viernes', slug: 'los-del-viernes', pending: 0 }]);
  await call(auth, '/forget', { accountId: google.account.id, groupId: 'grupo-1' });
  assert.deepEqual((await call(auth, '/groups', { session: google.raw })).groups, []);
  // Otra persona no ve nada ajeno y sin sesión no hay lista.
  const other = await call(auth, '/login', { provider: 'google', subject: 'g-2', email: 'bea@example.com', name: 'Bea' });
  assert.notEqual(other.account.id, google.account.id);
  assert.equal((await call(auth, '/groups', { session: 'inventada' })).groups, undefined);
});

test('las cuentas y sesiones antiguas de Google conservan su identificador', async () => {
  const map = new Map([['google:g-1', { id: 'cuenta-antigua', subject: 'g-1', email: 'ana@example.com', name: 'Ana', picture: '' }]]);
  const auth = new Auth({ storage: storage(map) });
  const login = await call(auth, '/login', { provider: 'google', subject: 'g-1', email: 'ana@example.com', name: 'Ana' });
  assert.equal(login.account.id, 'cuenta-antigua');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sesion-vieja')))].map(b => b.toString(16).padStart(2, '0')).join('');
  map.set(`session:${hash}`, { account: { id: 'cuenta-antigua', subject: 'g-1' }, expiresAt: Date.now() + 60000 });
  assert.equal((await call(auth, '/resolve', { session: 'sesion-vieja' })).account.id, 'cuenta-antigua');
});

test('las solicitudes pendientes se anotan solo en grupos de la lista y se conservan al volver a abrirlos', async () => {
  const auth = new Auth({ storage: storage(new Map()) });
  const ana = await call(auth, '/login', { provider: 'google', subject: 'g-1', email: 'ana@example.com', name: 'Ana' });
  const list = async () => (await call(auth, '/groups', { session: ana.raw })).groups;
  await call(auth, '/pending', { accountId: ana.account.id, groupId: 'grupo-1', pending: 3 });
  assert.deepEqual(await list(), []);
  await call(auth, '/remember', { accountId: ana.account.id, groupId: 'grupo-1', name: 'Uno', slug: 'uno' });
  await call(auth, '/pending', { accountId: ana.account.id, groupId: 'grupo-1', pending: 3 });
  await call(auth, '/remember', { accountId: ana.account.id, groupId: 'grupo-1', name: 'Uno', slug: 'uno' });
  assert.equal((await list())[0].pending, 3);
});

test('eliminar la cuenta borra sus datos y todas sus sesiones, pero no las de otras personas', async () => {
  const map = new Map();
  const auth = new Auth({ storage: storage(map) });
  const movil = await call(auth, '/login', { provider: 'google', subject: 'g-1', email: 'ana@example.com', name: 'Ana' });
  const ordenador = await call(auth, '/login', { provider: 'facebook', subject: 'f-1', email: 'ana@example.com', name: 'Ana' });
  const bea = await call(auth, '/login', { provider: 'google', subject: 'g-2', email: 'bea@example.com', name: 'Bea' });
  await call(auth, '/remember', { accountId: movil.account.id, groupId: 'grupo-1', name: 'Los del viernes', slug: 'los-del-viernes' });
  assert.equal((await call(auth, '/delete', { session: 'inventada' })).deleted, undefined);
  assert.equal((await call(auth, '/delete', { session: movil.raw })).deleted, true);
  assert.equal((await call(auth, '/resolve', { session: ordenador.raw })).account, null);
  const quedan = [...map.keys()];
  assert.equal(quedan.some(key => map.get(key) === movil.account.id || key.includes(movil.account.id) || key.includes('ana@')), false);
  assert.deepEqual(quedan.filter(key => !key.startsWith('session:')).sort(), [`account:${bea.account.id}`, 'email:bea@example.com', 'google:g-2']);
  assert.equal((await call(auth, '/resolve', { session: bea.raw })).account.id, bea.account.id);
  // Si vuelve a entrar, empieza con una cuenta nueva y vacía.
  const otraVez = await call(auth, '/login', { provider: 'google', subject: 'g-1', email: 'ana@example.com', name: 'Ana' });
  assert.notEqual(otraVez.account.id, movil.account.id);
  assert.deepEqual((await call(auth, '/groups', { session: otraVez.raw })).groups, []);
});

test('sin permiso la cuenta no ve sus grupos, y borrar la cuenta no salta el bloqueo de una persona menor', async () => {
  const auth = new Auth({ storage: storage(new Map()) }), person = { provider: 'google', subject: 'g-7', email: 'eva@example.com', name: 'Eva' };
  const first = await raw(auth, '/login', person);
  assert.equal(first.account.consent, false);
  assert.equal((await raw(auth, '/groups', { session: first.raw })).consent, true);
  const birthDate = (new Date().getFullYear() - 15) + '-01-01';
  assert.equal((await raw(auth, '/consent', { session: first.raw, birthDate, accept: true })).minor, true);
  await raw(auth, '/delete', { session: first.raw });
  const again = await raw(auth, '/login', person);
  assert.notEqual(again.account.id, first.account.id);
  assert.equal((await raw(auth, '/consent', { session: again.raw, birthDate: '1990-01-01', accept: true })).minor, true);
});

test('una cuenta bloqueada no entra ni borrándola, y se puede desbloquear', async () => {
  const auth = new Auth({ storage: storage(new Map()) }), person = { provider: 'google', subject: 'g-8', email: 'leo@example.com', name: 'Leo' };
  const first = await call(auth, '/login', person), id = first.account.id;
  assert.equal((await raw(auth, '/block', { accountId: 'nadie', on: true })).error, 'Esa cuenta ya no existe.');
  await raw(auth, '/block', { accountId: id, on: true });
  assert.deepEqual((await raw(auth, '/blocked', { ids: [id, 'otra'] })).blocked, [id]);
  assert.equal((await raw(auth, '/groups', { session: first.raw })).blocked, true);
  assert.equal((await raw(auth, '/consent', { session: first.raw, birthDate: '1990-05-10', accept: true })).error.startsWith('Hemos bloqueado'), true);
  await raw(auth, '/delete', { session: first.raw });
  const again = await call(auth, '/login', person), me = (await raw(auth, '/resolve', { session: again.raw })).account;
  assert.deepEqual([me.id, me.blocked, me.consent], [id, true, false]);
  await raw(auth, '/block', { accountId: id, on: false });
  assert.equal((await raw(auth, '/consent', { session: again.raw, birthDate: '1990-05-10', accept: true })).account.consent, true);
});
