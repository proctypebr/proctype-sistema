/* Painel: bloco "Equipe e conteúdo". Só lê dados que já existem (Agenda, Clientes, Aprovações, Tarefas).
   Onde não há dado, mostra "sem dados ainda". As rotinas são texto fixo (ROTINAS, abaixo). */
(function () {
  const A = App;
  /* dado estático: espelha as rotinas agendadas da equipe (02/12/2026). Mudou o horário? Edite aqui. */
  const ROTINAS = [
    ['Luci', 'Comercial', 'Vendas do dia', 'seg a sex, 8h', 'Separa os follow-ups e as qualificações do dia, com os textos prontos.'],
    ['Luci', 'Comercial', 'Caça-leads', 'seg e qui, 9h', 'Busca 10 leads novos e prepara a primeira mensagem de cada um.'],
    ['Lopez', 'Criativo', 'Conteúdo e Instagram', 'seg, 9h', 'Resume as métricas da semana e monta o calendário dos próximos 7 dias.'],
    ['Lopez', 'Criativo', 'Conteúdo do dia', 'todo dia, 15h', 'Produz a peça de amanhã (post, carrossel, reel ou stories).'],
    ['Lopez', 'Criativo', 'Reunião com os sócios', 'todo dia, 21h30', 'Apresenta a peça de amanhã. Só agenda depois do "aprovado".'],
    ['Diretor', 'Coordenação', 'Resumo da semana', 'sex, 17h', 'Fecha a semana e lista as pendências dos sócios.'],
    ['Geraldo', 'Financeiro', 'Sem rotina agendada', 'sob demanda', 'Atua quando é chamado (lançamentos, cobranças, fechamento).'],
    ['Cláudio', 'Produção Web', 'Sem rotina agendada', 'sob demanda', 'Entra quando um lead aceita a prévia e quando um projeto fecha.'],
    ['Bia', 'Operações', 'Sem rotina agendada', 'sob demanda', 'Atua quando é chamada (reuniões, contratos, cronogramas).']
  ];
  const FORMATOS = [[/carross/i, 'Carrossel'], [/reel/i, 'Reel'], [/stor(y|ies)/i, 'Stories'], [/v[ií]deo/i, 'Vídeo'], [/post/i, 'Post']];
  const E_CONTEUDO = /post|carross|reel|stor(y|ies)|conte[úu]do|v[ií]deo|instagram/i;
  const STATUS_APR = { aguardando: 'Aguardando aprovação', ajustes: 'Ajustes solicitados', aprovado: 'Aprovado', enviado: 'Enviado', rejeitado: 'Rejeitado' };
  const SEM = (t) => `<div class="muted eq-sem">${t || 'Sem dados ainda.'}</div>`;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  const papel = () => Cargos.papel;
  const chefe = () => papel() === null || ['ceo', 'gerente'].includes(papel());
  const secao = (id, titulo, corpo, link) => `<section class="card eq-sec" id="eq-${id}" aria-labelledby="eqt-${id}">
    <div class="row between"><h3 id="eqt-${id}" style="margin:0">${titulo}</h3>${link ? `<a class="btn sm" href="${link[0]}">${link[1]}</a>` : ''}</div>
    <div class="eq-body">${corpo}</div></section>`;

  /* 1) peça de amanhã: evento de conteúdo na Agenda; status vem da Aprovação com título parecido */
  const ST_CONT = { ideia: ['Ideia', ''], arte_pronta: ['Arte pronta', 'warn'], aguardando: ['Aguardando aprovação', 'warn'], aprovado: ['Aprovado', 'ok'], agendado: ['Agendado', 'ok'], postado: ['Postado', 'pur'], publicado: ['Publicado', 'pur'], ajustes: ['Ajustes solicitados', 'pur'], cancelado: ['Cancelado', 'bad'] };
  /* registros da coleção "conteudo" (preenchidos pela equipe de agentes): formato, data, status e propósito exatos */
  function pecaConteudo() {
    if (!Cargos.pode('conteudo', false)) return null;
    const amanha = A.addDays(A.today(), 1);
    const lista = (A.db.conteudo || []).filter(c => c && c.data === amanha).sort((a, b) => String(a.hora || '').localeCompare(String(b.hora || '')));
    if (!lista.length) return null;
    const linhas = lista.map(c => {
      const [st, cl] = ST_CONT[c.status] || [c.status || 'Sem status', 'pur'];
      return `<div class="list-item"><div><div class="t">${A.esc(c.titulo || 'Peça sem título')}</div><div class="s">${A.esc(c.formato || 'Formato não informado')} · ${A.fdate(c.data)}${c.hora ? ' · ' + A.esc(c.hora) : ''}${c.proposito ? ' · ' + A.esc(c.proposito) : ''}</div></div><span class="pill ${cl}">${A.esc(st)}</span></div>`;
    }).join('');
    return secao('peca', 'Peça de amanhã', linhas);
  }
  function peca(ap) {
    const cont = pecaConteudo(); if (cont) return cont;
    if (!Cargos.pode('eventos', false)) return null;
    const amanha = A.addDays(A.today(), 1);
    const ev = (A.db.eventos || []).filter(e => e.data === amanha && E_CONTEUDO.test(e.titulo || ''));
    if (!ev.length) return secao('peca', 'Peça de amanhã', SEM('Sem dados ainda: nenhuma peça de conteúdo na Agenda para ' + A.fdate(amanha) + '.'), ['#/agenda', 'Abrir agenda']);
    const linhas = ev.map(e => {
      const f = (FORMATOS.find(x => x[0].test(e.titulo)) || [0, 'Formato não informado'])[1];
      const t = norm(e.titulo), s = ap && ap.todas.find(x => { const u = norm(x.titulo); return u.length >= 5 && t.length >= 5 && (u.includes(t) || t.includes(u)); });
      let st = 'Agendado', cl = 'pur', dica = 'Evento na Agenda, sem solicitação de aprovação vinculada';
      if (s) { st = STATUS_APR[s.status] || s.status; cl = s.status === 'aprovado' || s.status === 'enviado' ? 'ok' : s.status === 'aguardando' ? 'warn' : s.status === 'rejeitado' ? 'bad' : 'pur'; dica = 'Aprovação ' + s.numero; }
      return `<div class="list-item"><div><div class="t">${A.esc(e.titulo)}</div><div class="s">${A.esc(f)} · ${A.fdate(e.data)}${e.hora ? ' · ' + A.esc(e.hora) : ''}</div></div><span class="pill ${cl}" title="${A.esc(dica)}">${A.esc(st)}</span></div>`;
    }).join('');
    return secao('peca', 'Peça de amanhã', linhas, ['#/agenda', 'Abrir agenda']);
  }

  /* 2) aprovações pendentes e estouradas (dados do módulo Aprovações) */
  function aprovacoes(ap) {
    if (!chefe()) return null;
    if (!ap) return secao('apr', 'Aprovações', SEM(), ['#/aprovacoes', 'Abrir aprovações']);
    const est = ap.itens.filter(i => i.est).length;
    const corpo = `<div class="eq-kpis"><div class="${ap.itens.length ? 'warn' : ''}"><span class="val">${ap.itens.length}</span><span class="lbl">pendentes</span></div>
      <div class="${est ? 'bad' : ''}"><span class="val">${est}</span><span class="lbl">com prazo estourado</span></div></div>` +
      (ap.itens.length ? ap.itens.slice(0, 5).map(i => `<a class="list-item eq-link" href="#/aprovacoes?status=aguardando"><div><div class="t">${A.esc(i.numero)} · ${A.esc(i.titulo)}</div><div class="s">${A.esc(i.cliente)} · ${A.esc(i.tipo)} · aprovador: ${A.esc(i.aprovador)}</div></div>${i.est ? '<span class="pill bad">estourado</span>' : '<span class="pill warn">no prazo</span>'}</a>`).join('') : '<div class="muted eq-sem">Nenhuma aprovação pendente.</div>') +
      (ap.itens.length > 5 ? `<div class="muted eq-sem">e mais ${ap.itens.length - 5} na tela de Aprovações.</div>` : '');
    return secao('apr', 'Aprovações', corpo, ['#/aprovacoes?status=aguardando', 'Abrir aprovações']);
  }

  /* 3) funil por etapa e follow-ups do dia (Clientes) */
  function leads() {
    if (!Cargos.pode('clientes', false)) return null;
    const cli = A.db.clientes || [], hoje = A.today();
    if (!cli.length) return secao('leads', 'Funil e follow-ups', SEM('Sem dados ainda: nenhum cliente cadastrado.'), ['#/clientes', 'Abrir clientes']);
    const etapas = REF.etapasCliente.map(([k, n, cl]) => [n, cli.filter(c => c.etapa === k).length, cl]);
    const fu = cli.filter(c => c.etapa !== 'perdido' && c.retorno && c.retorno <= hoje).sort((a, b) => a.retorno.localeCompare(b.retorno));
    const corpo = `<div class="eq-funil">${etapas.map(([n, q, cl]) => `<div><span class="val">${q}</span><span class="lbl">${A.esc(n)}</span></div>`).join('')}</div>
      <h4 class="eq-sub">Follow-ups de hoje${fu.length ? ' (' + fu.length + ')' : ''}</h4>` +
      (fu.length ? fu.slice(0, 5).map(c => { const atr = c.retorno < hoje; return `<div class="list-item"><div><div class="t">${A.esc(c.empresa || c.nome)}</div><div class="s">${A.esc(c.proximo || 'Sem próximo passo definido')} · ${atr ? 'atrasado desde ' + A.fdateShort(c.retorno) : 'hoje'}</div></div>${atr ? '<span class="pill bad">atrasado</span>' : '<span class="pill warn">hoje</span>'}</div>`; }).join('') + (fu.length > 5 ? `<div class="muted eq-sem">e mais ${fu.length - 5} em Clientes.</div>` : '') : '<div class="muted eq-sem">Nenhum follow-up para hoje.</div>');
    return secao('leads', 'Funil e follow-ups', corpo, ['#/clientes', 'Abrir clientes']);
  }

  /* 4) rotinas (estático) */
  function rotinas() {
    const corpo = ROTINAS.map(([quem, funcao, nome, quando, oque]) => `<div class="list-item"><div><div class="t">${A.esc(quem)} <span class="muted">· ${A.esc(funcao)}</span> · ${A.esc(nome)}</div><div class="s">${A.esc(oque)}</div></div><span class="pill ${quando === 'sob demanda' ? '' : 'pur'}">${A.esc(quando)}</span></div>`).join('') +
      '<div class="muted eq-sem">Nada é enviado, publicado ou pago sem a aprovação dos sócios.</div>';
    return secao('rotinas', 'Rotinas da equipe', corpo);
  }

  /* 5) pendências dos sócios: tarefas abertas cujo responsável é CEO */
  function pendencias(tr) {
    if (!chefe()) return null;
    if (!tr) return secao('pend', 'Pendências dos sócios', SEM(), ['#/tarefas', 'Abrir tarefas']);
    const corpo = tr.itens.length ? tr.itens.slice(0, 6).map(t => `<a class="list-item eq-link" href="#/tarefas"><div><div class="t">${A.esc(t.titulo)}</div><div class="s">${A.esc(t.resp)} · ${A.esc(t.prazo)} · ${A.esc(t.prio)}</div></div>${t.atrasada ? '<span class="pill bad">atrasada</span>' : ''}</a>`).join('') + (tr.itens.length > 6 ? `<div class="muted eq-sem">e mais ${tr.itens.length - 6} em Tarefas.</div>` : '')
      : SEM(tr.temSocios ? 'Nenhuma tarefa aberta com os sócios.' : 'Sem dados ainda: nenhum sócio encontrado na equipe.');
    return secao('pend', 'Pendências dos sócios', corpo, ['#/tarefas', 'Abrir tarefas']);
  }

  App.eqPainel = function (el) {
    const g = el.querySelector('.grid'); if (!g) return;
    const box = document.createElement('div'); box.className = 'eq-wrap'; box.style.marginBottom = '14px';
    box.innerHTML = `<div class="eq-head"><h2 class="eq-title">Equipe e conteúdo</h2><span class="muted">visão rápida do dia</span></div><div class="eq-grid" aria-busy="true">${secao('carga', 'Carregando…', SEM('Carregando dados…'))}</div>`;
    g.before(box);
    const grid = box.querySelector('.eq-grid');
    const online = papel() !== null;
    const pegar = (f) => (online && f ? f().catch(e => { console.warn('[painel-equipe]', e && e.message || e); return null; }) : Promise.resolve(null));
    Promise.all([pegar(A.aprResumo), pegar(A.tarResumo)]).then(([ap, tr]) => {
      grid.innerHTML = [peca(ap), aprovacoes(ap), leads(), pendencias(tr), rotinas()].filter(Boolean).join('');
      grid.removeAttribute('aria-busy');
    });
  };
})();
