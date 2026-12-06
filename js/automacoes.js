/* Automações e avisos, metas por pessoa, busca global e backup (Fase 12).
   Prioridades 7 e 8 da auditoria de 06/12/2026.
   Só regras sobre dados que já existem — sem IA, sem custo, sem envio
   automático. O aviso é o sistema a mostrar o que precisa de atenção; o
   envio (WhatsApp, e-mail) continua manual, pelo link wa.me, porque não
   há API oficial de WhatsApp.
   - Regras: reaproveitam a caixa de follow-up do CRM (Fase 7, js/crm.js)
     para lead parado, proposta sem resposta e retorno vencido; a regra de
     projeto parado é nova desta fase. Mensalidade vencida NÃO é duplicada
     aqui: é a cobrança automática da Fase 11 (js/financeiro-projecao.js).
   - Avisos no sino: o navegador pede ao banco (varrer_automacoes(), em
     supabase/fase12-automacoes.sql). Sem o SQL rodado, os avisos só
     aparecem no Painel e em #/automacoes, calculados na hora — nada quebra.
   - Metas por pessoa: guardadas em db.config.metas (e-mail -> R$/mês);
     sincronizam como o resto da config (coleção "config"). KPIs calculados
     dos dados existentes — nada inventado (ver docs/automacoes.md).
   - Busca global: campo na barra lateral; procura em clientes, projetos,
     orçamentos, tarefas, tickets (Fase 10) e notas (Fase 8) quando essas
     coleções existirem — sem mexer na busca de cada tela.
   - Backup: o botão continua a gerar o .json que já existe; esta fase só
     acrescenta o lembrete semanal e o registo da data. Não há envio
     automático para o Drive a partir do sistema estático (ver docs). */
