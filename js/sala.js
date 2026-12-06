/* BATE PAPO (antes "Sala de debate") — Fase 2.3: bate-papo ao vivo
   estilo WhatsApp, dentro do proctype-sistema.
   - Vários chats: cada tópico aberto é um chat na coluna da esquerda
     (o "Chat de trabalho — Caju" fica fixo no topo); clicar num chat
     só troca a conversa da direita, a página NÃO recarrega.
   - Ao vivo de verdade, sempre ligado: sem botão "Atualizar" e sem
     interruptor "Ao vivo". As mensagens novas chegam pelo Realtime do
     Supabase (postgres_changes em sala_mensagens) e são desenhadas no
     lugar, com rolagem automática para a última mensagem. Trocar de
     chat, enviar ou receber nunca chama A.refresh() — a tela não
     pisca nem volta para o topo.
   - Chats entre pessoas, não só tópicos de decisão: "+ Chat com
     pessoa" abre uma conversa direta (tema "direto") com um membro
     do time (Yerardo, Natan, equipa) ou com um agente (Lopez,
     Geraldo, Claudio, Bia, Harve, Luci). Uma conversa direta não
     tem botão Decidir — só Arquivar. Atenção: até rodar
     supabase/fase3-batepapo.sql no Supabase, só CEO/gerente
     conseguem criar tópicos (RLS da Fase 2); sem a Fase 3, um
     membro que não seja CEO/gerente vê o erro "sem permissão" ao
     criar uma conversa direta.
   - Marcar reunião: em cada chat há o botão "📅 Reunião", que abre
     o modal de compromisso da Agenda do sistema (App.eventoModal),
     já com o título "Reunião — <chat>" e os participantes do chat
     nas observações. Ao salvar, o compromisso entra em db.eventos
     (A.save()) e aparece na Agenda do sistema — sem tabela nova.
     A sincronização dessa Agenda com o Google Calendar está em
     docs/google-agenda-sync.md: hoje NÃO está ligada (Google
     Calendar não conectado neste Muse, verificado em 06/12/2026).
   - Regras que não mudam: mensagem ≤400 caracteres, 1 ideia por
     mensagem, só as últimas 100 mensagens de um chat, mensagens
     imutáveis, só Yerardo/Natan (CEO/gerente) decidem — o RLS do
     banco garante (supabase/fase2-sala.sql). Menções @caju,
     @diretor e @todos continuam só com destaque visual; a ordem
     vai para quem a menção indica, mas quem responde é quem vigia
     o chat. O agente local (@terminal) continua a funcionar: ele
     lê sala_mensagens, por isso funciona em qualquer chat. */
