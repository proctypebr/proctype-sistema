/* Central de notificações: sino com contador, lista de não lidas e "marcar como lida".
   As notificações nascem no banco (gatilhos em supabase/fase1-aprovacoes.sql): nova tarefa,
   nova solicitação de aprovação, decisão, comentário e SLA. Cada pessoa só vê as suas (RLS). */
(function () {
  const A = App;
  let itens = [], aberto = false, btn, painel;
  const sb = () => window.Sync && Sync.sb;
  const quando = s => { const m = Math.round((Date.now() - new Date(s)) / 6e4); return m < 1 ? 'agora' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : new Date(s).toLocaleDateString('pt-BR'); };
  const ICONE = { aprovacao: '✔', decisao: '⚑', sla: '⏱', tarefa: '☐', comentario: '✎', cobranca: '$', automacao: '⚙' };

  function montar() {
    btn = document.createElement('button');
    btn.className = 'sino'; btn.type = 'button'; btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z"/></svg><span class="sino-n" hidden></span>`;
    painel = document.createElement('div');
    painel.className = 'sino-painel'; painel.hidden = true; painel.setAttribute('role', 'region'); painel.setAttribute('aria-label', 'Notificações');
    document.body.append(btn, painel);
    btn.onclick = () => alternar(!aberto);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && aberto) { alternar(false); btn.focus(); } });
    document.addEventListener('mousedown', e => { if (aberto && !painel.contains(e.target) && !btn.contains(e.target)) alternar(false); });
  }
  function alternar(v) {
    aberto = v; painel.hidden = !v; btn.setAttribute('aria-expanded', String(v));
    if (v) { desenhar(); const f = painel.querySelector('button, a'); if (f) f.focus(); }
  }
  function contar() {
    const n = itens.length, b = btn.querySelector('.sino-n');
    b.hidden = !n; b.textContent = n > 49 ? '50+' : n;
    btn.setAttribute('aria-label', n ? `Notificações: ${n} não lida${n > 1 ? 's' : ''}` : 'Notificações: nenhuma não lida');
  }
  function desenhar() {
    if (!aberto) return;
    painel.innerHTML = `<div class="sino-h"><b>Notificações</b>${itens.length ? '<button class="btn sm" id="ler-todas">Marcar todas como lidas</button>' : ''}</div>
      ${itens.length ? `<ul class="sino-lista">${itens.map(n => `<li><a href="${A.esc(n.link || '#/painel')}" data-n="${n.id}"><span class="sino-ic" aria-hidden="true">${ICONE[n.tipo] || '•'}</span>
          <span><b>${A.esc(n.titulo)}</b>${n.texto ? `<small>${A.esc(n.texto)}</small>` : ''}<small class="mono">${quando(n.criada_em)}</small></span></a>
          <button class="icon-btn" data-lida="${n.id}" aria-label="Marcar como lida" title="Marcar como lida">✓</button></li>`).join('')}</ul>`
        : '<div class="empty" style="margin:10px">Nada novo por aqui ✓</div>'}`;
    const todas = painel.querySelector('#ler-todas'); if (todas) todas.onclick = () => ler(null);
    painel.querySelectorAll('[data-lida]').forEach(b => b.onclick = () => ler([Number(b.dataset.lida)]));
    painel.querySelectorAll('[data-n]').forEach(a => a.addEventListener('click', () => { ler([Number(a.dataset.n)]); alternar(false); }));
  }
  async function ler(ids) {
    const antes = itens;
    itens = ids ? itens.filter(n => !ids.includes(n.id)) : [];
    contar(); desenhar();
    const { error } = await sb().rpc('marcar_lidas', { p_ids: ids });
    if (error) { itens = antes; contar(); desenhar(); A.toast('Não deu para marcar: ' + error.message); }
  }
  async function carregar() {
    const { data, error } = await sb().from('notificacoes').select('id,tipo,titulo,texto,link,criada_em').is('lida_em', null).order('criada_em', { ascending: false }).limit(50);
    if (error) { console.warn('[notificacoes]', error.message); return; }
    itens = data || []; contar(); desenhar();
  }
  function ouvir(email) {
    sb().channel('notif-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificacoes', filter: 'para=eq.' + email }, p => {
        const n = p.new; if (!n || n.lida_em || itens.some(x => x.id === n.id)) return;
        itens.unshift(n); itens = itens.slice(0, 50); contar(); desenhar();
        A.toast('🔔 ' + n.titulo);
      }).subscribe();
  }
  // liga assim que o login terminar (sem banco on-line não há sino)
  const espera = setInterval(() => {
    if (!(window.Sync && Sync.ativo)) { clearInterval(espera); return; }
    if (sb() && Sync.eu) { clearInterval(espera); montar(); carregar(); ouvir(Sync.eu.email.toLowerCase()); setInterval(carregar, 5 * 60000); }
  }, 1000);
})();
