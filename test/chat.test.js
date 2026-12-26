import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Chat, photoInput } from '../src/chat.js';
import { Group } from '../src/worker.js';

const JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
function makeChat(present = []) {
  let db = new DatabaseSync(':memory:');
  const waiting = [], queued = [], sockets = present.map(token => ({ token, sent: [], closed: 0, send(data) { this.sent.push(JSON.parse(data)); }, close(code) { this.closed = code; }, data: { token }, serializeAttachment(value) { this.data = value; }, deserializeAttachment() { return this.data; } }));
  const sql = { exec: (query, ...params) => { const statement = db.prepare(query), rows = /^\s*SELECT|RETURNING/i.test(query) ? statement.all(...params) : (statement.run(...params), []); return { toArray: () => rows }; } };
  const ctx = { storage: { sql, deleteAll: async () => { db = new DatabaseSync(':memory:'); } }, getWebSockets: tag => sockets.filter(s => !tag || s.token === tag), waitUntil: p => waiting.push(p) };
  const chat = new Chat(ctx, { PUSH: { idFromName: () => 'x', get: () => ({ fetch: async r => { queued.push(await r.json()); return Response.json({}); } }) } });
  const members = ['ana', 'bea', 'carla'].map(token => ({ id: 'id-' + token, token }));
  const as = (token, extra = {}) => async (path, method = 'GET', body) => {
    const access = { token, name: token[0].toUpperCase() + token.slice(1), admin: token === 'ana', canPost: true, general: false, group: { id: 'g', name: 'Amigos', general: false }, ...extra };
    const r = await chat.fetch(new Request('https://chat' + path, { method, headers: { 'X-Access': encodeURIComponent(JSON.stringify(access)) }, ...(body ? { body: JSON.stringify({ members, ...body }) } : {}) }));
    await Promise.all(waiting.splice(0));
    return { status: r.status, data: r.headers.get('Content-Type')?.includes('json') ? await r.json() : r };
  };
  const order = async (name, body) => { const r = await chat.fetch(new Request('https://chat/interno/' + name, { method: 'POST', headers: { 'X-Access': encodeURIComponent('{"internal":true}') }, body: JSON.stringify(body) })); await Promise.all(waiting.splice(0)); return { status: r.status, data: r.headers.get('Content-Type')?.includes('json') ? await r.json() : r }; };
  return { as, order, sockets, queued };
}

