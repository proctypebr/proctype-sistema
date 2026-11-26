/* Formulários: briefings e qualificação preenchidos dentro do sistema */
App.formDef = id => REF.formularios.find(f => f.id === id);

App.formTexto = function (f, incluirVazias) {
  const A = App, def = A.formDef(f.tipo), r = f.respostas || {};
  let out = `${def.nome.toUpperCase()} — ${A.clienteNome(f.clienteId)} (${A.fdate(f.data)})\n`;
  def.secoes.forEach(s => {
    const linhas = s.qs.map(q => { let v = r[q.c]; if (Array.isArray(v)) v = v.join(', '); if (q.type === 'date' && v) v = A.fdate(v); if (!v && !incluirVazias) return null; return `[${q.c}] ${q.t}: ${v || '[[PENDENTE]]'}`; }).filter(Boolean);
    if (linhas.length) out += `\n## ${s.t}\n` + linhas.join('\n') + '\n';
  });
  if (f.tipo === 'qualificacao') out += `\nClassificação: ${App.classificar(r).label}\n`;
  return out;
};

App.classificar = function (r) {
  const idx = ['C1', 'C2', 'C3', 'C4'].map(k => { const q = REF.formularios[0].secoes[4].qs.find(x => x.c === k); return q.opts.indexOf(r[k]); }).filter(i => i >= 0);
  if (!idx.length) return { k: '', label: '—' };
  if (r.C2 === 'Quer de graça') return { k: 'frio', label: '🔴 Frio — nutrir com conteúdo, follow-up em 30 dias' };
  const m = idx.reduce((a, b) => a + b, 0) / idx.length;
  if (m < .75) return { k: 'quente', label: '🟢 Quente — proposta em 24 h' };
  if (m < 1.5) return { k: 'morno', label: '🟡 Morno — proposta + plano assinatura' };
  return { k: 'frio', label: '🔴 Frio — nutrir com conteúdo, follow-up em 30 dias' };
};

App.formPreencher = function (tipo, f, clienteId) {
  const A = App, db = A.db, def = A.formDef(tipo), novo = !f;
  f = f || { id: A.uid(), tipo, clienteId: clienteId || '', data: A.today(), respostas: {} };
  const r = f.respostas;
  const campo = q => {
    const v = r[q.c], nm = `name="${q.c}"`;
    if (q.type === 'area') return `<textarea ${nm}>${A.esc(v || '')}</textarea>`;
    if (q.type === 'date') return `<input type="date" ${nm} value="${A.esc(v || '')}">`;
    if (q.type === 'radio') return `<div class="checks">${q.opts.map(o => `<label><input type="radio" ${nm} value="${A.esc(o)}" ${v === o ? 'checked' : ''}> ${A.esc(o)}</label>`).join('')}</div>`;
    if (q.type === 'check') return `<div class="checks">${q.opts.map(o => `<label><input type="checkbox" data-multi="1" ${nm} value="${A.esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}> ${A.esc(o)}</label>`).join('')}</div>`;
    if (q.type === 'scale') { const r = []; for (let i = q.min ?? 0; i <= (q.max ?? 10); i++) r.push(String(i)); return `<div class="checks">${r.map(o => `<label><input type="radio" ${nm} value="${o}" ${String(v) === o ? 'checked' : ''}> ${o}</label>`).join('')}</div>`; }
    return `<input ${nm} value="${A.esc(v || '')}">`;
  };
  A.modal({
    title: def.icon + ' ' + def.nome, wide: true,
    body: `<p class="muted" style="margin-top:0">${A.esc(def.desc)} <i>Usaremos os dados apenas para criar o projeto (LGPD).</i></p>
      <div class="form-grid"><div class="field"><label>Cliente</label><select id="fcli">${A.clienteOpts(f.clienteId, '— novo / sem cliente —')}</select></div>
      <div class="field"><label>Data</label><input type="date" id="fdt" value="${f.data}"></div></div>
      <div id="fq">${def.secoes.map(s => `<div class="section-title">${A.esc(s.t)}</div>${s.qs.map(q => `<div class="q"><span class="qtxt"><span class="qcode">${q.c}</span>${A.esc(q.t)}${q.req ? ' <span style="color:var(--coral)">*</span>' : ''}</span>${campo(q)}${q.hint ? `<div class="muted" style="font-size:12px;margin-top:4px">💡 ${A.esc(q.hint)}</div>` : ''}</div>`).join('')}`).join('')}</div>
      ${tipo === 'qualificacao' ? '<div class="alert info" id="cls"></div>' : ''}`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir estas respostas?', () => { db.formularios = db.formularios.filter(x => x.id !== f.id); A.save(); A.refresh(); }) }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar respostas', cls: 'pri', onClick: el => {
      const d = A.formData(el.querySelector('#fq'));
      const falta = def.secoes.flatMap(s => s.qs).filter(q => q.req && (!d[q.c] || (Array.isArray(d[q.c]) && !d[q.c].length)));
      if (falta.length) { A.toast('Falta responder: ' + falta.map(q => q.c).join(', ')); return false; }
      f.respostas = d; f.data = el.querySelector('#fdt').value; f.clienteId = el.querySelector('#fcli').value;
      if (!f.clienteId) {
        const nome = (tipo !== 'manut_entrada' && (d.P01 || d.S01 || d.M01)) || '';
        if (nome) { const c = { id: A.uid(), nome: '', empresa: nome.split(' e ')[0], nicho: '', whatsapp: d.P04 || d.S03 || '', email: d.S04 || '', instagram: d.P05 || '', cidade: d.P03 || '', etapa: 'lead', classif: 'morno', origem: '', proximo: tipo === 'previa' ? 'Gerar e enviar a prévia' : '', retorno: A.addDays(A.today(), 2), obs: '', historico: [{ data: A.today(), txt: 'Preencheu o formulário: ' + def.nome }], criado: A.today() }; db.clientes.push(c); f.clienteId = c.id; A.toast('Cliente "' + c.empresa + '" criado'); }
      }
      if (tipo === 'qualificacao' && f.clienteId) { const k = A.classificar(d).k; const c = A.cliente(f.clienteId); if (k && c) c.classif = k; }
      if (novo) db.formularios.push(f);
      A.save(); A.toast('Respostas salvas'); A.refresh();
    } }],
    onMount: el => {
      const cls = el.querySelector('#cls');
      if (cls) { const upd = () => cls.textContent = 'Classificação: ' + A.classificar(A.formData(el.querySelector('#fq'))).label; el.querySelector('#fq').addEventListener('change', upd); upd(); }
    }
  });
};

