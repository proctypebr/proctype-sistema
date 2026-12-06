/* Agenda: eventos próprios + prazos automáticos (cobranças, entregas, retornos, validade de orçamentos) */
App.agendaItens = function (from, to) {
  const A = App, db = A.db, out = [];
  const inR = d => d && d >= from && d <= to;
  const tn = k => (REF.tiposEvento.find(t => t[0] === k) || ['', 'Outro'])[1];
  db.eventos.forEach(e => inR(e.data) && out.push({ src: 'ev', id: e.id, data: e.data, hora: e.hora, titulo: e.titulo, tipo: e.tipo, tipoNome: tn(e.tipo), feito: e.feito, google_event_id: e.google_event_id || '' }));
  db.contas.filter(x => x.status !== 'pago').forEach(x => inR(x.venc) && out.push({ src: 'conta', id: x.id, data: x.venc, titulo: (x.natureza === 'receber' ? '💰 Receber: ' : '💸 Pagar: ') + (x.clienteId ? A.clienteNome(x.clienteId) + ' · ' : '') + x.desc, tipo: x.natureza, tipoNome: x.natureza === 'receber' ? 'Cobrança' : 'Pagamento', valor: x.valor }));
  db.projetos.filter(p => p.etapa !== 'concluido').forEach(p => inR(p.entrega) && out.push({ src: 'proj', id: p.id, data: p.entrega, titulo: '🚀 Entrega: ' + p.titulo, tipo: 'entrega', tipoNome: 'Entrega de serviço' }));
  db.clientes.filter(c => !['perdido'].includes(c.etapa)).forEach(c => inR(c.retorno) && out.push({ src: 'cli', id: c.id, data: c.retorno, titulo: '📞 Retorno: ' + (c.empresa || c.nome) + (c.proximo ? ' — ' + c.proximo : ''), tipo: 'retorno', tipoNome: 'Follow-up' }));
  db.orcamentos.filter(o => o.status === 'enviado').forEach(o => inR(o.validade) && out.push({ src: 'orc', id: o.id, data: o.validade, titulo: '⏳ Vence proposta ' + o.numero + ' · ' + A.clienteNome(o.clienteId), tipo: 'retorno', tipoNome: 'Validade do orçamento' }));
  db.recorrentes.filter(r => r.ativo && r.fim).forEach(r => inR(r.fim) && out.push({ src: 'rec', id: r.id, data: r.fim, titulo: '🔁 Fim da fidelidade: ' + A.clienteNome(r.clienteId) + ' · ' + r.plano, tipo: 'retorno', tipoNome: 'Renovação de plano' }));
  return out.sort((a, b) => (a.data + (a.hora || '99')).localeCompare(b.data + (b.hora || '99')));
};

App.eventoModal = function (e, data) {
  const A = App, db = A.db, novo = !e;
  e = e || { id: A.uid(), data: data || A.today(), hora: '', titulo: '', tipo: 'reuniao', clienteId: '', obs: '', feito: false };
  A.modal({
    title: novo ? 'Novo compromisso' : 'Compromisso',
    body: `<div class="form-grid">
      <div class="field full"><label>Título</label><input name="titulo" value="${A.esc(e.titulo)}" placeholder="Reunião de diagnóstico, entregar prévia…"></div>
      <div class="field"><label>Data</label><input type="date" name="data" value="${e.data}"></div>
      <div class="field"><label>Hora</label><input type="time" name="hora" value="${e.hora}"></div>
      <div class="field"><label>Tipo</label><select name="tipo">${A.opts(REF.tiposEvento, e.tipo)}</select></div>
      <div class="field"><label>Cliente</label><select name="clienteId">${A.clienteOpts(e.clienteId)}</select></div>
      <div class="field full"><label>Observações / link da reunião</label><textarea name="obs">${A.esc(e.obs)}</textarea></div>
      <div class="field"><label class="row"><input type="checkbox" name="feito" ${e.feito ? 'checked' : ''}> Concluído</label></div>
    </div>`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => { db.eventos = db.eventos.filter(x => x.id !== e.id); A.save(); if (window.Sync && Sync.agenda) Sync.agenda.excluir(e); A.refresh(); } }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => { const d = A.formData(el); if (!d.titulo) { A.toast('Dê um título'); return false; } Object.assign(e, d); if (novo) db.eventos.push(e); A.save(); if (window.Sync && Sync.agenda) Sync.agenda.salvar(e); A.toast('Salvo na agenda'); A.refresh(); } }]
  });
};

App.abrirItemAgenda = function (it) {
  const A = App;
  if (it.src === 'ev') A.eventoModal(A.db.eventos.find(e => e.id === it.id));
  else if (it.src === 'conta') A.baixaModal(A.db.contas.find(x => x.id === it.id));
  else if (it.src === 'proj') A.projetoModal(A.db.projetos.find(x => x.id === it.id));
  else if (it.src === 'cli') A.clienteDetalhe(it.id);
  else if (it.src === 'orc') A.orcEditor(A.db.orcamentos.find(x => x.id === it.id));
  else if (it.src === 'rec') A.go('financeiro?tab=rec');
};