test('mensajes, respuestas, menciones y reacciones, sin revelar identificadores de cuenta', async () => {
  const { as, sockets, queued } = makeChat(['bea']), ana = as('ana'), bea = as('bea'), carla = as('carla');
  await carla('/unread');
  const first = (await ana('/messages', 'POST', { text: ' Hola @Carla ', mentions: ['id-carla', 'inventado'] })).data.message;
  assert.equal(first.text, 'Hola @Carla'); assert.equal(first.mine, true);
  assert.equal(sockets[0].sent[0].message.mine, false, 'Bea lo recibe al momento y como ajeno');
  assert.deepEqual(queued.at(-1).accounts, ['carla'], 'Avisa a Carla, no a quien escribe ni a quien está en el chat');
  assert.equal((await carla('/unread')).data.unread, 1);
  const reply = (await bea('/messages', 'POST', { text: '¡Hola!', reply: first.id })).data.message;
  assert.deepEqual(reply.reply, { id: first.id, name: 'Ana', text: 'Hola @Carla' });
  await bea('/reactions', 'POST', { message: first.id, emoji: '👍' });
  await carla('/reactions', 'POST', { message: first.id, emoji: '👍' });
  await carla('/reactions', 'POST', { message: first.id, emoji: '❤️' });
  assert.equal((await bea('/reactions', 'POST', { message: first.id, emoji: '<b>' })).status, 400);
  const page = (await carla('/messages')).data;
  assert.deepEqual(page.messages[0].reactions, { '👍': { count: 1, mine: false }, '❤️': { count: 1, mine: true } });
  assert.equal(page.messages[0].mentionsMe, true);
  assert.equal(/"(ana|bea|carla)"/.test(JSON.stringify(page)), false);
  await carla('/read', 'POST', { last: 999999 });
  assert.equal((await carla('/unread')).data.unread, 0);
  await ana('/messages', 'POST', { text: 'Otro' });
  assert.equal((await carla('/unread')).data.unread, 1, 'Marcar de más no oculta mensajes futuros');
});
test('avisos según la preferencia y según el tipo de grupo', async () => {
  const { as, queued } = makeChat(), city = { general: true, group: { id: 'g', name: 'Madrid', general: true } };
  await as('ana', city)('/messages', 'POST', { text: 'Buenas' });
  assert.equal(queued.length, 0, 'En los grupos de ciudad no se avisa de todo');
  await as('ana', city)('/messages', 'POST', { text: '@Bea', mentions: ['id-bea'] });
  assert.deepEqual(queued.at(-1).accounts, ['bea']);
  await as('bea', city)('/notify', 'POST', { notify: 'nada' });
  await as('carla', city)('/notify', 'POST', { notify: 'todo' });
  assert.equal((await as('carla', city)('/notify', 'POST', { notify: 'x' })).status, 400);
  await as('ana', city)('/messages', 'POST', { text: '@Bea', mentions: ['id-bea'] });
  assert.deepEqual(queued.at(-1).accounts, ['carla'], 'Silenciado es silenciado');
});
test('fotos: solo imágenes reales, y dejan de verse al borrar el mensaje', async () => {
  assert.equal(photoInput(JPEG).type, 'image/jpeg');
  for (const bad of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,' + Buffer.from('<html><script>').toString('base64'), 'https://malo.com/x.jpg', 5]) assert.throws(() => photoInput(bad));
  const { as } = makeChat(), ana = as('ana'), bea = as('bea');
  const { message } = (await bea('/messages', 'POST', { photo: JPEG })).data;
  const seen = await ana('/photos/' + message.photo);
  assert.equal(seen.status, 200); assert.equal(seen.data.headers.get('Content-Type'), 'image/jpeg');
  assert.equal((await as('carla')('/messages/' + message.id, 'DELETE')).status, 403);
  assert.equal((await ana('/messages/' + message.id, 'DELETE')).status, 200, 'Un administrador puede borrar');
  assert.equal((await ana('/photos/' + message.photo)).status, 404);
  assert.deepEqual(Object.keys((await ana('/messages')).data.messages[0]).sort(), ['createdAt', 'deleted', 'id', 'kind', 'mine', 'name']);
});
test('límites, grupo cerrado y páginas', async () => {
  const { as } = makeChat(), ana = as('ana');
  assert.equal((await ana('/messages', 'POST', { text: '   ' })).status, 400);
  assert.equal((await ana('/messages', 'POST', { text: 'x'.repeat(2001) })).status, 400);
  assert.equal((await as('ana', { canPost: false })('/messages', 'POST', { text: 'Hola' })).status, 403);
  assert.equal((await as('ana', { canPost: false })('/messages')).status, 200);
  for (let n = 0; n < 20; n++) assert.equal((await ana('/messages', 'POST', { text: 'a' + n })).status, 200);
  assert.equal((await ana('/messages', 'POST', { text: 'demasiado' })).status, 429);
  for (const token of ['p1', 'p2']) for (let n = 0; n < 20; n++) await as(token)('/messages', 'POST', { text: token + n });
  const page = (await ana('/messages')).data;
  assert.equal(page.messages.length, 50); assert.equal(page.more, true);
  const older = (await ana('/messages?before=' + page.messages[0].id)).data;
  assert.equal(older.messages.length, 10); assert.equal(older.more, false); assert.equal(older.messages[0].text, 'a0');
});
test('denuncias: se conserva la foto hasta resolver, aunque se borre el mensaje', async () => {
  const { as, order, sockets } = makeChat(['bea']), bea = as('bea');
  const { message } = (await bea('/messages', 'POST', { text: 'feo', photo: JPEG })).data;
  assert.equal((await order('foto', { id: message.id })).status, 404, 'Sin denuncia, el tablero no ve la foto');
  assert.equal((await order('copia', { id: message.id })).data.content.detail, 'feo');
  await bea('/messages/' + message.id, 'DELETE');
  assert.equal((await as('ana')('/photos/' + message.photo)).status, 404);
  assert.equal((await order('foto', { id: message.id })).status, 200);
  assert.equal((await order('resolver', { id: message.id, remove: true })).status, 200);
  assert.equal((await order('foto', { id: message.id })).status, 404);
  await order('expulsar', { token: 'bea' });
  assert.equal(sockets[0].closed, 4003);
  await order('borrar', {});
  assert.deepEqual((await as('ana')('/messages')).data.messages, []);
});
test('salir del grupo: se puede volver a pedir entrada y nunca queda sin administrador', async () => {
  const owner = crypto.randomUUID(), guest = crypto.randomUUID(), map = new Map(), orders = [];
  const group = new Group({ storage: { get: async k => structuredClone(map.get(k)), put: async (k, v) => map.set(k, structuredClone(v)), delete: async k => map.delete(k), deleteAll: async () => map.clear() }, blockConcurrencyWhile: fn => fn() }, { CHAT: { idFromName: () => 'x', get: () => ({ fetch: async r => { orders.push([new URL(r.url).pathname, await r.json()]); return Response.json({}); } }) } });
  const base = 'https://example.com/api/groups/' + crypto.randomUUID();
  const req = async (token, path, method = 'GET', body) => { const r = await group.fetch(new Request(base + path, { method, headers: { 'X-Participant': token }, ...(body ? { body: JSON.stringify(body) } : {}) })); return { status: r.status, data: await r.json() }; };
  await req(owner, '', 'POST', { name: 'Amigos' });
  assert.equal((await req(guest, '/chat-access')).status, 401);
  const { code } = (await req(owner, '/invites', 'POST', {})).data;
  await req(guest, '/requests', 'POST', { name: 'Bea', invite: code });
  assert.equal((await req(guest, '/chat-access')).data.member, true);
  const event = (await req(owner, '/events', 'POST', { title: 'Cena', place: 'Centro', capacity: 4, date: '2099-01-01' })).data.events[0];
  assert.equal(orders.at(-1)[0], '/interno/quedada'); assert.equal(orders.at(-1)[1].eventId, event.id);
  await req(guest, `/events/${event.id}/participants`, 'POST', { name: 'Bea' });
  assert.equal((await req(owner, '/leave', 'POST', {})).status, 400);
  assert.equal((await req(guest, '/leave', 'POST', {})).data.left, true);
  assert.deepEqual(orders.at(-1), ['/interno/expulsar', { token: guest }]);
  assert.equal((await req(owner, '')).data.events[0].participants.length, 0);
  assert.equal((await req(guest, '/chat-access')).status, 401);
  assert.equal((await req(guest, '/requests', 'POST', { name: 'Bea' })).data.pending, true);
});

test('editar un mensaje: solo quien lo escribió, y no con el chat cerrado', async () => {
  const { as, sockets, queued } = makeChat(['bea']), ana = as('ana'), carla = as('carla');
  const { message } = (await carla('/messages', 'POST', { text: 'Hola' })).data, before = queued.length;
  assert.equal((await ana('/messages/' + message.id, 'PUT', { text: 'no' })).status, 403, 'Ni siquiera un administrador');
  assert.equal((await as('carla', { canPost: false })('/messages/' + message.id, 'PUT', { text: 'no' })).status, 403);
  assert.equal((await carla('/messages/' + message.id, 'PUT', { text: ' ' })).status, 400);
  const edited = (await carla('/messages/' + message.id, 'PUT', { text: 'Hola @Ana', mentions: ['id-ana'] })).data.message;
  assert.equal(edited.text, 'Hola @Ana'); assert.equal(edited.edited, true); assert.equal(edited.id, message.id);
  assert.equal(sockets[0].sent.at(-1).message.text, 'Hola @Ana');
  assert.equal(queued.length, before + 1); assert.deepEqual(queued.at(-1).accounts, ['ana']);
});
