// Chat de cada grupo. Un almacén por grupo, separado de los datos del grupo.
// Quién puede entrar lo decide siempre el grupo (src/worker.js pregunta antes de cada petición); aquí solo llegan peticiones ya autorizadas.
import { pushRequest } from './push.js';
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const PAGE = 50, MAX_TEXT = 2000, MAX_MESSAGES = 20000, MAX_PHOTOS = 400, MAX_PHOTO_BYTES = 600000, BURST = 20, BURST_MS = 30000;
const json = (data, status = 200) => Response.json(data, { status });
const fail = (error, status = 400) => json({ error }, status);

// Solo WebP o JPEG de verdad: se comprueba el contenido, no lo que diga el navegador.
export function photoInput(value) {
  const match = typeof value === 'string' && value.length < MAX_PHOTO_BYTES * 1.4 && value.match(/^data:image\/(?:webp|jpeg);base64,([a-z0-9+/]+=*)$/i);
  if (!match) throw new Error('La foto no es válida o pesa demasiado.');
  let bytes;
  try { bytes = Uint8Array.from(atob(match[1]), c => c.charCodeAt(0)); } catch { throw new Error('La foto no es válida.'); }
  const at = (start, text) => [...text].every((c, i) => bytes[start + i] === c.charCodeAt(0));
  const type = at(0, 'RIFF') && at(8, 'WEBP') ? 'image/webp' : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? 'image/jpeg' : '';
  if (!type || bytes.length > MAX_PHOTO_BYTES) throw new Error('La foto no es válida o pesa demasiado.');
  return { bytes, type };
}

