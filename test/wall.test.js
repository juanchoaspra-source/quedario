import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Wall, rank, score, handleInput } from '../src/wall.js';

const JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
async function makeWall(...people) {
  const db = new DatabaseSync(':memory:'), waiting = [], pushed = [];
  const sql = { exec: (query, ...params) => { const s = db.prepare(query), rows = /^\s*SELECT|RETURNING/i.test(query) ? s.all(...params) : (s.run(...params), []); return { toArray: () => rows }; } };
  const wall = new Wall({ storage: { sql }, waitUntil: p => waiting.push(p) }, { PUSH: { idFromName: () => 'x', get: () => ({ fetch: async r => { pushed.push(await r.json()); return Response.json({}); } }) } });
  const read = async r => { await Promise.all(waiting.splice(0)); return { status: r.status, data: r.headers.get('Content-Type')?.includes('json') ? await r.json() : r }; };
  const as = name => async (path, method = 'GET', body) => read(await wall.fetch(new Request('https://wall/' + path, { method, headers: { 'X-Account': 'cuenta-' + name }, ...(body ? { body: JSON.stringify(body) } : {}) })));
  const order = async (name, body) => read(await wall.fetch(new Request('https://wall/interno/' + name, { method: 'POST', body: JSON.stringify(body) })));
  const users = {};
  for (const name of people) { users[name] = as(name); assert.equal((await users[name]('yo', 'PUT', { handle: name, name: name.toUpperCase() })).status, 200); }
  return { ...users, as, order, pushed, db };
}
const texts = result => result.data.posts.map(post => post.text);

