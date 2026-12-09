import test from 'node:test';
import assert from 'node:assert/strict';
import { Reports, reportSnapshot, moderate } from '../src/reports.js';

const sampleGroup = () => ({
  name: 'Los del viernes', city: 'Zaragoza', owner: 'ana', admins: ['ana'], banned: [],
  members: [{ id: 'm-ana', token: 'ana', name: 'Ana' }, { id: 'm-bea', token: 'bea', name: 'Bea' }],
  events: [{ id: 'e-1', title: 'Cena', place: 'Centro', date: '2099-01-01T21:00', creatorToken: 'bea', image: 'data:image/webp;base64,xx',
    participants: [{ token: 'ana', name: 'Ana' }, { token: 'bea', name: 'Bea' }],
    comments: [{ id: 'c-1', token: 'bea', name: 'Bea', text: 'Comentario ofensivo' }] }],
});

test('la denuncia guarda una copia del contenido real, no la que envía quien denuncia', () => {
  const group = sampleGroup();
  assert.deepEqual(reportSnapshot(group, 'comment', 'c-1'), { title: 'Bea', detail: 'Comentario ofensivo', eventId: 'e-1', eventTitle: 'Cena', authorToken: 'bea' });
  assert.equal(reportSnapshot(group, 'event', 'e-1').hasImage, true);
  assert.equal(reportSnapshot(group, 'member', 'm-bea').title, 'Bea');
  assert.equal(reportSnapshot(group, 'group').title, 'Los del viernes');
  assert.equal(reportSnapshot(group, 'comment', 'no-existe'), null);
  assert.equal(reportSnapshot(group, 'otra-cosa', 'e-1'), null);
});

test('la moderación elimina comentarios y quedadas, expulsa personas y cierra grupos', () => {
  let group = sampleGroup();
  assert.equal(moderate(group, 'comment', 'c-1'), 'Comentario eliminado.');
  assert.equal(group.events[0].comments.length, 0);
  assert.throws(() => moderate(group, 'comment', 'c-1'));
  assert.equal(moderate(group, 'event', 'e-1'), 'Quedada eliminada.');
  assert.equal(group.events.length, 0);
  group = sampleGroup();
  moderate(group, 'member', 'm-bea');
  assert.deepEqual(group.banned, ['bea']);
  assert.deepEqual(group.members.map(member => member.id), ['m-ana']);
  assert.deepEqual(group.events[0].participants.map(participant => participant.token), ['ana']);
  // Si se expulsa al único administrador, el grupo no se queda sin nadie que lo gestione.
  moderate(group, 'member', 'm-ana');
  assert.equal(group.admins.length, 0);
  group = sampleGroup();
  moderate(group, 'member', 'm-ana');
  assert.deepEqual(group.admins, ['bea']);
  moderate(group, 'group');
  assert.equal(group.closed, true);
});

test('las denuncias pendientes salen primero y se pueden resolver', async () => {
  const map = new Map();
  const storage = {
    get: async key => structuredClone(map.get(key)), put: async (key, value) => map.set(key, structuredClone(value)),
    delete: async keys => [].concat(keys).filter(key => map.delete(key)).length,
    list: async ({ prefix = '', reverse = false, limit = Infinity } = {}) => { const keys = [...map.keys()].filter(key => key.startsWith(prefix)).sort(); if (reverse) keys.reverse(); return new Map(keys.slice(0, limit).map(key => [key, structuredClone(map.get(key))])); },
  };
  const reports = new Reports({ storage });
  const call = async (path, body) => (await reports.fetch(new Request('https://reports' + path, { method: 'POST', body: JSON.stringify(body || {}) }))).json();
  const first = await call('/add', { report: { kind: 'comment', reason: 'acoso' } });
  await call('/add', { report: { kind: 'event', reason: 'spam' } });
  await call('/update', { id: first.id, status: 'resuelta', action: 'Comentario eliminado.' });
  const list = await call('/list');
  assert.equal(list.pending, 1);
  assert.deepEqual(list.reports.map(report => report.status), ['pendiente', 'resuelta']);
  assert.equal((await call('/get', { id: first.id })).report.action, 'Comentario eliminado.');
});