App.formVer = function (f) {
  const A = App, def = A.formDef(f.tipo), txt = A.formTexto(f, true);
  const prompt = `Você é da equipe de produção da PROCTYPE. Use as respostas abaixo do formulário "${def.nome}" para criar o projeto do cliente.\nSe faltar alguma informação, marque [[PENDENTE: …]] no texto em vez de inventar.\n\n<<RESPOSTAS DO FORMULÁRIO>>\n${txt}<</RESPOSTAS DO FORMULÁRIO>>\n\n(cole em seguida o Bloco Base de Qualidade)`;
  A.modal({ title: def.nome + ' · ' + A.clienteNome(f.clienteId), wide: true,
    body: `${A.tabs([['txt', 'Respostas'], ['prompt', 'Prompt para a IA']], 'txt')}<textarea id="out" style="min-height:420px;font-family:var(--f-mono);font-size:12.5px">${A.esc(txt)}</textarea>`,
    left: [{ label: 'Editar', onClick: () => A.formPreencher(f.tipo, f) }],
    buttons: [{ label: 'Imprimir / PDF', onClick: () => { A.formPDF(f); return false; } }, { label: 'Copiar', cls: 'pri', onClick: el => { A.copy(el.querySelector('#out').value); return false; } }],
    onMount: el => A.bindTabs(el, t => { el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); el.querySelector('#out').value = t === 'txt' ? txt : prompt; }) });
};

App.formPDF = function (f) {
  const A = App, def = A.formDef(f.tipo), r = f.respostas || {};
  const inner = `<div class="kicker">// ${A.esc(def.nome.toLowerCase())}</div><h1>${A.esc(def.nome)} · <em>${A.esc(A.clienteNome(f.clienteId))}</em></h1><div class="sub">Preenchido em ${A.fdate(f.data)}</div>
    ${def.secoes.map(s => `<h2>${A.esc(s.t)}</h2>${s.qs.map(q => { let v = r[q.c]; if (Array.isArray(v)) v = v.join(', '); if (q.type === 'date' && v) v = A.fdate(v); return `<div class="ans"><b>${q.c} · ${A.esc(q.t)}</b><p>${A.esc(v || '—')}</p></div>`; }).join('')}`).join('')}
    ${f.tipo === 'qualificacao' ? `<div class="box">Classificação: ${A.classificar(r).label}</div>` : ''}`;
  A.printDoc(A.docShell(inner, def.nome, def.id === 'qualificacao' || def.id.startsWith('pesquisa') ? 'PESQUISA' : 'BRIEFING'), A.fileSafe(def.nome) + '_' + A.fileSafe(A.clienteNome(f.clienteId)));
};

