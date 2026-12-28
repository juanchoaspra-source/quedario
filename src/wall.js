// Muro público de Quedario: perfiles, publicaciones, seguir, me gusta, republicar, buscar y actividad.
// Solo lo ve quien tiene cuenta. El Worker ya ha comprobado la sesión y envía la cuenta en X-Account.
// Hacia fuera solo salen el @usuario y lo que cada persona pone en su perfil: nunca el identificador de cuenta, el correo ni el nombre de Google.
import { photoInput } from './chat.js';
import { pushRequest } from './push.js';
import { MESSAGE_TABLES, Messages } from './mensajes.js';
import { OFFICIAL, OFFICIAL_PROFILE, newsInput, newsPost, newsTimes } from './news.js';
const PAGE = 20, CANDIDATES = 300, MAX_TEXT = 500, MAX_PHOTOS = 4, HOUR = 3600000;
const json = (data, status = 200) => Response.json(data, { status });
const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);
const clean = (value, size) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, size) : '';
const plain = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Etiquetas: # al principio o tras un espacio. Se comparan sin mayúsculas ni acentos.
const TAG = /(?:^|[\s(])#([\p{L}\d_]{2,40})/gu;
const tagsIn = text => [...text.matchAll(TAG)].map(match => match[1]);
const mentionsIn = text => [...new Set([...text.matchAll(/(?:^|[^\w@])@([a-z0-9_]{3,20})/gi)].map(match => match[1].toLowerCase()))].slice(0, 10);
const RESERVED = new Set(['quedario', 'admin', 'administrador', 'soporte', 'ayuda', 'moderador', 'moderacion', 'oficial', 'seguridad', 'todos']);

// Orden de «Para ti». Regla única para todo el mundo: reciente, con conversación, de tu ciudad o de gente a la que sigues.
// No se clasifica a nadie por ideología ni por ningún otro rasgo personal.
export function score(post, { followed = false, sameCity = false, now = Date.now() } = {}) {
  const interest = 1 + post.likes + 2 * post.reposts + 3 * post.replies;
  return (1 + Math.log2(interest)) * (followed ? 2 : 1) * (sameCity ? 1.5 : 1) / Math.pow((now - post.created) / HOUR + 2, 1.2);
}
export function rank(posts, options) {
  const seen = new Map();
  return posts.map(post => ({ post, value: score(post, options(post)) })).sort((a, b) => b.value - a.value)
    // Que una sola persona no llene la pantalla: cada publicación más del mismo autor pesa menos.
    .map(item => { const n = seen.get(item.post.account) || 0; seen.set(item.post.account, n + 1); return { ...item, value: item.value * Math.pow(0.6, n) }; })
    .sort((a, b) => b.value - a.value).map(item => item.post);
}
export function handleInput(value) {
  const handle = plain(clean(value, 30)).replace(/^@/, '');
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) throw new Error('El usuario debe tener entre 3 y 20 letras sin acentos, números o guiones bajos.');
  if (RESERVED.has(handle)) throw new Error('Ese usuario está reservado. Prueba con otro.');
  return handle;
}

