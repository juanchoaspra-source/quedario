// Noticias de la cuenta oficial @quedario: la tanda del día (src/noticias.json) sale sola y repartida; desde el tablero se pueden retirar o cargar otras a mano.
import { cityTags } from './cities.js';
export const OFFICIAL = 'oficial:quedario';
export const OFFICIAL_PROFILE = { handle: 'quedario', name: 'Quedario', bio: '' };
export const NEWS_KINDS = { izquierdas: 'Izquierdas y avances sociales', derechas: 'PP y Vox', cultura: 'Cultura y convocatorias' };
// Etiquetas que lleva cada publicación de la cuenta oficial, según el tipo de noticia.
export const NEWS_TAGS = { derechas: '#liosPPVOX #NosRobanElFuturo', izquierdas: '#AvancesSociales', cultura: '' };
const MINUTE = 60000, MAX_TEXT = 640;

const line = (value, size) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, size) : '';
const dayLabel = day => day.split('-').reverse().join('/');
// Una noticia válida: resumen propio, medio, enlace seguro y fecha del original.
export function newsInput(item, now = new Date()) {
  const text = line(item?.text, 400), source = line(item?.source, 60), date = line(item?.date, 10), kind = Object.hasOwn(NEWS_KINDS, item?.kind) ? item.kind : null;
  let url; try { url = new URL(item?.url); } catch { url = null; }
  if (!text) throw new Error('Falta el texto de una noticia.');
  if (url?.protocol !== 'https:' || url.username || url.href.length > 300 || !source) throw new Error(`Falta la fuente o su enlace: «${text.slice(0, 50)}».`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || Date.parse(date) > now.getTime() + 86400000) throw new Error(`Falta la fecha de la noticia: «${text.slice(0, 50)}».`);
  if (!kind) throw new Error(`Falta el tipo de noticia: «${text.slice(0, 50)}».`);
  const news = { text, source, url: url.href, date, kind, note: line(item.note, 400), again: item.again ? 1 : 0 };
  if (newsPost(news).length > MAX_TEXT) throw new Error(`Es demasiado larga: «${text.slice(0, 50)}».`);
  return news;
}
export const newsTags = news => [...(NEWS_TAGS[news.kind] || '').split(' ').filter(Boolean), ...cityTags(news.text)].join(' ');
// Las repetidas se presentan como lo que son, con su fecha.
export const newsPost = news => `${news.again ? `📌 Por si te la perdiste (${dayLabel(news.date)}): ` : ''}${news.text}\n\n${news.source} · ${dayLabel(news.date)}\n${news.url}${newsTags(news) ? '\n\n' + newsTags(news) : ''}`;

// De 9 a 23 h de Madrid, una cada hora salvo que la tanda pida otro ritmo; las que no caben siguen al día siguiente. Si ya toca, la primera sale ahora.
export function newsTimes(count, now = Date.now(), last = 0, every = 60, night = false) {
  const HOUR = 60 * MINUTE, step = every * MINUTE, clock = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' });
  const closed = at => { const hour = Number(clock.format(at)); return hour < 9 || hour >= 23; };
  const times = [];
  for (let at = last + step; times.length < count; at += step) {
    if (at <= now) at = now; else while (!night && closed(at)) at = Math.floor(at / HOUR) * HOUR + HOUR;
    times.push(at);
  }
  return times;
}
// Página abierta de cada noticia (quedario.com/n/…): se puede leer y compartir sin cuenta.
const esc = value => String(value).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
const short = (value, size) => value.length <= size ? value : value.slice(0, size - 1).replace(/\s+\S*$/, '') + '…';
const page = (title, head, body) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#c1121f"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><title>${esc(title)} · Quedario</title>${head}<link rel="stylesheet" href="/style.css?v=app-26"></head><body><main class="news-page">${body}</main></body></html>`;
export function newsPage(news) {
  const title = short(news.text, 110), about = `${news.source} · ${dayLabel(news.date)}`, url = `https://quedario.com/n/${news.post}`;
  const meta = Object.entries({ 'og:type': 'article', 'og:site_name': 'Quedario', 'og:locale': 'es_ES', 'og:title': title, 'og:description': about, 'og:url': url, 'og:image': 'https://quedario.com/og.png', 'og:image:width': '1024', 'og:image:height': '500' }).map(([name, value]) => `<meta property="${name}" content="${esc(value)}">`).join('');
  return page(title, `<meta name="description" content="${esc(short(news.text, 200))}"><link rel="canonical" href="${url}"><meta name="twitter:card" content="summary_large_image">${meta}`,
    `<a class="back" href="/">← Quedario</a><article class="panel"><p class="muted">${esc(about)}</p><p class="news-text">${esc(news.text)}</p>${newsTags(news) ? `<p>${newsTags(news).split(' ').map(tag => `<a href="/#buscar=${encodeURIComponent(tag)}">${tag}</a>`).join(' ')}</p>` : ''}<p><a class="button-link button" href="${esc(news.url)}" target="_blank" rel="noopener noreferrer">Leer la noticia en ${esc(news.source)}</a></p></article><section class="panel"><h2>Coméntala en Quedario</h2><p>Un muro para opinar y grupos para quedar con gente de tu ciudad. Gratis y sin anuncios.</p><p><a class="button-link button secondary" href="/#p=${news.post}">Entrar en Quedario</a></p></section>`);
}
export const newsGone = () => page('Noticia no disponible', '<meta name="robots" content="noindex">', '<a class="back" href="/">← Quedario</a><section class="panel"><h1>Esta noticia ya no está disponible</h1><p><a href="/#muro">Ver el muro de Quedario</a></p></section>');
