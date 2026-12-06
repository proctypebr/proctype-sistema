/* Controle financeiro: fechamento, livro caixa, contas, recorrentes, assinaturas, recibos */
App.recibo = l => App.docEditor({ tipo: 'recibo', clienteId: l.clienteId, lancId: l.id });

App.lancModal = function (l, tipo) {
  const A = App, db = A.db, novo = !l;
  l = l || { id: A.uid(), data: A.today(), tipo: tipo || 'entrada', desc: '', categoria: '', valor: 0, forma: 'Pix', clienteId: '' };
  A.modal({
    title: novo ? (l.tipo === 'entrada' ? 'Nova entrada' : 'Nova saída') : 'Editar lançamento',
    body: `<div class="form-grid">
      <div class="field"><label>Tipo</label><select name="tipo" id="tp">${A.opts([['entrada', 'Entrada'], ['saida', 'Saída']], l.tipo)}</select></div>
      <div class="field"><label>Data</label><input type="date" name="data" value="${l.data}"></div>
      <div class="field full"><label>Descrição</label><input name="desc" value="${A.esc(l.desc)}"></div>
      <div class="field"><label>Categoria</label><select name="categoria" id="cat"></select></div>
      <div class="field"><label>Valor (R$)</label><input type="number" step="0.01" name="valor" value="${l.valor || ''}"></div>
      <div class="field"><label>Forma</label><select name="forma">${A.opts(REF.formasPag, l.forma)}</select></div>
      <div class="field"><label>Cliente</label><select name="clienteId">${A.clienteOpts(l.clienteId)}</select></div>
    </div>`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este lançamento?', () => { db.lancamentos = db.lancamentos.filter(x => x.id !== l.id); db.contas.forEach(cn => { if (cn.lancId === l.id) { cn.status = 'aberto'; delete cn.lancId; delete cn.pagoEm; } }); A.save(); A.refresh(); }) }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => {
      const d = A.formData(el); if (!d.desc || !d.valor) { A.toast('Preencha descrição e valor'); return false; }
      Object.assign(l, d);
      if (novo) { if (l.tipo === 'entrada') l.recibo = new Date().getFullYear() + '-' + String(db.config.numRecibo++).padStart(3, '0'); db.lancamentos.push(l); }
      A.save(); A.toast('Lançamento salvo'); A.refresh();
    } }],
    onMount: el => { const fill = () => { const t = el.querySelector('#tp').value; el.querySelector('#cat').innerHTML = A.opts(t === 'entrada' ? REF.catEntrada : REF.catSaida, l.categoria); }; el.querySelector('#tp').onchange = fill; fill(); }
  });
};

App.contaModal = function (cn, natureza) {
  const A = App, db = A.db, novo = !cn;
  cn = cn || { id: A.uid(), natureza: natureza || 'receber', clienteId: '', desc: '', categoria: natureza === 'pagar' ? 'Freelancer' : 'Receita-Projeto', valor: 0, venc: A.today(), status: 'aberto' };
  const cats = cn.natureza === 'receber' ? REF.catEntrada : REF.catSaida;
  A.modal({
    title: (novo ? 'Nova conta a ' : 'Conta a ') + cn.natureza,
    body: `<div class="form-grid">
      <div class="field full"><label>Descrição</label><input name="desc" value="${A.esc(cn.desc)}" placeholder="${cn.natureza === 'receber' ? 'Site institucional · 2/2' : 'Freelancer edição'}"></div>
      <div class="field"><label>Cliente</label><select name="clienteId">${A.clienteOpts(cn.clienteId)}</select></div>
      <div class="field"><label>Categoria</label><select name="categoria">${A.opts(cats, cn.categoria)}</select></div>
      <div class="field"><label>Valor (R$)</label><input type="number" step="0.01" name="valor" value="${cn.valor || ''}"></div>
      <div class="field"><label>Vencimento</label><input type="date" name="venc" value="${cn.venc}"></div>
      ${novo ? `<div class="field"><label>Repetir (parcelas)</label><input type="number" id="rep" value="1" min="1"><span class="hint">cria N parcelas mensais</span></div>` : ''}
    </div>`,
    left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir esta conta?', () => { db.contas = db.contas.filter(x => x.id !== cn.id); A.save(); A.refresh(); }) }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => {
      const d = A.formData(el); if (!d.desc || !d.valor) { A.toast('Preencha descrição e valor'); return false; }
      Object.assign(cn, d);
      if (novo) {
        const n = Math.max(1, A.fnum((el.querySelector('#rep') || {}).value || 1));
        for (let i = 0; i < n; i++) {
          const x = i === 0 ? cn : Object.assign({}, cn, { id: A.uid() });
          if (n > 1) { x.desc = cn.desc.replace(/ \d+\/\d+$/, '') + ` ${i + 1}/${n}`; const dt = A.parse(d.venc); dt.setMonth(dt.getMonth() + i); x.venc = A.ymd(dt); }
          db.contas.push(x);
        }
      }
      A.save(); A.toast('Conta salva'); A.refresh();
    } }]
  });
};

