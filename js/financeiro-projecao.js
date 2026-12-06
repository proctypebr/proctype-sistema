/* Financeiro projetado (Fase 11): DRE mensal, fluxo de caixa projetado (3 meses),
   custo por cliente/projeto (realizado x orçado) e cobrança automática.
   Tudo é calculado a partir dos dados que já existem (lancamentos, contas,
   recorrentes, assinaturas, orcamentos, projetos, catalogo). Nada aqui inventa
   valores: sem lançamento, sem conta e sem recorrente, a projeção fica em zero
   e diz isso. O envio continua manual (link wa.me): o que é automático é o
   AVISO — no Painel, na aba Projeção e, com o SQL da fase rodado, no sino. */
(function () {
  const A = App, db = () => A.db;
  const DESP_OP = ['Ferramenta/Assinatura', 'Marketing', 'Materiais', 'Domínio/Hospedagem', 'Outras saídas'];

  /* ---------- DRE do mês (mesma convenção do Fechamento: Retirada sócios e
     Impostos ficam fora do operacional; a reserva de impostos é calculada
     sobre o lucro operacional, se positivo) ---------- */
  App.dreMensal = function (mes) {
    const c = db().config;
    const L = db().lancamentos.filter(l => A.monthKey(l.data) === mes);
    const soma = f => L.filter(f).reduce((s, l) => s + A.num(l.valor), 0);
    const rec = {};
    REF.catEntrada.forEach(k => { rec[k] = soma(l => l.tipo === 'entrada' && l.categoria === k); });
    const receita = Object.values(rec).reduce((a, b) => a + b, 0);
    const direto = soma(l => l.tipo === 'saida' && l.categoria === 'Freelancer');
    const desp = {};
    DESP_OP.forEach(k => { desp[k] = soma(l => l.tipo === 'saida' && l.categoria === k); });
    const despesas = Object.values(desp).reduce((a, b) => a + b, 0);
    const margem = receita - direto;
    const lucroOp = margem - despesas;
    const base = Math.max(0, lucroOp);
    const impostos = base * (A.num(c.impostos) / 100);
    return { rec, receita, direto, desp, despesas, margem, lucroOp, impostos, lucroLiq: lucroOp - impostos };
  };

  /* ---------- Fluxo de caixa projetado: 3 meses depois do mês selecionado.
     A receber = contas abertas com vencimento no mês (parcelas de orçamentos
     aprovados já nascem como contas ao aprovar) + mensalidades dos planos
     ativos que ainda não viraram conta no mês (mesma regra do "Gerar
     cobranças do mês": não conta duas vezes o que já foi gerado).
     A pagar = contas abertas + assinaturas (anual só no mês do vencimento).
     Saldo inicial = caixa lançado até hoje (entradas − saídas dos lançamentos):
     é o que foi lançado no sistema, não o saldo do banco. ---------- */
  App.fluxoProjetado = function (mesBase) {
    const meses = [];
    for (let i = 1; i <= 3; i++) { const d = A.parse(mesBase + '-01'); d.setMonth(d.getMonth() + i); meses.push(A.ymd(d).slice(0, 7)); }
    const caixa = db().lancamentos.reduce((s, l) => s + (l.tipo === 'entrada' ? A.num(l.valor) : -A.num(l.valor)), 0);
    let acum = caixa;
    const linhas = meses.map(k => {
      const abertas = db().contas.filter(x => x.status !== 'pago' && A.monthKey(x.venc) === k);
      const rec = abertas.filter(x => x.natureza === 'receber');
      const deProj = rec.filter(x => x.orcamentoId || x.projetoId);
      const proj = deProj.reduce((s, x) => s + A.num(x.valor), 0);
      let mens = rec.filter(x => x.recId).reduce((s, x) => s + A.num(x.valor), 0);
      let nMens = rec.filter(x => x.recId).length;
      db().recorrentes.filter(r => r.ativo).forEach(r => {
        if (r.inicio && A.monthKey(r.inicio) > k) return;
        if (r.fim && A.monthKey(r.fim) < k) return;
        if (db().contas.some(x => x.recId === r.id && x.comp === k)) return; // já gerada
        mens += A.num(r.valor); nMens++;
      });
      const outras = rec.filter(x => !x.orcamentoId && !x.projetoId && !x.recId).reduce((s, x) => s + A.num(x.valor), 0);
      const totalRec = proj + mens + outras;
      const pagar = abertas.filter(x => x.natureza === 'pagar').reduce((s, x) => s + A.num(x.valor), 0);
      let ass = 0;
      db().assinaturas.filter(s => s.ativo && A.num(s.valor) > 0).forEach(s => {
        if (db().contas.some(x => x.assId === s.id && x.comp === k)) return; // já virou conta a pagar
        if (s.ciclo === 'anual') { if (s.venc && A.monthKey(s.venc).slice(5) === k.slice(5)) ass += A.num(s.valor); }
        else ass += A.num(s.valor);
      });
      const totalPag = pagar + ass;
      const saldo = totalRec - totalPag;
      acum += saldo;
      return { k, proj, nProj: deProj.length, mens, nMens, outras, totalRec, pagar, ass, totalPag, saldo, acum };
    });
    return { caixa, meses: linhas };
  };

  /* ---------- Custo por projeto e por cliente (realizado x orçado).
     Orçado: horas e custo direto vêm do catálogo (o item do orçamento aponta
     para o serviço pelo campo ref); valor orçado = total do orçamento.
     Realizado: recebido = contas do projeto já baixadas; custos = saídas
     lançadas com o projeto (a baixa de uma conta do projeto já carimba o
     projetoId no lançamento). Horas realizadas NÃO existem no sistema — não
     há apontamento de horas — então a coluna fica em branco e o doc explica.
     Projeto sem orçamento (criado à mão) mostra valor/recebido/custos e
     deixa o orçado em branco. ---------- */
  App.custoProjetos = function () {
    const porProjeto = db().projetos.map(p => {
      const o = p.orcamentoId ? db().orcamentos.find(x => x.id === p.orcamentoId) : null;
      let horas = null, custoOrc = null, valorOrc = null;
      if (o) {
        horas = 0; custoOrc = 0;
        o.itens.filter(i => !i.mensal).forEach(i => {
          const r = db().catalogo.find(x => x.id === i.ref);
          if (r) { horas += A.num(i.qtd) * A.num(r.horas); custoOrc += A.num(i.qtd) * A.num(r.custo); }
        });
        valorOrc = A.totalOrc(o).total;
      } else if (A.num(p.valor)) valorOrc = A.num(p.valor);
      const recebido = A.pagoProjeto(p.id);
      const aReceber = db().contas.filter(x => x.projetoId === p.id && x.natureza === 'receber' && x.status !== 'pago')
        .reduce((s, x) => s + A.num(x.valor), 0);
      const custos = db().lancamentos.filter(l => l.tipo === 'saida' && l.projetoId === p.id)
        .reduce((s, l) => s + A.num(l.valor), 0);
      return { p, o, horas, custoOrc, valorOrc, recebido, aReceber, custos, margem: recebido - custos, margemOrc: (valorOrc !== null && custoOrc !== null) ? valorOrc - custoOrc : null };
    });
    const porCliente = {};
    porProjeto.forEach(r => {
      const cid = r.p.clienteId || '';
      const g = porCliente[cid] = porCliente[cid] || { clienteId: cid, n: 0, orcado: 0, recebido: 0, aReceber: 0, custos: 0 };
      g.n++; g.orcado += r.valorOrc || 0; g.recebido += r.recebido; g.aReceber += r.aReceber; g.custos += r.custos;
    });
    return {
      porProjeto: porProjeto.sort((a, b) => (A.clienteNome(a.p.clienteId) + a.p.titulo).localeCompare(A.clienteNome(b.p.clienteId) + b.p.titulo)),
      porCliente: Object.values(porCliente).sort((a, b) => A.clienteNome(a.clienteId).localeCompare(A.clienteNome(b.clienteId)))
    };
  };

  /* ---------- Cobrança automática: só AVISOS, nunca envio.
     Regras (calculadas na hora, a cada abertura do sistema):
     1) conta a receber vencida (aberta, vencimento passado);
     2) conta a receber vencendo hoje ou em até 2 dias;
     3) plano recorrente ativo cuja mensalidade do mês corrente ainda não foi
        gerada (falta clicar em "Gerar cobranças do mês").
     O aviso aparece no Painel (App.finPainel) e nesta aba. Com o SQL da fase
     rodado, o vigia abaixo pede ao banco que crie o mesmo aviso no sino
     (função notificar_cobrancas, mesmo padrão do marcar_lidas). ---------- */
  App.cobrancasAutomaticas = function () {
    const mes = A.monthKey(A.today());
    const out = [];
    db().contas.filter(x => x.natureza === 'receber' && x.status !== 'pago').forEach(x => {
      const d = A.daysUntil(x.venc);
      if (d === null) return;
      if (d < 0) out.push({ sev: 'bad', kind: 'vencida', conta: x, titulo: A.clienteNome(x.clienteId) + ' · ' + x.desc, texto: 'Venceu há ' + (-d) + ' dia' + (-d > 1 ? 's' : '') + ' · ' + A.money(x.valor) });
      else if (d <= 2) out.push({ sev: 'warn', kind: 'vence', conta: x, titulo: A.clienteNome(x.clienteId) + ' · ' + x.desc, texto: (d === 0 ? 'Vence hoje' : 'Vence em ' + d + ' dia' + (d > 1 ? 's' : '')) + ' · ' + A.money(x.valor) });
    });
    db().recorrentes.filter(r => r.ativo).forEach(r => {
      if (r.inicio && A.monthKey(r.inicio) > mes) return;
      if (r.fim && A.monthKey(r.fim) < mes) return;
      if (db().contas.some(x => x.recId === r.id && x.comp === mes)) return;
      out.push({ sev: 'warn', kind: 'sem-cobranca', rec: r, titulo: A.clienteNome(r.clienteId) + ' · ' + r.plano, texto: 'Mensalidade de ' + A.monthName(mes) + ' ainda não gerada · ' + A.money(r.valor) });
    });
    out.sort((a, b) => (a.sev === 'bad' ? 0 : 1) - (b.sev === 'bad' ? 0 : 1));
    return out;
  };

  function waLembrete(a) {
    const cl = A.cliente(((a.conta || a.rec) || {}).clienteId);
    if (!cl || !cl.whatsapp) return '';
    return `<a class="btn sm" target="_blank" href="${A.waLink(cl.whatsapp, 'Oi, ' + (cl.nome || '') + '! Passando para lembrar do pagamento referente a ' + a.titulo + ' (' + a.texto + '). Segue a chave Pix da ' + db().config.empresa + '.')}">Lembrar</a>`;
  }

  /* Caixa no Painel — mesmo padrão do App.crmPainel (cartão antes do 1º grid). */
  App.finPainel = function (el) {
    const lista = A.cobrancasAutomaticas();
    const urg = lista.filter(a => a.sev === 'bad').length;
    const card = document.createElement('div');
    card.className = 'card'; card.style.marginBottom = '14px';
    card.innerHTML = `<div class="row between"><h3 style="margin:0">Cobranças automáticas ${urg ? `<span class="pill bad">${urg} vencida${urg > 1 ? 's' : ''}</span>` : ''}</h3><a class="btn sm" href="#/financeiro?tab=proj">Ver projeção (${lista.length})</a></div>
      <p class="muted" style="font-size:12px;margin:6px 0 8px">Lembrete de mensalidade e de parcela vencida, sem ninguém clicar em “Lembrar”. O envio continua manual, pelo WhatsApp — nada é disparado sozinho.</p>
      ${lista.length ? lista.slice(0, 5).map(a => `<div class="list-item"><div><div class="t">${A.esc(a.titulo)}</div><div class="s">${A.esc(a.texto)}</div></div><div class="row">${waLembrete(a)}${a.kind === 'sem-cobranca' ? '<a class="btn sm" href="#/financeiro?tab=rec">Gerar</a>' : ''}</div></div>`).join('') : '<div class="muted">Nada pendente — nenhuma mensalidade ou parcela vencendo. ✓</div>'}`;
    const g = el.querySelector('.grid'); if (!g) return; g.before(card);
  };

  /* ---------- Aba "Projeção" da rota #/financeiro ---------- */
  App.projecao = function (box, mes) {
    const dre = A.dreMensal(mes);
    const dPrev = A.parse(mes + '-01'); dPrev.setMonth(dPrev.getMonth() - 1);
    const mesAnt = A.ymd(dPrev).slice(0, 7), dreAnt = A.dreMensal(mesAnt);
    const fluxo = A.fluxoProjetado(mes);
    const custo = A.custoProjetos();
    const alertas = A.cobrancasAutomaticas();
    const dif = (v, b) => (b ? ((v - b) >= 0 ? '+' : '') + A.pct((v - b) / Math.abs(b) * 100) : '—');
    const row = (rot, val, cls) => `<div class="res-row ${cls || ''}"><span>${rot}</span><span>${val}</span></div>`;

    box.innerHTML = `
    <p class="muted" style="font-size:12px;margin-top:0">Projeção é <b>estimativa com base nos dados lançados</b> — lançamentos, contas, recorrentes, assinaturas, orçamentos e catálogo. Sem dado lançado, o número fica em zero. Pagamento continua manual: nada aqui baixa conta nem envia mensagem sozinho.</p>
    <div class="grid g-side">
      <div class="card"><h3>DRE · ${A.monthName(mes)}</h3>
        ${row('Receita-Projeto', A.money(dre.rec['Receita-Projeto']))}
        ${row('Receita-Recorrente', A.money(dre.rec['Receita-Recorrente']))}
        ${row('Outras entradas', A.money(dre.rec['Outras entradas']))}
        ${row('<b>Receita bruta</b>', '<b>' + A.money(dre.receita) + '</b>', 'strong')}
        ${row('− Custos diretos (freelancer)', A.money(dre.direto))}
        ${row('<b>Margem bruta</b>', '<b>' + A.money(dre.margem) + '</b>', 'strong')}
        ${Object.keys(dre.desp).map(k => row('− ' + k, A.money(dre.desp[k]))).join('')}
        ${row('<b>Lucro operacional</b>', '<b>' + A.money(dre.lucroOp) + '</b>', 'strong')}
        ${row('− Reserva de impostos (' + db().config.impostos + '% do lucro)', A.money(dre.impostos))}
        ${row('<b>Lucro líquido</b>', '<b>' + A.money(dre.lucroLiq) + '</b>', 'strong')}
        <p class="muted" style="font-size:12px">Margem operacional: <b>${dre.receita ? A.pct(dre.lucroOp / dre.receita * 100) : '—'}</b> · vs. ${A.monthName(mesAnt)}: receita ${dif(dre.receita, dreAnt.receita)} · lucro ${dif(dre.lucroOp, dreAnt.lucroOp)}.</p>
        <p class="muted" style="font-size:12px;margin-bottom:0">Retirada dos sócios e reserva de impostos não entram no operacional — estão no Fechamento do mês.</p>
      </div>
      <div class="stack">
        <div class="card"><h3>Fluxo de caixa projetado · próximos 3 meses</h3>
          <p class="muted" style="font-size:12px">Caixa lançado até hoje (entradas − saídas): <b class="mono">${A.money(fluxo.caixa)}</b>. Parcelas de orçamentos aprovados já estão nas contas a receber; mensalidades sem conta gerada entram como previstas (não duplicam as geradas).</p>
          <div class="table-wrap"><table><thead><tr><th></th>${fluxo.meses.map(m => `<th class="num" title="${A.monthName(m.k)}">${m.k.slice(5)}/${m.k.slice(2, 4)}</th>`).join('')}</tr></thead><tbody>
            <tr><td>Parcelas de projetos (${'orçamentos aprovados'})</td>${fluxo.meses.map(m => `<td class="num">${A.money(m.proj)}</td>`).join('')}</tr>
            <tr><td>Mensalidades (recorrentes)</td>${fluxo.meses.map(m => `<td class="num">${A.money(m.mens)}</td>`).join('')}</tr>
            <tr><td>Outras contas a receber</td>${fluxo.meses.map(m => `<td class="num">${A.money(m.outras)}</td>`).join('')}</tr>
            <tr><td><b>Total a receber</b></td>${fluxo.meses.map(m => `<td class="num"><b>${A.money(m.totalRec)}</b></td>`).join('')}</tr>
            <tr><td>Contas a pagar</td>${fluxo.meses.map(m => `<td class="num">${A.money(m.pagar)}</td>`).join('')}</tr>
            <tr><td>Assinaturas / ferramentas</td>${fluxo.meses.map(m => `<td class="num">${A.money(m.ass)}</td>`).join('')}</tr>
            <tr><td><b>Total a pagar</b></td>${fluxo.meses.map(m => `<td class="num"><b>${A.money(m.totalPag)}</b></td>`).join('')}</tr>
            <tr><td><b>Saldo do mês</b></td>${fluxo.meses.map(m => `<td class="num" style="color:${m.saldo >= 0 ? 'var(--green)' : 'var(--coral)'}"><b>${A.money(m.saldo)}</b></td>`).join('')}</tr>
            <tr><td><b>Saldo acumulado</b></td>${fluxo.meses.map(m => `<td class="num"><b>${A.money(m.acum)}</b></td>`).join('')}</tr>
          </tbody></table></div>
          <p class="muted" style="font-size:12px;margin-bottom:0">Assinatura anual só entra no mês do vencimento. Orçamento aprovado sem parcela gerada (caso raro) não aparece: as parcelas nascem ao aprovar.</p>
        </div>
        <div class="card"><h3>Cobranças automáticas</h3>
          ${alertas.length ? alertas.map(a => `<div class="list-item"><div><div class="t">${A.esc(a.titulo)}</div><div class="s">${A.esc(a.texto)}</div></div><div class="row">${waLembrete(a)}${a.kind === 'sem-cobranca' ? '<a class="btn sm" href="#/financeiro?tab=rec">Gerar</a>' : ''}</div></div>`).join('') : '<div class="muted">Nada pendente — nenhuma mensalidade ou parcela vencendo. ✓</div>'}
          <p class="muted" style="font-size:12px;margin-bottom:0">O aviso é automático; o envio é manual pelo WhatsApp. Com o SQL da fase rodado, o mesmo aviso chega no sino (ver docs/financeiro-projetado.md).</p>
        </div>
      </div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Custo por projeto · realizado x orçado</h3>
      <div class="table-wrap">${custo.porProjeto.length ? `<table><thead><tr><th>Projeto</th><th class="num">Valor orçado</th><th class="num">Horas orç.</th><th class="num">Custo orç.</th><th class="num">Margem orç.</th><th class="num">Recebido</th><th class="num">A receber</th><th class="num">Custos lançados</th><th class="num">Margem realizada</th></tr></thead><tbody>
      ${custo.porProjeto.map(r => `<tr><td><b>${A.esc(r.p.titulo)}</b><br><span class="muted" style="font-size:11px">${A.esc(A.clienteNome(r.p.clienteId))} · ${A.esc(REF.etapasProjeto.find(e => e[0] === r.p.etapa)?.[1] || r.p.etapa)}</span></td>
        <td class="num">${r.valorOrc !== null ? A.money(r.valorOrc) : '—'}</td><td class="num">${r.horas !== null ? r.horas.toLocaleString('pt-BR') + ' h' : '—'}</td><td class="num">${r.custoOrc !== null ? A.money(r.custoOrc) : '—'}</td><td class="num">${r.margemOrc !== null ? A.money(r.margemOrc) : '—'}</td>
        <td class="num">${A.money(r.recebido)}</td><td class="num">${A.money(r.aReceber)}</td><td class="num">${A.money(r.custos)}</td>
        <td class="num" style="color:${r.margem >= 0 ? 'var(--green)' : 'var(--coral)'}"><b>${A.money(r.margem)}</b></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty">Nenhum projeto ainda.</div>'}</div>
      <p class="muted" style="font-size:12px;margin-bottom:0">Horas e custo orçados vêm do catálogo (horas e custo de cada item do orçamento). Horas realizadas não existem: o sistema não tem apontamento de horas — o realizado aqui é em R$ (recebido e custos lançados com o projeto).</p>
    </div>
    <div class="card" style="margin-top:14px"><h3>Custo por cliente</h3>
      <div class="table-wrap">${custo.porCliente.length ? `<table><thead><tr><th>Cliente</th><th class="num">Projetos</th><th class="num">Valor orçado</th><th class="num">Recebido</th><th class="num">A receber</th><th class="num">Custos lançados</th><th class="num">Margem</th></tr></thead><tbody>
      ${custo.porCliente.map(g => `<tr><td><b>${A.esc(A.clienteNome(g.clienteId))}</b></td><td class="num">${g.n}</td><td class="num">${A.money(g.orcado)}</td><td class="num">${A.money(g.recebido)}</td><td class="num">${A.money(g.aReceber)}</td><td class="num">${A.money(g.custos)}</td><td class="num" style="color:${(g.recebido - g.custos) >= 0 ? 'var(--green)' : 'var(--coral)'}"><b>${A.money(g.recebido - g.custos)}</b></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty">Nenhum projeto ainda.</div>'}</div>
      <div class="row" style="margin-top:12px"><button class="btn sm" id="copiar-proj">Copiar projeção</button></div>
    </div>`;

    box.querySelector('#copiar-proj').onclick = () => A.copy(
      `Projeção PROCTYPE · ${A.monthName(mes)}\n` +
      `DRE ${A.monthName(mes)}: receita ${A.money(dre.receita)} · custos diretos ${A.money(dre.direto)} · despesas ${A.money(dre.despesas)} · lucro operacional ${A.money(dre.lucroOp)} · lucro líquido ${A.money(dre.lucroLiq)}\n` +
      fluxo.meses.map(m => `${A.monthName(m.k)}: a receber ${A.money(m.totalRec)} (projetos ${A.money(m.proj)} · mensalidades ${A.money(m.mens)}) · a pagar ${A.money(m.totalPag)} · saldo do mês ${A.money(m.saldo)} · acumulado ${A.money(m.acum)}`).join('\n') + '\n' +
      `Cobranças automáticas: ${alertas.length ? alertas.map(a => a.titulo + ' — ' + a.texto).join(' | ') : 'nada pendente'}\n` +
      `Projeção é estimativa com base nos dados lançados; pagamento continua manual.`
    );
  };

  /* Pede ao banco que crie os avisos de cobrança no sino. Sem o SQL rodado
     a função não existe e nada quebra (só regista o aviso no console). */
  App.dispararCobrancas = async function () {
    if (!(window.Sync && Sync.ativo && Sync.eu)) return false;
    try {
      const { error } = await Sync.sb.rpc('notificar_cobrancas');
      if (error) { console.warn('[financeiro-projecao] notificar_cobrancas indisponível:', error.message); return false; }
      return true;
    } catch (e) { console.warn('[financeiro-projecao] notificar_cobrancas falhou:', (e && e.message) || e); return false; }
  };

  /* Vigia da cobrança: ao abrir o sistema (e a cada 30 min com ele aberto),
     pede ao banco que crie os avisos no sino. Não gasta token: só lê as
     contas no banco e insere notificação quando há algo novo (a função
     desduplica por link). Sem banco on-line, desiste sozinho após 2 min. */
  (function () {
    let rodando = false, tentativas = 0;
    const espera = setInterval(() => {
      tentativas++;
      if (!(window.Sync && Sync.ativo && Sync.eu)) { if (tentativas > 120) clearInterval(espera); return; }
      clearInterval(espera);
      const roda = () => { if (rodando) return; rodando = true; App.dispararCobrancas().finally(() => { rodando = false; }); };
      roda();
      setInterval(roda, 30 * 60000);
    }, 1000);
  })();
})();
