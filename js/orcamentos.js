/* Orçamentos: criar, enviar (PDF / WhatsApp) e aprovar → gera serviço, cobranças e recorrência */
App.orcEditor = function (o, preItem) {
  const A = App, db = A.db, c = db.config, novo = !o;
  if (novo) {
    o = { id: A.uid(), numero: 'ORC-' + new Date().getFullYear() + '-' + String(c.numOrc).padStart(3, '0'), clienteId: '', titulo: '', data: A.today(), validade: A.addDays(A.today(), c.validadeDias), status: 'rascunho', itens: [], desconto: 0, condicao: '', prazo: '', situacao: '', objetivo: '', inclui: '', naoInclui: 'Custos de terceiros: domínio (R$ 40/ano no Registro.br, em nome do cliente)\nFotos profissionais, textos extensos e novas funcionalidades fora deste escopo\nAlterações após a aprovação final (orçadas à parte ou cobertas pelo plano mensal)', obs: '', rodadas: 2 };
    if (preItem) o.itens.push(preItem);
  }
  const draft = JSON.parse(JSON.stringify(o));
  const cats = [...new Set(db.catalogo.map(s => s.cat))];

  const m = A.modal({
    title: (novo ? 'Novo orçamento ' : 'Orçamento ') + draft.numero, wide: true,
    body: `<div class="grid g-side">
      <div>
        <div class="form-grid">
          <div class="field"><label>Cliente</label><div class="row" style="flex-wrap:nowrap"><select id="cli">${A.clienteOpts(draft.clienteId, '— escolha —')}</select><button class="btn sm" id="ncli" title="Novo cliente">+</button></div></div>
          <div class="field"><label>Título</label><input id="tit" value="${A.esc(draft.titulo)}" placeholder="Ex.: One-page para a Barbearia X"></div>
          <div class="field"><label>Data</label><input type="date" id="dt" value="${draft.data}"></div>
          <div class="field"><label>Válido até</label><input type="date" id="val" value="${draft.validade}"></div>
        </div>
        <h3 class="lbl-sm" style="margin:18px 0 8px">Itens</h3>
        <div class="row" style="margin-bottom:8px;flex-wrap:nowrap"><select id="addsel"><option value="">+ Adicionar da tabela de preços…</option>${cats.map(ct => `<optgroup label="${ct}">${db.catalogo.filter(s => s.cat === ct && s.ativo !== false).map(s => `<option value="${s.id}">${A.esc(s.nome)} · ${A.money0(s.preco)}${s.tipo === 'mensal' ? '/mês' : ''}</option>`).join('')}</optgroup>`).join('')}</select><button class="btn sm" id="addfree">+ Item livre</button></div>
        <div class="table-wrap"><table class="items"><thead><tr><th>Descrição</th><th class="num">Qtd</th><th class="num">Valor unit.</th><th>Mensal?</th><th class="num">Total</th><th></th></tr></thead><tbody id="its"></tbody></table></div>
        <div class="form-grid" style="margin-top:14px">
          <div class="field"><label>Prazo de entrega</label><input id="prz" value="${A.esc(draft.prazo)}" placeholder="5 dias úteis após receber o material"></div>
          <div class="field"><label>Rodadas de ajustes</label><input type="number" id="rod" value="${draft.rodadas ?? 2}"></div>
          <div class="field full"><label>Situação do cliente (entendemos o seu momento)</label><textarea id="sit" placeholder="Hoje a empresa recebe todos os agendamentos pelo WhatsApp…">${A.esc(draft.situacao || '')}</textarea></div>
          <div class="field"><label>Objetivo do cliente</label><input id="obj" value="${A.esc(draft.objetivo || '')}" placeholder="Ter uma página profissional onde o cliente agenda sozinho"></div>
          <div class="field"><label>Atendido por</label><input id="atd" value="${A.esc(draft.atendente || c.socioB)}"></div>
          <div class="field full"><label>Opções para ampliar (até 3, aparecem no PDF com ☐)</label>
            <div class="row" style="flex-wrap:nowrap"><select id="ampsel"><option value="">+ Adicionar opção…</option>${cats.map(ct => `<optgroup label="${ct}">${db.catalogo.filter(s => s.cat === ct && s.ativo !== false).map(s => `<option value="${s.id}">${A.esc(s.nome)} · ${A.money0(s.preco)}${s.tipo === 'mensal' ? '/mês' : ''}</option>`).join('')}</optgroup>`).join('')}</select><button class="btn sm" id="ampsug">Sugerir</button></div>
            <div class="row" id="amplist" style="margin-top:6px"></div></div>
          <div class="field full"><label>O que está incluso (um por linha — vazio = usa o da tabela)</label><textarea id="inc">${A.esc(draft.inclui)}</textarea></div>
          <div class="field full"><label>O que NÃO está incluso</label><textarea id="ninc">${A.esc(draft.naoInclui)}</textarea></div>
          <div class="field full"><label>Observações</label><textarea id="obs" style="min-height:50px">${A.esc(draft.obs)}</textarea></div>
        </div>
      </div>
      <div><div class="tot-box" id="tot" style="position:sticky;top:0"></div></div>
    </div>`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => { A.confirmBox('Excluir este orçamento?', () => { db.orcamentos = db.orcamentos.filter(x => x.id !== o.id); A.save(); A.refresh(); }); } }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: () => persist() }]
  });
  const el = m.el, $ = s => el.querySelector(s);

  function readHead() {
    draft.clienteId = $('#cli').value; draft.titulo = $('#tit').value; draft.data = $('#dt').value; draft.validade = $('#val').value;
    draft.prazo = $('#prz').value; draft.rodadas = A.fnum($('#rod').value); draft.situacao = $('#sit').value; draft.objetivo = $('#obj').value;
    draft.inclui = $('#inc').value; draft.naoInclui = $('#ninc').value; draft.obs = $('#obs').value; draft.atendente = $('#atd').value;
  }
  function drawAmp() {
    if (!draft.ampliar || !draft.ampManual) draft.ampliar = A.sugerirAmpliar(draft);
    $('#amplist').innerHTML = draft.ampliar.map((id, k) => { const s = db.catalogo.find(x => x.id === id); return s ? `<span class="pill pur">${A.esc(s.nome)} <button class="icon-btn" data-amp="${k}" style="padding:0 2px">✕</button></span>` : ''; }).join('') || '<span class="muted" style="font-size:12px">Nenhuma opção (a seção não aparece no PDF).</span>';
    $('#amplist').querySelectorAll('[data-amp]').forEach(b => b.onclick = () => { draft.ampManual = true; draft.ampliar.splice(+b.dataset.amp, 1); drawAmp(); });
  }
  function persist() {
    readHead();
    if (!draft.clienteId) { A.toast('Escolha o cliente'); return false; }
    if (!draft.itens.length) { A.toast('Adicione pelo menos um item'); return false; }
    if (!draft.titulo) draft.titulo = draft.itens[0].desc;
    const t = A.totalOrc(draft); if (!draft.condicao) draft.condicao = A.sugerirCondicao(draft, t.total);
    if (!draft.prazo) { const s = db.catalogo.find(x => x.id === draft.itens[0].ref); if (s && s.prazo) draft.prazo = s.prazo; }
    Object.assign(o, draft);
    if (novo) { db.orcamentos.push(o); c.numOrc++; const cl = A.cliente(o.clienteId); if (cl && ['lead', 'contato'].includes(cl.etapa)) cl.etapa = 'proposta'; }
    A.save(); A.toast('Orçamento salvo'); A.refresh();
  }
  function drawItems() {
    $('#its').innerHTML = draft.itens.map((i, k) => `<tr data-k="${k}"><td><input class="desc" data-f="desc" value="${A.esc(i.desc)}"></td>
      <td class="num"><input type="number" data-f="qtd" value="${i.qtd}" style="width:60px"></td><td class="num"><input type="number" data-f="unit" value="${i.unit}" style="width:100px"></td>
      <td style="text-align:center"><input type="checkbox" data-f="mensal" ${i.mensal ? 'checked' : ''}></td><td class="num">${A.money(A.num(i.qtd) * A.num(i.unit))}${i.mensal ? '<span class="muted">/mês</span>' : ''}</td>
      <td><button class="icon-btn" data-del="${k}">✕</button></td></tr>`).join('') || `<tr><td colspan="6" class="muted">Nenhum item. Adicione da tabela ou um item livre.</td></tr>`;
    $('#its').querySelectorAll('input').forEach(i => i.onchange = () => { const it = draft.itens[+i.closest('tr').dataset.k]; const f = i.dataset.f; it[f] = f === 'mensal' ? i.checked : f === 'desc' ? i.value : A.fnum(i.value); drawItems(); });
    $('#its').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { draft.itens.splice(+b.dataset.del, 1); drawItems(); });
    drawTot();
  }
  function drawTot() {
    const t = A.totalOrc(draft), sug = A.sugerirCondicao(draft, t.total);
    const cond = draft.condicao || sug;
    const parc = A.parcelasPorCondicao(cond, t.total);
    const custoTotal = draft.itens.filter(i => !i.mensal).reduce((s, i) => { const r = db.catalogo.find(x => x.id === i.ref); return s + (r ? r.custo * A.num(i.qtd) : 0); }, 0);
    const horas = draft.itens.filter(i => !i.mensal).reduce((s, i) => { const r = db.catalogo.find(x => x.id === i.ref); return s + (r ? r.horas * A.num(i.qtd) : 0); }, 0);
    const res = A.resultado(t.total, { horas, custo: custoTotal, taxa: 0, impostos: c.impostos });
    $('#tot').innerHTML = `<div class="lbl-sm">Investimento</div><div class="big-money">${A.money(t.total)}</div>
      ${t.mensal ? `<div class="mono" style="color:var(--soft)">+ ${A.money(t.mensal)}/mês</div>` : ''}
      <div class="res-row" style="margin-top:10px"><span>Subtotal</span><span>${A.money(t.bruto)}</span></div>
      <div class="res-row"><span>Desconto (%)</span><span><input type="number" id="dsc" value="${draft.desconto}" style="width:70px;padding:4px 6px"></span></div>
      <div class="res-row"><span>Pix à vista (−${c.descontoPix}%)</span><span>${A.money(t.total * (1 - c.descontoPix / 100))}</span></div>
      <div class="res-row"><span>Cartão ${c.parcelasCartao}×</span><span>${c.parcelasCartao}× ${A.money(t.total / (1 - c.taxaParcelado / 100) / c.parcelasCartao)}</span></div>
      <div class="field" style="margin-top:12px"><label>Condição de pagamento</label><select id="cond">${A.opts(A.condicoes.map(([k, l]) => [k, l + (k === sug ? ' (sugerido)' : '')]), cond)}</select></div>
      <div style="margin-top:8px">${parc.map(p => `<div class="res-row"><span>${p[0]}</span><span>${A.money(p[1])}</span></div>`).join('')}</div>
      ${horas ? `<div class="alert ${res.lucroHora >= c.valorHora * .9 ? 'ok' : 'warn'}" style="font-size:12px">Estimativa: ${horas.toLocaleString('pt-BR')} h · lucro ${A.money(res.lucro)} · ${A.money(res.lucroHora)}/h</div>` : ''}
      ${draft.desconto > 0 ? `<div class="alert warn" style="font-size:12px">Nunca dê desconto sem tirar algo do escopo ou ganhar algo (depoimento, indicação, à vista, 12 meses).</div>` : ''}`;
    $('#dsc').onchange = e => { draft.desconto = A.fnum(e.target.value); drawTot(); };
    $('#cond').onchange = e => { draft.condicao = e.target.value; drawTot(); };
  }
  $('#addsel').onchange = e => {
    const s = db.catalogo.find(x => x.id === e.target.value); if (!s) return;
    draft.itens.push({ ref: s.id, desc: s.nome.replace(' ⭐', ''), qtd: 1, unit: s.preco, mensal: s.tipo === 'mensal' });
    if (!$('#tit').value) $('#tit').value = s.nome.replace(' ⭐', '');
    if (!$('#prz').value && s.prazo && s.tipo !== 'mensal') $('#prz').value = s.prazo;
    e.target.value = ''; drawItems(); drawAmp();
  };
  $('#ampsel').onchange = e => { if (!e.target.value) return; draft.ampliar = draft.ampliar || []; draft.ampManual = true; if (draft.ampliar.length >= 3) { A.toast('Máximo de 3 opções'); } else if (!draft.ampliar.includes(e.target.value)) draft.ampliar.push(e.target.value); e.target.value = ''; drawAmp(); };
  $('#ampsug').onclick = () => { draft.ampManual = false; drawAmp(); };
  $('#addfree').onclick =() => { draft.itens.push({ ref: '', desc: '', qtd: 1, unit: 0, mensal: false }); drawItems(); };
  $('#ncli').onclick = () => { readHead(); App.clienteForm(null, cl => { $('#cli').innerHTML = A.clienteOpts(cl.id, '— escolha —'); }); };
  drawItems(); drawAmp();
};

