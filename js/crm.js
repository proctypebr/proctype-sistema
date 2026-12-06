/* CRM (Fase 7): linha do tempo de atividades, caixa de follow-up, kanban
   do funil e ligação orçamento -> etapa do cliente.
   Atividades na tabela "crm_atividades" (supabase/fase7-crm.sql), no mesmo
   padrão da tabela "tarefas": quem garante é o RLS do banco. Sem o banco
   on-line (ou antes de rodar o SQL da Fase 7), as atividades caem no
   histórico antigo do cliente — nada se perde, só não fica na linha
   do tempo. Aqui só espelha. */
(function () {
  const A = App;
  const TIPOS = [['ligacao', 'Ligação'], ['whatsapp', 'WhatsApp'], ['reuniao', 'Reunião'], ['email', 'E-mail'], ['visita', 'Visita'], ['formulario', 'Formulário'], ['outro', 'Outro']];
  const RESULTADOS = [['sem_resposta', 'Sem resposta'], ['conversamos', 'Conversamos'], ['avancou', 'Avançou'], ['perdido', 'Perdido']];
  const MOTIVOS_PERDA = ['Preço alto', 'Sem orçamento agora', 'Fechou com outro', 'Sem resposta', 'Não é o momento', 'Fora do nosso nicho', 'Outro'];
  const ETAPAS_ATIVAS = ['lead', 'contato', 'proposta', 'negociacao'];
  let cache = null, ouvindo = false;

  const sb = () => window.Sync && Sync.sb;
  const eu = () => ((Sync.eu && Sync.eu.email) || '').toLowerCase();
  const chefe = () => window.Cargos && ['ceo', 'gerente'].includes(Cargos.papel);
  const podeGravar = () => chefe() || (window.Cargos && Cargos.papel === 'comercial');
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);
  const tipoNome = t => (TIPOS.find(x => x[0] === t) || ['', t])[1];
  const resNome = r => (RESULTADOS.find(x => x[0] === r) || ['', r])[1];

  /* ---------- migração do catálogo (preços da Fase 7) ---------- */
  /* O catálogo salvo no banco é uma cópia do padrão: mudar o js/data.js
     não muda o que já está salvo. Esta migração, uma só vez, atualiza os
     5 preços — mas só os itens que ainda têm o preço antigo (ou seja,
     que ninguém editou à mão). Preço editado à mão nunca é tocado. */
  const PRECOS_ANTIGOS = { institucional: [990, 1490], loja_completa: [1190, 1990], manut_basico: [59, 99], manut_pro: [99, 149], manut_premium: [179, 249] };
  function migrarPrecos() {
    try {
      const db = A.db; if (!db || !db.catalogo || db._precosFase7) return;
      let mudou = false;
      db.catalogo.forEach(s => {
        const par = PRECOS_ANTIGOS[s.id];
        if (par && A.num(s.preco) === par[0]) { s.preco = par[1]; mudou = true; }
      });
      db._precosFase7 = true;
      if (mudou) { A.save(); console.info('[crm] preços do catálogo atualizados para os valores de 06/12/2026'); }
      else A.save();
    } catch (e) { console.warn('[crm] migração de preços:', e); }
  }
  const esperaDb = setInterval(() => { if (A.db && A.db.catalogo) { clearInterval(esperaDb); migrarPrecos(); } }, 1000);
  setTimeout(() => clearInterval(esperaDb), 30000);

  /* ---------- atividades ---------- */
  async function carregar() {
    if (!sb()) return [];
    const { data, error } = await sb().from('crm_atividades').select('*').order('criado_em', { ascending: false }).limit(2000);
    if (error) throw error;
    cache = data || [];
    ouvir(); contador();
    return cache;
  }
  function ouvir() {
    if (ouvindo || !sb()) return; ouvindo = true;
    sb().channel('crm_atividades-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'crm_atividades' }, () => {
        carregar().then(() => { const modal = document.querySelector('#modal-root .modal-bg'); if (!modal && /^#\/clientes/.test(location.hash || '#/')) A.refresh(); }).catch(() => { });
      }).subscribe();
    setInterval(contador, 10 * 60000);
  }
  const espera = setInterval(() => { if (sb() && Sync.eu) { clearInterval(espera); carregar().catch(e => console.warn('[crm]', msgErro(e))); } }, 1000);

  const porCliente = id => (cache || []).filter(a => a.cliente_id === id)
    .sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em)));

  /* regista uma atividade: na tabela quando há banco, no histórico
     antigo quando não há (offline ou SQL da Fase 7 ainda não rodado). */
  async function registrar(clienteId, atv) {
    const c = A.cliente(clienteId); if (!c) return null;
    c.ultimo_contato_em = A.today();
    if (atv.proxima_acao) c.proximo = atv.proxima_acao;
    if (atv.proxima_data) c.retorno = atv.proxima_data;
    A.save();
    if (!sb()) { fallback(c, atv); return null; }
    const reg = { cliente_id: clienteId, tipo: atv.tipo || 'outro', texto: (atv.texto || '').slice(0, 1000), resultado: atv.resultado || 'conversamos', proxima_acao: atv.proxima_acao || null, proxima_data: atv.proxima_data || null, autor: eu() || null };
    const { data, error } = await sb().from('crm_atividades').insert(reg).select('*');
    if (error || !data || !data.length) { console.warn('[crm] atividade caiu no histórico:', msgErro(error)); fallback(c, atv); return null; }
    if (cache) cache.unshift(data[0]);
    return data[0];
  }
  function fallback(c, atv) {
    c.historico = c.historico || [];
    c.historico.push({ data: A.today(), txt: '[' + tipoNome(atv.tipo || 'outro') + '] ' + (atv.texto || '') + (atv.proxima_acao ? ' → Próximo: ' + atv.proxima_acao : '') });
    A.save();
  }
  /* traz o histórico antigo para a linha do tempo, uma só vez por cliente */
  async function migrarHistorico(c) {
    if (!sb() || !c || c.hist_migrado || !(c.historico || []).length) return;
    try {
      const regs = c.historico.map(h => ({ cliente_id: c.id, tipo: 'outro', texto: String(h.txt || '').slice(0, 1000), resultado: 'conversamos', autor: eu() || null }));
      const { error } = await sb().from('crm_atividades').insert(regs);
      if (!error) { c.hist_migrado = true; A.save(); await carregar(); }
    } catch (e) { console.warn('[crm] migração do histórico:', msgErro(e)); }
  }

  /* ---------- etapa do cliente conforme o orçamento ---------- */
  function etapaPorOrcamento(o, motivo) {
    const cl = A.cliente(o.clienteId); if (!cl) return;
    if (o.status === 'aprovado') {
      if (cl.etapa !== 'fechado') { cl.etapa = 'fechado'; A.save(); }
      registrar(o.clienteId, { tipo: 'outro', texto: 'Aprovou o orçamento ' + o.numero, resultado: 'avancou' });
      return;
    }
    if (o.status === 'recusado' || o.status === 'expirado') {
      if (!ETAPAS_ATIVAS.includes(cl.etapa)) return;
      const outroAberto = (A.db.orcamentos || []).some(x => x.clienteId === o.clienteId && x.id !== o.id && ['enviado', 'rascunho'].includes(x.status));
      if (outroAberto) return; // ainda há proposta em aberto: não marca como perdido
      cl.etapa = 'perdido';
      cl.motivo_perda = motivo || (o.status === 'expirado' ? 'Proposta expirou sem resposta' : '');
      A.save();
      registrar(o.clienteId, { tipo: 'outro', texto: (o.status === 'expirado' ? 'Proposta ' + o.numero + ' expirou sem resposta' : 'Recusou o orçamento ' + o.numero) + (cl.motivo_perda ? ' — ' + cl.motivo_perda : ''), resultado: 'perdido' });
    }
  }
  function pedirMotivoPerda(cl, depois) {
    const A2 = App;
    A2.modal({
      title: 'Motivo da perda — ' + (cl.empresa || cl.nome),
      body: `<p class="muted" style="margin-top:0">Registrar o motivo ajuda a melhorar a abordagem e o preço.</p>
        <div class="field"><label>Motivo</label><select id="mp-motivo">${A2.opts(MOTIVOS_PERDA.map(m => [m, m]), MOTIVOS_PERDA[0])}</select></div>
        <div class="field"><label>Detalhe (opcional)</label><input id="mp-det" placeholder="Ex.: achou R$ 1.490 caro, queria parcelar"></div>`,
      buttons: [{ label: 'Cancelar' }, {
        label: 'Salvar motivo', cls: 'pri', onClick: el => {
          const m = el.querySelector('#mp-motivo').value, d = el.querySelector('#mp-det').value.trim();
          depois(m + (d ? ' — ' + d : ''));
        }
      }]
    });
  }

  /* ---------- follow-ups ---------- */
  /* Regras (sem IA, sem custo): retorno vencido · proposta enviada há 3+
     dias sem resposta · lead sem contato há 7+ dias. */
  function followups() {
    const db = A.db, hoje = A.today(), out = [];
    (db.clientes || []).forEach(c => {
      if (!ETAPAS_ATIVAS.includes(c.etapa)) return;
      const nome = c.empresa || c.nome || 'Cliente';
      if (c.retorno && c.retorno < hoje) out.push({ cliente: c, kind: 'retorno', titulo: 'Retorno vencido: ' + nome, texto: (c.proximo || 'Retorno') + ' · era ' + A.fdate(c.retorno), urgente: true });
      const ultimo = c.ultimo_contato_em || c.criado || '';
      if (ultimo && A.daysUntil(ultimo) <= -7) out.push({ cliente: c, kind: 'parado', titulo: 'Lead parado há ' + (-A.daysUntil(ultimo)) + ' dias: ' + nome, texto: 'Último contato ' + A.fdate(ultimo) + ' · ' + (c.origem || 'origem não registada'), urgente: false });
    });
    (db.orcamentos || []).forEach(o => {
      if (o.status !== 'enviado') return;
      const dias = -A.daysUntil(o.data);
      if (dias >= 3) {
        const c = A.cliente(o.clienteId); if (!c || !ETAPAS_ATIVAS.includes(c.etapa)) return;
        out.push({ cliente: c, kind: 'proposta', titulo: 'Proposta sem resposta há ' + dias + ' dias: ' + (c.empresa || c.nome), texto: o.numero + ' · ' + (o.titulo || '') + ' · ' + A.money(A.totalOrc(o).total), urgente: dias >= 5 });
      }
    });
    return out.sort((a, b) => (b.urgente - a.urgente) || a.titulo.localeCompare(b.titulo));
  }
  function contador() {
    const a = document.querySelector('#nav a[data-r="clientes"]'); if (!a || !A.db) return;
    const n = followups().filter(f => f.urgente).length;
    let b = a.querySelector('.nav-badge');
    if (!n) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'nav-badge bad'; a.appendChild(b); }
    b.textContent = n; b.setAttribute('aria-label', n + ' follow-ups urgentes');
  }

  /* ---------- caixa de follow-up no Painel ---------- */
  App.crmPainel = function (el) {
    const lista = followups();
    const card = document.createElement('div'); card.className = 'card crm-painel'; card.style.marginBottom = '14px';
    const urg = lista.filter(f => f.urgente).length;
    card.innerHTML = `<div class="row between"><h3 style="margin:0">Follow-ups do CRM ${urg ? `<span class="pill bad">${urg} urgente${urg > 1 ? 's' : ''}</span>` : ''}</h3><a class="btn sm" href="#/clientes">Abrir CRM (${lista.length})</a></div>
      ${lista.length ? lista.slice(0, 6).map(f => `<div class="list-item"><div><div class="t">${A.esc(f.titulo)}</div><div class="s">${A.esc(f.texto)}</div></div><a class="btn sm" href="#/clientes?id=${f.cliente.id}">Abrir</a></div>`).join('') : '<div class="muted">Nada pendente — nenhum retorno vencido, proposta sem resposta ou lead parado. ✓</div>'}`;
    const g = el.querySelector('.grid'); if (!g) return; g.before(card);
  };

  /* ---------- follow-up vira tarefa ---------- */
  async function criarFollowup(clienteId, titulo, prazo) {
    if (!sb()) { A.toast('Follow-up precisa do banco on-line.'); return null; }
    const { data, error } = await sb().from('tarefas').insert({ titulo, descricao: 'Follow-up do CRM', prioridade: 'media', status: 'a_fazer', responsavel: eu() || null, prazo: prazo || null, cliente_id: clienteId, criado_por: eu() || '' }).select('*');
    if (error || !data || !data.length) { A.toast('Não deu para criar o follow-up: ' + (error ? msgErro(error) : 'sem permissão')); return null; }
    A.toast('Follow-up criado em Tarefas ✓');
    return data[0];
  }

  /* ---------- mensagens prontas de follow-up (1 clique -> WhatsApp) ---------- */
  function msgFollowup(cl, qual) {
    const tpl = (REF.mensagens || []).find(m => m[0] === qual);
    if (!tpl) return '';
    return tpl[2].replaceAll('{nome}', (cl.nome || cl.empresa || '').split(' ')[0])
      .replaceAll('{segmento}', cl.nicho || 'seu ramo')
      .replaceAll('{link}', '');
  }

  window.CRM = {
    TIPOS, RESULTADOS, MOTIVOS_PERDA, ETAPAS_ATIVAS,
    carregar, porCliente, registrar, migrarHistorico, etapaPorOrcamento, pedirMotivoPerda,
    followups, contador, criarFollowup, msgFollowup, tipoNome, resNome, podeGravar, migrarPrecos
  };
})();
