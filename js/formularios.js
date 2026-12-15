/* Formulários: briefings e qualificação preenchidos dentro do sistema */
App.formDef = id => REF.formularios.find(f => f.id === id);

/* valor de uma resposta em texto (listas, datas, anexos) */
App.formValTexto = function (q, v) {
  if (v == null || v === '') return '';
  if (q.type === 'arquivo') return Array.isArray(v) ? v.map(x => (x && x.url) ? `${x.nome}: ${x.url}` : x).join('\n') : String(v);
  if (Array.isArray(v)) return v.join(', ');
  if (q.type === 'date') return App.fdate(v);
  return String(v);
};
App.formItemTitulo = (q, it, i) => `${q.item} ${i + 1}${it && it[q.titulo] ? ' — ' + it[q.titulo] : ''}`;

App.formTexto = function (f, incluirVazias) {
  const A = App, def = A.formDef(f.tipo), r = f.respostas || {};
  let out = `${def.nome.toUpperCase()} — ${A.clienteNome(f.clienteId)} (${A.fdate(f.data)})\n`;
  const linha = (q, v, pre) => { const t = A.formValTexto(q, v); if (!t && !incluirVazias) return null; return `${pre}[${q.c}] ${q.t}: ${t ? t.replace(/\n/g, '\n' + pre + '   ') : '[[PENDENTE]]'}`; };
  def.secoes.forEach(s => {
    const linhas = [];
    s.qs.forEach(q => {
      if (q.type !== 'grupo') { const l = linha(q, r[q.c], ''); if (l) linhas.push(l); return; }
      const itens = Array.isArray(r[q.c]) ? r[q.c] : [];
      linhas.push(`(${itens.length} ${q.item.toLowerCase()}${itens.length === 1 ? '' : 's'})`);
      itens.forEach((it, i) => { linhas.push(`\n### ${A.formItemTitulo(q, it, i)}`); q.qs.forEach(sq => { const l = linha(sq, it[sq.c], '  '); if (l) linhas.push(l); }); });
    });
    if (linhas.length) out += `\n## ${s.t}\n` + linhas.join('\n') + '\n';
  });
  if (f.tipo === 'qualificacao') out += `\nClassificação: ${App.classificar(r).label}\n`;
  return out;
};

/* HTML organizado (usado no PDF e na visualização dentro do sistema) */
App.linkSeguro = u => /^https?:\/\//i.test(u) ? App.esc(u) : '#';

App.formHTML = function (f) {
  const A = App, def = A.formDef(f.tipo), r = f.respostas || {};
  const fotos = v => { if (!v) return ''; if (!Array.isArray(v)) return `<p>${A.esc(v)}</p>`;
    return `<div class="fotos">${v.map(x => x && x.id ? `<a href="${App.linkSeguro(x.url)}" target="_blank" title="${A.esc(x.nome)}"><img src="https://drive.google.com/thumbnail?id=${encodeURIComponent(x.id)}&sz=w400" alt="${A.esc(x.nome)}" onerror="this.remove()"><span>${A.esc(x.nome)}</span></a>` : `<a href="${App.linkSeguro(x.url || x)}" target="_blank"><span>🔗 ${A.esc(x.url || x)}</span></a>`).join('')}</div>`; };
  const resp = (q, v) => q.type === 'arquivo' ? fotos(v) : `<p>${A.esc(A.formValTexto(q, v) || '—')}</p>`;
  const ans = (q, v, cod) => (v == null || v === '' || (Array.isArray(v) && !v.length)) && q.type !== 'arquivo' ? '' : (q.type === 'arquivo' && (!v || !v.length) ? '' : `<div class="ans"><b>${A.esc(cod || q.c)} · ${A.esc(q.t)}</b>${resp(q, v)}</div>`);
  const icone = q => q.item === 'Vídeo' ? '🎬' : '▣';
  return `<div class="kicker">// ${A.esc(def.nome.toLowerCase())}</div><h1>${A.esc(def.nome)} · <em>${A.esc(A.clienteNome(f.clienteId))}</em></h1><div class="sub">Preenchido em ${A.fdate(f.data)}${f.origem === 'cliente' ? ' · respondido pelo cliente' : ''}</div>
    ${def.secoes.map(s => { const corpo = s.qs.map(q => {
      if (q.type !== 'grupo') return ans(q, r[q.c]);
      const itens = Array.isArray(r[q.c]) ? r[q.c] : [];
      return `<div class="gresumo">${itens.map((it, i) => `<span>${icone(q)} ${A.esc(A.formItemTitulo(q, it, i))}</span>`).join('')}</div>` +
        itens.map((it, i) => `<div class="gcard keep"><div class="gcard-h"><span class="n">${icone(q)} ${A.esc(q.item)} ${i + 1}</span><span class="t">${A.esc(it[q.titulo] || '')}</span></div>${q.qs.filter(sq => sq.c !== q.titulo).map(sq => ans(sq, it[sq.c])).join('') || '<p class="sub">Sem detalhes.</p>'}</div>`).join('');
    }).join(''); return corpo.trim() ? `<h2>${A.esc(s.t)}</h2>${corpo}` : ''; }).join('')}
    ${f.tipo === 'qualificacao' ? `<div class="box">Classificação: ${A.classificar(r).label}</div>` : ''}`;
};

