/* Controle de serviços: quadro (kanban) do Fluxo de Projeto */
App.projetoModal = function (p) {
  const A = App, db = A.db, novo = !p;
  p = p || { id: A.uid(), numero: db.config.numProjeto, clienteId: '', titulo: '', servico: '', etapa: 'entrada', etapa_desde: A.today(), _etapa_vista: 'entrada', inicio: A.today(), entrega: A.addDays(A.today(), 7), valor: 0, responsavel: db.config.socioA, check: Array(REF.checklistProjeto.length).fill(false), links: {}, notas: '', pedidos: [] };
  p.links = p.links || {}; p.pedidos = p.pedidos || []; p.check = p.check || [];
  const pago = A.pagoProjeto(p.id), contas = db.contas.filter(x => x.projetoId === p.id);
  A.modal({
    title: novo ? 'Novo serviço' : 'Serviço #' + p.numero, wide: true,
    body: `<div class="grid g2">
      <div><div class="form-grid">
        <div class="field full"><label>Título</label><input name="titulo" value="${A.esc(p.titulo)}" placeholder="One-page — Barbearia X"></div>
        <div class="field"><label>Cliente</label><select name="clienteId">${A.clienteOpts(p.clienteId)}</select></div>
        <div class="field"><label>Serviço</label><input name="servico" value="${A.esc(p.servico)}" list="svc-list"><datalist id="svc-list">${db.catalogo.map(s => `<option value="${A.esc(s.nome)}">`).join('')}</datalist></div>
        <div class="field"><label>Etapa</label><select name="etapa">${A.opts(REF.etapasProjeto, p.etapa)}</select></div>
        <div class="field"><label>Responsável</label><input name="responsavel" value="${A.esc(p.responsavel)}"></div>
        <div class="field"><label>Início</label><input type="date" name="inicio" value="${p.inicio}"></div>
        <div class="field"><label>Entrega prevista</label><input type="date" name="entrega" value="${p.entrega}"></div>
        <div class="field"><label>Valor (R$)</label><input type="number" name="valor" value="${p.valor}"></div>
        <div class="field"><label>Recebido</label><input disabled value="${A.money(pago)}"></div>
        <div class="field"><label>Link da prévia</label><input data-link="previa" value="${A.esc(p.links.previa || '')}"></div>
        <div class="field"><label>Link de produção</label><input data-link="producao" value="${A.esc(p.links.producao || '')}"></div>
        <div class="field"><label>Pasta no Drive</label><input data-link="drive" value="${A.esc(p.links.drive || '')}"></div>
        <div class="field"><label>Repositório</label><input data-link="repo" value="${A.esc(p.links.repo || '')}"></div>
        <div class="field full"><label>Notas / escopo / lições</label><textarea name="notas">${A.esc(p.notas)}</textarea></div>
      </div></div>
      <div>
        <div class="card"><h3>Linha do tempo</h3>${REF.checklistProjeto.map((t, i) => `<label class="row" style="padding:4px 0;cursor:pointer;flex-wrap:nowrap"><input type="checkbox" data-ck="${i}" ${p.check[i] ? 'checked' : ''}> <span style="${p.check[i] ? 'text-decoration:line-through;color:var(--slate)' : ''}">${t}</span></label>`).join('')}</div>
        <div class="card" style="margin-top:12px"><h3>Cobranças deste serviço</h3>${contas.length ? contas.map(x => { const s = A.contaStatus(x); return `<div class="list-item"><div><div class="t">${A.esc(x.desc)}</div><div class="s">venc. ${A.fdate(x.venc)}</div></div><div class="row"><span class="pill ${s[2]}">${s[1]}</span><span class="mono">${A.money(x.valor)}</span></div></div>`; }).join('') : '<div class="muted">Nenhuma cobrança vinculada.</div>'}</div>
        <div class="card" style="margin-top:12px"><h3>Pedidos de alteração</h3>
          <div class="row" style="flex-wrap:nowrap;margin-bottom:6px"><input id="pd-txt" placeholder="Novo pedido do cliente…"><button class="btn sm" id="pd-add">+</button></div>
          <div id="pd-list"></div></div>
      </div></div>`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este serviço? As cobranças continuam no financeiro.', () => { db.projetos = db.projetos.filter(x => x.id !== p.id); A.save(); A.refresh(); }) }, { label: 'Termo de entrega', onClick: () => { A.termoEntrega(p); return false; } }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => {
      const d = A.formData(el); delete d['pd-txt'];
      if (!d.titulo) { A.toast('Dê um título ao serviço'); return false; }
      Object.assign(p, d);
      // Fase 12: carimba a data da etapa (regra "projeto parado há 7 dias")
      if (!p.etapa_desde || p._etapa_vista !== p.etapa) { p.etapa_desde = A.today(); p._etapa_vista = p.etapa; }
      el.querySelectorAll('[data-link]').forEach(i => p.links[i.dataset.link] = i.value.trim());
      el.querySelectorAll('[data-ck]').forEach(i => p.check[+i.dataset.ck] = i.checked);
      if (novo) { db.projetos.push(p); db.config.numProjeto++; }
      A.save(); A.toast('Serviço salvo'); A.refresh();
    } }],
    onMount: el => {
      const drawPd = () => {
        el.querySelector('#pd-list').innerHTML = p.pedidos.map((x, i) => `<div class="list-item"><label class="row" style="flex-wrap:nowrap;cursor:pointer"><input type="checkbox" data-pd="${i}" ${x.feito ? 'checked' : ''}><span style="${x.feito ? 'text-decoration:line-through;color:var(--slate)' : ''}">${A.esc(x.txt)}</span></label><span class="row" style="gap:6px;flex-wrap:nowrap">${x.ticketId ? '<span class="pill pur">ticket</span>' : `<button class="btn sm" data-tk="${i}" title="Virar ticket de suporte">→ ticket</button>`}<span class="s">${A.fdateShort(x.data)}</span></span></div>`).join('') || '<div class="muted">Nenhum pedido.</div>';
        el.querySelectorAll('[data-pd]').forEach(c => c.onchange = () => { p.pedidos[+c.dataset.pd].feito = c.checked; if (!novo) A.save(); drawPd(); });
        el.querySelectorAll('[data-tk]').forEach(b => b.onclick = () => { if (window.App && App.suporteTicketDePedido) App.suporteTicketDePedido(p, +b.dataset.tk); });
        const mes = A.monthKey(A.today()); const n = p.pedidos.filter(x => A.monthKey(x.data) === mes).length;
        if (n) el.querySelector('#pd-list').insertAdjacentHTML('beforeend', `<div class="s muted" style="margin-top:6px">${n} pedido(s) este mês — confira o limite do plano.</div>`);
      };
      el.querySelector('#pd-add').onclick = () => { const t = el.querySelector('#pd-txt').value.trim(); if (!t) return; p.pedidos.push({ data: A.today(), txt: t, feito: false }); el.querySelector('#pd-txt').value = ''; if (!novo) A.save(); drawPd(); };
      drawPd();
    }
  });
};

