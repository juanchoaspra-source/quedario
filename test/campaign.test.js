import test from 'node:test';
import assert from 'node:assert/strict';
import { Dashboard } from '../src/analytics.js';
import { cleanOrigin, cleanVariant, detectApp, detectDevice, networkOf, cityOf } from '../src/campaign.js';

const newDashboard = () => {
  const data = new Map();
  const dashboard = new Dashboard({ storage: { get: async key => structuredClone(data.get(key)), put: async (key, value) => data.set(key, structuredClone(value)) } });
  const record = body => dashboard.fetch(new Request('https://analytics/record', { method: 'POST', body: JSON.stringify(body) }));
  const report = async () => (await dashboard.fetch(new Request('https://analytics/dashboard'))).json();
  return { record, report, data };
};

test('limpia los códigos de origen y variante', () => {
  assert.equal(cleanOrigin(' FB-Senderismo-Asturias '), 'fb-senderismo-asturias');
  assert.equal(cleanOrigin('<script>'), '');
  assert.equal(cleanOrigin('a'.repeat(60)), '');
  assert.equal(cleanVariant('B'), 'b');
  assert.equal(cleanVariant('ab'), '');
  assert.equal(networkOf('fb-senderismo'), 'Facebook');
  assert.equal(networkOf('x'), 'X');
  assert.equal(networkOf('desconocido'), 'Otros');
  assert.equal(networkOf('invitacion-whatsapp'), 'Invitaciones');
  assert.equal(cityOf('fb-madrid-el-tardeo'), 'Madrid');
  assert.equal(cityOf('th-barcelona'), 'Barcelona');
  assert.equal(cityOf('x-perfil'), 'Sin ciudad');
});

test('reconoce la aplicación y el dispositivo desde los que se abre el enlace', () => {
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
  assert.equal(detectApp(android + ' [FB_IAB/FB4A;FBAV/450.0.0;]', ''), 'Facebook');
  assert.equal(detectApp(android + ' Instagram 300.0.0', ''), 'Instagram');
  assert.equal(detectApp(android + ' Barcelona 289.0.0', ''), 'Threads');
  assert.equal(detectApp(android, 'https://t.co/abc'), 'X');
  assert.equal(detectApp(android, 'https://l.facebook.com/'), 'Facebook');
  assert.equal(detectApp(android, 'https://quedario.com/'), 'Sin procedencia (WhatsApp, enlace copiado…)');
  assert.equal(detectApp(android, ''), 'Sin procedencia (WhatsApp, enlace copiado…)');
  assert.equal(detectApp(android, 'https://ejemplo.org/'), 'Otra web');
  assert.equal(detectDevice(android), 'Android');
  assert.equal(detectDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'iPhone o iPad');
  assert.equal(detectDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Ordenador');
});

test('cuenta visitas y cuentas nuevas por publicación, red y variante sin datos personales', async () => {
  const { record, report, data } = newDashboard();
  await record({ type: 'campaign-visit', origin: 'fb-senderismo', variant: 'a', app: 'Facebook', device: 'Android' });
  await record({ type: 'campaign-visit', origin: 'fb-senderismo', variant: 'a', app: 'Facebook', device: 'Android' });
  await record({ type: 'campaign-visit', origin: 'x', variant: 'b', app: 'X', device: 'Ordenador' });
  await record({ type: 'campaign-visit', origin: 'th-madrid', variant: 'a', app: 'Threads', device: 'Android' });
  await record({ type: 'campaign-account', origin: 'fb-senderismo', variant: 'a' });
  await record({ type: 'campaign-account', origin: '' });
  await record({ type: 'campaign-visit', origin: '../malo' });
  const { campaign } = await report();
  const fb = campaign.origins.find(item => item.origin === 'fb-senderismo');
  assert.equal(fb.visits, 2);
  assert.equal(fb.accounts, 1);
  assert.equal(fb.conversion, 50);
  assert.equal(fb.network, 'Facebook');
  assert.deepEqual(fb.apps, { Facebook: 2 });
  assert.deepEqual(fb.devices, { Android: 2 });
  assert.deepEqual(campaign.byVariant.map(item => [item.name, item.visits, item.accounts]), [['A', 3, 1], ['B', 1, 0]]);
  assert.equal(campaign.byCity.find(item => item.name === 'Madrid').visits, 1);
  assert.equal(campaign.byNetwork.find(item => item.name === 'Facebook').accounts, 1);
  assert.equal(campaign.origins.find(item => item.origin === 'sin-campana').accounts, 1);
  assert.equal(campaign.origins.length, 4);
  assert.equal(campaign.days.at(-1).visits, 4);
  assert.equal(campaign.days.at(-1).accounts, 2);
  assert.ok(!JSON.stringify(data.get('stats')).includes('Pixel'));
});
