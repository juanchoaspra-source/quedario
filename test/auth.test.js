import test from 'node:test';
import assert from 'node:assert/strict';
import { Auth } from '../src/auth.js';
import { setPassword, passwordMatches } from '../src/access.js';

const storage = map => ({ get: async k => structuredClone(map.get(k)), put: async (k, v) => map.set(k, structuredClone(v)), delete: async k => map.delete(k) });
const call = async (auth, path, body) => (await auth.fetch(new Request('https://auth' + path, { method: 'POST', body: JSON.stringify(body) }))).json();

test('la misma persona ve siempre sus grupos, entre con el proveedor que entre', async () => {
  const auth = new Auth({ storage: storage(new Map()) });
  const google = await call(auth, '/login', { provider: 'google', subject: 'g-1', email: 'Ana@Example.com', name: 'Ana' });
  await call(auth, '/remember', { accountId: google.account.id, groupId: 'grupo-1', name: 'Los del viernes', slug: 'los-del-viernes' });
  // Otro dispositivo y otro proveedor con el mismo correo: misma cuenta y mismos grupos.
  const facebook = await call(auth, '/login', { provider: 'facebook', subject: 'f-9', email: 'ana@example.com', name: 'Ana G.' });
  assert.equal(facebook.account.id, google.account.id);
  assert.deepEqual(facebook.account.providers, ['google', 'facebook']);
  assert.deepEqual((await call(auth, '/groups', { session: facebook.raw })).groups, [{ id: 'grupo-1', name: 'Los del viernes', slug: 'los-del-viernes' }]);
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

test('la contraseña del grupo usa como máximo las 100 000 iteraciones que admite Cloudflare', async () => {
  const group = { accessVersion: 0 };
  await setPassword(group, 'Clave segura 123');
  assert.ok(group.password.iterations <= 100000);
  assert.equal(await passwordMatches('Clave segura 123', group.password), true);
});
