import test from 'node:test';
import assert from 'node:assert/strict';
import { REVIEW_EMAIL, reviewLoginEnabled, reviewCredentialsMatch } from '../src/review.js';

const env = { REVIEW_LOGIN_PASSWORD: 'clave-de-prueba-larga' };

test('el acceso de revisión no existe sin secreto o con uno corto', async () => {
  assert.equal(reviewLoginEnabled({}), false);
  assert.equal(reviewLoginEnabled({ REVIEW_LOGIN_PASSWORD: 'corta' }), false);
  assert.equal(await reviewCredentialsMatch({}, REVIEW_EMAIL, ''), false);
});

test('solo entra el usuario de revisión con la contraseña correcta', async () => {
  assert.equal(await reviewCredentialsMatch(env, REVIEW_EMAIL, 'clave-de-prueba-larga'), true);
  assert.equal(await reviewCredentialsMatch(env, ' Revision@Quedario.com ', 'clave-de-prueba-larga'), true);
  assert.equal(await reviewCredentialsMatch(env, REVIEW_EMAIL, 'otra-clave-cualquiera'), false);
  assert.equal(await reviewCredentialsMatch(env, 'otra@quedario.com', 'clave-de-prueba-larga'), false);
  assert.equal(await reviewCredentialsMatch(env, REVIEW_EMAIL, 'x'.repeat(200)), false);
  assert.equal(await reviewCredentialsMatch(env, REVIEW_EMAIL, undefined), false);
});
