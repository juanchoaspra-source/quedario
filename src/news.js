// Noticias de la cuenta oficial @quedario: la tanda del día (src/noticias.json) sale sola y repartida; desde el tablero se pueden retirar o cargar otras a mano.
export const OFFICIAL = 'oficial:quedario';
export const OFFICIAL_PROFILE = { handle: 'quedario', name: 'Quedario', bio: '' };
export const NEWS_KINDS = { izquierdas: 'Izquierdas y avances sociales', derechas: 'PP y Vox', cultura: 'Cultura y convocatorias' };
const MINUTE = 60000, MAX_TEXT = 500;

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
// Las repetidas se presentan como lo que son, con su fecha.
export const newsPost = news => `${news.again ? `📌 Por si te la perdiste (${dayLabel(news.date)}): ` : ''}${news.text}\n\n${news.source} · ${dayLabel(news.date)}\n${news.url}`;

// Una noticia cada hora, de 9 a 23 h de Madrid; las que no caben siguen al día siguiente. Si hace más de una hora de la última, la primera sale ya.
export function newsTimes(count, now = Date.now(), last = 0) {
  const HOUR = 60 * MINUTE, clock = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' });
  const closed = at => { const hour = Number(clock.format(at)); return hour < 9 || hour >= 23; };
  const times = [];
  for (let at = last + HOUR; times.length < count; at += HOUR) {
    if (at <= now) at = now; else while (closed(at)) at = Math.floor(at / HOUR) * HOUR + HOUR;
    times.push(at);
  }
  return times;
}
