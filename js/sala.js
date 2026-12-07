/* BATE PAPO (antes "Sala de debate") — Fase 5: estética do sistema,
   ações da bolha ao tocar, chat de REUNIÃO (só lá se decide),
   comandos /CLEAR /HELP /RESUMO /ARQUIVAR /FIXAR e voz automática.
   - Ícones: SÓ glifos de texto no estilo do menu (index.html, dentro
     de <span class="ic">: ◧ ▥ ☺ ∑ ✎ ☰ ✒ ✔ ▤ ⚙ ☐ ▦ $ ☷ ⚑). Nada de
     emoji como ícone no BATE PAPO — nem pin, sino, lixeira, lápis,
     lupa, pessoa, robô, grupo, balão, círculo verde, calendário,
     clipe ou microfone em forma de emoji.
     nas reações (👍❤️😂🎉👏😮), que são conteúdo, não ícone.
   - Bolhas: cores do sistema (roxo para as minhas, --ink2 para as
     dos outros, borda --graphite). Sem botõezinhos sempre visíveis:
     ao tocar/clicar numa bolha ela fica selecionada (borda lima) e
     só aí aparecem Responder, Encaminhar e os emojis de reação, com
     alvo de toque confortável (mín. 36 px). Tocar noutro lugar
     esconde. Os botões do topo do chat (Decidir, Editar, Fixar,
     Silenciar, Arquivar, Marcar reunião, Apagar) usam o mesmo .btn
     do sistema, agrupados numa barra só, sem poluição visual.
   - REUNIÃO (tema "reuniao", ícone ▦): chat com título, data e
     pauta. As decisões ficam num painel próprio no topo do chat
     (tabela sala_decisoes, Fase 5) e o chat NÃO fecha ao decidir.
     DECIDIR SÓ EXISTE EM CHAT DE REUNIÃO: nenhum outro chat
     (direto, agente, grupo, tópico de decisão) mostra o botão
     Decidir. Só CEO/gerente regista decisões.
   - Comandos (digitados como mensagem, não vão como mensagem):
     /HELP lista os comandos; /CLEAR apaga todas as mensagens do
     chat (só quem criou ou CEO/gerente, com confirmação) para a
     próxima rodada não ter de reler o histórico — economiza tokens;
     /RESUMO só marca o pedido (não gera o resumo sozinho);
     /ARQUIVAR arquiva; /FIXAR fixa/desafixa. Comando desconhecido:
     "Comando não reconhecido, digite /HELP".
   - Voz automática (sem gastar tokens): as mensagens dos agentes
     são FALADAS sozinhas quando chegam, com a voz de cada um, e o
     texto aparece sempre no chat. A voz vem do navegador
     (SpeechSynthesis, vozes pt-BR do aparelho), não de servidor
     nem de IA — por isso não gasta tokens do Claude nem do Muse.
     Cada agente tem voz própria (ver VOZES abaixo). O clique que
     abre o BATE PAPO já libera o áudio; se o navegador ainda
     bloquear, aparece "Toque uma vez para liberar a voz".
     Painel de voz no topo do chat, estilo Meet: círculos com as
     iniciais de cada participante, com anel luminoso em quem está
     a falar, e o chat escrito continua visível ao lado/abaixo.
   - Mensagem de voz (gravação): grava com o microfone, envia para
     o bucket 'bate-papo' e toca na bolha; a transcrição usa o
     SpeechRecognition do navegador (grátis, sem tokens) quando
     disponível — senão o texto diz "transcrição indisponível
     neste navegador". Não é sala de voz ao vivo (isso precisaria
     de um serviço de áudio em tempo real, fora deste PR).
   - O resto não muda: ao vivo sempre ligado, sem botão "Atualizar",
     mensagens ≤400, últimas 100, imutáveis, menções @caju/@bit/@diretor/
     @todos. Até rodar supabase/fase5-batepapo.sql no Supabase,
     criar reunião, registar decisão e /CLEAR dão "sem permissão". */