App.orcIncluso = function (o) {
  if (o.inclui && o.inclui.trim()) return o.inclui.split('\n').filter(Boolean);
  const out = [];
  o.itens.filter(i => !i.mensal).forEach(i => { const s = App.db.catalogo.find(x => x.id === i.ref); if (s && s.inclui) s.inclui.forEach(x => { if (!out.includes(x)) out.push(x); }); });
  return out;
};

App.orcWhats = function (o) {
  const A = App, c = A.db.config, cl = A.cliente(o.clienteId) || {}, t = A.totalOrc(o);
  const inc = A.orcIncluso(o);
  const parc = c.parcelasCartao, cartao = t.total / (1 - c.taxaParcelado / 100) / parc;
  const cond = (A.condicoes.find(x => x[0] === o.condicao) || A.condicoes[0])[1];
  return `📄 *ORÇAMENTO ${c.empresa}* — ${cl.empresa || cl.nome || ''}
📅 ${A.fdateShort(o.data)} · válido até ${A.fdateShort(o.validade)}

✅ *Serviço:* ${o.titulo}
${o.itens.filter(i => !i.mensal).map(i => `▪️ ${i.qtd > 1 ? i.qtd + '× ' : ''}${i.desc} — ${A.money(i.qtd * i.unit)}`).join('\n')}
${inc.length ? '📦 *Inclui:*\n' + inc.map(x => '• ' + x).join('\n') + '\n' : ''}${o.rodadas ? `• ${o.rodadas} rodadas de ajustes\n` : ''}
⏱️ *Prazo:* ${o.prazo || 'a combinar'}
💰 *Investimento:* *${A.money(t.total)}*${o.desconto ? ` (já com ${o.desconto}% de desconto)` : ''}
   ↳ ${cond} (${c.descontoPix}% off à vista no Pix: ${A.money(t.total * (1 - c.descontoPix / 100))})
   ↳ ou ${parc}× de ${A.money(cartao)} no cartão
${t.mensal ? `🔁 *Mensal:* ${o.itens.filter(i => i.mensal).map(i => `${i.desc} — ${A.money(i.qtd * i.unit)}/mês`).join(' · ')}\n` : '➕ *Opcional:* manutenção mensal a partir de R$ 99 (site sempre no ar + alterações)\n'}🌍 *Custo à parte:* domínio .com.br R$ 40/ano (fica no seu nome)

Para aprovar, é só responder *"Aprovado"* que te envio o contrato e o formulário 😉
— ${c.socioB || c.empresa} · ${c.empresa}`;
};

