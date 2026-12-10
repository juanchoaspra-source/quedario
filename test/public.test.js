import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, openGroups } from '../src/worker.js';
import { Names } from '../src/names.js';

const store = map => ({ get: async k => structuredClone(map.get(k)), put: async (k, v) => map.set(k, structuredClone(v)), delete: async k => map.delete(k), deleteAll: async () => map.clear(), list: async ({ prefix = '' } = {}) => new Map([...map].filter(([k]) => k.startsWith(prefix))) });

test('solo el creador hace público el grupo, aparece en la lista y sale al hacerlo privado o borrarlo', async () => {
  const namesMap = new Map();
  const names = new Names({ storage: store(namesMap), blockConcurrencyWhile: fn => fn() });
  const env = { NAMES: { idFromName: () => 'x', get: () => names } };
  const groupId = crypto.randomUUID(), owner = crypto.randomUUID(), admin = crypto.randomUUID();
  const group = new Group({ storage: store(new Map()), blockConcurrencyWhile: fn => fn() }, env);
  const req = async (token, path = '', method = 'GET', body) => { const r = await group.fetch(new Request(`https://example.com/api/groups/${groupId}${path}`, { method, headers: { 'X-Participant': token }, ...(body ? { body: JSON.stringify(body) } : {}) })); return { status: r.status, data: await r.json() }; };
  const list = async () => (await (await names.fetch(new Request('https://names/public', { method: 'POST', body: '{}' }))).json()).groups;

  const created = await req(owner, '', 'POST', { name: 'Quedadas Madrid', city: 'Madrid', slug: 'quedadas-madrid' });
  assert.equal(created.data.public, false);
  assert.equal(created.data.creator, true);
  assert.deepEqual(await list(), []);

  await req(admin, '/unlock', 'POST', { name: 'Bea' });
  const member = (await req(owner)).data.members.find(m => m.name === 'Bea');
  await req(owner, '/admins', 'PATCH', { memberId: member.id, admin: true });
  assert.equal((await req(admin, '/visibility', 'PATCH', { public: true })).status, 403);

  const made = await req(owner, '/visibility', 'PATCH', { public: true });
  assert.equal(made.data.public, true);
  await req(admin, '/events', 'POST', { title: 'Cena', place: 'Centro', capacity: 8, date: '2099-01-01T21:00' });
  const [entry] = await list();
  assert.equal(entry.name, 'Quedadas Madrid');
  assert.equal(entry.members, 2);
  assert.deepEqual(openGroups([entry], 'madrid').map(g => [g.slug, g.upcoming]), [['quedadas-madrid', 1]]);
  assert.deepEqual(openGroups([entry], 'zaragoza'), []);

  assert.equal((await req(owner, '/settings', 'PATCH', { name: 'Quedadas Madrid', password: 'Clave segura 123' })).status, 400);
  await req(owner, '/visibility', 'PATCH', { public: false });
  assert.deepEqual(await list(), []);
  await req(owner, '/visibility', 'PATCH', { public: true });
  assert.equal((await list()).length, 1);
  await req(owner, '', 'DELETE', { confirmName: 'Quedadas Madrid' });
  assert.deepEqual(await list(), []);
});

test('un grupo con contraseña no puede ser público', async () => {
  const owner = crypto.randomUUID();
  const group = new Group({ storage: store(new Map()), blockConcurrencyWhile: fn => fn() });
  const url = `https://example.com/api/groups/${crypto.randomUUID()}`;
  await group.fetch(new Request(url, { method: 'POST', headers: { 'X-Participant': owner }, body: JSON.stringify({ name: 'Privado', password: 'Clave segura 123' }) }));
  const r = await group.fetch(new Request(url + '/visibility', { method: 'PATCH', headers: { 'X-Participant': owner }, body: JSON.stringify({ public: true }) }));
  assert.equal(r.status, 400);
});
