/* Clientes (CRM simples: funil, retorno, histórico) */
App.clienteForm = function (c, onSaved) {
  const A = App, novo = !c;
  c = c || { id: A.uid(), nome: '', empresa: '', nicho: '', whatsapp: '', email: '', instagram: '', cidade: '', etapa: 'lead', classif: 'morno', origem: '', proximo: '', retorno: '', obs: '', historico: [], valor_estimado: 0, decisor: '', tags: [], fonte_detalhe: '', motivo_perda: '', ultimo_contato_em: '', criado: A.today() };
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
      <div class="field"><label>Detalhe da origem</label><input name="fonte_detalhe" value="${A.esc(c.fonte_detalhe || '')}" placeholder="Qual post, quem indicou, qual busca…"></div>
      <div class="field"><label>Quem decide</label><input name="decisor" value="${A.esc(c.decisor || '')}" placeholder="Nome de quem decide a compra"></div>
      <div class="field"><label>Valor estimado (R$)</label><input name="valor_estimado" type="number" min="0" step="1" value="${A.num(c.valor_estimado) || ''}" placeholder="Quanto este negócio pode valer"></div>
      <div class="field"><label>Tags (separadas por vírgula)</label><input name="tags" value="${A.esc((c.tags || []).join(', '))}" placeholder="natal, urgente, indicação…"></div>
      <div class="field"><label>Motivo da perda (se perdido)</label><input name="motivo_perda" value="${A.esc(c.motivo_perda || '')}" placeholder="Preço alto, sem resposta…"></div>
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
      c.valor_estimado = A.fnum(d.valor_estimado) || 0;
      c.tags = String(d.tags || '').split(',').map(t => t.trim()).filter(Boolean);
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
      <div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:6px">
        ${A.num(c.valor_estimado) ? `<span class="pill">Valor estimado: <b>${A.money(c.valor_estimado)}</b></span>` : ''}
        ${c.decisor ? `<span class="pill">Decide: ${A.esc(c.decisor)}</span>` : ''}
        ${(c.tags || []).map(t => `<span class="pill">${A.esc(t)}</span>`).join('')}
        ${c.origem ? `<span class="pill">${A.esc(c.origem)}${c.fonte_detalhe ? ' · ' + A.esc(c.fonte_detalhe) : ''}</span>` : ''}
        ${c.ultimo_contato_em ? `<span class="pill">Último contato ${A.fdate(c.ultimo_contato_em)}</span>` : ''}
        ${c.etapa === 'perdido' && c.motivo_perda ? `<span class="pill bad">Perdido: ${A.esc(c.motivo_perda)}</span>` : ''}
      </div>
      <div class="grid g2">
        <div class="card"><h3>Linha do tempo</h3>
          <div class="form-grid" style="margin-bottom:8px">
            <div class="field"><label>Tipo</label><select id="a-tipo">${A.opts(window.CRM ? CRM.TIPOS : [['outro', 'Outro']], 'whatsapp')}</select></div>
            <div class="field"><label>Resultado</label><select id="a-res">${A.opts(window.CRM ? CRM.RESULTADOS : [['conversamos', 'Conversamos']], 'conversamos')}</select></div>
            <div class="field full"><label>O que aconteceu?</label><input id="a-txt" placeholder="Ex.: liguei, combinamos a reunião de diagnóstico"></div>
            <div class="field"><label>Próxima ação</label><input id="a-prox" placeholder="Ex.: enviar a proposta"></div>
            <div class="field"><label>Data da próxima ação</label><input type="date" id="a-data"></div>
          </div>
          <div class="row" style="margin-bottom:8px;flex-wrap:wrap">
            <button class="btn sm pri" id="a-add">Registrar atividade</button>
            <button class="btn sm" id="a-followup" title="Cria uma tarefa de follow-up com responsável e prazo">+ Follow-up (tarefa)</button>
            ${c.whatsapp ? `<a class="btn sm" target="_blank" id="a-wa2">WhatsApp D+2</a><a class="btn sm" target="_blank" id="a-wa5">WhatsApp D+5</a><a class="btn sm" target="_blank" id="a-wa10">WhatsApp D+10</a>` : ''}
          </div>
          <div id="a-list">${(c.historico || []).slice().reverse().map(h => `<div class="list-item"><div><div class="s">${A.fdate(h.data)}</div>${A.esc(h.txt)}</div></div>`).join('') || '<div class="muted">Sem registros.</div>'}</div></div>
        <div class="card"><h3>Orçamentos</h3>${orcs.map(o => `<div class="list-item"><div><div class="t">${A.esc(o.numero)} · ${A.esc(o.titulo || '')}</div><div class="s">${A.fdate(o.data)}</div></div><div class="row">${A.pill(REF.statusOrc, o.status)}<span class="mono">${A.money(A.totalOrc(o).total)}</span></div></div>`).join('') || '<div class="muted">Nenhum orçamento.</div>'}
          <h3 style="margin-top:16px">Serviços</h3>${projs.map(p => `<div class="list-item"><div><div class="t">${A.esc(p.titulo)}</div><div class="s">${REF.etapasProjeto.find(e => e[0] === p.etapa)[1]}</div></div><span class="mono">${A.money(p.valor)}</span></div>`).join('') || '<div class="muted">Nenhum serviço.</div>'}
          <h3 style="margin-top:16px">Formulários</h3>${forms.map(f => `<div class="list-item"><div><div class="t">${A.esc((REF.formularios.find(x => x.id === f.tipo) || {}).nome)}</div><div class="s">${A.fdate(f.data)}</div></div></div>`).join('') || '<div class="muted">Nenhum formulário.</div>'}
        </div>
      </div>`,
    left: [{ label: 'Editar dados', onClick: () => { A.clienteForm(c); } }],
    buttons: [{ label: '+ Formulário', onClick: () => A.go('formularios?cliente=' + id) }, { label: '+ Orçamento', cls: 'pri', onClick: () => A.go('orcamentos?novo=1&cliente=' + id) }],
    onMount: (el, close) => {
      const lista = el.querySelector('#a-list');
      const desenhar = () => {
        if (!lista.isConnected) return;
        if (window.CRM) {
          const ats = CRM.porCliente(id);
          lista.innerHTML = ats.length ? ats.map(a => `<div class="list-item"><div><div class="s">${A.fdate((a.criado_em || '').slice(0, 10))} · ${A.esc(CRM.tipoNome(a.tipo))} · ${A.esc(CRM.resNome(a.resultado))}${a.autor ? ' · ' + A.esc(a.autor.split('@')[0]) : ''}</div>${A.esc(a.texto)}${a.proxima_acao ? `<div class="s">→ Próximo: ${A.esc(a.proxima_acao)}${a.proxima_data ? ' · ' + A.fdate(a.proxima_data) : ''}</div>` : ''}</div></div>`).join('') : '<div class="muted">Sem registros.</div>';
        }
      };
      const ler = () => ({ tipo: el.querySelector('#a-tipo').value, texto: el.querySelector('#a-txt').value.trim(), resultado: el.querySelector('#a-res').value, proxima_acao: el.querySelector('#a-prox').value.trim(), proxima_data: el.querySelector('#a-data').value });
      el.querySelector('#a-add').onclick = async () => {
        const a = ler(); if (!a.texto) { A.toast('Escreva o que aconteceu'); return; }
        if (window.CRM) { await CRM.registrar(id, a); desenhar(); el.querySelector('#a-txt').value = ''; el.querySelector('#a-prox').value = ''; el.querySelector('#a-data').value = ''; A.toast('Atividade registada ✓'); }
        else { c.historico = c.historico || []; c.historico.push({ data: A.today(), txt: a.texto }); A.save(); close(); A.clienteDetalhe(id); }
      };
      const fw = el.querySelector('#a-followup');
      if (fw) fw.onclick = async () => {
        const a = ler();
        if (window.CRM) await CRM.criarFollowup(id, 'Follow-up: ' + (c.empresa || c.nome) + (a.proxima_acao ? ' — ' + a.proxima_acao : ''), a.proxima_data || c.retorno || '');
      };
      [['#a-wa2', 'followup1'], ['#a-wa5', 'followup2'], ['#a-wa10', 'followup3']].forEach(([sel, qual]) => {
        const b = el.querySelector(sel);
        if (b && window.CRM) b.href = A.waLink(c.whatsapp, CRM.msgFollowup(c, qual));
      });
      if (window.CRM) CRM.migrarHistorico(c).then(() => CRM.carregar().then(desenhar).catch(() => { })).catch(() => { });
    }
  });
};

App.routes.clientes = function (el, params) {
  const A = App, db = A.db;
  let filtro = params.etapa || 'todos', busca = '';
  let ver = 'lista';
  try { ver = localStorage.getItem('crm-ver') || 'lista'; } catch (e) { }
  ver = ver === 'quadro' ? 'quadro' : 'lista';
  el.innerHTML = A.header('// CRM e funil de vendas', 'Clientes', `<div class="seg" role="group" aria-label="Modo de exibição">${[['lista', 'Lista'], ['quadro', 'Quadro']].map(([k, l]) => `<button class="btn sm ${ver === k ? 'pri' : ''}" data-ver="${k}" aria-pressed="${ver === k}">${l}</button>`).join('')}</div><input class="search" id="busca" placeholder="Buscar…"><button class="btn pri" id="novo">+ Novo cliente</button>`) +
    `<div class="grid g4" id="funil" style="grid-template-columns:repeat(6,minmax(0,1fr));margin-bottom:14px"></div><div id="kanban"></div><div class="card" id="tbl-card"><div class="table-wrap" id="tbl"></div></div>`;
  el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { try { localStorage.setItem('crm-ver', b.dataset.ver); } catch (e) { } ver = b.dataset.ver; A.refresh(); });
  function mudarEtapa(c, etapa) {
    if (!c || c.etapa === etapa) return;
    const aplicar = motivo => {
      const antes = c.etapa; c.etapa = etapa;
      if (etapa === 'perdido') c.motivo_perda = motivo || c.motivo_perda || '';
      A.save();
      if (window.CRM) CRM.registrar(c.id, { tipo: 'outro', texto: 'Etapa: ' + (REF.etapasCliente.find(e => e[0] === antes) || ['', antes])[1] + ' → ' + (REF.etapasCliente.find(e => e[0] === etapa) || ['', etapa])[1] + (motivo ? ' — ' + motivo : ''), resultado: etapa === 'perdido' ? 'perdido' : 'avancou' }).catch(() => { });
      draw();
    };
    if (etapa === 'perdido' && window.CRM) { CRM.pedirMotivoPerda(c, motivo => aplicar(motivo)); return; }
    aplicar();
  }
  const draw = () => {
    el.querySelector('#funil').innerHTML = [['todos', 'Todos', '']].concat(REF.etapasCliente).map(([k, l]) => {
      const n = k === 'todos' ? db.clientes.length : db.clientes.filter(c => c.etapa === k).length;
      return `<div class="card kpi" data-f="${k}" style="cursor:pointer;padding:12px;${filtro === k ? 'border-color:var(--lime)' : ''}"><div class="lbl">${l}</div><div class="val" style="font-size:24px">${n}</div></div>`;
    }).join('').replace(/^/, '');
    el.querySelectorAll('[data-f]').forEach(x => x.onclick = () => { filtro = x.dataset.f; draw(); });
    let list = db.clientes.filter(c => filtro === 'todos' || c.etapa === filtro);
    if (busca) list = list.filter(c => JSON.stringify(c).toLowerCase().includes(busca));
    list.sort((a, b) => (a.retorno || '9999').localeCompare(b.retorno || '9999'));
    const kb = el.querySelector('#kanban'), tc = el.querySelector('#tbl-card');
    if (ver === 'quadro') {
      tc.style.display = 'none';
      kb.innerHTML = `<div class="kanban">${REF.etapasCliente.map(([k, l]) => {
        const itens = list.filter(c => c.etapa === k);
        const soma = itens.reduce((s, c) => s + A.num(c.valor_estimado), 0);
        return `<section class="col" data-col="${k}" aria-label="${l}">
          <div class="col-h"><span>${l}</span><span>${itens.length}${soma ? ' · ' + A.money0(soma) : ''}</span></div>
          ${itens.map(c => { const d = A.daysUntil(c.retorno); return `<div class="kcard" draggable="true" data-id="${c.id}">
            <button class="tar-t" data-abrir="${c.id}" style="text-align:left"><b>${A.esc(c.empresa || c.nome)}</b><span class="meta">${A.esc(c.nome)}${c.whatsapp ? ' · ' + A.esc(c.whatsapp) : ''}</span></button>
            <div class="row" style="margin-top:4px;flex-wrap:wrap">${A.num(c.valor_estimado) ? `<span class="pill">${A.money(c.valor_estimado)}</span>` : ''}${c.retorno ? `<span class="pill ${d < 0 ? 'bad' : d <= 2 ? 'warn' : ''}">${A.fdateShort(c.retorno)}</span>` : ''}<span class="pill">${(REF.classif.find(x => x[0] === c.classif) || ['', ''])[1].slice(0, 2)}</span></div>
            ${c.proximo ? `<div class="meta" style="margin-top:4px">${A.esc(c.proximo)}</div>` : ''}</div>`; }).join('') || '<div class="muted" style="font-size:12px;padding:4px">Nada aqui.</div>'}</section>`; }).join('')}</div>`;
      kb.querySelectorAll('.kcard').forEach(k => { k.ondragstart = e => e.dataTransfer.setData('text', k.dataset.id); });
      kb.querySelectorAll('.col').forEach(col => {
        col.ondragover = e => { e.preventDefault(); col.classList.add('drop'); };
        col.ondragleave = () => col.classList.remove('drop');
        col.ondrop = e => { e.preventDefault(); col.classList.remove('drop'); const c = db.clientes.find(x => x.id === e.dataTransfer.getData('text')); if (c) mudarEtapa(c, col.dataset.col); };
      });
      kb.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => A.clienteDetalhe(b.dataset.abrir));
      return;
    }
    kb.innerHTML = ''; tc.style.display = '';
    el.querySelector('#tbl').innerHTML = list.length ? `<table><thead><tr><th>Empresa / contato</th><th>Etapa</th><th>Class.</th><th>Nicho</th><th>Próximo passo</th><th>Retorno</th><th class="num">Valor est.</th><th class="num">Mensal</th><th></th></tr></thead><tbody>
      ${list.map(c => { const d = A.daysUntil(c.retorno); const mensal = db.recorrentes.filter(r => r.clienteId === c.id && r.ativo).reduce((s, r) => s + A.num(r.valor), 0);
        return `<tr class="click" data-id="${c.id}"><td><b>${A.esc(c.empresa || c.nome)}</b><div class="muted" style="font-size:12px">${A.esc(c.nome)} ${c.whatsapp ? '· ' + A.esc(c.whatsapp) : ''}</div></td><td>${A.pill(REF.etapasCliente, c.etapa)}</td><td>${(REF.classif.find(x => x[0] === c.classif) || ['', ''])[1].slice(0, 2)}</td><td>${A.esc(c.nicho)}</td><td>${A.esc(c.proximo)}</td>
        <td>${c.retorno ? `<span class="pill ${d < 0 ? 'bad' : d <= 2 ? 'warn' : ''}">${A.fdateShort(c.retorno)}</span>` : '—'}</td><td class="num">${A.num(c.valor_estimado) ? A.money(c.valor_estimado) : '—'}</td><td class="num">${mensal ? A.money(mensal) : '—'}</td>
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
