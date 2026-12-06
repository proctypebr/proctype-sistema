/* Sala de debate (Fase 2): chat assíncrono por tópicos, 1 ideia por mensagem.
   NÃO é ao vivo segundo a segundo: as mensagens chegam pelo realtime do
   Supabase e há um botão "Atualizar"; ninguém fica a sondar o banco.
   Economia de tokens (vault, "Economia de Tokens"): mensagem com no máximo
   400 caracteres, 1 ideia por mensagem, só as últimas 100 mensagens de um
   tópico, resumo do tópico no topo. Quem garante é o RLS do banco
   (supabase/fase2-sala.sql): membros leem e escrevem mensagens; só
   CEO/gerente criam tópicos e decidem; ninguém edita nem apaga mensagem.
   Aqui só espelha.
   Fase 2.1 (ao vivo): o modo ao vivo é só na tela, sem mudar o banco.
   O tópico continua com status aberta/decidida/arquivada; "ao vivo" é um
   interruptor local (localStorage): sem botão Atualizar, as mensagens
   chegam pelo realtime e a tela rola sozinha, com indicador de atividade.
   Ao vivo gasta mais tokens no Claude Code — use sessões curtas.
   Fase 2.2 (chat do Caju automático): na primeira vez que um CEO
   abre a Sala, o tópico permanente "Chat de trabalho — Caju" é
   criado sozinho, se ainda não existir — ver garantirChatCaju().
   Ninguém precisa de criar o tópico à mão. O Caju continua sem
   escrever direto no banco: as respostas dele chegam à Sala
   copiadas pelo CEO ou pela rotina do Diretor (ver
   docs/automacao-caju.md).
   Menções no texto da mensagem — @caju, @diretor, @todos — são
   só destaque visual nesta tela (ver destacarMencoes): a ordem
   vai para quem a menção indica, mas quem responde é quem está
   a vigiar o tópico, não a menção em si. */
