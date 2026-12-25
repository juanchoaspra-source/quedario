import test from 'node:test';
import assert from 'node:assert/strict';
import { encrypt, vapidHeader, validEndpoint, b64url, fromB64url, Push } from '../src/push.js';

const store = map => ({ get: async k => structuredClone(map.get(k)), put: async (k, v) => void map.set(k, structuredClone(v)), delete: async k => map.delete(k), list: async ({ prefix = '', limit = Infinity } = {}) => new Map([...map].filter(([k]) => k.startsWith(prefix)).slice(0, limit)), getAlarm: async () => map.alarm || null, setAlarm: async at => { map.alarm = at; } });

test('cifra los avisos como en el ejemplo oficial del RFC 8291', async () => {
  const x = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', raw = fromB64url(x), curve = { name: 'ECDH', namedCurve: 'P-256' };
  const jwk = { kty: 'EC', crv: 'P-256', x: b64url(raw.slice(1, 33)), y: b64url(raw.slice(33)) };
  const keys = { publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, curve, true, ['deriveBits']) };
  const sealed = await encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { keys, salt: fromB64url('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b64url(sealed), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('la firma del servidor de avisos es válida', async () => {
  const push = new Push({ storage: store(new Map()) }), keys = await push.keys();
  assert.deepEqual(await push.keys(), keys, 'La clave se crea una sola vez');
  const [, token, key] = (await vapidHeader('https://fcm.googleapis.com/fcm/send/x', keys)).match(/^vapid t=(.+), k=(.+)$/), [head, claims, signature] = token.split('.');
  const verifier = await crypto.subtle.importKey('raw', fromB64url(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verifier, fromB64url(signature), new TextEncoder().encode(`${head}.${claims}`)));
  assert.equal(JSON.parse(atob(claims)).aud, 'https://fcm.googleapis.com');
});
test('solo admite servicios de avisos conocidos', () => {
  assert.ok(validEndpoint('https://fcm.googleapis.com/fcm/send/abc'));
  assert.ok(validEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc'));
  for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.malo.com/x', 'https://127.0.0.1/x', 'https://malo.com/?fcm.googleapis.com', 'https://fcm.googleapis.com:8443/x', undefined]) assert.equal(validEndpoint(bad), false, String(bad));
});
test('agrupa avisos seguidos, quita dispositivos caducados y respeta el cambio de cuenta', async () => {
  const map = new Map(), push = new Push({ storage: store(map), blockConcurrencyWhile: fn => fn() });
  const call = async (path, body) => (await push.fetch(new Request('https://push' + path, { method: 'POST', body: JSON.stringify(body) }))).json();
  const device = async name => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/' + name, keys: { p256dh: b64url(await crypto.subtle.exportKey('raw', (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])).publicKey)), auth: b64url(crypto.getRandomValues(new Uint8Array(16))) } });
  const phone = await device('movil');
  assert.ok((await call('/subscribe', { accountId: 'ana', subscription: { endpoint: 'https://malo.com/x', keys: phone.keys } })).error);
  assert.ok((await call('/subscribe', { accountId: 'ana', subscription: phone })).ok);
  assert.ok((await call('/subscribe', { accountId: 'bea', subscription: await device('viejo') })).ok);
  const notice = { title: 'G', body: 'Hola' };
  assert.equal((await call('/queue', { accounts: ['ana', 'bea', 'sin-avisos'], groupId: 'g', notice })).queued, 2);
  await call('/queue', { accounts: ['ana'], groupId: 'g', notice });
  assert.equal(map.get('queue:ana:g').count, 2);
  const sent = [], original = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push(url); assert.equal(init.headers['Content-Encoding'], 'aes128gcm'); return new Response(null, { status: url.endsWith('viejo') ? 410 : 201 }); };
  try { await push.alarm(); } finally { globalThis.fetch = original; }
  assert.equal(sent.length, 2, 'Dos mensajes seguidos, un solo aviso por persona');
  assert.equal(map.has('subs:bea'), false, 'El dispositivo caducado se borra');
  await call('/subscribe', { accountId: 'carla', subscription: phone });
  assert.equal(map.has('subs:ana'), false, 'Ese móvil ya es de otra cuenta');
  await call('/forget', { accountId: 'carla' });
  assert.deepEqual([...map.keys()].filter(key => /^(subs|device|queue):/.test(key)), []);
});
