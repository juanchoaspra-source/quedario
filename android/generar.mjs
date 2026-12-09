// Genera el proyecto Android (TWA) de Quedario con la librería de Bubblewrap.
// Uso: node generar.mjs <url-del-manifiesto-para-descargar-iconos> <carpeta-destino>
import { TwaManifest, TwaGenerator, ConsoleLog } from '@bubblewrap/core';
import fs from 'node:fs/promises';
import path from 'node:path';

const [, , manifestUrl, target] = process.argv;
const twa = await TwaManifest.fromWebManifest(manifestUrl);
const origin = new URL(manifestUrl).origin;
Object.assign(twa, {
  packageId: 'com.quedario.app',
  host: 'quedario.com',
  name: 'Quedario',
  launcherName: 'Quedario',
  startUrl: '/?app=1',
  webManifestUrl: new URL(manifestUrl),
  fullScopeUrl: new URL('https://quedario.com/'),
  iconUrl: `${origin}/icons/icon-512.png`,
  maskableIconUrl: `${origin}/icons/icon-maskable-512.png`,
  appVersionName: '1.0.0',
  appVersionCode: 1,
  fallbackType: 'customtabs',
  enableNotifications: false,
  enableSiteSettingsShortcut: false,
  orientation: 'portrait',
  signingKey: { path: 'C:\\QuedarioAndroid\\firma\\quedario.keystore', alias: 'quedario' },
});
await fs.mkdir(target, { recursive: true });
await new TwaGenerator().createTwaProject(target, twa, new ConsoleLog('generar'));
// Las URL de iconos locales solo sirven para descargarlos: en el archivo guardado ponemos las públicas.
twa.iconUrl = 'https://quedario.com/icons/icon-512.png';
twa.maskableIconUrl = 'https://quedario.com/icons/icon-maskable-512.png';
twa.webManifestUrl = new URL('https://quedario.com/manifest.webmanifest');
await twa.saveToFile(path.join(target, 'twa-manifest.json'));
console.log('Proyecto generado en', target);
