import { createChat, syncPush, pushEndpoint, linkTags } from './chat.js?v=app-26';
import { createWall, isWallRoute } from './wall.js?v=app-26';
import { birthPicker } from './fecha.js?v=app-26';
const $ = selector => document.querySelector(selector);
const categories = { cena: ['Cena','M4 3v7m4-7v7M6 3v18M3 10h6M17 3v18m0-18c-5 5-5 10 0 10'], comida: ['Comida','M3 12a9 9 0 0 1 18 0M2 16h20M12 3v2M5 20h14'], cafe: ['Café','M4 8h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM16 9h2a3 3 0 0 1 0 6h-2M7 2v3m5-3v3'], concierto: ['Concierto','M9 18V5l11-2v13M9 8l11-2M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3M20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3'], ruta: ['Ruta','m2 20 7-14 5 9 3-5 5 10ZM14 4h5m-3-3v6'], motos: ['Club de motos','M8 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0M5 17l5-7h5l4 7M8 17h6l3-5M14 6h3l2 5M8 10H5'], fiestas: ['Fiestas','m3 21 5-14 9 9ZM10 3v2m7-2-2 4m6 2-4 2M5 14l5 5'], teatro: ['Teatro','M3 4l8 2v6c0 4-4 6-4 6s-4-2-4-6ZM13 7l8-3v8c0 4-4 6-4 6M5 9h1m2 1h1M5 13q2 2 4 0m6-3h1m2-1h1m-4 5q2-2 4 0'], cine: ['Cine','M3 8h18v13H3ZM3 8V3h18v5M7 3l-3 5m9-5-3 5m9-5-3 5m-6 4 5 3-5 3Z'], viaje: ['Viaje','m3 10 7 2 6-8c2-2 4-1 3 1l-5 9 5 4-2 2-6-3-4 4-2-1 2-6-5-2Z'], otro: ['Otro plan','m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z'] };
const categoryEmoji = {cena:'🍽️',comida:'🥗',cafe:'☕',concierto:'🎵',ruta:'🥾',motos:'🏍️',fiestas:'🎉',teatro:'🎭',cine:'🎬',viaje:'✈️',otro:'⭐'};
categories.padel = ['Pádel','M5 3h8a5 5 0 0 1 0 10H9l-5 8V3ZM11 8h.01'];
categories.correr = ['Correr','M13 5a2 2 0 1 0 0 .01M9 22l2-6 2 2v4m-1-6 3-5 4 2m-8-2 3 1 2-3'];
categories.futbol = ['Fútbol','M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0 3 4-3 3-3-3 3-4Zm-3 7 3 3 3-3m-6 0-3 2m9-2 3 2m-9 1-1 4m4-4v4m-3 0 3 2 3-2'];
categories.gimnasio = ['Gimnasio','M3 9v6m3-9v12m3-9v6h6V9m3-3v12m3-9v6'];
categories.bici = ['Bici','M7 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M23 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M7 18l5-9h4l3 9M10 12h6M14 5h3'];
categories.senderismo = ['Senderismo','m3 21 6-14 4 7 3-5 5 12ZM12 3h5m-3-2v5'];
categories.yoga = ['Yoga','M12 5a2 2 0 1 0 0 .01M5 21c2-5 4-7 7-7s5 2 7 7M7 12l5 2 5-2m-10 0 2-4m8 4-2-4'];
categories.juegos = ['Juegos de mesa','M4 4h16v16H4ZM8 4v16m8-16v16M4 8h16m-16 8h16'];
categories.compras = ['Compras y mercadillo','M5 8h14l-1 12H6L5 8Zm3 0a4 4 0 0 1 8 0'];
categories.museo = ['Exposición y museo','M3 10h18M5 10V8l7-4 7 4v2M6 20h12M8 10v8m4-8v8m4-8v8'];
categories.baile = ['Baile','M13 5a2 2 0 1 0 0 .01M9 21l2-6 3 2 2 4m-3-6 3-5 4 2m-8-2 3 1 2-3'];
categories.brunch = ['Brunch','M4 7h12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM16 8h2a3 3 0 0 1 0 6h-2M7 2v3m5-3v3'];
categories.cerveza = ['Cerveza','M6 7h9v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2ZM15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M6 7a3 3 0 0 1 4-3 3 3 0 0 1 5 3M9 11v6m3-6v6'];
categories.vermut = ['Vermut','M5 4h14l-7 8ZM12 12v8M8 21h8M15 2l-2 4'];
categories.playa = ['Playa y piscina','M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 22c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 3a3 3 0 1 0 0 .01'];
categoryEmoji.padel = '🎾';
categoryEmoji.correr = '🏃';
Object.assign(categoryEmoji,{futbol:'⚽',gimnasio:'🏋️',bici:'🚲',senderismo:'🥾',yoga:'🧘',juegos:'🎲',compras:'🛍️',museo:'🏛️',baile:'💃',brunch:'🥞',playa:'🏖️',cerveza:'🍺',vermut:'🍸'});
const categoryGroups = {
  deporte: {label:'Deporte', categories:['padel','correr','futbol','gimnasio','bici','yoga']},
  salir: {label:'Comer y salir', categories:['cafe','cerveza','vermut','comida','cena','brunch','fiestas','baile']},
  cultura: {label:'Cultura', categories:['cine','teatro','concierto','museo','juegos']},
  aireLibre: {label:'Aire libre', categories:['ruta','senderismo','motos','playa']},
  escapadas: {label:'Escapadas', categories:['viaje']},
  otros: {label:'Otros planes', categories:['compras','otro']}
};
const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${categories[key][1]}"/></svg>`;
const esc = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
let pendingRequests = {}, token, saved = {}, legacySaved = {}, group, id, filter = 'all', joining, editingId, dashboardMap, focusedEventId, dashboardData, dashboardChart = 'activities';

try {
  token = localStorage.getItem('quedario.identity') || crypto.randomUUID();
  localStorage.setItem('quedario.identity', token);
  // Grupos guardados antes del registro obligatorio: se traspasan a la cuenta la primera vez que se entra.
  legacySaved = JSON.parse(localStorage.getItem('quedario.groups') || '{}');
} catch {
  $('#notice').textContent = 'Activa el almacenamiento de este navegador para usar Quedario.';
  throw new Error('Storage unavailable');
}

function notice(message) {
  $('#notice').textContent = message;
  for (const id of ['entry-status', 'event-status', 'join-status']) {
    const inline = $('#' + id);
    if (inline) inline.textContent = message;
  }
}
window.addEventListener('error', event => notice(event.error?.message || event.message || 'No se pudo completar la acción. Recarga la página e inténtalo de nuevo.'));
window.addEventListener('unhandledrejection', event => notice(event.reason?.message || 'No se pudo completar la acción. Comprueba tu conexión y vuelve a intentarlo.'));
// La lista «Tus grupos» la guarda el servidor en la cuenta; aquí solo se actualiza la copia en pantalla.
function remember() { saved[id] = group.name; }
function forgetGroup(groupId) { delete saved[groupId]; delete legacySaved[groupId]; localStorage.setItem('quedario.groups', JSON.stringify(legacySaved)); }
async function loadMyGroups() {
  const response = await fetch('/api/me/groups');
  if (response.status === 401) { account = null; return showLogin(); }
  const data = await response.json();
  if (data.consent) return showConsent(data);
  saved = Object.fromEntries((data.groups || []).map(item => [item.id, item.name]));
  pendingRequests = Object.fromEntries((data.groups || []).map(item => [item.id, item.pending]));
}

async function api(path = '', method = 'GET', body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(`/api/groups/${id}${path}`, { method, signal: controller.signal, headers: {'Content-Type':'application/json','X-Participant':token}, ...(body ? {body:JSON.stringify(body)} : {}) });
  } catch (error) {
    throw new Error(error.name === 'AbortError' ? 'La conexión está tardando demasiado. Vuelve a intentarlo.' : 'No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.');
  } finally { clearTimeout(timeout); }
  let data;
  try { data = await response.json(); } catch { throw new Error('El servidor no ha podido responder. Vuelve a intentarlo en unos instantes.'); }
  if (!response.ok) {
    if (data.alternatives) $('#slug-alternatives').innerHTML = data.alternatives.map(slug => `<button type="button" class="secondary" data-slug="${esc(slug)}">${esc(slug)}</button>`).join('');
    if (data.login) { account = null; showLogin(); }
    if (data.consent) showConsent(data);
    if (data.deleted) { forgetGroup(id); $('#group').hidden = true; $('#members-section').hidden = true; $('#locked').hidden = true; }
    if (data.locked) { showEntry(data.preview); if (!data.preview) forgetGroup(id); }
    const error = new Error(data.error || 'No se pudo completar.'); error.data = data; throw error;
  }
  return data;
}

async function action(fn) {
  const buttons = [...document.querySelectorAll('button')];
  buttons.forEach(button => button.disabled = true);
  try { notice(''); await fn(); } catch (error) { notice(error.data?.preview ? '' : error.message || 'Comprueba tu conexión e inténtalo de nuevo.'); } finally { buttons.forEach(button => button.disabled = false); }
}

function mapsUrl(place, location) {
  const query = location ? `${location.latitude},${location.longitude}` : place;
  return `https://www.google.com/maps/search/?${new URLSearchParams({api:'1', query}).toString()}`;
}
function mapEmbedUrl(place, location) {
  const query = location ? `${location.latitude},${location.longitude}` : place;
  return `https://www.google.com/maps?${new URLSearchParams({output:'embed', q:query}).toString()}`;
}
function eventCategory(event) { return categories[event.category] ? event.category : 'otro'; }
function eventLabel(event) {
  const category = eventCategory(event);
  if (event.detail && category === 'fiestas') return `Fiestas de ${event.detail}`;
  if (event.detail && category === 'viaje') return `Viaje a ${event.detail}`;
  return categories[category][0];
}
function dayLabel(date) { return new Intl.DateTimeFormat('es-ES', {weekday:'long', day:'numeric', month:'long'}).format(date); }
function timeLabel(date) { return new Intl.DateTimeFormat('es-ES', {hour:'2-digit', minute:'2-digit'}).format(date); }
function dayKey(date) { return new Intl.DateTimeFormat('en-CA', {year:'numeric', month:'2-digit', day:'2-digit'}).format(date); }
function dateTimeLabel(date) { return new Intl.DateTimeFormat('es-ES', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}).format(date); }
function dateRangeLabel(event) {
  if (!event.endDate || event.endDate === event.date) return '';
  const start = new Date(event.date), end = new Date(event.endDate);
  return dayKey(start) === dayKey(end) ? `De ${timeLabel(start)} a ${timeLabel(end)}` : `Del ${dateTimeLabel(start)} al ${dateTimeLabel(end)}`;
}

