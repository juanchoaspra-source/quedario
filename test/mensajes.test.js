import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Wall } from '../src/wall.js';
import { cityTags } from '../src/cities.js';
import { newsPost } from '../src/news.js';

async function makeWall(...people) {
  const db = new DatabaseSync(':memory:'), waiting = [], pushed = [];
  const sql = { exec: (query, ...params) => { const s = db.prepare(query), rows = /^\s*SELECT|RETURNING/i.test(query) ? s.all(...params) : (s.run(...params), []); return { toArray: () => rows }; } };
  const wall = new Wall({ storage: { sql, setAlarm: async () => {} }, waitUntil: p => waiting.push(p) }, { PUSH: { idFromName: () => 'x', get: () => ({ fetch: async r => { pushed.push(await r.json()); return Response.json({}); } }) } });
  const read = async r => { await Promise.all(waiting.splice(0)); return { status: r.status, data: await r.json() }; };
  const as = name => async (path, method = 'GET', body) => read(await wall.fetch(new Request('https://wall/' + path, { method, headers: { 'X-Account': 'cuenta-' + name }, ...(body ? { body: JSON.stringify(body) } : {}) })));
  const order = async (name, body) => read(await wall.fetch(new Request('https://wall/interno/' + name, { method: 'POST', body: JSON.stringify(body) })));
  const users = {};
  for (const name of people) { users[name] = as(name); await users[name]('yo', 'PUT', { handle: name, name: name.toUpperCase() }); }
  return { ...users, as, order, pushed, wall, db };
}
const say = (who, to, text) => who('mensajes/' + to, 'POST', { text });
const said = async (who, to) => (await who('mensajes/' + to)).data.messages.map(item => item.text);

test('mensajes: el primero llega como solicitud y no se puede insistir hasta que aceptan', async () => {
  const { ana, bea, as, pushed } = await makeWall('ana', 'bea');
  assert.equal((await say(as('sinperfil'), 'bea', 'Hola')).data.profile, true);
  assert.equal((await say(ana, 'bea', '  ')).status, 400); assert.equal((await say(ana, 'bea', 'x'.repeat(1001))).status, 400);
  assert.equal((await say(ana, 'ana', 'yo')).status, 404); assert.equal((await say(ana, 'nadie', 'x')).status, 404);
  const first = await say(ana, 'bea', 'Hola, ¿vas a la ruta?');
  assert.equal(first.status, 200); assert.match(first.data.closed, /cuando @bea lo acepte/);
  assert.equal(pushed.at(-1).notice.body, 'ANA quiere escribirte.', 'El aviso de una solicitud no enseña el texto');
  assert.equal((await say(ana, 'bea', 'Oye')).status, 403);
  await ana('mensajes/bea/' + first.data.message.id, 'DELETE');
  assert.equal((await say(ana, 'bea', 'Otra vez')).status, 403, 'Borrar no sirve para insistir');
  assert.equal((await bea('yo')).data.messages, 0, 'Lo eliminado no cuenta como nuevo');
});

test('mensajes: al contestar se abre la conversación, con leídos, borrado y nada de cuentas a la vista', async () => {
  const { ana, bea, carla, pushed } = await makeWall('ana', 'bea', 'carla');
  await say(ana, 'bea', 'Hola');
  let [item] = (await bea('mensajes')).data.items;
  assert.deepEqual([item.person.handle, item.unread, item.request], ['ana', 1, true]); assert.equal((await bea('yo')).data.messages, 1);
  assert.equal((await bea('mensajes/ana')).data.request, true); assert.equal((await bea('yo')).data.messages, 0);
  assert.equal((await say(bea, 'ana', '¡Sí!')).status, 200);
  assert.deepEqual([pushed.at(-1).notice.title, pushed.at(-1).notice.body, pushed.at(-1).notice.url], ['BEA', '¡Sí!', '/#m=bea']);
  const before = pushed.length;
  assert.equal((await say(ana, 'bea', 'Genial')).status, 200); assert.equal(pushed.length, before, 'Sin aviso si tiene la conversación delante');
  assert.deepEqual(await said(bea, 'ana'), ['Hola', '¡Sí!', 'Genial']);
  for (const path of ['mensajes', 'mensajes/ana']) assert.equal(JSON.stringify((await bea(path)).data).includes('cuenta-'), false);
  assert.deepEqual(await said(carla, 'ana'), [], 'Nadie más la ve');
  const { id } = (await ana('mensajes/bea')).data.messages[0];
  assert.equal((await bea('mensajes/ana/' + id, 'DELETE')).status, 403); assert.equal((await carla('mensajes/ana/' + id, 'DELETE')).status, 404);
  await ana('mensajes/bea/' + id, 'DELETE');
  assert.equal((await bea('mensajes/ana')).data.messages[0].deleted, true);
  await bea('mensajes/ana/borra', 'POST');
  assert.deepEqual([(await bea('mensajes')).data.items.length, (await ana('mensajes')).data.items.length], [0, 1], 'Borrarla es solo para quien la borra');
  await say(ana, 'bea', 'Sigo aquí');
  assert.deepEqual(await said(bea, 'ana'), ['Sigo aquí'], 'Vuelve solo con lo nuevo');
});