(function () {
  const A = App;
  const sb = () => window.Sync && Sync.sb;
  const chefe = () => !window.Cargos || !Cargos.papel || ['ceo', 'gerente'].includes(Cargos.papel);
  const ETAPAS_ATIVAS = ['lead', 'contato', 'proposta', 'negociacao'];

  /* ---------- configuração (vive em db.config; sincroniza sozinha) ---------- */
  const REGRAS_PADRAO = { lead_parado: true, proposta_sem_resposta: true, projeto_parado: true, retorno_vencido: true };
  const cfgRegras = () => Object.assign({}, REGRAS_PADRAO, (A.db.config || {}).automacoes || {});
  const cfgMetas = () => Object.assign({}, (A.db.config || {}).metas || {});
  const lembreteBackup = () => (A.db.config || {}).lembreteBackup !== false; // ligado por omissão

  /* ---------- regras ---------- */
  const REGRAS = [
    { id: 'lead_parado', titulo: 'Lead parado há 7 dias', desc: 'Cliente em etapa ativa (lead, em conversa, proposta ou negociação) sem nenhum contacto registado há 7 dias ou mais. Usa a data do último contacto (Fase 7) ou, sem ela, a data de criação.', para: 'CEO, gerente e comercial' },
    { id: 'proposta_sem_resposta', titulo: 'Proposta sem resposta há 3 dias', desc: 'Orçamento com estado "enviado" há 3 dias ou mais, sem resposta do cliente. A validade do orçamento continua a ser a da Fase 7 (expira sozinho e o cliente vai para "perdido").', para: 'CEO, gerente e comercial' },
    { id: 'projeto_parado', titulo: 'Projeto parado na mesma etapa há 7 dias', desc: 'Serviço fora de "concluído" que não muda de etapa há 7 dias ou mais. A data da etapa é carimbada quando a etapa muda (quadro, formulário ou aprovação); projetos antigos começam a contar na primeira varredura desta fase.', para: 'CEO, gerente e operação' },
    { id: 'retorno_vencido', titulo: 'Retorno de cliente vencido', desc: 'A data de retorno registada na ficha do cliente já passou e ninguém registou o contacto. O retorno também aparece na Agenda.', para: 'CEO, gerente e comercial' }
  ];
  const REGRA_COBRANCA = { id: 'mensalidade_vencida', titulo: 'Mensalidade vencida → cobrança', desc: 'Lembrete de mensalidade e de parcela vencida. É a cobrança automática da Fase 11 (js/financeiro-projecao.js + notificar_cobrancas no banco) — esta fase não a duplica, só a mostra aqui para a lista de regras ficar completa.', para: 'CEO e financeiro' };

  /* Carimba a etapa vista e a data da mudança. Só grava quando algo muda
     (projeto novo ou etapa diferente) — não é uma escrita a cada abertura. */
  function carimbarEtapas() {
    let mudou = false;
    (A.db.projetos || []).forEach(p => {
      if (p.etapa === 'concluido') return;
      if (!p.etapa_desde || p._etapa_vista !== p.etapa) { p.etapa_desde = A.today(); p._etapa_vista = p.etapa; mudou = true; }
    });
    if (mudou) A.save();
  }

  /* Avisos ativos agora, calculados na hora a partir dos dados. */
  function avisos() {
    const on = cfgRegras(), out = [];
    // lead parado, proposta sem resposta e retorno vencido: o cálculo é o
    // da caixa de follow-up da Fase 7 — aqui só se filtra pela regra ligada.
    if (window.CRM && CRM.followups) {
      CRM.followups().forEach(f => {
        const rid = f.kind === 'parado' ? 'lead_parado' : f.kind === 'proposta' ? 'proposta_sem_resposta' : 'retorno_vencido';
        if (on[rid] === false) return;
        out.push({ regra: rid, titulo: f.titulo, texto: f.texto, urgente: f.urgente, link: '#/clientes?id=' + f.cliente.id });
      });
    }
    if (on.projeto_parado !== false) {
      carimbarEtapas();
      (A.db.projetos || []).forEach(p => {
        if (p.etapa === 'concluido') return;
        const desde = p.etapa_desde || p.inicio || '';
        const dias = desde ? -A.daysUntil(desde) : 0;
        if (dias >= 7) {
          const etapaNome = (REF.etapasProjeto.find(e => e[0] === p.etapa) || ['', p.etapa])[1];
          out.push({ regra: 'projeto_parado', titulo: 'Projeto parado há ' + dias + ' dias: ' + p.titulo, texto: 'Na etapa "' + etapaNome + '" desde ' + A.fdate(desde) + ' · ' + A.clienteNome(p.clienteId), urgente: dias >= 14, link: '#/servicos?id=' + p.id });
        }
      });
    }
    return out.sort((a, b) => (b.urgente - a.urgente) || a.titulo.localeCompare(b.titulo));
  }

  /* ---------- backup (.json que já existe) ---------- */
  App.baixarBackup = function () {
    A.download(`proctype-backup-${A.today()}.json`, JSON.stringify(A.db, null, 1));
    try { localStorage.setItem('proctype-ultimo-backup', A.today()); } catch (e) { }
    A.toast('Backup baixado ✓ — guarde o ficheiro no Drive');
    A.refresh();
  };

  /* ---------- equipa e atividades (para as metas e os KPIs) ---------- */
  let membrosCache = null, membrosPromise = null;
  async function membros() {
    if (membrosCache) return membrosCache;
    if (!sb() || !(window.Sync && Sync.equipe)) return [];
    if (!membrosPromise) membrosPromise = (async () => {
      try {
        const lista = await Sync.equipe.listar();
        membrosCache = (lista || []).map(m => ({ email: String(m.email).toLowerCase(), nome: m.nome || m.email, papel: m.papel }));
        return membrosCache;
      } catch (e) { console.warn('[automacoes] equipa:', (e && e.message) || e); return []; }
    })();
    return membrosPromise;
  }
  /* Atividades do CRM por cliente (cache da Fase 7). Sem banco, vazio. */
  let atvPromise = null;
  async function atividadesPorCliente() {
    if (!window.CRM || !sb()) return {};
    if (!atvPromise) atvPromise = (async () => {
      try { await CRM.carregar(); } catch (e) { return {}; }
      const mapa = {};
      (A.db.clientes || []).forEach(c => {
        try { const l = CRM.porCliente(c.id) || []; if (l.length) mapa[c.id] = l; } catch (e) { }
      });
      return mapa;
    })();
    return atvPromise;
  }
  /* KPIs do mês por pessoa. Regra de atribuição (ver docs/automacoes.md):
     o cliente pertence a quem registou a última atividade dele no CRM;
     sem atividade, não é atribuído a ninguém. Projetos contam pelo nome
     do responsável (total, sem data de conclusão no sistema). */
  function kpisPorPessoa(mems, mapa) {
    const mes = A.monthKey(A.today());
    const noMes = s => !!s && String(s).slice(0, 7) === mes;
    const ENVIADO = ['enviado', 'aprovado', 'recusado', 'expirado'];
    const carteira = {};
    Object.keys(mapa).forEach(cid => { const a0 = mapa[cid][0]; if (a0 && a0.autor) carteira[cid] = String(a0.autor).toLowerCase(); });
    const norm = s => String(s || '').trim().toLowerCase();
    return mems.map(m => {
      const email = m.email, nomeN = norm(m.nome);
      let leads = 0;
      (A.db.clientes || []).forEach(c => {
        if (!ETAPAS_ATIVAS.includes(c.etapa)) return;
        const l = mapa[c.id] || [];
        if (l.some(a => String(a.autor || '').toLowerCase() === email && noMes(a.criado_em))) leads++;
      });
      const orcs = (A.db.orcamentos || []).filter(o => noMes(o.data) && carteira[o.clienteId] === email);
      const fech = orcs.filter(o => o.status === 'aprovado');
      const fatMes = fech.reduce((s, o) => s + A.totalOrc(o).total, 0);
      const projetosOk = (A.db.projetos || []).filter(p => p.etapa === 'concluido' && norm(p.responsavel) === nomeN).length;
      const meta = Number(cfgMetas()[email] || 0);
      return { membro: m, meta, fatMes, pct: meta ? Math.min(100, fatMes / meta * 100) : 0, leads, propostas: orcs.filter(o => ENVIADO.includes(o.status)).length, fechamentos: fech.length, projetosOk };
    });
  }
  /* Tabela de metas/KPIs: a mesma no Painel (só leitura) e em #/automacoes (editável). */
  async function renderMetas(corpo, editavel) {
    const mems = await membros();
    if (!mems.length) { corpo.innerHTML = '<div class="muted">Sem banco on-line: ligue o Supabase para ver a equipa. As metas ficam guardadas na configuração e sincronizam com o banco.</div>'; return; }
    const mapa = await atividadesPorCliente();
    const linhas = kpisPorPessoa(mems, mapa);
    const semAtv = !Object.keys(mapa).length;
    corpo.innerHTML = `<div class="table-wrap"><table><thead><tr><th>Pessoa</th><th class="num">Meta mensal</th><th class="num">Faturado no mês</th><th class="num">%</th><th class="num">Leads</th><th class="num">Propostas</th><th class="num">Fecham.</th><th class="num">Projetos ✓</th></tr></thead><tbody>
      ${linhas.map(l => `<tr><td><b>${A.esc(l.membro.nome)}</b><div class="muted" style="font-size:11px">${A.esc(l.membro.papel || '')} · ${A.esc(l.membro.email)}</div></td>
        <td class="num">${editavel ? `<input type="number" data-meta="${A.esc(l.membro.email)}" value="${l.meta || ''}" placeholder="R$" style="width:110px">` : (l.meta ? A.money0(l.meta) : '—')}</td>
        <td class="num">${A.money0(l.fatMes)}</td><td class="num">${l.meta ? A.pct(l.pct) : '—'}</td>
        <td class="num">${l.leads}</td><td class="num">${l.propostas}</td><td class="num">${l.fechamentos}</td><td class="num">${l.projetosOk}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="muted" style="font-size:12px;margin-top:8px">Meta geral da empresa: ${A.money0(A.db.config.metaMensal || 0)}/mês (Configurações). Leads, propostas e fechamentos por pessoa usam a carteira: o cliente pertence a quem registou a última atividade dele no CRM (Fase 7).${semAtv ? ' Sem atividades registadas — os valores por pessoa estão a zero.' : ''} Projetos concluídos contam pelo nome do responsável (total, sem data de conclusão guardada no sistema).</div>`;
  }

  /* ---------- Painel: só o que é novo (projetos parados) + backup ---------- */
  /* Os avisos de CRM (lead parado, proposta, retorno) já têm a caixa de
     follow-up da Fase 7 no Painel — não se duplicam aqui. */
  App.autPainel = function (el) {
    const todos = avisos();
    const lista = todos.filter(a => a.regra === 'projeto_parado');
    const urg = lista.filter(a => a.urgente).length;
    const ult = (typeof localStorage !== 'undefined') ? localStorage.getItem('proctype-ultimo-backup') : null;
    const semBackup = lembreteBackup() && (!ult || A.daysUntil(ult) <= -7);
    if (!lista.length && !semBackup) return;
    const card = document.createElement('div');
    card.className = 'card'; card.style.marginBottom = '14px';
    card.innerHTML = `<div class="row between"><h3 style="margin:0">Automações ${urg ? `<span class="pill bad">${urg} urgente${urg > 1 ? 's' : ''}</span>` : ''}</h3><a class="btn sm" href="#/automacoes">Ver regras (${todos.length})</a></div>
      ${lista.length ? lista.slice(0, 5).map(a => `<div class="list-item"><div><div class="t">${A.esc(a.titulo)}</div><div class="s">${A.esc(a.texto)}</div></div><a class="btn sm" href="${A.esc(a.link)}">Abrir</a></div>`).join('') : '<div class="muted">Nenhum projeto parado ✓</div>'}
      ${semBackup ? `<div class="alert warn" style="margin-top:10px">Backup desatualizado: último em ${ult ? A.fdate(ult) : 'nunca foi feito'} (há mais de 7 dias). <button class="btn sm" id="aut-bkp">Baixar backup agora</button></div>` : ''}`;
    const g = el.querySelector('.grid'); if (!g) return; g.before(card);
    const b = card.querySelector('#aut-bkp'); if (b) b.onclick = () => App.baixarBackup();
  };
  App.metasPainel = function (el) {
    const card = document.createElement('div');
    card.className = 'card'; card.style.marginBottom = '14px';
    card.innerHTML = `<div class="row between"><h3 style="margin:0">Metas e KPIs da equipa — ${A.esc(A.monthName(A.monthKey(A.today())))}</h3><a class="btn sm" href="#/automacoes">Gerir metas</a></div><div id="metas-corpo"><div class="muted">Carregando…</div></div>`;
    const g = el.querySelector('.grid'); if (!g) return; g.before(card);
    renderMetas(card.querySelector('#metas-corpo'), false);
  };

  /* ---------- tela #/automacoes ---------- */
  App.routes.automacoes = function (el) {
    if (!chefe()) {
      el.innerHTML = A.header('// automações e metas', 'Automações e metas') +
        '<div class="alert warn">Só CEO e gerente gerem regras e metas. Os avisos aparecem no Painel e no sino.</div>';
      return;
    }
    const lista = avisos();
    const on = cfgRegras();
    const ult = (typeof localStorage !== 'undefined') ? localStorage.getItem('proctype-ultimo-backup') : null;
    const porRegra = id => lista.filter(a => a.regra === id).length;
    el.innerHTML = A.header('// regras, metas, busca e backup', 'Automações e metas',
      `<a class="btn" href="#/painel">Voltar ao Painel</a>`) +
      `<div class="card" style="margin-bottom:14px"><h3>Regras de automação</h3>
        <p class="muted" style="margin-top:0">Regras simples sobre os dados que já existem — sem IA, sem custo, sem envio automático. Desligar uma regra só esconde os avisos dela (no Painel, aqui e no sino); nada é apagado.</p>
        <div class="table-wrap"><table><thead><tr><th></th><th>Regra</th><th>O que dispara</th><th>Quem recebe</th><th class="num">Avisos agora</th></tr></thead><tbody>
        ${REGRAS.map(r => `<tr><td><input type="checkbox" data-regra="${r.id}" ${on[r.id] !== false ? 'checked' : ''} aria-label="Ligar regra ${A.esc(r.titulo)}"></td>
          <td><b>${A.esc(r.titulo)}</b></td><td>${A.esc(r.desc)}</td><td>${A.esc(r.para)}</td>
          <td class="num">${porRegra(r.id) ? `<a href="#/automacoes">${porRegra(r.id)}</a>` : '0'}</td></tr>`).join('')}
        <tr><td>—</td><td><b>${A.esc(REGRA_COBRANCA.titulo)}</b><br><span class="muted" style="font-size:12px">gerida pela Fase 11 · <a href="#/financeiro">ver no Financeiro</a></span></td>
          <td>${A.esc(REGRA_COBRANCA.desc)}</td><td>${A.esc(REGRA_COBRANCA.para)}</td><td class="num">—</td></tr>
        </tbody></table></div>
        <p class="muted" style="font-size:12px;margin-bottom:0">Com o SQL desta fase rodado, os mesmos avisos chegam no sino (um por item, sem repetir enquanto o anterior estiver sem ler). Sem o SQL, os avisos só aparecem aqui e no Painel — nada quebra.</p></div>
      <div class="card" style="margin-bottom:14px"><h3>Avisos ativos agora (${lista.length})</h3>
        ${lista.length ? lista.map(a => `<div class="list-item"><div><div class="t">${A.esc(a.titulo)}</div><div class="s">${A.esc(a.texto)}</div></div><a class="btn sm" href="${A.esc(a.link)}">Abrir</a></div>`).join('') : '<div class="muted">Nada pendente — nenhum lead parado, proposta sem resposta, projeto parado ou retorno vencido. ✓</div>'}</div>
      <div class="card" style="margin-bottom:14px"><h3>Metas por pessoa — ${A.esc(A.monthName(A.monthKey(A.today())))}</h3>
        <p class="muted" style="margin-top:0">Meta mensal de faturamento por membro, além da meta geral da empresa. Guarde em branco quem não tem meta.</p>
        <div id="metas-corpo"><div class="muted">Carregando…</div></div>
        <div class="row" style="margin-top:10px"><button class="btn pri" id="salvar-metas">Salvar metas</button></div></div>
      <div class="card"><h3>Backup automático</h3>
        <p class="muted" style="margin-top:0">O sistema é estático e não tem servidor próprio: não há envio automático do backup para o Drive. O que existe é o backup manual em .json (o mesmo formato de sempre) + este lembrete semanal. Para automatizar de verdade seria preciso uma ponte fora do sistema (ver docs/automacoes.md).</p>
        <p>Último backup: <b>${ult ? A.fdate(ult) : 'nunca foi feito'}</b>${ult && A.daysUntil(ult) <= -7 ? ' <span class="pill warn">há mais de 7 dias</span>' : ''}</p>
        <div class="row"><button class="btn pri" id="baixar-bkp">⬇ Baixar backup (.json) agora</button>
        <label class="row" style="flex-wrap:nowrap"><input type="checkbox" id="lembrete-bkp" ${lembreteBackup() ? 'checked' : ''}> Lembrar toda semana no Painel quando o backup estiver há mais de 7 dias</label></div></div>`;
    el.querySelectorAll('[data-regra]').forEach(cb => cb.onchange = () => {
      const cfg = A.db.config; cfg.automacoes = cfgRegras(); cfg.automacoes[cb.dataset.regra] = cb.checked; A.save();
      A.toast(cb.checked ? 'Regra ligada' : 'Regra desligada'); A.refresh();
    });
    renderMetas(el.querySelector('#metas-corpo'), true);
    el.querySelector('#salvar-metas').onclick = () => {
      const metas = cfgMetas();
      el.querySelectorAll('[data-meta]').forEach(i => {
        const v = A.fnum(i.value);
        if (v > 0) metas[i.dataset.meta] = v; else delete metas[i.dataset.meta];
      });
      A.db.config.metas = metas; A.save(); A.toast('Metas guardadas'); A.refresh();
    };
    el.querySelector('#baixar-bkp').onclick = () => App.baixarBackup();
    el.querySelector('#lembrete-bkp').onchange = e => { A.db.config.lembreteBackup = e.target.checked; A.save(); A.toast(e.target.checked ? 'Lembrete semanal ligado' : 'Lembrete semanal desligado'); };
  };

  /* ---------- busca global ---------- */
  const BUSCA_CSS = '.busca-global{padding:0 8px 12px}.busca-global input{margin:0}' +
    '.busca-res{position:fixed;z-index:60;width:min(420px,calc(100vw - 32px));background:var(--ink);border:1px solid var(--graphite);border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.55);overflow:auto;max-height:60vh}' +
    '.busca-res .br-g{padding:10px 12px 2px;font:10px var(--f-mono);color:var(--slate);letter-spacing:1px;text-transform:uppercase}' +
    '.busca-res a{display:flex;gap:10px;padding:9px 12px;color:inherit;text-decoration:none;align-items:baseline}' +
    '.busca-res a:hover,.busca-res a.sel{background:var(--ink2)}' +
    '.busca-res a .t{font-weight:600;overflow-wrap:anywhere}' +
    '.busca-res a .s{font-size:12px;color:var(--slate);overflow-wrap:anywhere}' +
    '.busca-res .br-vazio{padding:14px;color:var(--slate);font-size:13px}';
  function injetarCss() {
    if (typeof document === 'undefined' || document.getElementById('css-automacoes')) return;
    const s = document.createElement('style'); s.id = 'css-automacoes'; s.textContent = BUSCA_CSS; document.head.appendChild(s);
  }
  const normBusca = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const escLike = s => String(s).replace(/[\\%_]/g, '\\$&');
  async function buscar(q) {
    const nq = normBusca(q), out = [];
    const casa = v => normBusca(v).includes(nq);
    (A.db.clientes || []).forEach(c => {
      const nome = c.empresa || c.nome || '';
      if (casa(nome + ' ' + (c.nome || '') + ' ' + (c.whatsapp || '') + ' ' + (c.nicho || '') + ' ' + (c.obs || '')))
        out.push({ grupo: 'Clientes', titulo: nome, sub: (c.nicho || '') + (c.whatsapp ? ' · ' + c.whatsapp : ''), link: '#/clientes?id=' + c.id });
    });
    (A.db.projetos || []).forEach(p => {
      if (casa(p.titulo + ' ' + A.clienteNome(p.clienteId) + ' ' + (p.servico || '') + ' ' + (p.notas || '')))
        out.push({ grupo: 'Serviços', titulo: p.titulo, sub: A.clienteNome(p.clienteId) + ' · ' + ((REF.etapasProjeto.find(e => e[0] === p.etapa) || ['', p.etapa])[1]), link: '#/servicos?id=' + p.id });
    });
    (A.db.orcamentos || []).forEach(o => {
      if (casa(o.numero + ' ' + (o.titulo || '') + ' ' + A.clienteNome(o.clienteId)))
        out.push({ grupo: 'Orçamentos', titulo: o.numero + ' — ' + (o.titulo || ''), sub: A.clienteNome(o.clienteId) + ' · ' + A.money(A.totalOrc(o).total), link: '#/orcamentos?id=' + o.id });
    });
    // Tickets (Fase 10, PR #11) e notas do conhecimento (Fase 8, PR #8): as
    // coleções só existem depois de mergear esses PRs; a busca acende
    // sozinha quando elas aparecerem, sem mudar código. Até lá, nada aqui.
    if (Array.isArray(A.db.tickets)) (A.db.tickets || []).forEach(t => {
      if (casa((t.titulo || '') + ' ' + (t.descricao || '')))
        out.push({ grupo: 'Suporte', titulo: t.titulo || 'Ticket', sub: t.status || '', link: '#/suporte' });
    });
    if (Array.isArray(A.db.docs)) (A.db.docs || []).forEach(d => {
      if (casa((d.titulo || '') + ' ' + (d.conteudo || '') + ' ' + (d.texto || '')))
        out.push({ grupo: 'Conhecimento', titulo: d.titulo || 'Nota', sub: '', link: '#/conhecimento' });
    });
    // Tarefas vivem na tabela do banco, não no db local: procura no banco.
    if (sb()) {
      try {
        const { data } = await sb().from('tarefas').select('id,titulo,descricao,status').ilike('titulo', '%' + escLike(q) + '%').limit(8);
        (data || []).forEach(t => out.push({ grupo: 'Tarefas', titulo: t.titulo, sub: t.status || '', link: '#/tarefas?id=' + t.id }));
      } catch (e) { /* sem banco ou sem permissão: a busca local continua */ }
    }
    return out.slice(0, 12);
  }
  function montarBusca() {
    if (typeof document === 'undefined') return;
    const input = document.getElementById('busca-global');
    if (!input || input.dataset.aut) return;
    input.dataset.aut = '1';
    injetarCss();
    let box = null, sel = -1, atual = [];
    function fechar() { if (box) { box.remove(); box = null; } sel = -1; }
    function pintarSel() { if (!box) return; box.querySelectorAll('a').forEach((a, i) => a.classList.toggle('sel', i === sel)); }
    function desenhar(q) {
      fechar();
      box = document.createElement('div');
      box.className = 'busca-res'; box.setAttribute('role', 'listbox');
      const r = input.getBoundingClientRect();
      box.style.left = Math.max(8, r.left) + 'px';
      box.style.top = (r.bottom + 6) + 'px';
      if (!atual.length) { box.innerHTML = `<div class="br-vazio">Nada encontrado para "${A.esc(q)}".</div>`; }
      else {
        let html = '', gAnt = '';
        atual.forEach((it, i) => {
          if (it.grupo !== gAnt) { html += `<div class="br-g">${A.esc(it.grupo)}</div>`; gAnt = it.grupo; }
          html += `<a href="${A.esc(it.link)}" data-i="${i}"><span class="t">${A.esc(it.titulo)}</span>${it.sub ? `<span class="s">${A.esc(it.sub)}</span>` : ''}</a>`;
        });
        box.innerHTML = html;
      }
      document.body.appendChild(box);
      box.querySelectorAll('a').forEach(a => a.addEventListener('mousedown', () => { fechar(); input.value = ''; }));
    }
    let timer = null, seq = 0;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 2) { fechar(); return; }
      timer = setTimeout(async () => {
        const s = ++seq;
        const res = await buscar(q);
        if (s !== seq || input.value.trim() !== q) return; // resposta velha: ignora
        atual = res; sel = -1; desenhar(q);
      }, 180);
    });
    input.addEventListener('keydown', e => {
      if (!box) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        sel = e.key === 'ArrowDown' ? Math.min(atual.length - 1, sel + 1) : Math.max(0, sel - 1);
        pintarSel();
      } else if (e.key === 'Enter' && sel >= 0 && atual[sel]) {
        e.preventDefault(); const link = atual[sel].link; fechar(); input.value = ''; location.hash = link;
      } else if (e.key === 'Enter' && atual.length) {
        e.preventDefault(); const link = atual[0].link; fechar(); input.value = ''; location.hash = link;
      } else if (e.key === 'Escape') { fechar(); }
    });
    document.addEventListener('mousedown', e => { if (box && !box.contains(e.target) && e.target !== input) fechar(); });
    window.addEventListener('resize', fechar);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarBusca);
    else montarBusca();
  }

  /* ---------- avisos no sino (banco) ---------- */
  /* Pede ao banco que crie os avisos no sino. Sem o SQL rodado a função
     não existe e nada quebra (só regista no console). Mesmo padrão da
     Fase 11 (App.dispararCobrancas). */
  App.dispararAutomacoes = async function () {
    if (!(window.Sync && Sync.ativo && Sync.eu)) return false;
    try {
      const { error } = await Sync.sb.rpc('varrer_automacoes');
      if (error) { console.warn('[automacoes] varrer_automacoes indisponível:', error.message); return false; }
      return true;
    } catch (e) { console.warn('[automacoes] varrer_automacoes falhou:', (e && e.message) || e); return false; }
  };
  if (typeof window !== 'undefined') {
    (function () {
      let tentativas = 0;
      const espera = setInterval(() => {
        tentativas++;
        if (tentativas > 120) { clearInterval(espera); return; } // desiste após 2 min sem banco
        if (window.Sync && Sync.ativo && Sync.eu) {
          clearInterval(espera);
          App.dispararAutomacoes();
          setInterval(App.dispararAutomacoes, 30 * 60000);
        }
      }, 1000);
    })();
  }

  window.Automacoes = { REGRAS, REGRA_COBRANCA, avisos, buscar, kpisPorPessoa, cfgRegras, cfgMetas, renderMetas, carimbarEtapas };
})();
