/* Painel: visão geral do mês */
App.routes.painel = function (el) {
  const A = App, db = A.db, c = db.config, mes = A.monthKey(A.today());
  const lanc = db.lancamentos.filter(l => A.monthKey(l.data) === mes);
  const fat = lanc.filter(l => l.tipo === 'entrada').reduce((s, l) => s + A.num(l.valor), 0);
  const saidas = lanc.filter(l => l.tipo === 'saida' && !['Retirada sócios', 'Impostos'].includes(l.categoria)).reduce((s, l) => s + A.num(l.valor), 0);
  const mrr = db.recorrentes.filter(r => r.ativo).reduce((s, r) => s + A.num(r.valor), 0);
  const abertos = db.contas.filter(x => x.natureza === 'receber' && x.status !== 'pago');
  const aReceber = abertos.reduce((s, x) => s + A.num(x.valor), 0);
  const atrasados = abertos.filter(x => A.daysUntil(x.venc) < 0);
  const atrasado = atrasados.reduce((s, x) => s + A.num(x.valor), 0);
  const ativos = db.projetos.filter(p => p.etapa !== 'concluido');
  const orcMes = db.orcamentos.filter(o => A.monthKey(o.data) === mes);
  const enviados = db.orcamentos.filter(o => ['enviado', 'aprovado', 'recusado', 'expirado'].includes(o.status));
  const conv = enviados.length ? db.orcamentos.filter(o => o.status === 'aprovado').length / enviados.length * 100 : 0;
  const metaPct = Math.min(100, c.metaMensal ? fat / c.metaMensal * 100 : 0);

  // próximos itens da agenda (14 dias)
  const itens = App.agendaItens(A.today(), A.addDays(A.today(), 14)).filter(i => !i.feito).slice(0, 9);
  const vazio = !db.clientes.length && !db.orcamentos.length && !db.lancamentos.length;

  el.innerHTML = A.header('// ' + A.monthName(mes), 'Painel <em>PROCTYPE</em>',
    `<a class="btn" href="#/clientes?novo=1">+ Cliente</a><a class="btn" href="#/calculadora">∑ Calcular preço</a><a class="btn pri" href="#/orcamentos?novo=1">+ Orçamento</a>`) +
    (vazio ? `<div class="alert info row between"><span>Sistema vazio. Quer ver como funciona com clientes, orçamentos e lançamentos de exemplo?</span><button class="btn sm lime" id="demo">Carregar exemplo</button></div>` : '') +
    `<div class="grid g4">
      <div class="card kpi accent"><div class="lbl">Faturamento do mês</div><div class="val">${A.money(fat)}</div><div class="sub">meta ${A.money0(c.metaMensal)} · ${A.pct(metaPct)}</div><div class="bar"><i style="width:${metaPct}%"></i></div></div>
      <div class="card kpi"><div class="lbl">Lucro do mês</div><div class="val">${A.money(fat - saidas)}</div><div class="sub">saídas ${A.money(saidas)}</div></div>
      <div class="card kpi"><div class="lbl">MRR (recorrência)</div><div class="val" style="color:var(--lime)">${A.money(mrr)}</div><div class="sub">${db.recorrentes.filter(r => r.ativo).length} planos ativos · ${fat ? A.pct(lanc.filter(l => l.categoria === 'Receita-Recorrente').reduce((s, l) => s + l.valor, 0) / fat * 100) : '0%'} do faturamento</div></div>
      <div class="card kpi"><div class="lbl">A receber</div><div class="val">${A.money(aReceber)}</div><div class="sub" style="${atrasado ? 'color:var(--coral)' : ''}">${atrasado ? A.money(atrasado) + ' em atraso' : 'nada em atraso ✓'}</div></div>
    </div>
    <div class="grid g4" style="margin-top:14px">
      <div class="card kpi"><div class="lbl">Serviços em andamento</div><div class="val">${ativos.length}</div><div class="sub">${ativos.filter(p => A.daysUntil(p.entrega) < 0).length} com prazo vencido</div></div>
      <div class="card kpi"><div class="lbl">Orçamentos no mês</div><div class="val">${orcMes.length}</div><div class="sub">${db.orcamentos.filter(o => o.status === 'enviado').length} aguardando resposta</div></div>
      <div class="card kpi"><div class="lbl">Taxa de fechamento</div><div class="val">${A.pct(conv)}</div><div class="sub">meta saudável: 30–50%</div></div>
      <div class="card kpi"><div class="lbl">Leads em aberto</div><div class="val">${db.clientes.filter(x => ['lead', 'contato', 'proposta', 'negociacao'].includes(x.etapa)).length}</div><div class="sub">${db.clientes.filter(x => x.classif === 'quente' && x.etapa !== 'fechado').length} quentes 🟢</div></div>
    </div>
    <div class="grid g-side" style="margin-top:14px">
      <div class="card"><h3>Próximos 14 dias</h3>${itens.length ? itens.map(i => `<div class="list-item"><div><div class="t">${A.esc(i.titulo)}</div><div class="s">${A.fdate(i.data)}${i.hora ? ' · ' + i.hora : ''} · ${A.esc(i.tipoNome)}</div></div>${i.valor ? `<span class="mono">${A.money(i.valor)}</span>` : ''}</div>`).join('') : '<div class="empty">Nada agendado. <a href="#/agenda">Abrir agenda</a></div>'}</div>
      <div class="stack">
        <div class="card"><h3>Cobranças em atraso</h3>${atrasados.length ? atrasados.map(x => `<div class="list-item"><div><div class="t">${A.esc(A.clienteNome(x.clienteId))}</div><div class="s">${A.esc(x.desc)} · venceu ${A.fdate(x.venc)}</div></div><div class="row"><span class="mono" style="color:var(--coral)">${A.money(x.valor)}</span>${A.cliente(x.clienteId) ? `<a class="btn sm" target="_blank" href="${A.waLink(A.cliente(x.clienteId).whatsapp, `Oi, ${A.cliente(x.clienteId).nome}! Tudo bem? Passando para lembrar do pagamento de ${A.money(x.valor)} referente a ${x.desc}, que venceu em ${A.fdate(x.venc)}. Segue a chave Pix da ${c.empresa}. Qualquer dúvida é só chamar 😉`)}">Cobrar</a>` : ''}</div></div>`).join('') : '<div class="muted">Nenhuma cobrança atrasada ✓</div>'}</div>
        <div class="card"><h3>Serviços em andamento</h3>${ativos.length ? ativos.slice(0, 6).map(p => { const d = A.daysUntil(p.entrega); const prog = Math.round((p.check || []).filter(Boolean).length / REF.checklistProjeto.length * 100); return `<div class="list-item"><div style="flex:1"><div class="t">${A.esc(p.titulo)}</div><div class="s">${REF.etapasProjeto.find(e => e[0] === p.etapa)[1]} · entrega ${A.fdate(p.entrega)} ${d !== null && d < 0 ? '<span class="pill bad">atrasado</span>' : ''}</div><div class="progress"><i style="width:${prog}%"></i></div></div></div>`; }).join('') : '<div class="muted">Nenhum serviço em andamento.</div>'}</div>
      </div>
    </div>`;
  if (App.aprPainel) App.aprPainel(el);
  if (App.tarPainel) App.tarPainel(el);
  if (App.crmPainel) App.crmPainel(el);
  if (App.autPainel) App.autPainel(el);
  if (App.metasPainel) App.metasPainel(el);
  if (App.eqPainel) App.eqPainel(el);
  if (App.finPainel) App.finPainel(el);
  const demo = el.querySelector('#demo');
  if (demo) demo.onclick = () => App.carregarExemplo();
};