(function () {
  const A = App;
  const MAX_MSG = 400;
  const LIMITE = 100;
  const CAJU_TEMA = 'trabalho caju';
  const CAJU_TITULO = 'Chat de trabalho — Caju';
  const CAJU_ABERTURA = 'Olá, Yerardo e Natan. Este é o meu chat de trabalho no Bate Papo: aqui respondo às vossas perguntas e às do Diretor, em vez de responder só no Muse. Escrevam aqui e eu respondo aqui. Só vocês os dois decidem — eu debato e sintetizo.'; // 227 caracteres, dentro do limite de 400
  const TEMA_DIRETO = 'direto';
  let chatCajuTentado = false;
  const ST = [['aberta', 'Aberta', 'pur'], ['decidida', 'Decidida', 'ok'], ['arquivada', 'Arquivada', '']];
  let topicos = null, msgs = null, membros = [], ouvindo = false, topicoId = null;
  let ultimaMsgEm = null, ultimas = {}; // ultimas[topico_id] = { texto, criado_em, autor_nome }
  const minsDesde = ts => ts ? Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 60000)) : null;

  const sb = () => window.Sync && Sync.sb;
  const eu = () => ((Sync.eu && Sync.eu.email) || '').toLowerCase();
  const chefe = () => ['ceo', 'gerente'].includes(Cargos.papel);
  const podeEvento = () => { try { return Cargos.pode('eventos', true); } catch (e) { return true; } };
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);
  const nomeDe = e => { if (!e) return 'Sem nome'; const m = membros.find(x => x.email === e); return m && m.nome ? m.nome : Sync.equipe.usuario(e); };
  const destacarMencoes = t => A.esc(t).replace(/@(caju|diretor|todos)\b/gi, '<b style="text-decoration:underline">$&</b>');
  const modalAberto = () => { const ae = document.activeElement; return document.querySelector('#modal-root .modal-bg') || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)); };
  const topico = () => (topicos || []).find(t => t.id === topicoId) || null;
  const ehDireto = t => t && t.tema === TEMA_DIRETO;
  const ehCaju = t => t && t.tema === CAJU_TEMA;
  const dataCurta = s => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const horaCurta = s => s ? new Date(s).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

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
    carregarUltimas(); // não bloqueia: só o preview da lista de chats
    return topicos;
  }
  // Preview da lista de chats: 1 consulta, a última mensagem de cada chat.
  async function carregarUltimas() {
    try {
      const r = await sb().from('sala_mensagens').select('topico_id,texto,criado_em,autor_nome').order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(100);
      if (r.error) return;
      (r.data || []).forEach(m => { if (!ultimas[m.topico_id]) ultimas[m.topico_id] = m; });
      desenharLista();
    } catch (e) { /* preview é opcional: a lista funciona sem ele */ }
  }

  async function garantirChatCaju() {
    if (chatCajuTentado || !sb()) return;
    chatCajuTentado = true;
    try {
      if (!chefe()) return;
      const okId = (() => { try { return localStorage.getItem('sala-caju-ok'); } catch (e) { return null; } })();
      let topicoCaju = (topicos || []).find(t => t.tema === CAJU_TEMA && t.status === 'aberta') || null;
      if (topicoCaju && topicoCaju.id === okId) return;
      if (!topicoCaju) {
        const ex = await sb().from('sala_topicos').select('id,titulo,status').eq('tema', CAJU_TEMA).order('criado_em', { ascending: false }).limit(1);
        if (ex.error) throw ex.error;
        topicoCaju = (ex.data || []).find(t => t.status === 'aberta') || (ex.data || [])[0] || null;
      }
      if (!topicoCaju) {
        const ins = await sb().from('sala_topicos').insert({ titulo: CAJU_TITULO, tema: CAJU_TEMA, criado_por: eu() }).select('*');
        if (ins.error || !ins.data || !ins.data.length) throw ins.error || new Error('sem permissão para criar o tópico');
        topicoCaju = ins.data[0];
        topicos.unshift(topicoCaju);
      }
      const ja = await sb().from('sala_mensagens').select('id').eq('topico_id', topicoCaju.id).limit(1);
      if (ja.error) throw ja.error;
      if (!(ja.data || []).length) {
        const m = await sb().from('sala_mensagens').insert({ topico_id: topicoCaju.id, autor: eu(), autor_nome: 'Caju', texto: CAJU_ABERTURA }).select('*');
        if (m.error || !m.data || !m.data.length) throw m.error || new Error('sem permissão para escrever a abertura');
      }
      try { localStorage.setItem('sala-caju-ok', topicoCaju.id); } catch (e) { }
    } catch (e) { console.warn('[bate-papo] chat do Caju não foi criado automaticamente:', msgErro(e)); }
  }
  async function carregarMsgs() {
    if (!topicoId) { msgs = []; return msgs; }
    const r = await sb().from('sala_mensagens').select('*').eq('topico_id', topicoId)
      .order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(LIMITE);
    if (r.error) throw r.error;
    msgs = (r.data || []).reverse();
    if (msgs.length) ultimaMsgEm = msgs[msgs.length - 1].criado_em;
    return msgs;
  }
  // Ao vivo, sem recarregar a página: o Realtime só redesenha o que
  // mudou — a lista de chats e, se for o chat aberto, as mensagens.
  // Nunca chama A.refresh() aqui: é isso que fazia a tela "reiniciar".
  function ouvir() {
    if (ouvindo || !sb()) return; ouvindo = true;
    sb().channel('bate-papo-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sala_topicos' }, () => {
        carregarTopicos().then(() => { desenharLista(); desenharChat(); }).catch(() => { });
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sala_mensagens' }, payload => {
        const m = payload && payload.new;
        ultimaMsgEm = new Date().toISOString();
        if (m) ultimas[m.topico_id] = m;
        desenharLista();
        if (m && m.topico_id === topicoId && !modalAberto()) {
          if (!msgs) msgs = [];
          if (!msgs.find(x => x.id === m.id)) msgs.push(m);
          desenharMsgs(true);
        }
      }).subscribe();
  }
  const espera = setInterval(() => { if (sb() && Sync.eu) { clearInterval(espera); carregarTopicos().catch(e => console.warn('[bate-papo]', msgErro(e))); ouvir(); } }, 1000);

  /* ---------- tela: WhatsApp — lista de chats + conversa ---------- */
  let boxLista = null, boxChat = null;
  A.routes.sala = function (el, params) {
    if (!sb()) { el.innerHTML = A.header('// bate-papo', 'BATE PAPO') + '<div class="alert warn">O Bate Papo precisa do banco on-line (Supabase) ligado.</div>'; return; }
    if (params && params.id) topicoId = params.id;
    el.innerHTML = `<style>
      .bp{display:grid;grid-template-columns:320px minmax(0,1fr);gap:14px;align-items:start}
      .bp-lista .bp-item{display:block;width:100%;text-align:left;padding:10px 12px;border:0;border-bottom:1px solid var(--line,#eee);background:none;cursor:pointer}
      .bp-lista .bp-item.sel{background:rgba(93,22,236,.12)}
      .bp-lista .bp-item b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .bp-lista .bp-item .bp-prev{display:block;font-size:12px;color:#888;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .bp-msgs{height:52vh;min-height:280px;overflow-y:auto;padding:6px 4px}
      .bp-balao{max-width:80%;padding:8px 12px;border-radius:12px}
      @media (max-width:760px){.bp{grid-template-columns:1fr}.bp-msgs{height:46vh}}
    </style>` +
      A.header('// bate-papo ao vivo — como o WhatsApp', 'BATE PAPO',
        (chefe() ? `<button class="btn pri" id="bp-novo">+ Novo chat</button> ` : '') +
        `<button class="btn" id="bp-pessoa">+ Chat com pessoa</button>`) +
      `<div class="card" style="margin-bottom:14px"><div class="muted" style="font-size:12px">● Ao vivo: as mensagens chegam sozinhas, sem atualizar a página e sem a tela reiniciar. Clique num chat à esquerda para abrir a conversa. 1 ideia por mensagem, até 400 caracteres. Só os CEOs decidem — o botão Decidir só aparece nos chats de decisão. Agenda ↔ Google Calendar: ainda não ligada — ver docs/google-agenda-sync.md.</div></div>` +
      `<div class="bp"><div class="card bp-lista" id="bp-lista"><div class="empty">Carregando chats…</div></div>` +
      `<div id="bp-chat"><div class="empty">Escolha um chat à esquerda.</div></div></div>`;

    el.querySelector('#bp-novo').onclick = () => novoTopico();
    el.querySelector('#bp-pessoa').onclick = () => novoChatPessoa();
    boxLista = el.querySelector('#bp-lista');
    boxChat = el.querySelector('#bp-chat');

    if (topicos) { desenharLista(); if (topicoId) carregarMsgs().then(() => desenharChat()).catch(e => { boxChat.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; }); else desenharChat(); }
    carregarTopicos().then(() => { if (!boxLista.isConnected) return; desenharLista(); return carregarMsgs(); }).then(() => { if (boxChat.isConnected) desenharChat(); })
      .catch(e => { boxLista.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
  };

  function desenharLista() {
    if (!boxLista || !topicos) return;
    const ordenados = (topicos || []).slice().sort((a, b) => {
      if (ehCaju(a) !== ehCaju(b)) return ehCaju(a) ? -1 : 1; // Caju sempre no topo
      const ua = ultimas[a.id] && ultimas[a.id].criado_em, ub = ultimas[b.id] && ultimas[b.id].criado_em;
      return String(ub || b.criado_em).localeCompare(String(ua || a.criado_em));
    });
    boxLista.innerHTML = ordenados.length
      ? ordenados.map(t => {
          const u = ultimas[t.id];
          return `<button class="bp-item ${t.id === topicoId ? 'sel' : ''}" data-chat="${t.id}"><b>${ehCaju(t) ? '💬 ' : ehDireto(t) ? '👤 ' : ''}${A.esc(t.titulo)}</b><span class="bp-prev">${u ? A.esc((u.autor_nome || '') + ': ' + (u.texto || '')) : A.esc((t.tema || 'sem tema') + ' · ' + (t.status === 'aberta' ? 'Aberta' : t.status === 'decidida' ? 'Decidida' : 'Arquivada'))}</span><span class="bp-prev">${horaCurta((u && u.criado_em) || t.criado_em)}${t.status !== 'aberta' ? ' · ' + t.status : ''}</span></button>`;
        }).join('') + `<div class="muted" style="font-size:11px;padding:10px 12px">Google Calendar: não ligado ainda.</div>`
      : `<div class="empty">Nenhum chat ainda. ${chefe() ? 'Crie o primeiro em “+ Novo chat”.' : 'Um CEO/gerente cria o primeiro chat.'}</div>`;
    boxLista.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => {
      topicoId = b.dataset.chat;
      try { localStorage.setItem('sala-topico', topicoId); } catch (e) { }
      desenharLista(); desenharChat();
      carregarMsgs().then(() => desenharChat()).catch(e => { boxChat.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
    });
  }
  function desenharChat() {
    const t = topico();
    if (!boxChat) return;
    if (!t) { boxChat.innerHTML = `<div class="empty">Escolha um chat à esquerda.</div>`; return; }
    const aberta = t.status === 'aberta';
    boxChat.innerHTML = `<div class="card" style="margin-bottom:14px">
        <div class="row between"><h3 style="margin:0">${A.esc(t.titulo)}</h3>${A.pill(ST, t.status)}</div>
        <div class="muted" style="font-size:12px;margin-top:6px">${ehDireto(t) ? 'Conversa direta' : ehCaju(t) ? 'Chat de trabalho — Caju' : 'Chat de decisão'} · Tema: ${A.esc(t.tema || '—')} · Criado por ${A.esc(nomeDe(t.criado_por))} em ${dataCurta(t.criado_em)} · ${(msgs || []).length} mensagem(ns) nesta tela (últimas ${LIMITE})</div>
        ${t.status === 'decidida' ? `<div class="alert ok" style="margin-top:10px"><b>Decisão:</b> ${A.esc(t.decisao || '—')} <span class="muted">— ${A.esc(nomeDe(t.decidido_por))} em ${dataCurta(t.decidido_em)}</span></div>` : ''}
        <div style="margin-top:10px">${aberta && chefe() && !ehDireto(t) ? `<button class="btn pri" id="bp-decidir">Decidir</button> ` : ''}${aberta && chefe() ? `<button class="btn" id="bp-arquivar">Arquivar</button> ` : ''}${aberta && podeEvento() ? `<button class="btn" id="bp-reuniao">📅 Marcar reunião</button>` : ''}${!aberta ? `<span class="muted" style="font-size:12px">Chat ${t.status === 'decidida' ? 'decidido' : 'arquivado'}: não aceita novas mensagens.</span>` : ''}</div>
      </div>
      <div class="card" style="margin-bottom:14px"><div class="bp-msgs" id="bp-msgs"></div></div>
      ${aberta ? `<div class="card"><div class="field"><label for="bp-texto">Sua mensagem (1 ideia, até ${MAX_MSG} caracteres)</label><textarea id="bp-texto" maxlength="${MAX_MSG}" rows="2" placeholder="Escreva 1 ideia por mensagem…"></textarea><div class="muted" style="font-size:12px"><span id="bp-cont">0</span>/${MAX_MSG} · Enter envia, Shift+Enter quebra a linha</div></div><button class="btn pri" id="bp-enviar">Enviar</button></div>` : ''}`;
    desenharMsgs(false);
    const txt = boxChat.querySelector('#bp-texto');
    if (txt) {
      txt.addEventListener('input', () => { boxChat.querySelector('#bp-cont').textContent = txt.value.length; });
      boxChat.querySelector('#bp-enviar').onclick = () => enviar(txt);
      txt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(txt); } });
    }
    const btnDec = boxChat.querySelector('#bp-decidir');
    if (btnDec) btnDec.onclick = () => decidir(t, false);
    const btnArq = boxChat.querySelector('#bp-arquivar');
    if (btnArq) btnArq.onclick = () => decidir(t, true);
    const btnReu = boxChat.querySelector('#bp-reuniao');
    if (btnReu) btnReu.onclick = () => marcarReuniao(t);
  }
  function desenharMsgs(rolar) {
    const fim = boxChat && boxChat.querySelector('#bp-msgs');
    if (!fim) return;
    fim.innerHTML = (msgs || []).map(m => {
      const minha = m.autor === eu();
      return `<div style="display:flex;justify-content:${minha ? 'flex-end' : 'flex-start'};margin:6px 0"><div class="bp-balao" style="background:${minha ? '#5D16EC' : '#eee'};color:${minha ? '#fff' : '#111'}"><div style="font-size:12px;opacity:.8">${A.esc(m.autor_nome || nomeDe(m.autor))} · ${horaCurta(m.criado_em)}</div><div>${destacarMencoes(m.texto)}</div></div></div>`;
    }).join('') || '<div class="empty">Nenhuma mensagem ainda. Escreva a primeira abaixo.</div>';
    if (rolar) fim.scrollTop = fim.scrollHeight;
    else fim.scrollTop = fim.scrollHeight; // ao abrir o chat, começa na última mensagem
  }
  async function enviar(txt) {
    const texto = (txt.value || '').trim();
    if (!texto) { A.toast('Escreva a mensagem antes de enviar.'); txt.focus(); return; }
    if (texto.length > MAX_MSG) { A.toast('Mensagem com mais de ' + MAX_MSG + ' caracteres. Divida em 2 mensagens.'); return; }
    const { data, error } = await sb().from('sala_mensagens').insert({ topico_id: topicoId, autor: eu(), autor_nome: nomeDe(eu()), texto }).select('*');
    if (error || !data || !data.length) { A.toast('Não deu para enviar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
    msgs.push(data[0]); txt.value = ''; desenharMsgs(true);
  }

  /* ---------- criar chat de decisão (só CEO/gerente; o RLS confirma) ---------- */
  function novoTopico() {
    if (!chefe()) { A.toast('Só um CEO/gerente cria chats de decisão.'); return; }
    const body = `<div class="field"><label for="s-titulo">Título *</label><input id="s-titulo" name="titulo" required minlength="3" maxlength="160" placeholder="Ex.: Planejamento 2027 – Prioridade nº 1"></div>
      <div class="field"><label for="s-tema">Tema</label><input id="s-tema" name="tema" maxlength="80" placeholder="Ex.: planejamento 2027"></div>`;
    A.modal({
      title: 'Novo chat', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Criar chat', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        if ((d.titulo || '').trim().length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        const { data, error } = await sb().from('sala_topicos').insert({ titulo: d.titulo.trim(), tema: (d.tema || '').trim() || null, criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão')); return false; }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Chat criado ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }

  /* ---------- chat com pessoa (conversa direta, tema "direto") ----------
     Qualquer membro pode abrir uma conversa direta com outra pessoa
     do time — mas o RLS da Fase 2 só deixa CEO/gerente criar
     tópicos. Por isso, sem rodar supabase/fase3-batepapo.sql no
     Supabase, um membro que não seja CEO/gerente recebe "sem
     permissão" aqui; com a Fase 3, a criação de conversa direta
     fica liberada para qualquer membro, e os chats de decisão
     continuam só para CEO/gerente. Nunca duplica: se já houver
     uma conversa direta aberta com essa pessoa (nos dois sentidos),
     ela é aberta em vez de criar outra. */
  function novoChatPessoa() {
    const outros = (membros || []).filter(m => m.email !== eu());
    if (!outros.length) { A.toast('Ainda não há outros membros carregados.'); return; }
    const body = `<div class="field"><label for="s-pessoa">Com quem?</label><select id="s-pessoa" name="pessoa">${outros.map(m => `<option value="${A.esc(m.email)}">${A.esc(m.nome || m.email)} — ${A.esc(Cargos.nome(m.papel) || m.papel || '')}</option>`).join('')}</select></div>
      <div class="muted" style="font-size:12px">Conversa direta entre duas pessoas, sem decisão. Para criar, rode a Fase 3 no Supabase se você não for CEO/gerente.</div>`;
    A.modal({
      title: 'Chat com pessoa', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Abrir chat', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        const outro = outros.find(x => x.email === d.pessoa);
        if (!outro) return false;
        const nomeOutro = outro.nome || outro.email, nomeEu = nomeDe(eu());
        const existente = (topicos || []).find(t => t.tema === TEMA_DIRETO && t.status === 'aberta' &&
          ((t.titulo === nomeOutro && t.criado_por === eu()) || (t.titulo === nomeEu && t.criado_por === outro.email)));
        if (existente) { topicoId = existente.id; close(); desenharLista(); desenharChat(); carregarMsgs().then(() => desenharChat()); return false; }
        const { data, error } = await sb().from('sala_topicos').insert({ titulo: nomeOutro, tema: TEMA_DIRETO, criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 3 no Supabase')); return false; }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Chat criado ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }

  /* ---------- marcar reunião: cria um compromisso na Agenda ----------
     Usa o modal que já existe (App.eventoModal, js/agenda.js): o
     compromisso entra em db.eventos e aparece na Agenda do sistema,
     sem tabela nova e sem tocar na Agenda. Participantes do chat
     (quem já escreveu + quem criou o chat) vão nas observações, com
     o assunto = título do chat. A sincronização com o Google
     Calendar NÃO acontece aqui: ver docs/google-agenda-sync.md —
     o Google Calendar ainda não está conectado, e a Agenda do
     sistema é local (navegador), por isso a sincronização precisa
     da ponte documentada lá, fora do repo. */
  function marcarReuniao(t) {
    if (!podeEvento() && !chefe()) { A.toast('Seu cargo não marca compromissos na Agenda.'); return; }
    const quem = {};
    (msgs || []).forEach(m => { quem[m.autor] = nomeDe(m.autor); });
    quem[t.criado_por] = nomeDe(t.criado_por); quem[eu()] = nomeDe(eu());
    const participantes = Object.keys(quem).map(e => quem[e] + ' (' + e + ')').join(', ');
    A.eventoModal({
      id: A.uid(), data: A.today(), hora: '', titulo: 'Reunião — ' + t.titulo,
      tipo: 'reuniao', clienteId: '', google_event_id: '',
      obs: 'Bate Papo: ' + t.titulo + '\nParticipantes: ' + participantes + '\nAssunto: ',
      feito: false
    });
  }

  /* ---------- decidir / arquivar (só CEO/gerente; chats de decisão) ---------- */
  function decidir(t, arquivar) {
    if (!chefe()) { A.toast('Só um CEO/gerente decide.'); return; }
    if (arquivar) {
      A.confirmBox(`Arquivar o chat "${A.esc(t.titulo)}"? Ele fica só para consulta.`, async () => {
        const { data, error } = await sb().from('sala_topicos').update({ status: 'arquivada' }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para arquivar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
        Object.assign(t, data[0]); A.toast('Chat arquivado'); desenharLista(); desenharChat();
      });
      return;
    }
    const body = `<div class="field"><label for="s-dec">Decisão *</label><textarea id="s-dec" name="decisao" maxlength="1000" rows="4" placeholder="Escreva a decisão completa, em 1 parágrafo…"></textarea></div>
      <div class="muted" style="font-size:12px">Depois de decidida, o chat não aceita novas mensagens. A decisão fica registada no topo do chat.</div>`;
    A.modal({
      title: 'Decidir chat', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Registar decisão', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        if (!(d.decisao || '').trim()) { A.toast('Escreva a decisão.'); m.querySelector('#s-dec').focus(); return false; }
        const { data, error } = await sb().from('sala_topicos').update({ status: 'decidida', decisao: d.decisao.trim(), decidido_por: eu(), decidido_em: new Date().toISOString() }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para decidir: ' + (error ? msgErro(error) : 'sem permissão')); return false; }
        Object.assign(t, data[0]); close(); A.toast('Decisão registada ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }
})();