(function () {
  const A = App;
  const MAX_MSG = 400;
  const LIMITE = 100;
  const CAJU_TEMA = 'trabalho caju';
  const CAJU_TITULO = 'Chat de trabalho — Caju';
  const CAJU_ABERTURA = 'Olá, Yerardo e Natan. Este é o meu chat de trabalho na Sala: aqui respondo às vossas perguntas e às do Diretor, em vez de responder só no Muse. Escrevam aqui e eu respondo aqui. Só vocês os dois decidem — eu debato e sintetizo.'; // 227 caracteres, dentro do limite de 400
  let chatCajuTentado = false;
  const ST = [['aberta', 'Aberta', 'pur'], ['decidida', 'Decidida', 'ok'], ['arquivada', 'Arquivada', '']];
  let topicos = null, msgs = null, membros = [], ouvindo = false, topicoId = null;
  let aoVivo = false, ultimaMsgEm = null;
  try { aoVivo = localStorage.getItem('sala-ao-vivo') === '1'; } catch (e) { }
  const minsDesde = ts => ts ? Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 60000)) : null;

  const sb = () => window.Sync && Sync.sb;
  const eu = () => ((Sync.eu && Sync.eu.email) || '').toLowerCase();
  const chefe = () => ['ceo', 'gerente'].includes(Cargos.papel);
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);
  const nomeDe = e => { if (!e) return 'Sem nome'; const m = membros.find(x => x.email === e); return m && m.nome ? m.nome : Sync.equipe.usuario(e); };
  /* Menções @caju, @diretor e @todos: só destaque visual. O texto
     continua a ser texto simples na mensagem (nada muda no banco);
     a menção indica para quem vai a ordem, mas não chama ninguém
     sozinha — ver docs/automacao-caju.md. Negrito + sublinhado, sem
     cor, para ler bem nos dois fundos do balão (roxo e cinzento). */
  const destacarMencoes = t => A.esc(t).replace(/@(caju|diretor|todos)\b/gi, '<b style="text-decoration:underline">$&</b>');
  const modalAberto = () => { const ae = document.activeElement; return document.querySelector('#modal-root .modal-bg') || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)); };
  const topico = () => (topicos || []).find(t => t.id === topicoId) || null;
  const dataCurta = s => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

  async function carregarTopicos() {
    const [r1, r2] = await Promise.all([
      sb().from('sala_topicos').select('*').order('criado_em', { ascending: false }).limit(100),
      membros.length ? { data: membros } : sb().from('membros').select('email,nome,papel')
    ]);
    if (r1.error) throw r1.error;
    topicos = r1.data || [];
    membros = (r2.data || []).map(m => Object.assign({}, m, { email: String(m.email).toLowerCase() }))
      .sort((a, b) => ((a.papel === 'agente') - (b.papel === 'agente')) || String(a.nome || a.email).localeCompare(String(b.nome || b.email)));
    if (!topicoId && topicos.length) topicoId = topicos.find(t => t.status === 'aberta') ? topicos.find(t => t.status === 'aberta').id : topicos[0].id;
    garantirChatCaju(); // não bloqueia: cria o chat do Caju em segundo plano, se faltar
    return topicos;
  }

  /* ---------- chat do Caju automático (Fase 2.2) ----------
     Na primeira vez que um CEO abre a Sala, cria sozinho o tópico
     permanente "Chat de trabalho — Caju" (tema "trabalho caju"),
     se ainda não existir — sem ninguém ter de o criar à mão.
     - Corre só para CEO/gerente: o RLS só deixa criar tópicos quem
       tem esse papel. Usa a sessão autenticada de quem está logado;
       não há nenhuma chave, senha ou token aqui.
     - Nunca duplica: procura primeiro na lista já carregada e
       depois no banco, pelo tema; reutiliza o tópico aberto que
       encontrar. Guarda o id em localStorage para não voltar a
       perguntar ao banco em cada abertura da Sala.
     - A mensagem de abertura só é escrita se o tópico ainda não
       tem nenhuma mensagem. Nota honesta: o banco carimba o autor
       com o e-mail de quem está logado (trigger
       sala_mensagens_carimbo, RLS: autor = meu_email()), por isso
       a abertura é escrita pela sessão do CEO, com autor_nome
       "Caju" — é o texto do Caju, copiado para a Sala, como as
       outras respostas dele. Ver docs/automacao-caju.md.
     - Se falhar (sem rede, sem permissão), só regista um aviso na
       consola: a Sala continua a funcionar e tenta de novo na
       próxima abertura. */
  async function garantirChatCaju() {
    if (chatCajuTentado || !sb()) return;
    chatCajuTentado = true;
    try {
      if (!chefe()) return; // dentro do try: se Cargos ainda não carregou, falha em silêncio e tenta na próxima abertura
      const okId = (() => { try { return localStorage.getItem('sala-caju-ok'); } catch (e) { return null; } })();
      let topicoCaju = (topicos || []).find(t => t.tema === CAJU_TEMA && t.status === 'aberta') || null;
      if (topicoCaju && topicoCaju.id === okId) return; // já garantido neste navegador
      if (!topicoCaju) {
        const ex = await sb().from('sala_topicos').select('id,titulo,status').eq('tema', CAJU_TEMA).order('criado_em', { ascending: false }).limit(1);
        if (ex.error) throw ex.error;
        topicoCaju = (ex.data || []).find(t => t.status === 'aberta') || (ex.data || [])[0] || null;
      }
      if (!topicoCaju) {
        const ins = await sb().from('sala_topicos').insert({ titulo: CAJU_TITULO, tema: CAJU_TEMA, criado_por: eu() }).select('*');
        if (ins.error || !ins.data || !ins.data.length) throw ins.error || new Error('sem permissão para criar o tópico');
        topicoCaju = ins.data[0];
        topicos.unshift(topicoCaju); // o realtime volta a carregar a lista e repõe a ordem
      }
      const ja = await sb().from('sala_mensagens').select('id').eq('topico_id', topicoCaju.id).limit(1);
      if (ja.error) throw ja.error;
      if (!(ja.data || []).length) {
        const m = await sb().from('sala_mensagens').insert({ topico_id: topicoCaju.id, autor: eu(), autor_nome: 'Caju', texto: CAJU_ABERTURA }).select('*');
        if (m.error || !m.data || !m.data.length) throw m.error || new Error('sem permissão para escrever a abertura');
      }
      try { localStorage.setItem('sala-caju-ok', topicoCaju.id); } catch (e) { }
    } catch (e) { console.warn('[sala] chat do Caju não foi criado automaticamente:', msgErro(e)); }
  }
  async function carregarMsgs() {
    if (!topicoId) { msgs = []; return msgs; }
    const r = await sb().from('sala_mensagens').select('*').eq('topico_id', topicoId)
      .order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(LIMITE);
    if (r.error) throw r.error;
    msgs = (r.data || []).reverse(); // as últimas 100, na ordem em que foram escritas
    if (msgs.length) ultimaMsgEm = msgs[msgs.length - 1].criado_em;
    return msgs;
  }
  function ouvir() {
    if (ouvindo || !sb()) return; ouvindo = true;
    sb().channel('sala-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sala_topicos' }, () => {
        carregarTopicos().then(() => { if (!modalAberto() && /^#\/(sala|painel)?(\?|$)/.test(location.hash || '#/')) A.refresh(); }).catch(() => { });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sala_mensagens' }, () => {
        ultimaMsgEm = new Date().toISOString();
        carregarMsgs().then(() => { if (!modalAberto() && /^#\/sala/.test(location.hash || '')) A.refresh(); }).catch(() => { });
      }).subscribe();
  }
  const espera = setInterval(() => { if (sb() && Sync.eu) { clearInterval(espera); carregarTopicos().catch(e => console.warn('[sala]', msgErro(e))); ouvir(); } }, 1000);

  /* ---------- tela ---------- */
  A.routes.sala = function (el, params) {
    if (!sb()) { el.innerHTML = A.header('// operação', 'Sala de debate') + '<div class="alert warn">A sala de debate precisa do banco on-line (Supabase) ligado.</div>'; return; }
    if (params && params.id) topicoId = params.id;
    el.innerHTML = A.header(aoVivo ? '// operação · AO VIVO — mensagens chegam sozinhas, sem Atualizar' : '// operação · chat assíncrono — 1 ideia por mensagem, até 400 caracteres', 'Sala de debate',
      (aoVivo ? '' : `<button class="btn" id="sala-atualizar">Atualizar</button> `) +
      `<button class="btn" id="sala-aovivo">${aoVivo ? '● Ao vivo' : '○ Ao vivo'}</button>` +
      (chefe() ? ` <button class="btn pri" id="sala-novo">+ Novo tópico</button>` : '')) +
      `<div class="card" style="margin-bottom:14px"><div class="muted" style="font-size:12px">${aoVivo ? '● AO VIVO: as mensagens chegam sozinhas, sem botão Atualizar. Feche a sessão em até 30 minutos — ao vivo gasta mais tokens no Claude Code. Só as últimas 100 mensagens são carregadas.' : 'Como funciona: um tópico por decisão. Cada um escreve quando puder, sem pressa e sem ficar on-line ao mesmo tempo. Só as últimas 100 mensagens são carregadas. Quando a decisão estiver madura, um CEO/gerente regista-a no botão “Decidir”. Para conversar na hora, ligue o “Ao vivo” acima.'}</div></div>` +
      `<div id="sala-topicos" class="card" style="margin-bottom:14px"><div class="empty">Carregando tópicos…</div></div>` +
      `<div id="sala-chat"><div class="empty">Escolha um tópico acima.</div></div>`;

    const btnAt = el.querySelector('#sala-atualizar'); if (btnAt) btnAt.onclick = () => A.refresh();
    el.querySelector('#sala-aovivo').onclick = () => { aoVivo = !aoVivo; try { localStorage.setItem('sala-ao-vivo', aoVivo ? '1' : '0'); } catch (e) { } A.refresh(); };
    const btnNovo = el.querySelector('#sala-novo');
    if (btnNovo) btnNovo.onclick = () => novoTopico();

    const boxTopicos = el.querySelector('#sala-topicos');
    const boxChat = el.querySelector('#sala-chat');

    function desenharTopicos() {
      if (!topicos) return;
      boxTopicos.innerHTML = topicos.length
        ? `<div class="tar-lista">${topicos.map(t => `<div class="tar-item ${t.id === topicoId ? '' : 'fechada'}"><button class="tar-t" data-topico="${t.id}"><b>${A.esc(t.titulo)}</b><span class="meta">${A.esc(t.tema || 'sem tema')} · ${A.esc(nomeDe(t.criado_por))} · ${dataCurta(t.criado_em)}</span></button><div class="tar-acoes">${A.pill(ST, t.status)}</div></div>`).join('')}</div>`
        : `<div class="empty">Nenhum tópico ainda. ${chefe() ? 'Crie o primeiro em “+ Novo tópico”.' : 'Um CEO/gerente cria o primeiro tópico.'}</div>`;
      boxTopicos.querySelectorAll('[data-topico]').forEach(b => b.onclick = () => { topicoId = b.dataset.topico; try { localStorage.setItem('sala-topico', topicoId); } catch (e) { } desenharTopicos(); desenharChat(); carregarMsgs().then(desenharChat).catch(e => { boxChat.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; }); });
    }
    function desenharChat() {
      const t = topico();
      if (!t) { boxChat.innerHTML = `<div class="empty">Escolha um tópico acima.</div>`; return; }
      const aberta = t.status === 'aberta';
      const lista = (msgs || []).map(m => {
        const minha = m.autor === eu();
        return `<div style="display:flex;justify-content:${minha ? 'flex-end' : 'flex-start'};margin:6px 0"><div style="max-width:80%;padding:8px 12px;border-radius:12px;background:${minha ? '#5D16EC' : '#eee'};color:${minha ? '#fff' : '#111'}"><div style="font-size:12px;opacity:.8">${A.esc(m.autor_nome || nomeDe(m.autor))} · ${dataCurta(m.criado_em)}</div><div>${destacarMencoes(m.texto)}</div></div></div>`;
      }).join('');
      boxChat.innerHTML = `<div class="card" style="margin-bottom:14px">
          <div class="row between"><h3 style="margin:0">${A.esc(t.titulo)}</h3>${A.pill(ST, t.status)}</div>
          <div class="muted" style="font-size:12px;margin-top:6px">Tema: ${A.esc(t.tema || '—')} · Criado por ${A.esc(nomeDe(t.criado_por))} em ${dataCurta(t.criado_em)} · ${(msgs || []).length} mensagem(ns) nesta tela (últimas ${LIMITE})</div>
          ${t.status === 'decidida' ? `<div class="alert ok" style="margin-top:10px"><b>Decisão:</b> ${A.esc(t.decisao || '—')} <span class="muted">— ${A.esc(nomeDe(t.decidido_por))} em ${dataCurta(t.decidido_em)}</span></div>` : ''}
          ${aoVivo && aberta ? `<div class="alert ok" style="margin-top:10px">● AO VIVO${(() => { const m = minsDesde(ultimaMsgEm); return m === null ? ' — nenhuma mensagem ainda' : (m < 1 ? ' — atividade agora mesmo, alguém escreveu há pouco' : ' — última mensagem há ' + m + ' min'); })()}</div>` : ''}
          <div style="margin-top:10px">${aberta && chefe() ? `<button class="btn pri" id="sala-decidir">Decidir</button> ` : ''}${aberta && chefe() ? `<button class="btn" id="sala-arquivar">Arquivar</button>` : ''}${!aberta ? `<span class="muted" style="font-size:12px">Tópico ${t.status === 'decidida' ? 'decidido' : 'arquivado'}: não aceita novas mensagens.</span>` : ''}</div>
        </div>
        <div class="card" style="margin-bottom:14px"><div id="sala-msgs">${lista || '<div class="empty">Nenhuma mensagem ainda. Escreva a primeira abaixo.</div>'}</div></div>
        ${aberta ? `<div class="card"><div class="field"><label for="sala-texto">Sua mensagem (1 ideia, até ${MAX_MSG} caracteres)</label><textarea id="sala-texto" maxlength="${MAX_MSG}" rows="3" placeholder="Escreva 1 ideia por mensagem…"></textarea><div class="muted" style="font-size:12px"><span id="sala-cont">0</span>/${MAX_MSG}</div></div><button class="btn pri" id="sala-enviar">Enviar</button></div>` : ''}`;
      const txt = boxChat.querySelector('#sala-texto');
      if (txt) {
        txt.addEventListener('input', () => { boxChat.querySelector('#sala-cont').textContent = txt.value.length; });
        boxChat.querySelector('#sala-enviar').onclick = () => enviar(txt);
        txt.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') enviar(txt); });
      }
      const btnDec = boxChat.querySelector('#sala-decidir');
      if (btnDec) btnDec.onclick = () => decidir(t, false);
      const btnArq = boxChat.querySelector('#sala-arquivar');
      if (btnArq) btnArq.onclick = () => decidir(t, true);
      const fim = boxChat.querySelector('#sala-msgs');
      if (fim) fim.scrollTop = fim.scrollHeight;
    }
    async function enviar(txt) {
      const texto = (txt.value || '').trim();
      if (!texto) { A.toast('Escreva a mensagem antes de enviar.'); txt.focus(); return; }
      if (texto.length > MAX_MSG) { A.toast('Mensagem com mais de ' + MAX_MSG + ' caracteres. Divida em 2 mensagens.'); return; }
      const { data, error } = await sb().from('sala_mensagens').insert({ topico_id: topicoId, autor: eu(), autor_nome: nomeDe(eu()), texto }).select('*');
      if (error || !data || !data.length) { A.toast('Não deu para enviar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
      msgs.push(data[0]); txt.value = ''; desenharChat(); A.toast('Mensagem enviada ✓');
    }
    if (topicos) { desenharTopicos(); if (topicoId) carregarMsgs().then(desenharChat).catch(e => { boxChat.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; }); else desenharChat(); }
    carregarTopicos().then(() => { if (!boxTopicos.isConnected) return; desenharTopicos(); return carregarMsgs(); }).then(() => { if (boxChat.isConnected) desenharChat(); })
      .catch(e => { boxTopicos.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
  };

  /* ---------- criar tópico (só CEO/gerente; o RLS confirma) ---------- */
  function novoTopico() {
    if (!chefe()) { A.toast('Só um CEO/gerente cria tópicos.'); return; }
    const body = `<div class="field"><label for="s-titulo">Título *</label><input id="s-titulo" name="titulo" required minlength="3" maxlength="160" placeholder="Ex.: Planejamento 2027 – Prioridade nº 1"></div>
      <div class="field"><label for="s-tema">Tema</label><input id="s-tema" name="tema" maxlength="80" placeholder="Ex.: planejamento 2027"></div>`;
    A.modal({
      title: 'Novo tópico', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Criar tópico', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        if ((d.titulo || '').trim().length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        const { data, error } = await sb().from('sala_topicos').insert({ titulo: d.titulo.trim(), tema: (d.tema || '').trim() || null, criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão')); return false; }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Tópico criado ✓'); if (/^#\/sala/.test(location.hash)) A.refresh();
        return false;
      } }]
    });
  }

  /* ---------- decidir / arquivar (só CEO/gerente) ---------- */
  function decidir(t, arquivar) {
    if (!chefe()) { A.toast('Só um CEO/gerente decide.'); return; }
    if (arquivar) {
      A.confirmBox(`Arquivar o tópico "${A.esc(t.titulo)}"? Ele fica só para consulta.`, async () => {
        const { data, error } = await sb().from('sala_topicos').update({ status: 'arquivada' }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para arquivar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
        Object.assign(t, data[0]); A.toast('Tópico arquivado'); A.refresh();
      });
      return;
    }
    const body = `<div class="field"><label for="s-dec">Decisão *</label><textarea id="s-dec" name="decisao" maxlength="1000" rows="4" placeholder="Escreva a decisão completa, em 1 parágrafo…"></textarea></div>
      <div class="muted" style="font-size:12px">Depois de decidida, o tópico não aceita novas mensagens. A decisão fica registada no topo do tópico.</div>`;
    A.modal({
      title: 'Decidir tópico', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Registar decisão', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        if (!(d.decisao || '').trim()) { A.toast('Escreva a decisão.'); m.querySelector('#s-dec').focus(); return false; }
        const { data, error } = await sb().from('sala_topicos').update({ status: 'decidida', decisao: d.decisao.trim(), decidido_por: eu(), decidido_em: new Date().toISOString() }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para decidir: ' + (error ? msgErro(error) : 'sem permissão')); return false; }
        Object.assign(t, data[0]); close(); A.toast('Decisão registada ✓'); A.refresh();
        return false;
      } }]
    });
  }
})();
