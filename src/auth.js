import { denied, giveConsent, hasConsent, withdrawConsent } from './consent.js';
const hash = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(byte => byte.toString(16).padStart(2, '0')).join('');
const SESSION_DAYS = 30, MAX_GROUPS = 500;
const json = (data, status = 200) => Response.json(data, { status });
const publicAccount = account => account && { id: account.id, name: account.name, email: account.email || '', picture: account.picture || '', providers: account.providers || [], birthYear: account.birthYear || null, consent: hasConsent(account) && !account.blockedAt, blocked: !!account.blockedAt };

// Cuentas de Quedario. Una cuenta puede entrar con varios proveedores (Google hoy; Facebook o Threads más adelante).
// Si dos proveedores dan el mismo correo verificado, se usa la misma cuenta y la persona ve siempre sus grupos.
export class Auth {
  constructor(ctx) { this.ctx = ctx; }
  async account(id) { return id ? await this.ctx.storage.get(`account:${id}`) : undefined; }
  async save(account) { await this.ctx.storage.put(`account:${account.id}`, account); return account; }
  // Cuentas antiguas: se guardaban enteras en «google:<sub>». Se pasan al formato nuevo sin cambiar su identificador.
  async byProvider(providerKey) {
    const stored = await this.ctx.storage.get(providerKey);
    if (!stored) return undefined;
    if (typeof stored === 'string') return this.account(stored);
    const account = (await this.account(stored.id)) || { id: stored.id, name: stored.name, email: (stored.email || '').toLowerCase(), picture: stored.picture || '', providers: [providerKey.split(':')[0]] };
    await this.save(account);
    await this.ctx.storage.put(providerKey, account.id);
    if (account.email) await this.ctx.storage.put(`email:${account.email}`, account.id);
    return account;
  }
  async session(raw) {
    const key = `session:${await hash(raw || '')}`, session = await this.ctx.storage.get(key);
    if (!session || session.expiresAt < Date.now()) { await this.ctx.storage.delete(key); return { key }; }
    const accountId = session.accountId || session.account?.id;
    const account = (await this.account(accountId)) || (session.account?.subject ? await this.byProvider(`google:${session.account.subject}`) : undefined);
    return { key, session, account };
  }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const body = request.method === 'POST' ? await request.json() : {};
    if (path === '/login') {
      const provider = typeof body.provider === 'string' && /^[a-z]{2,20}$/.test(body.provider) ? body.provider : 'google';
      if (typeof body.subject !== 'string' || !body.subject) return json({ error: 'Cuenta no válida.' }, 400);
      const providerKey = `${provider}:${body.subject}`;
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      let account = await this.byProvider(providerKey);
      if (!account && email) account = await this.account(await this.ctx.storage.get(`email:${email}`));
      const created = !account;
      if (!account) account = { id: crypto.randomUUID(), name: '', email, picture: '', providers: [] };
      // Una persona menor que borró su cuenta sigue bloqueada hasta cumplir 18.
      const blocked = created && await this.ctx.storage.get(`minor:${await hash(providerKey)}`);
      if (blocked) account.minorUntil = blocked;
      // Una cuenta bloqueada que se borró vuelve con el mismo identificador y sigue bloqueada hasta que se levante.
      const barred = created && await this.ctx.storage.get(`barred:${await hash(providerKey)}`);
      if (barred) { account.id = barred; account.blockedAt = (await this.ctx.storage.get(`block:${barred}`))?.at || new Date().toISOString(); }
      account.name = String(body.name || account.name || email || 'Persona').slice(0, 80);
      if (email && !account.email) account.email = email;
      if (body.picture && !account.picture?.startsWith('data:')) account.picture = body.picture;
      account.providers = [...new Set([...(account.providers || []), provider])];
      account.keys = [...new Set([...(account.keys || []), providerKey])];
      await this.save(account);
      await this.ctx.storage.put(providerKey, account.id);
      if (account.email) await this.ctx.storage.put(`email:${account.email}`, account.id);
      const raw = `${crypto.randomUUID()}${crypto.randomUUID()}`;
      await this.ctx.storage.put(`session:${await hash(raw)}`, { accountId: account.id, expiresAt: Date.now() + 1000 * 60 * 60 * 24 * SESSION_DAYS });
      return json({ raw, account: publicAccount(account), created });
    }
    // Bloqueo de la cuenta entera desde el tablero. Lo pide solo el servidor, con la clave privada.
    if (path === '/block') {
      const id = String(body.accountId || ''), account = await this.account(id), record = await this.ctx.storage.get(`block:${id}`);
      if (body.on ? !account : !account && !record) return json({ error: 'Esa cuenta ya no existe.' }, 404);
      if (body.on) {
        const at = account.blockedAt || new Date().toISOString(), keys = [];
        for (const providerKey of account.keys || []) { const key = `barred:${await hash(providerKey)}`; keys.push(key); await this.ctx.storage.put(key, id); }
        await this.ctx.storage.put(`block:${id}`, { at, keys });
        account.blockedAt = at; await this.save(account);
      } else {
        for (const key of [...(record?.keys || []), `block:${id}`]) await this.ctx.storage.delete(key);
        if (account) { delete account.blockedAt; await this.save(account); }
      }
      return json({ ok: true, groups: Object.keys((await this.ctx.storage.get(`groups:${id}`)) || {}) });
    }
    if (path === '/blocked') {
      const blocked = [];
      for (const id of new Set(body.ids || [])) if (await this.ctx.storage.get(`block:${id}`)) blocked.push(id);
      return json({ blocked });
    }
    // Lista de grupos de la cuenta: la mantiene el Worker cada vez que la cuenta abre, crea o pierde un grupo.
    if (path === '/remember' || path === '/forget' || path === '/pending') {
      if (typeof body.accountId !== 'string' || typeof body.groupId !== 'string') return json({ error: 'Datos no válidos.' }, 400);
      const key = `groups:${body.accountId}`, groups = (await this.ctx.storage.get(key)) || {};
      if (path === '/remember') {
        groups[body.groupId] = { ...groups[body.groupId], name: String(body.name || '').slice(0, 80), slug: String(body.slug || '').slice(0, 65), at: Date.now() };
        const ids = Object.keys(groups);
        if (ids.length > MAX_GROUPS) for (const old of ids.sort((a, b) => groups[a].at - groups[b].at).slice(0, ids.length - MAX_GROUPS)) delete groups[old];
      } else if (path === '/pending') { // Solicitudes por aprobar, para avisar en «Tus grupos».
        if (!groups[body.groupId]) return json({ ok: false });
        groups[body.groupId].pending = Math.max(0, Number(body.pending) || 0);
      } else delete groups[body.groupId];
      await this.ctx.storage.put(key, groups);
      return json({ ok: true });
    }
    const { key, session, account } = await this.session(body.session);
    if (!session || !account) return json({ account: null });
    if (path === '/logout') { await this.ctx.storage.delete(key); return json({ account: null }); }
    // Eliminar la cuenta: datos de la cuenta, accesos con proveedores, correo, lista de grupos y todas sus sesiones.
    if (path === '/delete') {
      const doomed = [`account:${account.id}`, `groups:${account.id}`, ...(account.keys || [])];
      if (account.email) doomed.push(`email:${account.email}`);
      for (const [storedKey, value] of await this.ctx.storage.list()) {
        if (storedKey.startsWith('session:') && (value?.accountId || value?.account?.id) === account.id) doomed.push(storedKey);
        else if (!account.keys && /^[a-z]{2,20}:/.test(storedKey) && !/^(account|groups|email|session):/.test(storedKey) && (value === account.id || value?.id === account.id)) doomed.push(storedKey);
      }
      for (let i = 0; i < doomed.length; i += 128) await this.ctx.storage.delete(doomed.slice(i, i + 128));
      if (account.minorUntil > new Date().toISOString().slice(0, 10)) for (const providerKey of account.keys || []) await this.ctx.storage.put(`minor:${await hash(providerKey)}`, account.minorUntil);
      return json({ account: null, deleted: true });
    }
    if (path === '/consent') {
      const result = giveConsent(account, body);
      if (result.save) await this.save(account);
      if (result.error) return json({ error: result.error, minor: result.minor }, result.status);
      return json({ account: publicAccount(account) });
    }
    if (path === '/withdraw') { withdrawConsent(account); await this.save(account); return json({ account: publicAccount(account), withdrawn: true }); }
    if (['/groups', '/profile'].includes(path) && !publicAccount(account).consent) return json(denied(account), 403);
    if (path === '/groups') {
      const groups = (await this.ctx.storage.get(`groups:${account.id}`)) || {};
      return json({ groups: Object.entries(groups).sort(([, a], [, b]) => b.at - a.at).map(([id, item]) => ({ id, name: item.name, slug: item.slug, pending: item.pending || 0 })) });
    }
    if (path === '/profile') {
      if (typeof body.picture !== 'string' || !body.picture.startsWith('data:image/webp;base64,') || body.picture.length > 120000) return json({ error: 'La foto debe ser una imagen WebP reducida.' }, 400);
      account.picture = body.picture;
      await this.save(account);
    }
    return json({ account: publicAccount(account) });
  }
}
export const authRequest = (env, path, body) => env.AUTH.get(env.AUTH.idFromName('accounts')).fetch(new Request(`https://auth${path}`, { method: 'POST', body: JSON.stringify(body) }));
