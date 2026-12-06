/* Suporte e pós-venda (Fase 10): central de tickets, rotina de pós-venda/upsell,
   depoimentos e indicações. Prioridade 4 da auditoria de 06/12/2026.
   Dados nas coleções "tickets", "posvenda", "depoimentos" e "indicacoes" da
   tabela genérica "registros" — nenhuma tabela nova (ver
   supabase/fase10-suporte.sql para as permissões por cargo).
   - Tickets: nascem ligados a cliente e projeto/serviço. Os pedidos de
     alteração que hoje vivem soltos dentro de cada projeto (projetos[].pedidos)
     podem virar ticket: do modal do serviço (botão "→ ticket") ou daqui
     (escolhendo o projeto e o pedido). O pedido ganha ticketId e o ticket
     aponta para o projeto — uma só fonte, sem duplicar o texto.
   - Pós-venda: ao concluir um projeto (arrastar para "Concluído" em Serviços),
     a tela sugere a oferta do plano mensal e registra ofertado/aceito/
     recusado/em análise. Sem envio automático de mensagem: só o registro e o
     lembrete (aba "Pós-venda" lista os concluídos sem oferta).
   - Depoimentos e indicações: campos simples ligados ao cliente. Indicação
     segue a política da Tabela de Preços: 10% off para quem indica e para
     quem chega.
   LIMITES HONESTOS: SLA em horas corridas (não dias úteis — sem feriados);
   sem portal do cliente (as respostas são registro interno; o contato com o
   cliente continua por WhatsApp, com 1 clique); plano aceito NÃO vira
   recorrente/assinatura sozinho (lançar no Financeiro à mão); sem envio
   automático de nada. Ver docs/suporte.md. */
