/* Clientes (CRM simples: funil, retorno, histórico) */
App.clienteForm = function (c, onSaved) {
  const A = App, novo = !c;
  c = c || { id: A.uid(), nome: '', empresa: '', nicho: '', whatsapp: '', email: '', instagram: '', cidade: '', etapa: 'lead', classif: 'morno', origem: '', proximo: '', retorno: '', obs: '', historico: [], criado: A.today() };
  A.modal({
    title: novo ? 'Novo cliente' : 'Editar cliente',
    body: `<div class="form-grid">
      <div class="field"><label>Empresa / negócio</label><input name="empresa" value="${A.esc(c.empresa)}" placeholder="Barbearia Navalha de Ouro"></div>
      <div class="field"><label>Nome do contato</label><input name="nome" value="${A.esc(c.nome)}"></div>
      <div class="field"><label>WhatsApp</label><input name="whatsapp" value="${A.esc(c.whatsapp)}" placeholder="12 99999-0000"></div>
      <div class="field"><label>E-mail</label><input name="email" value="${A.esc(c.email)}"></div>
      <div class="field"><label>Instagram</label><input name="instagram" value="${A.esc(c.instagram)}"></div>
      <div class="field"><label>Cidade / UF</label><input name="cidade" value="${A.esc(c.cidade)}"></div>
      <div class="field"><label>CPF / CNPJ (para contrato)</label><input name="documento" value="${A.esc(c.documento || '')}"></div>
      <div class="field"><label>Endereço completo (para contrato)</label><input name="endereco" value="${A.esc(c.endereco || '')}"></div>
      <div class="field"><label>Nicho</label><input name="nicho" value="${A.esc(c.nicho)}" placeholder="Barbearia, clínica, delivery…"></div>
      <div class="field"><label>Origem</label><select name="origem">${A.opts(REF.origens, c.origem, '—')}</select></div>
      <div class="field"><label>Etapa do funil</label><select name="etapa">${A.opts(REF.etapasCliente.map(e => [e[0], e[1]]), c.etapa)}</select></div>
      <div class="field"><label>Classificação</label><select name="classif">${A.opts(REF.classif, c.classif)}</select></div>
      <div class="field"><label>Próximo passo</label><input name="proximo" value="${A.esc(c.proximo)}" placeholder="Enviar prévia, follow-up…"></div>
      <div class="field"><label>Data de retorno</label><input type="date" name="retorno" value="${A.esc(c.retorno)}"></div>
      <div class="field full"><label>Observações (dor, objetivo, decisor)</label><textarea name="obs">${A.esc(c.obs)}</textarea></div>
    </div><p class="muted" style="font-size:12px;margin-bottom:0">🔒 Nunca guarde senhas aqui — apenas onde estão os acessos.</p>`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => { A.confirmBox('Excluir este cliente? Orçamentos e lançamentos continuam salvos.', () => { A.db.clientes = A.db.clientes.filter(x => x.id !== c.id); A.save(); A.toast('Cliente excluído'); A.go('clientes'); }); } }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => {
      const d = A.formData(el);
      if (!d.empresa && !d.nome) { A.toast('Informe o nome ou a empresa'); return false; }
      Object.assign(c, d);
      if (novo) A.db.clientes.push(c);
      A.save(); A.toast('Cliente salvo');
      onSaved ? onSaved(c) : A.refresh();
    } }]
  });
};

