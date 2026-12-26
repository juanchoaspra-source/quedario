import test from 'node:test';
import assert from 'node:assert/strict';
import daily from '../src/noticias.json' with { type: 'json' };
import { newsInput, newsTimes, newsPage } from '../src/news.js';
test('la tanda del día está bien escrita', () => {
  assert.match(daily.tanda, /^\d{4}-\d{2}-\d{2}(-[a-z])?$/);
  for (const item of daily.items) newsInput(item, new Date(Date.parse(daily.tanda.slice(0, 10)) + 86400000));
  assert.equal(new Set(daily.items.map(item => item.url)).size, daily.items.length, 'Enlaces repetidos');
  // El mínimo es para la tanda principal; las extra del mismo día (-b, -c…) pueden ser cortas.
  assert.ok(daily.items.length >= (daily.tanda.length > 10 ? 1 : 10), 'Hacen falta al menos 10');
});
test('sale una noticia cada hora y ninguna de madrugada', () => {
  const at = text => Date.parse(text), show = list => list.map(time => new Date(time).toISOString().slice(5, 16));
  assert.deepEqual(show(newsTimes(4, at('2026-12-26T17:00:00Z'), at('2026-12-26T19:50:00Z'))), ['12-26T20:50', '12-26T21:50', '12-27T08:00', '12-27T09:00']);
  assert.deepEqual(show(newsTimes(2, at('2026-12-27T07:41:00Z'))), ['12-27T07:41', '12-27T08:41']);
});
test('una tanda puede pedir más ritmo, sin salir de madrugada', () => {
  const at = text => Date.parse(text), show = list => list.map(time => new Date(time).toISOString().slice(5, 16));
  assert.deepEqual(show(newsTimes(4, at('2026-12-26T21:30:00Z'), at('2026-12-26T21:25:00Z'), 12)), ['12-26T21:37', '12-26T21:49', '12-27T08:00', '12-27T08:12']);
  assert.deepEqual(show(newsTimes(4, at('2026-12-26T21:30:00Z'), at('2026-12-26T21:25:00Z'), 12, true)), ['12-26T21:37', '12-26T21:49', '12-26T22:01', '12-26T22:13'], 'Con «noche» no se para');
});
test('la página abierta neutraliza el texto y enlaza la fuente', () => {
  const html = newsPage({ text: '<script>x</script> "hola"', source: 'Medio & Co', url: 'https://medio.example/?a=1&b="2"', date: '2026-12-20', post: 7 });
  assert.ok(!html.includes('<script') && !html.includes('b="2"'));
  assert.ok(html.includes('https://quedario.com/n/7') && html.includes('Medio &#38; Co') && html.includes('20/12/2026'));
});
