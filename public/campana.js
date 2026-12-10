// Campaña de promoción: si se llega con ?o=origen (y opcionalmente &v=variante), se recuerda en este navegador
// 30 días para atribuir la cuenta nueva a esa publicación, y se cuenta la visita. No se guarda quién es.
(() => {
  const KEY = 'quedario.campana', DAYS = 30;
  const clean = (value, pattern) => { const text = String(value || '').trim().toLowerCase(); return pattern.test(text) ? text : ''; };
  const params = new URLSearchParams(location.search);
  const o = clean(params.get('o'), /^[a-z0-9][a-z0-9-]{0,47}$/), v = clean(params.get('v'), /^[a-z]$/);
  if (o) {
    try { localStorage.setItem(KEY, JSON.stringify({ o, v, at: Date.now() })); } catch {}
    const seen = 'quedario.campana.vista.' + o + '.' + v;
    if (!sessionStorage.getItem(seen)) {
      sessionStorage.setItem(seen, '1');
      fetch('/api/campana/visita', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ o, v, ref: document.referrer || '' }) }).catch(() => {});
    }
    params.delete('o'); params.delete('v');
    const rest = params.toString();
    history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  }
  window.quedarioCampana = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      return saved && Date.now() - saved.at < DAYS * 86400000 ? { o: saved.o, v: saved.v } : null;
    } catch { return null; }
  };
})();