App.baixaModal = function (cn) {
  const A = App;
  A.modal({
    title: cn.natureza === 'receber' ? 'Registrar recebimento' : 'Registrar pagamento',
    body: `<p><b>${A.esc(cn.desc)}</b> · ${A.esc(A.clienteNome(cn.clienteId))}</p><div class="form-grid">
      <div class="field"><label>Data</label><input type="date" id="dt" value="${A.today()}"></div>
      <div class="field"><label>Forma</label><select id="fm">${A.opts(REF.formasPag, 'Pix')}</select></div>
      <div class="field"><label>Valor</label><input disabled value="${A.money(cn.valor)}"></div></div>`,
    buttons: [{ label: 'Cancelar' }, { label: 'Confirmar', cls: 'pri', onClick: el => {
      const l = A.baixarConta(cn, { data: el.querySelector('#dt').value, forma: el.querySelector('#fm').value });
      A.refresh();
      if (cn.natureza === 'receber') A.modal({ title: 'Recebido ✓', body: `<p>Lançado no caixa com o recibo nº <b class="mono">${l.recibo}</b>.</p>`, buttons: [{ label: 'Fechar' }, { label: 'Imprimir recibo', cls: 'pri', onClick: () => A.recibo(l) }] });
      else A.toast('Pagamento registrado');
    } }]
  });
};

App.gerarMes = function (mes) {
  const A = App, db = A.db; let n = 0;
  const [y, m] = mes.split('-').map(Number), ultimo = new Date(y, m, 0).getDate();
  db.recorrentes.filter(r => r.ativo).forEach(r => {
    if (r.inicio && A.monthKey(r.inicio) > mes) return;
    if (db.contas.some(x => x.recId === r.id && x.comp === mes)) return;
    db.contas.push({ id: A.uid(), natureza: 'receber', clienteId: r.clienteId, desc: r.plano + ' · ' + A.monthName(mes), categoria: 'Receita-Recorrente', valor: A.num(r.valor), venc: mes + '-' + String(Math.min(ultimo, r.dia || 10)).padStart(2, '0'), status: 'aberto', recId: r.id, comp: mes }); n++;
  });
  db.assinaturas.filter(s => s.ativo && A.num(s.valor) > 0).forEach(s => {
    if (s.ciclo === 'anual' && (!s.venc || A.monthKey(s.venc).slice(5) !== mes.slice(5))) return;
    if (db.contas.some(x => x.assId === s.id && x.comp === mes)) return;
    const dia = s.venc ? Math.min(ultimo, +s.venc.slice(8)) : 10;
    db.contas.push({ id: A.uid(), natureza: 'pagar', desc: s.nome, categoria: 'Ferramenta/Assinatura', valor: A.num(s.valor), venc: mes + '-' + String(dia).padStart(2, '0'), status: 'aberto', assId: s.id, comp: mes }); n++;
  });
  A.save(); return n;
};