App.clienteDetalhe = function (id) {
  const A = App, db = A.db, c = A.cliente(id); if (!c) return;
  const orcs = db.orcamentos.filter(o => o.clienteId === id);
  const projs = db.projetos.filter(p => p.clienteId === id);
  const contas = db.contas.filter(x => x.clienteId === id);
  const forms = db.formularios.filter(f => f.clienteId === id);
  const recs = db.recorrentes.filter(r => r.clienteId === id && r.ativo);
  const pago = contas.filter(x => x.natureza === 'receber' && x.status === 'pago').reduce((s, x) => s + A.num(x.valor), 0);
  const aberto = contas.filter(x => x.natureza === 'receber' && x.status !== 'pago').reduce((s, x) => s + A.num(x.valor), 0);
  A.modal({
    title: c.empresa || c.nome, wide: true,
    body: `<div class="row between" style="margin-bottom:12px"><div class="row">${A.pill(REF.etapasCliente, c.etapa)} <span class="pill">${(REF.classif.find(x => x[0] === c.classif) || ['', ''])[1]}</span> <span class="muted">${A.esc(c.nome)} · ${A.esc(c.nicho)} · ${A.esc(c.cidade)}</span></div>
      <div class="row">${c.whatsapp ? `<a class="btn sm" target="_blank" href="${A.waLink(c.whatsapp, 'Oi, ' + (c.nome || '') + '! ')}">WhatsApp</a>` : ''}${c.instagram ? `<a class="btn sm" target="_blank" href="https://instagram.com/${c.instagram.replace('@', '')}">Instagram</a>` : ''}</div></div>
      <div class="grid g4" style="margin-bottom:14px">
        <div class="card kpi"><div class="lbl">Total pago</div><div class="val" style="font-size:22px">${A.money(pago)}</div></div>
        <div class="card kpi"><div class="lbl">Em aberto</div><div class="val" style="font-size:22px">${A.money(aberto)}</div></div>
        <div class="card kpi"><div class="lbl">Mensal</div><div class="val" style="font-size:22px">${A.money(recs.reduce((s, r) => s + A.num(r.valor), 0))}</div></div>
        <div class="card kpi"><div class="lbl">Próximo passo</div><div style="margin-top:6px;font-weight:600">${A.esc(c.proximo || '—')}</div><div class="sub">${c.retorno ? 'retorno ' + A.fdate(c.retorno) : ''}</div></div>
      </div>
      ${c.obs ? `<div class="alert info">${A.esc(c.obs)}</div>` : ''}
      <div class="grid g2">
        <div class="card"><h3>Histórico de contatos</h3>
          <div class="row" style="margin-bottom:8px"><input id="h-txt" placeholder="O que aconteceu? (ex.: enviei a proposta)"><button class="btn sm pri" id="h-add">Registrar</button></div>
          <div id="h-list">${(c.historico || []).slice().reverse().map(h => `<div class="list-item"><div><div class="s">${A.fdate(h.data)}</div>${A.esc(h.txt)}</div></div>`).join('') || '<div class="muted">Sem registros.</div>'}</div></div>
        <div class="card"><h3>Orçamentos</h3>${orcs.map(o => `<div class="list-item"><div><div class="t">${A.esc(o.numero)} · ${A.esc(o.titulo || '')}</div><div class="s">${A.fdate(o.data)}</div></div><div class="row">${A.pill(REF.statusOrc, o.status)}<span class="mono">${A.money(A.totalOrc(o).total)}</span></div></div>`).join('') || '<div class="muted">Nenhum orçamento.</div>'}
          <h3 style="margin-top:16px">Serviços</h3>${projs.map(p => `<div class="list-item"><div><div class="t">${A.esc(p.titulo)}</div><div class="s">${REF.etapasProjeto.find(e => e[0] === p.etapa)[1]}</div></div><span class="mono">${A.money(p.valor)}</span></div>`).join('') || '<div class="muted">Nenhum serviço.</div>'}
          <h3 style="margin-top:16px">Formulários</h3>${forms.map(f => `<div class="list-item"><div><div class="t">${A.esc((REF.formularios.find(x => x.id === f.tipo) || {}).nome)}</div><div class="s">${A.fdate(f.data)}</div></div></div>`).join('') || '<div class="muted">Nenhum formulário.</div>'}
        </div>
      </div>`,
    left: [{ label: 'Editar dados', onClick: () => { A.clienteForm(c); } }],
    buttons: [{ label: '+ Formulário', onClick: () => A.go('formularios?cliente=' + id) }, { label: '+ Orçamento', cls: 'pri', onClick: () => A.go('orcamentos?novo=1&cliente=' + id) }],
    onMount: (el, close) => {
      el.querySelector('#h-add').onclick = () => {
        const t = el.querySelector('#h-txt').value.trim(); if (!t) return;
        c.historico = c.historico || []; c.historico.push({ data: A.today(), txt: t }); A.save(); close(); A.clienteDetalhe(id);
      };
    }
  });
};