App.formSelo = def => def.id === 'qualificacao' || def.id.startsWith('pesquisa') ? 'PESQUISA' : /video/.test(def.id) ? 'VÍDEO' : 'BRIEFING';
/* baixa as respostas como arquivo PDF (papel timbrado), sem passar pela impressão */
App.formBaixarPDF = async function (f) {
  const A = App, def = A.formDef(f.tipo);
  const nome = `${A.fileSafe(def.nome)}_${A.fileSafe(A.clienteNome(f.clienteId))}_${A.fileSafe(A.fdate(f.data))}.pdf`;
  A.toast('⏳ Gerando o PDF…');
  try {
    const blob = await A.pdfBlob(A.formHTML(f), A.formSelo(def));
    A.download(nome, blob, 'application/pdf');
    A.toast('PDF baixado ✓');
  } catch (e) {
    A.toast('Sem internet para gerar o arquivo: use Salvar como PDF na impressão');
    A.formPDF(f);
  }
};

App.formPDF = function (f) {
  const A = App, def = A.formDef(f.tipo);
  A.printDoc(A.docShell(A.formHTML(f), def.nome, A.formSelo(def)), A.fileSafe(def.nome) + '_' + A.fileSafe(A.clienteNome(f.clienteId)));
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
  let cur = JSON.parse(JSON.stringify(f.respostas || {}));
  const todas = def.secoes.flatMap(s => s.qs);
  const campo = (q, v, nome) => {
    const nm = `name="${nome}"`;
    if (q.type === 'area') return `<textarea ${nm}>${A.esc(v || '')}</textarea>`;
    if (q.type === 'date') return `<input type="date" ${nm} value="${A.esc(v || '')}">`;
    if (q.type === 'radio') return `<div class="checks">${q.opts.map(o => `<label><input type="radio" ${nm} value="${A.esc(o)}" ${v === o ? 'checked' : ''}> ${A.esc(o)}</label>`).join('')}</div>`;
    if (q.type === 'check') return `<div class="checks">${q.opts.map(o => `<label><input type="checkbox" data-multi="1" ${nm} value="${A.esc(o)}" ${(v || []).includes(o) ? 'checked' : ''}> ${A.esc(o)}</label>`).join('')}</div>`;
    if (q.type === 'scale') { const r = []; for (let i = q.min ?? 0; i <= (q.max ?? 10); i++) r.push(String(i)); return `<div class="checks">${r.map(o => `<label><input type="radio" ${nm} value="${o}" ${String(v) === o ? 'checked' : ''}> ${o}</label>`).join('')}</div>`; }
    if (q.type === 'arquivo') { const l = Array.isArray(v) ? v : (v ? [v] : []);
      return `${l.some(x => x && x.id) ? `<div class="fotos-mini">${l.filter(x => x && x.id).map(x => `<a href="${App.linkSeguro(x.url)}" target="_blank" title="${A.esc(x.nome)}"><img src="https://drive.google.com/thumbnail?id=${encodeURIComponent(x.id)}&sz=w200" alt="" onerror="this.style.display='none'"><span>${A.esc(x.nome)}</span></a>`).join('')}</div>` : ''}
        <textarea ${nm} placeholder="Links das fotos/arquivos (um por linha)" style="min-height:52px">${A.esc(l.map(x => x && x.url ? x.url : x).join('\n'))}</textarea>`; }
    return `<input ${nm} value="${A.esc(v || '')}">`;
  };
  const pergunta = (q, v, nome) => `<div class="q"><span class="qtxt"><span class="qcode">${q.c}</span>${A.esc(q.t)}${q.req ? ' <span style="color:var(--coral)">*</span>' : ''}</span>${campo(q, v, nome)}${q.hint ? `<div class="muted" style="font-size:12px;margin-top:4px">💡 ${A.esc(q.hint)}</div>` : ''}</div>`;
  const grupo = q => { const itens = (cur[q.c] && cur[q.c].length) ? cur[q.c] : [{}]; const ic = q.item === 'Vídeo' ? '🎬' : '▣';
    return `<div class="gbox">${itens.map((it, i) => `<div class="gitem-s"><div class="row between"><b class="gn-s">${ic} ${A.esc(q.item)} ${i + 1}${it[q.titulo] ? ' — ' + A.esc(it[q.titulo]) : ''}</b>${itens.length > 1 ? `<button type="button" class="btn sm danger" data-rmg="${q.c}:${i}">Remover</button>` : ''}</div>
      ${q.qs.map(s => pergunta(s, it[s.c], `${q.c}__${i}__${s.c}`)).join('')}</div>`).join('')}
      <button type="button" class="btn sm" data-addg="${q.c}">+ Adicionar outro ${A.esc(q.item.toLowerCase())}</button></div>`; };
  const corpo = () => def.secoes.map(s => `<div class="section-title">${A.esc(s.t)}</div>${s.qs.map(q => q.type === 'grupo' ? grupo(q) : pergunta(q, cur[q.c], q.c)).join('')}`).join('');
  const conv = (q, v, antigo) => q.type !== 'arquivo' ? v : String(v || '').split('\n').map(s => s.trim()).filter(Boolean).map(u => (Array.isArray(antigo) ? antigo : []).find(x => x && x.url === u) || { nome: decodeURIComponent(u.split('/').filter(Boolean).pop() || 'link').slice(0, 50), url: u });
  const ler = box => {
    const d = A.formData(box), o = {};
    Object.entries(d).forEach(([k, v]) => {
      const m = /^([A-Z0-9]+)__(\d+)__([A-Z0-9]+)$/.exec(k);
      if (!m) { const q = todas.find(x => x.c === k); o[k] = q ? conv(q, v, cur[k]) : v; return; }
      const g = todas.find(x => x.c === m[1]), sq = g && g.qs.find(x => x.c === m[3]); if (!sq) return;
      const arr = o[m[1]] = o[m[1]] || []; const it = arr[+m[2]] = arr[+m[2]] || {};
      it[m[3]] = conv(sq, v, ((cur[m[1]] || [])[+m[2]] || {})[m[3]]);
    });
    Object.keys(o).forEach(k => { if (Array.isArray(o[k]) && todas.find(x => x.c === k && x.type === 'grupo')) o[k] = o[k].filter(Boolean); });
    return o;
  };
  const vazio = v => v == null || v === '' || (Array.isArray(v) && !v.length);
  A.modal({
    title: def.icon + ' ' + def.nome, wide: true,
    body: `<p class="muted" style="margin-top:0">${A.esc(def.desc)} <i>Usaremos os dados apenas para criar o projeto (LGPD).</i></p>
      <div class="form-grid"><div class="field"><label>Cliente</label><select id="fcli">${A.clienteOpts(f.clienteId, '— novo / sem cliente —')}</select></div>
      <div class="field"><label>Data</label><input type="date" id="fdt" value="${f.data}"></div></div>
      <div id="fq">${corpo()}</div>
      ${tipo === 'qualificacao' ? '<div class="alert info" id="cls"></div>' : ''}`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir estas respostas?', () => { db.formularios = db.formularios.filter(x => x.id !== f.id); A.save(); A.refresh(); }) }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar respostas', cls: 'pri', onClick: el => {
      const d = ler(el.querySelector('#fq'));
      const falta = [];
      todas.forEach(q => { if (q.type === 'grupo') (d[q.c] || [{}]).forEach((it, i) => q.qs.forEach(s => { if (s.req && vazio(it[s.c])) falta.push(`${q.item} ${i + 1}: ${s.c}`); })); else if (q.req && vazio(d[q.c])) falta.push(q.c); });
      if (falta.length) { A.toast('Falta responder: ' + falta.join(', ')); return false; }
      f.respostas = d; f.data = el.querySelector('#fdt').value; f.clienteId = el.querySelector('#fcli').value;
      if (!f.clienteId) {
        const nome = (tipo !== 'manut_entrada' && (d.P01 || d.S01 || d.M01)) || '';
        if (nome) { const c = { id: A.uid(), nome: '', empresa: nome.split(' e ')[0], nicho: '', whatsapp: d.P04 || d.S03 || '', email: d.S04 || '', instagram: d.P05 || '', cidade: d.P03 || '', etapa: 'lead', classif: 'morno', origem: '', proximo: tipo === 'previa' ? 'Gerar e enviar a prévia' : '', retorno: A.addDays(A.today(), 2), obs: '', historico: [{ data: A.today(), txt: 'Preencheu o formulário: ' + def.nome }], ultimo_contato_em: A.today(), criado: A.today() }; db.clientes.push(c); f.clienteId = c.id; A.toast('Cliente "' + c.empresa + '" criado'); }
      }
      if (tipo === 'qualificacao' && f.clienteId) { const k = A.classificar(d).k; const c = A.cliente(f.clienteId); if (k && c) c.classif = k; }
      if (novo) db.formularios.push(f);
      A.save(); A.toast('Respostas salvas'); A.refresh();
    } }],
    onMount: el => {
      const fq = el.querySelector('#fq');
      const redesenha = () => { fq.innerHTML = corpo(); };
      fq.addEventListener('click', e => {
        const add = e.target.closest('[data-addg]'), rm = e.target.closest('[data-rmg]');
        if (add) { cur = ler(fq); const g = add.dataset.addg; cur[g] = (cur[g] && cur[g].length ? cur[g] : [{}]).concat([{}]); redesenha(); const its = fq.querySelectorAll('.gitem-s'); its[its.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        if (rm) { cur = ler(fq); const [g, i] = rm.dataset.rmg.split(':'); cur[g].splice(+i, 1); redesenha(); }
      });
      const cls = el.querySelector('#cls');
      if (cls) { const upd = () => cls.textContent = 'Classificação: ' + A.classificar(A.formData(fq)).label; fq.addEventListener('change', upd); upd(); }
    }
  });
};

