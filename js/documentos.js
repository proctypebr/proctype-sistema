/* Documentos: contratos, termos, recibos e mensagens prontas (modelos do vault), preenchidos com os dados do sistema */
App.docContexto = function (s) {
  const A = App, db = A.db, cfg = db.config;
  const cli = A.cliente(s.clienteId), orc = s.orcId ? A.byId('orcamentos', s.orcId) : null, proj = s.projId ? A.byId('projetos', s.projId) : null;
  const lanc = s.lancId ? A.byId('lancamentos', s.lancId) : null;
  const x = { cfg, cli, orc, proj, lanc, cliNome: cli ? (cli.empresa || cli.nome) : '' };
  const cat = i => db.catalogo.find(c => c.id === i.ref) || {};
  if (orc) {
    const t = A.totalOrc(orc), unicos = orc.itens.filter(i => !i.mensal);
    const lista = unicos.map(i => (i.qtd > 1 ? i.qtd + '× ' : '') + i.desc).join('; ');
    x.objeto = orc.titulo + (lista && lista !== orc.titulo ? ' (' + lista + ')' : '');
    x.prazo = orc.prazo; x.rodadas = orc.rodadas; x.total = t.total; x.temMensal = t.mensal > 0;
    x.parcelas = A.parcelasPorCondicao(orc.condicao || '50/50', t.total).map(p => [p[0], p[1]]);
    x.condicaoTxt = (A.condicoes.find(c => c[0] === orc.condicao) || A.condicoes[0])[1];
    const vids = orc.itens.filter(i => cat(i).cat === 'Vídeos' && !/locu|formato/i.test(i.ref || ''));
    x.qtdVideos = vids.reduce((s2, i) => { const m = /pack(\d+)/.exec(i.ref || ''); return s2 + (m ? +m[1] : 1) * A.num(i.qtd); }, 0) || '';
    x.duracao = vids.some(i => i.ref === 'video60') ? '60' : vids.some(i => i.ref === 'video30') ? '30' : vids.length ? '15' : '';
    x.pack = vids.some(i => /pack/.test(i.ref || ''));
    const m = orc.itens.find(i => i.mensal); if (m) { x.plano = m.desc; x.mensal = A.num(m.qtd) * A.num(m.unit); x.planoRef = m.ref; }
  }
  const rec = db.recorrentes.find(r => r.clienteId === s.clienteId && r.ativo);
  if (rec) { x.plano = x.plano || rec.plano; x.mensal = x.mensal || rec.valor; x.dia = rec.dia; x.inicio = rec.inicio; }
  if (x.plano) {
    const p = db.catalogo.find(c => c.id === x.planoRef) || db.catalogo.find(c => c.tipo === 'mensal' && c.nome.replace(' ⭐', '').toLowerCase().startsWith(String(x.plano).toLowerCase().split(' (')[0]));
    if (p) x.planoInclui = p.inclui;
    x.assinatura = /assinatura/i.test(x.plano);
    x.fidelidade = x.assinatura ? 12 : /premium/i.test(x.plano) ? 6 : 3;
  }
  x.inicio = x.inicio || A.today(); x.dia = x.dia || 10;
  x.url = proj && proj.links && proj.links.producao || '';
  x.horaTecnica = (db.catalogo.find(c => c.id === 'hora_tecnica') || { preco: 60 }).preco;
  return x;
};