function eventCard(event) {
  const key = eventCategory(event);
  const mine = event.participants.find(participant => participant.mine);
  const full = event.participants.length >= event.capacity;
  const past = new Date(event.date) <= new Date();
  const map = event.mapUrl || mapsUrl(event.place, event.location);
  const embed = mapEmbedUrl(event.place, event.location);
  const comments = event.comments || [];
  const dateRange = dateRangeLabel(event);
  const commentsMarkup = comments.length ? `<section class="event-comments" aria-label="Comentarios"><h4>Comentarios <span>${comments.length}</span></h4><ul>${comments.map(comment => `<li><strong>${esc(comment.name)}${comment.mine ? ' (tú)' : ''}</strong>${comment.edited ? ' <small class="muted">Editado</small>' : ''}<p>${esc(comment.text).split(/(https?:\/\/[^\s<]+)/g).map((part, at) => at % 2 ? part : linkTags(part)).join('')}</p>${comment.mine ? (group.closed ? '' : `<button type="button" class="report-link" data-action="comment" data-event="${esc(event.id)}" data-comment="${esc(comment.id)}">Editar</button>`) : `<button type="button" class="report-link" data-report="comment" data-target="${esc(comment.id)}">Denunciar comentario</button>`}</li>`).join('')}</ul></section>` : '<section class="event-comments"><h4>Comentarios <span>0</span></h4><p class="muted">Aún no hay comentarios.</p></section>';
  return `<article id="event-${esc(event.id)}" class="card event-card agenda-accent-${categoryAccent(event)}${event.id === focusedEventId ? ' focused-event' : ''}">${event.image ? `<img class="event-image" src="${esc(event.image)}" alt="Cartel o imagen de ${esc(event.title)}">` : ''}<div class="event-main"><time class="event-time" datetime="${esc(event.date)}">${esc(timeLabel(new Date(event.date)))}</time><div><span class="badge">${icon(key)}${esc(eventLabel(event))}</span>${event.ageMin ? `<span class="badge age-badge">De ${event.ageMin} a ${event.ageMax} años</span>` : ''}<h3>${esc(event.title)}</h3>${dateRange ? `<p class="event-date-range">${esc(dateRange)}</p>` : ''}<p class="event-place">${esc(event.place)}</p><a class="map-link" href="${esc(map)}" target="_blank" rel="noopener noreferrer">${event.mapUrl ? 'Abrir enlace de Google Maps ↗' : event.location ? 'Abrir ubicación exacta en Google Maps ↗' : 'Ver lugar en Google Maps ↗'}</a><p class="muted">${Math.min(event.participants.length, event.capacity)} / ${event.capacity} plazas · ${Math.max(0, event.participants.length - event.capacity)} en espera</p></div></div><details class="event-map"><summary>Ver mapa aquí</summary><iframe title="Mapa de ${esc(event.title)}" src="${esc(embed)}" loading="lazy"></iframe></details>${commentsMarkup}<div class="actions"><button data-event="${esc(event.id)}" data-action="${mine ? 'leave' : 'join'}" ${(past || group.closed) && !mine ? 'disabled' : ''}>${mine ? (mine.waiting ? 'Salir de la espera' : 'No podré ir') : (group.closed ? 'Grupo cerrado' : past ? 'Ya ha comenzado' : full ? 'Entrar en lista de espera' : 'Me apunto')}</button>${event.canEdit ? `<button class="secondary" data-event="${esc(event.id)}" data-action="edit">Editar plan</button>` : ''}${event.canCancel ? `<button class="secondary" data-event="${esc(event.id)}" data-action="cancel">Cancelar plan</button>` : ''}</div>${group.access === 'abierto' && !group.closed && !past ? `<button type="button" class="secondary wall-event" data-wall-event="${esc(event.id)}">📣 Publicar en el muro</button>` : ''}${event.canEdit ? '' : `<button type="button" class="report-link" data-report="event" data-target="${esc(event.id)}">Denunciar esta quedada</button>`}<details><summary>Participantes y lista de espera</summary><ul>${event.participants.map(participant => `<li class="${participant.waiting ? 'wait' : ''}">${participant.waiting ? 'En espera · ' : ''}${esc(participant.name)}${participant.mine ? ' (tú)' : ''}</li>`).join('') || '<li>Aún no hay nadie. ¡Abre el plan!</li>'}</ul></details></article>`;
}

function renderEvents(events) {
  if (!events.length) return '<p class="empty">No hay quedadas para esta selección. Los próximos buenos momentos empiezan con un plan.</p>';
  const days = new Map();
  for (const event of events) {
    const date = new Date(event.date);
    const key = dayKey(date);
    if (!days.has(key)) days.set(key, {label: dayLabel(date), events: []});
    days.get(key).events.push(event);
  }
  return [...days.values()].map(day => `<section class="agenda-day"><div class="day-heading"><h3>${esc(day.label)}</h3><span>${day.events.length === 1 ? '1 actividad' : `${day.events.length} actividades`}</span></div>${day.events.map(eventCard).join('')}</section>`).join('');
}

function render() {
  $('#locked').hidden = true; $('#group').hidden = false; $('#members-section').hidden = groupView === 'chat'; $('#leave-group').hidden = !group.member; $('#settings').hidden = !group.owner;
  $('#privacy-note').textContent = group.general ? 'Grupo abierto de la ciudad: cualquiera con cuenta puede entrar y cada quedada indica para qué edades es.' : accessNotes[group.access];
  renderRequests();
  $('#group-name').textContent = group.name;
  renderShareButton();
  $('#members').innerHTML = (group.members || []).map(member => `<article class="card"><strong>${esc(member.name)}${member.mine ? ' (tú)' : ''}</strong><p class="muted">${member.admin ? 'Administrador' : 'Miembro'}</p>${member.mine ? '' : `<button type="button" class="report-link" data-report="member" data-target="${esc(member.id)}">Denunciar a esta persona</button>`}${group.owner ? `<button class="secondary" data-member="${esc(member.id)}" data-admin="${!member.admin}">${member.admin ? 'Quitar administración' : 'Nombrar administrador'}</button><button class="secondary" data-expel="${esc(member.id)}">Expulsar miembro</button>` : ''}</article>`).join('');
  $('#invite-personal').hidden = group.closed || group.access === 'abierto' || !group.member;
  $('#invite-result').hidden = true;
  const canCreate = !group.closed;
  $('#new-event').hidden = !canCreate;
  $('#new-event-mobile').hidden = !canCreate;
  $('#creation-note').textContent = group.closed ? 'Grupo cerrado: nadie puede crear ni apuntarse a actividades hasta que un administrador lo reabra.' : 'Cualquier persona con acceso al grupo puede crear actividades. Solo los administradores pueden cancelarlas.';
  $('#group-status').textContent = group.closed ? 'Reabrir grupo' : 'Cerrar grupo';
  if (group.closed) $('#privacy-note').textContent = 'Grupo cerrado: se conserva para consulta y no admite nuevas entradas ni inscripciones.';
  $('#quick-plans').hidden = group.closed || group.events.some(event => new Date(event.date) > new Date());
  const events = group.events.filter(event => ($('#past').checked || new Date(event.date) > new Date() || event.id === focusedEventId) && (filter === 'all' || event.category === filter || event.id === focusedEventId)).sort((a, b) => new Date(a.date) - new Date(b.date));
  $('#count').textContent = `· ${events.length}`;
  $('#events').innerHTML = renderEvents(events);
}

