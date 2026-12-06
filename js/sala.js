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
   Ao vivo gasta mais tokens no Claude Code — use sessões curtas. */
(function () {
  const A = App;
  const MAX_MSG = 400;
  const LIMITE = 100;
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
    return topicos;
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
        return `<div style="display:flex;justify-content:${minha ? 'flex-end' : 'flex-start'};margin:6px 0"><div style="max-width:80%;padding:8px 12px;border-radius:12px;background:${minha ? '#5D16EC' : '#eee'};color:${minha ? '#fff' : '#111'}"><div style="font-size:12px;opacity:.8">${A.esc(m.autor_nome || nomeDe(m.autor))} · ${dataCurta(m.criado_em)}</div><div>${A.esc(m.texto)}</div></div></div>`;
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