export class Chat {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql; this.recent = new Map();
    this.init();
    if (typeof WebSocketRequestResponsePair !== 'undefined') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  init() {
    this.sql.exec("CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'texto', text TEXT NOT NULL DEFAULT '', reply INTEGER, photo INTEGER, event TEXT, mentions TEXT NOT NULL DEFAULT '[]', created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, reported INTEGER NOT NULL DEFAULT 0)");
    try { this.sql.exec('ALTER TABLE messages ADD COLUMN edited INTEGER'); } catch { /* La columna ya existe. */ }
    this.sql.exec('CREATE TABLE IF NOT EXISTS photos (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, data BLOB NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS reactions (message INTEGER NOT NULL, token TEXT NOT NULL, emoji TEXT NOT NULL, PRIMARY KEY (message, token))');
    this.sql.exec("CREATE TABLE IF NOT EXISTS people (token TEXT PRIMARY KEY, last INTEGER NOT NULL DEFAULT 0, notify TEXT NOT NULL DEFAULT '')");
  }
  rows(query, ...params) { return this.sql.exec(query, ...params).toArray(); }
  row(query, ...params) { return this.rows(query, ...params)[0]; }
  // Quien llega nuevo empieza al día: lo escrito antes no cuenta como «sin leer».
  person(token) {
    this.sql.exec('INSERT OR IGNORE INTO people (token, last) SELECT ?, COALESCE(MAX(id), 0) FROM messages', token);
    return this.row('SELECT last, notify FROM people WHERE token = ?', token);
  }
  unread(token) {
    const { last } = this.person(token);
    return this.row("SELECT COUNT(*) AS n FROM messages WHERE id > ? AND token <> ? AND deleted = 0", last, token).n;
  }
  // Lo que ve cada persona. Nunca salen los identificadores internos de las cuentas.
  view(message, token) {
    const base = { id: message.id, kind: message.kind, name: message.name, mine: message.token === token, createdAt: message.created };
    if (message.deleted) return { ...base, deleted: true };
    const reactions = {};
    for (const item of this.rows('SELECT token, emoji FROM reactions WHERE message = ?', message.id)) {
      const entry = reactions[item.emoji] ??= { count: 0, mine: false };
      entry.count++; if (item.token === token) entry.mine = true;
    }
    const original = message.reply && this.row('SELECT id, name, text, photo, deleted FROM messages WHERE id = ?', message.reply);
    return { ...base, text: message.text, ...(message.edited ? { edited: true } : {}), ...(message.photo ? { photo: message.photo } : {}), ...(message.event ? { eventId: message.event } : {}), reactions, mentionsMe: JSON.parse(message.mentions).includes(token),
      ...(original ? { reply: { id: original.id, name: original.name, text: original.deleted ? 'Mensaje eliminado' : original.text.slice(0, 140) || (original.photo ? '📷 Foto' : '') } } : {}) };
  }
  broadcast(id) {
    const message = this.row('SELECT * FROM messages WHERE id = ?', id);
    for (const socket of this.ctx.getWebSockets()) {
      const { token } = socket.deserializeAttachment() || {};
      if (!token) continue; // Conexión cortada que aún no ha terminado de cerrarse.
      try { socket.send(JSON.stringify({ type: 'message', message: this.view(message, token) })); } catch { /* Conexión ya cerrada. */ }
    }
    return message;
  }
  // Se avisa antes de cerrar porque el cierre puede tardar en llegar, y se borra el dueño para que no reciba nada más.
  cut(socket, code, reason) {
    try { socket.send(JSON.stringify({ type: 'fuera' })); socket.serializeAttachment({}); socket.close(code, reason); } catch { /* Ya cerrada. */ }
  }
  add({ token, name, kind = 'texto', text = '', reply = null, photo = null, event = null, mentions = [] }) {
    const { id } = this.row('INSERT INTO messages (token, name, kind, text, reply, photo, event, mentions, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id', token, name, kind, text, reply, photo, event, JSON.stringify(mentions), Date.now());
    if (id % 100 === 0) {
      this.sql.exec('DELETE FROM messages WHERE id <= ?', id - MAX_MESSAGES);
      this.sql.exec('DELETE FROM reactions WHERE message <= ?', id - MAX_MESSAGES);
    }
    return id;
  }
  // Avisos en el móvil. No se avisa a quien tiene el chat abierto. En los grupos de ciudad, si no se elige otra cosa, solo menciones y respuestas.
  async notify(message, group, recipients, direct = []) {
    const present = new Set(this.ctx.getWebSockets().map(socket => socket.deserializeAttachment()?.token));
    const prefs = new Map(this.rows('SELECT token, notify FROM people').map(item => [item.token, item.notify]));
    const accounts = recipients.filter(token => {
      if (token === message.token || present.has(token)) return false;
      const pref = prefs.get(token) || (group.general ? 'menciones' : 'todo');
      return pref === 'todo' || (pref === 'menciones' && direct.includes(token));
    });
    if (!accounts.length || !this.env?.PUSH) return;
    const body = message.kind === 'quedada' ? `📅 Nueva quedada: ${message.text}` : `${message.name}: ${message.text || '📷 Foto'}`;
    await pushRequest(this.env, '/queue', { accounts, groupId: group.id, notice: { title: group.name, body: body.slice(0, 160), url: `/#g=${group.id}&chat`, tag: `chat-${group.id}` } }).catch(() => {});
  }
  tooFast(token) {
    const now = Date.now(), times = (this.recent.get(token) || []).filter(at => at > now - BURST_MS);
    if (times.length >= BURST) return true;
    times.push(now); this.recent.set(token, times);
    if (this.recent.size > 5000) this.recent.clear();
    return false;
  }
  async fetch(request) {
    const url = new URL(request.url), [area, id] = url.pathname.split('/').slice(1), method = request.method;
    const access = JSON.parse(decodeURIComponent(request.headers.get('X-Access') || 'null'));
    if (!access) return fail('Acceso no autorizado.', 403);
    if (area === 'interno') return this.internal(id, await request.json());
    const { token } = access;
    if (area === 'ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return fail('Se esperaba una conexión en directo.', 426);
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server, [token]);
      server.serializeAttachment({ token });
      return new Response(null, { status: 101, webSocket: client });
    }
    if (area === 'photos' && method === 'GET') {
      // Una foto borrada deja de verse aunque se conozca su número.
      const photo = this.row('SELECT p.type, p.data FROM photos p JOIN messages m ON m.photo = p.id WHERE p.id = ? AND m.deleted = 0', Number(id));
      if (!photo) return fail('La foto ya no está disponible.', 404);
      return new Response(photo.data, { headers: { 'Content-Type': photo.type, 'Cache-Control': 'private, max-age=86400' } });
    }
    if (area === 'messages' && method === 'GET') {
      const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER, after = Number(url.searchParams.get('after')) || 0;
      // Al reconectar se piden los posteriores al último visto; al subir, los anteriores.
      const found = after ? this.rows('SELECT * FROM messages WHERE id > ? ORDER BY id LIMIT 200', after) : this.rows('SELECT * FROM messages WHERE id < ? ORDER BY id DESC LIMIT ?', before, PAGE).reverse();
      const person = this.person(token);
      return json({ messages: found.map(message => this.view(message, token)), more: !after && found.length === PAGE, last: person.last, notify: person.notify || (access.general ? 'menciones' : 'todo'), canPost: access.canPost });
    }
    if (area === 'unread' && method === 'GET') return json({ unread: this.unread(token) });
    const body = method === 'GET' ? {} : JSON.parse(await request.text() || '{}');
    if (area === 'read' && method === 'POST') {
      this.person(token);
      const { top } = this.row('SELECT COALESCE(MAX(id), 0) AS top FROM messages');
      this.sql.exec('UPDATE people SET last = MAX(last, ?) WHERE token = ?', Math.min(Number(body.last) || 0, top), token);
      return json({ ok: true });
    }
    if (area === 'notify' && method === 'POST') {
      if (!['todo', 'menciones', 'nada'].includes(body.notify)) return fail('Elige qué avisos quieres.');
      this.person(token);
      this.sql.exec('UPDATE people SET notify = ? WHERE token = ?', body.notify, token);
      return json({ notify: body.notify });
    }
    if (area === 'messages' && method === 'DELETE') {
      const message = this.row('SELECT * FROM messages WHERE id = ? AND deleted = 0', Number(id));
      if (!message) return fail('Ese mensaje ya no existe.', 404);
      if (message.token !== token && !access.admin) return fail('Solo puedes borrar tus mensajes.', 403);
      this.remove(message);
      return json({ ok: true });
    }
    if (!access.canPost) return fail('El grupo está cerrado: el chat solo se puede leer.', 403);
    if (area === 'reactions' && method === 'POST') {
      const message = this.row('SELECT id FROM messages WHERE id = ? AND deleted = 0', Number(body.message));
      if (!message) return fail('Ese mensaje ya no existe.', 404);
      if (body.emoji !== '' && !REACTIONS.includes(body.emoji)) return fail('Reacción no válida.');
      if (this.tooFast(token)) return fail('Vas muy rápido. Espera unos segundos.', 429);
      if (body.emoji) this.sql.exec('INSERT INTO reactions (message, token, emoji) VALUES (?, ?, ?) ON CONFLICT (message, token) DO UPDATE SET emoji = excluded.emoji', message.id, token, body.emoji);
      else this.sql.exec('DELETE FROM reactions WHERE message = ? AND token = ?', message.id, token);
      return json({ message: this.view(this.broadcast(message.id), token) });
    }
    // Editar cambia solo el texto. Se marca como editado y se avisa a quien se mencione por primera vez.
    if (area === 'messages' && method === 'PUT') {
      const message = this.row('SELECT * FROM messages WHERE id = ? AND deleted = 0', Number(id)), text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!message) return fail('Ese mensaje ya no existe.', 404);
      if (message.token !== token || message.kind !== 'texto') return fail('Solo puedes editar tus mensajes.', 403);
      if (text.length > MAX_TEXT) return fail(`El mensaje es demasiado largo: el máximo son ${MAX_TEXT} caracteres.`);
      if (!text && !message.photo) return fail('Escribe un mensaje.');
      if (this.tooFast(token)) return fail('Vas muy rápido. Espera unos segundos.', 429);
      const members = Array.isArray(body.members) ? body.members : [], wanted = Array.isArray(body.mentions) ? body.mentions.slice(0, 20) : [];
      const mentions = members.filter(member => wanted.includes(member.id)).map(member => member.token), old = JSON.parse(message.mentions), fresh = mentions.filter(item => !old.includes(item));
      if (text !== message.text) this.sql.exec('UPDATE messages SET text = ?, mentions = ?, edited = ? WHERE id = ?', text, JSON.stringify(mentions), Date.now(), message.id);
      const changed = this.broadcast(message.id);
      if (fresh.length) this.ctx.waitUntil(this.notify(changed, access.group, fresh, fresh));
      return json({ message: this.view(changed, token) });
    }
    if (area === 'messages' && method === 'POST') {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (text.length > MAX_TEXT) return fail(`El mensaje es demasiado largo: el máximo son ${MAX_TEXT} caracteres.`);
      if (!text && !body.photo) return fail('Escribe un mensaje.');
      let photo = null;
      try { if (body.photo) photo = photoInput(body.photo); } catch (error) { return fail(error.message); }
      if (this.tooFast(token)) return fail('Vas muy rápido. Espera unos segundos.', 429);
      const reply = body.reply ? this.row('SELECT id, token FROM messages WHERE id = ? AND deleted = 0', Number(body.reply)) : null;
      const members = Array.isArray(body.members) ? body.members : [], wanted = Array.isArray(body.mentions) ? body.mentions.slice(0, 20) : [];
      const mentions = members.filter(member => wanted.includes(member.id)).map(member => member.token);
      let photoId = null;
      if (photo) {
        photoId = this.row('INSERT INTO photos (type, data) VALUES (?, ?) RETURNING id', photo.type, photo.bytes).id;
        this.sql.exec('DELETE FROM photos WHERE id <= ? AND id NOT IN (SELECT photo FROM messages WHERE reported = 1 AND photo IS NOT NULL)', photoId - MAX_PHOTOS);
      }
      const message = this.broadcast(this.add({ token, name: access.name, text, reply: reply?.id ?? null, photo: photoId, mentions }));
      this.person(token);
      this.sql.exec('UPDATE people SET last = ? WHERE token = ?', message.id, token);
      this.ctx.waitUntil(this.notify(message, access.group, members.map(member => member.token), [...mentions, ...(reply ? [reply.token] : [])]));
      return json({ message: this.view(message, token) });
    }
    return fail('Ruta no encontrada.', 404);
  }
  // Borra el contenido. Si el mensaje está denunciado, la foto se guarda hasta que se resuelva la denuncia.
  remove(message) {
    if (message.photo && !message.reported) this.sql.exec('DELETE FROM photos WHERE id = ?', message.photo);
    this.sql.exec("UPDATE messages SET deleted = 1, text = '', mentions = '[]' WHERE id = ?", message.id);
    this.sql.exec('DELETE FROM reactions WHERE message = ?', message.id);
    this.broadcast(message.id);
  }
  // Órdenes del propio servidor (el grupo y las denuncias). No son accesibles desde fuera.
  async internal(order, body) {
    if (order === 'quedada') {
      const message = this.broadcast(this.add({ token: body.token, name: body.name, kind: 'quedada', text: body.title, event: body.eventId }));
      this.ctx.waitUntil(this.notify(message, body.group, body.recipients));
      return json({ ok: true });
    }
    if (order === 'expulsar') {
      for (const socket of this.ctx.getWebSockets(body.token)) this.cut(socket, 4003, 'Ya no estás en el grupo.');
      this.sql.exec('DELETE FROM people WHERE token = ?', body.token);
      return json({ ok: true });
    }
    if (order === 'cortar') { // Cuenta bloqueada: se corta la conexión abierta, sin tocar lo demás.
      for (const socket of this.ctx.getWebSockets(body.token)) this.cut(socket, 4003, 'Tu cuenta está bloqueada.');
      return json({ ok: true });
    }
    if (order === 'borrar') {
      for (const socket of this.ctx.getWebSockets()) this.cut(socket, 4004, 'El grupo se ha borrado.');
      await this.ctx.storage.deleteAll(); this.init();
      return json({ ok: true });
    }
    const message = this.row('SELECT * FROM messages WHERE id = ?', Number(body.id));
    if (order === 'copia') {
      if (!message || message.deleted) return fail('Ese mensaje ya no existe.', 404);
      this.sql.exec('UPDATE messages SET reported = 1 WHERE id = ?', message.id);
      return json({ content: { title: message.name, detail: message.text.slice(0, 500), authorToken: message.token, ...(message.photo ? { photo: message.photo } : {}) } });
    }
    if (order === 'foto') {
      const photo = this.row('SELECT type, data FROM photos WHERE id = (SELECT photo FROM messages WHERE id = ? AND reported = 1)', Number(body.id));
      return photo ? new Response(photo.data, { headers: { 'Content-Type': photo.type } }) : fail('La foto ya no está disponible.', 404);
    }
    if (order === 'resolver') {
      if (!message) return body.remove ? fail('El mensaje ya no existe.', 409) : json({ ok: true });
      this.sql.exec('UPDATE messages SET reported = 0 WHERE id = ?', message.id);
      if (message.deleted) { if (message.photo) this.sql.exec('DELETE FROM photos WHERE id = ?', message.photo); }
      else if (body.remove) this.remove({ ...message, reported: 0 });
      return json({ ok: true, done: 'Mensaje eliminado.' });
    }
    return fail('Orden no válida.', 404);
  }
  webSocketMessage() { /* Por esta conexión solo se reciben novedades; escribir va por las rutas normales. */ }
  webSocketClose(socket) { try { socket.close(); } catch { /* Ya cerrada. */ } }
}
export const chatRequest = (env, groupId, access, path, init = {}) => env.CHAT.get(env.CHAT.idFromName(groupId)).fetch(new Request(`https://chat${path}`, { ...init, headers: { ...(init.headers || {}), 'X-Access': encodeURIComponent(JSON.stringify(access)) } }));
export const chatOrder = (env, groupId, order, body) => env.CHAT ? chatRequest(env, groupId, { internal: true }, `/interno/${order}`, { method: 'POST', body: JSON.stringify(body) }) : null;