// Dos apartados: las quedadas y el chat.
let groupView = 'plans';
function showView(view) {
  groupView = view;
  if (view === 'chat') sessionStorage.setItem('quedario-chat', id); else sessionStorage.removeItem('quedario-chat'); // Al recargar se vuelve al mismo apartado.
  const talking = view === 'chat';
  $('#chat-view').hidden = !talking; $('#plans-view').hidden = talking; $('#members-section').hidden = talking;
  document.body.classList.toggle('chat-open', talking);
  $('#tab-chat').setAttribute('aria-selected', talking); $('#tab-plans').setAttribute('aria-selected', !talking);
  if (talking) chat.show(); else { chat.hide(); chat.badge(); }
}
function leaveView() { groupView = 'plans'; $('#new-event-mobile').hidden = true; chat.reset(); document.body.classList.remove('chat-open'); }
$('#tab-plans').onclick = () => showView('plans');
$('#tab-chat').onclick = () => showView('chat');
function showReport(kind, targetId) {
  const form = $('#report-form');
  form.reset(); form.elements.kind.value = kind; form.elements.targetId.value = targetId;
  $('#report-what').textContent = `Vas a denunciar ${reportKinds[kind] || 'este contenido'}. El equipo de Quedario lo revisará y, si incumple las condiciones de uso, lo retirará.`;
  $('#report-status').textContent = '';
  $('#report-dialog').showModal();
}
const chat = createChat({
  api, esc, notice, report: showReport, getGroup: () => group, getId: () => id, getAccount: () => account,
  reloadGroup: () => action(load),
  openEvent(eventId) {
    if (!group.events.some(event => event.id === eventId)) { action(async () => { await load(); if (group.events.some(event => event.id === eventId)) openPlan(eventId); else notice('Esa quedada ya no está en la agenda.'); }); return; }
    openPlan(eventId);
  },
  // De la conversación a la quedada: el mensaje pasa al formulario y solo falta fecha y sitio.
  createEvent(text) { planFromText(text); }
});
function planFromText(text) {
    openEventDialog();
    const form = $('#event-form'), line = text.replace(/\s+/g, ' ').trim();
    form.elements.title.value = line.length > 100 ? line.slice(0, 99) + '…' : line;
    form.elements.city.value = group.city || '';
    if (line.length > 100) form.elements.comment.value = text.slice(0, 500);
    $('#event-status').textContent = 'Revisa el título y pon la fecha y el sitio. Al crearla, saldrá también en el chat.';
}
// El muro y las quedadas son los dos apartados de la pantalla principal; el chat está solo dentro de cada grupo.
let pendingPlan = null;
const wall = createWall({
  esc, notice, report: showReport, onLogin() { account = null; showLogin(); }, onConsent: data => showConsent(data),
  // Crear una quedada desde una publicación: se elige el grupo y el texto pasa al formulario.
  createEvent: text => action(async () => {
    await loadMyGroups(); if (!account?.consent) return;
    const groups = Object.entries(saved);
    $('#plan-groups').innerHTML = groups.length ? groups.map(([key, name]) => `<button type="button" class="secondary" data-plan-group="${esc(key)}">${esc(name)}</button>`).join('') : '<p>Todavía no estás en ningún grupo. <a href="#quedadas">Entra en uno o crea el tuyo</a>.</p>';
    $('#plan-groups').onclick = event => { const button = event.target.closest('[data-plan-group]'); if (button) { pendingPlan = { id: button.dataset.planGroup, text }; location.hash = 'g=' + button.dataset.planGroup; } if (button || event.target.closest('a')) $('#plan-dialog').close(); };
    $('#plan-dialog').showModal();
  })
});
$('#plan-close').onclick = () => $('#plan-dialog').close();
document.addEventListener('click', event => {
  const button = event.target.closest('[data-wall-event]'), item = button && group?.events.find(entry => entry.id === button.dataset.wallEvent);
  if (item) wall.compose({ event: { groupId: id, eventId: item.id, title: item.title, date: item.date, place: item.place, group: group.name } });
});
// Muestra una de las dos partes de la pantalla principal, o ninguna.
function showMain(part) {
  $('#main-tabs').hidden = !part;
  $('#main-wall').setAttribute('aria-current', part === 'wall' ? 'page' : 'false'); $('#main-plans').setAttribute('aria-current', part === 'home' ? 'page' : 'false');
  $('#home').hidden = part !== 'home';
  if (part === 'wall') wall.show(location.hash); else wall.hide();
}
function openPlan(eventId) { focusedEventId = eventId; showView('plans'); render(); requestAnimationFrame(() => document.getElementById('event-' + eventId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
$('#leave-group').onclick = () => { if (!confirm(`¿Salir de «${group.name}»? Dejarás de ver sus quedadas y su chat, y se quitarán tus inscripciones pendientes.`)) return; action(async () => { const name = group.name; await api('/leave', 'POST', {}); forgetGroup(id); leaveView(); group = null; history.replaceState(null, '', '/#quedadas'); await route(); notice(`Has salido de «${name}».`); }); };
navigator.serviceWorker?.addEventListener('message', event => { if (event.data?.type !== 'abrir' || !/^\/#(?:g=[a-f0-9-]{36}&chat|p=\d+|m=[a-z0-9_]{3,20}|actividad)$/.test(event.data.url)) return; if (id && event.data.url.includes(id) && group) showView('chat'); else { history.replaceState(null, '', event.data.url); route(); } });
const accessNotes = {
  abierto: 'Grupo abierto: aparece en «Grupos abiertos» y cualquiera con cuenta puede entrar.',
  solicitud: 'Grupo con solicitud: aparece en «Grupos abiertos», pero un administrador aprueba cada entrada.',
  privado: 'Grupo privado: no aparece en ninguna lista. Quien abra el enlace tendrá que pedir entrada y un administrador decidirá.'
};
// Solicitudes de entrada: solo las reciben los administradores.
function renderRequests() {
  const requests = group.requests || [];
  $('#requests').hidden = !requests.length;
  $('#requests-title').textContent = requests.length === 1 ? 'Una persona quiere entrar' : `${requests.length} personas quieren entrar`;
  $('#requests-list').innerHTML = requests.map(item => `<article class="request"><div><strong>${esc(item.name)}</strong>${item.invitedBy ? `<span class="muted"> · invitado por ${esc(item.invitedBy)}</span>` : ''}${item.message ? `<p>${esc(item.message)}</p>` : ''}</div><div class="actions"><button type="button" data-request="${esc(item.id)}" data-accept="true">Aceptar</button><button type="button" class="secondary" data-request="${esc(item.id)}" data-accept="false">Rechazar</button></div></article>`).join('');
}
$('#requests-list').onclick = event => {
  const button = event.target.closest('[data-request]'); if (!button) return;
  const accept = button.dataset.accept === 'true';
  if (!accept && !confirm('¿Rechazar esta solicitud? No podrá volver a pedirlo hasta dentro de unos días.')) return;
  action(async () => { try { group = await api('/requests/' + button.dataset.request, 'PATCH', {accept}); } catch (error) { await load(); throw error; } render(); notice(accept ? 'Ya está dentro del grupo.' : 'Solicitud rechazada.'); });
};
// Pantalla de quien todavía no es miembro: solicitar entrada, esperar o usar una invitación personal.
function showEntry(preview) {
  leaveView(); group = null;
  $('#group').hidden = true; $('#members-section').hidden = true; $('#new-event-mobile').hidden = true; $('#locked').hidden = false;
  const invited = !!sessionStorage.getItem('quedario.invita'), form = $('#entry-form');
  const waiting = !!preview?.requested, open = !!preview && !preview.closed && !waiting && !(preview.rejected && !invited);
  $('#entry-kind').textContent = preview?.access === 'solicitud' ? 'GRUPO CON SOLICITUD' : 'GRUPO PRIVADO';
  $('#entry-name').textContent = preview?.name || 'No puedes entrar en este grupo';
  $('#entry-info').textContent = preview ? [preview.city, preview.members === 1 ? '1 miembro' : preview.members + ' miembros'].filter(Boolean).join(' · ') : '';
  $('#entry-note').textContent = !preview ? 'Si crees que es un error, habla con quien lo administra.' : preview.closed ? 'Este grupo está cerrado y ahora no admite nuevas entradas.' : waiting ? 'Tu solicitud está enviada. Podrás entrar en cuanto la acepte un administrador.' : open && invited ? 'Has llegado con una invitación personal. Di tu nombre y entra.' : open ? 'Para ver sus quedadas tiene que aceptarte un administrador.' : 'Un administrador ha rechazado tu solicitud. Podrás volver a pedirlo dentro de unos días.';
  form.hidden = !open; $('#entry-check').hidden = !waiting; $('#entry-cancel').hidden = !waiting;
  $('#entry-submit').textContent = invited ? 'Entrar con mi invitación' : 'Solicitar entrada';
  if (account && !form.elements.name.value) form.elements.name.value = account.name;
}
$('#entry-form').onsubmit = event => {
  event.preventDefault(); const form = event.currentTarget, name = form.elements.name.value.trim();
  if (!name) { notice('Escribe tu nombre para continuar.'); form.elements.name.focus(); return; }
  action(async () => {
    const result = await api('/requests', 'POST', {name, message: form.elements.message.value.trim(), invite: sessionStorage.getItem('quedario.invita') || ''});
    sessionStorage.removeItem('quedario.invita');
    if (result.pending) { showEntry(result.preview); return; }
    form.reset(); await load(); notice('¡Ya estás dentro!'); window.scrollTo({top:0, behavior:'smooth'});
  });
};
$('#entry-check').onclick = () => action(async () => {
  try { await load(); notice('¡Ya estás dentro!'); }
  catch (error) { if (!error.data?.preview) throw error; notice(error.data.preview.requested ? 'Todavía no han respondido. Vuelve a mirar más tarde.' : ''); }
});
$('#entry-cancel').onclick = () => { if (!confirm('¿Retirar tu solicitud?')) return; action(async () => { showEntry((await api('/requests', 'DELETE')).preview); notice('Solicitud retirada.'); }); };
// Invitación personal: un enlace que vale una sola vez y caduca a los 7 días.
$('#invite-personal').onclick = () => action(async () => {
  const {code, direct} = await api('/invites', 'POST', {});
  const link = new URL(groupUrl()); link.searchParams.set('invita', code);
  $('#invite-link').value = link.href;
  $('#invite-result-note').textContent = `Vale para una sola persona y caduca en 7 días. ${direct ? 'Quien la use entrará directamente.' : 'Cuando la use, un administrador tendrá que aprobar su entrada.'}`;
  $('#invite-result').hidden = false;
});
$('#invite-copy').onclick = () => action(async () => { await navigator.clipboard.writeText($('#invite-link').value); notice('Invitación copiada. Envíasela solo a una persona.'); });
$('#invite-whatsapp').onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent(`Te invito a ${group.name} en Quedario. Este enlace es solo para ti: ${$('#invite-link').value}`)}`, '_blank', 'noopener,noreferrer');

async function load() { group = await api(); remember(); render(); chat.badge(); if (group.slug) history.replaceState(null, '', '/' + group.slug); }
function groupUrl() { return group.slug ? `${location.origin}/${group.slug}` : `${location.origin}/#g=${id}`; }
const platformDetails = {
  whatsapp: {label:'Compartir por WhatsApp', className:'whatsapp', url: text => `https://wa.me/?text=${encodeURIComponent(text)}`},
  telegram: {label:'Compartir por Telegram', className:'telegram', url: text => `https://t.me/share/url?${new URLSearchParams({url:groupUrl(),text})}`},
  facebook: {label:'Compartir en Facebook', className:'facebook', url: () => `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({u:groupUrl()})}`},
  otro: {label:'Compartir enlace del grupo', className:'generic', url: () => ''}
};
function renderShareButton() {
  const button = $('#share-platform'), platform = platformDetails[group.platform] || platformDetails.whatsapp;
  button.textContent = platform.label; button.className = platform.className;
}
function categoryAccent(event) {
  const category = eventCategory(event);
  if (['ruta', 'senderismo', 'bici', 'playa', 'viaje'].includes(category)) return 'blue';
  if (['cine', 'teatro', 'concierto', 'museo', 'juegos', 'baile'].includes(category)) return 'pink';
  if (['padel', 'correr', 'futbol', 'gimnasio', 'yoga'].includes(category)) return 'orange';
  if (['cafe', 'cerveza', 'vermut', 'comida', 'cena', 'brunch', 'fiestas'].includes(category)) return 'yellow';
  if (['motos', 'compras'].includes(category)) return 'purple';
  return 'green';
}
function shareGroup() {
  const platform = platformDetails[group.platform] || platformDetails.whatsapp;
  const text = `Únete a ${group.name} en Quedario y apúntate a nuestros planes: ${groupUrl()}`;
  if (group.platform === 'otro') return navigator.clipboard.writeText(groupUrl()).then(() => notice('Enlace del grupo copiado.'));
  window.open(platform.url(text), '_blank', 'noopener,noreferrer');
}
// Invitar amigos a descargar Quedario. Cada vía lleva su propio origen para contarla en el tablero (Campaña → Invitaciones).
const inviteLink = channel => `https://quedario.com/descargar/?o=invitacion-${channel}`;
const inviteText = () => $('#invite-text').value.trim();
const inviteMessage = channel => `${inviteText()}\n👉 ${inviteLink(channel)}`;
function openInvite() {
  $('#invite-text').value = '¡Hola! 👋 Te invito a Quedario, la app que uso para organizar planes: alguien propone (unas cañas, una ruta, una cena…), los demás se apuntan con un toque y se ve quién va. Se acabó el «¿quién se apunta?» perdido en el chat 😅\nEs gratis';
  $('#invite-status').textContent = '';
  $('[data-invite="sms"]').hidden = !('contacts' in navigator && 'select' in navigator.contacts);
  $('[data-invite="otras"]').hidden = !navigator.share;
  $('#invite-dialog').showModal();
}
async function sendInvite(channel) {
  const status = $('#invite-status');
  if (!inviteText()) { status.textContent = 'Escribe un mensaje antes de enviarlo.'; return; }
  if (channel === 'whatsapp') { window.open(`https://wa.me/?text=${encodeURIComponent(inviteMessage(channel))}`, '_blank', 'noopener,noreferrer'); status.textContent = 'En WhatsApp marca todos los chats y grupos a los que quieras enviarlo.'; return; }
  if (channel === 'telegram') { window.open(`https://t.me/share/url?url=${encodeURIComponent(inviteLink(channel))}&text=${encodeURIComponent(inviteText())}`, '_blank', 'noopener,noreferrer'); status.textContent = 'En Telegram puedes elegir varios chats o grupos a la vez.'; return; }
  if (channel === 'sms') {
    let picked;
    try { picked = await navigator.contacts.select(['name', 'tel'], {multiple: true}); } catch { status.textContent = 'No se pudo abrir la agenda. Prueba con WhatsApp o Telegram.'; return; }
    const phones = [...new Set(picked.map(contact => (contact.tel || [])[0]).filter(Boolean).map(tel => tel.replace(/[^\d+]/g, '')))];
    if (!phones.length) { status.textContent = picked.length ? 'Los contactos elegidos no tienen teléfono.' : 'No has elegido ningún contacto.'; return; }
    location.href = `sms:${phones.join(',')}?body=${encodeURIComponent(inviteMessage(channel))}`;
    status.textContent = `Mensaje preparado para ${phones.length === 1 ? '1 contacto' : `${phones.length} contactos`}. Revísalo y pulsa enviar.`;
    return;
  }
  if (channel === 'otras') { try { await navigator.share({title: 'Quedario', text: inviteText(), url: inviteLink(channel)}); } catch {} return; }
  await navigator.clipboard.writeText(inviteMessage('copiado'));
  status.textContent = 'Mensaje copiado. Pégalo donde quieras.';
}
function agendaCapacity(event) {
  const total = event.participants?.length || 0;
  const waiting = Math.max(0, total - event.capacity);
  return `${Math.min(total, event.capacity)} / ${event.capacity} plazas${waiting ? ` · ${waiting} en espera` : ''}`;
}
async function loadMyAgenda() {
  const panel = $('#my-agenda'), content = $('#my-agenda-items');
  panel.hidden = false; content.textContent = 'Preparando tu agenda…';
  await loadMyGroups();
  const entries = await Promise.all(Object.entries(saved).map(async ([groupId, name]) => {
    try {
      const response = await fetch(`/api/groups/${groupId}`, {headers:{'X-Participant':token}});
      if (!response.ok) return [];
      const data = await response.json();
      return data.events.filter(event => new Date(event.endDate || event.date) > new Date()).map(event => ({...event, groupId, groupName:data.name || name}));
    } catch { return []; }
  }));
  const events = entries.flat().sort((a, b) => new Date(a.date) - new Date(b.date));
  const days = new Map();
  for (const event of events) {
    const key = dayKey(new Date(event.date));
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(event);
  }
  content.innerHTML = events.length ? [...days.values()].map(day => `<section class="agenda-day personal-agenda-day"><div class="day-heading"><h3>${esc(dayLabel(new Date(day[0].date)))}</h3><span>${day.length === 1 ? '1 actividad' : `${day.length} actividades`}</span></div><div class="grid">${day.map(event => `<a class="card saved-link agenda-link agenda-accent-${categoryAccent(event)}" href="#g=${esc(event.groupId)}&e=${esc(event.id)}"><span class="badge">${icon(eventCategory(event))}${esc(eventLabel(event))}</span><h3>${esc(event.title)}</h3><p>${esc(timeLabel(new Date(event.date)))} · ${esc(event.place)}</p><p class="muted">${esc(agendaCapacity(event))}</p><p class="muted">Grupo: ${esc(event.groupName)}</p></a>`).join('')}</div></section>`).join('') : '<p class="muted">No tienes actividades futuras en tus grupos.</p>';
}
async function route() {
  if (!location.hash.startsWith('#g=')) leaveView();
  // Invitación personal (?invita=código): se guarda hasta entrar, también si antes hay que iniciar sesión.
  const params = new URLSearchParams(location.search), invite = params.get('invita');
  if (invite) {
    if (/^[a-f0-9]{32}$/.test(invite)) sessionStorage.setItem('quedario.invita', invite);
    params.delete('invita');
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
  }
  if (location.pathname === '/tablero') {
    showMain(''); $('#group').hidden = true; $('#locked').hidden = true; $('#members-section').hidden = true; $('#dashboard').hidden = false;
    return;
  }
  $('#dashboard').hidden = true;
  if (!account) return showLogin();
  if (!account.consent) return showConsent();
  $('#login').hidden = true; $('#consent').hidden = true;
  if (location.hash === '#agenda') {
    id = undefined; showMain('home'); $('#group').hidden = true; $('#locked').hidden = true; $('#members-section').hidden = true;
    await loadMyAgenda(); return;
  }
  $('#my-agenda').hidden = true;
  if (location.pathname !== '/') {
    const slug = location.pathname.split('/').filter(Boolean).join('/');
    try { const response = await fetch('/api/resolve/' + encodeURIComponent(slug)); const data = await response.json(); if (!response.ok) throw new Error(data.error); history.replaceState(null, '', '/#g=' + data.id); } catch (error) { notice(error.message); return; }
  }
  const match = location.hash.match(/^#g=([a-f0-9-]{36})(?:&e=([a-f0-9-]{36})|&(chat))?$/);
  leaveView();
  id = match?.[1];
  focusedEventId = match?.[2];
  showMain(id ? '' : isWallRoute(location.hash) ? 'wall' : 'home'); $('#group').hidden = true; $('#locked').hidden = true; $('#members-section').hidden = true;
  if (id) {
    $('#events').textContent = 'Cargando grupo…'; await action(load);
    if (group) showView(match[3] || (!focusedEventId && sessionStorage.getItem('quedario-chat') === id) ? 'chat' : 'plans');
    if (group && pendingPlan?.id === id) { const { text } = pendingPlan; pendingPlan = null; showView('plans'); planFromText(text); }
    if (focusedEventId) requestAnimationFrame(() => document.getElementById(`event-${focusedEventId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  else if (!$('#home').hidden) {
    if (location.hash === '#create') $('#create').scrollIntoView();
    $('#saved').innerHTML = '<p class="muted">Cargando tus grupos…</p>';
    loadOpenGroups();
    await loadMyGroups();
    if (!account?.consent) return;
    $('#home').classList.toggle('has-groups', Object.keys(saved).length > 0);
    $('#saved').innerHTML = Object.entries(saved).map(([key, name]) => `<a class="card saved-link" href="#g=${esc(key)}"><h3>${esc(name)}</h3><p class="request-badge" data-unread="${esc(key)}" hidden></p>${pendingRequests[key] ? `<p class="request-badge">${pendingRequests[key] === 1 ? '1 solicitud por aprobar' : pendingRequests[key] + ' solicitudes por aprobar'}</p>` : ''}<span class="muted">Entrar al grupo →</span></a>`).join('') || '<p class="muted">Aquí verás los grupos que crees o a los que entres con tu cuenta, en cualquier dispositivo.</p>';
    // Mensajes sin leer, solo de los grupos más recientes para no cargar de más.
    for (const badge of [...document.querySelectorAll('#saved [data-unread]')].slice(0, 12)) fetch(`/api/groups/${badge.dataset.unread}/chat/unread`).then(response => response.ok ? response.json() : {}).then(({ unread }) => { if (unread) { badge.textContent = unread === 1 ? '💬 1 mensaje nuevo' : `💬 ${unread} mensajes nuevos`; badge.hidden = false; } }).catch(() => {});
  }
}

$('#group-form').onsubmit = event => { event.preventDefault(); action(async () => { id = crypto.randomUUID(); group = await api('', 'POST', Object.fromEntries(new FormData(event.target))); remember(); history.replaceState(null, '', '/'); location.hash = `g=${id}`; event.target.reset(); }); };

function updateDetail() {
  const form = $('#event-form');
  const category = form.elements.category.value;
  const input = $('#detail-label input');
  const needed = category === 'fiestas' || category === 'viaje';
  $('#detail-label').hidden = !needed; input.disabled = !needed; input.required = needed;
  $('#detail-caption').textContent = category === 'fiestas' ? 'Fiestas de… (nombre)' : 'Viaje a… (destino)';
  input.placeholder = category === 'fiestas' ? 'Ej.: San Juan' : 'Ej.: Asturias';
  const multiDay = ['ruta', 'fiestas', 'viaje'].includes(category);
  const endDate = form.elements.endDate;
  $('#end-date-label').hidden = !multiDay; endDate.disabled = !multiDay; endDate.required = multiDay;
  $('#date-range-help').hidden = !multiDay;
  $('#start-date-caption').textContent = multiDay ? 'Fecha y hora de inicio' : 'Fecha y hora';
  if (multiDay) syncEndDate();
}
function syncEndDate() {
  const form = $('#event-form');
  const startDate = form.elements.date, endDate = form.elements.endDate;
  endDate.min = startDate.value || '';
  if (!endDate.value || endDate.dataset.followsStart === 'true' || endDate.value < startDate.value) {
    endDate.value = startDate.value;
    endDate.dataset.followsStart = 'true';
  }
}
function draftLocation() {
  const form = $('#event-form');
  if (!form.dataset.latitude || !form.dataset.longitude) return null;
  return {latitude:Number(form.dataset.latitude), longitude:Number(form.dataset.longitude)};
}
function updatePlacePreview() {
  const form = $('#event-form'), place = form.elements.place.value.trim(), mapUrl = form.elements.mapUrl.value.trim();
  const location = draftLocation();
  const link = $('#place-preview');
  if (!place && !location && !mapUrl) { link.hidden = true; link.removeAttribute('href'); return; }
  link.href = mapUrl || mapsUrl(place, location); link.hidden = false;
  link.textContent = mapUrl ? 'Comprobar el enlace de Google Maps ↗' : location ? 'Comprobar ubicación exacta en Google Maps ↗' : 'Buscar en Google Maps ↗';
}
function clearDraftLocation() {
  const form = $('#event-form'); delete form.dataset.latitude; delete form.dataset.longitude;
  $('#location-status').textContent = 'Puedes comprobar el lugar en Google Maps o guardar tu ubicación actual como punto exacto.';
}
function localInputDate(value) {
  const date = new Date(value), pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function openEventDialog(eventToEdit) {
  if (!eventToEdit || !eventToEdit.id) eventToEdit = undefined;
  const form = $('#event-form'); form.reset(); delete form.elements.endDate.dataset.followsStart; delete form.dataset.image; delete form.dataset.removeImage; notice(''); clearDraftLocation(); editingId = eventToEdit?.id;
  if (eventToEdit) {
    form.elements.title.value = eventToEdit.title; form.elements.category.value = eventToEdit.category; form.elements.detail.value = eventToEdit.detail || '';
    form.elements.date.value = localInputDate(eventToEdit.date); form.elements.endDate.value = eventToEdit.endDate ? localInputDate(eventToEdit.endDate) : '';
    form.elements.ageMin.value = eventToEdit.ageMin || ''; form.elements.ageMax.value = eventToEdit.ageMax || '';
    form.elements.city.value = eventToEdit.city || ''; form.elements.place.value = eventToEdit.place; form.elements.mapUrl.value = eventToEdit.mapUrl || ''; form.elements.capacity.value = eventToEdit.capacity;
    if (eventToEdit.location) { form.dataset.latitude = String(eventToEdit.location.latitude); form.dataset.longitude = String(eventToEdit.location.longitude); }
  }
  form.elements.ageMin.required = form.elements.ageMax.required = !!group?.general;
  $('#age-legend').textContent = group?.general ? 'Edades (obligatorio en los grupos de la ciudad)' : 'Edades (opcional)';
  updateEventImagePreview(eventToEdit?.image || '');
  $('#event-dialog h2').textContent = eventToEdit ? 'Editar actividad' : 'Un nuevo plan';
  const submit = form.querySelector('button[type="submit"]');
  if (!submit) throw new Error('No se ha encontrado el botón para guardar la actividad.');
  submit.textContent = eventToEdit ? 'Guardar cambios' : 'Crear quedada'; updateDetail(); updatePlacePreview();
  const dialog = $('#event-dialog');
  if (!dialog.open) dialog.showModal();
  form.elements.title.focus();
}
function updateEventImagePreview(image) {
  const preview = $('#event-image-preview');
  if (!preview) return;
  if (!image) { preview.hidden = true; preview.innerHTML = ''; return; }
  preview.hidden = false;
  preview.innerHTML = `<img src="${esc(image)}" alt="Vista previa de la imagen"><button type="button" class="secondary" id="remove-event-image">Quitar imagen</button>`;
  $('#remove-event-image').onclick = () => { const form = $('#event-form'); delete form.dataset.image; form.dataset.removeImage = 'true'; form.elements.imageFile.value = ''; updateEventImagePreview(''); };
}
async function compressEventImage(file) {
  if (!file?.type.startsWith('image/')) throw new Error('Selecciona un archivo de imagen válido.');
  const source = await createImageBitmap(file);
  let width = Math.min(960, source.width), height = Math.max(1, Math.round(source.height * width / source.width));
  for (let attempt = 0; attempt < 4; attempt++) {
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    canvas.getContext('2d').drawImage(source, 0, 0, width, height);
    const image = canvas.toDataURL('image/webp', Math.max(.55, .78 - attempt * .08));
    if (image.length <= 180000) return image;
    width = Math.round(width * .75); height = Math.round(height * .75);
  }
  throw new Error('No se pudo reducir esa imagen. Prueba con otra más pequeña.');
}
function currentPosition() {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, {enableHighAccuracy:true, timeout:12000, maximumAge:60000}));
}

$('#event-form select').onchange = updateDetail;
$('#event-form').elements.date.addEventListener('input', syncEndDate);
$('#event-form').elements.endDate.addEventListener('input', event => { event.target.dataset.followsStart = event.target.value === $('#event-form').elements.date.value ? 'true' : 'false'; });
$('#event-form').elements.place.addEventListener('input', updatePlacePreview);
$('#event-form').elements.mapUrl.addEventListener('input', updatePlacePreview);
$('#event-form').elements.imageFile?.addEventListener('change', event => action(async () => { const file = event.target.files[0]; if (!file) return; const image = await compressEventImage(file); const form = $('#event-form'); form.dataset.image = image; delete form.dataset.removeImage; updateEventImagePreview(image); }));
document.querySelectorAll('[data-open-event]').forEach(button => button.onclick = () => openEventDialog());
$('#close').onclick = () => $('#event-dialog').close();
$('#join-close').onclick = () => $('#join-dialog').close();
$('#use-location').onclick = () => action(async () => {
  if (!navigator.geolocation) throw new Error('Este navegador no permite compartir la ubicación. Escribe la dirección y usa la búsqueda de Google Maps.');
  if (!confirm('Quedario usará tu ubicación solo para este plan. Se compartirá con los miembros del grupo al crear la actividad. ¿Quieres continuar?')) return;
  $('#location-status').textContent = 'Solicitando la ubicación del dispositivo…';
  let position;
  try { position = await currentPosition(); } catch (error) {
    if (error.code === 1) throw new Error('No has autorizado la ubicación. Puedes escribir una dirección y buscarla en Google Maps.');
    if (error.code === 3) throw new Error('No se pudo obtener la ubicación a tiempo. Inténtalo de nuevo o escribe la dirección.');
    throw new Error('No se pudo determinar la ubicación. Revisa la conexión o escribe la dirección.');
  }
  const form = $('#event-form');
  form.dataset.latitude = String(position.coords.latitude); form.dataset.longitude = String(position.coords.longitude);
  if (!form.elements.place.value.trim()) form.elements.place.value = 'Punto de encuentro (ubicación exacta)';
  $('#location-status').textContent = 'Ubicación exacta guardada. Puedes abrirla en Google Maps antes de crear la actividad.';
  updatePlacePreview();
});

$('#event-form').onsubmit = event => { event.preventDefault(); action(async () => {
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  delete data.imageFile;
  if (form.dataset.image) data.image = form.dataset.image;
  else if (form.dataset.removeImage === 'true') data.image = '';
  const location = draftLocation();
  if (location) data.location = location;
  data.date = new Date(data.date).toISOString();
  if (data.endDate) data.endDate = new Date(data.endDate).toISOString();
  group = await api(editingId ? `/events/${editingId}` : '/events', editingId ? 'PATCH' : 'POST', data);
  $('#event-dialog').close(); form.reset(); clearDraftLocation(); updateDetail(); render();
  notice(editingId ? 'Actividad actualizada.' : 'Actividad creada y añadida a la agenda.'); editingId = undefined;
}); };

$('#events').onclick = event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const eventId = button.dataset.event;
  if (button.dataset.action === 'comment') {
    const commentId = button.dataset.comment, item = button.closest('li'), old = group.events.find(plan => plan.id === eventId)?.comments.find(comment => comment.id === commentId)?.text || '';
    item.innerHTML = `<form class="comment-edit"><textarea rows="3" maxlength="500" required aria-label="Tu comentario">${esc(old)}</textarea><div class="actions"><button>Guardar</button><button type="button" class="secondary">Cancelar</button></div></form>`;
    const form = item.firstChild; form.querySelector('textarea').focus(); form.querySelector('.secondary').onclick = () => render();
    form.onsubmit = submit => { submit.preventDefault(); action(async () => { group = await api(`/events/${eventId}/comments/${commentId}`, 'PATCH', { text: form.querySelector('textarea').value }); render(); notice('Comentario editado.'); }); };
    return;
  }
  if (button.dataset.action === 'join') {
    joining = eventId;
    const form = $('#join-form');
    const knownMember = group.members?.find(member => member.mine)?.name || '';
    form.elements.name.value = account?.name || knownMember;
    notice(''); $('#join-dialog').showModal();
    return;
  }
  if (button.dataset.action === 'edit') {
    const plan = group.events.find(item => item.id === eventId);
    if (!plan) { notice('No se ha encontrado esta actividad. Actualiza el grupo e inténtalo de nuevo.'); return; }
    try { openEventDialog(plan); } catch (error) { notice(error.message || 'No se pudo abrir la edición de esta actividad.'); }
    return;
  }
  if (!confirm(button.dataset.action === 'cancel' ? '¿Cancelar esta quedada para todo el grupo?' : '¿Salir de la quedada? La primera persona en espera ocupará tu plaza.')) return;
  action(async () => { group = await api(`/events/${eventId}${button.dataset.action === 'leave' ? '/participants' : ''}`, 'DELETE'); render(); });
};
$('#join-form').onsubmit = event => { event.preventDefault(); action(async () => { const body = Object.fromEntries(new FormData(event.target)); group = await api(`/events/${joining}/participants`, 'POST', body); $('#join-dialog').close(); render(); notice('Te has apuntado a la actividad.'); }); };

const categoryOptions = groups => Object.values(groups).map(group => `<optgroup label="${esc(group.label)}">${group.categories.map(key => `<option value="${key}">${categoryEmoji[key]} ${esc(categories[key][0])}</option>`).join('')}</optgroup>`).join('');
$('#event-form').elements.category.innerHTML = categoryOptions(categoryGroups);
$('#filters').innerHTML = '<button class="secondary" data-category="all" aria-pressed="true">Todos</button>' + Object.entries(categories).map(([key, [name]]) => `<button class="secondary" data-category="${key}" aria-pressed="false">${icon(key)}${name}</button>`).join('');
$('#category-picker').innerHTML = '<option value="all">Todas las actividades</option>' + categoryOptions(categoryGroups);
function selectCategory(value) { filter = value; $('#category-picker').value = value; document.querySelectorAll('[data-category]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === value))); render(); }
$('#filters').onclick = event => { const button = event.target.closest('[data-category]'); if (button) selectCategory(button.dataset.category); };
$('#category-picker').onchange = event => selectCategory(event.target.value);
$('#past').onchange = render;
$('#refresh').onclick = () => action(load);
$('#copy').onclick = () => action(async () => { await navigator.clipboard.writeText(groupUrl()); notice('Enlace del grupo copiado.'); });
$('#share-platform').onclick = () => action(shareGroup);
$('#promote-quedario').onclick = openInvite;
$('#invite-group').onclick = openInvite;
$('#invite-close').onclick = () => $('#invite-dialog').close();
document.querySelectorAll('[data-invite]').forEach(button => { button.onclick = () => sendInvite(button.dataset.invite).catch(() => { $('#invite-status').textContent = 'No se pudo enviar. Prueba con otra opción.'; }); });

const dashboardMetricInfo = {
  groups: ['Grupos activos', 'Grupos que siguen existiendo en Quedario. Pulsa para ver su ficha, ciudad, canal y miembros actuales.', 'dashboard-groups'],
  users: ['Usuarios totales', 'Personas únicas que pertenecen actualmente a uno o más grupos. Una misma persona en varios grupos cuenta una sola vez.', 'dashboard-explainer'],
  dailyUsers: ['Media de usuarios diarios', 'Media de personas únicas que han creado un grupo, se han unido o se han apuntado a una actividad durante los últimos 30 días.', 'dashboard-insights'],
  activities: ['Actividades vigentes', 'Quedadas que existen ahora mismo en los grupos sincronizados. Pulsa para ver su evolución y el detalle por grupo.', 'dashboard-insights'],
  signups: ['Personas apuntadas', 'Suma actual de personas apuntadas a las actividades vigentes. No equivale todavía a asistencia confirmada.', 'dashboard-insights'],
  locations: ['Locales detectados', 'Fichas únicas de lugares organizadas por ciudad y nombre, unificadas cuando Google Places identifica el mismo local.', 'dashboard-locations']
};
function dashboardCard(key, value) {
  const [label, description, target] = dashboardMetricInfo[key];
  return `<button type="button" class="card dashboard-card" data-metric="${key}" data-target="${target}"><strong>${esc(String(value))}</strong><span>${esc(label)}</span><small>Ver detalle ↗</small><span class="sr-only">${esc(description)}</span></button>`;
}
function renderDashboardExplanation(key = 'groups') {
  const [label, description] = dashboardMetricInfo[key];
  $('#dashboard-explainer').innerHTML = `<strong>${esc(label)}</strong><p>${esc(description)}</p>`;
}
function renderTimelineChart() {
  const data = dashboardData?.timeline || [];
  const labels = { activities:'Actividad publicada', signups:'Inscripciones', users:'Usuarios activos' };
  const colors = { activities:'#1e88e5', signups:'#d81b60', users:'#43a047' };
  const values = data.map(day => Number(day[dashboardChart]) || 0), maximum = Math.max(1, ...values);
  const width = 900, height = 250, inset = 34, plotHeight = height - inset * 2, plotWidth = width - inset * 2;
  const barWidth = Math.max(4, plotWidth / Math.max(values.length, 1) - 5);
  const bars = values.map((value, index) => {
    const x = inset + index * (plotWidth / values.length) + 2;
    const barHeight = value / maximum * plotHeight;
    return `<rect x="${x.toFixed(1)}" y="${(height - inset - barHeight).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="3"><title>${esc(data[index].day)}: ${value}</title></rect>`;
  }).join('');
  const dates = data.length ? `<text x="${inset}" y="${height - 8}">${esc(data[0].day.slice(5))}</text><text text-anchor="end" x="${width - inset}" y="${height - 8}">${esc(data.at(-1).day.slice(5))}</text>` : '';
  $('#dashboard-chart').innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(labels[dashboardChart])} de los últimos 30 días"><line x1="${inset}" x2="${width - inset}" y1="${height - inset}" y2="${height - inset}"/><text x="${inset}" y="20">Máximo diario: ${maximum}</text><g fill="${colors[dashboardChart]}">${bars}</g><g class="chart-axis">${dates}</g></svg>`;
  $('#dashboard-chart-title').textContent = `${labels[dashboardChart]} · últimos 30 días`;
  document.querySelectorAll('[data-chart]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.chart === dashboardChart)));
}
function renderDashboardInsights(data) {
  $('#dashboard-insights').innerHTML = `<section class="dashboard-section" id="dashboard-activity"><div class="toolbar"><div><p class="eyebrow">ACTIVIDAD RECIENTE</p><h2 id="dashboard-chart-title"></h2></div><div class="chart-controls"><button type="button" class="secondary" data-chart="activities">Planes</button><button type="button" class="secondary" data-chart="signups">Inscripciones</button><button type="button" class="secondary" data-chart="users">Usuarios activos</button></div></div><div id="dashboard-chart" class="dashboard-chart"></div><h3>Grupos con más actividad</h3>${data.activeGroupDetails?.length ? `<div class="dashboard-table"><div class="dashboard-table-head"><span>Grupo</span><span>Ciudad</span><span>Canal</span><span>Miembros</span><span>Planes</span><span>Inscripciones</span></div>${data.activeGroupDetails.map(group => `<div class="dashboard-table-row"><strong>${esc(group.name)}</strong><span>${esc(group.city || '—')}</span><span>${esc({whatsapp:'WhatsApp',telegram:'Telegram',facebook:'Facebook',otro:'Otro'}[group.platform] || 'WhatsApp')}</span><span>${group.members}</span><span>${group.activities}</span><span>${group.signups}</span></div>`).join('')}</div>` : '<p class="muted">La actividad por grupo empezará a reflejarse a partir de este despliegue.</p>'}</section>`;
  renderTimelineChart();
}
function renderDashboardMap(locations) {
  const mapped = locations.filter(location => location.location);
  const section = $('#dashboard-map-section');
  section.hidden = !mapped.length;
  if (!mapped.length || !window.L) return;
  if (dashboardMap) dashboardMap.remove();
  dashboardMap = window.L.map('dashboard-map');
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution:'© OpenStreetMap contributors', maxZoom:19}).addTo(dashboardMap);
  const points = mapped.map(location => [location.location.latitude, location.location.longitude]);
  for (const location of mapped) {
    const detail = `<strong>${esc(location.place)}</strong><br>${esc(location.city)}<br>${location.activities} actividades · ${location.signups} inscripciones<br><a href="${esc(mapsUrl(`${location.place}, ${location.city}`, location.location))}" target="_blank" rel="noopener noreferrer">Abrir en Google Maps</a>`;
    window.L.marker([location.location.latitude, location.location.longitude]).addTo(dashboardMap).bindPopup(detail);
  }
  dashboardMap.fitBounds(points, {padding:[28,28], maxZoom:14});
}
function googlePlaceDetails(location) {
  const google = location.google;
  if (!google) return `<p class="muted">${location.location ? 'Ubicación exacta disponible.' : 'Pendiente de localizar con Google Places.'}</p>`;
  const contacts = [google.address, google.phone].filter(Boolean).map(esc).join(' · ');
  return `<p class="muted">Ficha verificada por Google Places${contacts ? ` · ${contacts}` : ''}</p>${google.website ? `<a class="map-link" href="${esc(google.website)}" target="_blank" rel="noopener noreferrer">Visitar web del local ↗</a>` : ''}`;
}
function locationCounts(location) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthly = location.months?.[currentMonth] || { activities: 0, signups: 0 };
  const average = location.activities ? (location.signups / location.activities).toFixed(1).replace('.0', '') : '0';
  return `<div class="location-counts"><strong>${location.activities}</strong><span>actividades</span><strong>${location.signups}</strong><span>personas apuntadas</span><strong>${average}</strong><span>media por actividad</span><strong>${monthly.activities}</strong><span>planes este mes</span><strong>${monthly.signups}</strong><span>personas este mes</span></div>`;
}
function dashboardGroup(group) {
  const channels = { whatsapp:'WhatsApp', telegram:'Telegram', facebook:'Facebook', otro:'Otro canal' };
  return `<article class="card location-card"><div><h3>${esc(group.name)}</h3><p>${esc(group.city || 'Ciudad no indicada')}</p><p class="muted">Creado para ${esc(channels[group.platform] || 'WhatsApp')}</p></div><div class="location-counts"><strong>${group.members}</strong><span>${group.members === 1 ? 'persona inscrita' : 'personas inscritas'}</span><strong>${group.activities}</strong><span>planes</span><strong>${group.signups}</strong><span>inscripciones</span></div></article>`;
}
// Campaña de promoción: visitas y cuentas nuevas por publicación (origen), red, variante A/B y aplicación.
function campaignTable(title, rows, columns, empty) {
  if (!rows?.length) return `<h3>${esc(title)}</h3><p class="muted">${esc(empty)}</p>`;
  return `<h3>${esc(title)}</h3><div class="campaign-table"><table><thead><tr>${columns.map(([label]) => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${columns.map(([, value]) => `<td>${esc(String(value(row)))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function renderCampaign(campaign) {
  const top = counts => Object.entries(counts || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, count]) => `${name} (${count})`).join(', ') || '—';
  const variants = row => Object.entries(row.variants || {}).map(([variant, counts]) => `${variant.toUpperCase()}: ${counts.visits}/${counts.accounts}`).join(' · ') || '—';
  const totals = (campaign?.days || []).reduce((sum, day) => ({ visits: sum.visits + day.visits, accounts: sum.accounts + day.accounts }), { visits: 0, accounts: 0 });
  $('#dashboard-campaign').innerHTML = `<div class="toolbar"><div><h2>Campaña</h2><p class="muted">Visitas y cuentas nuevas según la publicación de la que llegan (enlaces con ?o=…). Últimos 30 días: ${totals.visits} visitas y ${totals.accounts} cuentas nuevas.</p></div></div>`
    + campaignTable('Por red', campaign?.byNetwork, [['Red', row => row.name], ['Visitas', row => row.visits], ['Cuentas nuevas', row => row.accounts], ['Conversión', row => row.conversion + ' %']], 'Aún no hay visitas de la campaña.')
    + campaignTable('Por ciudad', campaign?.byCity, [['Ciudad', row => row.name], ['Visitas', row => row.visits], ['Cuentas nuevas', row => row.accounts], ['Conversión', row => row.conversion + ' %']], 'Aún no hay publicaciones con ciudad (p. ej. th-madrid).')
    + campaignTable('Prueba A/B', campaign?.byVariant, [['Variante', row => row.name], ['Visitas', row => row.visits], ['Cuentas nuevas', row => row.accounts], ['Conversión', row => row.conversion + ' %']], 'Aún no hay publicaciones con variante (v=a, v=b…).')
    + campaignTable('Desde qué aplicación se abre el enlace', campaign?.byApp, [['Aplicación', row => row.name], ['Visitas', row => row.visits]], 'Aún no hay datos.')
    + campaignTable('Por publicación', campaign?.origins, [['Publicación', row => row.origin], ['Red', row => row.network], ['Ciudad', row => row.city], ['Visitas', row => row.visits], ['Cuentas nuevas', row => row.accounts], ['Conversión', row => row.conversion + ' %'], ['A/B (visitas/cuentas)', variants], ['Aplicaciones', row => top(row.apps)], ['Dispositivos', row => top(row.devices)], ['Última visita', row => row.last || '—']], 'Aún no hay publicaciones con visitas.');
}
async function refreshDashboard(key) {
  const response = await fetch('/api/admin/dashboard/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key }, body: JSON.stringify({ groupIds: Object.keys(saved) }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se han podido actualizar las cifras.');
  return result;
}
async function loadDashboard(key) {
  const response = await fetch('/api/admin/dashboard', { headers: { 'X-Admin-Key': key } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo abrir el tablero.');
  dashboardData = data;
  $('#dashboard-status').textContent = 'Datos actualizados.';
  $('#dashboard-data').innerHTML = [['groups', data.activeGroups], ['users', data.uniqueMembers], ['dailyUsers', data.averageDailyUsers], ['activities', data.currentActivities], ['signups', data.currentSignups], ['locations', data.locations.length]].map(([key, value]) => dashboardCard(key, value)).join('');
  renderDashboardExplanation();
  renderDashboardInsights(data);
  renderCampaign(data.campaign);
  $('#dashboard-groups').innerHTML = `<div class="toolbar"><div><h2>Grupos creados</h2><p class="muted">Actualiza los datos de todos los grupos registrados.</p></div><button type="button" class="secondary" id="refresh-dashboard">Actualizar datos reales</button></div>${data.groups?.length ? `<div class="agenda-list">${data.groups.map(dashboardGroup).join('')}</div>` : '<p class="muted">Pulsa “Actualizar datos reales” para incorporar los grupos existentes.</p>'}`;
  $('#dashboard-locations').innerHTML = `<div class="toolbar"><h2>Fichas de locales</h2><button type="button" class="secondary" id="enrich-places">Completar fichas pendientes</button></div><p class="muted">Consulta hasta 20 locales sin ficha en cada actualización. Las personas apuntadas reflejan inscripciones; podrás confirmar asistencia real cuando incorporemos ese paso.</p>${data.locations.length ? `<div class="agenda-list">${data.locations.map(location => `<article class="card location-card"><div><h3>${esc(location.google?.name || location.place)}</h3><p>${esc(location.city)}</p></div>${locationCounts(location)}${googlePlaceDetails(location)}<a class="map-link" href="${esc(location.google?.mapsUrl || mapsUrl(`${location.place}, ${location.city}`, location.location))}" target="_blank" rel="noopener noreferrer">Abrir ficha en Google Maps ↗</a></article>`).join('')}</div>` : '<p class="muted">Aún no hay locales registrados.</p>'}`;
  renderDashboardMap(data.locations);
}
const reportKinds = { group: 'este grupo', event: 'esta quedada', comment: 'este comentario', member: 'esta persona', message: 'este mensaje', post: 'esta publicación', profile: 'este perfil', dm: 'este mensaje privado' };
document.addEventListener('click', event => {
  const button = event.target.closest('[data-report]');
  if (!button || !group) return;
  showReport(button.dataset.report, button.dataset.target || '');
});
$('#report-close').onclick = () => $('#report-dialog').close();
$('#report-form').onsubmit = event => {
  event.preventDefault();
  const body = Object.fromEntries(new FormData(event.currentTarget));
  action(async () => { const result = ['post', 'profile', 'dm'].includes(body.kind) ? await wall.sendReport(body) : await api(body.kind === 'message' ? '/chat/report' : '/report', 'POST', body); $('#report-dialog').close(); notice(result.message || 'Denuncia enviada.'); });
};
// Noticias de @quedario: se carga el archivo del día, se revisa cada una y se aprueba.
async function loadNews(key) {
  const send = async body => { const response = await fetch('/api/admin/noticias', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key }, body: JSON.stringify(body) }), data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo completar.'); return data; };
  const { waiting, planned, published } = await send({ action: 'ver' }), box = $('#dashboard-news');
  const kinds = { izquierdas: 'Izquierdas y avances sociales', derechas: 'PP y Vox', cultura: 'Cultura y convocatorias' }, when = at => esc(dateTimeLabel(new Date(at)));
  const source = item => `<p class="muted">${esc(item.source)} · ${esc(item.date.split('-').reverse().join('/'))}${item.again ? ' · repetida' : ''} · <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Abrir la fuente</a></p>`;
  const row = (item, label, act) => `<article class="card news-item"><p class="eyebrow">${label}</p><textarea maxlength="400" aria-label="Texto de la noticia">${esc(item.text)}</textarea>${source(item)}<div class="actions"><button type="button" class="secondary" data-news="editar" data-id="${item.id}">Guardar cambios</button><button type="button" class="secondary danger" data-news="${act}" data-id="${item.id}">${act === 'retirar' ? 'Retirar del muro' : 'No publicar'}</button></div></article>`;
  box.innerHTML = `<div class="toolbar"><h2>Noticias de @quedario <span class="muted">${waiting.length} por revisar</span></h2></div><p class="muted">La tanda diaria sale sola. Aquí puedes corregir o retirar una ya publicada o evitar que salga una programada.</p><label>Cargar otras noticias a mano<input type="file" id="news-file" accept=".json,application/json"></label>${waiting.length ? `<div class="actions"><button type="button" data-news="aprobar">Aprobar las ${waiting.length}</button></div><div class="agenda-list">${waiting.map(item => `<article class="card news-item" data-item="${item.id}"><p class="eyebrow">${esc(kinds[item.kind])}</p><textarea maxlength="400" aria-label="Texto de la noticia">${esc(item.text)}</textarea>${source(item)}${item.note ? `<p class="news-note"><strong>Ojo:</strong> ${esc(item.note)}</p>` : ''}<div class="actions"><button type="button" data-news="aprobar" data-id="${item.id}">Aprobar</button><button type="button" class="secondary" data-news="descartar" data-id="${item.id}">Descartar</button></div></article>`).join('')}</div>` : '<p class="muted">No hay noticias por revisar.</p>'}${planned.length ? `<details open><summary>Programadas (${planned.length})</summary><div class="agenda-list">${planned.map(item => row(item, 'Saldrá el ' + when(item.at), 'descartar')).join('')}</div></details>` : ''}${published.length ? `<details open><summary>Publicadas (${published.length})</summary><div class="agenda-list">${published.map(item => row(item, 'Publicada el ' + when(item.at), 'retirar')).join('')}</div></details>` : ''}`;
  const run = body => action(async () => { const result = await send(body); await loadNews(key); notice(result.done); });
  $('#news-file').onchange = event => action(async () => { let items; try { items = JSON.parse(await event.target.files[0].text()); } catch { throw new Error('Ese archivo no es de noticias.'); } const result = await send({ action: 'cargar', items }); await loadNews(key); notice(result.done); });
  box.onclick = event => {
    const button = event.target.closest('[data-news]'); if (!button) return;
    const { news, id } = button.dataset;
    if (news === 'editar') { run({ action: news, id, text: button.closest('article').querySelector('textarea').value }); return; }
    if (news !== 'aprobar') { if (news !== 'retirar' || confirm('¿Retirar esta noticia del muro?')) run({ action: news, id }); return; }
    const cards = [...box.querySelectorAll('[data-item]')].filter(card => !id || card.dataset.item === id);
    if (!id && !confirm(`¿Aprobar las ${cards.length} noticias? Saldrán repartidas durante el día.`)) return;
    run({ action: 'aprobar', items: cards.map(card => ({ id: card.dataset.item, text: card.querySelector('textarea').value })) });
  };
}
async function loadReports(key) {
  const response = await fetch('/api/admin/reports', { headers: { 'X-Admin-Key': key } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las denuncias.');
  const actionLabel = { group: 'Cerrar el grupo', event: 'Eliminar la quedada', comment: 'Eliminar el comentario', member: 'Expulsar del grupo', message: 'Eliminar el mensaje', post: 'Eliminar la publicación', profile: 'Suspender el perfil' };
  const kindLabel = { group: 'Grupo', event: 'Quedada', comment: 'Comentario', member: 'Persona', message: 'Mensaje del chat', post: 'Publicación del muro', profile: 'Perfil del muro', dm: 'Mensaje privado' };
  $('#dashboard-reports').innerHTML = `<div class="toolbar"><h2>Denuncias <span class="muted">${data.pending === 1 ? '1 pendiente' : `${data.pending} pendientes`}</span></h2></div>${data.reports.length ? `<div class="agenda-list">${data.reports.map(report => `<article class="card report-card report-${esc(report.status)}"><p class="eyebrow">${esc(kindLabel[report.kind] || report.kind)} · ${esc(report.reasonLabel)} · ${esc(report.status)}</p><h3>${esc(report.content?.title || '')}</h3>${report.content?.detail ? `<p>${esc(report.content.detail)}</p>` : ''}${report.content?.eventTitle ? `<p class="muted">En la quedada: ${esc(report.content.eventTitle)}</p>` : ''}${Array.from({ length: Number(report.content?.photos) || 0 }, (item, index) => `<button type="button" class="secondary" data-report-photo="${esc(report.id)}" data-n="${index}">Ver foto ${index + 1}</button>`).join(' ')}${report.content?.photo ? `<p><button type="button" class="secondary" data-report-photo="${esc(report.id)}">Ver la foto denunciada</button></p>` : ''}${report.content?.hasImage ? '<p class="muted">La quedada tiene imagen: revísala en el grupo.</p>' : ''}${report.note ? `<p><strong>Nota:</strong> ${esc(report.note)}</p>` : ''}<p class="muted">Grupo «${esc(report.groupName)}»${report.slug ? ` · <a href="/${esc(report.slug)}" target="_blank" rel="noopener">abrir</a>` : ''} · Denuncia de ${esc(report.reporterName)} (${esc(report.reporterEmail)}) · ${esc(dateTimeLabel(new Date(report.createdAt)))}</p>${report.action ? `<p class="muted">Acción: ${esc(report.action)}</p>` : ''}${report.content?.authorToken ? `<p><button type="button" class="secondary danger" data-report-act="${report.authorBlocked ? 'unblock' : 'block'}" data-report-id="${esc(report.id)}">${report.authorBlocked ? 'Desbloquear la cuenta' : 'Bloquear la cuenta entera'}</button></p>` : ''}${report.status === 'pendiente' ? `<div class="actions"><button type="button" data-report-act="moderate" data-report-id="${esc(report.id)}">${actionLabel[report.kind]}</button><button type="button" class="secondary" data-report-act="dismiss" data-report-id="${esc(report.id)}">Descartar</button></div>` : ''}</article>`).join('')}</div>` : '<p class="muted">No hay denuncias.</p>'}`;
  $('#dashboard-reports').onclick = event => {
    const picture = event.target.closest('[data-report-photo]');
    if (picture) { action(async () => { const result = await fetch('/api/admin/reports/act', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key }, body: JSON.stringify({ id: picture.dataset.reportPhoto, action: 'foto', n: Number(picture.dataset.n) || 0 }) }); if (!result.ok) throw new Error('La foto ya no está disponible.'); const reader = new FileReader(); reader.onload = () => { $('#chat-photo-big').src = reader.result; $('#chat-photo-dialog').showModal(); }; reader.readAsDataURL(await result.blob()); }); return; }
    const button = event.target.closest('[data-report-act]');
    if (!button) return;
    if (button.dataset.reportAct === 'block' && !confirm('¿Bloquear la cuenta entera? No podrá usar nada de Quedario y su muro dejará de verse. No se borra nada y puedes desbloquearla después.')) return;
    if (button.dataset.reportAct === 'moderate' && !confirm(`¿${button.textContent}? No se puede deshacer.`)) return;
    action(async () => {
      const result = await fetch('/api/admin/reports/act', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key }, body: JSON.stringify({ id: button.dataset.reportId, action: button.dataset.reportAct }) });
      const answer = await result.json();
      if (!result.ok) throw new Error(answer.error || 'No se pudo completar.');
      await loadReports(key);
      notice(answer.report?.action || 'Denuncia actualizada.');
    });
  };
}
$('#dashboard-form').onsubmit = event => { event.preventDefault(); action(async () => {
  const key = event.currentTarget.elements.key.value;
  const result = await refreshDashboard(key);
  await loadDashboard(key);
  await loadNews(key);
  await loadReports(key);
  $('#dashboard-status').textContent = `Cifras reales actualizadas: ${result.synced} de ${result.found} grupos sincronizados.`;
}); };
$('#create-capitals').onclick = () => {
  const key = $('#dashboard-form').elements.key.value;
  if (!key) { $('#dashboard-status').textContent = 'Escribe primero la clave privada del tablero.'; return; }
  if (!confirm('¿Crear los grupos públicos de las 52 capitales a nombre de tu cuenta? Los que ya existan se dejan como están.')) return;
  action(async () => {
    let from = 0, created = 0, skipped = 0;
    for (;;) {
      const response = await fetch('/api/admin/capitales', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key }, body: JSON.stringify({ from }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No se han podido crear los grupos.');
      created += result.created.length; skipped += result.skipped.length; from = result.next;
      $('#dashboard-status').textContent = `Creando grupos de capitales: ${from} de ${result.total}…`;
      if (result.done) break;
    }
    $('#dashboard-status').textContent = `Grupos de capitales: ${created} creados y ${skipped} ya existían.`;
  });
};
$('#dashboard-data').onclick = event => {
  const button = event.target.closest('[data-metric]');
  if (!button) return;
  renderDashboardExplanation(button.dataset.metric);
  document.getElementById(button.dataset.target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('#dashboard-insights').onclick = event => {
  const button = event.target.closest('[data-chart]');
  if (!button) return;
  dashboardChart = button.dataset.chart;
  renderTimelineChart();
};
$('#dashboard-groups').onclick = event => {
  if (event.target.id !== 'refresh-dashboard') return;
  action(async () => {
    const key = $('#dashboard-form').elements.key.value;
    const result = await refreshDashboard(key);
    await loadDashboard(key);
    $('#dashboard-status').textContent = `Cifras reales actualizadas: ${result.synced} de ${result.found} grupos sincronizados.`;
  });
};
$('#dashboard-locations').onclick = event => {
  if (event.target.id !== 'enrich-places') return;
  action(async () => {
    const key = $('#dashboard-form').elements.key.value;
    const response = await fetch('/api/admin/dashboard/enrich', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se han podido completar las fichas.');
    await loadDashboard(key);
    $('#dashboard-status').textContent = result.checked ? `${result.completed} fichas completadas de ${result.checked} consultadas.` : 'No hay fichas pendientes para completar.';
  });
};

$('#settings').onclick = () => {
  const form = $('#settings-form');
  form.elements.name.value = group.name; form.elements.city.value = group.city || ''; form.elements.access.value = group.access;
  // Quién puede entrar lo decide quien creó el grupo; los grupos generales de ciudad son siempre abiertos.
  form.elements.access.disabled = !group.creator || group.general;
  $('#access-note').textContent = group.general ? 'Los grupos generales de ciudad son siempre abiertos.' : group.creator ? 'Los miembros actuales siguen dentro aunque lo cambies.' : 'Solo puede cambiarlo quien creó el grupo.';
  $('#settings-dialog').showModal();
};
// Cerca de mí: la ubicación se usa solo en este dispositivo para calcular distancias; no se envía a Quedario.
let nearPosition = null;
const distanceKm = (a, b) => { const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad; const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
// Mapa de «cerca de mí»: muestra dónde te ubica, el radio elegido y los grupos; el punto se puede mover a mano.
let nearMap, nearMarker, nearCircle, nearGroupsLayer, nearTimer;
function setNearPosition(lat, lon) {
  nearPosition = { lat, lon };
  if (nearMarker) { nearMarker.setLatLng([lat, lon]); nearCircle.setLatLng([lat, lon]); nearMap.fitBounds(nearCircle.getBounds(), { padding: [10, 10] }); }
  clearTimeout(nearTimer); nearTimer = setTimeout(loadOpenGroups, 250);
}
function showNearMap() {
  $('#near-panel').hidden = false;
  if (!window.L) { $('#near-status').textContent = 'No se ha podido cargar el mapa. Busca por ciudad.'; return; }
  const center = [nearPosition.lat, nearPosition.lon], radius = Number($('#near-km').value) * 1000;
  if (!nearMap) {
    nearMap = window.L.map('near-map').setView(center, 7);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 18 }).addTo(nearMap);
    nearCircle = window.L.circle(center, { radius, color: '#c1121f', weight: 1, fillOpacity: 0.08 }).addTo(nearMap);
    nearMarker = window.L.marker(center, { draggable: true, title: 'Tu ubicación' }).addTo(nearMap);
    nearGroupsLayer = window.L.layerGroup().addTo(nearMap);
    nearMarker.on('dragend', () => { const point = nearMarker.getLatLng(); setNearPosition(point.lat, point.lng); });
    nearMap.on('click', event => setNearPosition(event.latlng.lat, event.latlng.lng));
  } else { nearMarker.setLatLng(center); nearCircle.setLatLng(center).setRadius(radius); }
  setTimeout(() => { nearMap.invalidateSize(); nearMap.fitBounds(nearCircle.getBounds(), { padding: [10, 10] }); }, 50);
}
function drawNearGroups(groups) {
  if (!nearGroupsLayer) return;
  nearGroupsLayer.clearLayers();
  for (const item of groups) window.L.circleMarker([item.lat, item.lon], { radius: 7, color: '#4f1375', fillColor: '#6a1b9a', fillOpacity: 0.9, weight: 2 }).bindPopup(`<strong>${esc(item.name)}</strong><br>${esc(item.city || '')}<br><a href="/${esc(item.slug)}">Entrar al grupo →</a>`).addTo(nearGroupsLayer);
}
$('#near-me').onclick = () => {
  if (nearPosition) { nearPosition = null; $('#near-me').textContent = '📍 Cerca de mí'; $('#near-status').textContent = ''; $('#near-panel').hidden = true; loadOpenGroups(); return; }
  $('#near-me').textContent = '✕ Quitar «cerca de mí»'; $('#open-groups-city').value = '';
  const fallback = message => { nearPosition = { lat: 40.4168, lon: -3.7038 }; $('#near-km').value = '1000'; $('#near-km-label').textContent = 'toda España'; showNearMap(); loadOpenGroups().then(() => { $('#near-status').textContent = message; }); };
  if (!navigator.geolocation) return fallback('Este dispositivo no permite usar la ubicación: mueve el punto del mapa hasta donde estés.');
  $('#near-status').textContent = 'Buscando tu ubicación…';
  navigator.geolocation.getCurrentPosition(position => {
    nearPosition = { lat: position.coords.latitude, lon: position.coords.longitude };
    showNearMap(); loadOpenGroups();
  }, () => fallback('No se ha podido obtener tu ubicación (revisa el permiso). Mueve el punto del mapa hasta donde estés.'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
};
$('#near-km').oninput = () => {
  const km = Number($('#near-km').value);
  $('#near-km-label').textContent = km >= 1000 ? 'toda España' : km + ' km';
  if (nearCircle) { nearCircle.setRadius(km * 1000); nearMap.fitBounds(nearCircle.getBounds(), { padding: [10, 10] }); }
  if (nearPosition) { clearTimeout(nearTimer); nearTimer = setTimeout(loadOpenGroups, 250); }
};
let openGroupsTimer;
async function loadOpenGroups() {
  const list = $('#open-groups-list');
  try {
    const response = await fetch('/api/grupos-abiertos?' + new URLSearchParams({ ciudad: nearPosition ? '' : $('#open-groups-city').value.trim() }));
    let { groups = [] } = await response.json();
    if (nearPosition) {
      const km = Number($('#near-km').value), everywhere = km >= 1000;
      groups = groups.filter(item => Number.isFinite(item.lat)).map(item => ({ ...item, km: distanceKm(nearPosition, item) })).filter(item => everywhere || item.km <= km).sort((a, b) => a.km - b.km);
      drawNearGroups(groups);
      $('#near-status').textContent = `${groups.length === 1 ? '1 grupo' : groups.length + ' grupos'} ${everywhere ? 'en toda España' : 'a menos de ' + km + ' km'}. Tu ubicación solo se usa en este dispositivo.`;
    }
    list.innerHTML = groups.slice(0, 100).map(item => `<a class="card saved-link" href="/${esc(item.slug)}"><h3>${esc(item.name)}</h3><p class="muted">${item.city ? esc(item.city) + ' · ' : ''}${Number.isFinite(item.km) ? (item.km < 1 ? 'a menos de 1 km · ' : 'a ' + Math.round(item.km) + ' km · ') : ''}${item.members === 1 ? '1 miembro' : item.members + ' miembros'}</p><p>${item.upcoming ? (item.upcoming === 1 ? '1 quedada próxima' : item.upcoming + ' quedadas próximas') + ' · ' + esc(dayLabel(new Date(item.next))) : 'Sin quedadas todavía: ¡propón la primera!'}</p><span class="muted">${item.access === 'solicitud' ? 'Solicitar entrada →' : 'Entrar al grupo →'}</span></a>`).join('') || (nearPosition ? '<p class="muted">No hay grupos abiertos tan cerca. Prueba con más distancia o busca por ciudad.</p>' : '<p class="muted">Todavía no hay grupos abiertos en esa ciudad.</p>');
  } catch { list.innerHTML = '<p class="muted">No se han podido cargar los grupos abiertos.</p>'; }
}
$('#open-groups-city').addEventListener('input', () => { clearTimeout(openGroupsTimer); openGroupsTimer = setTimeout(loadOpenGroups, 350); });
// Planes rápidos: el formulario se abre medio rellenado; falta la fecha exacta y el sitio.
const quickPlans = {
  cena: { title: 'Cena para conocernos', category: 'cena', weekday: 5, hour: 21, minute: 0, capacity: 10, comment: 'Primera quedada del grupo. Buscamos un sitio asequible y céntrico: ¿alguna propuesta?' },
  cerveza: { title: 'Unas cervezas para conocernos', category: 'cerveza', weekday: 6, hour: 13, minute: 0, capacity: 12, comment: 'Unas cañas tranquilas para ponernos cara. ¡Apúntate y trae a quien quieras!' },
  ruta: { title: 'Ruta por la sierra', category: 'ruta', weekday: 0, hour: 9, minute: 0, capacity: 15, comment: 'Ruta fácil, para todos los niveles. Agua, calzado cómodo y algo de comer. Podemos compartir coche.' }
};
document.querySelectorAll('[data-quick]').forEach(button => button.onclick = () => {
  const plan = quickPlans[button.dataset.quick];
  openEventDialog();
  const form = $('#event-form'), date = new Date();
  date.setDate(date.getDate() + ((plan.weekday - date.getDay() + 7) % 7 || 7));
  date.setHours(plan.hour, plan.minute, 0, 0);
  form.elements.title.value = plan.title; form.elements.category.value = plan.category; form.elements.capacity.value = plan.capacity;
  form.elements.city.value = group.city || ''; form.elements.comment.value = plan.comment;
  form.elements.date.value = localInputDate(date); form.elements.endDate.value = localInputDate(date);
  updateDetail();
  form.elements.place.focus();
  $('#event-status').textContent = group.general ? 'Revisa la fecha, escribe el sitio y para qué edades es: con eso ya puedes crear la quedada.' : 'Revisa la fecha y escribe el sitio: con eso ya puedes crear la quedada.';
});
$('#settings-close').onclick = () => $('#settings-dialog').close();
$('#settings-form').onsubmit = event => {
  event.preventDefault(); const form = event.target, access = form.elements.access.value, changed = !form.elements.access.disabled && access !== group.access;
  if (changed && access === 'abierto' && !confirm('¿Abrir el grupo? Aparecerá en «Grupos abiertos», cualquiera con cuenta podrá ver sus quedadas y miembros, y se aceptarán las solicitudes pendientes.')) return;
  action(async () => {
    group = await api('/settings', 'PATCH', {name: form.elements.name.value, city: form.elements.city.value});
    if (changed) group = await api('/access', 'PATCH', {access});
    remember(); render(); $('#settings-dialog').close(); notice('Ajustes guardados.');
  });
};
$('#members').onclick = event => {
  const expel = event.target.closest('[data-expel]');
  if (expel) { if (!confirm('¿Expulsar a este miembro? Perderá el acceso y se eliminarán sus inscripciones, liberando sus plazas.')) return; action(async () => { group = await api('/members/' + expel.dataset.expel, 'DELETE'); render(); }); return; }
  const button = event.target.closest('[data-member]'); if (!button) return;
  if (!confirm(button.dataset.admin === 'true' ? '¿Nombrar administrador? Podrá aprobar entradas y cambiar el nombre y los permisos del grupo.' : '¿Retirar los permisos de administración?')) return;
  action(async () => { group = await api('/admins', 'PATCH', {memberId:button.dataset.member, admin:button.dataset.admin === 'true'}); remember(); render(); });
};
$('#group-status').onclick = () => { const closed = !group.closed; if (!confirm(closed ? '¿Cerrar el grupo? Se conservará para consulta y se bloquearán nuevas entradas e inscripciones.' : '¿Reabrir el grupo para admitir entradas e inscripciones?')) return; action(async () => { group = await api('/status', 'PATCH', {closed}); render(); $('#settings-dialog').close(); notice(closed ? 'Grupo cerrado.' : 'Grupo reabierto.'); }); };
$('#slug-alternatives').onclick = event => { const button = event.target.closest('[data-slug]'); if (button) { $('#group-form').elements.slug.value = button.dataset.slug; notice('Enlace seleccionado. Pulsa Crear grupo para continuar.'); } };
$('#delete-group').onclick = () => { const name = prompt('Borrado definitivo: se eliminarán las quedadas, miembros y ajustes. Escribe el nombre exacto del grupo para confirmar: ' + group.name); if (name === null) return; if (name !== group.name) { notice('El nombre no coincide. No se ha borrado nada.'); return; } action(async () => { await api('', 'DELETE', {confirmName:name}); forgetGroup(id); $('#settings-dialog').close(); group = null; history.replaceState(null, '', '/'); await route(); notice('Grupo borrado por completo.'); }); };
const eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
document.querySelectorAll('input[type="password"]').forEach((input, index) => {
  input.id ||= 'password-field-' + index;
  const wrap = document.createElement('span'); wrap.className = 'password-field'; input.before(wrap); wrap.append(input);
  const button = document.createElement('button'); button.type = 'button'; button.className = 'password-eye'; button.innerHTML = eye; button.setAttribute('aria-controls', input.id);
  const update = () => { const visible = input.type === 'text'; button.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña'); button.title = visible ? 'Ocultar contraseña' : 'Mostrar contraseña'; button.setAttribute('aria-pressed', String(visible)); };
  button.onclick = () => { input.type = input.type === 'password' ? 'text' : 'password'; update(); }; wrap.append(button); update(); input.form.addEventListener('reset', () => { input.type = 'password'; update(); });
});
let account;
function accountInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  return parts.slice(0, 2).map(part => part[0]).join('').toLocaleUpperCase('es-ES');
}
function renderAccount() {
  const button = $('#account');
  button.hidden = !account; $('#google-home').hidden = !!account;
  if (!account) { button.textContent = '◯'; $('#account-content').innerHTML = ''; return; }
  button.innerHTML = account.picture ? `<img src="${esc(account.picture)}" alt="">` : esc(accountInitials(account.name));
  button.setAttribute('aria-label', `Cuenta de ${account.name}`);
  $('#account-content').innerHTML = `<p><strong>${esc(account.name)}</strong><br><span class="muted">${esc(account.email)}</span></p><label>Foto de perfil<input id="profile-photo" type="file" accept="image/*"></label><p class="muted">Se reduce automáticamente a WebP antes de guardarla.</p><button id="logout" class="secondary">Cerrar sesión</button>${account.consent ? '<details class="delete-account"><summary>Retirar mi permiso de privacidad</summary><p class="muted">Se borra tu perfil del muro con todo lo que has publicado, dejas de recibir avisos y no podrás usar Quedario hasta que vuelvas a aceptar. Lo que hayas escrito dentro de los grupos sigue allí.</p><button id="withdraw-consent" class="secondary danger">Retirar mi permiso</button></details>' : ''}<details class="delete-account"><summary>Eliminar mi cuenta</summary><p class="muted">Se borran tu cuenta, tu correo, tu foto, tu lista de grupos, tus sesiones y tu perfil del muro con todo lo que has publicado. Tu nombre puede seguir apareciendo en las quedadas a las que te apuntaste; los grupos los gestiona su administrador. No se puede deshacer.</p><button id="delete-account" class="secondary danger">Eliminar mi cuenta para siempre</button></details>`;
  if (account.consent) $('#withdraw-consent').onclick = () => { if (!confirm('¿Retirar tu permiso? Se borrará tu perfil del muro con todo lo que has publicado. No se puede deshacer.')) return; action(async () => { const response = await fetch('/api/auth/retirar', { method: 'POST', headers: {'Content-Type':'application/json'}, body: '{}' }), data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'No se ha podido retirar el permiso.'); leaveView(); account = data.account; saved = {}; renderAccount(); $('#account-dialog').close(); history.replaceState(null, '', '/'); showConsent(); notice('Has retirado tu permiso.'); }); };
  $('#delete-account').onclick = () => { if (!confirm('¿Seguro que quieres eliminar tu cuenta de Quedario? No se puede deshacer.')) return; action(async () => { const response = await fetch('/api/auth/delete', { method: 'POST', headers: {'Content-Type':'application/json'} }); if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'No se ha podido eliminar la cuenta.'); account = null; saved = {}; renderAccount(); $('#account-dialog').close(); history.replaceState(null, '', '/'); showLogin(); $('#login-status').textContent = 'Tu cuenta se ha eliminado.'; }); };
  $('#logout').onclick = () => action(async () => { leaveView(); await fetch('/api/auth/logout', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ endpoint: await pushEndpoint() }) }); account = null; saved = {}; renderAccount(); $('#account-dialog').close(); history.replaceState(null, '', '/'); showLogin(); });
  $('#profile-photo').onchange = event => action(async () => { const file = event.target.files[0]; if (!file) return; const picture = await compressProfilePhoto(file); const response = await fetch('/api/auth/profile', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ picture }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo guardar la foto.'); account = data.account; renderAccount(); });
}
async function compressProfilePhoto(file) {
  if (!file.type.startsWith('image/')) throw new Error('Selecciona una imagen.');
  const image = await createImageBitmap(file), side = Math.min(256, image.width, image.height), canvas = document.createElement('canvas'); canvas.width = side; canvas.height = side;
  const context = canvas.getContext('2d'), scale = Math.max(side / image.width, side / image.height); context.drawImage(image, (side - image.width * scale) / 2, (side - image.height * scale) / 2, image.width * scale, image.height * scale);
  return canvas.toDataURL('image/webp', 0.78);
}
async function googleCredential(response) {
  const result = await fetch('/api/auth/google', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ credential: response.credential, campaign: window.quedarioCampana?.() || null }) });
  const data = await result.json(); if (!result.ok) throw new Error(data.error || 'No se pudo iniciar sesión.');
  await signedIn(data.account);
}
// Registro obligatorio: sin sesión solo se ve la pantalla de entrada. La dirección pedida se guarda para volver a ella.
function showLogin() {
  $('#consent').hidden = true;
  closedView();
  $('#login').hidden = false;
  renderLoginButton();
}
// Con sesión pero sin permiso: solo se puede aceptar, salir o borrar la cuenta.
function showConsent(data) {
  if (account) { account.consent = false; if (data?.blocked) account.blocked = true; }
  const blocked = !!account?.blocked;
  $('#consent-ask').hidden = blocked; $('#consent-blocked').hidden = !blocked;
  renderAccount();
  closedView();
  $('#login').hidden = true; $('#consent').hidden = false; typeBirth(false);
  $('#consent-status').textContent = '';
}
function closedView() {
  showMain(''); wall.forget();
  for (const section of ['#home', '#group', '#locked', '#members-section', '#dashboard', '#my-agenda']) $(section).hidden = true;
  $('#new-event-mobile').hidden = true;
  const target = location.pathname + location.hash;
  if (target !== '/') sessionStorage.setItem('quedario.afterLogin', target);
}
const birth = birthPicker($('#birth-wheels'), $('#consent-form').elements.birthDate);
function typeBirth(on) { $('#birth-wheels').hidden = on; $('#birth-typed').hidden = !on; $('#birth-switch').textContent = on ? 'Usar las ruedas' : 'Prefiero escribirla'; birth.reset(); }
$('#birth-switch').onclick = () => typeBirth(!$('#birth-wheels').hidden);
$('#consent-form').onsubmit = event => { event.preventDefault(); action(async () => {
  const form = event.target, status = $('#consent-status');
  if (!form.elements.birthDate.value) { status.textContent = 'Elige el día, el mes y el año en que naciste.'; return; }
  const response = await fetch('/api/auth/consentimiento', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ birthDate: form.elements.birthDate.value, accept: form.elements.accept.checked }) }), data = await response.json().catch(() => ({}));
  if (data.login) { account = null; renderAccount(); return showLogin(); }
  if (!response.ok) { status.textContent = data.error || 'No se ha podido guardar. Inténtalo de nuevo.'; return; }
  form.reset(); $('#consent').hidden = true; await signedIn(data.account);
}); };
$('#blocked-leave').onclick = $('#consent-leave').onclick = () => $('#logout').click();
$('#consent-delete').onclick = () => $('#delete-account').click();
let googleReady = false;
function renderLoginButton() {
  if (!googleReady) return;
  $('#login-google').innerHTML = '';
  google.accounts.id.renderButton($('#login-google'), { theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'pill', locale: 'es' });
}
// Traspasa a la cuenta los grupos que este navegador usaba antes del registro obligatorio (permisos, planes e inscripciones incluidos).
async function migrateLegacyGroups() {
  const ids = Object.keys(legacySaved).filter(groupId => /^[a-f0-9-]{36}$/.test(groupId));
  if (!ids.length) return;
  await Promise.all(ids.map(groupId => fetch(`/api/groups/${groupId}`, { headers: {'X-Participant':token} }).catch(() => {})));
  legacySaved = {}; localStorage.removeItem('quedario.groups');
}
async function signedIn(newAccount) {
  account = newAccount; renderAccount();
  if (!account.consent) return showConsent();
  syncPush();
  $('#login-status').textContent = 'Preparando tus grupos…';
  await migrateLegacyGroups();
  $('#login-status').textContent = '';
  const target = sessionStorage.getItem('quedario.afterLogin'); sessionStorage.removeItem('quedario.afterLogin');
  history.replaceState(null, '', target || '/');
  await route();
  notice(`Hola, ${account.name}. Verás tus grupos y quedadas en cualquier dispositivo.`);
}
async function setupAuth() {
  const [config, me] = await Promise.all([fetch('/api/auth/config').then(response => response.json()), fetch('/api/auth/me').then(response => response.json())]);
  account = me.account; renderAccount(); if (account?.consent) syncPush();
  $('#dev-login').hidden = !config.devLogin;
  $('#review-login').hidden = !config.reviewLogin;
  if (config.devLogin) { $('#google-home').hidden = true; return; } // Google solo admite quedario.com; en local se entra con el formulario de pruebas.
  if (!config.googleClientId) { if (!config.devLogin) $('#login-status').textContent = 'El acceso con Google aún no está disponible. Vuelve a intentarlo más tarde.'; return; }
  const script = document.createElement('script'); script.src = 'https://accounts.google.com/gsi/client'; script.async = true;
  script.onload = () => { google.accounts.id.initialize({ client_id: config.googleClientId, callback: response => action(() => googleCredential(response)), auto_select: false }); googleReady = true; renderLoginButton(); };
  script.onerror = () => { $('#login-status').textContent = 'No se ha podido cargar el acceso con Google. Comprueba tu conexión y recarga la página.'; };
  document.head.append(script);
}
$('#dev-login').onsubmit = event => { event.preventDefault(); action(async () => {
  const response = await fetch('/api/auth/dev', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ ...Object.fromEntries(new FormData(event.target)), campaign: window.quedarioCampana?.() || null }) });
  const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo entrar.');
  await signedIn(data.account);
}); };
$('#review-form').onsubmit = event => { event.preventDefault(); action(async () => {
  const response = await fetch('/api/auth/review', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(Object.fromEntries(new FormData(event.target))) });
  const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || 'No se pudo entrar.');
  event.target.reset(); await signedIn(data.account);
}); };
$('#account').onclick = () => { $('#account-dialog').showModal(); };
$('#account-close').onclick = () => $('#account-dialog').close();
window.addEventListener('hashchange', route);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
setupAuth().catch(() => { $('#login-status').textContent = 'No se ha podido comprobar tu sesión. Comprueba tu conexión y recarga la página.'; }).finally(route);
