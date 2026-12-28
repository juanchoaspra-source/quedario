// Muro: «Para ti», «Siguiendo», publicaciones, perfiles, buscar y actividad.
import { compressChatPhoto, linkTags, enablePush, pushEndpoint, pushSupported } from './chat.js?v=app-26';
const $ = selector => document.querySelector(selector);
const LIMIT = 500, WALL_HASH = /^#(?:muro|siguiendo|actividad|mensajes|m=[a-z0-9_]{3,20}|buscar(?:=.*)?|p=\d{1,15}|u=[a-z0-9_]{3,20}(?:&respuestas)?)$/i;
export const isWallRoute = hash => !hash || hash === '#' || WALL_HASH.test(hash);

export function createWall({ esc, notice, onLogin, onConsent, report, createEvent }) {
  const feed = $('#wall-feed'), top = $('#wall-top'), composer = $('#post-dialog'), form = $('#post-form'), profileForm = $('#wall-profile-form');
  const store = new Map(); // Publicaciones en pantalla, para los botones.
  let me = null, unseen = 0, letters = 0, talk = null, loaded = false, turn = 0, more = null, draft = {}, photos = [], afterProfile = null, newPhoto = '', removePhoto = false, person = null;

  async function call(path, method = 'GET', body) {
    let response;
    try { response = await fetch('/api/muro/' + path, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: '{}' }) }); }
    catch { throw new Error('No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.'); }
    const data = await response.json().catch(() => ({}));
    if (data.login) onLogin();
    if (data.consent) onConsent(data);
    if (data.profile === true) openProfile();
    if (!response.ok) throw new Error(data.error || 'No se pudo completar.');
    return data;
  }
  const attempt = async fn => { try { await fn(); } catch (error) { notice(error.message); } };
  const ago = value => { const minutes = Math.floor((Date.now() - value) / 60000); return minutes < 1 ? 'ahora' : minutes < 60 ? `${minutes} min` : minutes < 1440 ? `${Math.floor(minutes / 60)} h` : minutes < 10080 ? `${Math.floor(minutes / 1440)} d` : new Date(value).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(Date.now() - value > 3e10 ? { year: 'numeric' } : {}) }); };
  const avatar = (who, css = '') => who.official ? `<img class="avatar ${css}" src="/icons/icon-192.png" alt="">` : who.photo ? `<img class="avatar ${css}" src="/api/muro/fotos/${who.photo}" alt="" loading="lazy">` : `<span class="avatar ${css}" aria-hidden="true">${esc([...who.name][0]?.toUpperCase() || '?')}</span>`;
  // Primero se neutraliza el texto; después se marcan enlaces, @usuarios y #temas.
  const rich = text => esc(text).split(/(https?:\/\/[^\s<]+)/g).map((part, index) => {
    if (index % 2) { const [, url, rest] = part.match(/^(.*?)((?:[.,;:!?)]|&quot;|&#39;)*)$/); return `<a href="${url}" target="_blank" rel="noopener noreferrer nofollow ugc">${url.replace(/^https?:\/\/(?:www\.)?/, '').slice(0, 45)}${url.length > 55 ? '…' : ''}</a>${rest}`; }
    return linkTags(part);
  }).join('');
  const pictures = post => post.photos?.length ? `<div class="post-photos n${post.photos.length}">${post.photos.map((id, index) => `<button type="button" class="post-photo" data-big="${id}" aria-label="Ampliar foto ${index + 1}"><img src="/api/muro/fotos/${id}" alt="Foto ${index + 1} de ${esc(post.author.name)}" loading="lazy"></button>`).join('')}</div>` : '';
  const eventMark = event => event ? `<a class="post-event" href="#g=${esc(event.groupId)}&e=${esc(event.eventId)}"><span>📅 Quedada en ${esc(event.group)}</span><strong>${esc(event.title)}</strong><span>${esc(new Date(event.date).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))} · ${esc(event.place)}</span><b>${new Date(event.date) > new Date() ? 'Ver y apuntarme →' : 'Ya ha pasado'}</b></a>` : '';
  const head = post => `<div class="post-head"><a href="#u=${esc(post.author.handle)}"><strong>${esc(post.author.name)}</strong>${post.author.official ? ' <b class="official">Oficial</b>' : ''} <span>@${esc(post.author.handle)}</span></a><a class="post-time" href="#p=${post.id}" title="${esc(new Date(post.createdAt).toLocaleString('es-ES'))}">${post.edited ? 'Editado · ' : ''}${ago(post.createdAt)}</a></div>`;
  function card(post, css = '') {
    if (post.gone) return '<article class="post gone"><p>Esta publicación ya no está disponible.</p></article>';
    store.set(post.id, post);
    const quote = post.quote && (post.quote.gone ? '<div class="post-quote"><p class="muted">La publicación citada ya no está disponible.</p></div>' : `<div class="post-quote" data-open="${post.quote.id}">${head(post.quote)}<p>${rich(post.quote.text)}</p>${pictures(post.quote)}${eventMark(post.quote.event)}</div>`);
    const button = (act, icon, count, label, on) => `<button type="button" class="post-act${on ? ' on' : ''}" data-act="${act}" aria-label="${label}${count ? `, ${count}` : ''}"${on === undefined ? '' : ` aria-pressed="${on}"`}><span aria-hidden="true">${icon}</span>${count || ''}</button>`;
    return `<article class="post ${css}" data-post="${post.id}">${post.repostedBy ? `<p class="post-by">🔁 ${esc(post.repostedBy)} ha republicado</p>` : ''}<a class="post-avatar" href="#u=${esc(post.author.handle)}" tabindex="-1" aria-hidden="true">${avatar(post.author)}</a><div class="post-body">${head(post)}${post.replyTo ? `<p class="post-to">En respuesta a <a href="#u=${esc(post.replyTo)}">@${esc(post.replyTo)}</a></p>` : ''}${post.text ? `<p class="post-text">${rich(post.text)}</p>` : ''}${pictures(post)}${eventMark(post.event)}${quote || ''}<div class="post-acts">${button('gusta', post.liked ? '❤️' : '🤍', post.likes, 'Me gusta', post.liked)}${button('responde', '💬', post.replies, 'Responder')}${button('republica', '🔁', post.reposts, 'Republicar o citar', post.reposted)}${button('plan', '📅', 0, 'Crear una quedada con esto')}${post.author.official ? button('comparte', '🔗', 0, 'Compartir la noticia') : ''}${button('menu', '⋯', 0, 'Más opciones')}</div></div></article>`;
  }
  const refresh = post => { for (const element of document.querySelectorAll(`#wall [data-post="${post.id}"]`)) element.outerHTML = card({ ...post, repostedBy: store.get(post.id)?.repostedBy }, element.classList.contains('main') ? 'main' : ''); };
  const empty = text => `<p class="empty">${text}</p>`;
  const personRow = who => `<article class="person"><a href="#u=${esc(who.handle)}">${avatar(who)}<span><strong>${esc(who.name)}</strong><span>@${esc(who.handle)}</span>${who.bio ? `<em>${esc(who.bio)}</em>` : ''}</span></a><button type="button" class="${who.followed ? 'secondary' : ''}" data-follow="${esc(who.handle)}" data-on="${!who.followed}">${who.followed ? 'Siguiendo' : 'Seguir'}</button></article>`;

  // --- Pantallas ---
  const paint = () => {
    $('#wall-badge').textContent = unseen > 99 ? '99+' : unseen; $('#wall-badge').hidden = !unseen;
    $('#wall-dm-badge').textContent = letters > 99 ? '99+' : letters; $('#wall-dm-badge').hidden = !letters;
    $('#wall-me').innerHTML = me ? avatar(me, 'small') : '<span class="avatar small" aria-hidden="true">＋</span>'; $('#wall-me').href = me ? '#u=' + me.handle : '#muro';
    $('#wall-me').setAttribute('aria-label', me ? 'Mi perfil' : 'Crear mi perfil');
    $('#wall-ask').innerHTML = `${me ? avatar(me) : '<span class="avatar" aria-hidden="true">✏️</span>'}<span>${me ? '¿Qué te apetece hacer?' : 'Crea tu perfil para publicar'}</span>`;
  };
  async function loadMe() { const data = await call('yo'); me = data.profile; unseen = data.unseen; letters = data.messages || 0; me && Object.assign(me, { blocked: data.blocked, muted: data.muted }); loaded = true; paint(); }
  async function pages(path, key = 'posts', first) {
    const mine = turn, join = path.includes('?') ? '&' : '?';
    const page = first || await call(path);
    if (mine !== turn) return page;
    more = page.next ? async () => { const next = await call(`${path}${join}desde=${page.next}`); if (mine !== turn) return; append(next[key].filter(post => !store.has(post.id))); page.next = next.next; } : null;
    if (more) { const step = more; more = async () => { await step(); if (!page.next) { more = null; $('#wall-more').hidden = true; } }; }
    $('#wall-more').hidden = !more;
    return page;
  }
  const append = posts => feed.insertAdjacentHTML('beforeend', posts.map(post => card(post)).join(''));
  async function show(hash = '') {
    const mine = ++turn, name = hash.replace(/^#/, ''), [area, value = ''] = [name.split('=')[0], name.slice(name.indexOf('=') + 1)];
    $('#wall').hidden = false; more = null; store.clear(); person = null; talk = null;
    const main = !name || ['muro', 'siguiendo'].includes(name);
    const chosen = name === 'siguiendo' ? 'siguiendo' : 'muro';
    for (const tab of document.querySelectorAll('[data-wall-tab]')) tab.setAttribute('aria-current', main && tab.dataset.wallTab === chosen ? 'page' : area === tab.dataset.wallTab ? 'page' : 'false');
    $('#wall-write').hidden = area === 'm' || area === 'mensajes'; if (area === 'm') $('[data-wall-tab=mensajes]').setAttribute('aria-current', 'page');
    $('#wall-ask').hidden = !main; $('#wall-search').hidden = area !== 'buscar'; $('#wall-more').hidden = true;
    top.innerHTML = main || area === 'buscar' ? '' : '<button type="button" class="secondary wall-back" data-back>← Volver</button>';
    feed.innerHTML = '<p class="muted wall-loading">Cargando…</p>';
    if (area !== 'buscar') scrollTo(0, 0);
    try {
      if (!loaded) await loadMe(); else if (main) loadMe().catch(() => {});
      if (mine !== turn) return;
      if (main) {
        const page = await pages('feed?tipo=' + (chosen === 'siguiendo' ? 'siguiendo' : 'parati'));
        if (mine !== turn) return;
        feed.innerHTML = ''; append(page.posts);
        if (!page.posts.length) feed.innerHTML = empty(chosen === 'siguiendo' ? 'Aquí verás lo que publique la gente a la que sigas. <a href="#buscar">Buscar gente</a>' : 'Todavía no hay nada publicado. ¡Estrena el muro!');
      } else if (area === 'p') {
        const data = await pages('posts/' + value, 'replies');
        if (mine !== turn) return;
        feed.innerHTML = `${data.above.map(post => card(post, 'above')).join('')}${card(data.post, 'main')}<h2 class="wall-title">Respuestas</h2>`;
        append(data.replies);
        if (!data.replies.length) feed.insertAdjacentHTML('beforeend', empty('Todavía no hay respuestas.'));
        if (data.above.length) feed.querySelector('.main')?.scrollIntoView({ block: 'center' });
      } else if (area === 'u') {
        const [handle, answers] = value.split('&'), path = `perfil/${handle}${answers ? '?tipo=respuestas' : ''}`, data = await pages(path);
        if (mine !== turn) return;
        person = data.profile; showPerson(person, !!answers);
        feed.innerHTML = person.blocked ? empty('Has bloqueado este perfil. No veis nada el uno del otro.') : ''; append(data.posts);
        if (!data.posts.length && !person.blocked) feed.innerHTML = empty(answers ? 'Todavía no ha respondido a nadie.' : 'Todavía no ha publicado nada.');
      } else if (area === 'buscar') {
        const words = name.includes('=') ? decodeURIComponent(value) : '', input = $('#wall-search').elements.q;
        if (document.activeElement !== input) input.value = words;
        const data = await pages('buscar?q=' + encodeURIComponent(words)), popular = words ? [] : (await call('sugerir?q=%23')).tags;
        if (mine !== turn) return;
        const people = data.people.length ? `<h2 class="wall-title">${words ? 'Personas' : 'Gente en Quedario'}</h2>${data.people.map(personRow).join('')}` : '';
        // Sin buscar nada, primero lo publicado y después la gente.
        top.innerHTML = popular.length ? `<nav class="wall-tags" aria-label="Etiquetas más usadas">${popular.map(({ tag, count }) => `<a href="#buscar=${encodeURIComponent('#' + tag)}">#${esc(tag)} <span>${count}</span></a>`).join('')}</nav>` : '';
        feed.innerHTML = words ? `${people}${data.posts.length ? '<h2 class="wall-title">Publicaciones</h2>' : ''}` : '';
        append(data.posts);
        if (!words) feed.insertAdjacentHTML('beforeend', people);
        if (!data.people.length && !data.posts.length) feed.innerHTML = empty(words ? 'No hemos encontrado nada con esas palabras.' : 'Todavía no hay nadie más por aquí.');
      } else if (area === 'actividad') {
        const { items } = await call('actividad');
        if (mine !== turn) return;
        unseen = 0; paint(); offerPush();
        const words = { gusta: 'le gusta tu publicación', republica: 'ha republicado tu publicación', sigue: 'ha empezado a seguirte', responde: 'te ha respondido', menciona: 'te ha mencionado', cita: 'ha citado tu publicación' };
        feed.innerHTML = items.length ? items.map(item => `<a class="activity${item.fresh ? ' fresh' : ''}" href="${item.post ? '#p=' + item.post : '#u=' + esc(item.actor.handle)}">${avatar(item.actor)}<span><strong>${esc(item.actor.name)}</strong> ${words[item.kind] || ''} · <small>${ago(item.createdAt)}</small>${item.text ? `<em>${esc(item.text)}</em>` : ''}</span></a>`).join('') : empty('Aquí verás quién te sigue, te responde o te menciona.');
      } else if (area === 'mensajes') {
        const { items } = await call('mensajes');
        if (mine !== turn) return;
        const row = item => `<a class="activity${item.unread ? ' fresh' : ''}" href="#m=${esc(item.person.handle)}">${avatar(item.person)}<span><strong>${esc(item.person.name)}</strong> · <small>${ago(item.createdAt)}</small><em>${item.mine ? 'Tú: ' : ''}${esc(item.text)}</em></span>${item.unread ? `<b class="chat-badge" aria-label="${item.unread} sin leer">${item.unread}</b>` : ''}</a>`;
        const asked = items.filter(item => item.request), open = items.filter(item => !item.request);
        feed.innerHTML = `${asked.length ? `<h2 class="wall-title">Solicitudes</h2>${asked.map(row).join('')}` : ''}${asked.length && open.length ? '<h2 class="wall-title">Conversaciones</h2>' : ''}${open.map(row).join('')}` || empty('Todavía no tienes mensajes. Entra en el perfil de alguien y pulsa «📩 Mensaje». <a href="#buscar">Buscar gente</a>');
        offerPush();
      } else if (area === 'm') await openTalk(value, mine);
    } catch (error) { if (mine === turn) feed.innerHTML = empty(esc(error.message)); }
  }
  // Ofrece los avisos en este dispositivo mientras no estén puestos.
  async function offerPush() {
    const mine = turn;
    if (!pushSupported() || Notification.permission === 'granted' && await pushEndpoint()) return;
    if (mine === turn) top.insertAdjacentHTML('beforeend', '<div class="push-offer"><span>¿Te avisamos en este dispositivo cuando te escriban, te respondan o te sigan?</span><button type="button" data-push>🔔 Activar avisos</button></div>');
  }

  // --- Mensajes privados ---
  async function openTalk(handle, mine) {
    const data = await call('mensajes/' + handle);
    if (mine !== turn) return;
    talk = { handle: data.person.handle, person: data.person, list: new Map(), more: data.more, drawn: '' };
    top.innerHTML = '';
    feed.innerHTML = `<section class="dm"><header class="dm-head"><button type="button" class="secondary" data-back aria-label="Volver">←</button><a href="#u=${esc(handle)}">${avatar(data.person, 'small')}<span><strong>${esc(data.person.name)}</strong><small>@${esc(handle)}</small></span></a><button type="button" class="secondary" data-talk-menu aria-label="Opciones de la conversación">⋯</button></header><div id="dm-list" class="chat-list" role="log" aria-live="polite"></div><div id="dm-note"></div><form id="dm-form" class="chat-form"><textarea name="text" maxlength="1000" rows="1" placeholder="Escribe un mensaje" aria-label="Mensaje"></textarea><button aria-label="Enviar">➤</button></form></section>`;
    $('#dm-form').onsubmit = event => { event.preventDefault(); attempt(sendTalk); };
    $('#dm-form').elements.text.onkeydown = event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && matchMedia('(hover: hover)').matches) { event.preventDefault(); attempt(sendTalk); } };
    drawTalk(data); loadMe().catch(() => {});
  }
  function drawTalk(data, older) {
    const box = $('#dm-list'), end = box.scrollHeight - box.scrollTop - box.clientHeight < 80, height = box.scrollHeight;
    for (const item of data.messages) talk.list.set(item.id, item);
    const items = [...talk.list.values()].sort((a, b) => a.id - b.id), day = value => new Date(value).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    const html = `${talk.more ? '<button type="button" class="secondary chat-older" data-older>Ver anteriores</button>' : ''}${items.map((item, index) => `${index && day(items[index - 1].createdAt) === day(item.createdAt) ? '' : `<div class="chat-day"><span>${day(item.createdAt)}</span></div>`}<div class="msg${item.mine ? ' mine' : ''}${item.deleted ? ' deleted' : ''}"><p>${item.deleted ? 'Mensaje eliminado' : rich(item.text)}</p><footer><time>${new Date(item.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</time>${item.deleted ? '' : `<button type="button" class="more" data-letter="${item.id}" aria-label="Opciones del mensaje">⋯</button>`}</footer></div>`).join('') || '<p class="chat-empty">Saluda y cuéntale qué plan tienes.<br>Si no te sigue, tu primer mensaje le llegará como solicitud.</p>'}`;
    if (html !== talk.drawn) { box.innerHTML = talk.drawn = html; if (older) box.scrollTop = box.scrollHeight - height; else if (end || !height || items.at(-1)?.mine) box.scrollTop = box.scrollHeight; }
    const note = data.request ? `<div class="dm-request"><p><strong>${esc(talk.person.name)}</strong> quiere escribirte. Hasta que aceptes no podrá mandarte más mensajes.</p><div class="actions"><button type="button" data-talk="acepta">Aceptar</button><button type="button" class="secondary" data-talk="borra">Eliminar</button><button type="button" class="secondary danger" data-talk="bloqueo">Bloquear</button></div></div>` : data.closed ? `<p class="dm-request">${esc(data.closed)}</p>` : '';
    if ($('#dm-note').innerHTML !== note) $('#dm-note').innerHTML = note;
    $('#dm-form').hidden = !!data.closed || !!data.request;
  }
  async function readTalk() {
    const mine = turn, data = await call('mensajes/' + talk.handle);
    if (mine === turn && talk) drawTalk(data);
  }
  async function sendTalk() {
    const input = $('#dm-form').elements.text, button = $('#dm-form button'), mine = turn, text = input.value.trim();
    if (!text || button.disabled) return;
    button.disabled = true;
    try { const data = await call('mensajes/' + talk.handle, 'POST', { text }); if (mine !== turn) return; input.value = ''; drawTalk({ messages: [data.message], closed: data.closed }); if (!data.closed) input.focus(); }
    finally { button.disabled = false; }
  }
  const dropTalk = async () => { await call(`mensajes/${talk.handle}/borra`, 'POST'); location.hash = 'mensajes'; };
  function talkClick(button) {
    const { handle, person: who } = talk, item = talk.list.get(Number(button.dataset.letter));
    if (button.dataset.older !== undefined) return attempt(async () => { const mine = turn, data = await call(`mensajes/${handle}?antes=${Math.min(...talk.list.keys())}`); if (mine !== turn) return; talk.more = data.more; drawTalk(data, true); });
    if (item) return menu(item.mine ? 'Tu mensaje' : `Mensaje de @${handle}`, [item.mine ? ['🗑️ Eliminar para los dos', async () => { await call(`mensajes/${handle}/${item.id}`, 'DELETE'); talk.list.set(item.id, { ...item, deleted: true, text: '' }); await readTalk(); }, 'danger'] : ['🚩 Denunciar', () => report('dm', String(item.id)), 'danger']]);
    if (button.dataset.talk === 'acepta') return attempt(async () => { await call(`mensajes/${handle}/acepta`, 'POST'); await readTalk(); loadMe().catch(() => {}); });
    if (button.dataset.talk === 'borra') return attempt(dropTalk);
    if (button.dataset.talk === 'bloqueo') return attempt(() => hide(handle, 'bloqueo', true));
    if (button.dataset.talkMenu !== undefined) menu(`${esc(who.name)}`, [['👤 Ver perfil', () => { location.hash = 'u=' + handle; }], ['🗑️ Eliminar conversación', async () => { if (confirm('¿Eliminar esta conversación? Solo se borra para ti.')) await dropTalk(); }], ['🔇 Silenciar', () => hide(handle, 'silencio', true)], ['🚫 Bloquear', () => hide(handle, 'bloqueo', true), 'danger'], ['🚩 Denunciar perfil', () => report('profile', handle), 'danger']]);
  }
  // Con la conversación abierta se mira a menudo; el resto del tiempo, solo los números de la campana y el sobre.
  setInterval(() => { if (talk && !document.hidden && navigator.onLine) readTalk().catch(() => {}); }, 4000);
  setInterval(() => { if (me && !talk && !document.hidden && navigator.onLine && !$('#wall').hidden) loadMe().catch(() => {}); }, 45000);

  function showPerson(who, answers) {
    top.innerHTML = `<button type="button" class="secondary wall-back" data-back>← Volver</button><section class="wall-person">${avatar(who, 'big')}<div><h1>${esc(who.name)}</h1><p class="muted">@${esc(who.handle)}${who.followsMe ? ' · <span class="badge">Te sigue</span>' : ''}</p></div>${who.bio ? `<p class="wall-bio">${rich(who.bio)}</p>` : ''}<p class="muted">${who.city ? `📍 ${esc(who.city)} · ` : ''}<strong>${who.followers}</strong> ${who.followers === 1 ? 'seguidor' : 'seguidores'} · <strong>${who.following}</strong> siguiendo</p><div class="actions">${who.mine ? '<button type="button" class="secondary" data-edit>Editar perfil</button>' : who.blocked ? `<button type="button" class="secondary" data-hide="bloqueo" data-on="false">Desbloquear</button>` : `<button type="button" class="${who.followed ? 'secondary' : ''}" data-follow="${esc(who.handle)}" data-on="${!who.followed}">${who.followed ? 'Siguiendo' : 'Seguir'}</button>${who.official ? '' : '<button type="button" class="secondary" data-write>📩 Mensaje</button>'}<button type="button" class="secondary" data-person-menu aria-label="Más opciones de ${esc(who.name)}">⋯</button>`}</div></section>${who.blocked ? '' : `<nav class="wall-sub" aria-label="Contenido del perfil"><a href="#u=${esc(who.handle)}" aria-current="${answers ? 'false' : 'page'}">Publicaciones</a><a href="#u=${esc(who.handle)}&respuestas" aria-current="${answers ? 'page' : 'false'}">Respuestas</a></nav>`}`;
  }

  // --- Escribir ---
  const count = () => { const left = LIMIT - form.elements.text.value.trim().length; $('#post-count').textContent = left; $('#post-count').classList.toggle('over', left < 0); $('#post-send').disabled = left < 0; };
  function drawDraft() {
    const about = draft.reply || draft.quote;
    $('#post-title').textContent = draft.edit ? 'Editar publicación' : draft.reply ? 'Responder' : draft.quote ? 'Citar' : 'Nueva publicación';
    $('#post-about').innerHTML = about ? `<div class="post-quote">${head(about)}<p>${rich(about.text)}</p></div>` : draft.event ? eventMark(draft.event) : '';
    $('#post-photos').innerHTML = photos.map((photo, index) => `<span><img src="${esc(photo)}" alt="Foto ${index + 1}"><button type="button" data-drop="${index}" aria-label="Quitar foto ${index + 1}">✕</button></span>`).join('');
    form.elements.text.placeholder = draft.reply ? `Responde a @${draft.reply.author.handle}` : draft.event ? 'Anima a la gente a venir (opcional)' : '¿Qué te apetece hacer?';
    $('#post-send').textContent = draft.edit ? 'Guardar' : 'Publicar'; form.elements.photos.closest('label').hidden = !!draft.edit;
    count();
  }
  async function compose(options = {}) {
    if (!loaded) { try { await loadMe(); } catch (error) { notice(error.message); return; } } // Se puede llegar desde un grupo sin haber abierto el muro.
    if (!me) { openProfile(() => compose(options)); return; }
    draft = options; photos = []; form.reset(); $('#post-status').textContent = ''; form.elements.text.value = draft.edit?.text || ''; $('#post-suggest').hidden = true;
    drawDraft(); if (!composer.open) composer.showModal(); form.elements.text.focus();
  }
  const unsaved = () => photos.length || form.elements.text.value.trim() !== (draft.edit?.text || '');
  $('#post-close').onclick = () => { if (unsaved() && !confirm('¿Descartar lo que has escrito?')) return; composer.close(); };
  composer.addEventListener('cancel', event => { if (unsaved() && !confirm('¿Descartar lo que has escrito?')) event.preventDefault(); });
  form.elements.text.addEventListener('input', () => { count(); clearTimeout(hinting); hinting = setTimeout(hint, 200); });
  // Al escribir @ o # se proponen perfiles y etiquetas.
  let hinting, hints = 0;
  async function hint() {
    const input = form.elements.text, box = $('#post-suggest'), mine = ++hints, word = input.value.slice(0, input.selectionStart).match(/(?:^|[\s(])([@#][\p{L}\d_]{0,40})$/u)?.[1];
    if (!word) { box.hidden = true; return; }
    try {
      const { people = [], tags = [] } = await call('sugerir?q=' + encodeURIComponent(word));
      if (mine !== hints) return;
      box.innerHTML = [...people.map(who => ['@' + who.handle, who.name]), ...tags.map(item => ['#' + item.tag, ''])].map(([value, name]) => `<button type="button" class="secondary" data-put="${esc(value)}">${esc(value)}${name ? ` <span>${esc(name)}</span>` : ''}</button>`).join('');
      box.hidden = !box.innerHTML;
    } catch { box.hidden = true; }
  }
  $('#post-suggest').onclick = event => {
    const value = event.target.closest('[data-put]')?.dataset.put, input = form.elements.text; if (!value) return;
    const at = input.selectionStart, before = input.value.slice(0, at).replace(/[@#][\p{L}\d_]*$/u, value + ' ');
    input.value = before + input.value.slice(at); input.focus(); input.setSelectionRange(before.length, before.length); hints++; $('#post-suggest').hidden = true; count();
  };
  form.elements.photos.onchange = async event => {
    const files = [...event.target.files]; event.target.value = '';
    try {
      if (photos.length + files.length > 4) throw new Error('Puedes poner hasta 4 fotos.');
      $('#post-status').textContent = 'Preparando las fotos…';
      for (const file of files) photos.push(await compressChatPhoto(file, 1280, 400000));
      $('#post-status').textContent = '';
    } catch (error) { $('#post-status').textContent = error.message; }
    drawDraft();
  };
  $('#post-photos').onclick = event => { const button = event.target.closest('[data-drop]'); if (button) { photos.splice(Number(button.dataset.drop), 1); drawDraft(); } };
  form.onsubmit = async event => {
    event.preventDefault();
    $('#post-send').disabled = true; $('#post-status').textContent = draft.edit ? 'Guardando…' : 'Publicando…';
    try {
      if (draft.edit) {
        const { post } = await call('posts/' + draft.edit.id, 'PUT', { text: form.elements.text.value });
        composer.close(); form.reset(); refresh(post); notice('Publicación editada.'); return;
      }
      const { post } = await call('posts', 'POST', { text: form.elements.text.value, photos, ...(draft.reply ? { reply: draft.reply.id } : {}), ...(draft.quote ? { quote: draft.quote.id } : {}), ...(draft.event ? { event: { groupId: draft.event.groupId, eventId: draft.event.eventId } } : {}) });
      composer.close(); form.reset(); photos = [];
      if (draft.reply && location.hash === '#p=' + draft.reply.id) show(location.hash);
      else if (draft.reply) { refresh({ ...store.get(draft.reply.id) || draft.reply, replies: (draft.reply.replies || 0) + 1 }); notice('Respuesta publicada.'); }
      else if (!$('#wall').hidden && (!location.hash || ['#muro', '#siguiendo'].includes(location.hash))) { feed.querySelector('.empty')?.remove(); feed.insertAdjacentHTML('afterbegin', card(post)); scrollTo({ top: 0, behavior: 'smooth' }); }
      else { history.pushState(null, '', '/#p=' + post.id); dispatchEvent(new HashChangeEvent('hashchange')); } // También desde dentro de un grupo, cuya dirección es otra.
    } catch (error) { $('#post-status').textContent = error.message; } finally { count(); }
  };

  // --- Perfil propio ---
  function openProfile(next) {
    afterProfile = typeof next === 'function' ? next : null; newPhoto = ''; removePhoto = false; profileForm.reset(); $('#wall-profile-status').textContent = '';
    for (const key of ['handle', 'name', 'bio', 'city']) profileForm.elements[key].value = me?.[key] || '';
    profileForm.elements.notify.checked = me?.notify !== false; profileForm.elements.dm.checked = me?.dm !== false;
    $('#wall-profile-title').textContent = me ? 'Editar perfil' : 'Crea tu perfil del muro';
    $('#wall-profile-photo').innerHTML = me?.photo ? `${avatar(me, 'big')}<button type="button" class="secondary" id="wall-photo-remove">Quitar foto</button>` : '';
    const hidden = [...(me?.blocked || []).map(who => ({ ...who, word: 'Bloqueado' })), ...(me?.muted || []).map(who => ({ ...who, word: 'Silenciado' }))];
    $('#wall-hidden').innerHTML = hidden.length ? `<h3>Bloqueados y silenciados</h3>${hidden.map(who => `<p>${esc(who.name)} <a href="#u=${esc(who.handle)}">@${esc(who.handle)}</a> · ${who.word}</p>`).join('')}` : '';
    if (!$('#wall-profile-dialog').open) $('#wall-profile-dialog').showModal();
  }
  $('#wall-profile-close').onclick = () => $('#wall-profile-dialog').close();
  $('#wall-hidden').onclick = event => { if (event.target.closest('a')) $('#wall-profile-dialog').close(); };
  $('#wall-profile-photo').onclick = event => { if (event.target.closest('#wall-photo-remove')) { removePhoto = true; newPhoto = ''; $('#wall-profile-photo').innerHTML = ''; } };
  profileForm.elements.photo.onchange = async event => { const file = event.target.files[0]; if (!file) return; try { newPhoto = await compressChatPhoto(file, 320, 90000, true); $('#wall-profile-photo').innerHTML = `<img class="avatar big" src="${esc(newPhoto)}" alt="Tu nueva foto">`; } catch (error) { $('#wall-profile-status').textContent = error.message; } };
  profileForm.onsubmit = async event => {
    event.preventDefault();
    const field = profileForm.elements;
    try {
      await call('yo', 'PUT', { handle: field.handle.value, name: field.name.value, bio: field.bio.value, city: field.city.value, notify: field.notify.checked, dm: field.dm.checked, ...(newPhoto ? { photo: newPhoto } : {}), ...(removePhoto && !newPhoto ? { removePhoto } : {}) });
      await loadMe(); $('#wall-profile-dialog').close();
      if (afterProfile) afterProfile(); else if (person?.mine) { location.hash === '#u=' + me.handle ? show(location.hash) : location.hash = 'u=' + me.handle; } else notice('Perfil guardado.');
    } catch (error) { $('#wall-profile-status').textContent = error.message; }
  };

  // --- Botones ---
  function menu(title, options) {
    const box = $('#wall-menu');
    box.innerHTML = `<p class="muted">${esc(title)}</p>${options.map(([label, , css = ''], index) => `<button type="button" class="secondary ${css}" data-pick="${index}">${label}</button>`).join('')}<button type="button" data-pick="-1">Cerrar</button>`;
    box.onclick = event => { const button = event.target.closest('[data-pick]'); if (!button) { if (event.target === box) box.close(); return; } box.close(); const option = options[button.dataset.pick]; if (option) attempt(option[1]); };
    box.showModal();
  }
  // Las noticias tienen página abierta: se leen sin cuenta y sirven para otras redes.
  function shareNews(post) {
    const url = `${location.origin}/n/${post.id}`, tags = (post.text.match(/(?:#[\p{L}\d_]+ ?)+$/u)?.[0] || '').trim(), line = post.text.split('\n')[0], room = 249 - tags.length, short = [...line].length > room ? [...line].slice(0, room - 1).join('').replace(/\s+\S*$/, '') + '…' : line, text = tags ? line + '\n' + tags : line, to = address => () => { reading = true; open(address, '_blank', 'noopener'); };
    menu('Compartir la noticia', [['🔗 Copiar enlace', async () => { await navigator.clipboard.writeText(url); notice('Enlace copiado.'); }],
      ['🧵 Publicar en Threads', to(`https://www.threads.com/intent/post?text=${encodeURIComponent(text.replace(/^[^\p{L}\p{N}«¿¡]+/u, ''))}&url=${encodeURIComponent(url)}`)], // Threads estropea el emoji inicial.
      ['🐦 Publicar en X (Twitter)', to(`https://x.com/intent/post?text=${encodeURIComponent(tags ? short + '\n' + tags : short)}&url=${encodeURIComponent(url)}`)],
      ['💬 Enviar por WhatsApp', to(`https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`)]]);
  }
  async function share(post) {
    if (post.author.official) return shareNews(post);
    const url = `${location.origin}/#p=${post.id}`;
    reading = true;
    if (navigator.share) { try { await navigator.share({ title: 'Quedario', text: `${post.author.name} en Quedario`, url }); } catch { /* Compartir cancelado. */ } return; }
    await navigator.clipboard.writeText(url); notice('Enlace copiado.');
  }
  // Si aún no hay perfil, se crea y se sigue con lo que se quería hacer.
  const need = fn => { if (me) return fn(); openProfile(() => attempt(fn)); };
  const toggle = (post, act) => need(async () => { const key = act === 'gusta' ? 'liked' : 'reposted'; refresh((await call(`posts/${post.id}/${act}`, 'POST', { on: !post[key] })).post); });
  const hide = (handle, kind, on) => need(async () => { if (on && kind === 'bloqueo' && !confirm(`¿Bloquear a @${handle}? No veréis nada el uno del otro en el muro, no podréis escribiros y dejaréis de seguiros.`)) return; await call(`perfil/${handle}/${kind}`, 'POST', { on }); await loadMe(); notice(on ? (kind === 'bloqueo' ? 'Perfil bloqueado.' : 'Perfil silenciado: no verás sus publicaciones en el muro.') : 'Hecho.'); if (on && kind === 'bloqueo' && talk) location.hash = 'mensajes'; else show(location.hash); });
  async function follow(button) { need(async () => { const on = button.dataset.on === 'true'; await call(`perfil/${button.dataset.follow}/sigue`, 'POST', { on }); if (person?.handle === button.dataset.follow) { person.followed = on; person.followers += on ? 1 : -1; showPerson(person, location.hash.endsWith('&respuestas')); return; } button.dataset.on = !on; button.textContent = on ? 'Siguiendo' : 'Seguir'; button.classList.toggle('secondary', on); }); }
  $('#wall').addEventListener('click', event => {
    const target = event.target, post = store.get(Number(target.closest('[data-post]')?.dataset.post)), button = target.closest('button');
    if (target.closest('[data-back]')) { if (history.length > 1) history.back(); else location.hash = 'muro'; return; }
    if (target.closest('[data-edit]')) return openProfile();
    if (button?.dataset.write !== undefined) return need(() => { location.hash = 'm=' + person.handle; });
    if (button?.dataset.push !== undefined) return attempt(async () => { await enablePush(); button.parentElement.remove(); notice('Avisos activados en este dispositivo.'); });
    if (talk && button && target.closest('.dm')) return button.closest('form') ? undefined : talkClick(button);
    if (button?.dataset.follow) return attempt(() => follow(button));
    if (button?.dataset.hide) return attempt(() => hide(person.handle, button.dataset.hide, button.dataset.on === 'true'));
    if (button?.dataset.personMenu !== undefined) return menu(`@${person.handle}`, [person.muted ? ['Dejar de silenciar', () => hide(person.handle, 'silencio', false)] : ['🔇 Silenciar', () => hide(person.handle, 'silencio', true)], ['🚫 Bloquear', () => hide(person.handle, 'bloqueo', true), 'danger'], ['🚩 Denunciar perfil', () => report('profile', person.handle), 'danger']]);
    if (button?.dataset.big) { $('#chat-photo-big').src = '/api/muro/fotos/' + button.dataset.big; $('#chat-photo-dialog').showModal(); return; }
    if (button?.dataset.act && post) {
      const act = button.dataset.act;
      if (act === 'gusta') attempt(() => toggle(post, 'gusta'));
      if (act === 'responde') compose({ reply: post });
      if (act === 'republica') menu('Compartir con tus seguidores', [[post.reposted ? '🔁 Quitar republicación' : '🔁 Republicar', () => toggle(post, 'republica')], ['✍️ Citar', () => compose({ quote: post })]]);
      if (act === 'plan') createEvent(post.text);
      if (act === 'comparte') shareNews(post);
      if (act === 'menu') menu(`Publicación de @${post.author.handle}`, [['🔗 Compartir enlace', () => share(post)], ...(post.mine ? [['✏️ Editar', () => compose({ edit: post })], ['🗑️ Eliminar', async () => { if (!confirm('¿Eliminar esta publicación?')) return; await call('posts/' + post.id, 'DELETE'); if (location.hash === '#p=' + post.id) location.hash = 'muro'; else for (const element of document.querySelectorAll(`#wall [data-post="${post.id}"]`)) element.remove(); notice('Publicación eliminada.'); }, 'danger']] : [['🔇 Silenciar a @' + esc(post.author.handle), () => hide(post.author.handle, 'silencio', true)], ['🚫 Bloquear a @' + esc(post.author.handle), () => hide(post.author.handle, 'bloqueo', true), 'danger'], ['🚩 Denunciar', () => report('post', String(post.id)), 'danger']])]);
      return;
    }
    if (target.closest('a, button')) { if (target.closest('#wall-me') && !me) { event.preventDefault(); openProfile(); } return; }
    // Tocar el cuerpo abre el hilo, salvo si se está seleccionando texto.
    const open = target.closest('[data-open]')?.dataset.open || post?.id;
    if (open && !String(getSelection()) && location.hash !== '#p=' + open) location.hash = 'p=' + open;
  });
  $('#wall-ask').onclick = () => compose(); $('#wall-write').onclick = () => compose();
  $('#wall-more').onclick = async event => { event.target.disabled = true; await attempt(() => more?.()); event.target.disabled = false; };
  // Carga más al acercarse al final.
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => { if (entries[0].isIntersecting && more && !$('#wall-more').disabled) $('#wall-more').click(); }, { rootMargin: '500px' }).observe($('#wall-more'));
  let typing;
  const search = () => { const words = $('#wall-search').elements.q.value.trim(); history.replaceState(null, '', words ? '/#buscar=' + encodeURIComponent(words) : '/#buscar'); show(location.hash); };
  $('#wall-search').onsubmit = event => { event.preventDefault(); clearTimeout(typing); search(); };
  $('#wall-search').elements.q.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(search, 450); });
  // Tocar la pestaña en la que ya se está vuelve a cargarla.
  document.addEventListener('click', event => { const link = event.target.closest('[data-wall-tab], #main-wall'); if (link && link.getAttribute('href') === (location.hash || '#muro')) { event.preventDefault(); show(location.hash); } });

  // Volver a Quedario es ver el muro al día, desde arriba. Si solo se salió un momento a leer un enlace o a compartir, se conserva el sitio.
  let leftAt = 0, reading = false;
  document.addEventListener('click', event => { if (event.target.closest('#wall a[target="_blank"]')) reading = true; });
  const comeBack = () => {
    const away = leftAt && Date.now() - leftAt, keep = reading && away < 5 * 60000;
    leftAt = 0; reading = false;
    if (!away || keep || !navigator.onLine || $('#wall').hidden || !['', '#muro', '#siguiendo'].includes(location.hash) || document.querySelector('dialog[open]')) return;
    show(location.hash);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leftAt = Date.now(); else comeBack(); });
  addEventListener('pageshow', event => { if (event.persisted) comeBack(); });

  return { show, compose, hide() { turn++; talk = null; $('#wall').hidden = true; }, forget() { me = null; loaded = false; unseen = 0; letters = 0; talk = null; store.clear(); feed.innerHTML = ''; top.innerHTML = ''; }, sendReport: body => call('report', 'POST', body) };
}