App.docHelpers = function (x) {
  const A = App, c = x.cfg, cli = x.cli || {};
  const h = {
    esc: A.esc, money: A.money, extenso: A.extenso, fdate: A.fdate, today: A.today, addDays: A.addDays,
    v: (val, ph) => (val !== undefined && val !== null && String(val).trim() !== '') ? A.esc(val) : `<mark class="ph">[${A.esc(ph)}]</mark>`,
    localData: d => { const dt = A.parse(d || A.today()); return `<p style="margin-top:6mm">${h.v(c.cidadeRecibo, 'Cidade – UF')}, ${dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>`; },
    partes: () => `<table class="dados">
      <tr><td class="k">Contratante</td><td><b>${h.v(cli.empresa || cli.nome, 'nome / razão social')}</b>, CPF/CNPJ nº ${h.v(cli.documento, 'documento')}, com endereço em ${h.v(cli.endereco, 'endereço completo')}${cli.empresa && cli.nome ? ', neste ato representado(a) por ' + h.esc(cli.nome) : ''}, e-mail ${h.v(cli.email, 'e-mail')}, telefone ${h.v(cli.whatsapp, 'telefone')}.</td></tr>
      <tr><td class="k">Contratado</td><td><b>${h.v(c.responsavelRecibo, 'nome completo do sócio')}</b>, brasileiro(a), ${h.v(c.estadoCivil, 'estado civil')}, inscrito(a) no CPF sob nº ${h.v(c.cpfRecibo, 'CPF')}, residente em ${h.v(c.enderecoContratado, 'endereço, cidade – UF')}, que atua sob o nome comercial <b>PROCTYPE</b>, e-mail ${h.esc(c.email)}, telefone ${h.esc(c.whatsapp)}.</td></tr></table>`,
    assinaturas: () => `<div class="sign"><div>${h.v(cli.nome || cli.empresa, 'Contratante')}<small>CONTRATANTE</small></div><div>${h.v(c.responsavelRecibo, 'Contratado')}<small>CONTRATADO (PROCTYPE)</small></div></div>`,
    anexo: () => { const o = x.orc; if (!o) return ''; const t = A.totalOrc(o);
      return `<table class="itens"><thead><tr><th>Item</th><th class="n">Qtd</th><th class="n">Unit.</th><th class="n">Total</th></tr></thead><tbody>${o.itens.map(i => `<tr><td>${A.esc(i.desc)}${i.mensal ? ' (mensal)' : ''}</td><td class="n">${i.qtd}</td><td class="n">${A.money(i.unit)}</td><td class="n">${A.money(i.qtd * i.unit)}${i.mensal ? '/mês' : ''}</td></tr>`).join('')}</tbody></table>
      <div class="tot"><div class="grand"><span>TOTAL</span><span>${A.money(t.total)}</span></div></div>
      <p style="margin-top:3mm"><b>Inclui:</b></p><ul>${A.orcIncluso(o).map(i => `<li>${A.esc(i)}</li>`).join('')}</ul>
      ${o.naoInclui ? `<p><b>Não inclui:</b></p><ul>${o.naoInclui.split('\n').filter(Boolean).map(i => `<li>${A.esc(i)}</li>`).join('')}</ul>` : ''}`; }
  };
  return h;
};

App.docSugerirContrato = function (o) {
  const cats = o.itens.filter(i => !i.mensal).map(i => (App.db.catalogo.find(c => c.id === i.ref) || {}).cat);
  if (!cats.length) return 'contrato_mensal';
  if (cats.every(c => c === 'Vídeos')) return 'contrato_videos';
  return 'contrato_site';
};

