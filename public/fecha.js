// Ruedas de día, mes y año para la fecha de nacimiento. Escriben su resultado en el campo de fecha normal, que también se puede usar a mano.
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ROW = 44;
// Días que tiene ese mes; sin mes o sin año se permite el máximo posible.
export const daysIn = (month, year) => month ? new Date(Date.UTC(year || 2000, month, 0)).getUTCDate() : 31;
export const isoDate = ({ day, month, year }) => day && month && year ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '';

export function birthPicker(box, input) {
  const now = new Date().getFullYear(), chosen = { day: 0, month: 0, year: 0 }, range = (from, count, step = 1) => Array.from({ length: count }, (_, index) => from + index * step);
  const parts = {
    day: { name: 'Día', values: range(1, 31), text: String },
    month: { name: 'Mes', values: range(1, 12), text: value => MONTHS[value - 1] },
    year: { name: 'Año', values: range(now, 110, -1), text: String },
  };
  const decades = range(1930, 8, 10);
  box.innerHTML = `<div class="wheels">${Object.entries(parts).map(([key, { name, values, text }]) => `<div class="wheel" data-wheel="${key}" tabindex="0" role="spinbutton" aria-label="${name} de nacimiento" aria-valuetext="Sin elegir">${[0, ...values].map(value => `<div data-value="${value}">${value ? text(value) : name}</div>`).join('')}</div>`).join('')}</div>
<div class="decades" role="group" aria-label="Ir a una década">${decades.map(year => `<button type="button" class="secondary" data-decade="${year}">${year}</button>`).join('')}</div>
<p class="birth-result" aria-live="polite"></p>`;
  const wheel = key => box.querySelector(`[data-wheel="${key}"]`), rows = key => [...wheel(key).children].filter(row => !row.hidden);
  const paint = () => {
    const last = daysIn(chosen.month, chosen.year);
    for (const row of wheel('day').children) row.hidden = Number(row.dataset.value) > last;
    if (chosen.day > last) { chosen.day = last; wheel('day').scrollTop = last * ROW; }
    for (const [key, { text }] of Object.entries(parts)) {
      for (const row of wheel(key).children) row.classList.toggle('on', Number(row.dataset.value) === chosen[key]);
      wheel(key).setAttribute('aria-valuetext', chosen[key] ? text(chosen[key]) : 'Sin elegir');
      if (chosen[key]) wheel(key).setAttribute('aria-valuenow', chosen[key]); else wheel(key).removeAttribute('aria-valuenow');
    }
    for (const button of box.querySelectorAll('[data-decade]')) button.setAttribute('aria-pressed', String(!!chosen.year && Math.floor(chosen.year / 10) * 10 === Number(button.dataset.decade)));
    input.value = isoDate(chosen);
    box.querySelector('.birth-result').textContent = input.value ? `Naciste el ${chosen.day} de ${MONTHS[chosen.month - 1]} de ${chosen.year}.` : 'Gira las ruedas o toca una década para ir más rápido.';
  };
  const go = (key, value, behavior = 'smooth') => { const index = rows(key).findIndex(row => Number(row.dataset.value) === value); if (index >= 0) wheel(key).scrollTo({ top: index * ROW, behavior }); };
  for (const key of Object.keys(parts)) {
    const element = wheel(key);
    let typed = '', timer;
    element.addEventListener('scroll', () => {
      if (!element.clientHeight) return;
      const list = rows(key), value = Number(list[Math.max(0, Math.min(list.length - 1, Math.round(element.scrollTop / ROW)))].dataset.value);
      if (value !== chosen[key]) { chosen[key] = value; paint(); }
    });
    element.addEventListener('click', event => { const row = event.target.closest('[data-value]'); if (row) go(key, Number(row.dataset.value)); });
    element.addEventListener('keydown', event => {
      const list = rows(key), at = list.findIndex(row => Number(row.dataset.value) === chosen[key]), move = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10, Home: -999, End: 999 }[event.key];
      if (move) { event.preventDefault(); return go(key, Number(list[Math.max(0, Math.min(list.length - 1, at + move))].dataset.value), 'instant'); }
      if (!/^\d$/.test(event.key)) return;
      // Con teclado se puede teclear el número: 1960.
      clearTimeout(timer); typed += event.key; timer = setTimeout(() => { typed = ''; }, 1200);
      go(key, Number(typed), 'instant');
    });
  }
  box.querySelector('.decades').addEventListener('click', event => { const button = event.target.closest('[data-decade]'); if (button) go('year', Number(button.dataset.decade), 'instant'); });
  const reset = () => { for (const key of Object.keys(parts)) { chosen[key] = 0; wheel(key).scrollTop = 0; } paint(); };
  reset();
  return { reset };
}
