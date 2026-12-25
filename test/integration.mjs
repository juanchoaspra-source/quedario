// Ejecutar con Wrangler activo y el acceso de pruebas local:
//   npx wrangler dev --var DEV_LOGIN:1
//   node test/integration.mjs            (o QUEDARIO_ORIGIN=http://127.0.0.1:8799 node test/integration.mjs)
import assert from 'node:assert/strict';
const origin = process.env.QUEDARIO_ORIGIN || 'http://127.0.0.1:8787', id = crypto.randomUUID(), legacy = crypto.randomUUID();
async function login(name) {
  const response = await fetch(origin + '/api/auth/dev', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email: `${name.toLowerCase()}-${id}@prueba.test` }) });
  assert.equal(response.status, 200, 'Arranca Wrangler con --var DEV_LOGIN:1');
  return response.headers.get('set-cookie').split(';')[0];
}
async function request(path, method = 'GET', body, cookie) {
  const response = await fetch(`${origin}/api/groups/${id}${path}`, { method, headers: { Origin: origin, 'X-Participant': legacy, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  return { status: response.status, data: await response.json() };
}
const myGroups = async cookie => (await (await fetch(origin + '/api/me/groups', { headers: cookie ? { Cookie: cookie } : {} })).json()).groups;

// Sin registro no se entra.
assert.equal((await request('', 'POST', { name: 'Sin cuenta' })).status, 401);
assert.equal((await fetch(origin + '/api/me/groups')).status, 401);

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
const adminKey = process.env.QUEDARIO_ADMIN_KEY;
if (adminKey) {
  const admin = (path, body) => fetch(origin + path, { method: body ? 'POST' : 'GET', headers: { Origin: origin, 'X-Admin-Key': adminKey, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }).then(async response => ({ status: response.status, data: await response.json() }));
  assert.equal((await fetch(origin + '/api/admin/reports')).status, 401, 'El listado de denuncias es privado');
  const listed = (await admin('/api/admin/reports')).data.reports.find(report => report.groupId === id && report.targetId === event);
  assert.ok(listed, 'La denuncia aparece en el panel');
  assert.equal(listed.content.title, 'Cena');
  assert.equal(listed.reporterName, 'Bea');
  const acted = await admin('/api/admin/reports/act', { id: listed.id, action: 'moderate' });
  assert.equal(acted.status, 200, JSON.stringify(acted.data));
  assert.equal(acted.data.report.status, 'resuelta');
} else await request(`/events/${event}`, 'DELETE', undefined, owner);
assert.equal((await request('', 'GET', undefined, owner)).data.events.length, 0);
assert.equal((await request('', 'DELETE', { confirmName: name }, owner)).status, 200);
assert.equal((await myGroups(owner)).some(group => group.id === id), false, 'Al borrarlo desaparece de «Tus grupos»');
assert.equal((await request('', 'GET', undefined, owner)).status, 410);
assert.equal((await fetch(origin + '/api/resolve/' + created.data.slug)).status, 404);
console.log(`Integración correcta: registro obligatorio, grupos por cuenta, solicitudes, concurrencia, permisos, espera, promoción, denuncias${process.env.QUEDARIO_ADMIN_KEY ? ' y moderación' : ''} y borrado.`);
