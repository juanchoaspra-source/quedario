// Digital Asset Links: demuestra a Android que la app com.quedario.app pertenece a quedario.com.
// Huellas SHA-256 públicas (no son secretas): la de la clave de subida y, cuando exista, la de Google Play.
export const ANDROID_PACKAGE = 'com.quedario.app';
export const ANDROID_FINGERPRINTS = [
  '64:34:F5:D9:A9:84:42:86:00:7B:C0:AC:4F:E2:4A:7B:CB:6B:1B:E2:65:C8:7B:BD:45:F8:65:FE:CE:5A:0B:9D', // clave de subida (quedario.keystore)
  'B9:8C:9F:E9:76:B7:B6:20:E2:73:75:6B:8D:5C:3D:15:19:79:98:F1:7A:43:2B:DE:FD:1F:C1:AD:6F:EB:CA:7B', // clave de firma de apps de Google Play
];

export const assetLinks = () => [{
  relation: ['delegate_permission/common.handle_all_urls'],
  target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: ANDROID_FINGERPRINTS },
}];