test('perfil propio: hace falta para publicar y no revela la cuenta', async () => {
  const { as, ana, order } = await makeWall('ana');
  const nueva = as('nueva');
  assert.equal((await nueva('yo')).data.profile, null);
  assert.equal((await nueva('feed')).status, 200, 'Leer se puede sin perfil');
  const refused = await nueva('posts', 'POST', { text: 'Hola' });
  assert.equal(refused.status, 403); assert.equal(refused.data.profile, true);
  assert.equal((await nueva('yo', 'PUT', { handle: '@ANA', name: 'Otra' })).status, 409);
  for (const bad of ['ab', 'con espacio', 'admin', '<b>', 'x'.repeat(21)]) assert.throws(() => handleInput(bad), bad);
  assert.equal(handleInput('@Peña_1'), 'pena_1');
  await ana('posts', 'POST', { text: 'Hola', photos: [JPEG] });
  for (const path of ['feed', 'perfil/ana', 'yo', 'buscar?q=ana', 'posts/1']) assert.equal(JSON.stringify((await nueva(path)).data).includes('cuenta-'), false, path);
  assert.equal((await order('copia', { kind: 'profile', id: 'ana' })).data.content.title, 'ANA (@ana)');
});
test('publicar, responder, citar, me gusta y republicar, con contadores correctos', async () => {
  const { ana, bea, pushed } = await makeWall('ana', 'bea');
  const { post } = (await ana('posts', 'POST', { text: 'Familia 👨‍👩‍👧 y  @bea\u202e' })).data;
  assert.equal(post.text, 'Familia 👨‍👩‍👧 y  @bea', 'Conserva emojis y quita caracteres trampa');
  assert.deepEqual(pushed.at(-1).accounts, ['cuenta-bea']);
  const answer = (await bea('posts', 'POST', { text: 'Voy', reply: post.id })).data.post;
  assert.equal(answer.replyTo, 'ana');
  for (const on of [true, true, false, true]) await bea(`posts/${post.id}/gusta`, 'POST', { on });
  await bea(`posts/${post.id}/republica`, 'POST', { on: true });
  const quote = (await bea('posts', 'POST', { quote: post.id, text: 'Mirad' })).data.post;
  assert.equal(quote.quote.text, post.text);
  const seen = (await bea('posts/' + post.id)).data;
  assert.deepEqual([seen.post.likes, seen.post.reposts, seen.post.replies, seen.post.liked, seen.replies.length], [1, 1, 1, true, 1]);
  const activity = (await ana('actividad')).data.items.map(item => item.kind);
  assert.deepEqual(activity, ['cita', 'republica', 'gusta', 'responde'], 'El me gusta repetido cuenta una vez');
  assert.equal((await ana('yo')).data.unseen, 0);
  await bea('posts/' + answer.id, 'DELETE');
  assert.equal((await ana('posts/' + post.id)).data.post.replies, 0);
  assert.equal((await bea('posts/' + post.id, 'DELETE')).status, 403, 'Nadie borra lo de otra persona');
  await ana('posts/' + post.id, 'DELETE');
  assert.equal((await bea('posts/' + quote.id)).data.post.quote.gone, true);
});
test('límites al publicar', async () => {
  const { ana } = await makeWall('ana');
  assert.equal((await ana('posts', 'POST', { text: '  ' })).status, 400);
  assert.equal((await ana('posts', 'POST', { text: 'x'.repeat(501) })).status, 400);
  assert.equal((await ana('posts', 'POST', { text: 'a', photos: Array(5).fill(JPEG) })).status, 400);
  assert.equal((await ana('posts', 'POST', { text: 'a', photos: ['data:image/svg+xml;base64,PHN2Zz4='] })).status, 400);
  assert.equal((await ana('posts', 'POST', { text: 'a', reply: 99 })).status, 404);
  assert.equal((await ana('posts', 'POST', { text: 'spam' })).status, 200);
  assert.equal((await ana('posts', 'POST', { text: 'spam' })).status, 409);
  let last; for (let n = 0; n < 9; n++) last = await ana('posts', 'POST', { text: 'n' + n });
  assert.equal(last.status, 429);
});
test('«Siguiendo» enseña solo a quien sigues, con republicaciones y sin repetir', async () => {
  const { ana, bea, carla } = await makeWall('ana', 'bea', 'carla');
  await bea('posts', 'POST', { text: 'de bea' });
  const { post } = (await carla('posts', 'POST', { text: 'de carla' })).data;
  assert.deepEqual(texts(await ana('feed?tipo=siguiendo')), []);
  await ana('perfil/bea/sigue', 'POST', { on: true });
  assert.deepEqual(texts(await ana('feed?tipo=siguiendo')), ['de bea']);
  await bea(`posts/${post.id}/republica`, 'POST', { on: true });
  const feed = (await ana('feed?tipo=siguiendo')).data.posts;
  assert.equal(feed.find(item => item.text === 'de carla').repostedBy, 'BEA');
  const profile = (await ana('perfil/bea')).data.profile;
  assert.deepEqual([profile.followers, profile.followed], [1, true]);
});
test('bloquear corta en los dos sentidos; silenciar, solo para quien silencia', async () => {
  const { ana, bea, carla } = await makeWall('ana', 'bea', 'carla');
  const { post } = (await ana('posts', 'POST', { text: 'de ana' })).data;
  await bea('posts', 'POST', { text: 'de bea' });
  await bea('perfil/ana/sigue', 'POST', { on: true });
  await ana('perfil/bea/bloqueo', 'POST', { on: true });
  assert.deepEqual(texts(await ana('feed')), ['de ana']); assert.deepEqual(texts(await bea('feed')), ['de bea']);
  assert.equal((await bea('perfil/ana')).status, 404); assert.equal((await ana('perfil/bea')).data.profile.blocked, true, 'Quien bloquea puede desbloquear');
  assert.equal((await bea('posts', 'POST', { text: 'eh', reply: post.id })).status, 404);
  assert.equal((await bea('perfil/ana/sigue', 'POST', { on: true })).status, 404);
  assert.equal((await bea('posts/' + post.id)).data.post.gone, true);
  assert.deepEqual((await bea('buscar?q=ana')).data, { people: [], posts: [] });
  assert.equal((await ana('perfil/ana')).data.profile.followers, 0);
  await ana('perfil/bea/bloqueo', 'POST', { on: false }); await ana('perfil/carla/silencio', 'POST', { on: true });
  await carla('posts', 'POST', { text: 'de carla' });
  assert.equal(texts(await ana('feed')).includes('de carla'), false); assert.equal(texts(await carla('feed')).includes('de ana'), true);
});
test('buscar no distingue acentos ni mayúsculas y trata los comodines como texto', async () => {
  const { ana, bea } = await makeWall('ana', 'bea');
  await ana('posts', 'POST', { text: 'Excursión al Moncayo #Montaña' });
  for (const q of ['excursion', 'MONCAYO', encodeURIComponent('#montaña')]) assert.equal((await bea('buscar?q=' + q)).data.posts.length, 1, q);
  assert.equal((await bea('buscar?q=%25')).data.posts.length, 0);
  assert.equal((await bea('buscar?q=' + encodeURIComponent('@ana'))).data.people.length, 1);
});
test('denuncias: copia, foto conservada hasta resolver y perfil suspendido', async () => {
  const { ana, bea, order } = await makeWall('ana', 'bea');
  const { post } = (await ana('posts', 'POST', { text: 'feo', photos: [JPEG] })).data;
  assert.equal((await order('foto', { kind: 'post', id: post.id })).status, 404, 'Sin denuncia no se abre desde el tablero');
  assert.equal((await order('copia', { kind: 'post', id: post.id })).data.content.photos, 1);
  await ana('posts/' + post.id, 'DELETE');
  assert.equal((await bea('fotos/' + post.photos[0])).status, 404);
  assert.equal((await order('foto', { kind: 'post', id: post.id, n: 0 })).status, 200);
  await order('resolver', { kind: 'post', id: post.id, remove: true });
  assert.equal((await order('foto', { kind: 'post', id: post.id })).status, 404);
  await ana('posts', 'POST', { text: 'otro' });
  const { targetId } = (await order('copia', { kind: 'profile', id: 'ana' })).data;
  await ana('yo', 'PUT', { handle: 'ana2', name: 'Ana' });
  await order('resolver', { kind: 'profile', id: targetId, remove: true });
  assert.deepEqual(texts(await bea('feed')), []); assert.equal((await bea('perfil/ana2')).status, 404);
  assert.equal((await ana('posts', 'POST', { text: 'vuelvo' })).status, 403);
});
test('al eliminar la cuenta no queda nada suyo', async () => {
  const { ana, bea, order, db } = await makeWall('ana', 'bea');
  await ana('yo', 'PUT', { handle: 'ana', name: 'Ana', photo: JPEG });
  const mine = (await ana('posts', 'POST', { text: 'mío', photos: [JPEG] })).data.post, other = (await bea('posts', 'POST', { text: 'de bea' })).data.post;
  await ana(`posts/${other.id}/gusta`, 'POST', { on: true }); await ana('perfil/bea/sigue', 'POST', { on: true }); await bea('perfil/ana/sigue', 'POST', { on: true });
  await ana('posts', 'POST', { text: 'r', reply: other.id });
  await order('olvidar', { account: 'cuenta-ana' });
  const bp = (await bea('perfil/bea')).data;
  assert.deepEqual([bp.profile.followers, bp.profile.following, bp.posts[0].likes, bp.posts[0].replies], [0, 0, 0, 0]);
  assert.equal((await bea('posts/' + mine.id)).data.post.gone, true);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM photos').get().n, 0);
  for (const table of ['profiles', 'likes', 'reposts', 'follows', 'activity']) assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE account = 'cuenta-ana'`).get().n, 0, table);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM posts WHERE account = 'cuenta-ana' AND text <> ''").get().n, 0);
});
test('«Para ti»: reciente, con conversación y repartido entre autores', () => {
  const now = Date.now(), post = (id, account, hours, extra = {}) => ({ id, account, created: now - hours * 3600000, likes: 0, reposts: 0, replies: 0, ...extra });
  assert.ok(score(post(1, 'a', 1), { now }) > score(post(2, 'a', 20), { now }));
  assert.ok(score(post(1, 'a', 5, { replies: 10 }), { now }) > score(post(2, 'a', 5), { now }));
  const order = rank([post(1, 'a', 1), post(2, 'a', 1.1), post(3, 'a', 1.2), post(4, 'b', 2)], () => ({ now })).map(item => item.id);
  assert.ok(order.indexOf(4) < 3, 'Otro autor se cuela entre los seguidos de uno solo');
});
