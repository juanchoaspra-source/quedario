// Avisos en el móvil y el ordenador (Web Push). El contenido va cifrado para cada dispositivo (RFC 8291) y el
// servidor se identifica con una clave propia (VAPID, RFC 8292) que se crea sola la primera vez y no sale de aquí.
const text = new TextEncoder();
export const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromB64url = value => Uint8Array.from(atob(String(value).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...parts) => { const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all; };
const hkdf = async (salt, secret, info, length) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']), length * 8));
const MAX_DEVICES = 5, PER_ROUND = 30, WAIT_MS = 3000;

// Solo servicios de avisos conocidos: así nadie puede usar Quedario para llamar a otras direcciones.
export function validEndpoint(value) {
  try {
    const url = new URL(value), host = url.hostname;
    return url.protocol === 'https:' && !url.port && value.length < 1000 && (host === 'fcm.googleapis.com' || ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'].some(end => host.endsWith(end)));
  } catch { return false; }
}
export async function encrypt(payload, p256dh, auth, test = {}) {
  const theirs = fromB64url(p256dh), secret = fromB64url(auth), curve = { name: 'ECDH', namedCurve: 'P-256' };
  const own = test.keys || await crypto.subtle.generateKey(curve, true, ['deriveBits']);
  const ownPublic = new Uint8Array(await crypto.subtle.exportKey('raw', own.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, curve, false, []) }, own.privateKey, 256));
  const salt = test.salt || crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(secret, shared, join(text.encode('WebPush: info\0'), theirs, ownPublic), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, text.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const nonce = await hkdf(salt, ikm, text.encode('Content-Encoding: nonce\0'), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(text.encode(payload), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ownPublic.length]), ownPublic, sealed);
}
export async function vapidHeader(endpoint, keys, now = Date.now()) {
  const key = await crypto.subtle.importKey('jwk', keys.privateKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const unsigned = `${b64url(text.encode('{"typ":"JWT","alg":"ES256"}'))}.${b64url(text.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://quedario.com' })))}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(unsigned));
  return `vapid t=${unsigned}.${b64url(signature)}, k=${keys.publicKey}`;
}
export class Push {
  constructor(ctx) { this.ctx = ctx; }
  async keys() {
    let keys = await this.ctx.storage.get('keys');
    if (!keys) {
      const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      keys = { publicKey: b64url(await crypto.subtle.exportKey('raw', pair.publicKey)), privateKey: await crypto.subtle.exportKey('jwk', pair.privateKey) };
      await this.ctx.storage.put('keys', keys);
    }
    return keys;
  }
  async fetch(request) {
    const path = new URL(request.url).pathname, body = await request.json();
    if (path === '/key') return Response.json({ key: (await this.ctx.blockConcurrencyWhile(() => this.keys())).publicKey });
    if (path === '/subscribe') {
      const { endpoint, keys = {} } = body.subscription || {};
      let ok = validEndpoint(endpoint);
      try { ok = ok && fromB64url(keys.p256dh).length === 65 && fromB64url(keys.auth).length === 16; } catch { ok = false; }
      if (!ok) return Response.json({ error: 'Este navegador no permite recibir avisos de Quedario.' }, { status: 400 });
      // Un dispositivo solo avisa a la última cuenta que lo activó.
      const owner = await this.ctx.storage.get(`device:${endpoint}`);
      if (owner && owner !== body.accountId) await this.drop(owner, endpoint);
      const list = ((await this.ctx.storage.get(`subs:${body.accountId}`)) || []).filter(item => item.endpoint !== endpoint);
      list.push({ endpoint, p256dh: keys.p256dh, auth: keys.auth });
      for (const old of list.splice(0, Math.max(0, list.length - MAX_DEVICES))) await this.ctx.storage.delete(`device:${old.endpoint}`);
      await this.ctx.storage.put(`subs:${body.accountId}`, list);
      await this.ctx.storage.put(`device:${endpoint}`, body.accountId);
      return Response.json({ ok: true });
    }
    if (path === '/unsubscribe') { await this.drop(body.accountId, body.endpoint); return Response.json({ ok: true }); }
    if (path === '/forget') {
      for (const item of (await this.ctx.storage.get(`subs:${body.accountId}`)) || []) await this.ctx.storage.delete(`device:${item.endpoint}`);
      await this.ctx.storage.delete(`subs:${body.accountId}`);
      return Response.json({ ok: true });
    }
    if (path === '/queue') {
      // Varios mensajes seguidos del mismo grupo salen en un solo aviso, con el último texto.
      let queued = 0;
      for (const account of body.accounts) {
        if (!await this.ctx.storage.get(`subs:${account}`)) continue;
        const key = `queue:${account}:${body.groupId}`, waiting = await this.ctx.storage.get(key);
        await this.ctx.storage.put(key, { ...body.notice, count: (waiting?.count || 0) + 1 }); queued++;
      }
      if (queued && !await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + WAIT_MS);
      return Response.json({ queued });
    }
    return Response.json({ error: 'Ruta no encontrada.' }, { status: 404 });
  }
  async drop(accountId, endpoint) {
    const list = ((await this.ctx.storage.get(`subs:${accountId}`)) || []);
    if (!list.some(item => item.endpoint === endpoint)) return;
    const rest = list.filter(item => item.endpoint !== endpoint);
    if (rest.length) await this.ctx.storage.put(`subs:${accountId}`, rest); else await this.ctx.storage.delete(`subs:${accountId}`);
    await this.ctx.storage.delete(`device:${endpoint}`);
  }
  // Se envían por tandas para no pasar el límite de llamadas de Cloudflare.
  async alarm() {
    const keys = await this.keys();
    let sent = 0;
    for (const [key, notice] of await this.ctx.storage.list({ prefix: 'queue:', limit: PER_ROUND })) {
      const account = key.split(':')[1], devices = (await this.ctx.storage.get(`subs:${account}`)) || [];
      if (sent && sent + devices.length > PER_ROUND) break;
      await this.ctx.storage.delete(key);
      await Promise.allSettled(devices.map(device => this.send(account, device, notice, keys)));
      sent += devices.length;
    }
    if ((await this.ctx.storage.list({ prefix: 'queue:', limit: 1 })).size) await this.ctx.storage.setAlarm(Date.now() + 1000);
  }
  async send(account, device, notice, keys) {
    const response = await fetch(device.endpoint, { method: 'POST', redirect: 'manual', headers: { Authorization: await vapidHeader(device.endpoint, keys), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' }, body: await encrypt(JSON.stringify(notice), device.p256dh, device.auth) });
    if (response.status === 404 || response.status === 410) await this.drop(account, device.endpoint);
  }
}
export const pushRequest = (env, path, body) => env.PUSH.get(env.PUSH.idFromName('avisos')).fetch(new Request(`https://push${path}`, { method: 'POST', body: JSON.stringify(body || {}) }));
