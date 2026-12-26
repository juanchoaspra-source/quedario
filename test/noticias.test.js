import test from 'node:test';
import assert from 'node:assert/strict';
import daily from '../src/noticias.json' with { type: 'json' };
import { newsInput, newsTimes } from '../src/news.js';
test('la tanda del día está bien escrita', () => {
  assert.match(daily.tanda, /^\d{4}-\d{2}-\d{2}$/);
  for (const item of daily.items) newsInput(item, new Date(Date.parse(daily.tanda) + 86400000));
  assert.equal(new Set(daily.items.map(item => item.url)).size, daily.items.length, 'Enlaces repetidos');
  assert.ok(daily.items.length >= 10, 'Hacen falta al menos 10');
});
test('sale una noticia cada hora y ninguna de madrugada', () => {
  const at = text => Date.parse(text), show = list => list.map(time => new Date(time).toISOString().slice(5, 16));
  assert.deepEqual(show(newsTimes(4, at('2026-12-26T17:00:00Z'), at('2026-12-26T19:50:00Z'))), ['12-26T20:50', '12-26T21:50', '12-27T08:00', '12-27T09:00']);
  assert.deepEqual(show(newsTimes(2, at('2026-12-27T07:41:00Z'))), ['12-27T07:41', '12-27T08:41']);
});
