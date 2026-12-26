// Permiso para usar Quedario: consentimiento explícito y mayoría de edad.
// Si cambia el texto de la pantalla, se sube la versión y se vuelve a pedir a todo el mundo.
export const CONSENT_VERSION = 1, MIN_AGE = 18;
export const hasConsent = account => account?.consent?.version === CONSENT_VERSION && !account.consent.withdrawnAt;

// Lo que se responde a una cuenta que no puede usar Quedario, o null si puede.
export const BLOCKED = 'Hemos bloqueado esta cuenta mientras revisamos una denuncia. Si crees que es un error, escríbenos.';
export const denied = account => account.blocked || account.blockedAt ? { error: BLOCKED, consent: true, blocked: true } : { error: 'Antes de seguir tienes que aceptar las condiciones de privacidad.', consent: true };

// Día (AAAA-MM-DD) en que se cumplen los 18, o null si la fecha no es válida.
export function adultOn(birthDate, now = new Date()) {
  const match = typeof birthDate === 'string' && birthDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number), date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date > now || year < now.getUTCFullYear() - 110) return null;
  return new Date(Date.UTC(year + MIN_AGE, month - 1, day)).toISOString().slice(0, 10);
}

// Decide sobre la cuenta. No guarda la fecha completa: solo el año o, si es menor, hasta cuándo no puede entrar.
export function giveConsent(account, { birthDate, accept }, now = new Date()) {
  const today = now.toISOString().slice(0, 10), minor = { error: 'Quedario es solo para personas de 18 años o más. No puedes usar esta cuenta.', minor: true, status: 403 };
  if (account.blockedAt) return { ...denied(account), status: 403 };
  if (account.minorUntil > today) return minor;
  const adult = adultOn(birthDate, now);
  if (!adult) return { error: 'Indica tu fecha de nacimiento.', status: 400 };
  if (accept !== true) return { error: 'Para usar Quedario tienes que aceptar el tratamiento de tus datos.', status: 400 };
  if (adult > today) { account.minorUntil = adult; delete account.consent; return { ...minor, save: true }; }
  const year = Number(birthDate.slice(0, 4));
  if (account.birthYear && account.birthYear !== year) return { error: 'Esa fecha no coincide con el año de nacimiento que ya habías indicado. Si aquel era incorrecto, escríbenos para corregirlo.', status: 409 };
  delete account.minorUntil;
  account.birthYear = year;
  account.consent = { version: CONSENT_VERSION, at: now.toISOString() };
  return { save: true };
}
export function withdrawConsent(account, now = new Date()) {
  if (account.consent) account.consent.withdrawnAt = now.toISOString();
}