App.routes.financeiro = function (el, params) {
  const A = App, db = A.db, c = db.config;
  const U = A.ui.fin = A.ui.fin || { tab: 'resumo', mes: A.monthKey(A.today()) };
  if (params.tab) U.tab = params.tab;
  let tab = U.tab, mes = U.mes;
  el.innerHTML = A.header('// livro caixa e fechamento', 'Controle <em>financeiro</em>', `<input type="month" id="mes" value="${mes}" style="width:auto"><button class="btn" id="ger" title="Cria as cobranças dos planos mensais e as contas das assinaturas do mês">⟳ Gerar cobranças do mês</button>`) +
    A.tabs([['resumo', 'Fechamento do mês'], ['proj', 'Projeção'], ['lanc', 'Lançamentos'], ['receber', 'A receber'], ['pagar', 'A pagar'], ['rec', 'Recorrentes (MRR)'], ['ass', 'Assinaturas']], tab) + '<div id="fc"></div>';
  A.bindTabs(el, t => { tab = U.tab = t; el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); draw(); });
  el.querySelector('#mes').onchange = e => { mes = U.mes = e.target.value || mes; draw(); };
  el.querySelector('#ger').onclick = () => { const n = A.gerarMes(mes); A.toast(n ? n + ' cobrança(s) criada(s)' : 'Tudo já gerado para este mês'); draw(); };
  const box = el.querySelector('#fc');
  const draw = () => ({ resumo, proj: () => App.projecao(box, mes), lanc, receber: () => contas('receber'), pagar: () => contas('pagar'), rec, ass })[tab]();

  function resumo() {
    const L = db.lancamentos.filter(l => A.monthKey(l.data) === mes);
    const ent = L.filter(l => l.tipo === 'entrada'), sai = L.filter(l => l.tipo === 'saida');
    const fat = ent.reduce((s, l) => s + A.num(l.valor), 0);
    const diretos = sai.filter(l => l.categoria === 'Freelancer').reduce((s, l) => s + A.num(l.valor), 0);
    const despesas = sai.filter(l => !['Freelancer', 'Retirada sócios', 'Impostos'].includes(l.categoria)).reduce((s, l) => s + A.num(l.valor), 0);
    const lucro = fat - diretos - despesas;
    const recorr = ent.filter(l => l.categoria === 'Receita-Recorrente').reduce((s, l) => s + A.num(l.valor), 0);
    const mrr = db.recorrentes.filter(r => r.ativo).reduce((s, r) => s + A.num(r.valor), 0);
    const vendas = ent.filter(l => l.categoria === 'Receita-Projeto').length;
    const abertos = db.contas.filter(x => x.natureza === 'receber' && x.status !== 'pago');
    const atras = abertos.filter(x => A.daysUntil(x.venc) < 0).reduce((s, x) => s + A.num(x.valor), 0);
    const totalAberto = abertos.reduce((s, x) => s + A.num(x.valor), 0);
    const base = Math.max(0, lucro), soc = base * c.socios / 100;
    const ass = db.assinaturas.filter(s => s.ativo).reduce((s, x) => s + (x.ciclo === 'anual' ? A.num(x.valor) / 12 : A.num(x.valor)), 0);
    const retirado = sai.filter(l => l.categoria === 'Retirada sócios').reduce((s, l) => s + A.num(l.valor), 0);
    // últimos 6 meses
    const meses = []; for (let i = 5; i >= 0; i--) { const d = A.parse(mes + '-01'); d.setMonth(d.getMonth() - i); meses.push(A.ymd(d).slice(0, 7)); }
    const serie = meses.map(k => { const ll = db.lancamentos.filter(l => A.monthKey(l.data) === k); return { k, e: ll.filter(l => l.tipo === 'entrada').reduce((s, l) => s + A.num(l.valor), 0), s: ll.filter(l => l.tipo === 'saida' && !['Retirada sócios', 'Impostos'].includes(l.categoria)).reduce((s, l) => s + A.num(l.valor), 0) }; });
    const mx = Math.max(1, ...serie.map(x => Math.max(x.e, x.s)));
    box.innerHTML = `<div class="grid g4">
        <div class="card kpi accent"><div class="lbl">Faturamento</div><div class="val">${A.money(fat)}</div><div class="sub">meta ${A.money0(c.metaMensal)}</div></div>
        <div class="card kpi"><div class="lbl">Lucro</div><div class="val" style="color:${lucro >= 0 ? 'var(--lime)' : 'var(--coral)'}">${A.money(lucro)}</div><div class="sub">margem ${fat ? A.pct(lucro / fat * 100) : '—'}</div></div>
        <div class="card kpi"><div class="lbl">MRR</div><div class="val">${A.money(mrr)}</div><div class="sub">${fat ? A.pct(recorr / fat * 100) : '0%'} do faturamento veio de recorrência</div></div>
        <div class="card kpi"><div class="lbl">Inadimplência</div><div class="val" style="${atras ? 'color:var(--coral)' : ''}">${A.money(atras)}</div><div class="sub">${totalAberto ? A.pct(atras / totalAberto * 100) : '0%'} do total a receber</div></div></div>
      <div class="grid g-side" style="margin-top:14px">
        <div class="card"><h3>Fechamento · ${A.monthName(mes)}</h3>
          <div class="res-row"><span>Faturamento</span><span>${A.money(fat)}</span></div>
          <div class="res-row"><span>− Custos diretos (freelancer)</span><span>${A.money(diretos)}</span></div>
          <div class="res-row"><span>− Despesas (ferramentas, materiais, marketing…)</span><span>${A.money(despesas)}</span></div>
          <div class="res-row strong"><span>LUCRO</span><span>${A.money(lucro)}</span></div>
          <div class="res-row"><span>🧾 ${c.impostos}% reserva de impostos</span><span>${A.money(base * c.impostos / 100)}</span></div>
          <div class="res-row"><span>🏦 ${c.caixa}% caixa / reserva</span><span>${A.money(base * c.caixa / 100)}</span></div>
          <div class="res-row"><span>🚀 ${c.reinvest}% reinvestimento</span><span>${A.money(base * c.reinvest / 100)}</span></div>
          <div class="res-row strong"><span>💜 ${c.socios}% sócios</span><span>${A.money(soc)}</span></div>
          <div class="res-row"><span>&nbsp;&nbsp;↳ ${A.esc(c.socioA)} (${c.splitA}%)</span><span>${A.money(soc * c.splitA / 100)}</span></div>
          <div class="res-row"><span>&nbsp;&nbsp;↳ ${A.esc(c.socioB)} (${100 - c.splitA}%)</span><span>${A.money(soc * (100 - c.splitA) / 100)}</span></div>
          <div class="res-row"><span>Já retirado no mês</span><span>${A.money(retirado)}</span></div>
          <div class="row" style="margin-top:12px"><button class="btn sm" id="copiar">Copiar fechamento</button><button class="btn sm pri" id="retirar">Registrar divisão dos sócios</button></div></div>
        <div class="stack">
          <div class="card"><h3>Indicadores</h3>
            <div class="res-row"><span>Ticket médio (projetos)</span><span>${vendas ? A.money(ent.filter(l => l.categoria === 'Receita-Projeto').reduce((s, l) => s + l.valor, 0) / vendas) : '—'}</span></div>
            <div class="res-row"><span>Assinaturas/ferramentas (mês)</span><span>${A.money(ass)} ${fat ? `<span class="pill ${ass / fat > .05 ? 'bad' : 'ok'}">${A.pct(ass / fat * 100)}</span>` : ''}</span></div>
            <div class="res-row"><span>Total a receber</span><span>${A.money(totalAberto)}</span></div>
            <div class="res-row"><span>A pagar (aberto)</span><span>${A.money(db.contas.filter(x => x.natureza === 'pagar' && x.status !== 'pago').reduce((s, x) => s + A.num(x.valor), 0))}</span></div>
            <p class="muted" style="font-size:12px">Regra: assinaturas ≤ 5% do faturamento.</p></div>
          <div class="card"><h3>Últimos 6 meses</h3><div style="display:flex;gap:8px;align-items:flex-end;height:150px">
            ${serie.map(x => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px" title="${A.monthName(x.k)}: entradas ${A.money(x.e)} · saídas ${A.money(x.s)}"><div style="display:flex;gap:3px;align-items:flex-end;height:120px;width:100%;justify-content:center">
              <div style="width:40%;background:var(--purple2);border-radius:4px 4px 0 0;height:${x.e / mx * 100}%"></div><div style="width:40%;background:var(--coral);opacity:.7;border-radius:4px 4px 0 0;height:${x.s / mx * 100}%"></div></div><span class="mono muted" style="font-size:10px">${x.k.slice(5)}/${x.k.slice(2, 4)}</span></div>`).join('')}
          </div><div class="legend" style="margin-top:8px"><span style="--c:var(--purple2)">Entradas</span><span style="--c:var(--coral)">Saídas</span></div></div>
        </div></div>`;
    box.querySelector('#copiar').onclick = () => A.copy(`Fechamento ${A.monthName(mes)}\nFaturamento: ${A.money(fat)}\nCustos diretos: ${A.money(diretos)}\nDespesas: ${A.money(despesas)}\nLucro: ${A.money(lucro)}\n${c.impostos}% impostos: ${A.money(base * c.impostos / 100)}\n${c.caixa}% caixa: ${A.money(base * c.caixa / 100)}\n${c.reinvest}% reinvestimento: ${A.money(base * c.reinvest / 100)}\n${c.socios}% sócios: ${A.money(soc)} (${c.socioA} ${A.money(soc * c.splitA / 100)} · ${c.socioB} ${A.money(soc * (100 - c.splitA) / 100)})\nMRR: ${A.money(mrr)}\nInadimplência: ${A.money(atras)}`);
    box.querySelector('#retirar').onclick = () => A.confirmBox(`Lançar a retirada de ${A.money(soc)} (${c.socioA} ${A.money(soc * c.splitA / 100)} · ${c.socioB} ${A.money(soc * (100 - c.splitA) / 100)}) e a reserva de impostos de ${A.money(base * c.impostos / 100)} como saídas de hoje?`, () => {
      const d = A.today();
      db.lancamentos.push({ id: A.uid(), data: d, tipo: 'saida', desc: 'Divisão ' + A.monthName(mes) + ' · ' + c.socioA, categoria: 'Retirada sócios', valor: Math.round(soc * c.splitA) / 100, forma: 'Pix' });
      db.lancamentos.push({ id: A.uid(), data: d, tipo: 'saida', desc: 'Divisão ' + A.monthName(mes) + ' · ' + c.socioB, categoria: 'Retirada sócios', valor: Math.round(soc * (100 - c.splitA)) / 100, forma: 'Pix' });
      db.lancamentos.push({ id: A.uid(), data: d, tipo: 'saida', desc: 'Reserva de impostos · ' + A.monthName(mes), categoria: 'Impostos', valor: Math.round(base * c.impostos) / 100, forma: 'Transferência' });
      A.save(); A.toast('Divisão registrada'); draw();
    }, 'Registrar');
  }

  function lanc() {
    const L = db.lancamentos.filter(l => A.monthKey(l.data) === mes).sort((a, b) => a.data.localeCompare(b.data));
    const te = L.filter(l => l.tipo === 'entrada').reduce((s, l) => s + A.num(l.valor), 0), ts = L.filter(l => l.tipo === 'saida').reduce((s, l) => s + A.num(l.valor), 0);
    box.innerHTML = `<div class="card"><div class="row between" style="margin-bottom:10px"><span class="muted">Livro caixa de ${A.monthName(mes)}</span><div class="row"><button class="btn sm" id="csv">Exportar CSV</button><button class="btn sm" id="ns">− Saída</button><button class="btn sm pri" id="ne">+ Entrada</button></div></div>
      <div class="table-wrap">${L.length ? `<table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Forma</th><th class="num">Entrada</th><th class="num">Saída</th><th>Recibo</th><th></th></tr></thead><tbody>
      ${L.map(l => `<tr><td>${A.fdateShort(l.data)}</td><td>${A.esc(l.desc)}</td><td><span class="pill">${A.esc(l.categoria)}</span></td><td>${A.esc(l.forma || '')}</td><td class="num" style="color:var(--green)">${l.tipo === 'entrada' ? A.money(l.valor) : ''}</td><td class="num" style="color:var(--coral)">${l.tipo === 'saida' ? A.money(l.valor) : ''}</td>
        <td>${l.recibo ? `<button class="btn sm" data-rc="${l.id}">${l.recibo}</button>` : ''}</td><td><button class="icon-btn" data-ed="${l.id}">✎</button></td></tr>`).join('')}
      <tr><td></td><td><b>Total</b></td><td></td><td></td><td class="num"><b>${A.money(te)}</b></td><td class="num"><b>${A.money(ts)}</b></td><td colspan="2" class="mono">saldo ${A.money(te - ts)}</td></tr></tbody></table>` : '<div class="empty">Nenhum lançamento neste mês.</div>'}</div></div>`;
    box.querySelector('#ne').onclick = () => A.lancModal(null, 'entrada');
    box.querySelector('#ns').onclick = () => A.lancModal(null, 'saida');
    box.querySelector('#csv').onclick = () => A.download(`livro-caixa-${mes}.csv`, '﻿Data;Tipo;Descrição;Categoria;Forma;Valor;Recibo\n' + L.map(l => [A.fdate(l.data), l.tipo, l.desc, l.categoria, l.forma || '', String(l.valor).replace('.', ','), l.recibo || ''].map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\n'), 'text/csv');
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => A.lancModal(db.lancamentos.find(x => x.id === b.dataset.ed)));
    box.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => A.recibo(db.lancamentos.find(x => x.id === b.dataset.rc)));
  }

  function contas(nat) {
    let ver = 'abertas';
    const paint = () => {
      let list = db.contas.filter(x => x.natureza === nat);
      if (ver === 'abertas') list = list.filter(x => x.status !== 'pago'); else if (ver === 'mes') list = list.filter(x => A.monthKey(x.venc) === mes);
      list.sort((a, b) => a.venc.localeCompare(b.venc));
      const tot = list.filter(x => x.status !== 'pago').reduce((s, x) => s + A.num(x.valor), 0);
      box.innerHTML = `<div class="card"><div class="row between" style="margin-bottom:10px"><div class="row"><select id="ver" style="width:auto">${A.opts([['abertas', 'Em aberto (todas)'], ['mes', 'Vencimento no mês selecionado'], ['todas', 'Todas']], ver)}</select><span class="muted">em aberto: <b class="mono">${A.money(tot)}</b></span></div><button class="btn sm pri" id="nv">+ Conta a ${nat}</button></div>
        <div class="table-wrap">${list.length ? `<table><thead><tr><th>Vencimento</th>${nat === 'receber' ? '<th>Cliente</th>' : ''}<th>Descrição</th><th>Categoria</th><th class="num">Valor</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(x => { const s = A.contaStatus(x); const cl = A.cliente(x.clienteId); return `<tr><td>${A.fdate(x.venc)}</td>${nat === 'receber' ? `<td><b>${A.esc(A.clienteNome(x.clienteId))}</b></td>` : ''}<td>${A.esc(x.desc)}</td><td><span class="pill">${A.esc(x.categoria || '')}</span></td><td class="num">${A.money(x.valor)}</td><td><span class="pill ${s[2]}">${s[1]}</span>${x.pagoEm ? ` <span class="muted" style="font-size:11px">${A.fdateShort(x.pagoEm)}</span>` : ''}</td>
          <td><div class="row" style="flex-wrap:nowrap">${x.status !== 'pago' ? `<button class="btn sm lime" data-bx="${x.id}">${nat === 'receber' ? 'Recebi' : 'Paguei'}</button>${nat === 'receber' && cl && cl.whatsapp ? `<a class="btn sm" target="_blank" href="${A.waLink(cl.whatsapp, (s[0] === 'atrasado' ? `Oi, ${cl.nome}! Tudo bem? O pagamento de ${A.money(x.valor)} referente a ${x.desc} venceu em ${A.fdate(x.venc)}. Consegue verificar pra gente? Segue o Pix da ${c.empresa} 💜` : `Oi, ${cl.nome}! Passando para lembrar do pagamento de ${A.money(x.valor)} referente a ${x.desc}, com vencimento em ${A.fdate(x.venc)}. Segue o Pix da ${c.empresa} 😉`))}">Lembrar</a>` : ''}` : (x.lancId ? `<button class="btn sm" data-rc="${x.lancId}">Recibo</button>` : '')}<button class="icon-btn" data-ed="${x.id}">✎</button></div></td></tr>`; }).join('')}
        </tbody></table>` : '<div class="empty">Nada por aqui.</div>'}</div>
        ${nat === 'receber' ? '<p class="muted" style="font-size:12px;margin-bottom:0">Inadimplência: lembrete 2 dias antes → no dia, mensagem com Pix → +5 dias, mensagem formal citando o contrato → +10 dias, suspensão do serviço mensal. Multa 2% + juros 1% a.m.</p>' : ''}</div>`;
      box.querySelector('#ver').onchange = e => { ver = e.target.value; paint(); };
      box.querySelector('#nv').onclick = () => A.contaModal(null, nat);
      box.querySelectorAll('[data-bx]').forEach(b => b.onclick = () => A.baixaModal(db.contas.find(x => x.id === b.dataset.bx)));
      box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => A.contaModal(db.contas.find(x => x.id === b.dataset.ed)));
      box.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => A.recibo(db.lancamentos.find(x => x.id === b.dataset.rc)));
    };
    paint();
  }

  function recModal(r) {
    const novo = !r; r = r || { id: A.uid(), clienteId: '', plano: '', valor: 0, dia: 10, inicio: A.today(), fim: '', ativo: true };
    const planos = db.catalogo.filter(s => s.tipo === 'mensal');
    A.modal({ title: novo ? 'Novo plano recorrente' : 'Plano recorrente', body: `<div class="form-grid">
      <div class="field"><label>Cliente</label><select name="clienteId">${A.clienteOpts(r.clienteId, '— escolha —')}</select></div>
      <div class="field"><label>Plano</label><input name="plano" id="pl" value="${A.esc(r.plano)}" list="pls"><datalist id="pls">${planos.map(s => `<option value="${A.esc(s.nome.replace(' ⭐', ''))}">`).join('')}</datalist></div>
      <div class="field"><label>Valor/mês (R$)</label><input type="number" name="valor" id="vl" value="${r.valor}"></div>
      <div class="field"><label>Dia de vencimento</label><input type="number" name="dia" value="${r.dia}"></div>
      <div class="field"><label>Início</label><input type="date" name="inicio" value="${r.inicio}"></div>
      <div class="field"><label>Fim da fidelidade</label><input type="date" name="fim" value="${r.fim}"></div>
      <div class="field"><label class="row"><input type="checkbox" name="ativo" ${r.ativo ? 'checked' : ''}> Ativo</label></div></div>`,
      left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir este plano?', () => { db.recorrentes = db.recorrentes.filter(x => x.id !== r.id); A.save(); draw(); }) }],
      buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => { const d = A.formData(el); if (!d.clienteId || !d.plano) { A.toast('Escolha cliente e plano'); return false; } Object.assign(r, d); if (novo) db.recorrentes.push(r); A.save(); draw(); } }],
      onMount: el => { el.querySelector('#pl').onchange = e => { const s = planos.find(x => x.nome.replace(' ⭐', '') === e.target.value); if (s) el.querySelector('#vl').value = s.preco; }; } });
  }
  function rec() {
    const list = db.recorrentes.slice().sort((a, b) => b.ativo - a.ativo);
    const mrr = list.filter(r => r.ativo).reduce((s, r) => s + A.num(r.valor), 0);
    box.innerHTML = `<div class="card"><div class="row between" style="margin-bottom:10px"><div><span class="lbl-sm">MRR total</span> <span class="big-money" style="font-size:26px;margin-left:8px">${A.money(mrr)}</span> <span class="muted">· ARR ${A.money(mrr * 12)}</span></div><button class="btn sm pri" id="nv">+ Plano recorrente</button></div>
      <div class="table-wrap">${list.length ? `<table><thead><tr><th>Cliente</th><th>Plano</th><th class="num">Valor/mês</th><th>Dia</th><th>Início</th><th>Fim fidelidade</th><th>Status</th><th>Cobrança ${A.monthName(mes)}</th><th></th></tr></thead><tbody>
      ${list.map(r => { const cob = db.contas.find(x => x.recId === r.id && x.comp === mes); const fd = A.daysUntil(r.fim); return `<tr><td><b>${A.esc(A.clienteNome(r.clienteId))}</b></td><td>${A.esc(r.plano)}</td><td class="num">${A.money(r.valor)}</td><td>${r.dia}</td><td>${A.fdateShort(r.inicio)}</td><td>${r.fim ? `<span class="pill ${fd !== null && fd < 30 && fd >= 0 ? 'warn' : ''}">${A.fdate(r.fim)}</span>` : '—'}</td>
        <td>${r.ativo ? '<span class="pill ok">Ativo</span>' : '<span class="pill">Inativo</span>'}</td><td>${cob ? `<span class="pill ${A.contaStatus(cob)[2]}">${A.contaStatus(cob)[1]}</span>` : '<span class="muted">não gerada</span>'}</td><td><button class="icon-btn" data-ed="${r.id}">✎</button></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Nenhum plano mensal ainda. Recorrência é o que transforma freelancer em empresa.</div>'}</div>
      <p class="muted" style="font-size:12px;margin-bottom:0">Use "Gerar cobranças do mês" (no topo) para criar as contas a receber de todos os planos ativos.</p></div>`;
    box.querySelector('#nv').onclick = () => recModal();
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => recModal(db.recorrentes.find(x => x.id === b.dataset.ed)));
  }

  function assModal(s) {
    const novo = !s; s = s || { id: A.uid(), nome: '', para: '', valor: 0, ciclo: 'mensal', venc: '', resp: c.socioA, ativo: true };
    A.modal({ title: novo ? 'Nova assinatura' : 'Assinatura', body: `<div class="form-grid">
      <div class="field"><label>Ferramenta</label><input name="nome" value="${A.esc(s.nome)}"></div>
      <div class="field"><label>Para quê</label><input name="para" value="${A.esc(s.para)}"></div>
      <div class="field"><label>Valor (R$)</label><input type="number" step="0.01" name="valor" value="${s.valor}"></div>
      <div class="field"><label>Ciclo</label><select name="ciclo">${A.opts([['mensal', 'Mensal'], ['anual', 'Anual']], s.ciclo)}</select></div>
      <div class="field"><label>Próximo vencimento</label><input type="date" name="venc" value="${s.venc}"></div>
      <div class="field"><label>Responsável</label><input name="resp" value="${A.esc(s.resp)}"></div>
      <div class="field"><label class="row"><input type="checkbox" name="ativo" ${s.ativo ? 'checked' : ''}> Ativa</label></div></div>
      <p class="muted" style="font-size:12px">🔒 Nunca escreva número de cartão, agência ou senha. Use "Visa final 4417".</p>`,
      left: novo ? [] : [{ label: 'Excluir', cls: 'danger', onClick: () => A.confirmBox('Excluir esta assinatura?', () => { db.assinaturas = db.assinaturas.filter(x => x.id !== s.id); A.save(); draw(); }) }],
      buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => { const d = A.formData(el); if (!d.nome) return false; Object.assign(s, d); if (novo) db.assinaturas.push(s); A.save(); draw(); } }] });
  }
  function ass() {
    const list = db.assinaturas;
    const mensal = list.filter(s => s.ativo).reduce((t, s) => t + (s.ciclo === 'anual' ? A.num(s.valor) / 12 : A.num(s.valor)), 0);
    box.innerHTML = `<div class="card"><div class="row between" style="margin-bottom:10px"><div><span class="lbl-sm">Total mensal equivalente</span> <span class="big-money" style="font-size:26px;margin-left:8px">${A.money(mensal)}</span></div><button class="btn sm pri" id="nv">+ Assinatura</button></div>
      <div class="table-wrap">${list.length ? `<table><thead><tr><th>Ferramenta</th><th>Para quê</th><th class="num">Valor</th><th>Ciclo</th><th>Vencimento</th><th>Responsável</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map(s => `<tr><td><b>${A.esc(s.nome)}</b></td><td>${A.esc(s.para)}</td><td class="num">${A.money(s.valor)}</td><td>${s.ciclo}</td><td>${A.fdate(s.venc)}</td><td>${A.esc(s.resp || '')}</td><td>${s.ativo ? '<span class="pill ok">Ativa</span>' : '<span class="pill">Cancelada</span>'}</td><td><button class="icon-btn" data-ed="${s.id}">✎</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhuma assinatura cadastrada.</div>'}</div>
      <p class="muted" style="font-size:12px;margin-bottom:0">Regras: assinaturas ≤ 5% do faturamento · revisão de cortes no dia 5.</p></div>`;
    box.querySelector('#nv').onclick = () => assModal();
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => assModal(db.assinaturas.find(x => x.id === b.dataset.ed)));
  }
  draw();
};