App.docEditor = function (sel, salvo) {
  const A = App, db = A.db;
  sel = Object.assign({ tipo: 'contrato_site', clienteId: '', orcId: '', projId: '', lancId: '' }, sel || {});
  if (salvo) Object.assign(sel, { tipo: salvo.tipo, clienteId: salvo.clienteId, orcId: salvo.orcId, projId: salvo.projId, lancId: salvo.lancId });
  const docs = REF.documentos;
  const m = A.modal({
    title: salvo ? 'Documento ' + salvo.numero : 'Gerar documento', wide: true,
    body: `<div class="form-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      <div class="field"><label>Modelo</label><select id="dtipo">${A.opts(docs.map(d => [d.id, d.nome]), sel.tipo)}</select></div>
      <div class="field"><label>Cliente</label><select id="dcli">${A.clienteOpts(sel.clienteId, '— escolha —')}</select></div>
      <div class="field"><label>Orçamento</label><select id="dorc"></select></div>
      <div class="field"><label>Serviço / Recibo</label><select id="dproj"></select></div></div>
      <div class="row between" style="margin:10px 0"><span class="muted" style="font-size:12px" id="dinfo"></span><button class="btn sm" id="dger">↻ Preencher de novo com os dados</button></div>
      <div class="doc-preview"><div class="tb-body" id="dprev" contenteditable="true" spellcheck="false"></div></div>
      <p class="muted" style="font-size:12px;margin-bottom:0">✏️ Clique no texto para editar. Campos em <mark class="ph">[amarelo]</mark> não foram encontrados no sistema: complete antes de imprimir. ⚠️ Modelo de referência, não é consultoria jurídica.</p>`,
    left: salvo ? [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este documento salvo?', () => { db.documentos = db.documentos.filter(d => d.id !== salvo.id); A.save(); A.refresh(); }) }] : [],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', onClick: el => { salvar(el); A.toast('Documento salvo'); A.refresh(); } }, { label: 'Imprimir / PDF', cls: 'pri', onClick: el => { const d = salvar(el); imprimir(d); return false; } }]
  });
  const el = m.el, $ = s => el.querySelector(s);
  let atual = salvo;
  function fillSelects() {
    const cid = $('#dcli').value;
    $('#dorc').innerHTML = A.opts(db.orcamentos.filter(o => !cid || o.clienteId === cid).map(o => [o.id, o.numero + ' · ' + o.titulo]), sel.orcId, '— nenhum —');
    const tipo = $('#dtipo').value;
    $('#dproj').innerHTML = tipo === 'recibo'
      ? A.opts(db.lancamentos.filter(l => l.tipo === 'entrada' && (!cid || l.clienteId === cid)).sort((a, b) => b.data.localeCompare(a.data)).map(l => [l.id, (l.recibo || '') + ' · ' + A.fdateShort(l.data) + ' · ' + A.money(l.valor)]), sel.lancId, '— lançamento —')
      : A.opts(db.projetos.filter(p => !cid || p.clienteId === cid).map(p => [p.id, '#' + p.numero + ' ' + p.titulo]), sel.projId, '— nenhum —');
  }
  function gerar() {
    const tipo = $('#dtipo').value, def = docs.find(d => d.id === tipo);
    const s = { clienteId: $('#dcli').value, orcId: $('#dorc').value, projId: tipo === 'recibo' ? '' : $('#dproj').value, lancId: tipo === 'recibo' ? $('#dproj').value : '' };
    if (!s.orcId && s.projId) { const p = A.byId('projetos', s.projId); if (p && p.orcamentoId) s.orcId = p.orcamentoId; }
    if (tipo === 'recibo' && s.lancId) { const l = A.byId('lancamentos', s.lancId); if (l && !s.clienteId) s.clienteId = l.clienteId; }
    const x = A.docContexto(s);
    $('#dprev').innerHTML = def.gerar(x, A.docHelpers(x));
    $('#dinfo').textContent = def.desc;
    cont();
  }
  function cont() { const n = $('#dprev').querySelectorAll('mark.ph').length; $('#dinfo').innerHTML = (docs.find(d => d.id === $('#dtipo').value) || {}).desc + (n ? ` · <b style="color:var(--amber)">${n} campo(s) a completar</b>` : ' · <b style="color:var(--green)">tudo preenchido ✓</b>'); }
  function salvar() {
    const tipo = $('#dtipo').value, def = docs.find(d => d.id === tipo);
    const d = atual || { id: A.uid(), numero: 'DOC-' + new Date().getFullYear() + '-' + String(db.config.numDoc = (db.config.numDoc || 0) + 1).padStart(3, '0') };
    Object.assign(d, { tipo, clienteId: $('#dcli').value, orcId: $('#dorc').value, projId: tipo === 'recibo' ? '' : $('#dproj').value, lancId: tipo === 'recibo' ? $('#dproj').value : '', titulo: def.nome, data: A.today(), html: $('#dprev').innerHTML });
    db.documentos = db.documentos || [];
    if (!db.documentos.includes(d)) db.documentos.push(d);
    if (!atual && d.clienteId) { const c = A.cliente(d.clienteId); if (c) { c.historico = c.historico || []; c.historico.push({ data: A.today(), txt: 'Documento gerado: ' + def.nome + ' (' + d.numero + ')' }); } }
    atual = d; A.save(); return d;
  }
  function imprimir(d) {
    const def = docs.find(x => x.id === d.tipo), n = $('#dprev').querySelectorAll('mark.ph').length;
    const go = () => A.printDoc(A.docShell(d.html.replace(/<mark class="ph">/g, '<mark class="ph p">'), def.nome, def.selo), `${A.fileSafe(def.nome.split(' (')[0])}_${A.fileSafe(A.clienteNome(d.clienteId))}`);
    if (n) A.confirmBox(`Ainda há ${n} campo(s) em amarelo sem preencher. Imprimir mesmo assim?`, go, 'Imprimir'); else go();
  }
  $('#dcli').onchange = () => { sel.orcId = ''; sel.projId = ''; sel.lancId = ''; fillSelects(); gerar(); };
  $('#dtipo').onchange = () => { fillSelects(); gerar(); };
  $('#dorc').onchange = gerar; $('#dproj').onchange = gerar; $('#dger').onclick = gerar;
  $('#dprev').addEventListener('input', cont);
  fillSelects();
  if (salvo) { $('#dprev').innerHTML = salvo.html; cont(); } else gerar();
};