App.termoEntrega = p => App.docEditor({ tipo: 'termo_entrega', clienteId: p.clienteId, projId: p.id, orcId: p.orcamentoId || '' });

App.routes.servicos = function (el, params) {
  const A = App, db = A.db;
  let busca = '';
  el.innerHTML = A.header('// fluxo do "fechou" ao "entregue"', 'Controle de <em>serviços</em>', `<input class="search" id="busca" placeholder="Buscar…"><button class="btn pri" id="novo">+ Novo serviço</button>`) +
    `<div class="row muted" style="margin-bottom:10px;font-size:12px">Arraste os cartões entre as colunas. Regra de ouro: o prazo só começa com o material completo.</div><div class="kanban" id="kb"></div>`;
  function draw() {
    const list = db.projetos.filter(p => !busca || (p.titulo + A.clienteNome(p.clienteId) + p.servico).toLowerCase().includes(busca));
    el.querySelector('#kb').innerHTML = REF.etapasProjeto.map(([k, l]) => {
      const cards = list.filter(p => p.etapa === k).sort((a, b) => (a.entrega || '').localeCompare(b.entrega || ''));
      const tot = cards.reduce((s, p) => s + A.num(p.valor), 0);
      return `<div class="col" data-col="${k}"><div class="col-h"><span>${l} · ${cards.length}</span><span>${tot ? A.money0(tot) : ''}</span></div>
        ${cards.map(p => { const d = A.daysUntil(p.entrega), prog = Math.round(p.check.filter(Boolean).length / REF.checklistProjeto.length * 100), pago = A.pagoProjeto(p.id);
          return `<div class="kcard" draggable="true" data-id="${p.id}"><b>${A.esc(p.titulo)}</b><div class="meta">${A.esc(A.clienteNome(p.clienteId))} · ${A.esc(p.responsavel || '')}</div>
          <div class="meta row between"><span>${k !== 'concluido' && d !== null ? `<span class="pill ${d < 0 ? 'bad' : d <= 2 ? 'warn' : ''}">${d < 0 ? 'atrasado ' + (-d) + 'd' : d === 0 ? 'entrega hoje' : 'entrega ' + A.fdateShort(p.entrega)}</span>` : A.fdateShort(p.entrega)}</span>
          <span class="mono">${p.valor ? A.money0(pago) + '/' + A.money0(p.valor) : ''}</span></div><div class="progress"><i class="${prog === 100 ? 'full' : ''}" style="width:${prog}%"></i></div></div>`; }).join('')}
      </div>`;
    }).join('');
    el.querySelectorAll('.kcard').forEach(k => {
      k.onclick = () => A.projetoModal(db.projetos.find(p => p.id === k.dataset.id));
      k.ondragstart = e => e.dataTransfer.setData('text', k.dataset.id);
    });
    el.querySelectorAll('.col').forEach(c => {
      c.ondragover = e => { e.preventDefault(); c.classList.add('drop'); };
      c.ondragleave = () => c.classList.remove('drop');
      c.ondrop = e => { e.preventDefault(); c.classList.remove('drop'); const p = db.projetos.find(x => x.id === e.dataTransfer.getData('text')); if (!p) return; p.etapa = c.dataset.col;
        // Fase 12: carimba a data da etapa (regra "projeto parado há 7 dias")
        if (!p.etapa_desde || p._etapa_vista !== p.etapa) { p.etapa_desde = A.today(); p._etapa_vista = p.etapa; }
        if (p.etapa === 'concluido') { p.check[8] = true; } A.save(); draw();
        if (p.etapa === 'concluido') A.toast('Concluído! Lembre: termo de aceite, recibo e oferta de plano mensal');
        // Fase 10: sugere a oferta do plano mensal na hora
        if (p.etapa === 'concluido' && window.App && App.suportePosvenda) App.suportePosvenda(p);
      };
    });
  }
  el.querySelector('#busca').oninput = e => { busca = e.target.value.toLowerCase(); draw(); };
  el.querySelector('#novo').onclick = () => A.projetoModal();
  draw();
  // Fase 12: abrir um serviço direto pelo link (?id=) — usado pela busca global e pelos avisos
  if (params && params.id) {
    history.replaceState(null, '', '#/servicos');
    const p = db.projetos.find(x => x.id === params.id);
    if (p) A.projetoModal(p); else A.toast('Serviço não encontrado.');
  }
};
