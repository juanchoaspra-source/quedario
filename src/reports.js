// Denuncias de contenido (requisito de Google Play para apps con contenido de usuarios).
// La copia del contenido la hace el grupo en el servidor: el panel ve lo que se denunció aunque después cambie.
export const REPORT_KINDS = ['group', 'event', 'comment', 'member'];
export const REPORT_REASONS = {
  ofensivo: 'Contenido ofensivo o de odio',
  acoso: 'Acoso o amenazas',
  edad: 'Parece menor de 18 años',
  menores: 'Abuso o explotación de menores',
  sexual: 'Contenido sexual',
  violencia: 'Violencia o actividad peligrosa',
  ilegal: 'Actividad ilegal',
  spam: 'Spam o engaño',
  privacidad: 'Datos personales de otra persona',
  otro: 'Otro motivo',
};
const MAX_REPORTS = 2000;
const clip = (value, size) => String(value ?? '').slice(0, size);

// Copia del contenido denunciado dentro de un grupo. Devuelve null si no existe.
export function reportSnapshot(group, kind, targetId) {
  if (kind === 'group') return { title: clip(group.name, 80), detail: clip(group.city, 80), authorToken: group.owner || '' };
  if (kind === 'event') {
    const event = group.events.find(item => item.id === targetId);
    return event && { title: clip(event.title, 100), detail: clip(`${event.place || ''} · ${event.date || ''}`, 300), hasImage: !!event.image, authorToken: event.creatorToken || '' };
  }
  if (kind === 'comment') {
    for (const event of group.events) {
      const comment = (event.comments || []).find(item => item.id === targetId);
      if (comment) return { title: clip(comment.name, 60), detail: clip(comment.text, 500), eventId: event.id, eventTitle: clip(event.title, 100), authorToken: comment.token || '' };
    }
    return null;
  }
  if (kind === 'member') {
    const member = group.members.find(item => item.id === targetId);
    return member && { title: clip(member.name, 60), detail: '', authorToken: member.token || '' };
  }
  return null;
}

// Acción de moderación del responsable de Quedario sobre un grupo. Devuelve el texto de lo hecho o lanza un error.
export function moderate(group, kind, targetId) {
  if (kind === 'group') { group.closed = true; return 'Grupo cerrado.'; }
  if (kind === 'event') {
    const before = group.events.length;
    group.events = group.events.filter(event => event.id !== targetId);
    if (group.events.length === before) throw new Error('La quedada ya no existe.');
    return 'Quedada eliminada.';
  }
  if (kind === 'comment') {
    for (const event of group.events) {
      const before = (event.comments || []).length;
      event.comments = (event.comments || []).filter(comment => comment.id !== targetId);
      if (event.comments.length !== before) return 'Comentario eliminado.';
    }
    throw new Error('El comentario ya no existe.');
  }
  if (kind === 'member') {
    const member = group.members.find(item => item.id === targetId);
    if (!member) throw new Error('La persona ya no está en el grupo.');
    if (!group.banned.includes(member.token)) group.banned.push(member.token);
    group.admins = group.admins.filter(token => token !== member.token);
    group.members = group.members.filter(item => item.id !== member.id);
    for (const event of group.events) event.participants = event.participants.filter(participant => participant.token !== member.token);
    if (!group.admins.length && group.members.length) group.admins.push(group.members[0].token);
    return 'Persona expulsada del grupo.';
  }
  throw new Error('Tipo de denuncia no válido.');
}

export class Reports {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const body = request.method === 'POST' ? await request.json() : {};
    if (path === '/add') {
      const id = `${new Date().toISOString()}-${crypto.randomUUID().slice(0, 8)}`;
      await this.ctx.storage.put(`report:${id}`, { id, ...body.report, status: 'pendiente', createdAt: new Date().toISOString() });
      const keys = [...(await this.ctx.storage.list({ prefix: 'report:' })).keys()];
      if (keys.length > MAX_REPORTS) await this.ctx.storage.delete(keys.slice(0, keys.length - MAX_REPORTS).slice(0, 128));
      return Response.json({ ok: true, id });
    }
    if (path === '/update') {
      const key = `report:${clip(body.id, 80)}`, report = await this.ctx.storage.get(key);
      if (!report) return Response.json({ error: 'Denuncia no encontrada.' }, { status: 404 });
      Object.assign(report, { status: clip(body.status, 20) || report.status, action: clip(body.action, 120) || report.action || '', updatedAt: new Date().toISOString() });
      await this.ctx.storage.put(key, report);
      return Response.json({ ok: true, report });
    }
    if (path === '/get') return Response.json({ report: (await this.ctx.storage.get(`report:${clip(body.id, 80)}`)) || null });
    const reports = [...(await this.ctx.storage.list({ prefix: 'report:', reverse: true, limit: 300 })).values()];
    reports.sort((a, b) => (a.status === 'pendiente' ? 0 : 1) - (b.status === 'pendiente' ? 0 : 1) || b.createdAt.localeCompare(a.createdAt));
    return Response.json({ reports, pending: reports.filter(report => report.status === 'pendiente').length });
  }
}
export const reportsRequest = (env, path, body) => env.REPORTS.get(env.REPORTS.idFromName('reports')).fetch(new Request(`https://reports${path}`, { method: 'POST', body: JSON.stringify(body || {}) }));