App.routes.clientes = function (el, params) {
  const A = App, db = A.db;
  let filtro = params.etapa || 'todos', busca = '';
  el.innerHTML = A.header('// CRM e funil de vendas', 'Clientes', `<input class="search" id="busca" placeholder="Buscar…"><button class="btn pri" id="novo">+ Novo cliente</button>`) +
    `<div class="grid g4" id="funil" style="grid-template-columns:repeat(6,minmax(0,1fr));margin-bottom:14px"></div><div class="card"><div class="table-wrap" id="tbl"></div></div>`;
  const draw = () => {
    el.querySelector('#funil').innerHTML = [['todos', 'Todos', '']].concat(REF.etapasCliente).map(([k, l]) => {
      const n = k === 'todos' ? db.clientes.length : db.clientes.filter(c => c.etapa === k).length;
      return `<div class="card kpi" data-f="${k}" style="cursor:pointer;padding:12px;${filtro === k ? 'border-color:var(--lime)' : ''}"><div class="lbl">${l}</div><div class="val" style="font-size:24px">${n}</div></div>`;
    }).join('').replace(/^/, '');
    el.querySelectorAll('[data-f]').forEach(x => x.onclick = () => { filtro = x.dataset.f; draw(); });
    let list = db.clientes.filter(c => filtro === 'todos' || c.etapa === filtro);
    if (busca) list = list.filter(c => JSON.stringify(c).toLowerCase().includes(busca));
    list.sort((a, b) => (a.retorno || '9999').localeCompare(b.retorno || '9999'));
    el.querySelector('#tbl').innerHTML = list.length ? `<table><thead><tr><th>Empresa / contato</th><th>Etapa</th><th>Class.</th><th>Nicho</th><th>Próximo passo</th><th>Retorno</th><th class="num">Mensal</th><th></th></tr></thead><tbody>
      ${list.map(c => { const d = A.daysUntil(c.retorno); const mensal = db.recorrentes.filter(r => r.clienteId === c.id && r.ativo).reduce((s, r) => s + A.num(r.valor), 0);
        return `<tr class="click" data-id="${c.id}"><td><b>${A.esc(c.empresa || c.nome)}</b><div class="muted" style="font-size:12px">${A.esc(c.nome)} ${c.whatsapp ? '· ' + A.esc(c.whatsapp) : ''}</div></td><td>${A.pill(REF.etapasCliente, c.etapa)}</td><td>${(REF.classif.find(x => x[0] === c.classif) || ['', ''])[1].slice(0, 2)}</td><td>${A.esc(c.nicho)}</td><td>${A.esc(c.proximo)}</td>
        <td>${c.retorno ? `<span class="pill ${d < 0 ? 'bad' : d <= 2 ? 'warn' : ''}">${A.fdateShort(c.retorno)}</span>` : '—'}</td><td class="num">${mensal ? A.money(mensal) : '—'}</td>
        <td class="right"><button class="icon-btn" data-edit="${c.id}" title="Editar">✎</button></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Nenhum cliente aqui ainda.</div>';
    el.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = e => { if (e.target.closest('[data-edit]')) return; A.clienteDetalhe(tr.dataset.id); });
    el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => A.clienteForm(A.cliente(b.dataset.edit)));
  };
  el.querySelector('#busca').oninput = e => { busca = e.target.value.toLowerCase(); draw(); };
  el.querySelector('#novo').onclick = () => A.clienteForm();
  draw();
  if (params.novo) { history.replaceState(null, '', '#/clientes'); A.clienteForm(); }
  if (params.id) { history.replaceState(null, '', '#/clientes'); A.clienteDetalhe(params.id); }
};
