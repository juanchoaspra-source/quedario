import { denied } from './consent.js';
import dailyNews from './noticias.json' with { type: 'json' };
import { text, eventInput, enroll, addComment, editComment, publicGroup, ageFits } from './domain.js';
import { CAPITALS, cityCoords } from './cities.js';
import { migrate, isAdmin, isMember, canRead, ensureMember, linkLegacyIdentity, setAccess, groupPreview, createInvite, requestEntry, resolveRequest, leaveGroup } from './access.js';
import { slugify, namesRequest } from './names.js';
import { analyticsRequest } from './analytics.js';
import { cleanOrigin, cleanVariant, detectApp, detectDevice } from './campaign.js';
import { rateLimit } from './limits.js';
import { authRequest } from './auth.js';
import { assetLinks } from './assetlinks.js';
import { REVIEW_EMAIL, REVIEW_NAME, reviewLoginEnabled, reviewCredentialsMatch } from './review.js';
import { Reports, reportSnapshot, moderate, reportsRequest, REPORT_KINDS, REPORT_REASONS } from './reports.js';
import { Chat, chatRequest, chatOrder } from './chat.js';
import { Push, pushRequest } from './push.js';
import { Wall, wallRequest, wallOrder } from './wall.js';
import { newsPage, newsGone } from './news.js';
export { Reports, Chat, Push, Wall };
export { Names } from './names.js';
export { Dashboard } from './analytics.js';
export { Limits } from './limits.js';
export { Auth } from './auth.js';
const securityHeaders = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Content-Security-Policy': "default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self' https://accounts.google.com/gsi/client https://unpkg.com; style-src 'self' https://accounts.google.com/gsi/style https://unpkg.com; img-src 'self' data: https://lh3.googleusercontent.com https://*.tile.openstreetmap.org https://unpkg.com; connect-src 'self' wss://quedario.com https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/ https://www.google.com"
};
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { ...securityHeaders, ...headers } });
const groupPlatform = value => ['whatsapp', 'telegram', 'facebook', 'otro'].includes(value) ? value : 'whatsapp';
// Cuenta nueva: se atribuye a la publicación de la campaña de la que llegó la persona (sin guardar quién es).
async function recordNewAccount(env, result, campaign) {
  if (!result?.created) return;
  await analyticsRequest(env, { type: 'campaign-account', origin: cleanOrigin(campaign?.o), variant: cleanVariant(campaign?.v) }).catch(() => {});
}
function secure(response) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(securityHeaders)) if (!headers.has(name)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
export default {
  // Cada diez minutos se entrega la tanda de noticias al muro, que la publica una sola vez.
  async scheduled(event, env) { await wallOrder(env, 'tanda', dailyNews); },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/.well-known/assetlinks.json') return new Response(JSON.stringify(assetLinks()), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
    const shared = url.pathname.match(/^\/n\/(\d{1,12})\/?$/);
    if (shared && ['GET', 'HEAD'].includes(request.method)) {
      const { news } = await (await wallOrder(env, 'noticia', { id: Number(shared[1]) })).json();
      return secure(new Response(news ? newsPage(news) : newsGone(), { status: news ? 200 : 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } }));
    }
    if (!url.pathname.startsWith('/api/')) return secure(await env.ASSETS.fetch(request));
    if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({ error: 'Origen no permitido.' }, 403);
    if (request.method !== 'GET' && !request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) return json({ error: 'El contenido debe ser JSON.' }, 415);
    const bodyLimit = url.pathname === '/api/auth/profile' ? 120000 : url.pathname.includes('/events') ? 200000 : url.pathname.endsWith('/chat/messages') ? 900000 : url.pathname === '/api/muro/posts' ? 1800000 : url.pathname === '/api/muro/yo' ? 200000 : 16384;
    if (Number(request.headers.get('Content-Length')) > bodyLimit) return json({ error: 'Petición demasiado grande.' }, 413);
    const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (url.pathname === '/api/auth/config' && request.method === 'GET') return json({ googleClientId: env.GOOGLE_CLIENT_ID || '', devLogin: env.DEV_LOGIN === '1' && ['localhost', '127.0.0.1'].includes(url.hostname), reviewLogin: reviewLoginEnabled(env) });
    const session = request.headers.get('Cookie')?.match(/(?:^|;\s*)quedario_session=([^;]+)/)?.[1];
    if (url.pathname === '/api/auth/me' && request.method === 'GET') return json(await (await authRequest(env, '/resolve', { session })).json());
    if (url.pathname === '/api/me/groups' && request.method === 'GET') {
      const result = await (await authRequest(env, '/groups', { session })).json();
      if (result.consent) return json(result, 403);
      return result.groups ? json(result) : json({ error: 'Inicia sesión para ver tus grupos.', login: true }, 401);
    }
    // Acceso de pruebas solo para el servidor local (wrangler dev --var DEV_LOGIN:1). Nunca se activa en quedario.com.
    if (url.pathname === '/api/auth/dev' && request.method === 'POST') {
      if (env.DEV_LOGIN !== '1' || !['localhost', '127.0.0.1'].includes(url.hostname)) return json({ error: 'Ruta no encontrada.' }, 404);
      const { name, email, campaign } = await request.json();
      const result = await (await authRequest(env, '/login', { provider: 'dev', subject: String(email || name), email, name })).json();
      await recordNewAccount(env, result, campaign);
      return json({ account: result.account }, 200, { 'Set-Cookie': `quedario_session=${result.raw}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax` });
    }
    // Acceso de revisión para Google Play (ver src/review.js). Sin el secreto REVIEW_LOGIN_PASSWORD no existe.
    if (url.pathname === '/api/auth/review' && request.method === 'POST') {
      if (!reviewLoginEnabled(env)) return json({ error: 'Ruta no encontrada.' }, 404);
      const limit = await rateLimit(env, 'review-login', clientKey, 10, 15 * 60000);
      if (!limit.allowed) return json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, 429, { 'Retry-After': String(limit.retryAfter) });
      const { email, password } = await request.json();
      if (!await reviewCredentialsMatch(env, email, password)) return json({ error: 'Usuario o contraseña incorrectos.' }, 401);
      const result = await (await authRequest(env, '/login', { provider: 'review', subject: 'google-play', email: REVIEW_EMAIL, name: REVIEW_NAME })).json();
      return json({ account: result.account }, 200, { 'Set-Cookie': `quedario_session=${result.raw}; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax` });
    }
    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      // Al cerrar sesión, este dispositivo deja de recibir los avisos de la cuenta.
      const { endpoint } = await request.json().catch(() => ({}));
      const owner = endpoint && (await (await authRequest(env, '/resolve', { session })).json()).account;
      if (owner) await pushRequest(env, '/unsubscribe', { accountId: owner.id, endpoint });
      const result = await (await authRequest(env, '/logout', { session })).json();
      return json(result, 200, { 'Set-Cookie': 'quedario_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' });
    }
    if (url.pathname === '/api/auth/delete' && request.method === 'POST') {
      const owner = (await (await authRequest(env, '/resolve', { session })).json()).account;
      const result = await (await authRequest(env, '/delete', { session })).json();
      if (result.deleted && owner) { await pushRequest(env, '/forget', { accountId: owner.id }); await wallOrder(env, 'olvidar', { account: owner.id }); }
      if (!result.deleted) return json({ error: 'Inicia sesión para eliminar tu cuenta.', login: true }, 401);
      return json(result, 200, { 'Set-Cookie': 'quedario_session=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax' });
    }
    // Consentimiento y mayoría de edad: sin ellos, la cuenta solo puede aceptar, salir o borrarse.
    if (url.pathname === '/api/auth/consentimiento' && request.method === 'POST') {
      const limit = await rateLimit(env, 'consent', clientKey, 60, 3600000);
      if (!limit.allowed) return json({ error: 'Demasiados intentos. Inténtalo más tarde.' }, 429, { 'Retry-After': String(limit.retryAfter) });
      const { birthDate, accept } = await request.json().catch(() => ({}));
      const response = await authRequest(env, '/consent', { session, birthDate, accept }), data = await response.json();
      if (response.ok && !data.account) return json({ error: 'Inicia sesión para continuar.', login: true }, 401);
      return json(data, response.status);
    }
    // Retirar el permiso borra el perfil del muro con lo publicado y los avisos; la cuenta queda parada.
    if (url.pathname === '/api/auth/retirar' && request.method === 'POST') {
      const data = await (await authRequest(env, '/withdraw', { session })).json();
      if (!data.withdrawn) return json({ error: 'Inicia sesión para continuar.', login: true }, 401);
      await pushRequest(env, '/forget', { accountId: data.account.id }); await wallOrder(env, 'olvidar', { account: data.account.id });
      return json(data);
    }
    if (url.pathname === '/api/auth/profile' && request.method === 'POST') {
      const result = await (await authRequest(env, '/profile', { session, picture: (await request.json()).picture })).json();
      return json(result, result.consent ? 403 : result.error ? 400 : 200);
    }
    if (url.pathname === '/api/auth/google' && request.method === 'POST') {
      if (!env.GOOGLE_CLIENT_ID) return json({ error: 'El acceso con Google aún no está configurado.' }, 503);
      const { credential, campaign } = await request.json();
      if (typeof credential !== 'string' || credential.length > 4096) return json({ error: 'Credencial de Google no válida.' }, 400);
      const verified = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      const profile = await verified.json();
      if (!verified.ok || profile.aud !== env.GOOGLE_CLIENT_ID || profile.email_verified !== 'true' || !profile.sub) return json({ error: 'Google no ha podido verificar esta cuenta.' }, 401);
      const result = await (await authRequest(env, '/login', { subject: profile.sub, email: profile.email, name: profile.name || profile.email, picture: profile.picture || '' })).json();
      await recordNewAccount(env, result, campaign);
      return json({ account: result.account }, 200, { 'Set-Cookie': `quedario_session=${result.raw}; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax` });
    }
    // Visita llegada desde una publicación de la campaña (?o=origen&v=variante). Solo se suman contadores.
    if (url.pathname === '/api/campana/visita' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const origin = cleanOrigin(body.o);
      if (!origin) return json({ ok: false }, 400);
      const limit = await rateLimit(env, 'campaign-visit', clientKey, 20, 60 * 60000);
      if (!limit.allowed) return json({ ok: true });
      const agent = request.headers.get('User-Agent') || '';
      await analyticsRequest(env, { type: 'campaign-visit', origin, variant: cleanVariant(body.v), app: detectApp(agent, typeof body.ref === 'string' ? body.ref.slice(0, 300) : ''), device: detectDevice(agent) });
      return json({ ok: true });
    }
    // Grupos generales de las capitales: los crea, a nombre de la cuenta que ha iniciado sesión, quien tiene la clave del tablero.
    // Va por tandas para no pasar el límite de peticiones de Cloudflare; el tablero repite hasta terminar.
    if (url.pathname === '/api/admin/capitales' && request.method === 'POST') {
      if (!env.ADMIN_DASHBOARD_KEY || request.headers.get('X-Admin-Key') !== env.ADMIN_DASHBOARD_KEY) return json({ error: 'Acceso privado no autorizado.' }, 401);
      const auth = session ? await (await authRequest(env, '/resolve', { session })).json() : null;
      if (!auth?.account?.id) return json({ error: 'Inicia sesión en Quedario con tu cuenta para crear los grupos a tu nombre.', login: true }, 401);
      const { from = 0 } = await request.json().catch(() => ({}));
      const start = Math.max(0, Math.min(CAPITALS.length, Number(from) || 0)), batch = CAPITALS.slice(start, start + 8);
      const created = [], skipped = [];
      const { groups: listed = [] } = await (await namesRequest(env, '/public', {})).json();
      const internalHeaders = { 'Content-Type': 'application/json', 'X-Admin-Key': env.ADMIN_DASHBOARD_KEY, 'X-Participant': auth.account.id };
      for (const [city, name] of batch) {
        const slug = slugify(name);
        let existing = await (await namesRequest(env, '/resolve', { slug })).json();
        // Un grupo público con el mismo nombre (por ejemplo, uno renombrado) se reutiliza y recibe también este enlace.
        const sameName = !existing.id && listed.find(entry => entry.name === name);
        if (sameName) { await namesRequest(env, '/claim', { slug, id: sameName.id }); existing = { id: sameName.id }; }
        if (existing.id) {
          await env.GROUPS.get(env.GROUPS.idFromName(existing.id)).fetch(new Request(`https://groups/api/groups/${existing.id}/make-general`, { method: 'POST', headers: internalHeaders, body: JSON.stringify({ city }) }));
          skipped.push(slug); continue;
        }
        const groupId = crypto.randomUUID();
        const response = await env.GROUPS.get(env.GROUPS.idFromName(groupId)).fetch(new Request(`https://groups/api/groups/${groupId}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...internalHeaders, 'X-Account-Name': encodeURIComponent(auth.account.name || '') }, body: JSON.stringify({ name, city, slug, platform: 'otro', public: true, general: true }) }));
        const data = await response.json();
        if (!response.ok) return json({ error: `${name}: ${data.error || 'no se pudo crear'}`, created, skipped }, 400);
        await authRequest(env, '/remember', { accountId: auth.account.id, groupId, name: data.name, slug: data.slug });
        created.push(data.slug);
      }
      const next = start + batch.length;
      return json({ created, skipped, next, total: CAPITALS.length, done: next >= CAPITALS.length });
    }
    if (url.pathname === '/api/grupos-abiertos' && request.method === 'GET') {
      const limit = await rateLimit(env, 'open-groups', clientKey, 120, 60000);
      if (!limit.allowed) return json({ error: 'Demasiadas consultas. Inténtalo más tarde.' }, 429, { 'Retry-After': String(limit.retryAfter) });
      const { groups = [] } = await (await namesRequest(env, '/public', {})).json();
      return json({ groups: openGroups(groups, (url.searchParams.get('ciudad') || '').slice(0, 80)) });
    }
    const named=url.pathname.match(/^\/api\/resolve\/([a-z0-9-]{1,65})$/);
    if(named && request.method==='GET') {
      const limit = await rateLimit(env, 'resolve', clientKey, 120, 60000);
      if (!limit.allowed) return json({ error: 'Demasiadas consultas. Inténtalo más tarde.' }, 429, { 'Retry-After': String(limit.retryAfter) });
      const response=await namesRequest(env,'/resolve',{slug:named[1]});
      return json(await response.json(),response.status);
    }
    if (url.pathname === '/api/admin/dashboard' && request.method === 'GET') {
      if (!env.ADMIN_DASHBOARD_KEY || request.headers.get('X-Admin-Key') !== env.ADMIN_DASHBOARD_KEY) return json({ error: 'Acceso privado no autorizado.' }, 401);
      return secure(await env.ANALYTICS.get(env.ANALYTICS.idFromName('private-dashboard')).fetch(new Request('https://analytics/dashboard')));
    }
    if (url.pathname === '/api/admin/dashboard/enrich' && request.method === 'POST') {
      if (!env.ADMIN_DASHBOARD_KEY || request.headers.get('X-Admin-Key') !== env.ADMIN_DASHBOARD_KEY) return json({ error: 'Acceso privado no autorizado.' }, 401);
      return secure(await env.ANALYTICS.get(env.ANALYTICS.idFromName('private-dashboard')).fetch(new Request('https://analytics/enrich', { method: 'POST' })));
    }
    if (url.pathname === '/api/admin/dashboard/refresh' && request.method === 'POST') {
      if (!env.ADMIN_DASHBOARD_KEY || request.headers.get('X-Admin-Key') !== env.ADMIN_DASHBOARD_KEY) return json({ error: 'Acceso privado no autorizado.' }, 401);
      const directory = await namesRequest(env, '/list', {});
      const { ids: registeredIds = [] } = await directory.json();
      const body = await request.json().catch(() => ({}));
      const savedIds = Array.isArray(body.groupIds) ? body.groupIds : [];
      const ids = [...new Set([...registeredIds, ...savedIds].filter(groupId => typeof groupId === 'string' && /^[a-f0-9-]{36}$/.test(groupId)))].slice(0, 300);
      const results = await Promise.allSettled(ids.map(groupId => env.GROUPS.get(env.GROUPS.idFromName(groupId)).fetch(new Request(`https://groups/api/groups/${groupId}/dashboard-sync`, { method: 'POST', headers: { 'X-Admin-Key': env.ADMIN_DASHBOARD_KEY } }))));
      const synced = results.filter(result => result.status === 'fulfilled' && result.value.ok).length;
      return json({ ok: true, found: ids.length, synced });
    }
    if (url.pathname === '/api/admin/noticias' && request.method === 'POST') {
      if (!env.ADMIN_DASHBOARD_KEY || request.headers.get('X-Admin-Key') !== env.ADMIN_DASHBOARD_KEY) return json({ error: 'Acceso privado no autorizado.' }, 401);
      return secure(await wallOrder(env, 'noticias', await request.json().catch(() => ({}))));
    }
    if (url.pathname.startsWith('/api/admin/reports')) {
      if (!env.ADMIN_DASHBOARD_KEY || request.headers.get('X-Admin-Key') !== env.ADMIN_DASHBOARD_KEY) return json({ error: 'Acceso privado no autorizado.' }, 401);
      if (url.pathname === '/api/admin/reports' && request.method === 'GET') {
        const listed = await (await reportsRequest(env, '/list')).json();
        const { blocked } = await (await authRequest(env, '/blocked', { ids: listed.reports.map(report => report.content?.authorToken).filter(Boolean) })).json();
        for (const report of listed.reports) report.authorBlocked = blocked.includes(report.content?.authorToken);
        return json(listed);
      }
      if (url.pathname === '/api/admin/reports/act' && request.method === 'POST') {
        const body = await request.json();
        const { report } = await (await reportsRequest(env, '/get', { id: body.id })).json();
        if (!report) return json({ error: 'Denuncia no encontrada.' }, 404);
        // Bloquear la cuenta de quien lo escribió: se cierran sus chats y avisos y se oculta su muro, sin borrar nada.
        if (body.action === 'block' || body.action === 'unblock') {
          const accountId = report.content?.authorToken, on = body.action === 'block';
          if (!accountId) return json({ error: 'No se sabe de qué cuenta es.' }, 409);
          const answer = await authRequest(env, '/block', { accountId, on }), result = await answer.json();
          if (!answer.ok) return json(result, answer.status);
          await wallOrder(env, 'cuenta', { account: accountId, on });
          if (on) { await pushRequest(env, '/forget', { accountId }); await Promise.allSettled(result.groups.map(groupId => chatOrder(env, groupId, 'cortar', { token: accountId }))); }
          return json(await (await reportsRequest(env, '/update', { id: report.id, action: on ? 'Cuenta bloqueada mientras se revisa.' : 'Cuenta desbloqueada.' })).json());
        }
        const onWall = ['post', 'profile', 'dm'].includes(report.kind), about = { kind: report.kind, id: report.targetId };
        if (body.action === 'foto' && onWall) return secure(await wallOrder(env, 'foto', { ...about, n: body.n }));
        if (body.action === 'dismiss' && onWall) await wallOrder(env, 'resolver', { ...about, remove: false });
        if (body.action === 'foto' && report.kind === 'message') return secure(await chatOrder(env, report.groupId, 'foto', { id: report.targetId }));
        if (body.action === 'dismiss' && report.kind === 'message') await chatOrder(env, report.groupId, 'resolver', { id: report.targetId, remove: false });
        if (body.action === 'dismiss') return json(await (await reportsRequest(env, '/update', { id: report.id, status: 'descartada', action: 'Sin acción: no incumple las normas.' })).json());
        if (body.action !== 'moderate') return json({ error: 'Acción no válida.' }, 400);
        if (onWall || report.kind === 'message') {
          const answer = await (onWall ? wallOrder(env, 'resolver', { ...about, remove: true }) : chatOrder(env, report.groupId, 'resolver', { id: report.targetId, remove: true })), result = await answer.json();
          if (!answer.ok) return json(result, answer.status);
          return json(await (await reportsRequest(env, '/update', { id: report.id, status: 'resuelta', action: result.done })).json());
        }
        const response = await env.GROUPS.get(env.GROUPS.idFromName(report.groupId)).fetch(new Request(`https://groups/api/groups/${report.groupId}/moderate`, { method: 'POST', headers: { 'X-Admin-Key': env.ADMIN_DASHBOARD_KEY }, body: JSON.stringify({ kind: report.kind, targetId: report.targetId }) }));
        const result = await response.json();
        if (!response.ok) return json(result, response.status);
        return json(await (await reportsRequest(env, '/update', { id: report.id, status: 'resuelta', action: result.done })).json());
      }
      return json({ error: 'Ruta no encontrada.' }, 404);
    }
    // Avisos en este dispositivo.
    if (url.pathname === '/api/avisos' && (request.method === 'GET' || request.method === 'POST')) {
      const owner = session ? (await (await authRequest(env, '/resolve', { session })).json()).account : null;
      if (!owner) return json({ error: 'Inicia sesión para continuar.', login: true }, 401);
      if (!owner.consent) return json(denied(owner), 403);
      if (request.method === 'GET') return json(await (await pushRequest(env, '/key')).json());
      const body = await request.json().catch(() => ({}));
      const answer = await pushRequest(env, body.subscription ? '/subscribe' : '/unsubscribe', { accountId: owner.id, subscription: body.subscription, endpoint: body.endpoint });
      return json(await answer.json(), answer.status);
    }
    if (url.pathname.startsWith('/api/muro/')) {
      const owner = session ? (await (await authRequest(env, '/resolve', { session })).json()).account : null;
      if (!owner) return json({ error: 'Inicia sesión para continuar.', login: true }, 401);
      if (!owner.consent) return json(denied(owner), 403);
      return wallRoute(request, env, url, owner);
    }
    const match = url.pathname.match(/^\/api\/groups\/([a-f0-9-]{36})(?:\/.*)?$/);
    if (!match) return json({ error: 'Ruta no encontrada.' }, 404);
    // Registro obligatorio: sin sesión no se puede ver, crear ni modificar ningún grupo.
    const auth = session ? await (await authRequest(env, '/resolve', { session })).json() : null;
    if (!auth?.account?.id) return json({ error: 'Inicia sesión para continuar.', login: true }, 401);
    if (!auth.account.consent) return json(denied(auth.account), 403);
    if (['chat-access', 'event-card'].includes(url.pathname.split('/')[4])) return json({ error: 'Ruta no encontrada.' }, 404); // Solo la usa el servidor.
    if (url.pathname.split('/')[4] === 'chat') return chatRoute(request, env, url, match[1], auth.account);
    if (request.method === 'POST' && url.pathname === `/api/groups/${match[1]}`) {
      const limit = await rateLimit(env, 'group-create', clientKey, 5, 3600000);
      if (!limit.allowed) return json({ error: 'Has creado demasiados grupos. Inténtalo más tarde.' }, 429, { 'Retry-After': String(limit.retryAfter) });
    }
    const reporting = request.method === 'POST' && url.pathname === `/api/groups/${match[1]}/report`;
    if (reporting) {
      const limit = await rateLimit(env, 'report', auth.account.id, 20, 86400000);
      if (!limit.allowed) return json({ error: 'Has enviado muchas denuncias hoy. Inténtalo mañana.' }, 429);
    }
    if (request.method === 'POST' && url.pathname === `/api/groups/${match[1]}/requests`) {
      const limit = await rateLimit(env, 'group-request', auth.account.id, 30, 86400000);
      if (!limit.allowed) return json({ error: 'Has pedido entrar en muchos grupos hoy. Inténtalo mañana.' }, 429);
    }
    const headers = new Headers(request.headers);
    headers.set('X-Legacy-Participant', request.headers.get('X-Participant') || '');
    headers.set('X-Participant', auth.account.id);
    headers.set('X-Account-Name', encodeURIComponent(auth.account.name || ''));
    headers.set('X-Birth-Year', String(auth.account.birthYear || ''));
    const response = await env.GROUPS.get(env.GROUPS.idFromName(match[1])).fetch(new Request(request, { headers }));
    if (reporting && response.ok) {
      const result = await response.json();
      await reportsRequest(env, '/add', { report: { ...result.report, groupId: match[1], reporterId: auth.account.id, reporterName: auth.account.name || '', reporterEmail: auth.account.email || '' } });
      return json({ ok: true, message: 'Gracias. Hemos recibido la denuncia y la revisaremos lo antes posible.' });
    }
    // Mantiene la lista «Tus grupos» de la cuenta para que se vea igual en cualquier dispositivo.
    const data = await response.clone().json().catch(() => null);
    if (response.ok && data?.name && !data.deleted) await authRequest(env, '/remember', { accountId: auth.account.id, groupId: match[1], name: data.name, slug: data.slug });
    else if (response.ok && data?.pending) await authRequest(env, '/remember', { accountId: auth.account.id, groupId: match[1], name: data.preview.name });
    else if (data?.left || data?.deleted || response.status === 410 || (response.status === 401 && data?.locked && !data.preview)) await authRequest(env, '/forget', { accountId: auth.account.id, groupId: match[1] });
    return secure(response);
  }
};
// Muro: la cuenta ya está comprobada; aquí se filtran rutas, se gestionan las denuncias y se verifica la quedada que se quiera enseñar.
async function wallRoute(request, env, url, account) {
  const path = url.pathname.slice('/api/muro'.length);
  if (path === '/report' && request.method === 'POST') {
    const limit = await rateLimit(env, 'report', account.id, 20, 86400000);
    if (!limit.allowed) return json({ error: 'Has enviado muchas denuncias hoy. Inténtalo mañana.' }, 429);
    const body = await request.json().catch(() => ({}));
    if (!Object.hasOwn(REPORT_REASONS, body.reason) || !['post', 'profile', 'dm'].includes(body.kind)) return json({ error: 'Elige el motivo.' }, 400);
    const copy = await wallOrder(env, 'copia', { kind: body.kind, id: body.targetId, reader: account.id }), { content, targetId, error } = await copy.json();
    if (!copy.ok) return json({ error }, copy.status);
    await reportsRequest(env, '/add', { report: { kind: body.kind, targetId, reason: body.reason, reasonLabel: REPORT_REASONS[body.reason], note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '', groupName: body.kind === 'dm' ? 'Mensajes privados' : 'Muro', slug: '', content, groupId: '', reporterId: account.id, reporterName: account.name || '', reporterEmail: account.email || '' } });
    return json({ ok: true, message: 'Gracias. Hemos recibido la denuncia y la revisaremos lo antes posible.' });
  }
  if (!/^\/(?:yo|feed|buscar|sugerir|actividad|fotos\/\d{1,15}|posts(?:\/\d{1,15}(?:\/(?:gusta|republica))?)?|mensajes(?:\/[a-z0-9_]{3,20}(?:\/(?:acepta|borra|\d{1,15}))?)?|perfil\/[a-z0-9_]{3,20}(?:\/(?:sigue|bloqueo|silencio))?)$/i.test(path)) return json({ error: 'Ruta no encontrada.' }, 404);
  let body;
  if (request.method !== 'GET') {
    let data; try { data = JSON.parse(await request.text() || '{}'); } catch { return json({ error: 'Datos no válidos.' }, 400); }
    if (!data || typeof data !== 'object') return json({ error: 'Datos no válidos.' }, 400);
    delete data.card; // La ficha de la quedada la pone siempre el grupo, no quien publica.
    if (path === '/posts' && data.event) {
      const { groupId, eventId } = data.event;
      if (!/^[a-f0-9-]{36}$/.test(groupId) || !/^[a-f0-9-]{36}$/.test(eventId)) return json({ error: 'Quedada no válida.' }, 400);
      const answer = await env.GROUPS.get(env.GROUPS.idFromName(groupId)).fetch(new Request(`https://groups/api/groups/${groupId}/event-card/${eventId}`, { headers: { 'X-Participant': account.id } })), card = await answer.json();
      if (!answer.ok) return json({ error: card.error || 'Esa quedada no está disponible.' }, 400);
      data.card = card;
    }
    body = JSON.stringify(data);
  }
  return secure(await wallRequest(env, path + url.search, { method: request.method, headers: { 'X-Account': account.id }, ...(body ? { body } : {}) }));
}
// Chat del grupo: primero se pregunta al grupo si la persona es miembro y después se pasa la petición al chat.
async function chatRoute(request, env, url, groupId, account) {
  const path = url.pathname.split('/').slice(5).join('/');
  if (!/^(?:ws|unread|read|notify|reactions|report|messages(?:\/\d{1,15})?|photos\/\d{1,15})$/.test(path)) return json({ error: 'Ruta no encontrada.' }, 404);
  // Una conexión en directo no lleva protección de origen por sí sola: se comprueba aquí.
  if (path === 'ws' && request.headers.get('Origin') !== url.origin) return json({ error: 'Origen no permitido.' }, 403);
  const answer = await env.GROUPS.get(env.GROUPS.idFromName(groupId)).fetch(new Request(`https://groups/api/groups/${groupId}/chat-access`, { headers: { 'X-Participant': account.id } }));
  const access = await answer.json();
  if (!answer.ok) return json(access, answer.status);
  if (!access.member) return json({ error: 'Únete al grupo para ver el chat.', join: true }, 403);
  if (path === 'report') {
    if (request.method !== 'POST') return json({ error: 'Ruta no encontrada.' }, 404);
    const limit = await rateLimit(env, 'report', account.id, 20, 86400000);
    if (!limit.allowed) return json({ error: 'Has enviado muchas denuncias hoy. Inténtalo mañana.' }, 429);
    const body = await request.json().catch(() => ({}));
    if (!Object.hasOwn(REPORT_REASONS, body.reason)) return json({ error: 'Elige el motivo.' }, 400);
    const copy = await chatOrder(env, groupId, 'copia', { id: body.targetId }), { content, error } = await copy.json();
    if (!copy.ok) return json({ error }, copy.status);
    await reportsRequest(env, '/add', { report: { kind: 'message', targetId: String(Number(body.targetId)), reason: body.reason, reasonLabel: REPORT_REASONS[body.reason], note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '', groupName: access.group.name, slug: access.group.slug, content, groupId, reporterId: account.id, reporterName: account.name || '', reporterEmail: account.email || '' } });
    return json({ ok: true, message: 'Gracias. Hemos recibido la denuncia y la revisaremos lo antes posible.' });
  }
  const { members, ...rest } = access, posting = (path === 'messages' && request.method === 'POST') || (path.startsWith('messages/') && request.method === 'PUT');
  const headers = { ...(path === 'ws' ? { Upgrade: request.headers.get('Upgrade') || '' } : {}) };
  // La lista de miembros solo hace falta al escribir (menciones y avisos). Va en el cuerpo porque puede ser larga.
  let body;
  if (request.method !== 'GET') { body = await request.text(); if (body.length > 900000) return json({ error: 'Petición demasiado grande.' }, 413); }
  if (posting) {
    let data; try { data = JSON.parse(body); } catch { return json({ error: 'Datos no válidos.' }, 400); }
    body = JSON.stringify({ ...data, members });
  }
  const response = await chatRequest(env, groupId, { ...rest, token: account.id, name: access.name || account.name || 'Sin nombre' }, `/${path}${url.search}`, { method: request.method, headers, ...(body !== undefined ? { body } : {}) });
  return response.status === 101 ? response : secure(response);
}
// Mantiene la ficha del grupo en la lista pública. Solo llama si el grupo es o ha sido público.
export async function syncListing(env, groupId, group) {
  const listed = !!group?.access && group.access !== 'privado' && !group.closed;
  if (!env?.NAMES || (!listed && !group?.listed)) return;
  try {
    const now = Date.now();
    const dates = listed ? group.events.map(event => event.date).filter(date => +new Date(date) > now).sort().slice(0, 30) : [];
    await namesRequest(env, '/listing', { id: groupId, entry: listed ? { id: groupId, slug: group.slug || '', name: group.name, city: group.city || '', members: group.members.length, dates, general: !!group.general, access: group.access, ...(cityCoords(group.city) || {}) } : null });
    group.listed = listed;
  } catch { /* La lista pública no debe impedir guardar el grupo. */ }
}
// Avisa a los administradores (en su lista «Tus grupos») de cuántas solicitudes hay por aprobar.
async function syncPending(env, groupId, group, token) {
  if (!env?.AUTH) return;
  const admins = [...new Set([...group.admins, ...(token ? [token] : [])])].slice(0, 20);
  await Promise.allSettled(admins.map(accountId => authRequest(env, '/pending', { accountId, groupId, pending: isAdmin(group, accountId) ? group.requests.length : 0 })));
}
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function openGroups(entries, city = '', now = Date.now()) {
  const wanted = normalize(city);
  return entries.filter(entry => !wanted || normalize(entry.city).includes(wanted)).map(entry => {
    const upcoming = (entry.dates || []).filter(date => +new Date(date) > now);
    return { slug: entry.slug, name: entry.name, city: entry.city, members: entry.members, upcoming: upcoming.length, next: upcoming[0] || '', general: !!entry.general, access: entry.access || 'abierto', ...(Number.isFinite(entry.lat) ? { lat: entry.lat, lon: entry.lon } : {}) };
  }).sort((a, b) => b.upcoming - a.upcoming || b.members - a.members).slice(0, 300);
}
export class Group {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  // Atiende las peticiones de una en una. Sin esto, mientras una inscripción espera al tablero (otra llamada externa),
  // una segunda inscripción simultánea leía el grupo sin la primera y, al guardar, la borraba.
  fetch(request) { return this.ctx.blockConcurrencyWhile(() => this.handle(request)); }
  async handle(request) {
    try {
        const token = request.headers.get('X-Participant');
        const internal = !!this.env?.ADMIN_DASHBOARD_KEY && request.headers.get('X-Admin-Key') === this.env.ADMIN_DASHBOARD_KEY;
        if (!internal && (!token || !/^[a-f0-9-]{36}$/.test(token))) return json({ error: 'Identificación no válida.' }, 401);
        const path = new URL(request.url).pathname.split('/').slice(4), groupId = new URL(request.url).pathname.split('/')[3];
        if(await this.ctx.storage.get('deleted')) return json({error:'Este grupo ha sido borrado.',deleted:true},410);
        let group = await this.ctx.storage.get('group');
        if (group) migrate(group);
        if (internal && request.method === 'POST' && path.length === 1 && path[0] === 'dashboard-sync') {
          if (!group) return json({ error: 'Este grupo no existe.' }, 404);
          await analyticsRequest(this.env, { type: 'group-snapshot', groupId: new URL(request.url).pathname.split('/')[3], name: group.name, city: group.city, platform: group.platform, members: group.members.map(member => member.token), activities: group.events.length, signups: group.events.reduce((total, event) => total + event.participants.length, 0) });
          await this.ctx.storage.put('group', group);
          return json({ ok: true });
        }
        if (internal && request.method === 'POST' && path.length === 1 && path[0] === 'make-general') {
          if (!group) return json({ error: 'Este grupo no existe.' }, 404);
          const order = await request.json().catch(() => ({}));
          group.general = true; setAccess(group, 'abierto'); group.closed = false;
          if (!group.city && typeof order.city === 'string') group.city = order.city.slice(0, 80);
          await syncListing(this.env, new URL(request.url).pathname.split('/')[3], group);
          await this.ctx.storage.put('group', group);
          return json({ ok: true });
        }
        if (internal && request.method === 'POST' && path.length === 1 && path[0] === 'moderate') {
          if (!group) return json({ error: 'El grupo ya no existe.' }, 404);
          const order = await request.json();
          try { const expelled = order.kind === 'member' && group.members.find(item => item.id === order.targetId)?.token; const done = moderate(group, order.kind, order.targetId); await this.ctx.storage.put('group', group); if (expelled) await chatOrder(this.env, groupId, 'expulsar', { token: expelled }); return json({ ok: true, done }); }
          catch (error) { return json({ error: error.message }, 409); }
        }
        if (group) linkLegacyIdentity(group, request.headers.get('X-Legacy-Participant'), token);
        const locked = () => {
          const preview = group && groupPreview(group, token);
          return json({ error: preview ? 'Para entrar en este grupo tiene que aceptarte un administrador.' : 'No puedes entrar en este grupo.', locked: true, ...(preview ? { preview } : {}) }, 401);
        };
        // Ficha de una quedada para el muro: solo de grupos abiertos y en marcha.
        if (request.method === 'GET' && path[0] === 'event-card') {
          const event = group && group.access === 'abierto' && !group.closed && canRead(group, token) && group.events.find(item => item.id === path[1]);
          if (!event || new Date(event.endDate || event.date) < new Date()) return json({ error: 'Solo se pueden llevar al muro las próximas quedadas de grupos abiertos.' }, 400);
          return json({ groupId, eventId: event.id, title: event.title, date: event.date, place: event.place, group: group.name });
        }
        if (request.method === 'GET' && path[0] === 'chat-access') {
          if (!group || !canRead(group, token)) return locked();
          return json({ member: isMember(group, token), name: group.members.find(member => member.token === token)?.name || '', admin: isAdmin(group, token), canPost: !group.closed, general: !!group.general, group: { id: groupId, name: group.name, slug: group.slug || '', general: !!group.general }, members: group.members.map(({ id, token: account }) => ({ id, token: account })) });
        }
        if (request.method === 'GET' && path.length === 0) {
          if (!group) return locked();
          if (!canRead(group, token)) { await this.ctx.storage.put('group', group); return locked(); }
          await this.ctx.storage.put('group', group);
          await analyticsRequest(this.env, { type: 'group-snapshot', groupId: new URL(request.url).pathname.split('/')[3], name: group.name, city: group.city, platform: group.platform, members: group.members.map(member => member.token), activities: group.events.length, signups: group.events.reduce((total, event) => total + event.participants.length, 0) });
          return json(publicGroup(group, token));
        }
        const raw = await request.text();
        if (raw.length > 200000) return json({ error: 'Petición demasiado grande.' }, 413);
        const body = raw ? JSON.parse(raw) : {};
        if (request.method === 'POST' && path.length === 0) {
          if (group) return locked();
          group = migrate({ name: text(body.name, 80), city: typeof body.city === 'string' && body.city.trim() ? text(body.city, 80) : '', platform: groupPlatform(body.platform), owner: token, events: [] });
          // Solo el tablero crea grupos generales de ciudad; esos son siempre abiertos.
          if (internal && body.general) { group.general = true; setAccess(group, 'abierto'); }
          else if (body.access !== undefined) setAccess(group, body.access);
          const ownerName = decodeURIComponent(request.headers.get('X-Account-Name') || '').trim().slice(0, 60);
          const ownerMember = group.members.find(member => member.token === token);
          if (ownerName && ownerMember) ownerMember.name = ownerName;
          if(this.env?.NAMES){
            const response=await namesRequest(this.env,'/claim',{slug:slugify(body.slug || group.name),id:new URL(request.url).pathname.split('/')[3]});
            const result=await response.json();if(!response.ok)return json(result,response.status);
            group.slug=result.slug;
          }
          await analyticsRequest(this.env, { type: 'group-created', groupId: new URL(request.url).pathname.split('/')[3], memberId: token, name: group.name, city: group.city, platform: group.platform });
        } else {
          if (!group) return locked();
          if (group.banned.includes(token)) return locked();
          if (path.length === 1 && path[0] === 'report' && request.method === 'POST') {
            if (!canRead(group, token)) return locked();
            if (!REPORT_KINDS.includes(body.kind) || !Object.hasOwn(REPORT_REASONS, body.reason)) throw new Error('Elige qué quieres denunciar y el motivo.');
            const targetId = String(body.targetId || '').slice(0, 80);
            const content = reportSnapshot(group, body.kind, targetId);
            if (!content) return json({ error: 'No se encuentra lo que quieres denunciar. Puede que ya se haya borrado.' }, 404);
            return json({ report: { kind: body.kind, targetId, reason: body.reason, reasonLabel: REPORT_REASONS[body.reason], note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '', groupName: group.name, slug: group.slug || '', content } });
          }
          if(path.length===0 && request.method==='DELETE'){
            if(!isAdmin(group,token))return json({error:'Solo los administradores pueden borrar el grupo.'},403);
            if(body.confirmName!==group.name)throw new Error('Escribe el nombre exacto del grupo para confirmar el borrado.');
            await this.ctx.storage.deleteAll();
            await this.ctx.storage.put('deleted',true);
            await chatOrder(this.env || {}, groupId, 'borrar', {});
            if(group.slug && this.env?.NAMES)await namesRequest(this.env,'/release',{slug:group.slug,id:new URL(request.url).pathname.split('/')[3]});
            if(group.listed)await syncListing(this.env,new URL(request.url).pathname.split('/')[3],{...group,access:'privado'});
            await analyticsRequest(this.env, { type: 'group-deleted', groupId: new URL(request.url).pathname.split('/')[3] });
            return json({deleted:true});
          } else if (path.length === 1 && path[0] === 'requests' && request.method === 'POST') {
            const wasMember = isMember(group, token);
            const result = requestEntry(group, token, { name: text(body.name, 60), message: typeof body.message === 'string' ? body.message.trim().slice(0, 300) : '', invite: typeof body.invite === 'string' ? body.invite : '' });
            if (!wasMember) await syncPending(this.env, groupId, group);
            if (result === 'pendiente') { await this.ctx.storage.put('group', group); return json({ pending: true, preview: groupPreview(group, token) }); }
            if (!wasMember) await analyticsRequest(this.env, { type: 'member-joined', groupId, memberId: token });
          } else if (path.length === 1 && path[0] === 'requests' && request.method === 'DELETE') {
            group.requests = group.requests.filter(item => item.token !== token);
            await syncPending(this.env, groupId, group);
            await this.ctx.storage.put('group', group);
            return json({ cancelled: true, preview: groupPreview(group, token) });
          } else if (!canRead(group, token)) return locked();
          else if (path.length === 2 && path[0] === 'requests' && request.method === 'PATCH') {
            if (!isAdmin(group, token)) return json({ error: 'Solo los administradores pueden aprobar entradas.' }, 403);
            if (typeof body.accept !== 'boolean') throw new Error('Indica si aceptas o rechazas la solicitud.');
            const resolved = resolveRequest(group, path[1], body.accept);
            if (body.accept) {
              await analyticsRequest(this.env, { type: 'member-joined', groupId, memberId: resolved.token });
              if (this.env?.AUTH) await authRequest(this.env, '/remember', { accountId: resolved.token, groupId, name: group.name, slug: group.slug });
            }
            await syncPending(this.env, groupId, group);
          } else if (path.length === 1 && path[0] === 'invites' && request.method === 'POST') {
            if (!isMember(group, token)) return json({ error: 'Solo los miembros pueden invitar.' }, 403);
            if (group.closed) throw new Error('El grupo está cerrado. Reábrelo para invitar.');
            const code = createInvite(group, token);
            await this.ctx.storage.put('group', group);
            return json({ code, direct: isAdmin(group, token) });
          } else if (path.length === 1 && path[0] === 'settings' && request.method === 'PATCH') {
            if (!isAdmin(group, token)) return json({ error: 'Solo los administradores pueden modificar los ajustes.' }, 403);
            group.name = text(body.name, 80);
            group.city = typeof body.city === 'string' && body.city.trim() ? text(body.city, 80) : '';
            await analyticsRequest(this.env, { type: 'group-updated', groupId: new URL(request.url).pathname.split('/')[3], name: group.name, city: group.city, platform: group.platform });
          } else if (path.length === 1 && path[0] === 'status' && request.method === 'PATCH') {
            if (!isAdmin(group, token)) return json({ error: 'Solo los administradores pueden cerrar o reabrir el grupo.' }, 403);
            if (typeof body.closed !== 'boolean') throw new Error('Estado no válido.');
            group.closed = body.closed;
          } else if (path.length === 1 && path[0] === 'access' && request.method === 'PATCH') {
            if (group.owner !== token) return json({ error: 'Solo quien creó el grupo puede cambiar quién entra.' }, 403);
            if (group.general && body.access !== 'abierto') throw new Error('Los grupos generales de ciudad son siempre abiertos.');
            setAccess(group, body.access);
            // Al abrirlo, quien estaba esperando ya no necesita aprobación.
            if (group.access === 'abierto' && group.requests.length) {
              for (const item of [...group.requests]) resolveRequest(group, item.id, true);
              await syncPending(this.env, groupId, group);
            }
          } else if (path.length === 2 && path[0] === 'members' && request.method === 'DELETE') {
            if (!isAdmin(group, token)) return json({ error: 'Solo los administradores pueden expulsar miembros.' }, 403);
            const member = group.members.find(m => m.id === path[1]);
            if (!member) throw new Error('Miembro no encontrado.');
            if (isAdmin(group, member.token) && group.admins.length === 1) throw new Error('No se puede expulsar al último administrador.');
            group.banned.push(member.token);
            group.admins = group.admins.filter(t => t !== member.token);
            group.members = group.members.filter(m => m.id !== member.id);
            for (const event of group.events) event.participants = event.participants.filter(p => p.token !== member.token);
            await analyticsRequest(this.env, { type: 'member-left', groupId: new URL(request.url).pathname.split('/')[3], memberId: member.token });
            await this.ctx.storage.put('group', group);
            await chatOrder(this.env || {}, groupId, 'expulsar', { token: member.token });
            if (member.token === token) return locked();
          } else if (path.length === 1 && path[0] === 'leave' && request.method === 'POST') {
            if (!isMember(group, token)) throw new Error('No estás en este grupo.');
            leaveGroup(group, token);
            await analyticsRequest(this.env, { type: 'member-left', groupId, memberId: token });
            await syncPending(this.env, groupId, group, token);
            await syncListing(this.env, groupId, group);
            await this.ctx.storage.put('group', group);
            await chatOrder(this.env || {}, groupId, 'expulsar', { token });
            return json({ left: true });
          } else if (path.length === 1 && path[0] === 'admins' && request.method === 'PATCH') {
            if (!isAdmin(group, token)) return json({ error: 'Solo los administradores pueden gestionar permisos.' }, 403);
            const member = group.members.find(m => m.id === body.memberId);
            if (!member || typeof body.admin !== 'boolean') throw new Error('Selecciona un miembro del grupo.');
            if (body.admin && !isAdmin(group, member.token)) group.admins.push(member.token);
            if (!body.admin) {
              if (group.admins.length === 1 && isAdmin(group, member.token)) throw new Error('Debe quedar al menos un administrador.');
              group.admins = group.admins.filter(t => t !== member.token);
            }
            await syncPending(this.env, groupId, group, member.token);
          } else if (path[0] !== 'events') return json({ error: 'Ruta no encontrada.' }, 404);
          else if (path.length === 1 && request.method === 'POST') {
            if (group.closed) throw new Error('El grupo está cerrado. Reábrelo para crear quedadas.');
            if (group.events.length >= 200) throw new Error('Límite de 200 quedadas por grupo.');
            const event = eventInput(body);
            if (group.general && !event.ageMin) throw new Error('En los grupos generales indica para qué edades es la quedada.');
            event.creatorToken = token;
            const member = group.members.find(m => m.token === token);
            addComment(event, token, member?.name || 'Administrador', body.comment);
            group.events.push(event);
            await chatOrder(this.env || {}, groupId, 'quedada', { token, name: member?.name || 'Administrador', title: event.title, eventId: event.id, group: { id: groupId, name: group.name, general: !!group.general }, recipients: group.members.map(item => item.token) });
            await analyticsRequest(this.env, { type: 'activity-created', groupId: new URL(request.url).pathname.split('/')[3], city: event.city, place: event.place, location: event.location });
          } else {
            const event = group.events.find(e => e.id === path[1]);
            if (!event) return json({ error: 'Quedada no encontrada.' }, 404);
            if (path.length === 3 && path[2] === 'participants' && request.method === 'POST') {
              if (group.closed) throw new Error('El grupo está cerrado y no admite inscripciones.');
              const wasEnrolled = event.participants.some(participant => participant.token === token);
              if (event.ageMin && !wasEnrolled) {
                const birthYear = Number(request.headers.get('X-Birth-Year'));
                if (!birthYear) return json({ error: 'Esta quedada tiene rango de edad: indica tu año de nacimiento para apuntarte.', needBirthYear: true }, 409);
                if (!ageFits(event, birthYear)) return json({ error: `Esta quedada es para personas de ${event.ageMin} a ${event.ageMax} años.` }, 403);
              }
              enroll(event, token, body.name);
              const wasMember = group.members.some(member => member.token === token);
              const member = ensureMember(group, token, body.name);
              member.name = text(body.name, 60);
              addComment(event, token, member.name, body.comment);
              if (!wasMember) await analyticsRequest(this.env, { type: 'member-joined', groupId: new URL(request.url).pathname.split('/')[3], memberId: token });
              if (!wasEnrolled) await analyticsRequest(this.env, { type: 'signup', groupId: new URL(request.url).pathname.split('/')[3], memberId: token, city: event.city, place: event.place, date: event.date });
            }
            else if (path.length === 3 && path[2] === 'participants' && request.method === 'DELETE') event.participants = event.participants.filter(p => p.token !== token);
            else if (path.length === 4 && path[2] === 'comments' && request.method === 'PATCH') {
              if (group.closed) throw new Error('El grupo está cerrado y no admite cambios.');
              editComment(event, token, path[3], body.text);
            }
            else if (path.length === 2 && request.method === 'PATCH') {
              if (!isAdmin(group, token) && event.creatorToken !== token) return json({ error: 'Solo quien creó la quedada o un administrador puede editarla.' }, 403);
              const updated = eventInput(body);
              if (group.general && !updated.ageMin) throw new Error('En los grupos generales indica para qué edades es la quedada.');
              if (!updated.ageMin) { delete event.ageMin; delete event.ageMax; }
              Object.assign(event, updated, { id: event.id, creatorToken: event.creatorToken, participants: event.participants, comments: event.comments || [] });
            }
            else if (path.length === 2 && request.method === 'DELETE') {
              if (!isAdmin(group, token) && event.creatorToken !== token) return json({ error: 'Solo quien creó la quedada o un administrador puede cancelarla.' }, 403);
              group.events = group.events.filter(e => e.id !== event.id);
            } else return json({ error: 'Ruta no encontrada.' }, 404);
          }
        }
        await syncListing(this.env, new URL(request.url).pathname.split('/')[3], group);
        await this.ctx.storage.put('group', group);
        return json(publicGroup(group, token));
    } catch (error) {
        if (error instanceof SyntaxError) return json({ error: 'Datos no válidos.' }, 400);
        return json({ error: error.message || 'No se pudo guardar.' }, 400);
    }
  }
}
