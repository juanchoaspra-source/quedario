import test from 'node:test';
import assert from 'node:assert/strict';
import { daysIn, isoDate } from '../public/fecha.js';

test('fecha de nacimiento: días de cada mes y fecha completa', () => {
  assert.deepEqual([daysIn(2, 1960), daysIn(2, 1961), daysIn(2, 0), daysIn(4, 1990), daysIn(0, 0)], [29, 28, 29, 30, 31]);
  assert.equal(isoDate({ day: 5, month: 3, year: 1960 }), '1960-03-05');
  assert.equal(isoDate({ day: 5, month: 0, year: 1960 }), '', 'Hasta elegir las tres partes no hay fecha');
});
