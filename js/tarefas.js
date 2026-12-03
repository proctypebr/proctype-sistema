/* Tarefas (Fase 2): lista e quadro por status, prioridade com cor, filtros, criar, editar e concluir.
   Grava direto na tabela "tarefas" (supabase/fase1-aprovacoes.sql). Quem garante é o RLS do banco:
   alterar = CEO/gerente, responsável ou quem criou; apagar = CEO/gerente ou quem criou. Aqui só espelha. */
(function () {
  const A = App;
  const PRI = [['urgente', 'Urgente', 'bad'], ['alta', 'Alta', 'warn'], ['media', 'Média', 'pur'], ['baixa', 'Baixa', '']];
  const ST = [['a_fazer', 'A fazer', 'warn'], ['fazendo', 'Fazendo', 'pur'], ['revisao', 'Revisão', ''], ['feito', 'Feito', 'ok'], ['cancelada', 'Cancelada', 'bad']];
  const COLS = ST.slice(0, 4);
  const PRAZO = [['hoje', 'Vence hoje'], ['semana', 'Próximos 7 dias'], ['atrasadas', 'Atrasadas']];
  const RANK = { urgente: 0, alta: 1, media: 2, baixa: 3 };
  let cache = null, membros = [], ouvindo = false;

  const sb = () => window.Sync && Sync.sb;
  const eu = () => ((Sync.eu && Sync.eu.email) || '').toLowerCase();
  const chefe = () => ['ceo', 'gerente'].includes(Cargos.papel);
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);
  const aberta = t => t.status !== 'feito' && t.status !== 'cancelada';
  const atrasada = t => aberta(t) && !!t.prazo && t.prazo < A.today();
  const topo = t => aberta(t) && (atrasada(t) || t.prioridade === 'urgente');
  const nomeDe = e => { if (!e) return 'Sem responsável'; const m = membros.find(x => x.email === e); return m && m.nome ? m.nome : Sync.equipe.usuario(e); };
  const podeEditar = t => chefe() || t.responsavel === eu() || t.criado_por === eu();
  const podeApagar = t => chefe() || t.criado_por === eu();
  const ordem = (a, b) => (aberta(b) - aberta(a)) || (topo(b) - topo(a)) || (RANK[a.prioridade] - RANK[b.prioridade])
    || (a.prazo || '9999').localeCompare(b.prazo || '9999') || String(a.criado_em).localeCompare(String(b.criado_em));
  const prazoTxt = t => !t.prazo ? 'sem prazo' : t.prazo === A.today() ? 'vence hoje' : (atrasada(t) ? 'venceu ' : 'até ') + A.fdateShort(t.prazo);
  const modalAberto = () => { const ae = document.activeElement; return document.querySelector('#modal-root .modal-bg') || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)); };

  async function carregar() {
    const [r1, r2] = await Promise.all([
      sb().from('tarefas').select('*').limit(2000),
      membros.length ? { data: membros } : sb().from('membros').select('email,nome,papel')
    ]);
    if (r1.error) throw r1.error;
    cache = r1.data || [];
    membros = (r2.data || []).map(m => Object.assign({}, m, { email: String(m.email).toLowerCase() }))
      .sort((a, b) => ((a.papel === 'agente') - (b.papel === 'agente')) || String(a.nome || a.email).localeCompare(String(b.nome || b.email)));
    contador(); ouvir();
    return cache;
  }
  const minhas = () => (cache || []).filter(t => t.responsavel === eu() && aberta(t));
  /* contador no menu: minhas tarefas urgentes ou atrasadas */
  function contador() {
    const a = document.querySelector('#nav a[data-r="tarefas"]'); if (!a || !cache) return;
    const lista = minhas().filter(topo);
    let b = a.querySelector('.nav-badge');
    if (!lista.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'nav-badge'; a.appendChild(b); }
    b.textContent = lista.length; b.classList.toggle('bad', lista.some(atrasada));
    b.setAttribute('aria-label', lista.length + ' urgentes ou atrasadas');
  }
  function ouvir() {
    if (ouvindo || !sb()) return; ouvindo = true;
    sb().channel('tarefas-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefas' }, () => {
        carregar().then(() => { if (!modalAberto() && /^#\/(tarefas|painel)?(\?|$)/.test(location.hash || '#/')) A.refresh(); }).catch(() => { });
      }).subscribe();
    setInterval(contador, 10 * 60000); // virada do dia muda o que está atrasado
  }
  const espera = setInterval(() => { if (sb() && Sync.eu) { clearInterval(espera); carregar().catch(e => console.warn('[tarefas]', msgErro(e))); } }, 1000);

  /* ---------- tela ---------- */
  A.routes.tarefas = function (el, params) {
    if (!sb()) { el.innerHTML = A.header('// operação', 'Tarefas') + '<div class="alert warn">As tarefas precisam do banco on-line (Supabase) ligado.</div>'; return; }
    const f = params; // filtros ficam no endereço (#/tarefas?resp=eu&prazo=hoje)
    let ver = f.ver;
    try { ver = ver || localStorage.getItem('tar-ver'); } catch (e) { }
    ver = ver === 'quadro' ? 'quadro' : 'lista';
    el.innerHTML = A.header('// operação · urgentes e atrasadas sempre no topo', 'Tarefas',
      `<div class="seg" role="group" aria-label="Modo de exibição">${[['lista', 'Lista'], ['quadro', 'Quadro']].map(([k, l]) => `<button class="btn sm ${ver === k ? 'pri' : ''}" data-ver="${k}" aria-pressed="${ver === k}">${l}</button>`).join('')}</div>
       <button class="btn pri" id="nova">+ Nova tarefa</button>`) +
      `<div class="card filtros" style="margin-bottom:14px"><div class="filtros-g">
        <div class="field"><label for="f-resp">Responsável</label><select id="f-resp" data-f="resp"></select></div>
        <div class="field"><label for="f-pri">Prioridade</label><select id="f-pri" data-f="pri">${A.opts(PRI.map(p => [p[0], p[1]]), f.pri, 'Todas')}</select></div>
        <div class="field"><label for="f-st">Status</label><select id="f-st" data-f="st">${A.opts(ST.map(s => [s[0], s[1]]), f.st, 'Abertas e feitas')}</select></div>
        <div class="field"><label for="f-prazo">Prazo</label><select id="f-prazo" data-f="prazo">${A.opts(PRAZO, f.prazo, 'Qualquer')}</select></div>
        <div class="field"><label for="f-cli">Cliente</label><select id="f-cli" data-f="cli">${A.clienteOpts(f.cli, 'Todos')}</select></div>
        <div class="field"><label for="f-q">Buscar</label><input id="f-q" data-f="q" value="${A.esc(f.q || '')}" placeholder="título ou descrição"></div>
        <div class="field"><label>&nbsp;</label><button class="btn" id="limpar">Limpar</button></div>
      </div></div><div id="tar-box" class="tar-box"><div class="empty">Carregando…</div></div>`;

    const urlFiltros = () => { const q = new URLSearchParams(); Object.keys(f).forEach(k => { if (f[k] && k !== 'id') q.set(k, f[k]); }); history.replaceState(null, '', '#/tarefas' + (q.toString() ? '?' + q : '')); };
    el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { try { localStorage.setItem('tar-ver', b.dataset.ver); } catch (e) { } f.ver = b.dataset.ver; urlFiltros(); A.refresh(); });
    el.querySelectorAll('[data-f]').forEach(i => i.addEventListener(i.tagName === 'INPUT' ? 'input' : 'change', () => { f[i.dataset.f] = i.value.trim(); urlFiltros(); desenhar(); }));
    el.querySelector('#limpar').onclick = () => { Object.keys(f).forEach(k => { if (k !== 'ver') delete f[k]; }); urlFiltros(); A.refresh(); };
    el.querySelector('#nova').onclick = () => editar(null);

    const box = el.querySelector('#tar-box');
    function passa(t) {
      const hoje = A.today();
      if (f.resp === 'eu' ? t.responsavel !== eu() : f.resp === 'nenhum' ? !!t.responsavel : f.resp && t.responsavel !== f.resp) return false;
      if (f.pri && t.prioridade !== f.pri) return false;
      if (f.st ? t.status !== f.st : t.status === 'cancelada') return false;
      if (f.prazo === 'hoje' && !(aberta(t) && t.prazo === hoje)) return false;
      if (f.prazo === 'semana' && !(aberta(t) && t.prazo && t.prazo >= hoje && t.prazo <= A.addDays(hoje, 6))) return false;
      if (f.prazo === 'atrasadas' && !atrasada(t)) return false;
      if (f.cli && t.cliente_id !== f.cli) return false;
      const q = (f.q || '').toLowerCase();
      return !q || (t.titulo + ' ' + (t.descricao || '')).toLowerCase().includes(q);
    }
    const meta = t => [t.cliente_id ? A.clienteNome(t.cliente_id) : '', nomeDe(t.responsavel), prazoTxt(t)].filter(Boolean).map(A.esc).join(' · ');
    const selStatus = t => podeEditar(t)
      ? `<select data-st="${t.id}" aria-label="Status de ${A.esc(t.titulo)}">${A.opts(ST.map(s => [s[0], s[1]]), t.status)}</select>`
      : A.pill(ST, t.status);
    const selos = t => `${A.pill(PRI, t.prioridade)}${atrasada(t) ? '<span class="pill bad">atrasada</span>' : ''}`;
    const titulo = t => `<button class="tar-t" data-abrir="${t.id}"><b>${A.esc(t.titulo)}</b><span class="meta">${meta(t)}</span></button>`;

    function desenhar() {
      if (!cache) return;
      const sel = el.querySelector('#f-resp');
      if (!sel.options.length) sel.innerHTML = A.opts([['eu', 'Minhas tarefas'], ['nenhum', 'Sem responsável']].concat(membros.map(m => [m.email, (m.nome || Sync.equipe.usuario(m.email)) + (m.papel === 'agente' ? ' (agente)' : '')])), f.resp, 'Todos');
      const lista = cache.filter(passa).sort(ordem);
      if (ver === 'quadro') {
        box.innerHTML = `<div class="kanban">${COLS.map(c => { const itens = lista.filter(t => t.status === c[0]); return `<section class="col" data-col="${c[0]}" aria-label="${c[1]}">
          <div class="col-h"><span>${c[1]}</span><span>${itens.length}</span></div>
          ${itens.map(t => `<div class="kcard tar-k pr-${t.prioridade} ${atrasada(t) ? 'late' : ''}" draggable="${podeEditar(t)}" data-id="${t.id}">${titulo(t)}
            <div class="row">${selos(t)}${selStatus(t)}</div></div>`).join('') || '<div class="muted" style="font-size:12px;padding:4px">Nada aqui.</div>'}</section>`; }).join('')}</div>
          ${f.st === 'cancelada' ? '<div class="muted">As canceladas aparecem só na lista.</div>' : ''}`;
        box.querySelectorAll('.kcard[draggable="true"]').forEach(k => { k.ondragstart = e => e.dataTransfer.setData('text', k.dataset.id); });
        box.querySelectorAll('.col').forEach(c => {
          c.ondragover = e => { e.preventDefault(); c.classList.add('drop'); };
          c.ondragleave = () => c.classList.remove('drop');
          c.ondrop = e => { e.preventDefault(); c.classList.remove('drop'); const t = cache.find(x => x.id === e.dataTransfer.getData('text')); if (t && t.status !== c.dataset.col) mudarStatus(t, c.dataset.col, desenhar); };
        });
      } else {
        box.innerHTML = lista.length ? `<div class="tar-lista">${lista.map(t => `<div class="tar-item pr-${t.prioridade} ${atrasada(t) ? 'late' : ''} ${aberta(t) ? '' : 'fechada'}">${titulo(t)}
            <div class="tar-acoes">${selos(t)}${selStatus(t)}${aberta(t) && podeEditar(t) ? `<button class="btn sm lime" data-concluir="${t.id}">Concluir</button>` : ''}</div></div>`).join('')}</div>`
          : `<div class="empty">${cache.length ? 'Nada com esses filtros.' : 'Nenhuma tarefa ainda. Crie a primeira em "+ Nova tarefa".'}</div>`;
      }
      box.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => { const t = cache.find(x => x.id === b.dataset.abrir); if (t) editar(t); });
      box.querySelectorAll('[data-st]').forEach(s => s.onchange = () => { const t = cache.find(x => x.id === s.dataset.st); if (t) mudarStatus(t, s.value, desenhar); });
      box.querySelectorAll('[data-concluir]').forEach(b => b.onclick = () => { const t = cache.find(x => x.id === b.dataset.concluir); if (t) mudarStatus(t, 'feito', desenhar); });
    }
    function abrirDoLink() {
      if (!f.id) return;
      const t = cache.find(x => x.id === f.id); delete f.id; urlFiltros();
      if (t) editar(t); else A.toast('Tarefa não encontrada (ou já apagada).');
    }
    if (cache) { desenhar(); abrirDoLink(); }
    carregar().then(() => { if (!box.isConnected) return; desenhar(); abrirDoLink(); })
      .catch(e => { box.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
  };

  /* muda o status na hora e desfaz se o banco recusar (o RLS ignora em silêncio: por isso o select) */
  async function mudarStatus(t, st, depois) {
    if (!podeEditar(t)) { A.toast('Só o responsável, quem criou ou um CEO/gerente pode mudar esta tarefa.'); return; }
    const antes = t.status; t.status = st; if (depois) depois();
    const { data, error } = await sb().from('tarefas').update({ status: st }).eq('id', t.id).select('*');
    if (error || !data || !data.length) { t.status = antes; if (depois) depois(); A.toast('Não deu para mudar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
    Object.assign(t, data[0]); contador(); if (depois) depois();
    if (st === 'feito') A.toast('Tarefa concluída ✓');
  }

  /* ---------- criar / editar ---------- */
  function editar(t) {
    const novo = !t, pode = novo || podeEditar(t), dis = pode ? '' : ' disabled';
    t = t || { titulo: '', descricao: '', prioridade: 'media', status: 'a_fazer', responsavel: eu(), prazo: '', cliente_id: '', projeto_id: '' };
    const projetos = (A.db.projetos || []).map(p => [p.id, p.titulo]);
    const pessoas = membros.map(m => [m.email, (m.nome || Sync.equipe.usuario(m.email)) + (m.papel === 'agente' ? ' (agente)' : '')]);
    const dt = s => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const body = `${!pode ? '<div class="alert info" style="margin-bottom:12px">Só leitura: quem altera é o responsável, quem criou ou um CEO/gerente.</div>' : ''}
      <div class="field"><label for="t-titulo">Título *</label><input id="t-titulo" name="titulo" required minlength="3" maxlength="160" value="${A.esc(t.titulo)}"${dis}></div>
      <div class="grid g2">
        <div class="field"><label for="t-pri">Prioridade</label><select id="t-pri" name="prioridade"${dis}>${A.opts(PRI.map(p => [p[0], p[1]]), t.prioridade)}</select></div>
        ${novo ? '' : `<div class="field"><label for="t-st">Status</label><select id="t-st" name="status"${dis}>${A.opts(ST.map(s => [s[0], s[1]]), t.status)}</select></div>`}
        <div class="field"><label for="t-resp">Responsável</label><select id="t-resp" name="responsavel"${dis}>${A.opts(pessoas, t.responsavel, 'Sem responsável')}</select></div>
        <div class="field"><label for="t-prazo">Prazo</label><input id="t-prazo" type="date" name="prazo" value="${A.esc(t.prazo || '')}"${dis}></div>
        <div class="field"><label for="t-cli">Cliente</label><select id="t-cli" name="cliente_id"${dis}>${A.clienteOpts(t.cliente_id || '')}</select></div>
        <div class="field"><label for="t-proj">Serviço</label><select id="t-proj" name="projeto_id"${dis}>${A.opts(projetos, t.projeto_id || '', '— sem serviço —')}</select></div>
      </div>
      <div class="field"><label for="t-desc">Descrição</label><textarea id="t-desc" name="descricao" maxlength="4000" rows="4"${dis}>${A.esc(t.descricao || '')}</textarea></div>
      ${novo ? '' : `<div class="muted" style="font-size:12px">Criada por ${A.esc(nomeDe(t.criado_por))} em ${dt(t.criado_em)}${t.concluida_em ? ' · concluída em ' + dt(t.concluida_em) : ''}</div>`}`;
    const salvar = async (m, close, extra) => {
      const d = A.formData(m);
      if (d.titulo.length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#t-titulo').focus(); return; }
      const reg = Object.assign({ titulo: d.titulo, descricao: d.descricao || null, prioridade: d.prioridade, responsavel: d.responsavel || null,
        prazo: d.prazo || null, cliente_id: d.cliente_id || null, projeto_id: d.projeto_id || null }, novo ? { criado_por: eu() } : { status: d.status }, extra || {});
      const q = novo ? sb().from('tarefas').insert(reg).select('*') : sb().from('tarefas').update(reg).eq('id', t.id).select('*');
      const { data, error } = await q;
      if (error || !data || !data.length) { A.toast('Não deu para salvar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
      if (novo) cache.push(data[0]); else Object.assign(t, data[0]);
      close(); contador(); A.toast(novo ? 'Tarefa criada ✓' : 'Tarefa salva ✓'); if (/^#\/tarefas/.test(location.hash)) A.refresh();
    };
    A.modal({
      title: novo ? 'Nova tarefa' : 'Tarefa', wide: true, body,
      left: !novo && podeApagar(t) ? [{ label: 'Excluir', cls: 'danger', onClick: (m, close) => { close(); A.confirmBox(`Excluir a tarefa "${A.esc(t.titulo)}"? Não dá para desfazer.`, () => apagar(t)); return false; } }] : [],
      buttons: !pode ? [{ label: 'Fechar' }] : [{ label: 'Cancelar' }]
        .concat(!novo && aberta(t) ? [{ label: 'Salvar e concluir', cls: 'lime', onClick: (m, close) => { salvar(m, close, { status: 'feito' }); return false; } }] : [])
        .concat([{ label: novo ? 'Criar tarefa' : 'Salvar', cls: 'pri', onClick: (m, close) => { salvar(m, close); return false; } }])
    });
  }
  async function apagar(t) {
    const { data, error } = await sb().from('tarefas').delete().eq('id', t.id).select('id');
    if (error || !data || !data.length) { A.toast('Não deu para excluir: ' + (error ? msgErro(error) : 'sem permissão')); return; }
    cache = cache.filter(x => x.id !== t.id); contador(); A.toast('Tarefa excluída'); A.refresh();
  }

  /* resumo para o bloco "Equipe e conteúdo" do Painel (js/painel-equipe.js): tarefas abertas dos sócios (CEOs), só lê */
  App.tarResumo = async function () {
    if (!cache) await carregar();
    const socios = membros.filter(m => m.papel === 'ceo').map(m => m.email);
    const itens = cache.filter(t => aberta(t) && socios.includes(t.responsavel)).sort(ordem)
      .map(t => ({ titulo: t.titulo, resp: nomeDe(t.responsavel), prazo: prazoTxt(t), prio: (PRI.find(p => p[0] === t.prioridade) || [0, t.prioridade])[1], atrasada: atrasada(t) }));
    return { itens, temSocios: socios.length > 0 };
  };

  /* ---------- cartão "Minhas tarefas" no Painel ---------- */
  App.tarPainel = function (el) {
    if (!sb() || !Sync.eu) return;
    const card = document.createElement('div'); card.className = 'card tar-painel'; card.style.marginBottom = '14px';
    const pintar = () => {
      const m = minhas(), hoje = A.today();
      const k = [['urgentes', m.filter(t => t.prioridade === 'urgente').length, 'pri=urgente'], ['atrasadas', m.filter(atrasada).length, 'prazo=atrasadas'], ['para hoje', m.filter(t => t.prazo === hoje).length, 'prazo=hoje']];
      card.innerHTML = `<div class="row between"><h3 style="margin:0">Minhas tarefas</h3><a class="btn sm" href="#/tarefas?resp=eu">Abrir (${m.length} abertas)</a></div>
        <div class="tar-kpis">${k.map(([l, n, q], i) => `<a href="#/tarefas?resp=eu&${q}" class="${n && i < 2 ? 'bad' : ''}"><span class="val">${n}</span><span class="lbl">${l}</span></a>`).join('')}</div>`;
    };
    const g = el.querySelector('.grid'); if (!g) return; g.before(card);
    if (cache) pintar(); else { card.innerHTML = '<h3 style="margin:0">Minhas tarefas</h3><div class="muted">Carregando…</div>'; carregar().then(pintar).catch(() => card.remove()); }
  };
})();
