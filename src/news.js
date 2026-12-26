// Noticias de la cuenta oficial @quedario: la tanda del día (src/noticias.json) sale sola y repartida; desde el tablero se pueden retirar o cargar otras a mano.
export const OFFICIAL = 'oficial:quedario';
export const OFFICIAL_PROFILE = { handle: 'quedario', name: 'Quedario', bio: 'Noticias elegidas con mirada de izquierdas. Resúmenes hechos con IA, siempre con enlace a la fuente. ¿Ves un error? Denúncialo.' };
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

// Reparte la tanda desde ahora hasta las 21 h de Madrid, con 15 minutos como mínimo y 90 como máximo entre una y otra.
export function newsTimes(count, now = Date.now(), last = 0) {
  const [hour, minute] = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).split(':').map(Number);
  const gap = Math.min(90, Math.max(15, Math.floor((21 * 60 - hour * 60 - minute) / count))) * MINUTE;
  const start = Math.max(now, last ? last + gap : 0);
  return Array.from({ length: count }, (item, index) => start + index * gap);
}
