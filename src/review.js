// Acceso de revisión para Google Play: un usuario fijo con contraseña, sin Google.
// La contraseña solo existe como secreto de Cloudflare (REVIEW_LOGIN_PASSWORD). Si no está, el acceso no existe.
export const REVIEW_EMAIL = 'revision@quedario.com';
export const REVIEW_NAME = 'Revisión Google Play';

const digest = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value))));

export const reviewLoginEnabled = env => typeof env.REVIEW_LOGIN_PASSWORD === 'string' && env.REVIEW_LOGIN_PASSWORD.length >= 12;

// Compara resúmenes de igual longitud recorriendo siempre todos los bytes.
export async function reviewCredentialsMatch(env, email, password) {
  if (!reviewLoginEnabled(env) || typeof email !== 'string' || typeof password !== 'string' || password.length > 128) return false;
  const [given, expected] = await Promise.all([digest(password), digest(env.REVIEW_LOGIN_PASSWORD)]);
  let diff = email.trim().toLowerCase() === REVIEW_EMAIL ? 0 : 1;
  for (let i = 0; i < expected.length; i++) diff |= given[i] ^ expected[i];
  return diff === 0;
}