App.sugerirAmpliar = function (o) {
  const db = App.db, refs = o.itens.map(i => i.ref), cats = o.itens.map(i => (db.catalogo.find(s => s.id === i.ref) || {}).cat);
  let ids = [];
  if (cats.includes('Vídeos')) ids.push('pack8', 'pack12', 'video_pro');
  if (cats.includes('Sites') || cats.includes('Combos')) ids.push('manut_pro', 'gmn', 'video_pro', 'manut_premium');
  if (cats.includes('Lojas')) ids.push('painel_admin', 'fotos_ia', 'manut_pro');
  if (cats.includes('Sistemas')) ids.push('manut_pro', 'onepage');
  if (!ids.length) ids = ['manut_pro', 'video_pro', 'gmn'];
  return [...new Set(ids)].filter(id => !refs.includes(id) && db.catalogo.some(s => s.id === id)).slice(0, 3);
};

App.orcPDF = function (o, modo) {
  const A = App, db = A.db, c = db.config, cl = A.cliente(o.clienteId) || {}, t = A.totalOrc(o);
  const inc = A.orcIncluso(o), parc = A.parcelasPorCondicao(o.condicao || '50/50', t.total);
  const nInc = (o.naoInclui || '').split('\n').filter(Boolean);
  const pix = t.total * (1 - c.descontoPix / 100), cartao = t.total / (1 - c.taxaParcelado / 100);
  const unicos = o.itens.filter(i => !i.mensal), mensais = o.itens.filter(i => i.mensal);
  const temVideo = o.itens.some(i => (db.catalogo.find(s => s.id === i.ref) || {}).cat === 'Vídeos');
  const ampliar = (o.ampliar || A.sugerirAmpliar(o)).map(id => db.catalogo.find(s => s.id === id)).filter(Boolean);
  const cond = (A.condicoes.find(x => x[0] === o.condicao) || A.condicoes[0])[1];
  const descItem = i => { const s = db.catalogo.find(x => x.id === i.ref); return s && s.inclui ? s.inclui.slice(0, 2).join(' · ') : ''; };
  let n = 0; const sec = (txt) => `<h2>${++n < 10 ? '0' + n : n} · <span>${txt}</span></h2>`;
  const row = (k, v) => v ? `<tr><td class="k">${k}</td><td>${A.esc(v)}</td></tr>` : '';
  const inner = `<div class="kicker">// proposta comercial</div>
    <h1>Orçamento Nº <em>${A.esc(o.numero)}</em></h1>
    <div class="sub" style="margin-top:1.5mm">${A.esc(o.titulo)}</div>
    <table class="dados">
      ${row('Data', A.fdate(o.data))}${row('Válido até', A.fdate(o.validade) + ' (' + Math.max(0, Math.round((A.parse(o.validade) - A.parse(o.data)) / 864e5)) + ' dias)')}
      ${row('Cliente', cl.empresa || cl.nome)}${row('Responsável', cl.empresa ? cl.nome : '')}${row('WhatsApp', cl.whatsapp)}${row('Cidade', cl.cidade)}
      ${row('Objetivo', o.objetivo)}${row('Atendido por', o.atendente || c.socioB)}
    </table>
    ${o.situacao ? sec('Entendemos o seu momento') + `<p>${A.esc(o.situacao)}</p>${o.objetivo ? `<div class="box"><b>O seu objetivo:</b> ${A.esc(o.objetivo)}</div>` : ''}` : ''}
    ${unicos.length ? sec('Itens do orçamento') + `<table class="itens"><thead><tr><th>Item</th><th class="n">Qtd</th><th class="n">Unit. (R$)</th><th class="n">Total (R$)</th></tr></thead><tbody>
      ${unicos.map(i => `<tr><td><b>${A.esc(i.desc)}</b>${descItem(i) ? `<span class="d">${A.esc(descItem(i))}</span>` : ''}</td><td class="n">${i.qtd}</td><td class="n">${A.money(i.unit).replace('R$', '').trim()}</td><td class="n">${A.money(i.qtd * i.unit).replace('R$', '').trim()}</td></tr>`).join('')}
    </tbody></table>
    <div class="tot keep">
      <div><span>Subtotal</span><span>${A.money(t.bruto)}</span></div>
      ${o.desconto ? `<div><span>Desconto (${o.desconto}%)</span><span>− ${A.money(t.desc)}</span></div>` : ''}
      <div class="grand"><span>TOTAL</span><span>${A.money(t.total)}</span></div>
      <div class="pix"><span>Total no Pix (−${c.descontoPix}%)</span><span>${A.money(pix)}</span></div>
      <div><span>Total no cartão</span><span>${c.parcelasCartao}× de ${A.money(cartao / c.parcelasCartao)}</span></div>
    </div>` : ''}
    ${mensais.length ? sec('Plano mensal') + `<table class="itens"><thead><tr><th>Plano</th><th class="n">Qtd</th><th class="n">Valor/mês (R$)</th></tr></thead><tbody>
      ${mensais.map(i => `<tr><td><b>${A.esc(i.desc)}</b>${descItem(i) ? `<span class="d">${A.esc(descItem(i))}</span>` : ''}</td><td class="n">${i.qtd}</td><td class="n">${A.money(i.qtd * i.unit).replace('R$', '').trim()}</td></tr>`).join('')}
    </tbody></table><p class="sub" style="margin-top:2mm">Cobrança todo mês (Pix ou cartão recorrente), a partir do mês seguinte à entrega.</p>` : ''}
    <div class="keep">${sec('O que está incluso')}<ul>${inc.map(x => `<li>${A.esc(x)}</li>`).join('')}${o.rodadas ? `<li>${o.rodadas} rodada(s) de ajustes</li>` : ''}<li>Entrega dos acessos e arquivos em seu nome</li></ul></div>
    ${nInc.length ? `<div class="keep">${sec('O que não está incluso')}<ul>${nInc.map(x => `<li>${A.esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${ampliar.length ? `<div class="keep">${sec('Opções para ampliar')}<div class="opts">${ampliar.map(s => `<div class="opt">☐ <span class="sub">${A.esc(s.cat)}</span><b>${A.esc(s.nome.replace(' ⭐', ''))}</b><div class="p">${A.money(s.preco)}${s.tipo === 'mensal' ? '<span class="sub">/mês</span>' : ''}</div></div>`).join('')}</div></div>` : ''}
    <div class="keep">${sec('Condições')}<ul>
      <li><b>Prazo:</b> ${A.esc(o.prazo || 'a combinar')}, contado a partir da aprovação e do recebimento de todo o material.</li>
      <li><b>Pagamento:</b> ${A.esc(cond)} — ${parc.map(p => `${p[0]}: ${A.money(p[1])}`).join(' · ')}. Pix à vista com ${c.descontoPix}% de desconto.</li>
      <li><b>Ajustes:</b> ${o.rodadas || 1} rodada(s) inclusa(s). Mudanças fora do escopo são orçadas à parte.</li>
      <li><b>Entrega:</b> arquivos finais e publicação no endereço definitivo após a quitação.</li>
      <li><b>Propriedade:</b> domínio, plataformas e contas de terceiros ficam no nome do cliente.</li>
      ${temVideo ? '<li><b>Vídeos:</b> criados com inteligência artificial; packs devem ser usados em até 90 dias; roteiros aprovados antes da produção.</li>' : ''}
      <li><b>Validade:</b> este orçamento vale até ${A.fdate(o.validade)}.</li>
      ${o.obs ? `<li>${A.esc(o.obs)}</li>` : ''}</ul></div>
    <div class="keep">${sec('Como funciona')}<div class="steps">${['Aprovação e contrato', 'Pagamento da entrada', 'Briefing e materiais', 'Prévia para aprovação', 'Ajustes e publicação', 'Pagamento final e entrega'].map((s, i) => `<div><b>${i + 1}</b>${s}</div>`).join('')}</div></div>
    <div class="keep">${sec('Aceite')}<p>Para aprovar, basta assinar abaixo ou responder no WhatsApp: <b>"Aprovo o orçamento ${A.esc(o.numero)}"</b>.</p>
      <div class="sign"><div>${A.esc(cl.nome || cl.empresa || 'Cliente')}<small>CLIENTE · DATA __/__/____</small></div><div>${A.esc(o.atendente || c.socioB)}<small>${A.esc(c.empresa)} · DATA __/__/____</small></div></div></div>`;
  const fileName = `Orcamento_${A.fileSafe(o.numero)}_${A.fileSafe(cl.empresa || cl.nome)}`;
  if (modo === 'html') return { inner, fileName, selo: 'ORÇAMENTO' };
  A.printDoc(A.docShell(inner, 'Orçamento ' + o.numero, 'ORÇAMENTO'), fileName);
};

App.orcAprovar = function (o) {
  const A = App, db = A.db, c = db.config, t = A.totalOrc(o);
  if (o.projetoId && A.byId('projetos', o.projetoId)) { A.toast('Este orçamento já gerou um serviço'); return; }
  const parc = A.parcelasPorCondicao(o.condicao || '50/50', t.total);
  const unicos = o.itens.filter(i => !i.mensal), mensais = o.itens.filter(i => i.mensal);
  A.modal({
    title: 'Aprovar orçamento ' + o.numero,
    body: `<p>Ao aprovar, o sistema vai criar automaticamente:</p>
      <div class="form-grid">
        <div class="field"><label>Início do serviço</label><input type="date" id="ini" value="${A.today()}"></div>
        <div class="field"><label>Entrega prevista</label><input type="date" id="ent" value="${A.addDays(A.today(), 10)}"></div>
        <div class="field"><label>Responsável técnico</label><input id="resp" value="${A.esc(c.socioA)}"></div>
        <div class="field"><label>Dia de vencimento da mensalidade</label><input type="number" id="dia" value="10"></div>
      </div>
      <ul style="margin-top:14px">
        ${unicos.length ? `<li>⚙️ <b>Serviço</b> "${A.esc(o.titulo)}" no quadro (${A.money(t.total)})</li>` : ''}
        ${unicos.length ? parc.map(p => `<li>💰 Conta a receber: ${p[0]} — ${A.money(p[1])}</li>`).join('') : ''}
        ${mensais.map(i => `<li>🔁 Recorrência: ${A.esc(i.desc)} — ${A.money(i.qtd * i.unit)}/mês</li>`).join('')}
        <li>📅 Eventos na agenda: kickoff e entrega</li>
        <li>☺ Cliente marcado como <b>Cliente</b> no funil</li>
      </ul>`,
    buttons: [{ label: 'Cancelar' }, { label: 'Aprovar e criar', cls: 'pri', onClick: el => {
      const ini = el.querySelector('#ini').value, ent = el.querySelector('#ent').value, resp = el.querySelector('#resp').value, dia = A.fnum(el.querySelector('#dia').value) || 10;
      o.status = 'aprovado'; o.aprovadoEm = A.today();
      if (unicos.length) {
        const p = { id: A.uid(), numero: c.numProjeto++, clienteId: o.clienteId, orcamentoId: o.id, titulo: o.titulo + ' — ' + A.clienteNome(o.clienteId), servico: unicos.map(i => i.desc).join(' + '), etapa: 'entrada', etapa_desde: ini, _etapa_vista: 'entrada', inicio: ini, entrega: ent, valor: t.total, responsavel: resp, check: [true].concat(Array(REF.checklistProjeto.length - 1).fill(false)), links: {}, notas: o.prazo ? 'Prazo combinado: ' + o.prazo : '', pedidos: [] };
        db.projetos.push(p); o.projetoId = p.id;
        parc.forEach(([d, v, off]) => db.contas.push({ id: A.uid(), natureza: 'receber', clienteId: o.clienteId, projetoId: p.id, orcamentoId: o.id, desc: o.titulo + ' · ' + d, categoria: 'Receita-Projeto', valor: v, venc: off >= 14 || /entrega/i.test(d) ? ent : A.addDays(ini, off), status: 'aberto' }));
        db.eventos.push({ id: A.uid(), data: ini, hora: '', titulo: 'Kickoff: enviar briefing e lista de materiais — ' + A.clienteNome(o.clienteId), tipo: 'tarefa', clienteId: o.clienteId, obs: '', feito: false });
      }
      mensais.forEach(i => {
        const comeco = A.parse(ini); comeco.setMonth(comeco.getMonth() + 1);
        const fid = new Date(comeco); fid.setMonth(fid.getMonth() + (/assinatura|12 meses/i.test(i.desc) ? 12 : 3));
        db.recorrentes.push({ id: A.uid(), clienteId: o.clienteId, plano: i.desc, valor: i.qtd * i.unit, dia, inicio: A.ymd(comeco), fim: A.ymd(fid), ativo: true });
      });
      const cl = A.cliente(o.clienteId); if (cl) { cl.etapa = 'fechado'; cl.historico = cl.historico || []; cl.historico.push({ data: A.today(), txt: 'Aprovou o orçamento ' + o.numero + ' (' + A.money(t.total) + ')' }); cl.ultimo_contato_em = A.today(); if (window.CRM) CRM.registrar(o.clienteId, { tipo: 'outro', texto: 'Aprovou o orçamento ' + o.numero + ' (' + A.money(t.total) + ')', resultado: 'avancou' }).catch(() => { }); }
      A.save(); A.toast('Aprovado! Serviço e cobranças criados'); A.refresh();
    } }]
  });
};

App.routes.orcamentos = function (el, params) {
  const A = App, db = A.db;
  let filtro = A.ui.orcF || 'todos';
  // expira automaticamente os enviados vencidos (e o cliente vai para "perdido" com o motivo)
  let expirou = false;
  db.orcamentos.forEach(o => { if (o.status === 'enviado' && A.daysUntil(o.validade) < 0) { o.status = 'expirado'; expirou = true; if (window.CRM) CRM.etapaPorOrcamento(o); } });
  if (expirou) A.save();
  el.innerHTML = A.header('// propostas e orçamentos', 'Orçamentos', `<button class="btn pri" id="novo">+ Novo orçamento</button>`) +
    A.tabs([['todos', 'Todos']].concat(REF.statusOrc.map(s => [s[0], s[1]])), filtro) + '<div class="card"><div class="table-wrap" id="tbl"></div></div>';
  A.bindTabs(el, t => { filtro = A.ui.orcF = t; el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); draw(); });
  function draw() {
    const list = db.orcamentos.filter(o => filtro === 'todos' || o.status === filtro).sort((a, b) => b.numero.localeCompare(a.numero));
    el.querySelector('#tbl').innerHTML = list.length ? `<table><thead><tr><th>Nº</th><th>Cliente</th><th>Título</th><th>Data</th><th>Validade</th><th>Status</th><th class="num">Total</th><th class="num">Mensal</th><th>Ações</th></tr></thead><tbody>
      ${list.map(o => { const t = A.totalOrc(o); return `<tr><td class="mono">${A.esc(o.numero)}</td><td><b>${A.esc(A.clienteNome(o.clienteId))}</b></td><td>${A.esc(o.titulo)}</td><td>${A.fdateShort(o.data)}</td><td>${A.fdateShort(o.validade)}</td>
        <td><select data-st="${o.id}" style="width:auto;padding:4px 6px">${A.opts(REF.statusOrc.map(s => [s[0], s[1]]), o.status)}</select></td><td class="num">${A.money(t.total)}</td><td class="num">${t.mensal ? A.money(t.mensal) : '—'}</td>
        <td><div class="row" style="flex-wrap:nowrap"><button class="btn sm" data-ed="${o.id}">Editar</button><button class="btn sm" data-pdf="${o.id}">PDF</button><button class="btn sm" data-wa="${o.id}">WhatsApp</button><button class="btn sm" data-ct="${o.id}">Contrato</button>${o.status !== 'aprovado' ? `<button class="btn sm lime" data-ap="${o.id}">Aprovar</button>` : `<a class="btn sm" href="#/servicos">Ver serviço</a>`}<button class="icon-btn" data-dup="${o.id}" title="Duplicar">⧉</button></div></td></tr>`; }).join('')}
      </tbody></table>` : '<div class="empty">Nenhum orçamento. Crie um do zero ou a partir da calculadora.</div>';
    const g = id => db.orcamentos.find(o => o.id === id);
    el.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => A.orcEditor(g(b.dataset.ed)));
    el.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => A.orcPDF(g(b.dataset.pdf)));
    el.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => A.orcAprovar(g(b.dataset.ap)));
    el.querySelectorAll('[data-dup]').forEach(b => b.onclick = () => { const o = JSON.parse(JSON.stringify(g(b.dataset.dup))); o.id = A.uid(); o.numero = 'ORC-' + new Date().getFullYear() + '-' + String(db.config.numOrc++).padStart(3, '0'); o.status = 'rascunho'; o.data = A.today(); o.validade = A.addDays(A.today(), db.config.validadeDias); delete o.projetoId; db.orcamentos.push(o); A.save(); A.toast('Duplicado: ' + o.numero); draw(); });
    el.querySelectorAll('[data-st]').forEach(s => s.onchange = () => {
      const o = g(s.dataset.st); if (s.value === 'aprovado') { s.value = o.status; A.orcAprovar(o); return; }
      o.status = s.value;
      if (s.value === 'recusado') {
        const cl = A.cliente(o.clienteId);
        if (cl && window.CRM && ['proposta', 'negociacao'].includes(cl.etapa)) {
          CRM.pedirMotivoPerda(cl, motivo => { CRM.etapaPorOrcamento(o, motivo); A.save(); draw(); });
          A.save(); draw(); return;
        }
        if (cl && cl.etapa === 'proposta') cl.etapa = 'perdido';
      }
      A.save(); draw();
    });
    el.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => A.orcEnviar(g(b.dataset.wa)));
    el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { const o = g(b.dataset.ct); A.docEditor({ tipo: A.docSugerirContrato(o), clienteId: o.clienteId, orcId: o.id, projId: o.projetoId || '' }); });
  }
  el.querySelector('#novo').onclick = () => A.orcEditor();
  draw();
  if (params.novo) {
    history.replaceState(null, '', '#/orcamentos');
    let pre = null; try { pre = JSON.parse(sessionStorage.getItem('calc-item')); } catch (e) { } sessionStorage.removeItem('calc-item');
    A.orcEditor(null, pre);
    if (params.cliente) { const s = document.querySelector('#cli'); if (s) s.value = params.cliente; }
  }
  // Fase 12: abrir um orçamento direto pelo link (?id=) — usado pela busca global e pelos avisos
  else if (params.id) {
    history.replaceState(null, '', '#/orcamentos');
    const o = db.orcamentos.find(x => x.id === params.id);
    if (o) A.orcEditor(o); else A.toast('Orçamento não encontrado.');
  }
};
