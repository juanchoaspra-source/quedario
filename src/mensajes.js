// Mensajes privados entre dos personas del muro. Viven en el mismo almacén que los perfiles, para que valgan los mismos bloqueos.
// Quien no te conoce solo puede mandarte un mensaje: queda como solicitud hasta que la aceptas o contestas.
import { OFFICIAL } from './news.js';
const PAGE = 50, MAX_TEXT = 1000, NEW_PER_DAY = 20, DAY = 86400000, LOOKING = 12000;
const json = (data, status = 200) => Response.json(data, { status });
const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);
const pairOf = (a, b) => [a, b].sort().join('|');

export const MESSAGE_TABLES = [
  'CREATE TABLE IF NOT EXISTS dms (id INTEGER PRIMARY KEY AUTOINCREMENT, pair TEXT NOT NULL, sender TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS dms_pair ON dms (pair, id)',
  // Lo de cada lado: si está aceptada, hasta dónde ha leído y desde dónde la borró.
  'CREATE TABLE IF NOT EXISTS dm_sides (account TEXT NOT NULL, other TEXT NOT NULL, accepted INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, cleared INTEGER NOT NULL DEFAULT 0, opened INTEGER, last INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (account, other))',
  'CREATE INDEX IF NOT EXISTS dm_sides_last ON dm_sides (account, last)',
];

export class Messages {
  constructor(wall) { this.wall = wall; this.looking = new Map(); }
  side(account, other) { return this.wall.row('SELECT * FROM dm_sides WHERE account = ? AND other = ?', account, other); }
  // Conversaciones visibles: sin bloqueos, sin perfiles suspendidos y con algo escrito después de borrarlas.
  open(account, blocked) {
    return this.wall.rows('SELECT * FROM dm_sides WHERE account = ? AND last > cleared ORDER BY last DESC LIMIT 100', account).map(side => ({ side, who: this.wall.profile(side.other) })).filter(({ who }) => who && !who.suspended && !blocked.has(who.account));
  }
  unread(side) { return this.wall.row('SELECT COUNT(*) AS n FROM (SELECT id FROM dms WHERE pair = ? AND sender = ? AND deleted = 0 AND id > ? LIMIT 100)', pairOf(side.account, side.other), side.other, Math.max(side.seen, side.cleared)).n; }
  // Número para el globo del sobre: conversaciones con algo sin leer.
  waiting(account, blocked) { return this.open(account, blocked).filter(({ side }) => side.last > side.seen && this.unread(side)).length; }

  // Por qué no se puede escribir, o vacío si se puede.
  closed(me, who) {
    if (who.account === OFFICIAL) return 'La cuenta oficial no recibe mensajes.';
    if (this.side(who.account, me.account)?.accepted || this.follows(who.account, me.account)) return '';
    if (!who.dm) return `@${who.handle} solo recibe mensajes de gente a la que sigue.`;
    return this.wall.row('SELECT 1 AS x FROM dms WHERE pair = ? AND sender = ?', pairOf(me.account, who.account), me.account) ? `Tu mensaje está enviado. Podrás escribir más cuando @${who.handle} lo acepte.` : '';
  }
  follows(account, target) { return !!this.wall.row('SELECT 1 AS x FROM follows WHERE account = ? AND target = ?', account, target); }
  save(account, other, accepted, opened) {
    this.wall.sql.exec('INSERT INTO dm_sides (account, other, accepted, opened) VALUES (?, ?, ?, ?) ON CONFLICT (account, other) DO UPDATE SET accepted = MAX(accepted, excluded.accepted)', account, other, accepted ? 1 : 0, opened ?? null);
  }