(function () {
  const A = App;
  const TIPOS = [['duvida', 'Dúvida'], ['erro', 'Erro / problema'], ['alteracao', 'Pedido de alteração'], ['outro', 'Outro']];
  const STATUS = [['aberto', 'Aberto', ''], ['em_atendimento', 'Em atendimento', 'pur'], ['aguardando_cliente', 'Aguardando cliente', 'warn'], ['resolvido', 'Resolvido', 'ok'], ['fechado', 'Fechado', '']];
  const PRIORIDADES = [['alta', 'Alta', 'bad'], ['media', 'Média', 'warn'], ['baixa', 'Baixa', '']];
  const SLA_HORAS = { alta: 8, media: 24, baixa: 72 };
  const RESULTADOS = [['em_analise', 'Em análise', 'warn'], ['aceito', 'Aceito', 'ok'], ['recusado', 'Recusado', 'bad'], ['nao_ofertado', 'Não ofertado', '']];
  const IND_STATUS = [['chegou', 'Chegou', 'pur'], ['fechou', 'Fechou', 'ok'], ['perdido', 'Perdido', 'bad']];
  const USOS = [['site', 'Site'], ['instagram', 'Instagram'], ['ambos', 'Site e Instagram']];

  const tickets = () => A.db.tickets || (A.db.tickets = []);
  const posvenda = () => A.db.posvenda || (A.db.posvenda = []);
  const depoimentos = () => A.db.depoimentos || (A.db.depoimentos = []);
  const indicacoes = () => A.db.indicacoes || (A.db.indicacoes = []);
  const pode = col => !window.Cargos || Cargos.pode(col, true);
  const eu = () => ((window.Sync && Sync.eu && Sync.eu.email) || '').replace('@proctype.app', '') || 'este navegador';
  const stPill = (list, v) => A.pill(list, v);
  const tipoNome = v => (TIPOS.find(x => x[0] === v) || [v, v])[1];
  const projetoDe = t => A.db.projetos.find(p => p.id === t.projetoId);
  const slaVencido = t => {
    if (['resolvido', 'fechado'].includes(t.status)) return false;
    const ini = Date.parse(t.criadoEm); if (isNaN(ini)) return false;
    return Date.now() > ini + (t.slaHoras || SLA_HORAS[t.prioridade] || 24) * 3600e3;
  };
  const slaTexto = t => {
    if (['resolvido', 'fechado'].includes(t.status)) return '';
    const ini = Date.parse(t.criadoEm); if (isNaN(ini)) return '';
    const fim = new Date(ini + (t.slaHoras || SLA_HORAS[t.prioridade] || 24) * 3600e3);
    return 'SLA até ' + fim.toLocaleDateString('pt-BR') + ' ' + fim.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };
  const proxNumero = () => Math.max(0, ...tickets().map(t => t.numero || 0)) + 1;
  const planosMensais = () => A.db.catalogo.filter(s => s.tipo === 'mensal');

  let aba = 'tickets', fBusca = '', fStatus = '', fPrioridade = '';

  /* ---------- ticket: criar / editar ---------- */
  function ticketModal(t, pre) {
    if (!pode('tickets')) { A.toast('Seu cargo só lê tickets'); return; }
    const novo = !t;
    t = t || { id: A.uid(), numero: proxNumero(), clienteId: (pre && pre.clienteId) || '', projetoId: (pre && pre.projetoId) || '', pedidoOrigem: (pre && pre.pedidoOrigem) || null, tipo: (pre && pre.tipo) || 'duvida', titulo: (pre && pre.titulo) || '', descricao: (pre && pre.descricao) || '', prioridade: 'media', status: 'aberto', responsavel: eu(), criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), slaHoras: SLA_HORAS.media, respostas: [] };
    t.respostas = t.respostas || [];
    const projetosDoCliente = cid => A.db.projetos.filter(p => !cid || p.clienteId === cid);
    const pedidosLivres = pid => { const p = A.db.projetos.find(x => x.id === pid); return p ? (p.pedidos || []).map((x, i) => ({ ...x, i })).filter(x => !x.ticketId) : []; };
    A.modal({
      title: novo ? 'Novo ticket #' + t.numero : 'Ticket #' + t.numero, wide: true,
      body: `<div class="form-grid">
        <div class="field"><label>Cliente *</label><select name="clienteId" id="tk-cliente">${A.clienteOpts(t.clienteId, '— escolha o cliente —')}</select></div>
        <div class="field"><label>Projeto / serviço ligado</label><select name="projetoId" id="tk-projeto"></select></div>
        <div class="field"><label>Pedido de alteração (vira ticket)</label><select id="tk-pedido"><option value="">— nenhum —</option></select></div>
        <div class="field"><label>Tipo</label><select name="tipo">${A.opts(TIPOS, t.tipo)}</select></div>
        <div class="field full"><label>Título *</label><input name="titulo" value="${A.esc(t.titulo)}" placeholder="Ex.: botão do WhatsApp não abre no celular"></div>
        <div class="field full"><label>Descrição</label><textarea name="descricao" rows="3">${A.esc(t.descricao)}</textarea></div>
        <div class="field"><label>Prioridade (define o SLA)</label><select name="prioridade" id="tk-prio">${A.opts(PRIORIDADES, t.prioridade)}</select></div>
        <div class="field"><label>SLA (horas corridas)</label><input type="number" name="slaHoras" value="${t.slaHoras}" min="1"></div>
        <div class="field"><label>Status</label><select name="status">${A.opts(STATUS, t.status)}</select></div>
        <div class="field"><label>Responsável</label><input name="responsavel" value="${A.esc(t.responsavel || '')}"></div>
      </div>
      <div class="muted" style="font-size:12px;margin-top:8px">SLA padrão: alta 8 h · média 24 h · baixa 72 h (horas corridas, não dias úteis).</div>
      ${novo ? '' : `<h3 style="margin:18px 0 8px">Histórico de respostas</h3><div id="tk-resp">${respHtml(t)}</div>
      <div class="row" style="flex-wrap:nowrap;margin-top:8px"><input id="tk-resp-txt" placeholder="Nova resposta… (registre aqui o que foi dito ao cliente)"><label class="row" style="flex-wrap:nowrap;white-space:nowrap"><input type="checkbox" id="tk-resp-int"> nota interna</label><button class="btn sm pri" id="tk-resp-add">Responder</button></div>`}`,
      left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este ticket? O histórico de respostas vai junto.', () => { A.db.tickets = tickets().filter(x => x.id !== t.id); A.save(); A.refresh(); }) }],
      buttons: [{ label: 'Cancelar' }, {
        label: 'Salvar', cls: 'pri', onClick: el => {
          const d = A.formData(el);
          if (!d.clienteId) { A.toast('Escolha o cliente'); return false; }
          if (!d.titulo) { A.toast('Dê um título ao ticket'); return false; }
          Object.assign(t, d);
          t.atualizadoEm = new Date().toISOString();
          if (novo) tickets().push(t);
          const pedSel = el.querySelector('#tk-pedido').value;
          if (pedSel !== '' && t.projetoId) {
            const p = A.db.projetos.find(x => x.id === t.projetoId);
            if (p && p.pedidos && p.pedidos[+pedSel] && !p.pedidos[+pedSel].ticketId) { p.pedidos[+pedSel].ticketId = t.id; t.pedidoOrigem = { projetoId: p.id, pedidoIndex: +pedSel }; }
          }
          A.save(); A.toast(novo ? 'Ticket #' + t.numero + ' aberto' : 'Ticket salvo'); A.refresh();
        }
      }],
      onMount: el => {
        const selProj = el.querySelector('#tk-projeto'), selPed = el.querySelector('#tk-pedido');
        const desenharProj = () => {
          const cid = el.querySelector('#tk-cliente').value;
          selProj.innerHTML = `<option value="">— sem projeto —</option>` + projetosDoCliente(cid).map(p => `<option value="${p.id}" ${p.id === t.projetoId ? 'selected' : ''}>#${p.numero} · ${A.esc(p.titulo)}</option>`).join('');
          desenharPed();
        };
        const desenharPed = () => {
          const pid = selProj.value;
          selPed.innerHTML = `<option value="">— nenhum —</option>` + pedidosLivres(pid).map(x => `<option value="${x.i}">${A.esc((x.txt || '').slice(0, 60))} · ${A.fdateShort(x.data)}</option>`).join('');
        };
        el.querySelector('#tk-cliente').onchange = () => { t.projetoId = ''; desenharProj(); };
        selProj.onchange = desenharPed;
        selPed.onchange = () => {
          const pid = selProj.value, idx = selPed.value;
          if (pid && idx !== '') { const p = A.db.projetos.find(x => x.id === pid); const ped = p && p.pedidos && p.pedidos[+idx]; if (ped) { el.querySelector('[name=titulo]').value = 'Alteração: ' + (ped.txt || '').slice(0, 80); el.querySelector('[name=descricao]').value = ped.txt || ''; el.querySelector('[name=tipo]').value = 'alteracao'; } }
        };
        el.querySelector('#tk-prio').onchange = e => { el.querySelector('[name=slaHoras]').value = SLA_HORAS[e.target.value] || 24; };
        desenharProj();
        if (!novo) {
          el.querySelector('#tk-resp-add').onclick = () => {
            const txt = el.querySelector('#tk-resp-txt').value.trim(); if (!txt) return;
            t.respostas.push({ data: new Date().toISOString(), autor: eu(), texto: txt, interna: el.querySelector('#tk-resp-int').checked });
            t.atualizadoEm = new Date().toISOString(); A.save();
            el.querySelector('#tk-resp').innerHTML = respHtml(t);
            el.querySelector('#tk-resp-txt').value = ''; el.querySelector('#tk-resp-int').checked = false;
          };
        }
      }
    });
  }
  function respHtml(t) {
    if (!t.respostas.length) return '<div class="muted">Nenhuma resposta ainda.</div>';
    return t.respostas.slice().reverse().map(r => `<div class="sup-resp ${r.interna ? 'interna' : ''}"><div class="meta">${A.esc(r.autor || '')} · ${new Date(r.data).toLocaleDateString('pt-BR')} ${new Date(r.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}${r.interna ? ' · <span class="pill warn">nota interna</span>' : ''}</div><div>${A.esc(r.texto)}</div></div>`).join('');
  }
  /* Pedido de alteração dentro do serviço vira ticket (chamado por js/servicos.js). */
  App.suporteTicketDePedido = function (p, idx) {
    if (!pode('tickets')) { A.toast('Seu cargo só lê tickets'); return; }
    if (!A.db.projetos.find(x => x.id === p.id)) { A.toast('Salve o serviço primeiro, depois vire o pedido em ticket'); return; }
    const ped = (p.pedidos || [])[idx]; if (!ped) return;
    if (ped.ticketId) { const t = tickets().find(x => x.id === ped.ticketId); if (t) ticketModal(t); return; }
    ticketModal(null, { clienteId: p.clienteId, projetoId: p.id, tipo: 'alteracao', titulo: 'Alteração: ' + (ped.txt || '').slice(0, 80), descricao: ped.txt || '', pedidoOrigem: { projetoId: p.id, pedidoIndex: idx } });
  };

  /* ---------- pós-venda / upsell ---------- */
  /* Chamado por js/servicos.js ao arrastar o projeto para "Concluído". Abre a
     sugestão de oferta do plano mensal. Não reabre se já houver registro. */
  App.suportePosvenda = function (p, reg) {
    if (!pode('posvenda')) { A.toast('Oferta de plano mensal: registre na aba Pós-venda do Suporte'); return false; }
    const existente = reg || posvenda().find(x => x.projetoId === p.id);
    if (!reg && existente) return false;
    const r = existente || { id: A.uid(), projetoId: p.id, clienteId: p.clienteId || '', ofertadoEm: A.today(), planoId: '', planoNome: '', valorMensal: 0, resultado: 'em_analise', obs: '', registradoPor: eu() };
    const planos = planosMensais();
    A.modal({
      title: existente ? 'Oferta de plano mensal — ' + A.esc(p.titulo) : 'Projeto concluído — ofertar plano mensal?',
      body: `<div class="alert info">Princípio 5 do cérebro: todo projeto entregue vira oferta de plano mensal. Registre aqui o que foi ofertado e o resultado — <b>nada é enviado sozinho</b>; a mensagem ao cliente continua por WhatsApp, com 1 clique na aba Pós-venda.</div>
      <div class="form-grid">
        <div class="field"><label>Cliente</label><input disabled value="${A.esc(A.clienteNome(p.clienteId))}"></div>
        <div class="field"><label>Projeto</label><input disabled value="#${p.numero} · ${A.esc(p.titulo)}"></div>
        <div class="field"><label>Plano mensal ofertado</label><select name="planoId" id="pv-plano">${A.opts([['', '— não ofertado —']].concat(planos.map(s => [s.id, s.nome + ' · ' + A.money0(s.preco) + '/mês'])), r.planoId)}</select></div>
        <div class="field"><label>Data da oferta</label><input type="date" name="ofertadoEm" value="${r.ofertadoEm || A.today()}"></div>
        <div class="field"><label>Resultado</label><select name="resultado">${A.opts(RESULTADOS, r.resultado)}</select></div>
        <div class="field"><label>Valor mensal (R$)</label><input type="number" name="valorMensal" id="pv-valor" value="${r.valorMensal || ''}"></div>
        <div class="field full"><label>Observações</label><textarea name="obs" rows="2">${A.esc(r.obs || '')}</textarea></div>
      </div>`,
      left: existente ? [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este registro de oferta?', () => { A.db.posvenda = posvenda().filter(x => x.id !== r.id); A.save(); A.refresh(); }) }] : [],
      buttons: [{ label: 'Agora não' }, { // "Agora não" só fecha: o projeto continua em "A ofertar" até alguém registrar a decisão
        label: 'Salvar oferta', cls: 'pri', onClick: el => {
          const d = A.formData(el); Object.assign(r, d);
          const pl = planos.find(s => s.id === r.planoId);
          r.planoNome = pl ? pl.nome : ''; if (pl && !r.valorMensal) r.valorMensal = pl.preco;
          r.registradoPor = eu();
          if (!existente) posvenda().push(r);
          const proj = A.db.projetos.find(x => x.id === p.id);
          if (proj) { proj.check = proj.check || []; proj.check[11] = true; } // checklist: "Oferta de plano mensal"
          A.save(); A.toast('Oferta registrada'); A.refresh();
        }
      }],
      onMount: el => {
        el.querySelector('#pv-plano').onchange = e => { const pl = planos.find(s => s.id === e.target.value); if (pl) el.querySelector('#pv-valor').value = pl.preco; };
      }
    });
    return true;
  };

  /* ---------- depoimentos ---------- */
  function depoimentoModal(d) {
    if (!pode('depoimentos')) { A.toast('Seu cargo só lê depoimentos'); return; }
    const novo = !d;
    d = d || { id: A.uid(), clienteId: '', texto: '', autorizado: false, data: A.today(), uso: 'ambos' };
    A.modal({
      title: novo ? 'Novo depoimento' : 'Depoimento — ' + A.esc(A.clienteNome(d.clienteId)),
      body: `<div class="form-grid">
        <div class="field"><label>Cliente *</label><select name="clienteId">${A.clienteOpts(d.clienteId, '— escolha o cliente —')}</select></div>
        <div class="field"><label>Data</label><input type="date" name="data" value="${d.data || A.today()}"></div>
        <div class="field full"><label>Depoimento *</label><textarea name="texto" rows="4" placeholder="O que o cliente disse, com as palavras dele…">${A.esc(d.texto)}</textarea></div>
        <div class="field"><label>Onde pode usar</label><select name="uso">${A.opts(USOS, d.uso)}</select></div>
        <div class="field"><label style="margin-top:18px" class="row"><input type="checkbox" name="autorizado" ${d.autorizado ? 'checked' : ''}> Cliente autorizou o uso</label><div class="hint">Sem autorização marcada, o depoimento NÃO pode ir para site nem Instagram.</div></div>
      </div>`,
      left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este depoimento?', () => { A.db.depoimentos = depoimentos().filter(x => x.id !== d.id); A.save(); A.refresh(); }) }],
      buttons: [{ label: 'Cancelar' }, {
        label: 'Salvar', cls: 'pri', onClick: el => {
          const f = A.formData(el);
          if (!f.clienteId) { A.toast('Escolha o cliente'); return false; }
          if (!f.texto) { A.toast('Cole o texto do depoimento'); return false; }
          Object.assign(d, f); if (novo) depoimentos().push(d);
          A.save(); A.toast('Depoimento salvo'); A.refresh();
        }
      }]
    });
  }

  /* ---------- indicações ---------- */
  function indicacaoModal(g) {
    if (!pode('indicacoes')) { A.toast('Seu cargo só lê indicações'); return; }
    const novo = !g;
    g = g || { id: A.uid(), indicadorId: '', indicadoNome: '', indicadoId: '', data: A.today(), desconto: 10, status: 'chegou', obs: '' };
    A.modal({
      title: novo ? 'Nova indicação' : 'Indicação — ' + A.esc(A.clienteNome(g.indicadorId)),
      body: `<div class="alert info">Política (Tabela de Preços): <b>10% off para quem indica e para quem chega</b>. O desconto é registrado aqui; aplicar no orçamento é manual — confira antes de fechar.</div>
      <div class="form-grid">
        <div class="field"><label>Quem indicou (cliente) *</label><select name="indicadorId">${A.clienteOpts(g.indicadorId, '— escolha quem indicou —')}</select></div>
        <div class="field"><label>Quem chegou (cliente, se já cadastrado)</label><select name="indicadoId" id="ind-cliente">${A.clienteOpts(g.indicadoId, '— ainda não cadastrado —')}</select></div>
        <div class="field"><label>Nome de quem chegou *</label><input name="indicadoNome" id="ind-nome" value="${A.esc(g.indicadoNome)}"></div>
        <div class="field"><label>Data</label><input type="date" name="data" value="${g.data || A.today()}"></div>
        <div class="field"><label>Desconto (%)</label><input type="number" name="desconto" value="${g.desconto == null ? 10 : g.desconto}" min="0" max="100"></div>
        <div class="field"><label>Status</label><select name="status">${A.opts(IND_STATUS, g.status)}</select></div>
        <div class="field full"><label>Observações</label><textarea name="obs" rows="2">${A.esc(g.obs || '')}</textarea></div>
      </div>`,
      left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir esta indicação?', () => { A.db.indicacoes = indicacoes().filter(x => x.id !== g.id); A.save(); A.refresh(); }) }],
      buttons: [{ label: 'Cancelar' }, {
        label: 'Salvar', cls: 'pri', onClick: el => {
          const f = A.formData(el);
          if (!f.indicadorId) { A.toast('Escolha quem indicou'); return false; }
          if (!f.indicadoNome) { A.toast('Informe o nome de quem chegou'); return false; }
          Object.assign(g, f); if (novo) indicacoes().push(g);
          A.save(); A.toast('Indicação salva'); A.refresh();
        }
      }],
      onMount: el => {
        el.querySelector('#ind-cliente').onchange = e => { const c = A.cliente(e.target.value); if (c && !el.querySelector('#ind-nome').value) el.querySelector('#ind-nome').value = c.empresa || c.nome || ''; };
      }
    });
  }

  /* ---------- rota #/suporte ---------- */
  A.routes.suporte = function (el) {
    const abertos = tickets().filter(t => !['resolvido', 'fechado'].includes(t.status));
    const vencidos = abertos.filter(slaVencido);
    const aguardando = tickets().filter(t => t.status === 'aguardando_cliente');
    const resolvidos = tickets().filter(t => ['resolvido', 'fechado'].includes(t.status));
    const semOferta = A.db.projetos.filter(p => p.etapa === 'concluido' && !posvenda().find(x => x.projetoId === p.id));
    const acao = aba === 'tickets' && pode('tickets') ? '<button class="btn pri" id="sp-novo">+ Novo ticket</button>'
      : aba === 'depoimentos' && pode('depoimentos') ? '<button class="btn pri" id="sp-novo">+ Novo depoimento</button>'
      : aba === 'indicacoes' && pode('indicacoes') ? '<button class="btn pri" id="sp-novo">+ Nova indicação</button>' : '';
    el.innerHTML = A.header('// operação · pós-venda', 'Suporte', acao) +
      `<div class="grid g4" style="margin-bottom:14px">
        <div class="card"><div class="muted" style="font-size:12px">Tickets abertos</div><div style="font:700 26px var(--f-mono)">${abertos.length}</div></div>
        <div class="card"><div class="muted" style="font-size:12px">SLA vencido</div><div style="font:700 26px var(--f-mono);color:${vencidos.length ? 'var(--coral)' : 'inherit'}">${vencidos.length}</div></div>
        <div class="card"><div class="muted" style="font-size:12px">Aguardando cliente</div><div style="font:700 26px var(--f-mono)">${aguardando.length}</div></div>
        <div class="card"><div class="muted" style="font-size:12px">Concluídos sem oferta de plano</div><div style="font:700 26px var(--f-mono);color:${semOferta.length ? 'var(--amber)' : 'inherit'}">${semOferta.length}</div></div>
      </div>
      <div class="tabs">
        <button data-aba="tickets" class="${aba === 'tickets' ? 'on' : ''}">Tickets (${abertos.length})</button>
        <button data-aba="posvenda" class="${aba === 'posvenda' ? 'on' : ''}">Pós-venda (${semOferta.length} a ofertar)</button>
        <button data-aba="depoimentos" class="${aba === 'depoimentos' ? 'on' : ''}">Depoimentos (${depoimentos().length})</button>
        <button data-aba="indicacoes" class="${aba === 'indicacoes' ? 'on' : ''}">Indicações (${indicacoes().length})</button>
      </div><div id="sp-box"></div>`;
    el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; A.refresh(); });
    const novo = el.querySelector('#sp-novo');
    if (novo) novo.onclick = () => { if (aba === 'tickets') ticketModal(null); else if (aba === 'depoimentos') depoimentoModal(null); else if (aba === 'indicacoes') indicacaoModal(null); };
    const box = el.querySelector('#sp-box');
    if (aba === 'posvenda') desenharPosvenda(box, semOferta);
    else if (aba === 'depoimentos') desenharDepoimentos(box);
    else if (aba === 'indicacoes') desenharIndicacoes(box);
    else desenharTickets(box, { abertos, vencidos, resolvidos });
  };

  function desenharTickets(box, kpis) {
    box.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="form-grid">
        <div class="field"><label>Buscar</label><input class="search" id="sp-busca" style="max-width:none" placeholder="Cliente, projeto, título…" value="${A.esc(fBusca)}"></div>
        <div class="field"><label>Status</label><select id="sp-status">${A.opts([['', 'Todos os status']].concat(STATUS.map(s => [s[0], s[1]])), fStatus)}</select></div>
        <div class="field"><label>Prioridade</label><select id="sp-prio">${A.opts([['', 'Todas as prioridades']].concat(PRIORIDADES.map(s => [s[0], s[1]])), fPrioridade)}</select></div>
      </div></div><div id="sp-lista"></div>`;
    const drawLista = () => {
      const list = tickets().filter(t => {
        if (fStatus && t.status !== fStatus) return false;
        if (fPrioridade && t.prioridade !== fPrioridade) return false;
        if (fBusca) { const c = A.cliente(t.clienteId), p = projetoDe(t); const hay = ((t.titulo || '') + ' ' + (t.descricao || '') + ' ' + (c ? (c.empresa || '') + ' ' + (c.nome || '') : '') + ' ' + (p ? p.titulo : '')).toLowerCase(); if (!hay.includes(fBusca)) return false; }
        return true;
      }).sort((a, b) => (a.status === 'fechado') - (b.status === 'fechado') || (slaVencido(a) ? -1 : slaVencido(b) ? 1 : 0) || String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')));
      box.querySelector('#sp-lista').innerHTML = list.length ? list.map(t => {
        const c = A.cliente(t.clienteId), p = projetoDe(t), venc = slaVencido(t);
        return `<div class="list-item" data-abrir="${t.id}" role="button" tabindex="0" style="cursor:pointer">
          <div style="min-width:0"><div class="t">#${t.numero} · ${A.esc(t.titulo || '(sem título)')}</div>
          <div class="s">${A.esc(c ? (c.empresa || c.nome) : '—')}${p ? ' · ' + A.esc(p.titulo) : ''} · ${tipoNome(t.tipo)} · ${A.fdate((t.criadoEm || '').slice(0, 10))}${t.respostas.length ? ' · ' + t.respostas.length + ' resposta(s)' : ''}${venc ? '' : (slaTexto(t) ? ' · ' + slaTexto(t) : '')}</div></div>
          <span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${stPill(PRIORIDADES, t.prioridade)}${stPill(STATUS, t.status)}${venc ? '<span class="pill bad">SLA vencido</span>' : ''}</span></div>`;
      }).join('') : '<div class="card muted">Nenhum ticket com esses filtros. Abra o primeiro com "+ Novo ticket".</div>';
      box.querySelectorAll('[data-abrir]').forEach(n => {
        n.onclick = () => ticketModal(tickets().find(x => x.id === n.dataset.abrir));
        n.onkeydown = e => { if (e.key === 'Enter') n.onclick(); };
      });
    };
    box.querySelector('#sp-busca').oninput = e => { fBusca = e.target.value.toLowerCase(); drawLista(); };
    box.querySelector('#sp-status').onchange = e => { fStatus = e.target.value; drawLista(); };
    box.querySelector('#sp-prio').onchange = e => { fPrioridade = e.target.value; drawLista(); };
    drawLista();
  }

  function desenharPosvenda(box, semOferta) {
    const regs = posvenda().slice().sort((a, b) => String(b.ofertadoEm || '').localeCompare(String(a.ofertadoEm || '')));
    box.innerHTML = `<div class="alert info">Ao concluir um projeto em Serviços, a tela sugere a oferta do plano mensal na hora. Aqui ficam os projetos concluídos que ainda não têm oferta registrada — e o histórico do que foi ofertado, aceito ou recusado. <b>Plano aceito não vira cobrança sozinho</b>: lance a recorrente no Financeiro.</div>
      <h3 style="margin:6px 0 8px">A ofertar (${semOferta.length})</h3>
      ${semOferta.length ? semOferta.map(p => `<div class="list-item"><div style="min-width:0"><div class="t">#${p.numero} · ${A.esc(p.titulo)}</div><div class="s">${A.esc(A.clienteNome(p.clienteId))} · concluído em ${A.fdate(p.entrega || '')}</div></div><button class="btn sm pri" data-ofertar="${p.id}">Registrar oferta</button></div>`).join('') : '<div class="card muted">Nada pendente — todo projeto concluído já tem oferta registrada.</div>'}
      <h3 style="margin:18px 0 8px">Ofertas registradas (${regs.length})</h3>
      ${regs.length ? regs.map(r => { const p = A.db.projetos.find(x => x.id === r.projetoId); return `<div class="list-item" data-pv="${r.id}" role="button" tabindex="0" style="cursor:pointer"><div style="min-width:0"><div class="t">${A.esc(A.clienteNome(r.clienteId))}${p ? ' · ' + A.esc(p.titulo) : ''}</div><div class="s">${A.esc(r.planoNome || 'sem plano')} · ${r.valorMensal ? A.money0(r.valorMensal) + '/mês' : 'sem valor'} · ${A.fdate(r.ofertadoEm || '')}${r.registradoPor ? ' · por ' + A.esc(r.registradoPor) : ''}</div></div><span>${stPill(RESULTADOS, r.resultado)}</span></div>`; }).join('') : '<div class="card muted">Nenhuma oferta registrada ainda.</div>'}`;
    box.querySelectorAll('[data-ofertar]').forEach(b => b.onclick = () => { const p = A.db.projetos.find(x => x.id === b.dataset.ofertar); if (p) App.suportePosvenda(p); });
    box.querySelectorAll('[data-pv]').forEach(n => {
      n.onclick = () => { const r = posvenda().find(x => x.id === n.dataset.pv); const p = r && A.db.projetos.find(x => x.id === r.projetoId); if (r && p) App.suportePosvenda(p, r); };
      n.onkeydown = e => { if (e.key === 'Enter') n.onclick(); };
    });
  }

  function desenharDepoimentos(box) {
    const list = depoimentos().slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
    box.innerHTML = list.length ? list.map(d => `<div class="list-item" data-dep="${d.id}" role="button" tabindex="0" style="cursor:pointer"><div style="min-width:0"><div class="t">${A.esc(A.clienteNome(d.clienteId))}</div><div class="s">“${A.esc((d.texto || '').slice(0, 140))}${(d.texto || '').length > 140 ? '…' : ''}”</div><div class="s">${A.fdate(d.data || '')} · uso: ${(USOS.find(x => x[0] === d.uso) || [d.uso, d.uso])[1]}</div></div><span>${d.autorizado ? '<span class="pill ok">autorizado</span>' : '<span class="pill warn">sem autorização</span>'}</span></div>`).join('')
      : '<div class="card muted">Nenhum depoimento registrado. Peça ao cliente depois da entrega — o depoimento alimenta o site e o Instagram.</div>';
    box.querySelectorAll('[data-dep]').forEach(n => {
      n.onclick = () => depoimentoModal(depoimentos().find(x => x.id === n.dataset.dep));
      n.onkeydown = e => { if (e.key === 'Enter') n.onclick(); };
    });
  }

  function desenharIndicacoes(box) {
    const list = indicacoes().slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
    box.innerHTML = `<div class="alert info">Política (Tabela de Preços): <b>10% off para quem indica e para quem chega</b>. Registrar aqui não aplica o desconto — ele é aplicado à mão no orçamento.</div>` +
      (list.length ? list.map(g => `<div class="list-item" data-ind="${g.id}" role="button" tabindex="0" style="cursor:pointer"><div style="min-width:0"><div class="t">${A.esc(A.clienteNome(g.indicadorId))} → ${A.esc(g.indicadoNome || (g.indicadoId ? A.clienteNome(g.indicadoId) : '—'))}</div><div class="s">${A.fdate(g.data || '')} · desconto ${g.desconto == null ? 10 : g.desconto}% para os dois lados${g.obs ? ' · ' + A.esc(g.obs) : ''}</div></div><span>${stPill(IND_STATUS, g.status)}</span></div>`).join('')
      : '<div class="card muted">Nenhuma indicação registrada ainda.</div>');
    box.querySelectorAll('[data-ind]').forEach(n => {
      n.onclick = () => indicacaoModal(indicacoes().find(x => x.id === n.dataset.ind));
      n.onkeydown = e => { if (e.key === 'Enter') n.onclick(); };
    });
  }
})();
