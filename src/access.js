// Tres niveles de acceso, de más genérico a más privado:
//   abierto   → sale en «Grupos abiertos» y cualquiera con cuenta entra directamente.
//   solicitud → sale en la lista, pero un administrador aprueba cada entrada.
//   privado   → no sale en ninguna lista; se entra con invitación o con solicitud desde el enlace.
export const ACCESS = ['abierto', 'solicitud', 'privado'];
const DAY = 86400000, INVITE_DAYS = 7, REJECT_DAYS = 7, REQUEST_DAYS = 90, MAX_REQUESTS = 300, MAX_INVITES = 100;
export function setAccess(group, access) {
  if (!ACCESS.includes(access)) throw new Error('Elige un tipo de acceso válido.');
  group.access = access;
  group.public = access === 'abierto';
}
export function migrate(group) {
  group.platform ??= 'whatsapp';
  group.city ??= '';
  group.admins ??= [group.owner];
  group.members ??= [];
  group.banned ??= [];
  group.requests ??= [];
  group.invites ??= [];
  group.rejected ??= {};
  if (!group.access) {
    // Primera vez: el grupo pasa de «enlace + contraseña» a niveles de acceso. Quien ya podía entrar sigue dentro.
    for (const p of [{ token: group.owner, name: 'Creador del grupo' }, ...group.events.flatMap(e => e.participants)]) {
      if (!group.banned.includes(p.token) && !group.members.some(m => m.token === p.token)) group.members.push({ id: crypto.randomUUID(), token: p.token, name: p.name, version: -1 });
    }
    if (group.password) {
      // Quien no tenía la contraseña vigente estaba fuera: pasa a la lista de solicitudes para que decida un administrador.
      const outside = group.members.filter(m => !isAdmin(group, m.token) && m.version !== (group.accessVersion ?? 0));
      group.members = group.members.filter(m => !outside.includes(m));
      for (const m of outside) group.requests.push({ id: crypto.randomUUID(), token: m.token, name: m.name || 'Sin nombre', message: 'Estaba en el grupo antes de cambiar la contraseña.', invitedBy: '', createdAt: Date.now() });
    }
    delete group.password; delete group.accessVersion;
    setAccess(group, group.public ? 'abierto' : 'privado');
  }
  return group;
}
export const isAdmin = (group, token) => (group.admins || [group.owner]).includes(token);
export const isMember = (group, token) => isAdmin(group, token) || group.members.some(m => m.token === token);
export const canRead = (group, token) => !group.banned?.includes(token) && (isMember(group, token) || (group.access === 'abierto' && !group.closed));

