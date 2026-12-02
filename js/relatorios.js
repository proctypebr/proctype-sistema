/* Relatórios (Fase 3): vendas/funil, tarefas, aprovações e financeiro por período. Só lê.
   Vendas e financeiro vêm dos dados do sistema (A.db); tarefas e aprovações, do banco on-line (o RLS filtra).
   Gráficos em CSS puro e "Exportar CSV" por bloco. Tela só para CEO e gerente (cargos.js). */
(function () {
  const A = App;
  const sb = () => window.Sync && Sync.sb;
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);
  const ETAPAS = REF.etapasCliente;
  const PRI = [['urgente', 'Urgente', 'bad'], ['alta', 'Alta', 'warn'], ['media', 'Média', 'pur'], ['baixa', 'Baixa', '']];
  const STT = [['a_fazer', 'A fazer', 'warn'], ['fazendo', 'Fazendo', 'pur'], ['revisao', 'Revisão', ''], ['feito', 'Feito', 'ok'], ['cancelada', 'Cancelada', 'bad']];
  const STA = [['aguardando', 'Aguardando', 'warn'], ['ajustes', 'Ajustes solicitados', 'pur'], ['aprovado', 'Aprovado', 'ok'], ['enviado', 'Enviado ao cliente', 'lime'], ['rejeitado', 'Rejeitado', 'bad']];
  const ENVIADO = ['enviado', 'aprovado', 'recusado', 'expirado'];
  const nomeLst = (l, v) => (l.find(x => x[0] === v) || [v, v || '—'])[1];
  const dia = s => !s ? '' : s.length > 10 ? A.ymd(new Date(s)) : s; // timestamp do banco → dia local
  const tempo = ms => { const m = Math.round(ms / 6e4); return m < 60 ? m + ' min' : m < 1440 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : (m / 1440).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' dias'; };
  let membros = [];

  function periodo(p) {
    const hoje = A.today();
    if (p.per === 'personalizado' && p.de && p.ate) { const [de, ate] = [p.de, p.ate].sort(); return { de, ate }; }
    if (p.per === 'semana') { const de = A.addDays(hoje, -((A.parse(hoje).getDay() + 6) % 7)); return { de, ate: A.addDays(de, 6) }; }
    const d = A.parse(hoje); return { de: hoje.slice(0, 8) + '01', ate: A.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
  }

  /* gráfico de barras horizontais: [[rótulo, valor, cor], ...] */
  function barras(linhas, fmt) {
    const max = Math.max(1, ...linhas.map(l => l[1]));
    return `<div class="rel-bars">${linhas.map(([r, v, c]) => `<div class="rel-bar"><span class="r" title="${A.esc(r)}">${A.esc(r)}</span>
      <span class="t" aria-hidden="true"><i class="${c || ''}" style="width:${v / max * 100}%"></i></span><span class="v">${fmt ? fmt(v) : v}</span></div>`).join('')}</div>`;
  }
  const kpis = l => `<div class="rel-kpis">${l.map(([lbl, val, cls]) => `<div class="${cls || ''}"><span class="val">${val}</span><span class="lbl">${lbl}</span></div>`).join('')}</div>`;
  const bloco = (id, titulo, corpo) => `<section class="card rel-bloco" aria-labelledby="rel-${id}"><div class="row between"><h3 id="rel-${id}" style="margin:0">${titulo}</h3>
    <button class="btn sm" data-csv="${id}">Exportar CSV</button></div>${corpo}</section>`;
  const sub = t => `<div class="lbl-sm" style="margin:14px 0 6px">${t}</div>`;
  const contar = (lista, ref, campo) => ref.map(([k, l, c]) => [l, lista.filter(x => x[campo] === k).length, c]);

  A.routes.relatorios = function (el, params) {
    const f = params; f.per = f.per || 'mes'; // mesmo objeto do roteador: o A.refresh() enxerga a mudança
    const P = periodo(f), db = A.db, csv = {};
    const urlFiltros = () => { const q = new URLSearchParams(); ['per', 'de', 'ate'].forEach(k => { if (f[k]) q.set(k, f[k]); }); history.replaceState(null, '', '#/relatorios?' + q); };
    el.innerHTML = A.header(`// gestão · ${A.fdate(P.de)} a ${A.fdate(P.ate)}`, 'Relatórios') +
      `<div class="card filtros" style="margin-bottom:14px"><div class="filtros-g">
        <div class="field"><label for="r-per">Período</label><select id="r-per">${A.opts([['semana', 'Esta semana'], ['mes', 'Este mês'], ['personalizado', 'Personalizado']], f.per)}</select></div>
        <div class="field"><label for="r-de">De</label><input id="r-de" type="date" value="${A.esc(f.per === 'personalizado' ? f.de || P.de : P.de)}" ${f.per === 'personalizado' ? '' : 'disabled'}></div>
        <div class="field"><label for="r-ate">Até</label><input id="r-ate" type="date" value="${A.esc(f.per === 'personalizado' ? f.ate || P.ate : P.ate)}" ${f.per === 'personalizado' ? '' : 'disabled'}></div>
      </div></div><div class="rel-grid" id="rel"></div>`;
    el.querySelector('#r-per').onchange = e => { f.per = e.target.value; if (f.per === 'personalizado') { f.de = f.de || P.de; f.ate = f.ate || P.ate; } else { delete f.de; delete f.ate; } urlFiltros(); A.refresh(); };
    el.querySelectorAll('#r-de,#r-ate').forEach(i => i.onchange = () => { if (!i.value) return; f[i.id === 'r-de' ? 'de' : 'ate'] = i.value; urlFiltros(); A.refresh(); });
    const box = el.querySelector('#rel');
    const noPer = s => { const d = dia(s); return !!d && d >= P.de && d <= P.ate; };

    /* ---------- vendas / funil ---------- */
    const novos = db.clientes.filter(c => noPer(c.criado));
    const orcs = db.orcamentos.filter(o => noPer(o.data));
    const env = orcs.filter(o => ENVIADO.includes(o.status)), fech = orcs.filter(o => o.status === 'aprovado');
    const vFech = fech.reduce((s, o) => s + A.totalOrc(o).total, 0), vMens = fech.reduce((s, o) => s + A.totalOrc(o).mensal, 0);
    const conv = env.length ? fech.length / env.length * 100 : 0;
    const funil = contar(novos, ETAPAS, 'etapa'), porStOrc = contar(orcs, REF.statusOrc, 'status');
    csv.vendas = [['Bloco', 'Item', 'Quantidade', 'Valor (R$)']]
      .concat(funil.map(l => ['Leads novos por etapa atual', l[0], l[1], '']))
      .concat(porStOrc.map(l => ['Orçamentos do período por status', l[0], l[1], '']))
      .concat([['Resumo', 'Propostas enviadas', env.length, ''], ['Resumo', 'Fechados', fech.length, vFech], ['Resumo', 'Mensalidade dos fechados', '', vMens], ['Resumo', 'Conversão (%)', conv.toFixed(1), '']]);
    let html = bloco('vendas', 'Vendas e funil', kpis([['leads novos', novos.length], ['propostas enviadas', env.length], ['fechados', fech.length, 'ok'], ['conversão', A.pct(conv)], ['valor fechado', A.money0(vFech)], ['ticket médio', fech.length ? A.money0(vFech / fech.length) : '—']]) +
      (vMens ? `<div class="muted" style="font-size:12px;margin-top:6px">+ ${A.money(vMens)}/mês de mensalidade nos fechados.</div>` : '') +
      sub('Leads que entraram no período, pela etapa atual') + (novos.length ? barras(funil) : '<div class="muted">Nenhum lead novo no período.</div>') +
      sub('Orçamentos do período por status') + (orcs.length ? barras(porStOrc) : '<div class="muted">Nenhum orçamento no período.</div>'));

    /* ---------- tarefas e aprovações (banco on-line) ---------- */
    const precisaBanco = id => bloco(id, id === 'tarefas' ? 'Tarefas' : 'Aprovações', '<div class="alert warn">Precisa do banco on-line (Supabase) ligado.</div>');
    html += sb() ? `<div id="rel-tarefas">${bloco('tarefas', 'Tarefas', '<div class="empty">Carregando…</div>')}</div><div id="rel-aprov">${bloco('aprovacoes', 'Aprovações', '<div class="empty">Carregando…</div>')}</div>`
      : precisaBanco('tarefas') + precisaBanco('aprovacoes');

    /* ---------- financeiro ---------- */
    if (!db.lancamentos.length) html += `<section class="card rel-bloco"><h3 style="margin:0 0 8px">Financeiro</h3><div class="muted">Sem lançamentos no módulo Financeiro ainda.</div></section>`;
    else {
      const lanc = db.lancamentos.filter(l => noPer(l.data));
      const ent = lanc.filter(l => l.tipo === 'entrada'), sai = lanc.filter(l => l.tipo === 'saida');
      const soma = l => l.reduce((s, x) => s + A.num(x.valor), 0), tE = soma(ent), tS = soma(sai);
      const porCat = l => Object.entries(l.reduce((o, x) => { const k = x.categoria || 'Sem categoria'; o[k] = (o[k] || 0) + A.num(x.valor); return o; }, {})).sort((a, b) => b[1] - a[1]);
      const cE = porCat(ent), cS = porCat(sai);
      csv.financeiro = [['Tipo', 'Categoria', 'Valor (R$)']].concat(cE.map(([k, v]) => ['Entrada', k, v.toFixed(2)]), cS.map(([k, v]) => ['Saída', k, v.toFixed(2)]),
        [['Total', 'Entradas', tE.toFixed(2)], ['Total', 'Saídas', tS.toFixed(2)], ['Total', 'Saldo', (tE - tS).toFixed(2)]]);
      html += bloco('financeiro', 'Financeiro', kpis([['entradas', A.money0(tE), 'ok'], ['saídas', A.money0(tS), 'bad'], ['saldo', A.money0(tE - tS), tE - tS < 0 ? 'bad' : '']]) +
        (lanc.length ? barras([['Entradas', tE, 'ok'], ['Saídas', tS, 'bad']], A.money0) +
          (cE.length ? sub('Entradas por categoria') + barras(cE.map(([k, v]) => [k, v, 'ok']), A.money0) : '') +
          (cS.length ? sub('Saídas por categoria') + barras(cS.map(([k, v]) => [k, v, 'bad']), A.money0) : '') : '<div class="muted" style="margin-top:8px">Nenhum lançamento no período.</div>'));
    }
    box.innerHTML = html;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-csv]'); if (!b) return;
      const linhas = csv[b.dataset.csv]; if (!linhas) { A.toast('Ainda carregando…'); return; }
      const cel = v => { const s = String(v == null ? '' : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      A.download(`relatorio-${b.dataset.csv}-${P.de}-a-${P.ate}.csv`, '﻿' + linhas.map(l => l.map(cel).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    });
    if (!sb()) return;

    const nome = e => { if (!e) return 'Sem responsável'; if (e === 'sistema') return 'Sistema'; const m = membros.find(x => x.email === String(e).toLowerCase()); return (m && m.nome) || Sync.equipe.usuario(e); };
    const pinta = (id, html) => { const d = el.querySelector('#rel-' + id); if (d) d.innerHTML = html; };
    Promise.all([
      sb().from('tarefas').select('id,status,prioridade,responsavel,prazo,criado_em,concluida_em').limit(5000),
      sb().from('solicitacoes').select('id,tipo,status,criado_em,sla_vence_em').limit(5000),
      sb().from('solicitacao_historico').select('solicitacao_id,versao,acao,autor,em,sla:dados->>sla_vence_em')
        .in('acao', ['criada', 'nova_versao', 'aprovado', 'ajustes', 'rejeitado']).order('id').limit(20000),
      membros.length ? { data: membros } : sb().from('membros').select('email,nome,papel')
    ]).then(([rT, rS, rH, rM]) => {
      if (!el.isConnected) return;
      membros = (rM.data || []).map(m => Object.assign({}, m, { email: String(m.email).toLowerCase() }));
      const hoje = A.today();

      /* tarefas */
      if (rT.error) pinta('tarefas', bloco('tarefas', 'Tarefas', `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(rT.error))}</div>`));
      else {
        const todas = rT.data || [], aberta = t => t.status !== 'feito' && t.status !== 'cancelada';
        const criadas = todas.filter(t => noPer(t.criado_em)), concl = todas.filter(t => t.status === 'feito' && noPer(t.concluida_em));
        const atras = todas.filter(t => aberta(t) && t.prazo && t.prazo < hoje && t.prazo <= P.ate);
        const medio = concl.length ? concl.reduce((s, t) => s + (new Date(t.concluida_em) - new Date(t.criado_em)), 0) / concl.length : 0;
        const pessoas = [...new Set(criadas.concat(concl, atras).map(t => t.responsavel || ''))];
        const porResp = pessoas.map(e => { const m = membros.find(x => x.email === e); return [nome(e) + (m && m.papel === 'agente' ? ' (agente)' : ''),
          criadas.filter(t => (t.responsavel || '') === e).length, concl.filter(t => (t.responsavel || '') === e).length, atras.filter(t => (t.responsavel || '') === e).length]; })
          .sort((a, b) => (b[1] + b[2] + b[3]) - (a[1] + a[2] + a[3]));
        const pSt = contar(criadas, STT, 'status'), pPr = contar(criadas, PRI, 'prioridade');
        csv.tarefas = [['Bloco', 'Item', 'Quantidade', 'Concluídas no período', 'Atrasadas']]
          .concat(pSt.map(l => ['Criadas no período por status', l[0], l[1], '', '']), pPr.map(l => ['Criadas no período por prioridade', l[0], l[1], '', '']),
            porResp.map(r => ['Por responsável', r[0], r[1], r[2], r[3]]), [['Resumo', 'Tempo médio de conclusão (horas)', concl.length ? (medio / 36e5).toFixed(1) : '', concl.length, atras.length]]);
        pinta('tarefas', bloco('tarefas', 'Tarefas', kpis([['criadas', criadas.length], ['concluídas', concl.length, 'ok'], ['atrasadas', atras.length, atras.length ? 'bad' : ''], ['tempo médio p/ concluir', concl.length ? tempo(medio) : '—']]) +
          (criadas.length ? sub('Criadas no período por status') + barras(pSt) + sub('Criadas no período por prioridade') + barras(pPr) : '<div class="muted" style="margin-top:8px">Nenhuma tarefa criada no período.</div>') +
          (porResp.length ? sub('Por responsável (inclui os agentes)') + `<div class="table-wrap"><table><thead><tr><th>Responsável</th><th class="num">Criadas</th><th class="num">Concluídas</th><th class="num">Atrasadas</th></tr></thead><tbody>
            ${porResp.map(r => `<tr><td>${A.esc(r[0])}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td><td class="num${r[3] ? ' rel-bad' : ''}">${r[3]}</td></tr>`).join('')}</tbody></table></div>` : '') +
          '<div class="muted" style="font-size:12px;margin-top:8px">Atrasadas = abertas com prazo vencido até o fim do período.</div>'));
      }

      /* aprovações */
      if (rS.error || rH.error) pinta('aprov', bloco('aprovacoes', 'Aprovações', `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(rS.error || rH.error))}</div>`));
      else {
        const tipos = A.APR_TIPOS || [], sol = rS.data || [], hist = rH.data || [];
        const doPer = sol.filter(s => noPer(s.criado_em));
        // cada decisão é medida a partir do envio da mesma versão (criada ou nova_versao), com o SLA daquele envio
        const envios = {}; hist.forEach(h => { if (h.acao === 'criada' || h.acao === 'nova_versao') envios[h.solicitacao_id + ':' + h.versao] = h; });
        const dec = hist.filter(h => ['aprovado', 'ajustes', 'rejeitado'].includes(h.acao) && noPer(h.em)).map(h => {
          const ini = envios[h.solicitacao_id + ':' + h.versao]; if (!ini) return null;
          return { ms: new Date(h.em) - new Date(ini.em), ok: !ini.sla || new Date(h.em) <= new Date(ini.sla), autor: h.autor, acao: h.acao };
        }).filter(Boolean);
        const dentro = dec.filter(d => d.ok).length, fora = dec.length - dentro;
        const esperando = sol.filter(s => s.status === 'aguardando' && new Date(s.sla_vence_em) <= new Date()).length;
        const medio = dec.length ? dec.reduce((s, d) => s + d.ms, 0) / dec.length : 0;
        const pctSla = dec.length ? dentro / dec.length * 100 : 0;
        const pTipo = contar(doPer, tipos.map(t => [t[0], t[1], 'pur']), 'tipo'), pSt = contar(doPer, STA, 'status');
        const autores = [...new Set(dec.map(d => d.autor))].map(a => [nome(a), dec.filter(d => d.autor === a).length, 'pur']);
        csv.aprovacoes = [['Bloco', 'Item', 'Quantidade']]
          .concat(pTipo.map(l => ['Criadas no período por tipo', l[0], l[1]]), pSt.map(l => ['Criadas no período por status', l[0], l[1]]),
            autores.map(l => ['Decisões por CEO', l[0], l[1]]),
            [['Decisões', 'Decisões no período', dec.length], ['Decisões', 'Tempo médio de decisão (minutos)', dec.length ? Math.round(medio / 6e4) : ''],
             ['Decisões', 'Dentro do SLA de 2 h (%)', dec.length ? pctSla.toFixed(1) : ''], ['Decisões', 'Estouraram o SLA', fora], ['Agora', 'Aguardando com SLA estourado', esperando]]);
        pinta('aprov', bloco('aprovacoes', 'Aprovações', kpis([['solicitações', doPer.length], ['decisões', dec.length], ['tempo médio', dec.length ? tempo(medio) : '—'],
            ['dentro do SLA', dec.length ? A.pct(pctSla) : '—', dec.length && pctSla < 80 ? 'bad' : 'ok'], ['estouraram', fora, fora ? 'bad' : ''], ['aguardando estourado', esperando, esperando ? 'bad' : '']]) +
          (doPer.length ? sub('Criadas no período por tipo') + barras(pTipo) + sub('Criadas no período por status') + barras(pSt) : '<div class="muted" style="margin-top:8px">Nenhuma solicitação criada no período.</div>') +
          (autores.length ? sub('Decisões por CEO') + barras(autores) : '') +
          '<div class="muted" style="font-size:12px;margin-top:8px">SLA de 2 h úteis contado a cada versão enviada. Tempo médio em horas corridas.</div>'));
      }
    }).catch(e => { pinta('tarefas', bloco('tarefas', 'Tarefas', `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`)); pinta('aprov', ''); });
  };
})();