App.formVer = function (f) {
  const A = App, def = A.formDef(f.tipo), txt = A.formTexto(f, false);
  const prompt = `Você é da equipe de produção da PROCTYPE. Use as respostas abaixo do formulário "${def.nome}" para criar o projeto do cliente.\nSe houver mais de um vídeo/item, trate cada bloco separadamente, na ordem.\nSe faltar alguma informação, marque [[PENDENTE: …]] no texto em vez de inventar.\n\n<<RESPOSTAS DO FORMULÁRIO>>\n${A.formTexto(f, true)}<</RESPOSTAS DO FORMULÁRIO>>\n\n(cole em seguida o Bloco Base de Qualidade)`;
  A.modal({ title: def.nome + ' · ' + A.clienteNome(f.clienteId), wide: true,
    body: `${A.tabs([['ver', 'Visualizar'], ['txt', 'Texto'], ['prompt', 'Prompt para a IA']], 'ver')}
      <div class="doc-preview" id="vis"><div class="tb-body">${A.formHTML(f)}</div></div>
      <textarea id="out" style="min-height:420px;font-family:var(--f-mono);font-size:12.5px;display:none">${A.esc(txt)}</textarea>`,
    left: [{ label: 'Editar', onClick: () => A.formPreencher(f.tipo, f) }],
    buttons: [{ label: 'Imprimir', onClick: () => { A.formPDF(f); return false; } }, { label: '⬇ Baixar PDF', onClick: () => { A.formBaixarPDF(f); return false; } },{ label: 'Copiar texto', cls: 'pri', onClick: el => { A.copy(el.querySelector('#out').style.display === 'none' ? txt : el.querySelector('#out').value); return false; } }],
    onMount: el => A.bindTabs(el, t => { el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); el.querySelector('#vis').style.display = t === 'ver' ? '' : 'none'; const o = el.querySelector('#out'); o.style.display = t === 'ver' ? 'none' : ''; o.value = t === 'prompt' ? prompt : txt; }) });
};