// Lo único que ve quien todavía no es miembro.
export function groupPreview(group, token) {
  if (group.banned.includes(token)) return null;
  return { name: group.name, city: group.city || '', members: group.members.length, access: group.access, closed: !!group.closed, requested: group.requests.some(r => r.token === token), rejected: (group.rejected[token] || 0) > Date.now() - REJECT_DAYS * DAY };
}
export function createInvite(group, token, now = Date.now()) {
  group.invites = group.invites.filter(invite => invite.expiresAt > now);
  if (group.invites.length >= MAX_INVITES) throw new Error('Hay demasiadas invitaciones sin usar. Espera a que caduquen.');
  const code = crypto.randomUUID().replaceAll('-', '');
  group.invites.push({ code, by: token, expiresAt: now + INVITE_DAYS * DAY });
  return code;
}
// Pide entrar. Devuelve 'dentro' si entra ya (grupo abierto o invitación de un administrador) o 'pendiente'.
export function requestEntry(group, token, { name, message = '', invite = '' }, now = Date.now()) {
  if (isMember(group, token)) return 'dentro';
  if (group.closed) throw new Error('El grupo está cerrado y no admite nuevas entradas.');
  // Una invitación vale una sola vez. Si la creó alguien que ya no está en el grupo, no cuenta.
  const found = group.invites.find(item => item.code === invite && item.expiresAt > now && isMember(group, item.by));
  if (found) group.invites = group.invites.filter(item => item !== found);
  if (group.access === 'abierto' || (found && isAdmin(group, found.by))) {
    ensureMember(group, token, name);
    group.requests = group.requests.filter(r => r.token !== token);
    delete group.rejected[token];
    return 'dentro';
  }
  const inviter = found ? group.members.find(m => m.token === found.by)?.name || '' : '';
  const pending = group.requests.find(r => r.token === token);
  if (pending) { Object.assign(pending, { name, message, ...(inviter ? { invitedBy: inviter } : {}) }); return 'pendiente'; }
  for (const [who, at] of Object.entries(group.rejected)) if (at <= now - REJECT_DAYS * DAY) delete group.rejected[who];
  if (group.rejected[token]) throw new Error('Un administrador ha rechazado tu solicitud. Podrás volver a pedirlo pasados unos días.');
  group.requests = group.requests.filter(r => r.createdAt > now - REQUEST_DAYS * DAY);
  if (group.requests.length >= MAX_REQUESTS) throw new Error('Este grupo tiene demasiadas solicitudes pendientes. Inténtalo más adelante.');
  group.requests.push({ id: crypto.randomUUID(), token, name, message, invitedBy: inviter, createdAt: now });
  return 'pendiente';
}
// Un administrador acepta o rechaza. Devuelve la solicitud resuelta.
export function resolveRequest(group, requestId, accept, now = Date.now()) {
  const request = group.requests.find(r => r.id === requestId);
  if (!request) throw new Error('Esa solicitud ya no está pendiente.');
  if (accept) ensureMember(group, request.token, request.name); else group.rejected[request.token] = now;
  group.requests = group.requests.filter(r => r !== request);
  return request;
}
export function ensureMember(group, token, name = '') {
  let member = group.members.find(item => item.token === token);
  if (!member) {
    if (group.members.length >= 2000) throw new Error('El grupo ha alcanzado su límite de miembros.');
    member = { id: crypto.randomUUID(), token, name: typeof name === 'string' ? name.trim().slice(0, 60) : '' };
    group.members.push(member);
  }
  return member;
}
// Salir por decisión propia: no es una expulsión, así que se puede volver a pedir entrada.
export function leaveGroup(group, token, now = Date.now()) {
  if (isAdmin(group, token) && group.admins.length === 1) throw new Error(group.members.length > 1 ? 'Eres el único administrador. Nombra a otra persona antes de salir.' : 'Eres la única persona del grupo. Si ya no lo quieres, bórralo desde Ajustes.');
  group.admins = group.admins.filter(item => item !== token);
  if (group.owner === token) group.owner = group.admins[0];
  group.members = group.members.filter(member => member.token !== token);
  for (const event of group.events) if (+new Date(event.endDate || event.date) > now) event.participants = event.participants.filter(person => person.token !== token);
}
export function linkLegacyIdentity(group, legacyToken, accountToken) {
  if (!legacyToken || legacyToken === accountToken || group.banned.includes(legacyToken) || group.banned.includes(accountToken)) return false;
  const belongsToLegacy = group.owner === legacyToken || group.admins.includes(legacyToken) || group.members.some(member => member.token === legacyToken) || group.events.some(event => event.creatorToken === legacyToken || event.participants.some(participant => participant.token === legacyToken) || (event.comments || []).some(comment => comment.token === legacyToken));
  if (!belongsToLegacy) return false;
  if (group.owner === legacyToken) group.owner = accountToken;
  group.admins = [...new Set(group.admins.map(token => token === legacyToken ? accountToken : token))];
  const legacyMember = group.members.find(member => member.token === legacyToken);
  const accountMember = group.members.find(member => member.token === accountToken);
  if (legacyMember && accountMember) {
    if (!accountMember.name && legacyMember.name) accountMember.name = legacyMember.name;
    group.members = group.members.filter(member => member !== legacyMember);
  } else if (legacyMember) legacyMember.token = accountToken;
  for (const event of group.events) {
    if (event.creatorToken === legacyToken) event.creatorToken = accountToken;
    for (const participant of event.participants) if (participant.token === legacyToken) participant.token = accountToken;
    event.participants = event.participants.filter((participant, index, all) => all.findIndex(item => item.token === participant.token) === index);
    for (const comment of event.comments || []) if (comment.token === legacyToken) comment.token = accountToken;
  }
  return true;
}
