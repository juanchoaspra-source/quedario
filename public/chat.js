// Chat del grupo: mensajes al momento, fotos, respuestas, reacciones, menciones y avisos.
const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const $ = selector => document.querySelector(selector);

export async function compressChatPhoto(file, side = 1280, limit = 700000, square = false) {
  if (!file?.type.startsWith('image/')) throw new Error('Selecciona una imagen.');
  const source = await createImageBitmap(file);
  // En las fotos de perfil se recorta el centro para que queden cuadradas.
  const width = square ? Math.min(source.width, source.height) : source.width, height = square ? width : source.height;
  let scale = Math.min(1, side / Math.max(width, height));
  for (let attempt = 0; attempt < 5; attempt++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d'); context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, (source.width - width) / 2, (source.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
    // Safari no sabe crear WebP: en ese caso se usa JPEG.
    let image = canvas.toDataURL('image/webp', .78);
    if (!image.startsWith('data:image/webp')) image = canvas.toDataURL('image/jpeg', .8);
    if (image.length <= limit) return image;
    scale *= .75;
  }
  throw new Error('No se pudo reducir esa foto. Prueba con otra.');
}

// Avisos en este dispositivo (Web Push).
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const currentSubscription = async () => pushSupported() ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null;
const post = async body => {
  const response = await fetch('/api/avisos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'No se han podido activar los avisos.');
};
export async function enablePush() {
  if (!pushSupported()) throw new Error('Este navegador no admite avisos. En iPhone, añade antes Quedario a la pantalla de inicio.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('No has permitido los avisos. Puedes activarlos en los ajustes del navegador o de la app.');
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const { key } = await (await fetch('/api/avisos')).json();
    const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  }
  await post({ subscription: subscription.toJSON() });
}
// Si en este dispositivo ya había avisos, pasan a la cuenta que acaba de entrar.
export async function syncPush() { try { const subscription = await currentSubscription(); if (subscription && Notification.permission === 'granted') await post({ subscription: subscription.toJSON() }); } catch { /* Se reintentará al volver a entrar. */ } }
export async function pushEndpoint() { try { return (await currentSubscription())?.endpoint || ''; } catch { return ''; } }

// Enlaces de @usuarios y #etiquetas del muro. Recibe texto ya neutralizado, sin direcciones web.
export const linkTags = html => html.replace(/(^|[^\w@&#])@([a-z0-9_]{3,20})/gi, (all, before, handle) => `${before}<a href="/#u=${handle.toLowerCase()}">@${handle}</a>`).replace(/(^|[\s(])#([\p{L}\d_]{2,40})/gu, (all, before, tag) => `${before}<a href="/#buscar=${encodeURIComponent('#' + tag)}">#${tag}</a>`);
export function createChat({ api, esc, getGroup, getId, getAccount, notice, openEvent, createEvent, report, reloadGroup }) {
  const list = $('#chat-list'), form = $('#chat-form'), input = form.elements.text, status = $('#chat-status');
  let stuck = true, messages = new Map(), open = false, socket = null, opening = 0, retry = 0, timer = 0, readTimer = 0, more = false, replyTo = null, editing = null, photo = '', canPost = true, sending = false, chatId = '';
  const say = text => { status.textContent = text || ''; };
  const ids = () => [...messages.keys()].sort((a, b) => a - b);
  const last = () => Math.max(0, ...messages.keys());
  const atBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  const toBottom = () => { stuck = true; list.scrollTop = list.scrollHeight; $('#chat-new').hidden = true; };
  const day = value => new Date(value).toDateString();
  const dayName = value => { const date = new Date(value), today = new Date(), yesterday = new Date(Date.now() - 86400000); return day(date) === day(today) ? 'Hoy' : day(date) === day(yesterday) ? 'Ayer' : date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); };
  const time = value => new Date(value).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  function rich(text) {
    const names = (getGroup()?.members || []).map(member => member.name).filter(Boolean).sort((a, b) => b.length - a.length).map(name => esc('@' + name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // Primero se neutraliza el texto; después se marcan enlaces y menciones.
    return esc(text).split(/(https?:\/\/[^\s<]+)/g).map((part, index) => index % 2 ? link(part) : part.split(names.length ? new RegExp(`(${names.join('|')})`, 'g') : /($^)/).map((piece, at) => at % 2 ? `<strong class="mention">${piece}</strong>` : linkTags(piece || '')).join('')).join('');
  }
  function link(part) { const [, url, rest] = part.match(/^(.*?)((?:[.,;:!?)]|&quot;|&#39;)*)$/); return `<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${url}</a>${rest}`; }
  function markup(message) {
    const css = `msg${message.mine ? ' mine' : ''}${message.mentionsMe ? ' to-me' : ''}`;
    if (message.deleted) return `<article class="${css} deleted" data-id="${message.id}"><p>🚫 Mensaje eliminado</p></article>`;
    if (message.kind === 'quedada') return `<article class="msg plan" data-id="${message.id}"><p>📅 <strong>${esc(message.name)}</strong> propone una quedada:<br><strong>${esc(message.text)}</strong></p><button type="button" class="secondary" data-event-link="${esc(message.eventId || '')}">Ver y apuntarme</button><time>${time(message.createdAt)}</time></article>`;
    const reactions = Object.entries(message.reactions || {}).map(([emoji, item]) => `<button type="button" class="reaction${item.mine ? ' on' : ''}" data-react="${emoji}" aria-label="${emoji} ${item.count}${item.mine ? ', también tú' : ''}">${emoji} ${item.count}</button>`).join('');
    return `<article class="${css}" data-id="${message.id}">${message.mine ? '' : `<strong class="who">${esc(message.name)}</strong>`}${message.reply ? `<button type="button" class="quote" data-go="${message.reply.id}"><strong>${esc(message.reply.name)}</strong><span>${esc(message.reply.text)}</span></button>` : ''}${message.photo ? `<img class="chat-photo" src="/api/groups/${getId()}/chat/photos/${message.photo}" alt="Foto de ${esc(message.name)}" loading="lazy">` : ''}${message.text ? `<p>${rich(message.text)}</p>` : ''}<footer><time>${message.edited ? 'Editado · ' : ''}${time(message.createdAt)}</time><button type="button" class="more" data-menu aria-label="Opciones del mensaje de ${esc(message.name)}">⋯</button></footer>${reactions ? `<div class="reactions">${reactions}</div>` : ''}</article>`;
  }
  const separator = value => `<p class="chat-day" data-day="${day(value)}"><span>${esc(dayName(value))}</span></p>`;
  function renderAll() {
    let previous = '';
    list.innerHTML = `${more ? '<button type="button" class="secondary chat-older" id="chat-older">Ver mensajes anteriores</button>' : ''}${ids().map(id => { const message = messages.get(id), label = day(message.createdAt), head = label === previous ? '' : separator(message.createdAt); previous = label; return head + markup(message); }).join('')}` || '';
    if (!messages.size) list.innerHTML = '<p class="chat-empty">Todavía no hay mensajes. ¡Saluda y rompe el hielo! 👋</p>';
  }
  function upsert(message, stick) {
    const known = messages.has(message.id), top = last();
    if (!known && messages.size && message.id < ids()[0]) return; // Cambio en un mensaje antiguo que no está cargado.
    messages.set(message.id, message);
    const element = known && list.querySelector(`[data-id="${message.id}"]`);
    if (element) { element.outerHTML = markup(message); return; }
    if (message.id < top || messages.size === 1) return renderAll();
    const wasBottom = atBottom();
    if (day(messages.get(top)?.createdAt) !== day(message.createdAt)) list.insertAdjacentHTML('beforeend', separator(message.createdAt));
    list.insertAdjacentHTML('beforeend', markup(message));
    if (stick || message.mine || wasBottom) toBottom(); else $('#chat-new').hidden = false;
    markRead();
  }
  function markRead() {
    if (!open || document.hidden) return;
    clearTimeout(readTimer);
    readTimer = setTimeout(() => { if (open && messages.size) api('/chat/read', 'POST', { last: last() }).catch(() => {}); }, 1200);
  }
  async function load() {
    const page = await api('/chat/messages');
    const first = page.messages[0]?.id;
    // Si mientras tanto han pasado muchos mensajes, se empieza desde los últimos para no dejar huecos.
    if (!messages.size || (page.more && first > last())) { messages = new Map(); more = page.more; }
    const fresh = !list.querySelector('[data-id]'), stick = fresh || atBottom(), position = list.scrollTop;
    for (const message of page.messages) messages.set(message.id, message);
    canPost = page.canPost; $('#chat-notify').value = page.notify;
    form.hidden = !canPost; $('#chat-closed').hidden = canPost;
    renderAll(); if (stick) toBottom(); else list.scrollTop = position;
    markRead();
  }
  // Conexión en directo. Se corta al dejar el chat, para que entonces sí lleguen los avisos.
  function connect() {
    clearTimeout(timer);
    if (!open || document.hidden || socket) return;
    const turn = ++opening, mine = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/groups/${getId()}/chat/ws`);
    socket = mine;
    const beat = setInterval(() => { if (mine.readyState === 1) mine.send('ping'); }, 40000);
    mine.onopen = () => { retry = 0; say(''); load().catch(error => say(error.message)); };
    mine.onmessage = event => { if (event.data === 'pong') return; const data = JSON.parse(event.data); if (data.type === 'message') upsert(data.message); if (data.type === 'fuera') { hide(); reloadGroup(); } };
    mine.onclose = () => {
      clearInterval(beat);
      if (turn !== opening) return;
      socket = null;
      if (!open || document.hidden) return;
      say('Sin conexión. Reconectando…');
      timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++));
    };
  }
  function disconnect() { clearTimeout(timer); opening++; const old = socket; socket = null; old?.close(); }
  function clearDraft() { replyTo = null; editing = null; photo = ''; input.value = ''; form.elements.photo.value = ''; renderDraft(); suggest(); grow(); }
  function renderDraft() {
    const reply = replyTo && messages.get(replyTo);
    $('#chat-draft').hidden = !reply && !photo && !editing;
    $('#chat-draft').innerHTML = `${editing ? '<p class="quote"><strong>Editas tu mensaje</strong><span>Los cambios los verá todo el grupo.</span></p>' : ''}${reply ? `<p class="quote"><strong>Respondes a ${esc(reply.name)}</strong><span>${esc(reply.text || '📷 Foto')}</span></p>` : ''}${photo ? `<img src="${esc(photo)}" alt="Foto que vas a enviar">` : ''}<button type="button" class="secondary" id="chat-draft-clear">Quitar</button>`;
  }
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight + 2, 140) + 'px'; };
  // Menciones: al escribir @ se proponen los miembros del grupo.
  function suggest() {
    const box = $('#chat-mentions'), before = input.value.slice(0, input.selectionStart), match = before.match(/(?:^|\s)@([^\s@]{0,30})$/);
    const plain = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const found = match ? (getGroup()?.members || []).filter(member => !member.mine && member.name && plain(member.name).split(/\s+/).some(word => word.startsWith(plain(match[1])))).slice(0, 6) : [];
    box.hidden = !found.length;
    box.innerHTML = found.map(member => `<button type="button" class="secondary" data-mention="${esc(member.name)}">@${esc(member.name)}</button>`).join('');
  }
  async function send() {
    const text = input.value.trim();
    if (sending || (!text && !photo && !messages.get(editing)?.photo)) return;
    sending = true; $('#chat-send').disabled = true;
    const mentions = (getGroup()?.members || []).filter(member => member.name && text.includes('@' + member.name)).map(member => member.id);
    try {
      const { message } = editing ? await api('/chat/messages/' + editing, 'PUT', { text, mentions }) : await api('/chat/messages', 'POST', { text, mentions, ...(replyTo ? { reply: replyTo } : {}), ...(photo ? { photo } : {}) });
      clearDraft(); say(''); upsert(message, true);
    } catch (error) { say(error.message); } finally { sending = false; $('#chat-send').disabled = false; input.focus(); }
  }
  form.onsubmit = event => { event.preventDefault(); send(); };
  input.addEventListener('input', () => { grow(); suggest(); });
  // En ordenador, Intro envía y Mayús+Intro cambia de línea. En el móvil, Intro cambia de línea y se envía con el botón.
  input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && matchMedia('(pointer: fine)').matches) { event.preventDefault(); send(); } });
  form.elements.photo.onchange = async event => { const file = event.target.files[0]; if (!file) return; if (editing) { event.target.value = ''; say('Al editar solo se puede cambiar el texto.'); return; } try { say('Preparando la foto…'); photo = await compressChatPhoto(file); say(''); } catch (error) { photo = ''; say(error.message); } renderDraft(); };
  $('#chat-draft').onclick = event => { if (event.target.closest('#chat-draft-clear')) { if (editing) return clearDraft(); replyTo = null; photo = ''; form.elements.photo.value = ''; renderDraft(); } };
  $('#chat-mentions').onclick = event => {
    const button = event.target.closest('[data-mention]'); if (!button) return;
    const at = input.selectionStart, before = input.value.slice(0, at).replace(/@[^\s@]*$/, `@${button.dataset.mention} `);
    input.value = before + input.value.slice(at); input.focus(); input.setSelectionRange(before.length, before.length); suggest();
  };
  $('#chat-new').onclick = toBottom;
  list.addEventListener('scroll', () => { stuck = atBottom(); if (stuck) $('#chat-new').hidden = true; }, { passive: true });
  // Una foto que termina de cargar empuja el contenido: si se estaba al final, se sigue al final.
  list.addEventListener('load', () => { if (stuck) toBottom(); }, true);
  const react = async (id, emoji) => { try { upsert((await api('/chat/reactions', 'POST', { message: id, emoji: messages.get(id)?.reactions?.[emoji]?.mine ? '' : emoji })).message); } catch (error) { say(error.message); } };
  list.onclick = async event => {
    const button = event.target.closest('button'), id = Number(event.target.closest('[data-id]')?.dataset.id);
    if (event.target.matches('.chat-photo')) { $('#chat-photo-big').src = event.target.src; $('#chat-photo-dialog').showModal(); return; }
    if (!button) return;
    if (button.id === 'chat-older') {
      button.disabled = true;
      try { const page = await api('/chat/messages?before=' + ids()[0]), height = list.scrollHeight; for (const message of page.messages) messages.set(message.id, message); more = page.more; renderAll(); list.scrollTop = list.scrollHeight - height; } catch (error) { button.disabled = false; say(error.message); }
    } else if (button.dataset.eventLink !== undefined) openEvent(button.dataset.eventLink);
    else if (button.dataset.react) react(id, button.dataset.react);
    else if (button.dataset.go) { const target = list.querySelector(`[data-id="${button.dataset.go}"]`); if (target) { target.scrollIntoView({ block: 'center', behavior: 'smooth' }); target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 1500); } else say('Ese mensaje es más antiguo. Pulsa «Ver mensajes anteriores».'); }
    else if (button.dataset.menu !== undefined) showMenu(id);
  };
  function showMenu(id) {
    const message = messages.get(id), menu = $('#chat-menu'); if (!message) return;
    menu.innerHTML = `${canPost ? `<div class="menu-reactions">${REACTIONS.map(emoji => `<button type="button" class="secondary" data-do="react" data-emoji="${emoji}" aria-label="Reaccionar con ${emoji}">${emoji}</button>`).join('')}</div><button type="button" class="secondary" data-do="reply">↩️ Responder</button><button type="button" class="secondary" data-do="plan">📅 Crear una quedada con esto</button>` : ''}${message.text ? '<button type="button" class="secondary" data-do="copy">📋 Copiar texto</button>' : ''}${message.mine && canPost ? '<button type="button" class="secondary" data-do="edit">✏️ Editar</button>' : ''}${message.mine || getGroup()?.owner ? '<button type="button" class="secondary danger" data-do="delete">🗑️ Eliminar para todos</button>' : ''}${message.mine ? '' : '<button type="button" class="secondary danger" data-do="report">🚩 Denunciar</button>'}<button type="button" data-do="close">Cerrar</button>`;
    menu.onclick = async event => {
      const button = event.target.closest('[data-do]');
      if (!button) { if (event.target === menu) menu.close(); return; }
      menu.close();
      const task = button.dataset.do;
      if (task === 'react') react(id, button.dataset.emoji);
      if (task === 'edit') { clearDraft(); editing = id; input.value = message.text || ''; renderDraft(); grow(); input.focus(); }
      if (task === 'reply') { if (editing) clearDraft(); replyTo = id; renderDraft(); input.focus(); }
      if (task === 'plan') createEvent(message.text || '');
      if (task === 'copy') navigator.clipboard.writeText(message.text).then(() => say('Texto copiado.'), () => say('No se ha podido copiar.'));
      if (task === 'report') report('message', String(id));
      if (task === 'delete' && confirm('¿Eliminar este mensaje para todos?')) { try { await api('/chat/messages/' + id, 'DELETE'); upsert({ ...message, deleted: true }); } catch (error) { say(error.message); } }
    };
    menu.showModal();
  }
  $('#chat-photo-dialog').onclick = () => $('#chat-photo-dialog').close();
  $('#chat-notify').onchange = async event => { try { await api('/chat/notify', 'POST', { notify: event.target.value }); say({ todo: 'Te avisaremos de todos los mensajes.', menciones: 'Te avisaremos solo cuando te mencionen o te respondan.', nada: 'Grupo silenciado.' }[event.target.value]); } catch (error) { say(error.message); } };
  const showPushButton = async () => { $('#chat-push').hidden = !pushSupported() || (Notification.permission === 'granted' && !!await currentSubscription()); };
  $('#chat-push').onclick = async () => { try { say('Activando los avisos…'); await enablePush(); say('Avisos activados en este dispositivo.'); } catch (error) { say(error.message); } showPushButton(); };
  $('#chat-join').onclick = async () => { try { await api('/requests', 'POST', { name: getAccount().name.slice(0, 60) }); await reloadGroup(); show(); } catch (error) { notice(error.message); } };
  document.addEventListener('visibilitychange', () => { if (!open) return; if (document.hidden) disconnect(); else { connect(); markRead(); } });

  function show() {
    const group = getGroup(); if (!group) return;
    if (chatId !== getId()) { messages = new Map(); list.innerHTML = '<p class="chat-empty">Cargando el chat…</p>'; clearDraft(); chatId = getId(); }
    const member = group.member || group.owner;
    $('#chat-guest').hidden = !!member; $('#chat-box').hidden = !member;
    say(''); $('#chat-badge').hidden = true;
    open = !!member;
    if (open) { showPushButton(); disconnect(); connect(); requestAnimationFrame(toBottom); }
  }
  function hide() { open = false; disconnect(); clearTimeout(readTimer); }
  async function badge() {
    const group = getGroup(), id = getId();
    $('#chat-badge').hidden = true;
    if (open || !group || !(group.member || group.owner)) return;
    try { const { unread } = await api('/chat/unread'); if (id !== getId() || open) return; $('#chat-badge').textContent = unread > 99 ? '99+' : unread; $('#chat-badge').hidden = !unread; } catch { /* El contador no es imprescindible. */ }
  }
  return { show, hide, badge, reset() { hide(); chatId = ''; messages = new Map(); list.innerHTML = ''; } };
}
