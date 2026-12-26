import test from 'node:test';
import assert from 'node:assert/strict';
import { adultOn, giveConsent, hasConsent, withdrawConsent } from '../src/consent.js';
const now = new Date('2026-12-26T12:00:00Z');

test('la mayoría de edad se cumple el día exacto', () => {
  assert.equal(adultOn('2008-12-26', now), '2026-12-26');
  assert.equal(adultOn('2008-02-29', now), '2026-03-01');
  for (const bad of ['2008-02-30', '26/12/2008', '2030-01-01', '1800-01-01', '', undefined]) assert.equal(adultOn(bad, now), null, String(bad));
  const today = {}, tomorrow = {};
  assert.equal(giveConsent(today, { birthDate: '2008-12-26', accept: true }, now).error, undefined);
  assert.equal(hasConsent(today), true);
  assert.equal(giveConsent(tomorrow, { birthDate: '2008-12-27', accept: true }, now).minor, true);
  assert.equal(hasConsent(tomorrow), false);
});
test('quien dice ser menor queda bloqueado hasta cumplir 18 aunque cambie la fecha', () => {
  const account = {};
  giveConsent(account, { birthDate: '2010-06-01', accept: true }, now);
  assert.deepEqual(account, { minorUntil: '2028-06-01' });
  assert.equal(giveConsent(account, { birthDate: '1990-06-01', accept: true }, now).minor, true);
  assert.equal(giveConsent(account, { birthDate: '2010-06-01', accept: true }, new Date('2028-06-01T10:00:00Z')).error, undefined);
});
test('hace falta aceptar, no se guarda la fecha completa y el permiso se puede retirar', () => {
  const account = {};
  assert.equal(giveConsent(account, { birthDate: '1990-06-01' }, now).status, 400);
  giveConsent(account, { birthDate: '1990-06-01', accept: true }, now);
  assert.equal(JSON.stringify(account).includes('1990-06'), false);
  withdrawConsent(account, now);
  assert.equal(hasConsent(account), false);
  assert.equal(giveConsent(account, { birthDate: '1980-06-01', accept: true }, now).status, 409);
  giveConsent(account, { birthDate: '1990-06-01', accept: true }, now);
  assert.equal(hasConsent(account), true);
});