  async handle({ method, me, account, handle, act, body, url, hide }) {
    const { wall } = this, { blocked } = hide;
    if (!me) return !handle && method === 'GET' ? json({ items: [] }) : fail('Crea antes tu perfil del muro: solo tienes que elegir un @usuario.', 403, { profile: true });
    if (!handle && method === 'GET') {
      return json({ items: this.open(account, blocked).map(({ side, who }) => {
        const last = wall.row('SELECT * FROM dms WHERE id = ?', side.last);
        return { person: wall.person(who), text: last?.deleted ? 'Mensaje eliminado' : (last?.text || '').slice(0, 120), mine: last?.sender === account, createdAt: last?.created, unread: this.unread(side), ...(side.accepted ? {} : { request: true }) };
      }) });
    }
    const who = handle && wall.byHandle(handle);
    if (!who || who.account === account || blocked.has(who.account)) return fail('Ese perfil no existe.', 404);
    const pair = pairOf(account, who.account), side = this.side(account, who.account), from = side?.cleared || 0;
    if (!act && method === 'GET') {
      const before = Number(url.searchParams.get('antes')) || Number.MAX_SAFE_INTEGER;
      const found = wall.rows('SELECT * FROM dms WHERE pair = ? AND id > ? AND id < ? ORDER BY id DESC LIMIT ?', pair, from, before, PAGE).reverse();
      if (side && found.length && found.at(-1).id > side.seen) wall.sql.exec('UPDATE dm_sides SET seen = ? WHERE account = ? AND other = ?', found.at(-1).id, account, who.account);
      this.looking.set(account + '>' + who.account, Date.now()); if (this.looking.size > 2000) this.looking.clear();
      return json({ person: wall.person(who), messages: found.map(item => this.view(item, account)), more: found.length === PAGE, request: !!side && !side.accepted && found.length > 0, closed: me.suspended ? 'Tu perfil del muro está suspendido por incumplir las normas.' : this.closed(me, who) });
    }
    if (act === 'borra' && method === 'POST') {
      if (side) wall.sql.exec('UPDATE dm_sides SET cleared = last, seen = last WHERE account = ? AND other = ?', account, who.account);
      return json({ ok: true });
    }
    if (me.suspended) return fail('Tu perfil del muro está suspendido por incumplir las normas.', 403);
    if (act === 'acepta' && method === 'POST') { if (side) this.save(account, who.account, true); return json({ ok: true }); }
    if (act && method === 'DELETE') {
      const item = wall.row('SELECT * FROM dms WHERE id = ? AND pair = ? AND deleted = 0', Number(act) || 0, pair);
      if (!item) return fail('Ese mensaje ya no existe.', 404);
      if (item.sender !== account) return fail('Solo puedes borrar tus mensajes.', 403);
      this.erase(item.id);
      return json({ ok: true });
    }
    if (act || method !== 'POST') return fail('Ruta no encontrada.', 404);

    const text = wall.clean(body.text, MAX_TEXT + 1).replace(/\n{3,}/g, '\n\n');
    if (!text) return fail('Escribe algo antes de enviar.');
    if (text.length > MAX_TEXT) return fail(`El máximo son ${MAX_TEXT} caracteres.`);
    const closed = this.closed(me, who);
    if (closed) return fail(closed, 403);
    if (wall.tooFast(account, 'mensaje', 20, 60000)) return fail('Vas muy rápido. Espera un poco.', 429);
    if (!side && wall.row('SELECT COUNT(*) AS n FROM dm_sides WHERE account = ? AND opened > ?', account, Date.now() - DAY).n >= NEW_PER_DAY) return fail('Has empezado muchas conversaciones hoy. Prueba mañana.', 429);
    this.save(account, who.account, true, Date.now()); // Quien escribe, acepta.
    this.save(who.account, account, this.follows(who.account, account));
    const { id } = wall.row('INSERT INTO dms (pair, sender, text, created) VALUES (?, ?, ?, ?) RETURNING id', pair, account, text, Date.now());
    wall.sql.exec('UPDATE dm_sides SET last = ? WHERE (account = ? AND other = ?) OR (account = ? AND other = ?)', id, account, who.account, who.account, account);
    wall.sql.exec('UPDATE dm_sides SET seen = ? WHERE account = ? AND other = ?', id, account, who.account);
    // Sin aviso si ya tiene la conversación delante o ha silenciado a quien escribe.
    const seeing = Date.now() - (this.looking.get(who.account + '>' + account) || 0) < LOOKING;
    if (!seeing && !wall.hidden(who.account).all.has(account)) {
      const request = !this.side(who.account, account).accepted;
      wall.push(who, `dm-${me.id}`, { title: request ? 'Quedario · Nueva solicitud' : me.name, body: request ? `${me.name} quiere escribirte.` : text.slice(0, 120), many: 'mensajes nuevos', url: `/#m=${me.handle}`, tag: `dm-${me.handle}` });
    }
    return json({ message: this.view(wall.row('SELECT * FROM dms WHERE id = ?', id), account), closed: this.closed(me, who) });
  }
  view(item, account) { return { id: item.id, mine: item.sender === account, createdAt: item.created, ...(item.deleted ? { deleted: true } : { text: item.text }) }; }
  erase(id) { this.wall.sql.exec("UPDATE dms SET deleted = 1, text = '' WHERE id = ?", id); }

  // Denuncias: solo quien recibió el mensaje puede denunciarlo; se copia ese mensaje y nada más de la conversación.
  report(id, reader) {
    const item = this.wall.row('SELECT * FROM dms WHERE id = ? AND deleted = 0', Number(id) || 0), author = item && this.wall.profile(item.sender);
    if (!author || item.sender === reader || item.pair !== pairOf(item.sender, reader)) return fail('Ese mensaje ya no existe.', 404);
    return json({ targetId: String(item.id), content: { title: `${author.name} (@${author.handle})`, detail: item.text, authorToken: item.sender, photos: 0 } });
  }
  forget(account) {
    for (const { other } of this.wall.rows('SELECT other FROM dm_sides WHERE account = ?', account)) this.wall.sql.exec('DELETE FROM dms WHERE pair = ?', pairOf(account, other));
    this.wall.sql.exec('DELETE FROM dm_sides WHERE account = ? OR other = ?', account, account);
  }
}