(function () {
  const A = App;
  const MAX_MSG = 400;
  const LIMITE = 100;
  // Nomes das constantes já são Bit; os VALORES ('trabalho caju' /
  // 'Chat de trabalho — Caju') têm de continuar iguais ao tópico que
  // já existe no Supabase — só mudam quando o Yerardo renomear o
  // tópico e o membro por SQL. Mudar só aqui criava um segundo chat.
  const BIT_TEMA = 'trabalho caju';
  const BIT_TITULO = 'Chat de trabalho — Caju';
  const BIT_ABERTURA = 'Olá, Yerardo e Natan. Este é o meu chat de trabalho no Bate Papo: aqui respondo às vossas perguntas e às do Diretor, em vez de responder só no Muse. Escrevam aqui e eu respondo aqui. Só vocês os dois decidem — eu debato e sintetizo.'; // 227 caracteres, dentro do limite de 400
  const TEMA_DIRETO = 'direto';
  const TEMA_AGENTE = 'agente';
  const TEMA_REUNIAO = 'reuniao';
// Ícones do BATE PAPO: glifos de texto, mesmo estilo do menu do sistema
// (index.html <span class="ic">). Nada de emoji como ícone.
const IC = { pin: '⚑', reply: '↩', forward: '↪', react: '☺', mute: '⊘', som: '♪', arquivo: '▤', apagar: '✕', editar: '✎', busca: '⌕', pessoa: '☺', agente: '⚙', grupo: '☷', bit: '◧', reuniao: '▦', online: '●', audio: '♪', anexo: '⧉', decisao: '✔', voz: '♪' };
// Vozes (Fase 5): cada pessoa/agente tem UMA voz própria. A voz vem do
// navegador/aparelho (SpeechSynthesis, vozes pt-BR), NÃO de servidor
// nem de serviço de IA — por isso falar não gasta tokens. O código
// escolhe a melhor voz pt-BR feminina/masculina disponível no
// navegador; o mapa abaixo fixa o tom (pitch) e a velocidade (rate)
// de cada um, para Luci e Bia (duas vozes femininas) e os homens
// serem distinguíveis mesmo quando o navegador só tem 1 voz pt-BR
// de cada género. Mulheres: Luci (Comercial), Bia (Operações).
// Homens: Diretor, López, Claudio, Geraldo, Harve, Bit, Yerardo,
// Natan. Bit é voz masculina por defeito (dá para mudar aqui).
// Os nomes exatos das vozes variam por navegador/aparelho (Chrome,
// Edge, Android e iOS têm vozes pt-BR próprias); o código casa pelo
// género e usa tom/velocidade diferentes por pessoa como reforço.
const VOZES = {
  'agente-diretor@proctype.app': { sexo: 'm', tom: 0.85, vel: 0.95 },
  'agente-lopez@proctype.app': { sexo: 'm', tom: 1.15, vel: 1.05 },
  'agente-claudio@proctype.app': { sexo: 'm', tom: 0.9, vel: 1.0 },
  'agente-geraldo@proctype.app': { sexo: 'm', tom: 0.8, vel: 0.9 },
  'agente-harve@proctype.app': { sexo: 'm', tom: 1.1, vel: 1.1 },
  'agente-luci@proctype.app': { sexo: 'f', tom: 1.25, vel: 1.05 },
  'agente-bia@proctype.app': { sexo: 'f', tom: 1.0, vel: 0.95 },
  'agente-caju@proctype.app': { sexo: 'm', tom: 1.0, vel: 1.0 },
  'yerardo@proctype.app': { sexo: 'm', tom: 0.95, vel: 1.0 },
  'natan@proctype.app': { sexo: 'm', tom: 1.05, vel: 0.95 }
};
const VOZ_GENERO = {
  f: ['female', 'feminina', 'mulher', 'luciana', 'fernanda', 'maria', 'francisca', 'heloisa', 'heloísa', 'camila', 'ana', 'beatriz', 'larissa', 'isabela', 'vitoria', 'vitória', 'alice', 'helena'],
  m: ['male', 'masculino', 'homem', 'daniel', 'antonio', 'antônio', 'joao', 'joão', 'carlos', 'paulo', 'pedro', 'rafael', 'thiago', 'felipe', 'miguel', 'gabriel']
};
  // Agentes de IA da PROCTYPE (e-mails no padrão agente-<nome>@proctype.app).
  // A lista de quem aparece no seletor vem primeiro dos membros com
  // papel "agente" no banco; estes fixos só completam quem faltar lá.
  const AGENTES_IA = [
    { nome: 'Diretor', email: 'agente-diretor@proctype.app' },
    { nome: 'López (Criativo)', email: 'agente-lopez@proctype.app' },
    { nome: 'Claudio (Produção Web)', email: 'agente-claudio@proctype.app' },
    { nome: 'Geraldo (Financeiro)', email: 'agente-geraldo@proctype.app' },
    { nome: 'Bia (Operações)', email: 'agente-bia@proctype.app' },
    { nome: 'Harve (Captação)', email: 'agente-harve@proctype.app' },
    { nome: 'Luci (Comercial)', email: 'agente-luci@proctype.app' },
    { nome: 'Bit', email: 'agente-caju@proctype.app' }
  ];
  let chatBitTentado = false;
  const ST = [['aberta', 'Aberta', 'pur'], ['decidida', 'Decidida', 'ok'], ['arquivada', 'Arquivada', '']];
  let topicos = null, msgs = null, membros = [], ouvindo = false, topicoId = null;
  let ultimaMsgEm = null, ultimas = {}; // ultimas[topico_id] = { texto, criado_em, autor_nome }
  let reacoes = {}, leituras = {}, silenciados = {}; // reacoes[mensagem_id] = [{autor, emoji}], leituras[leitor] = lido_ate, silenciados[topico_id] = true
  let mostrarArquivados = false, busca = '', replyTo = null, presenca = {}, canalPresenca = null;
  let msgSelecionada = null, decisoes = {}; // decisoes[topico_id] = [{decisao, decidido_por, decidido_em}]
  let vozGlobal = true, vozPronta = false, falandoMsgId = null;
  try { vozGlobal = localStorage.getItem('bp-voz-global') !== '0'; } catch (e) { }
  let digitandoTimer = null, gravacao = null; // gravacao = { rec, partes } do MediaRecorder
  const EMOJIS = ['👍', '❤️', '😂', '🎉', '👏', '😮'];
  const BUCKET = 'bate-papo'; // Storage: criar o bucket público 'bate-papo' no Supabase (ver fase4-batepapo.sql, seção 9)
  const minsDesde = ts => ts ? Math.max(0, Math.round((Date.now() - new Date(ts).getTime()) / 60000)) : null;

  const sb = () => window.Sync && Sync.sb;
  const eu = () => ((Sync.eu && Sync.eu.email) || '').toLowerCase();
  const chefe = () => ['ceo', 'gerente'].includes(Cargos.papel);
  const podeEvento = () => { try { return Cargos.pode('eventos', true); } catch (e) { return true; } };
  const msgErro = e => (e && (e.message || e.error_description)) || String(e);
  const nomeDe = e => { if (!e) return 'Sem nome'; const m = membros.find(x => x.email === e); return m && m.nome ? m.nome : Sync.equipe.usuario(e); };
  const destacarMencoes = t => A.esc(t).replace(/@(caju|bit|diretor|todos)\b/gi, '<b style="text-decoration:underline">$&</b>');
  const modalAberto = () => { const ae = document.activeElement; return document.querySelector('#modal-root .modal-bg') || (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)); };
  const topico = () => (topicos || []).find(t => t.id === topicoId) || null;
  const ehDireto = t => t && t.tema === TEMA_DIRETO;
  const ehAgente = t => t && t.tema === TEMA_AGENTE;
  const ehBit = t => t && t.tema === BIT_TEMA;
  // Quem pode editar, fixar e apagar um chat: quem o criou ou CEO/gerente.
  const souCriador = t => t && String(t.criado_por || '').toLowerCase() === eu();
  const podeGerir = t => t && (chefe() || souCriador(t));
  const agentesIA = () => {
    const deMembros = (membros || []).filter(m => m.papel === 'agente').map(m => ({ nome: m.nome || m.email, email: String(m.email).toLowerCase() }));
    const fixos = AGENTES_IA.filter(a => !deMembros.some(m => m.email === a.email));
    return deMembros.concat(fixos);
  };
  const dataCurta = s => s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const ehReuniao = t => t && t.tema === TEMA_REUNIAO;
  // ---------- voz automática (Fase 5) ----------
  // A voz vem do navegador/aparelho (SpeechSynthesis, vozes pt-BR),
  // não de servidor nem de IA: falar não gasta tokens do Claude nem
  // do Muse. O clique que abre o BATE PAPO já é o gesto que libera
  // o áudio (desbloquearVoz corre no primeiro pointerdown/keydown
  // da página); se o navegador ainda bloquear, aparece o aviso
  // "Toque uma vez para liberar a voz" no painel de voz.
  function hashStr(x) { let h = 0; const v = String(x || ''); for (let i = 0; i < v.length; i++) { h = (h * 31 + v.charCodeAt(i)) | 0; } return h; }
  function carregarVozes() {
    try {
      if (!('speechSynthesis' in window)) return [];
      const todas = window.speechSynthesis.getVoices() || [];
      return todas.filter(v => (v.lang || '').toLowerCase().replace('_', '-').indexOf('pt-br') === 0);
    } catch (e) { return []; }
  }
  // Escolhe a voz de uma pessoa: melhor voz pt-BR do género dela
  // disponível no navegador + tom/velocidade próprios do mapa VOZES.
  // Cada pessoa tem um índice fixo dentro da lista do seu género,
  // para duas pessoas do mesmo género não calharem na mesma voz;
  // quando o navegador só tem 1 voz do género, o tom e a velocidade
  // diferentes continuam a distinguir as vozes.
  function vozPara(email) {
    const em = String(email || '').toLowerCase();
    const perfil = VOZES[em] || null;
    const sexo = perfil ? perfil.sexo : 'm';
    const lista = carregarVozes();
    const chaves = VOZ_GENERO[sexo] || [];
    const doSexo = lista.filter(v => { const n = (v.name || '').toLowerCase(); return chaves.some(c => n.indexOf(c) !== -1); });
    const candidatas = doSexo.length ? doSexo : lista;
    const ordem = Object.keys(VOZES);
    const idx = perfil ? Math.max(0, ordem.indexOf(em)) : Math.abs(hashStr(em));
    const voz = candidatas.length ? candidatas[idx % candidatas.length] : null;
    const tom = perfil ? perfil.tom : 0.9 + (Math.abs(hashStr(em)) % 5) * 0.1;
    const vel = perfil ? perfil.vel : 0.95 + (Math.abs(hashStr(em)) % 3) * 0.05;
    return { voz, tom, vel };
  }
  function vozLigadaChat(t) {
    if (!vozGlobal) return false;
    if (!t) return true;
    try { return localStorage.getItem('bp-voz-' + t.id) !== '0'; } catch (e) { return true; }
  }
  function desbloquearVoz() {
    try {
      if (vozPronta) return;
      if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
      if (window.AudioContext || window.webkitAudioContext) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!desbloquearVoz.ctx) desbloquearVoz.ctx = new AC();
        if (desbloquearVoz.ctx.state === 'suspended') desbloquearVoz.ctx.resume();
      }
      vozPronta = true;
      const aviso = document.querySelector('#bp-voz-aviso');
      if (aviso) aviso.style.display = 'none';
    } catch (e) { /* voz é opcional */ }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', desbloquearVoz);
    document.addEventListener('keydown', desbloquearVoz);
    if ('speechSynthesis' in window) { try { window.speechSynthesis.onvoiceschanged = () => carregarVozes(); } catch (e) { } }
  }
  // Fala uma mensagem que acabou de chegar, com a voz de quem escreveu.
  // Só fala mensagens dos outros, só no chat aberto, só com a voz ligada
  // e só depois do gesto do usuário (sem gesto o navegador bloqueia).
  function falarMensagem(m) {
    try {
      if (!('speechSynthesis' in window)) return;
      if (!vozGlobal || !vozPronta) return;
      const t = topico();
      if (!vozLigadaChat(t)) return;
      if (!m || m.autor === eu()) return;
      const texto = String(m.texto || '').replace(/https?:\/\/\S+/g, '').trim();
      if (!texto) return;
      const cfg = vozPara(m.autor);
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR';
      if (cfg.voz) u.voice = cfg.voz;
      u.pitch = cfg.tom; u.rate = cfg.vel;
      u.onstart = () => { falandoMsgId = m.id; desenharMsgs(false); desenharPainelVoz(); };
      u.onend = u.onerror = () => { if (falandoMsgId === m.id) { falandoMsgId = null; desenharMsgs(false); desenharPainelVoz(); } };
      window.speechSynthesis.speak(u);
    } catch (e) { /* voz é opcional */ }
  }
  function pararVoz() {
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { }
    falandoMsgId = null;
  }
  // ---------- painel de voz (estilo Meet) ----------
  function corAvatar(email) {
    const cores = ['#5D16EC', '#7A3BFF', '#B2FF4F', '#A99BF0', '#4FE3A1', '#FFC24F', '#FF5C7A'];
    return cores[Math.abs(hashStr(email || '')) % cores.length];
  }
  function iniciais(nome) {
    const p = String(nome || '?').trim().split(/\s+/);
    return (p[0] ? p[0][0] : '?').toUpperCase() + (p.length > 1 ? p[1][0].toUpperCase() : '');
  }
  function participantesDoChat() {
    const t = topico();
    if (!t) return [];
    const porEmail = {};
    const por = (email, nome) => { if (!email) return; const e = String(email).toLowerCase(); if (!porEmail[e]) porEmail[e] = nome || nomeDe(e); };
    por(t.criado_por);
    (msgs || []).forEach(m => por(m.autor, m.autor_nome));
    por(eu());
    if (ehAgente(t)) { const ag = agentesIA().find(a => t.titulo.indexOf(a.nome) !== -1); if (ag) por(ag.email, ag.nome); }
    return Object.keys(porEmail).map(e => ({ email: e, nome: porEmail[e] }));
  }
  function desenharPainelVoz() {
    const el = boxChat && boxChat.querySelector('#bp-voz-painel');
    if (!el) return;
    const t = topico();
    if (!t) { el.innerHTML = ''; return; }
    const partes = participantesDoChat();
    const falando = falandoMsgId ? (msgs || []).find(m => m.id === falandoMsgId) : null;
    const nomeFalando = falando ? (falando.autor_nome || nomeDe(falando.autor)) : '';
    const ligada = vozLigadaChat(t);
    el.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="row between"><h3 style="margin:0">Voz — quem está a falar</h3><button class="btn sm" id="bp-voz-toggle">${IC.voz} Voz ${ligada ? 'ligada' : 'desligada'}</button></div>
    <div class="muted" style="font-size:12px;margin-top:4px">${falando ? 'A falar agora: <b>' + A.esc(nomeFalando) + '</b>' : 'As mensagens dos agentes são faladas automaticamente quando chegam, cada uma com a sua voz. O texto aparece sempre no chat.'}</div>
    <div id="bp-voz-aviso" class="alert warn" style="display:${vozPronta || !('speechSynthesis' in window) ? 'none' : 'block'}">Toque uma vez para liberar a voz</div>
    <div class="bp-vozes">${partes.map(p => { const f = falando && String(falando.autor).toLowerCase() === p.email; return `<div class="bp-voz${f ? ' falando' : ''}" title="${A.esc(p.nome)}"><span class="bp-avatar" style="background:${corAvatar(p.email)}">${A.esc(iniciais(p.nome))}</span><span>${A.esc(p.nome)}</span></div>`; }).join('')}</div></div>`;
    const tg = el.querySelector('#bp-voz-toggle');
    if (tg) tg.onclick = () => { const agora = !vozLigadaChat(t); try { localStorage.setItem('bp-voz-' + t.id, agora ? '1' : '0'); } catch (e) { } if (!agora) pararVoz(); desenharChat(); };
  }
  // ---------- decisões da reunião ----------
  async function carregarDecisoes() {
    try {
      if (!topicoId) return;
      const r = await sb().from('sala_decisoes').select('*').eq('topico_id', topicoId).order('decidido_em', { ascending: true });
      if (r.error) return;
      decisoes[topicoId] = r.data || [];
      desenharDecisoes();
    } catch (e) { /* decisões são opcionais sem a Fase 5 */ }
  }
  function desenharDecisoes() {
    const el = boxChat && boxChat.querySelector('#bp-decisoes');
    if (!el) return;
    const t = topico();
    if (!t || !ehReuniao(t)) { el.innerHTML = ''; return; }
    const lista = decisoes[t.id] || [];
    el.innerHTML = `<div class="card" style="margin-bottom:14px"><h3 style="margin:0 0 8px">${IC.decisao} Decisões desta reunião (${lista.length})</h3>` +
      (lista.length ? lista.map((d, i) => `<div class="res-row"><span><b>${i + 1}.</b> ${A.esc(d.decisao)}</span><span class="muted" style="font-size:12px">${A.esc(nomeDe(d.decidido_por))} · ${dataCurta(d.decidido_em)}</span></div>`).join('')
        : `<div class="muted" style="font-size:13px">Nenhuma decisão registada ainda. Só CEO/gerente regista decisões, com o botão Decidir.</div>`) + `</div>`;
  }

  const horaCurta = s => s ? new Date(s).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';

  // Uma consulta lenta/falhada não pode travar a lista inteira:
  // cada consulta tem 15 s de teto e as opcionais (membros,
  // silenciados) falham em silêncio, com fallback vazio. Só a
  // lista de chats é obrigatória — se ela falhar, o erro aparece
  // na tela ("Não deu para carregar") em vez de "Carregando
  // chats…" para sempre.
  const comTeto = (promessa, ms, nome) => Promise.race([
    Promise.resolve(promessa),
    new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('Tempo esgotado (' + nome + ', ' + ms / 1000 + 's)')), ms))
  ]);
  async function carregarTopicos() {
    const [r1, r2, r3] = await Promise.allSettled([
      comTeto(sb().from('sala_topicos').select('*').order('criado_em', { ascending: false }).limit(100), 15000, 'chats'),
      membros.length ? { data: membros } : comTeto(sb().from('membros').select('email,nome,papel'), 15000, 'membros'),
      comTeto(sb().from('sala_silenciados').select('topico_id').eq('usuario', eu()), 15000, 'silenciados')
    ]);
    if (r1.status === 'rejected') throw (r1.reason && r1.reason.error) || r1.reason || new Error('Não deu para carregar os chats');
    const q1 = r1.value;
    if (q1.error) throw q1.error;
    const q3 = r3.status === 'fulfilled' ? r3.value : null;
    if (q3 && !q3.error) { silenciados = {}; (q3.data || []).forEach(s => { silenciados[s.topico_id] = true; }); }
    topicos = q1.data || [];
    const q2 = r2.status === 'fulfilled' ? r2.value : { data: [] };
    membros = (q2.data || []).map(m => Object.assign({}, m, { email: String(m.email).toLowerCase() }))
      .sort((a, b) => ((a.papel === 'agente') - (b.papel === 'agente')) || String(a.nome || a.email).localeCompare(String(b.nome || b.email)));
    if (!topicoId && topicos.length) topicoId = topicos.find(t => t.status === 'aberta') ? topicos.find(t => t.status === 'aberta').id : topicos[0].id;
    garantirChatBit(); // não bloqueia: cria o chat do Bit em segundo plano, se faltar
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

  async function garantirChatBit() {
    if (chatBitTentado || !sb()) return;
    chatBitTentado = true;
    try {
      if (!chefe()) return;
      const okId = (() => { try { return localStorage.getItem('sala-bit-ok'); } catch (e) { return null; } })();
      let topicoBit = (topicos || []).find(t => t.tema === BIT_TEMA && t.status === 'aberta') || null;
      if (topicoBit && topicoBit.id === okId) return;
      if (!topicoBit) {
        const ex = await sb().from('sala_topicos').select('id,titulo,status').eq('tema', BIT_TEMA).order('criado_em', { ascending: false }).limit(1);
        if (ex.error) throw ex.error;
        topicoBit = (ex.data || []).find(t => t.status === 'aberta') || (ex.data || [])[0] || null;
      }
      if (!topicoBit) {
        const ins = await sb().from('sala_topicos').insert({ titulo: BIT_TITULO, tema: BIT_TEMA, criado_por: eu() }).select('*');
        if (ins.error || !ins.data || !ins.data.length) throw ins.error || new Error('sem permissão para criar o tópico');
        topicoBit = ins.data[0];
        topicos.unshift(topicoBit);
      }
      const ja = await sb().from('sala_mensagens').select('id').eq('topico_id', topicoBit.id).limit(1);
      if (ja.error) throw ja.error;
      if (!(ja.data || []).length) {
        const m = await sb().from('sala_mensagens').insert({ topico_id: topicoBit.id, autor: eu(), autor_nome: 'Bit', texto: BIT_ABERTURA }).select('*');
        if (m.error || !m.data || !m.data.length) throw m.error || new Error('sem permissão para escrever a abertura');
      }
      try { localStorage.setItem('sala-bit-ok', topicoBit.id); } catch (e) { }
    } catch (e) { console.warn('[bate-papo] chat do Bit não foi criado automaticamente:', msgErro(e)); }
  }
  async function carregarMsgs() {
    if (!topicoId) { msgs = []; return msgs; }
    const r = await sb().from('sala_mensagens').select('*').eq('topico_id', topicoId)
      .order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(LIMITE);
    if (r.error) throw r.error;
    msgs = (r.data || []).reverse();
    if (msgs.length) ultimaMsgEm = msgs[msgs.length - 1].criado_em;
    carregarReacoes(); carregarLeituras(); marcarLido(); // não bloqueiam
    if (topico() && ehReuniao(topico())) carregarDecisoes();
    return msgs;
  }
  // Reações do chat aberto (tabela sala_reacoes, Fase 4).
  async function carregarReacoes() {
    try {
      const ids = (msgs || []).map(m => m.id);
      if (!ids.length) { reacoes = {}; return; }
      const r = await sb().from('sala_reacoes').select('mensagem_id,autor,emoji').in('mensagem_id', ids);
      if (r.error) return;
      reacoes = {}; (r.data || []).forEach(x => { (reacoes[x.mensagem_id] = reacoes[x.mensagem_id] || []).push(x); });
      desenharMsgs(false);
    } catch (e) { /* reações são opcionais */ }
  }
  // Lido/visto: quem já leu até qual mensagem neste chat.
  async function carregarLeituras() {
    try {
      const r = await sb().from('sala_leituras').select('leitor,lido_ate').eq('topico_id', topicoId);
      if (r.error) return;
      leituras = {}; (r.data || []).forEach(x => { leituras[x.leitor] = x.lido_ate; });
      desenharMsgs(false);
    } catch (e) { /* lido/visto é opcional */ }
  }
  // Marca este chat como lido por mim até a última mensagem na tela.
  async function marcarLido() {
    try {
      if (!topicoId || !(msgs || []).length) return;
      const ultimo = msgs[msgs.length - 1].id;
      if (leituras[eu()] >= ultimo) return;
      await sb().from('sala_leituras').upsert({ topico_id: topicoId, leitor: eu(), lido_ate: ultimo, atualizado_em: new Date().toISOString() });
      leituras[eu()] = ultimo;
    } catch (e) { /* lido/visto é opcional */ }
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
          if (!msgs.find(x => x.id === m.id)) { msgs.push(m); falarMensagem(m); }
          desenharMsgs(true); marcarLido();
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sala_reacoes' }, () => { if (topicoId) carregarReacoes(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sala_leituras' }, () => { if (topicoId) carregarLeituras(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sala_decisoes' }, payload => {
        const d = payload && payload.new;
        if (d && d.topico_id === topicoId) { (decisoes[topicoId] = decisoes[topicoId] || []).push(d); desenharDecisoes(); }
      })
      .subscribe();
  }
  // Presença (Realtime Presence, supabase-js v2): quem está com o
  // Bate Papo aberto e quem está digitando neste chat. Só vale
  // enquanto a pessoa está com a página aberta — não é "online"
  // do celular nem do sistema, é "com o Bate Papo aberto agora".
  function iniciarPresenca() {
    if (canalPresenca || !sb()) return;
    try {
      canalPresenca = sb().channel('bate-papo-presenca', { config: { presence: { key: eu() } } })
        .on('presence', { event: 'sync' }, () => {
          const st = canalPresenca.presenceState();
          presenca = {};
          Object.keys(st).forEach(k => (st[k] || []).forEach(p => { presenca[p.email] = p; }));
          desenharLista(); desenharPresenca();
        })
        .subscribe(async status => { if (status === 'SUBSCRIBED') await atualizarPresenca(false); });
    } catch (e) { console.warn('[bate-papo] presença não disponível:', msgErro(e)); }
  }
  async function atualizarPresenca(digitando) {
    try { if (canalPresenca) await canalPresenca.track({ email: eu(), nome: nomeDe(eu()), chat_id: topicoId, digitando: !!digitando }); } catch (e) { /* presença é opcional */ }
  }
  function marcarDigitando() {
    atualizarPresenca(true);
    clearTimeout(digitandoTimer);
    digitandoTimer = setTimeout(() => atualizarPresenca(false), 3000);
  }
  function quemOnlineNoChat() {
    return Object.keys(presenca).map(k => presenca[k]).filter(p => p.email !== eu() && p.chat_id === topicoId);
  }
  function desenharPresenca() {
    const el = boxChat && boxChat.querySelector('#bp-presenca');
    if (!el) return;
    const on = quemOnlineNoChat();
    const dig = on.filter(p => p.digitando);
    el.innerHTML = dig.length
      ? `<span style="color:#5D16EC">${A.esc(dig.map(p => p.nome).join(', '))} digitando…</span>`
      : on.length ? `<span style="color:var(--green)">● Online aqui: ${A.esc(on.map(p => p.nome).join(', '))}</span>` : '';
  }
  const espera = setInterval(() => { if (sb() && Sync.eu) { clearInterval(espera); carregarTopicos().catch(e => console.warn('[bate-papo]', msgErro(e))); ouvir(); iniciarPresenca(); } }, 1000);

  /* ---------- tela: WhatsApp — lista de chats + conversa ---------- */
  let boxLista = null, boxChat = null;
  A.routes.sala = function (el, params) {
    if (!sb()) { el.innerHTML = A.header('// bate-papo', 'BATE PAPO') + '<div class="alert warn">O Bate Papo precisa do banco on-line (Supabase) ligado.</div>'; return; }
    if (params && params.id) topicoId = params.id;
    el.innerHTML = `<style>
      .bp{display:grid;grid-template-columns:320px minmax(0,1fr);gap:14px;align-items:start}
      .bp-lista .bp-item{display:block;width:100%;text-align:left;padding:10px 12px;border:0;border-bottom:1px solid var(--graphite);background:none;cursor:pointer;color:#ECEAF5}
      .bp-lista .bp-item:hover{background:var(--ink2)}
      .bp-lista .bp-item.sel{background:rgba(93,22,236,.16)}
      .bp-lista .bp-item b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .bp-lista .bp-item .bp-prev{display:block;font-size:12px;color:var(--slate);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .bp-msgs{height:52vh;min-height:280px;overflow-y:auto;padding:6px 4px}
      .bp-balao{max-width:80%;padding:10px 12px;border-radius:var(--r);background:var(--ink2);border:1px solid var(--graphite);color:#ECEAF5;cursor:pointer}
      .bp-balao.minha{background:var(--purple);border-color:var(--purple);color:#fff}
      .bp-balao.sel{border-color:var(--lime);box-shadow:0 0 0 2px rgba(178,255,79,.35)}
      .bp-balao.falando{border-color:var(--lime);box-shadow:0 0 0 2px rgba(178,255,79,.35)}
      .bp-acoes{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
      .bp-acoes .btn{min-height:36px;padding:8px 12px}
      .bp-acoes .bp-emoji{min-width:36px;min-height:36px;font-size:18px;padding:6px 8px}
      .bp-tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center}
      .bp-vozes{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px}
      .bp-voz{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;color:var(--slate);min-width:52px;text-align:center}
      .bp-avatar{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font:700 15px var(--f-mono);color:#fff;border:2px solid transparent}
      .bp-voz.falando .bp-avatar{border-color:var(--lime);animation:bp-falar 1s ease-in-out infinite}
      @keyframes bp-falar{0%,100%{box-shadow:0 0 0 3px rgba(178,255,79,.35),0 0 12px rgba(178,255,79,.4)}50%{box-shadow:0 0 0 6px rgba(178,255,79,.15),0 0 22px rgba(178,255,79,.7)}}
      @media (max-width:760px){.bp{grid-template-columns:1fr}.bp-msgs{height:46vh}}
    </style>` +
      A.header('// bate-papo ao vivo — como o WhatsApp', 'BATE PAPO',
        (chefe() ? `<button class="btn pri" id="bp-novo">+ Novo chat</button> ` : '') +
        `<button class="btn" id="bp-pessoa">+ Chat com pessoa ou agente</button> ` +
        `<button class="btn" id="bp-voz-global">${IC.voz} Voz ${vozGlobal ? 'ligada' : 'desligada'}</button>`) +
      `<div class="card" style="margin-bottom:14px"><div class="muted" style="font-size:12px">● Ao vivo: as mensagens chegam sozinhas, sem atualizar a página e sem a tela reiniciar. Clique num chat à esquerda para abrir a conversa. 1 ideia por mensagem, até 400 caracteres. Decisões só em chats de reunião — só os CEOs decidem. Chats fixados ficam no topo da lista. Comandos: /HELP, /CLEAR, /RESUMO, /ARQUIVAR, /FIXAR. Toque numa bolha para responder, encaminhar ou reagir. Agenda ↔ Google Calendar: ainda não ligada — ver docs/google-agenda-sync.md.</div></div>` +
      `<div class="bp"><div class="card bp-lista" id="bp-lista"><div class="empty">Carregando chats…</div></div>` +
      `<div id="bp-chat"><div class="empty">Escolha um chat à esquerda.</div></div></div>`;

    // BUG Fase 4 (06/12/2026): o botão "#bp-novo" só existe no
    // cabeçalho quando o usuário é CEO/gerente (chefe()). Para
    // qualquer outro membro (ex.: agente-bit, papel "agente"),
    // querySelector('#bp-novo') devolve null e esta linha lançava
    // TypeError — a rota morria aqui, antes de ligar o botão
    // "+ Chat com pessoa ou agente", antes de guardar boxLista/
    // boxChat e antes da cadeia carregarTopicos(). A lista ficava
    // em "Carregando chats…" para sempre e o botão não fazia nada,
    // sem nenhum erro na tela. Por isso os botões são ligados só
    // se existirem.
    const btnNovo = el.querySelector('#bp-novo');
    if (btnNovo) btnNovo.onclick = () => novoTopico();
    const btnPessoa = el.querySelector('#bp-pessoa');
    if (btnPessoa) btnPessoa.onclick = () => novoChatPessoa();
    const btnVozG = el.querySelector('#bp-voz-global');
    if (btnVozG) btnVozG.onclick = () => { vozGlobal = !vozGlobal; try { localStorage.setItem('bp-voz-global', vozGlobal ? '1' : '0'); } catch (e) { } if (!vozGlobal) pararVoz(); btnVozG.textContent = IC.voz + ' Voz ' + (vozGlobal ? 'ligada' : 'desligada'); desenharPainelVoz(); desenharMsgs(false); };
    boxLista = el.querySelector('#bp-lista');
    boxChat = el.querySelector('#bp-chat');

    if (topicos) { desenharLista(); if (topicoId) carregarMsgs().then(() => desenharChat()).catch(e => { boxChat.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; }); else desenharChat(); }
    carregarTopicos().then(() => { if (!boxLista.isConnected) return; desenharLista(); return carregarMsgs(); }).then(() => { if (boxChat.isConnected) desenharChat(); })
      .catch(e => { boxLista.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
  };

  function desenharLista() {
    if (!boxLista || !topicos) return;
    // Arquivados somem da lista principal; "Ver arquivados" mostra eles.
    const visiveis = (topicos || []).filter(t => mostrarArquivados || t.status !== 'arquivada');
    const ordenados = visiveis.slice().sort((a, b) => {
      if (!!a.fixado !== !!b.fixado) return a.fixado ? -1 : 1; // fixados no topo
      if (ehBit(a) !== ehBit(b)) return ehBit(a) ? -1 : 1; // Bit logo abaixo dos fixados
      const ua = ultimas[a.id] && ultimas[a.id].criado_em, ub = ultimas[b.id] && ultimas[b.id].criado_em;
      return String(ub || b.criado_em).localeCompare(String(ua || a.criado_em));
    });
    const digitandoEm = id => Object.keys(presenca).map(k => presenca[k]).filter(p => p.email !== eu() && p.chat_id === id && p.digitando);
    boxLista.innerHTML = ordenados.length
      ? ordenados.map(t => {
          const u = ultimas[t.id];
          const dig = digitandoEm(t.id);
          return `<button class="bp-item ${t.id === topicoId ? 'sel' : ''}" data-chat="${t.id}"><b>${t.fixado ? IC.pin + ' ' : ''}${ehBit(t) ? IC.bit + ' ' : ehReuniao(t) ? IC.reuniao + ' ' : ehDireto(t) ? IC.pessoa + ' ' : ehAgente(t) ? IC.agente + ' ' : t.tema === 'grupo' ? IC.grupo + ' ' : ''}${A.esc(t.titulo)}${silenciados[t.id] ? ' ' + IC.mute : ''}</b><span class="bp-prev">${dig.length ? '<span style="color:#5D16EC">' + A.esc(dig.map(p => p.nome).join(', ')) + ' digitando…</span>' : u ? A.esc((u.autor_nome || '') + ': ' + (u.texto || '')) : A.esc((t.tema || 'sem tema') + ' · ' + (t.status === 'aberta' ? 'Aberta' : t.status === 'decidida' ? 'Decidida' : 'Arquivada'))}</span><span class="bp-prev">${horaCurta((u && u.criado_em) || t.criado_em)}${t.status !== 'aberta' ? ' · ' + t.status : ''}</span></button>`;
        }).join('') + `<div style="padding:10px 12px"><button class="btn" id="bp-arquivados" style="font-size:12px">${mostrarArquivados ? 'Esconder arquivados' : 'Ver arquivados'}</button></div><div class="muted" style="font-size:11px;padding:0 12px 10px">Google Calendar: não ligado ainda.</div>`
      : `<div class="empty">Nenhum chat ainda. ${chefe() ? 'Crie o primeiro em “+ Novo chat”.' : 'Um CEO/gerente cria o primeiro chat.'}</div><div style="padding:10px 12px"><button class="btn" id="bp-arquivados" style="font-size:12px">${mostrarArquivados ? 'Esconder arquivados' : 'Ver arquivados'}</button></div>`;
    const btnArq2 = boxLista.querySelector('#bp-arquivados');
    if (btnArq2) btnArq2.onclick = () => { mostrarArquivados = !mostrarArquivados; desenharLista(); };
    boxLista.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => {
      pararVoz(); msgSelecionada = null;
      topicoId = b.dataset.chat;
      try { localStorage.setItem('sala-topico', topicoId); } catch (e) { }
      desenharLista(); desenharChat(); atualizarPresenca(false);
      carregarMsgs().then(() => desenharChat()).catch(e => { boxChat.innerHTML = `<div class="alert bad">Não deu para carregar: ${A.esc(msgErro(e))}</div>`; });
    });
  }
  function desenharChat() {
    const t = topico();
    if (!boxChat) return;
    if (!t) { boxChat.innerHTML = `<div class="empty">Escolha um chat à esquerda.</div>`; return; }
    const aberta = t.status === 'aberta';
    const gerir = podeGerir(t);
    boxChat.innerHTML = `<div class="card" style="margin-bottom:14px">
        <div class="row between"><h3 style="margin:0">${t.fixado ? IC.pin + ' ' : ''}${A.esc(t.titulo)}</h3>${A.pill(ST, t.status)}</div>
        ${t.descricao ? `<div class="muted" style="font-size:13px;margin-top:6px">${A.esc(t.descricao)}</div>` : ''}
        <div class="muted" style="font-size:12px;margin-top:6px">${ehReuniao(t) ? 'Chat de reunião' : ehDireto(t) ? 'Conversa direta' : ehAgente(t) ? 'Chat com agente de IA' : t.tema === 'grupo' ? 'Chat em grupo' : ehBit(t) ? 'Chat de trabalho — Caju' : 'Chat de decisão'} · Tema: ${A.esc(t.tema || '—')} · Criado por ${A.esc(nomeDe(t.criado_por))} em ${dataCurta(t.criado_em)} · ${(msgs || []).length} mensagem(ns) nesta tela (últimas ${LIMITE})${ehReuniao(t) ? ' · ' + ((decisoes[t.id] || []).length) + ' decisão(ões)' : ''}</div>
        <div class="muted" style="font-size:12px;margin-top:4px" id="bp-presenca"></div>
        ${ehAgente(t) ? `<div class="muted" style="font-size:12px;margin-top:4px">⚙ O agente ainda não responde sozinho: ele só responde quando a sessão dele no Claude Code estiver vigiando o Bate Papo, ou quando for chamado com @menção.</div>` : ''}
        ${t.status === 'decidida' ? `<div class="alert ok" style="margin-top:10px"><b>Decisão:</b> ${A.esc(t.decisao || '—')} <span class="muted">— ${A.esc(nomeDe(t.decidido_por))} em ${dataCurta(t.decidido_em)}</span></div>` : ''}
        <div class="bp-tools">${aberta && chefe() && ehReuniao(t) ? `<button class="btn pri" id="bp-decidir">${IC.decisao} Decidir</button> ` : ''}${aberta && gerir ? `<button class="btn sm" id="bp-editar">${IC.editar} Editar</button> ` : ''}${aberta && gerir ? `<button class="btn sm" id="bp-fixar">${t.fixado ? IC.pin + ' Desafixar' : IC.pin + ' Fixar'}</button> ` : ''}<button class="btn sm" id="bp-silenciar">${silenciados[t.id] ? IC.som + ' Ativar som' : IC.mute + ' Silenciar'}</button> ${aberta && (chefe() || souCriador(t)) ? `<button class="btn sm" id="bp-arquivar">${IC.arquivo} Arquivar</button> ` : ''}${!aberta && t.status === 'arquivada' && (chefe() || souCriador(t)) ? `<button class="btn sm" id="bp-reabrir">${IC.reply} Reabrir chat</button> ` : ''}${aberta && podeEvento() ? `<button class="btn sm" id="bp-reuniao">${IC.reuniao} Marcar reunião</button> ` : ''}${gerir ? `<button class="btn sm danger" id="bp-apagar">${IC.apagar} Apagar chat</button>` : ''}${!aberta ? `<span class="muted" style="font-size:12px">Chat ${t.status === 'decidida' ? 'decidido' : 'arquivado'}: não aceita novas mensagens.</span>` : ''}</div>
      </div>
      <div id="bp-decisoes"></div>
      <div id="bp-voz-painel"></div>
      <div class="card" style="margin-bottom:14px"><div style="padding:8px 8px 0"><input id="bp-busca" type="search" placeholder="${IC.busca} Pesquisar nesta conversa…" value="${A.esc(busca)}" style="width:100%"></div><div class="bp-msgs" id="bp-msgs"></div></div>
      ${aberta ? `<div class="card">${replyTo ? `<div class="muted" style="font-size:12px;margin-bottom:6px;border-left:3px solid #5D16EC;padding-left:8px">Respondendo a <b>${A.esc(replyTo.autor_nome || nomeDe(replyTo.autor))}</b>: ${A.esc((replyTo.texto || '').slice(0, 80))} <button class="btn" id="bp-cancelar-resp" style="font-size:11px">✕</button></div>` : ''}<div class="field"><label for="bp-texto">Sua mensagem (1 ideia, até ${MAX_MSG} caracteres)</label><textarea id="bp-texto" maxlength="${MAX_MSG}" rows="2" placeholder="Escreva 1 ideia por mensagem…"></textarea><div class="muted" style="font-size:12px"><span id="bp-cont">0</span>/${MAX_MSG} · Enter envia, Shift+Enter quebra a linha</div></div><button class="btn pri" id="bp-enviar">Enviar</button> <button class="btn" id="bp-anexo">${IC.anexo} Foto/arquivo</button> <button class="btn" id="bp-audio">${IC.audio} Áudio</button><input type="file" id="bp-arquivo" style="display:none"></div>` : ''}`;
    desenharMsgs(false); desenharPresenca(); desenharDecisoes(); desenharPainelVoz();
    const buscaEl = boxChat.querySelector('#bp-busca');
    if (buscaEl) buscaEl.addEventListener('input', () => { busca = buscaEl.value; desenharMsgs(false); });
    const txt = boxChat.querySelector('#bp-texto');
    if (txt) {
      txt.addEventListener('input', () => { boxChat.querySelector('#bp-cont').textContent = txt.value.length; marcarDigitando(); });
      boxChat.querySelector('#bp-enviar').onclick = () => enviar(txt);
      txt.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(txt); } });
      const btnCanc = boxChat.querySelector('#bp-cancelar-resp');
      if (btnCanc) btnCanc.onclick = () => { replyTo = null; desenharChat(); };
      const inpArq = boxChat.querySelector('#bp-arquivo');
      boxChat.querySelector('#bp-anexo').onclick = () => inpArq.click();
      inpArq.onchange = () => { if (inpArq.files && inpArq.files[0]) enviarArquivo(inpArq.files[0]); inpArq.value = ''; };
      boxChat.querySelector('#bp-audio').onclick = () => gravarAudio();
    }
    const btnDec = boxChat.querySelector('#bp-decidir');
    if (btnDec) btnDec.onclick = () => registarDecisao(t);
    const btnArq = boxChat.querySelector('#bp-arquivar');
    if (btnArq) btnArq.onclick = () => decidir(t, true);
    const btnReu = boxChat.querySelector('#bp-reuniao');
    if (btnReu) btnReu.onclick = () => marcarReuniao(t);
    const btnEd = boxChat.querySelector('#bp-editar');
    if (btnEd) btnEd.onclick = () => editarChat(t);
    const btnFix = boxChat.querySelector('#bp-fixar');
    if (btnFix) btnFix.onclick = () => fixarChat(t);
    const btnAp = boxChat.querySelector('#bp-apagar');
    if (btnAp) btnAp.onclick = () => apagarChat(t);
    const btnSil = boxChat.querySelector('#bp-silenciar');
    if (btnSil) btnSil.onclick = () => silenciarChat(t);
    const btnRea = boxChat.querySelector('#bp-reabrir');
    if (btnRea) btnRea.onclick = () => decidir(t, false, true);
  }
  // Lido/visto: ✓ = enviada, ✓✓ = alguém além de mim já abriu o chat
  // e leu até esta mensagem (tabela sala_leituras). Só conta quem abriu
  // o chat — não é confirmação de leitura no celular.
  function vistoPorAlguem(m) {
    return Object.keys(leituras).some(l => l !== eu() && (leituras[l] || 0) >= m.id);
  }
  function desenharMsgs(rolar) {
    const fim = boxChat && boxChat.querySelector('#bp-msgs');
    if (!fim) return;
    const t = topico();
    const b = (busca || '').trim().toLowerCase();
    const lista = (msgs || []).filter(m => !b || (m.texto || '').toLowerCase().includes(b) || (m.autor_nome || '').toLowerCase().includes(b));
    fim.innerHTML = lista.map(m => {
      const minha = m.autor === eu();
      const orig = m.responde_a ? (msgs || []).find(x => x.id === m.responde_a) : null;
      const minhasReacoes = reacoes[m.id] || [];
      const contagem = {};
      minhasReacoes.forEach(r => { contagem[r.emoji] = (contagem[r.emoji] || 0) + 1; });
      const sel = msgSelecionada === m.id;
      const falando = falandoMsgId === m.id;
      const ehAudio = !!m.anexo_url && (/^Áudio/.test(m.texto || '') || /\.(webm|mp3|ogg|wav|m4a)(\?|$)/i.test(m.anexo_url));
      return `<div style="display:flex;justify-content:${minha ? 'flex-end' : 'flex-start'};margin:6px 0"><div class="bp-balao${minha ? ' minha' : ''}${sel ? ' sel' : ''}${falando ? ' falando' : ''}" data-msg="${m.id}">
        ${m.responde_a ? `<div style="font-size:11px;opacity:.75;border-left:3px solid var(--lime);padding-left:6px;margin-bottom:4px">${orig ? A.esc((orig.autor_nome || '') + ': ' + (orig.texto || '').slice(0, 80)) : 'mensagem original'}</div>` : ''}
        <div style="font-size:12px;opacity:.8">${A.esc(m.autor_nome || nomeDe(m.autor))} · ${horaCurta(m.criado_em)}${minha ? ' ' + (vistoPorAlguem(m) ? '✓✓' : '✓') : ''}${falando ? ' · a falar…' : ''}</div>
        <div>${destacarMencoes(m.texto)}</div>
        ${m.anexo_url ? (ehAudio ? `<audio controls preload="none" src="${A.esc(m.anexo_url)}" style="width:100%;margin-top:6px"></audio>` : `<div style="margin-top:4px"><a href="${A.esc(m.anexo_url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline">${IC.anexo} Abrir anexo</a></div>`) : ''}
        ${Object.keys(contagem).length ? `<div style="margin-top:4px;font-size:13px">${Object.keys(contagem).map(e => `${e} ${contagem[e]}`).join(' ')}</div>` : ''}
        ${sel && t && t.status === 'aberta' ? `<div class="bp-acoes"><button class="btn sm bp-responder" data-msg="${m.id}">${IC.reply} Responder</button><button class="btn sm bp-encaminhar" data-msg="${m.id}">${IC.forward} Encaminhar</button>${EMOJIS.map(e => `<button class="btn sm bp-emoji bp-reagir" data-msg="${m.id}" data-emoji="${e}" title="Reagir ${e}">${e}</button>`).join('')}</div>` : ''}
      </div></div>`;
    }).join('') || (b ? '<div class="empty">Nada encontrado para essa pesquisa neste chat.</div>' : '<div class="empty">Nenhuma mensagem ainda. Escreva a primeira abaixo.</div>');
    fim.querySelectorAll('.bp-reagir').forEach(x => x.onclick = () => reagir(+x.dataset.msg, x.dataset.emoji));
    fim.querySelectorAll('.bp-responder').forEach(x => x.onclick = () => { replyTo = (msgs || []).find(m => m.id === +x.dataset.msg) || null; desenharChat(); const tx = boxChat.querySelector('#bp-texto'); if (tx) tx.focus(); });
    fim.querySelectorAll('.bp-encaminhar').forEach(x => x.onclick = () => encaminhar(+x.dataset.msg));
    // Tocar na bolha seleciona-a e mostra as ações (Responder, Encaminhar,
    // reagir); tocar de novo ou tocar fora esconde-as. Sem botõezinhos
    // sempre visíveis e minúsculos em cada mensagem.
    fim.querySelectorAll('.bp-balao').forEach(x => x.onclick = e => { if (e.target.closest('button') || e.target.closest('audio') || e.target.closest('a')) return; const id = +x.dataset.msg; msgSelecionada = msgSelecionada === id ? null : id; desenharMsgs(false); });
    fim.onclick = e => { if (e.target === fim) { msgSelecionada = null; desenharMsgs(false); } };
    if (rolar) fim.scrollTop = fim.scrollHeight;
    else fim.scrollTop = fim.scrollHeight; // ao abrir o chat, começa na última mensagem
  }
  async function enviar(txt) {
    const texto = (txt.value || '').trim();
    if (!texto) { A.toast('Escreva a mensagem antes de enviar.'); txt.focus(); return; }
    if (texto.length > MAX_MSG) { A.toast('Mensagem com mais de ' + MAX_MSG + ' caracteres. Divida em 2 mensagens.'); return; }
    if (texto.startsWith('/')) { txt.value = ''; msgSelecionada = null; executarComando(texto); return; }
    const carga = { topico_id: topicoId, autor: eu(), autor_nome: nomeDe(eu()), texto };
    if (replyTo) carga.responde_a = replyTo.id;
    const { data, error } = await sb().from('sala_mensagens').insert(carga).select('*');
    if (error || !data || !data.length) { A.toast('Não deu para enviar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
    msgs.push(data[0]); txt.value = ''; replyTo = null; msgSelecionada = null; atualizarPresenca(false); desenharChat();
  }
  /* ---------- comandos /CLEAR /HELP /RESUMO /ARQUIVAR /FIXAR ----------
     Digitados como mensagem: executam e NÃO vão como mensagem normal
     (exceto /RESUMO, que publica o pedido como marcador no chat).
     /CLEAR apaga todas as mensagens do chat — com confirmação, só
     quem criou o chat ou CEO/gerente — para a próxima rodada dos
     agentes não ter de reler o histórico inteiro: economiza tokens.
     As mensagens são imutáveis (trigger da Fase 2 bloqueia DELETE
     direto), por isso o /CLEAR usa a função sala_limpar_chat
     (Fase 5, SECURITY DEFINER): ela verifica a permissão no banco,
     desliga o trigger só durante a limpeza, apaga as mensagens e
     as leituras do chat, e volta a ligar o trigger — sempre com
     tratamento de erro para o trigger nunca ficar desligado. */
  async function executarComando(linha) {
    const cmd = (linha.slice(1).trim().split(/\s+/)[0] || '').toLowerCase();
    const t = topico();
    if (!t) { A.toast('Abra um chat primeiro.'); return; }
    if (cmd === 'help' || cmd === 'ajuda') {
      A.modal({ title: 'Comandos do Bate Papo', body: `<div class="stack">
        <div><b>/CLEAR</b> — apaga todas as mensagens deste chat (só quem criou ou CEO/gerente, com confirmação). A próxima rodada começa do zero, sem reler o histórico.</div>
        <div><b>/RESUMO</b> — publica um pedido de resumo no chat. Só marca o pedido: o resumo em si é feito pelo Diretor/Bit quando vigiarem o Bate Papo.</div>
        <div><b>/ARQUIVAR</b> — arquiva este chat.</div>
        <div><b>/FIXAR</b> — fixa ou desafixa este chat no topo da lista.</div>
        <div><b>/HELP</b> — mostra esta lista.</div></div>`,
        buttons: [{ label: 'Fechar' }] });
      return;
    }
    if (cmd === 'clear') { await limparChat(t); return; }
    if (cmd === 'resumo') {
      const texto = '— Resumo pedido por ' + nomeDe(eu()) + ': resumam este chat em 10 linhas. —';
      const { data, error } = await sb().from('sala_mensagens').insert({ topico_id: topicoId, autor: eu(), autor_nome: nomeDe(eu()), texto: texto.slice(0, MAX_MSG) }).select('*');
      if (error || !data || !data.length) { A.toast('Não deu para pedir o resumo: ' + (error ? msgErro(error) : 'sem permissão')); return; }
      msgs.push(data[0]); desenharChat();
      return;
    }
    if (cmd === 'arquivar') { decidir(t, true); return; }
    if (cmd === 'fixar') { await fixarChat(t); return; }
    A.toast('Comando não reconhecido, digite /HELP');
  }
  async function limparChat(t) {
    if (!podeGerir(t)) { A.toast('Só quem criou o chat ou um CEO/gerente limpa as mensagens.'); return; }
    A.confirmBox('Limpar este chat? Todas as mensagens serão apagadas e a próxima rodada começa do zero, sem reler o histórico.', async () => {
      const r = await sb().rpc('sala_limpar_chat', { p_topico: t.id });
      if (r.error) { A.toast('Não deu para limpar: ' + msgErro(r.error) + ' — rode a Fase 5 no Supabase'); return; }
      const n = typeof r.data === 'number' ? r.data : 0;
      msgs = []; delete ultimas[t.id]; msgSelecionada = null;
      A.toast('Chat limpo: ' + n + ' mensagem(ns) apagada(s). A próxima rodada começa do zero.');
      desenharLista(); desenharChat();
    });
  }

  // Reagir: clicar no emoji adiciona, clicar de novo tira (tabela
  // sala_reacoes — as mensagens em si continuam imutáveis).
  async function reagir(msgId, emoji) {
    try {
      const minhas = (reacoes[msgId] || []).filter(r => r.autor === eu() && r.emoji === emoji);
      if (minhas.length) {
        const { error } = await sb().from('sala_reacoes').delete().eq('mensagem_id', msgId).eq('autor', eu()).eq('emoji', emoji);
        if (error) { A.toast('Não deu para tirar a reação: ' + msgErro(error)); return; }
      } else {
        const { error } = await sb().from('sala_reacoes').insert({ mensagem_id: msgId, autor: eu(), emoji });
        if (error) { A.toast('Não deu para reagir: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return; }
      }
      carregarReacoes();
    } catch (e) { A.toast('Não deu para reagir: ' + msgErro(e)); }
  }
  // Encaminhar: copia o texto para outro chat, com "Encaminhada".
  function encaminhar(msgId) {
    const m = (msgs || []).find(x => x.id === msgId);
    if (!m) return;
    const destinos = (topicos || []).filter(t => t.status === 'aberta' && t.id !== topicoId);
    if (!destinos.length) { A.toast('Não há outro chat aberto para encaminhar.'); return; }
    const body = `<div class="field"><label for="s-dest">Encaminhar para</label><select id="s-dest" name="dest">${destinos.map(t => `<option value="${t.id}">${A.esc(t.titulo)}</option>`).join('')}</select></div>
      <div class="muted" style="font-size:12px">“${A.esc((m.texto || '').slice(0, 120))}” — vai como “↪ Encaminhada de ${A.esc(m.autor_nome || '')}”.</div>`;
    A.modal({
      title: 'Encaminhar mensagem', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Encaminhar', cls: 'pri', onClick: async (mm, close) => {
        const d = A.formData(mm);
        const prefixo = '↪ Encaminhada de ' + (m.autor_nome || nomeDe(m.autor)) + ': ';
        const texto = (prefixo + (m.texto || '')).slice(0, MAX_MSG);
        const { data, error } = await sb().from('sala_mensagens').insert({ topico_id: d.dest, autor: eu(), autor_nome: nomeDe(eu()), texto }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para encaminhar: ' + (error ? msgErro(error) : 'sem permissão')); return false; }
        close(); A.toast('Mensagem encaminhada ✓');
        return false;
      } }]
    });
  }
  // Silenciar: só para mim (tabela sala_silenciados). O chat continua
  // normal para os outros; para mim, aparece com o glifo de silenciado na lista.
  async function silenciarChat(t) {
    try {
      if (silenciados[t.id]) {
        const { error } = await sb().from('sala_silenciados').delete().eq('topico_id', t.id).eq('usuario', eu());
        if (error) { A.toast('Não deu para ativar o som: ' + msgErro(error)); return; }
        delete silenciados[t.id]; A.toast('Som ativado para este chat');
      } else {
        const { error } = await sb().from('sala_silenciados').insert({ topico_id: t.id, usuario: eu() });
        if (error) { A.toast('Não deu para silenciar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return; }
        silenciados[t.id] = true; A.toast('Chat silenciado');
      }
      desenharLista(); desenharChat();
    } catch (e) { A.toast('Não deu para silenciar: ' + msgErro(e)); }
  }
  // Foto/arquivo e áudio: enviam para o bucket 'bate-papo' do Storage
  // e a mensagem guarda o link em anexo_url. Sem o bucket criado, o
  // envio falha e o aviso explica — o chat não quebra.
  async function subirArquivo(arquivo, prefixo) {
    const nome = Date.now() + '-' + String(arquivo.name || 'arquivo').replace(/[^A-Za-z0-9._-]/g, '_');
    const caminho = prefixo + '/' + nome;
    const up = await sb().storage.from(BUCKET).upload(caminho, arquivo, { upsert: false });
    if (up.error) throw up.error;
    const pub = sb().storage.from(BUCKET).getPublicUrl(caminho);
    return pub && pub.data ? pub.data.publicUrl : '';
  }
  async function enviarArquivo(arquivo) {
    try {
      const url = await subirArquivo(arquivo, 'anexos');
      const texto = '[Anexo] ' + (arquivo.name || 'arquivo');
      const { data, error } = await sb().from('sala_mensagens').insert({ topico_id: topicoId, autor: eu(), autor_nome: nomeDe(eu()), texto: texto.slice(0, MAX_MSG), anexo_url: url }).select('*');
      if (error || !data || !data.length) { A.toast('Não deu para enviar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
      msgs.push(data[0]); desenharMsgs(true);
    } catch (e) {
      A.toast('Upload ainda não configurado: crie o bucket público "bate-papo" no Supabase Storage (ver docs/bate-papo.md).');
    }
  }
  async function gravarAudio() {
    try {
      if (gravacao) {
        gravacao.rec.stop(); // o onstop abaixo envia o áudio
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { A.toast('Este navegador não permite gravar áudio.'); return; }
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(fluxo);
      const partes = [];
      rec.ondataavailable = e => { if (e.data && e.data.size) partes.push(e.data); };
      // Transcrição ao mesmo tempo (grátis, sem tokens): o
      // SpeechRecognition do navegador ouve o microfone enquanto
      // grava. Sem ele (Firefox/Safari), o áudio grava e toca
      // na mesma, mas o texto diz que a transcrição não está
      // disponível neste navegador.
      let recVoz = null, transcricao = '';
      try {
        const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (Rec) {
          recVoz = new Rec(); recVoz.lang = 'pt-BR'; recVoz.interimResults = false; recVoz.maxAlternatives = 1;
          recVoz.onresult = ev => { try { const r = ev.results[ev.results.length - 1]; if (r && r.isFinal) transcricao = (transcricao + ' ' + r[0].transcript).trim(); } catch (e2) { } };
          recVoz.onerror = () => { };
          recVoz.start();
        }
      } catch (e2) { recVoz = null; }
      rec.onstop = async () => {
        fluxo.getTracks().forEach(tr => tr.stop());
        try { if (recVoz) recVoz.stop(); } catch (e2) { }
        gravacao = null;
        const blob = new Blob(partes, { type: rec.mimeType || 'audio/webm' });
        if (!blob.size) { A.toast('Áudio vazio, nada enviado.'); desenharChat(); return; }
        const arquivo = new File([blob], 'audio.webm', { type: blob.type });
        const textoVoz = transcricao ? transcricao : 'Áudio — transcrição indisponível neste navegador';
        try {
          const url = await subirArquivo(arquivo, 'audios');
          const { data, error } = await sb().from('sala_mensagens').insert({ topico_id: topicoId, autor: eu(), autor_nome: nomeDe(eu()), texto: textoVoz.slice(0, MAX_MSG), anexo_url: url }).select('*');
          if (error || !data || !data.length) { A.toast('Não deu para enviar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
          msgs.push(data[0]); desenharMsgs(true);
        } catch (e2) {
          // Sem bucket: o áudio fica só tocável na hora, neste navegador.
          const local = URL.createObjectURL(blob);
          A.toast('Upload ainda não configurado (falta o bucket "bate-papo" no Storage): o áudio só toca aqui, agora.');
          const audio = new Audio(local); audio.play().catch(() => { });
        }
      };
      gravacao = { rec, partes };
      rec.start();
      if (!recVoz) A.toast('Atenção: este navegador não transcreve voz — o áudio grava e toca na mesma.');
      A.toast('Gravando áudio… toque em Áudio de novo para parar e enviar.');
    } catch (e) {
      gravacao = null;
      A.toast('Não deu para gravar: ' + msgErro(e));
    }
  }

  /* ---------- criar chat de decisão (só CEO/gerente; o RLS confirma) ---------- */
  function novoTopico() {
    if (!chefe()) { A.toast('Só um CEO/gerente cria chats de decisão.'); return; }
    const body = `<div class="field"><label for="s-titulo">Título *</label><input id="s-titulo" name="titulo" required minlength="3" maxlength="160" placeholder="Ex.: Planejamento 2027 – Prioridade nº 1"></div>
      <div class="field"><label for="s-tema">Tema</label><input id="s-tema" name="tema" maxlength="80" placeholder="Ex.: planejamento 2027"></div>
      <div class="field"><label style="font-weight:400"><input type="checkbox" name="voz" checked> Bate-papo com voz — falar as mensagens automaticamente</label></div>`;
    A.modal({
      title: 'Novo chat', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Criar chat', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        if ((d.titulo || '').trim().length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        const { data, error } = await sb().from('sala_topicos').insert({ titulo: d.titulo.trim(), tema: (d.tema || '').trim() || null, criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão')); return false; }
        try { localStorage.setItem('bp-voz-' + data[0].id, d.voz === false ? '0' : '1'); } catch (e) { }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Chat criado ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }

  /* ---------- chat com pessoa ou agente de IA ----------
     Primeiro pergunta o tipo (pessoa ou agente de IA), depois com
     quem. Pessoa = membro do time, tema "direto", sem decisão.
     Agente de IA = Diretor, López, Claudio, Geraldo, Bia, Harve,
     Luci ou Bit, tema "agente". O título sugere "Chat com <nome>"
     e pode ser editado antes de criar. Nunca duplica: se já houver
     um chat aberto com essa pessoa/agente, ele é aberto em vez de
     criar outro. Sem rodar supabase/fase4-batepapo.sql no Supabase,
     um membro que não seja CEO/gerente recebe "sem permissão" ao
     criar chat com agente (o RLS da Fase 3 só libera tema "direto"
     para membros); com a Fase 4, os dois temas ficam liberados para
     qualquer membro, e os chats de decisão continuam só CEO/gerente. */
  function novoChatPessoa() {
    A.modal({
      title: 'Novo chat com quem?',
      body: `<div class="muted" style="font-size:13px">Escolha com quem abrir o chat: uma pessoa do time, um agente de IA da PROCTYPE ou um grupo com várias pessoas e agentes.</div>
      <div class="muted" style="font-size:12px;margin-top:8px">⚙ Os agentes de IA ainda não respondem sozinhos: eles só respondem quando a sessão deles no Claude Code estiver vigiando o Bate Papo, ou quando forem chamados com @menção.</div>
      <div class="muted" style="font-size:12px;margin-top:8px">▦ Reunião: chat com pauta e painel de decisões — é o único lugar onde se decide (só os CEOs).</div>`,
      buttons: [{ label: 'Cancelar' },
        { label: '☺ Pessoa', cls: 'pri', onClick: (m, close) => { close(); abrirChatCom('pessoa'); return false; } },
        { label: '⚙ Agente de IA', onClick: (m, close) => { close(); abrirChatCom('agente'); return false; } },
        { label: '☷ Grupo', onClick: (m, close) => { close(); abrirChatGrupo(); return false; } },
        { label: '▦ Reunião', onClick: (m, close) => { close(); abrirChatReuniao(); return false; } }]
    });
  }
  /* ---------- chat em grupo (tema "grupo") ----------
     Várias pessoas e/ou agentes no mesmo chat. O título é livre e
     a descrição guarda os participantes. Sem rodar a Fase 4, um
     membro que não seja CEO/gerente recebe "sem permissão" (o RLS
     da Fase 3 só libera tema "direto" e "agente" para membros). */
  function abrirChatGrupo() {
    const pessoas = (membros || []).filter(m => m.email !== eu() && m.papel !== 'agente');
    const agentes = agentesIA();
    const todos = pessoas.concat(agentes);
    if (!todos.length) { A.toast('Ainda não há outros membros carregados.'); return; }
    const body = `<div class="field"><label>Quem entra no grupo? (marque 2 ou mais)</label>${todos.map(x => `<label style="display:block;font-weight:400"><input type="checkbox" name="quem" value="${A.esc(x.email)}"> ${A.esc(x.nome || x.email)}${x.papel === 'agente' || agentes.some(a => a.email === x.email) ? ' ⚙' : ''}</label>`).join('')}</div>
      <div class="field"><label for="s-titulo">Nome do grupo *</label><input id="s-titulo" name="titulo" maxlength="160" placeholder="Ex.: Grupo do Planejamento 2027"></div>
      <div class="field"><label style="font-weight:400"><input type="checkbox" name="voz" checked> Bate-papo com voz — falar as mensagens automaticamente</label></div>
      <div class="muted" style="font-size:12px">Os participantes ficam na descrição do grupo. Agentes de IA não respondem sozinhos — ver o aviso acima.</div>`;
    A.modal({
      title: 'Novo grupo', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Criar grupo', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        const titulo = ((d.titulo || '').trim());
        if (titulo.length < 3) { A.toast('Escreva um nome com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        const escolhidos = Array.prototype.slice.call(m.querySelectorAll('input[name="quem"]:checked')).map(x => x.value);
        if (escolhidos.length < 2) { A.toast('Marque pelo menos 2 pessoas/agentes para o grupo.'); return false; }
        const nomes = escolhidos.map(e => { const x = todos.find(y => y.email === e); return x ? (x.nome || x.email) : e; });
        const descricao = 'Participantes: ' + nomes.join(', ');
        const { data, error } = await sb().from('sala_topicos').insert({ titulo, tema: 'grupo', descricao: descricao.slice(0, 300), criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return false; }
        try { localStorage.setItem('bp-voz-' + data[0].id, d.voz === false ? '0' : '1'); } catch (e) { }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Grupo criado ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }
  function abrirChatCom(tipo) {
    const ehAg = tipo === 'agente';
    const lista = ehAg ? agentesIA() : (membros || []).filter(m => m.email !== eu() && m.papel !== 'agente');
    if (!lista.length) { A.toast(ehAg ? 'Nenhum agente de IA encontrado.' : 'Ainda não há outros membros carregados.'); return; }
    const tema = ehAg ? TEMA_AGENTE : TEMA_DIRETO;
    const body = `<div class="field"><label for="s-quem">Com quem?</label><select id="s-quem" name="quem">${lista.map(x => `<option value="${A.esc(x.email)}">${A.esc(x.nome || x.email)}</option>`).join('')}</select></div>
      <div class="field"><label for="s-titulo">Título do chat</label><input id="s-titulo" name="titulo" maxlength="160" placeholder="Chat com ..."></div>
      <div class="field"><label style="font-weight:400"><input type="checkbox" name="voz" checked> Bate-papo com voz — falar as mensagens automaticamente</label></div>
      <div class="muted" style="font-size:12px">${ehAg ? 'Chat com agente de IA (tema "agente"). O agente ainda não responde sozinho: ele só responde quando a sessão dele no Claude Code estiver vigiando o Bate Papo.' : 'Conversa direta entre duas pessoas, sem decisão.'} Nunca duplica: se já houver um chat aberto com essa pessoa/agente, ele é aberto.</div>`;
    A.modal({
      title: ehAg ? 'Chat com agente de IA' : 'Chat com pessoa', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Abrir chat', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        const outro = lista.find(x => x.email === d.quem);
        if (!outro) return false;
        const nomeOutro = outro.nome || outro.email;
        const titulo = ((d.titulo || '').trim()) || ('Chat com ' + nomeOutro);
        if (titulo.length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        const existente = (topicos || []).find(t => t.tema === tema && t.status === 'aberta' &&
          (t.titulo === titulo || t.titulo === nomeOutro || t.titulo === ('Chat com ' + nomeOutro)));
        if (existente) { topicoId = existente.id; close(); desenharLista(); desenharChat(); carregarMsgs().then(() => desenharChat()); return false; }
        const { data, error } = await sb().from('sala_topicos').insert({ titulo, tema, criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return false; }
        try { localStorage.setItem('bp-voz-' + data[0].id, d.voz === false ? '0' : '1'); } catch (e) { }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Chat criado ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }

  /* ---------- chat de REUNIÃO (tema "reuniao") ----------
     Título + data + pauta (a pauta vai para a descrição, até 300
     caracteres). É o ÚNICO lugar onde se decide: o botão Decidir só
     aparece em chats de reunião, só para CEO/gerente, e regista a
     decisão no painel "Decisões desta reunião" (tabela
     sala_decisoes, Fase 5) sem fechar o chat — uma reunião pode ter
     várias decisões. Sem rodar a Fase 5 no Supabase, criar reunião
     dá "sem permissão" (o RLS da Fase 4 só libera direto, agente
     e grupo para membros). */
  function abrirChatReuniao() {
    const body = `<div class="field"><label for="s-titulo">Título da reunião *</label><input id="s-titulo" name="titulo" required minlength="3" maxlength="160" placeholder="Ex.: Reunião de planejamento 2027"></div>
      <div class="field"><label for="s-data">Data</label><input id="s-data" name="data" type="date"></div>
      <div class="field"><label for="s-desc">Pauta (opcional, até 300 caracteres)</label><textarea id="s-desc" name="descricao" maxlength="300" rows="3" placeholder="Ex.: 1) Nicho principal 2) Preços 3) Captação"></textarea></div>
      <div class="field"><label style="font-weight:400"><input type="checkbox" name="voz" checked> Bate-papo com voz — falar as mensagens automaticamente</label></div>
      <div class="muted" style="font-size:12px">O chat de reunião guarda as decisões num painel próprio. Só CEO/gerente regista decisões (botão Decidir). A reunião continua aberta para novas decisões.</div>`;
    A.modal({
      title: 'Nova reunião', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Criar reunião', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        const titulo = ((d.titulo || '').trim());
        if (titulo.length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        let descricao = (d.descricao || '').trim();
        if (d.data) descricao = ('Data: ' + d.data + (descricao ? ' — ' + descricao : '')).slice(0, 300);
        const { data, error } = await sb().from('sala_topicos').insert({ titulo, tema: TEMA_REUNIAO, descricao: descricao || null, criado_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para criar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 5 no Supabase')); return false; }
        try { localStorage.setItem('bp-voz-' + data[0].id, d.voz === false ? '0' : '1'); } catch (e) { }
        topicos.unshift(data[0]); topicoId = data[0].id; close(); A.toast('Reunião criada ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }
  // Registar decisão numa reunião: só CEO/gerente. A decisão vai
  // para a tabela sala_decisoes e aparece no painel da reunião; o
  // chat continua aberto (ao contrário do Decidir antigo, que
  // fechava o chat com status "decidida").
  function registarDecisao(t) {
    if (!chefe()) { A.toast('Só um CEO/gerente regista decisões.'); return; }
    if (!ehReuniao(t)) { A.toast('Decisões só em chats de reunião.'); return; }
    const body = `<div class="field"><label for="s-dec">Decisão *</label><textarea id="s-dec" name="decisao" maxlength="1000" rows="4" placeholder="Escreva a decisão completa, em 1 parágrafo…"></textarea></div>
      <div class="muted" style="font-size:12px">A decisão fica no painel "Decisões desta reunião", sem fechar o chat. A reunião continua aberta para novas decisões.</div>`;
    A.modal({
      title: 'Registar decisão', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Registar decisão', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        if (!(d.decisao || '').trim()) { A.toast('Escreva a decisão.'); m.querySelector('#s-dec').focus(); return false; }
        const { data, error } = await sb().from('sala_decisoes').insert({ topico_id: t.id, decisao: d.decisao.trim(), decidido_por: eu() }).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para registar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 5 no Supabase')); return false; }
        (decisoes[t.id] = decisoes[t.id] || []).push(data[0]);
        close(); A.toast('Decisão registada ✓'); desenharDecisoes();
        return false;
      } }]
    });
  }

  /* ---------- editar título/descrição (criador ou CEO/gerente) ----------
     A policy "sala_topicos: editar" da Fase 4 deixa o criador mudar
     só título, descrição e fixado — status e decisão ficam travados
     no banco, por isso editar nunca decide nem arquiva um chat. */
  function editarChat(t) {
    if (!podeGerir(t)) { A.toast('Só quem criou o chat ou um CEO/gerente pode editar.'); return; }
    const body = `<div class="field"><label for="s-titulo">Título *</label><input id="s-titulo" name="titulo" required minlength="3" maxlength="160" value="${A.esc(t.titulo || '')}"></div>
      <div class="field"><label for="s-desc">Descrição (opcional, até 300 caracteres)</label><textarea id="s-desc" name="descricao" maxlength="300" rows="3" placeholder="Ex.: Chat para decidir o nicho da PROCTYPE">${A.esc(t.descricao || '')}</textarea></div>`;
    A.modal({
      title: 'Editar chat', body,
      buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: async (m, close) => {
        const d = A.formData(m);
        const titulo = (d.titulo || '').trim();
        if (titulo.length < 3) { A.toast('Escreva um título com pelo menos 3 letras.'); m.querySelector('#s-titulo').focus(); return false; }
        const descricao = (d.descricao || '').trim() || null;
        if (descricao && descricao.length > 300) { A.toast('Descrição com mais de 300 caracteres.'); return false; }
        const { data, error } = await sb().from('sala_topicos').update({ titulo, descricao }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para editar: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return false; }
        Object.assign(t, data[0]); close(); A.toast('Chat atualizado ✓'); desenharLista(); desenharChat();
        return false;
      } }]
    });
  }

  /* ---------- fixar/desafixar (criador ou CEO/gerente) ----------
     Fixado fica salvo no banco (coluna fixado), por isso vale para
     todo mundo: o chat fixado aparece no topo da lista de todos,
     com o glifo de fixado, antes do chat do Bit e dos outros. */
  async function fixarChat(t) {
    if (!podeGerir(t)) { A.toast('Só quem criou o chat ou um CEO/gerente pode fixar.'); return; }
    const { data, error } = await sb().from('sala_topicos').update({ fixado: !t.fixado }).eq('id', t.id).select('*');
    if (error || !data || !data.length) { A.toast('Não deu para ' + (t.fixado ? 'desafixar' : 'fixar') + ': ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return; }
    Object.assign(t, data[0]); A.toast(t.fixado ? 'Chat fixado no topo' : 'Chat desafixado'); desenharLista(); desenharChat();
  }

  /* ---------- apagar chat (criador ou CEO/gerente) ----------
     Apaga o chat e TODAS as mensagens dele (o banco apaga as
     mensagens junto, cascade da Fase 2). Não tem volta: por isso
     pede confirmação antes. */
  function apagarChat(t) {
    if (!podeGerir(t)) { A.toast('Só quem criou o chat ou um CEO/gerente pode apagar.'); return; }
    A.confirmBox('Apagar este chat e todas as mensagens?', async () => {
      const { error } = await sb().from('sala_topicos').delete().eq('id', t.id);
      if (error) { A.toast('Não deu para apagar: ' + msgErro(error)); return; }
      topicos = (topicos || []).filter(x => x.id !== t.id);
      delete ultimas[t.id];
      if (topicoId === t.id) topicoId = null;
      A.toast('Chat apagado'); desenharLista(); desenharChat();
    });
  }

  /* ---------- marcar reunião: cria um compromisso na Agenda ----------
     Usa o modal que já existe (App.eventoModal, js/agenda.js): o
     compromisso entra em db.eventos, aparece na Agenda do sistema
     e vai também para a tabela agenda_eventos do Supabase
     (Fase 6, js/sync.js) — é por ela que a ponte
     (scripts/ponte-agenda-google.mjs) leva o evento para o Google
     Calendar. Participantes do chat (quem já escreveu + quem criou
     o chat) vão nas observações, com o assunto = título do chat.
     Ver docs/agenda-sync.md. */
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

  /* ---------- arquivar / reabrir ----------
     (Fase 5: o Decidir antigo — que fechava o chat com status
     "decidida" — saiu daqui. Decidir agora só existe em chats de
     reunião, via registarDecisao(), que guarda a decisão no painel
     sem fechar o chat.) Arquivar e reabrir podem ser feitos por
     quem criou o chat ou por CEO/gerente (policy "sala_topicos:
     arquivar" da Fase 4: só muda o status). */
  function decidir(t, arquivar, reabrir) {
    if (reabrir) {
      if (!chefe() && !souCriador(t)) { A.toast('Só quem criou o chat ou um CEO/gerente reabre.'); return; }
      (async () => {
        const { data, error } = await sb().from('sala_topicos').update({ status: 'aberta' }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para reabrir: ' + (error ? msgErro(error) : 'sem permissão — rode a Fase 4 no Supabase')); return; }
        Object.assign(t, data[0]); A.toast('Chat reaberto'); desenharLista(); desenharChat();
      })();
      return;
    }
    if (!chefe() && !souCriador(t)) { A.toast('Só quem criou o chat ou um CEO/gerente arquiva.'); return; }
    if (arquivar) {
      A.confirmBox(`Arquivar o chat "${A.esc(t.titulo)}"? Ele fica só para consulta.`, async () => {
        const { data, error } = await sb().from('sala_topicos').update({ status: 'arquivada' }).eq('id', t.id).select('*');
        if (error || !data || !data.length) { A.toast('Não deu para arquivar: ' + (error ? msgErro(error) : 'sem permissão')); return; }
        Object.assign(t, data[0]); A.toast('Chat arquivado'); desenharLista(); desenharChat();
      });
      return;
    }
  }
})();
