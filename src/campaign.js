// Recuento anónimo de la campaña de promoción: de qué publicación (origen) y variante (A/B)
// llegan las visitas y las cuentas nuevas. No guarda IP, nombres, correos ni identificadores.
export const MAX_ORIGINS = 300;

export const cleanOrigin = value => {
  const origin = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return /^[a-z0-9][a-z0-9-]{0,47}$/.test(origin) ? origin : '';
};
export const cleanVariant = value => {
  const variant = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return /^[a-z]$/.test(variant) ? variant : '';
};

const APPS_BY_AGENT = [
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, 'Facebook'],
  [/Instagram/i, 'Instagram'],
  [/Barcelona/i, 'Threads'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/TwitterAndroid|Twitter for/i, 'X'],
  [/Telegram/i, 'Telegram'],
  [/WhatsApp/i, 'WhatsApp']
];
const APPS_BY_REFERRER = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)threads\.(net|com)$/, 'Threads'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)reddit\.com$/, 'Reddit'],
  [/(^|\.)whatsapp\.com$/, 'WhatsApp'],
  [/(^|\.)(t\.me|telegram\.org)$/, 'Telegram'],
  [/(^|\.)google\.[a-z.]+$/, 'Google']
];
const referrerHost = value => {
  try { return new URL(String(value || '')).hostname.toLowerCase(); } catch { return ''; }
};

// Aplicación desde la que se abre el enlace: primero por el navegador integrado de la app, después por la página de procedencia.
export function detectApp(userAgent, referrer) {
  const agent = String(userAgent || '');
  for (const [pattern, name] of APPS_BY_AGENT) if (pattern.test(agent)) return name;
  const host = referrerHost(referrer);
  if (host && !/(^|\.)quedario\.com$/.test(host)) {
    for (const [pattern, name] of APPS_BY_REFERRER) if (pattern.test(host)) return name;
    return 'Otra web';
  }
  return 'Sin procedencia (WhatsApp, enlace copiado…)';
}

export function detectDevice(userAgent) {
  const agent = String(userAgent || '');
  if (/Android/i.test(agent)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(agent)) return 'iPhone o iPad';
  return 'Ordenador';
}

const NETWORKS = { fb: 'Facebook', ig: 'Instagram', x: 'X', th: 'Threads', li: 'LinkedIn', tt: 'TikTok', wa: 'WhatsApp', tg: 'Telegram', rd: 'Reddit', pr: 'Prensa', web: 'Web', invitacion: 'Invitaciones' };
export const networkOf = origin => NETWORKS[String(origin).split('-')[0]] || 'Otros';

// Ciudad: segundo tramo del código (p. ej. fb-madrid-el-tardeo → Madrid). Ordenadas por población.
const CITIES = { madrid: 'Madrid', barcelona: 'Barcelona', bcn: 'Barcelona', valencia: 'Valencia', sevilla: 'Sevilla', zaragoza: 'Zaragoza', malaga: 'Málaga', murcia: 'Murcia', palma: 'Palma', laspalmas: 'Las Palmas', bilbao: 'Bilbao', alicante: 'Alicante', cordoba: 'Córdoba', valladolid: 'Valladolid', vigo: 'Vigo', gijon: 'Gijón', hospitalet: "L'Hospitalet", vitoria: 'Vitoria', coruna: 'A Coruña', granada: 'Granada', elche: 'Elche', oviedo: 'Oviedo', asturias: 'Asturias', tenerife: 'Tenerife', pamplona: 'Pamplona', santander: 'Santander', sansebastian: 'San Sebastián', salamanca: 'Salamanca', burgos: 'Burgos', leon: 'León', cadiz: 'Cádiz', espana: 'Toda España' };
export const cityOf = origin => CITIES[String(origin).split('-')[1]] || 'Sin ciudad';

const emptyEntry = () => ({ visits: 0, accounts: 0, variants: {}, apps: {}, devices: {}, first: '', last: '' });
const today = when => new Date(when || Date.now()).toISOString().slice(0, 10);

