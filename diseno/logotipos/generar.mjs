// Propuestas de logotipo. Uso, desde la raíz del proyecto: node diseno/logotipos/generar.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp');
const dir = new URL('.', import.meta.url), RED = '#c1121f', INK = '#2b1719';
const RB = ['#e40303','#ff8c00','#ffed00','#008026','#24408e','#732982'];
const SK = ['#f6d3b3','#5c3317','#dba474','#3b2219','#c68642','#8d5524'];
const at = (r, deg) => [256 + r * Math.sin(deg * Math.PI / 180), 222 - r * Math.cos(deg * Math.PI / 180)];
const arc = (r, a, b, c, w) => { const [x, y] = at(r, a), [X, Y] = at(r, b); return `<path d="M${x} ${y}A${r} ${r} 0 0 1 ${X} ${Y}" fill="none" stroke="${c}" stroke-width="${w}"/>`; };
const bg = `<rect width="512" height="512" rx="112" fill="${RED}"/>`;
// Puño en una caja de 100 x 190 con el origen arriba a la izquierda.
const fist = (x, y, s, skin, band, line) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${line}" stroke-width="5" stroke-linejoin="round"><path fill="${skin}" d="M26 88h50v100H26z"/><path fill="${band}" d="M20 132h62v26H20z"/><path fill="${skin}" d="M6 40h88v38c0 18-9 30-20 34H28C14 108 6 94 6 76z"/>${[6, 28, 50, 72].map((v, i) => `<rect x="${v}" y="${[10, 2, 2, 10][i]}" width="22" height="52" rx="10" fill="${skin}"/>`).join('')}<path fill="${skin}" d="M8 56h54c14 0 14 23 0 23H36c0 8-6 12-14 12C10 90 6 78 8 56z"/></g>`;
const stem = c => `<path d="M382 120v318" stroke="${c}" stroke-width="58" stroke-linecap="round"/>`;
const corro = bg + stem('#fff') + `<circle cx="256" cy="222" r="150" fill="#fff"/>` + RB.map((c, i) => arc(112, i * 60 - 30, i * 60 + 30.5, c, 46)).join('') + SK.map((c, i) => { const [x, y] = at(112, i * 60); return `<circle cx="${x}" cy="${y}" r="31" fill="${c}" stroke="#fff" stroke-width="7"/>`; }).join('');
const voz = bg + stem('#fff') + `<circle cx="250" cy="222" r="160" fill="#fff"/><clipPath id="k"><circle cx="250" cy="222" r="146"/></clipPath><g clip-path="url(#k)">${fist(112, 160, 1.02, SK[0], RB[4], INK)}${fist(286, 160, 1.02, SK[4], RB[3], INK)}${fist(187, 106, 1.26, SK[1], RB[5], INK)}</g>`;
// Símbolo de la paz, dibujado sin tipografías.
const peace = (x, y, r) => { const d = r * Math.SQRT1_2; return `<g fill="none" stroke="#fff" stroke-width="5.5"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x} ${y - r}V${y + r}M${x} ${y}L${x - d} ${y + d}M${x} ${y}L${x + d} ${y + d}"/></g>`; };
// Mujeres antifascistas: símbolo de Venus con las dos banderas dentro.
const venus = (x, y, r) => `<g stroke="#fff" stroke-linecap="round"><path stroke-width="5.5" d="M${x} ${y + r}V${y + r + 15}M${x - 9} ${y + r + 8}h18"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="none"/></g><g transform="translate(${x} ${y}) scale(${r / 12}) translate(-12 -12)"><path d="M9.6 4.9v12.6" stroke="#1b1b1b" stroke-width="1.3" stroke-linecap="round"/><path fill="#1b1b1b" d="M9.6 5.2c3.2-1.7 5.6 1.5 9.3 0v6.3c-3.7 1.5-6.1-1.7-9.3 0z"/><path d="M6 8.4v9.2" stroke="#c1121f" stroke-width="1.3" stroke-linecap="round"/><path fill="#c1121f" stroke="#fff" stroke-width=".6" d="M6 8.6c3.2-1.7 5.6 1.5 9.6 0v6.4c-4 1.5-6.4-1.7-9.6 0z"/></g>`;
// Pulseras: rojo, amarillo y morado de la bandera republicana.
const REP = ['#d8161f', '#ffc400', '#6b2a86'];
const conv = bg + stem('#fff') + `<circle cx="256" cy="222" r="180" fill="#fff"/>` + RB.map((c, i) => arc(142, i * 60 - 30, i * 60 + 30.5, c, 60)).join('') + peace(256, 80, 22) + venus(256, 355, 17) + `<clipPath id="m"><circle cx="256" cy="222" r="106"/></clipPath><g clip-path="url(#m)">${fist(163, 184, .66, SK[0], REP[0], INK)}${fist(283, 184, .66, SK[4], REP[2], INK)}${fist(212, 145, .88, SK[1], REP[1], INK)}</g>`;
const all = { 'A-corro': corro, 'B-voz-libre': voz, 'C-convivencia': conv }, parts = [];
let i = 0; for (const [n, body] of Object.entries(all)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${body}</svg>`;
  fs.writeFileSync(new URL(n + '.svg', dir), svg); const x = 40 + i++ * 390;
  for (const [s, dx, y] of [[330, 0, 80], [96, 40, 440], [48, 170, 464], [28, 250, 474]]) parts.push({ input: await sharp(Buffer.from(svg), { density: 144 }).resize(s).png().toBuffer(), left: x + dx, top: y });
}
const label = ['A · El corro','B · Voz libre','C · Convivencia'].map((t, k) => `<text x="${40 + k * 390}" y="54" font-family="Segoe UI" font-weight="700" font-size="28" fill="${INK}">${t}</text>`).join('');
fs.writeFileSync(new URL('comparativa.png', dir), await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1190" height="570"><rect width="1190" height="570" fill="#fdf6f5"/>${label}</svg>`)).composite(parts).png().toBuffer());
