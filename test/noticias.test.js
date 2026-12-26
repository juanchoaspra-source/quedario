import test from 'node:test';
import assert from 'node:assert/strict';
import daily from '../src/noticias.json' with { type: 'json' };
import { newsInput } from '../src/news.js';
test('la tanda del día está bien escrita', () => {
  assert.match(daily.tanda, /^\d{4}-\d{2}-\d{2}$/);
  for (const item of daily.items) newsInput(item, new Date(Date.parse(daily.tanda) + 86400000));
  assert.equal(new Set(daily.items.map(item => item.url)).size, daily.items.length, 'Enlaces repetidos');
  assert.ok(daily.items.length >= 10, 'Hacen falta al menos 10');
});
