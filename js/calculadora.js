/* Calculadora de preços — lógica da nota "Calculadora de Preços" */
App.calc = function ({ valorHora, horas, custo, risco, taxa, impostos }) {
  const mao = horas * valorHora, sub = mao + custo, comRisco = sub * risco;
  const div = 1 - taxa / 100 - impostos / 100;
  const minimo = div > 0 ? comRisco / div : Infinity;
  return { mao, sub, comRisco, minimo };
};
App.arredondar = function (v) {
  if (!isFinite(v)) return 0;
  let n = Math.ceil(v - 1e-9);
  if (n < 1000) { let r = n - (n % 10) + 7; if (r < n) r += 10; return r; }
  let r = n - (n % 100) + 90; if (r < n) r += 100; return r;
};
App.resultado = function (preco, { horas, custo, taxa, impostos }) {
  const taxaPaga = preco * taxa / 100, imp = preco * impostos / 100;
  const lucro = preco - custo - taxaPaga - imp;
  return { taxaPaga, imp, lucro, lucroHora: horas ? lucro / horas : 0, margem: preco ? lucro / preco * 100 : 0, base: preco - custo - taxaPaga };
};

App.routes.calculadora = function (el, params) {
  const A = App, db = A.db, c = db.config;
  if (params.tab) A.ui.calc = params.tab;
  let tab = A.ui.calc || 'projeto';
  el.innerHTML = A.header('// custo, preço e lucro', 'Calculadora de <em>preços</em>') +
    A.tabs([['projeto', 'Projeto'], ['servicos', 'Serviços da tabela'], ['planos', 'Planos mensais'], ['meta', 'Meta do mês']], tab) + '<div id="tabc"></div>';
  A.bindTabs(el, t => { tab = A.ui.calc = t; el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); draw(); });
  const box = el.querySelector('#tabc');

  function draw() { ({ projeto, servicos, planos, meta })[tab](); }

  /* ---- Projeto ---- */
  function projeto() {
    const unicos = db.catalogo.filter(s => s.tipo === 'unico');
    const cats = [...new Set(unicos.map(s => s.cat))];
    box.innerHTML = `<div class="grid g-side">
      <div class="card"><h3>Entradas</h3>
        <div class="field" style="margin-bottom:12px"><label>Partir de um serviço da tabela (opcional)</label>
          <select id="base"><option value="">— projeto personalizado —</option>${cats.map(ct => `<optgroup label="${ct}">${unicos.filter(s => s.cat === ct).map(s => `<option value="${s.id}">${A.esc(s.nome)} · ${A.money0(s.preco)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="form-grid">
          <div class="field"><label>Descrição</label><input id="desc" placeholder="Ex.: One-page Barbearia X"></div>
          <div class="field"><label>Valor-hora (R$)</label><input class="yellow" type="number" id="vh" value="${c.valorHora}" step="5"></div>
          <div class="field"><label>Horas estimadas</label><input class="yellow" type="number" id="h" value="7" step="0.5"><span class="hint">reuniões + produção + revisão + ajustes + publicação + suporte</span></div>
          <div class="field"><label>Custos diretos (R$)</label><input class="yellow" type="number" id="cu" value="15"><span class="hint">IA, imagens, freelancer, ferramentas rateadas</span></div>
          <div class="field"><label>Fator de risco</label><select id="ri">${A.opts([['1', '1,0 — sem risco'], ['1.2', '1,2 — projeto conhecido'], ['1.3', '1,3 — risco médio'], ['1.5', '1,5 — novo / sistema'], ['2', '2,0 — cliente indeciso / escopo vago']], '1.2')}</select></div>
          <div class="field"><label>Forma de pagamento</label><select id="tx">${A.opts([['0', 'Pix (0%)'], [String(c.taxaCartao), `Cartão à vista (${c.taxaCartao}%)`], [String(c.taxaParcelado), `Cartão parcelado (${c.taxaParcelado}%)`]], '0')}</select></div>
          <div class="field"><label>Reserva de impostos (%)</label><input type="number" id="im" value="${c.impostos}"></div>
          <div class="field"><label>Preço da tabela (R$)</label><input type="number" id="tb" value="497"></div>
          <div class="field full"><label>Preço que vou cobrar (opcional)</label><input type="number" id="pf" placeholder="vazio = usa o maior entre sugerido e tabela"></div>
        </div>
      </div>
      <div class="card" id="res"></div></div>`;
    const $ = s => box.querySelector(s);
    $('#base').onchange = () => {
      const s = db.catalogo.find(x => x.id === $('#base').value); if (!s) return;
      $('#desc').value = s.nome; $('#h').value = s.horas; $('#cu').value = s.custo; $('#ri').value = String(s.risco); $('#tb').value = s.preco; $('#pf').value = ''; upd();
    };
    const upd = () => {
      const p = { valorHora: A.fnum($('#vh').value), horas: A.fnum($('#h').value), custo: A.fnum($('#cu').value), risco: A.fnum($('#ri').value), taxa: A.fnum($('#tx').value), impostos: A.fnum($('#im').value) };
      const k = A.calc(p), tabela = A.fnum($('#tb').value), sug = A.arredondar(k.minimo);
      const preco = A.fnum($('#pf').value) || Math.max(sug, tabela);
      const r = A.resultado(preco, p);
      const ok = preco >= k.minimo - 0.005, tabOk = !tabela || tabela >= k.minimo - 0.005;
      const parc = c.parcelasCartao, cartao = preco / (1 - c.taxaParcelado / 100);
      $('#res').innerHTML = `<h3>Resultado</h3>
        <div class="res-row"><span>Mão de obra (${p.horas} h × ${A.money(p.valorHora)})</span><span>${A.money(k.mao)}</span></div>
        <div class="res-row"><span>+ Custos diretos</span><span>${A.money(p.custo)}</span></div>
        <div class="res-row"><span>Com risco (× ${String(p.risco).replace('.', ',')})</span><span>${A.money(k.comRisco)}</span></div>
        <div class="res-row strong"><span>Preço MÍNIMO</span><span>${A.money(k.minimo)}</span></div>
        <div class="res-row"><span>Preço sugerido (arredondado)</span><span>${A.money(sug)}</span></div>
        <div style="margin:16px 0 4px" class="lbl-sm">Preço final</div><div class="big-money">${A.money(preco)}</div>
        <div class="muted" style="font-size:12px">Pix com ${c.descontoPix}% off: ${A.money(preco * (1 - c.descontoPix / 100))} · Cartão: ${parc}× de ${A.money(cartao / parc)}</div>
        ${!tabOk ? `<div class="alert bad">⚠️ O preço da tabela (${A.money(tabela)}) está ABAIXO do mínimo. Diminua o escopo, suba o preço ou não aceite.</div>` : ''}
        ${ok ? `<div class="alert ok">✅ Preço cobre custos, risco, taxa e impostos.</div>` : `<div class="alert bad">⚠️ Preço abaixo do mínimo — prejuízo por hora.</div>`}
        <div class="res-row"><span>Taxa de pagamento</span><span>− ${A.money(r.taxaPaga)}</span></div>
        <div class="res-row"><span>Reserva de impostos</span><span>− ${A.money(r.imp)}</span></div>
        <div class="res-row strong"><span>LUCRO</span><span>${A.money(r.lucro)}</span></div>
        <div class="res-row"><span>Lucro por hora · Margem</span><span>${A.money(r.lucroHora)}/h · ${A.pct(r.margem)}</span></div>
        <h3 style="margin-top:16px">Divisão do resultado (${A.money(r.base)})</h3>
        <div class="res-row"><span>🧾 Impostos ${c.impostos}%</span><span>${A.money(r.base * c.impostos / 100)}</span></div>
        <div class="res-row"><span>🏦 Caixa ${c.caixa}%</span><span>${A.money(r.base * c.caixa / 100)}</span></div>
        <div class="res-row"><span>🚀 Reinvestimento ${c.reinvest}%</span><span>${A.money(r.base * c.reinvest / 100)}</span></div>
        <div class="res-row"><span>💜 Sócios ${c.socios}% (${A.esc(c.socioA)} ${c.splitA}% · ${A.esc(c.socioB)} ${100 - c.splitA}%)</span><span>${A.money(r.base * c.socios / 100)}</span></div>
        <div class="row" style="margin-top:14px"><button class="btn pri" id="toOrc">→ Criar orçamento com este preço</button></div>`;
      $('#toOrc').onclick = () => {
        const s = db.catalogo.find(x => x.id === $('#base').value);
        sessionStorage.setItem('calc-item', JSON.stringify({ ref: s ? s.id : '', desc: $('#desc').value || (s ? s.nome : 'Projeto personalizado'), qtd: 1, unit: preco, mensal: false }));
        A.go('orcamentos?novo=1');
      };
    };
    box.querySelectorAll('input,select').forEach(i => i.addEventListener('input', upd));
    upd();
  }

  /* ---- Serviços ---- */
  function servicos() {
    const vh = c.valorHora, imp = c.impostos;
    const list = db.catalogo.filter(s => s.tipo === 'unico');
    box.innerHTML = `<div class="card"><div class="row between" style="margin-bottom:10px"><div class="row"><div class="field" style="width:160px"><label>Valor-hora (R$)</label><input class="yellow" type="number" id="vh" value="${vh}" step="5"></div>
      <span class="muted" style="font-size:12px;max-width:520px">Pagamento via Pix (0%) e ${imp}% de reserva de impostos. Edite horas, custos, risco ou preço: tudo recalcula e fica salvo na sua tabela.</span></div>
      <div class="row"><button class="btn sm" id="add">+ Serviço</button><button class="btn sm ghost" id="reset">Restaurar tabela padrão</button></div></div>
      <div class="table-wrap"><table class="items"><thead><tr><th>Serviço</th><th>Categoria</th><th class="num">Preço tabela</th><th class="num">Horas</th><th class="num">Custos</th><th class="num">Risco</th><th class="num">Preço mínimo</th><th class="num">Lucro</th><th class="num">R$/h</th><th></th></tr></thead><tbody>
      ${list.map(s => {
        const k = A.calc({ valorHora: vh, horas: s.horas, custo: s.custo, risco: s.risco, taxa: 0, impostos: imp });
        const r = A.resultado(s.preco, { horas: s.horas, custo: s.custo, taxa: 0, impostos: imp });
        const ok = s.preco >= k.minimo - 0.005;
        return `<tr data-id="${s.id}"><td><input data-k="nome" value="${A.esc(s.nome)}" style="min-width:250px"></td><td><span class="pill">${A.esc(s.cat)}</span></td>
          <td class="num"><input data-k="preco" type="number" value="${s.preco}" style="width:90px"></td><td class="num"><input data-k="horas" type="number" step="0.1" value="${s.horas}" style="width:70px"></td>
          <td class="num"><input data-k="custo" type="number" value="${s.custo}" style="width:75px"></td><td class="num"><input data-k="risco" type="number" step="0.1" value="${s.risco}" style="width:65px"></td>
          <td class="num">${A.money(k.minimo)}</td><td class="num">${A.money(r.lucro)}</td><td class="num">${A.money(r.lucroHora)}</td><td>${ok ? '✅' : '⚠️'}</td></tr>`;
      }).join('')}</tbody></table></div></div>`;
    box.querySelector('#vh').onchange = e => { c.valorHora = A.fnum(e.target.value); A.save(); servicos(); };
    box.querySelectorAll('tr[data-id] input').forEach(i => i.onchange = () => {
      const s = db.catalogo.find(x => x.id === i.closest('tr').dataset.id); const k = i.dataset.k;
      s[k] = k === 'nome' ? i.value : A.fnum(i.value); A.save(); servicos();
    });
    box.querySelector('#reset').onclick = () => A.confirmBox('Restaurar a tabela de preços padrão? Suas edições no catálogo serão perdidas.', () => { db.catalogo = JSON.parse(JSON.stringify(REF.catalogo)); A.save(); servicos(); }, 'Restaurar');
    box.querySelector('#add').onclick = () => A.modal({ title: 'Novo serviço', body: `<div class="form-grid">
        <div class="field full"><label>Nome</label><input name="nome"></div>
        <div class="field"><label>Categoria</label><select name="cat">${A.opts(['Sites', 'Lojas', 'Sistemas', 'Vídeos', 'Extras', 'Combos', 'Planos mensais'])}</select></div>
        <div class="field"><label>Preço (R$)</label><input type="number" name="preco"></div>
        <div class="field"><label>Horas</label><input type="number" name="horas" step="0.5"></div>
        <div class="field"><label>Custos (R$)</label><input type="number" name="custo" value="0"></div>
        <div class="field"><label>Risco</label><input type="number" name="risco" value="1.2" step="0.1"></div>
        <div class="field"><label>Prazo</label><input name="prazo"></div>
        <div class="field full"><label>O que inclui (um item por linha)</label><textarea name="inclui"></textarea></div></div>`,
      buttons: [{ label: 'Cancelar' }, { label: 'Adicionar', cls: 'pri', onClick: m => { const d = A.formData(m); if (!d.nome) return false; db.catalogo.push(Object.assign(d, { id: A.uid(), tipo: d.cat === 'Planos mensais' ? 'mensal' : 'unico', inclui: d.inclui.split('\n').filter(Boolean) })); A.save(); draw(); } }] });
  }

  /* ---- Planos ---- */
  function planos() {
    const vh = c.valorHora, list = db.catalogo.filter(s => s.tipo === 'mensal');
    box.innerHTML = `<div class="card"><p class="muted" style="margin-top:0">Lucro mensal = Mensalidade − Custos mensais − Reserva ${c.impostos}%. Horas cobertas = Lucro ÷ Valor-hora (${A.money(vh)}). Se um cliente consome mais horas do que o plano cobre, ofereça upgrade.</p>
      <div class="table-wrap"><table><thead><tr><th>Plano</th><th class="num">Mensal</th><th class="num">Custos</th><th class="num">Lucro</th><th class="num">Horas cobertas</th><th>Limite seguro</th><th class="num">Clientes ativos</th></tr></thead><tbody>
      ${list.map(s => { const lucro = s.preco - s.custo - s.preco * c.impostos / 100; const ativos = db.recorrentes.filter(r => r.ativo && r.plano && s.nome.toLowerCase().includes(r.plano.toLowerCase().split(' (')[0])).length;
        return `<tr><td>${A.esc(s.nome)}</td><td class="num">${A.money(s.preco)}</td><td class="num">${A.money(s.custo)}</td><td class="num">${A.money(lucro)}</td><td class="num">${(lucro / vh).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h</td><td>${A.esc(s.limite || '')}</td><td class="num">${ativos || '—'}</td></tr>`; }).join('')}
      </tbody></table></div></div>
      <div class="card" style="margin-top:14px"><h3>Simular consumo de um cliente</h3><div class="row">
        <div class="field" style="width:280px"><label>Plano</label><select id="pl">${A.opts(list.map(s => [s.id, s.nome + ' · ' + A.money0(s.preco)]))}</select></div>
        <div class="field" style="width:200px"><label>Horas que o cliente usa/mês</label><input type="number" id="hu" value="2" step="0.5"></div><div id="simr" style="flex:1"></div></div></div>`;
    const sim = () => { const s = db.catalogo.find(x => x.id === box.querySelector('#pl').value); const h = A.fnum(box.querySelector('#hu').value); const lucro = s.preco - s.custo - s.preco * c.impostos / 100 - h * vh;
      box.querySelector('#simr').innerHTML = lucro >= 0 ? `<div class="alert ok">✅ Sobra ${A.money(lucro)} acima do seu valor-hora.</div>` : `<div class="alert bad">⚠️ Prejuízo de ${A.money(-lucro)}/mês em relação ao seu valor-hora. Ofereça o upgrade.</div>`; };
    box.querySelectorAll('#pl,#hu').forEach(i => i.oninput = sim); sim();
  }

  /* ---- Meta ---- */
  function meta() {
    const mrr = db.recorrentes.filter(r => r.ativo).reduce((s, r) => s + A.num(r.valor), 0);
    const aprov = db.orcamentos.filter(o => o.status === 'aprovado');
    const ticket = aprov.length ? Math.round(aprov.reduce((s, o) => s + A.totalOrc(o).total, 0) / aprov.length) : 800;
    box.innerHTML = `<div class="grid g-side"><div class="card"><h3>Quanto vender para retirar o que vocês querem?</h3><div class="form-grid">
      <div class="field"><label>Retirada desejada dos sócios (total, R$)</label><input class="yellow" type="number" id="ret" value="${c.retiradaDesejada}"></div>
      <div class="field"><label>Recorrência do mês (MRR, R$)</label><input class="yellow" type="number" id="rec" value="${mrr}"></div>
      <div class="field"><label>Ticket médio (R$)</label><input class="yellow" type="number" id="tk" value="${ticket}"><span class="hint">${aprov.length ? 'média dos orçamentos aprovados' : 'padrão: R$ 800'}</span></div>
      <div class="field"><label>Conversão de contatos (%)</label><input class="yellow" type="number" id="cv" value="${c.conversao}" step="0.5"></div></div></div>
      <div class="card" id="mr"></div></div>`;
    const upd = () => {
      const ret = A.fnum(box.querySelector('#ret').value), rec = A.fnum(box.querySelector('#rec').value), tk = A.fnum(box.querySelector('#tk').value) || 1, cv = A.fnum(box.querySelector('#cv').value) || 1;
      const fat = ret / (c.socios / 100), vendasRaw = Math.max(0, (fat - rec) / tk), vendas = Math.ceil(vendasRaw), contatos = Math.ceil(vendas / (cv / 100));
      box.querySelector('#mr').innerHTML = `<h3>Resultado</h3>
        <div class="res-row"><span>Faturamento necessário (retirada ÷ ${c.socios}%)</span><span>${A.money(fat)}</span></div>
        <div class="res-row"><span>− Recorrência</span><span>${A.money(rec)}</span></div>
        <div class="res-row"><span>Vendas necessárias (${vendasRaw.toLocaleString('pt-BR', { maximumFractionDigits: 1 })})</span><span>${vendas} vendas</span></div>
        <div class="res-row strong"><span>Contatos/mês com ${A.pct(cv)} de conversão</span><span>${contatos}</span></div>
        <div class="res-row"><span>Por semana (÷ 4,33) · por sócio</span><span>${Math.ceil(contatos / 4.33)} · ${Math.ceil(contatos / 4.33 / 2)}</span></div>
        <div style="margin-top:14px" class="row"><button class="btn pri" id="sv">Usar ${A.money0(fat)} como meta mensal</button></div>`;
      box.querySelector('#sv').onclick = () => { c.metaMensal = Math.round(fat); c.retiradaDesejada = ret; c.conversao = cv; A.save(); A.toast('Meta salva'); };
    };
    box.querySelectorAll('input').forEach(i => i.oninput = upd); upd();
  }
  draw();
};