export class Wall {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql; this.recent = new Map(); this.messages = new Messages(this); this.init(); }
  init() {
    for (const query of [
      "CREATE TABLE IF NOT EXISTS profiles (account TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, handle TEXT NOT NULL UNIQUE, name TEXT NOT NULL, plain TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', photo INTEGER, notify INTEGER NOT NULL DEFAULT 1, seen INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0, followers INTEGER NOT NULL DEFAULT 0, following INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)",
      "CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, text TEXT NOT NULL, plain TEXT NOT NULL, reply INTEGER, quote INTEGER, event TEXT, photos TEXT NOT NULL DEFAULT '[]', likes INTEGER NOT NULL DEFAULT 0, reposts INTEGER NOT NULL DEFAULT 0, replies INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, reported INTEGER NOT NULL DEFAULT 0)",
      'CREATE INDEX IF NOT EXISTS posts_account ON posts (account, id)', 'CREATE INDEX IF NOT EXISTS posts_reply ON posts (reply, id)', 'CREATE INDEX IF NOT EXISTS profiles_photo ON profiles (photo)',
      'CREATE TABLE IF NOT EXISTS photos (id INTEGER PRIMARY KEY AUTOINCREMENT, post INTEGER, type TEXT NOT NULL, data BLOB NOT NULL)',
      'CREATE TABLE IF NOT EXISTS likes (post INTEGER NOT NULL, account TEXT NOT NULL, PRIMARY KEY (post, account))', 'CREATE INDEX IF NOT EXISTS likes_account ON likes (account)',
      'CREATE TABLE IF NOT EXISTS reposts (post INTEGER NOT NULL, account TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (post, account))', 'CREATE INDEX IF NOT EXISTS reposts_account ON reposts (account, created)',
      'CREATE TABLE IF NOT EXISTS follows (account TEXT NOT NULL, target TEXT NOT NULL, PRIMARY KEY (account, target))', 'CREATE INDEX IF NOT EXISTS follows_target ON follows (target)',
      'CREATE TABLE IF NOT EXISTS hides (account TEXT NOT NULL, target TEXT NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (account, target))', 'CREATE INDEX IF NOT EXISTS hides_target ON hides (target)',
      'CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, account TEXT NOT NULL, actor TEXT NOT NULL, kind TEXT NOT NULL, post INTEGER, created INTEGER NOT NULL)', 'CREATE INDEX IF NOT EXISTS activity_account ON activity (account, id)', 'CREATE INDEX IF NOT EXISTS activity_actor ON activity (actor)',
      "CREATE TABLE IF NOT EXISTS news (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, source TEXT NOT NULL, url TEXT NOT NULL, date TEXT NOT NULL, kind TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', again INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pendiente', at INTEGER, post INTEGER, created INTEGER NOT NULL)",
      'CREATE TABLE IF NOT EXISTS news_batches (id TEXT PRIMARY KEY)', ...MESSAGE_TABLES,
    ]) this.sql.exec(query);
    try { this.sql.exec('ALTER TABLE posts ADD COLUMN edited INTEGER'); } catch { /* La columna ya existe. */ }
    // Quién puede escribirte en privado: 1 = cualquiera (llega como solicitud), 0 = solo gente a la que sigues.
    try { this.sql.exec('ALTER TABLE profiles ADD COLUMN dm INTEGER NOT NULL DEFAULT 1'); } catch { /* La columna ya existe. */ }
    this.tagOldNews();
    // La cuenta oficial ya creada toma siempre la presentación vigente.
    this.sql.exec('UPDATE profiles SET bio = ? WHERE account = ? AND bio <> ?', OFFICIAL_PROFILE.bio, OFFICIAL, OFFICIAL_PROFILE.bio);
  }
  // Una sola vez: pone las etiquetas (también las de ciudades) a las noticias ya publicadas. No cuenta como edición.
  tagOldNews() {
    if (this.row("SELECT 1 AS x FROM news_batches WHERE id = 'etiquetas-2'")) return;
    for (const item of this.rows("SELECT n.* FROM news n JOIN posts p ON p.id = n.post WHERE n.status = 'publicada' AND p.deleted = 0")) { const text = newsPost(item); this.sql.exec('UPDATE posts SET text = ?, plain = ? WHERE id = ?', text, plain(text), item.post); }
    this.sql.exec("INSERT INTO news_batches (id) VALUES ('etiquetas-2')");
  }
  rewrite(id, text) { this.sql.exec('UPDATE posts SET text = ?, plain = ?, edited = ? WHERE id = ? AND text <> ?', text, plain(text), Date.now(), id, text); }
  rows(query, ...params) { return this.sql.exec(query, ...params).toArray(); }
  clean(value, size) { return clean(value, size); }
  row(query, ...params) { return this.rows(query, ...params)[0]; }
  profile(account) { return this.row('SELECT * FROM profiles WHERE account = ?', account); }
  byHandle(handle) { return this.row('SELECT * FROM profiles WHERE handle = ? AND suspended = 0', String(handle).toLowerCase()); }
  // Bloqueo: ninguno ve al otro. Silencio: solo deja de verlo quien silencia.
  hidden(account) {
    const blocked = new Set([...this.rows("SELECT target AS a FROM hides WHERE account = ? AND kind = 'bloqueo'", account), ...this.rows("SELECT account AS a FROM hides WHERE target = ? AND kind = 'bloqueo'", account)].map(item => item.a));
    return { blocked, all: new Set([...blocked, ...this.rows("SELECT target AS a FROM hides WHERE account = ? AND kind = 'silencio'", account).map(item => item.a)]) };
  }
  person(profile) { return { handle: profile.handle, name: profile.name, ...(profile.account === OFFICIAL ? { official: true } : {}), ...(profile.photo ? { photo: profile.photo } : {}) }; }
  view(post, me, blocked, { nested = false, by } = {}) {
    const author = post && this.profile(post.account);
    if (!post || post.deleted || !author || author.suspended || blocked.has(post.account)) return { id: post?.id ?? 0, gone: true };
    const base = { id: post.id, author: this.person(author), text: post.text, photos: JSON.parse(post.photos), createdAt: post.created, ...(post.edited ? { edited: true } : {}), ...(post.event ? { event: JSON.parse(post.event) } : {}) };
    if (nested) return base;
    const parent = post.reply && this.row('SELECT p.handle, o.account FROM posts o JOIN profiles p ON p.account = o.account WHERE o.id = ? AND o.deleted = 0 AND p.suspended = 0', post.reply);
    return { ...base, likes: post.likes, reposts: post.reposts, replies: post.replies, mine: post.account === me,
      liked: !!this.row('SELECT 1 AS x FROM likes WHERE post = ? AND account = ?', post.id, me), reposted: !!this.row('SELECT 1 AS x FROM reposts WHERE post = ? AND account = ?', post.id, me),
      ...(post.reply ? { replyTo: parent && !blocked.has(parent.account) ? parent.handle : '' } : {}), ...(post.quote ? { quote: this.view(this.post(post.quote), me, blocked, { nested: true }) } : {}), ...(by ? { repostedBy: by } : {}) };
  }
  post(id) { return this.row('SELECT * FROM posts WHERE id = ?', Number(id) || 0); }
  tooFast(account, kind, limit, span) {
    const key = `${kind}:${account}`, now = Date.now(), times = (this.recent.get(key) || []).filter(at => at > now - span);
    if (times.length >= limit) return true;
    times.push(now); if (this.recent.size > 5000) this.recent.clear(); this.recent.set(key, times);
    return false;
  }
  push(target, groupId, notice) {
    if (target.notify && this.env?.PUSH) this.ctx.waitUntil(pushRequest(this.env, '/queue', { accounts: [target.account], groupId, notice }).catch(() => {}));
  }
  // Deja constancia en «Actividad» y avisa en el móvil. De me gusta y republicaciones, como mucho un aviso por hora.
  notify(account, actor, kind, post = null) {
    if (account === actor.account) return;
    const target = this.profile(account), { all } = this.hidden(account);
    if (!target || target.suspended || all.has(actor.account)) return;
    // Quitar y volver a poner un me gusta (o dejar de seguir y seguir) no repite la actividad.
    if (['gusta', 'sigue', 'republica'].includes(kind) && this.row('SELECT 1 AS x FROM activity WHERE account = ? AND actor = ? AND kind = ? AND post IS ?', account, actor.account, kind, post)) return;
    const light = kind === 'gusta' || kind === 'republica';
    const quiet = light && this.row("SELECT 1 AS x FROM activity WHERE account = ? AND kind IN ('gusta', 'republica') AND created > ?", account, Date.now() - HOUR);
    this.sql.exec('INSERT INTO activity (account, actor, kind, post, created) VALUES (?, ?, ?, ?, ?)', account, actor.account, kind, post, Date.now());
    if (quiet) return;
    const text = post ? this.post(post)?.text.slice(0, 120) : '';
    const body = { gusta: `A ${actor.name} le gusta tu publicación: ${text}`, republica: `${actor.name} ha republicado: ${text}`, sigue: `${actor.name} ha empezado a seguirte.`, responde: `${actor.name} te ha respondido: ${text}`, menciona: `${actor.name} te ha mencionado: ${text}`, cita: `${actor.name} ha citado tu publicación: ${text}` }[kind];
    this.push(target, 'muro', { title: 'Quedario', body, many: 'novedades en el muro', url: post ? `/#p=${post}` : '/#actividad', tag: 'muro' });
  }
  toggle(table, column, id, account, on) {
    const had = !!this.row(`SELECT 1 AS x FROM ${table} WHERE post = ? AND account = ?`, id, account);
    if (had === on) return false;
    if (on) { if (table === 'likes') this.sql.exec('INSERT INTO likes (post, account) VALUES (?, ?)', id, account); else this.sql.exec('INSERT INTO reposts (post, account, created) VALUES (?, ?, ?)', id, account, Date.now()); }
    else this.sql.exec(`DELETE FROM ${table} WHERE post = ? AND account = ?`, id, account);
    this.sql.exec(`UPDATE posts SET ${column} = MAX(0, ${column} + ?) WHERE id = ?`, on ? 1 : -1, id);
    return on;
  }
  setFollow(account, target, on) {
    const had = !!this.row('SELECT 1 AS x FROM follows WHERE account = ? AND target = ?', account, target);
    if (had === on) return false;
    this.sql.exec(on ? 'INSERT INTO follows (account, target) VALUES (?, ?)' : 'DELETE FROM follows WHERE account = ? AND target = ?', account, target);
    this.sql.exec('UPDATE profiles SET following = MAX(0, following + ?) WHERE account = ?', on ? 1 : -1, account);
    this.sql.exec('UPDATE profiles SET followers = MAX(0, followers + ?) WHERE account = ?', on ? 1 : -1, target);
    return on;
  }
  // Si está denunciada, las fotos se guardan hasta resolver la denuncia.
  removePost(post, purge = false) {
    if (!post.deleted && post.reply) this.sql.exec('UPDATE posts SET replies = MAX(0, replies - 1) WHERE id = ?', post.reply);
    if (purge || !post.reported) this.sql.exec('DELETE FROM photos WHERE post = ?', post.id);
    for (const table of ['likes', 'reposts', 'activity']) this.sql.exec(`DELETE FROM ${table} WHERE post = ?`, post.id);
    this.sql.exec("UPDATE posts SET deleted = 1, text = '', plain = '', event = NULL, likes = 0, reposts = 0 WHERE id = ?", post.id);
  }
  listing(posts, me, blocked) { return posts.map(post => this.view(post, me, blocked)).filter(post => !post.gone); }

  async fetch(request) {
    const url = new URL(request.url), [area, id, act] = url.pathname.split('/').slice(1).map(decodeURIComponent), method = request.method;
    if (area === 'interno') return this.internal(id, await request.json());
    const account = request.headers.get('X-Account');
    if (!account) return fail('Acceso no autorizado.', 403);
    const me = this.profile(account), hide = this.hidden(account), { blocked } = hide;
    const body = method === 'GET' ? {} : JSON.parse(await request.text() || '{}');

    if (area === 'yo' && method === 'GET') {
      if (!me) return json({ profile: null, unseen: 0 });
      const list = kind => this.rows('SELECT p.handle, p.name FROM hides h JOIN profiles p ON p.account = h.target WHERE h.account = ? AND h.kind = ?', account, kind);
      return json({ profile: { ...this.person(me), bio: me.bio, city: me.city, notify: !!me.notify, dm: !!me.dm, suspended: !!me.suspended }, unseen: this.row('SELECT COUNT(*) AS n FROM (SELECT id FROM activity WHERE account = ? AND id > ? LIMIT 100)', account, me.seen).n, messages: this.messages.waiting(account, blocked), blocked: list('bloqueo'), muted: list('silencio') });
    }
    if (area === 'yo' && method === 'PUT') {
      if (me?.suspended) return fail('Tu perfil del muro está suspendido por incumplir las normas.', 403);
      let handle, photo;
      try { handle = handleInput(body.handle); if (body.photo) photo = photoInput(body.photo); } catch (error) { return fail(error.message); }
      const name = clean(body.name, 40).replace(/\s+/g, ' '), bio = clean(body.bio, 160), city = clean(body.city, 60);
      if (!name) return fail('Escribe el nombre que quieres mostrar.');
      const owner = this.row('SELECT account FROM profiles WHERE handle = ?', handle);
      if (owner && owner.account !== account) return fail('Ese usuario ya está cogido. Prueba con otro.', 409);
      if (this.tooFast(account, 'perfil', 10, HOUR)) return fail('Has cambiado el perfil muchas veces. Prueba más tarde.', 429);
      let photoId = me?.photo ?? null;
      if (photo || body.removePhoto) { if (photoId) this.sql.exec('DELETE FROM photos WHERE id = ?', photoId); photoId = photo ? this.row('INSERT INTO photos (post, type, data) VALUES (NULL, ?, ?) RETURNING id', photo.type, photo.bytes).id : null; }
      const words = plain(`${handle} ${name}`);
      if (me) this.sql.exec('UPDATE profiles SET handle = ?, name = ?, plain = ?, bio = ?, city = ?, photo = ?, notify = ? WHERE account = ?', handle, name, words, bio, city, photoId, body.notify === false ? 0 : 1, account);
      else this.sql.exec('INSERT INTO profiles (account, id, handle, name, plain, bio, city, photo, notify, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', account, crypto.randomUUID(), handle, name, words, bio, city, photoId, body.notify === false ? 0 : 1, Date.now());
      if (typeof body.dm === 'boolean') this.sql.exec('UPDATE profiles SET dm = ? WHERE account = ?', body.dm ? 1 : 0, account);
      return json({ ok: true });
    }
    if (area === 'mensajes') return this.messages.handle({ method, me, account, handle: id, act, body, url, hide });
    if (area === 'fotos' && method === 'GET') {
      // Se ve si es la foto de un perfil activo o de una publicación que sigue en pie.
      const found = this.row('SELECT type, data, post FROM photos WHERE id = ?', Number(id) || 0);
      const photo = found && (found.post ? this.row('SELECT 1 AS x FROM posts o JOIN profiles p ON p.account = o.account WHERE o.id = ? AND o.deleted = 0 AND p.suspended = 0', found.post) : this.row('SELECT 1 AS x FROM profiles WHERE photo = ? AND suspended = 0', Number(id))) && found;
      return photo ? new Response(photo.data, { headers: { 'Content-Type': photo.type, 'Cache-Control': 'private, max-age=86400' } }) : fail('La foto ya no está disponible.', 404);
    }
    if (area === 'feed' && method === 'GET') {
      const from = Math.max(0, Number(url.searchParams.get('desde')) || 0);
      if (url.searchParams.get('tipo') === 'siguiendo') {
        const before = from || Number.MAX_SAFE_INTEGER, mine = 'SELECT target FROM follows WHERE account = ?';
        const items = this.rows(`SELECT o.id AS id, o.created AS at, NULL AS by FROM posts o WHERE o.deleted = 0 AND o.reply IS NULL AND o.created < ? AND (o.account = ? OR o.account IN (${mine})) UNION ALL SELECT r.post AS id, r.created AS at, r.account AS by FROM reposts r WHERE r.created < ? AND r.account IN (${mine}) ORDER BY at DESC LIMIT ?`, before, account, account, before, account, PAGE);
        const seen = new Set(), posts = [];
        for (const item of items) {
          const post = this.post(item.id);
          if (seen.has(item.id) || !post || hide.all.has(post.account) || (item.by && hide.all.has(item.by))) continue;
          seen.add(item.id);
          const view = this.view(post, account, blocked, { by: item.by ? this.profile(item.by)?.name : '' });
          if (!view.gone) posts.push(view);
        }
        return json({ posts, next: items.length === PAGE ? items.at(-1).at : 0 });
      }
      const followed = new Set(this.rows('SELECT target AS a FROM follows WHERE account = ?', account).map(item => item.a)), city = plain(me?.city || '');
      const candidates = this.rows('SELECT o.*, p.city FROM posts o JOIN profiles p ON p.account = o.account WHERE o.deleted = 0 AND o.reply IS NULL AND p.suspended = 0 ORDER BY o.id DESC LIMIT ?', CANDIDATES).filter(post => !hide.all.has(post.account));
      const ranked = rank(candidates, post => ({ followed: followed.has(post.account), sameCity: !!city && plain(post.city) === city }));
      return json({ posts: this.listing(ranked.slice(from, from + PAGE), account, blocked), next: ranked.length > from + PAGE ? from + PAGE : 0 });
    }
    if (area === 'posts' && id && !act && method === 'GET') {
      const post = this.post(id), main = this.view(post, account, blocked);
      if (!post) return fail('Esa publicación no existe.', 404);
      const above = [];
      for (let up = post.reply; up && above.length < 20;) { const parent = this.post(up); above.unshift(this.view(parent, account, blocked)); up = parent?.reply; }
      const after = Number(url.searchParams.get('desde')) || 0;
      const answers = this.rows('SELECT * FROM posts WHERE reply = ? AND id > ? AND (deleted = 0 OR replies > 0) ORDER BY id LIMIT 50', post.id, after);
      return json({ above, post: main, replies: answers.filter(item => !hide.all.has(item.account)).map(item => this.view(item, account, blocked)), next: answers.length === 50 ? answers.at(-1).id : 0 });
    }
    if (area === 'perfil' && id && !act && method === 'GET') {
      const who = this.byHandle(id);
      const mineBlock = who && this.row('SELECT kind FROM hides WHERE account = ? AND target = ?', account, who.account)?.kind;
      if (!who || (blocked.has(who.account) && mineBlock !== 'bloqueo')) return fail('Ese perfil no existe.', 404);
      const profile = { ...this.person(who), bio: who.bio, city: who.city, followers: who.followers, following: who.following, mine: who.account === account, followed: !!this.row('SELECT 1 AS x FROM follows WHERE account = ? AND target = ?', account, who.account), followsMe: !!this.row('SELECT 1 AS x FROM follows WHERE account = ? AND target = ?', who.account, account), blocked: mineBlock === 'bloqueo', muted: mineBlock === 'silencio' };
      if (profile.blocked) return json({ profile, posts: [], next: 0 });
      const before = Number(url.searchParams.get('desde')) || Number.MAX_SAFE_INTEGER, answers = url.searchParams.get('tipo') === 'respuestas';
      const posts = this.rows(`SELECT * FROM posts WHERE account = ? AND deleted = 0 AND reply IS ${answers ? 'NOT NULL' : 'NULL'} AND id < ? ORDER BY id DESC LIMIT ?`, who.account, before, PAGE);
      return json({ profile, posts: this.listing(posts, account, blocked), next: posts.length === PAGE ? posts.at(-1).id : 0 });
    }
    // Sugerencias mientras se escribe: @personas o #etiquetas; sin nada escrito, las etiquetas más usadas.
    if (area === 'sugerir' && method === 'GET') {
      const raw = clean(url.searchParams.get('q') || '#', 41), start = plain(raw.slice(1));
      if (raw[0] === '@') {
        const like = start.replace(/[\\%_]/g, '\\$&');
        const people = this.rows("SELECT * FROM profiles WHERE suspended = 0 AND account <> ? AND (plain LIKE ? ESCAPE '\\' OR plain LIKE ? ESCAPE '\\') ORDER BY followers DESC, created DESC LIMIT 20", account, like + '%', '% ' + like + '%');
        return json({ people: people.filter(item => !hide.all.has(item.account)).slice(0, 6).map(item => this.person(item)) });
      }
      const tags = new Map();
      for (const post of this.rows("SELECT o.account, o.text FROM posts o JOIN profiles p ON p.account = o.account WHERE o.deleted = 0 AND p.suspended = 0 AND o.text LIKE '%#%' ORDER BY o.id DESC LIMIT 1000")) {
        if (hide.all.has(post.account)) continue;
        for (const [key, tag] of new Map(tagsIn(post.text).map(tag => [plain(tag), tag]))) if (key.startsWith(start)) { const known = tags.get(key); if (known) known.count++; else tags.set(key, { tag, count: 1 }); }
      }
      return json({ tags: [...tags.values()].sort((a, b) => b.count - a.count).slice(0, 8) });
    }
    if (area === 'buscar' && method === 'GET') {
      const words = plain(clean(url.searchParams.get('q') || '', 60)), like = `%${words.replace(/[\\%_]/g, '\\$&')}%`;
      const people = this.rows(`SELECT * FROM profiles WHERE suspended = 0 AND account <> ? ${words ? "AND plain LIKE ? ESCAPE '\\'" : 'AND account <> ?'} ORDER BY followers DESC, created DESC LIMIT 12`, account, words ? like.replace('%@', '%') : OFFICIAL).filter(item => !hide.all.has(item.account));
      // Solo se busca en lo más reciente, para que siga siendo rápido cuando haya mucho publicado.
      const before = Number(url.searchParams.get('desde')) || Number.MAX_SAFE_INTEGER, tag = words.match(/^#([\p{L}\d_]{2,40})$/u)?.[1];
      const found = words ? this.rows("SELECT * FROM posts WHERE id > (SELECT COALESCE(MAX(id), 0) FROM posts) - 5000 AND id < ? AND deleted = 0 AND plain LIKE ? ESCAPE '\\' ORDER BY id DESC LIMIT 30", before, like) : [];
      // Una etiqueta se busca entera: #mar no saca #martes.
      const posts = words ? found.filter(post => !hide.all.has(post.account) && (!tag || tagsIn(post.plain).includes(tag))) : this.rows('SELECT * FROM posts WHERE deleted = 0 AND reply IS NULL ORDER BY id DESC LIMIT 30').filter(post => !hide.all.has(post.account));
      return json({ people: people.map(item => ({ ...this.person(item), bio: item.bio, followers: item.followers, followed: !!this.row('SELECT 1 AS x FROM follows WHERE account = ? AND target = ?', account, item.account) })), posts: this.listing(posts, account, blocked), next: found.length === 30 ? found.at(-1).id : 0 });
    }
    if (area === 'actividad' && method === 'GET') {
      const items = this.rows('SELECT * FROM activity WHERE account = ? ORDER BY id DESC LIMIT 60', account), seen = me?.seen || 0;
      if (items.length) this.sql.exec('UPDATE profiles SET seen = ? WHERE account = ?', items[0].id, account);
      return json({ items: items.filter(item => !hide.all.has(item.actor)).map(item => { const actor = this.profile(item.actor), post = item.post && this.post(item.post); return actor && !actor.suspended && { kind: item.kind, actor: this.person(actor), createdAt: item.created, fresh: item.id > seen, ...(post ? { post: post.id, text: post.text.slice(0, 140) } : {}) }; }).filter(Boolean) });
    }

    // Desde aquí se escribe: hace falta perfil propio.
    if (!me) return fail('Crea antes tu perfil del muro: solo tienes que elegir un @usuario.', 403, { profile: true });
    if (me.suspended) return fail('Tu perfil del muro está suspendido por incumplir las normas.', 403);
    if (area === 'posts' && !id && method === 'POST') {
      const text = clean(body.text, MAX_TEXT + 1).replace(/\n{3,}/g, '\n\n');
      if (text.length > MAX_TEXT) return fail(`El máximo son ${MAX_TEXT} caracteres.`);
      const sent = Array.isArray(body.photos) ? body.photos : [];
      if (sent.length > MAX_PHOTOS) return fail(`Puedes poner hasta ${MAX_PHOTOS} fotos.`);
      const target = key => { const post = body[key] ? this.post(body[key]) : null; return body[key] && (!post || post.deleted || blocked.has(post.account)) ? undefined : post; };
      const parent = target('reply'), quoted = target('quote');
      if (parent === undefined || quoted === undefined) return fail('Esa publicación ya no está disponible.', 404);
      if (!text && !sent.length && !body.card && !quoted) return fail('Escribe algo antes de publicar.');
      let photos;
      try { photos = sent.map(photoInput); } catch (error) { return fail(error.message); }
      if (text && this.row('SELECT 1 AS x FROM posts WHERE account = ? AND text = ? AND deleted = 0 AND created > ? AND reply IS ?', account, text, Date.now() - HOUR, parent?.id ?? null)) return fail('Ya has publicado eso mismo hace poco.', 409);
      if (this.row('SELECT COUNT(*) AS n FROM posts WHERE account = ? AND created > ?', account, Date.now() - 24 * HOUR).n >= 100 || this.tooFast(account, 'publica', 8, 60000)) return fail('Estás publicando muy rápido. Espera un poco.', 429);
      const { id: made } = this.row('INSERT INTO posts (account, text, plain, reply, quote, event, created) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id', account, text, plain(text), parent?.id ?? null, quoted?.id ?? null, body.card ? JSON.stringify(body.card) : null, Date.now());
      const ids = photos.map(photo => this.row('INSERT INTO photos (post, type, data) VALUES (?, ?, ?) RETURNING id', made, photo.type, photo.bytes).id);
      if (ids.length) this.sql.exec('UPDATE posts SET photos = ? WHERE id = ?', JSON.stringify(ids), made);
      const told = new Set();
      const tell = (who, kind) => { if (!told.has(who)) { told.add(who); this.notify(who, me, kind, made); } };
      if (parent) { this.sql.exec('UPDATE posts SET replies = replies + 1 WHERE id = ?', parent.id); tell(parent.account, 'responde'); }
      if (quoted) tell(quoted.account, 'cita');
      for (const handle of mentionsIn(text)) { const who = this.byHandle(handle); if (who && !blocked.has(who.account)) tell(who.account, 'menciona'); }
      return json({ post: this.view(this.post(made), account, blocked) });
    }
    // Editar cambia solo el texto. Se marca como editada y se avisa a quien se mencione por primera vez.
    if (area === 'posts' && id && !act && method === 'PUT') {
      const post = this.post(id), text = clean(body.text, MAX_TEXT + 1).replace(/\n{3,}/g, '\n\n');
      if (!post || post.deleted) return fail('Esa publicación ya no existe.', 404);
      if (post.account !== account) return fail('Solo puedes editar tus publicaciones.', 403);
      if (text.length > MAX_TEXT) return fail(`El máximo son ${MAX_TEXT} caracteres.`);
      if (!text && post.photos === '[]' && !post.event && !post.quote) return fail('Escribe algo antes de guardar.');
      if (this.tooFast(account, 'edita', 10, 60000)) return fail('Vas muy rápido. Espera un poco.', 429);
      this.rewrite(post.id, text);
      const old = mentionsIn(post.text);
      for (const handle of mentionsIn(text)) { const who = !old.includes(handle) && this.byHandle(handle); if (who && !blocked.has(who.account)) this.notify(who.account, me, 'menciona', post.id); }
      return json({ post: this.view(this.post(id), account, blocked) });
    }
    if (area === 'posts' && id && method === 'DELETE') {
      const post = this.post(id);
      if (!post || post.deleted) return fail('Esa publicación ya no existe.', 404);
      if (post.account !== account) return fail('Solo puedes borrar tus publicaciones.', 403);
      this.removePost(post);
      return json({ ok: true });
    }
    if (area === 'posts' && (act === 'gusta' || act === 'republica') && method === 'POST') {
      const post = this.post(id);
      if (!post || post.deleted || blocked.has(post.account)) return fail('Esa publicación ya no está disponible.', 404);
      if (this.tooFast(account, 'toca', 60, 60000)) return fail('Vas muy rápido. Espera un poco.', 429);
      if (act === 'gusta' ? this.toggle('likes', 'likes', post.id, account, !!body.on) : this.toggle('reposts', 'reposts', post.id, account, !!body.on)) this.notify(post.account, me, act, post.id);
      return json({ post: this.view(this.post(id), account, blocked) });
    }
    if (area === 'perfil' && ['sigue', 'bloqueo', 'silencio'].includes(act) && method === 'POST') {
      const who = this.byHandle(id);
      if (!who || who.account === account) return fail('Ese perfil no existe.', 404);
      if (this.tooFast(account, 'toca', 60, 60000)) return fail('Vas muy rápido. Espera un poco.', 429);
      if (act === 'sigue') {
        if (body.on && blocked.has(who.account)) return fail('Ese perfil no existe.', 404);
        if (body.on && this.tooFast(account, 'sigue', 200, 24 * HOUR)) return fail('Has seguido a mucha gente hoy. Prueba mañana.', 429);
        if (this.setFollow(account, who.account, !!body.on)) this.notify(who.account, me, 'sigue');
        return json({ ok: true });
      }
      this.sql.exec('DELETE FROM hides WHERE account = ? AND target = ?', account, who.account);
      if (body.on) this.sql.exec('INSERT INTO hides (account, target, kind) VALUES (?, ?, ?)', account, who.account, act);
      if (body.on && act === 'bloqueo') { this.setFollow(account, who.account, false); this.setFollow(who.account, account, false); }
      return json({ ok: true });
    }
    return fail('Ruta no encontrada.', 404);
  }

  // La tanda diaria llega con la web y sale sola, una única vez. Una noticia mal escrita se salta sin frenar las demás.
  // «cada» son los minutos entre noticias; si viene, también se ajustan a ese ritmo las que estaban esperando su hora.
  // Con «noche», la cola no se para de 23 a 9 h.
  async batch({ tanda, items, cada, noche }) {
    if (typeof tanda !== 'string' || !tanda || this.row('SELECT 1 AS x FROM news_batches WHERE id = ?', tanda)) return json({ ok: true, repeated: true });
    this.sql.exec('INSERT INTO news_batches (id) VALUES (?)', tanda);
    const good = (Array.isArray(items) ? items : []).filter(item => { try { return newsInput(item); } catch (error) { console.error('Noticia saltada:', error.message); return false; } });
    const from = this.row('SELECT COALESCE(MAX(id), 0) AS id FROM news').id;
    if (good.length) this.news({ action: 'cargar', items: good });
    const fresh = this.rows("SELECT id, text FROM news WHERE id > ? AND status = 'pendiente' ORDER BY id", from);
    if (!fresh.length) return json({ ok: true, done: 'Sin noticias nuevas.' });
    const answer = await this.news({ action: 'aprobar', items: fresh });
    if (Number.isInteger(cada) && cada >= 5 && cada <= 240) {
      // Primero lo más reciente; las repetidas se reparten entre las demás.
      const waiting = this.rows("SELECT id, again FROM news WHERE status = 'programada' ORDER BY date DESC, at, id"), place = again => waiting.filter(item => !!item.again === again).map((item, index, all) => ({ id: item.id, at: (index + 0.5) / all.length }));
      const planned = [...place(false), ...place(true)].sort((a, b) => a.at - b.at);
      const times = newsTimes(planned.length, Date.now(), this.row("SELECT MAX(at) AS at FROM news WHERE status = 'publicada'").at || 0, cada, noche === true);
      planned.forEach((item, index) => this.sql.exec('UPDATE news SET at = ? WHERE id = ?', times[index], item.id));
      await this.alarm();
    }
    return answer;
  }
  // --- Noticias de la cuenta oficial, desde el tablero ---
  news(body) {
    const pick = status => this.row(`SELECT * FROM news WHERE id = ? AND status = '${status}'`, Number(body.id) || 0);
    if (body.action === 'cargar') {
      if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) return fail('El archivo no contiene noticias.');
      let items; try { items = body.items.map(item => newsInput(item)); } catch (error) { return fail(error.message); }
      let added = 0;
      for (const item of items) {
        // El mismo enlace no se repite por despiste: solo si viene marcado como repetición y ya se publicó. Lo retirado no vuelve.
        const known = this.rows('SELECT status FROM news WHERE url = ?', item.url);
        if (known.length && !(item.again && known.every(old => old.status === 'publicada'))) continue;
        this.sql.exec('INSERT INTO news (text, source, url, date, kind, note, again, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', item.text, item.source, item.url, item.date, item.kind, item.note, item.again, Date.now());
        added++;
      }
      return json({ ok: true, done: `${added} noticias cargadas${added < items.length ? `; ${items.length - added} ya estaban` : ''}.` });
    }
    if (body.action === 'aprobar') {
      const sent = (Array.isArray(body.items) ? body.items : []).slice(0, 100), ready = [];
      try {
        for (const { id, text } of sent) { const item = this.row("SELECT * FROM news WHERE id = ? AND status = 'pendiente'", Number(id) || 0); if (item) ready.push({ id: item.id, ...newsInput({ ...item, text }) }); }
      } catch (error) { return fail(error.message); }
      if (!ready.length) return fail('No queda ninguna por aprobar.', 409);
      if (!this.profile(OFFICIAL)) this.sql.exec('INSERT INTO profiles (account, id, handle, name, plain, bio, notify, created) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', OFFICIAL, crypto.randomUUID(), OFFICIAL_PROFILE.handle, OFFICIAL_PROFILE.name, plain(OFFICIAL_PROFILE.name), OFFICIAL_PROFILE.bio, Date.now());
      const times = newsTimes(ready.length, Date.now(), this.row("SELECT MAX(at) AS at FROM news WHERE status IN ('programada', 'publicada')").at || 0);
      ready.forEach((item, index) => this.sql.exec("UPDATE news SET text = ?, status = 'programada', at = ? WHERE id = ?", item.text, times[index], item.id));
      return this.alarm().then(() => json({ ok: true, done: `${ready.length === 1 ? 'Noticia aprobada' : `${ready.length} noticias aprobadas`}.` }));
    }
    if (body.action === 'descartar') {
      if (!pick('pendiente') && !pick('programada')) return fail('Esa noticia ya no se puede descartar.', 409);
      this.sql.exec("UPDATE news SET status = 'descartada' WHERE id = ?", Number(body.id));
      return json({ ok: true, done: 'Noticia descartada.' });
    }
    if (body.action === 'retirar') {
      const item = pick('publicada'), post = item && this.post(item.post);
      if (!item) return fail('Esa noticia no está publicada.', 409);
      if (post && !post.deleted) this.removePost(post);
      this.sql.exec("UPDATE news SET status = 'descartada' WHERE id = ?", item.id);
      return json({ ok: true, done: 'Noticia retirada del muro.' });
    }
    if (body.action === 'editar') {
      const item = pick('publicada') || pick('programada');
      if (!item) return fail('Esa noticia ya no se puede editar.', 409);
      let news; try { news = newsInput({ ...item, text: body.text }); } catch (error) { return fail(error.message); }
      this.sql.exec('UPDATE news SET text = ? WHERE id = ?', news.text, item.id);
      if (item.status === 'publicada') this.rewrite(item.post, newsPost(news));
      return json({ ok: true, done: 'Noticia corregida.' });
    }
    if (body.action !== 'ver') return fail('Acción no válida.');
    return json({ waiting: this.rows("SELECT * FROM news WHERE status = 'pendiente' ORDER BY id"), planned: this.rows("SELECT * FROM news WHERE status = 'programada' ORDER BY at"), published: this.rows("SELECT * FROM news WHERE status = 'publicada' ORDER BY at DESC LIMIT 30") });
  }
  // Publica las que ya tocan y programa la siguiente.
  async alarm() {
    for (const item of this.rows("SELECT * FROM news WHERE status = 'programada' AND at <= ? ORDER BY at", Date.now())) {
      const text = newsPost(item), { id } = this.row("INSERT INTO posts (account, text, plain, created) VALUES (?, ?, ?, ?) RETURNING id", OFFICIAL, text, plain(text), Date.now());
      this.sql.exec("UPDATE news SET status = 'publicada', post = ?, at = ? WHERE id = ?", id, Date.now(), item.id);
    }
    const next = this.row("SELECT MIN(at) AS at FROM news WHERE status = 'programada'").at;
    if (next) await this.ctx.storage.setAlarm(next);
  }

  // Órdenes del propio servidor: denuncias y borrado de cuenta. No son accesibles desde fuera.
  async internal(order, body) {
    if (order === 'noticias') return this.news(body);
    if (order === 'tanda') return this.batch(body);
    // Página abierta: solo noticias publicadas de la cuenta oficial, nunca lo que escribe la gente.
    if (order === 'noticia') return json({ news: this.row("SELECT n.text, n.source, n.url, n.date, n.kind, n.post FROM news n JOIN posts p ON p.id = n.post WHERE n.post = ? AND n.status = 'publicada' AND p.deleted = 0 AND p.account = ?", Number(body.id) || 0, OFFICIAL) || null });
    // 2 = oculto por bloqueo de la cuenta; así, al desbloquear no se levanta una suspensión del perfil (1).
    if (order === 'cuenta') {
      this.sql.exec('UPDATE profiles SET suspended = ? WHERE account = ? AND suspended = ?', body.on ? 2 : 0, body.account, body.on ? 0 : 2);
      return json({ ok: true });
    }
    if (order === 'olvidar') {
      const { account } = body, me = this.profile(account);
      for (const post of this.rows('SELECT * FROM posts WHERE account = ?', account)) this.removePost(post, true);
      for (const item of this.rows('SELECT post FROM likes WHERE account = ?', account)) this.toggle('likes', 'likes', item.post, account, false);
      for (const item of this.rows('SELECT post FROM reposts WHERE account = ?', account)) this.toggle('reposts', 'reposts', item.post, account, false);
      for (const item of this.rows('SELECT target FROM follows WHERE account = ?', account)) this.setFollow(account, item.target, false);
      for (const item of this.rows('SELECT account FROM follows WHERE target = ?', account)) this.setFollow(item.account, account, false);
      this.sql.exec('DELETE FROM hides WHERE account = ? OR target = ?', account, account);
      this.sql.exec('DELETE FROM activity WHERE account = ? OR actor = ?', account, account);
      this.messages.forget(account);
      if (me?.photo) this.sql.exec('DELETE FROM photos WHERE id = ?', me.photo);
      this.sql.exec('DELETE FROM profiles WHERE account = ?', account);
      return json({ ok: true });
    }
    if (body.kind === 'dm') {
      if (order === 'copia') return this.messages.report(body.id, body.reader);
      if (order === 'resolver') { if (body.remove) this.messages.erase(Number(body.id) || 0); return json({ ok: true, done: 'Mensaje eliminado.' }); }
      return fail('La foto ya no está disponible.', 404);
    }
    if (body.kind === 'profile') {
      const who = order === 'copia' ? this.byHandle(body.id) : this.row('SELECT * FROM profiles WHERE id = ?', String(body.id));
      if (!who) return fail('Ese perfil ya no existe.', order === 'copia' ? 404 : 409);
      if (order === 'copia') return json({ targetId: who.id, content: { title: `${who.name} (@${who.handle})`, detail: who.bio, authorToken: who.account, photos: who.photo ? 1 : 0 } });
      if (order === 'foto') return this.photo(who.photo);
      if (body.remove) this.sql.exec('UPDATE profiles SET suspended = 1 WHERE account = ?', who.account);
      return json({ ok: true, done: 'Perfil suspendido: sus publicaciones ya no se ven.' });
    }
    const post = this.post(body.id);
    if (order === 'copia') {
      const author = post && this.profile(post.account);
      if (!post || post.deleted || !author) return fail('Esa publicación ya no existe.', 404);
      this.sql.exec('UPDATE posts SET reported = 1 WHERE id = ?', post.id);
      return json({ targetId: String(post.id), content: { title: `${author.name} (@${author.handle})`, detail: post.text, authorToken: post.account, photos: JSON.parse(post.photos).length } });
    }
    if (order === 'foto') return this.photo(post?.reported ? JSON.parse(post.photos)[Number(body.n) || 0] : 0);
    if (order === 'resolver') {
      if (!post) return fail('La publicación ya no existe.', 409);
      if (body.remove || post.deleted) this.removePost(post, true);
      this.sql.exec('UPDATE posts SET reported = 0 WHERE id = ?', post.id);
      return json({ ok: true, done: 'Publicación eliminada.' });
    }
    return fail('Orden no válida.', 404);
  }
  photo(id) {
    const photo = this.row('SELECT type, data FROM photos WHERE id = ?', Number(id) || 0);
    return photo ? new Response(photo.data, { headers: { 'Content-Type': photo.type } }) : fail('La foto ya no está disponible.', 404);
  }
}
export const wallRequest = (env, path, init) => env.WALL.get(env.WALL.idFromName('muro')).fetch(new Request(`https://wall${path}`, init));
export const wallOrder = (env, order, body) => wallRequest(env, `/interno/${order}`, { method: 'POST', body: JSON.stringify(body) });