App.formEnviar = function (def) {
  const A = App;
  const txt = `*${def.nome} — ${A.db.config.empresa}*\n${def.desc}\n_Usaremos seus dados apenas para criar o seu projeto._\n` + def.secoes.map(s => `\n*${s.t}*\n` + s.qs.map(function linha(q) { return q.type === 'grupo' ? `🎬 *${q.item} 1* (repita este bloco para cada ${q.item.toLowerCase()})\n` + q.qs.map(linha).join('\n') : `${q.c}${q.req ? '*' : ''}. ${q.t}${q.opts ? ' (' + q.opts.join(' / ') + ')' : ''}${q.type === 'arquivo' ? ' 📎 (mande as fotos aqui na conversa)' : ''}\n→ `; }).join('\n')).join('\n');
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
      return `<tr class="click" data-v="${f.id}"><td>${A.fdate(f.data)}</td><td>${def.icon} ${A.esc(def.nome)}${f.origem === 'cliente' ? ' <span class="pill lime">pelo cliente</span>' : ''}</td><td><b>${A.esc(A.clienteNome(f.clienteId))}</b></td><td><span class="pill ${resp >= tot * .7 ? 'ok' : 'warn'}">${resp}/${tot}</span>${f.tipo === 'qualificacao' ? ' ' + A.classificar(f.respostas).label.slice(0, 9) : ''}</td><td class="right"><div class="row" style="flex-wrap:nowrap;justify-content:flex-end"><button class="btn sm" data-pdf="${f.id}" title="Baixar as respostas em PDF">⬇ PDF</button><button class="btn sm" data-e="${f.id}">Editar</button></div></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Nenhuma resposta salva ainda.</div>';
    el.querySelectorAll('[data-v]').forEach(tr => tr.onclick = e => { const f = db.formularios.find(x => x.id === tr.dataset.v); if (e.target.closest('[data-pdf]')) A.formBaixarPDF(f); else if (e.target.closest('[data-e]')) A.formPreencher(f.tipo, f); else A.formVer(f); });
  };
  el.querySelector('#ff').onchange = drawSaved;
  drawSaved();
  if (params.cliente) history.replaceState(null, '', '#/formularios');
};