test('mensajes: seguir abre la puerta, y se respetan preferencia, silencio y bloqueo', async () => {
  const { ana, bea, pushed, order } = await makeWall('ana', 'bea');
  await bea('yo', 'PUT', { handle: 'bea', name: 'BEA', dm: false });
  assert.match((await ana('mensajes/bea')).data.closed, /solo recibe mensajes de gente a la que sigue/); assert.equal((await say(ana, 'bea', 'Hola')).status, 403);
  await bea('perfil/ana/sigue', 'POST', { on: true });
  assert.equal((await say(ana, 'bea', 'Hola')).data.closed, ''); assert.equal((await bea('mensajes')).data.items[0].request, undefined);
  await bea('perfil/ana/silencio', 'POST', { on: true });
  const before = pushed.length; await say(ana, 'bea', 'Otra'); assert.equal(pushed.length, before);
  await bea('perfil/ana/bloqueo', 'POST', { on: true });
  assert.equal((await say(ana, 'bea', 'Hola')).status, 404); assert.equal((await ana('mensajes')).data.items.length, 0);
  await order('noticias', { action: 'cargar', items: [{ text: 'N', source: 'M', url: 'https://m.example/1', date: '2026-12-20', kind: 'izquierdas' }] }); await order('noticias', { action: 'aprobar', items: [{ id: 1, text: 'N' }] });
  assert.match((await say(ana, 'quedario', 'Hola')).data.error, /no recibe mensajes/);
});

test('mensajes: solo denuncia quien lo recibió, y al irse una cuenta no queda nada', async () => {
  const { ana, bea, carla, order, db } = await makeWall('ana', 'bea', 'carla');
  const { id } = (await say(ana, 'bea', 'Algo feo')).data.message, copy = reader => order('copia', { kind: 'dm', id, reader: 'cuenta-' + reader });
  assert.equal((await copy('carla')).status, 404); assert.equal((await copy('ana')).status, 404);
  assert.deepEqual([(await copy('bea')).data.content.detail, (await copy('bea')).data.content.authorToken], ['Algo feo', 'cuenta-ana']);
  await order('resolver', { kind: 'dm', id, remove: true });
  assert.equal((await bea('mensajes/ana')).data.messages[0].deleted, true);
  await say(carla, 'bea', 'Hola'); await order('olvidar', { account: 'cuenta-ana' });
  assert.deepEqual([db.prepare('SELECT COUNT(*) AS n FROM dms').get().n, db.prepare('SELECT COUNT(*) AS n FROM dm_sides').get().n], [1, 2], 'Queda solo la conversación de Carla y Bea');
});

test('avisos: el primer me gusta avisa y los siguientes de esa hora, no', async () => {
  const { ana, bea, carla, pushed } = await makeWall('ana', 'bea', 'carla');
  const { post } = (await ana('posts', 'POST', { text: 'Ruta' })).data;
  await bea(`posts/${post.id}/gusta`, 'POST', { on: true }); assert.match(pushed.at(-1).notice.body, /^A BEA le gusta tu publicación/);
  await carla(`posts/${post.id}/gusta`, 'POST', { on: true }); await carla(`posts/${post.id}/republica`, 'POST', { on: true });
  assert.equal(pushed.length, 1); assert.equal((await ana('yo')).data.unseen, 3);
});

test('etiquetas de ciudades en las noticias', async () => {
  assert.deepEqual(cityTags('El alcalde de Cádiz y el de València viajan a Las Palmas de Gran Canaria y Lugo'), ['#Cádiz', '#Valencia', '#LasPalmasDeGranCanaria']);
  assert.deepEqual(cityTags('La Junta de Castilla y León, Más Madrid, Banco Santander y la Comunitat Valenciana'), []);
  assert.deepEqual(cityTags('En Valencia de Don Juan'), ['#ValenciaDeDonJuan']);
  assert.match(newsPost({ text: 'Vivienda en Soria', source: 'M', date: '2026-12-20', url: 'https://m.example', kind: 'izquierdas' }), /\n\n#AvancesSociales #Soria$/);
});

test('noticias repetidas: se reparten entre las nuevas de la cola', async () => {
  const { order } = await makeWall(), item = (n, extra) => ({ text: 'Noticia ' + n, source: 'M', url: 'https://m.example/' + n, date: '2026-12-20', kind: 'izquierdas', ...extra });
  const real = Date.now, noon = Date.parse('2026-12-21T11:00:00Z');
  try {
    Date.now = () => noon; await order('tanda', { tanda: 'a', items: [item(1)] });
    await order('tanda', { tanda: 'b', cada: 10, noche: true, items: [...[2, 3, 4, 5].map(n => item(n, { date: '2026-12-21' })), item(1, { again: true, text: 'Con otras palabras' })] });
    const { planned } = (await order('noticias', { action: 'ver' })).data;
    assert.deepEqual(planned.map(entry => entry.again), [0, 0, 1, 0, 0]);
  } finally { Date.now = real; }
});
