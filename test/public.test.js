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

import { cityCoords, CAPITALS } from '../src/cities.js';
import { ageFits } from '../src/domain.js';
import { slugify } from '../src/names.js';
import { Auth } from '../src/auth.js';

test('las 52 capitales tienen coordenadas y enlaces distintos; se reconocen nombres alternativos', () => {
  assert.equal(CAPITALS.length, 52);
  assert.equal(new Set(CAPITALS.map(([, name]) => slugify(name))).size, 52);
  assert.equal(slugify('El Tubo · Zaragoza'), 'el-tubo-zaragoza');
  for (const [city] of CAPITALS) assert.ok(cityCoords(city), city);
  assert.deepEqual(cityCoords('Donostia'), cityCoords('San Sebastián'));
  assert.deepEqual(cityCoords('la coruña, Galicia'), cityCoords('A Coruña'));
  assert.ok(cityCoords('Vigo'));
  assert.equal(cityCoords('Villanueva de Arriba'), null);
});

test('rango de edad: obligatorio en grupos generales y comprobado al apuntarse', async () => {
  const now = new Date('2026-12-10');
  assert.equal(ageFits({ ageMin: 30, ageMax: 45 }, 1996, now), true);  // 29 o 30
  assert.equal(ageFits({ ageMin: 30, ageMax: 45 }, 1998, now), false); // 27 o 28
  assert.equal(ageFits({ ageMin: 30, ageMax: 45 }, 1980, now), true);  // 45 o 46
  assert.equal(ageFits({ ageMin: 30, ageMax: 45 }, 1979, now), false);
  const owner = crypto.randomUUID(), young = crypto.randomUUID(), adult = crypto.randomUUID(), nobody = crypto.randomUUID();
  const group = new Group({ storage: store(new Map()), blockConcurrencyWhile: fn => fn() }, { ADMIN_DASHBOARD_KEY: 'k' });
  const base = `https://example.com/api/groups/${crypto.randomUUID()}`;
  const req = async (token, path, method, body, extra = {}) => { const r = await group.fetch(new Request(base + path, { method, headers: { 'X-Participant': token, ...extra }, body: JSON.stringify(body) })); return { status: r.status, data: await r.json() }; };
  const made = await req(owner, '', 'POST', { name: 'El Tubo · Zaragoza', city: 'Zaragoza', public: true, general: true }, { 'X-Admin-Key': 'k' });
  assert.equal(made.data.general, true); assert.equal(made.data.public, true);
  const plan = { title: 'Cañas', place: 'El Tubo', capacity: 10, date: '2099-01-01T20:00', category: 'cerveza' };
  assert.equal((await req(owner, '/events', 'POST', plan)).status, 400);
  const withAge = await req(owner, '/events', 'POST', { ...plan, ageMin: 30, ageMax: 45 });
  assert.equal(withAge.data.events[0].ageMax, 45);
  const eventId = withAge.data.events[0].id;
  const thisYear = new Date().getFullYear();
  assert.equal((await req(nobody, `/events/${eventId}/participants`, 'POST', { name: 'Sin año' })).data.needBirthYear, true);
  assert.equal((await req(young, `/events/${eventId}/participants`, 'POST', { name: 'Joven' }, { 'X-Birth-Year': String(thisYear - 20) })).status, 403);
  assert.equal((await req(adult, `/events/${eventId}/participants`, 'POST', { name: 'Adulta' }, { 'X-Birth-Year': String(thisYear - 35) })).status, 200);
  // Sin la clave interna, nadie puede crear un grupo general o público de entrada.
  const other = new Group({ storage: store(new Map()), blockConcurrencyWhile: fn => fn() }, { ADMIN_DASHBOARD_KEY: 'k' });
  const r = await other.fetch(new Request(`https://example.com/api/groups/${crypto.randomUUID()}`, { method: 'POST', headers: { 'X-Participant': owner }, body: JSON.stringify({ name: 'Falso', public: true, general: true }) }));
  const d = await r.json(); assert.equal(d.general, false); assert.equal(d.public, false);
});

test('el año de nacimiento se indica una sola vez y con edad mínima de 16', async () => {
  const map = new Map();
  const auth = new Auth({ storage: { get: async k => structuredClone(map.get(k)), put: async (k, v) => map.set(k, structuredClone(v)), delete: async k => map.delete(k), list: async () => new Map(map) } });
  const call = async (path, body) => (await auth.fetch(new Request('https://auth' + path, { method: 'POST', body: JSON.stringify(body) })));
  const { raw } = await (await call('/login', { provider: 'dev', subject: 'ana', email: 'ana@quedario.test', name: 'Ana' })).json();
  const thisYear = new Date().getFullYear();
  assert.equal((await call('/birth-year', { session: raw, year: thisYear - 10 })).status, 400);
  assert.equal((await (await call('/birth-year', { session: raw, year: 1990 })).json()).account.birthYear, 1990);
  assert.equal((await call('/birth-year', { session: raw, year: 1980 })).status, 409);
});
