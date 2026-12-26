// Ejecutar con Wrangler activo y el acceso de pruebas local:
//   npx wrangler dev --var DEV_LOGIN:1
//   node test/integration.mjs            (o QUEDARIO_ORIGIN=http://127.0.0.1:8799 node test/integration.mjs)
import assert from 'node:assert/strict';
const origin = process.env.QUEDARIO_ORIGIN || 'http://127.0.0.1:8787', id = crypto.randomUUID(), legacy = crypto.randomUUID();
const consent = async (cookie, body, path = 'consentimiento') => { const r = await fetch(origin + '/api/auth/' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) }); return { status: r.status, data: await r.json() }; };
async function login(name, accept = true) {
  const response = await fetch(origin + '/api/auth/dev', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email: `${name.toLowerCase()}-${id}@prueba.test` }) });
  assert.equal(response.status, 200, 'Arranca Wrangler con --var DEV_LOGIN:1');
  const cookie = response.headers.get('set-cookie').split(';')[0];
  if (accept) assert.equal((await consent(cookie, { birthDate: '1990-05-10', accept: true })).status, 200);
  return cookie;
}
async function request(path, method = 'GET', body, cookie) {
  const response = await fetch(`${origin}/api/groups/${id}${path}`, { method, headers: { Origin: origin, 'X-Participant': legacy, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, data: await response.json() };
}
const myGroups = async cookie => (await (await fetch(origin + '/api/me/groups', { headers: cookie ? { Cookie: cookie } : {} })).json()).groups;

// Sin registro no se entra.
assert.equal((await request('', 'POST', { name: 'Sin cuenta' })).status, 401);
assert.equal((await fetch(origin + '/api/me/groups')).status, 401);

// Sin permiso, la cuenta no puede usar nada; una persona menor queda bloqueada aunque cambie la fecha.
const pending = await login('Sin permiso', false), minor = await login('Menor', false);
for (const path of ['me/groups', 'muro/feed', 'avisos', 'groups/' + id]) assert.equal((await fetch(origin + '/api/' + path, { headers: { Cookie: pending } })).status, 403, path);
assert.equal((await consent(pending, { birthDate: '1990-05-10' })).status, 400);
assert.equal((await consent(minor, { birthDate: (new Date().getFullYear() - 15) + '-01-01', accept: true })).data.minor, true);
assert.equal((await consent(minor, { birthDate: '1990-01-01', accept: true })).status, 403);
assert.equal((await consent(pending, { birthDate: '1990-05-10', accept: true })).status, 200);
assert.equal((await fetch(origin + '/api/muro/feed', { headers: { Cookie: pending } })).status, 200);
assert.equal((await consent(pending, {}, 'retirar')).status, 200);
assert.equal((await fetch(origin + '/api/muro/feed', { headers: { Cookie: pending } })).status, 403);

const owner = await login('Ana'), guest = await login('Bea');
const name = 'Prueba ' + id;
const created = await request('', 'POST', { name }, owner);
assert.equal(created.status, 200, JSON.stringify(created.data));
assert.equal(created.data.members[0].name, 'Ana', 'El creador aparece con el nombre de su cuenta');
assert.equal((await fetch(origin + '/' + created.data.slug)).status, 200);
assert.ok((await myGroups(owner)).some(group => group.id === id), 'El grupo aparece en «Tus grupos» del creador');
assert.equal((await myGroups(guest)).some(group => group.id === id), false);

assert.equal((await request('', 'GET', undefined, guest)).data.preview.name, name, 'Sin ser miembro solo se ve la portada');
assert.equal((await request('/requests', 'POST', { name: 'Bea' }, guest)).data.pending, true);
assert.equal((await (await fetch(origin + '/api/me/groups', { headers: { Cookie: owner } })).json()).groups.find(group => group.id === id).pending, 1, 'El administrador ve que hay una solicitud');
const [asked] = (await request('', 'GET', undefined, owner)).data.requests;
assert.equal((await request('/requests/' + asked.id, 'PATCH', { accept: true }, owner)).status, 200);
assert.equal((await myGroups(owner)).find(group => group.id === id).pending, 0);
assert.equal((await request('', 'GET', undefined, guest)).status, 200);
assert.ok((await myGroups(guest)).some(group => group.id === id), 'Al entrar, el grupo aparece en la cuenta de Bea');
let result = await request('/events', 'POST', { title: 'Cena', place: 'Centro', category: 'cena', capacity: 1, date: '2099-01-01' }, owner);
const event = result.data.events[0].id;
await Promise.all([request(`/events/${event}/participants`, 'POST', { name: 'Ana' }, owner), request(`/events/${event}/participants`, 'POST', { name: 'Bea' }, guest)]);
result = await request('', 'GET', undefined, owner);
assert.equal(result.data.events[0].participants.filter(p => p.waiting).length, 1);
assert.equal(result.data.events[0].participants.filter(p => !p.waiting).length, 1);
assert.equal((await request(`/events/${event}`, 'DELETE', undefined, guest)).status, 403);
const ownerSlot = result.data.events[0].participants.find(p => p.mine && !p.waiting);
await request(`/events/${event}/participants`, 'DELETE', undefined, ownerSlot ? owner : guest);
result = await request('', 'GET', undefined, ownerSlot ? guest : owner);
assert.equal(result.data.events[0].participants[0].waiting, false);
assert.equal(result.data.events[0].participants[0].mine, true);
// Denuncias: cualquier miembro puede denunciar; el servidor guarda una copia del contenido real.
assert.equal((await request('/report', 'POST', { kind: 'event', targetId: event, reason: 'spam' })).status, 401, 'Sin sesión no se denuncia');
assert.equal((await request('/report', 'POST', { kind: 'event', targetId: 'no-existe', reason: 'spam' }, guest)).status, 404);
assert.equal((await request('/report', 'POST', { kind: 'event', targetId: event, reason: 'inventado' }, guest)).status, 400);
result = await request('/report', 'POST', { kind: 'event', targetId: event, reason: 'spam', note: 'Prueba de integración' }, guest);
assert.equal(result.status, 200, JSON.stringify(result.data));
// Muro: solo con cuenta, con perfil propio, y las quedadas solo desde grupos abiertos.
const muro = async (path, method = 'GET', body, cookie = '') => { const r = await fetch(origin + '/api/muro/' + path, { method, headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: r.status, data: await r.json() }; };
const tail = Date.now().toString(36);
assert.equal((await muro('feed')).status, 401, 'Sin sesión no se ve el muro');
assert.equal((await muro('interno/olvidar', 'POST', { account: 'x' }, owner)).status, 404, 'Las órdenes internas no se pueden usar desde fuera');
assert.equal((await muro('posts', 'POST', { text: 'Hola' }, owner)).status, 403);
assert.equal((await muro('yo', 'PUT', { handle: 'ana_' + tail, name: 'Ana' }, owner)).status, 200);
assert.equal((await muro('yo', 'PUT', { handle: 'bea_' + tail, name: 'Bea' }, guest)).status, 200);
const post = (await muro('posts', 'POST', { text: 'Hola muro', card: { title: 'inventada' } }, owner)).data.post;
assert.equal(post.event, undefined, 'La ficha de una quedada no se puede inventar');
assert.equal((await muro(`posts/${post.id}/gusta`, 'POST', { on: true }, guest)).data.post.likes, 1);
const shared = await muro('posts', 'POST', { text: 'Venid', event: { groupId: id, eventId: event } }, owner);
const openNow = (await request('', 'GET', undefined, owner)).data.access === 'abierto';
assert.equal(shared.status, openNow ? 200 : 400, JSON.stringify(shared.data));
assert.equal((await request('/event-card/' + event, 'GET', undefined, owner)).status, 404);
assert.equal((await muro('report', 'POST', { kind: 'post', targetId: post.id, reason: 'spam' }, guest)).status, 200);
assert.equal((await muro('posts/' + post.id, 'DELETE', {}, owner)).status, 200);
// Chat: solo miembros, mensajes al momento y conexión protegida.
const stranger = await login('Carla');
assert.equal((await request('/chat/messages', 'GET', undefined, stranger)).status, 401, 'Quien no es miembro no lee el chat');
assert.equal((await request('/chat-access', 'GET', undefined, owner)).status, 404, 'La consulta interna no se puede usar desde fuera');
assert.equal((await request('/chat/interno/borrar', 'POST', {}, owner)).status, 404);
const live = (cookie, from = origin) => new Promise((resolve, reject) => { const socket = new WebSocket(`${origin.replace('http', 'ws')}/api/groups/${id}/chat/ws`, { headers: { Cookie: cookie, Origin: from } }); socket.inbox = []; socket.onmessage = item => socket.inbox.push(item.data); socket.onopen = () => resolve(socket); socket.onerror = () => reject(new Error('conexión rechazada')); });
const wait = async check => { for (let n = 0; n < 50; n++) { if (check()) return true; await new Promise(done => setTimeout(done, 100)); } return false; };
await assert.rejects(live(stranger)); await assert.rejects(live(guest, 'https://malo.example'));
const socket = await live(guest);
const said = await request('/chat/messages', 'POST', { text: 'Hola @Bea' }, owner);
assert.equal(said.status, 200, JSON.stringify(said.data));
assert.ok(await wait(() => socket.inbox.some(item => item.includes('Hola @Bea'))), 'El mensaje llega al momento');
assert.ok((await request('/chat/messages', 'GET', undefined, guest)).data.messages.some(item => item.kind === 'quedada' && item.eventId === event), 'La quedada sale en el chat');
const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
const photo = (await request('/chat/messages', 'POST', { photo: jpeg }, owner)).data.message;
const picture = path => cookie => fetch(`${origin}/api/groups/${id}/chat/photos/${path}`, { headers: { Cookie: cookie } });
const shown = await picture(photo.photo)(guest);
assert.equal(shown.headers.get('content-type'), 'image/jpeg'); assert.equal((await shown.arrayBuffer()).byteLength, 7);
assert.equal((await picture(photo.photo)(stranger)).status, 401);
assert.equal((await request('/chat/report', 'POST', { targetId: photo.id, reason: 'spam' }, guest)).status, 200);
assert.equal((await request('/leave', 'POST', {}, guest)).data.left, true);
assert.ok(await wait(() => socket.inbox.some(item => item.includes('fuera'))), 'Al salir se avisa y se corta la conexión');
await request('/chat/messages', 'POST', { text: 'Secreto posterior' }, owner);
await new Promise(done => setTimeout(done, 500));
assert.equal(socket.inbox.some(item => item.includes('Secreto posterior')), false, 'Quien ha salido no recibe nada más');
assert.equal((await request('/chat/messages', 'GET', undefined, guest)).status, 401);
const adminKey = process.env.QUEDARIO_ADMIN_KEY;
if (adminKey) {
  const admin = (path, body) => fetch(origin + path, { method: body ? 'POST' : 'GET', headers: { Origin: origin, 'X-Admin-Key': adminKey, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }).then(async response => ({ status: response.status, data: await response.json() }));
  assert.equal((await fetch(origin + '/api/admin/reports')).status, 401, 'El listado de denuncias es privado');
  const listed = (await admin('/api/admin/reports')).data.reports.find(report => report.groupId === id && report.targetId === event);
  assert.ok(listed, 'La denuncia aparece en el panel');
  assert.equal(listed.content.title, 'Cena');
  assert.equal(listed.reporterName, 'Bea');
  // Bloquear la cuenta denunciada cierra todo y oculta su muro; desbloquearla lo devuelve.
  const troll = await login('Bloqueable'), saysTroll = (path, method, body) => muro(path, method, body, troll);
  assert.equal((await saysTroll('yo', 'PUT', { handle: 'bloqueable', name: 'Bloqueable' })).status < 300, true);
  assert.equal((await muro('report', 'POST', { kind: 'profile', targetId: 'bloqueable', reason: 'edad' }, guest)).status, 200);
  const minorReport = async () => (await admin('/api/admin/reports')).data.reports.find(report => report.kind === 'profile' && report.reason === 'edad');
  const blockId = (await minorReport()).id;
  assert.equal((await admin('/api/admin/reports/act', { id: blockId, action: 'block' })).status, 200);
  assert.equal((await minorReport()).authorBlocked, true);
  assert.equal((await saysTroll('feed')).data.blocked, true);
  assert.equal((await muro('perfil/bloqueable', 'GET', undefined, guest)).status, 404);
  assert.equal((await admin('/api/admin/reports/act', { id: blockId, action: 'unblock' })).status, 200);
  assert.equal((await saysTroll('feed')).status, 200);
  assert.equal((await muro('perfil/bloqueable', 'GET', undefined, guest)).status, 200);
  const acted = await admin('/api/admin/reports/act', { id: listed.id, action: 'moderate' });
  assert.equal(acted.status, 200, JSON.stringify(acted.data));
  assert.equal(acted.data.report.status, 'resuelta');
} else await request(`/events/${event}`, 'DELETE', undefined, owner);
assert.equal((await request('', 'GET', undefined, owner)).data.events.length, 0);
assert.equal((await request('', 'DELETE', { confirmName: name }, owner)).status, 200);
assert.equal((await myGroups(owner)).some(group => group.id === id), false, 'Al borrarlo desaparece de «Tus grupos»');
assert.equal((await request('', 'GET', undefined, owner)).status, 410);
assert.equal((await fetch(origin + '/api/resolve/' + created.data.slug)).status, 404);
console.log(`Integración correcta: registro obligatorio, grupos por cuenta, solicitudes, concurrencia, permisos, espera, promoción, denuncias, muro, chat${process.env.QUEDARIO_ADMIN_KEY ? ' y moderación' : ''} y borrado.`);