App.msgPreencher = function (txt, cli) {
  const c = App.db.config, rec = cli ? App.db.recorrentes.find(r => r.clienteId === cli.id && r.ativo) : null;
  const vars = { nome: cli && (cli.nome || cli.empresa), pix: c.pixChave, pixtipo: c.pixTipo, titular: c.pixTitular || c.responsavelRecibo, plano: rec && rec.plano, valor: rec && App.money(rec.valor), dia: rec && rec.dia, mes: new Date().toLocaleDateString('pt-BR', { month: 'long' }), segmento: cli && cli.nicho, site: '' };
  return txt.replace(/\{(\w+)\}/g, (m, k) => vars[k] ? vars[k] : '[' + k + ']');
};

App.routes.documentos = function (el, params) {
  const A = App, db = A.db; db.documentos = db.documentos || [];
  let tab = A.ui.docTab || 'modelos';
  el.innerHTML = A.header('// contratos, termos, recibos e mensagens', 'Documentos', `<button class="btn pri" id="novo">+ Gerar documento</button>`) +
    A.tabs([['modelos', 'Modelos'], ['salvos', 'Documentos gerados'], ['msg', 'Mensagens prontas']], tab) + '<div id="dc"></div>';
  A.bindTabs(el, t => { tab = A.ui.docTab = t; el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); draw(); });
  el.querySelector('#novo').onclick = () => A.docEditor();
  const box = el.querySelector('#dc');
  function draw() {
    if (tab === 'modelos') {
      const grupos = [...new Set(REF.documentos.map(d => d.grupo))];
      box.innerHTML = grupos.map(g => `<div class="section-title">${g}</div><div class="grid g3">${REF.documentos.filter(d => d.grupo === g).map(d => `<div class="card"><b>${A.esc(d.nome)}</b><p class="muted" style="font-size:13px;min-height:38px">${A.esc(d.desc)}</p><div class="row between"><span class="pill pur">${d.selo}</span><button class="btn sm pri" data-g="${d.id}">Gerar</button></div></div>`).join('')}</div>`).join('') +
        `<div class="alert info" style="margin-top:16px">Dica: em <b>Orçamentos</b>, o botão <b>Contrato</b> já abre o contrato certo com tudo preenchido. Complete seus dados (CPF, endereço, chave Pix) em <a href="#/config">Configurações</a> e os do cliente (CPF/CNPJ, endereço) no cadastro dele.</div>`;
      box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => A.docEditor({ tipo: b.dataset.g }));
    } else if (tab === 'salvos') {
      const list = db.documentos.slice().sort((a, b) => b.numero.localeCompare(a.numero));
      box.innerHTML = `<div class="card"><div class="table-wrap">${list.length ? `<table><thead><tr><th>Nº</th><th>Documento</th><th>Cliente</th><th>Data</th><th></th></tr></thead><tbody>${list.map(d => `<tr class="click" data-o="${d.id}"><td class="mono">${d.numero}</td><td>${A.esc(d.titulo)}</td><td><b>${A.esc(A.clienteNome(d.clienteId))}</b></td><td>${A.fdate(d.data)}</td><td class="right"><button class="btn sm">Abrir</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum documento gerado ainda.</div>'}</div></div>`;
      box.querySelectorAll('[data-o]').forEach(tr => tr.onclick = () => A.docEditor(null, db.documentos.find(d => d.id === tr.dataset.o)));
    } else {
      box.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="row"><div class="field" style="width:320px"><label>Preencher para o cliente</label><select id="mcli">${A.clienteOpts('', '— nenhum —')}</select></div><span class="muted" style="font-size:12px;max-width:520px">Os campos {nome}, {pix}, {plano}, {valor}… são preenchidos com os dados do cliente e das Configurações. O que faltar aparece entre [colchetes].</span></div></div><div class="grid g2" id="mlist"></div>`;
      const paint = () => { const cli = A.cliente(box.querySelector('#mcli').value);
        box.querySelector('#mlist').innerHTML = REF.mensagens.map(([k, t, txt], i) => `<div class="card"><div class="row between"><b>${t}</b><span class="mono muted">/${k}</span></div><textarea data-m="${i}" style="min-height:120px;margin-top:8px;font-size:13px">${A.esc(A.msgPreencher(txt, cli))}</textarea><div class="row" style="margin-top:8px;justify-content:flex-end"><button class="btn sm" data-c="${i}">Copiar</button>${cli && cli.whatsapp ? `<button class="btn sm pri" data-w="${i}">WhatsApp</button>` : ''}</div></div>`).join('');
        box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => A.copy(box.querySelector(`[data-m="${b.dataset.c}"]`).value));
        box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => window.open(A.waLink(cli.whatsapp, box.querySelector(`[data-m="${b.dataset.w}"]`).value), '_blank')); };
      box.querySelector('#mcli').onchange = paint; paint();
    }
  }
  draw();
};
