// Genera los iconos de la app con el logotipo elegido (C · Convivencia). Uso: node diseno/logotipos/aplicar.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp');
const src = fs.readFileSync(new URL('C-convivencia.svg', import.meta.url), 'utf8'), icons = new URL('../../public/icons/', import.meta.url);
const inner = src.replace(/^<svg[^>]*>|<\/svg>$/g, ''), art = inner.replace(/^<rect[^>]*\/>/, '');
const png = (body, size) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1024" height="1024">${body}</svg>`)).resize(size).png().toBuffer();
// Sin esquinas transparentes: el sistema recorta el icono, y el dibujo queda dentro de la zona segura.
const full = k => `<rect width="512" height="512" fill="#c1121f"/><g transform="translate(256 256) scale(${k}) translate(-256 -254)">${art}</g>`;
for (const [name, body, size] of [['icon-192', inner, 192], ['icon-512', inner, 512], ['icon-maskable-512', full(.76), 512], ['apple-touch-icon', full(.94), 180]]) fs.writeFileSync(new URL(name + '.png', icons), await png(body, size));
const T = (y, s, w, c, t) => `<text x="390" y="${y}" font-family="Segoe UI" font-size="${s}" font-weight="${w}" fill="${c}">${t}</text>`;
const stripe = ['#e40303', '#ff8c00', '#ffed00', '#008026', '#24408e', '#732982'].map((c, i) => `<rect x="${i * 171}" y="486" width="172" height="14" fill="${c}"/>`).join('');
fs.writeFileSync(new URL('../og.png', icons), await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500"><rect width="1024" height="500" fill="#fdf6f5"/>${T(178, 64, 700, '#c1121f', 'quedario')}${T(240, 36, 700, '#2b1719', 'Voz libre. Gente diversa.')}${T(288, 36, 700, '#c1121f', 'Izquierda viva.')}${T(338, 22, 400, '#745a5b', 'Muro, chat y quedadas con tu gente.')}${stripe}</svg>`)).composite([{ input: await png(inner, 270), left: 80, top: 108 }]).png().toBuffer());