function bump(stats, origin, variant, field, when) {
  stats.campaign ??= { origins: {}, daily: {} };
  const origins = stats.campaign.origins;
  if (!origins[origin] && Object.keys(origins).length >= MAX_ORIGINS) origin = 'otros';
  const entry = origins[origin] ??= emptyEntry();
  const day = today(when);
  entry[field]++;
  if (variant) { const counts = entry.variants[variant] ??= { visits: 0, accounts: 0 }; counts[field]++; }
  if (!entry.first) entry.first = day;
  entry.last = day;
  const daily = stats.campaign.daily[day] ??= { visits: 0, accounts: 0 };
  daily[field]++;
  return entry;
}

export function recordCampaignVisit(stats, event) {
  const origin = cleanOrigin(event.origin);
  if (!origin) return;
  const entry = bump(stats, origin, cleanVariant(event.variant), 'visits', event.at);
  const app = typeof event.app === 'string' ? event.app.slice(0, 60) : '';
  const device = typeof event.device === 'string' ? event.device.slice(0, 30) : '';
  if (app) entry.apps[app] = (entry.apps[app] || 0) + 1;
  if (device) entry.devices[device] = (entry.devices[device] || 0) + 1;
}

// Cuenta nueva: se atribuye a la publicación de la que llegó (o a «sin-campana» si no vino de ninguna).
export function recordCampaignAccount(stats, event) {
  const origin = cleanOrigin(event.origin) || 'sin-campana';
  bump(stats, origin, cleanVariant(event.variant), 'accounts', event.at);
}

export function trimCampaign(stats, keepDays = 400) {
  const cutoff = new Date(Date.now() - keepDays * 86400000).toISOString().slice(0, 10);
  for (const day of Object.keys(stats.campaign?.daily || {})) if (day < cutoff) delete stats.campaign.daily[day];
}

const rate = (accounts, visits) => visits ? Math.round((accounts / visits) * 1000) / 10 : 0;
export function campaignSummary(stats) {
  const origins = Object.entries(stats.campaign?.origins || {}).map(([origin, entry]) => ({
    origin, network: origin === 'sin-campana' ? 'Sin campaña' : networkOf(origin), city: cityOf(origin),
    visits: entry.visits, accounts: entry.accounts, conversion: rate(entry.accounts, entry.visits),
    variants: entry.variants, apps: entry.apps, devices: entry.devices, first: entry.first, last: entry.last
  })).sort((a, b) => b.accounts - a.accounts || b.visits - a.visits || a.origin.localeCompare(b.origin));
  const group = key => {
    const totals = {};
    for (const item of origins) for (const [name, counts] of key(item)) {
      const total = totals[name] ??= { name, visits: 0, accounts: 0 };
      total.visits += counts.visits; total.accounts += counts.accounts;
    }
    return Object.values(totals).map(total => ({ ...total, conversion: rate(total.accounts, total.visits) })).sort((a, b) => b.accounts - a.accounts || b.visits - a.visits);
  };
  const byNetwork = group(item => [[item.network, item]]);
  const byCity = group(item => item.origin === 'sin-campana' ? [] : [[item.city, item]]);
  const byVariant = group(item => Object.entries(item.variants || {}).map(([variant, counts]) => [variant.toUpperCase(), counts]));
  const apps = {};
  for (const item of origins) for (const [app, count] of Object.entries(item.apps || {})) apps[app] = (apps[app] || 0) + count;
  const byApp = Object.entries(apps).map(([name, visits]) => ({ name, visits })).sort((a, b) => b.visits - a.visits);
  const days = Array.from({ length: 30 }, (_, index) => {
    const day = new Date(Date.now() - (29 - index) * 86400000).toISOString().slice(0, 10);
    return { day, ...(stats.campaign?.daily?.[day] || { visits: 0, accounts: 0 }) };
  });
  return { origins, byNetwork, byCity, byVariant, byApp, days };
}