App.routes.agenda = function (el) {
  const A = App, U = A.ui.ag = A.ui.ag || { ref: A.today().slice(0, 7) };
  el.innerHTML = A.header('// compromissos, entregas e cobranças', 'Agenda', `<button class="btn" id="prev">‹</button><button class="btn" id="hoje">Hoje</button><button class="btn" id="next">›</button>${window.Sync && Sync.ativo ? '<button class="btn" id="sync-ag" title="Puxar os compromissos do banco (e do Google Calendar, quando a ponte rodar)">↻ Sincronizar</button>' : ''}<button class="btn pri" id="novo">+ Compromisso</button>`) +
    `<div class="grid" style="grid-template-columns:minmax(0,3fr) minmax(260px,1fr)"><div class="card"><div class="row between" style="margin-bottom:10px"><h3 style="margin:0;font:26px var(--f-title);text-transform:uppercase;color:#fff;letter-spacing:.5px" id="mt"></h3>
      <div class="legend"><span style="--c:rgba(93,22,236,.6)">Compromisso</span><span style="--c:var(--lime)">Entrega</span><span style="--c:var(--green)">Receber</span><span style="--c:var(--coral)">Pagar</span><span style="--c:var(--amber)">Retorno</span></div></div>
      <div class="cal" id="cal"></div></div>
      <div class="card"><h3>Próximos 7 dias</h3><div id="up"></div></div></div>`;
  function draw() {
    const [y, m] = U.ref.split('-').map(Number);
    const first = new Date(y, m - 1, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    const end = new Date(start); end.setDate(start.getDate() + 41);
    const itens = A.agendaItens(A.ymd(start), A.ymd(end)), hoje = A.today();
    el.querySelector('#mt').textContent = first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    let html = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(d => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i); const k = A.ymd(d);
      const its = itens.filter(x => x.data === k);
      html += `<div class="day ${d.getMonth() !== m - 1 ? 'out' : ''} ${k === hoje ? 'today' : ''}" data-d="${k}"><div class="n">${d.getDate()}</div>
        ${its.slice(0, 4).map(x => `<div class="ev t-${x.tipo} ${x.feito ? 'done' : ''}" title="${A.esc(x.titulo)}${x.google_event_id ? ' · no Google Calendar' : ''}">${x.hora ? x.hora + ' ' : ''}${A.esc(x.titulo)}${x.google_event_id ? ' ◍' : ''}</div>`).join('')}${its.length > 4 ? `<div class="ev">+${its.length - 4}</div>` : ''}</div>`;
    }
    el.querySelector('#cal').innerHTML = html;
    el.querySelectorAll('.day').forEach(d => d.onclick = () => dia(d.dataset.d));
    const up = A.agendaItens(hoje, A.addDays(hoje, 7)).filter(x => !x.feito);
    el.querySelector('#up').innerHTML = up.map((x, i) => `<div class="list-item" style="cursor:pointer" data-u="${i}"><div><div class="t" style="font-size:13px">${A.esc(x.titulo)}${x.google_event_id ? ' ◍' : ''}</div><div class="s">${A.fdate(x.data)}${x.hora ? ' · ' + x.hora : ''} · ${x.tipoNome}${x.google_event_id ? ' · Google' : ''}</div></div></div>`).join('') || '<div class="muted">Semana livre.</div>';
    el.querySelectorAll('[data-u]').forEach(n => n.onclick = () => A.abrirItemAgenda(up[+n.dataset.u]));
  }
  function dia(k) {
    const its = A.agendaItens(k, k);
    const m = A.modal({ title: A.fdate(k), body: its.length ? its.map((x, i) => `<div class="list-item" data-i="${i}" style="cursor:pointer"><div><div class="t">${A.esc(x.titulo)}</div><div class="s">${x.hora || 'dia todo'} · ${x.tipoNome}</div></div>${x.valor ? `<span class="mono">${A.money(x.valor)}</span>` : ''}</div>`).join('') : '<div class="empty">Nada neste dia.</div>',
      buttons: [{ label: 'Fechar' }, { label: '+ Compromisso neste dia', cls: 'pri', onClick: () => A.eventoModal(null, k) }] });
    m.el.querySelectorAll('[data-i]').forEach(n => n.onclick = () => { m.close(); A.abrirItemAgenda(its[+n.dataset.i]); });
  }
  const mv = n => { const [y, m] = U.ref.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); U.ref = A.ymd(d).slice(0, 7); draw(); };
  el.querySelector('#prev').onclick = () => mv(-1);
  el.querySelector('#next').onclick = () => mv(1);
  el.querySelector('#hoje').onclick = () => { U.ref = A.today().slice(0, 7); draw(); };
  el.querySelector('#novo').onclick = () => A.eventoModal();
  const btnSync = el.querySelector('#sync-ag');
  if (btnSync) btnSync.onclick = () => { btnSync.disabled = true; btnSync.textContent = '↻ Sincronizando…'; Sync.agenda.carregar().then(() => { A.toast('Agenda sincronizada ✓'); A.refresh(); }).catch(() => { A.toast('Não deu para sincronizar agora'); A.refresh(); }); };
  draw();
};
