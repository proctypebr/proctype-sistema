/* Aprovações: agentes e equipe pedem, o CEO decide. Toda gravação passa pelas funções do banco
   (supabase/fase1-aprovacoes.sql); a tela só lê e chama essas funções. Precisa do banco on-line. */
(function () {
  const A = App;
  // "demonstrativo" continua sendo o valor gravado no banco; só o rótulo mudou (prévia de site sempre passa por aprovação)
  const TIPOS = [['apresentacao', 'Apresentação'], ['demonstrativo', 'Prévia / demonstrativo'], ['orcamento', 'Orçamento'], ['contrato', 'Contrato']];
  App.APR_TIPOS = TIPOS;
  /* regra dos sócios: o agente não passa preço sem autorização. Só avisa; a aprovação do CEO é a autorização. */
  const temPreco = t => /R\$|\breais\b|\d,\d{2}(?!\d)/i.test(t || '');
  const AVISO_PRECO = 'Este texto tem preço. O agente não passa preços sem autorização dos sócios: só enviar ao cliente depois da aprovação do CEO.';
  const ligarAvisoPreco = (m, sel) => {
    const t = m.querySelector(sel), av = document.createElement('div');
    av.className = 'alert warn preco-aviso'; av.setAttribute('role', 'status'); av.textContent = AVISO_PRECO;
    t.after(av); const at = () => { av.hidden = !temPreco(t.value); }; t.addEventListener('input', at); at();
  };
  const STATUS = [['aguardando', 'Aguardando', 'warn'], ['ajustes', 'Ajustes solicitados', 'pur'], ['aprovado', 'Aprovado', 'ok'], ['enviado', 'Enviado ao cliente', 'lime'], ['rejeitado', 'Rejeitado', 'bad']];
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  const MAX = 20 * 1024 * 1024;
  let cache = null, membros = [], ouvindo = false;

  const sb = () => window.Sync && Sync.sb;
  const eu = () => (Sync.eu && Sync.eu.email) || '';
  const papel = () => Cargos.papel;
  const nro = n => 'APR-' + String(n).padStart(4, '0');
  const tipoNome = t => (TIPOS.find(x => x[0] === t) || [t, t])[1];
  const nomeDe = e => { const m = membros.find(x => x.email === e); return m && m.nome ? m.nome : (e === 'sistema' ? 'Sistema' : Sync.equipe.usuario(e || '')); };
  const dt = s => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const estourado = s => s.status === 'aguardando' && new Date(s.sla_vence_em) <= new Date();
  const ceos = () => membros.filter(m => m.papel === 'ceo');
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);

  function slaHtml(s) {
    if (s.status !== 'aguardando') return '<span class="muted">—</span>';
    if (estourado(s)) return `<span class="pill bad">estourado</span>`;
    const min = Math.round((new Date(s.sla_vence_em) - new Date()) / 6e4);
    return `<span class="mono" title="vence ${dt(s.sla_vence_em)} (horas úteis)">até ${dt(s.sla_vence_em)}</span>${min < 60 ? ' <span class="pill warn">' + min + ' min</span>' : ''}`;
  }
  /* pode decidir: CEO, não é quem criou; o aprovador indicado ou, com SLA vencido, qualquer CEO */
  const podeDecidir = s => papel() === 'ceo' && s.status === 'aguardando' && s.criado_por !== eu() && (s.aprovador === eu() || estourado(s));

  async function carregar() {
    const [r1, r2] = await Promise.all([
      sb().from('solicitacoes').select('*').order('numero', { ascending: false }).limit(500),
      sb().from('membros').select('email,nome,papel')
    ]);
    if (r1.error) throw r1.error;
    cache = r1.data || []; membros = r2.data || [];
    contador(); ouvir();
    return cache;
  }
  /* contador no menu: CEO/gerente veem o que aguarda decisão; os demais, o que voltou com ajustes */
  function contador() {
    const a = document.querySelector('#nav a[data-r="aprovacoes"]'); if (!a || !cache) return;
    const lista = ['ceo', 'gerente'].includes(papel()) ? cache.filter(s => s.status === 'aguardando') : cache.filter(s => s.status === 'ajustes' && s.criado_por === eu());
    let b = a.querySelector('.nav-badge');
    if (!lista.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'nav-badge'; a.appendChild(b); }
    b.textContent = lista.length; b.classList.toggle('bad', lista.some(estourado));
    b.setAttribute('aria-label', lista.length + ' pendentes');
  }
  function ouvir() {
    if (ouvindo || !sb()) return; ouvindo = true;
    sb().channel('solic-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitacoes' }, () => {
        carregar().then(() => {
          const ae = document.activeElement;
          const aberto = document.querySelector('#modal-root .modal-bg') || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName));
          if (/^#\/aprovacoes/.test(location.hash) && !aberto) A.refresh();
          else if (/^#\/(painel)?$/.test(location.hash || '#/')) A.refresh();
        }).catch(() => { });
      }).subscribe();
    setInterval(contador, 60000); // SLA muda de cor com o tempo
  }
  // carrega o contador assim que o login terminar
  const espera = setInterval(() => { if (sb() && Sync.eu) { clearInterval(espera); carregar().catch(e => console.warn('[aprovacoes]', msgErro(e))); } }, 1000);

  /* ---------- tela ---------- */
  A.routes.aprovacoes = function (el, params) {
    if (!sb()) { el.innerHTML = A.header('// vendas', 'Aprovações') + '<div class="alert warn">As aprovações precisam do banco on-line (Supabase) ligado.</div>'; return; }
    if (params.id) return detalhe(el, params.id);
    let modo = params.ver || (window.matchMedia('(max-width:760px)').matches ? 'cartoes' : 'lista');
    try { modo = params.ver || localStorage.getItem('apr-ver') || modo; } catch (e) { }
    el.innerHTML = A.header('// vendas · o CEO decide antes de ir ao cliente', 'Aprovações',
      `<div class="seg" role="group" aria-label="Modo de exibição"><button class="btn sm ${modo === 'lista' ? 'pri' : ''}" data-ver="lista" aria-pressed="${modo === 'lista'}">Lista</button><button class="btn sm ${modo === 'cartoes' ? 'pri' : ''}" data-ver="cartoes" aria-pressed="${modo === 'cartoes'}">Cartões</button></div>
       <button class="btn pri" id="nova">+ Nova solicitação</button>`) +
      `<div class="card filtros" style="margin-bottom:14px"><div class="filtros-g">
        <div class="field"><label for="f-tipo">Tipo</label><select id="f-tipo" data-f="tipo">${A.opts(TIPOS, params.tipo, 'Todos')}</select></div>
        <div class="field"><label for="f-status">Status</label><select id="f-status" data-f="status">${A.opts(STATUS.map(s => [s[0], s[1]]), params.status, 'Todos')}</select></div>
        <div class="field"><label for="f-aprov">Aprovador</label><select id="f-aprov" data-f="aprov"><option value="">Todos</option></select></div>
        <div class="field"><label for="f-cli">Cliente ou título</label><input id="f-cli" data-f="cli" value="${A.esc(params.cli || '')}" placeholder="buscar"></div>
        <div class="field"><label for="f-de">De</label><input id="f-de" type="date" data-f="de" value="${A.esc(params.de || '')}"></div>
        <div class="field"><label for="f-ate">Até</label><input id="f-ate" type="date" data-f="ate" value="${A.esc(params.ate || '')}"></div>
        <div class="field"><label>&nbsp;</label><button class="btn" id="limpar">Limpar</button></div>
      </div></div><div id="apr-lista"><div class="empty">Carregando…</div></div>`;

    const f = Object.assign({}, params);
    const urlFiltros = () => { const q = new URLSearchParams(); Object.keys(f).forEach(k => { if (f[k] && k !== 'id') q.set(k, f[k]); }); history.replaceState(null, '', '#/aprovacoes' + (q.toString() ? '?' + q : '')); };
    el.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { try { localStorage.setItem('apr-ver', b.dataset.ver); } catch (e) { } f.ver = b.dataset.ver; urlFiltros(); A.refresh(); });
    el.querySelectorAll('[data-f]').forEach(i => i.addEventListener(i.tagName === 'INPUT' && i.type !== 'date' ? 'input' : 'change', () => { f[i.dataset.f] = i.value.trim(); urlFiltros(); desenhar(); }));
    el.querySelector('#limpar').onclick = () => { history.replaceState(null, '', '#/aprovacoes'); A.refresh(); };
    el.querySelector('#nova').onclick = () => novaSolicitacao();

    function desenhar() {
      const box = el.querySelector('#apr-lista'); if (!box || !cache) return;
      const sel = el.querySelector('#f-aprov');
      if (sel.options.length === 1) sel.innerHTML = A.opts(ceos().map(c => [c.email, c.nome || Sync.equipe.usuario(c.email)]), f.aprov, 'Todos');
      const t = (f.cli || '').toLowerCase();
      const lista = cache.filter(s => (!f.tipo || s.tipo === f.tipo) && (!f.status || s.status === f.status) && (!f.aprov || s.aprovador === f.aprov)
        && (!t || (s.cliente_nome + ' ' + s.titulo).toLowerCase().includes(t))
        && (!f.de || s.criado_em.slice(0, 10) >= f.de) && (!f.ate || s.criado_em.slice(0, 10) <= f.ate));
      if (!lista.length) { box.innerHTML = `<div class="empty">${cache.length ? 'Nada com esses filtros.' : 'Nenhuma solicitação ainda.'}</div>`; return; }
      box.innerHTML = modo === 'cartoes'
        ? `<div class="apr-cards">${lista.map(s => `<a class="kcard apr-card ${estourado(s) ? 'late' : ''}" href="#/aprovacoes?id=${s.id}">
            <div class="meta mono">${A.esc(tipoNome(s.tipo).toUpperCase())} · ${nro(s.numero)}${s.versao > 1 ? ' · v' + s.versao : ''}</div>
            <b>${A.esc(s.cliente_nome)}</b><div class="meta">${A.esc(s.titulo)}</div>
            <div class="meta">${s.valor != null ? A.money(s.valor) : ''}${s.prazo ? ' · ' + A.fdateShort(s.prazo) : ''}</div>
            <div class="row" style="margin-top:6px">${A.pill(STATUS, s.status)}<span class="meta">${A.esc(nomeDe(s.aprovador))}</span></div>
            ${s.status === 'aguardando' ? `<div class="meta">SLA: ${slaHtml(s)}</div>` : ''}</a>`).join('')}</div>`
        : `<div class="card"><div class="table-wrap"><table><thead><tr><th>Nº</th><th>Tipo</th><th>Cliente / título</th><th class="num">Valor</th><th>Aprovador</th><th>Status</th><th>SLA</th></tr></thead><tbody>
            ${lista.map(s => `<tr class="click" data-id="${s.id}" tabindex="0"><td class="mono">${nro(s.numero)}</td><td>${A.esc(tipoNome(s.tipo))}</td>
              <td><b>${A.esc(s.cliente_nome)}</b><div class="muted">${A.esc(s.titulo)}${s.versao > 1 ? ' · v' + s.versao : ''}</div></td>
              <td class="num">${s.valor != null ? A.money(s.valor) : '—'}</td><td>${A.esc(nomeDe(s.aprovador))}</td><td>${A.pill(STATUS, s.status)}</td><td>${slaHtml(s)}</td></tr>`).join('')}
            </tbody></table></div></div>`;
      box.querySelectorAll('tr[data-id]').forEach(tr => {
        const abrir = () => { location.hash = '#/aprovacoes?id=' + tr.dataset.id; };
        tr.onclick = abrir; tr.onkeydown = e => { if (e.key === 'Enter') abrir(); };
      });
    }
    if (cache) desenhar();
    carregar().then(desenhar).catch(e => { const b = el.querySelector('#apr-lista'); if (b) b.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
  };

  /* ---------- detalhe ---------- */
  async function detalhe(el, id) {
    el.innerHTML = '<div class="empty">Carregando…</div>';
    let s, hist, anexos;
    try {
      if (!membros.length) await carregar();
      const [r1, r2, r3] = await Promise.all([
        sb().from('solicitacoes').select('*').eq('id', id).maybeSingle(),
        sb().from('solicitacao_historico').select('id,versao,acao,autor,comentario,em').eq('solicitacao_id', id).order('id'),
        sb().from('solicitacao_anexos').select('*').eq('solicitacao_id', id).order('versao').order('enviado_em')
      ]);
      if (r1.error) throw r1.error; s = r1.data; hist = r2.data || []; anexos = r3.data || [];
    } catch (e) { el.innerHTML = `<div class="alert bad">Não deu para abrir: ${A.esc(msgErro(e))}</div>`; return; }
    if (!s) { el.innerHTML = A.header('// aprovações', 'Não encontrada') + '<div class="alert warn">Solicitação não encontrada ou sem acesso. <a href="#/aprovacoes">Voltar</a></div>'; return; }

    const ACAO = { criada: 'criou (v1)', nova_versao: 'enviou nova versão', aprovado: 'aprovou', rejeitado: 'rejeitou', ajustes: 'pediu ajustes', enviado: 'marcou como enviado ao cliente', comentario: 'comentou', lembrete_1h: 'lembrete de 1 h útil enviado', sla_estourado: 'SLA estourado: o outro CEO também pode decidir', anexo_aberto: 'abriu anexo' };
    const versoes = [...new Set(anexos.map(a => a.versao))].sort((a, b) => b - a);
    const icone = m => /^image\//.test(m) ? 'IMG' : /pdf/.test(m) ? 'PDF' : /word/.test(m) ? 'DOCX' : /presentation/.test(m) ? 'PPTX' : /sheet/.test(m) ? 'XLSX' : 'ARQ';
    const podeComentar = ['ceo', 'gerente'].includes(papel()) || s.criado_por === eu();
    const podeEnviado = s.status === 'aprovado' && ['ceo', 'gerente', 'comercial'].includes(papel());
    const podeNovaVersao = s.status === 'ajustes' && (s.criado_por === eu() || papel() === 'gerente');
    const ultimoMotivo = hist.slice().reverse().find(h => h.acao === 'ajustes' || h.acao === 'rejeitado');

    el.innerHTML = A.header(`// ${nro(s.numero)} · ${tipoNome(s.tipo).toLowerCase()} · v${s.versao}`, A.esc(s.titulo),
      `<a class="btn" href="#/aprovacoes">‹ Voltar</a>${A.pill(STATUS, s.status)}`) +
      `<div class="grid g-side">
        <div class="stack">
          <div class="card">
            <div class="row between"><div><div class="lbl-sm">Cliente</div><b>${A.esc(s.cliente_nome)}</b>${A.cliente(s.cliente_id) ? ` · <a href="#/clientes">abrir clientes</a>` : ''}</div>
              <div><div class="lbl-sm">SLA</div>${slaHtml(s)}</div></div><hr>
            <div class="grid g2">
              <div><div class="lbl-sm">Valor</div>${s.valor != null ? A.money(s.valor) : '—'}</div>
              <div><div class="lbl-sm">Prazo</div>${A.fdate(s.prazo)}</div>
              <div><div class="lbl-sm">Aprovador</div>${A.esc(nomeDe(s.aprovador))}</div>
              <div><div class="lbl-sm">Responsável</div>${A.esc(s.responsavel)}</div>
              <div><div class="lbl-sm">Criado por</div>${A.esc(nomeDe(s.criado_por))} · ${dt(s.criado_em)}</div>
              ${s.decidido_por ? `<div><div class="lbl-sm">Decidido por</div>${A.esc(nomeDe(s.decidido_por))} · ${dt(s.decidido_em)}</div>` : ''}
            </div>
            ${ultimoMotivo && s.status !== 'aprovado' && s.status !== 'enviado' ? `<div class="alert ${s.status === 'rejeitado' ? 'bad' : 'warn'}" style="margin-top:12px"><b>Motivo:</b> ${A.esc(ultimoMotivo.comentario || '')}</div>` : ''}
          </div>
          <div class="card"><h3>Descrição</h3><p class="pre">${A.esc(s.descricao)}</p>${s.escopo ? `<h3 style="margin-top:14px">Escopo</h3><p class="pre">${A.esc(s.escopo)}</p>` : ''}</div>
          <div class="card"><div class="row between"><h3 style="margin:0">Texto de apoio (vai ao cliente)</h3><button class="btn sm" id="copiar">Copiar</button></div>
            ${temPreco(s.texto_apoio) ? '<div style="margin-top:8px"><span class="pill bad">Contém preço: só enviar após aprovação de CEO</span></div>' : ''}
            <p class="pre" style="margin-top:10px">${A.esc(s.texto_apoio)}</p>
            ${s.status === 'aguardando' || s.status === 'ajustes' ? '<div class="muted" style="font-size:12px">Ainda não aprovado: não envie ao cliente.</div>' : ''}</div>
          <div class="card"><h3>Anexos</h3>${versoes.length ? versoes.map(v => `<div class="lbl-sm" style="margin:8px 0 6px">Versão ${v}${v === s.versao ? ' (atual)' : ''}</div><div class="row">${anexos.filter(a => a.versao === v).map(a =>
              `<button class="btn sm" data-anexo="${A.esc(a.caminho)}" title="${A.esc(a.nome)}"><span class="pill">${icone(a.mime)}</span> ${A.esc(a.nome.length > 28 ? a.nome.slice(0, 26) + '…' : a.nome)}</button>`).join('')}</div>`).join('') : '<div class="muted">Sem anexos.</div>'}
            <div class="muted" style="font-size:12px;margin-top:8px">O link de cada anexo vale 10 minutos e a abertura fica registrada no histórico.</div></div>
        </div>
        <div class="stack">
          ${podeDecidir(s) ? `<div class="card"><h3>Decisão</h3>${s.aprovador !== eu() ? '<div class="alert warn" style="margin-bottom:10px">O SLA venceu: você pode decidir no lugar do aprovador indicado.</div>' : ''}
            <div class="row"><button class="btn lime" data-dec="aprovado">Aprovar</button><button class="btn" data-dec="ajustes">Pedir ajustes</button><button class="btn danger" data-dec="rejeitado">Rejeitar</button></div></div>` : ''}
          ${papel() === 'ceo' && s.status === 'aguardando' && !podeDecidir(s) && s.criado_por !== eu() ? `<div class="alert info">Quem decide é ${A.esc(nomeDe(s.aprovador))}. Se o SLA estourar, você também poderá decidir.</div>` : ''}
          ${podeEnviado ? `<div class="card"><h3>Envio ao cliente</h3><p class="muted">Depois de enviar o material ao cliente, registre aqui para fechar o ciclo.</p><button class="btn pri" id="enviado">Marcar como enviado ao cliente</button></div>` : ''}
          ${podeNovaVersao ? `<div class="card"><h3>Ajustes</h3><p class="muted">Corrija o que foi pedido e envie a versão ${s.versao + 1}. O SLA recomeça.</p><button class="btn pri" id="versao">Enviar nova versão</button></div>` : ''}
          ${podeComentar ? `<div class="card"><h3>Comentário</h3><label for="coment" class="sr-only">Comentário</label><textarea id="coment" maxlength="2000" placeholder="Escreva um comentário (não muda o status)"></textarea><div class="row" style="margin-top:8px;justify-content:flex-end"><button class="btn" id="comentar">Comentar</button></div></div>` : ''}
          <div class="card"><h3>Histórico</h3>${hist.map(h => `<div class="list-item"><div><div class="t">${A.esc(nomeDe(h.autor))} <span class="muted">${A.esc(ACAO[h.acao] || h.acao)}${h.acao === 'nova_versao' ? ' (v' + h.versao + ')' : ''}</span></div>
            ${h.comentario && h.acao !== 'anexo_aberto' ? `<div class="s">"${A.esc(h.comentario)}"</div>` : ''}<div class="s mono">${dt(h.em)}</div></div></div>`).join('') || '<div class="muted">Sem histórico.</div>'}</div>
        </div>
      </div>`;

    el.querySelector('#copiar').onclick = () => A.copy(s.texto_apoio);
    el.querySelectorAll('[data-anexo]').forEach(b => b.onclick = async () => {
      const w = window.open('', '_blank'); // abre já no clique (evita bloqueio de pop-up)
      const { data, error } = await sb().storage.from('aprovacoes').createSignedUrl(b.dataset.anexo, 600);
      if (error) { if (w) w.close(); A.toast('Erro ao abrir: ' + error.message); return; }
      if (w) { w.opener = null; w.location = data.signedUrl; } else location.href = data.signedUrl;
      sb().rpc('registrar_abertura_anexo', { p_id: s.id, p_caminho: b.dataset.anexo }).then(() => { });
    });
    el.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => decidir(s, b.dataset.dec));
    const bEnv = el.querySelector('#enviado');
    if (bEnv) bEnv.onclick = () => A.modal({ title: 'Enviado ao cliente', body: `<div class="field"><label for="obs">Observação (opcional)</label><input id="obs" name="obs" placeholder="ex.: enviado por WhatsApp às 15h"></div>`,
      buttons: [{ label: 'Cancelar' }, { label: 'Confirmar envio', cls: 'pri', onClick: (m, close) => { rpc('marcar_enviado', { p_id: s.id, p_comentario: A.formData(m).obs || null }, 'Marcado como enviado ✓', close); return false; } }] });
    const bVer = el.querySelector('#versao'); if (bVer) bVer.onclick = () => novaVersao(s);
    const bCom = el.querySelector('#comentar');
    if (bCom) bCom.onclick = () => { const t = el.querySelector('#coment').value.trim(); if (!t) { A.toast('Escreva o comentário'); return; } rpc('comentar_solicitacao', { p_id: s.id, p_texto: t }, 'Comentário registrado ✓'); };
  }

  async function rpc(fn, args, ok, close) {
    const { error } = await sb().rpc(fn, args);
    if (error) { A.toast('Não deu: ' + msgErro(error)); return false; }
    if (close) close();
    A.toast(ok); await carregar().catch(() => { }); A.refresh(); return true;
  }

  function decidir(s, acao) {
    const rot = { aprovado: 'Aprovar', ajustes: 'Pedir ajustes', rejeitado: 'Rejeitar' }[acao];
    A.modal({ title: rot + ' ' + nro(s.numero), body: `<p>${acao === 'aprovado' ? 'Confirma a aprovação? O material fica liberado para envio ao cliente.' : acao === 'rejeitado' ? 'Rejeitar encerra a solicitação. Um novo pedido vira nova solicitação.' : 'O pedido volta para quem criou, com o seu motivo.'}</p>
      <div class="field"><label for="mot">${acao === 'aprovado' ? 'Comentário (opcional)' : 'Motivo (obrigatório)'}</label><textarea id="mot" name="mot" maxlength="2000"></textarea></div>`,
      buttons: [{ label: 'Cancelar' }, { label: rot, cls: acao === 'rejeitado' ? 'danger' : 'pri', onClick: (m, close) => {
        const mot = A.formData(m).mot;
        if (acao !== 'aprovado' && !mot) { A.toast('Escreva o motivo'); return false; }
        rpc('decidir_solicitacao', { p_id: s.id, p_versao: s.versao, p_acao: acao, p_comentario: mot || null }, rot === 'Aprovar' ? 'Aprovado ✓' : 'Decisão registrada ✓', close);
        return false;
      } }] });
  }

  /* envia os arquivos para aprovacoes/<id>/v<versao>/ (nunca sobrescreve) */
  async function subir(id, versao, files) {
    const out = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i], ext = (f.name.split('.').pop() || '').toLowerCase(), mime = MIME[ext];
      const caminho = `${id}/v${versao}/${i + 1}-${A.fileSafe(f.name.replace(/\.[^.]+$/, '')).slice(0, 60) || 'arquivo'}.${ext}`;
      const { error } = await sb().storage.from('aprovacoes').upload(caminho, f, { upsert: false, contentType: mime });
      if (error) throw new Error('Anexo "' + f.name + '": ' + error.message);
      out.push({ caminho, nome: f.name, mime, tamanho: f.size });
    }
    return out;
  }
  function conferirArquivos(files) {
    for (const f of files) {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (!MIME[ext]) return `"${f.name}": tipo não aceito (use PNG, JPG, WebP, PDF, DOCX, PPTX ou XLSX)`;
      if (f.size > MAX) return `"${f.name}" passa de 20 MB`;
    }
    return '';
  }
  const campoArquivos = `<div class="field full"><label for="arq">Anexos (PNG, JPG, WebP, PDF, DOCX, PPTX, XLSX · até 20 MB cada)</label><input id="arq" type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.docx,.pptx,.xlsx"></div>`;

  function novaSolicitacao() {
    if (!membros.length) { A.toast('Carregando equipe… tente de novo'); carregar().catch(() => { }); return; }
    const aprov = ceos().filter(c => c.email !== eu());
    if (!aprov.length) { A.toast('Não há outro CEO para aprovar'); return; }
    if (!A.db.clientes.length) { A.toast('Cadastre o cliente ou lead antes'); return; }
    A.modal({ title: 'Nova solicitação de aprovação', wide: true, body: `<div class="form-grid">
        <div class="field"><label for="n-tipo">Tipo</label><select id="n-tipo" name="tipo" aria-describedby="n-tipo-dica">${A.opts(TIPOS, 'orcamento')}</select>
          <small id="n-tipo-dica" class="muted">Prévia de site para cliente sempre passa por aprovação antes de ser enviada.</small></div>
        <div class="field"><label for="n-cli">Cliente ou lead</label><select id="n-cli" name="cliente">${A.clienteOpts('', '— escolha —')}</select></div>
        <div class="field full"><label for="n-tit">Título (5 a 120 letras)</label><input id="n-tit" name="titulo" maxlength="120" placeholder="ex.: Proposta de site institucional"></div>
        <div class="field full"><label for="n-desc">Descrição (até 1000 letras)</label><textarea id="n-desc" name="descricao" maxlength="1000"></textarea></div>
        <div class="field full"><label for="n-txt">Texto de apoio (a mensagem que irá ao cliente)</label><textarea id="n-txt" name="texto_apoio" style="min-height:110px"></textarea></div>
        <div class="field"><label for="n-val">Valor (R$)</label><input id="n-val" name="valor" inputmode="decimal" placeholder="obrigatório em orçamento e contrato"></div>
        <div class="field"><label for="n-prz">Prazo</label><input id="n-prz" name="prazo" type="date"></div>
        <div class="field full"><label for="n-esc">Escopo (opcional)</label><input id="n-esc" name="escopo"></div>
        <div class="field"><label for="n-resp">Responsável</label><input id="n-resp" name="responsavel" value="${A.esc(nomeDe(eu()))}"></div>
        <div class="field"><label for="n-apr">Aprovador (CEO)</label><select id="n-apr" name="aprovador">${A.opts(aprov.map(c => [c.email, c.nome || Sync.equipe.usuario(c.email)]))}</select></div>
        ${campoArquivos}</div>`,
      onMount: m => ligarAvisoPreco(m, '#n-txt'),
      buttons: [{ label: 'Cancelar' }, { label: 'Enviar para aprovação', cls: 'pri', onClick: (m, close) => { enviarNova(m, close); return false; } }] });
  }
  async function enviarNova(m, close) {
    const d = A.formData(m), files = [...m.querySelector('#arq').files];
    const valor = d.valor ? A.num(d.valor) : null;
    const erro = !d.cliente ? 'Escolha o cliente' : (d.titulo.length < 5 ? 'Título curto demais' : !d.descricao ? 'Escreva a descrição' : !d.texto_apoio ? 'Escreva o texto de apoio'
      : (['orcamento', 'contrato'].includes(d.tipo) && (valor == null || !d.prazo)) ? 'Orçamento e contrato pedem valor e prazo' : !d.responsavel ? 'Informe o responsável' : conferirArquivos(files));
    if (erro) { A.toast(erro); return; }
    const b = m.querySelector('.modal-f .btn.pri'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      const id = crypto.randomUUID();
      const anexos = await subir(id, 1, files);
      const { data, error } = await sb().rpc('criar_solicitacao', { p_id: id, p_tipo: d.tipo, p_cliente_id: d.cliente, p_titulo: d.titulo, p_descricao: d.descricao,
        p_texto_apoio: d.texto_apoio, p_valor: valor, p_prazo: d.prazo || null, p_escopo: d.escopo || null, p_responsavel: d.responsavel, p_aprovador: d.aprovador,
        p_agente: null, p_anexos: anexos });
      if (error) throw error;
      close(); A.toast(nro(data) + ' enviada para aprovação ✓');
      await carregar().catch(() => { }); location.hash = '#/aprovacoes?id=' + id;
    } catch (e) { A.toast('Não deu: ' + msgErro(e)); b.disabled = false; b.textContent = 'Enviar para aprovação'; }
  }

  function novaVersao(s) {
    A.modal({ title: `Nova versão (v${s.versao + 1}) · ${nro(s.numero)}`, wide: true, body: `<div class="form-grid">
        <div class="field full"><label for="v-desc">Descrição</label><textarea id="v-desc" name="descricao" maxlength="1000">${A.esc(s.descricao)}</textarea></div>
        <div class="field full"><label for="v-txt">Texto de apoio</label><textarea id="v-txt" name="texto_apoio" style="min-height:110px">${A.esc(s.texto_apoio)}</textarea></div>
        <div class="field"><label for="v-val">Valor (R$)</label><input id="v-val" name="valor" inputmode="decimal" value="${s.valor != null ? A.esc(String(s.valor).replace('.', ',')) : ''}"></div>
        <div class="field"><label for="v-prz">Prazo</label><input id="v-prz" name="prazo" type="date" value="${A.esc(s.prazo || '')}"></div>
        <div class="field full"><label for="v-esc">Escopo</label><input id="v-esc" name="escopo" value="${A.esc(s.escopo || '')}"></div>
        ${campoArquivos}
        <div class="field full"><label for="v-com">O que mudou</label><input id="v-com" name="comentario" placeholder="ex.: valor de manutenção reduzido"></div></div>`,
      onMount: m => ligarAvisoPreco(m, '#v-txt'),
      buttons: [{ label: 'Cancelar' }, { label: 'Enviar nova versão', cls: 'pri', onClick: (m, close) => {
        (async () => {
          const d = A.formData(m), files = [...m.querySelector('#arq').files], erro = conferirArquivos(files);
          if (erro) { A.toast(erro); return; }
          const b = m.querySelector('.modal-f .btn.pri'); b.disabled = true; b.textContent = 'Enviando…';
          try {
            const anexos = await subir(s.id, s.versao + 1, files);
            const campos = { descricao: d.descricao, texto_apoio: d.texto_apoio, escopo: d.escopo };
            if (d.valor) campos.valor = A.num(d.valor); if (d.prazo) campos.prazo = d.prazo;
            const { error } = await sb().rpc('nova_versao', { p_id: s.id, p_campos: campos, p_anexos: anexos, p_comentario: d.comentario || null });
            if (error) throw error;
            close(); A.toast('Nova versão enviada ✓'); await carregar().catch(() => { }); A.refresh();
          } catch (e) { A.toast('Não deu: ' + msgErro(e)); b.disabled = false; b.textContent = 'Enviar nova versão'; }
        })();
        return false;
      } }] });
  }

  /* resumo para o bloco "Equipe e conteúdo" do Painel (js/painel-equipe.js): só lê */
  App.aprResumo = async function () {
    if (!cache) await carregar();
    const itens = cache.filter(s => s.status === 'aguardando').map(s => ({ numero: nro(s.numero), titulo: s.titulo, cliente: s.cliente_nome, tipo: tipoNome(s.tipo), aprovador: nomeDe(s.aprovador), est: estourado(s), vence: s.sla_vence_em }))
      .sort((a, b) => (b.est - a.est) || String(a.vence).localeCompare(String(b.vence)));
    return { itens, todas: cache.map(s => ({ titulo: s.titulo, status: s.status, numero: nro(s.numero) })) };
  };

  /* cartão no Painel */
  App.aprPainel = function (el) {
    if (!cache || !['ceo', 'gerente'].includes(papel())) return;
    const ag = cache.filter(s => s.status === 'aguardando'); if (!ag.length) return;
    const est = ag.filter(estourado).length;
    const d = document.createElement('a'); d.href = '#/aprovacoes?status=aguardando'; d.className = 'alert ' + (est ? 'bad' : 'warn') + ' row between'; d.style.cssText = 'margin-bottom:14px;text-decoration:none';
    d.innerHTML = `<span><b>${ag.length}</b> aguardando aprovação${est ? ` · <b>${est}</b> com SLA estourado` : ''}</span><span class="btn sm">Abrir aprovações</span>`;
    const top = el.querySelector('.topbar'); if (top) top.after(d);
  };
})();