App.formEnviar = function (def) {
  const A = App;
  const txt = `*${def.nome} — ${A.db.config.empresa}*\n${def.desc}\n_Usaremos seus dados apenas para criar o seu projeto._\n` + def.secoes.map(s => `\n*${s.t}*\n` + s.qs.map(q => `${q.c}${q.req ? '*' : ''}. ${q.t}${q.opts ? ' (' + q.opts.join(' / ') + ')' : ''}\n→ `).join('\n')).join('\n');
  A.modal({ title: 'Enviar perguntas ao cliente', wide: true, body: `<p class="muted" style="margin-top:0">Cole no WhatsApp, e-mail ou use como roteiro para montar no Google Forms / Tally. Quando o cliente responder, preencha aqui no sistema.</p><textarea id="t" style="min-height:400px;font-family:var(--f-mono);font-size:12.5px">${A.esc(txt)}</textarea>`,
    buttons: [{ label: 'Imprimir em branco', onClick: () => { A.formPDF({ tipo: def.id, clienteId: '', data: A.today(), respostas: {} }); return false; } }, { label: 'Copiar', cls: 'pri', onClick: el => { A.copy(el.querySelector('#t').value); return false; } }] });
};

App.routes.formularios = function (el, params) {
  const A = App, db = A.db;
  el.innerHTML = A.header('// briefings, pesquisas e pedidos', 'Formulários', `<button class="btn" id="colar">⤓ Colar resposta</button>${db.config.endpoint ? '<button class="btn" id="buscar">⟳ Buscar respostas</button>' : ''}<button class="btn pri" id="enviar">📨 Enviar ao cliente</button>`) +
    `<div class="grid g3" id="defs"></div><div class="card" style="margin-top:16px"><h3>Formulários enviados</h3><div class="table-wrap" id="envs"></div></div><div class="card" style="margin-top:16px"><div class="row between" style="margin-bottom:10px"><h3 style="margin:0">Respostas salvas</h3><select id="ff" style="width:auto">${A.opts([['', 'Todos os formulários']].concat(REF.formularios.map(f => [f.id, f.nome])), '')}</select></div><div class="table-wrap" id="saved"></div></div>`;
  el.querySelector('#defs').innerHTML = REF.formularios.map(f => `<div class="card"><div class="row between"><b style="font-size:15px">${f.icon} ${A.esc(f.nome)}</b><span class="pill">${f.secoes.reduce((s, x) => s + x.qs.length, 0)} perguntas</span></div>
    <p class="muted" style="font-size:13px;min-height:40px">${A.esc(f.desc)}</p><div class="row between"><span class="mono muted" style="font-size:11px">${A.esc(f.uso)}</span><div class="row"><button class="btn sm" data-send="${f.id}">Enviar</button><button class="btn sm pri" data-fill="${f.id}">Preencher</button></div></div></div>`).join('');
  el.querySelectorAll('[data-fill]').forEach(b => b.onclick = () => A.formPreencher(b.dataset.fill, null, params.cliente));
  el.querySelectorAll('[data-send]').forEach(b => b.onclick = () => A.formEnviarCliente({ forms: [b.dataset.send], clienteId: params.cliente || '' }));
  el.querySelector('#enviar').onclick = () => A.formEnviarCliente({ clienteId: params.cliente || '' });
  el.querySelector('#colar').onclick = () => A.colarResposta();
  if (el.querySelector('#buscar')) el.querySelector('#buscar').onclick = () => A.buscarRespostas();
  A.envioTabela(el.querySelector('#envs'));
  const drawSaved = () => {
    const ft = el.querySelector('#ff').value;
    const list = db.formularios.filter(f => !ft || f.tipo === ft).sort((a, b) => b.data.localeCompare(a.data));
    el.querySelector('#saved').innerHTML = list.length ? `<table><thead><tr><th>Data</th><th>Formulário</th><th>Cliente</th><th>Respondidas</th><th></th></tr></thead><tbody>${list.map(f => { const def = A.formDef(f.tipo); const tot = def.secoes.reduce((s, x) => s + x.qs.length, 0); const resp = Object.values(f.respostas).filter(v => Array.isArray(v) ? v.length : v).length;
      return `<tr class="click" data-v="${f.id}"><td>${A.fdate(f.data)}</td><td>${def.icon} ${A.esc(def.nome)}${f.origem === 'cliente' ? ' <span class="pill lime">pelo cliente</span>' : ''}</td><td><b>${A.esc(A.clienteNome(f.clienteId))}</b></td><td><span class="pill ${resp >= tot * .7 ? 'ok' : 'warn'}">${resp}/${tot}</span>${f.tipo === 'qualificacao' ? ' ' + A.classificar(f.respostas).label.slice(0, 9) : ''}</td><td class="right"><button class="btn sm" data-e="${f.id}">Editar</button></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Nenhuma resposta salva ainda.</div>';
    el.querySelectorAll('[data-v]').forEach(tr => tr.onclick = e => { const f = db.formularios.find(x => x.id === tr.dataset.v); if (e.target.closest('[data-e]')) A.formPreencher(f.tipo, f); else A.formVer(f); });
  };
  el.querySelector('#ff').onchange = drawSaved;
  drawSaved();
  if (params.cliente) history.replaceState(null, '', '#/formularios');
};
